-- 리더보드에 레벨 메달 표시 (2026-11-30)
-- 순위 RPC 3개(일·월·연)에 lifetime_reps(지금까지 누적 개수)를 더한다. 앱은 이 값으로 레벨(Lv.1~15)을 그린다.
-- 시드(가짜 유저) UNION 과 app_config.leaderboard_seeds_enabled 스위치는 그대로 유지한다.
-- 반환 열이 바뀌어 CREATE OR REPLACE 로는 안 되고 DROP 뒤 다시 만든다 (한 트랜잭션).
-- 옛 버전 앱은 새 열을 무시하고, 새 앱은 이 열이 없으면 메달 없이 보여 주므로 실행 순서는 상관없다.
-- 되돌리기: admin.function_backups 에 원본이 있다 (LEADERBOARD_SEEDS.sql 참고).

BEGIN;

-- 사람별 누적 개수: 실제 유저(pushup_daily_totals) ∪ 보이는 시드
CREATE OR REPLACE FUNCTION leaderboard_lifetime_totals()
RETURNS TABLE (id uuid, reps bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pdt.user_id, sum(pdt.total_reps)::bigint
  FROM pushup_daily_totals pdt
  GROUP BY pdt.user_id
  UNION ALL
  SELECT s.seed_id, sum(s.reps)::bigint
  FROM seed_daily_totals_visible() s
  GROUP BY s.seed_id;
$$;
REVOKE EXECUTE ON FUNCTION leaderboard_lifetime_totals() FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS get_leaderboard(date);
CREATE FUNCTION get_leaderboard(target_date date)
RETURNS TABLE (user_id uuid, nickname text, total_reps bigint, lifetime_reps bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT t.uid, t.nick, t.reps, COALESCE(l.reps, t.reps)
  FROM (
    SELECT pdt.user_id AS uid, p.nickname AS nick, sum(pdt.total_reps)::bigint AS reps
    FROM pushup_daily_totals pdt
    JOIN profiles p ON p.id = pdt.user_id
    WHERE pdt.date = target_date
    GROUP BY pdt.user_id, p.nickname
    UNION ALL
    SELECT s.seed_id, s.nickname, s.reps
    FROM seed_daily_totals_visible() s
    WHERE s.day = target_date
  ) t
  LEFT JOIN leaderboard_lifetime_totals() l ON l.id = t.uid
  WHERE t.reps > 0
  ORDER BY t.reps DESC
  LIMIT 100;
END;
$$;

DROP FUNCTION IF EXISTS get_monthly_leaderboard(integer, integer);
CREATE FUNCTION get_monthly_leaderboard(p_year integer, p_month integer)
RETURNS TABLE (user_id uuid, nickname text, total_reps bigint, lifetime_reps bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT t.uid, t.nick, t.reps, COALESCE(l.reps, t.reps)
  FROM (
    SELECT pdt.user_id AS uid, p.nickname AS nick, sum(pdt.total_reps)::bigint AS reps
    FROM pushup_daily_totals pdt
    JOIN profiles p ON p.id = pdt.user_id
    WHERE extract(year FROM pdt.date) = p_year AND extract(month FROM pdt.date) = p_month
    GROUP BY pdt.user_id, p.nickname
    UNION ALL
    SELECT s.seed_id, s.nickname, sum(s.reps)::bigint
    FROM seed_daily_totals_visible() s
    WHERE extract(year FROM s.day) = p_year AND extract(month FROM s.day) = p_month
    GROUP BY s.seed_id, s.nickname
  ) t
  LEFT JOIN leaderboard_lifetime_totals() l ON l.id = t.uid
  ORDER BY t.reps DESC
  LIMIT 100;
END;
$$;

DROP FUNCTION IF EXISTS get_yearly_leaderboard(integer);
CREATE FUNCTION get_yearly_leaderboard(p_year integer)
RETURNS TABLE (user_id uuid, nickname text, total_reps bigint, lifetime_reps bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT t.uid, t.nick, t.reps, COALESCE(l.reps, t.reps)
  FROM (
    SELECT pdt.user_id AS uid, p.nickname AS nick, sum(pdt.total_reps)::bigint AS reps
    FROM pushup_daily_totals pdt
    JOIN profiles p ON p.id = pdt.user_id
    WHERE extract(year FROM pdt.date) = p_year
    GROUP BY pdt.user_id, p.nickname
    UNION ALL
    SELECT s.seed_id, s.nickname, sum(s.reps)::bigint
    FROM seed_daily_totals_visible() s
    WHERE extract(year FROM s.day) = p_year
    GROUP BY s.seed_id, s.nickname
  ) t
  LEFT JOIN leaderboard_lifetime_totals() l ON l.id = t.uid
  ORDER BY t.reps DESC
  LIMIT 100;
END;
$$;

GRANT EXECUTE ON FUNCTION get_leaderboard(date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_monthly_leaderboard(integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_yearly_leaderboard(integer) TO anon, authenticated;

COMMIT;

-- 확인: 오늘 순위 위 5명과 누적
-- SELECT nickname, total_reps, lifetime_reps FROM get_leaderboard((now() AT TIME ZONE 'Asia/Seoul')::date) LIMIT 5;
