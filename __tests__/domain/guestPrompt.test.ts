import {guestPromptDue, latestPromptDay} from '../../src/domain/guestPrompt';

describe('게스트 로그인 권유 시점', () => {
  it('운동한 날 1·3·7·14·30일, 그 뒤로 30일마다', () => {
    expect([0, 1, 2, 3, 6, 7, 13, 14, 29, 30, 59, 60, 95].map(latestPromptDay)).toEqual([
      0, 1, 1, 3, 3, 7, 7, 14, 14, 30, 30, 60, 90,
    ]);
  });
  it('첫 운동 뒤 바로 권한다', () => {
    expect(guestPromptDue(1, 0)).toBe(1);
  });
  it('이미 보여 준 시점이면 다음 시점까지 다시 띄우지 않는다', () => {
    expect(guestPromptDue(2, 1)).toBeNull();
    expect(guestPromptDue(3, 1)).toBe(3);
    expect(guestPromptDue(5, 3)).toBeNull();
  });
  it('오래 안 열어 여러 시점을 건너뛰었으면 가장 최근 시점 한 번만', () => {
    expect(guestPromptDue(16, 1)).toBe(14);
  });
  it('기록이 없으면 띄우지 않는다', () => {
    expect(guestPromptDue(0, 0)).toBeNull();
  });
});
