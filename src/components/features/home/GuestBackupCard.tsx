import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Pressable} from '../../ui/Pressable';
import {color, radius, space} from '../../../theme';
import {Button} from '../../ui/Button';
import {Icon} from '../../ui/Icon';
import {Text} from '../../ui/Text';

interface GuestBackupCardProps {
  totalReps: number;
  workoutDays: number;
  earnedBadges: number;
  onLogin: () => void;
  onDismiss: () => void;
}

/**
 * 로그인하지 않은 사람(게스트)에게 쌓인 기록을 계정에 보관하라고 권하는 홈 카드.
 * 기록이 생긴 뒤에만 뜨고, 닫으면 며칠 쉬었다 다시 뜬다. 로그인은 언제나 선택이다.
 */
export function GuestBackupCard({totalReps, workoutDays, earnedBadges, onLogin, onDismiss}: GuestBackupCardProps) {
  const pieces = [
    `${workoutDays}일 운동`,
    `누적 ${totalReps.toLocaleString()}개`,
    ...(earnedBadges > 0 ? [`배지 ${earnedBadges}개`] : []),
  ];
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Icon name="shield-check" size={20} color="record" />
        </View>
        <View style={styles.flex}>
          <Text weight={800}>기록을 계정에 보관하세요</Text>
          <Text variant="caption" weight={700} color="record">
            {pieces.join(' · ')}
          </Text>
          <Text variant="caption" color="textMuted">
            로그인하지 않으면 앱을 지우거나 폰을 바꿀 때 이 기록이 사라져요.
          </Text>
        </View>
        <Pressable
          trackName="기록 보관 카드 닫기"
          accessibilityRole="button"
          accessibilityLabel="닫기, 일주일 뒤에 다시 알려줘요"
          hitSlop={12}
          onPress={onDismiss}
          style={({pressed}) => [styles.close, pressed && styles.pressed]}>
          <Icon name="x" size={18} color="textMuted" />
        </Pressable>
      </View>
      <Button variant="secondary" title="로그인하고 보관하기" onPress={onLogin} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.l,
    borderWidth: 1,
    borderColor: '#FFB02040',
    padding: space[16],
    gap: space[16],
  },
  header: {flexDirection: 'row', alignItems: 'flex-start', gap: space[12]},
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFB0201F',
  },
  flex: {flex: 1, gap: 4},
  close: {padding: 2},
  pressed: {opacity: 0.6},
});
