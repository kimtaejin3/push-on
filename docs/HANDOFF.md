# 푸쉬온 인수인계

기준일: **2026-12-25**, 코드 `a3a6fc2` (1.9.1). 규칙은 [`AGENTS.md`](../AGENTS.md), 사용자 통계·계정·수익·보안은 `docs/private/HANDOFF.private.md`(커밋 안 됨).
날짜가 지난 상태값(심사, 광고, 버전)은 다시 확인하고 쓴다.

## 1. 한눈에 보기

| 항목 | 상태 |
|---|---|
| iOS | **1.9.1 (빌드 6) 공개** (2026-12-15 UTC). 번들 `com.pushon`, App Store ID `6838739253`, 팀 `K88WFRU2SJ` |
| Android | **1.9.1 (versionCode 46) 공개** (2026-12-18 확인). 패키지 `com.pushupapp` |
| 업데이트 안내 | `app_versions` 운영 최신 행은 1.9.2(강제). `feat/ios-update-modal` 에서 iOS·Android 플랫폼 분리(`docs/APP_VERSIONS_PLATFORM.sql`) 및 1.9.3(iOS 8 / Android 48) 코드 준비 완료. 운영 DB 적용 완료. 아이폰 16에서 모달 표시 확인(서버 로그). 스토어 이동 버튼 실기기 확인·출시는 미진행 |
| 광고 | AdMob 두 앱 모두 Ready, app-ads.txt 확인 완료 (12-18) |
| 결제 | 평생 Pro 1,900원 판매 중. **실제 구매→광고 제거→복원 테스트는 아직 안 함** |
| 행동 분석 | PostHog 수신 중 (릴리스 빌드만) |
| 테스트 | tsc·eslint 통과, jest 531개 통과, `App.test.tsx` 만 원래 실패 (12-25) |
| 진행 중인 코드 작업 | `feat/ios-update-modal` — iOS 업데이트 모달 + `app_versions` 플랫폼 분리 + 1.9.3(iOS 8 / Android 48) 구현(PR 검토·출시 대기) |

**지금 가장 큰 문제는 유입이고, 그다음이 첫 실행에서 운동까지 이어지지 않는 것이다.** 광고를 늘리는 것보다 이 둘이 먼저라는 게 에이전트의 의견이고, 대표가 확정한 것은 아니다.

## 2. 대표의 답을 기다리는 것

1. **첫 실행 화면 (추천 1순위, 미승인).** 새 사용자 일부가 홈에서 아무것도 누르지 않고 몇 초 만에 나갔다. 제안: 첫 실행에 "지금 몇 개 할 수 있는지 재볼까요?"를 크게 띄우고 버튼 하나로 바로 시작.
2. **첫 운동 직후 알림 권유 강화 (미승인).** 지금은 첫 스트릭 축하 화면에서 한 번만 권한다.
3. **전면 광고 조정.** 대표 요청: "100일 챌린지에 화면을 다 채우는 광고를 넣고, 한 번에 몇 개는 넣지 말 것"(앱에서는 '100개 챌린지'). 이미 그렇게 동작하지만 조건 때문에 드물게 나온다(5장). 제시한 선택지:
   - (가) 간격 12시간 → 6시간. **추천.** SQL 한 줄이고 앱 업데이트 불필요
   - (나) "한 번에 몇 개?"를 한 날에도 100개 챌린지 뒤에는 나오게. 앱 수정 필요
   - (다) 자유 세트에서는 빼기. 앱 수정 필요
4. **운동 인증 공유 카드 + "2027 새해 30일 푸쉬업 챌린지" (미승인).** 유입용. 새해가 코앞이라 하려면 범위를 줄여야 한다.
5. PostHog 대시보드(설치 → 첫 운동 → 다음 날 → 로그인 → 결제)를 만들지.
6. Play Console 의 Android 수익 입금 계좌를 같이 확인할지.

(가)를 고르면 대표에게 줄 SQL:

```sql
UPDATE public.app_config
SET interstitial_min_gap_seconds = 21600, updated_at = now()
WHERE id = 'default';
```

AdMob 전면 광고 단위에도 사용자당 12시간 1회 제한을 걸어 두었다(2026-11-21). **SQL 만 바꾸면 이 제한에 막히므로 AdMob 콘솔에서도 같이 바꿔야 한다.** 이 점은 아직 대표에게 말하지 않았다.

## 3. 남은 일

- [ ] (같이) 결제 테스트: 구매 → 광고 사라짐 → 복원. iOS 는 TestFlight 샌드박스, Android 는 라이선스 테스터 목록
- [ ] (직접) Play 판매자(trader) 상태 신고, **2027년 2월까지**. 어떤 정보가 공개되는지 보고 결정
- [ ] (직접) Play 15% 수수료 신청, 통신판매업 신고 — `docs/pro-iap-checklist.md` 에 미완료로 남아 있음. 현재 상태는 확인 필요
- [ ] (직접) AdMob 수익이 약 $10 이 되면 본인 확인·주소 PIN·계좌 등록
- [ ] 다음 버전(1.9.3): iOS 업데이트 안내 배포 마무리 — 앱 코드·`docs/APP_VERSIONS_PLATFORM.sql`·`UPDATE_APP_VERSION_1.9.3.sql`·테스트 작성 완료(`feat/ios-update-modal`). 남은 것: 실기기에서 스토어 이동 버튼 확인 → 스토어 빌드·제출 → 공개 뒤 `UPDATE_APP_VERSION_1.9.3.sql` 실행
- [ ] 다음 버전: 레벨·배지 App Store 스크린샷
- [ ] 회원 탈퇴 Edge Function 점검 (비공개 문서)
- [ ] Android `libfilament-jni.so` 16KB 페이지 크기 경고, edge-to-edge, R8 경고. 대상 SDK 경고는 미확인
- [ ] Xcode 27 요구 (2027년 4월까지로 메모해 둠, 다시 확인할 것)
- [ ] 나중에: 친구 듀오 챌린지, 리더보드 대표 배지, 게스트 세션 키체인 보관(재설치해도 유지)
- [ ] 정리: README 가 옛날 상태("앱스토어 출시 예정"), 루트의 빈 파일 `Get`·`Run`·`java.util.concurrent.ExecutionException:`, 원격 주소가 옛 이름(`pushup-app` → `push-on` 으로 이동됨, 지금도 동작)

## 4. 코드 지도

React Native 0.79.4(New Arch, Hermes), React 19, TypeScript, React Navigation 7(static), TanStack Query v5, Jotai, Supabase.

| 위치 | 내용 |
|---|---|
| `App.tsx` | Provider 와 광고·결제·분석 부트스트랩, iOS·Android 업데이트 확인 |
| `src/navigations/AppNavigation.tsx` | 화면 목록, 게스트 자동 로그인, 계정 변경 시 캐시 초기화, 시작 화면 |
| `src/screens/` | 화면. 핵심은 `HomeScreen`, `ChallengeScreen`(한 번에 몇 개?·실력 테스트), `WorkoutScreen`(세트·100개 챌린지) |
| `src/domain/` | 화면과 분리된 규칙(광고 빈도, 스트릭, 업적, 100개 챌린지, Pro, 게스트 권유). 테스트는 `__tests__/domain` |
| `src/remote/` | Supabase 호출 |
| `src/hooks/usePushUpManager.ts` | 네이티브 카운터 연결, 카메라 권한 |
| `ios/PushupManager.swift`, `ios/PushupRecognition.swift` | ARKit 얼굴 거리로 개수 판정 |
| `src/components/features/ads/AdExitFlowProvider.tsx` | 결과 화면을 나갈 때의 흐름 |
| `src/analytics/` | PostHog 이벤트 정의(`Events` 타입이 목록이다) |
| `supabase/functions/` | `apple-link`, `apple-revoke` (배포됨) |

**함정**
- static 내비게이션이라 화면에 `navigation` prop 이 **넘어오지 않는다**. `useNavigation()` 을 쓴다. 이 때문에 로그인 화면이 닫히지 않아 iOS 1.9.0 (4)가 거절됐다.
- 새로 설치하면 익명 계정이 하나 생긴다. 계정 수는 사용자 수가 아니다.
- 결과 화면을 나갈 때 순서: 스트릭 축하 → 배지·레벨업 축하 → 게스트 로그인 권유(운동한 날 1·3·7·14·30일, 이후 30일마다) → 전면 광고 → 이동.
- `react-native-purchases` 는 10.16.1 고정. 11.x 는 RN 0.80 이상이 필요하다.
- RN 0.79 는 JS 로그를 Metro 터미널에 보여 주지 않는다.
- 얼굴 추적이 없는 iPad 에서는 화면을 눌러 센다.

### 데이터베이스 (Supabase, 2026-12-25 조회)

| 표 | 내용 |
|---|---|
| `profiles` | `id, nickname, target_*`. 읽기는 모두, 쓰기는 본인만 |
| `pushup_sets` | 세트 기록(`mode`, `workout_id`, `set_index`, `reps`…). 본인만 |
| `pushup_daily_totals` | `user_id, date, total_reps`. 열 이름은 `total_reps` 다(`total_pushups` 아님) |
| `pushup_programs` | 100개 챌린지 진행 상태. 본인만 |
| `app_config` | 광고 서버 설정, `id='default'` 한 행 |
| `app_versions` | 업데이트 안내(`platform` nullable: `ios`/`android`/`NULL`=양쪽). Android 는 `app_versions`(RLS 로 android/NULL 만 노출), iOS 는 읽기 전용 뷰 `app_versions_ios`(ios/NULL) 로 최신 1행 조회. 마이그레이션 `docs/APP_VERSIONS_PLATFORM.sql`(2027-01-01 운영 적용) |
| `apple_tokens` | 탈퇴 때 애플 연결을 끊기 위한 토큰 |

날짜는 KST 기준. 읽기 조회(가끔 응답이 늦거나 멈추므로 제한 시간을 둔다):

```bash
supabase db query --linked --project-ref lyzmpbgastvarksnqgjo "select ..."
```

## 5. 광고와 결제가 지금 동작하는 방식

- **네이티브 카드**: 홈, 결과 화면(`ResultLayout` 공통), 리더보드. **배너**: 기록 화면. **전면**: 결과 화면을 나갈 때.
- 전면 조건(`src/domain/adFrequency.ts` + `app_config`): 처음 **3번** 운동 면제, 하루 **1번**, 간격 **12시간**(43200초), "한 번에 몇 개?"나 실력 테스트를 한 날은 하루 종일 없음, Pro 없음.
- 따라서 전면은 100개 챌린지 운동과 자유 세트 뒤에만 나온다. 설정을 못 읽으면 광고를 끄는 쪽으로 동작한다.
- iOS 는 첫 실행에 시스템 추적 허용 창을 바로 띄운다(사전 안내 화면은 뺐다). 거절해도 광고는 나온다.
- 광고 단위 ID 는 `src/constants/ads.ts`. 개발 빌드는 항상 테스트 ID 를 쓴다.
- Pro: 상품 `pro_lifetime`, RevenueCat 권한 `pro`, 1,900원 한 번 결제. 광고 제거, 전체 기간 기록, 연간 통계. 무료는 최근 30일과 주·월 통계. RevenueCat 사용자 ID = Supabase 사용자 ID 라 기기를 바꿔도 이어진다.

## 6. 정해진 결정과 이유 (다시 묻지 말 것)

| 결정 | 이유 |
|---|---|
| 로그인 없이 게스트로 시작 | App Store 5.1.1(v) 거절, 진입 마찰 감소 |
| 게스트가 로그인해도 ID 유지, 이미 가입된 계정이면 그 계정으로 전환 | 기록을 잇기 위해. 기록이 없는 게스트는 확인 없이 전환 |
| 추적 허용 사전 안내 제거 | 마찰 감소, 심사관이 바로 볼 수 있게 |
| 평생 1,900원, 구독 없음 | 대표 결정 |
| 첫 3번 운동은 전면 광고 면제 | 첫 경험 보호 |
| 순위표의 합성 참가자 끔 | 2026-12-03 대표가 끔. 사람처럼 보이는 가짜 이름은 만들지 않는다 |
| 분석에 이메일·닉네임·얼굴 데이터를 보내지 않음 | 개인정보처리방침과 스토어 신고 내용. 이벤트를 늘리면 둘 다 다시 맞춘다 |
| Play 스토어 이미지는 그대로 | 대표 결정. **Play 초안에 남은 시안 6장은 제출하지 말 것** |
| 구현에 Codex 도 섞어 쓴다 | 대표 선호. 명세가 분명한 작업은 Codex, 검토는 다른 모델 |

## 7. 작업 절차

### 버전 올리기
`android/app/build.gradle`(versionCode +1, versionName), `ios/pushupApp.xcodeproj/project.pbxproj`(MARKETING_VERSION, CURRENT_PROJECT_VERSION), `package.json`, `package-lock.json`, `src/utils/version.ts`(`CURRENT_APP_VERSION`), `RELEASE_NOTES_X.Y.Z.txt`, 필요하면 `UPDATE_APP_VERSION_X.Y.Z.sql`. SQL 은 스토어 공개 뒤에 대표가 실행한다. `docs/APP_VERSIONS_PLATFORM.sql` 적용 이후에는 기존 `ON CONFLICT (version)` 대신 `platform` 컬럼과 `ON CONFLICT (version, (coalesce(platform, 'all')))` 를 쓰는 새 `INSERT` 를 사용한다.

### Android
```bash
cd android && ./gradlew bundleRelease
# → android/app/build/outputs/bundle/release/app-release.aab
```
대표가 Play Console 에 끌어다 놓는다. AD_ID 오류는 "권한 없이 출시"를 고른다(옛 빌드 때문에 매번 나온다).

### iOS
`ios/build/generated` 가 없으면 먼저 `cd ios && pod install`.

```bash
cd ios
xcodebuild -workspace pushupApp.xcworkspace -scheme pushupApp -configuration Release \
  -archivePath /tmp/pushon.xcarchive -allowProvisioningUpdates archive
xcodebuild -exportArchive -archivePath /tmp/pushon.xcarchive \
  -exportOptionsPlist /tmp/ExportOptions.plist -exportPath /tmp/pushon-export -allowProvisioningUpdates
```
`ExportOptions.plist` 는 저장소에 없다. `method=app-store-connect`, `destination=upload`, `teamID=K88WFRU2SJ` 로 만든다. **업로드는 외부로 나가는 동작이라 대표 허락 뒤에 한다.** hermes dSYM 경고는 무해했다.

### 아이폰에 설치
```bash
xcrun devicectl list devices
cd ios && xcodebuild -workspace pushupApp.xcworkspace -scheme pushupApp -configuration Release \
  -destination 'id=<하드웨어 UDID>' -allowProvisioningUpdates build
xcrun devicectl device install app --device <기기 ID> <TARGET_BUILD_DIR>/pushupApp.app
xcrun devicectl device process launch --device <기기 ID> com.pushon
```

### 콘솔 확인
AdMob, Play Console, App Store Connect, PostHog 는 대표의 Chrome 에 로그인되어 있다. 화면을 읽기만 하고, 바꾸는 일은 허락을 받는다. PostHog 는 US 리전 프로젝트 `819300`, SQL 편집기에서 `events` 를 조회한다.

- `Application Installed` 는 기존 사용자의 업데이트에도 나온다. 신규는 `account_created_at` 으로 가린다.
- 설치 직후 이벤트는 임시 ID 로, 그다음은 Supabase 사용자 ID 로 기록된다. 한 사람이 둘로 보일 수 있다.
- 결과 표는 화면에 보이는 행만 그려지므로 끝까지 스크롤해서 읽는다.

## 8. 심사에서 배운 것

- **1.8.0 거절**: 얼굴 데이터 설명, 추적 허용 창을 못 찾음, 로그인 강제 → 방침 보강, 첫 실행에 창 표시, 게스트.
- **1.9.0 (4) 거절**: 로그인 뒤 화면 그대로, 스크린샷 상태 표시줄, 지원 페이지에 문의처 없음 → 빌드 5 에서 수정.
- App Store 스크린샷은 실제 앱 화면을 쓴다. 가격이 보이는 화면은 뺐다(2.3.7).
- 8일 넘게 대기하면 빠른 심사를 요청할 수 있다. 기다리는 제출을 취소하지 않는다.
- 답변 전문: `docs/appstore-review-reply-2026-11.md`, `docs/appstore-review-reply-2026-12.md`

## 9. 더 읽을 것

- `docs/superpowers/specs/`, `docs/superpowers/plans/` — 기능별 설계와 계획
- `docs/pro-iap-checklist.md` — 결제 설정 기록
- `SECURITY_RLS_FIX.sql`, `LEADERBOARD_*.sql`, `STREAK.sql`, `APP_CONFIG.sql` — 운영 DB 에 적용한 SQL
- `docs/APP_VERSIONS_PLATFORM.sql` — `app_versions` 플랫폼 분리·`app_versions_ios` 뷰 마이그레이션 SQL (2027-01-01 운영 DB 적용)
