/* 현장지휘 롤플레잉 — 소리 (음원 파일 없이 Web Audio 로 합성)
   배경음: 저음 드론 + 심장 박동 같은 저음 펄스. 단계(mood)마다 템포 · 필터 · 세기가 바뀌고 완진(done)은 풀린다.
   환경음: 사이렌(출동 중), 펌프 · 물소리(현장 활동), 무전 잡음(짧게), 타이머 째깍. */
(function () {
  'use strict';
  const MOODS = {
    calm:      { bpm: 0,   cut: 260, drone: .10, pulse: 0,   siren: 0,   pump: 0 },
    dispatch:  { bpm: 84,  cut: 420, drone: .16, pulse: .45, siren: .09, pump: 0 },
    arrive:    { bpm: 100, cut: 560, drone: .20, pulse: .55, siren: .03, pump: 0 },
    active:    { bpm: 116, cut: 760, drone: .24, pulse: .65, siren: 0,   pump: .09 },
    knockdown: { bpm: 80,  cut: 420, drone: .12, pulse: .32, siren: 0,   pump: .05, pad: .035, chord: [220, 261.63, 329.63, 392] },  /* 초진: 긴장이 풀리는 단조 화음 */
    emergency: { bpm: 156, cut: 1400, drone: .32, pulse: .95, siren: .06, pump: .1, alarm: true },
    meeting:   { bpm: 66,  cut: 340, drone: .10, pulse: .22, siren: 0,   pump: 0, pad: .03, chord: [196, 246.94, 293.66, 392] },  /* 상황판단회의: 차분한 정리 */
    done:      { bpm: 0,   cut: 900, drone: .0,  pulse: 0,   siren: 0,   pump: 0, resolve: true, chord: [220, 277.18, 329.63, 440] }  /* 완진: 밝은 장조 마무리 */
  };
  const A = { ctx: null, on: true, vol: .6, mood: 'calm', urgent: false };

  function noiseBuf(ctx, sec) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
    const ctx = A.ctx = new C();
    A.master = ctx.createGain(); A.master.gain.value = A.on ? A.vol : 0; A.master.connect(ctx.destination);
    A.music = ctx.createGain(); A.music.gain.value = .9; A.music.connect(A.master);
    A.fx = ctx.createGain(); A.fx.gain.value = .9; A.fx.connect(A.master);
    A.noise = noiseBuf(ctx, 2);
    /* 드론 */
    A.filt = ctx.createBiquadFilter(); A.filt.type = 'lowpass'; A.filt.frequency.value = 260; A.filt.Q.value = 4;
    A.droneG = ctx.createGain(); A.droneG.gain.value = 0;
    [[55, 'sawtooth'], [55.6, 'sawtooth'], [27.5, 'sine'], [82.4, 'triangle']].forEach(([f, t]) => {
      const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.connect(A.filt); o.start();
    });
    A.filt.connect(A.droneG); A.droneG.connect(A.music);
    /* 풀림(완진) 화음 */
    A.padG = ctx.createGain(); A.padG.gain.value = 0; A.padG.connect(A.music);
    A.padO = [220, 277.18, 329.63, 440].map(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(A.padG); o.start(); return o; });
    /* 사이렌: 두 음을 오가는 사인파 */
    A.siren = ctx.createOscillator(); A.siren.type = 'triangle'; A.siren.frequency.value = 700;
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = .32;
    const lfoG = ctx.createGain(); lfoG.gain.value = 260; lfo.connect(lfoG); lfoG.connect(A.siren.frequency); lfo.start();
    A.sirenG = ctx.createGain(); A.sirenG.gain.value = 0; A.siren.connect(A.sirenG); A.sirenG.connect(A.fx); A.siren.start();
    /* 펌프 · 물소리: 걸러 낸 잡음 */
    const pn = ctx.createBufferSource(); pn.buffer = A.noise; pn.loop = true;
    const pf = ctx.createBiquadFilter(); pf.type = 'bandpass'; pf.frequency.value = 700; pf.Q.value = .6;
    const hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 48;
    const humF = ctx.createBiquadFilter(); humF.type = 'lowpass'; humF.frequency.value = 160;
    const humG = ctx.createGain(); humG.gain.value = .5;
    A.pumpG = ctx.createGain(); A.pumpG.gain.value = 0;
    pn.connect(pf); pf.connect(A.pumpG); hum.connect(humF); humF.connect(humG); humG.connect(A.pumpG); A.pumpG.connect(A.fx);
    pn.start(); hum.start();
    /* 박동 예약 */
    A.next = ctx.currentTime + .1;
    A.timer = setInterval(schedule, 60);
    document.addEventListener('visibilitychange', () => { if (!A.ctx) return; if (document.hidden) A.ctx.suspend(); else if (A.on) A.ctx.resume(); });
    return true;
  }
  function beep(t, f) {
    const ctx = A.ctx, o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'square'; o.frequency.value = f;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.05, t + .01); e.gain.setValueAtTime(.05, t + .12); e.gain.linearRampToValueAtTime(0, t + .16);
    o.connect(e); e.connect(A.music); o.start(t); o.stop(t + .18);
  }
  function thump(t, f0, g) {
    const ctx = A.ctx, o = ctx.createOscillator(), e = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(38, t + .18);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .01); e.gain.exponentialRampToValueAtTime(.001, t + .28);
    o.connect(e); e.connect(A.music); o.start(t); o.stop(t + .3);
  }
  function schedule() {
    const m = MOODS[A.mood]; if (!A.ctx || !m) return;
    const bpm = m.bpm * (A.urgent ? 1.25 : 1); if (!bpm) { A.next = A.ctx.currentTime + .1; return; }
    const beat = 60 / bpm;
    while (A.next < A.ctx.currentTime + .2) {
      thump(A.next, 90, m.pulse * .7); thump(A.next + beat * .28, 70, m.pulse * .45);
      if (m.alarm) { A.ab = (A.ab || 0) + 1; beep(A.next + beat * .5, A.ab % 2 ? 1180 : 880); } /* 긴급: 두 음 경보 */
      A.next += beat;
    }
  }
  function ramp(p, v, s) { const t = A.ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + (s || 1.5)); }

  const api = {
    MOODS,
    start() { if (!A.ctx && !build()) return false; if (A.on) A.ctx.resume(); api.setMood(A.mood); return true; },
    setMood(name) {
      A.mood = name; if (!A.ctx) return; const m = MOODS[name] || MOODS.calm;
      clearTimeout(A.fadeT); ramp(A.music.gain, .9, .5);
      ramp(A.filt.frequency, m.cut, 2); ramp(A.droneG.gain, m.drone, 2.5);
      ramp(A.sirenG.gain, m.siren, 1.5); ramp(A.pumpG.gain, m.pump, 2);
      ramp(A.padG.gain, m.resolve ? .05 : (m.pad || 0), m.resolve ? 4 : 2.5);
      if (m.chord && A.padO) A.padO.forEach((o, i) => ramp(o.frequency, m.chord[i], 2));
    },
    urgent(on) { A.urgent = !!on; },
    radio() { /* 무전 잡음 0.25초 + 딸깍 */
      if (!A.ctx || !A.on) return; const ctx = A.ctx, t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = A.noise;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.setValueAtTime(.0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.linearRampToValueAtTime(.0, t + .28);
      s.connect(f); f.connect(g); g.connect(A.fx); s.start(t, Math.random()); s.stop(t + .3);
      api.click(t + .3);
    },
    click(at) {
      if (!A.ctx || !A.on) return; const ctx = A.ctx, t = at || ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1400;
      g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
      o.connect(g); g.connect(A.fx); o.start(t); o.stop(t + .06);
    },
    tick() {
      if (!A.ctx || !A.on) return; const ctx = A.ctx, t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 1900;
      g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .07);
      o.connect(g); g.connect(A.fx); o.start(t); o.stop(t + .08);
    },
    /* 배경음만 몇 초 뒤 서서히 끔(강평 화면) */
    fadeOut(after, sec) {
      if (!A.ctx) return; clearTimeout(A.fadeT);
      A.fadeT = setTimeout(() => ramp(A.music.gain, 0, sec || 4), (after || 0) * 1000);
    },
    /* 끄면 AudioContext 를 멈추고, 켜면 다시 돌린다 */
    setOn(on) {
      A.on = !!on; if (!A.ctx) return;
      if (A.on) { A.ctx.resume(); ramp(A.master.gain, A.vol, .2); }
      else { ramp(A.master.gain, 0, .15); setTimeout(() => { if (!A.on && A.ctx) A.ctx.suspend(); }, 200); }
    },
    setVolume(v) { A.vol = Math.max(0, Math.min(1, v)); if (A.ctx && A.on) ramp(A.master.gain, A.vol, .1); },
    get on() { return A.on; }, get vol() { return A.vol; },
    get running() { return !!A.ctx && A.ctx.state === 'running'; },
    get state() { return A.ctx ? A.ctx.state : 'none'; },
    get musicGain() { return A.music ? A.music.gain.value : null; },
    get gain() { return A.master ? A.master.gain.value : null; }
  };
  /* 폭발음: 직접 합성(저작권 없음). 저음 쿵 + 터지는 잡음 + 잔해 · 울림 꼬리, 잠깐 다른 소리를 눌러 줌(덕킹) */
  /* 폭발음: 직접 합성(저작권 없음). 아주 크게 — 1차 폭발 + 0.35초 뒤 2차, 땅울림, 잔해, 귀울림. 다른 소리를 4초 눌러 줌 */
  api.explosion = function () {
    if (!A.ctx || !A.on) return;
    const c = A.ctx, t0 = c.currentTime;
    const out = c.createGain(); out.gain.value = 3.2; /* 음량 설정과 상관없이 크게(제한기로 찢어지지 않게) */
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .25;
    out.connect(lim); lim.connect(c.destination);
    const boom = (t, k) => {
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.6);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(1.6 * k, t + .008); og.gain.exponentialRampToValueAtTime(.001, t + 2.6); o.connect(og); og.connect(out); o.start(t); o.stop(t + 2.7);
      const n = c.createBufferSource(); n.buffer = A.noise; n.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(7000, t); lp.frequency.exponentialRampToValueAtTime(140, t + 3.5);
      const ng = c.createGain(); ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(1.3 * k, t + .006); ng.gain.exponentialRampToValueAtTime(.4 * k, t + .4); ng.gain.exponentialRampToValueAtTime(.001, t + 4);
      n.connect(lp); lp.connect(ng); ng.connect(out); n.start(t); n.stop(t + 4.1);
    };
    boom(t0, 1); boom(t0 + .35, .7);
    // 땅울림: 40Hz 길게
    const r = c.createOscillator(), rg = c.createGain(); r.type = 'sine'; r.frequency.value = 40;
    rg.gain.setValueAtTime(0, t0); rg.gain.linearRampToValueAtTime(.9, t0 + .1); rg.gain.exponentialRampToValueAtTime(.001, t0 + 5); r.connect(rg); rg.connect(out); r.start(t0); r.stop(t0 + 5.1);
    // 잔해 · 유리
    for (let i = 0; i < 24; i++) {
      const s = c.createBufferSource(); s.buffer = A.noise; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 6000; bp.Q.value = 3;
      const g = c.createGain(), at = t0 + .3 + Math.random() * 2.2; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.5 * Math.random() + .15, at + .004); g.gain.exponentialRampToValueAtTime(.001, at + .08 + Math.random() * .15);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(at, Math.random()); s.stop(at + .3);
    }
    // 귀울림(이명): 3.8kHz 사인이 천천히 사라짐
    const ti = c.createOscillator(), tg = c.createGain(); ti.type = 'sine'; ti.frequency.value = 3800;
    tg.gain.setValueAtTime(0, t0 + .2); tg.gain.linearRampToValueAtTime(.035, t0 + .5); tg.gain.exponentialRampToValueAtTime(.0005, t0 + 5.5); ti.connect(tg); tg.connect(c.destination); ti.start(t0 + .2); ti.stop(t0 + 5.6);
    // 덕킹: 다른 소리를 4초 동안 거의 끔
    [A.music, A.fx].forEach(g => { if (!g) return; const v = g.gain.value; g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(v * .05, t0 + .02); g.gain.linearRampToValueAtTime(v, t0 + 4.2); });
  };
  window.SimAudio = api;
})();
