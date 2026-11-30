import AsyncStorage from '@react-native-async-storage/async-storage';

/** 계정마다 따로 — 다른 계정으로 바꾸면 그 계정 기준으로 다시 축하한다 */
const keyFor = (userId: string) => `achievements-seen:${userId}`;

export type SeenAchievements = {badgeIds: string[]; level: number};

/** 처음이면(저장된 게 없거나 깨졌으면) null */
export const loadSeenAchievements = async (userId: string): Promise<SeenAchievements | null> => {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.badgeIds) || !Number.isFinite(parsed?.level)) {
      return null;
    }
    return {badgeIds: parsed.badgeIds.filter((id: unknown) => typeof id === 'string'), level: parsed.level};
  } catch {
    return null;
  }
};

export const saveSeenAchievements = async (userId: string, seen: SeenAchievements): Promise<void> => {
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(seen));
};
