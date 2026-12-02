-- 1.9.0 버전 정보 추가 (선택 업데이트)
-- ⚠️ Play 스토어와 App Store 양쪽에 1.9.0 이 실제로 공개된 뒤에 실행하세요.
--    iOS 1.8.0 빌드에는 업데이트 확인의 Android 전용 가드가 없어, 먼저 실행하면 iOS 사용자에게 아직 없는 버전 업데이트가 뜬다.
-- Supabase SQL Editor 에서 실행

INSERT INTO app_versions (version, force_update, release_notes)
VALUES (
  '1.9.0',
  false,
  '✨ 레벨과 배지가 생겼어요

• 로그인 없이 바로 시작해요. 기록은 설정에서 Apple·카카오·Google 로 보관할 수 있어요
• 누적 개수로 레벨이 오르고, 연속 운동·한 번에 최대·누적 기록으로 배지를 모아요
• 순위표에서 다른 사람의 레벨도 볼 수 있어요
• 평생 Pro(1,900원): 광고 없이, 모든 기록과 연간 통계를 한 번 결제로'
) ON CONFLICT (version) DO UPDATE SET
  force_update = EXCLUDED.force_update,
  release_notes = EXCLUDED.release_notes,
  created_at = NOW();
