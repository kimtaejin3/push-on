-- 푸쉬온 앱 이벤트 (신년 이벤트) — app_events, event_entries, 진행도·검증 함수
-- 기존 테이블/트리거(trg_notify_pushon_new_user 등)는 건드리지 않는다.

create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  active boolean not null default false,
  start_at timestamptz not null,
  end_at timestamptz not null,
  title text not null,
  subtitle text,
  image_url text,
  body text,                 -- 상세 설명 (줄바꿈 그대로 표시)
  rules text,                -- 공식 규정 (App Store 5.3), 줄바꿈 그대로 표시
  cta_label text,
  link_url text,
  mission_type text not null default 'cumulative_reps'
    check (mission_type in ('cumulative_reps', 'workout_days')),
  mission_target integer not null default 0 check (mission_target >= 0),
  prize_text text,
  winner_count integer,
  requires_login boolean not null default true,
  entry_enabled boolean not null default true,
  entry_deadline timestamptz,  -- null 이면 end_at 까지
  priority integer not null default 0,
  platform text not null default 'all' check (platform in ('all', 'ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);

create or replace function public.app_events_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_app_events_updated_at on public.app_events;
create trigger trg_app_events_updated_at before update on public.app_events
for each row execute function public.app_events_touch_updated_at();

alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;
grant select on public.app_events to anon, authenticated;
drop policy if exists "app_events_read_active" on public.app_events;
create policy "app_events_read_active" on public.app_events
  for select to anon, authenticated using (active = true);

-- 응모
create table if not exists public.event_entries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.app_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  contact text not null check (char_length(contact) between 5 and 100),
  consent_at timestamptz not null,
  submitted_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected', 'sent')),
  note text,
  unique (event_id, user_id)
);

alter table public.event_entries enable row level security;
revoke all on public.event_entries from anon, authenticated;
grant select, insert on public.event_entries to authenticated;
drop policy if exists "event_entries_select_own" on public.event_entries;
create policy "event_entries_select_own" on public.event_entries
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "event_entries_insert_own" on public.event_entries;
create policy "event_entries_insert_own" on public.event_entries
  for insert to authenticated with check (user_id = auth.uid());

-- 이벤트 기간(KST 날짜) 안의 내 진행도. pushup_sets 기준 (운동한 날짜 workout_date 로 저장됨)
create or replace function public.event_progress_reps(p_user uuid, p_start timestamptz, p_end timestamptz)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(s.reps), 0)::integer
  from public.pushup_sets s
  where s.user_id = p_user
    and s.workout_date >= (p_start at time zone 'Asia/Seoul')::date
    and s.workout_date <= (p_end at time zone 'Asia/Seoul')::date
    and s.created_at <= p_end + interval '3 days';
$$;

create or replace function public.event_progress_days(p_user uuid, p_start timestamptz, p_end timestamptz)
returns integer language sql stable security definer set search_path = public as $$
  select count(distinct s.workout_date)::integer
  from public.pushup_sets s
  where s.user_id = p_user and s.reps > 0
    and s.workout_date >= (p_start at time zone 'Asia/Seoul')::date
    and s.workout_date <= (p_end at time zone 'Asia/Seoul')::date
    and s.created_at <= p_end + interval '3 days';
$$;

-- 앱에서 부르는 내 이벤트 상태
create or replace function public.get_event_status(p_event_id uuid)
returns table (progress integer, target integer, completed boolean, entered boolean, entry_status text, is_guest boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  e public.app_events%rowtype;
  uid uuid := auth.uid();
  prog integer := 0;
begin
  select * into e from public.app_events where id = p_event_id and active = true;
  if not found then
    return;
  end if;
  if uid is not null then
    if e.mission_type = 'workout_days' then
      prog := public.event_progress_days(uid, e.start_at, e.end_at);
    else
      prog := public.event_progress_reps(uid, e.start_at, e.end_at);
    end if;
  end if;
  return query
    select prog, e.mission_target, prog >= e.mission_target and e.mission_target > 0,
      exists (select 1 from public.event_entries x where x.event_id = e.id and x.user_id = uid),
      (select x.status from public.event_entries x where x.event_id = e.id and x.user_id = uid),
      coalesce((select u.is_anonymous from auth.users u where u.id = uid), true);
end;
$$;

-- 응모 전 검사: 로그인 계정, 기간, 달성 여부. 서버가 시각·상태를 정한다.
create or replace function public.event_entries_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  e public.app_events%rowtype;
  prog integer;
  anon boolean;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into e from public.app_events where id = new.event_id;
  if not found or not e.active or not e.entry_enabled then
    raise exception 'event not open' using errcode = 'P0001';
  end if;
  if now() < e.start_at or now() > coalesce(e.entry_deadline, e.end_at) then
    raise exception 'event not open' using errcode = 'P0001';
  end if;
  select coalesce(u.is_anonymous, true) into anon from auth.users u where u.id = new.user_id;
  if e.requires_login and anon then
    raise exception 'login required' using errcode = 'P0001';
  end if;
  if e.mission_type = 'workout_days' then
    prog := public.event_progress_days(new.user_id, e.start_at, e.end_at);
  else
    prog := public.event_progress_reps(new.user_id, e.start_at, e.end_at);
  end if;
  if prog < e.mission_target then
    raise exception 'mission not completed' using errcode = 'P0001';
  end if;
  new.contact := btrim(new.contact);
  new.status := 'pending';
  new.note := null;
  new.submitted_at := now();
  if new.consent_at is null or new.consent_at > now() + interval '5 minutes' then
    new.consent_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_event_entries_before_insert on public.event_entries;
create trigger trg_event_entries_before_insert before insert on public.event_entries
for each row execute function public.event_entries_before_insert();

-- 운영자용 검증 표 (service_role / SQL 편집기 전용)
create or replace function public.event_entry_verification(p_event_id uuid)
returns table (
  entry_id uuid,
  user_id uuid,
  nickname text,
  contact text,
  status text,
  submitted_at timestamptz,
  progress_sets integer,
  progress_daily integer,
  target integer,
  completed boolean,
  workout_days integer,
  flags text[]
)
language sql stable security definer set search_path = public as $$
  with e as (select * from public.app_events where id = p_event_id),
  s as (
    select ps.* from public.pushup_sets ps, e
    where ps.workout_date >= (e.start_at at time zone 'Asia/Seoul')::date
      and ps.workout_date <= (e.end_at at time zone 'Asia/Seoul')::date
  ),
  gaps as (
    select s.*, lag(s.created_at) over (partition by s.user_id order by s.created_at) as prev_at from s
  ),
  per as (
    select g.user_id,
      coalesce(sum(g.reps), 0)::integer as reps,
      count(distinct g.workout_date) filter (where g.reps > 0)::integer as days,
      count(*) filter (where g.reps > 100)::integer as big_sets,
      count(*) filter (where g.reps >= 20 and g.duration_seconds::numeric / g.reps < 0.7)::integer as too_fast,
      count(*) filter (where g.created_at - g.prev_at < interval '10 seconds')::integer as rapid,
      count(*) filter (where abs(g.workout_date - (g.created_at at time zone 'Asia/Seoul')::date) > 1)::integer as backdated,
      count(*) filter (where g.created_at > (select end_at from e))::integer as after_end,
      max(g.reps) as max_set
    from gaps g group by g.user_id
  ),
  daily as (
    select d.user_id, coalesce(sum(d.total_reps), 0)::integer as reps, coalesce(max(d.total_reps), 0)::integer as max_day
    from public.pushup_daily_totals d, e
    where d.date >= (e.start_at at time zone 'Asia/Seoul')::date
      and d.date <= (e.end_at at time zone 'Asia/Seoul')::date
    group by d.user_id
  )
  select en.id, en.user_id, p.nickname, en.contact, en.status, en.submitted_at,
    coalesce(per.reps, 0), coalesce(daily.reps, 0), e.mission_target,
    (case when e.mission_type = 'workout_days' then coalesce(per.days, 0) else coalesce(per.reps, 0) end) >= e.mission_target,
    coalesce(per.days, 0),
    array_remove(array[
      case when coalesce(per.big_sets, 0) > 0 then '한 세트 100개 초과 ' || per.big_sets || '회(최대 ' || per.max_set || ')' end,
      case when coalesce(daily.max_day, 0) > 300 then '하루 300개 초과(최대 ' || daily.max_day || ')' end,
      case when coalesce(per.too_fast, 0) > 0 then '너무 빠른 속도(개당 0.7초 미만) ' || per.too_fast || '세트' end,
      case when coalesce(per.rapid, 0) > 0 then '10초 안에 연속 저장된 세트 ' || per.rapid || '회' end,
      case when coalesce(per.backdated, 0) > 0 then '운동 날짜와 저장 시각이 1일 넘게 다름 ' || per.backdated || '회' end,
      case when coalesce(per.after_end, 0) > 0 then '이벤트 종료 뒤 저장 ' || per.after_end || '회' end,
      case when abs(coalesce(per.reps, 0) - coalesce(daily.reps, 0)) > greatest(20, coalesce(per.reps, 0) * 0.1) then '세트 합계와 일일 합계가 다름' end,
      case when u.created_at > e.end_at then '이벤트 종료 뒤 만든 계정' end,
      case when coalesce(u.is_anonymous, false) then '게스트(로그인 안 한) 계정' end
    ], null)
  from public.event_entries en
  join e on e.id = en.event_id
  left join per on per.user_id = en.user_id
  left join daily on daily.user_id = en.user_id
  left join public.profiles p on p.id = en.user_id
  left join auth.users u on u.id = en.user_id
  where en.event_id = p_event_id
  order by en.submitted_at;
$$;

revoke all on function public.event_progress_reps(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.event_progress_days(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.event_entry_verification(uuid) from public, anon, authenticated;
revoke all on function public.get_event_status(uuid) from public;
grant execute on function public.get_event_status(uuid) to anon, authenticated;
grant execute on function public.event_entry_verification(uuid) to service_role;

-- 배너 이미지 버킷 (공개 읽기, 쓰기는 운영자만)
insert into storage.buckets (id, name, public)
values ('event-banners', 'event-banners', true)
on conflict (id) do update set public = true;
