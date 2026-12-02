-- 운영 DB 보안 수정 (2026-12-02) — Supabase SQL Editor 에서 한 번 실행
--
-- 고치는 것
--  1. profiles     : "누구나 모든 작업(true)" → 읽기는 모두(닉네임은 순위표에 공개되고 닉네임 중복 확인이 남의 닉네임을 읽는다),
--                    쓰기·삭제는 본인 행만
--  2. pushup_sets  : "누구나 모든 작업(true)" → 본인 행만 읽기·쓰기·삭제 (앱은 늘 내 기록만 읽는다. 순위표는 SECURITY DEFINER 함수라 영향 없음)
--  3. delete_user_data(target_user_id) : 로그인 안 한 사람(anon)까지 아무 사용자 ID 로 남의 데이터를 지울 수 있었다
--                    → 본인 ID 이거나 service_role(계정 삭제 Edge Function) 일 때만 지운다
--  4. add_daily_pushups : 로그인 안 했거나 말이 안 되는 개수(0 이하·500 초과)면 아무것도 하지 않는다 (순위표 조작 방지)
--
-- 앱 코드는 바꿀 필요 없다 (옛 버전 앱도 그대로 동작). 모두 한 트랜잭션이라 중간에 실패하면 아무것도 바뀌지 않는다.
-- 실행 뒤 맨 아래 '확인' 쿼리로 정책을 볼 수 있다. 되돌리기는 파일 끝 주석 참고.

BEGIN;

-- 1. profiles ---------------------------------------------------------------
DROP POLICY IF EXISTS "Policy with security definer functions" ON public.profiles;

CREATE POLICY profiles_select_all ON public.profiles
  FOR SELECT USING (true);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO authenticated USING (id = auth.uid());

-- 2. pushup_sets ------------------------------------------------------------
DROP POLICY IF EXISTS "Policy with security definer functions" ON public.pushup_sets;

CREATE POLICY pushup_sets_own ON public.pushup_sets
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 3. delete_user_data -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_user_data(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 본인이거나 서버(service_role, 계정 삭제 Edge Function)만 지울 수 있다
  IF COALESCE(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR auth.uid() <> target_user_id) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.pushup_sets WHERE user_id = target_user_id;
  DELETE FROM public.pushup_daily_totals WHERE user_id = target_user_id;
  DELETE FROM public.pushup_programs WHERE user_id = target_user_id;
  DELETE FROM public.profiles WHERE id = target_user_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.delete_user_data(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_data(uuid) TO authenticated, service_role;

-- 4. add_daily_pushups ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_daily_pushups(p_reps integer, p_at timestamp with time zone DEFAULT now())
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.pushup_daily_totals (user_id, date, total_reps)
  SELECT auth.uid(), public.kst_date(p_at), p_reps
  WHERE auth.uid() IS NOT NULL AND p_reps BETWEEN 1 AND 500
  ON CONFLICT (user_id, date)
  DO UPDATE SET total_reps = public.pushup_daily_totals.total_reps + excluded.total_reps;
$$;
REVOKE EXECUTE ON FUNCTION public.add_daily_pushups(integer, timestamp with time zone) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_daily_pushups(integer, timestamp with time zone) TO authenticated, service_role;

COMMIT;

-- 확인 ---------------------------------------------------------------------
-- SELECT tablename, policyname, cmd, roles, qual, with_check FROM pg_policies
--  WHERE schemaname = 'public' AND tablename IN ('profiles', 'pushup_sets') ORDER BY 1, 3;

-- 되돌리기 (문제가 생기면) ----------------------------------------------------
-- BEGIN;
-- DROP POLICY profiles_select_all ON public.profiles; DROP POLICY profiles_insert_own ON public.profiles;
-- DROP POLICY profiles_update_own ON public.profiles; DROP POLICY profiles_delete_own ON public.profiles;
-- CREATE POLICY "Policy with security definer functions" ON public.profiles FOR ALL USING (true);
-- DROP POLICY pushup_sets_own ON public.pushup_sets;
-- CREATE POLICY "Policy with security definer functions" ON public.pushup_sets FOR ALL USING (true);
-- GRANT EXECUTE ON FUNCTION public.delete_user_data(uuid) TO anon;
-- GRANT EXECUTE ON FUNCTION public.add_daily_pushups(integer, timestamp with time zone) TO anon;
-- COMMIT;
