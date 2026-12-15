import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Pressable} from '../components/ui/Pressable';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {BadgeMedal} from '../components/features/achievements/BadgeMedal';
import {LevelEmblem} from '../components/features/achievements/LevelEmblem';
import {ProgressBar} from '../components/features/achievements/ProgressBar';
import {ScreenHeader, Text} from '../components/ui';
import {BottomSheet} from '../components/ui/feedback/BottomSheet';
import {ErrorState} from '../components/ui/feedback/ErrorState';
import {Skeleton} from '../components/ui/feedback/Skeleton';
import {
  BADGES,
  CATEGORY_LABEL,
  type BadgeCategory,
  type BadgeStatus,
} from '../domain/achievements';
import {useAchievements} from '../hooks/useAchievements';
import {color, layout, radius, space} from '../theme';

const CATEGORIES: BadgeCategory[] = ['start', 'streak', 'power', 'volume', 'special'];
const TIER_LABEL = {gold: '금', silver: '은', bronze: '동'} as const;
const TIER_COLOR = {gold: 'record', silver: 'silver', bronze: 'bronze'} as const;

const format = (n: number) => n.toLocaleString();

function StatTile({label, value, unit}: {label: string; value: number; unit: string}) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text weight={800} numeric style={styles.statValue}>
        {format(value)}
        <Text variant="caption" color="textMuted" weight={700}>
          {' '}
          {unit}
        </Text>
      </Text>
    </View>
  );
}

function BadgeCell({status, onPress}: {status: BadgeStatus; onPress: () => void}) {
  const {badge, earned, current} = status;
  return (
    <Pressable
      trackName={`배지: ${badge.title}`}
      accessibilityRole="button"
      accessibilityLabel={`${badge.title}, ${earned ? '획득' : `${current}/${badge.target}${badge.unit}`}`}
      onPress={onPress}
      style={({pressed}) => [styles.cell, pressed && styles.cellPressed]}>
      <BadgeMedal icon={badge.icon} tier={badge.tier} earned={earned} size={76} />
      <Text variant="caption" weight={700} color={earned ? 'text' : 'textMuted'} style={styles.cellTitle} numberOfLines={1}>
        {badge.title}
      </Text>
      {earned ? (
        <Text variant="caption" weight={800} color={TIER_COLOR[badge.tier]}>
          {TIER_LABEL[badge.tier]} 배지
        </Text>
      ) : (
        <View style={styles.cellProgress}>
          <ProgressBar progress={status.progress} height={5} tone="quiet" animate={false} />
        </View>
      )}
    </Pressable>
  );
}

function AchievementsScreen() {
  const navigation = useNavigation();
  const {data, isError, refetch} = useAchievements();
  const [selected, setSelected] = useState<BadgeStatus | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  const open = (status: BadgeStatus) => {
    setSelected(status);
    setSheetVisible(true);
  };

  const renderBody = () => {
    if (isError && !data) {
      return <ErrorState title="기록을 불러오지 못했어요" actionLabel="다시 시도" onAction={refetch} />;
    }
    if (!data) {
      return (
        <View style={styles.loading}>
          <Skeleton width="fill" height={180} radius={radius.l} />
          <Skeleton width="fill" height={72} radius={radius.l} />
          <Skeleton width="fill" height={240} radius={radius.l} />
        </View>
      );
    }
    const {level, input, badges, earnedCount} = data;
    return (
      <>
        <View style={styles.hero}>
          <LevelEmblem level={level.level} size={96} />
          <Text variant="caption" weight={800} color="active" style={styles.eyebrow}>
            LEVEL {level.level}
          </Text>
          <Text variant="title">{level.name}</Text>
          <View style={styles.heroBar}>
            <ProgressBar progress={level.progress} height={14} />
            <View style={styles.heroBarLabels}>
              <Text variant="caption" color="textMuted" numeric>
                {format(input.totalReps)} / {level.next === null ? '∞' : format(level.next)}
              </Text>
              <Text variant="caption" weight={700} color="active">
                {level.next === null ? '최고 레벨' : `다음 레벨까지 ${format(level.remaining)}개`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.stats}>
          <StatTile label="누적" value={input.totalReps} unit="개" />
          <View style={styles.statDivider} />
          <StatTile label="한 번에 최고" value={input.bestSingle} unit="개" />
          <View style={styles.statDivider} />
          <StatTile label="최장 연속" value={input.longestStreak} unit="일" />
        </View>

        <View style={styles.badgeHeader}>
          <Text variant="headline">배지</Text>
          <Text weight={800} color="record" numeric>
            {earnedCount}
            <Text color="textMuted" weight={700}>
              {' '}
              / {BADGES.length}
            </Text>
          </Text>
        </View>

        {CATEGORIES.map(category => {
          const items = badges.filter(s => s.badge.category === category);
          return (
            <View key={category} style={styles.section}>
              <Text variant="label" weight={800} color="textMuted">
                {CATEGORY_LABEL[category]} · {items.filter(i => i.earned).length}/{items.length}
              </Text>
              <View style={styles.grid}>
                {items.map(status => (
                  <BadgeCell key={status.badge.id} status={status} onPress={() => open(status)} />
                ))}
              </View>
            </View>
          );
        })}
      </>
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScreenHeader title="업적" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>{renderBody()}</ScrollView>
      <BottomSheet visible={sheetVisible} onClose={() => setSheetVisible(false)}>
        {selected && (
          <View style={styles.sheet}>
            <BadgeMedal icon={selected.badge.icon} tier={selected.badge.tier} earned={selected.earned} size={128} />
            <Text variant="caption" weight={800} color={selected.earned ? TIER_COLOR[selected.badge.tier] : 'textMuted'}>
              {selected.earned ? `${TIER_LABEL[selected.badge.tier]} 배지 획득` : `${TIER_LABEL[selected.badge.tier]} 배지 · 아직 잠겨 있어요`}
            </Text>
            <Text variant="title" style={styles.centered}>
              {selected.badge.title}
            </Text>
            <Text color="textMuted" style={styles.centered}>
              {selected.badge.description}
            </Text>
            {!selected.earned && selected.badge.target > 1 && (
              <View style={styles.sheetBar}>
                <ProgressBar progress={selected.progress} height={12} tone="record" />
                <Text variant="caption" color="textMuted" style={styles.centered} numeric>
                  {format(selected.current)} / {format(selected.badge.target)}
                  {selected.badge.unit} · {format(selected.badge.target - selected.current)}
                  {selected.badge.unit} 남았어요
                </Text>
              </View>
            )}
          </View>
        )}
      </BottomSheet>
    </SafeAreaView>
  );
}

export default AchievementsScreen;

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: color.bg},
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: space[48],
    gap: space[24],
  },
  loading: {gap: space[16], paddingTop: space[8]},
  hero: {
    alignItems: 'center',
    gap: space[4],
    paddingTop: space[16],
    paddingBottom: space[20],
    paddingHorizontal: space[20],
    backgroundColor: color.surface,
    borderRadius: radius.l,
    borderWidth: 1,
    borderColor: color.activeSoft,
  },
  eyebrow: {letterSpacing: 2, marginTop: space[8]},
  heroBar: {alignSelf: 'stretch', gap: space[8], marginTop: space[12]},
  heroBarLabels: {flexDirection: 'row', justifyContent: 'space-between'},
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.surface,
    borderRadius: radius.l,
    paddingVertical: space[16],
  },
  stat: {flex: 1, alignItems: 'center', gap: 2},
  statValue: {fontSize: 26},
  statDivider: {width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: color.border},
  badgeHeader: {flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between'},
  section: {gap: space[12]},
  grid: {flexDirection: 'row', flexWrap: 'wrap', rowGap: space[16]},
  cell: {width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: space[4]},
  cellPressed: {transform: [{scale: 0.94}]},
  cellTitle: {textAlign: 'center'},
  cellProgress: {width: 56, marginTop: 4},
  sheet: {alignItems: 'center', gap: space[8], paddingTop: space[8]},
  centered: {textAlign: 'center'},
  sheetBar: {alignSelf: 'stretch', gap: space[8], marginTop: space[12]},
});
