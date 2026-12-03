// 업적 화면(AchievementsScreen)을 앱 코드와 같은 값으로 그린 393x852 HTML 을 stdout 으로 낸다 (build.py 가 쓴다).
// 배지·레벨은 src/domain/achievements.ts 를 그대로 실행해 계산한다.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ts = createRequire(root + '/')('typescript');
const js = ts.transpileModule(fs.readFileSync(root + '/src/domain/achievements.ts', 'utf8'),
  {compilerOptions: {module: 'ESNext', target: 'ES2020'}}).outputText;
const A = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

// 예시 기록 (스토어의 다른 화면과 어울리는 값)
const input = {...A.EMPTY_INPUT, totalReps: 1208, bestSingle: 41, longestStreak: 9, workoutDays: 24,
  testsDone: 3, bestDayTotal: 86, nightOwl: true, programWeek: 3};
const level = A.levelFor(input.totalReps);
const badges = A.evaluateBadges(input);
const b64 = f => fs.readFileSync(root + '/' + f).toString('base64');
const n = v => v.toLocaleString('en-US');

const icon = (name, size, color) => {
  const src = fs.readFileSync(`${root}/node_modules/lucide-react-native/dist/esm/icons/${name}.mjs`, 'utf8');
  const data = new Function('return ' + src.match(/const __iconData = (\{[\s\S]*?\n\});/)[1])();
  const body = data.node.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
};
const P = {gold: ['#FFE7A3', '#FFB020', '#A86A00', '#3B2A07', '#FFB020'], silver: ['#F4F7FB', '#C9D2DE', '#6F7A8A', '#232831', '#C9D2DE'],
  bronze: ['#F8CCA8', '#E0915A', '#8E5126', '#2F2016', '#E0915A'], locked: ['#454B54', '#30353D', '#22262C', '#191C21', '#5A616C']};
let uid = 0;
const medal = (s, size) => {
  const p = P[s.earned ? s.badge.tier : 'locked'], id = 'm' + uid++, c = size / 2;
  const pts = Array.from({length: 36}, (_, i) => { const r = i % 2 ? c * 0.9 : c, a = Math.PI * i / 18 - Math.PI / 2; return `${c + r * Math.cos(a)},${c + r * Math.sin(a)}`; }).join(' ');
  return `<div style="position:relative;width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><defs><linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset=".5" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[2]}"/><stop offset="1" stop-color="${p[3]}"/></linearGradient></defs><polygon points="${pts}" fill="url(#${id}a)"/><circle cx="${c}" cy="${c}" r="${size * .36}" fill="url(#${id}b)" stroke="${p[0]}" stroke-opacity="${s.earned ? .55 : .15}" stroke-width="1.5"/></svg><div class="c">${icon(s.badge.icon, size * .36, p[4])}</div>${s.earned ? '' : `<div class="lock">${icon('lock', 13, '#8A919C')}</div>`}</div>`;
};
const hex = (s, inset) => Array.from({length: 6}, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2, r = s / 2 - inset; return `${s / 2 + r * Math.cos(a)},${s / 2 + r * Math.sin(a)}`; }).join(' ');
const emblem = s => `<div style="position:relative;width:${s}px;height:${s}px"><svg width="${s}" height="${s}"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C8B8FF"/><stop offset=".55" stop-color="#7D5FFF"/><stop offset="1" stop-color="#3B2399"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5A3BE0"/><stop offset="1" stop-color="#24165E"/></linearGradient></defs><polygon points="${hex(s, 0)}" fill="url(#r)"/><polygon points="${hex(s, s * .1)}" fill="url(#f)"/></svg><div class="c num" style="font-weight:900;font-size:${s * .4}px">${level.level}</div></div>`;
const bar = (p, h, color) => `<div class="track" style="height:${h}px;border-radius:${h}px"><div style="width:${p * 100}%;height:100%;border-radius:${h}px;background:${color}"></div></div>`;
const tier = {gold: ['금', '#FFB020'], silver: ['은', '#C9D2DE'], bronze: ['동', '#E0915A']};
const section = cat => { const it = badges.filter(s => s.badge.category === cat); return `<div><div class="label">${A.CATEGORY_LABEL[cat]} · ${it.filter(s => s.earned).length}/${it.length}</div><div class="grid">${it.map(s => `<div class="cell">${medal(s, 76)}<div class="cap" style="font-weight:700;color:${s.earned ? '#F4F5F7' : '#8A919C'}">${s.badge.title}</div>${s.earned ? `<div class="cap" style="font-weight:800;color:${tier[s.badge.tier][1]}">${tier[s.badge.tier][0]} 배지</div>` : `<div style="width:56px;margin-top:4px">${bar(s.progress, 5, '#5A616C')}</div>`}</div>`).join('')}</div></div>`; };
const stat = (l, v, u) => `<div class="stat"><div class="cap mut">${l}</div><div class="num" style="font-size:26px;font-weight:800;line-height:32px">${n(v)}<span class="cap mut" style="font-family:Asta;font-weight:700"> ${u}</span></div></div>`;
const face = (f, w, file) => `@font-face{font-family:${f};font-weight:${w};src:url(data:font/ttf;base64,${b64('assets/fonts/' + file)})}`;

process.stdout.write(`<!doctype html><meta charset="utf-8"><style>
${face('Asta', 500, 'AstaSans/AstaSans-Medium.ttf')}${face('Asta', 700, 'AstaSans/AstaSans-Bold.ttf')}${face('Asta', 800, 'AstaSans/AstaSans-ExtraBold.ttf')}${face('Big', 800, 'BigShoulders/BigShoulders-ExtraBold.ttf')}${face('Big', 900, 'BigShoulders/BigShoulders-Black.ttf')}
*{box-sizing:border-box}html,body{margin:0;width:393px;height:852px;overflow:hidden;background:#0B0D10;color:#F4F5F7;font-family:Asta;font-weight:500}
.sb{height:50px;overflow:hidden}.sb img{width:393px;display:block}.num{font-family:Big}.mut{color:#8A919C}.cap{font-size:13px;line-height:18px;text-align:center}
.hd{height:52px;display:flex;align-items:center;justify-content:center;position:relative;font-weight:800;font-size:17px}.hd svg{position:absolute;left:16px}
.body{padding:0 16px;display:flex;flex-direction:column;gap:24px}.hero{display:flex;flex-direction:column;align-items:center;gap:4px;padding:16px 20px 20px;background:#16191E;border:1px solid #7D5FFF2E;border-radius:16px}
.track{width:100%;background:#1F232A;overflow:hidden}.row{display:flex;justify-content:space-between;align-items:baseline}.c{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.stats{display:flex;background:#16191E;border-radius:16px;padding:16px 0}.stat{flex:1;text-align:center}.stat+.stat{border-left:1px solid #2E333B}
.label{font-size:14px;line-height:20px;font-weight:800;color:#8A919C;margin-bottom:12px}.grid{display:flex;flex-wrap:wrap;row-gap:16px}.cell{width:33.33%;display:flex;flex-direction:column;align-items:center;gap:6px}
.lock{position:absolute;right:0;bottom:0;width:26px;height:26px;border-radius:13px;background:#1F232A;border:2px solid #0B0D10;display:flex;align-items:center;justify-content:center}
</style><div class="sb"><img src="data:image/png;base64,${b64('store/appstore/screenshots/raw/home.png')}"></div>
<div class="hd">${icon('chevron-left', 24, '#F4F5F7')}업적</div><div class="body"><div class="hero">${emblem(96)}<div class="cap" style="font-weight:800;color:#A48BFF;letter-spacing:2px;margin-top:8px">LEVEL ${level.level}</div><div style="font-size:28px;line-height:36px;font-weight:800">${level.name}</div><div style="align-self:stretch;margin-top:12px">${bar(level.progress, 14, '#7D5FFF')}<div class="row" style="margin-top:8px"><span class="cap mut num" style="font-weight:800">${n(input.totalReps)} / ${n(level.next)}</span><span class="cap" style="font-weight:700;color:#A48BFF">다음 레벨까지 ${n(level.remaining)}개</span></div></div></div>
<div class="stats">${stat('누적', input.totalReps, '개')}${stat('한 번에 최고', input.bestSingle, '개')}${stat('최장 연속', input.longestStreak, '일')}</div>
<div class="row"><span style="font-size:22px;font-weight:700">배지</span><span class="num" style="font-weight:800;color:#FFB020">${badges.filter(s => s.earned).length} <span class="mut">/ ${badges.length}</span></span></div>
${['start', 'streak', 'power'].map(section).join('')}</div>`);
