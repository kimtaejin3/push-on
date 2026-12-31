import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import {
  isCachedEventValid,
  type AppEvent,
  type EventStatus,
} from '../domain/event';
import {supabase} from '../lib/supabase';

export type {AppEvent, EventStatus};

const ACTIVE_EVENT_CACHE_KEY = 'active-app-event-cache';

const readCachedActiveEvent = async (): Promise<AppEvent | null> => {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_EVENT_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as AppEvent;
    return isCachedEventValid(parsed, Platform.OS) ? parsed : null;
  } catch {
    return null;
  }
};

const writeCachedActiveEvent = async (event: AppEvent | null): Promise<void> => {
  try {
    if (event) {
      await AsyncStorage.setItem(ACTIVE_EVENT_CACHE_KEY, JSON.stringify(event));
    } else {
      await AsyncStorage.removeItem(ACTIVE_EVENT_CACHE_KEY);
    }
  } catch {
    // 캐시 저장 실패는 무시한다
  }
};

/**
 * 현재 플랫폼에 노출할 활성 이벤트를 1개 조회한다.
 * 홈 화면이 깨지지 않도록 절대 throw 하지 않고, 네트워크 실패 시 유효한 캐시를 돌려준다.
 */
export const fetchActiveEvent = async (): Promise<AppEvent | null> => {
  try {
    const {data, error} = await supabase
      .from('app_events')
      .select('*')
      .eq('active', true)
      .in('platform', ['all', Platform.OS])
      .order('priority', {ascending: false})
      .order('start_at', {ascending: false})
      .limit(1)
      .maybeSingle<AppEvent>();

    if (error) {
      console.warn('이벤트 조회 실패:', error);
      return readCachedActiveEvent();
    }

    await writeCachedActiveEvent(data ?? null);
    return data ?? null;
  } catch (error) {
    console.warn('이벤트 조회 중 오류:', error);
    return readCachedActiveEvent();
  }
};

/** ID 로 이벤트 1개를 조회한다. 실패 시 같은 ID 의 유효한 캐시가 있으면 돌려준다 */
export const fetchEventById = async (
  eventId: string,
): Promise<AppEvent | null> => {
  try {
    const {data, error} = await supabase
      .from('app_events')
      .select('*')
      .eq('id', eventId)
      .maybeSingle<AppEvent>();

    if (error) {
      throw error;
    }
    return data ?? null;
  } catch (error) {
    const cached = await readCachedActiveEvent();
    if (cached && cached.id === eventId) {
      return cached;
    }
    throw error;
  }
};

/** 현재 사용자의 이벤트 진행도·응모 상태를 조회한다 */
export const fetchEventStatus = async (
  eventId: string,
): Promise<EventStatus | null> => {
  const {data, error} = await supabase.rpc('get_event_status', {
    p_event_id: eventId,
  });

  if (error) {
    throw error;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return null;
  }
  return row as EventStatus;
};

/** 이벤트 응모를 제출한다. 서버 트리거가 기간·로그인·미션 달성을 최종 검증한다 */
export const submitEventEntry = async (
  eventId: string,
  contact: string,
): Promise<void> => {
  const {
    data: {session},
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.user?.id) {
    throw {code: 'P0001', message: 'login required'};
  }

  const {error} = await supabase.from('event_entries').insert({
    event_id: eventId,
    user_id: session.user.id,
    contact: contact.trim(),
    consent_at: new Date().toISOString(),
  });

  if (error) {
    throw error;
  }
};
