import {loadPendingSaves} from '../utils/pendingSaves';
import {getAchievementSource} from './achievements';

/**
 * 지금 게스트 계정에 잃을 기록이 있는지 (서버의 세트·프로그램, 아직 못 보낸 운동).
 * 확인하지 못하면 있다고 본다 — 말없이 기록을 잃게 하지 않는다.
 */
export const guestHasRecords = async (userId: string): Promise<boolean> => {
  try {
    const [source, pending] = await Promise.all([getAchievementSource(), loadPendingSaves()]);
    return (
      source.sets.length > 0 ||
      source.programs.length > 0 ||
      pending.some(item => item.userId === userId)
    );
  } catch (error) {
    console.warn('게스트 기록 확인 실패:', error);
    return true;
  }
};
