import React, {useEffect, useMemo, useRef} from 'react';
import {Animated, Easing, StyleSheet, useWindowDimensions, View} from 'react-native';

const COLORS = ['#A48BFF', '#7D5FFF', '#FFB020', '#5CE1FF', '#FF5A36', '#F4F5F7', '#FFE7A3'];
const COUNT = 36;

type Piece = {
  x: number;
  drift: number;
  delay: number;
  duration: number;
  spin: number;
  width: number;
  height: number;
  color: string;
};

/** 위에서 흩날려 떨어지는 색종이. burst 가 바뀔 때마다 다시 뿌린다 */
export function Confetti({burst}: {burst: number}) {
  const {width, height} = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;

  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({length: COUNT}, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 160,
        delay: Math.random() * 0.25,
        duration: 0.6 + Math.random() * 0.4,
        spin: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 4),
        width: 6 + Math.random() * 6,
        height: i % 3 === 0 ? 6 + Math.random() * 4 : 12 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
      })),
    // burst 마다 새로 섞는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst, width],
  );

  useEffect(() => {
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 2600,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [burst, progress]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, index) => {
        const start = piece.delay;
        const end = Math.min(1, piece.delay + piece.duration);
        const t = progress.interpolate({
          inputRange: [0, start, end, 1],
          outputRange: [0, 0, 1, 1],
        });
        return (
          <Animated.View
            key={`${burst}-${index}`}
            style={[
              styles.piece,
              {
                left: piece.x,
                width: piece.width,
                height: piece.height,
                backgroundColor: piece.color,
                opacity: t.interpolate({inputRange: [0, 0.01, 0.85, 1], outputRange: [0, 1, 1, 0]}),
                transform: [
                  {translateY: t.interpolate({inputRange: [0, 1], outputRange: [-40, height * 0.95]})},
                  {translateX: t.interpolate({inputRange: [0, 0.5, 1], outputRange: [0, piece.drift, piece.drift * 0.6]})},
                  {rotate: t.interpolate({inputRange: [0, 1], outputRange: ['0deg', `${piece.spin * 360}deg`]})},
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({piece: {position: 'absolute', top: 0, borderRadius: 2}});
