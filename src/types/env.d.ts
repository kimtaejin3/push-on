declare module '@env' {
  export const SUPABASE_URL: string;
  export const SUPABASE_ANON_KEY: string;
  /** PostHog 수집용 공개 키(phc_). 없으면 분석을 보내지 않는다 */
  export const POSTHOG_KEY: string | undefined;
}
