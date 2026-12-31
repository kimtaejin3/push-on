# 푸쉬온 앱 이벤트 (홈 배너 · 미션 · 응모)

앱 심사 없이 이벤트를 바꾸고 싶을 때 쓰는 구조. 앱은 홈 화면 맨 위에 `app_events` 에서 `active = true` 인 이벤트 1개(priority 높은 것)를 보여 준다. 이벤트가 없으면 배너는 아예 나오지 않는다.

## 테이블

- `public.app_events` — 이벤트 내용. 누구나(anon/authenticated) active 행만 읽을 수 있고, 앱에서는 쓸 수 없다. 수정은 Supabase 대시보드나 SQL 편집기에서 한다.
  - 기간: `start_at`, `end_at`. 응모 마감: `entry_deadline` (비우면 `end_at`).
  - `mission_type`: `cumulative_reps`(기간 안 누적 개수) 또는 `workout_days`(기간 안 운동한 날 수). `mission_target`: 목표.
  - `body`: 상세 설명, `rules`: 공식 규정. 줄바꿈 그대로 보인다. 규정에 Apple 비후원 문구가 없으면 앱이 자동으로 덧붙인다.
  - `image_url`: 배너 이미지. Storage 공개 버킷 `event-banners` 에 올리고 공개 URL 을 넣는다. 가로:세로 3:1 권장, 왼쪽은 글자가 올라가므로 어둡고 비워 둔다.
  - `platform`: `all` / `ios` / `android`. `active = false` 로 바꾸면 배너가 사라진다.
- `public.event_entries` — 응모. 사용자는 자기 응모만 넣고 볼 수 있다. 한 이벤트에 한 계정 한 번.
  - 서버 트리거가 넣을 때 검사한다: 이벤트 진행·응모 기간, 로그인 계정(게스트 익명 계정 불가), 미션 달성. 상태·시각은 서버가 정한다.
  - `status`: `pending`(확인 중) → `verified`(확인 완료) → `sent`(발송 완료), 또는 `rejected`(제외). 앱 상세 화면에 그대로 보인다.
  - `contact` 는 기프티콘을 보낼 연락처다. 발송이 끝나면 지운다.

## 진행도 계산

기간 안(한국 시간 날짜 기준) `pushup_sets` 의 `reps` 합계. 종료 뒤 3일 넘게 지나 저장된 기록은 세지 않는다.

## 응모자 확인 (운영자용)

SQL 편집기에서 실행한다. 앱 키로는 부를 수 없다.

```sql
select nickname, contact, status, submitted_at,
       progress_sets, progress_daily, target, completed, workout_days, flags
from public.event_entry_verification(
  (select id from public.app_events where slug = 'newyear-2027')
)
order by submitted_at;
```

- `completed = true` 이고 `flags` 가 비어 있으면 달성으로 본다.
- `flags` 에 뭔가 있으면 사람이 한 번 더 본다.
  - 한 세트 100개 초과 (지금까지 전체 세트의 99%가 107개 이하)
  - 하루 300개 초과 (하루 최대 기록 365개, 99%가 268개 이하)
  - 너무 빠른 속도: 20개 이상 세트에서 개당 0.7초 미만 (하위 1%가 0.75초)
  - 10초 안에 연속 저장된 세트 (지금까지 1건)
  - 운동 날짜와 저장 시각이 1일 넘게 다름 (지금까지 3건, 오프라인 보관 후 재전송일 수도 있음)
  - 이벤트 종료 뒤 저장
  - 세트 합계와 일일 합계가 10%(최소 20개) 넘게 다름
  - 이벤트 종료 뒤 만든 계정, 게스트 계정
- 주의: `pushup_sets` 는 앱이 직접 넣는 기록이라 마음먹고 고친 기록까지 완벽히 막을 수는 없다. flags 는 의심 표시일 뿐이다.

확인 뒤 상태 바꾸기:

```sql
update public.event_entries set status = 'verified' where id = '<entry_id>';
-- 발송 뒤: status = 'sent', 연락처는 지울 수 없으니 contact 를 '-' 로 바꾼다
update public.event_entries set status = 'sent', contact = '-' where id = '<entry_id>';
```

## 새 이벤트 열기

1. 배너 이미지를 `event-banners` 버킷에 올린다.
2. `app_events` 에 새 행을 넣는다 (처음엔 `active = false` 로 확인해도 된다).
3. `active = true` 로 바꾸면 앱을 다시 열거나 5분 안에 홈에 나온다.
4. 끝낼 때는 `active = false`.

지난 이벤트 응모 연락처 정리:

```sql
update public.event_entries set contact = '-'
where event_id = (select id from public.app_events where slug = '<slug>') and contact <> '-';
```
