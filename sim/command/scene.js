/* 현장지휘 롤플레잉 — 단순 3D 장면 (Three.js r160, 전역 THREE)
   ■ 사물 등록표(OBJECTS): id → 만드는 함수 (THREE, opts, env) => THREE.Object3D
     - 디자인 작업은 이 표의 함수만 바꿔 끼우면 된다. 시나리오 파일은 id 로만 부른다.
     - 함수가 돌려준 물체의 userData.tick(dt, env) 가 있으면 매 프레임 불린다.
       env = { t: 경과초, fire: 0~1(화재 확대도), reduced: 움직임 줄임, maxParticles }
   ■ 사물 배치(instance)는 00-meta.json 의 objects { 이름: { type, at:[x,y,z], rot:도, opts } }.
   ■ 카메라 프리셋(CAMS): drive · arrive · close · knockdown · meeting · done
     판단 포인트의 scene.focus 가 있으면 그 사물 쪽을 바라본다. */
(function () {
  'use strict';
  const T = () => window.THREE;
  const deg = d => d * Math.PI / 180;

  /* ---------- 작은 도우미 ---------- */
  function box(w, h, d, color, emissive) {
    const THREE = T();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color, emissive: emissive || 0x000000 }));
    return m;
  }
  function canvasTex(w, h, draw) {
    const THREE = T();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function spriteTex() {
    return canvasTex(64, 64, (g, w, h) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
  }

  /* ---------- 사물 등록표 ---------- */
  const OBJECTS = {
    /* 도로 · 보도 · 차선 (도로는 z 축 방향, 건물은 도로 왼쪽 x<0) */
    road() {
      const THREE = T(), g = new THREE.Group();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x10141c }));
      ground.rotation.x = -Math.PI / 2; g.add(ground);
      const road = new THREE.Mesh(new THREE.PlaneGeometry(12, 400), new THREE.MeshLambertMaterial({ color: 0x1b2029 }));
      road.rotation.x = -Math.PI / 2; road.position.set(0, .01, 0); g.add(road);
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x8a8f99 });
      for (let z = -190; z < 200; z += 8) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(.25, 3.5), lineMat);
        l.rotation.x = -Math.PI / 2; l.position.set(0, .02, z); g.add(l);
      }
      [-7, 7].forEach(x => { const s = box(2, .25, 400, 0x262b35); s.position.set(x, .12, 0); g.add(s); });
      /* 가로등 */
      for (let z = -120; z <= 160; z += 28) {
        const p = box(.18, 6, .18, 0x2c3340); p.position.set(7.3, 3, z); g.add(p);
        const h = box(.9, .2, .5, 0xffe2b0, 0x8a6a30); h.position.set(6.9, 6, z); g.add(h);
      }
      return g;
    },

    /* 이웃 건물들 */
    neighbors() {
      const THREE = T(), g = new THREE.Group();
      const tex = canvasTex(64, 128, (c, w, h) => {
        c.fillStyle = '#151a24'; c.fillRect(0, 0, w, h);
        for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 14) {
          c.fillStyle = Math.random() < .28 ? '#c9a86a' : '#232a37'; c.fillRect(x, y, 8, 9);
        }
      });
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      const spots = [[-14, -22, 18], [-14, 24, 12], [-14, -44, 22], [-14, 46, 15], [-14, 70, 26], [-14, -70, 14], [-14, 96, 18], [-14, 122, 13],
        /* 길 건너편: 카메라 시선을 막지 않게 장면 가운데(z -30~50)는 비움 */
        [22, -40, 16], [22, -64, 20], [22, 62, 24], [22, 86, 12], [22, 110, 19], [22, 136, 22]];
      spots.forEach(([x, z, h]) => {
        const t = tex.clone(); t.needsUpdate = true; t.repeat.set(2, h / 8);
        const m = new THREE.Mesh(new THREE.BoxGeometry(12, h, 12), new THREE.MeshLambertMaterial({ map: t, color: 0x9aa3b5, emissive: 0x0b0e14 }));
        m.position.set(x, h / 2, z); g.add(m);
      });
      return g;
    },

    /* 5층 상가 건물: 정면은 +x 쪽(도로 쪽). opts.fireFloor 층 창이 불빛 */
    building(THREE_, opts) {
      const THREE = T(), g = new THREE.Group();
      const floors = opts.floors || 5, fh = 3.2, W = 16, D = 12, fireFloor = opts.fireFloor || 3;
      const body = box(D, floors * fh, W, 0x3a4150); body.position.y = floors * fh / 2; g.add(body);
      const fireWins = [];
      for (let f = 0; f < floors; f++) {
        const band = box(.12, .25, W + .1, 0x596273); band.position.set(D / 2 + .02, f * fh, 0); g.add(band);
        for (let i = 0; i < 5; i++) {
          const isFire = f === fireFloor - 1;
          const lit = !isFire && Math.random() < .4;
          const mat = new THREE.MeshBasicMaterial({ color: isFire ? 0xff7a2a : (lit ? 0xd6c08e : 0x1a2130) });
          const w = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.6), mat);
          w.rotation.y = Math.PI / 2; w.position.set(D / 2 + .03, f * fh + 1.7, -6 + i * 3); g.add(w);
          if (isFire) fireWins.push(mat);
        }
      }
      /* 1층 상가 출입구 · 차양 */
      const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color: 0x0c0f15 }));
      door.rotation.y = Math.PI / 2; door.position.set(D / 2 + .04, 1.2, 4.5); g.add(door);
      const awning = box(1.4, .15, 14, 0x7a2b22); awning.position.set(D / 2 + .7, 2.9, 0); g.add(awning);
      /* 세로 간판 */
      const sign = canvasTex(96, 384, (c, w, h) => {
        c.fillStyle = '#1a0f2a'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ff5fb0'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10);
        c.fillStyle = '#ffd0ec'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center';
        [...(opts.sign || '노래연습장')].forEach((ch, i) => c.fillText(ch, w / 2, 70 + i * 66));
      });
      const sg = new THREE.Mesh(new THREE.BoxGeometry(.4, 7, 1.6), [
        new THREE.MeshBasicMaterial({ map: sign }), new THREE.MeshBasicMaterial({ color: 0x1a0f2a }),
        new THREE.MeshBasicMaterial({ color: 0x1a0f2a }), new THREE.MeshBasicMaterial({ color: 0x1a0f2a }),
        new THREE.MeshBasicMaterial({ map: sign }), new THREE.MeshBasicMaterial({ map: sign })]);
      sg.position.set(D / 2 + .9, 8.6, 7.4); g.add(sg);
      const roof = box(D + .4, .5, W + .4, 0x2b313c); roof.position.y = floors * fh + .25; g.add(roof);
      const base = new THREE.Color(0xff7a2a), dark = new THREE.Color(0x3a1a0e);
      g.userData.tick = (dt, env) => {
        const k = Math.max(0, Math.min(1, env.fire * 1.3 + (env.reduced ? 0 : Math.sin(env.t * 9) * .06 + Math.sin(env.t * 23) * .04)));
        fireWins.forEach(m => m.color.copy(dark).lerp(base, k));
      };
      g.userData.focus = new (T().Vector3)(D / 2, (fireFloor - 1) * fh + 1.7, 0);
      return g;
    },

    /* 소방차(펌프차): 앞이 -z. 경광등 깜박임 */
    engine() {
      const THREE = T(), g = new THREE.Group();
      const body = box(2.5, 2.4, 6, 0xc81e1e); body.position.set(0, 1.7, .6); g.add(body);
      const cab = box(2.5, 2, 2, 0xd82626); cab.position.set(0, 1.5, -3.3); g.add(cab);
      const glass = box(2.3, .9, .05, 0x8fb4d8, 0x203040); glass.position.set(0, 2, -4.32); g.add(glass);
      const stripe = box(2.56, .25, 8, 0xf2f2f2); stripe.position.set(0, 1.2, -.4); g.add(stripe);
      const ladder = box(.9, .25, 6.5, 0xb8bec8); ladder.position.set(0, 3.05, .4); g.add(ladder);
      const wheelGeo = new THREE.CylinderGeometry(.55, .55, .4, 14), wm = new THREE.MeshLambertMaterial({ color: 0x111111 });
      [[-1.25, -3.1], [1.25, -3.1], [-1.25, 2], [1.25, 2]].forEach(([x, z]) => {
        const w = new THREE.Mesh(wheelGeo, wm); w.rotation.z = Math.PI / 2; w.position.set(x, .55, z); g.add(w);
      });
      const red = new THREE.MeshBasicMaterial({ color: 0xff2020 }), blue = new THREE.MeshBasicMaterial({ color: 0x2050ff });
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(.8, .25, .4), red); l1.position.set(-.55, 2.65, -3.3); g.add(l1);
      const l2 = new THREE.Mesh(new THREE.BoxGeometry(.8, .25, .4), blue); l2.position.set(.55, 2.65, -3.3); g.add(l2);
      const beacon = new THREE.PointLight(0xff3030, 6, 18, 1.2); beacon.position.set(0, 3.4, -3.3); g.add(beacon);
      g.userData.tick = (dt, env) => {
        const on = env.reduced ? true : Math.floor(env.t * 4) % 2 === 0;
        red.color.setHex(on ? 0xff3030 : 0x401010); blue.color.setHex(on ? 0x101840 : 0x3060ff);
        beacon.color.setHex(on ? 0xff3030 : 0x3060ff);
      };
      return g;
    },

    /* 소방관: 단순 캡슐 자리표시(몸 · 헬멧 · 공기호흡기) */
    firefighter() {
      const THREE = T(), g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.32, .9, 4, 8), new THREE.MeshLambertMaterial({ color: 0x2d2a22 }));
      body.position.y = .8; g.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .1, 10), new THREE.MeshBasicMaterial({ color: 0xd8ff5a }));
      band.position.y = .6; g.add(band);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf2c200 }));
      helmet.position.y = 1.62; g.add(helmet);
      const tank = box(.32, .55, .2, 0x9aa0a8); tank.position.set(0, 1, .3); g.add(tank);
      const y0 = Math.random() * 6;
      g.userData.tick = (dt, env) => { if (!env.reduced) body.rotation.z = Math.sin(env.t * 2 + y0) * .03; };
      return g;
    },

    /* 소화전 */
    hydrant() {
      const THREE = T(), g = new THREE.Group();
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .9, 10), new THREE.MeshLambertMaterial({ color: 0xd4282a }));
      p.position.y = .45; g.add(p);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 6), new THREE.MeshLambertMaterial({ color: 0xd4282a }));
      cap.position.y = .92; g.add(cap);
      return g;
    },

    /* 벽에 기댄 사다리 */
    ladder() {
      const THREE = T(), g = new THREE.Group(), m = 0xc9ced6;
      const L = 10;
      const s1 = box(.1, L, .1, m); s1.position.set(0, L / 2, -.4); g.add(s1);
      const s2 = box(.1, L, .1, m); s2.position.set(0, L / 2, .4); g.add(s2);
      for (let y = .4; y < L; y += .6) { const r = box(.08, .08, .8, m); r.position.set(0, y, 0); g.add(r); }
      g.rotation.z = deg(-12);
      return g;
    },

    /* 연기: Points 하나 + 투명 스프라이트. 세기 = env.fire */
    smoke(THREE_, opts, env) {
      const THREE = T();
      const N = env.maxParticles;
      const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
      const mat = new THREE.PointsMaterial({ size: 3.2, map: spriteTex(), transparent: true, depthWrite: false, vertexColors: true, sizeAttenuation: true });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
      const reset = i => {
        pos[i * 3] = .2 + Math.random() * .6; pos[i * 3 + 1] = Math.random() * 1.2 - .4; pos[i * 3 + 2] = (Math.random() - .5) * 14;
        vel[i * 3] = .4 + Math.random() * .9; vel[i * 3 + 1] = 1.2 + Math.random() * 1.6; vel[i * 3 + 2] = (Math.random() - .5) * .6;
        life[i] = 0; max[i] = 5 + Math.random() * 6;
      };
      for (let i = 0; i < N; i++) { reset(i); life[i] = Math.random() * max[i]; }
      pts.userData.tick = (dt, env) => {
        const active = Math.round(N * Math.max(.06, Math.min(1, env.fire)) * (env.reduced ? .35 : 1));
        geo.setDrawRange(0, active);
        const s = env.reduced ? .35 : 1;
        for (let i = 0; i < active; i++) {
          life[i] += dt * s;
          if (life[i] > max[i]) reset(i);
          const k = life[i] / max[i];
          pos[i * 3] += vel[i * 3] * dt * s * (1 - k * .6);
          pos[i * 3 + 1] += vel[i * 3 + 1] * dt * s;
          pos[i * 3 + 2] += (vel[i * 3 + 2] + Math.sin(env.t * .3 + i) * .15) * dt * s;
          const c = .16 + k * .22; col[i * 4] = c; col[i * 4 + 1] = c; col[i * 4 + 2] = c * 1.05;
          col[i * 4 + 3] = Math.min(1, k * 6) * (1 - k) * .55;
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      };
      return pts;
    },

    /* 불빛: 깜박이는 주황 점광원 */
    fire() {
      const THREE = T(), g = new THREE.Group();
      const l = new THREE.PointLight(0xff7a2a, 0, 40, 1.1); l.position.set(2.5, 0, 0); g.add(l);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: .0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.rotation.y = Math.PI / 2; glow.position.set(.1, 0, 0); g.add(glow);
      g.userData.tick = (dt, env) => {
        const f = env.reduced ? 1 : 1 + Math.sin(env.t * 11) * .12 + Math.sin(env.t * 27) * .08;
        l.intensity = env.fire * 40 * f; glow.material.opacity = env.fire * .35 * f;
      };
      return g;
    }
  };

  /* ---------- 카메라 프리셋 ---------- */
  const CAMS = {
    drive: null, /* engine1 을 따라감 */
    arrive: { pos: [20, 7, 26], look: [-4, 7, -7] },
    close: { pos: [4, 12, 9], look: [-9, 9, 0] },
    knockdown: { pos: [14, 8, 18], look: [-4, 7, -6] },
    meeting: { pos: [28, 22, 34], look: [-6, 4, 2] },
    done: { pos: [22, 6, 24], look: [-4, 6, -7] }
  };

  /* ---------- 장면 관리 ---------- */
  const S = { ok: false };
  function init(canvas, meta, o) {
    const THREE = T(); if (!THREE) return false;
    try {
      const mobile = Math.min(innerWidth, innerHeight) < 600;
      S.reduced = !!o.reduced;
      S.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'low-power' });
      S.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      S.scene = new THREE.Scene();
      S.scene.background = new THREE.Color(0x090c14);
      S.scene.fog = new THREE.Fog(0x090c14, 40, 170);
      S.camera = new THREE.PerspectiveCamera(55, 1, .1, 400);
      S.hemi = new THREE.HemisphereLight(0x4a5a80, 0x0a0c10, 1.1); S.scene.add(S.hemi);
      S.moon = new THREE.DirectionalLight(0x8ea4d8, .5); S.moon.position.set(30, 50, 20); S.scene.add(S.moon);
      S.env = { t: 0, fire: .3, reduced: S.reduced, maxParticles: mobile ? 1000 : 1500 };
      S.items = {};
      for (const [id, d] of Object.entries(meta.objects || {})) {
        const make = OBJECTS[d.type]; if (!make) { console.warn('사물 없음:', d.type); continue; }
        const obj = make(THREE, d.opts || {}, S.env);
        if (d.at) obj.position.set(d.at[0], d.at[1], d.at[2]);
        if (d.rot) obj.rotation.y = deg(d.rot);
        obj.visible = false; S.scene.add(obj); S.items[id] = obj;
      }
      S.cur = { pos: new THREE.Vector3(20, 7, 26), look: new THREE.Vector3(-10, 7, 0) };
      S.tgt = { pos: S.cur.pos.clone(), look: S.cur.look.clone() };
      S.cam = 'arrive'; S.clock = new THREE.Clock(); S.ok = true; S.on = true; S.driveZ = 120;
      resize(); addEventListener('resize', resize);
      loop();
      return true;
    } catch (e) { console.warn('3D 시작 실패', e); S.ok = false; return false; }
  }
  function resize() {
    if (!S.ok) return;
    const w = S.renderer.domElement.clientWidth || innerWidth, h = S.renderer.domElement.clientHeight || innerHeight;
    S.renderer.setSize(w, h, false); S.camera.aspect = w / h;
    S.camera.fov = w / h < .8 ? 68 : 55; S.camera.updateProjectionMatrix();
    if (S.tgt) aim(false);
  }
  function setView(v) {
    if (!S.ok) return;
    const show = new Set(v.show || []);
    if (v.show) for (const [id, o] of Object.entries(S.items)) o.visible = show.has(id);
    if (v.cam) S.cam = v.cam;
    S.focus = v.focus || null;
    const engine = S.items.engine1;
    if (engine && S.cam === 'drive') { S.driveZ = 120; engine.position.set(2.8, 0, S.driveZ); }
    else if (engine && engine.userData.home) engine.position.copy(engine.userData.home);
    aim(true);
  }
  function aim(jump) {
    const THREE = T(); const p = CAMS[S.cam];
    if (p) {
      S.tgt.pos.set(...p.pos); S.tgt.look.set(...p.look);
      if (S.focus && S.items[S.focus]) {
        const o = S.items[S.focus], f = new THREE.Vector3();
        if (o.userData.focus) f.copy(o.userData.focus).add(o.position); else { o.getWorldPosition(f); f.y += 1.4; }
        S.tgt.look.lerp(f, .45);
      }
      /* 세로 화면: 좁은 화면 가운데에 건물을 두고, 아래 카드에 가리지 않게 화면 위쪽으로 올린다 */
      if (S.camera.aspect < .8) {
        const b = S.items.building;
        if (b && b.userData.focus) S.tgt.look.lerp(b.userData.focus.clone().add(b.position), .7);
        const back = S.tgt.pos.clone().sub(S.tgt.look).normalize().multiplyScalar(10);
        S.tgt.pos.add(back); S.tgt.look.y -= 9;
      }
    }
    if (jump && S.reduced) { S.cur.pos.copy(S.tgt.pos); S.cur.look.copy(S.tgt.look); }
  }
  function setFire(k) { if (S.env) S.env.fire = Math.max(0, Math.min(1, k)); }
  function setMood(m) { /* 완진: 새벽빛 */
    if (!S.ok) return;
    const dawn = m === 'done';
    S.scene.background.setHex(dawn ? 0x1a2236 : 0x090c14); S.scene.fog.color.setHex(dawn ? 0x1a2236 : 0x090c14);
    S.hemi.intensity = dawn ? 1.6 : 1.1;
  }
  function loop() {
    if (!S.ok) return;
    requestAnimationFrame(loop);
    if (!S.on || document.hidden) { S.clock.getDelta(); return; }
    const dt = Math.min(.05, S.clock.getDelta()); S.env.t += dt;
    const e = S.items.engine1;
    if (S.cam === 'drive' && e) {
      S.driveZ -= dt * (S.reduced ? 0 : 14); if (S.driveZ < 34) S.driveZ = 120;
      e.position.set(2.8, 0, S.driveZ);
      if (S.camera.aspect < .8) { S.tgt.pos.set(2.8, 1.8, S.driveZ + 16); S.tgt.look.set(.5, -3, S.driveZ - 6); }
      else { S.tgt.pos.set(2.8, 6.2, S.driveZ + 15); S.tgt.look.set(0, 3, S.driveZ - 30); }
      S.cur.pos.copy(S.tgt.pos); S.cur.look.copy(S.tgt.look);
    } else {
      const k = S.reduced ? 1 : 1 - Math.exp(-dt * 1.4);
      S.cur.pos.lerp(S.tgt.pos, k); S.cur.look.lerp(S.tgt.look, k);
    }
    S.camera.position.copy(S.cur.pos); S.camera.lookAt(S.cur.look);
    for (const o of Object.values(S.items)) if (o.visible && o.userData.tick) o.userData.tick(dt, S.env);
    S.renderer.render(S.scene, S.camera);
  }
  function enable(on) { S.on = !!on; }
  function remember() { /* 배치 위치 기억(주행 후 돌아오게) */
    for (const o of Object.values(S.items || {})) o.userData.home = o.position.clone();
  }

  window.SimScene = {
    OBJECTS, CAMS,
    init(canvas, meta, o) { const r = init(canvas, meta, o || {}); if (r) remember(); return r; },
    setView, setFire, setMood, enable,
    get ok() { return S.ok; },
    get particles() { return S.env ? S.env.maxParticles : 0; },
    snapshot() { return S.ok ? S.renderer.domElement : null; }
  };
})();
