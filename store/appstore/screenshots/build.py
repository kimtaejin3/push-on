#!/usr/bin/env python3
"""
App Store 6.9" 스크린샷 합성기.

raw/ 의 실제 아이폰 캡처(1179x2556, 상태바 포함 — 시안·편집 금지, 심사 2.3.10)를 배경 + 캡션 + 아이폰 프레임 안에 넣어
6.9/NN.png (1320x2868) 과 6.3/NN.png (1206x2622) 으로 출력한다. Chrome 헤드리스로 HTML 을 렌더한다.

실행: python3 store/appstore/screenshots/build.py
"""
import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
OUT = HERE / "6.9"
OUT_63 = HERE / "6.3"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H = 1320, 2868

# (출력 파일명, 원본 캡처, 헤드라인, 서브라인)
SLIDES = [
    ("01.png", "home.png", "폰을 바닥에 두고,\n푸쉬업만 하세요", "테스트 결과에 맞춰 오늘 할 세트를 정해 드려요"),
    ("02.png", "counting.png", "한 개, 한 개\n자동으로 세어요", "얼굴 추적으로 내려갔다 올라오는 동작을 인식해요"),
    ("03.png", "rest.png", "휴식도 다음 세트도\n알아서", "휴식이 끝나면 바로 다음 세트를 세기 시작해요"),
    # 결과 화면은 뺀다: "광고 없이 쓰기 · 1,900원" 이 찍혀 스크린샷 가격 금지(심사 2.3.7)에 걸린다
    ("04.png", "history.png", "하루하루\n기록이 쌓여요", "달력과 주간 흐름으로 보는 나의 꾸준함"),
]

TEMPLATE = """<!doctype html><html lang="ko"><head><meta charset="utf-8">
<style>
  html,body{margin:0;width:%(w)dpx;height:%(h)dpx;overflow:hidden;background:#0d0d0d;
    font-family:"Apple SD Gothic Neo","Pretendard","Noto Sans KR",-apple-system,sans-serif;color:#fff}
  .bg{position:absolute;inset:0;
    background:
      radial-gradient(900px 900px at 50%% 1900px, rgba(125,95,255,.45), transparent 70%%),
      radial-gradient(700px 500px at 20%% -100px, rgba(125,95,255,.25), transparent 70%%),
      #0d0d0d}
  .copy{position:absolute;left:0;right:0;top:250px;text-align:center;padding:0 90px}
  h1{margin:0;font-size:104px;line-height:1.18;font-weight:800;letter-spacing:-2px;white-space:pre-line}
  p{margin:36px 0 0;font-size:44px;line-height:1.4;color:#b9b4d6;font-weight:500}
  .phone{position:absolute;left:50%%;top:760px;transform:translateX(-50%%);
    width:1090px;height:2368px;border-radius:150px;background:#000;
    box-shadow:0 60px 140px rgba(0,0,0,.7),0 0 0 4px #2a2a2a,0 0 0 18px #111,0 0 0 22px #3a3a3a}
  .screen{position:absolute;inset:22px;border-radius:128px;overflow:hidden;background:#0B0D10}
  /* 실제 상태바가 들어 있으니 위에 아무것도 덧그리지 않는다 */
  .screen img{display:block;width:100%%;height:auto}
</style></head><body>
<div class="bg"></div>
<div class="copy"><h1>%(headline)s</h1><p>%(subline)s</p></div>
<div class="phone"><div class="screen"><img src="data:image/png;base64,%(img)s"></div></div>
</body></html>"""


def render(html: str, out: Path) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(html)
        path = f.name
    try:
        out.unlink() if out.exists() else None
        subprocess.run(
            [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
             f"--window-size={W},{H}", f"--screenshot={out}", f"file://{path}"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        # Chrome 이 이미지를 저장한 뒤 종료하다 실패할 때가 있어, 종료 코드 대신 파일이 새로 생겼는지 본다
        if not out.exists():
            raise RuntimeError(f"렌더 실패: {out}")
    finally:
        os.unlink(path)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    missing = [src for _, src, _, _ in SLIDES if not (RAW / src).exists()]
    if missing:
        print("raw/ 에 캡처가 없습니다:", ", ".join(missing), file=sys.stderr)
        return 1
    for name, src, headline, subline in SLIDES:
        img = base64.b64encode((RAW / src).read_bytes()).decode()
        render(TEMPLATE % dict(w=W, h=H, headline=headline, subline=subline, img=img), OUT / name)
        print("wrote", OUT / name)
        subprocess.run(["sips", "-z", "2622", "1206", str(OUT / name), "--out", str(OUT_63 / name)],
                       check=True, stdout=subprocess.DEVNULL)
    return 0


if __name__ == "__main__":
    sys.exit(main())
