import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'guest-backup-nudge-snoozed-until';
/** 닫으면 이만큼 다시 안 보여 준다 */
export const SNOOZE_DAYS = 7;

/** 홈의 '기록 보관' 카드를 지금 보여 줘도 되는지. 읽기 실패면 보여 준다 */
export const isGuestNudgeSnoozed = async (now = Date.now()): Promise<boolean> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const until = raw ? Number(raw) : 0;
    return Number.isFinite(until) && until > now;
  } catch {
    return false;
  }
};

export const snoozeGuestNudge = async (now = Date.now()): Promise<void> => {
  await AsyncStorage.setItem(KEY, String(now + SNOOZE_DAYS * 86400000));
};

/** 운동 뒤 전체 화면 로그인 권유를 마지막으로 보여 준 시점(운동한 날 수). 계정마다 따로 */
const promptKey = (userId: string) => `guest-login-prompt-shown:${userId}`;

export const loadGuestPromptShown = async (userId: string): Promise<number> => {
  try {
    const value = Number(await AsyncStorage.getItem(promptKey(userId)));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
};

export const saveGuestPromptShown = async (userId: string, day: number): Promise<void> => {
  await AsyncStorage.setItem(promptKey(userId), String(day));
};
