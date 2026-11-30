import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import {color} from '../../../theme';

interface ProgressBarProps {
  /** 0..1 */
  progress: number;
  height?: number;
  tone?: 'active' | 'record' | 'quiet';
  /** 처음 그릴 때 0 에서 차오르게 */
  animate?: boolean;
}

const FILL = {active: color.activeFill, record: color.record, quiet: color.quiet};

export function ProgressBar({progress, height = 10, tone = 'active', animate = true}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const value = useRef(new Animated.Value(animate ? 0 : clamped)).current;
  useEffect(() => {
    const animation = Animated.spring(value, {
      toValue: clamped,
      useNativeDriver: false,
      speed: 6,
      bounciness: 4,
    });
    animation.start();
    return () => animation.stop();
  }, [clamped, value]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{min: 0, max: 100, now: Math.round(clamped * 100)}}
      style={[styles.track, {height, borderRadius: height / 2}]}>
      <Animated.View
        style={[
          styles.fill,
          {
            borderRadius: height / 2,
            backgroundColor: FILL[tone],
            width: value.interpolate({inputRange: [0, 1], outputRange: ['0%', '100%']}),
          },
        ]}>
        {/* 위쪽 하이라이트 — 젤리처럼 반짝이는 느낌 */}
        <View style={[styles.shine, {height: height * 0.3, borderRadius: height}]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {width: '100%', backgroundColor: color.surface2, overflow: 'hidden'},
  fill: {height: '100%', minWidth: 0},
  shine: {
    position: 'absolute',
    top: 2,
    left: 6,
    right: 6,
    backgroundColor: '#FFFFFF40',
  },
});
