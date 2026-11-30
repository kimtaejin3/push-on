import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet} from 'react-native';
import Svg, {Defs, Polygon, RadialGradient, Stop, Circle} from 'react-native-svg';

const RAYS = 12;

const wedge = (c: number, r: number, i: number): string => {
  const step = (Math.PI * 2) / RAYS;
  const a0 = step * i - step * 0.22;
  const a1 = step * i + step * 0.22;
  return `${c},${c} ${c + r * Math.cos(a0)},${c + r * Math.sin(a0)} ${c + r * Math.cos(a1)},${c + r * Math.sin(a1)}`;
};

/** 메달 뒤에서 천천히 도는 빛줄기와 은은한 후광 */
export function Rays({size, tint}: {size: number; tint: string}) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {toValue: 1, duration: 14000, easing: Easing.linear, useNativeDriver: true}),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const c = size / 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.box,
        {width: size, height: size, marginLeft: -c, marginTop: -c},
        {transform: [{rotate: spin.interpolate({inputRange: [0, 1], outputRange: ['0deg', '360deg']})}]},
      ]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tint} stopOpacity={0.45} />
            <Stop offset="0.6" stopColor={tint} stopOpacity={0.08} />
            <Stop offset="1" stopColor={tint} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="ray" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tint} stopOpacity={0.35} />
            <Stop offset="1" stopColor={tint} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {Array.from({length: RAYS}, (_, i) => (
          <Polygon key={i} points={wedge(c, c, i)} fill="url(#ray)" />
        ))}
        <Circle cx={c} cy={c} r={c} fill="url(#halo)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({box: {position: 'absolute', left: '50%', top: '50%'}});
