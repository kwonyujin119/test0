/* 현장지휘 롤플레잉 — 몰입 효과(FX)
   map(지도 · 맥박핀 · 경로) · flash(텍스트 스크램블 상황 표시) · comm(통신 로더 단계 표시) · radio(무전: 음성파형 · 하이퍼텍스트 · 글리치)
   · radar(레이더 스캔) · warp(하이퍼 스피드) · alarm(경보) · hazard(위험 줄무늬)
   · beam(판의 깎은 테두리를 도는 빛: 판단 카드 · 예측 = 카드가 열린 동안 계속 돎, 다른 판 = 들어올 때 한 바퀴).
   단계 이동(건너뛰기)으로 진행이 바뀌면 stop() 으로 재생 중인 상황 표시 · 무전을 멈춘다.
   움직임 줄이기 · 간소 모드 · 시험 모드(fast)에서는 연출을 짧게 하거나 끈다. 모든 글은 화면 읽기용 #sr 에도 알린다. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('lite');
  const FAST = new URLSearchParams(location.search).get('fast') === '1';
  /* 연출 대기: 보이는 시간 기준(탭을 숨기면 멈춤) */
  const sleep = ms => new Promise(r => { let left = FAST ? Math.min(ms, 60) : ms, t0 = performance.now(); const tick = () => { const now = performance.now(); if (!document.hidden) left -= now - t0; t0 = now; if (left <= 0) r(); else setTimeout(tick, Math.min(100, left)); }; tick(); });
  const GLYPH = '!<>-_\\/[]{}=+*^?#ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ0123456789';

  /* ---------- 텍스트 스크램블: 글자가 무작위 기호에서 제자리로 맞춰짐 ---------- */
  function scramble(el, text, dur) {
    return new Promise(res => {
      if (RM() || FAST) { el._sg = (el._sg || 0) + 1; el.textContent = text; return res(); }
      const chars = [...text], n = chars.length, t0 = performance.now(), D = dur || 700, me = el._sg = (el._sg || 0) + 1; /* 같은 칸에 새 스크램블이 오면 옛 것은 멈춤 */
      const tick = now => {
        if (el._sg !== me) return res();
        const k = Math.min(1, (now - t0) / D);
        el.textContent = chars.map((c, i) => (c === ' ' || i / n < k * 1.15 - .15) ? c : GLYPH[(Math.random() * GLYPH.length) | 0]).join('');
        if (k < 1) requestAnimationFrame(tick); else { el.textContent = text; res(); }
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- 상황 표시(화면 가운데 큰 글): 출동 지령 접수 · 출동 · 선착대 도착 · 메이데이 … ---------- */
  let gen = 0; /* 단계 이동 때 올림 → 진행 중이던 상황 표시 · 무전이 새 화면을 건드리지 않음 */
  function stop() { gen++; const f = $('#fxFlash'); if (f) f.classList.remove('on'); }
  async function flash(text, opt) {
    opt = opt || {};
    const box = $('#fxFlash'); if (!box) return; const g = gen;
    box.className = 'fx-flash bmx on' + (opt.tone ? ' t-' + opt.tone : '');
    $('#fxFlashSub').textContent = opt.sub || '';
    if (beam) requestAnimationFrame(() => beam.sweep(box, 800)); /* 상황 표시가 뜰 때 테두리 빛 한 바퀴 */
    say(text + (opt.sub ? ' — ' + opt.sub : ''));
    await scramble($('#fxFlashMain'), text, opt.dur || 650);
    await sleep(opt.hold || 900);
    if (g !== gen) return;
    box.classList.remove('on'); await sleep(250);
  }

  /* ---------- 통신 로더: 단계 노드 사이로 신호가 흐름 ---------- */
  const comm = {
    phases: [], el: null,
    build(phases) {
      this.phases = phases || []; this.el = $('#comm'); if (!this.el) return;
      this.el.innerHTML = `<div class="cm-track">${this.phases.map((p, i) => `<span class="cm-node" data-i="${i}"><i></i><b>${esc(p.label)}</b></span>`).join('<span class="cm-link"><em></em></span>')}</div><div class="cm-now"><span class="cm-sig"><i></i><i></i><i></i><i></i></span><b id="cmNow"></b></div>`;
    },
    set(key) {
      if (!this.el) return;
      const i = Math.max(0, this.phases.findIndex(p => p.key === key || (p.stages || []).includes(key)));
      this.el.querySelectorAll('.cm-node').forEach((n, k) => { n.classList.toggle('done', k < i); n.classList.toggle('now', k === i); });
      this.el.querySelectorAll('.cm-link').forEach((l, k) => { l.classList.toggle('done', k < i); l.classList.toggle('now', k === i - 1); });
      const now = $('#cmNow'); if (now && this.phases[i]) scramble(now, this.phases[i].label, 450);
    }
  };

  /* ---------- 지도: 센터 → 현장 경로, 맥박핀 ---------- */
  function map(o) {
    return new Promise(res => {
      const box = $('#fxMap'); if (!box || !o) return res();
      const W = 900, H = 520, S = o.station || [150, 400], T = o.target || [690, 170];
      let streets = '';
      for (let x = 30; x < W; x += 70) streets += `<line x1="${x}" y1="0" x2="${x + 40}" y2="${H}" class="st"/>`;
      for (let y = 20; y < H; y += 60) streets += `<line x1="0" y1="${y}" x2="${W}" y2="${y - 30}" class="st"/>`;
      const blocks = Array.from({ length: 46 }, (_, i) => { const x = (i * 97) % (W - 60) + 20, y = ((i * 61) % (H - 60)) + 20; return `<rect x="${x}" y="${y}" width="${30 + (i * 13) % 40}" height="${22 + (i * 7) % 30}" rx="3" class="bk"/>`; }).join('');
      const path = o.route || `M${S[0]} ${S[1]} L${S[0] + 120} ${S[1] - 20} L${S[0] + 170} ${S[1] - 140} L${T[0] - 130} ${T[1] + 40} L${T[0]} ${T[1]}`;
      box.innerHTML = `<div class="mp-card panel"><div class="mp-head"><small>119 종합상황실 · 출동 경로</small><b id="mpTitle"></b></div>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="출동 경로 지도: ${esc(o.stationName)}에서 ${esc(o.targetName)}까지">
          <rect width="${W}" height="${H}" class="sea"/>${blocks}${streets}
          <path d="${path}" class="rt-bg"/><path d="${path}" class="rt" pathLength="100"/>
          ${(o.blocks || []).map(b => `<g transform="translate(${b[0]},${b[1]})"><circle r="10" class="ob"/><text y="4" text-anchor="middle" class="obt">!</text><text x="14" y="4" class="obl">${esc(b[2] || '')}</text></g>`).join('')}
          <g transform="translate(${S[0]},${S[1]})"><rect x="-12" y="-12" width="24" height="24" rx="6" class="stn"/><text x="0" y="5" text-anchor="middle" class="stt">119</text><text x="0" y="32" text-anchor="middle" class="lbl">${esc(o.stationName || '')}</text></g>
          <g transform="translate(${T[0]},${T[1]})"><circle r="12" class="pulse p1"/><circle r="12" class="pulse p2"/><circle r="12" class="pulse p3"/>
            <path d="M0 -6 C-14 -26 -14 -44 0 -48 C14 -44 14 -26 0 -6Z" class="pin"/><circle cy="-34" r="5" fill="#fff"/>
            <text x="0" y="24" text-anchor="middle" class="lbl hot">${esc(o.targetName || '')}</text></g>
        </svg>
        <div class="mp-foot"><span>거리 <b>${esc(o.distance || '')}</b></span><span>도착 예정 <b>${esc(o.eta || '')}</b></span><span class="mp-st" id="mpStatus">위치 확인 중…</span></div>
        <button class="btn pri big" id="mpGo" disabled>출동</button></div>`;
      box.hidden = false; ['#hud', '#view'].forEach(q => { const el = $(q); if (el) el.inert = true; });
      const card = box.querySelector('.mp-card'); card.tabIndex = -1; card.focus({ preventScroll: true }); beam.sweep(card);
      say('지도: ' + (o.stationName || '') + '에서 ' + (o.targetName || '') + '까지 ' + (o.distance || '') + ', 도착 예정 ' + (o.eta || ''));
      scramble($('#mpTitle'), o.targetName || '', 700);
      const go = $('#mpGo');
      (async () => { await sleep(RM() ? 200 : 1600); $('#mpStatus').textContent = '위치 확인 완료'; $('#mpStatus').classList.add('ok'); go.disabled = false; say('위치 확인 완료. 출동을 누르세요'); go.scrollIntoView({ block: 'nearest' }); go.focus({ preventScroll: true }); if (FAST) close(); })();
      const close = () => { if (box.hidden) return; box.hidden = true; ['#hud', '#view'].forEach(q => { const el = $(q); if (el) el.inert = false; }); document.removeEventListener('keydown', key, true); res(); };
      const key = e => { if (e.key === 'Escape' && !go.disabled) { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); go.focus({ preventScroll: true }); } };
      go.onclick = close; document.addEventListener('keydown', key, true);
    });
  }

  /* ---------- 하이퍼 스피드(출동 중): 화면 가운데서 퍼지는 빛줄기 ---------- */
  const warp = {
    cv: null, raf: 0, on: false, st: [],
    set(on) {
      on = !!on && !RM();
      if (!this.cv) { this.cv = $('#fxWarp'); if (!this.cv) return; }
      if (on === this.on) return; this.on = on; this.cv.classList.toggle('on', on);
      cancelAnimationFrame(this.raf);
      if (!on) return;
      const cv = this.cv, g = cv.getContext('2d');
      const fit = () => { cv.width = innerWidth * Math.min(1.5, devicePixelRatio || 1); cv.height = innerHeight * Math.min(1.5, devicePixelRatio || 1); };
      fit(); if (!this.fitOn) { this.fitOn = true; addEventListener('resize', () => { if (this.on) fit(); }); }
      this.st = Array.from({ length: 160 }, () => ({ a: Math.random() * 6.283, r: Math.random(), v: .4 + Math.random() * .9, c: Math.random() < .12 ? (Math.random() < .5 ? '#ff4a4a' : '#4a7dff') : '#cfe3ff' }));
      let last = performance.now(); const gen = this.gen = (this.gen || 0) + 1;
      const step = now => {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        const w = cv.width, h = cv.height, cx = w / 2, cy = h * .46, R = Math.hypot(w, h) * .6;
        g.fillStyle = 'rgba(5,7,12,.28)'; g.fillRect(0, 0, w, h);
        for (const s of this.st) {
          const r0 = s.r * s.r * R; s.r += dt * s.v * (.3 + s.r * 1.6); if (s.r > 1) { s.r = Math.random() * .08; s.a = Math.random() * 6.283; }
          const r1 = s.r * s.r * R, x0 = cx + Math.cos(s.a) * r0, y0 = cy + Math.sin(s.a) * r0 * .6, x1 = cx + Math.cos(s.a) * r1, y1 = cy + Math.sin(s.a) * r1 * .6;
          g.strokeStyle = s.c; g.globalAlpha = Math.min(1, s.r * 2); g.lineWidth = 1 + s.r * 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        }
        g.globalAlpha = 1;
        if (gen !== this.gen) return;
        if (!document.hidden) this.raf = requestAnimationFrame(step); else setTimeout(() => { if (this.on && gen === this.gen) this.raf = requestAnimationFrame(step); }, 500);
      };
      this.raf = requestAnimationFrame(step);
    }
  };

  /* ---------- 경보 · 위험 표시 ---------- */
  function alarm(text, sub) { if (window.SimAudio && SimAudio.explosion) SimAudio.explosion(); document.body.classList.remove('fx-alarm'); void document.body.offsetWidth; document.body.classList.add('fx-alarm'); setTimeout(() => document.body.classList.remove('fx-alarm'), 2600); return flash(text, { tone: 'red', sub, hold: 1100 }); }
  function hazard(text, sub) { document.body.classList.add('fx-hazard'); setTimeout(() => document.body.classList.remove('fx-hazard'), 4000); return flash(text, { tone: 'amber', sub, hold: 1000 }); }

  /* ---------- 무전: 송신 · 수신 말풍선(음성파형 · 하이퍼텍스트 · 글리치), 레이더 스캔 ---------- */
  function wave(cv, ms) {
    const g = cv.getContext('2d'), W = cv.width = 120, H = cv.height = 28, t0 = performance.now(); let raf = 0;
    const draw = now => {
      const k = (now - t0) / ms; g.clearRect(0, 0, W, H);
      const live = k < 1; const col = getComputedStyle(cv).color || '#7fd0ff'; g.fillStyle = col;
      for (let i = 0; i < 24; i++) {
        const a = live ? (.25 + .75 * Math.abs(Math.sin(now / 90 + i * 1.7) * Math.sin(now / 230 + i * .6))) : .12;
        const h = Math.max(2, a * H); g.fillRect(i * 5, (H - h) / 2, 3, h);
      }
      if (live && !RM()) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }
  async function hyper(el, text, ms) {
    if (RM() || FAST) { el.textContent = text; return; }
    const chars = [...text], n = chars.length, t0 = performance.now();
    await new Promise(res => {
      const tick = now => {
        const k = Math.min(1, (now - t0) / ms), shown = Math.floor(k * n);
        el.textContent = chars.slice(0, shown).join('') + (k < 1 ? chars.slice(shown, shown + 3).map(c => c === ' ' ? ' ' : GLYPH[(Math.random() * GLYPH.length) | 0]).join('') : '');
        if (k < 1) requestAnimationFrame(tick); else { el.textContent = text; res(); }
      };
      requestAnimationFrame(tick);
    });
  }
  async function radar(box, label, done) {
    const r = document.createElement('div'); r.className = 'fx-radar';
    r.innerHTML = `<div class="rd"><i class="sw"></i><b class="bl"></b></div><div class="rl"><small>SCAN</small><strong>${esc(label)}</strong><em>탐색 중…</em></div>`;
    box.appendChild(r); requestAnimationFrame(() => r.classList.add('on'));
    await sleep(RM() ? 300 : 1500);
    r.classList.add('hit'); r.querySelector('em').textContent = done || '확인!'; say(done || '확인');
    await sleep(RM() ? 200 : 700);
  }
  /* lines: [{who, text, me, fx:'radar', scan, found, ch}] — 차례로 재생. mul = 시간 여유 배율 */
  async function radio(box, lines, mul, hl) {
    box.innerHTML = ''; box.hidden = false; const g = gen;
    for (const l of lines) {
      if (g !== gen) return;
      if (l.fx === 'radar') await radar(box, l.scan || '탐색', l.found);
      if (g !== gen) return;
      const d = document.createElement('div'); d.className = 'rb' + (l.me ? ' me' : '') + (RM() ? '' : ' glitch');
      /* 한 줄: 시각 │ 보낸 이 → 받는 이 (채널 · 파형) │ 글 */
      d.innerHTML = `<span class="rtm">${esc(l.t || '')}</span><div class="rh"><b>${esc(l.who)}</b>${l.to ? `<span class="rto">→ ${esc(l.to)}</span>` : ''}<span class="chn">${esc(l.ch || (l.me ? '송신' : '수신'))}</span><canvas class="wv" aria-hidden="true"></canvas></div><span class="tx"></span>`;
      box.appendChild(d); requestAnimationFrame(() => d.classList.add('on', 'cue')); /* 무전 줄: 왼쪽 빛 막대가 위→아래로 그어짐 */
      const ms = Math.max(700, [...l.text].length * 34) * (mul || 1);
      const stop = wave(d.querySelector('canvas'), ms);
      if (window.SimAudio) SimAudio.radio();
      d.classList.add('typing');
      await hyper(d.querySelector('.tx'), l.text, ms * .75);
      if (g !== gen) { stop(); return; }
      d.classList.remove('typing');
      if (hl) {
        d.querySelector('.tx').innerHTML = hl(l.text);
        /* AI 증강: 무전에서 절차 핵심어를 뽑아 태그로 보여 줌 */
        const kws = [...new Set([...d.querySelectorAll('.tx mark')].map(m => m.textContent))].slice(0, 4);
        if (kws.length) { const ai = document.createElement('div'); ai.className = 'ai'; ai.innerHTML = `<i>AI</i>${kws.map(k => `<span>${esc(k)}</span>`).join('')}`; d.appendChild(ai); requestAnimationFrame(() => ai.classList.add('on')); }
      }
      await sleep(Math.max(ms * .25 + 120, RM() ? Math.max(900, [...l.text].length * 38) * (mul || 1) - ms * .75 : 0)); stop(); d.classList.add('done');
    }
  }
  /* ---------- 테두리 빛: 판(.panel)의 깎은 모서리 다각형을 따라가는 SVG 선 ----------
     pathLength=1000 으로 두고 크기가 바뀔 때만(ResizeObserver) 경로를 다시 그린다. 매 프레임에는 stroke-dashoffset 만 바꾼다.
     loop(판, tone): 카드가 열린 동안 빛 머리 + 옅어지는 꼬리(둘레의 약 13%)가 3초에 한 바퀴 돈다. tone: ''(노랑) · 'low'(빨강, 2초에 한 바퀴) · 'mute'(흐린 흰색)
     sweep(판): 들어올 때 한 바퀴 그린 뒤 고정 테두리. off(판): 멈춤. 움직임 줄이기 · 간소 모드에서는 빛 없음 */
  const NS = 'http://www.w3.org/2000/svg';
  const TAIL = [[130, 'bm-a'], [70, 'bm-b'], [22, 'bm-h']]; /* 꼬리 길이(1000 기준) · 이름 — 길수록 옅음 */
  const beam = {
    get(panel) {
      if (panel._bm) return panel._bm;
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'bm'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
      const mk = c => { const x = document.createElementNS(NS, 'path'); x.setAttribute('class', c); x.setAttribute('pathLength', '1000'); svg.appendChild(x); return x; };
      const t = mk('bm-t'), tail = TAIL.map(([, c]) => mk(c));
      const fit = () => {
        const w = panel.clientWidth, H = panel.clientHeight; if (!w || !H) return;
        /* 판 좌표(안쪽 위 = 0). 위 테두리 2px 는 y -2~0 → 선 가운데 y -1. 깎은 선은 (w-cut,-2)→(w,cut-2) */
        const cv = parseFloat(getComputedStyle(panel).getPropertyValue('--cut')), cut = isNaN(cv) ? 22 : cv, bt = parseFloat(getComputedStyle(panel).borderTopWidth) || 0;
        svg.setAttribute('width', w); svg.setAttribute('height', H + bt); svg.setAttribute('viewBox', `0 ${-bt} ${w} ${H + bt}`); svg.style.top = -bt + 'px';
        const y0 = -bt / 2 || 1, d = `M1 ${y0}H${w - cut + 1}L${w - 1} ${cut - bt - 1}V${H - 1}H1Z`;
        t.setAttribute('d', d); tail.forEach(x => x.setAttribute('d', d));
      };
      panel.appendChild(svg);
      const b = panel._bm = { svg, t, tail, fit, tone: null, on: false, raf: 0, sw: 0, pos: 0, last: 0 };
      if (window.ResizeObserver) { b.ro = new ResizeObserver(fit); b.ro.observe(panel); } else addEventListener('resize', fit);
      fit();
      return b;
    },
    show(panel, b, mode) {
      if (!b.on) { b.on = true; b.fit(); b.svg.classList.add('on'); }
      panel.classList.toggle('bm-live', mode === 'sweep'); /* 한 바퀴 그릴 때만 위 테두리를 흐리게 */
      b.svg.classList.toggle('sweep', mode === 'sweep'); b.svg.classList.toggle('loop', mode === 'loop');
    },
    setTone(b, tone) {
      tone = tone || '';
      if (tone !== b.tone) { b.svg.classList.toggle('low', tone === 'low'); b.svg.classList.toggle('mute', tone === 'mute'); b.tone = tone; }
    },
    /* 계속 도는 빛. 같은 판에 다시 부르면 색만 바꿈 */
    loop(panel, tone) {
      if (!panel) return;
      if (RM()) { this.off(panel); return; }
      const b = this.get(panel); this.setTone(b, tone);
      if (b.raf) return;
      cancelAnimationFrame(b.sw || 0); b.sw = 0;
      this.show(panel, b, 'loop'); b.last = performance.now();
      const step = now => {
        if (RM()) { beam.off(panel); return; } /* 간소 모드 · 움직임 줄이기로 바뀌면 바로 멈춤 */
        const dt = Math.min(100, now - b.last); b.last = now;
        b.pos = (b.pos + dt / (b.tone === 'low' ? 2000 : 3000) * 1000) % 1000;
        for (let i = 0; i < TAIL.length; i++) b.tail[i].style.strokeDashoffset = TAIL[i][0] - b.pos; /* 각 조각의 끝 = 빛 머리 위치 */
        b.raf = requestAnimationFrame(step);
      };
      b.raf = requestAnimationFrame(step);
    },
    tone(panel, tone) { const b = panel && panel._bm; if (b && b.raf) this.setTone(b, tone); },
    /* 한 바퀴 그림(sweep 용): k = 0 → 1 */
    set(panel, k) {
      if (!panel) return;
      if (RM()) { this.off(panel); return; }
      const b = this.get(panel); this.show(panel, b, 'sweep'); this.setTone(b, '');
      b.t.style.strokeDashoffset = 1000 * (1 - Math.max(0, Math.min(1, k)));
    },
    off(panel) {
      const b = panel && panel._bm; if (!b) return;
      cancelAnimationFrame(b.sw || 0); cancelAnimationFrame(b.raf || 0); b.sw = 0; b.raf = 0;
      b.on = false; b.svg.classList.remove('on', 'loop', 'sweep'); panel.classList.remove('bm-live');
    },
    sweep(panel, ms) {
      if (!panel || RM()) return;
      const D = ms || 800, t0 = performance.now(), b = this.get(panel); cancelAnimationFrame(b.sw || 0);
      const step = now => {
        const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
        this.set(panel, e);
        if (k < 1) b.sw = requestAnimationFrame(step); else this.off(panel);
      };
      b.sw = requestAnimationFrame(step);
    }
  };
  /* 탭을 숨기면 도는 빛을 멈추고, 다시 보이면 이어서 돈다 */
  document.addEventListener('visibilitychange', () => {
    document.querySelectorAll('.panel').forEach(p => { const b = p._bm; if (!b || !b.on || !b.svg.classList.contains('loop')) return;
      if (document.hidden) { cancelAnimationFrame(b.raf); b.raf = 0; } else if (!b.raf) { const tone = b.tone; b.on = true; beam.loop(p, tone); } });
  });
  function say(t) { const el = $('#sr'); if (!el) return; el.textContent = ''; setTimeout(() => { el.textContent = t; }, 30); }

  window.SimFX = { scramble, flash, comm, map, warp, alarm, hazard, radio, beam, stop };
})();
