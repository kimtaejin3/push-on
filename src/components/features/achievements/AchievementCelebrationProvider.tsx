import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, Modal, Platform, StyleSheet, View} from 'react-native';
import {track} from '../../../analytics';
import {useQueryClient} from '@tanstack/react-query';
import {SafeAreaView} from 'react-native-safe-area-context';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import {
  buildAchievementInput,
  evaluateBadges,
  findNews,
  hasNews,
  levelFor,
  type Badge,
  type LevelInfo,
} from '../../../domain/achievements';
import {computeStreak} from '../../../domain/streak';
import {achievementSourceQuery} from '../../../hooks/useAchievements';
import {supabase} from '../../../lib/supabase';
import {queryKeys} from '../../../tanstack-query/queryKeys';
import {color, layout, space} from '../../../theme';
import {loadSeenAchievements, saveSeenAchievements} from '../../../utils/achievementStorage';
import {formatKSTDate} from '../../../utils/time';
import {withTimeout} from '../../../utils/withTimeout';
import {Button} from '../../ui/Button';
import {Text} from '../../ui/Text';
import {BadgeMedal} from './BadgeMedal';
import {Confetti} from './Confetti';
import {LevelEmblem} from './LevelEmblem';
import {ProgressBar} from './ProgressBar';
import {Rays} from './Rays';

/** 기록 조회가 이보다 늦으면 축하 없이 넘어간다 (다음 운동 뒤에 축하한다) */
const PREPARE_TIMEOUT_MS = 3000;
const IOS_DISMISS_FALLBACK_MS = 800;
/** 배지를 한 장씩 보여 주는 최대 수. 나머지는 마지막 장에 모아 보여 준다 */
const MAX_SOLO_PAGES = 3;

const TIER_LABEL = {gold: '금 배지', silver: '은 배지', bronze: '동 배지'} as const;
const TIER_TINT = {gold: color.record, silver: color.silver, bronze: color.bronze} as const;

type Page =
  | {kind: 'level'; level: LevelInfo; totalReps: number}
  | {kind: 'badge'; badge: Badge}
  | {kind: 'more'; badges: Badge[]};

type ContextValue = {celebrateAchievementsThen: (next: () => void) => void};
const AchievementContext = createContext<ContextValue | null>(null);

const success = () =>
  ReactNativeHapticFeedback.trigger('notificationSuccess', {
    enableVibrateFallback: true,
    ignoreAndroidSystemSettings: false,
  });

/**
 * 결과 화면을 떠날 때(스트릭 축하 다음, 광고 전) 새로 딴 배지·레벨업을 전체 화면으로 축하한다.
 * 축하는 덤이다 — 조회가 늦거나 실패해도 원래 가려던 곳(next)으로는 정확히 한 번 간다.
 */
export function AchievementCelebrationProvider({children}: {children: React.ReactNode}) {
  const queryClient = useQueryClient();
  const [pages, setPages] = useState<Page[]>([]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const nextRef = useRef<(() => void) | null>(null);
  const inFlight = useRef(false);

  const celebrateAchievementsThen = useCallback(
    (next: () => void) => {
      if (inFlight.current) {
        return;
      }
      inFlight.current = true;
      let ran = false;
      const runNext = () => {
        if (ran) {
          return;
        }
        ran = true;
        inFlight.current = false;
        next();
      };

      const prepare = async (): Promise<Page[] | null> => {
        const {
          data: {session},
        } = await supabase.auth.getSession();
        const userId = session?.user.id;
        if (!userId) {
          return null;
        }
        const [seen, source] = await Promise.all([
          loadSeenAchievements(userId),
          // 방금 저장한 운동까지 넣어야 하므로 캐시를 쓰지 않고 새로 받는다
          queryClient.fetchQuery({...achievementSourceQuery(userId), staleTime: 0}),
        ]);
        const today = formatKSTDate(new Date());
        const dates = queryClient.getQueryData<string[]>(queryKeys.pushup.workoutDates(userId)) ?? [];
        const longest = computeStreak([...dates, today], today).longest;
        const input = buildAchievementInput(source.sets, longest, source.programs);
        const news = findNews(input, seen);
        // 본 것으로 남긴다 (축하를 못 띄워도 다시 조르지 않게 지금 상태 그대로)
        const earnedIds = evaluateBadges(input)
          .filter(s => s.earned)
          .map(s => s.badge.id);
        saveSeenAchievements(userId, {badgeIds: earnedIds, level: levelFor(input.totalReps).level}).catch(
          error => console.warn('[업적] 본 배지 저장 실패:', error),
        );
        if (!hasNews(news)) {
          return null;
        }
        const result: Page[] = [];
        if (news.levelUp) {
          result.push({kind: 'level', level: news.levelUp, totalReps: input.totalReps});
        }
        news.badges.slice(0, MAX_SOLO_PAGES).forEach(badge => result.push({kind: 'badge', badge}));
        const rest = news.badges.slice(MAX_SOLO_PAGES);
        if (rest.length > 0) {
          result.push({kind: 'more', badges: rest});
        }
        return result;
      };

      withTimeout(prepare(), PREPARE_TIMEOUT_MS)
        .then(prepared => {
          if (!prepared || prepared.length === 0) {
            runNext();
            return;
          }
          nextRef.current = runNext;
          setPages(prepared);
          setIndex(0);
          setVisible(true);
          track('overlay_shown', {overlay: 'achievement_celebration'});
        })
        .catch(error => {
          console.warn('[업적] 축하 준비 실패:', error);
          runNext();
        });
    },
    [queryClient],
  );

  const dismissNext = useRef<(() => void) | null>(null);

  const close = () => {
    const next = nextRef.current;
    nextRef.current = null;
    setVisible(false);
    if (!next) {
      return;
    }
    if (Platform.OS !== 'ios') {
      next();
    } else {
      // iOS 는 모달이 완전히 닫힌 뒤 다음 모달(광고 동의 등)을 열 수 있다
      dismissNext.current = next;
      setTimeout(next, IOS_DISMISS_FALLBACK_MS);
    }
  };

  const advance = () => {
    if (index + 1 < pages.length) {
      setIndex(index + 1);
    } else {
      close();
    }
  };

  const value = useMemo(() => ({celebrateAchievementsThen}), [celebrateAchievementsThen]);
  const page = pages[index];

  return (
    <AchievementContext.Provider value={value}>
      {children}
      <Modal
        visible={visible}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={advance}
        onDismiss={() => {
          const next = dismissNext.current;
          dismissNext.current = null;
          next?.();
        }}>
        {page && (
          <CelebrationPage
            key={index}
            page={page}
            step={index}
            total={pages.length}
            last={index === pages.length - 1}
            onContinue={advance}
          />
        )}
      </Modal>
    </AchievementContext.Provider>
  );
}

interface CelebrationPageProps {
  page: Page;
  step: number;
  total: number;
  last: boolean;
  onContinue: () => void;
}

function CelebrationPage({page, step, total, last, onContinue}: CelebrationPageProps) {
  const pop = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    success();
    Animated.parallel([
      Animated.spring(pop, {toValue: 1, useNativeDriver: true, speed: 9, bounciness: 14}),
      Animated.timing(rise, {
        toValue: 1,
        duration: 420,
        delay: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [pop, rise]);

  const gold = page.kind === 'level' || (page.kind === 'badge' && page.badge.tier === 'gold');
  const tint =
    page.kind === 'level' ? color.active : page.kind === 'badge' ? TIER_TINT[page.badge.tier] : color.record;

  const renderHero = () => {
    if (page.kind === 'level') {
      return <LevelEmblem level={page.level.level} size={150} />;
    }
    if (page.kind === 'badge') {
      return <BadgeMedal icon={page.badge.icon} tier={page.badge.tier} earned size={168} />;
    }
    return (
      <View style={styles.grid}>
        {page.badges.slice(0, 9).map(badge => (
          <BadgeMedal key={badge.id} icon={badge.icon} tier={badge.tier} earned size={72} />
        ))}
      </View>
    );
  };

  const eyebrow =
    page.kind === 'level' ? '레벨 업!' : page.kind === 'badge' ? `새 ${TIER_LABEL[page.badge.tier]}` : '배지를 더 받았어요';
  const title =
    page.kind === 'level'
      ? `Lv.${page.level.level} ${page.level.name}`
      : page.kind === 'badge'
      ? page.badge.title
      : `배지 ${page.badges.length}개 더`;
  const body =
    page.kind === 'level'
      ? page.level.next === null
        ? `누적 ${page.totalReps.toLocaleString()}개 · 최고 레벨이에요`
        : `누적 ${page.totalReps.toLocaleString()}개 · 다음 레벨까지 ${page.level.remaining.toLocaleString()}개`
      : page.kind === 'badge'
      ? page.badge.description
      : page.badges.map(b => b.title).join(' · ');

  const textStyle = {
    opacity: rise,
    transform: [{translateY: rise.interpolate({inputRange: [0, 1], outputRange: [18, 0]})}],
  };

  return (
    <View style={styles.screen}>
      <Confetti burst={step} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.stage}>
          <Rays size={420} tint={tint} />
          <Animated.View
            style={{
              transform: [
                {scale: pop.interpolate({inputRange: [0, 1], outputRange: [0.2, 1]})},
                {rotate: pop.interpolate({inputRange: [0, 1], outputRange: ['-18deg', '0deg']})},
              ],
            }}>
            {renderHero()}
          </Animated.View>
        </View>
        <Animated.View style={[styles.copy, textStyle]} accessibilityLiveRegion="polite">
          <Text variant="label" weight={800} style={[styles.eyebrow, {color: tint}]}>
            {eyebrow}
          </Text>
          <Text variant="title" style={styles.centered}>
            {title}
          </Text>
          <Text color="textMuted" style={styles.centered}>
            {body}
          </Text>
          {page.kind === 'level' && (
            <View style={styles.levelBar}>
              <ProgressBar progress={page.level.progress} height={12} />
            </View>
          )}
        </Animated.View>
        <View style={styles.footer}>
          {total > 1 && (
            <View style={styles.dots}>
              {Array.from({length: total}, (_, i) => (
                <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
              ))}
            </View>
          )}
          <Button variant={gold ? 'record' : 'primary'} title={last ? '좋아요!' : '계속하기'} onPress={onContinue} />
        </View>
      </SafeAreaView>
    </View>
  );
}

/** 결과 화면 출구에서 원래 이동을 감싼다. AchievementCelebrationProvider 안에서만 쓴다 */
export const useAchievementCelebration = (): ContextValue => {
  const value = useContext(AchievementContext);
  if (!value) {
    throw new Error('useAchievementCelebration 은 AchievementCelebrationProvider 안에서만 쓸 수 있어요');
  }
  return value;
};

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: color.bg},
  safe: {flex: 1, paddingHorizontal: layout.screenPadding},
  stage: {flex: 1.2, alignItems: 'center', justifyContent: 'center'},
  copy: {alignItems: 'center', gap: space[8], paddingHorizontal: space[8]},
  eyebrow: {letterSpacing: 1.2},
  centered: {textAlign: 'center'},
  levelBar: {alignSelf: 'stretch', marginTop: space[12]},
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[12],
    maxWidth: 260,
  },
  footer: {flex: 0.8, justifyContent: 'flex-end', gap: space[20], paddingBottom: space[16]},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: 6},
  dot: {width: 7, height: 7, borderRadius: 4, backgroundColor: color.border},
  dotOn: {width: 20, backgroundColor: color.text},
});
