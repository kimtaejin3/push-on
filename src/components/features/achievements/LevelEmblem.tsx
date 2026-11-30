import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Defs, LinearGradient, Polygon, Stop} from 'react-native-svg';
import {Text} from '../../ui/Text';

const hexagon = (size: number, inset = 0): string => {
  const c = size / 2;
  const r = c - inset;
  return Array.from({length: 6}, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
};

/** 레벨 숫자가 든 보라색 육각형 */
export function LevelEmblem({level, size = 56}: {level: number; size?: number}) {
  return (
    <View style={{width: size, height: size}} accessibilityLabel={`레벨 ${level}`}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="level-rim" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#C8B8FF" />
            <Stop offset="0.55" stopColor="#7D5FFF" />
            <Stop offset="1" stopColor="#3B2399" />
          </LinearGradient>
          <LinearGradient id="level-face" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#5A3BE0" />
            <Stop offset="1" stopColor="#24165E" />
          </LinearGradient>
        </Defs>
        <Polygon points={hexagon(size)} fill="url(#level-rim)" />
        <Polygon points={hexagon(size, size * 0.1)} fill="url(#level-face)" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text numeric weight={900} color="onBrand" style={{fontSize: size * 0.4, lineHeight: size * 0.48}}>
          {level}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({center: {alignItems: 'center', justifyContent: 'center'}});
