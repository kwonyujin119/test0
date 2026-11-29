/* 현장지휘 롤플레잉 — 2D 장면(SVG). 스토리가 굳으면 같은 API 로 3D 렌더러로 바꿔 끼운다.
   ■ API (window.SimScene): init(el, META, {reduced}) · setView({cam, show, focus}) · setFire(0~1) · setMood(이름)
     · enable(켜기) · pause(멈춤) · ok · OBJECTS · CAMS
   ■ 사물 등록표(OBJECTS): 종류 → (opts, ctx) => { svg: '<g>…</g> 조각', focus?: [dx, dy] }
     - 원점은 사물의 바닥 가운데. 시나리오 파일은 00-meta.json objects 의 이름(id)으로만 부른다.
     - 디자인 작업은 이 표의 함수만 바꿔 끼우면 된다(움직임은 아래 CSS 클래스).
   ■ 3D 좌표 → 2D: at=[x,y,z] 에서 가로 = X0 - z·K, 세로 = GROUND - y·K, 앞뒤 순서 = x(작을수록 뒤).
   ■ 카메라(CAMS): 화면 가운데(cx, cy)와 보이는 높이 h. 화면 비율에 맞춰 viewBox 를 만든다.
   이 파일은 맨 위에서 DOM 을 건드리지 않는다(Node 검사기가 OBJECTS · CAMS 목록을 읽음). */
(function () {
  'use strict';
  const K = 30, GROUND = 760, X0 = 700;
  const at2d = a => a ? [X0 - (a[2] || 0) * K, GROUND - (a[1] || 0) * K] : [0, 0];
  const rnd = (i, s) => { const x = Math.sin(i * 12.9898 + (s || 0) * 78.233) * 43758.5453; return x - Math.floor(x); };

  /* ---------- 사물 등록표 ---------- */
  const OBJECTS = {
    road() {
      let lamps = '';
      for (let x = -900; x <= 2700; x += 320) lamps += `<g transform="translate(${x},740)"><rect x="-3" y="-190" width="6" height="190" fill="#2b3240"/><rect x="-3" y="-194" width="44" height="6" rx="3" fill="#2b3240"/><ellipse cx="38" cy="-186" rx="12" ry="5" fill="#ffd9a0"/><path d="M28 -184 L-10 0 L90 0 L48 -184Z" fill="url(#gLamp)" opacity=".35"/></g>`;
      return { svg: `<rect x="-1200" y="740" width="4200" height="22" fill="#262c37"/><rect x="-1200" y="762" width="4200" height="200" fill="#161b24"/>
        <line class="lane" x1="-1200" y1="842" x2="3000" y2="842" stroke="#8a8f99" stroke-width="5" stroke-dasharray="60 60"/>${lamps}` };
    },
    neighbors() {
      let b = '';
      for (let x = -1800; x < 3600; x += 600) {
        [[0, 230, 300], [240, 200, 210], [450, 150, 380]].forEach(([dx, w, h], j) => {
          b += `<rect x="${x + dx}" y="${740 - h}" width="${w - 14}" height="${h}" fill="url(#pWin${j % 2})"/>`;
        });
      }
      return { svg: `<g class="nb">${b}</g>` };
    },
    building(opts) {
      const fl = opts.floors || 5, fh = 96, W = 480, ff = opts.fireFloor || 3;
      let s = `<rect x="${-W / 2}" y="${-fl * fh}" width="${W}" height="${fl * fh}" fill="#323a49"/>
        <rect x="${-W / 2 - 6}" y="${-fl * fh - 14}" width="${W + 12}" height="16" fill="#252b36"/>`;
      for (let f = 0; f < fl; f++) {
        s += `<rect x="${-W / 2}" y="${-f * fh - 4}" width="${W}" height="4" fill="#4a5466"/>`;
        if (f === 0) continue;
        for (let i = 0; i < 5; i++) {
          const x = -W / 2 + 24 + i * 92, y = -f * fh - 72;
          const fire = f === ff - 1, lit = !fire && rnd(f * 5 + i) < .35;
          s += `<rect class="${fire ? 'fw' : ''}" x="${x}" y="${y}" width="64" height="46" rx="2" fill="${fire ? 'url(#gFireWin)' : lit ? '#d6c08e' : '#1a2130'}"/>`;
        }
      }
      /* 1층 상가: 유리창 · 출입구 · 차양 */
      s += `<rect x="${-W / 2 + 20}" y="-74" width="300" height="60" fill="#1f2838"/><rect x="140" y="-84" width="60" height="84" fill="#0b0e14"/>
        <rect x="${-W / 2 - 10}" y="-100" width="${W + 20}" height="14" fill="#7a2b22"/>`;
      /* 세로 간판 */
      const ch = [...(opts.sign || '노래연습장')];
      s += `<g transform="translate(${W / 2 + 6},${-fl * fh + 110})"><rect width="46" height="${ch.length * 42 + 20}" rx="4" fill="#1a0f2a" stroke="#ff5fb0" stroke-width="3"/>
        ${ch.map((c, i) => `<text x="23" y="${42 + i * 42}" text-anchor="middle" font-size="30" font-weight="800" fill="#ffd0ec">${c}</text>`).join('')}</g>`;
      return { svg: s, focus: [0, -((ff - 1) * fh + 51)] };
    },
    engine() { /* 펌프차 옆모습, 앞이 오른쪽 */
      return { svg: `<g class="eng"><rect x="-120" y="-82" width="182" height="66" rx="4" fill="#c81e1e"/>
        <path d="M62 -76 H104 Q118 -76 120 -60 V-16 H62Z" fill="#d82626"/><rect x="76" y="-70" width="34" height="22" rx="3" fill="#8fb4d8"/>
        <rect x="-120" y="-40" width="240" height="7" fill="#f2f2f2"/><rect x="-112" y="-94" width="160" height="8" fill="#b8bec8"/>
        <text x="-30" y="-50" font-size="18" font-weight="800" fill="#ffe3e3" text-anchor="middle">119</text>
        <rect class="lr" x="66" y="-86" width="20" height="8" rx="2" fill="#ff3030"/><rect class="lb" x="90" y="-86" width="20" height="8" rx="2" fill="#3060ff"/>
        <circle cx="-80" cy="-14" r="16" fill="#111"/><circle cx="-80" cy="-14" r="6" fill="#555"/><circle cx="84" cy="-14" r="16" fill="#111"/><circle cx="84" cy="-14" r="6" fill="#555"/></g>`, focus: [0, -50] };
    },
    firefighter() { /* 단순 실루엣 자리표시 */
      return { svg: `<g class="ffx"><rect x="-8" y="-24" width="7" height="24" fill="#1d1b16"/><rect x="2" y="-24" width="7" height="24" fill="#1d1b16"/>
        <rect x="-11" y="-52" width="22" height="30" rx="7" fill="#3a352a"/><rect x="-11" y="-32" width="22" height="4" fill="#d8ff5a"/>
        <rect x="-16" y="-50" width="7" height="20" rx="3" fill="#9aa0a8"/><circle cx="0" cy="-60" r="9" fill="#f2c200"/></g>`, focus: [0, -40] };
    },
    hydrant() {
      return { svg: `<path d="M-9 0 V-24 Q-9 -34 0 -34 Q9 -34 9 -24 V0Z" fill="#d4282a"/><rect x="-14" y="-22" width="28" height="6" rx="3" fill="#a81f20"/>` };
    },
    ladder() {
      let r = ''; for (let y = -20; y > -300; y -= 22) r += `<line x1="-14" y1="${y}" x2="14" y2="${y}" stroke="#c9ced6" stroke-width="4"/>`;
      return { svg: `<g transform="skewX(-6)"><line x1="-14" y1="0" x2="-14" y2="-310" stroke="#c9ced6" stroke-width="5"/><line x1="14" y1="0" x2="14" y2="-310" stroke="#c9ced6" stroke-width="5"/>${r}</g>` };
    },
    smoke(opts, ctx) { /* 연기: 퍼프 여러 개, 세기 = --fire. 위치 = 불난 층 창 줄 */
      const n = ctx.small ? 10 : 16; let s = '';
      for (let i = 0; i < n; i++) {
        const x = Math.round((rnd(i, 1) - .5) * 400), d = (-rnd(i, 2) * 9).toFixed(2), dx = Math.round(60 + rnd(i, 3) * 140);
        s += `<circle class="pf" data-i="${i}" cx="${x}" cy="-10" r="44" fill="url(#gSmoke)" style="--d:${d}s;--dx:${dx}px"/>`;
      }
      return { svg: `<g class="smk" data-n="${n}">${s}</g>` };
    },
    cmdcar() { /* 현장지휘차(흰 차체 · 주황 띠 · 뒷문 열림 + 상황판), 앞이 왼쪽 */
      return { svg: `<g><rect x="-150" y="-118" width="270" height="100" rx="10" fill="#e9ecf1"/><path d="M-150 -100 Q-150 -118 -132 -118 H-96 V-18 H-170 V-70 Q-168 -100 -150 -100Z" fill="#f4f6f9"/>
        <rect x="-160" y="-92" width="52" height="30" rx="4" fill="#7fa6cc"/><rect x="-150" y="-60" width="270" height="14" fill="#e4521b"/>
        <text x="20" y="-74" font-size="20" font-weight="900" fill="#1b2230" text-anchor="middle">현장지휘</text>
        <rect class="lr" x="-120" y="-130" width="26" height="10" rx="3" fill="#ff3030"/><rect class="lb" x="-90" y="-130" width="26" height="10" rx="3" fill="#3060ff"/>
        <rect x="120" y="-116" width="64" height="96" fill="#2a3346"/><rect x="128" y="-108" width="48" height="56" rx="3" fill="#f3f1e6"/>
        <path d="M134 -98 h20 M134 -88 h34 M134 -78 h26 M134 -68 h30" stroke="#3a4660" stroke-width="3"/><circle cx="164" cy="-96" r="4" fill="#e4521b"/>
        <rect x="120" y="-118" width="6" height="100" fill="#cfd4dc"/>
        <circle cx="-110" cy="-16" r="17" fill="#111"/><circle cx="-110" cy="-16" r="6" fill="#555"/><circle cx="70" cy="-16" r="17" fill="#111"/><circle cx="70" cy="-16" r="6" fill="#555"/>
        <ellipse cx="160" cy="-70" rx="90" ry="70" fill="url(#gLamp)" opacity=".25"/></g>`, focus: [40, -60] };
    },
    huddle() { /* 상황판단회의: 지휘차 뒤 상황판 앞에 모인 지휘관들(헬멧 색 = 역할) */
      const P = [[-70, '#f4f4f4', 1], [-28, '#d62b2b', 0], [14, '#f2c200', 0], [56, '#2f6fd6', 0], [96, '#f2c200', 0]];
      const man = (x, hc, lead) => `<g transform="translate(${x},0)">
        <rect x="-9" y="-30" width="8" height="30" fill="#1d1b16"/><rect x="2" y="-30" width="8" height="30" fill="#1d1b16"/>
        <rect x="-13" y="-66" width="26" height="38" rx="8" fill="#3a352a"/><rect x="-13" y="-42" width="26" height="4" fill="#d8ff5a"/><rect x="-13" y="-56" width="26" height="3" fill="#c9ced6"/>
        ${lead ? '<path d="M12 -60 L40 -84" stroke="#3a352a" stroke-width="7" stroke-linecap="round"/>' : '<path d="M-12 -58 L-18 -36 M12 -58 L18 -36" stroke="#3a352a" stroke-width="7" stroke-linecap="round"/>'}
        <circle cx="0" cy="-76" r="11" fill="${hc}"/><rect x="-12" y="-78" width="24" height="4" fill="rgba(0,0,0,.25)"/></g>`;
      return { svg: `<ellipse cx="10" cy="2" rx="140" ry="12" fill="rgba(0,0,0,.35)"/>
        <rect x="-38" y="-62" width="74" height="26" rx="3" fill="#596273"/><rect x="-34" y="-36" width="5" height="36" fill="#3a4250"/><rect x="26" y="-36" width="5" height="36" fill="#3a4250"/>
        <rect x="-30" y="-60" width="58" height="20" fill="#e8e4d6"/><path d="M-26 -52 h22 M2 -52 h20 M-26 -46 h40" stroke="#4a5670" stroke-width="2"/>
        ${P.map(([x, c, l]) => man(x, c, l)).join('')}`, focus: [10, -60] };
    },
    ev() { /* 건물 앞 전기차(승용, 앞이 오른쪽) */
      return { svg: `<g><path d="M-62 -14 V-30 Q-60 -40 -46 -42 L-26 -60 Q-20 -64 -10 -64 H24 Q34 -64 40 -58 L56 -42 Q66 -40 66 -30 V-14Z" fill="#cfd6e0"/>
        <path d="M-22 -56 L-8 -60 H10 V-44 H-34Z M16 -60 H26 Q32 -60 36 -56 L48 -44 H16Z" fill="#33445c"/><rect x="-62" y="-26" width="128" height="4" fill="#3ccb8b"/>
        <circle cx="-36" cy="-12" r="12" fill="#111"/><circle cx="-36" cy="-12" r="5" fill="#666"/><circle cx="40" cy="-12" r="12" fill="#111"/><circle cx="40" cy="-12" r="5" fill="#666"/></g>`, focus: [0, -40] };
    },
    evfire() { /* 전기차 아래 불꽃 · 흰 연기(배터리) */
      let f = ''; for (let i = 0; i < 4; i++) f += `<path class="fl" style="--d:${(-i * .29).toFixed(2)}s" d="M${-40 + i * 26} -6 q-8 -22 0 -40 q8 18 2 26 q10 -8 8 -24 q12 18 0 38Z" fill="url(#gFlame)"/>`;
      return { svg: `<ellipse class="glow" cx="0" cy="-10" rx="110" ry="40" fill="url(#gGlow)"/>${f}<g class="smk evs">${[0, 1, 2, 3, 4].map(i => `<circle class="pf" cx="${-30 + i * 15}" cy="-40" r="22" fill="#d9dde3" opacity=".5" style="--d:${(-i * 1.7).toFixed(2)}s;--dx:${40 + i * 12}px"/>`).join('')}</g>` };
    },
    aerial() { /* 굴절사다리차: 붐을 들어 바스켓을 건물 쪽(왼쪽 위)으로 */
      return { svg: `<g><rect x="-110" y="-80" width="230" height="64" rx="5" fill="#c81e1e"/><path d="M120 -74 H150 Q162 -74 164 -60 V-16 H120Z" fill="#d82626"/><rect x="130" y="-68" width="26" height="20" rx="3" fill="#8fb4d8"/>
        <rect x="-110" y="-40" width="274" height="6" fill="#f2f2f2"/><circle cx="-70" cy="-14" r="15" fill="#111"/><circle cx="20" cy="-14" r="15" fill="#111"/><circle cx="130" cy="-14" r="15" fill="#111"/>
        <rect x="-30" y="-98" width="40" height="20" fill="#9aa0a8"/>
        <path d="M-10 -92 L-120 -260 L-260 -330" stroke="#d6dbe2" stroke-width="14" fill="none" stroke-linejoin="round"/><circle cx="-120" cy="-260" r="10" fill="#8a9099"/>
        <rect x="-300" y="-352" width="60" height="34" rx="3" fill="#e8ecf1" stroke="#9aa0a8" stroke-width="3"/>
        <rect class="lr" x="132" y="-84" width="14" height="7" rx="2" fill="#ff3030"/><rect class="lb" x="148" y="-84" width="14" height="7" rx="2" fill="#3060ff"/></g>`, focus: [-200, -260] };
    },
    ladder18() { /* 소형사다리차(18m): 작은 차에 사다리를 비스듬히 */
      let r = ''; for (let k = 1; k < 12; k++) r += `<line x1="${-k * 17}" y1="${-96 - k * 17}" x2="${-k * 17 + 14}" y2="${-96 - k * 17 + 10}" stroke="#c9ced6" stroke-width="3"/>`;
      return { svg: `<g><rect x="-80" y="-70" width="170" height="54" rx="5" fill="#c81e1e"/><path d="M90 -64 H112 Q122 -64 124 -52 V-16 H90Z" fill="#d82626"/><rect x="96" y="-58" width="22" height="18" rx="3" fill="#8fb4d8"/>
        <circle cx="-50" cy="-14" r="13" fill="#111"/><circle cx="90" cy="-14" r="13" fill="#111"/>
        <path d="M0 -76 L-200 -290 M14 -66 L-186 -280" stroke="#c9ced6" stroke-width="5"/>${r}</g>`, focus: [-80, -180] };
    },
    safety() { /* 생활안전차(승합, 노랑 띠) */
      return { svg: `<g><rect x="-110" y="-96" width="220" height="80" rx="10" fill="#f1f3f6"/><rect x="-110" y="-52" width="220" height="12" fill="#f2c200"/>
        <rect x="60" y="-88" width="44" height="26" rx="4" fill="#7fa6cc"/><rect class="lr" x="-20" y="-106" width="20" height="8" rx="2" fill="#ff3030"/><rect class="lb" x="2" y="-106" width="20" height="8" rx="2" fill="#3060ff"/>
        <text x="-20" y="-64" font-size="18" font-weight="900" fill="#1b2230" text-anchor="middle">생활안전</text>
        <circle cx="-70" cy="-14" r="15" fill="#111"/><circle cx="70" cy="-14" r="15" fill="#111"/></g>`, focus: [0, -60] };
    },
    drone() { /* 드론(쿼드콥터) + 열화상 시야 */
      return { svg: `<g class="drn"><path d="M0 0 L-160 260 L160 260Z" fill="#6fb2ff" opacity=".08"/><rect x="-16" y="-8" width="32" height="14" rx="4" fill="#20262f"/>
        <path d="M-16 -2 L-36 -14 M16 -2 L36 -14 M-16 6 L-36 16 M16 6 L36 16" stroke="#20262f" stroke-width="4"/>
        ${[[-36, -14], [36, -14], [-36, 16], [36, 16]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="16" ry="3" fill="#aab4c3" opacity=".7"/>`).join('')}
        <circle cx="0" cy="8" r="4" fill="#ff3030"/></g>`, focus: [0, 60] };
    },
    fire() {
      let fl = '';
      for (let i = 0; i < 5; i++) fl += `<path class="fl" style="--d:${(-i * .37).toFixed(2)}s" d="M${-184 + i * 92} 10 q-14 -36 0 -64 q14 28 4 40 q16 -12 12 -38 q20 30 0 62Z" fill="url(#gFlame)"/>`;
      return { svg: `<ellipse class="glow" cx="0" cy="0" rx="320" ry="110" fill="url(#gGlow)"/>${fl}` };
    }
  };

  /* ---------- 카메라 ---------- */
  const CAMS = {
    drive: { cx: 1720, cy: 610, h: 500, pcy: 730 }, /* pcy: 세로 화면에서 쓸 cy(있으면) */
    arrive: { cx: 760, cy: 500, h: 760 },
    close: { cx: 700, cy: 500, h: 400 },
    knockdown: { cx: 740, cy: 510, h: 580 },
    wide: { cx: 1560, cy: 480, h: 860, pcy: 700 }, /* 후착대 · 특수차량(건물 오른쪽) — 오른쪽 카드에 가리지 않게 차량 쪽을 왼쪽에 둠 */
    meeting: { cx: 330, cy: 560, h: 620, pcy: 640 }, /* 지휘차 뒤 상황판 앞 회의(건물 왼쪽) */
    done: { cx: 760, cy: 500, h: 760 }
  };

  const CSS = `
  .sim2d{width:100%;height:100%;display:block;--fire:.3}
  .sim2d .sky{fill:url(#gSky)} .sim2d[data-mood=done] .sky{fill:url(#gDawn)}
  .sim2d .smk{opacity:calc(.15 + var(--fire) * .85)}
  .sim2d .pf{transform-box:fill-box;transform-origin:center;animation:simRise 9s linear infinite;animation-delay:var(--d)}
  .sim2d .glow{opacity:calc(var(--fire) * .9);animation:simFlick 1.3s ease-in-out infinite alternate}
  .sim2d .fl{opacity:var(--fire);transform-box:fill-box;transform-origin:bottom;transform:scaleY(calc(.3 + var(--fire)));animation:simFlame .9s ease-in-out infinite alternate;animation-delay:var(--d)}
  .sim2d .fw{opacity:calc(.25 + var(--fire) * .75)}
  .sim2d .lr{animation:simBlink .5s steps(1) infinite} .sim2d .lb{animation:simBlink .5s steps(1) infinite reverse}
  .sim2d .drn{animation:simHover 2.4s ease-in-out infinite alternate}
  @keyframes simHover{from{transform:translateY(0)}to{transform:translateY(-10px)}}
  .sim2d.driving .nb{animation:simScroll 6s linear infinite} .sim2d.driving .lane{animation:simLane .6s linear infinite}
  .sim2d.driving .eng{animation:simBob .4s ease-in-out infinite alternate}
  .sim2d.still *{animation-play-state:paused!important}
  @keyframes simRise{0%{transform:translate(0,0) scale(.35);opacity:0}15%{opacity:.85}100%{transform:translate(var(--dx),-460px) scale(2.8);opacity:0}}
  @keyframes simFlick{from{opacity:calc(var(--fire) * .7)}to{opacity:calc(var(--fire) * 1)}}
  @keyframes simFlame{from{transform:scaleY(calc(.25 + var(--fire) * .8))}to{transform:scaleY(calc(.35 + var(--fire) * 1.1))}}
  @keyframes simBlink{0%{opacity:1}50%{opacity:.15}}
  @keyframes simScroll{from{transform:translateX(0)}to{transform:translateX(-600px)}}
  @keyframes simLane{from{stroke-dashoffset:0}to{stroke-dashoffset:120}}
  @keyframes simBob{from{transform:translateY(0)}to{transform:translateY(-2px)}}
  @media (prefers-reduced-motion:reduce){.sim2d *{animation:none!important}}`;
  const DEFS = `<defs>
    <linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070d"/><stop offset="1" stop-color="#111a2c"/></linearGradient>
    <linearGradient id="gDawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2440"/><stop offset=".7" stop-color="#4a4a62"/><stop offset="1" stop-color="#b07a5a"/></linearGradient>
    <linearGradient id="gFireWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff5a14"/></linearGradient>
    <linearGradient id="gFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a14"/><stop offset=".6" stop-color="#ffb347"/><stop offset="1" stop-color="#fff1b0" stop-opacity=".2"/></linearGradient>
    <radialGradient id="gSmoke"><stop offset="0" stop-color="#9a9ea8" stop-opacity=".8"/><stop offset=".6" stop-color="#5d616b" stop-opacity=".5"/><stop offset="1" stop-color="#2a2c33" stop-opacity="0"/></radialGradient>
    <radialGradient id="gGlow"><stop offset="0" stop-color="#ff7a2a" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>
    <linearGradient id="gLamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></linearGradient>
    <pattern id="pWin0" width="40" height="44" patternUnits="userSpaceOnUse"><rect width="40" height="44" fill="#151a24"/><rect x="10" y="12" width="20" height="18" fill="#232a37"/></pattern>
    <pattern id="pWin1" width="40" height="44" patternUnits="userSpaceOnUse"><rect width="40" height="44" fill="#121722"/><rect x="10" y="12" width="20" height="18" fill="#3a3324"/></pattern>
  </defs>`;

  /* ---------- 장면 관리 ---------- */
  const S = { ok: false };
  function vb(c) {
    const r = S.el.getBoundingClientRect(), asp = (r.width || innerWidth) / (r.height || innerHeight);
    let { cx, cy, h } = c;
    if (asp < .8) { h *= 1.7; cy = (c.pcy || cy) + h * .15; } /* 세로 화면: 넓게 보고, 아래 결정 카드에 가리지 않게 위로 */
    const w = h * asp;
    if (asp > 1.8) cx += w * .2;              /* 가로 휴대폰: 오른쪽 카드가 넓어 더 왼쪽으로 */
    else if (asp > 1.2) cx += w * .12;        /* 가로 화면: 오른쪽 카드를 피해 왼쪽으로 */
    return [cx - w / 2, cy - h / 2, w, h];
  }
  function target() {
    const c = Object.assign({}, CAMS[S.cam] || CAMS.arrive);
    const f = S.focus && S.items[S.focus];
    if (f && S.cam !== 'drive') { c.cx += (f.fx - c.cx) * .35; c.cy += (f.fy - c.cy) * .35; }
    return vb(c);
  }
  function go(jump) {
    const to = target(); cancelAnimationFrame(S.tw);
    if (jump || S.reduced || !S.cur) { S.cur = to; S.svg.setAttribute('viewBox', to.join(' ')); return; }
    const from = S.cur.slice(), t0 = performance.now(), D = 900;
    const step = now => { /* 전환하는 동안만 도는 짧은 보간(상시 루프 아님) */
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      S.cur = from.map((v, i) => v + (to[i] - v) * e); S.svg.setAttribute('viewBox', S.cur.join(' '));
      if (k < 1) S.tw = requestAnimationFrame(step);
    };
    S.tw = requestAnimationFrame(step);
  }
  function init(el, meta, o) {
    try {
      S.el = el; S.reduced = !!(o && o.reduced); S.items = {};
      if (!document.getElementById('sim2d-css')) { const st = document.createElement('style'); st.id = 'sim2d-css'; st.textContent = CSS; document.head.appendChild(st); }
      const ctx = { small: Math.min(innerWidth, innerHeight) < 600 };
      const ents = Object.entries(meta.objects || {}).sort((a, b) => ((a[1].at || [-99])[0]) - ((b[1].at || [-99])[0]));
      let body = '';
      for (const [id, d] of ents) {
        const make = OBJECTS[d.type]; if (!make) { console.warn('사물 없음:', d.type); continue; }
        const r = make(d.opts || {}, ctx) || {}, [x, y] = d.at ? at2d(d.at) : [0, 0];
        const f = r.focus || [0, 0];
        S.items[id] = { x, y, fx: x + f[0], fy: y + f[1] };
        body += `<g class="obj o-${d.type}" data-id="${id}" transform="translate(${x},${y})">${r.svg || ''}</g>`;
      }
      el.innerHTML = `<svg class="sim2d" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-label="현장 그림">${DEFS}
        <rect class="sky" x="-3000" y="-3000" width="9000" height="6000"/>${body}</svg>`;
      S.svg = el.querySelector('svg'); S.cam = 'arrive'; S.ok = true;
      for (const [id, it] of Object.entries(S.items)) it.g = S.svg.querySelector(`[data-id="${id}"]`);
      S.puffs = [...S.svg.querySelectorAll('.pf')];
      addEventListener('resize', () => go(true));
      go(true); setFire(.3);
      return true;
    } catch (e) { console.warn('그림 시작 실패', e); S.ok = false; return false; }
  }
  function setView(v) {
    if (!S.ok) return;
    if (v.show) { const show = new Set(v.show); for (const [id, it] of Object.entries(S.items)) it.g.style.display = show.has(id) ? '' : 'none'; }
    if (v.cam) S.cam = v.cam;
    S.focus = v.focus || null;
    const drive = S.cam === 'drive', e = S.items.engine1;
    S.svg.classList.toggle('driving', drive);
    if (e) e.g.setAttribute('transform', drive ? `translate(${CAMS.drive.cx},${GROUND})` : `translate(${e.x},${e.y})`);
    go(false);
  }
  function setFire(k) {
    if (!S.ok) return; k = Math.max(0, Math.min(1, k));
    S.svg.style.setProperty('--fire', k.toFixed(2));
    const n = Math.max(2, Math.round(S.puffs.length * (.15 + k * .85)));
    S.puffs.forEach((p, i) => { p.style.display = i < n ? '' : 'none'; });
  }
  function setMood(m) { if (S.ok) S.svg.dataset.mood = m || ''; }
  function pause(b) { if (S.ok) S.svg.classList.toggle('still', !!b); }
  function enable(on) { S.on = !!on; pause(!on); }

  window.SimScene = {
    OBJECTS, CAMS, init, setView, setFire, setMood, enable, pause,
    get ok() { return S.ok; }
  };
})();
