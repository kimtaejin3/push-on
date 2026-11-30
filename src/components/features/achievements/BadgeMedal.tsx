import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Circle, Defs, LinearGradient, Polygon, Stop} from 'react-native-svg';
import type {AchievementIcon, BadgeTier} from '../../../domain/achievements';
import {color} from '../../../theme';
import {Icon} from '../../ui/Icon';

type Palette = {light: string; base: string; dark: string; inner: string; icon: 'record' | 'silver' | 'bronze' | 'quiet'};

const PALETTE: Record<BadgeTier | 'locked', Palette> = {
  gold: {light: '#FFE7A3', base: '#FFB020', dark: '#A86A00', inner: '#3B2A07', icon: 'record'},
  silver: {light: '#F4F7FB', base: '#C9D2DE', dark: '#6F7A8A', inner: '#232831', icon: 'silver'},
  bronze: {light: '#F8CCA8', base: '#E0915A', dark: '#8E5126', inner: '#2F2016', icon: 'bronze'},
  locked: {light: '#454B54', base: '#30353D', dark: '#22262C', inner: '#191C21', icon: 'quiet'},
};

/** 가장자리가 톱니처럼 도드라진 메달 테두리 */
const rosette = (size: number, bumps = 18): string => {
  const c = size / 2;
  const outer = c;
  const inner = c * 0.9;
  return Array.from({length: bumps * 2}, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / bumps - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
};

interface BadgeMedalProps {
  icon: AchievementIcon;
  tier: BadgeTier;
  earned: boolean;
  size?: number;
}

export function BadgeMedal({icon, tier, earned, size = 72}: BadgeMedalProps) {
  const p = PALETTE[earned ? tier : 'locked'];
  const id = `medal-${earned ? tier : 'locked'}`;
  return (
    <View style={{width: size, height: size}} accessible={false}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={p.light} />
            <Stop offset="0.5" stopColor={p.base} />
            <Stop offset="1" stopColor={p.dark} />
          </LinearGradient>
          <LinearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.dark} />
            <Stop offset="1" stopColor={p.inner} />
          </LinearGradient>
        </Defs>
        <Polygon points={rosette(size)} fill={`url(#${id}-rim)`} />
        <Circle cx={size / 2} cy={size / 2} r={size * 0.36} fill={`url(#${id}-face)`} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={size * 0.36}
          fill="none"
          stroke={p.light}
          strokeOpacity={earned ? 0.55 : 0.15}
          strokeWidth={Math.max(1, size * 0.02)}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Icon name={icon} size={size * 0.36} color={p.icon} />
      </View>
      {!earned && (
        <View
          style={[
            styles.lock,
            {
              width: size * 0.34,
              height: size * 0.34,
              borderRadius: size * 0.17,
            },
          ]}>
          <Icon name="lock" size={size * 0.17} color="textMuted" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {alignItems: 'center', justifyContent: 'center'},
  lock: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface2,
    borderColor: color.bg,
    borderWidth: 2,
  },
});
