/* 학습지 필기 (S펜 · 펜 입력) — worksheet.html 전용. 사용자 지시 2026-12-13: 펜 세 가지 색(검정 · 파랑 · 빨강) + 지우개
   · 펜 색을 고르면 S펜(pointerType 'pen')으로 종이 위에 쓴다. 손가락은 늘 화면 넘기기 · 답 고르기 그대로(필기하지 않음)
   · PC 에서는 펜 색을 고른 동안 마우스로도 쓴다. [손] 단추로 필기를 끄면 펜으로도 빈칸 · 보기를 누를 수 있다
   · S펜 옆 단추를 누른 채 쓰면 지우개. 지우개는 닿은 획을 통째로 지운다. 지우개 단추를 한 번 더 누르면 전체 지우기(확인)
   · 획은 종이 너비를 1000 으로 둔 좌표로 이 기기에 저장(localStorage 'wsink:' + 교안 이름). 학습지 내용이 바뀌면 지운다
   · 인쇄 · PDF 에도 필기가 함께 나온다 */
(function () {
  'use strict';
  const COLORS = { k: '#111827', b: '#1d4ed8', r: '#dc2626' };
  const NAMES = { k: '검정 펜', b: '파랑 펜', r: '빨강 펜' };
  const WIDTH = 2.6, ERASE_R = 14; // 1000 = 종이 너비
  let key = '', ver = '', strokes = [], tool = '', paper = null, svg = null, cur = null, erasing = false, ratio = 1.414;
  const NS = 'http://www.w3.org/2000/svg';

  const load = () => { try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s && s.ver === ver && Array.isArray(s.s)) strokes = s.s; else strokes = []; } catch (e) { strokes = []; } };
  const save = () => { try { if (strokes.length) localStorage.setItem(key, JSON.stringify({ ver, s: strokes })); else localStorage.removeItem(key); } catch (e) { } };

  function dOf(p) { // 점들을 부드러운 선으로 (중점 사이 2차 곡선)
    if (!p.length) return '';
    const f = (n) => Math.round(n * 10) / 10;
    if (p.length < 3) return `M${f(p[0][0])} ${f(p[0][1])}` + p.slice(1).map(q => `L${f(q[0])} ${f(q[1])}`).join('') + (p.length === 1 ? `l0.01 0` : '');
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; d += `Q${f(p[i][0])} ${f(p[i][1])} ${f(mx)} ${f(my)}`; }
    const l = p[p.length - 1]; return d + `L${f(l[0])} ${f(l[1])}`;
  }
  function pathEl(s) {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', dOf(s.p)); el.setAttribute('stroke', COLORS[s.c] || COLORS.k); el.setAttribute('stroke-width', s.w || WIDTH);
    el.setAttribute('fill', 'none'); el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round');
    return el;
  }
  function size() { // 종이 크기에 맞춰 좌표계(너비 1000) 갱신
    if (!paper || !svg) return;
    const w = paper.offsetWidth || 1, h = paper.offsetHeight || 1; ratio = h / w;
    svg.setAttribute('viewBox', `0 0 1000 ${Math.round(1000 * ratio)}`);
  }
  function draw() { if (!svg) return; svg.textContent = ''; for (const s of strokes) svg.appendChild(s.el = pathEl(s)); }
  function pt(e) { const r = paper.getBoundingClientRect(); const k = 1000 / (r.width || 1); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; }

  function eraseAt(x, y) {
    let hit = false;
    strokes = strokes.filter(s => {
      const near = s.p.some(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 <= ERASE_R * ERASE_R) ||
        s.p.some((q, i) => { if (!i) return false; const a = s.p[i - 1], dx = q[0] - a[0], dy = q[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return (a[0] + t * dx - x) ** 2 + (a[1] + t * dy - y) ** 2 <= ERASE_R * ERASE_R; });
      if (near) { hit = true; if (s.el) s.el.remove(); }
      return !near;
    });
    return hit;
  }

  const drawsWith = (e) => tool && (e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0));
  function down(e) {
    if (!paper || !drawsWith(e) && !(e.pointerType === 'pen' && tool)) return;
    if (!paper.contains(e.target) && e.target !== paper) return;
    e.preventDefault(); e.stopPropagation();
    try { paper.setPointerCapture(e.pointerId); } catch (_) { }
    erasing = tool === 'e' || (e.buttons & 32) || (e.pointerType === 'pen' && (e.buttons & 2)); // 지우개 · 펜 지우개 끝 · S펜 옆 단추
    const p = pt(e);
    if (erasing) { if (eraseAt(p[0], p[1])) save(); cur = { erase: true, id: e.pointerId }; return; }
    cur = { c: tool, w: WIDTH, p: [p], id: e.pointerId }; cur.el = pathEl(cur); svg.appendChild(cur.el);
  }
  function move(e) {
    if (!cur || e.pointerId !== cur.id) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (cur.erase) { let hit = false; for (const ev of evs.length ? evs : [e]) { const p = pt(ev); hit = eraseAt(p[0], p[1]) || hit; } if (hit) save(); return; }
    for (const ev of evs.length ? evs : [e]) { const p = pt(ev), l = cur.p[cur.p.length - 1]; if ((p[0] - l[0]) ** 2 + (p[1] - l[1]) ** 2 > 0.6) cur.p.push(p); }
    cur.el.setAttribute('d', dOf(cur.p));
  }
  function up(e) {
    if (!cur || e.pointerId !== cur.id) return;
    if (!cur.erase && cur.p.length) { const s = { c: cur.c, w: cur.w, p: cur.p.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]) }; s.el = cur.el; strokes.push(s); save(); }
    cur = null;
  }
  /* S펜이 화면을 끌어 넘기지 않게: 펜 색 · 지우개를 고른 동안 펜 손길(touchType 'stylus')의 기본 동작을 막는다. 손가락은 그대로 */
  function touch(e) { if (tool && Array.from(e.touches || []).some(t => t.touchType === 'stylus')) e.preventDefault(); }

  function setTool(t) {
    tool = tool === t && t !== 'e' ? '' : t;
    if (t === 'e' && document.body.classList.contains('ink-e') && tool === 'e') { // 지우개를 이미 고른 상태에서 한 번 더 → 전체 지우기
      if (strokes.length && confirm('이 학습지의 필기를 모두 지울까요?')) { strokes = []; save(); draw(); }
    }
    document.body.classList.remove('ink-k', 'ink-b', 'ink-r', 'ink-e', 'ink-on');
    if (tool) document.body.classList.add('ink-' + tool, 'ink-on');
    document.querySelectorAll('#inkbar button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === (tool || 'off'))));
    try { sessionStorage.setItem('wsink:tool', tool); } catch (_) { }
  }
  function bar() {
    if (document.getElementById('inkbar')) return;
    const el = document.createElement('div'); el.id = 'inkbar'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', '필기 도구');
    const pen = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L15.8 4.8a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z" fill="${c}"/><path d="M4 20l4.6-1.2" stroke="${c}" stroke-width="2"/></svg>`;
    el.innerHTML =
      `<button type="button" data-t="off" title="필기 끄기 — 펜으로도 빈칸 · 보기를 누름" aria-label="필기 끄기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1.5v-2a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v4.5a5.5 5.5 0 0 1-5.5 5.5h-1.2a5 5 0 0 1-4-2l-2.7-3.6a1.5 1.5 0 0 1 2.3-1.9L8 15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` +
      ['k', 'b', 'r'].map(c => `<button type="button" data-t="${c}" title="${NAMES[c]}" aria-label="${NAMES[c]}" class="pen">${pen(COLORS[c])}</button>`).join('') +
      `<button type="button" data-t="e" title="지우개 — 닿은 획을 지움 · 한 번 더 누르면 전체 지우기" aria-label="지우개"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5l4 4a1.6 1.6 0 0 1 0 2.3L11 19.3H7.2l-3-3a1.6 1.6 0 0 1 0-2.3L13.2 4.5a1.6 1.6 0 0 1 2.3 0z" fill="#f9a8d4" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 9.3l6.2 6.2M11 19.3h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) setTool(b.dataset.t === 'off' ? '' : b.dataset.t); });
    document.body.appendChild(el);
  }

  const WsInk = {
    /* worksheet.html 이 종이(#paper)를 그린 뒤마다 부름 */
    mount(paperEl, deckName, version) {
      key = 'wsink:' + deckName; if (ver !== version) { ver = version; load(); }
      paper = paperEl; if (!paper) return;
      paper.style.position = 'relative';
      svg = document.createElementNS(NS, 'svg'); svg.id = 'inklayer'; svg.setAttribute('aria-hidden', 'true');
      paper.appendChild(svg); size(); draw(); bar();
      if (!WsInk._ro) {
        WsInk._ro = new ResizeObserver(() => size());
        addEventListener('pointerdown', down, { capture: true, passive: false });
        addEventListener('pointermove', move, { capture: true, passive: false });
        addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
        addEventListener('touchstart', touch, { capture: true, passive: false });
        addEventListener('touchmove', touch, { capture: true, passive: false });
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
