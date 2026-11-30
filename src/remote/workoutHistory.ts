import {supabase} from '../lib/supabase';
import type {PushupSetData, WorkoutMode} from './pushup';

const getUserId = async (): Promise<string> => {
  const {data, error} = await supabase.auth.getUser();
  if (error) {
    throw error;
  }
  if (!data.user) {
    throw new Error('사용자가 로그인되지 않았습니다.');
  }
  return data.user.id;
};

export const getPreviousWorkoutTotal = async (
  mode: WorkoutMode,
  beforeIso: string,
): Promise<number | null> => {
  const userId = await getUserId();
  const {data: latest, error} = await supabase
    .from('pushup_sets')
    .select('workout_id,reps')
    .eq('user_id', userId)
    .eq('mode', mode)
    .lt('created_at', beforeIso)
    .order('created_at', {ascending: false})
    .limit(1)
    .maybeSingle<Pick<PushupSetData, 'workout_id' | 'reps'>>();

  if (error) {
    throw error;
  }
  if (!latest || mode === 'challenge' || latest.workout_id === null) {
    return latest?.reps ?? null;
  }

  const {data: sets, error: setsError} = await supabase
    .from('pushup_sets')
    .select('reps')
    .eq('user_id', userId)
    .eq('mode', mode)
    .eq('workout_id', latest.workout_id)
    .lt('created_at', beforeIso);

  if (setsError) {
    throw setsError;
  }
  return sets?.length ? sets.reduce((sum, set) => sum + set.reps, 0) : null;
};

/** 한 번에 최대 횟수를 재는 모드. 최고 기록은 이 모드들끼리 함께 비교한다 */
const SINGLE_MAX_MODES: WorkoutMode[] = ['challenge', 'program_test'];

export const getBestSetBefore = async (
  beforeIso: string,
  mode?: WorkoutMode,
): Promise<number | null> => {
  const userId = await getUserId();
  const query = supabase
    .from('pushup_sets')
    .select('reps')
    .eq('user_id', userId);
  if (mode && SINGLE_MAX_MODES.includes(mode)) {
    // 챌린지(한 번에 몇 개?)와 100개 테스트는 둘 다 '한 번에 최대'라 같은 기록으로 비교한다
    query.in('mode', SINGLE_MAX_MODES);
  } else if (mode) {
    query.eq('mode', mode);
  }

  const {data, error} = await query
    .lt('created_at', beforeIso)
    .order('reps', {ascending: false})
    .limit(1)
    .maybeSingle<Pick<PushupSetData, 'reps'>>();

  if (error) {
    throw error;
  }
  return data?.reps ?? null;
};
