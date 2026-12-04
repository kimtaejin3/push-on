import {guestHasRecords} from '../../src/remote/guestRecords';

const mockSource = jest.fn();
const mockPending = jest.fn();
jest.mock('../../src/remote/achievements', () => ({getAchievementSource: () => mockSource()}));
jest.mock('../../src/utils/pendingSaves', () => ({loadPendingSaves: () => mockPending()}));

beforeEach(() => {
  mockSource.mockResolvedValue({sets: [], programs: []});
  mockPending.mockResolvedValue([]);
});

it('서버에도 폰에도 기록이 없으면 false', async () => {
  expect(await guestHasRecords('g')).toBe(false);
});

it.each([
  ['세트', {sets: [{}], programs: []}, []],
  ['프로그램', {sets: [], programs: [{}]}, []],
  ['아직 못 보낸 운동', {sets: [], programs: []}, [{userId: 'g'}]],
])('%s 이 있으면 true', async (_, source, pending) => {
  mockSource.mockResolvedValue(source);
  mockPending.mockResolvedValue(pending);
  expect(await guestHasRecords('g')).toBe(true);
});

it('확인하지 못하면 기록이 있다고 본다 (말없이 잃지 않게)', async () => {
  mockSource.mockRejectedValue(new Error('network'));
  expect(await guestHasRecords('g')).toBe(true);
});
