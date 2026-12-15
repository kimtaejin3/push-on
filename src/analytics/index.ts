import {AppState, Platform} from 'react-native';
import PostHog from 'posthog-react-native';
import {POSTHOG_KEY} from '@env';
import {getCurrentAppVersion} from '../utils/version';
import {createScreenTimer} from './screenTimer';

/**
 * 앱 안 행동 분석(PostHog, 미국 리전).
 * 보내는 것: 누른 버튼 이름, 본 화면과 머문 시간, 운동 시작·완료·중단, 로그인 방법, 결제 화면 결과.
 * 보내지 않는 것: 이메일·닉네임, 얼굴·카메라 데이터, 화면 녹화. 사용자는 Supabase 계정 ID 로만 구분한다.
 * 화면 글자를 통째로 보내는 SDK 자동 터치 수집은 쓰지 않는다.
 */
type Events = {
  button_tapped: {button: string};
  screen_left: {left_screen: string; seconds: number; reason: 'navigate' | 'background'};
  /** 시스템 권한 창에 처음 답했을 때. tracking 은 iOS 앱 추적 허용 */
  permission_answered: {permission: 'camera' | 'notification' | 'tracking'; granted: boolean};
  workout_started: {mode: WorkoutMode; manual_counting: boolean};
  workout_completed: {mode: WorkoutMode; reps: number; seconds: number; sets: number};
  workout_abandoned: {mode: WorkoutMode; reps: number; seconds: number};
  /** 100개 챌린지 하루치 판정 */
  program_day_finished: {week: number; day: number; level: number; passed: boolean};
  /** 내비게이션 화면이 아니라 위에 뜨는 창 */
  overlay_shown: {overlay: 'login_prompt' | 'streak_celebration' | 'achievement_celebration' | 'interstitial_ad'};
  /** 알림을 눌러 앱에 왔을 때 */
  notification_opened: {kind: string};
  login_finished: {provider: string; result: 'success' | 'cancelled' | 'failed' | 'exists'};
  paywall_opened: {};
  paywall_closed: {outcome: string};
};

export type WorkoutMode = 'challenge' | 'program_test' | 'program' | 'sets';

// 개발 빌드의 조작이 실제 사용자 데이터에 섞이지 않게 릴리스 빌드에서만 보낸다
const client =
  POSTHOG_KEY && !__DEV__
    ? new PostHog(POSTHOG_KEY, {
        host: 'https://us.i.posthog.com',
        captureAppLifecycleEvents: true,
        enableSessionReplay: false,
        disableSurveys: true,
        disableRemoteFeatureFlags: true,
        customAppProperties: properties => ({
          ...properties,
          $app_name: 'PushOn',
          $app_version: getCurrentAppVersion(),
          $app_build: getCurrentAppVersion(),
        }),
      })
    : null;

const timer = createScreenTimer({
  onEnter: screen => {
    client?.screen(screen)?.catch(() => {});
  },
  onLeave: (screen, seconds, reason) =>
    track('screen_left', {left_screen: screen, seconds, reason}),
});

/** 이벤트 하나를 보낸다. 분석 때문에 앱이 멈추면 안 되므로 어떤 실패도 던지지 않는다 */
export function track<E extends keyof Events>(event: E, properties: Events[E]): void {
  try {
    client?.capture(event, {screen: timer.current(), ...properties});
  } catch (error) {
    console.warn('[분석] 전송 실패:', error);
  }
}

/** 지금 보고 있는 화면을 알린다. 같은 화면이면 아무 일도 하지 않는다 */
export const trackScreen = (screen: string | undefined): void => {
  if (screen) {
    timer.enter(screen);
  }
};

/** 앱을 내리고 올릴 때 머문 시간을 끊어 잰다. 돌려받은 함수로 끊는다 */
export const watchAppState = (): (() => void) => {
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'background') {
      timer.background();
      client?.flush()?.catch(() => {});
    } else if (state === 'active') {
      timer.foreground();
    }
  });
  return () => subscription.remove();
};

let identifiedUserId: string | null = null;

/**
 * 이벤트를 계정에 묶는다. 게스트가 로그인을 연결하면 ID 가 그대로라 앞 행동과 이어진다.
 * 다른 계정으로 바뀌면 앞 계정과 섞이지 않게 초기화한다.
 */
export const identifyUser = (user: {
  id: string;
  isGuest: boolean;
  isPro: boolean;
  /** 계정 생성 시각. SDK 의 '설치' 이벤트는 기존 사용자의 업데이트에도 나와, 신규는 이 값으로 가린다 */
  createdAt: string;
}): void => {
  const {id: userId, isGuest, isPro, createdAt} = user;
  try {
    if (identifiedUserId && identifiedUserId !== userId) {
      client?.reset();
    }
    identifiedUserId = userId;
    client?.identify(userId, {
      $set: {is_guest: isGuest, is_pro: isPro, platform: Platform.OS},
      $set_once: {account_created_at: createdAt},
    });
  } catch (error) {
    console.warn('[분석] 계정 연결 실패:', error);
  }
};
