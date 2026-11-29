/* 현장지휘 롤플레잉 — 3D 배경 연결(Sim3D)
   교안 305 의 3D 현장(sim/scene3d/index.html)을 배경 iframe 으로 띄우고, 2D 렌더러(SimScene)와 같은 API 로 조종한다.
   ■ API: init(el, META, {reduced}) · setView({cam, show, focus}) · setFire(0~1) · setMood() · enable(켜기) · pause(멈춤) · ok
   ■ 시점: 단계 카메라(cam)와 판단의 초점 사물(focus)을 3D 시점 이름(cmd · front · left · rear · right · top)으로 바꾼다.
   ■ WebGL 이 없으면 init 이 false 를 돌려주고, app.js 가 2D 그림으로 진행한다. 주소에 ?2d=1 을 붙이면 처음부터 2D. */
(function () {
  'use strict';
  const CAM = { drive: 'top', arrive: 'cmd', close: 'front', knockdown: 'front', meeting: 'cmd', done: 'top', wide: 'right' };
  const FOCUS = {
    building: 'front', smoke: 'front', fire: 'front', crew1: 'front', crew2: 'front', ladder1: 'front', ev: 'front', evfire: 'front',
    cmdcar: 'cmd', huddle: 'cmd', engine1: 'left', hydrant1: 'left', engine2: 'right', aerial: 'right', ladder18: 'right', safety: 'right', drone: 'top'
  };
  const POINT = { c4: 'hyd', r2: 'aerialv', e1: 'ev', p8: 'entry' }; /* 3D 연출이 일어나는 판단은 그 장면을 비춤 */
  const S = { ok: false, ready: false, q: [], last: {} };
  function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function post(m) {
    const key = m.sim; if (S.last[key] === JSON.stringify(m)) return; S.last[key] = JSON.stringify(m);
    if (!S.ready) { S.q = S.q.filter(x => x.sim !== m.sim); S.q.push(m); return; }
    try { S.f.contentWindow.postMessage(m, location.origin); } catch (e) { /* */ }
  }
  function fail() { if (!S.ok) return; S.ok = false; try { S.f.remove(); } catch (e) { } if (S.onfail) S.onfail(); }
  function init(el, meta, o) {
    if (!webgl()) return false;
    try {
      const f = document.createElement('iframe');
      f.src = '../scene3d/index.html?ui=0&ailabel=0&rp=1&view=top';
      S.onfail = o && o.onfail; S.dep = false;
      addEventListener('message', e => { if (e.source !== f.contentWindow) return; if (e.data && e.data.sim === 'ready') S.alive = true; if (e.data && e.data.sim === 'fail') fail(); });
      setTimeout(() => { if (!S.alive) fail(); }, 8000);
      f.title = '3D 현장'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:#070A12';
      f.addEventListener('load', () => { S.ready = true; const q = S.q; S.q = []; S.last = {}; q.forEach(post); });
      el.innerHTML = ''; el.appendChild(f); S.f = f; S.ok = true;
      return true;
    } catch (e) { S.ok = false; return false; }
  }
  function setView(v) {
    if (!S.ok) return;
    const view = (v.point && POINT[v.point]) || (v.focus && FOCUS[v.focus]) || CAM[v.cam] || 'cmd';
    post({ sim: 'view', v: view });
    if (v.dep) S.dep = true; /* 한 번 전개하면 다시 접지 않음 */
    post({ sim: 'dep', on: !!S.dep });
    if (v.stage) post({ sim: 'state', stage: v.stage, point: v.point || '', flags: v.flags || [] }); /* 3D 연출: 차량 · 장비 움직임 */
    if (v.ai != null) post({ sim: 'ai', on: !!v.ai });
    if (v.v4 != null) post({ sim: 'v4', on: !!v.v4 });
  }
  function setFire(k) { if (S.ok) post({ sim: 'fire', k: Math.round(k * 50) / 50 }); }
  function pause(b) { if (S.ok) post({ sim: 'pause', on: !!b }); }
  window.Sim3D = { init, setView, setFire, setMood() { }, enable(on) { pause(!on); }, pause, get ok() { return S.ok; } };
})();
