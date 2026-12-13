/* 학습지 필기 (S펜 · 펜 입력) — worksheet.html 전용. 사용자 지시 2026-12-13: 펜 세 가지 색(검정 · 파랑 · 빨강) + 형광펜 + 지우개
   · 펜 색을 고르면 S펜(pointerType 'pen')으로 종이 위에 쓴다. 손가락은 늘 화면 넘기기 · 답 고르기 그대로(필기하지 않음)
   · PC 에서는 펜 색을 고른 동안 마우스로도 쓴다. [손] 단추(또는 같은 색 다시 누르기)로 필기를 끈다
   · 펜으로 빈칸 · 보기를 짧게 톡 누르면 필기 대신 그 칸을 누른 것으로 본다
   · S펜 물리 버튼(옆 단추)을 누른 채 끌면 지우개 — 필기를 꺼 둔 상태에서도, 긋는 도중에 눌러도 됨(기기 · 브라우저에 따라 단추 신호가 안 올 수 있어 처음 한 번 알림). 지우개는 닿은 획을 통째로 지운다. 같은 단추를 다시 누르면 꺼짐, 전체 지우기는 상단 [지우기]
   · 획은 가장 가까운 문항 · 상자에 붙여 저장한다(채점 · 풀이 펼침 · 줄 바뀜으로 문항이 움직이면 필기도 따라감)
     좌표: x · y = 그 문항(앵커) 왼쪽 · 위쪽부터, 둘 다 종이 너비를 1000 으로 둔 단위. 이 기기에 저장(localStorage 'wsink:' + 교안 이름)
   · 학습지 내용이 바뀌면 지운다. 인쇄 · PDF 에도 넣는다(사용자 지시 2026-12-13): 인쇄 배치로 바뀐 순간 문항 위치를 다시 재서 그리고, 끝나면 화면 배치로 되돌림 */
(function () {
  'use strict';
  const COLORS = { k: '#111827', b: '#1d4ed8', r: '#dc2626', h: '#facc15' }; // h = 형광펜(반투명 노랑, 글자 아래 비침)
  const NAMES = { k: '검정 펜', b: '파랑 펜', r: '빨강 펜', h: '형광펜' };
  const WIDTH = 2.6, HL_W = 15, ERASE_R = 14, TAP = 5; // 1000 = 종이 너비
  const NS = 'http://www.w3.org/2000/svg';
  let key = '', ver = '', strokes = [], tool = '', paper = null, svg = null, hl = null, cur = null, penHot = false, warned = false;

  const load = () => { try { const s = JSON.parse(localStorage.getItem(key) || 'null'); strokes = s && s.ver === ver && Array.isArray(s.s) ? s.s : []; } catch (e) { strokes = []; } };
  function save() {
    try {
      if (strokes.length) localStorage.setItem(key, JSON.stringify({ ver, s: strokes.map(({ c, w, a, x, p }) => ({ c, w, a, x, p })) }));
      else localStorage.removeItem(key);
    } catch (e) { if (!warned) { warned = true; alert('필기를 이 기기에 저장하지 못했습니다(저장 공간 부족). 지우개 · 전체 지우기로 줄이거나 다른 학습지의 필기를 지워 주세요.'); } }
  }

  /* 붙일 곳(앵커): 문항(li.q) · 종이 바로 아래 덩어리(제목 · 상자 · 표 · 설명 …). 열쇠는 문항 id 또는 'c'+순서 */
  function anchors() {
    const out = [];
    for (const [i, el] of Array.from(paper.children).entries()) {
      if (el.id === 'inklayer' || el.id === 'inkhl') continue;
      if (el.matches('ol.qs')) el.querySelectorAll(':scope > li.q').forEach(li => out.push([li.id, li]));
      else out.push(['c' + i, el]);
    }
    return out;
  }
  const k = () => 1000 / (paper.getBoundingClientRect().width || 1);
  function offOf(a, list) { // 앵커 왼쪽 · 위쪽(종이 왼쪽 · 위쪽부터, 단위) — 없으면 [0, 0]
    const hit = (list || anchors()).find(x => x[0] === a); if (!hit) return [0, 0];
    const r = hit[1].getBoundingClientRect(), r0 = paper.getBoundingClientRect(), kk = k();
    return [(r.left - r0.left) * kk, (r.top - r0.top) * kk];
  }
  function anchorAt(y, list) { // 종이 좌표 y(단위)에 있는 앵커(높이 0 인 숨은 것 제외). 없으면 바로 위 것
    const r0 = paper.getBoundingClientRect(), kk = k(); let best = null;
    for (const [id, el] of list) {
      const r = el.getBoundingClientRect(); if (!r.height) continue;
      const t = (r.top - r0.top) * kk, b = (r.bottom - r0.top) * kk;
      const l = (r.left - r0.left) * kk;
      if (y >= t && y <= b) return [id, t, l];
      if (t <= y) best = [id, t, l];
    }
    return best || ['', 0, 0];
  }

  function dOf(p, dy, dx) { // 점들을 부드러운 선으로 (중점 사이 2차 곡선). dx · dy = 앵커 자리
    if (!p.length) return '';
    dx = dx || 0;
    const f = (n) => Math.round(n * 10) / 10, X = (q) => f(q[0] + dx), Y = (q) => f(q[1] + dy);
    if (p.length < 3) return `M${X(p[0])} ${Y(p[0])}` + p.slice(1).map(q => `L${X(q)} ${Y(q)}`).join('') + (p.length === 1 ? 'l0.01 0' : '');
    let d = `M${X(p[0])} ${Y(p[0])}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${X(p[i])} ${Y(p[i])} ${f((p[i][0] + p[i + 1][0]) / 2 + dx)} ${f((p[i][1] + p[i + 1][1]) / 2 + dy)}`;
    const l = p[p.length - 1]; return d + `L${X(l)} ${Y(l)}`;
  }
  function pathEl(s) {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', dOf(s.p, s.dy || 0, s.dx || 0)); el.setAttribute('stroke', COLORS[s.c] || COLORS.k); el.setAttribute('stroke-width', s.w || WIDTH);
    el.setAttribute('fill', 'none'); el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round');
    if (s.c === 'h') { el.setAttribute('stroke-opacity', '0.55'); el.dataset.hl = '1'; } // 곱하기는 형광펜 층(#inkhl) 전체에 건다
    return el;
  }
  function draw() { // 크기 · 앵커 위치를 다시 재서 모두 그림 (채점 · 화면 회전 · 줄 바뀜 뒤)
    if (!paper || !svg || !hl) return;
    const w = paper.offsetWidth || 1, h = paper.offsetHeight || 1;
    svg.setAttribute('viewBox', `0 0 1000 ${(1000 * h / w).toFixed(1)}`);
    hl.setAttribute('viewBox', svg.getAttribute('viewBox'));
    const list = anchors(); svg.textContent = ''; hl.textContent = '';
    for (const s of strokes) { const o = s.a ? offOf(s.a, list) : [0, 0]; s.dx = s.a && s.x === 1 ? o[0] : 0; s.dy = o[1]; (s.c === 'h' ? hl : svg).appendChild(s.el = pathEl(s)); }
  }
  function pt(e) { const r = paper.getBoundingClientRect(), kk = 1000 / (r.width || 1); return [(e.clientX - r.left) * kk, (e.clientY - r.top) * kk]; }

  function eraseAt(x, y) {
    let hit = false; const R = ERASE_R * ERASE_R;
    strokes = strokes.filter(s => {
      const dy = s.dy || 0, dx = s.dx || 0, P = s.p.map(q => [q[0] + dx, q[1] + dy]);
      const near = P.some(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 <= R) ||
        P.some((q, i) => { if (!i) return false; const a = P[i - 1], dx = q[0] - a[0], dyy = q[1] - a[1], L = dx * dx + dyy * dyy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dyy) / L)); return (a[0] + t * dx - x) ** 2 + (a[1] + t * dyy - y) ** 2 <= R; });
      if (near) { hit = true; if (s.el) s.el.remove(); }
      return !near;
    });
    return hit;
  }

  function hintOnce() { // S펜 버튼 지우기는 기기 · 브라우저에 따라 신호가 안 올 수 있어 처음 한 번만 알림
    try { if (localStorage.getItem('wsink:hint')) return; localStorage.setItem('wsink:hint', '1'); } catch (_) { return; }
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.textContent = 'S펜 버튼을 누른 채 끌면 지워집니다. 안 되면 오른쪽 지우개 단추를 쓰세요';
    document.body.appendChild(t); setTimeout(() => t.remove(), 5000);
  }
  const onPaper = (t) => paper && t && (t === paper || paper.contains(t)) && !(t.closest && t.closest('#inkbar'));
  /* S펜 물리 버튼(옆 단추)을 누른 채 끌면 지우개 (사용자 지시 2026-12-13). 필기를 꺼 둔 상태에서도 된다.
     브라우저마다 옆 단추는 buttons 2(오른쪽 단추처럼) 또는 지우개 끝은 buttons 32 / button 5 로 온다 */
  const sideBtn = (e) => e.pointerType === 'pen' && ((e.buttons & 2) || (e.buttons & 32) || e.button === 2 || e.button === 5);
  function down(e) {
    if (!onPaper(e.target)) return;
    const side = sideBtn(e) && ((e.buttons & 1) || e.pressure > 0); // 펜 끝이 닿았을 때만(띄운 채 단추만 누른 경우 제외)
    if (!tool && !side) return;
    if (!(e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0))) return; // 손가락은 그대로(넘기기 · 답 고르기)
    if (e.pointerType === 'pen') { penHot = true; hintOnce(); }
    e.preventDefault(); e.stopPropagation();
    try { paper.setPointerCapture(e.pointerId); } catch (_) { }
    const p = pt(e);
    if (tool === 'e' || side) { // 지우개 단추 · S펜 옆 단추 · 펜 지우개 끝
      cur = { erase: true, id: e.pointerId, hit: eraseAt(p[0], p[1]) }; return;
    }
    const [a, top, left] = anchorAt(p[1], anchors()), dx = a ? left : 0;
    cur = { c: tool, w: tool === 'h' ? HL_W : WIDTH, a, x: a ? 1 : 0, dx, dy: top, p: [[p[0] - dx, p[1] - top]], id: e.pointerId, target: e.target, x0: p[0], y0: p[1], far: 0 };
    cur.el = pathEl(cur); (tool === 'h' ? hl : svg).appendChild(cur.el);
  }
  function move(e) {
    if (!cur || e.pointerId !== cur.id) return;
    e.preventDefault();
    const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; const list = evs.length ? evs : [e];
    if (!cur.erase && sideBtn(e)) { // 긋다가 옆 단추를 누르면: 지금까지 그은 것은 남기고 지우개로 바꿈
      if (cur.p.length > 1) { strokes.push({ c: cur.c, w: cur.w, a: cur.a, x: cur.x, p: cur.p.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]), dx: cur.dx, dy: cur.dy, el: cur.el }); save(); } else cur.el.remove();
      cur = { erase: true, id: cur.id, hit: false };
    }
    if (cur.erase) { for (const ev of list) { const p = pt(ev); cur.hit = eraseAt(p[0], p[1]) || cur.hit; } return; }
    for (const ev of list) {
      const p = pt(ev), q = [p[0] - cur.dx, p[1] - cur.dy], l = cur.p[cur.p.length - 1];
      cur.far = Math.max(cur.far, Math.hypot(p[0] - cur.x0, p[1] - cur.y0));
      if ((q[0] - l[0]) ** 2 + (q[1] - l[1]) ** 2 > 1) cur.p.push(q);
    }
    cur.el.setAttribute('d', dOf(cur.p, cur.dy, cur.dx));
  }
  function up(e) {
    if (!cur || e.pointerId !== cur.id) return;
    const c = cur; cur = null; penHot = false;
    if (c.erase) { if (c.hit) save(); return; }
    if (e.type === 'pointerup' && c.far < TAP) { // 짧게 톡: 필기가 아니라 그 칸을 누른 것
      const f = c.target && c.target.closest && c.target.closest('input, label, button, a, select, textarea');
      if (f) { c.el.remove(); const inp = f.matches('label') ? f.querySelector('input') : f;
        if (inp && inp.matches('input.blank, textarea')) { inp.focus(); } else if (inp) inp.click(); return; }
    }
    if (c.p.length) { strokes.push({ c: c.c, w: c.w, a: c.a, x: c.x, p: c.p.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]), dx: c.dx, dy: c.dy, el: c.el }); save(); }
  }
  /* S펜이 화면을 끌어 넘기지 않게: 종이 위에서 펜이 닿은 동안(pointerdown 'pen' 표시) · 스타일러스 터치만 막는다. 손가락은 그대로
     Chrome Android 에는 touch.touchType 이 없어 penHot 표시로 가린다(pointerdown 이 touchstart 보다 먼저 옴) */
  function touch(e) {
    if (!onPaper(e.target)) return;
    if (penHot || tool && Array.from(e.touches || []).some(t => t.touchType === 'stylus')) e.preventDefault();
  }
  let penSeen = 0; addEventListener('pointerdown', (e) => { if (e.pointerType === 'pen') penSeen = Date.now(); }, true);
  function ctx(e) { if (onPaper(e.target) && (penHot || cur || (Date.now() - penSeen < 1500 && (tool || e.button === 2)))) e.preventDefault(); } // S펜 옆 단추 · 길게 누르기 메뉴

  function setTool(t) {
    tool = tool === t ? '' : t; // 같은 단추를 다시 누르면 꺼짐(지우개 포함). 필기 전체 지우기는 상단 [지우기]
    document.body.classList.remove('ink-k', 'ink-b', 'ink-r', 'ink-h', 'ink-e', 'ink-on');
    if (tool) document.body.classList.add('ink-' + tool, 'ink-on');
    document.querySelectorAll('#inkbar button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === (tool || 'off'))));
    try { sessionStorage.setItem('wsink:tool', tool); } catch (_) { }
  }
  function bar() {
    if (document.getElementById('inkbar')) return;
    const el = document.createElement('div'); el.id = 'inkbar'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', '필기 도구');
    const pen = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L15.8 4.8a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z" fill="${c}" stroke="#fff" stroke-width=".9"/><path d="M4 20l4.6-1.2" stroke="${c}" stroke-width="2"/></svg>`;
    el.innerHTML =
      `<button type="button" data-t="off" title="필기 끄기 — 펜으로도 빈칸 · 보기를 누름" aria-label="필기 끄기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1.5v-2a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v4.5a5.5 5.5 0 0 1-5.5 5.5h-1.2a5 5 0 0 1-4-2l-2.7-3.6a1.5 1.5 0 0 1 2.3-1.9L8 15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` +
      ['k', 'b', 'r'].map(c => `<button type="button" data-t="${c}" title="${NAMES[c]}" aria-label="${NAMES[c]}" class="pen">${pen(COLORS[c])}</button>`).join('') +
      `<button type="button" data-t="h" title="형광펜 — 글자 위에 칠해도 글자가 보임" aria-label="형광펜"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h8" stroke="#facc15" stroke-width="4" stroke-linecap="round" opacity=".75"/><path d="M14.6 3.6l5.8 5.8-7.6 7.6-3.4.6-2.4-2.4.6-3.4z" fill="#fde047" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 15l-2 2 2 2h3l1-1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></button>` +
      `<button type="button" data-t="e" title="지우개 — 닿은 획을 지움 · S펜 버튼을 누른 채 끌어도 지워짐" aria-label="지우개"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5l4 4a1.6 1.6 0 0 1 0 2.3L11 19.3H7.2l-3-3a1.6 1.6 0 0 1 0-2.3L13.2 4.5a1.6 1.6 0 0 1 2.3 0z" fill="#f9a8d4" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 9.3l6.2 6.2M11 19.3h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setTool(b.dataset.t === 'off' ? '' : b.dataset.t); });
    document.body.appendChild(el);
  }

  const WsInk = {
    /* worksheet.html 이 종이(#paper)를 그린 뒤마다 부름 */
    mount(paperEl, deckName, version) {
      const k2 = 'wsink:' + deckName; if (ver !== version || key !== k2) { key = k2; ver = version; load(); }
      paper = paperEl; if (!paper) return;
      paper.style.position = 'relative';
      hl = document.createElementNS(NS, 'svg'); hl.id = 'inkhl'; hl.setAttribute('aria-hidden', 'true'); hl.setAttribute('preserveAspectRatio', 'xMinYMin meet');
      svg = document.createElementNS(NS, 'svg'); svg.id = 'inklayer'; svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'xMinYMin meet');
      paper.appendChild(hl); paper.appendChild(svg); draw(); bar();
      if (!WsInk._ro) {
        let raf = 0; WsInk._ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!cur) draw(); }); });
        addEventListener('pointerdown', down, { capture: true, passive: false });
        addEventListener('pointermove', move, { capture: true, passive: false });
        addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
        addEventListener('touchstart', touch, { capture: true, passive: false });
        addEventListener('touchmove', touch, { capture: true, passive: false });
        addEventListener('contextmenu', ctx, true);
        addEventListener('input', () => { if (!cur) requestAnimationFrame(draw); }, true); // 빈칸에 긴 답을 써서 줄이 바뀌면 다시 맞춤
        // 인쇄: 종이 여백 · 글자 크기 · 쪽 나눔이 바뀌므로 인쇄 배치에서 앵커 위치를 다시 잰다 (beforeprint 는 아직 화면 배치일 수 있어 print 미디어 변화도 함께)
        const re = () => { if (!cur) draw(); };
        addEventListener('beforeprint', re); addEventListener('afterprint', re);
        try { matchMedia('print').addEventListener('change', re); } catch (_) { }
        let t0 = ''; try { t0 = sessionStorage.getItem('wsink:tool') || ''; } catch (_) { }
        setTool(t0);
      }
      WsInk._ro.disconnect(); WsInk._ro.observe(paper);
    },
    clear() { strokes = []; save(); draw(); },
    get count() { return strokes.length; },
  };
  window.WsInk = WsInk;
})();
