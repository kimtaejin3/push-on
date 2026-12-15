import {notificationKind} from '../../src/services/notificationOpens';

jest.mock('@notifee/react-native', () => ({__esModule: true, default: {}, EventType: {PRESS: 1}}));

test('알림 ID 에서 요일·순번을 빼고 종류만 남긴다', () => {
  expect(notificationKind('workout-reminder-3')).toBe('workout-reminder');
  expect(notificationKind('streak-0-evening')).toBe('streak-evening');
  expect(notificationKind(undefined)).toBe('unknown');
});
