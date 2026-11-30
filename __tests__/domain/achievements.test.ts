import {
  BADGES,
  EMPTY_INPUT,
  buildAchievementInput,
  evaluateBadges,
  findNews,
  levelFor,
  LEVEL_FLOORS,
  MAX_LEVEL,
} from '../../src/domain/achievements';

const set = (reps: number, mode: string, created_at: string, workout_date = created_at.slice(0, 10)) => ({
  reps,
  mode,
  created_at,
  workout_date,
});

describe('levelFor', () => {
  it('0개는 Lv.1 새싹, 다음 레벨까지 30개', () => {
    expect(levelFor(0)).toMatchObject({level: 1, name: '새싹', floor: 0, next: 30, remaining: 30, progress: 0});
  });
  it('구간 경계에서 다음 레벨로 오른다', () => {
    expect(levelFor(29).level).toBe(1);
    expect(levelFor(30).level).toBe(2);
    expect(levelFor(1208)).toMatchObject({level: 8, floor: 1100, next: 1500, remaining: 292});
  });
  it('최고 레벨은 next null, progress 1', () => {
    expect(levelFor(1_000_000)).toMatchObject({level: MAX_LEVEL, next: null, progress: 1, remaining: 0});
  });
  it('구간은 오름차순', () => {
    expect([...LEVEL_FLOORS].sort((a, b) => a - b)).toEqual(LEVEL_FLOORS);
  });
});

describe('buildAchievementInput', () => {
  it('누적·한 번에 최대(챌린지+테스트)·하루 최고·운동한 날을 모은다', () => {
    const input = buildAchievementInput(
      [
        set(62, 'challenge', '2026-11-27T00:00:00Z'),
        set(65, 'program_test', '2026-11-30T11:26:00Z'),
        set(80, 'program', '2026-11-30T11:00:00Z'),
        set(0, 'program', '2026-11-29T11:00:00Z'),
      ],
      12,
      [{week: 5, status: 'active'}, {week: 2, status: 'abandoned'}],
    );
    expect(input).toMatchObject({
      totalReps: 207,
      bestSingle: 65,
      testsDone: 1,
      workoutDays: 2,
      bestDayTotal: 145,
      longestStreak: 12,
      programWeek: 5,
      programCompleted: false,
    });
  });
  it('시간대는 KST 로 본다 (UTC 20시 = KST 새벽 5시, UTC 13시 = KST 22시)', () => {
    expect(buildAchievementInput([set(5, 'challenge', '2026-11-29T20:00:00Z')], 0, [])).toMatchObject({earlyBird: true, nightOwl: false});
    expect(buildAchievementInput([set(5, 'challenge', '2026-11-29T13:00:00Z')], 0, [])).toMatchObject({earlyBird: false, nightOwl: true});
    expect(buildAchievementInput([set(5, 'challenge', '2026-11-29T03:00:00Z')], 0, [])).toMatchObject({earlyBird: false, nightOwl: false});
  });
  it('기록이 없으면 0', () => {
    expect(buildAchievementInput([], 0, [])).toEqual(EMPTY_INPUT);
  });
});

describe('evaluateBadges', () => {
  it('배지 id 는 겹치지 않는다', () => {
    expect(new Set(BADGES.map(b => b.id)).size).toBe(BADGES.length);
  });
  it('목표에 닿으면 획득, 진행은 목표에서 자른다', () => {
    const statuses = evaluateBadges({...EMPTY_INPUT, bestSingle: 65, totalReps: 50});
    const byId = Object.fromEntries(statuses.map(s => [s.badge.id, s]));
    expect(byId['single-60']).toMatchObject({earned: true, current: 60, progress: 1});
    expect(byId['single-100']).toMatchObject({earned: false, current: 65, progress: 0.65});
    expect(byId['total-100']).toMatchObject({earned: false, current: 50});
    expect(byId['first-workout'].earned).toBe(true);
  });
});

describe('findNews', () => {
  const input = {...EMPTY_INPUT, totalReps: 120, bestSingle: 25, longestStreak: 3, workoutDays: 3};
  it('처음이면 지금까지 딴 배지를 모두, 금→은→동 순으로', () => {
    const news = findNews({...input, bestSingle: 45}, null);
    expect(news.badges.map(b => b.id)).toEqual(['single-40', 'first-workout', 'streak-3', 'single-20', 'total-100']);
    expect(news.levelUp?.level).toBe(3);
  });
  it('이미 본 것은 빼고, 레벨이 같으면 레벨업 없음', () => {
    const news = findNews(input, {badgeIds: ['first-workout', 'streak-3', 'single-20'], level: 3});
    expect(news.badges.map(b => b.id)).toEqual(['total-100']);
    expect(news.levelUp).toBeNull();
  });
  it('아무 기록 없으면 축하할 것 없음', () => {
    expect(findNews(EMPTY_INPUT, null)).toEqual({levelUp: null, badges: []});
  });
});
