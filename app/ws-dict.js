/* 학습지 단어 · 숙어 뜻 — worksheet.html 전용 (사용자 지시 2026-12-13)
   · 종이 위 영어 낱말을 누르면 그 자리 아래에 작은 뜻 창이 뜬다(화면은 넘어가지 않음). 바깥을 누르거나 스크롤 · Esc 로 닫힘
   · 뜻은 교안의 worksheet.glossary(제가 학습지를 만들 때 함께 넣는 단어장: { "낱말 또는 숙어": "뜻" })에서 찾는다 — 요금 없음 · 오프라인
     숙어(여러 낱말)는 누른 낱말을 포함하는 가장 긴 것을 먼저 고른다. 활용형(-s · -ed · -ing 등)은 기본형으로도 찾아본다
   · 단어장에 없으면: Claude API 키가 있는 기기는 [Claude 에게 뜻 묻기](누를 때만, 한 번 물은 뜻은 이 기기에 저장), 없으면 네이버 사전 링크(새 탭)
   · 답 보기(①~④) 글자: 채점 전에는 뜻 창을 띄우지 않는다(답이 드러남). 채점 뒤에는 길게 누르면 뜸(짧게 누르기는 답 고르기 그대로)
   · 숙어 점선 밑줄은 채점 뒤에만. 아주 흔한 기능어(the · a · I · to …)는 눌러도 반응하지 않음
   · 단어장 값은 뜻만(문법 규칙 · 신호어 설명 금지 — docs/worksheet.md) */
(function () {
  'use strict';
  let G = {}, keysMulti = [], paper = null, pop = null, mark = null, lp = null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  const WORD = /[A-Za-z][A-Za-z'’-]*/g;
  // 아주 흔한 기능어는 눌러도 반응하지 않음(생각하다 손이 닿아도 창이 뜨지 않게)
  const QUIET = new Set('a an the i you he she it we they me him her us them my your his its our their this that these those to of in on at for with by from and or but not no do does did is am are was were be been being have has had if as so than then there here what when while where why how all any some each one two three oh ok s t d ll ve re m'.split(' '));
  const graded = () => !!(paper && paper.classList.contains('graded'));

  function lemmas(w) { // 활용형 → 기본형 후보 (단어장 열쇠를 차례로 찾아봄)
    const c = [w]; const add = (x) => { if (x && x.length > 1 && !c.includes(x)) c.push(x); };
    if (/'s$/.test(w)) add(w.slice(0, -2));
    if (/ies$/.test(w)) add(w.slice(0, -3) + 'y');
    if (/es$/.test(w)) add(w.slice(0, -2));
    if (/s$/.test(w)) add(w.slice(0, -1));
    if (/ied$/.test(w)) add(w.slice(0, -3) + 'y');
    if (/ed$/.test(w)) { add(w.slice(0, -2)); add(w.slice(0, -1)); if (/(.)\1ed$/.test(w)) add(w.slice(0, -3)); }
    if (/ing$/.test(w)) { add(w.slice(0, -3)); add(w.slice(0, -3) + 'e'); if (/(.)\1ing$/.test(w)) add(w.slice(0, -4)); }
    if (/er$/.test(w)) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
    if (/est$/.test(w)) { add(w.slice(0, -3)); add(w.slice(0, -2)); }
    return c;
  }
  const has = (k) => Object.prototype.hasOwnProperty.call(G, k);
  function find(word) { for (const k of lemmas(norm(word))) if (has(k)) return [k, G[k]]; return null; }

  /* 누른 자리의 낱말과 그 낱말을 품은 숙어 찾기 */
  function caretAt(x, y) {
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p && [p.offsetNode, p.offset]; }
    if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); return r && [r.startContainer, r.startOffset]; }
    return null;
  }
  function hit(x, y) {
    const cp = caretAt(x, y); if (!cp) return null;
    const [node, off] = cp; if (!node || node.nodeType !== 3) return null;
    const t = node.nodeValue; WORD.lastIndex = 0; let m, w = null;
    while ((m = WORD.exec(t))) { if (m.index <= off && off <= m.index + m[0].length) { w = m; break; } if (m.index > off) break; }
    if (!w) return null;
    const r = document.createRange(); r.setStart(node, w.index); r.setEnd(node, w.index + w[0].length);
    const rect = r.getBoundingClientRect(); if (!rect.width || x < rect.left - 4 || x > rect.right + 4 || y < rect.top - 4 || y > rect.bottom + 4) return null; // 낱말 바로 위를 눌렀을 때만
    let word = w[0].replace(/['’-]+$/, ''), phrase = null;
    // 숙어: 같은 덩어리(문항 글 · 표 칸 · 상자)의 글 전체에서 이 낱말 자리를 덮는 가장 긴 숙어
    const blk = node.parentElement && node.parentElement.closest('.txt, td, th, .box, p, li, h1, h2, .fb, .opts label, .sub');
    if (blk && keysMulti.length) {
      const pre = document.createRange(); pre.setStart(blk, 0); pre.setEnd(node, w.index);
      const at = pre.toString().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').replace(/^\s+/, '').length, full = norm(blk.textContent); // 둘 다 공백을 줄인 같은 기준으로 셈
      for (const k of keysMulti) { // 긴 것부터
        let i = full.indexOf(k);
        while (i >= 0) {
          const end = i + k.length, okL = i === 0 || !/[a-z]/.test(full[i - 1]), okR = end >= full.length || !/[a-z]/.test(full[end]);
          if (okL && okR && i <= at && at < end) { phrase = k; break; }
          i = full.indexOf(k, i + 1);
        }
        if (phrase) break;
      }
    }
    return { word, phrase, rect };
  }

  function close() { if (pop) { pop.remove(); pop = null; } if (mark) { mark.remove(); mark = null; } }
  function show(h) {
    close();
    const ph = h.phrase && has(h.phrase) ? [h.phrase, G[h.phrase]] : null, wd = find(h.word);
    mark = document.createElement('div'); mark.className = 'wsdict-mark';
    Object.assign(mark.style, { left: (h.rect.left + scrollX - 2) + 'px', top: (h.rect.top + scrollY - 1) + 'px', width: (h.rect.width + 4) + 'px', height: (h.rect.height + 2) + 'px' });
    document.body.appendChild(mark);
    pop = document.createElement('div'); pop.className = 'wsdict'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', h.word + ' 뜻');
    const row = (k, v) => `<div class="wsd-row"><b>${esc(k)}</b><span>${esc(v)}</span></div>`;
    let body = '';
    if (ph) body += row(ph[0], ph[1]);
    if (wd && (!ph || wd[0] !== ph[0])) body += row(wd[0] === norm(h.word) ? h.word : `${h.word} (← ${wd[0]})`, wd[1]);
    const cached = (() => { try { return JSON.parse(localStorage.getItem('wsdict:c:' + norm(h.word)) || 'null'); } catch (e) { return null; } })();
    if (!body && cached) body = row(h.word, cached.m) + '<div class="wsd-src">Claude 가 알려 준 뜻(이 기기에 저장됨)</div>';
    if (!body) {
      const ai = window.WsAI && WsAI.hasKey() && WsAI.define;
      body = `<div class="wsd-row"><b>${esc(h.word)}</b><span class="wsd-none">학습지 단어장에 없는 낱말입니다</span></div><div class="wsd-act">` +
        (ai ? `<button type="button" class="wsd-ask">Claude 에게 뜻 묻기</button>` : '') +
        `<a href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(h.word)}" target="_blank" rel="noopener">네이버 사전에서 보기 ↗</a></div>`;
    }
    pop.innerHTML = `<button type="button" class="wsd-x" aria-label="닫기">×</button>${body}`;
    document.body.appendChild(pop);
    // 자리: 낱말 아래(공간이 없으면 위), 화면 안으로
    const W = pop.offsetWidth, H = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
    let left = Math.min(Math.max(8, h.rect.left + h.rect.width / 2 - W / 2), vw - W - 8), top = h.rect.bottom + 8;
    if (top + H > vh - 8) top = Math.max(8, h.rect.top - H - 8);
    pop.style.left = (left + scrollX) + 'px'; pop.style.top = (top + scrollY) + 'px';
    pop.querySelector('.wsd-x').onclick = close;
    try { pop.querySelector('.wsd-x').focus({ preventScroll: true }); } catch (e) { }
    const myPop = pop; // 이 창에 대한 응답만 이 창에 넣음(닫고 다른 낱말을 열었으면 버림)
    const ask = pop.querySelector('.wsd-ask');
    if (ask) ask.onclick = async () => {
      ask.disabled = true; ask.textContent = 'Claude 에게 묻는 중…';
      const blk = h.sentence || '';
      try {
        const r = await WsAI.define(h.word, blk);
        try { localStorage.setItem('wsdict:c:' + norm(h.word), JSON.stringify({ m: r })); } catch (e) { }
        if (pop === myPop) { const span = myPop.querySelector('.wsd-none'); if (span) { span.className = ''; span.textContent = r; } ask.remove(); }
      } catch (e) { if (pop === myPop) { ask.disabled = false; ask.textContent = 'Claude 에게 뜻 묻기'; } alert('뜻 묻기: ' + WsAI.errText(e)); }
    };
  }

  const skip = (t) => !t || !t.closest || t.closest('input, textarea, select, button, a, .uns, #inkbar, .top, .wsdict, .wsai-bar, #wsaiKey');
  function onClick(e) {
    if (!paper || e.defaultPrevented || skip(e.target) || !paper.contains(e.target)) { if (pop && !(e.target.closest && e.target.closest('.wsdict'))) close(); return; }
    if (lp && lp.done) { lp = null; e.preventDefault(); e.stopPropagation(); return; } // 길게 눌러 뜻을 띄운 뒤의 클릭(보기 선택)은 막음
    if (document.body.classList.contains('ink-on') && e.pointerType && e.pointerType !== 'touch') return; // 필기 중 펜 · 마우스 톡은 필기(뜻 창 안 띄움)
    if (e.target.closest('.opts label')) { close(); return; } // 보기 글자: 짧게 누르면 답 고르기(그대로)
    const sel = getSelection(); if (sel && !sel.isCollapsed && String(sel).trim()) return; // 글자를 끌어 고른 경우
    const h = hit(e.clientX, e.clientY);
    if (!h || (!h.phrase && QUIET.has(norm(h.word)))) { close(); return; }
    h.sentence = sentenceOf(e.target); show(h);
  }
  const sentenceOf = (t) => { const b = t.closest && t.closest('.txt, td, th, .box, p, li'); return b ? b.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : ''; };
  /* 보기 안에서는 길게 누르기(0.4초, 채점 뒤에만) */
  function onDown(e) {
    lp = null;
    if (!paper || !e.target.closest || !e.target.closest('.opts label') || !paper.contains(e.target)) return;
    if (!graded()) return; // 채점 전에는 보기 안에서 뜻 창을 띄우지 않음(낱말 뜻이 답을 알려 줄 수 있음)
    if (e.pointerType === 'pen' && document.body.classList.contains('ink-on')) return;
    const x = e.clientX, y = e.clientY, t = e.target;
    lp = { x, y, done: false, timer: setTimeout(() => { const h = hit(x, y); if (h) { lp.done = true; h.inOpts = true; h.sentence = sentenceOf(t); show(h); } }, 400) };
  }
  function onMove(e) { if (lp && !lp.done && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) { clearTimeout(lp.timer); lp = null; } }
  function onUp() { if (lp && !lp.done) { clearTimeout(lp.timer); lp = null; } }

  function underline() { // 숙어에 옅은 점선 밑줄 (보기 · 입력칸 제외)
    if (!keysMulti.length) return;
    const re = new RegExp('(^|[^A-Za-z])(' + keysMulti.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|') + ')(?![A-Za-z])', 'gi');
    const walker = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement.closest('.opts, input, textarea, .wsdict, #inklayer, #inkhl, .gl, script, style, .key') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const t = n.nodeValue; re.lastIndex = 0; if (!re.test(t)) continue; re.lastIndex = 0;
      const frag = document.createDocumentFragment(); let last = 0, m;
      while ((m = re.exec(t))) {
        const s = m.index + m[1].length, e2 = s + m[2].length;
        frag.appendChild(document.createTextNode(t.slice(last, s)));
        const sp = document.createElement('span'); sp.className = 'gl'; sp.textContent = t.slice(s, e2); frag.appendChild(sp);
        last = e2;
      }
      frag.appendChild(document.createTextNode(t.slice(last))); n.replaceWith(frag);
    }
  }

  const WsDict = {
    /* worksheet.html 이 종이를 그린 뒤마다 부름 */
    mount(paperEl, glossary) {
      paper = paperEl; G = Object.create(null);
      for (const [k, v] of Object.entries(glossary || {})) if (k && v) G[norm(k)] = String(v);
      keysMulti = Object.keys(G).filter(k => k.includes(' ')).sort((a, b) => b.length - a.length);
      close(); if (paper && paper.classList.contains('graded')) underline(); // 숙어 밑줄은 채점 뒤에만(채점 전엔 문제의 단서가 됨)
      if (!WsDict._on) {
        WsDict._on = true;
        addEventListener('click', onClick, true);
        addEventListener('pointerdown', onDown, true); addEventListener('pointermove', onMove, true);
        addEventListener('pointerup', onUp, true); addEventListener('pointercancel', onUp, true);
        addEventListener('scroll', () => { if (pop) close(); }, { passive: true });
        addEventListener('resize', close);
        addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
      }
    },
    close,
    get size() { return Object.keys(G).length; },
  };
  window.WsDict = WsDict;
})();
