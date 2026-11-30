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
