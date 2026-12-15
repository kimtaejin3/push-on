import React, {createContext, useCallback, useContext, useMemo, useRef, useState} from 'react';
import {Modal, Platform, ScrollView, StyleSheet, View} from 'react-native';
import {Pressable} from '../../ui/Pressable';
import {track} from '../../../analytics';
import {useQueryClient} from '@tanstack/react-query';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  buildAchievementInput,
  evaluateBadges,
  levelFor,
  type LevelInfo,
} from '../../../domain/achievements';
import {guestPromptDue} from '../../../domain/guestPrompt';
import {achievementSourceQuery} from '../../../hooks/useAchievements';
import {supabase} from '../../../lib/supabase';
import {isGuestUser} from '../../../remote/guest';
import {color, layout, radius, space} from '../../../theme';
import {loadGuestPromptShown, saveGuestPromptShown} from '../../../utils/guestNudgeStorage';
import {withTimeout} from '../../../utils/withTimeout';
import {Button} from '../../ui/Button';
import {Icon} from '../../ui/Icon';
import {Text} from '../../ui/Text';
import {useToast} from '../../ui/feedback/ToastProvider';
import {LevelEmblem} from '../achievements/LevelEmblem';
import {SocialLoginButtons} from './SocialLoginButtons';

const PREPARE_TIMEOUT_MS = 2000;
const IOS_DISMISS_FALLBACK_MS = 800;
/** 업적 축하가 방금 받아 둔 기록을 다시 쓴다 */
const SOURCE_STALE_MS = 30000;

type Summary = {level: LevelInfo; totalReps: number; workoutDays: number; badges: number};

type ContextValue = {promptGuestLoginThen: (next: () => void) => void};
const GuestLoginPromptContext = createContext<ContextValue | null>(null);

/**
 * 게스트가 운동을 마치고 결과 화면을 떠날 때(축하들 다음, 광고 전), 정해 둔 시점에만 전체 화면으로 로그인을 권한다.
 * 그 자리에서 바로 로그인할 수 있고, '나중에 할게요'로 언제든 넘길 수 있다 (로그인 강제 아님 — App Store 5.1.1(v)).
 * 권유는 덤이다 — 무슨 일이 있어도 원래 가려던 곳(next)으로는 정확히 한 번 간다.
 */
export function GuestLoginPromptProvider({children}: {children: React.ReactNode}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [visible, setVisible] = useState(false);
  const nextRef = useRef<(() => void) | null>(null);
  const dismissNext = useRef<(() => void) | null>(null);
  const inFlight = useRef(false);

  const promptGuestLoginThen = useCallback(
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

      const prepare = async (): Promise<Summary | null> => {
        const {
          data: {session},
        } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user || !isGuestUser(user)) {
          return null;
        }
        const [shown, source] = await Promise.all([
          loadGuestPromptShown(user.id),
          queryClient.fetchQuery({...achievementSourceQuery(user.id), staleTime: SOURCE_STALE_MS}),
        ]);
        const input = buildAchievementInput(source.sets, 0, source.programs);
        const due = guestPromptDue(input.workoutDays, shown);
        if (due === null) {
          return null;
        }
        saveGuestPromptShown(user.id, due).catch(error =>
          console.warn('[게스트] 로그인 권유 기록 실패:', error),
        );
        return {
          level: levelFor(input.totalReps),
          totalReps: input.totalReps,
          workoutDays: input.workoutDays,
          badges: evaluateBadges(input).filter(b => b.earned).length,
        };
      };

      withTimeout(prepare(), PREPARE_TIMEOUT_MS)
        .then(prepared => {
          if (!prepared) {
            runNext();
            return;
          }
          nextRef.current = runNext;
          setSummary(prepared);
          setVisible(true);
          track('overlay_shown', {overlay: 'login_prompt'});
        })
        .catch(error => {
          console.warn('[게스트] 로그인 권유 준비 실패:', error);
          runNext();
        });
    },
    [queryClient],
  );

  const close = (signedIn: boolean) => {
    const next = nextRef.current;
    nextRef.current = null;
    setVisible(false);
    if (signedIn) {
      toast.show('로그인했어요. 이제 기록이 계정에 안전하게 보관돼요');
    }
    if (!next) {
      return;
    }
    if (Platform.OS !== 'ios') {
      next();
    } else {
      dismissNext.current = next;
      setTimeout(next, IOS_DISMISS_FALLBACK_MS);
    }
  };

  const value = useMemo(() => ({promptGuestLoginThen}), [promptGuestLoginThen]);

  return (
    <GuestLoginPromptContext.Provider value={value}>
      {children}
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => close(false)}
        onDismiss={() => {
          const next = dismissNext.current;
          dismissNext.current = null;
          next?.();
        }}>
        {summary && <PromptContent summary={summary} onSignedIn={() => close(true)} onLater={() => close(false)} />}
      </Modal>
    </GuestLoginPromptContext.Provider>
  );
}

function PromptContent({
  summary,
  onSignedIn,
  onLater,
}: {
  summary: Summary;
  onSignedIn: () => void;
  onLater: () => void;
}) {
  const {level, totalReps, workoutDays, badges} = summary;
  const first = workoutDays <= 1;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.top}>
        <Pressable
          trackName="로그인 권유 닫기"
          accessibilityRole="button"
          accessibilityLabel="닫기"
          hitSlop={12}
          onPress={onLater}
          style={({pressed}) => [styles.close, pressed && styles.pressed]}>
          <Icon name="x" size={22} color="textMuted" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content} bounces={false}>
        <View style={styles.hero}>
          <View style={styles.shield}>
            <Icon name="shield-check" size={40} color="record" />
          </View>
          <Text variant="title" style={styles.centered}>
            {first ? '첫 기록, 잃지 않게\n보관할까요?' : `${workoutDays}일의 기록,\n계정에 보관할까요?`}
          </Text>
          <Text color="textMuted" style={styles.centered}>
            지금은 로그인하지 않은 상태예요.{'\n'}앱을 지우거나 폰을 바꾸면 기록이 사라져요.
          </Text>
        </View>

        <View style={styles.card}>
          <LevelEmblem level={level.level} size={52} />
          <View style={styles.cardText}>
            <Text weight={800}>
              Lv.{level.level} {level.name}
            </Text>
            <Text variant="caption" color="textMuted">
              누적 {totalReps.toLocaleString()}개 · {workoutDays}일 운동{badges > 0 ? ` · 배지 ${badges}개` : ''}
            </Text>
          </View>
          <View style={styles.pill}>
            <Text variant="caption" weight={800} color="record">
              그대로 이어져요
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <SocialLoginButtons onSignedIn={onSignedIn} />
          <Button variant="text" title="나중에 할게요" onPress={onLater} />
        </View>
        <Text variant="caption" color="textMuted" style={styles.centered}>
          로그인은 언제든 설정 &gt; 로그인하고 기록 보관하기에서 할 수 있어요
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/** 결과 화면 출구에서 원래 이동을 감싼다. GuestLoginPromptProvider 안에서만 쓴다 */
export const useGuestLoginPrompt = (): ContextValue => {
  const value = useContext(GuestLoginPromptContext);
  if (!value) {
    throw new Error('useGuestLoginPrompt 는 GuestLoginPromptProvider 안에서만 쓸 수 있어요');
  }
  return value;
};

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: color.bg},
  top: {alignItems: 'flex-end', paddingHorizontal: layout.screenPadding, paddingTop: space[8]},
  close: {padding: space[4]},
  pressed: {opacity: 0.6},
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingBottom: space[24],
    gap: space[24],
  },
  hero: {alignItems: 'center', gap: space[12]},
  shield: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFB0201F',
    marginBottom: space[8],
  },
  centered: {textAlign: 'center'},
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[16],
    borderRadius: radius.l,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.activeSoft,
  },
  cardText: {flex: 1, gap: 2},
  pill: {
    paddingHorizontal: space[8],
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: '#FFB0201F',
  },
  actions: {gap: space[12]},
});
