import React, {useRef} from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  View,
  type PressableProps,
} from 'react-native';
import {Pressable} from './Pressable';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import {color, layout, radius, space} from '../../theme';
import {Icon, type LucideName} from './Icon';
import {Text} from './Text';

interface ButtonProps {
  /** record = 축하 화면용 금색 */
  variant: 'primary' | 'secondary' | 'record' | 'text';
  title: string;
  onPress: NonNullable<PressableProps['onPress']>;
  disabled?: boolean;
  loading?: boolean;
  icon?: LucideName;
}

/** 버튼 아래 두께. 누르면 면이 이만큼 내려가 두께를 덮는다 */
const LEDGE = 4;

const FACE: Record<'primary' | 'secondary' | 'record', {face: string; ledge: string; tint: 'onBrand' | 'text' | 'onAccent'}> = {
  primary: {face: color.activeButton, ledge: color.activeLedge, tint: 'onBrand'},
  secondary: {face: color.surface2, ledge: color.surfaceLedge, tint: 'text'},
  record: {face: color.record, ledge: color.recordLedge, tint: 'onAccent'},
};

const haptic = () =>
  ReactNativeHapticFeedback.trigger('impactLight', {
    enableVibrateFallback: false,
    ignoreAndroidSystemSettings: false,
  });

export function Button({
  variant,
  title,
  onPress,
  disabled = false,
  loading = false,
  icon,
}: ButtonProps) {
  const unavailable = disabled || loading;
  const press = useRef(new Animated.Value(0)).current;

  if (variant === 'text') {
    return (
      <Pressable
        trackName={title}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{disabled: unavailable, busy: loading}}
        disabled={unavailable}
        onPress={onPress}
        style={({pressed}) => [
          styles.text,
          disabled && styles.disabled,
          (loading || pressed) && styles.pressed,
        ]}>
        <Text color="text" weight={700} style={styles.textLabel}>
          {title}
        </Text>
        {!loading && icon ? <Icon name={icon} color="textMuted" size={16} /> : null}
      </Pressable>
    );
  }

  const {face, ledge, tint} = FACE[variant];
  const springTo = (toValue: number) =>
    Animated.spring(press, {
      toValue,
      useNativeDriver: true,
      speed: 40,
      bounciness: toValue === 0 ? 10 : 0,
    }).start();

  return (
    <Pressable
      trackName={title}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{disabled: unavailable, busy: loading}}
      disabled={unavailable}
      onPress={onPress}
      onPressIn={() => {
        haptic();
        springTo(1);
      }}
      onPressOut={() => springTo(0)}
      style={[styles.shell, disabled && styles.disabled]}>
      <View
        style={[
          styles.ledge,
          {backgroundColor: ledge},
          variant === 'secondary' && styles.secondaryLedge,
        ]}
      />
      <Animated.View
        style={[
          styles.face,
          {backgroundColor: face},
          variant === 'secondary' && styles.secondaryFace,
          {
            transform: [
              {
                translateY: press.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, LEDGE],
                }),
              },
            ],
          },
          loading && styles.loadingFace,
        ]}>
        {loading ? (
          <ActivityIndicator color={color[tint]} />
        ) : icon ? (
          <Icon name={icon} color={tint} size={20} />
        ) : null}
        <Text color={tint} weight={800} style={styles.label}>
          {title}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    minWidth: layout.touchMin,
    minHeight: layout.primaryButtonHeight,
    paddingBottom: LEDGE,
  },
  ledge: {
    ...StyleSheet.absoluteFillObject,
    top: LEDGE,
    borderRadius: radius.l,
  },
  secondaryLedge: {borderColor: color.border, borderWidth: 1},
  face: {
    flex: 1,
    minHeight: layout.primaryButtonHeight - LEDGE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.l,
    gap: space[8],
    paddingHorizontal: space[24],
  },
  secondaryFace: {borderColor: color.border, borderWidth: 1},
  loadingFace: {transform: [{translateY: LEDGE / 2}]},
  text: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'flex-start',
    minHeight: layout.touchMin,
    paddingHorizontal: space[12],
    gap: 6,
  },
  label: {fontSize: 17, flexShrink: 1, textAlign: 'center'},
  textLabel: {fontSize: 15, flexShrink: 1},
  disabled: {opacity: 0.4},
  pressed: {opacity: 0.7},
});
