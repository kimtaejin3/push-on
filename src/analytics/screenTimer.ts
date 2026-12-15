/** 화면을 떠난 이유. background = 앱을 내림(그 화면에서 이탈) */
export type LeaveReason = 'navigate' | 'background';

type ScreenTimerOptions = {
  onEnter: (screen: string) => void;
  onLeave: (screen: string, seconds: number, reason: LeaveReason) => void;
  now?: () => number;
};

/**
 * 화면마다 머문 시간을 잰다. 앱을 내려 둔 시간은 세지 않는다.
 * 앱을 내리면 그때까지의 시간을 바로 보내고(다시 켜지 않아도 남는다), 돌아오면 0부터 다시 잰다.
 */
export const createScreenTimer = ({onEnter, onLeave, now = Date.now}: ScreenTimerOptions) => {
  let screen: string | null = null;
  let since: number | null = null;

  const leave = (reason: LeaveReason) => {
    if (screen !== null && since !== null) {
      onLeave(screen, Math.max(0, Math.round((now() - since) / 100) / 10), reason);
    }
    since = null;
  };

  return {
    current: () => screen,
    enter: (next: string) => {
      if (next === screen) {
        return;
      }
      leave('navigate');
      screen = next;
      since = now();
      onEnter(next);
    },
    background: () => leave('background'),
    foreground: () => {
      if (screen !== null && since === null) {
        since = now();
      }
    },
  };
};
