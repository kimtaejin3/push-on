/**
 * 업적: 누적 개수 레벨과 배지.
 * 서버를 바꾸지 않고 내 운동 기록(세트·날짜·100개 프로그램)만으로 폰에서 계산한다.
 */

/** 배지 메달 아이콘. ui/Icon 의 이름과 같다 */
export type AchievementIcon =
  | 'footprints'
  | 'flag'
  | 'flame'
  | 'calendar-heart'
  | 'crown'
  | 'zap'
  | 'biceps-flexed'
  | 'rocket'
  | 'gem'
  | 'sprout'
  | 'mountain'
  | 'star'
  | 'infinity'
  | 'sunrise'
  | 'moon'
  | 'target'
  | 'route'
  | 'trophy';

export type BadgeTier = 'bronze' | 'silver' | 'gold';

export type BadgeCategory = 'start' | 'streak' | 'power' | 'volume' | 'special';

export const CATEGORY_LABEL: Record<BadgeCategory, string> = {
  start: '첫걸음',
  streak: '꾸준함',
  power: '힘',
  volume: '누적',
  special: '특별',
};

/** 업적 계산에 쓰는 내 기록 요약 */
export type AchievementInput = {
  totalReps: number;
  /** 한 번에 최대 (챌린지·100개 테스트) */
  bestSingle: number;
  longestStreak: number;
  workoutDays: number;
  testsDone: number;
  /** 하루 합계 최고 */
  bestDayTotal: number;
  /** 새벽 6시 전(KST)에 운동한 적이 있다 */
  earlyBird: boolean;
  /** 밤 10시 이후(KST)에 운동한 적이 있다 */
  nightOwl: boolean;
  /** 100개 프로그램에서 도달한 가장 높은 주차 (없으면 0) */
  programWeek: number;
  programCompleted: boolean;
};

export const EMPTY_INPUT: AchievementInput = {
  totalReps: 0,
  bestSingle: 0,
  longestStreak: 0,
  workoutDays: 0,
  testsDone: 0,
  bestDayTotal: 0,
  earlyBird: false,
  nightOwl: false,
  programWeek: 0,
  programCompleted: false,
};

export type Badge = {
  id: string;
  title: string;
  /** 무엇을 하면 받는지 */
  description: string;
  category: BadgeCategory;
  tier: BadgeTier;
  icon: AchievementIcon;
  /** 목표치와 단위. 예/아니오 배지는 target 1 */
  target: number;
  unit: string;
  value: (input: AchievementInput) => number;
};

const flag = (on: boolean) => (on ? 1 : 0);

export const BADGES: Badge[] = [
  // 첫걸음
  {id: 'first-workout', title: '첫 푸쉬업', description: '처음으로 운동을 기록해요', category: 'start', tier: 'bronze', icon: 'footprints', target: 1, unit: '번', value: i => flag(i.totalReps > 0)},
  {id: 'first-test', title: '실력 측정', description: '100개 챌린지 테스트를 처음 해요', category: 'start', tier: 'bronze', icon: 'target', target: 1, unit: '번', value: i => Math.min(i.testsDone, 1)},
  {id: 'days-10', title: '열 번째 날', description: '운동한 날이 10일이 돼요', category: 'start', tier: 'silver', icon: 'flag', target: 10, unit: '일', value: i => i.workoutDays},
  // 꾸준함 (최장 스트릭)
  {id: 'streak-3', title: '불씨', description: '3일 연속 운동해요', category: 'streak', tier: 'bronze', icon: 'flame', target: 3, unit: '일', value: i => i.longestStreak},
  {id: 'streak-7', title: '일주일 불꽃', description: '7일 연속 운동해요', category: 'streak', tier: 'bronze', icon: 'flame', target: 7, unit: '일', value: i => i.longestStreak},
  {id: 'streak-14', title: '2주의 약속', description: '14일 연속 운동해요', category: 'streak', tier: 'silver', icon: 'calendar-heart', target: 14, unit: '일', value: i => i.longestStreak},
  {id: 'streak-30', title: '한 달의 습관', description: '30일 연속 운동해요', category: 'streak', tier: 'gold', icon: 'calendar-heart', target: 30, unit: '일', value: i => i.longestStreak},
  {id: 'streak-100', title: '백일의 왕', description: '100일 연속 운동해요', category: 'streak', tier: 'gold', icon: 'crown', target: 100, unit: '일', value: i => i.longestStreak},
  // 힘 (한 번에 최대)
  {id: 'single-20', title: '스무 개 돌파', description: '쉬지 않고 한 번에 20개', category: 'power', tier: 'bronze', icon: 'zap', target: 20, unit: '개', value: i => i.bestSingle},
  {id: 'single-40', title: '단단한 팔', description: '쉬지 않고 한 번에 40개', category: 'power', tier: 'silver', icon: 'biceps-flexed', target: 40, unit: '개', value: i => i.bestSingle},
  {id: 'single-60', title: '강철 체력', description: '쉬지 않고 한 번에 60개', category: 'power', tier: 'gold', icon: 'rocket', target: 60, unit: '개', value: i => i.bestSingle},
  {id: 'single-100', title: '백 개의 전설', description: '쉬지 않고 한 번에 100개', category: 'power', tier: 'gold', icon: 'gem', target: 100, unit: '개', value: i => i.bestSingle},
  // 누적
  {id: 'total-100', title: '첫 100개', description: '누적 100개를 채워요', category: 'volume', tier: 'bronze', icon: 'sprout', target: 100, unit: '개', value: i => i.totalReps},
  {id: 'total-1000', title: '천 개의 산', description: '누적 1,000개를 채워요', category: 'volume', tier: 'silver', icon: 'mountain', target: 1000, unit: '개', value: i => i.totalReps},
  {id: 'total-5000', title: '오천 개의 별', description: '누적 5,000개를 채워요', category: 'volume', tier: 'gold', icon: 'star', target: 5000, unit: '개', value: i => i.totalReps},
  {id: 'total-10000', title: '만 개의 끝없음', description: '누적 10,000개를 채워요', category: 'volume', tier: 'gold', icon: 'infinity', target: 10000, unit: '개', value: i => i.totalReps},
  // 특별
  {id: 'early-bird', title: '새벽형 인간', description: '새벽 6시 전에 운동해요', category: 'special', tier: 'silver', icon: 'sunrise', target: 1, unit: '번', value: i => flag(i.earlyBird)},
  {id: 'night-owl', title: '올빼미', description: '밤 10시 이후에 운동해요', category: 'special', tier: 'bronze', icon: 'moon', target: 1, unit: '번', value: i => flag(i.nightOwl)},
  {id: 'day-200', title: '불태운 하루', description: '하루에 200개를 해요', category: 'special', tier: 'gold', icon: 'zap', target: 200, unit: '개', value: i => i.bestDayTotal},
  {id: 'program-week-3', title: '반환점', description: '100개 챌린지 3주차에 올라요', category: 'special', tier: 'silver', icon: 'route', target: 3, unit: '주차', value: i => i.programWeek},
  {id: 'program-complete', title: '100개 챌린지 완주', description: '100개 챌린지를 끝까지 해내요', category: 'special', tier: 'gold', icon: 'trophy', target: 1, unit: '번', value: i => flag(i.programCompleted)},
];

export type BadgeStatus = {
  badge: Badge;
  earned: boolean;
  /** 목표를 넘지 않게 자른 현재 값 */
  current: number;
  /** 0..1 */
  progress: number;
};

export const evaluateBadges = (input: AchievementInput): BadgeStatus[] =>
  BADGES.map(badge => {
    const raw = Math.max(0, badge.value(input));
    const current = Math.min(raw, badge.target);
    return {badge, earned: raw >= badge.target, current, progress: current / badge.target};
  });

/** 레벨 시작 누적 개수. 인덱스 0 = Lv.1 */
export const LEVEL_FLOORS = [0, 30, 100, 200, 350, 550, 800, 1100, 1500, 2000, 2700, 3600, 4800, 6500, 9000];
export const LEVEL_NAMES = [
  '새싹',
  '첫 근육',
  '꾸준한 팔',
  '단단한 팔',
  '튼튼한 어깨',
  '불꽃 가슴',
  '강철 코어',
  '홈트 고수',
  '푸쉬업 장인',
  '근력 마스터',
  '철인',
  '불굴의 몸',
  '챔피언',
  '레전드 후보',
  '전설',
];
export const MAX_LEVEL = LEVEL_FLOORS.length;

export type LevelInfo = {
  level: number;
  name: string;
  /** 이 레벨이 시작된 누적 개수 */
  floor: number;
  /** 다음 레벨 시작 누적 개수. 최고 레벨이면 null */
  next: number | null;
  /** 이번 레벨 안에서의 진행 0..1 (최고 레벨이면 1) */
  progress: number;
  /** 다음 레벨까지 남은 개수. 최고 레벨이면 0 */
  remaining: number;
};

export const levelFor = (totalReps: number): LevelInfo => {
  const reps = Math.max(0, totalReps);
  let index = 0;
  while (index + 1 < LEVEL_FLOORS.length && reps >= LEVEL_FLOORS[index + 1]) {
    index += 1;
  }
  const floor = LEVEL_FLOORS[index];
  const next = LEVEL_FLOORS[index + 1] ?? null;
  return {
    level: index + 1,
    name: LEVEL_NAMES[index],
    floor,
    next,
    progress: next === null ? 1 : (reps - floor) / (next - floor),
    remaining: next === null ? 0 : next - reps,
  };
};

/** 업적 계산에 쓰는 세트 한 줄 */
export type AchievementSet = {reps: number; mode: string; created_at: string; workout_date: string};

const SINGLE_MAX_MODES = new Set(['challenge', 'program_test']);

/** KST 시(0..23) */
const kstHour = (iso: string): number => (new Date(iso).getUTCHours() + 9) % 24;

/**
 * 세트 목록·최장 스트릭·100개 프로그램 기록을 업적 입력으로 모은다.
 * 시간대 배지는 세트가 저장된 시각(KST)으로 본다.
 */
export const buildAchievementInput = (
  sets: AchievementSet[],
  longestStreak: number,
  programs: {week: number; status: string}[],
): AchievementInput => {
  let totalReps = 0;
  let bestSingle = 0;
  let testsDone = 0;
  let earlyBird = false;
  let nightOwl = false;
  const dayTotals = new Map<string, number>();
  for (const set of sets) {
    if (!(set.reps > 0)) {
      continue;
    }
    totalReps += set.reps;
    if (SINGLE_MAX_MODES.has(set.mode)) {
      bestSingle = Math.max(bestSingle, set.reps);
    }
    if (set.mode === 'program_test') {
      testsDone += 1;
    }
    const hour = kstHour(set.created_at);
    if (hour >= 3 && hour < 6) {
      earlyBird = true;
    }
    if (hour >= 22 || hour < 3) {
      nightOwl = true;
    }
    dayTotals.set(set.workout_date, (dayTotals.get(set.workout_date) ?? 0) + set.reps);
  }
  return {
    totalReps,
    bestSingle,
    longestStreak,
    workoutDays: dayTotals.size,
    testsDone,
    bestDayTotal: Math.max(0, ...dayTotals.values()),
    earlyBird,
    nightOwl,
    programWeek: Math.max(0, ...programs.map(p => p.week)),
    programCompleted: programs.some(p => p.status === 'completed'),
  };
};

/** 축하할 것: 레벨업(있으면 먼저)과 새로 딴 배지 */
export type AchievementNews = {
  levelUp: LevelInfo | null;
  badges: Badge[];
};

/**
 * 지난번 본 상태(seen)와 비교해 새로 축하할 것을 고른다.
 * seen 이 null(처음)이면 지금까지 딴 배지를 모두 새로 딴 것으로 본다. 레벨업은 Lv.2 이상일 때만.
 */
export const findNews = (
  input: AchievementInput,
  seen: {badgeIds: string[]; level: number} | null,
): AchievementNews => {
  const level = levelFor(input.totalReps);
  const seenIds = new Set(seen?.badgeIds ?? []);
  const seenLevel = seen?.level ?? 1;
  const tierRank: Record<BadgeTier, number> = {gold: 0, silver: 1, bronze: 2};
  const badges = evaluateBadges(input)
    .filter(s => s.earned && !seenIds.has(s.badge.id))
    .map(s => s.badge)
    // 연출은 높은 등급부터 — 가장 멋진 걸 먼저 보여 준다
    .sort((a, b) => tierRank[a.tier] - tierRank[b.tier]);
  return {levelUp: level.level > seenLevel ? level : null, badges};
};

export const hasNews = (news: AchievementNews): boolean =>
  news.levelUp !== null || news.badges.length > 0;
