import {supabase} from '../lib/supabase';
import type {AchievementSet} from '../domain/achievements';

const PAGE = 1000;
/** 한 사람 기록이 이보다 많을 일은 당분간 없다. 넘으면 앞부분만으로 계산한다 */
const MAX_ROWS = 20000;

/** 업적 계산용 내 세트 전부와 100개 프로그램 이력. Supabase 가 한 번에 1,000줄만 주므로 나눠 받는다 */
export const getAchievementSource = async (): Promise<{
  sets: AchievementSet[];
  programs: {week: number; status: string}[];
}> => {
  const {data: auth, error: authError} = await supabase.auth.getUser();
  if (authError) {
    throw authError;
  }
  const userId = auth.user?.id;
  if (!userId) {
    throw new Error('사용자가 로그인되지 않았습니다.');
  }

  const sets: AchievementSet[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const {data, error} = await supabase
      .from('pushup_sets')
      .select('reps,mode,created_at,workout_date')
      .eq('user_id', userId)
      .order('created_at', {ascending: true})
      .range(from, from + PAGE - 1);
    if (error) {
      throw error;
    }
    sets.push(...((data ?? []) as AchievementSet[]));
    if (!data || data.length < PAGE) {
      break;
    }
  }

  const {data: programs, error: programError} = await supabase
    .from('pushup_programs')
    .select('week,status')
    .eq('user_id', userId);
  if (programError) {
    throw programError;
  }
  return {sets, programs: (programs ?? []) as {week: number; status: string}[]};
};
