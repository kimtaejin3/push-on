import {Platform} from 'react-native';
import {supabase} from '../lib/supabase';

/**
 * 앱 버전 정보 인터페이스
 * Supabase의 app_versions / app_versions_ios 와 매핑됩니다
 */
export interface AppVersion {
  version: string; // 버전 번호 (예: "0.0.1")
  force_update: boolean; // 강제 업데이트 여부
  release_notes: string | null; // 업데이트 노트
}

/**
 * Supabase에서 현재 플랫폼의 최신 앱 버전 정보를 조회합니다
 *
 * @returns 최신 버전 정보 또는 null (에러 시)
 *
 * 작동 원리:
 * 1. Android는 app_versions, iOS는 app_versions_ios에서 현재 플랫폼 또는 NULL 행만 필터링해
 *    created_at 기준으로 최신 1행을 조회한다
 * 2. 에러 발생 시 null 반환 (앱은 계속 작동)
 */
export const getLatestAppVersion = async (
  platform: string = Platform.OS,
): Promise<AppVersion | null> => {
  if (platform !== 'ios' && platform !== 'android') {
    return null;
  }

  const source = platform === 'ios' ? 'app_versions_ios' : 'app_versions';

  try {
    const {data, error} = await supabase
      .from(source)
      .select('version, force_update, release_notes')
      .or(`platform.is.null,platform.eq.${platform}`)
      .order('created_at', {ascending: false})
      .limit(1)
      .maybeSingle<AppVersion>();

    if (error) {
      // 데이터가 없거나 에러 발생 시
      console.warn('앱 버전 조회 실패:', error.message);
      return null;
    }

    return data ?? null;
  } catch (error) {
    // 예상치 못한 에러 (네트워크 등)
    console.error('앱 버전 조회 중 예외 발생:', error);
    return null;
  }
};

