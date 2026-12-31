import {
  formatEventPeriodKST,
  formatEventRules,
  getEntryStatusLabel,
  getEventParticipation,
  isCachedEventValid,
  mapEventEntryError,
  validateEventContact,
  type AppEvent,
  type EventStatus,
} from '../../src/domain/event';

const baseEvent: AppEvent = {
  id: 'evt-1',
  slug: 'newyear-2027',
  active: true,
  start_at: '2027-01-01T00:00:00+09:00',
  end_at: '2027-01-31T23:59:59+09:00',
  title: '2027 새해 300개 챌린지',
  subtitle: '누적 300개 달성하고 아메리카노 받기',
  image_url: 'https://example.com/banner.png',
  body: '새해 첫 달 300개 도전',
  rules: '규정 본문',
  cta_label: '응모하기',
  link_url: null,
  mission_type: 'cumulative_reps',
  mission_target: 300,
  prize_text: '메가MGC커피 아이스 아메리카노 기프티콘',
  winner_count: 10,
  requires_login: true,
  entry_enabled: true,
  entry_deadline: null,
  priority: 10,
  platform: 'all',
  created_at: '2026-12-30T00:00:00Z',
  updated_at: '2026-12-30T00:00:00Z',
};

const baseStatus: EventStatus = {
  progress: 120,
  target: 300,
  completed: false,
  entered: false,
  entry_status: null,
  is_guest: false,
};

const BEFORE = Date.parse('2026-12-31T23:00:00+09:00');
const DURING = Date.parse('2027-01-15T12:00:00+09:00');
const AFTER = Date.parse('2027-02-01T00:00:01+09:00');

describe('getEventParticipation', () => {
  it('게스트는 시작 전·진행 중에 로그인 필요 상태를 반환한다', () => {
    expect(
      getEventParticipation({
        event: baseEvent,
        status: null,
        isGuest: true,
        now: BEFORE,
      }),
    ).toBe('guest');
    expect(
      getEventParticipation({
        event: baseEvent,
        status: {...baseStatus, is_guest: true},
        isGuest: true,
        now: DURING,
      }),
    ).toBe('guest');
  });

  it('게스트여도 이벤트가 끝났으면 종료 상태를 반환한다', () => {
    expect(
      getEventParticipation({
        event: baseEvent,
        status: null,
        isGuest: true,
        now: AFTER,
      }),
    ).toBe('ended_not_achieved');
  });

  it('로그인 계정의 시작 전·진행 중·달성·응모 완료를 구분한다', () => {
    expect(
      getEventParticipation({
        event: baseEvent,
        status: baseStatus,
        isGuest: false,
        now: BEFORE,
      }),
    ).toBe('upcoming');

    expect(
      getEventParticipation({
        event: baseEvent,
        status: baseStatus,
        isGuest: false,
        now: DURING,
      }),
    ).toBe('in_progress');

    expect(
      getEventParticipation({
        event: baseEvent,
        status: {...baseStatus, progress: 300, completed: true},
        isGuest: false,
        now: DURING,
      }),
    ).toBe('achieved');

    expect(
      getEventParticipation({
        event: baseEvent,
        status: {
          ...baseStatus,
          progress: 300,
          completed: true,
          entered: true,
          entry_status: 'pending',
        },
        isGuest: false,
        now: DURING,
      }),
    ).toBe('entered');
  });

  it('종료 뒤 미달성·응모 기한 지남·응모 완료를 구분한다', () => {
    expect(
      getEventParticipation({
        event: baseEvent,
        status: baseStatus,
        isGuest: false,
        now: AFTER,
      }),
    ).toBe('ended_not_achieved');

    expect(
      getEventParticipation({
        event: baseEvent,
        status: {...baseStatus, progress: 300, completed: true},
        isGuest: false,
        now: AFTER,
      }),
    ).toBe('ended_entry_closed');

    expect(
      getEventParticipation({
        event: baseEvent,
        status: {
          ...baseStatus,
          progress: 300,
          completed: true,
          entered: true,
          entry_status: 'sent',
        },
        isGuest: false,
        now: AFTER,
      }),
    ).toBe('ended_entered');
  });

  it('종료 뒤에도 별도 entry_deadline 안이면 응모 가능(achieved)을 반환한다', () => {
    const withGraceDeadline = {
      ...baseEvent,
      entry_deadline: '2027-02-03T23:59:59+09:00',
    };
    expect(
      getEventParticipation({
        event: withGraceDeadline,
        status: {...baseStatus, progress: 300, completed: true},
        isGuest: false,
        now: AFTER,
      }),
    ).toBe('achieved');
  });

  it('entry_enabled 가 꺼져 있으면 달성해도 응모 불가 상태를 반환한다', () => {
    expect(
      getEventParticipation({
        event: {...baseEvent, entry_enabled: false},
        status: {...baseStatus, progress: 300, completed: true},
        isGuest: false,
        now: DURING,
      }),
    ).toBe('ended_entry_closed');
  });
});

describe('이벤트 보조 함수', () => {
  it('기간을 한국 시간 기준으로 포맷한다', () => {
    expect(formatEventPeriodKST(baseEvent.start_at, baseEvent.end_at)).toBe(
      '2027년 1월 1일 ~ 1월 31일',
    );
    expect(
      formatEventPeriodKST(
        '2026-12-25T00:00:00+09:00',
        '2027-01-10T23:59:59+09:00',
      ),
    ).toBe('2026년 12월 25일 ~ 2027년 1월 10일');
  });

  it('캐시 유효 기간과 플랫폼을 검사한다', () => {
    expect(isCachedEventValid(baseEvent, 'ios', DURING)).toBe(true);
    expect(isCachedEventValid(baseEvent, 'ios', BEFORE)).toBe(true);
    expect(isCachedEventValid(baseEvent, 'ios', AFTER)).toBe(false);
    expect(
      isCachedEventValid({...baseEvent, platform: 'android'}, 'ios', DURING),
    ).toBe(false);
  });

  it('규정에 Apple 비후원 문구가 없으면 덧붙인다', () => {
    const withFallback = formatEventRules('1인 1회 응모 가능');
    expect(withFallback).toContain('Apple은 이 이벤트의 후원사가 아니');
    expect(withFallback).toContain('이 이벤트의 주최·후원사는 푸쉬온 개발자입니다.');

    const alreadyIncluded =
      '규정\nApple은 이 이벤트의 후원사가 아니며 이벤트와 관련이 없습니다.';
    expect(formatEventRules(alreadyIncluded)).toBe(alreadyIncluded);
  });

  it('연락처 길이와 응모 상태·에러 문구를 처리한다', () => {
    expect(validateEventContact('1234')).not.toBeNull();
    expect(validateEventContact('010-1234-5678')).toBeNull();
    expect(validateEventContact('a'.repeat(101))).not.toBeNull();

    expect(getEntryStatusLabel(null)).toBe('응모 완료 · 확인 중');
    expect(getEntryStatusLabel('verified')).toBe('확인 완료');
    expect(getEntryStatusLabel('sent')).toBe('기프티콘 발송 완료');
    expect(getEntryStatusLabel('rejected')).toBe(
      '확인 결과 대상에서 제외됐어요',
    );

    expect(mapEventEntryError({code: '23505'})).toContain('이미 응모');
    expect(
      mapEventEntryError({code: 'P0001', message: 'mission not completed'}),
    ).toContain('미션');
    expect(
      mapEventEntryError({code: 'P0001', message: 'login required'}),
    ).toContain('로그인');
    expect(
      mapEventEntryError({code: 'P0001', message: 'event not open'}),
    ).toContain('기간');
    expect(
      mapEventEntryError(new TypeError('Network request failed')),
    ).toContain('인터넷');
  });
});
