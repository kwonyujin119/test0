/* 현장지휘 의사결정 롤플레잉 — 진행 엔진 · 화면
   시나리오: scenario/<이름>/00-meta.json 의 files 순서대로 단계 파일을 불러와 이어 붙인다.
   주소 옵션: ?s=karaoke (시나리오) · ?fast=1 (시험용: 제한시간 3초 · 연출 짧게, &limit=초 로 바꿈) · ?lite=1 (간소 모드로 시작) */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const FAST = Q.get('fast') === '1';
  const FAST_LIMIT = Math.max(1, Math.min(60, Number(Q.get('limit')) || 3)); /* ?fast=1&limit=초 */
  const SC = (Q.get('s') || 'karaoke').replace(/[^a-z0-9_-]/gi, '');
  const BASE = 'scenario/' + SC + '/';
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LS_SET = 'sim:command:settings', LS_RUNS = 'sim:command:runs';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, 120) : ms));
  const VERIFY = '교관 검수 필요';
  /* 근거 문장: 「교관 검수 필요」만 있으면 꼬리표만, 문장 안에 있으면 문장 + 꼬리표 */
  const basisHtml = b => {
    const t = String(b || VERIFY).trim(), tag = '<span class="vtag">교관 검수 필요</span>';
    if (t === VERIFY) return '근거: ' + tag;
    return '근거: ' + esc(t) + (t.includes(VERIFY) ? ' ' + tag : '');
  };

  /* ---------- 기기 안 저장(try/catch) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 — 무시 */ } }
  };
  const set = Object.assign({ sound: true, vol: .6, lite: false, mode: 'train' }, store.get(LS_SET, {}));
  if (Q.get('lite') === '1') set.lite = true;
  const saveSet = () => store.set(LS_SET, set);

  /* ---------- 시나리오 불러오기 ---------- */
  let META = null, STAGES = [];
  async function load() {
    const get = async f => { const r = await fetch(BASE + f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
    META = await get('00-meta.json');
    const parts = await Promise.all(META.files.map(get));
    const known = new Set();
    parts.forEach((p, i) => {
      const c = p.contract || {};
      ((c.requires || {}).flagsMayRead || []).forEach(f => { if (!known.has(f)) console.warn(`[계약] ${META.files[i]} 이 읽는 표지 ${f} 를 앞 파일이 만들지 않음`); });
      (c.sets || []).forEach(f => known.add(f));
      (p.stages || []).forEach(s => STAGES.push(s));
    });
  }

  /* ---------- 상태 ---------- */
  let st, flags, log, run;
  function reset() {
    st = {}; for (const [k, d] of Object.entries(META.state)) st[k] = d.start;
    flags = new Set(); log = []; run = { at: Date.now(), mode: set.mode };
  }
  const ok = o => !o || ((!o.flag || flags.has(o.flag)) && (!o.notFlag || !flags.has(o.notFlag)));
  function apply(e) {
    if (!e) return;
    for (const [k, v] of Object.entries(e)) {
      if (k === 'flag') { [].concat(v).forEach(f => flags.add(f)); continue; }
      const key = k === 'rescue' ? 'rescued' : k, d = META.state[key];
      if (!d || typeof v !== 'number') continue;
      st[key] = Math.max(d.min, Math.min(d.max, st[key] + v));
    }
    hud();
  }
  function clock(min) {
    const [h, m] = (META.clockStart || '00:00').split(':').map(Number), t = h * 60 + m + Math.round(min);
    return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  }

  /* ---------- 계기판 ---------- */
  function gauge(id, txt, pct, hot) {
    const g = $(id); g.querySelector('strong').textContent = txt;
    g.querySelector('.bar i').style.width = Math.max(0, Math.min(100, pct)) + '%';
    g.classList.toggle('hot', !!hot);
  }
  function hud() {
    if (!st) return;
    const known = flags.has(META.victimsHiddenUntil);
    const vt = known ? `${st.rescued}/${META.victimsTotal} 구조` : (st.rescued ? `${st.rescued}명 구조` : '확인 중');
    gauge('#gV', vt, st.danger, st.danger >= 60);
    gauge('#gF', st.fire + '%', st.fire, st.fire >= 60);
    gauge('#gR', st.risk + '%', st.risk, st.risk >= 50);
    gauge('#gT', st.min + '분', st.min / 1.2, false);
    $('#gV b').textContent = known ? '요구조자' : '요구조자';
    $('#gV').title = '막대 = 요구조자 위험 ' + st.danger + '%';
    $('#clock').textContent = clock(st.min) + ' · 경과 ' + st.min + '분';
    if (window.SimScene) SimScene.setFire(st.fire / 100);
    document.documentElement.style.setProperty('--glow', (st.fire / 100 * .6).toFixed(2));
  }
  function chips(i) {
    $('#chips').innerHTML = STAGES.map((s, k) => `<span class="${k < i ? 'done' : k === i ? 'now' : ''}" title="${esc(s.name)}"></span>`).join('');
  }

  /* ---------- 설정(소리 · 음량 · 간소 모드) ---------- */
  function renderSets() {
    document.querySelectorAll('[data-sets]').forEach(box => {
      box.innerHTML = `
        <div class="set"><span>소리</span><button class="tog" data-k="sound" aria-pressed="${set.sound}">${set.sound ? '켜짐' : '꺼짐'}</button></div>
        <div class="set"><span>음량</span><input type="range" min="0" max="100" step="5" value="${Math.round(set.vol * 100)}" data-k="vol" aria-label="음량" ${set.sound ? '' : 'disabled'}></div>
        <div class="set"><span>간소 모드 <span class="small">(3D 끔)</span></span><button class="tog" data-k="lite" aria-pressed="${set.lite}">${set.lite ? '켜짐' : '꺼짐'}</button></div>`;
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.tog[data-k]'); if (!b) return;
    const k = b.dataset.k; set[k] = !set[k]; saveSet(); renderSets();
    if (k === 'sound') SimAudio.setOn(set.sound);
    if (k === 'lite') applyLite();
  });
  document.addEventListener('input', e => {
    const r = e.target.closest('input[data-k="vol"]'); if (!r) return;
    set.vol = r.value / 100; saveSet(); SimAudio.setVolume(set.vol);
    document.querySelectorAll('input[data-k="vol"]').forEach(x => { if (x !== r) x.value = r.value; });
  });
  let sceneTried = false;
  function applyLite() {
    if (!set.lite && !sceneTried && started) {
      sceneTried = true;
      const okScene = window.THREE && SimScene.init($('#cv'), META, { reduced: REDUCED });
      if (!okScene) { set.lite = true; renderSets(); toast('3D 를 켤 수 없어 간소 모드로 진행합니다'); }
      else if (curView) SimScene.setView(curView);
    }
    document.body.classList.toggle('lite', set.lite);
    if (window.SimScene) SimScene.enable(!set.lite);
  }
  $('#btnSet').addEventListener('click', () => {
    const p = $('#setPanel'), open = p.hidden; p.hidden = !open; $('#btnSet').setAttribute('aria-expanded', open);
  });
  document.addEventListener('pointerdown', e => {
    const p = $('#setPanel'); if (!p.hidden && !p.contains(e.target) && !e.target.closest('#btnSet')) { p.hidden = true; $('#btnSet').setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- 모드 ---------- */
  function renderMode() {
    document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === set.mode));
  }
  $('#modeSeg').addEventListener('click', e => { const b = e.target.closest('button[data-mode]'); if (!b) return; set.mode = b.dataset.mode; saveSet(); renderMode(); });

  /* ---------- 연출 ---------- */
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }
  async function banner(i, s) {
    $('#bnNo').textContent = (i + 1) + '단계'; $('#bnName').textContent = s.name;
    $('#banner').classList.add('on'); await sleep(1600); $('#banner').classList.remove('on'); await sleep(300);
  }
  async function captions(lines) {
    const cap = $('#caption');
    for (const l of lines.filter(ok)) {
      $('#capWho').textContent = l.who || '무전'; $('#capText').textContent = l.text; cap.hidden = false;
      SimAudio.radio();
      await sleep(Math.max(1800, l.text.length * 75));
    }
    cap.hidden = true;
  }
  let curView = null;
  function view(stage, point) {
    const v = Object.assign({}, stage.scene || {}); v.show = (v.show || []).slice();
    (v.if || []).forEach(c => { if (ok(c)) v.show.push(...(c.show || [])); });
    if (point && point.scene && point.scene.show) v.show.push(...point.scene.show);
    v.focus = point && point.scene ? point.scene.focus : null;
    curView = v;
    if (window.SimScene && SimScene.ok) SimScene.setView(v);
  }

  /* ---------- 판단 포인트 ---------- */
  function ask(stage, si, p) {
    return new Promise(done => {
      const card = $('#card'), box = $('#choices');
      const text = ((p.variants || []).find(ok) || p).text;
      const limit = (FAST ? FAST_LIMIT : p.timeout || 30) * 1000;
      let left = limit, last = performance.now(), raf = 0, lastSec = -1, finished = false, infoUsed = false;
      const t0 = performance.now(); let hiddenMs = 0, hidAt = 0;
      const startMin = st.min;
      $('#cKind').textContent = p.kind || '상황'; $('#cKind').className = 'kind k-' + (p.kind || '');
      $('#cStage').textContent = (si + 1) + '단계 · ' + stage.name;
      $('#cTitle').textContent = p.title; $('#sit').textContent = text;
      $('#reveal').hidden = true; $('#after').hidden = true; $('#learn').hidden = true; $('#reason').value = '';
      $('#tbar').hidden = false; $('#tsec').hidden = false;
      const opts = p.choices.map((c, i) => `<button class="ch" data-c="${esc(c.id)}"><span class="n">${i + 1}</span><span>${esc(c.label)}</span></button>`);
      if (p.info) opts.push(`<button class="ch info" data-info="1"><span class="n">?</span><span>${esc(p.info.label)}<small>정보 확인 · 시간 ${p.info.cost}초 소모</small></span></button>`);
      box.innerHTML = opts.join(''); box.hidden = false;
      card.hidden = false;
      const first = box.querySelector('button'); if (first) first.focus({ preventScroll: true });
      const onVis = () => { if (document.hidden) hidAt = performance.now(); else if (hidAt) { hiddenMs += performance.now() - hidAt; hidAt = 0; last = performance.now(); } };
      document.addEventListener('visibilitychange', onVis);

      function frame(now) {
        if (finished) return;
        if (!document.hidden) left -= now - last;
        last = now;
        const k = Math.max(0, left / limit), sec = Math.ceil(Math.max(0, left) / 1000);
        $('#tbar i').style.transform = `scaleX(${k})`;
        $('#tbar').setAttribute('aria-valuenow', Math.round(k * 100));
        const low = sec <= 5;
        $('#tsec').textContent = sec + '초'; $('#tsec').classList.toggle('low', low); $('#tbar').classList.toggle('low', low);
        SimAudio.urgent(low);
        if (low && sec !== lastSec && sec > 0) SimAudio.tick();
        lastSec = sec;
        if (left <= 0) return finish(null);
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);

      function finish(c) {
        if (finished) return; finished = true; cancelAnimationFrame(raf); SimAudio.urgent(false);
        document.removeEventListener('visibilitychange', onVis);
        const secTaken = Math.round((performance.now() - t0 - hiddenMs) / 100) / 10;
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
        const rec = { stage: stage.name, si, id: p.id, title: p.title, text, choice: c ? c.id : null, label: c ? c.label : '(결정 지연)', grade, sec: secTaken, at: startMin, clock: clock(startMin), info: infoUsed, reason: '' };
        log.push(rec);
        box.hidden = true; $('#tbar').hidden = true; $('#tsec').hidden = true;
        $('#result').textContent = resText; $('#result').classList.toggle('late', late);
        if (set.mode === 'learn') {
          const why = c ? c.why : '정해진 시간 안의 결정도 지휘의 일부다. 늦은 결정은 상황을 키운다.';
          const basis = c ? c.basis : VERIFY;
          $('#learn').innerHTML = `<h3>왜 중요한가</h3><p><span class="grade g-${esc(grade)}">${esc(grade)}</span>${esc(why || '')}</p>
            <p class="src">${basisHtml(basis)}</p>`;
          $('#learn').hidden = false;
        }
        $('#after').hidden = false; $('#reason').focus({ preventScroll: true });
        const next = skip => { rec.reason = skip ? '' : $('#reason').value.trim(); card.hidden = true; done(rec); };
        $('#btnNext').onclick = () => next(false);
        $('#btnSkip').onclick = () => next(true);
        $('#reason').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); next(false); } };
      }
      box.onclick = e => {
        const b = e.target.closest('button'); if (!b || finished) return;
        if (b.dataset.info) {
          infoUsed = true; SimAudio.radio();
          left -= (FAST ? p.info.cost / 10 : p.info.cost) * 1000;
          apply({ min: p.info.min || 0, flag: p.info.flag });
          $('#reveal').innerHTML = `<b>확인한 정보</b>${esc(p.info.reveal)}`; $('#reveal').hidden = false;
          log.push({ stage: stage.name, si, id: p.id + '-info', title: '정보 확인', text: p.info.label, label: p.info.label, grade: '확인', sec: Math.round((performance.now() - t0) / 100) / 10, at: st.min, clock: clock(st.min), info: true, reason: '', infoOf: p.id });
          b.remove(); const f = box.querySelector('button'); if (f) f.focus({ preventScroll: true });
          return;
        }
        const c = p.choices.find(x => x.id === b.dataset.c); if (c) finish(c);
      };
      document.onkeydown = e => {
        if (finished || card.hidden || /input|textarea/i.test(document.activeElement.tagName)) return;
        const n = parseInt(e.key, 10); const bs = box.querySelectorAll('button');
        if (n >= 1 && n <= bs.length) bs[n - 1].click();
      };
    });
  }

  /* ---------- 진행 ---------- */
  let started = false;
  async function play() {
    reset(); hud();
    for (let i = 0; i < STAGES.length; i++) {
      const s = STAGES[i];
      (s.enter || []).forEach(x => { if (ok(x)) apply(x.effect); });
      chips(i); $('#stageName').textContent = s.name;
      SimAudio.setMood(s.mood || 'calm');
      if (window.SimScene) SimScene.setMood(s.mood);
      view(s, null);
      await banner(i, s);
      await captions(s.intro || []);
      for (const p of s.points) {
        if (!ok(p.when)) continue;
        view(s, p);
        await ask(s, i, p);
        await sleep(250);
      }
    }
    SimAudio.setMood('done');
    showAAR();
  }

  /* ---------- 강평 ---------- */
  function scoreOf() {
    const ds = log.filter(r => !r.infoOf), gs = META.gradeScore || {};
    const max = ds.length * Math.max(...Object.values(gs), 1);
    const sum = ds.reduce((a, r) => a + (gs[r.grade] || 0), 0);
    const k = max ? sum / max : 0;
    return { k, stars: Math.max(1, Math.round(k * 5)), word: k >= .8 ? '안정적' : k >= .55 ? '보완 필요' : '다시 훈련 권장', n: ds.length, late: ds.filter(r => r.grade === '지연').length };
  }
  function outcome() {
    const v = st.danger >= 70 ? '요구조자 다수가 연기를 많이 마셨다. 생명이 위험한 사람이 있다.' : st.danger >= 40 ? '일부 요구조자가 연기 흡입으로 병원에 이송됐다.' : '구조된 사람들은 의식이 있는 상태로 이송됐다.';
    const r = st.risk >= 60 ? '대원 중 다친 사람이 나왔다.' : st.risk >= 35 ? '대원 몇 명이 탈진 · 경상을 입었다.' : '대원은 모두 무사하다.';
    return v + ' ' + r;
  }
  function showAAR() {
    const sc = scoreOf(); run.score = sc;
    $('#card').hidden = true; $('#hud').hidden = true; $('#setPanel').hidden = true;
    $('#aDisc').textContent = META.disclaimer;
    $('#aSum').innerHTML = `
      <h2>결과</h2>
      <div class="stars" aria-label="별 ${sc.stars}개 / 5">${'★'.repeat(sc.stars)}<span>${'★'.repeat(5 - sc.stars)}</span></div>
      <p style="margin:4px 0 10px"><b>${esc(sc.word)}</b> <span class="small">· 점수는 참고용입니다. 아래 타임라인과 검토 포인트가 본 내용입니다.</span></p>
      <p style="margin:0 0 10px">${esc(outcome())}</p>
      <div class="sum">
        <div><b>구조 인원</b><strong>${st.rescued} / ${META.victimsTotal}명</strong></div>
        <div><b>경과 시간</b><strong>${st.min}분 (${clock(st.min)})</strong></div>
        <div><b>요구조자 위험 · 대원 위험</b><strong>${st.danger}% · ${st.risk}%</strong></div>
        <div><b>결정 지연</b><strong>${sc.late}회 / ${sc.n}회</strong></div>
      </div>`;
    $('#aTl').innerHTML = log.map(r => `<li><time>${esc(r.clock)}</time><div>
        <div class="q">${esc(r.stage)} · ${esc(r.title)}</div>
        <div class="a">${r.infoOf ? '정보 확인: ' : ''}${esc(r.label)}</div>
        <div class="m">${r.infoOf ? '' : `<span class="grade g-${esc(r.grade)}">${esc(r.grade)}</span>`}결정까지 ${r.sec}초${r.reason ? ' · 이유: ' + esc(r.reason) : ''}</div></div></li>`).join('');
    const pts = {}; STAGES.forEach(s => s.points.forEach(p => pts[p.id] = p));
    $('#aRv').innerHTML = log.filter(r => !r.infoOf).map(r => {
      const p = pts[r.id];
      const info = p.info ? `<div class="opt ${log.some(x => x.infoOf === p.id) ? 'me' : ''}"><span class="grade" style="background:#11253c;color:#9fd0ff">정보 확인</span>${esc(p.info.label)}${log.some(x => x.infoOf === p.id) ? ' <b>(확인함)</b>' : ''}<p>${esc(p.info.why || '')}</p><p class="src">${basisHtml(p.info.basis)}</p></div>` : '';
      return `<details class="rv"><summary><span class="grade g-${esc(r.grade)}">${esc(r.grade)}</span>${esc(r.title)}</summary>
        <p class="dir"><b>모범 방향</b> ${esc(p.review || '')}</p>
        <p class="dir small">근거: ${esc(p.basis || '')}${p.verify ? ' <span class="vtag">교관 검수 필요</span>' : ''}</p>
        ${p.choices.map(c => `<div class="opt ${c.id === r.choice ? 'me' : ''}"><span class="grade g-${esc(c.grade)}">${esc(c.grade)}</span>${esc(c.label)}${c.id === r.choice ? ' <b>(내 선택)</b>' : ''}
          <p>${esc(c.why || '')}</p><p class="src">${basisHtml(c.basis)}</p></div>`).join('')}
        ${info}${r.grade === '지연' ? '<div class="opt me"><span class="grade g-지연">지연</span>제한시간 안에 결정하지 못함</div>' : ''}
      </details>`;
    }).join('');
    ['q1', 'q2', 'q3', 'q4'].forEach(id => { $('#' + id).value = ''; });
    run.final = Object.assign({}, st); run.flags = [...flags]; run.log = log; run.aar = {};
    const runs = store.get(LS_RUNS, []); runs.unshift(run); store.set(LS_RUNS, runs.slice(0, 10));
    $('#aar').hidden = false; $('#aar').scrollTop = 0;
    $('#aar h1').setAttribute('tabindex', '-1'); $('#aar h1').focus({ preventScroll: true });
  }
  ['q1', 'q2', 'q3', 'q4'].forEach(id => $('#' + id).addEventListener('input', () => {
    run.aar = run.aar || {}; run.aar[id] = $('#' + id).value;
    const runs = store.get(LS_RUNS, []); if (runs[0] && runs[0].at === run.at) { runs[0].aar = run.aar; store.set(LS_RUNS, runs); }
  }));
  function resultText() {
    const sc = scoreOf();
    const L = [`[현장지휘 롤플레잉] ${META.title}`, `(${META.disclaimer})`, `모드: ${run.mode === 'learn' ? '학습' : '훈련'} · 별 ${sc.stars}/5 (${sc.word})`,
      `구조 ${st.rescued}/${META.victimsTotal} · 경과 ${st.min}분 · 요구조자 위험 ${st.danger}% · 대원 위험 ${st.risk}% · 지연 ${sc.late}회`, '', '타임라인'];
    log.forEach(r => L.push(`${r.clock} ${r.stage} · ${r.title}: ${r.infoOf ? '정보 확인 — ' : ''}${r.label}${r.infoOf ? '' : ` [${r.grade}]`} (${r.sec}초)${r.reason ? ' — ' + r.reason : ''}`));
    const a = run.aar || {};
    L.push('', 'AAR', '1. 계획: ' + (a.q1 || ''), '2. 실제: ' + (a.q2 || ''), '3. 차이 이유: ' + (a.q3 || ''), '4. 다음에: ' + (a.q4 || ''));
    return L.join('\n');
  }
  $('#btnCopy').addEventListener('click', async () => {
    const t = resultText();
    try { await navigator.clipboard.writeText(t); toast('결과 글을 복사했습니다'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      let okc = false; try { okc = document.execCommand('copy'); } catch (_) { /* */ }
      ta.remove(); toast(okc ? '결과 글을 복사했습니다' : '복사하지 못했습니다');
    }
  });
  $('#btnImg').addEventListener('click', () => {
    const sc = scoreOf(), W = 1080, c = document.createElement('canvas'), lines = log.filter(r => !r.infoOf);
    const H = 420 + lines.length * 58 + 80; c.width = W; c.height = H;
    const g = c.getContext('2d'), F = '"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif';
    g.fillStyle = '#090C14'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#FF8A4C'; g.font = `800 28px ${F}`; g.fillText('현장지휘 롤플레잉 · 강평', 60, 80);
    g.fillStyle = '#EEF1F7'; g.font = `900 54px ${F}`; g.fillText(META.title, 60, 150);
    g.fillStyle = '#FF8A4C'; g.font = `48px ${F}`; g.fillText('★'.repeat(sc.stars) + '☆'.repeat(5 - sc.stars), 60, 225);
    g.fillStyle = '#EEF1F7'; g.font = `700 30px ${F}`; g.fillText(sc.word, 380, 220);
    g.fillStyle = '#9AA4B8'; g.font = `500 26px ${F}`;
    g.fillText(`구조 ${st.rescued}/${META.victimsTotal} · 경과 ${st.min}분 · 요구조자 위험 ${st.danger}% · 대원 위험 ${st.risk}%`, 60, 285);
    g.fillText(META.disclaimer, 60, 330);
    const col = { 권장: '#3CCB8B', 허용: '#F2C14E', 위험: '#FF6464', 지연: '#FF6464' };
    lines.forEach((r, i) => {
      const y = 410 + i * 58;
      g.fillStyle = '#FFB27F'; g.font = `800 26px ${F}`; g.fillText(r.clock, 60, y);
      g.fillStyle = col[r.grade] || '#9AA4B8'; g.fillText(r.grade, 170, y);
      g.fillStyle = '#EEF1F7'; g.font = `600 26px ${F}`;
      let t = `${r.title} — ${r.label}`; while (g.measureText(t).width > W - 330 && t.length > 4) t = t.slice(0, -2);
      if (t !== `${r.title} — ${r.label}`) t += '…';
      g.fillText(t, 260, y);
    });
    c.toBlob(b => {
      if (!b) { toast('이미지를 만들지 못했습니다'); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `현장지휘-강평-${new Date(run.at).toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('이미지를 저장했습니다');
    }, 'image/png');
  });
  $('#btnAgain').addEventListener('click', () => { $('#aar').hidden = true; $('#hud').hidden = false; play(); });

  /* ---------- 시작 ---------- */
  function lastRunLine() {
    const r = store.get(LS_RUNS, [])[0]; if (!r || !r.score) return '';
    return `지난 기록: ${new Date(r.at).toLocaleString('ko-KR')} · 별 ${r.score.stars}/5 (${r.score.word})`;
  }
  $('#btnStart').addEventListener('click', () => {
    SimAudio.start(); SimAudio.setOn(set.sound); SimAudio.setVolume(set.vol);
    started = true; $('#start').hidden = true; $('#hud').hidden = false;
    applyLite();
    play();
  });

  async function boot() {
    renderSets(); renderMode();
    $('#btnStart').disabled = true; $('#btnStart').textContent = '불러오는 중…';
    try { await load(); }
    catch (e) { console.warn(e); $('#btnStart').textContent = '시나리오를 불러오지 못했습니다'; return; }
    $('#sTitle').textContent = META.title; $('#sRole').textContent = '내 역할: ' + META.role;
    $('#sDisc').textContent = META.disclaimer; $('#sSource').textContent = META.source; $('#sCase').textContent = META.caseNote || '';
    $('#lastRun').textContent = lastRunLine();
    document.title = '현장지휘 롤플레잉';
    $('#btnStart').disabled = false; $('#btnStart').textContent = '탭해서 시작';
    document.body.classList.toggle('lite', set.lite);
  }
  window.__sim = { get state() { return st; }, get flags() { return flags && [...flags]; }, get log() { return log; }, get set() { return set; } };
  boot();
})();
