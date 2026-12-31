export type EventMissionType = 'cumulative_reps' | 'workout_days';
export type EventPlatform = 'all' | 'ios' | 'android';
export type EventEntryStatus = 'pending' | 'verified' | 'rejected' | 'sent';

export interface AppEvent {
  id: string;
  slug: string;
  active: boolean;
  start_at: string;
  end_at: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  body: string | null;
  rules: string | null;
  cta_label: string | null;
  link_url: string | null;
  mission_type: EventMissionType;
  mission_target: number;
  prize_text: string | null;
  winner_count: number | null;
  requires_login: boolean;
  entry_enabled: boolean;
  entry_deadline: string | null;
  priority: number;
  platform: EventPlatform;
  created_at: string;
  updated_at: string;
}

export interface EventStatus {
  progress: number;
  target: number;
  completed: boolean;
  entered: boolean;
  entry_status: EventEntryStatus | null;
  is_guest: boolean;
}

export type EventParticipation =
  | 'guest'
  | 'upcoming'
  | 'in_progress'
  | 'achieved'
  | 'entered'
  | 'ended_not_achieved'
  | 'ended_entry_closed'
  | 'ended_entered';

export interface EventParticipationInput {
  event:
    | AppEvent
    | Pick<
        AppEvent,
        | 'start_at'
        | 'end_at'
        | 'requires_login'
        | 'entry_enabled'
        | 'entry_deadline'
      >;
  status:
    | EventStatus
    | Pick<EventStatus, 'completed' | 'entered'>
    | null
    | undefined;
  isGuest: boolean;
  now?: Date | number;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const APPLE_DISCLAIMER_MARKER = 'Apple은 이 이벤트의 후원사가 아니';
const APPLE_DISCLAIMER_FALLBACK =
  'Apple은 이 이벤트의 후원사가 아니며 이벤트와 관련이 없습니다.\n이 이벤트의 주최·후원사는 푸쉬온 개발자입니다.';

export const CONTACT_MIN_LENGTH = 5;
export const CONTACT_MAX_LENGTH = 100;

const toEpochMs = (value: Date | number | undefined): number => {
  if (value instanceof Date) {
    return value.getTime();
  }
  return value ?? Date.now();
};

/**
 * 이벤트와 사용자 상태를 바탕으로 현재 참여 상태를 계산한다.
 * 종료 여부는 end_at 기준이며, 응모 가능 여부는 entry_enabled 와 entry_deadline(없으면 end_at)으로 판정한다.
 */
export function getEventParticipation({
  event,
  status,
  isGuest,
  now,
}: EventParticipationInput): EventParticipation {
  const nowMs = toEpochMs(now);
  const startMs = Date.parse(event.start_at);
  const endMs = Date.parse(event.end_at);
  const entryDeadlineMs = event.entry_deadline
    ? Date.parse(event.entry_deadline)
    : endMs;

  const isEnded = Number.isFinite(endMs) && nowMs > endMs;
  const isUpcoming = Number.isFinite(startMs) && nowMs < startMs;
  const canEnter =
    event.entry_enabled &&
    Number.isFinite(entryDeadlineMs) &&
    nowMs <= entryDeadlineMs;
  const needsLogin = isGuest && event.requires_login;

  if (isEnded) {
    if (status?.entered) {
      return 'ended_entered';
    }
    if (!needsLogin && status?.completed) {
      return canEnter ? 'achieved' : 'ended_entry_closed';
    }
    return 'ended_not_achieved';
  }

  if (needsLogin) {
    return 'guest';
  }

  if (isUpcoming) {
    return 'upcoming';
  }

  if (status?.entered) {
    return 'entered';
  }

  if (status?.completed) {
    return canEnter ? 'achieved' : 'ended_entry_closed';
  }

  return 'in_progress';
}

/** 미션 단위 문자열('개' 또는 '일') */
export const missionUnit = (missionType: EventMissionType): string =>
  missionType === 'workout_days' ? '일' : '개';

const toKSTDateParts = (iso: string) => {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    return null;
  }
  const shifted = new Date(ms + KST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
};

/** 이벤트 기간을 한국 시간 기준으로 '2027년 1월 1일 ~ 1월 31일' 형태로 만든다 */
export function formatEventPeriodKST(startAt: string, endAt: string): string {
  const start = toKSTDateParts(startAt);
  const end = toKSTDateParts(endAt);
  if (!start || !end) {
    return '';
  }
  const startLabel = `${start.year}년 ${start.month}월 ${start.day}일`;
  const endLabel =
    start.year === end.year
      ? `${end.month}월 ${end.day}일`
      : `${end.year}년 ${end.month}월 ${end.day}일`;
  return `${startLabel} ~ ${endLabel}`;
}

/**
 * 네트워크 실패 시 AsyncStorage 캐시를 써도 되는지 확인한다.
 * 비활성·다른 플랫폼·응모 기한까지 모두 지난 캐시는 쓰지 않는다.
 */
export function isCachedEventValid(
  event: AppEvent | null | undefined,
  platform: string,
  now: Date | number = Date.now(),
): event is AppEvent {
  if (!event || !event.active) {
    return false;
  }
  if (event.platform !== 'all' && event.platform !== platform) {
    return false;
  }
  const endMs = Date.parse(event.end_at);
  if (!Number.isFinite(endMs)) {
    return false;
  }
  const deadlineMs = event.entry_deadline
    ? Date.parse(event.entry_deadline)
    : endMs;
  const validUntil = Number.isFinite(deadlineMs)
    ? Math.max(endMs, deadlineMs)
    : endMs;
  return toEpochMs(now) <= validUntil;
}

/** 응모 상태별 표시 문구 */
export function getEntryStatusLabel(
  entryStatus: EventEntryStatus | null | undefined,
): string {
  switch (entryStatus) {
    case 'verified':
      return '확인 완료';
    case 'sent':
      return '기프티콘 발송 완료';
    case 'rejected':
      return '확인 결과 대상에서 제외됐어요';
    default:
      return '응모 완료 · 확인 중';
  }
}

/** 연락처 5~100자 검사. 통과하면 null */
export function validateEventContact(contact: string): string | null {
  const trimmed = contact.trim();
  if (trimmed.length < CONTACT_MIN_LENGTH) {
    return `연락처는 ${CONTACT_MIN_LENGTH}자 이상 입력해 주세요.`;
  }
  if (trimmed.length > CONTACT_MAX_LENGTH) {
    return `연락처는 ${CONTACT_MAX_LENGTH}자 이하로 입력해 주세요.`;
  }
  return null;
}

/**
 * 공식 규정 문구. Apple 비후원 고지가 빠졌으면 뒤에 덧붙여 항상 보이게 한다.
 */
export function formatEventRules(rules: string | null | undefined): string {
  const trimmed = rules?.trim() ?? '';
  if (trimmed.includes(APPLE_DISCLAIMER_MARKER)) {
    return trimmed;
  }
  return trimmed
    ? `${trimmed}\n\n${APPLE_DISCLAIMER_FALLBACK}`
    : APPLE_DISCLAIMER_FALLBACK;
}

/** 응모 제출 실패 에러를 사용자가 이해하기 쉬운 한국어 안내로 바꾼다 */
export function mapEventEntryError(error: unknown): string {
  const err = error as {code?: string; message?: string} | null | undefined;
  const code = err?.code ?? '';
  const message = (err?.message ?? '').toLowerCase();

  if (code === '23505' || message.includes('duplicate key')) {
    return '이미 응모한 이벤트예요.';
  }
  if (message.includes('mission not completed')) {
    return '아직 미션을 달성하지 못했어요. 목표를 채운 뒤 다시 응모해 주세요.';
  }
  if (message.includes('login required')) {
    return '로그인한 계정으로만 응모할 수 있어요.';
  }
  if (message.includes('event not open')) {
    return '지금은 응모할 수 있는 기간이 아니에요.';
  }
  if (
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    message.includes('network')
  ) {
    return '인터넷 연결을 확인하고 다시 시도해 주세요.';
  }
  return '응모하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
}
