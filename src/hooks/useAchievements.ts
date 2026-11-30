import {useMemo} from 'react';
import {queryOptions, useQuery} from '@tanstack/react-query';
import {
  buildAchievementInput,
  evaluateBadges,
  levelFor,
  type AchievementInput,
  type BadgeStatus,
  type LevelInfo,
} from '../domain/achievements';
import {computeStreak} from '../domain/streak';
import {getAchievementSource} from '../remote/achievements';
import {queryKeys} from '../tanstack-query/queryKeys';
import {formatKSTDate} from '../utils/time';
import {useSession} from './useSession';
import {useWorkoutDates} from './useStreak';

/** pushup 아래에 둬 운동 저장 뒤 pushup.all 무효화에 함께 묶인다. 계정을 키에 넣는다 */
export const achievementSourceQuery = (userId: string) =>
  queryOptions({
    queryKey: [...queryKeys.pushup.all, 'achievements', userId] as const,
    queryFn: getAchievementSource,
    enabled: !!userId,
  });

/** 최장 스트릭. 날짜를 모르면 0 */
export const longestStreakOf = (dates: string[] | null): number =>
  dates && dates.length ? computeStreak(dates, formatKSTDate(new Date())).longest : 0;

export type Achievements = {
  input: AchievementInput;
  level: LevelInfo;
  badges: BadgeStatus[];
  earnedCount: number;
};

/** 내 레벨·배지. 기록을 아직 못 받았으면 null */
export const useAchievements = (): {data: Achievements | null; isError: boolean; refetch: () => void} => {
  const {user} = useSession();
  const source = useQuery(achievementSourceQuery(user?.id ?? ''));
  const dates = useWorkoutDates();
  const data = useMemo(() => {
    if (!source.data) {
      return null;
    }
    const input = buildAchievementInput(source.data.sets, longestStreakOf(dates), source.data.programs);
    const badges = evaluateBadges(input);
    return {
      input,
      level: levelFor(input.totalReps),
      badges,
      earnedCount: badges.filter(b => b.earned).length,
    };
  }, [source.data, dates]);
  return {data, isError: source.isError, refetch: source.refetch};
};
