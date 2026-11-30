/* 현장지휘 의사결정 롤플레잉 — 진행 엔진 · 화면
   시나리오: scenario/<이름>/00-meta.json 의 files 순서대로 단계 파일을 불러와 이어 붙인다.
   불러온 뒤 core.js 의 검사기로 데이터를 확인하고, 오류가 있으면 시작 화면에 목록을 띄우고 시작을 막는다.
   주소 옵션: ?s=karaoke (시나리오) · ?fast=1 (시험용: 제한시간 3초 · 연출 짧게, &limit=초 로 바꿈) · ?lite=1 (간소 모드로 시작) */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const FAST = Q.get('fast') === '1';
  const FAST_LIMIT = Math.max(1, Math.min(60, Number(Q.get('limit')) || 3)); /* ?fast=1&limit=초 */
  /* 배경: 기본은 실사 장면(photo), ?bg=3d 는 상자 3D 현장, ?bg=2d(또는 ?2d=1)는 2D 그림 */
  const BG = Q.get('2d') === '1' ? '2d' : (Q.get('bg') || 'photo');
  const USE3D = BG === '3d';
  let G = null; /* 지금 쓰는 그림(Sim3D 또는 SimScene) */
  const SC = (Q.get('s') || 'karaoke').replace(/[^a-z0-9_-]/gi, '');
  const BASE = 'scenario/' + SC + '/';
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LS_SET = 'sim:command:settings', LS_RUNS = 'sim:command:runs';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VERIFY = '교관 검수 필요';
  /* 절차의 중요 단어 하이라이트: 00-meta.json keywords. 정답 단서가 되지 않게 모든 보기에 똑같이 칠한다 */
  let KW = null;
  const hl = t => { const h = esc(t); return KW ? h.replace(KW, '<mark class="kw">$&</mark>') : h; };
  /* 보기: 보기마다 정해 둔 절차 핵심어(kw) 2개만 칠함 → 보기끼리 칠한 수가 같아 정답 단서가 되지 않음 */
  const hlc = c => { let h = esc(c.label); (c.kw || []).map(esc).sort((a, b) => b.length - a.length).forEach(w => { const i = h.indexOf(w); if (i >= 0 && !/<mark[^>]*>[^<]*$/.test(h.slice(0, i))) h = h.slice(0, i) + '<mark class="kw">' + w + '</mark>' + h.slice(i + w.length); }); return h; };
  /* 근거 문장: 「교관 검수 필요」만 있으면 꼬리표만, 문장 안에 있으면 문장 + 꼬리표 */
  const basisHtml = b => {
    const t = String(b || VERIFY).trim(), tag = '<span class="vtag">교관 검수 필요</span>';
    if (t === VERIFY) return '근거: ' + tag;
    return '근거: ' + esc(t) + (t.includes(VERIFY) ? ' ' + tag : '');
  };

  /* ---------- 보이는 동안만 흐르는 시계(숨긴 탭 · 단계 판을 연 시간은 빼고 셈) ----------
     숨김과 멈춤이 겹쳐도 한 번만 빼도록, 둘 중 하나라도 켜져 있는 구간을 하나로 잰다 */
  let hidTotal = 0, hidSince = 0, paused = false;
  const stopUpd = () => {
    const now = performance.now(), on = document.hidden || paused;
    if (on && !hidSince) hidSince = now;
    else if (!on && hidSince) { hidTotal += now - hidSince; hidSince = 0; }
  };
  stopUpd();
  document.addEventListener('visibilitychange', stopUpd);
  const setPaused = b => { paused = !!b; stopUpd(); };
  const vnow = () => performance.now() - hidTotal - (hidSince ? performance.now() - hidSince : 0);
  /* 보이는 시간으로 ms 만큼 기다림. 숨긴 동안은 멈춘다. */
  const wait = ms => new Promise(r => {
    const end = vnow() + (FAST ? Math.min(ms, 120) : ms);
    const tick = () => { const left = end - vnow(); if (left <= 0) r(); else setTimeout(tick, Math.min(100, left)); };
    tick();
  });

  /* ---------- 기기 안 저장(try/catch) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 — 무시 */ } }
  };
  const set = Object.assign({ sound: true, vol: .6, lite: false, mode: 'train', slack: 1, predict: true, fs: true }, store.get(LS_SET, {}));
  if (![0, 1, 1.5, 2].includes(set.slack)) set.slack = 1;
  if (Q.get('lite') === '1') set.lite = true;
  const saveSet = () => store.set(LS_SET, set);
  const slackMul = () => set.slack || 1; /* 자막 · 제한시간에 곱함(끔이면 제한시간 없음, 자막은 ×1) */

  /* ---------- 시나리오 불러오기 · 검사 ---------- */
  let META = null, STAGES = [], PROBLEMS = [];
  async function load() {
    const get = async f => {
      const r = await fetch(BASE + f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' 를 불러오지 못함(' + r.status + ')');
      try { return await r.json(); } catch (e) { throw new Error(f + ' JSON 문법 오류: ' + e.message); }
    };
    META = SimCore.normalize(await get('00-meta.json'));
    const kws = (META.keywords || []).filter(Boolean).map(k => esc(k)).sort((a, b) => b.length - a.length);
    if (kws.length) KW = new RegExp(kws.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    const res = await Promise.allSettled((META.files || []).map(get));
    const parts = res.map(r => r.status === 'fulfilled' ? r.value : null);
    res.forEach(r => { if (r.status === 'rejected') PROBLEMS.push(r.reason.message); });
    const known = { types: Object.keys(SimScene.OBJECTS), cams: Object.keys(SimScene.CAMS), moods: Object.keys(SimAudio.MOODS) };
    const v = SimCore.validate(META, parts, known);
    PROBLEMS.push(...v.errors); v.warnings.forEach(w => console.warn('[시나리오 주의] ' + w));
    parts.forEach(p => { if (p && p.stages) p.stages.forEach(s => STAGES.push(s)); });
  }

  /* ---------- 상태 ---------- */
  let st, flags, log, run;
  function reset() {
    st = SimCore.initState(META); flags = new Set(); log = []; run = { at: Date.now(), mode: set.mode, aar: {}, v0: vnow() }; copied = true;
  }
  const ok = o => SimCore.ok(o, flags);
  function apply(e) { SimCore.apply(st, flags, e, META); hud(); }
  function clock(min) {
    const [h, m] = (META.clockStart || '00:00').split(':').map(Number), t = h * 60 + m + Math.round(min);
    return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  }

  /* ---------- 계기판: 상단 줄(단계 · 경과 · 판단 · 구조대상자) + 왼쪽 20칸 계기(문턱을 넘은 칸은 빨강) ---------- */
  const SEGS = 20;
  function gauge(id, name, pct) {
    const g = $(id), th = Number(g.dataset.th) || 60, v = Math.max(0, Math.min(100, Math.round(pct)));
    if (g._v === v) return; g._v = v;
    const segs = g.querySelector('.seg20');
    if (!segs.children.length) segs.innerHTML = '<i></i>'.repeat(SEGS);
    const fill = Math.round(v / (100 / SEGS)), red = th / (100 / SEGS) - 1; /* 숫자가 빨강이 되는 순간(값 ≥ 문턱) 그 칸부터 빨강 */
    [...segs.children].forEach((s, i) => { s.classList.toggle('f', i < fill); s.classList.toggle('r', i >= red); });
    g.querySelector('.gh b').innerHTML = v + '<small>%</small>'; g.classList.toggle('hot', v >= th);
    g.setAttribute('aria-valuenow', v); g.setAttribute('aria-valuetext', `${v}%${v >= th ? ' 위험' : ''}`); g.setAttribute('aria-label', name);
  }
  const decided = () => (log || []).filter(r => !r.infoOf).length;
  const totalPoints = () => STAGES.reduce((a, s) => a + s.points.filter(p => !p.when || ok(p.when)).length, 0);
  function hud() {
    if (!st) return;
    const known = flags.has(META.victimsHiddenUntil);
    gauge('#gF', '화세', st.fire); gauge('#gR', '대원 위험', st.risk); gauge('#gV', '구조대상자 위험', st.danger);
    $('#vict').textContent = known ? `${st.rescued} / ${META.victimsTotal}명` : (st.rescued ? `구조 ${st.rescued}명` : '확인 중');
    $('#judge').textContent = decided() + ' / ' + totalPoints();
    $('#clock').innerHTML = st.min + '분<small>' + clock(st.min) + '</small>';
    if (G) G.setFire(st.fire / 100);
    document.documentElement.style.setProperty('--glow', (st.fire / 100 * .6).toFixed(2));
  }
  function chips(i) {
    $('#chips').innerHTML = STAGES.map((s, k) => `<span class="${k < i ? 'done' : k === i ? 'now' : ''}" title="${esc(s.name)}"></span>`).join('');
  }

  /* ---------- 설정(소리 · 음량 · 시간 여유 · 간소 모드) — 한 번 만들고 값만 갱신(포커스 유지) ---------- */
  const SLACKS = [[1, '×1'], [1.5, '×1.5'], [2, '×2'], [0, '끔']];
  function buildSets() {
    document.querySelectorAll('[data-sets]').forEach(box => {
      box.innerHTML = `
        <div class="set"><span>소리</span><button type="button" class="tog" data-k="sound"></button></div>
        <div class="set"><span>음량</span><input type="range" min="0" max="100" step="5" data-k="vol" aria-label="음량"></div>
        <div class="set col"><span>시간 여유 <span class="small">(제한시간 · 자막)</span></span>
          <div class="slk" role="group" aria-label="시간 여유">${SLACKS.map(([v, t]) => `<button type="button" data-slack="${v}">${t}</button>`).join('')}</div></div>
        <div class="set"><span>먼저 예측 <span class="small">(보기 전 10초 생각)</span></span><button type="button" class="tog" data-k="predict"></button></div>
        <div class="set"><span>간소 모드 <span class="small">(그림 · 움직임 끔)</span></span><button type="button" class="tog" data-k="lite"></button></div>
        <div class="set fs-only"><span>전체화면 <span class="small">(시작할 때 화면 꽉 차게 · F 키)</span></span><button type="button" class="tog" data-k="fs"></button></div>`;
    });
    syncSets();
  }
  function syncSets() {
    document.querySelectorAll('.tog[data-k]').forEach(b => { const on = !!set[b.dataset.k]; b.setAttribute('aria-pressed', on); b.textContent = on ? '켜짐' : '꺼짐'; });
    document.querySelectorAll('input[data-k="vol"]').forEach(r => { if (document.activeElement !== r) r.value = Math.round(set.vol * 100); r.disabled = !set.sound; });
    document.querySelectorAll('[data-slack]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.slack) === set.slack));
  }
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-slack]');
    if (s) { set.slack = Number(s.dataset.slack); saveSet(); syncSets(); return; }
    const b = e.target.closest('.tog[data-k]'); if (!b) return;
    const k = b.dataset.k; set[k] = !set[k]; saveSet(); syncSets();
    if (k === 'sound') SimAudio.setOn(set.sound);
    if (k === 'lite') applyLite();
    if (k === 'fs' && started) FS.set(set.fs); /* 진행 중에 켜고 끄면 바로 적용(누른 동작이라 허용됨) */
  });
  document.addEventListener('input', e => {
    const r = e.target.closest('input[data-k="vol"]'); if (!r) return;
    set.vol = r.value / 100; saveSet(); SimAudio.setVolume(set.vol); syncSets();
  });
  let sceneTried = false, sceneOn = false;
  function applyLite() {
    if (!set.lite && !sceneTried && started) {
      sceneTried = true;
      const R3 = /^(photo|still|live)$/.test(BG) && window.SimPhoto ? SimPhoto : (USE3D && window.Sim3D ? Sim3D : null);
      if (R3 && R3.init($('#cv'), META, { reduced: REDUCED, onfail: () => { /* 3D 를 못 띄우면 2D 로 */
        document.body.classList.remove('is3d'); G = SimScene.init($('#cv'), META, { reduced: REDUCED }) ? SimScene : null;
        if (G) { if (curView) G.setView(curView); if (st) G.setFire(st.fire / 100); G.enable(!set.lite && !inAAR); } toast('장면을 띄울 수 없어 2D 그림으로 진행합니다'); } })) { G = R3; sceneOn = true; document.body.classList.add('is3d'); }
      else { sceneOn = SimScene.init($('#cv'), META, { reduced: REDUCED }); if (sceneOn) G = SimScene; }
      if (G && st) G.setFire(st.fire / 100);
      if (!sceneOn) { set.lite = true; syncSets(); toast('그림을 켤 수 없어 간소 모드로 진행합니다'); }
      else if (curView) G.setView(curView);
    }
    document.body.classList.toggle('lite', set.lite);
    if (set.lite && window.SimFX) { SimFX.warp.set(false); SimFX.beam.off($('#card')); } /* 간소 모드로 바꾸면 테두리 빛도 끔 */
    if (G) G.enable(!set.lite && !inAAR);
  }
  function closeSet(focusBtn) {
    const p = $('#setPanel'); if (p.hidden) return;
    p.hidden = true; $('#btnSet').setAttribute('aria-expanded', 'false'); if (focusBtn) $('#btnSet').focus();
  }
  $('#btnSet').addEventListener('click', () => {
    const p = $('#setPanel'), open = p.hidden; p.hidden = !open; $('#btnSet').setAttribute('aria-expanded', open);
  });
  document.addEventListener('pointerdown', e => {
    const p = $('#setPanel'); if (!p.hidden && !p.contains(e.target) && !e.target.closest('#btnSet')) closeSet(false);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSet(true); });

  /* ---------- 모드 ---------- */
  function renderMode() {
    document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === set.mode));
  }
  $('#modeSeg').addEventListener('click', e => { const b = e.target.closest('button[data-mode]'); if (!b) return; set.mode = b.dataset.mode; saveSet(); renderMode(); });

  /* ---------- 연출 ---------- */
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }
  function say(t) { const el = $('#sr'); el.textContent = ''; setTimeout(() => { el.textContent = t; }, 30); }
  async function banner(i, s) {
    $('#bnNo').textContent = (i + 1) + '단계'; $('#bnName').textContent = s.name;
    $('#banner').classList.add('on'); await wait(1600); $('#banner').classList.remove('on'); await wait(300);
  }
  /* 출동지령서: 시작할 때 한 번. 확인을 누르면 출동한다 */
  function orderDoc() {
    const o = META.dispatch; if (!o) return Promise.resolve();
    return new Promise(res => {
      const box = $('#order');
      $('#odTitle').textContent = o.title || '출동지령서'; $('#odNo').textContent = '119 종합상황실' + (o.no ? ' · ' + o.no : '');
      $('#odTime').innerHTML = o.dispatched ? `지령<b>${esc(o.dispatched)}</b>${o.received ? '접수 ' + esc(o.received) : ''}` : '';
      /* 두 칸 격자: 작은 흐린 이름 + 내용. 출동대 · 주의는 한 줄 전체 */
      const rows = [['사고 종류', o.type], ['발생 장소', o.address], ['대상물', o.target], ['구조대상자', o.victims, 'y'], ['신고 내용', o.report]].filter(r => r[1]);
      let cells = rows.map(([k, v, c], i) => `<div class="cell${i === rows.length - 1 && rows.length % 2 ? ' w' : ''}"><small>${esc(k)}</small><span class="${c || ''}">${esc(v)}</span></div>`).join('');
      if ((o.units || []).length) cells += `<div class="cell w" id="odUnits"><small>출동대</small><div class="un">${o.units.map(([k, v]) => `<b>${esc(k)}</b><span>${esc(v)}</span>`).join('')}</div></div>`;
      if (o.note) cells += `<div class="cell w" id="odNote"><small>주의</small>${esc(o.note)}</div>`;
      $('#odList').innerHTML = cells;
      const mp = o.map || {}; $('#odFoot').textContent = [mp.distance && '거리 ' + mp.distance, mp.eta && '도착 예정 ' + mp.eta].filter(Boolean).join(' · ');
      ['#hud', '#view'].forEach(q => { const el = $(q); if (el) el.inert = true; });
      box.hidden = false; box.scrollTop = 0; SimAudio.radio(); say((o.title || '출동지령서') + '. 확인을 누르면 출동 경로 지도로 넘어갑니다');
      if (window.SimFX) SimFX.beam.sweep(box.querySelector('.od'));
      const go = $('#odGo'); go.focus({ preventScroll: true });
      const key = e => { if (e.key === 'Tab') { e.preventDefault(); go.focus({ preventScroll: true }); } else if (e.key === 'Escape') { e.preventDefault(); close(); } };
      let closed = false;
      const close = () => { if (closed) return; closed = true; box.hidden = true; go.onclick = null; document.removeEventListener('keydown', key, true); ['#hud', '#view'].forEach(q => { const el = $(q); if (el) el.inert = false; }); res(); };
      go.onclick = close; document.addEventListener('keydown', key, true);
      if (FAST) setTimeout(close, 150);
    });
  }
  /* 역할 카드: 단계에 card 가 있으면 확인을 누를 때까지 기다린다(선착대 → 지휘대 전환을 강조) */
  function roleCard(s) {
    if (!s.card) return Promise.resolve();
    return new Promise(res => {
      const box = $('#roleCard'), c = s.card;
      box.dataset.r = s.role || ''; $('#rcTag').textContent = c.tag || '내 역할'; $('#rcTitle').textContent = c.title;
      $('#rcLines').innerHTML = (c.lines || []).map(t => `<li>${esc(t)}</li>`).join('');
      closeProg(false); /* 단계 판이 열려 있으면 먼저 닫음(Esc 가 두 판에 겹치지 않게) */
      box.hidden = false; SimAudio.radio(); say(c.title);
      if (window.SimFX) SimFX.beam.sweep(box.querySelector('.rc'));
      const prev = document.activeElement, ok = $('#rcOk'); ok.focus({ preventScroll: true });
      ['#hud', '#view', '#setPanel'].forEach(q => { const el = $(q); if (el) el.inert = true; }); /* 카드가 열린 동안 뒤쪽은 막음 */
      const close = () => {
        abortRole = null;
        box.hidden = true; ok.onclick = null; document.removeEventListener('keydown', key, true);
        ['#hud', '#view', '#setPanel'].forEach(q => { const el = $(q); if (el) el.inert = false; });
        if (prev && prev !== document.body && document.contains(prev)) prev.focus({ preventScroll: true });
        res();
      };
      const key = e => {
        if (!box.contains(e.target) && e.target !== document.body) return; /* 카드 밖(설정 등)의 키는 건드리지 않음 */
        if (e.key === 'Tab') { e.preventDefault(); ok.focus({ preventScroll: true }); return; } /* 단추가 하나뿐이라 포커스를 가둠 */
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      };
      ok.onclick = close; document.addEventListener('keydown', key, true); abortRole = close; /* 단계 이동 때 닫힘 */
      if (FAST) setTimeout(() => { if (!box.hidden) close(); }, 150);
    });
  }
  async function captions(lines, tk) {
    const cap = $('#caption');
    for (const l of lines.filter(ok)) {
      $('#capTime').textContent = clock(st.min); $('#capWho').textContent = l.who || '무전'; $('#capText').textContent = l.text; cap.classList.add('on');
      const ln = cap.querySelector('.ln'); ln.classList.remove('in'); void ln.offsetWidth; ln.classList.add('in'); /* 새 무전마다 들어오는 움직임 */
      if (window.SimFX && SimFX.beam) SimFX.beam.sweep(ln, 700); /* 테두리 빛 한 바퀴로 새 무전을 알림 */
      SimAudio.radio();
      await wait(Math.max(1800, l.text.length * 75) * slackMul());
      if (tk !== token) return; /* 단계 이동으로 진행이 바뀜 */
    }
    cap.classList.remove('on');
  }
  let curView = null;
  function view(stage, point) {
    const v = Object.assign({}, stage.scene || {}); v.show = (v.show || []).slice();
    (v.if || []).forEach(c => { if (ok(c)) v.show.push(...(c.show || [])); });
    if (point && point.scene && point.scene.show) v.show.push(...point.scene.show);
    v.focus = point && point.scene ? point.scene.focus : null;
    curView = v;
    v.dep = flags && (flags.has('aerial_use') || flags.has('reinforce'));
    v.ai = stage.role === '지휘대'; v.stage = stage.id; v.point = point ? point.id : ''; v.flags = flags ? [...flags] : []; v.v4 = !(flags && flags.has('aerial_use')); /* 3D 출동대 전개는 후착대 · 특수차량 임무를 준 뒤에만 */
    if (G && G.ok) G.setView(v);
  }
  /* 무전 교신: 보기를 고르면 나(선착대장 · 지휘대장)와 받는 쪽(point.to)이 주고받는다. 보기에 say · reply 를 쓰면 그 문장, 없으면 보기 문장으로 만든다 */
  const ME = s => s.role === '지휘대' ? '지휘대장' : '선착대장';
  function radioLines(stage, p, c) {
    const me = ME(stage), face = p.kind === '회의';
    let to = p.to || '상황실'; if (/단위지휘관/.test(to) && !flags.has('floor_cmd')) to = p.toNoFloor || '각 대장'; /* 단위지휘관을 정하지 않았으면 */
    const tok = t => String(t).replace(/\{clock\}/g, clock(st.min)).replace(/\{rescued\}/g, st.rescued).replace(/\{injured\}/g, flags.has('crew_injured') ? 1 : 0); /* 최종 보고 숫자 */
    const body = tok(c.say || c.label).replace(/^무전:\s*/, '').replace(/^「|」$/g, '');
    const send = c.say ? `「${body}」` : face ? `「${body}」` : `「${to}, ${me}. ${body}. 이상.」`;
    const t = clock(st.min); /* 무전 기록 줄의 시각 */
    if (c.replies && c.replies.length) return [{ who: me + ' (나)', to: face ? '' : to, t, me: true, text: send, ch: face ? '발언' : '송신' }].concat(c.replies.map(r => Object.assign({ to: face ? '' : me, t }, r, { text: `「${r.text}」`, ch: face ? '발언' : '수신' })));
    /* 정해 둔 응답(p.ack)은 권장 답일 때만 — 다른 답에 「지휘권 이양」 같은 응답이 붙지 않게 */
    const reply = c.reply || (c.grade === '권장' && p.ack) || (face ? '「알겠습니다.」' : to === '상황실' ? '「상황실 수신.」' : `「${to} 수신.」`);
    const m = /^([^「:]+):\s*(「[\s\S]*)$/.exec(reply); /* 「받는 이: 「…」」 형식이면 받는 이를 바꿈(예: 선착대장 · 안전팀장) */
    return [{ who: me + ' (나)', to: face ? '' : to, t, me: true, text: send, ch: face ? '발언' : '송신' }, { who: m ? m[1].trim() : to, to: face ? '' : me, t, text: m ? m[2] : reply, ch: face ? '발언' : '수신' }];
  }
  async function radioPlay(lines) {
    if (window.SimFX) return SimFX.radio($('#radio'), lines, slackMul(), hl);
    const box = $('#radio'); box.innerHTML = ''; box.hidden = false;
    for (const l of lines) {
      const d = document.createElement('div'); d.className = 'rb' + (l.me ? ' me' : '');
      d.innerHTML = `<b>${esc(l.who)}</b><span>${hl(l.text)}</span>`; box.appendChild(d);
      SimAudio.radio(); requestAnimationFrame(() => d.classList.add('on'));
      await wait(Math.max(900, l.text.length * 38) * slackMul());
    }
  }
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- 판단 포인트 ---------- */
  function ask(stage, si, p) {
    return new Promise(done => {
      const card = $('#card'), box = $('#choices'), tk = token;
      const text = ((p.variants || []).find(ok) || p).text;
      const noLimit = set.slack === 0;
      const limit = (FAST ? FAST_LIMIT : (p.timeout || 30)) * 1000 * slackMul();
      let t0 = vnow(), predicting = false; let penalty = 0, raf = 0, lastSec = -1, finished = false, infoUsed = false, said10 = false, said5 = false;
      const startMin = st.min;
      const order = shuffle(p.choices); /* 판마다 표시 순서를 섞음. 기록은 choice id */
      card.dataset.kind = p.kind || '';
      $('#cKind').textContent = p.kind || '상황'; $('#cKind').className = 'kind k-' + (p.kind || '');
      $('#cStage').textContent = (si + 1) + '단계 · ' + stage.name;
      $('#cTitle').textContent = p.title; $('#sit').textContent = text;
      $('#radio').hidden = true; $('#radio').innerHTML = ''; $('#reveal').hidden = true; $('#after').hidden = true; $('#learn').hidden = true; $('#reason').value = '';
      $('#tbar').hidden = noLimit; $('#tsec').hidden = noLimit;
      const opts = order.map((c, i) => `<button type="button" class="ch" data-c="${esc(c.id)}" style="--i:${i}"><span class="n">${i + 1}</span><span>${hlc(c)}</span></button>`);
      if (p.info) opts.push(`<button type="button" class="ch info" data-info="1" style="--i:${order.length}"><span class="n">?</span><span>${esc(p.info.label)}<small>정보 확인 · 시간 ${p.info.cost}초 소모</small></span></button>`);
      box.innerHTML = opts.join('');
      card.hidden = false; card.querySelector('.cin').scrollTop = 0;
      /* 테두리 빛: 카드가 열린 동안 계속 돎(예측 = 흐린 흰색, 보통 = 노랑, 마지막 5초 = 빨강 · 조금 빠르게). 남은 시간은 큰 숫자 */
      const BM = window.SimFX && SimFX.beam;
      if (BM) BM.loop(card, set.predict && !FAST ? 'mute' : '');
      /* 단계 이동(건너뛰기) 때 이 판단을 바로 닫음 — 결과는 기록하지 않고, 약속(promise)도 끝내지 않음(옛 진행은 그대로 멈춤) */
      let recRef = null;
      abortAsk = () => { abortAsk = null; if (recRef && !$('#after').hidden) recRef.reason = $('#reason').value.trim() || recRef.reason; /* 결과 화면에서 이동하면 적던 이유를 남김 */
        finished = true; predicting = false; cancelAnimationFrame(raf); SimAudio.urgent(false); if (BM) BM.off(card); card.hidden = true; box.onclick = null; document.onkeydown = null; };
      /* 먼저 예측: 보기를 가린 채 10초 동안 「나라면?」을 떠올리게 함(떠올려 꺼내는 연습). 제한시간은 보기가 열린 뒤 시작 */
      const openChoices = () => {
        predicting = false; $('#predict').hidden = true; box.hidden = false; $('#tbar').hidden = noLimit; $('#tsec').hidden = noLimit;
        const first = box.querySelector('button'); if (first) first.focus({ preventScroll: true });
        if (BM) BM.loop(card, '');
        if (noLimit) say('제한시간 없음'); t0 = vnow(); raf = requestAnimationFrame(frame);
      };
      if (set.predict && !FAST) {
        predicting = true; box.hidden = true; $('#tbar').hidden = true; $('#tsec').hidden = true;
        const pr = $('#predict'), PT = 10000, p0 = vnow(); pr.hidden = false;
        say('보기를 보기 전에, 나라면 어떻게 할지 먼저 떠올려 보세요. 10초');
        const go = $('#prGo'); go.focus({ preventScroll: true });
        const tickP = () => { if (!predicting) return; const left = PT - (vnow() - p0);
          pr.style.setProperty('--k', Math.max(0, left / PT).toFixed(3)); $('#prSec').textContent = Math.ceil(Math.max(0, left) / 1000);
          if (left <= 0) openChoices(); else requestAnimationFrame(tickP); };
        go.onclick = openChoices; requestAnimationFrame(tickP);
      } else { box.hidden = false; openChoices(); }

      function frame() {
        if (finished) return;
        if (paused) { raf = requestAnimationFrame(frame); return; } /* 단계 판을 연 동안: 시계가 멈춰 있으니 경고음도 내지 않음 */
        if (!noLimit) {
          const left = limit - (vnow() - t0) - penalty;
          const k = Math.max(0, left / limit), sec = Math.ceil(Math.max(0, left) / 1000);
          $('#tbar i').style.transform = `scaleX(${k})`;
          if (BM) BM.tone(card, sec <= 5 ? 'low' : '');
          $('#tbar').setAttribute('aria-valuenow', Math.round(k * 100));
          const low = sec <= 5;
          $('#tsec').textContent = sec + '초'; $('#tsec').classList.toggle('low', low); $('#tbar').classList.toggle('low', low);
          SimAudio.urgent(low);
          if (low && sec !== lastSec && sec > 0) SimAudio.tick();
          if (sec <= 10 && sec > 5 && !said10 && limit > 10500) { said10 = true; say('남은 시간 10초'); }
          if (sec <= 5 && sec > 0 && !said5) { said5 = true; said10 = true; say('남은 시간 5초'); }
          lastSec = sec;
          if (left <= 0) return finish(null);
        }
        raf = requestAnimationFrame(frame);
      }

      function finish(c) {
        if (finished) return; finished = true; cancelAnimationFrame(raf); SimAudio.urgent(false); if (BM) BM.tone(card, ''); /* 빛은 카드가 닫힐 때까지 계속 */
        if (pos && pos.si === si) pos.pi = Math.max(pos.pi, stage.points.indexOf(p) + 1); /* 이 판단은 처리됨(단계 이동 때 다시 자동 처리하지 않음) */
        const secTaken = Math.round((vnow() - t0) / 100) / 10; /* 숨긴 시간은 빠짐 */
        let resText, grade, late = !c;
        if (c) {
          SimAudio.click();
          apply(c.effect);
          resText = c.result;
          const ri = (c.resultIf || []).find(ok);
          if (ri) { resText = ri.text; apply(ri.effect); }
          grade = c.grade;
        } else {
          apply(p.timeoutEffect); resText = '결정 지연 — ' + (p.timeoutResult || '시간이 지났다.'); grade = '지연';
        }
        apply({ min: 1 });
        view(stage, p); /* 고른 결과(표지)를 3D 연출에 바로 반영 — 무전이 오가는 동안 차량 · 장비가 움직임 */
        const rec = { stage: (stage.role ? '[' + stage.role + '] ' : '') + stage.name, si, id: p.id, title: p.title, text, choice: c ? c.id : null, label: c ? c.label : '(결정 지연)', grade, sec: secTaken, at: startMin, clock: clock(startMin), info: infoUsed, reason: '', order: order.map(x => x.id) };
        log.push(rec); recRef = rec; hud();
        box.hidden = true; $('#tbar').hidden = true; $('#tsec').hidden = true;
        if (c && !p.noRadio && !c.noRadio) { const ls = radioLines(stage, p, c); rec.radio = ls.map(l => l.who + ': ' + l.text); radioPlay(ls).then(reveal); }
        else reveal();
        function reveal() {
        if (card.hidden || tk !== token) return;
        $('#result').textContent = resText; $('#result').classList.toggle('late', late);
        if (set.mode === 'learn') {
          const why = c ? c.why : '정해진 시간 안의 결정도 지휘의 일부다. 늦은 결정은 상황을 키운다.';
          const basis = c ? c.basis : VERIFY;
          $('#learn').innerHTML = `<h3>왜 중요한가</h3><p><span class="grade g-${esc(grade)}">${esc(grade)}</span>${esc(why || '')}</p>
            <p class="src">${basisHtml(basis)}</p>`;
          $('#learn').hidden = false;
        }
        $('#after').hidden = false;
        $('#btnNext').scrollIntoView({ block: 'nearest' }); $('#btnNext').focus({ preventScroll: true }); /* 휴대폰 키보드가 저절로 뜨지 않게 이유 칸은 자동 포커스하지 않음 */
        say(late ? '결정 지연' : '결정했습니다');
        const next = skip => { rec.reason = skip ? '' : $('#reason').value.trim(); abortAsk = null; if (BM) BM.off(card); card.hidden = true; done(rec); };
        $('#btnNext').onclick = () => next(false);
        $('#btnSkip').onclick = () => next(true);
        $('#reason').onkeydown = e => {
          if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return; /* 한글 조합 중 Enter 무시 */
          e.preventDefault(); next(false);
        };
        }
      }
      box.onclick = e => {
        const b = e.target.closest('button'); if (!b || finished) return;
        if (b.dataset.info) {
          infoUsed = true; SimAudio.radio();
          penalty += (FAST ? p.info.cost / 10 : p.info.cost) * 1000 * slackMul();
          const eff = { min: p.info.min || 0 }; if (p.info.flag) eff.flag = p.info.flag;
          apply(eff);
          $('#reveal').innerHTML = `<b>확인한 정보</b>${esc(p.info.reveal)}`; $('#reveal').hidden = false;
          log.push({ stage: (stage.role ? '[' + stage.role + '] ' : '') + stage.name, si, id: p.id + '-info', title: '정보 확인', text: p.info.label, label: p.info.label, grade: '확인', sec: Math.round((vnow() - t0) / 100) / 10, at: st.min, clock: clock(st.min), info: true, reason: '', infoOf: p.id });
          b.remove(); const f = box.querySelector('button'); if (f) f.focus({ preventScroll: true });
          return;
        }
        const c = p.choices.find(x => x.id === b.dataset.c); if (c) { b.classList.add('sel'); finish(c); }
      };
      document.onkeydown = e => {
        if (finished || card.hidden || predicting) return;
        const a = document.activeElement;
        if (/input|textarea|select/i.test(a.tagName) || a.closest('#setPanel') || !$('#setPanel').hidden || !$('#progPanel').hidden) return; /* 설정 · 진행 판에서는 숫자키 무시 */
        const n = parseInt(e.key, 10); const bs = box.querySelectorAll('button');
        if (n >= 1 && n <= bs.length) bs[n - 1].click();
      };
    });
  }

  /* ---------- 진행 ----------
     token: 진행 번호. 단계 이동(jumpTo)마다 올려서, 옛 진행(기다리던 await)이 깨어나도 아무것도 하지 않고 멈추게 한다.
     pos: 지금 위치 { si: 단계, pi: 아직 처리하지 않은 첫 판단, entered: enter 효과를 적용한 마지막 단계 } */
  let started = false, inAAR = false, copied = true;
  let token = 0, pos = null, abortAsk = null, abortRole = null;
  async function play() {
    const tk = ++token; pos = null; renderProg();
    reset(); hud(); inAAR = false; if (G) G.enable(!set.lite);
    if (window.SimFX) { SimFX.comm.build(META.phases); SimFX.comm.set('recv'); }
    await orderDoc();
    if (window.SimFX && META.dispatch) {
      await SimFX.flash('출동 지령 접수', { sub: META.dispatch.no || '' });
      await SimFX.map(META.dispatch.map);
      SimFX.comm.set('go'); await SimFX.flash('출동!', { tone: 'red', sub: (META.dispatch.map || {}).stationName || '' });
    }
    if (tk !== token) return;
    pos = { si: 0, pi: 0, entered: -1 };
    return runStages(0, tk);
  }
  /* 단계 준비(진입 효과 · 계기 · 배경음 · 장면 · 통신 표시). 처음 진행과 단계 이동이 같은 코드를 씀 */
  function stageSetup(i) {
    const s = STAGES[i];
    if (pos.entered < i) { (s.enter || []).forEach(x => { if (ok(x)) apply(x.effect); }); pos.entered = i; }
    pos.si = i; pos.pi = 0;
    chips(i); $('#stageName').textContent = s.name;
    $('#roleTag').textContent = s.role || ''; $('#roleTag').dataset.r = s.role || '';
    SimAudio.setMood(s.mood || 'calm');
    if (G) G.setMood(s.mood);
    view(s, null);
    if (window.SimFX) { SimFX.comm.set(s.id); SimFX.warp.set(s.id === 'dispatch' && !set.lite && !(window.SimPhoto && G === SimPhoto)); /* 실사 장면은 장면 안의 달리는 연출을 씀 */ }
    hud(); renderProg();
  }
  async function runStages(from, tk) {
    const live = () => tk === token;
    for (let i = from; i < STAGES.length; i++) {
      const s = STAGES[i];
      stageSetup(i);
      const note = jumpNote; jumpNote = ''; /* 단계 이동 안내는 이 단계 표시에 한 번만 붙여 읽힘 */
      if (window.SimFX) await SimFX.flash(s.status || s.name, { sub: `${i + 1}단계${s.role ? ' · ' + s.role : ''}${note ? ' · ' + note : ''}` });
      else if (note) say(note);
      else await banner(i, s);
      if (!live()) return;
      await roleCard(s); if (!live()) return;
      await captions(s.intro || [], tk); if (!live()) return;
      for (let k = 0; k < s.points.length; k++) {
        const p = s.points[k];
        if (k < pos.pi || !ok(p.when)) continue;
        view(s, p);
        if (p.fx === 'alarm') SimAudio.setMood('emergency'); /* 메이데이: 긴급 배경음(초진 단계에서 원래대로) */
        if (window.SimFX && p.fx) await (p.fx === 'alarm' ? SimFX.alarm(p.fxText || p.title, p.fxSub) : p.fx === 'hazard' ? SimFX.hazard(p.fxText || p.title, p.fxSub) : SimFX.flash(p.fxText || p.title, { sub: p.fxSub, tone: 'blue', hold: 700 }));
        if (!live()) return;
        await ask(s, i, p); if (!live()) return;
        await wait(250); if (!live()) return;
      }
    }
    if (window.SimFX) SimFX.warp.set(false);
    pos = null; renderProg();
    SimAudio.setMood('done');
    SimAudio.fadeOut(6, 4);
    showAAR();
  }

  /* ---------- 단계 이동(건너뛰기) ----------
     뒤 단계는 앞 판단이 남긴 표지(rit_pre · drone · aerial_use · crew_injured …)에 기대므로, 건너뛴 판단은 권장 답으로 조용히 처리한다
     (효과 · 표지 · 시계만 적용, 무전 · 제한시간 · 연출 없음). 강평에는 「건너뜀」으로 남고 점수 · 분포에서 빠진다.
     앞 단계로 가면 처음부터 다시 시작해 같은 방법으로 그 단계까지 빨리 감는다. */
  const RANK = { 권장: 0, 허용: 1, 위험: 2 };
  let jumpNote = '';
  /* pick(p) → 그 판단의 옛 기록 [정보 확인 행?, 판단 행] 을 돌려주면 그대로 다시 적용 · 다시 넣고, 없으면 권장 답으로 자동 처리(건너뜀) */
  function autoResolve(toSi, pick) {
    const s0 = pos.si, p0 = pos.pi;
    for (let si = s0; si < toSi; si++) {
      const s = STAGES[si];
      if (pos.entered < si) { (s.enter || []).forEach(x => { if (ok(x)) SimCore.apply(st, flags, x.effect, META); }); pos.entered = si; }
      for (let k = si === s0 ? p0 : 0; k < s.points.length; k++) {
        const p = s.points[k]; if (!ok(p.when)) continue;
        const old = pick ? pick(p) : null;
        if (old && old.main) {
          /* 실제로 했던 그대로: 정보 확인(min · flag) → 고른 답(effect · resultIf) 또는 지연(timeoutEffect) → 판단마다 1분 */
          if (old.info && p.info) { const e = { min: p.info.min || 0 }; if (p.info.flag) e.flag = p.info.flag; SimCore.apply(st, flags, e, META); log.push(old.info); }
          const c = old.main.choice ? p.choices.find(x => x.id === old.main.choice) : null;
          if (c) { SimCore.apply(st, flags, c.effect, META); const ri = (c.resultIf || []).find(ok); if (ri) SimCore.apply(st, flags, ri.effect, META); }
          else SimCore.apply(st, flags, p.timeoutEffect, META);
          SimCore.apply(st, flags, { min: 1 }, META);
          log.push(old.main);
          continue;
        }
        if (p.info) { const e = { min: p.info.min || 0 }; if (p.info.flag) e.flag = p.info.flag; SimCore.apply(st, flags, e, META); } /* 자동 처리도 권장 행동(관계자 정보 확인)을 한다 */
        const c = p.choices.slice().sort((a, b) => RANK[a.grade] - RANK[b.grade])[0], at = st.min;
        SimCore.apply(st, flags, c.effect, META);
        const ri = (c.resultIf || []).find(ok); if (ri) SimCore.apply(st, flags, ri.effect, META);
        SimCore.apply(st, flags, { min: 1 }, META);
        log.push({ stage: (s.role ? '[' + s.role + '] ' : '') + s.name, si, id: p.id, title: p.title, text: ((p.variants || []).find(ok) || p).text, choice: c.id, label: c.label,
          grade: '건너뜀', auto: c.grade, skipped: true, sec: 0, at, clock: clock(at), info: false, reason: '', order: [] });
      }
    }
    pos.si = toSi; pos.pi = 0;
  }
  /* 확인 문구용 숫자: 뒤로 가면 지워지는 직접 고른 답 수, 앞으로 가면 건너뛰는 판단 수(지금 표지 기준) */
  function jumpCost(target) {
    if (target <= pos.si) return { back: true, k: log.filter(r => !r.infoOf && !r.skipped && r.si >= target).length };
    /* 앞으로: 복사한 상태에서 권장 답으로 미리 돌려 셈(앞 답이 켜는 표지로 생기는 판단까지 정확히) */
    const st2 = Object.assign({}, st), f2 = new Set(flags); let m = 0;
    for (let si = pos.si; si < target; si++) {
      const s = STAGES[si];
      if (pos.entered < si) (s.enter || []).forEach(x => { if (SimCore.ok(x, f2)) SimCore.apply(st2, f2, x.effect, META); });
      s.points.forEach((p, k) => {
        if ((si === pos.si && k < pos.pi) || !SimCore.ok(p.when, f2)) return;
        if (p.info) { const e = { min: p.info.min || 0 }; if (p.info.flag) e.flag = p.info.flag; SimCore.apply(st2, f2, e, META); }
        const c = p.choices.slice().sort((a, b) => RANK[a.grade] - RANK[b.grade])[0];
        SimCore.apply(st2, f2, c.effect, META); const ri = (c.resultIf || []).find(r => SimCore.ok(r, f2)); if (ri) SimCore.apply(st2, f2, ri.effect, META); m++;
      });
    }
    return { back: false, m };
  }
  function jumpTo(target) {
    if (!pos || inAAR || target < 0 || target >= STAGES.length) return;
    if (abortAsk) abortAsk();
    if (abortRole) abortRole();
    const tk = ++token; /* 옛 진행은 다음 await 에서 멈춤 */
    if (window.SimFX) SimFX.stop();
    $('#caption').classList.remove('on'); SimAudio.urgent(false); document.onkeydown = null;
    if (target <= pos.si) {
      /* 뒤로(또는 지금 단계 처음부터): 처음 상태에서 옛 기록을 그대로 다시 적용해 그 단계 앞까지 감음. 실제 시간 기록(run.at · v0)은 이어 감 */
      const oldLog = log, oldRun = run;
      reset(); run.at = oldRun.at; run.v0 = oldRun.v0; run.mode = oldRun.mode;
      pos = { si: 0, pi: 0, entered: -1 };
      const byId = {};
      oldLog.forEach(r => { if (r.si >= target) return; const k = r.infoOf || r.id; const o = byId[k] || (byId[k] = {}); if (r.infoOf) o.info = r; else o.main = r; });
      autoResolve(target, p => byId[p.id] || null);
      jumpNote = '앞 단계 기록을 다시 적용했습니다';
    } else {
      autoResolve(target);
      jumpNote = '건너뛴 판단은 권장 답으로 자동 처리했습니다';
    }
    run.jumped = true;
    hud();
    runStages(target, tk);
  }

  /* ---------- 진행 단추 · 단계 판 ---------- */
  function renderProg() {
    const btn = $('#btnProg'), n = STAGES.length, cur = pos ? pos.si : -1;
    btn.disabled = !pos || inAAR;
    $('#progNo').textContent = (cur >= 0 ? cur + 1 : 0) + '/' + n;
    const bar = $('#progBar');
    if (bar.children.length !== n) bar.innerHTML = '<i></i>'.repeat(n);
    [...bar.children].forEach((x, i) => { x.className = i < cur ? 'd' : i === cur ? 'c' : ''; });
    btn.setAttribute('aria-label', `진행 단계 ${cur + 1}/${n}${cur >= 0 ? ' · ' + STAGES[cur].name : ''}. 눌러서 단계 목록 열기`);
    if (!$('#progPanel').hidden) renderProgList();
  }
  function renderProgList() {
    const cur = pos ? pos.si : -1;
    $('#progList').innerHTML = STAGES.map((s, i) => {
      const stt = i < cur ? '완료' : i === cur ? '진행 중' : '예정';
      return `<li><button type="button" class="pp-st ${i < cur ? 'done' : i === cur ? 'cur' : ''}" data-si="${i}"${i === cur ? ' aria-current="step"' : ''}>
        <span class="n">${i + 1}</span><span class="pp-t"><b>${esc(s.name)}</b><small>${esc(s.role || '')}</small></span><em>${stt}</em></button></li>`;
    }).join('');
  }
  let progTarget = -1, progSi = -1;
  const PROG_INERT = ['#card', '#view', '#caption', '#setPanel'];
  function openProg() {
    if (!pos || inAAR) return;
    closeSet(false);
    /* 판을 연 동안: 게임 시계 멈춤(제한시간 · 예측 10초 · 자막 · 판단 사이 기다림), 경고음 끔, 보기는 가림(생각할 시간을 벌지 못하게), 뒤쪽은 막음 */
    setPaused(true); SimAudio.urgent(false); $('#card').classList.add('paused');
    PROG_INERT.forEach(q => { const el = $(q); if (el) el.inert = true; });
    const pp = $('#progPanel'); pp.hidden = false; $('#btnProg').setAttribute('aria-expanded', 'true');
    $('#progConfirm').hidden = true; renderProgList();
    const c = pp.querySelector('.pp-st.cur') || pp.querySelector('.pp-st'); if (c) c.focus({ preventScroll: true });
  }
  function closeProg(focusBtn) {
    const pp = $('#progPanel'); if (pp.hidden) return;
    pp.hidden = true; $('#progConfirm').hidden = true; $('#btnProg').setAttribute('aria-expanded', 'false');
    PROG_INERT.forEach(q => { const el = $(q); if (el) el.inert = false; });
    $('#card').classList.remove('paused'); setPaused(false);
    if (focusBtn) $('#btnProg').focus({ preventScroll: true });
  }
  $('#btnProg').addEventListener('click', () => { if ($('#progPanel').hidden) openProg(); else closeProg(false); });
  $('#progClose').addEventListener('click', () => closeProg(true));
  $('#progList').addEventListener('click', e => {
    const b = e.target.closest('.pp-st'); if (!b) return;
    progTarget = Number(b.dataset.si); progSi = pos.si; confirmText();
    $('#progConfirm').hidden = false; $('#progConfirm').scrollIntoView({ block: 'nearest' }); $('#pcYes').focus({ preventScroll: true });
  });
  $('#pcNo').addEventListener('click', () => { $('#progConfirm').hidden = true; const b = $(`#progList .pp-st[data-si="${progTarget}"]`); if (b) b.focus({ preventScroll: true }); });
  /* 확인 문구: 무엇을 잃는지 숫자로 */
  function confirmText() {
    const s = STAGES[progTarget], c = jumpCost(progTarget);
    $('#pcWhere').textContent = `${progTarget + 1}단계 · ${s.name}`;
    $('#pcMsg').textContent = c.back
      ? (c.k ? `${progTarget + 1}단계부터 직접 고른 답 ${c.k}개는 지워지고 다시 합니다. 그 앞 단계의 답은 그대로 다시 적용됩니다.` : `${progTarget + 1}단계부터 다시 합니다. 그 뒤에 직접 고른 답이 없어 지워지는 답은 없습니다. 그 앞 단계의 답은 그대로 다시 적용됩니다.`)
      : `지금 단계의 남은 판단을 포함해 판단 ${c.m}개를 건너뜁니다. 건너뛴 판단은 권장 답으로 자동 처리되고, 강평에 '건너뜀'으로 표시되며 점수에서 제외됩니다.`;
  }
  $('#pcYes').addEventListener('click', () => {
    if (!pos || pos.si !== progSi) { if (pos) { progSi = pos.si; confirmText(); renderProgList(); } return; } /* 확인 칸을 연 뒤 단계가 바뀌었으면 이동하지 않고 문구만 다시 씀 */
    const t = progTarget; closeProg(false); jumpTo(t);
  });
  /* 단계 판은 모달: Tab · Shift+Tab 이 판 안에서만 돎 */
  $('#progPanel').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = [...$('#progPanel').querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('#progPanel').hidden) return;
    e.stopPropagation();
    if (!$('#progConfirm').hidden) { $('#pcNo').click(); return; }
    closeProg(true);
  }, true);
  document.addEventListener('pointerdown', e => {
    const pp = $('#progPanel'); if (!pp.hidden && !pp.contains(e.target) && !e.target.closest('#btnProg')) closeProg(false);
  });

  /* ---------- 강평 ---------- */
  /* 실제 소요 시간: 시작 ~ 강평. 보이는 시간(숨긴 탭 빼고)과 숨긴 시간을 나눠 잰다 */
  const clk = ms => { const t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const mmss = ms => { const t = Math.max(0, Math.round(ms / 1000)); return (t >= 60 ? Math.floor(t / 60) + '분 ' : '') + (t % 60) + '초'; };
  function realTime() {
    if (!run) return null;
    if (!run.real) {
      const vis = vnow() - run.v0, all = Date.now() - run.at, dec = log.filter(r => !r.infoOf && !r.skipped).reduce((a, r) => a + (r.sec || 0), 0) * 1000;
      const n = log.filter(r => !r.infoOf && !r.skipped).length;
      run.real = { vis, hid: Math.max(0, all - vis), dec, avg: n ? dec / n : 0 };
    }
    return run.real;
  }
  function scoreOf() {
    const ds = log.filter(r => !r.infoOf && !r.skipped), gs = META.gradeScore || {}; /* 건너뛴 판단은 점수에서 뺌 */
    const max = ds.length * Math.max(...Object.values(gs), 1);
    const sum = ds.reduce((a, r) => a + (gs[r.grade] || 0), 0);
    const k = max ? sum / max : 0, none = !ds.length;
    return { k, stars: none ? null : Math.max(1, Math.round(k * 5)), word: none ? '평가 없음(직접 한 판단 없음)' : k >= .8 ? '안정적' : k >= .55 ? '보완 필요' : '다시 훈련 권장', n: ds.length, late: ds.filter(r => r.grade === '지연').length, skipped: log.filter(r => r.skipped).length };
  }
  function outcome() {
    /* 표지로 이야기 사실을 반영: late_found = 늦게 찾은 의식 없는 구조대상자, crew_injured = 폭발로 대원 1명 부상(시나리오에서 반드시 일어남) */
    let v = st.danger >= 70 ? '구조대상자 다수가 연기를 많이 마셨다. 생명이 위험한 사람이 있다.' : st.danger >= 40 ? '일부 구조대상자가 연기 흡입으로 병원에 이송됐다.' : '구조된 사람들은 대부분 의식이 있는 상태로 이송됐다.';
    if (flags.has('late_found')) v += ' 2차 검색에서 늦게 찾은 1명은 의식이 없어 응급 이송됐다.';
    if (st.rescued < META.victimsTotal) v += ` 찾지 못한 사람이 ${META.victimsTotal - st.rescued}명 남았다.` + (flags.has('knows_inside') ? '' : ' 현장 도착 때 관계자(업주)에게 내부 인원 · 방 배치를 확인하지 않아, 안쪽 방 사람을 1차 검색에서 놓쳤다.');
    const hurt = flags.has('crew_injured');
    const r = st.risk >= 60 ? (hurt ? '폭발로 다친 대원 말고도 다친 대원이 더 나왔다.' : '대원 중 다친 사람이 나왔다.')
      : st.risk >= 35 ? (hurt ? '폭발로 대원 1명이 다쳐 이송됐고, 몇 명이 탈진 · 경상을 입었다.' : '대원 몇 명이 탈진 · 경상을 입었다.')
      : (hurt ? '폭발로 다친 대원 1명은 RIT가 구해 이송했다. 나머지 대원은 무사하다.' : '대원은 모두 무사하다.');
    return v + ' ' + r;
  }
  function showAAR() {
    const sc = scoreOf(); run.score = sc; const rt = realTime();
    inAAR = true; if (G) G.pause(true);
    $('#card').hidden = true; $('#hud').hidden = true; $('#setPanel').hidden = true; closeProg(false); $('#caption').classList.remove('on');
    $('#aDisc').textContent = META.disclaimer;
    /* 왼쪽: 핵심 수치(구조 · 대원 부상 · 실제 소요 시간 · 등급 분포 막대). 오른쪽: 타임라인 표. 별점은 보이지 않음(점수 자료는 그대로 저장) */
    const ds = log.filter(r => !r.infoOf && !r.skipped), cnt = g => ds.filter(r => r.grade === g).length;
    const D = [['권장', cnt('권장'), 'd1'], ['허용', cnt('허용'), 'd2'], ['위험', cnt('위험'), 'd3'], ['지연', cnt('지연'), 'd4']];
    /* 대원 부상: 메이데이 폭발 부상(crew_injured)은 시나리오에서 반드시 일어남 → 크게 빨강으로 쓰지 않음. 대원 위험 60% 이상일 때만 추가 부상 가능으로 빨강 */
    const hurt = flags.has('crew_injured') ? 1 : 0, more = st.risk >= 60;
    const hurtB = more ? `<b class="r">${hurt ? '1명 이상' : '부상 가능'}</b><em>대원 위험 60% 이상: 추가 부상 가능</em>` : `<b>${hurt}명</b>${hurt ? '<em>폭발 사고(시나리오 고정) · RIT 구출</em>' : ''}`;
    $('#aKick').textContent = '사후 강평 (AAR) · ' + META.title;
    $('#aar h1').textContent = '완진 ' + clock(st.min);
    $('#aSum').innerHTML = `<div class="kpi">
        <div><span>구조</span><b class="${st.rescued >= META.victimsTotal ? 'y' : 'r'}">${st.rescued} / ${META.victimsTotal}명</b></div>
        <div><span>대원 부상</span>${hurtB}</div>
        <div class="wd"><span>실제 소요 시간</span><b>${clk(rt.vis)}</b><em>판단에 쓴 시간 ${mmss(rt.dec)} · 판단당 평균 ${mmss(rt.avg)}${rt.hid > 5000 ? ` · 화면을 떠나 있거나 멈춘 시간 ${mmss(rt.hid)}(빼고 셈)` : ''}</em></div>
        <div class="wd"><span>판단 ${ds.length} · ${D.filter(d => d[1] || d[0] !== '지연').map(d => d[0] + ' ' + d[1]).join(' · ')}</span>
          <div class="dist" role="img" aria-label="${D.map(d => d[0] + ' ' + d[1]).join(', ')}">${D.filter(d => d[1]).map(d => `<i class="${d[2]}" style="flex:${d[1]}"></i>`).join('')}</div>${sc.skipped ? `<em>건너뛴 판단 ${sc.skipped}개(점수 제외)</em>` : ''}</div>
        <div class="wd"><span>종합 · 참고용${sc.n ? ` (직접 한 판단 ${sc.n}개 기준)` : ''}</span><b class="s">${esc(sc.word)}</b><em>가상 경과(훈련 속 시간) ${st.min}분 · 구조대상자 위험 ${st.danger}% · 대원 위험 ${st.risk}%. 아래 타임라인과 검토 포인트가 본 내용입니다.</em></div>
      </div>
      ${sc.skipped ? `<p class="oc">건너뛴 판단 ${sc.skipped}개는 권장 답으로 자동 처리한 결과가 포함됨</p>` : ''}
      <p class="oc">${esc(outcome())}</p>`;
    $('#aTl').innerHTML = log.map(r => `<tr class="${r.infoOf ? 'inf' : r.skipped ? 'skip' : ''}"><td class="tm">${esc(r.clock)}</td><td class="st">${esc(r.stage)}</td><td class="q">${esc(r.title)}</td>
        <td class="a">${r.infoOf ? '정보 확인: ' : ''}${r.skipped ? '(자동 처리) ' : ''}${esc(r.label)}${r.reason ? `<span class="why">이유: ${esc(r.reason)}</span>` : ''}</td>
        <td class="gr">${r.infoOf ? '' : `<span class="grade g-${esc(r.grade)}">${esc(r.grade)}</span>`}</td></tr>`).join('');
    const pts = {}; STAGES.forEach(s => s.points.forEach(p => pts[p.id] = p));
    $('#aRv').innerHTML = log.filter(r => !r.infoOf).map(r => {
      const p = pts[r.id];
      const info = p.info ? `<div class="opt ${log.some(x => x.infoOf === p.id) ? 'me' : ''}"><span class="grade" style="background:#11253c;color:#9fd0ff">정보 확인</span>${esc(p.info.label)}${log.some(x => x.infoOf === p.id) ? ' <b>(확인함)</b>' : ''}<p>${esc(p.info.why || '')}</p><p class="src">${basisHtml(p.info.basis)}</p></div>` : '';
      return `<details class="rv"><summary><span class="grade g-${esc(r.grade)}">${esc(r.grade)}</span>${esc(r.title)}</summary>
        <p class="dir"><b>모범 방향</b> ${esc(p.review || '')}</p>
        <p class="dir small">근거: ${esc(p.basis || '')}${p.verify ? ' <span class="vtag">교관 검수 필요</span>' : ''}</p>
        ${p.choices.map(c => `<div class="opt ${c.id === r.choice ? 'me' : ''}"><span class="grade g-${esc(c.grade)}">${esc(c.grade)}</span>${esc(c.label)}${c.id === r.choice ? (r.skipped ? ' <b>(건너뜀 · 자동 처리)</b>' : ' <b>(내 선택)</b>') : ''}
          <p>${esc(c.why || '')}</p><p class="src">${basisHtml(c.basis)}</p></div>`).join('')}
        ${info}${r.grade === '지연' ? '<div class="opt me"><span class="grade g-지연">지연</span>제한시간 안에 결정하지 못함</div>' : ''}
      </details>`;
    }).join('');
    ['q1', 'q2', 'q3', 'q4'].forEach(id => { $('#' + id).value = ''; });
    run.final = Object.assign({}, st); run.flags = [...flags]; run.log = log; run.aar = {}; run.skipped = sc.skipped; copied = true; /* 건너뛴 판단 수 저장 → 지난 기록에서 부분 실행으로 보임 */
    const runs = store.get(LS_RUNS, []); runs.unshift(run); store.set(LS_RUNS, runs.slice(0, 10));
    $('#aar').hidden = false; $('#aar').scrollTop = 0;
    if (window.SimFX) SimFX.beam.sweep($('#aMain'), 900);
    $('#aar h1').setAttribute('tabindex', '-1'); $('#aar h1').focus({ preventScroll: true });
  }
  ['q1', 'q2', 'q3', 'q4'].forEach(id => $('#' + id).addEventListener('input', () => {
    run.aar = run.aar || {}; run.aar[id] = $('#' + id).value; copied = false;
    const runs = store.get(LS_RUNS, []); if (runs[0] && runs[0].at === run.at) { runs[0].aar = run.aar; store.set(LS_RUNS, runs); }
  }));
  function resultText() {
    const sc = scoreOf();
    const L = [`[현장지휘 롤플레잉] ${META.title}`, `(${META.disclaimer})`, `모드: ${run.mode === 'learn' ? '학습' : '훈련'} · 종합 ${sc.word}(참고${sc.n ? `, 직접 한 판단 ${sc.n}개 기준` : ''})${sc.skipped ? ` · 건너뛴 판단 ${sc.skipped}개(점수 제외)` : ''}`,
      `구조 ${st.rescued}/${META.victimsTotal} · 경과 ${st.min}분(가상) · 구조대상자 위험 ${st.danger}% · 대원 위험 ${st.risk}% · 지연 ${sc.late}회`, `실제 소요 시간 ${mmss(realTime().vis)} · 판단에 쓴 시간 ${mmss(realTime().dec)} · 판단당 평균 ${mmss(realTime().avg)}`, '', '타임라인'];
    log.forEach(r => L.push(r.skipped ? `${r.clock} ${r.stage} · ${r.title}: (자동 처리) ${r.label} [건너뜀]`
      : `${r.clock} ${r.stage} · ${r.title}: ${r.infoOf ? '정보 확인 — ' : ''}${r.label}${r.infoOf ? '' : ` [${r.grade}]`} (${r.sec}초)${r.reason ? ' — ' + r.reason : ''}`));
    const a = run.aar || {};
    L.push('', 'AAR', '1. 계획: ' + (a.q1 || ''), '2. 실제: ' + (a.q2 || ''), '3. 차이 이유: ' + (a.q3 || ''), '4. 다음에: ' + (a.q4 || ''));
    return L.join('\n');
  }
  $('#btnCopy').addEventListener('click', async () => {
    const t = resultText();
    try { await navigator.clipboard.writeText(t); copied = true; toast('결과를 복사했습니다. 교관에게 붙여 넣어 내세요'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      let okc = false; try { okc = document.execCommand('copy'); } catch (_) { /* */ }
      ta.remove(); if (okc) copied = true; toast(okc ? '결과를 복사했습니다. 교관에게 붙여 넣어 내세요' : '복사하지 못했습니다');
    }
  });
  $('#btnImg').addEventListener('click', () => {
    const sc = scoreOf(), W = 1080, c = document.createElement('canvas'), lines = log.filter(r => !r.infoOf);
    const H = 420 + lines.length * 58 + 80; c.width = W; c.height = H;
    const g = c.getContext('2d'), F = '"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif';
    /* 전술 HUD 색: 바탕 #0D0F12 · 노랑 #F5C400 하나 · 위험 #FF6B6B. 별점 없음 */
    const Y = '#F5C400', T = '#F4F5F7', M = '#9AA1AA', L = 'rgba(255,255,255,.14)';
    g.fillStyle = '#0D0F12'; g.fillRect(0, 0, W, H);
    g.fillStyle = Y; g.fillRect(0, 0, W, 6);
    g.fillStyle = M; g.font = `600 26px ${F}`; g.fillText('현장지휘 롤플레잉 · 사후 강평', 60, 76);
    g.fillStyle = T; g.font = `700 54px ${F}`; g.fillText(META.title, 60, 146);
    g.fillStyle = Y; g.font = `700 40px ${F}`; g.fillText(`구조 ${st.rescued} / ${META.victimsTotal}명`, 60, 218);
    g.fillStyle = T; g.font = `700 30px ${F}`; g.fillText(sc.word, 460, 214);
    g.fillStyle = M; g.font = `400 26px ${F}`;
    g.fillText(`경과 ${st.min}분(가상) · 구조대상자 위험 ${st.danger}% · 대원 위험 ${st.risk}% · 실제 ${mmss(realTime().vis)}`, 60, 285);
    g.fillText(META.disclaimer, 60, 330);
    g.fillStyle = L; g.fillRect(60, 360, W - 120, 1);
    const col = { 권장: T, 허용: M, 위험: '#FF6B6B', 지연: '#FF6B6B', 건너뜀: 'rgba(154,161,170,.6)' };
    lines.forEach((r, i) => {
      const y = 410 + i * 58;
      g.fillStyle = M; g.font = `600 26px ${F}`; g.fillText(r.clock, 60, y);
      g.fillStyle = col[r.grade] || M; g.font = `700 26px ${F}`; g.fillText(r.grade, 170, y);
      g.fillStyle = T; g.font = `400 26px ${F}`;
      let t = `${r.title} — ${r.label}`; while (g.measureText(t).width > W - 330 && t.length > 4) t = t.slice(0, -2);
      if (t !== `${r.title} — ${r.label}`) t += '…';
      g.fillText(t, 260, y);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(60, y + 20, W - 120, 1);
    });
    c.toBlob(b => {
      if (!b) { toast('이미지를 만들지 못했습니다'); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `현장지휘-강평-${new Date(run.at).toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('이미지를 저장했습니다');
    }, 'image/png');
  });
  $('#btnAgain').addEventListener('click', () => {
    const typed = ['q1', 'q2', 'q3', 'q4'].some(id => $('#' + id).value.trim());
    if (typed && !copied && !confirm('AAR 답을 아직 복사하지 않았습니다. 답은 이 기기에 저장돼 있습니다.\n그래도 처음 화면으로 갈까요?')) return;
    $('#aar').hidden = true; $('#start').hidden = false; $('#lastRun').textContent = lastRunLine();
    $('#start').scrollTop = 0; $('#btnStart').focus({ preventScroll: true });
  });

  /* ---------- 시작 ---------- */
  function lastRunLine() {
    const r = store.get(LS_RUNS, [])[0]; if (!r || !r.score) return '';
    const sk = r.skipped || (r.log || []).filter(x => x.skipped).length;
    return `지난 기록: ${new Date(r.at).toLocaleString('ko-KR')} · ${sk ? `부분 실행(건너뛴 판단 ${sk}개) · ` : ''}${r.score.word}${r.real ? ` · 실제 ${mmss(r.real.vis)}` : ''}`;
  }
  /* ---------- 전체화면: 브라우저는 사용자가 누른 순간에만 허락하므로 「시작」을 누를 때 켠다 ---------- */
  const FS = {
    el: document.documentElement,
    ok() { const e = this.el; return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(e.requestFullscreen || e.webkitRequestFullscreen); },
    on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
    set(want) {
      if (!this.ok() || want === this.on()) return;
      try {
        const e = this.el, r = want ? (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen())
          : (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
        if (r && r.catch) r.catch(() => { });
      } catch (e) { }
    },
    sync() { const b = $('#btnFs'); if (!b) return; const on = this.on(); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? '전체화면 끝내기 (F)' : '전체화면 (F)'); b.classList.toggle('on', on); }
  };
  if (!FS.ok()) document.documentElement.classList.add('no-fs'); /* 아이폰 등 지원 안 하는 기기는 단추 · 설정을 숨김 */
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => FS.sync()));
  document.addEventListener('click', e => { if (e.target.closest('#btnFs')) FS.set(!FS.on()); });
  document.addEventListener('keydown', e => {
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && started) {
      const a = document.activeElement; if (a && /input|textarea|select/i.test(a.tagName)) return;
      FS.set(!FS.on());
    }
  });
  $('#btnStart').addEventListener('click', () => {
    if (PROBLEMS.length) return;
    if (set.fs) FS.set(true);
    SimAudio.start(); SimAudio.setOn(set.sound); SimAudio.setVolume(set.vol);
    started = true; $('#start').hidden = true; $('#hud').hidden = false;
    applyLite();
    play();
  });

  async function boot() {
    buildSets(); renderMode();
    $('#btnStart').disabled = true; $('#btnStart').textContent = '불러오는 중…';
    try { await load(); }
    catch (e) { PROBLEMS.push(e.message); }
    if (META) {
      $('#sTitle').textContent = META.title; $('#sRole').textContent = '내 역할: ' + META.role;
      $('#sDisc').textContent = META.disclaimer; $('#sSource').textContent = META.source; $('#sCase').textContent = META.caseNote || '';
    }
    $('#lastRun').textContent = lastRunLine();
    document.body.classList.toggle('lite', set.lite);
    if (PROBLEMS.length) {
      $('#valErr').hidden = false;
      $('#valList').innerHTML = PROBLEMS.map(t => `<li>${esc(t)}</li>`).join('');
      $('#btnStart').textContent = '시나리오 오류 — 시작할 수 없음';
      return;
    }
    $('#btnStart').disabled = false; $('#btnStart').textContent = '탭해서 시작';
  }
  window.__sim = { jumpTo: t => jumpTo(t), get pos() { return pos && Object.assign({}, pos); }, get state() { return st; }, get flags() { return flags && [...flags]; }, get log() { return log; }, get set() { return set; }, get problems() { return PROBLEMS; }, vnow };
  boot();
})();
