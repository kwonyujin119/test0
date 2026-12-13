/* 학습지 Claude 분석 — worksheet.html 전용 (사용자 지시 2026-12-13)
   · 학습자가 자기 Claude API 키를 처음 한 번 넣는다. 키는 이 기기 브라우저(localStorage 'wsai:key')에만 저장되고
     코드 · 저장소 · 다른 기기로 가지 않는다. 그래서 코드를 복사해 쓰는 사람은 자기 키를 넣어야 하고, 내 요금은 내 키로만 나간다
   · 채점한 뒤 [Claude 분석]: 약점 분석 + 직접 쓴 답(빈칸 · 고쳐 쓰기)이 정답 목록과 글자만 다르고 뜻은 맞는지 판정
   · 채점(정답 비교)은 화면에서 그대로 한다. Claude 는 분석 · 판정만(점수는 바꾸지 않고 「Claude 판정」으로 따로 보여 줌)
   · 공식 SDK(@anthropic-ai/sdk)를 app/vendor/anthropic-sdk.js 로 묶어 두고, 분석할 때만 불러온다(브라우저에서 바로 부름)
   · 모델 claude-opus-5-5. 안전 분류기가 거절하면 서버가 다른 모델로 다시 돌리는 fallbacks:"default" 를 켜 둠 */
(function () {
  'use strict';
  const KEY = 'wsai:key', MODEL = 'claude-opus-5-5';
  const PRICE = { in: 4, out: 20 }; // 달러 / 100만 토큰 (Claude Opus 5.5, 2026-11 기준)
  // 키: 「이 기기에 저장」이면 localStorage, 아니면 sessionStorage(이 탭을 닫으면 지워짐)
  const getKey = () => { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const setKey = (k, keep) => { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); if (k) (keep ? localStorage : sessionStorage).setItem(KEY, k); } catch (e) { } };
  const num = (n) => Number.isInteger(n) ? n : null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = (h) => { const t = document.createElement('template'); t.innerHTML = String(h == null ? '' : h); return (t.content.textContent || '').replace(/\s+/g, ' ').trim(); };

  /* 키 입력 창 */
  function keyDialog(onSaved) {
    const old = document.getElementById('wsaiKey'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'wsaiKey'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Claude API 키');
    const has = !!getKey();
    d.innerHTML = `<div class="wsai-card">
      <div class="wsai-h">Claude API 키 ${has ? '<small>(저장됨)</small>' : ''}</div>
      <p>채점 뒤 약점 분석 · 직접 쓴 답 판정에 씁니다. 키는 <b>이 기기 브라우저에만</b> 저장되고 다른 곳으로 보내지 않습니다(분석할 때 Anthropic 에만 보냄).</p>
      <p class="wsai-warn"><b>꼭:</b> Claude Console 에서 <b>학습지 전용 키</b>를 따로 만들고 그 키에 <b>월 사용 한도</b>를 걸어 두세요. 저장한 키는 같은 사이트(kwonyujin119.github.io)의 다른 화면도 읽을 수 있는 자리에 있습니다. 새더라도 한도 이상은 쓰이지 않고, 그 키만 지우면 됩니다. 분석 1회는 대략 100원 안팎입니다(추정).</p>
      <input type="password" id="wsaiKeyIn" aria-label="Claude API 키" placeholder="${has ? '새 키로 바꾸려면 입력' : 'sk-ant-로 시작하는 키'}" autocomplete="one-time-code" autocapitalize="off" spellcheck="false">
      <label class="wsai-keep"><input type="checkbox" id="wsaiKeep" checked> 이 기기에 저장(끄면 이 탭을 닫을 때 지워짐)</label>
      <div class="wsai-qr-row"><button class="btn ghost" type="button" data-k="cam">카메라로 읽기 (QR)</button><button class="btn ghost" type="button" data-k="qr">QR로 보여 주기</button></div>
      <div id="wsaiCam" hidden></div>
      <div class="wsai-row">${has ? '<button class="btn ghost" type="button" data-k="del">이 기기에서 키 지우기</button>' : ''}<span style="flex:1"></span><button class="btn ghost" type="button" data-k="x">닫기</button><button class="btn" type="button" data-k="ok">저장</button></div>
    </div>`;
    document.body.appendChild(d);
    const back = document.activeElement, inp = d.querySelector('#wsaiKeyIn'); setTimeout(() => inp.focus(), 50);
    let cam = null; const camStop = () => { if (cam) { cam.stop(); cam = null; } };
    const close = () => { camStop(); d.remove(); const t = document.getElementById('aiRun') || document.getElementById('aiKey') || back; if (t && t.focus) t.focus(); };
    d.onclick = (ev) => {
      const b = ev.target.closest('[data-k]'); if (!b && ev.target !== d) return;
      const k = b ? b.dataset.k : 'x';
      if (k === 'cam') { camStop(); cam = scanQR(d.querySelector('#wsaiCam'), (v) => { inp.value = v; cam = null; inp.focus(); }); return; }
      if (k === 'qr') { camStop(); showQR(d.querySelector('#wsaiCam'), inp.value.trim() || getKey()); return; }
      if (k === 'ok') { camStop(); const v = inp.value.trim(); if (!v) { inp.focus(); return; } if (!/^sk-ant-/.test(v) && !confirm('sk-ant- 로 시작하지 않습니다. 그래도 저장할까요?')) return; setKey(v, d.querySelector('#wsaiKeep').checked); d.remove(); if (onSaved) onSaved(); close(); }
      else if (k === 'del') { camStop(); if (confirm('이 기기에 저장된 Claude API 키를 지울까요?')) { setKey(''); d.remove(); if (onSaved) onSaved(); close(); } }
      else close();
    };
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') d.querySelector('[data-k=ok]').click(); };
    d.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
  }

  /* 카메라로 QR 읽기 — 다른 기기(PC)의 [QR로 보여 주기] 화면을 찍어 키를 옮김.
     키 글자를 사진으로 읽는(글자 인식) 방식은 100자 남짓 무작위 글자라 한 글자만 틀려도 못 쓰므로 하지 않음.
     브라우저 기본 BarcodeDetector(안드로이드 Chrome 등)를 쓰고, 없으면 기본 카메라 앱으로 찍어 붙여 넣으라고 안내. 영상은 이 기기 안에서만 처리 */
  function scanQR(box, onFound) {
    box.hidden = false;
    const fail = (m) => { box.innerHTML = `<p class="wsai-cam-msg">${esc(m)}</p>`; };
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fail('이 브라우저는 카메라로 QR 읽기를 지원하지 않습니다. 태블릿 기본 카메라 앱으로 QR을 찍으면 나오는 글자를 복사해 위 칸에 붙여 넣으세요.'); return null;
    }
    box.innerHTML = '<video playsinline muted aria-label="QR 비추기"></video><p class="wsai-cam-msg">다른 기기 화면의 QR을 네모 안에 비추세요</p><button class="btn ghost" type="button" data-c="stop">카메라 끄기</button>';
    const v = box.querySelector('video'); let stream = null, alive = true, timer = 0;
    const stop = () => { alive = false; clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    box.querySelector('[data-c=stop]').onclick = () => { stop(); box.hidden = true; box.innerHTML = ''; };
    (async () => {
      try {
        const det = new BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (!alive) { stop(); return; }
        v.srcObject = stream; await v.play();
        const tick = async () => {
          if (!alive) return;
          try {
            const r = await det.detect(v);
            const t = r && r[0] && String(r[0].rawValue || '').trim();
            if (t) {
              if (/^sk-ant-[\w-]{20,}$/.test(t)) { stop(); box.innerHTML = '<p class="wsai-cam-msg ok">키를 읽었습니다. [저장]을 누르세요.</p>'; onFound(t); return; }
              box.querySelector('.wsai-cam-msg').textContent = 'Claude API 키 QR 이 아닙니다(sk-ant- 로 시작해야 함)';
            }
          } catch (e) { }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch (e) { stop(); fail(e && e.name === 'NotAllowedError' ? '카메라 사용을 허용해 주세요(주소창 왼쪽 자물쇠 → 권한).' : '카메라를 열지 못했습니다: ' + ((e && e.message) || e)); }
    })();
    return { stop };
  }
  /* 이 기기의 키를 QR 로 보여 주기(다른 기기에서 [카메라로 읽기]) — 그림은 이 기기 안에서 만들고 어디로도 보내지 않음 */
  async function showQR(box, key) {
    box.hidden = false;
    if (!key) { box.innerHTML = '<p class="wsai-cam-msg">위 칸에 키를 먼저 붙여 넣으세요.</p>'; return; }
    box.innerHTML = '<p class="wsai-cam-msg">QR 만드는 중…</p>';
    const svg = typeof GHX !== 'undefined' && GHX.qrSvg ? await GHX.qrSvg(key) : null; // common.js 의 const GHX(window 속성 아님)
    if (!svg) { box.innerHTML = '<p class="wsai-cam-msg">QR을 만들지 못했습니다(인터넷 연결 확인).</p>'; return; }
    box.innerHTML = `<div class="wsai-qr">${svg}</div><p class="wsai-cam-msg warn">이 QR은 키 그 자체입니다. 다른 사람이 찍지 않게 하고, 다 옮기면 [숨기기]를 누르세요.</p><button class="btn ghost" type="button" data-c="hide">숨기기</button>`;
    box.querySelector('[data-c=hide]').onclick = () => { box.hidden = true; box.innerHTML = ''; };
  }

  /* 보낼 자료: 문항 · 내 답 · 정답 · 화면 채점 결과(문제 글은 태그를 뺀 글자만) */
  function payload(W, Q, ctx) {
    return {
      title: W.title || '', subtitle: W.subtitle || '', note: W.note || '',
      items: Q.map(q => ({
        n: q.n, part: q.part, kind: q.kind,
        question: plain(q.q) + (q.hint ? ` (${q.hint})` : ''),
        options: q.kind === 'mc' ? q.opts : undefined,
        my_answer: ctx.your(q), accepted: ctx.ans(q), all_accepted: q.kind === 'mc' ? undefined : q.answers || [],
        screen_result: ctx.ok(q) ? 'O' : 'X', unsure: !!ctx.unsure(q), trap: q.trap || undefined,
      })),
    };
  }
  const SCHEMA = {
    type: 'object', additionalProperties: false,
    required: ['summary', 'weak', 'judge', 'next'],
    properties: {
      summary: { type: 'string', description: '전체 진단 2~3문장, 한국어' },
      weak: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['area', 'why', 'tip', 'items'],
        properties: { area: { type: 'string' }, why: { type: 'string' }, tip: { type: 'string' }, items: { type: 'array', items: { type: 'integer' } } } } },
      judge: { type: 'array', description: '화면 채점이 X 인 직접 쓴 답(fill · fix) 중 다시 볼 것만', items: { type: 'object', additionalProperties: false, required: ['n', 'ok', 'reason'],
        properties: { n: { type: 'integer' }, ok: { type: 'boolean', description: '뜻 · 문법이 맞아 정답으로 인정할 만하면 true' }, reason: { type: 'string' } } } },
      next: { type: 'array', items: { type: 'string' }, description: '다음 학습지에서 다룰 것 3개 이내' },
    },
  };
  const SYSTEM = [
    '너는 한국인 성인 학습자의 영어 문법 학습지를 채점 뒤에 분석하는 교사다. 답은 모두 한국어로, 짧고 구체적으로 쓴다.',
    '화면 채점(screen_result)은 정답 목록과 글자 비교 결과다. 점수는 바꾸지 않는다.',
    'judge 에는 fill · fix 문항 중 screen_result 가 X 이고 my_answer 가 비어 있지 않은 것만 넣는다. 뜻 · 시제 · 문법이 정답과 같고 표현만 다르면 ok=true, 틀린 문법이면 ok=false 와 어디가 틀렸는지 한 줄.',
    'weak 은 틀리거나 unsure 인 문항을 유형별로 묶어 3개 이내. why 는 왜 틀렸는지(함정 이름이 있으면 활용), tip 은 다음에 맞히는 판단 기준 한 줄, items 는 해당 문항 번호.',
    '다 맞았으면 weak 은 비우고 summary 에 잘한 점과 다음 단계를 쓴다.',
  ].join('\n');

  let sdk = null;
  async function client() {
    if (!sdk) sdk = (await import('./vendor/anthropic-sdk.js')).default;
    return new sdk({ apiKey: getKey(), dangerouslyAllowBrowser: true, maxRetries: 1 });
  }
  async function analyze(W, Q, ctx) {
    const c = await client();
    const res = await c.beta.messages.create({
      model: MODEL, max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', // 안전 분류기 거절 시 서버가 다른 모델로 다시 돌림
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: '이 학습지의 채점 결과를 분석해 주세요.\n' + JSON.stringify(payload(W, Q, ctx)) }],
    });
    if (res.stop_reason === 'refusal') throw new Error('Claude 가 이 요청을 처리하지 않았습니다(' + ((res.stop_details && res.stop_details.category) || '사유 없음') + ')');
    if (res.stop_reason === 'max_tokens') throw new Error('답이 너무 길어 끊겼습니다. 다시 시도해 주세요');
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
    let out; try { out = JSON.parse(text); } catch (e) { throw new Error('분석 결과를 읽지 못했습니다'); }
    const u = res.usage || {};
    out.cost = ((u.input_tokens || 0) * PRICE.in + (u.output_tokens || 0) * PRICE.out) / 1e6; // 달러, 추정(Opus 5.5 단가)
    out.model = String(res.model || ''); out.at = Date.now();
    return out;
  }
  function errText(e) {
    const s = e && (e.status || (e.error && e.error.status));
    if (s === 401) return 'API 키가 맞지 않습니다. 키를 다시 넣어 주세요';
    if (s === 403) return '이 키로는 이 기능을 쓸 수 없습니다(권한 · 지역)';
    if (s === 429) return '요청이 많거나 사용 한도에 닿았습니다. 잠시 뒤 다시 시도하거나 Console 의 한도를 확인하세요';
    if (s === 400 && /credit|balance/i.test(String(e.message))) return '크레딧이 부족합니다. Claude Console 에서 결제 · 한도를 확인하세요';
    if (s === 400 || s === 404) return '요청 형식이나 모델 문제로 분석하지 못했습니다(' + s + '). 잠시 뒤 다시 해 보고, 계속되면 알려 주세요';
    if (s >= 500) return 'Anthropic 서버가 잠시 응답하지 않습니다. 잠시 뒤 다시 시도하세요';
    if (e && /fetch|network|Failed/i.test(String(e.message))) return '인터넷 연결을 확인해 주세요';
    return (e && e.message) || '분석하지 못했습니다';
  }
  function html(a, Q) {
    if (!a) return '';
    const qn = (n) => Q.find(q => q.n === n);
    const judged = (a.judge || []).filter(j => j && qn(j.n));
    const cost = Number(a.cost) || 0, other = a.model && a.model !== MODEL;
    return `<div class="wsai-out"><div class="wsai-h">Claude 분석 <small>${esc(new Date(Number(a.at) || 0).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · 약 $${cost.toFixed(3)} (추정${other ? ', 다른 모델 ' + esc(a.model) + ' 이 답함' : ''})</small></div>
      <p>${esc(a.summary)}</p>
      ${(a.weak || []).length ? '<div class="wsai-sub">약점</div><ul>' + a.weak.map(w => `<li><b>${esc(w.area)}</b> <span class="wsai-n">${(w.items || []).map(num).filter(n => n != null).map(n => '#' + n).join(' ')}</span><br>${esc(w.why)}<br><span class="wsai-tip2">→ ${esc(w.tip)}</span></li>`).join('') + '</ul>' : ''}
      ${judged.length ? '<div class="wsai-sub">직접 쓴 답 다시 보기 <small>(점수는 그대로, 참고용)</small></div><ul>' + judged.map(j => `<li><b>${num(j.n)}번</b> ${j.ok ? '<span class="wsai-ok">뜻이 맞음 — 인정할 만함</span>' : '<span class="wsai-no">틀림</span>'} · ${esc(j.reason)}</li>`).join('') + '</ul>' : ''}
      ${(a.next || []).length ? '<div class="wsai-sub">다음 학습지에서</div><ul>' + a.next.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>' : ''}
    </div>`;
  }
  function text(a, Q) {
    if (!a) return '';
    const has = (n) => !Q || Q.some(q => q.n === n);
    const L = ['— Claude 분석 —', a.summary];
    for (const w of a.weak || []) L.push(`약점: ${w.area} (${(w.items || []).join(', ')}) — ${w.why} / ${w.tip}`);
    for (const j of (a.judge || []).filter(j => j && has(j.n))) L.push(`판정 ${j.n}번: ${j.ok ? '인정할 만함' : '틀림'} — ${j.reason}`);
    if ((a.next || []).length) L.push('다음: ' + a.next.join(' / '));
    return L.join('\n');
  }
  /* 단어장에 없는 낱말 하나의 뜻(학습지 문장 속 뜻) — 단어 창의 [Claude 에게 뜻 묻기] 에서만 */
  async function define(word, sentence) {
    const c = await client();
    const res = await c.beta.messages.create({
      model: MODEL, max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['meaning'], properties: { meaning: { type: 'string', description: '한국어 뜻 한 줄(품사 · 이 문장에서의 뜻, 40자 이내)' } } } } },
      system: '너는 한국인 성인 영어 학습자에게 낱말 뜻을 알려 주는 사전이다. 문장이 주어지면 그 문장에서 쓰인 뜻을 한국어 한 줄로 쓴다. 예: "끓다, 끓이다". 이 문장은 문법 시험 문제일 수 있으니 빈칸에 들어갈 형태 · 시제 · 문법 규칙 · 신호어 설명은 절대 쓰지 말고 뜻만 쓴다.',
      messages: [{ role: 'user', content: `낱말: ${String(word).slice(0, 60)}\n문장: ${String(sentence || '').slice(0, 300)}` }],
    });
    if (res.stop_reason === 'refusal') throw new Error('Claude 가 이 요청을 처리하지 않았습니다');
    const t = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
    let o; try { o = JSON.parse(t); } catch (e) { throw new Error('뜻을 읽지 못했습니다'); }
    return String(o.meaning || '').slice(0, 120);
  }
  /* ---------- 다음 학습지 만들기 — 지금 학습지 · 채점 결과 · 분석을 보고 약점 중심의 새 학습지(worksheet)를 만든다 ----------
     결과는 코드로 형식을 검사해 고장 난 문항 · 문법 설명이 든 단어장 항목을 걸러 낸다(docs/worksheet.md 규칙) */
  const GRAMMAR_HINT = /현재완료|과거완료|과거분사|과거형|진행형|동사원형|p\.p|\+ ?-?ing|시제|최상급|비교급|셀 수|상태동사|✕/;
  const NEXT_SCHEMA = {
    type: 'object', additionalProperties: false, required: ['kicker', 'title', 'subtitle', 'minutes', 'note', 'blocks', 'glossary'],
    properties: {
      kicker: { type: 'string' }, title: { type: 'string' }, subtitle: { type: 'string' }, minutes: { type: 'integer' }, note: { type: 'string' },
      blocks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['t'], properties: {
        t: { type: 'string', enum: ['h', 'box', 'table', 'qs', 'pagebreak'] },
        title: { type: 'string' }, small: { type: 'string' }, desc: { type: 'string' }, pb: { type: 'boolean' },
        tone: { type: 'string', enum: ['tip', 'warn', 'note'] }, html: { type: 'string' },
        rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } }, cols: { type: 'array', items: { type: 'integer' } },
        kind: { type: 'string', enum: ['fill', 'mc', 'fix'] }, part: { type: 'string' },
        items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['q', 'exp'], properties: {
          q: { type: 'string' }, hint: { type: 'string' }, answers: { type: 'array', items: { type: 'string' } },
          opts: { type: 'array', items: { type: 'string' } }, ans: { type: 'integer' }, exp: { type: 'string' }, trap: { type: 'string' } } } },
      } } },
      glossary: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['term', 'meaning'], properties: { term: { type: 'string' }, meaning: { type: 'string' } } } },
    },
  };
  const NEXT_SYSTEM = [
    '너는 한국인 성인 학습자(소방관)의 영어 문법 A4 학습지를 만드는 교사다. 지금 학습지와 채점 결과 · 약점 분석을 보고, 약점을 다지는 "다음 학습지" 하나를 만든다.',
    '구성: 핵심 정리 상자 · 표 1~2개(짧게) → 연습 A 빈칸(kind fill, 10~12문항) → 연습 B 4지선다(kind mc, 6문항) → 연습 C 고쳐 쓰기(kind fix, 4문항) → 한 장 정리 상자. 약 25분 분량.',
    '틀린 유형 · 확실하지 않음 표시 문항을 중심으로, 맞힌 유형은 1~2문항만 섞어 복습한다. 교재 문장을 옮기지 말고 같은 수준의 새 문장을 쓴다. 소방 · 일상 상황 문장도 좋다.',
    '형식: fill 은 q 에 빈칸을 ___ (밑줄 세 개)로 한 번 쓰고 hint 에 괄호 속 동사 등을 쓴다. answers 에는 맞는 답을 모두(축약형 · 다른 표현 포함) 쓴다. mc 는 opts 4개 · ans 는 정답 번호(0~3). fix 는 q 에 틀린 문장, answers 에 바른 문장들. 모든 문항에 exp(한국어 풀이 1~2문장)와 가능하면 trap(걸려드는 함정 이름).',
    'h · box · table 의 글은 한국어. 굵게는 <b>만 쓴다. title 에는 번호를 넣지 않는다(예: "조동사로 추측하기 — must · can\'t · might").',
    'glossary: 이 학습지 영어 문장에 나오는 내용어 · 숙어를 모두(아주 흔한 기능어 the · a · I · to 등 제외) term · meaning 으로 쓴다. meaning 은 그 문장에서의 한국어 뜻만. 문법 규칙 · 신호어 설명 · 활용 설명(+ -ing, 현재완료와 함께, 과거분사, 시제 등)은 절대 쓰지 않는다 — 답이 되기 때문. 시제 · 수동 형태 자체(had left 등)는 넣지 않는다.',
  ].join('\n');
  /* 주의: strip 은 소독기가 아님 — 학습지 화면이 rich()(허용 태그만 다시 만듦) · esc 로 그리므로 안전. 이 값을 innerHTML 에 그대로 넣지 말 것 */
  function strip(h) { return String(h == null ? '' : h).replace(/<(?!\/?b>)[^>]*>/gi, ''); } // <b> 만 남김 (rich 로 그리는 q · exp · trap · desc · box · 표 칸)
  function bare(h) { return String(h == null ? '' : h).replace(/<[^>]*>/g, '').trim(); } // 태그 모두 지움 (esc 로 그리는 칸 · 채점에 쓰는 답)
  const cut = (s, n) => Array.from(s).slice(0, n).join(''); // 이모지가 반으로 잘리지 않게
  function checkSheet(w) {
    const out = { kicker: cut(bare(w.kicker), 80), title: cut(bare(w.title), 80), subtitle: cut(bare(w.subtitle), 120), minutes: Math.max(5, Math.min(60, +w.minutes || 25)), note: cut(bare(w.note), 160), blocks: [], glossary: {} };
    let n = 0, dropped = 0;
    for (const b of w.blocks || []) {
      if (b.t === 'qs') {
        const kind = ['fill', 'mc', 'fix'].includes(b.kind) ? b.kind : 'fill';
        const items = (b.items || []).filter(it => {
          if (!it || !it.q || !it.exp) return false;
          if (kind === 'mc') { const o = Array.isArray(it.opts) ? it.opts.map(x => bare(x).toLowerCase()) : []; return o.length === 4 && o.every(Boolean) && new Set(o).size === 4 && Number.isInteger(it.ans) && it.ans >= 0 && it.ans < 4; }
          if (!Array.isArray(it.answers) || !it.answers.map(bare).filter(Boolean).length) return false;
          if (kind === 'fill') return (String(it.q).match(/_{3,}/g) || []).length === 1;
          return true;
        }).map(it => { const o = { q: strip(it.q).replace(/_{3,}/g, '___'), exp: strip(it.exp) }; if (it.hint) o.hint = bare(it.hint); if (it.trap) o.trap = strip(it.trap); if (kind === 'mc') { o.opts = it.opts.map(bare); o.ans = it.ans; } else o.answers = it.answers.map(bare).filter(Boolean); return o; });
        dropped += (b.items || []).length - items.length; n += items.length;
        if (items.length) out.blocks.push({ t: 'qs', kind, title: bare(b.title) || '연습', small: b.small ? bare(b.small) : undefined, desc: b.desc ? strip(b.desc) : undefined, part: b.part ? bare(b.part) : undefined, pb: !!b.pb, items });
      } else if (b.t === 'table') {
        if (Array.isArray(b.rows) && b.rows.length) out.blocks.push({ t: 'table', rows: b.rows.map(r => (r || []).map(strip)), cols: Array.isArray(b.cols) ? b.cols : undefined });
      } else if (b.t === 'box') out.blocks.push({ t: 'box', tone: ['tip', 'warn', 'note'].includes(b.tone) ? b.tone : 'note', title: b.title ? bare(b.title) : undefined, html: strip(b.html) });
      else if (b.t === 'h') out.blocks.push({ t: 'h', title: bare(b.title), small: b.small ? bare(b.small) : undefined, desc: b.desc ? strip(b.desc) : undefined, pb: !!b.pb });
      else if (b.t === 'pagebreak') out.blocks.push({ t: 'pagebreak' });
    }
    let gdrop = 0;
    // 답이 새지 않게: 문법 설명이 든 뜻, 정답과 같은 낱말, 정답 속 여러 낱말 묶음(had left 같은 시제 형태)은 뺌
    const keys = []; for (const b of out.blocks) if (b.t === 'qs') for (const it of b.items) (it.answers || [it.opts[it.ans]]).forEach(a => keys.push(' ' + a.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '));
    for (const g of w.glossary || []) {
      const k = bare(g.term).toLowerCase(), v = bare(g.meaning); if (!k || !v) continue;
      const pad = ' ' + k + ' ', leak = keys.some(a => a.trim() && (a.trim() === k || (k.includes(' ') && (a.includes(pad) || pad.includes(a))))); // 양방향: 답 속 묶음 · 묶음 속 답
      if (GRAMMAR_HINT.test(v) || leak) { gdrop++; continue; }
      out.glossary[k] = cut(v, 80);
    }
    return { sheet: out, count: n, dropped, gdrop };
  }
  async function nextSheet(W, Q, ctx, analysis, onTick) {
    const c = await client();
    const cur = Object.assign({}, W); delete cur.glossary;
    const stream = c.beta.messages.stream({
      model: MODEL, max_tokens: 32000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'high', format: { type: 'json_schema', schema: NEXT_SCHEMA } },
      system: NEXT_SYSTEM,
      messages: [{ role: 'user', content: '지금 학습지:\n' + JSON.stringify(cur) + '\n\n채점 결과:\n' + JSON.stringify(payload(W, Q, ctx).items) + (analysis ? '\n\n약점 분석:\n' + text(analysis, Q) : '') + '\n\n다음 학습지를 만들어 주세요.' }],
    });
    let chars = 0; stream.on('text', (t) => { chars += t.length; if (onTick) onTick(chars); });
    const res = await stream.finalMessage();
    if (res.stop_reason === 'refusal') throw new Error('Claude 가 이 요청을 처리하지 않았습니다');
    if (res.stop_reason === 'max_tokens') throw new Error('학습지가 너무 길어 끊겼습니다. 다시 시도해 주세요');
    let w; try { w = JSON.parse(res.content.filter(b => b.type === 'text').map(b => b.text).join('')); } catch (e) { throw new Error('만든 학습지를 읽지 못했습니다'); }
    const chk = checkSheet(w);
    if (chk.count < 8) throw new Error(`쓸 수 있는 문항이 ${chk.count}개뿐이라 저장하지 않았습니다. 다시 시도해 주세요`);
    const u = res.usage || {};
    chk.cost = ((u.input_tokens || 0) * PRICE.in + (u.output_tokens || 0) * PRICE.out) / 1e6;
    return chk;
  }
  window.WsAI = { hasKey: () => !!getKey(), keyDialog, analyze, define, nextSheet, errText, html, text };
})();
