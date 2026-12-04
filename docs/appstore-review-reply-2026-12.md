# App Store 심사 답변 (1.9.0 (4) 거절 → 1.9.0 (5) 재제출) — 2026-12-04

Submission ID e6376836-7605-4711-b92c-c13ee1667fbd. 스크린샷 교체와 빌드 5 선택을 **마친 뒤** 아래 영문을 App Store Connect 심사 메시지에 회신한다.

---

Hello,

Thank you for the detailed review. We have addressed all three issues in version 1.9.0 (build 5).

**Guideline 2.1(a) – Login page remained after sign-in**
We found and fixed the bug. Sign-in with Apple and Google was succeeding, but the login screen did not close afterwards. In build 5 the login screen closes and returns to the previous screen after a successful sign-in. We confirmed the fix on a physical iPhone with Sign in with Apple.

Signing in is optional: the app opens directly to the home screen without an account. To test sign-in: Settings (설정, last tab) > Account (계정) > "로그인하고 기록 보관하기" > Continue with Apple or Google. If the account was used before and there are workout records on the device, a dialog asks for confirmation; tap "그 계정으로 로그인" (Sign in with that account).

**Guideline 2.3.10 – Screenshots**
We replaced all screenshots, in every size, with new ones that use actual screen captures from an iPhone, including the original iOS status bar.

**Guideline 1.5 – Support URL**
https://kimtaejin3.github.io now includes a support section with a contact email address and help topics.

Thank you.
