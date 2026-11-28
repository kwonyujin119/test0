#!/usr/bin/env node
/* 시나리오 검사기 — 커밋 전에 돌린다.
   사용: node sim/command/tools/validate.js [시나리오 이름=karaoke]
   - 화면(app.js)과 같은 검사(core.js validate)를 한다. 오류가 있으면 종료 코드 1.
   - 세 경로(전부 권장 · 전부 위험 · 전부 지연)의 최종 상태 표를 찍는다(판정 없음, 표만). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const DIR = path.resolve(__dirname, '..');
const Core = require(path.join(DIR, 'core.js'));
const name = (process.argv[2] || 'karaoke').replace(/[^a-z0-9_-]/gi, '');
const base = path.join(DIR, 'scenario', name);

/* scene.js · audio.js 를 가짜 window 에서 읽어 사물 종류 · cam · mood 목록을 얻는다 */
const sandbox = { window: {}, console };
for (const f of ['scene.js', 'audio.js']) vm.runInNewContext(fs.readFileSync(path.join(DIR, f), 'utf8'), sandbox, { filename: f });
const known = { types: Object.keys(sandbox.window.SimScene.OBJECTS), cams: Object.keys(sandbox.window.SimScene.CAMS), moods: Object.keys(sandbox.window.SimAudio.MOODS) };

const readJSON = f => {
  try { return JSON.parse(fs.readFileSync(path.join(base, f), 'utf8')); }
  catch (e) { console.error(`✗ ${f}: ${e.message}`); process.exitCode = 1; return null; }
};
const meta = readJSON('00-meta.json');
if (!meta) process.exit(1);
Core.normalize(meta);
const parts = (meta.files || []).map(readJSON);
const res = Core.validate(meta, parts, known);
res.warnings.forEach(w => console.log('주의  ' + w));
res.errors.forEach(e => console.log('오류  ' + e));
console.log(`\n검사: ${name} · 파일 ${parts.length + 1}개 · 오류 ${res.errors.length} · 주의 ${res.warnings.length}`);
if (res.errors.length) { process.exitCode = 1; process.exit(1); }

const stages = parts.flatMap(p => p.stages);
const rows = ['권장', '위험', '지연'].map(pol => [pol, Core.simulate(meta, stages, pol)]);
const keys = Object.keys(meta.state);
const pad = (s, n) => { s = String(s); const w = [...s].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 2 : 1), 0); return s + ' '.repeat(Math.max(0, n - w)); };
console.log('\n세 경로 최종 상태 (판정 없음)');
console.log(pad('경로', 10) + keys.map(k => pad(meta.state[k].label, 14)).join('') + '표지');
rows.forEach(([pol, r]) => console.log(pad('전부 ' + pol, 10) + keys.map(k => pad(r.state[k] + (k === 'rescued' ? '/' + meta.victimsTotal : ''), 14)).join('') + r.flags.join(',')));
