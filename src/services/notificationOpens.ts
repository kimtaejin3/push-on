import notifee, {EventType, type Event} from '@notifee/react-native';
import {track} from '../analytics';

/** 알림 ID 에서 순번을 빼고 종류만 남긴다 (예: workout-reminder-3 → workout-reminder, streak-0-evening → streak-evening) */
export const notificationKind = (id: string | undefined): string =>
  id?.replace(/-\d+/g, '') || 'unknown';

const handle = ({type, detail}: Event) => {
  if (type === EventType.PRESS) {
    track('notification_opened', {kind: notificationKind(detail.notification?.id)});
  }
};

/** 앱이 떠 있거나(iOS 는 꺼져 있던 때도) 알림을 누른 것을 분석에 남긴다 */
export const watchNotificationOpens = (): (() => void) => notifee.onForegroundEvent(handle);

/** Android 는 앱이 뒤에 있거나 꺼져 있을 때의 누름이 여기로 온다. index.js 에서 한 번 부른다 */
export const registerBackgroundNotificationOpens = (): void =>
  notifee.onBackgroundEvent(async event => handle(event));
