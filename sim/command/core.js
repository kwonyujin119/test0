/* 현장지휘 롤플레잉 — 공용 핵심(브라우저 · Node 함께 씀)
   - normalize: meta 정리(rescued 최댓값 = victimsTotal 에서 파생)
   - ok / apply: 조건 판정 · 효과 적용 (엔진과 검증기가 같은 규칙을 쓴다)
   - validate: 시나리오 데이터 검사 → { errors:[], warnings:[] }
   - simulate: 정책(권장 · 위험 · 지연)대로 끝까지 돌린 최종 상태 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.SimCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const GRADES = ['권장', '허용', '위험'];
  const list = v => v == null ? [] : [].concat(v);

  function normalize(meta) {
    const s = meta.state || {};
    if (s.rescued && typeof meta.victimsTotal === 'number' && s.rescued.max == null) s.rescued.max = meta.victimsTotal;
    return meta;
  }
  /* 조건: flag(문자열 또는 배열) 모두 켜짐 · notFlag(문자열 또는 배열) 모두 꺼짐 */
  function ok(o, flags) {
    if (!o) return true;
    return list(o.flag).every(f => flags.has(f)) && list(o.notFlag).every(f => !flags.has(f));
  }
  function apply(st, flags, e, meta) {
    if (!e) return;
    for (const [k, v] of Object.entries(e)) {
      if (k === 'flag') { list(v).forEach(f => f && flags.add(f)); continue; }
      const key = k === 'rescue' ? 'rescued' : k, d = meta.state[key];
      if (!d || typeof v !== 'number') continue;
      st[key] = Math.max(d.min, Math.min(d.max, st[key] + v));
    }
  }
  function initState(meta) { const st = {}; for (const [k, d] of Object.entries(meta.state)) st[k] = d.start; return st; }

  /* ---------- 검사 ---------- */
  function validate(meta, parts, known) {
    const E = [], W = [];
    const err = (w, m) => E.push(w + ': ' + m), warn = (w, m) => W.push(w + ': ' + m);
    known = known || {};
    const types = known.types ? new Set(known.types) : null, cams = known.cams ? new Set(known.cams) : null, moods = known.moods ? new Set(known.moods) : null;
    if (!meta || typeof meta !== 'object') { err('00-meta', '읽을 수 없음'); return { errors: E, warnings: W }; }
    if (!Array.isArray(meta.files) || !meta.files.length) err('00-meta', 'files 목록이 없음');
    if (typeof meta.victimsTotal !== 'number') err('00-meta', 'victimsTotal 이 숫자가 아님');
    const S = meta.state || {};
    ['min', 'fire', 'danger', 'risk', 'rescued'].forEach(k => { if (!S[k]) err('00-meta', `state.${k} 정의 없음`); });
    for (const [k, d] of Object.entries(S)) {
      ['min', 'max', 'start'].forEach(f => { if (typeof d[f] !== 'number') err('00-meta', `state.${k}.${f} 가 숫자가 아님`); });
    }
    if (S.rescued && S.rescued.max !== meta.victimsTotal) err('00-meta', `state.rescued.max(${S.rescued.max}) ≠ victimsTotal(${meta.victimsTotal}) — max 는 빼고 victimsTotal 에서 파생하세요`);
    const objs = meta.objects || {};
    for (const [id, o] of Object.entries(objs)) if (types && !types.has(o.type)) err('00-meta', `objects.${id}: 없는 사물 종류 "${o.type}"`);
    const effKeys = new Set(Object.keys(S).filter(k => k !== 'rescued').concat(['rescue', 'flag']));

    const flagFmt = (w, o, f) => {
      if (o[f] == null) return [];
      const v = list(o[f]);
      if (!v.length || v.some(x => typeof x !== 'string' || !x)) { err(w, `${f} 는 이름(문자열) 또는 이름 배열이어야 함`); return []; }
      return v;
    };
    const checkEffect = (w, e) => {
      if (e == null) return [];
      if (typeof e !== 'object' || Array.isArray(e)) { err(w, 'effect 가 객체가 아님'); return []; }
      const sets = [];
      for (const [k, v] of Object.entries(e)) {
        if (!effKeys.has(k)) { err(w, `effect 에 모르는 키 "${k}" (쓸 수 있는 키: ${[...effKeys].join(', ')})`); continue; }
        if (k === 'flag') sets.push(...flagFmt(w, e, 'flag'));
        else if (typeof v !== 'number' || !isFinite(v)) err(w, `effect.${k} 가 숫자가 아님`);
      }
      return sets;
    };
    const stageIds = new Set(), pointIds = new Set();
    const knownFlags = new Set();
    parts.forEach((p, fi) => {
      const fname = (meta.files || [])[fi] || ('파일 ' + fi);
      if (!p || !Array.isArray(p.stages) || !p.stages.length) { err(fname, 'stages 가 없음'); return; }
      const c = p.contract || {};
      const declaredSets = new Set(list(c.sets)), mayRead = new Set(list((c.requires || {}).flagsMayRead));
      const prevFiles = new Set(knownFlags);
      const setHere = new Set();
      const read = (w, o) => {
        ['flag', 'notFlag'].forEach(f => flagFmt(w, o, f).forEach(x => {
          if (!knownFlags.has(x)) err(w, `읽는 표지 "${x}" 를 앞에서 만든 곳이 없음`);
          else if (prevFiles.has(x) && !setHere.has(x) && !mayRead.has(x)) warn(w, `앞 파일 표지 "${x}" 를 읽지만 contract.requires.flagsMayRead 에 없음`);
        }));
      };
      const sets = (w, arr) => arr.forEach(x => {
        knownFlags.add(x); setHere.add(x);
        if (!declaredSets.has(x)) err(w, `표지 "${x}" 를 켜지만 contract.sets 에 없음`);
      });
      const showIds = (w, arr) => list(arr).forEach(id => { if (!objs[id]) err(w, `없는 사물 "${id}"`); });
      p.stages.forEach(s => {
        const ws = `${fname} › ${s.id || '(id 없음)'}`;
        if (!s.id) err(ws, '단계 id 없음'); else if (stageIds.has(s.id)) err(ws, `단계 id "${s.id}" 중복`); else stageIds.add(s.id);
        if (!s.name) err(ws, 'name 없음');
        if (s.role != null && !['선착대', '지휘대'].includes(s.role)) err(ws, `role "${s.role}" — 선착대 · 지휘대 중 하나`);
        if (s.card != null && (!s.card.title || !Array.isArray(s.card.lines) || !s.card.lines.length)) err(ws, 'card 는 title 과 lines(문장 배열)가 필요');
        if (moods && !moods.has(s.mood)) err(ws, `없는 mood "${s.mood}"`);
        const sc = s.scene || {};
        if (cams && !cams.has(sc.cam)) err(ws, `없는 cam "${sc.cam}"`);
        showIds(ws + ' scene.show', sc.show);
        list(sc.if).forEach(x => { read(ws + ' scene.if', x); showIds(ws + ' scene.if', x.show); });
        list(s.enter).forEach(x => { read(ws + ' enter', x); sets(ws + ' enter', checkEffect(ws + ' enter', x.effect)); });
        list(s.intro).forEach(x => { read(ws + ' intro', x); if (!x.text) err(ws + ' intro', 'text 없음'); });
        if (!Array.isArray(s.points) || !s.points.length) { err(ws, 'points 가 없음'); return; }
        s.points.forEach(pt => {
          const wp = `${fname} › ${pt.id || '(id 없음)'}`;
          if (!pt.id) err(wp, 'id 없음'); else if (pointIds.has(pt.id)) err(wp, `판단 포인트 id "${pt.id}" 중복(파일 간 포함)`); else pointIds.add(pt.id);
          if (!pt.title || !pt.text) err(wp, 'title · text 필요');
          if (pt.timeout != null && (typeof pt.timeout !== 'number' || pt.timeout < 5)) err(wp, 'timeout 은 5 이상 숫자');
          read(wp + ' when', pt.when || {});
          list(pt.variants).forEach(v => read(wp + ' variants', v));
          if (pt.scene) { if (pt.scene.focus && !objs[pt.scene.focus]) err(wp, `scene.focus: 없는 사물 "${pt.scene.focus}"`); showIds(wp + ' scene.show', pt.scene.show); }
          if (pt.info) {
            if (typeof pt.info.cost !== 'number') err(wp, 'info.cost 가 숫자가 아님');
            if (!pt.info.label || !pt.info.reveal) err(wp, 'info.label · info.reveal 필요');
            if (pt.info.min != null && typeof pt.info.min !== 'number') err(wp, 'info.min 이 숫자가 아님');
            if (pt.info.flag != null) { if (typeof pt.info.flag !== 'string') err(wp, 'info.flag 는 문자열'); else sets(wp + ' info', [pt.info.flag]); }
          }
          sets(wp + ' timeoutEffect', checkEffect(wp + ' timeoutEffect', pt.timeoutEffect));
          if (!Array.isArray(pt.choices) || !pt.choices.length) { err(wp, 'choices 가 없음'); return; }
          const cids = new Set();
          const later = [];
          pt.choices.forEach(ch => {
            const wc = `${wp} › ${ch.id || '?'}`;
            if (!ch.id) err(wc, '선택지 id 없음'); else if (cids.has(ch.id)) err(wc, `선택지 id "${ch.id}" 중복`); else cids.add(ch.id);
            if (!ch.label) err(wc, 'label 없음');
            if (!GRADES.includes(ch.grade)) err(wc, `grade "${ch.grade}" — 권장 · 허용 · 위험 중 하나`);
            if (!ch.why) warn(wc, 'why 없음'); if (!ch.basis) warn(wc, 'basis 없음(확인 전이면 "교관 검수 필요")');
            later.push(...checkEffect(wc, ch.effect));
            list(ch.resultIf).forEach(r => { read(wc + ' resultIf', r); later.push(...checkEffect(wc + ' resultIf', r.effect)); });
          });
          sets(wp, later);
          /* 정답 단서: 권장 보기가 혼자 가장 길거나, 길이 차이가 1.5배를 넘으면 경고 */
          const lens = pt.choices.map(c => [...String(c.label || '')].length), rec = pt.choices.find(c => c.grade === '권장');
          if (rec) { const rl = [...rec.label].length, mx = Math.max(...lens); if (rl === mx && lens.filter(x => x === mx).length === 1) warn(wp, `권장 보기가 가장 긴 문장(${rl}자) — 정답 단서가 됨`); }
          if (Math.max(...lens) > Math.min(...lens) * 1.5) warn(wp, `보기 길이 차이가 큼(${Math.min(...lens)}~${Math.max(...lens)}자)`);
        });
      });
    });
    return { errors: E, warnings: W };
  }

  /* ---------- 경로 모의 실행 ---------- */
  const RANK = { 권장: 0, 허용: 1, 위험: 2 };
  function simulate(meta, stages, policy) {
    const st = initState(meta), flags = new Set(), path = [];
    for (const s of stages) {
      list(s.enter).forEach(x => { if (ok(x, flags)) apply(st, flags, x.effect, meta); });
      for (const p of s.points) {
        if (!ok(p.when, flags)) continue;
        if (policy === '지연') { apply(st, flags, p.timeoutEffect, meta); path.push(p.id + ':지연'); }
        else {
          const want = policy === '권장' ? (a, b) => RANK[a.grade] - RANK[b.grade] : (a, b) => RANK[b.grade] - RANK[a.grade];
          if (policy === '권장' && p.info) { const e = { min: p.info.min || 0 }; if (p.info.flag) e.flag = p.info.flag; apply(st, flags, e, meta); } /* 권장 경로는 관계자 정보 확인도 한다 */
          const c = p.choices.slice().sort(want)[0];
          apply(st, flags, c.effect, meta);
          const ri = list(c.resultIf).find(r => ok(r, flags)); if (ri) apply(st, flags, ri.effect, meta);
          path.push(p.id + ':' + c.id);
        }
        apply(st, flags, { min: 1 }, meta);
      }
    }
    return { state: st, flags: [...flags], path };
  }
  return { normalize, ok, apply, initState, validate, simulate, GRADES };
});
