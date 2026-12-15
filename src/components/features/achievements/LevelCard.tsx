import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Pressable} from '../../ui/Pressable';
import {BADGES} from '../../../domain/achievements';
import type {Achievements} from '../../../hooks/useAchievements';
import {color, radius, space} from '../../../theme';
import {Icon} from '../../ui/Icon';
import {Text} from '../../ui/Text';
import {Skeleton} from '../../ui/feedback/Skeleton';
import {BadgeMedal} from './BadgeMedal';
import {LevelEmblem} from './LevelEmblem';
import {nextBadge} from './nextBadge';
import {ProgressBar} from './ProgressBar';

interface LevelCardProps {
  data: Achievements | null;
  onPress: () => void;
}

/** 홈의 레벨 카드: 레벨·다음 레벨까지·가장 가까운 다음 배지. 누르면 업적 화면 */
export function LevelCard({data, onPress}: LevelCardProps) {
  if (!data) {
    return (
      <View style={styles.card}>
        <View style={styles.top}>
          <Skeleton width={56} height={56} radius={12} />
          <View style={styles.flex}>
            <Skeleton width={140} height={20} />
            <Skeleton width="fill" height={10} radius={5} />
          </View>
        </View>
      </View>
    );
  }
  const {level, earnedCount, badges} = data;
  const upcoming = nextBadge(badges);
  return (
    <Pressable
      trackName="업적 보기"
      accessibilityRole="button"
      accessibilityLabel={`레벨 ${level.level} ${level.name}, 배지 ${earnedCount}개. 업적 보기`}
      onPress={onPress}
      style={({pressed}) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.top}>
        <LevelEmblem level={level.level} />
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text weight={800} style={styles.flex} numberOfLines={1}>
              Lv.{level.level} {level.name}
            </Text>
            <View style={styles.count}>
              <Icon name="award" size={14} color="record" />
              <Text variant="caption" weight={800} color="record">
                {earnedCount}/{BADGES.length}
              </Text>
              <Icon name="chevron-right" size={16} color="textMuted" />
            </View>
          </View>
          <ProgressBar progress={level.progress} />
          <Text variant="caption" color="textMuted">
            {level.next === null
              ? '최고 레벨이에요'
              : `다음 레벨까지 ${level.remaining.toLocaleString()}개`}
          </Text>
        </View>
      </View>
      {upcoming && (
        <View style={styles.next}>
          <BadgeMedal icon={upcoming.badge.icon} tier={upcoming.badge.tier} earned={false} size={40} />
          <View style={styles.flex}>
            <View style={styles.titleRow}>
              <Text variant="label" weight={700} style={styles.flex} numberOfLines={1}>
                다음 배지 · {upcoming.badge.title}
              </Text>
              <Text variant="caption" weight={700} color="textMuted" numeric>
                {upcoming.current.toLocaleString()}/{upcoming.badge.target.toLocaleString()}
              </Text>
            </View>
            <ProgressBar progress={upcoming.progress} height={6} tone="record" />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.l,
    padding: space[16],
    gap: space[16],
  },
  pressed: {opacity: 0.8},
  top: {flexDirection: 'row', alignItems: 'center', gap: space[16]},
  flex: {flex: 1, gap: 6},
  titleRow: {flexDirection: 'row', alignItems: 'center', gap: space[8]},
  count: {flexDirection: 'row', alignItems: 'center', gap: 3},
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingTop: space[12],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
});
