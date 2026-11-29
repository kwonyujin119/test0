/* 현장지휘 롤플레잉 — 실사 장면 배경(SimPhoto)
   교안 305 의 실감 장면(sim/scene3d/real.html: AI 생성 사진 + 움직이는 불길 · 연기 · 경광등 · 빗방울)을 배경 iframe 으로 띄우고,
   단계 · 판단마다 장면을 바꾼다(두 장을 겹쳐 서서히 바뀜). 2D(SimScene) · 3D(Sim3D)와 같은 API.
   ■ 장면 목록 HAVE: real.js 의 SCENES 에 사진이 있는 것만. 새 사진을 만들면 real.js SCENES 와 여기 HAVE 에 이름을 더한다.
   ■ STAGE: 단계 id → 장면, POINT: 판단 id → 장면(그 판단 동안만). 없는 장면이면 FALLBACK 으로. */
(function () {
  'use strict';
  const HAVE = ['enroute', 'arrival', 'meeting', 'command', 'hydrant', 'aerial', 'drone', 'ev', 'search', 'mayday', 'done', 'droneview', 'dronerear', 'rescued', 'collapse', 'knockdown', 'door'];
  const STAGE = { dispatch: 'enroute', arrive: 'arrival', command: 'command', reinforce: 'aerial', active: 'search', knockdown: 'knockdown', meeting: 'meeting', done: 'done' };
  const POINT = { d1: 'door', c4: 'hydrant', r1: 'hydrant', r2: 'aerial', r3: 'drone', r3b: 'droneview', u1: 'search', p6: 'search', p7: 'arrival', e1: 'ev', p8: 'mayday', p8b: 'collapse', p8c: 'command', p9: 'knockdown', m1: 'meeting', p10: 'meeting', p11: 'meeting', p12: 'done' };
  const FALLBACK = { command: 'arrival', hydrant: 'arrival', aerial: 'arrival', drone: 'arrival', ev: 'arrival', search: 'arrival', mayday: 'arrival', done: 'arrival' };
  const S = { ok: false, el: null, cur: '', f: null, onfail: null, alive: false, still: false };
  /* GPU 확인: 하드웨어 가속이 꺼진 PC(소프트웨어 렌더러)에서는 움직이는 장면이 화면 전체를 느리게 만든다 → 정지 사진 모드 */
  function gpu() { try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); if (!g) return 'none';
    let r = ''; const d = g.getExtension('WEBGL_debug_renderer_info'); if (d) r = String(g.getParameter(d.UNMASKED_RENDERER_WEBGL) || '');
    const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
    return /swiftshader|llvmpipe|software|basic render|softpipe/i.test(r) ? 'soft' : 'ok'; } catch (e) { return 'none'; } }
  const STILLS = { arrival: 'real' }; /* 장면 이름 → 정지 사진 파일 이름(scene-*.jpg) */
  function pick(v) {
    let k = (v.point && POINT[v.point]) || STAGE[v.stage] || 'arrival';
    if (v.point === 'r3b' && (v.flags || []).includes('drone_read')) k = 'dronerear'; /* 판독 지시 뒤에는 후면(C면) 영상 */
    if (!HAVE.includes(k)) k = FALLBACK[k] || 'arrival';
    if (k === 'arrival' && (v.flags || []).includes('aerial_use')) k = 'rescued'; /* 굴절차로 구조한 뒤에는 구조대상자 없는 장면 */
    if (!HAVE.includes(k)) k = 'arrival';
    return k;
  }
  function showStill(k) {
    const im = document.createElement('img');
    im.src = '../../assets/wargame/scene-' + (STILLS[k] || k) + '.jpg'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.decoding = 'async';
    im.className = 'sp-still';
    im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;opacity:0;transition:opacity .9s ease';
    const old = S.f; S.f = im;
    const on = () => { requestAnimationFrame(() => { im.style.opacity = '1'; }); if (old) setTimeout(() => old.remove(), 1000); };
    im.addEventListener('load', on); im.addEventListener('error', on);
    S.el.appendChild(im);
  }
  /* 화면 전체가 느려지는지 감시: 장면이 뜬 뒤 3초 동안 이 페이지의 프레임 수를 세서 20fps 아래면 정지 사진으로 */
  let watched = false;
  function watch() { if (watched) return; watched = true; setTimeout(() => { let n = 0; const t0 = performance.now();
    const f = () => { if (S.still) return; n++; const dt = performance.now() - t0; if (dt < 3000) requestAnimationFrame(f); else if (!document.hidden && n / (dt / 1000) < 20) toStill(); };
    requestAnimationFrame(f); }, 1500); }
  function toStill() { if (S.still) return; S.still = true; const k = S.cur; S.cur = ''; S.alive = true; show(k || 'enroute'); }
  function show(k) {
    if (!S.ok || k === S.cur) return;
    S.cur = k;
    if (S.still) return showStill(k);
    const f = document.createElement('iframe');
    f.src = '../scene3d/real.html?ui=0&s=' + encodeURIComponent(k);
    f.title = '현장 장면'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:#05070C;opacity:0;transition:opacity .9s ease';
    const old = S.f; S.f = f;
    f.addEventListener('load', () => { requestAnimationFrame(() => { f.style.opacity = '1'; }); if (old) setTimeout(() => old.remove(), 1000); });
    S.el.appendChild(f);
  }
  function init(el, meta, o) {
    const g = gpu(), q = new URLSearchParams(location.search).get('bg');
    S.el = el; S.ok = true; S.onfail = o && o.onfail; el.innerHTML = '';
    S.still = (g !== 'ok' && q !== 'live') || q === 'still'; /* GPU 가 없거나 소프트웨어면 처음부터 정지 사진(?bg=live 는 검사 건너뜀) */
    if (S.still) S.alive = true;
    addEventListener('message', e => {
      if (!S.f || S.still || e.source !== S.f.contentWindow || !e.data) return;
      if (e.data.sim === 'ready') { S.alive = true; watch(); }
      if (e.data.sim === 'fail') toStill(); /* WebGL 이 안 되면 2D 그림 대신 정지 사진 */
      if (e.data.sim === 'slow') toStill(); /* 이 기기에서 너무 느림 → 정지 사진 */
    });
    show('enroute');
    setTimeout(() => { if (!S.alive) toStill(); }, 9000);
    return true;
  }
  function fail() { if (!S.ok) return; S.ok = false; if (S.el) S.el.innerHTML = ''; if (S.onfail) S.onfail(); }
  window.SimPhoto = {
    init, setView(v) { if (S.ok) show(pick(v)); }, setFire() { }, setMood() { }, enable() { }, pause() { },
    get ok() { return S.ok; }, get still() { return S.still; }, HAVE
  };
})();
