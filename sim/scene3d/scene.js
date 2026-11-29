/* 3D 현장: 5층 다중이용업소 상가 건물 · 3층(노래연습장) 화재 · 가상 현장(교육용)
   ?view=cmd|front|left|rear|right|top  처음 시점
   ?still=1  움직임 없이 한 장면(인쇄 · 편집 화면용 사진 찍기)
   ?ui=0     단추 · 이름표 숨김
   지휘소 시점: 47 AI(SACHIL:47 앱 캐릭터, docs/47-ai.md)가 지휘소에서 화재 건물을 바라보는 뒷모습 */
(() => {
  const q = new URLSearchParams(location.search);
  const STILL = q.get('still') === '1';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (q.get('ui') === '0') document.body.classList.add('noui');
  const cv = document.getElementById('c');
  const toParent = m => { try { if (window.parent !== window) window.parent.postMessage(m, location.origin); } catch (e) { } };
  if (!window.THREE) { document.getElementById('err').style.display = 'grid'; toParent({ sim: 'fail' }); return; }
  let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: STILL }); }
  catch (e) { document.getElementById('err').style.display = 'grid'; toParent({ sim: 'fail' }); return; }
  /* 교안 안에서는 iframe 이 1920×1080 이고 슬라이드 전체가 축소됨 → 실제로 보이는 크기에 맞춰 해상도 · 단추 크기를 정함 */
  const shown = () => { try { const fe = window.frameElement; if (fe) { const r = fe.getBoundingClientRect(); return Math.max(.15, Math.min(1, r.width / innerWidth)); } } catch (e) { } return 1; };
  let SHOWN = shown();
  const setPR = () => R.setPixelRatio(Math.max(.5, Math.min((devicePixelRatio || 1) * SHOWN, 1.5)));
  setPR();
  const uiScale = () => { const k = Math.min(2.6, Math.max(1, .82 / SHOWN)); const ui = document.querySelector('.ui'), tag = document.getElementById('tag');
    if (k > 1.05) { ui.style.cssText = `left:50%;right:auto;width:${Math.round(innerWidth / k) - 24}px;transform:translateX(-50%) scale(${k})`; tag.style.cssText = `transform:scale(${k});max-width:${Math.round(innerWidth / k) - 40}px`; }
    else { ui.style.cssText = ''; tag.style.cssText = ''; } };
  uiScale();
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const MOBILE = Math.min(innerWidth, innerHeight) * SHOWN < 600 || /Mobi|Android|iPhone/.test(navigator.userAgent);

  const S = new THREE.Scene();
  S.background = new THREE.Color(0x0B1222);
  S.fog = new THREE.Fog(0x0B1222, 70, 190);
  const cam = new THREE.PerspectiveCamera(48, 1, .1, 500);

  /* ---------- 공용 ---------- */
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85, metalness: 0 }, o || {}));
  const box = (w, h, d, mat, x, y, z, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (p || S).add(m); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, p, seg) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), mat); m.position.set(x, y, z); (p || S).add(m); return m; };
  const sph = (r, mat, x, y, z, p, ws, hs) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws || 24, hs || 16), mat); m.position.set(x, y, z); (p || S).add(m); return m; };
  function textTex(t, o) {
    o = Object.assign({ w: 512, h: 128, bg: '#1B2230', fg: '#FFFFFF', size: 72, weight: 800, vertical: false, border: null }, o || {});
    const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const g = c.getContext('2d');
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, o.w, o.h); }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = 10; g.strokeRect(5, 5, o.w - 10, o.h - 10); }
    g.fillStyle = o.fg; g.font = `${o.weight} ${o.size}px "Pretendard Variable",Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.vertical) { const ch = [...t]; const step = o.h / (ch.length + .6); ch.forEach((k, i) => g.fillText(k, o.w / 2, step * (i + .8))); }
    else g.fillText(t, o.w / 2, o.h / 2 + 4);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
  }
  const plane = (w, h, tex, x, y, z, ry, p, emissive) => { const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: emissive ? 0xffffff : 0x000000, emissiveMap: emissive ? tex : null, emissiveIntensity: emissive || 0, roughness: .7 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry || 0; (p || S).add(m); return m; };

  /* ---------- 빛 ---------- */
  S.add(new THREE.HemisphereLight(0x8FA6D8, 0x1A1410, .55));
  const moon = new THREE.DirectionalLight(0xB9C8F0, .55); moon.position.set(-40, 60, 50); S.add(moon);
  const street = []; // 가로등
  const rearL = new THREE.DirectionalLight(0x9DB0D8, .8); rearL.position.set(20, 30, -60); S.add(rearL);
  /* ---------- 땅 · 도로 ---------- */
  box(260, .2, 260, M(0x1C2230), 0, -.1, 0);
  box(260, .05, 12, M(0x22262E), 0, .02, 14);                // 차도 (z 8~20)
  for (let x = -120; x < 120; x += 8) box(3.5, .03, .25, M(0xD8D2B8, { roughness: .6 }), x, .06, 14);
  box(260, .25, 3, M(0x3A404C), 0, .12, 6.5);                  // 보도(건물 앞)
  box(260, .25, 4, M(0x3A404C), 0, .12, 22);                   // 건너편 보도
  [[-24, 5.3], [8, 5.3], [30, 23.5], [-30, 23.5]].forEach(([x, z]) => {
    cyl(.12, .14, 7, M(0x4A505C, { metalness: .5 }), x, 3.5, z);
    if (!MOBILE) { const l = new THREE.PointLight(0xFFD9A0, 12, 18, 2); l.position.set(x, 7, z); S.add(l); street.push(l); }
    sph(.35, M(0xFFE7BF, { emissive: 0xFFD9A0, emissiveIntensity: 2 }), x, 7, z);
  });

  /* ---------- 화재 건물: 5층 다중이용업소 상가 ---------- */
  const W = 22, DP = 14, FH = 3.6, NF = 5, B = new THREE.Group(); S.add(B);
  const wall = M(0x8C8F96), band = M(0x5C616B), glassOn = M(0x2A3446, { emissive: 0xFFE2B0, emissiveIntensity: .35, roughness: .2, metalness: .3 }),
    glassOff = M(0x1A2130, { roughness: .2, metalness: .4 }), glassFire = M(0x3A1A0A, { emissive: 0xFF5A14, emissiveIntensity: 2.4, roughness: .3 }),
    glassSmoke = M(0x2A2522, { emissive: 0x6A3A1E, emissiveIntensity: .5, roughness: .4 });
  box(W, FH * NF, DP, wall, 0, FH * NF / 2, 0, B);
  box(W + .6, .6, DP + .6, band, 0, FH * NF + .3, 0, B);         // 옥상 난간
  box(4, 2.6, 3, M(0x6E737C), 6.5, FH * NF + 1.3, -2, B);        // 옥탑(계단실)
  const USE = ['음식점', 'PC방', '노래연습장', '고시원', '학원'];
  const FIREF = 2; // 0부터: 3층
  const windows = { fire: [], smoke: [] };
  for (let f = 0; f < NF; f++) {
    const y0 = f * FH;
    box(W + .3, .35, DP + .3, band, 0, y0 + FH - .1, 0, B);        // 층 띠
    if (f === 0) { // 1층: 상점 유리 + 출입구
      box(13, 2.6, .2, glassOn, -3.5, 1.5, DP / 2 + .05, B);
      box(3.2, 2.8, .25, M(0x101520), 7.6, 1.4, DP / 2 + .06, B);  // 주 출입구(계단실)
      plane(3, .7, textTex('출입구', { w: 384, h: 96, bg: '#0E5A3A', size: 54 }), 7.6, 3.2, DP / 2 + .2, 0, B, .6);
      continue;
    }
    const mat = f === FIREF ? glassFire : (f === FIREF + 1 ? glassSmoke : (f === 4 ? glassOff : glassOn));
    // 3층(노래연습장)은 창이 작고 일부 막힘(밀폐형 업소)
    const n = f === FIREF ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + 2.2 + i * ((W - 4.4) / (n - 1));
      if (f === FIREF && i === 1) { box(2.4, 1.7, .22, M(0x34302C), x, y0 + 1.9, DP / 2 + .05, B); continue; } // 막힌 창
      const w = box(2.4, 1.7, .2, mat, x, y0 + 1.9, DP / 2 + .05, B);
      if (f === FIREF) windows.fire.push(w.position.clone());
      if (f === FIREF + 1) windows.smoke.push(w.position.clone());
    }
    // 옆면(좌측 x-) 창
    for (let i = 0; i < 3; i++) box(.2, 1.6, 2.2, f === FIREF ? glassFire : (f === 3 ? glassSmoke : glassOff), -W / 2 - .05, y0 + 1.9, -4 + i * 4, B);
    // 뒷면 창
    for (let i = 0; i < 4; i++) box(2.2, 1.5, .2, f === FIREF ? glassSmoke : glassOff, -7 + i * 4.6, y0 + 1.9, -DP / 2 - .05, B);
  }
  // 층별 간판(앞면 오른쪽 세로 간판 + 층 띠 간판)
  plane(1.6, 13, textTex('노래연습장', { w: 160, h: 1300, bg: '#1A0E2E', fg: '#FF6AD5', size: 120, vertical: true, border: '#FF6AD5' }), W / 2 - .2, FH * 2.9, DP / 2 + .9, 0, B, 1.4);
  const signC = ['#7A2E12', '#1E3A8A', '#4C1D95', '#334155', '#14532D'];
  for (let f = 1; f < NF; f++) plane(7, .95, textTex(`${f + 1}F  ${USE[f]}`, { w: 700, h: 96, bg: signC[f], size: 56 }), -4, f * FH + FH - .85, DP / 2 + .2, 0, B, .9);
  plane(7, .95, textTex(`1F  ${USE[0]}`, { w: 700, h: 96, bg: signC[0], size: 56 }), -4, 3.25, DP / 2 + .2, 0, B, .9);
  // 뒷면 비상구 + 옥외 계단(뒤)
  box(1.8, 2.4, .25, M(0x0E5A3A), 5, 1.2, -DP / 2 - .1, B);
  { const el = new THREE.PointLight(0x7CFFB0, 14, 12, 2); el.position.set(5, 3.4, -DP / 2 - 2); S.add(el); }
  plane(2.4, .6, textTex('비상구', { w: 320, h: 80, bg: '#0E8A4A', size: 52 }), 5, 2.9, -DP / 2 - .26, Math.PI, B, 1.2);
  for (let f = 1; f < NF; f++) box(3, .2, 1.6, M(0x50565F, { metalness: .5 }), 5, f * FH, -DP / 2 - .9, B);
  box(.12, FH * NF, .12, M(0x50565F), 3.5, FH * NF / 2, -DP / 2 - 1.7, B); box(.12, FH * NF, .12, M(0x50565F), 6.5, FH * NF / 2, -DP / 2 - 1.7, B);
  // 우측 계단실 돌출부
  box(4, FH * NF + 1, 5, M(0x7C8088), W / 2 + 2, (FH * NF + 1) / 2, 2, B);

  /* ---------- 이웃 건물 ---------- */
  const nb = (w, h, d, x, z, c, lit) => { box(w, h, d, M(c), x, h / 2, z); for (let y = 2; y < h - 1; y += 3.4) for (let i = 0; i < Math.floor(w / 3.2); i++) if ((i * 7 + y) % 3) box(1.6, 1.2, .1, lit && (i + y) % 2 ? glassOn : glassOff, x - w / 2 + 1.8 + i * 3.2, y, z + d / 2 + .05); };
  nb(10, 10.8, 13, -17.4, 0, 0x6E6A64, true);     // 좌측 3층(1.4m 간격 — 연소 확대 위험)
  nb(14, 22, 15, 21.5, -1, 0x5F6670, true);       // 우측 6층
  nb(16, 14, 12, -6, -24, 0x575C66, false);       // 뒤쪽
  nb(18, 26, 14, 30, -26, 0x4E545E, true);
  for (let i = 0; i < 6; i++) nb(12, 8 + (i * 5) % 14, 12, -60 + i * 22, 38, 0x4A4F58, true); // 길 건너

  /* ---------- 소방 차량 · 지휘소 ---------- */
  function engine(x, z, ry, label, ladder) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.add(g);
    const red = M(0xC81E1E, { roughness: .45, metalness: .2 });
    box(2.5, 2.4, 8.2, red, 0, 1.75, 0, g); box(2.5, 1.4, 2.2, red, 0, 1.2, 4.9, g);
    box(2.3, .9, .1, M(0x1C2A3A, { roughness: .2, metalness: .5 }), 0, 2.3, 6.01, g);
    box(2.56, .22, 8.2, M(0xF2F2F2, { emissive: 0xffffff, emissiveIntensity: .15 }), 0, 1.3, 0, g);
    for (const zz of [-2.8, 0, 3.8]) for (const xx of [-1.25, 1.25]) { const wh = cyl(.55, .55, .4, M(0x111111), xx, .55, zz, g); wh.rotation.z = Math.PI / 2; }
    const bar = box(1.6, .2, .4, M(0x2244FF, { emissive: 0x3355FF, emissiveIntensity: 2 }), 0, 3.05, 4.6, g); bar.userData.flash = true;
    plane(4, .7, textTex(label, { w: 512, h: 90, bg: '#C81E1E', fg: '#fff', size: 58 }), 1.27, 2.1, -.5, Math.PI / 2, g, .5);
    if (ladder) { const lg = new THREE.Group(); lg.position.set(0, 3.1, -2.5); g.add(lg); const lr = M(0xD0D4DA, { metalness: .6, roughness: .35 }); box(.9, .35, 11, lr, 0, 0, 5.5, lg); lg.rotation.x = -.62; }
    return g;
  }
  const E1 = engine(-13, 11.5, Math.PI / 2, '펌프차 1', false); // 선착대(도착 직후 장면에는 이것만)
  /* 출동대 전개(교육생이 결정한 뒤 「전개 보기」로 보여 줌): 펌프차 2 · 고가사다리차 · 수관 · 진입 대원 */
  let ladderDEP = null;
  const DEP = new THREE.Group(); S.add(DEP); let mark = S.children.length;
  const toDEP = () => { const add = S.children.slice(mark); add.forEach(o => DEP.add(o)); mark = S.children.length; };
  engine(5, 16.5, -Math.PI / 2, '펌프차 2', false);
  engine(-1.5, 11.5, Math.PI / 2, '고가사다리차', false);
  { // 사다리: 바람 위쪽(왼쪽)에서 4층 구조대상자 창으로
    const lg = new THREE.Group(); lg.position.set(-3.2, 3.3, 11.5); S.add(lg); ladderDEP = lg;
    const tgt = new THREE.Vector3(-1.9, 3 * 3.6 + 1.3, 7.6); const L = lg.position.distanceTo(tgt);
    const lr = M(0xD0D4DA, { metalness: .6, roughness: .35 }); box(.9, .35, L, lr, 0, 0, L / 2, lg); box(1.1, .5, .9, lr, 0, 0, L - .2, lg);
    lg.lookAt(tgt); cyl(.6, .7, .5, M(0x8A8F99, { metalness: .5 }), -3.2, 3.05, 11.5);
  }
  toDEP();
  // 지휘차 + 현장지휘소(길 건너 보도)
  const CP = new THREE.Vector3(-1.5, 0, 25.5);
  const CMDCAR = (() => {
    const g = new THREE.Group(); g.position.set(CP.x - 8, 0, CP.z + 1.5); g.rotation.y = Math.PI / 2; S.add(g);
    box(2.2, 1.9, 5.2, M(0xF4F4F4, { roughness: .4 }), 0, 1.45, 0, g); box(2.24, .35, 5.2, M(0xE4521B), 0, 1.25, 0, g);
    for (const zz of [-1.7, 1.7]) for (const xx of [-1.1, 1.1]) { const wh = cyl(.45, .45, .35, M(0x111111), xx, .45, zz, g); wh.rotation.z = Math.PI / 2; }
    const bar = box(1.4, .18, .35, M(0xFF3322, { emissive: 0xFF3322, emissiveIntensity: 2 }), 0, 2.5, 1, g); bar.userData.flash = true;
    plane(3.6, .6, textTex('현장지휘차', { w: 480, h: 80, bg: '#E4521B', size: 52 }), 1.13, 1.8, 0, Math.PI / 2, g, .5);
    return g;
  })();
  // 지휘소 깃발 · 상황판
  cyl(.05, .05, 3.2, M(0xCCCCCC, { metalness: .6 }), CP.x + 3.2, 1.6, CP.z + 6);
  plane(1.6, 1, textTex('현장지휘소', { w: 320, h: 200, bg: '#E4521B', size: 54 }), CP.x + 4.05, 2.7, CP.z + 6, 0, null, .6);
  
  // 소화전 · 수관
  const hyd = new THREE.Vector3(-12, 0, 6.2); cyl(.25, .3, .9, M(0xD7261E), hyd.x, .45, hyd.z); sph(.26, M(0xD7261E), hyd.x, .95, hyd.z);
  const hose = (pts, c) => { const cur = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(cur, 40, .09, 6), M(c || 0xEDE6D2)); S.add(m); };
  mark = S.children.length;
  hose([[hyd.x, .3, hyd.z], [-12.5, .15, 8], [-13, .15, 10.3]]);
  hose([[-11.8, .3, 10.4], [-6, .15, 8.6], [2, .15, 7.6], [7.6, .15, 7.2], [7.6, .3, 6.9]]);
  toDEP();

  /* ---------- 대원(단순) ---------- */
  const tan = M(0xB89A5A, { roughness: .9 }), refl = M(0xE8F04A, { emissive: 0xE8F04A, emissiveIntensity: .35 }), blk = M(0x15171B);
  function crew(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.add(g);
    box(.32, .8, .32, tan, -.14, .4, 0, g); box(.32, .8, .32, tan, .14, .4, 0, g);
    box(.62, .75, .42, tan, 0, 1.2, 0, g); box(.64, .08, .44, refl, 0, 1.0, 0, g);
    sph(.2, M(0xE9E2CF), 0, 1.78, 0, g); box(.5, .6, .18, M(0x8A8F99, { metalness: .5 }), 0, 1.25, -.28, g); // 공기호흡기
    return g;
  }
  crew(-11.6, 8.9, -2.4); crew(-10.4, 9.4, -2.8); // 선착대 2명
  mark = S.children.length; crew(6.6, 8.2, Math.PI); crew(7.9, 8.4, Math.PI); crew(-3.4, 9.2, Math.PI); toDEP();
  DEP.visible = q.get('dep') === '1';

  /* ---------- 구조대상자(4층 창가) ---------- */
  const waving = [], people = [];
  [-W / 2 + 2.2 + 2 * (W - 4.4) / 5, -W / 2 + 2.2 + 3 * (W - 4.4) / 5].forEach((x, i) => {
    const g = new THREE.Group(); g.position.set(x, 3 * FH + 1.2, DP / 2 + .25); S.add(g); people.push(g);
    box(.5, .7, .3, M(i ? 0x2F6FD6 : 0xE2E2E2), 0, .35, 0, g); sph(.18, M(0xE0B892), 0, .9, 0, g);
    const arm = box(.1, .6, .1, M(0xE0B892), .32, .75, 0, g); arm.geometry.translate(0, .3, 0); arm.position.y = .55; waving.push(arm);
  });

  /* ---------- 47 AI (SACHIL:47 앱 캐릭터: 흰 둥근 헬멧 · 청록 눈 · 노란 헤드셋 · 빨간 경광등 · 황갈색 방화복 · 반사띠 · 검정 장갑 · 부츠 · 태블릿) ---------- */
  const AI = new THREE.Group(); AI.position.copy(CP); S.add(AI);
  (() => {
    const s = 1.05, g = new THREE.Group(); g.scale.setScalar(s); AI.add(g);
    const coat = M(0xC2A05A, { roughness: .9 }), stripe = M(0xF2E640, { emissive: 0xF2E640, emissiveIntensity: .25 }), silver = M(0xC9CDD3, { metalness: .7, roughness: .3 });
    const glove = M(0x17181B, { roughness: .7 });
    // 다리 · 부츠
    for (const x of [-.17, .17]) { box(.3, .72, .32, coat, x, .62, 0, g); box(.31, .06, .33, stripe, x, .42, 0, g); box(.32, .28, .42, glove, x, .14, .04, g); box(.24, .2, .06, M(0x2B2B2B), x, .78, .17, g); }
    // 몸통
    const body = box(.78, .86, .5, coat, 0, 1.38, 0, g);
    box(.8, .07, .52, stripe, 0, 1.2, 0, g); box(.8, .03, .52, silver, 0, 1.25, 0, g);
    box(.8, .07, .52, stripe, 0, 1.6, 0, g); box(.8, .03, .52, silver, 0, 1.65, 0, g);
    box(.8, .09, .52, M(0x111214), 0, 1.02, 0, g); // 벨트
    box(.6, .3, .1, coat, 0, 1.86, -.02, g);        // 깃
    // 팔(오른팔: 태블릿 들고 / 왼팔: 내림)
    const armR = new THREE.Group(); armR.position.set(.47, 1.72, 0); g.add(armR);
    box(.22, .62, .24, coat, 0, -.3, 0, armR); box(.23, .05, .25, stripe, 0, -.42, 0, armR); armR.rotation.x = -.9; armR.rotation.z = .12;
    box(.22, .2, .22, glove, .47, 1.22, .42, g);
    const tab = box(.46, .32, .03, M(0x0F1420, { emissive: 0x2EE6E6, emissiveIntensity: .45, roughness: .3 }), .3, 1.32, .52, g); tab.rotation.x = -.95;
    const armL = new THREE.Group(); armL.position.set(-.47, 1.72, 0); g.add(armL);
    box(.22, .66, .24, coat, 0, -.33, 0, armL); box(.23, .05, .25, stripe, 0, -.45, 0, armL); box(.22, .2, .22, glove, 0, -.72, .02, armL); armL.rotation.z = -.08;
    // 무전기 선(어깨)
    box(.08, .16, .05, M(0x111111), .2, 1.72, .27, g);
    // 헬멧(흰 둥근) · 눈(청록) · 헤드셋(노랑) · 경광등(빨강)
    const head = sph(.42, M(0xF6F7F9, { roughness: .35 }), 0, 2.28, 0, g, 32, 24);
    const visor = sph(.405, M(0x0B1220, { roughness: .2, metalness: .3 }), 0, 2.27, .035, g, 32, 24); visor.scale.set(1, .42, 1);
    for (const x of [-.14, .14]) { const e = sph(.075, M(0x6FF6FF, { emissive: 0x3FE8FF, emissiveIntensity: 2.2 }), x, 2.27, .41, g); e.scale.set(1, .8, .4); }
    for (const x of [-.43, .43]) { const ear = cyl(.15, .15, .1, M(0xF2D21F, { roughness: .4 }), x, 2.26, 0, g, 24); ear.rotation.z = Math.PI / 2; cyl(.09, .09, .11, M(0x23252B), x * 1.02, 2.26, 0, g, 18).rotation.z = Math.PI / 2; }
    const band = new THREE.Mesh(new THREE.TorusGeometry(.43, .03, 8, 32, Math.PI), M(0x23252B)); band.position.set(0, 2.28, 0); band.rotation.z = 0; g.add(band);
    cyl(.035, .035, .1, M(0x888888), 0, 2.72, 0, g);
    const beacon = sph(.06, M(0xFF2A2A, { emissive: 0xFF2020, emissiveIntensity: 2.5 }), 0, 2.8, 0, g); beacon.userData.flash = true;
    AI.userData.head = head;
    const fill = new THREE.PointLight(0xFFF1DC, 9, 9, 2); fill.position.set(.8, 3.2, -2.2); AI.add(fill); // 뒤에서 비추는 조명(헬멧 · 방화복이 보이게)
  })();
  // 건물 쪽을 바라봄(3층 화재층)
  const LOOK = new THREE.Vector3(0, FH * 2.5, 0);
  AI.lookAt(new THREE.Vector3(LOOK.x, 0, LOOK.z));
  // 47 AI 발밑 표시
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, .9, 40), new THREE.MeshBasicMaterial({ color: 0x3FE8FF, transparent: true, opacity: .55, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(CP.x, .27, CP.z); S.add(ring);

  /* ---------- 불 · 연기 ---------- */
  function softTex(inner, outer) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, inner); r.addColorStop(.45, outer); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  const flameTex = softTex('rgba(255,240,180,1)', 'rgba(255,110,20,.75)');
  const smokeTex = softTex('rgba(70,66,64,.95)', 'rgba(40,38,38,.5)');
  const flames = [];
  windows.fire.forEach((p, wi) => {
    for (let k = 0; k < (MOBILE ? 4 : 7); k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.userData = { base: new THREE.Vector3(p.x + (Math.random() - .5) * 2, p.y - .3, p.z + .3), ph: Math.random() * 6.28, sp: 1.6 + Math.random() };
      S.add(sp); flames.push(sp);
    }
  });
  const fireLights = windows.fire.slice(0, 3).map((p, i) => { const l = new THREE.PointLight(0xFF6A1A, 60, 26, 2); l.position.set(p.x, p.y, p.z + 2.5); S.add(l); return l; });
  // 좌측 옆 창 불빛
  const sideL = new THREE.PointLight(0xFF6A1A, 25, 14, 2); sideL.position.set(-W / 2 - 1.5, FH * 2 + 1.8, 0); S.add(sideL);
  // 연기: Points 한 개
  const NS = MOBILE ? 700 : 1300;
  const sPos = new Float32Array(NS * 3), sData = [];
  const sources = windows.fire.concat(windows.smoke.slice(1, 4)).concat([new THREE.Vector3(-W / 2 - .3, FH * 2 + 1.9, 0)]);
  for (let i = 0; i < NS; i++) { const src = sources[i % sources.length]; sData.push({ src, age: Math.random(), life: 5 + Math.random() * 5, dx: (Math.random() - .5) * 1.2, dz: .6 + Math.random() * .8 }); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sMat = new THREE.PointsMaterial({ map: smokeTex, size: 4.2, transparent: true, opacity: .55, depthWrite: false, sizeAttenuation: true, color: 0x8E8A86 });
  const smoke = new THREE.Points(sGeo, sMat); S.add(smoke);
  const WIND = new THREE.Vector3(1.4, 0, -.4); // 바람: 오른쪽 · 약간 뒤로
  function stepSmoke(dt) {
    for (let i = 0; i < NS; i++) {
      const d = sData[i]; d.age += dt / d.life; if (d.age > 1) d.age -= 1;
      const a = d.age, s = d.src;
      sPos[i * 3] = s.x + d.dx * a * 6 + WIND.x * a * 10 + Math.sin(a * 6 + i) * .6;
      sPos[i * 3 + 1] = s.y + .5 + a * a * 22 + a * 6;
      sPos[i * 3 + 2] = s.z + .5 + d.dz * (1 - a) * 2 + WIND.z * a * 10;
    }
    sGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- 층 이름표 ---------- */
  const labels = new THREE.Group(); S.add(labels); const floorLabels = new THREE.Group(); labels.add(floorLabels);
  for (let f = 0; f < NF; f++) {
    const fire = f === FIREF;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${f + 1}층 ${USE[f]}${fire ? ' · 발화층' : ''}`, { w: 640, h: 120, bg: fire ? 'rgba(228,82,27,.95)' : 'rgba(14,19,30,.85)', size: 58 }), depthTest: false, transparent: true }));
    sp.scale.set(6.4, 1.2, 1); sp.position.set(-W / 2 - 5.6, f * FH + 1.9, DP / 2); sp.renderOrder = 10; floorLabels.add(sp);
  }
  const lbl = (t, x, y, z, bg, dt) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(t, { w: 520, h: 110, bg: bg || 'rgba(14,19,30,.85)', size: 50 }), depthTest: !!dt, transparent: true })); sp.scale.set(4.7, 1, 1); sp.position.set(x, y, z); sp.renderOrder = 10; labels.add(sp); return sp; };
  const victimLbl = lbl('구조대상자 2명', -1, 3 * FH + 3.4, DP / 2 + .5, 'rgba(217,58,58,.95)', true);
  lbl('후면 비상구 · 옥외계단', 5, 4.4, -DP / 2 - 2.6, 'rgba(14,138,74,.95)', true);
  lbl('인접 건물 · 간격 1.4m', -19, 14, 3, 'rgba(14,19,30,.85)', true);
  const aiLabel = lbl('47 AI · 현장지휘소', CP.x, 3.9, CP.z, 'rgba(15,140,150,.95)', true);

  /* ---------- 시점 ---------- */
  const V = {
    cmd: { name: '지휘소 시점', pos: [CP.x + .6, 3.3, CP.z + 8.6], tgt: [CP.x - 1.2, 6.6, 0] },
    front: { name: '전면', pos: [0, 8, 31], tgt: [0, 8.5, 0] },
    left: { name: '좌측', pos: [-40, 10, 10], tgt: [-6, 8, 0] },
    rear: { name: '후면', pos: [6, 9, -34], tgt: [3, 7, -4] },
    right: { name: '우측(인접 6층과 붙음)', pos: [34, 15, 26], tgt: [8, 8, 0] },
    ev: { name: '전기차', pos: [4.5, 17, 13.5], tgt: [4.5, .5, 8.9] },
    hyd: { name: '소화전 · 중요탱크', pos: [-14, 8, 27], tgt: [-19, 1.2, 10] },
    aerialv: { name: '굴절차 · 소형사다리차', pos: [24, 9, 33], tgt: [6, 8, 9] },
    entry: { name: '주출입구', pos: [7.8, 16, 14], tgt: [7.6, .6, 8.2] },
    top: { name: '위에서', pos: [-2, 62, 30], tgt: [0, 2, 6] },
  };
  let target = new THREE.Vector3(...V.cmd.tgt), sph0 = new THREE.Spherical().setFromVector3(new THREE.Vector3(...V.cmd.pos).sub(target));
  let tw = null, view = 'cmd';
  const vname = document.getElementById('vname');
  function go(k, instant) {
    const v = V[k]; if (!v) return; view = k; vname.textContent = v.name; aiLabel.visible = q.get('ailabel') !== '0' && k !== 'cmd' && k !== 'front'; floorLabels.visible = !['rear', 'cmd', 'front'].includes(k); /* 앞면은 벽 간판으로 충분 */
    document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === k)));
    const t1 = new THREE.Vector3(...v.tgt), s1 = new THREE.Spherical().setFromVector3(new THREE.Vector3(...v.pos).sub(t1));
    if (instant || RM || STILL) { target.copy(t1); sph0.copy(s1); tw = null; return; }
    // 각도는 가까운 쪽으로 돈다
    let dth = s1.theta - sph0.theta; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
    tw = { t: 0, t0: target.clone(), t1, s0: sph0.clone(), s1, dth, th0: sph0.theta };
  }
  function applyCam() { const p = new THREE.Vector3().setFromSpherical(sph0).add(target); cam.position.copy(p); cam.lookAt(target); }
  document.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', e => { go(b.dataset.v); kick(); if (e.detail) b.blur(); /* 마우스 · 터치로 눌렀으면 포커스를 풀어 Space 가 장 넘김으로 감 */ }));
  const bD = document.getElementById('bDep');
  bD.setAttribute('aria-pressed', String(DEP.visible)); bD.textContent = DEP.visible ? '전개 숨기기' : '출동대 전개 보기';
  bD.addEventListener('click', e => { if (e.detail) bD.blur(); DEP.visible = !DEP.visible; bD.setAttribute('aria-pressed', String(DEP.visible)); bD.textContent = DEP.visible ? '전개 숨기기' : '출동대 전개 보기'; kick(); });
  const bL = document.getElementById('bLabels');
  bL.addEventListener('click', e => { if (e.detail) bL.blur(); labels.visible = !labels.visible; bL.setAttribute('aria-pressed', String(labels.visible)); kick(); });
  go(V[q.get('view')] ? q.get('view') : 'cmd', true);

  /* 끌어서 돌리기 · 휠/두 손가락 확대 */
  const ptrs = new Map(); let pinch0 = 0;
  let mvT = 0; addEventListener('pointermove', e => { const now = performance.now(); if (now - mvT < 150 || window.parent === window) return; mvT = now; try { const r = window.frameElement.getBoundingClientRect(), k = r.width / innerWidth; window.parent.dispatchEvent(new window.parent.PointerEvent('pointermove', { pointerType: e.pointerType, clientX: r.left + e.clientX * k, clientY: r.top + e.clientY * k })); } catch (x) { } }, true); // 교안 조작 막대 깨우기(마우스 움직임)
  addEventListener('pointerdown', e => { try { if (window.parent !== window) window.parent.dispatchEvent(new window.parent.PointerEvent('pointerdown', { pointerType: e.pointerType })); } catch (x) { } }, true); // 교안 메뉴 깨우기
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); tw = null; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; const pr = ptrs.get(e.pointerId); const dx = e.clientX - pr[0], dy = e.clientY - pr[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) { sph0.theta -= dx * .006; sph0.phi = Math.min(1.5, Math.max(.15, sph0.phi - dy * .005)); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) sph0.radius = Math.min(110, Math.max(6, sph0.radius * pinch0 / d)); pinch0 = d; }
    kick();
  });
  const up = e => { ptrs.delete(e.pointerId); pinch0 = 0; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); sph0.radius = Math.min(110, Math.max(6, sph0.radius * (1 + Math.sign(e.deltaY) * .08))); kick(); }, { passive: false });

  /* 교안 안에 넣었을 때: 장 넘김 키는 교안으로 돌려줌(같은 사이트) */
  addEventListener('keydown', e => {
    const NAV = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageDown', 'PageUp', ' ', 'Home', 'End', 'Escape', 'Enter', 'b', 'B', '.', 'f', 'F', 'n', 'N', 'p', 'P', 'w', 'W'];
    if (window.parent === window || !(NAV.includes(e.key) || /^[0-9]$/.test(e.key) || e.key === 'Backspace')) return;
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.tagName === 'BUTTON') return; // 단추 누르기
    let pd; try { pd = window.parent.document; } catch (x) { return; } // 다른 출처면 건드리지 않음
    e.preventDefault(); document.activeElement && document.activeElement.blur(); window.parent.focus();
    pd.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, code: e.code, bubbles: true, cancelable: true }));
  });

  /* ---------- 그리기 ---------- */
  function resize() { SHOWN = shown(); setPR(); uiScale(); const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 62 : 48; cam.updateProjectionMatrix(); kick(); }
  addEventListener('resize', resize);
  const flashers = []; S.traverse(o => { if (o.userData && o.userData.flash) flashers.push(o); });
  let last = performance.now(), T = 0, running = false; const SPEED = RM ? .25 : 1;
  /* ---------- 롤플레잉 연출(?rp=1): 단계 · 판단 · 표지에 따라 차량 · 장비가 움직임 ----------
     부모(롤플레잉)가 {sim:'state', stage, point, flags} 를 보내면 아래 조건이 처음 맞을 때 한 번씩 움직인다.
     교안에서 열 때(rp 없음)는 아무것도 바꾸지 않는다. */
  const RP = q.get('rp') === '1';
  const TW = [];
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const tween = (dur, fn, done) => { const t = { t: 0, dur: RM ? Math.min(dur, .3) : dur, fn, done }; TW.push(t); return t; };
  const slideIn = (g, axis, from, dur, done) => { const to = g.position[axis]; g.position[axis] = from; g.visible = true; tween(dur, k => { g.position[axis] = from + (to - from) * ease(k); }, done); };
  const RPS = { stage: '', point: '', flags: new Set(), done: {} };
  let rpStep = () => { }, rpApply = () => { };
  if (RP) {
    const E1home = E1.position.x; E1.position.x = -95;
    const CMDhome = CMDCAR.position.x; CMDCAR.visible = false; AI.visible = ring.visible = false;
    DEP.visible = false; if (ladderDEP) ladderDEP.visible = false; /* 4층 구조는 굴절차가 맡음 */
    // 중요탱크 + 소화전 → 탱크 → 1선 펌프 수관
    const TK = engine(-25, 11.5, Math.PI / 2, '중요탱크', false); TK.visible = false;
    const tkHose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[hyd.x, .3, hyd.z], [-18, .15, 8.6], [-22, .15, 10.2], [-20.8, .3, 11.5], [-17, .15, 12.8], [-14.2, .3, 12.6]].map(p => new THREE.Vector3(...p))), 50, .1, 6), M(0xEDE6D2)); tkHose.visible = false; S.add(tkHose);
    // 임시의료소 텐트(B면 쪽 건너편 보도)
    const TENT = new THREE.Group(); TENT.position.set(-24, 0, 23.5); S.add(TENT); TENT.visible = false;
    box(4, .1, 3, M(0xF4F4F4), 0, 2.4, 0, TENT); [[-1.9, -1.4], [1.9, -1.4], [-1.9, 1.4], [1.9, 1.4]].forEach(([x, z]) => cyl(.06, .06, 2.4, M(0x9AA0A8, { metalness: .5 }), x, 1.2, z, TENT));
    plane(1.4, 1.4, textTex('✚', { w: 128, h: 128, bg: '#ffffff', fg: '#D7261E', size: 110 }), 0, 1.8, -1.52, Math.PI, TENT, .3);
    plane(3.6, .6, textTex('임시의료소', { w: 480, h: 80, bg: '#1E7A3A', size: 50 }), 0, 2.85, -1.52, Math.PI, TENT, .6);
    // 굴절사다리차: 2단 붐을 펴서 4층 창가로
    const AE = engine(9.5, 11.5, -Math.PI / 2, '굴절사다리차', false); AE.visible = false;
    const AEG = new THREE.Group(); S.add(AEG); AEG.visible = false;
    const lrm = M(0xD8DCE2, { metalness: .6, roughness: .35 });
    const seg = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.55, .45, 1), lrm); AEG.add(m); return m; };
    const s1 = seg(), s2 = seg(), bk = new THREE.Mesh(new THREE.BoxGeometry(1.4, .9, 1), M(0xF2F2F2, { roughness: .5 })); AEG.add(bk);
    const BP = new THREE.Vector3(10.5, 3.4, 11.5), L1 = 7.2, L2 = 7.2;
    const T0 = new THREE.Vector3(7, 4.2, 11.5), T1 = new THREE.Vector3(1.8, 12.5, 8.9), Tm = new THREE.Vector3(9, 9, 11);
    const place = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); m.scale.z = Math.max(.01, a.distanceTo(b)); m.lookAt(b); };
    function boomTo(T) {
      const d = T.clone().sub(BP), hz = new THREE.Vector3(d.x, 0, d.z), r = hz.length(); hz.normalize();
      const D = Math.min(L1 + L2 - .01, Math.max(.01, Math.hypot(r, d.y)));
      const a = Math.atan2(d.y, r), al = Math.acos(Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))), e = a + al;
      const E = BP.clone().add(hz.clone().multiplyScalar(L1 * Math.cos(e))).add(new THREE.Vector3(0, L1 * Math.sin(e), 0));
      place(s1, BP, E); place(s2, E, T); bk.position.copy(T); bk.lookAt(T.x - hz.x, T.y, T.z - hz.z);
    }
    boomTo(T0);
    const lerp3 = (a, b, k) => a.clone().lerp(b, k);
    // 소형사다리차(18m): 사다리를 5층 창으로 뽑아 올림
    const L18 = engine(17, 16.8, -Math.PI / 2, '소형사다리 18m', false); L18.visible = false;
    const LDG = new THREE.Group(); LDG.position.set(17.5, 3.2, 15.2); S.add(LDG); LDG.visible = false;
    const ldl = 13.5; box(.8, .3, 1, lrm, 0, 0, .5, LDG); LDG.children[0].geometry.translate(0, 0, 0);
    const ladderMesh = LDG.children[0]; ladderMesh.scale.z = .05; ladderMesh.position.z = .025;
    LDG.lookAt(new THREE.Vector3(7.5, 4 * FH + 1.6, 7.7));
    // 생활안전차 + 드론
    const SAFE = new THREE.Group(); SAFE.position.set(24, 0, 22); SAFE.rotation.y = -Math.PI / 2; S.add(SAFE); SAFE.visible = false;
    box(2.2, 2, 5, M(0xF4F4F4, { roughness: .4 }), 0, 1.5, 0, SAFE); box(2.24, .35, 5, M(0xF2C200), 0, 1.2, 0, SAFE);
    const sbar = box(1.3, .18, .35, M(0xFF3322, { emissive: 0xFF3322, emissiveIntensity: 2 }), 0, 2.6, 1, SAFE); sbar.userData.flash = true;
    plane(3.4, .55, textTex('생활안전', { w: 420, h: 70, bg: '#F2C200', fg: '#1b2230', size: 46 }), 1.13, 1.9, 0, Math.PI / 2, SAFE, .3);
    const DR = new THREE.Group(); S.add(DR); DR.visible = false; DR.position.set(22, 2.6, 22);
    box(.7, .2, .7, M(0x22262E), 0, 0, 0, DR); const rot = [];
    [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]].forEach(([x, z]) => { box(.5, .06, .1, M(0x22262E), x / 2, 0, z / 2, DR); const r = cyl(.38, .38, .02, M(0xAAB4C3, { transparent: true, opacity: .6 }), x, .12, z, DR); rot.push(r); });
    const drL = sph(.07, M(0xFF3030, { emissive: 0xFF2020, emissiveIntensity: 3 }), 0, -.15, .3, DR);
    const drCone = new THREE.Mesh(new THREE.ConeGeometry(4, 10, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x6FB2FF, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false })); drCone.position.y = -5; DR.add(drCone);
    let droneMode = 0, droneT = 0;
    // 전기차 + 불 + 질식소화덮개
    const EV = new THREE.Group(); EV.position.set(4.5, 0, 8.95); EV.rotation.y = Math.PI / 2; S.add(EV);
    box(1.8, .8, 4.3, M(0xCFD6E0, { roughness: .3, metalness: .4 }), 0, .7, 0, EV); box(1.6, .6, 2.2, M(0x33445C, { roughness: .2, metalness: .5 }), 0, 1.35, -.2, EV);
    box(1.82, .08, 4.32, M(0x3CCB8B, { emissive: 0x3CCB8B, emissiveIntensity: .4 }), 0, .55, 0, EV);
    for (const zz of [-1.4, 1.4]) for (const xx of [-.9, .9]) { const wh = cyl(.36, .36, .25, M(0x111111), xx, .36, zz, EV); wh.rotation.z = Math.PI / 2; }
    const evFl = [], evL = new THREE.PointLight(0xFF7A2A, 0, 12, 2); evL.position.set(4.5, 1, 8.95); S.add(evL);
    for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); sp.userData = { ph: Math.random() * 6.28, x: (Math.random() - .5) * 3.6, z: (Math.random() - .5) * 1.4 }; S.add(sp); evFl.push(sp); }
    const BL = box(2.2, 1.9, 4.8, M(0x8A8F99, { roughness: 1 }), 4.5, .95, 8.95); BL.visible = false; BL.rotation.y = Math.PI / 2;
    let evBurn = 0;
    // 폭발 섬광 · RIT 3명 · 회의 지휘관
    const BOOM = new THREE.PointLight(0xFFAA55, 0, 45, 2); BOOM.position.set(-3, FH * 2 + 1.9, DP / 2 + 1.5); S.add(BOOM);
    const boomSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); boomSp.position.copy(BOOM.position); S.add(boomSp);
    const RIT = [0, 1, 2].map(i => { const g = crew(CP.x + 2 + i * .8, CP.z - 3, Math.PI); g.visible = false; return g; });
    const MEET = [[1.6, 1], [2.4, .2], [2.6, -.9], [1.8, -1.6]].map(([dx, dz]) => { const g = crew(CP.x + dx + 1.5, CP.z + dz + 4, -Math.PI / 2); g.visible = false; return g; });
    [TK, AE, L18, SAFE].forEach(g => g.traverse(o => { if (o.userData && o.userData.flash) flashers.push(o); }));
    const AFTER_CMD = ['command', 'reinforce', 'active', 'knockdown', 'meeting', 'done'];
    const once = (k, fn) => { if (!RPS.done[k]) { RPS.done[k] = true; fn(); } };
    rpApply = m => {
      RPS.stage = m.stage || ''; RPS.point = m.point || ''; RPS.flags = new Set(m.flags || []);
      const F = RPS.flags, st = RPS.stage;
      if (st && st !== 'dispatch') once('e1', () => tween(2.4, k => { E1.position.x = E1.position.x + (E1home - E1.position.x) * Math.min(1, ease(k) + .02); }));
      if (AFTER_CMD.includes(st)) once('cmd', () => slideIn(CMDCAR, 'x', CMDhome - 45, 3, () => { AI.visible = ring.visible = true; }));
      if (F.has('first_tasks')) once('tank', () => { slideIn(TK, 'x', -80, 3, () => { tkHose.visible = true; }); TENT.visible = true; TENT.scale.setScalar(.01); tween(1.2, k => TENT.scale.setScalar(Math.max(.01, ease(k)))); });
      if (F.has('reinforce')) once('dep', () => { DEP.visible = true; DEP.position.x = -45; tween(3, k => { DEP.position.x = -45 * (1 - ease(k)); }); });
      if (['reinforce', 'active', 'knockdown', 'meeting', 'done'].includes(st)) once('safe', () => slideIn(SAFE, 'x', 70, 2.6));
      if (F.has('aerial_use')) once('aerial', () => {
        slideIn(AE, 'x', 60, 2.4, () => { AEG.visible = true; tween(3.2, k => boomTo(lerp3(T0, T1, ease(k))), () => tween(1.4, () => { }, () => { people.forEach(g => g.visible = false); victimLbl.visible = false; tween(2.2, k => boomTo(lerp3(T1, Tm, ease(k)))); })); });
        slideIn(L18, 'x', 70, 2.8, () => { LDG.visible = true; tween(3, k => { const z = .05 + (ldl - .05) * ease(k); ladderMesh.scale.z = z; ladderMesh.position.z = z / 2; }); });
      });
      if (F.has('drone')) once('drone', () => { DR.visible = true; droneMode = 1; droneT = 0; });
      if (RPS.point === 'e1' && !F.has('ev_ok')) evBurn = 1;
      if (F.has('ev_ok')) once('blanket', () => { BL.visible = true; BL.scale.y = .01; tween(1.2, k => { BL.scale.y = Math.max(.01, ease(k)); evBurn = 1 - k; }); });
      if (['knockdown', 'meeting', 'done'].includes(st)) evBurn = 0;
      if (RPS.point === 'p8') once('boom', () => {
        tween(1.4, k => { const f = k < .15 ? k / .15 : 1 - (k - .15) / .85; BOOM.intensity = 500 * f; boomSp.material.opacity = f; boomSp.scale.setScalar(2 + 10 * k); });
        RIT.forEach((g, i) => { g.visible = true; const a = g.position.clone(), b = new THREE.Vector3(7.6 + i * .5, 0, 8.3); g.lookAt(b.x, 0, b.z); tween(5 + i * .4, k => { g.position.lerpVectors(a, b, ease(k)); g.position.y = Math.abs(Math.sin(k * 40)) * .08; }, () => { g.visible = false; }); });
      });
      if (st === 'meeting') once('meet', () => MEET.forEach(g => { g.visible = true; }));
      kick();
    };
    let rpLast = performance.now();
    rpStep = (t, dt0) => {
      const now = performance.now(), dt = RM ? dt0 : Math.min(.25, (now - rpLast) / 1000); rpLast = now; /* 느린 기기에서도 연출이 제시간에 끝나게 실제 시간 기준 */
      for (let i = TW.length - 1; i >= 0; i--) { const w = TW[i]; w.t = Math.min(1, w.t + dt / w.dur); w.fn(w.t); if (w.t >= 1) { TW.splice(i, 1); if (w.done) w.done(); } }
      if (RPS.stage === 'dispatch') E1.position.x = Math.min(-28, E1.position.x + dt * 5);
      if (droneMode) {
        droneT += dt; rot.forEach(r => r.rotation.y += dt * 40);
        if (droneMode === 1) { const k = Math.min(1, droneT / 3); DR.position.set(22 - 4 * k, 2.6 + 20 * ease(k), 22 - 6 * k); if (k >= 1) { droneMode = 2; droneT = 0; } }
        else { const a = droneT * .35; DR.position.set(Math.cos(a) * 17, 22.5 + Math.sin(droneT * 1.3) * .4, Math.sin(a) * 15); }
        drL.material.emissiveIntensity = Math.sin(t * 8) > 0 ? 3 : .3;
      }
      evL.intensity = evBurn * (14 + Math.sin(t * 13) * 5);
      evFl.forEach(f => { const u = f.userData, k = (t * 1.6 + u.ph) % 1; f.position.set(4.5 + u.x * .55, .6 + k * 1.8, 8.95 + u.z * .5); const s = (1 - k) * 1.6 + .4; f.scale.set(s, s * 1.3, 1); f.material.opacity = evBurn * (1 - k) * .9; });
    };
  }
  /* 롤플레잉 배경으로 쓸 때(같은 사이트 부모만): {sim:'view', v} · {sim:'fire', k:0~1} · {sim:'dep', on} · {sim:'pause', on} */
  let FIRE = 1, PAUSED = false;
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || !e.data.sim) return;
    const m = e.data;
    if (m.sim === 'view' && Object.prototype.hasOwnProperty.call(V, m.v) && m.v !== view) go(m.v, PAUSED);
    if (m.sim === 'fire') FIRE = Math.max(0, Math.min(1, +m.k || 0));
    if (m.sim === 'state') rpApply(m);
    if (RP && ['ai', 'v4', 'dep'].includes(m.sim)) { kick(); return; } /* 롤플레잉 연출이 직접 맡음 */
    if (m.sim === 'dep') { DEP.visible = !!m.on; bD.setAttribute('aria-pressed', String(DEP.visible)); }
    if (m.sim === 'pause') PAUSED = !!m.on;
    if (m.sim === 'ai') { AI.visible = ring.visible = !!m.on; }                 /* 47 AI(지휘대장)는 지휘대 단계부터 */
    if (m.sim === 'v4') people.forEach(g => { g.visible = !!m.on; });        /* 4층 창가 2명: 구조되면 사라짐 */
    kick();
  });
  function frame(now) {
    const rdt = Math.min(.25, (now - last) / 1000), dt0 = Math.min(.05, rdt), dt = dt0 * SPEED; last = now; T += dt; /* 시점 이동은 실제 시간(rdt) 기준 */
    if (tw) { tw.t = Math.min(1, tw.t + rdt / 1.2); const k = tw.t < .5 ? 2 * tw.t * tw.t : 1 - Math.pow(-2 * tw.t + 2, 2) / 2; target.lerpVectors(tw.t0, tw.t1, k); const arc = Math.sin(Math.PI * k) * Math.min(1, Math.abs(tw.dth) / 1.2); sph0.radius = tw.s0.radius + (tw.s1.radius - tw.s0.radius) * k + arc * 14; sph0.phi = Math.max(.15, tw.s0.phi + (tw.s1.phi - tw.s0.phi) * k - arc * .75); /* 크게 돌 때는 위로 올라가 옆 건물을 지나치지 않게 */ sph0.theta = tw.th0 + tw.dth * k; if (tw.t >= 1) tw = null; }
    applyCam(); animate(T, dt); R.render(S, cam);
    if (!STILL && !document.hidden && !PAUSED) requestAnimationFrame(frame); else running = false;
  }
  function animate(t, dt) {
    rpStep(t, dt);
    for (const f of flames) { const u = f.userData; const k = (t * u.sp + u.ph) % 1; f.position.set(u.base.x + Math.sin(t * 3 + u.ph) * .25, u.base.y + k * 2.6, u.base.z + k * .6); const s = (1 - k) * 2.2 + .6; f.scale.set(s, s * 1.3, 1); f.material.opacity = (1 - k) * .95 * FIRE; }
    fireLights.forEach((l, i) => l.intensity = (50 + Math.sin(t * 9 + i * 2) * 12 + Math.sin(t * 23 + i) * 8) * FIRE);
    sideL.intensity = (20 + Math.sin(t * 11) * 6) * FIRE;
    sMat.opacity = .55 * (.2 + .8 * FIRE); smoke.visible = FIRE > .02;
    stepSmoke(dt);
    flashers.forEach((o, i) => { o.material.emissiveIntensity = RM ? 1.8 : ((Math.floor(t * 3 + i) % 2) ? 2.6 : .2); });
    waving.forEach((a, i) => a.rotation.z = -.4 - Math.abs(Math.sin(t * 4 + i)) * 1.1);
  }
  function kick() { if (PAUSED && !STILL) { if (!running) { running = true; requestAnimationFrame(t => { last = t; frame(t); }); } return; } if (STILL) { last = performance.now(); frame(last); return; } if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', kick);
  if (STILL) { // 연기가 자리 잡은 장면을 한 번 계산
    for (let i = 0; i < 90; i++) { T += 1 / 15; stepSmoke(1 / 15); }
    resize(); animate(T, 0); applyCam(); R.render(S, cam); window.__ready = true;
  } else { resize(); window.__ready = true; }
  toParent({ sim: 'ready' });
})();
