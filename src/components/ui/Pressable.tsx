import React from 'react';
import {Pressable as NativePressable, type PressableProps as NativeProps} from 'react-native';
import {track} from '../../analytics';

export type PressableProps = NativeProps & {
  /**
   * 분석에 남길 버튼 이름. 닉네임·날짜처럼 사람마다 다른 값은 넣지 않는다.
   * 남기지 않을 때만 null (배경 닫기, 운동 중 코로 눌러 세기 등).
   */
  trackName: string | null;
};

/** 누른 버튼을 분석에 남기는 Pressable. 앱에서는 react-native 것 대신 이걸 쓴다 */
export function Pressable({trackName, onPress, ...props}: PressableProps) {
  return (
    <NativePressable
      {...props}
      onPress={
        onPress &&
        (event => {
          if (trackName !== null) {
            track('button_tapped', {button: trackName});
          }
          onPress(event);
        })
      }
    />
  );
}
