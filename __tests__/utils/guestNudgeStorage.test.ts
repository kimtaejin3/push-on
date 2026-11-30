import AsyncStorage from '@react-native-async-storage/async-storage';
import {isGuestNudgeSnoozed, snoozeGuestNudge, SNOOZE_DAYS} from '../../src/utils/guestNudgeStorage';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: jest.fn(async (k: string) => store.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      store.set(k, v);
    }),
  };
});

describe('게스트 기록 보관 카드 미루기', () => {
  const now = Date.UTC(2026, 10, 30);
  it('처음에는 미루지 않았다', async () => {
    await expect(isGuestNudgeSnoozed(now)).resolves.toBe(false);
  });
  it('닫으면 7일 동안 숨기고, 지나면 다시 보여 준다', async () => {
    await snoozeGuestNudge(now);
    await expect(isGuestNudgeSnoozed(now + 86400000)).resolves.toBe(true);
    await expect(isGuestNudgeSnoozed(now + SNOOZE_DAYS * 86400000 + 1)).resolves.toBe(false);
  });
  it('읽기에 실패하면 보여 준다', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk'));
    await expect(isGuestNudgeSnoozed(now)).resolves.toBe(false);
  });
});
