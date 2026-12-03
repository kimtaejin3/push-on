#!/usr/bin/env python3
"""
Play 스토어 휴대전화 스크린샷(1080x1920, 9:16) 6장.

App Store 용 화면(store/appstore/screenshots/raw)에 업적 화면을 더해 phone/NN.png 으로 출력한다.
Play 는 긴 변이 짧은 변의 2배를 넘으면 받지 않아 App Store 파일(1320x2868)을 그대로 쓸 수 없다.
실행: python3 store/playstore/screenshots/build.py
"""
import base64
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE.parents[1] / "appstore" / "screenshots" / "raw"
OUT = HERE / "phone"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

SLIDES = [
    ("home.png", "폰을 바닥에 두고,\n푸쉬업만 하세요", "오늘 할 운동은 매일 앱이 정해 드려요"),
    ("counting.png", "한 개, 한 개\n자동으로 세어요", "내려갔다 올라오는 동작을 카메라로 인식해요"),
    ("achievements.png", "할수록 오르는\n레벨과 배지", "쌓인 개수만큼 레벨이 오르고 배지를 모아요"),
    ("rest.png", "휴식도 다음 세트도\n알아서", "휴식이 끝나면 바로 다음 세트를 세기 시작해요"),
    ("result.png", "어제의 나보다\n조금 더", "지난번 대비 기록과 한 세트 최고를 한눈에"),
    ("history.png", "하루하루\n기록이 쌓여요", "달력과 주간 흐름으로 보는 나의 꾸준함"),
]

TEMPLATE = """<!doctype html><html lang="ko"><meta charset="utf-8"><style>
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0d0d0d;color:#fff;font-family:"Apple SD Gothic Neo",sans-serif}
.bg{position:absolute;inset:0;background:radial-gradient(800px 800px at 50%% 1250px,rgba(125,95,255,.45),transparent 70%%),radial-gradient(600px 420px at 20%% -80px,rgba(125,95,255,.25),transparent 70%%)}
.copy{position:absolute;left:0;right:0;top:110px;text-align:center}
h1{margin:0;font-size:84px;line-height:1.18;font-weight:800;letter-spacing:-2px;white-space:pre-line}
p{margin:24px 0 0;font-size:35px;color:#b9b4d6;font-weight:500}
.phone{position:absolute;left:50%%;top:470px;transform:translateX(-50%%);width:800px;height:1738px;border-radius:110px;background:#000;box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 0 3px #2a2a2a,0 0 0 13px #111,0 0 0 16px #3a3a3a}
.screen{position:absolute;inset:16px;border-radius:94px;overflow:hidden;background:#0B0D10}.screen img{display:block;width:100%%}
</style><div class="bg"></div><div class="copy"><h1>%s</h1><p>%s</p></div>
<div class="phone"><div class="screen"><img src="data:image/png;base64,%s"></div></div></html>"""


def render(html: str, out: Path, w: int, h: int, scale: int = 1) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "page.html"
        page.write_text(html, encoding="utf-8")
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--force-device-scale-factor={scale}",
                        f"--window-size={w},{h}", f"--screenshot={out}", page.as_uri()],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


OUT.mkdir(parents=True, exist_ok=True)
achievements = HERE / "achievements.png"
render(subprocess.run(["node", str(HERE / "achievements.mjs")], check=True, capture_output=True, text=True).stdout, achievements, 393, 852, 3)
for i, (src, headline, subline) in enumerate(SLIDES, 1):
    path = achievements if src == "achievements.png" else RAW / src
    render(TEMPLATE % (headline, subline, base64.b64encode(path.read_bytes()).decode()), OUT / f"{i:02d}.png", 1080, 1920)
    print("wrote", OUT / f"{i:02d}.png")
