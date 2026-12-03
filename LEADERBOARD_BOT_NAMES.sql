-- 순위표 시드를 '봇'으로 표시하고 서로 다른 이름(음식·지명·물건)을 붙인다 (2026-12-03)
-- 표시 이름만 바꾼다: seed_users.nickname·기록·순위는 그대로. 새로 합류하는 시드도 자동으로 다른 이름을 받는다.
-- LEADERBOARD_SEEDS.sql 을 다시 실행하면 이 함수가 옛 정의로 돌아가므로, 그 뒤에 이 파일도 다시 실행한다.
-- Supabase SQL Editor 에서 실행

CREATE OR REPLACE FUNCTION public.seed_daily_totals_visible()
RETURNS TABLE(seed_id uuid, nickname text, day date, reps bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH c AS (SELECT ARRAY[
    '떡볶이','한라산','머그컵','김치전','해운대','손전등','붕어빵','남산','우산','비빔밥',
    '경포대','연필','호떡','북한산','주전자','순두부','속초','선풍기','만두','한강',
    '돗자리','라면','설악산','나침반','식혜','여수','양말','계란말이','경주','베개',
    '약과','지리산','줄넘기','수제비','강릉','시계','김밥','울릉도','배낭','칼국수',
    '전주','물병','군고구마','독도','의자','잡채','춘천','망치','인절미','통영',
    '라디오','파전','목포','자전거','수박','담양','필통','팥빙수','안동','텐트'
  ] AS a),
  named AS (
    SELECT s.id, '🤖 ' || c.a[1 + (s.n - 1) % cardinality(c.a)] || ' 봇'
           || CASE WHEN s.n > cardinality(c.a) THEN ' ' || (1 + (s.n - 1) / cardinality(c.a)) ELSE '' END AS label
    FROM (SELECT id, row_number() OVER (ORDER BY joined_on, id)::int AS n FROM seed_users) s, c
  )
  SELECT n.id, n.label, (w.workout_at AT TIME ZONE 'Asia/Seoul')::date, sum(w.reps)::bigint
  FROM seed_workouts w JOIN named n ON n.id = w.seed_id
  WHERE w.workout_at <= now()
    AND COALESCE((SELECT leaderboard_seeds_enabled FROM app_config WHERE id = 'default'), false)
  GROUP BY n.id, n.label, (w.workout_at AT TIME ZONE 'Asia/Seoul')::date;
$$;
