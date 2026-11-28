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
    knockdown: { bpm: 88,  cut: 480, drone: .16, pulse: .4,  siren: 0,   pump: .05 },
    meeting:   { bpm: 72,  cut: 360, drone: .12, pulse: .28, siren: 0,   pump: 0 },
    done:      { bpm: 0,   cut: 900, drone: .0,  pulse: 0,   siren: 0,   pump: 0, resolve: true }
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
    [220, 277.18, 329.63, 440].forEach(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(A.padG); o.start(); });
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
      ramp(A.padG.gain, m.resolve ? .05 : 0, m.resolve ? 4 : 1.2);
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
  window.SimAudio = api;
})();
