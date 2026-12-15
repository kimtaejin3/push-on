import {useCallback, useEffect, useRef} from 'react';
import {track, type WorkoutMode} from '../analytics';

/**
 * 운동 한 번의 시작 → 완료/중단을 분석에 남긴다. 각각 한 번만 보낸다.
 * 시작한 뒤 끝내지 않고 화면을 나가면 중단으로 본다.
 */
export const useWorkoutTracking = (mode: WorkoutMode, manualCounting: boolean, reps: number) => {
  const startedAt = useRef(0);
  const status = useRef<'idle' | 'started' | 'finished'>('idle');
  const latest = useRef({mode, reps});
  latest.current = {mode, reps};

  useEffect(
    () => () => {
      if (status.current === 'started') {
        track('workout_abandoned', {
          ...latest.current,
          seconds: Math.round((Date.now() - startedAt.current) / 1000),
        });
      }
    },
    [],
  );

  const started = useCallback(() => {
    if (status.current === 'idle') {
      status.current = 'started';
      startedAt.current = Date.now();
      track('workout_started', {mode: latest.current.mode, manual_counting: manualCounting});
    }
  }, [manualCounting]);

  const completed = useCallback((result: {reps: number; seconds: number; sets: number}) => {
    if (status.current === 'started') {
      status.current = 'finished';
      track('workout_completed', {mode: latest.current.mode, ...result});
    }
  }, []);

  return {started, completed};
};
