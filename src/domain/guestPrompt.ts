/** 운동한 날이 이만큼 됐을 때 게스트에게 로그인을 권한다. 그 뒤로는 30일마다 */
export const GUEST_PROMPT_DAYS = [1, 3, 7, 14, 30];
const REPEAT_EVERY = 30;

/** workoutDays 까지 지나온 권유 시점 중 가장 늦은 것. 아직 없으면 0 */
export const latestPromptDay = (workoutDays: number): number => {
  const last = GUEST_PROMPT_DAYS[GUEST_PROMPT_DAYS.length - 1];
  if (workoutDays >= last) {
    return Math.floor(workoutDays / REPEAT_EVERY) * REPEAT_EVERY;
  }
  return [...GUEST_PROMPT_DAYS].reverse().find(day => day <= workoutDays) ?? 0;
};

/**
 * 이번 운동 뒤 로그인 권유를 띄울지. 띄울 시점이면 그 시점(운동한 날 수)을, 아니면 null.
 * 이미 보여 준 시점(lastShown)은 다시 띄우지 않는다 — 운동할 때마다 조르지 않게.
 */
export const guestPromptDue = (workoutDays: number, lastShown: number): number | null => {
  const due = latestPromptDay(workoutDays);
  return due > 0 && due > lastShown ? due : null;
};
