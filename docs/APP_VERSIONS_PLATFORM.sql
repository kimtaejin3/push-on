-- PushOn app_versions 플랫폼 분리 마이그레이션 (iOS / Android)
-- 재실행 가능(idempotent). Supabase SQL Editor 에서 테이블 소유자(postgres)로 실행한다.
-- 주의: 이 파일은 스키마·RLS·뷰·권한만 변경하며, 실제 버전 행을 INSERT/UPDATE/DELETE 하지 않는다.
--       새 버전 행 등록은 스토어 공개 뒤 UPDATE_APP_VERSION_X.Y.Z.sql 로 실행한다.
--
-- 기존 제약 변경 안내:
-- - 기존 version 단독 UNIQUE 제약(app_versions_version_key)을 제거하고
--   (version, coalesce(platform, 'all')) 복합 고유 인덱스로 대체한다.
-- - 따라서 예전 UPDATE_APP_VERSION_*.sql 의 `ON CONFLICT (version)` 은 더 이상 동작하지 않는다.
--   앞으로는 아래 주석 예시처럼 `platform` 컬럼과
--   `ON CONFLICT (version, (coalesce(platform, 'all')))` 를 사용하는 새 INSERT 문을 써야 한다.

begin;

-- 1. nullable platform 컬럼 추가 (NULL = iOS/Android 공통, 기존 행은 NULL 유지)
alter table public.app_versions
  add column if not exists platform text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.app_versions'::regclass
      and conname = 'app_versions_platform_check'
  ) then
    alter table public.app_versions
      add constraint app_versions_platform_check
      check (platform in ('ios', 'android'));
  end if;
end
$$;

-- 2. version 단독 UNIQUE 제약 제거 → (version, coalesce(platform, 'all')) 복합 고유 인덱스
alter table public.app_versions
  drop constraint if exists app_versions_version_key;

create unique index if not exists app_versions_version_platform_key
  on public.app_versions (version, coalesce(platform, 'all'));

-- 3. 기존 Android 앱 보호: app_versions 직접 조회 시 NULL 또는 android 행만 노출
--    기존 앱은 별도 헤더나 플랫폼 필터를 보내지 않으므로 RLS 로 보호한다.
alter table public.app_versions enable row level security;

drop policy if exists "Anyone can read app versions" on public.app_versions;
drop policy if exists "app_versions_select_android_or_all" on public.app_versions;
create policy "app_versions_select_android_or_all"
  on public.app_versions
  for select
  to anon, authenticated
  using (platform is null or platform = 'android');

-- 4. iOS 전용 읽기 전용 뷰 (소유자 권한으로 조회, security_barrier 적용)
--    기본 권한이 새 객체 전체 권한을 줄 수 있으므로 PUBLIC/anon/authenticated 의 모든 권한을 회수한 뒤
--    SELECT 권한만 부여한다. service_role 도 조회할 수 있게 SELECT 를 부여한다.
create or replace view public.app_versions_ios
with (security_invoker = false, security_barrier = true) as
select
  id,
  version,
  force_update,
  release_notes,
  created_at,
  platform
from public.app_versions
where platform is null or platform = 'ios';

revoke all on public.app_versions_ios from public, anon, authenticated;
grant select on public.app_versions_ios to anon, authenticated, service_role;

-- 5. PostgREST 스키마 캐시 갱신
notify pgrst, 'reload schema';

commit;

-- =============================================================================
-- 사용 예시 (실제 스토어 공개 뒤 별도 실행 — 예전 ON CONFLICT (version) 사용 금지)
-- =============================================================================
--
-- [예시 1] iOS 전용 버전 등록 (App Store 공개 뒤):
-- insert into public.app_versions (version, platform, force_update, release_notes)
-- values (
--   '1.9.3',
--   'ios',
--   false,
--   '• iOS에서도 앱 안에서 업데이트 안내를 받을 수 있어요'
-- )
-- on conflict (version, (coalesce(platform, 'all'))) do update set
--   force_update = excluded.force_update,
--   release_notes = excluded.release_notes,
--   created_at = now();
--
-- [예시 2] Android 전용 버전 등록 (Play 스토어 공개 뒤):
-- insert into public.app_versions (version, platform, force_update, release_notes)
-- values (
--   '1.9.3',
--   'android',
--   false,
--   '• 업데이트 확인이 더 안정적으로 동작하도록 개선했어요'
-- )
-- on conflict (version, (coalesce(platform, 'all'))) do update set
--   force_update = excluded.force_update,
--   release_notes = excluded.release_notes,
--   created_at = now();
--
-- [예시 3] iOS·Android 공통 버전 등록 (platform = NULL, 양쪽 스토어 공개 뒤):
-- insert into public.app_versions (version, platform, force_update, release_notes)
-- values (
--   '1.9.3',
--   null,
--   false,
--   '• iOS·Android 공통 업데이트 안내'
-- )
-- on conflict (version, (coalesce(platform, 'all'))) do update set
--   force_update = excluded.force_update,
--   release_notes = excluded.release_notes,
--   created_at = now();
