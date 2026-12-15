/* 강사 프로필 3D — 정거장별 작은 디오라마 (Three.js r160 UMD, 전역 THREE)
 *
 *   window.PTZones.build(THREE, ctx) → { update(time, dt, cur?), onArrive(i), onLeave(i), groups }
 *   ctx = { scene, stops:[{ pos, T, R, i }], tex:{ logo, eagle, w119, patch, ifa } }
 *
 * - 정거장 i(1~7) 디오라마 기준점 = pos + R*12, 정면(로컬 +Z)은 도로 쪽(-R).
 *   로컬 X = 도로에서 바라볼 때 오른쪽(-T), Y = 위. 반경 9 안에만 놓는다.
 * - 정거장 0 은 차가 서 있는 자리(pos)를 감싸는 차고. 뒷벽 pos - T*3, 앞쪽(+T) 셔터.
 * - update(time, dt, cur): 세 번째 인자(선택) = 현재 정거장 번호. 주면 |i-cur| > 2 인
 *   정거장은 애니메이션을 건너뛰고 광원 세기를 0 으로 둔다(광원 개수는 그대로 → 셰이더 재컴파일 없음).
 * - 그림은 모두 코드 · 캔버스 텍스처로 만든다. 그림자맵 쓰지 않음. 광원은 정거장당 최대 1개.
 * - 깜빡임은 모두 1초 3번 이하(대부분 1Hz 미만의 부드러운 맥동).
 */
(function () {
  'use strict';

  var FONT = '"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo","WenQuanYi Zen Hei",sans-serif';

  function build(THREE, ctx) {
    var scene = ctx.scene, stops = ctx.stops || [], tex = ctx.tex || {};
    var V3 = THREE.Vector3;
    var zones = [];          // { i, group, update(t,dt), arrive(), leave(), light }
    var disposables = [];

    /* ---------- 공용 도구 ---------- */
    function canvasTex(w, h, draw, opt) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); draw(g, w, h);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      if (opt && opt.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
      disposables.push(t);
      return t;
    }
    function std(color, o) {
      o = o || {};
      var m = new THREE.MeshStandardMaterial({ color: color, roughness: o.rough != null ? o.rough : 0.8, metalness: o.metal || 0 });
      if (o.emissive != null) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei != null ? o.ei : 1; }
      if (o.map) m.map = o.map;
      if (o.emissiveMap) m.emissiveMap = o.emissiveMap;
      if (o.side) m.side = o.side;
      if (o.flat) m.flatShading = true;
      if (o.transparent) { m.transparent = true; m.opacity = o.opacity != null ? o.opacity : 1; m.depthWrite = false; }
      disposables.push(m);
      return m;
    }
    function basic(color, o) {
      o = o || {};
      var m = new THREE.MeshBasicMaterial({ color: color });
      if (o.map) m.map = o.map;
      if (o.side) m.side = o.side;
      if (o.add) { m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; }
      if (o.transparent) { m.transparent = true; m.depthWrite = false; }
      if (o.opacity != null) { m.opacity = o.opacity; m.transparent = true; }
      if (o.alphaTest) m.alphaTest = o.alphaTest;
      if (o.fog === false) m.fog = false;
      disposables.push(m);
      return m;
    }
    function mesh(geo, mat, x, y, z, parent) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (parent) parent.add(m);
      disposables.push(geo);
      return m;
    }
    function box(w, h, d, mat, x, y, z, parent) { return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent); }
    function cyl(rt, rb, h, seg, mat, x, y, z, parent, open) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16, 1, !!open), mat, x, y, z, parent); }

    // 부드러운 원형 빛 텍스처(가산 혼합 스프라이트용)
    var glowTex = canvasTex(128, 128, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    function glow(color, size, x, y, z, parent, opacity) {
      var m = new THREE.SpriteMaterial({ map: glowTex, color: color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: opacity != null ? opacity : 1 });
      disposables.push(m);
      var s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.position.set(x, y, z);
      if (parent) parent.add(s);
      return s;
    }
    // 위로 갈수록 옅어지는 세로 그라데이션(빛기둥 · 탐조등)
    var beamTex = canvasTex(8, 128, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    // 텍스처 그림 비율에 맞춰 평면 크기를 맞춤(이미지가 늦게 읽혀도 update 에서 다시 맞춤)
    var fitters = [];
    function fitPlane(m, t, height) {
      function fit() {
        var img = t && t.image;
        if (!img || !img.width) return false;
        var a = img.width / img.height;
        m.scale.set(height * a, height, 1);
        return true;
      }
      m.scale.set(height, height, 1);
      if (!fit()) fitters.push(fit);
    }
    function textTex(text, w, h, o) {
      return canvasTex(w, h, function (g) {
        if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
        if (o.border) { g.strokeStyle = o.border; g.lineWidth = o.bw || 6; g.strokeRect(o.bw || 6, o.bw || 6, w - 2 * (o.bw || 6), h - 2 * (o.bw || 6)); }
        g.font = (o.weight || '800') + ' ' + o.size + 'px ' + FONT;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur || 18; }
        g.fillStyle = o.color || '#fff';
        g.fillText(text, w / 2, h / 2 + (o.dy || 0));
      });
    }
    // 지역 좌표계 → 세계: 정면(+Z)이 front 방향
    function placeGroup(origin, front) {
      var g = new THREE.Group();
      var Z = front.clone().setY(0).normalize(), Y = new V3(0, 1, 0), X = new V3().crossVectors(Y, Z).normalize();
      var m = new THREE.Matrix4().makeBasis(X, Y, Z);
      g.quaternion.setFromRotationMatrix(m);
      g.position.copy(origin);
      scene.add(g);
      return g;
    }
    // 공용 바닥판: 지름 16 + 가장자리 빛 테
    function platform(g, color, edge) {
      cyl(8, 8.15, 0.14, 48, std(color, { rough: 0.9 }), 0, 0.07, 0, g);
      var ring = mesh(new THREE.RingGeometry(7.75, 8.0, 64), basic(edge, { add: true, opacity: 0.8, side: THREE.DoubleSide }), 0, 0.15, 0, g);
      ring.rotation.x = -Math.PI / 2;
      return ring;
    }
    var rnd = (function () { var s = 12345; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

    // 펄럭이는 깃발(정점 애니메이션). 왼쪽 끝이 깃대.
    function makeFlag(parent, drawFn, w, h, x, y, z) {
      var geo = new THREE.PlaneGeometry(w, h, 14, 6); geo.translate(w / 2, 0, 0);
      var base = geo.attributes.position.array.slice();
      var t = canvasTex(256, 160, drawFn);
      var m = mesh(geo, std(0xffffff, { map: t, side: THREE.DoubleSide, rough: 0.9, emissive: 0xffffff, ei: 0.25, emissiveMap: t }), x, y, z, parent);
      var ph = rnd() * 6;
      return function (time) {
        var p = geo.attributes.position.array;
        for (var k = 0; k < p.length; k += 3) {
          var u = base[k] / w;
          p[k + 2] = Math.sin(base[k] * 2.2 - time * 4 + ph) * 0.22 * u + Math.sin(base[k + 1] * 1.5 + time * 2.6) * 0.05 * u;
          p[k + 1] = base[k + 1] - u * u * 0.12;
        }
        geo.attributes.position.needsUpdate = true;
        geo.computeVertexNormals();
      };
    }

    /* =====================================================================
     * 0 표지: 소방서 차고 (차가 서 있는 자리 자체를 감쌈)
     * ===================================================================== */
    function zone0(s) {
      var BACK = 3, FRONT = 8.5, HALF = 5.9, H = 6.4;     // 로컬 Z: -BACK(뒷벽) ~ +FRONT(셔터)
      var g = placeGroup(s.pos, s.T);                         // 정면(+Z) = 차 진행 방향
      var wall = std(0x8c8378, { rough: 0.95 });
      var inner = std(0xc9b89a, { rough: 0.9, emissive: 0x3a2a12, ei: 0.6 });
      var red = std(0xb3261e, { rough: 0.6 });
      var L = BACK + FRONT, cz = (FRONT - BACK) / 2;
      // 바닥(노란 주차선)
      var floorT = canvasTex(256, 512, function (c, w, h) {
        c.fillStyle = '#4b4741'; c.fillRect(0, 0, w, h);
        for (var i = 0; i < 400; i++) { c.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.05) + ')'; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
        c.fillStyle = '#e8b422'; c.fillRect(14, 0, 10, h); c.fillRect(w - 24, 0, 10, h); c.fillRect(14, h - 22, w - 28, 10);
      });
      var floor = mesh(new THREE.PlaneGeometry(HALF * 2, L), std(0xffffff, { map: floorT, rough: 0.7 }), 0, 0.03, cz, g);
      floor.rotation.x = -Math.PI / 2;
      // 뒷벽 · 오른쪽 벽(카메라 반대편) · 지붕
      box(HALF * 2 + 0.6, H, 0.3, inner, 0, H / 2, -BACK - 0.15, g);
      box(0.3, H, L, inner, -HALF - 0.15, H / 2, cz, g);                // 로컬 -X = 도로 오른쪽(R)
      box(0.4, H, L + 0.2, wall, -HALF - 0.5, H / 2, cz, g);
      // 왼쪽(카메라 쪽): 기둥 + 아랫벽 + 유리 — 안이 보이게
      box(0.5, H, 0.5, wall, HALF + 0.25, H / 2, -BACK, g);
      box(0.5, H, 0.5, wall, HALF + 0.25, H / 2, cz, g);
      box(0.35, 1.0, L, wall, HALF + 0.2, 0.5, cz, g);
      box(0.35, 0.8, L, wall, HALF + 0.2, H - 0.4, cz, g);
      mesh(new THREE.BoxGeometry(0.08, H - 1.8, L - 0.6), std(0x9fc6e0, { transparent: true, opacity: 0.12, rough: 0.1 }), HALF + 0.2, 0.9 + (H - 1.8) / 2, cz, g);
      box(HALF * 2 + 1.6, 0.4, L + 0.8, wall, 0, H + 0.2, cz, g);
      // 천장 조명줄(따뜻한 빛)
      var lamp = std(0xfff1cf, { emissive: 0xffd9a0, ei: 1.4 });
      for (var k = 0; k < 3; k++) box(0.35, 0.08, L - 2, lamp, (k - 1) * 3.2, H - 0.06, cz, g);
      // 뒷벽 선반 · 장비(호스 릴 · 공기통)
      box(6, 0.15, 0.7, wall, 0, 2.2, -BACK + 0.35, g);
      for (var k2 = 0; k2 < 5; k2++) cyl(0.18, 0.18, 0.9, 10, std(0xe6e2d8, { rough: 0.4 }), -2.4 + k2 * 1.2, 2.75, -BACK + 0.35, g);
      var reel = mesh(new THREE.TorusGeometry(0.7, 0.22, 8, 20), red, 3.8, 1.2, -BACK + 0.35, g);
      box(1.0, 1.0, 0.6, red, -4.2, 0.5, -BACK + 0.5, g);
      // 앞면 상단 벽(셔터 위) · 셔터 말이 통
      var header = box(HALF * 2 + 1.6, 2.2, 0.4, wall, 0, H - 1.1 + 0.2, FRONT + 0.2, g);
      var OPEN_H = H - 2.0;
      cyl(0.45, 0.45, HALF * 2, 16, std(0x5d5d63, { metal: 0.4, rough: 0.5 }), 0, OPEN_H + 0.4, FRONT - 0.2, g).rotation.z = Math.PI / 2;
      // 셔터(말려 올라감): 위 끝이 원점인 평면, scale.y = 닫힌 비율
      var slatT = canvasTex(64, 256, function (c, w, h) {
        c.fillStyle = '#b9bcc2'; c.fillRect(0, 0, w, h);
        for (var y = 0; y < h; y += 16) { c.fillStyle = '#7b7f87'; c.fillRect(0, y, w, 3); c.fillStyle = '#d7d9dd'; c.fillRect(0, y + 3, w, 2); }
      }, { repeat: true });
      var shGeo = new THREE.PlaneGeometry(HALF * 2 - 0.2, OPEN_H); shGeo.translate(0, -OPEN_H / 2, 0);
      var shutter = mesh(shGeo, std(0xffffff, { map: slatT, metal: 0.3, rough: 0.6, side: THREE.DoubleSide }), 0, OPEN_H, FRONT - 0.05, g);
      var shutterK = 0.22, shutterTarget = 0.22;               // 0 = 완전히 열림, 1 = 닫힘
      // 간판: 로고 + "인천소방"
      var signBoard = box(7.6, 1.5, 0.12, std(0x1b2433, { rough: 0.5 }), 0, H - 0.75 + 0.2, FRONT + 0.46, g);
      var logo = mesh(new THREE.PlaneGeometry(1, 1), basic(0xffffff, { map: tex.logo, transparent: true, alphaTest: 0.05 }), -2.6, H - 0.55, FRONT + 0.53, g);
      fitPlane(logo, tex.logo, 1.25);
      var txt = mesh(new THREE.PlaneGeometry(5.2, 1.2), basic(0xffffff, { map: textTex('인천소방', 512, 120, { size: 92, color: '#ffffff', shadow: 'rgba(255,90,60,0.9)', blur: 14 }), transparent: true }), 0.9, H - 0.55, FRONT + 0.53, g);
      // 앞쪽 빨간 경광등 2개(느린 맥동)
      var b1 = glow(0xff3020, 1.4, HALF + 0.3, H - 1.6, FRONT + 0.5, g), b2 = glow(0xff3020, 1.4, -HALF - 0.3, H - 1.6, FRONT + 0.5, g);
      var light = new THREE.PointLight(0xffc27a, 40, 22, 1.6); light.position.set(0, H - 1, cz - 1); g.add(light);
      return {
        group: g, light: light, baseI: 40,
        update: function (t, dt) {
          shutterK += (shutterTarget - shutterK) * Math.min(1, dt * 1.6);
          var k = Math.max(0.02, shutterK);
          shutter.scale.y = k; slatT.repeat.set(1, k); slatT.offset.y = 1 - k;
          var p = 0.6 + 0.4 * Math.sin(t * 2.2);                 // 0.35Hz
          b1.material.opacity = p; b2.material.opacity = 1.0 - p * 0.6;
        },
        arrive: function () { shutterTarget = 0.22; },
        leave: function () { shutterTarget = 0; }
      };
    }

    /* =====================================================================
     * 1 공수특전여단: 밤 비행장 · 낙하산 · 탐조등
     * ===================================================================== */
    function zone1(s, g) {
      platform(g, 0x2c3326, 0x9bd36a);
      var olive = std(0x4b5a2c, { rough: 0.85 }), oliveD = std(0x3a4622, { rough: 0.9 });
      // 활주로 + 활주로 등(InstancedMesh 1개)
      var rw = mesh(new THREE.PlaneGeometry(13, 2.8), std(0x22252a, { rough: 1 }), 0, 0.16, 3.6, g); rw.rotation.x = -Math.PI / 2;
      var mark = mesh(new THREE.PlaneGeometry(10, 0.12), basic(0xd8d8c8), 0, 0.17, 3.6, g); mark.rotation.x = -Math.PI / 2;
      var lgeo = new THREE.BoxGeometry(0.16, 0.12, 0.16); disposables.push(lgeo);
      var lmat = basic(0xffd27a);
      var lights = new THREE.InstancedMesh(lgeo, lmat, 14), M = new THREE.Matrix4();
      for (var i = 0; i < 7; i++) {
        M.makeTranslation(-6 + i * 2, 0.22, 2.1); lights.setMatrixAt(i, M);
        M.makeTranslation(-6 + i * 2, 0.22, 5.1); lights.setMatrixAt(7 + i, M);
      }
      g.add(lights);
      var rwGlow = [];
      for (var j = 0; j < 7; j++) rwGlow.push(glow(0xffb84a, 0.9, -6 + j * 2, 0.3, 3.6, g, 0.0));
      // 격납고(반원통 지붕)
      var hg = new THREE.CylinderGeometry(2.8, 2.8, 4.4, 20, 1, false, 0, Math.PI); hg.rotateX(Math.PI / 2); hg.rotateZ(Math.PI / 2);
      mesh(hg, std(0x59604f, { rough: 0.8, side: THREE.DoubleSide }), -2.4, 0.14, -3.9, g);
      var hdoor = mesh(new THREE.CircleGeometry(2.7, 20, 0, Math.PI), std(0x1c201a, { emissive: 0x5a4220, ei: 0.9 }), -2.4, 0.14, -1.72, g);   // 격납고 입구(희미한 불빛)
      box(4.6, 0.12, 0.12, std(0xffd590, { emissive: 0xffb860, ei: 1.2 }), -2.4, 0.3, -1.6, g);
      // 국방색 상자 더미
      var crates = [[3.2, 0.5, -1.5, 1.0], [4.3, 0.5, -1.4, 1.0], [3.75, 1.5, -1.45, 1.0], [5.2, 0.4, -0.2, 0.8], [3.0, 0.4, 0.0, 0.8], [4.4, 0.35, 0.3, 0.7]];
      crates.forEach(function (c, k) { var b = box(c[3] * 1.2, c[3], c[3], k % 2 ? olive : oliveD, c[0], c[1] + 0.14, c[2], g); b.rotation.y = (k - 2) * 0.12; });
      // 탐조등
      var slBase = cyl(0.5, 0.7, 0.8, 12, oliveD, 5.6, 0.55, -4.6, g);
      var pivot = new THREE.Group(); pivot.position.set(5.6, 1.4, -4.6); g.add(pivot);
      var head = cyl(0.45, 0.55, 0.8, 14, std(0x384030, { metal: 0.3 }), 0, 0, 0, pivot); head.rotation.x = Math.PI / 2;
      var lens = glow(0xe8f2ff, 1.6, 0, 0, 0.45, pivot);
      var coneG = new THREE.CylinderGeometry(3.2, 0.35, 18, 24, 1, true); coneG.translate(0, 9, 0); coneG.rotateX(Math.PI / 2);   // 좁은 끝 = 등, v=0 쪽이 밝음
      mesh(coneG, basic(0xcfe4ff, { map: beamTex, add: true, opacity: 0.3, side: THREE.DoubleSide }), 0, 0, 0.3, pivot);
      // 낙하산 3개
      var canopyT = canvasTex(256, 64, function (c, w, h) {
        for (var k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#e9e6d6' : '#5f7a3a'; c.fillRect(k * w / 8, 0, w / 8 + 1, h); }
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h - 8, w, 8);
      });
      var chutes = [];
      for (var p = 0; p < 3; p++) {
        var cg = new THREE.Group(); g.add(cg);
        var can = mesh(new THREE.SphereGeometry(1.25, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.3), std(0xffffff, { map: canopyT, side: THREE.DoubleSide, emissive: 0x3a3a30, ei: 0.6, rough: 0.9 }), 0, 1.9, 0, cg);
        can.scale.y = 0.6;
        var lp = [];
        for (var q = 0; q < 6; q++) { var a = q / 6 * Math.PI * 2; lp.push(Math.cos(a) * 1.05, 1.9 + 0.36, Math.sin(a) * 1.05, 0, 0.55, 0); }
        var lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); disposables.push(lg);
        var lm = new THREE.LineBasicMaterial({ color: 0xb8b8a8, transparent: true, opacity: 0.7 }); disposables.push(lm);
        cg.add(new THREE.LineSegments(lg, lm));
        if (p === 2) box(0.55, 0.45, 0.55, olive, 0, 0.3, 0, cg);          // 보급 상자
        else { box(0.32, 0.55, 0.22, oliveD, 0, 0.3, 0, cg); mesh(new THREE.SphereGeometry(0.14, 8, 6), std(0x2f3524), 0, 0.68, 0, cg); }
        chutes.push({ g: cg, x: -4.5 + p * 3.6, z: -0.8 + (p % 2) * 1.6, ph: p / 3, sw: rnd() * 6 });
      }
      var light = new THREE.PointLight(0xbfd8ff, 14, 14, 1.6); light.position.set(4.5, 3.5, -3); g.add(light);
      return {
        light: light, baseI: 14,
        update: function (t) {
          var yaw = Math.sin(t * 0.35) * 1.0, pitch = -1.05 + Math.sin(t * 0.23) * 0.15;
          pivot.rotation.set(pitch, yaw - 0.6, 0, 'YXZ');
          for (var k = 0; k < chutes.length; k++) {
            var c = chutes[k], u = ((t / 22) + c.ph) % 1;       // 22초에 한 번 내려옴
            c.g.position.set(c.x + Math.sin(t * 0.6 + c.sw) * 0.4, lerp(11.5, 0.14, u), c.z);
            c.g.rotation.z = Math.sin(t * 0.9 + c.sw) * 0.12;
            c.g.visible = u < 0.97;
          }
          // 활주로 등: 앞에서 뒤로 흐르는 빛(한 등이 1초 0.8번)
          var head2 = (t * 0.8) % 1 * 9 - 1;
          for (var j = 0; j < rwGlow.length; j++) { var d = Math.abs(j - head2); rwGlow[j].material.opacity = d < 1 ? (1 - d) * 0.9 : 0.05; }
        }
      };
    }

    /* =====================================================================
     * 2 119구조대: 해안 · 바다 · 구조보트 · 등대 · 부표
     * ===================================================================== */
    function zone2(s, g) {
      platform(g, 0x34363a, 0x55c8ff);
      // 바다(원형, 안쪽 정점이 있는 RingGeometry)
      var seaG = new THREE.RingGeometry(0.01, 7.7, 48, 14); seaG.rotateX(-Math.PI / 2);
      var base = seaG.attributes.position.array.slice();
      var sea = mesh(seaG, std(0x0e3a5c, { rough: 0.35, metal: 0.2, emissive: 0x062438, ei: 0.8, flat: true }), 0, 0.35, 0, g);
      // 앞쪽 부두(도로 쪽)
      var conc = std(0x77756f, { rough: 0.95 });
      box(9, 0.7, 2.2, conc, 0, 0.35, 6.0, g);
      box(1.6, 0.5, 4, conc, -3.2, 0.45, 3.2, g);
      for (var k = 0; k < 4; k++) cyl(0.14, 0.14, 0.45, 8, std(0xffcc33), -3.8 + k * 2.4, 0.92, 5.3, g);
      // 바위 + 등대
      var rock = std(0x3c3a37, { rough: 1, flat: true });
      var r1 = mesh(new THREE.DodecahedronGeometry(1.6, 0), rock, 4.6, 0.6, -3.6, g); r1.scale.set(1.3, 0.7, 1.1);
      var r2 = mesh(new THREE.DodecahedronGeometry(1.0, 0), rock, 3.2, 0.4, -4.4, g);
      var stripeT = canvasTex(64, 256, function (c, w, h) {
        for (var y = 0; y < 6; y++) { c.fillStyle = y % 2 ? '#f4f1ea' : '#c8201c'; c.fillRect(0, y * h / 6, w, h / 6 + 1); }
      });
      cyl(0.55, 0.85, 5.2, 20, std(0xffffff, { map: stripeT, rough: 0.6, emissive: 0x281010, ei: 1 }), 4.6, 3.6, -3.6, g);
      cyl(0.95, 0.95, 0.15, 20, std(0x2a2a2a), 4.6, 6.25, -3.6, g);
      var lampM = std(0xfff2b0, { emissive: 0xffe08a, ei: 2.0, transparent: true, opacity: 0.9 });
      cyl(0.5, 0.5, 0.75, 16, lampM, 4.6, 6.7, -3.6, g);
      mesh(new THREE.ConeGeometry(0.7, 0.7, 16), std(0xb01a16), 4.6, 7.4, -3.6, g);
      glow(0xffe2a0, 3.2, 4.6, 6.7, -3.6, g);
      var rot = new THREE.Group(); rot.position.set(4.6, 6.7, -3.6); g.add(rot);
      var bm = basic(0xfff0c0, { map: beamTex, add: true, opacity: 0.45, side: THREE.DoubleSide });
      for (var b = 0; b < 2; b++) {
        var bg = new THREE.CylinderGeometry(1.6, 0.25, 11, 16, 1, true); bg.translate(0, 5.5, 0); bg.rotateZ(b ? Math.PI / 2 : -Math.PI / 2);
        mesh(bg, bm, 0, 0, 0, rot);
      }
      // 구조보트
      var boat = new THREE.Group(); boat.position.set(-1.0, 0.35, 0.6); g.add(boat);
      var orange = std(0xff6a13, { rough: 0.5, emissive: 0x401400, ei: 0.8 });
      box(3.4, 0.6, 1.5, orange, 0, 0.25, 0, boat);
      var bow = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.6, 3, 1), orange, 1.95, 0.25, 0, boat); bow.rotation.y = Math.PI / 6 + Math.PI; bow.scale.set(1.1, 1, 1.0);
      box(3.5, 0.18, 1.65, std(0x222222), 0.1, 0.0, 0, boat);
      box(1.2, 0.8, 1.1, std(0xf2f2f2, { rough: 0.4 }), -0.5, 0.95, 0, boat);
      box(1.0, 0.3, 1.0, std(0x6ab3e8, { emissive: 0x1a4a70, ei: 1 }), -0.45, 1.05, 0.06, boat);
      var lbR = glow(0xff2a2a, 0.9, -0.75, 1.5, 0, boat), lbB = glow(0x2a6bff, 0.9, -0.25, 1.5, 0, boat);
      box(0.15, 0.15, 0.15, basic(0xff4040), -0.75, 1.42, 0, boat); box(0.15, 0.15, 0.15, basic(0x4070ff), -0.25, 1.42, 0, boat);
      // 부표
      var buoys = [];
      [[2.2, 2.6, 0xff3b30], [-4.6, -2.2, 0xffcc00], [0.8, -5.0, 0xff3b30]].forEach(function (p) {
        var bg2 = new THREE.Group(); bg2.position.set(p[0], 0.35, p[1]); g.add(bg2);
        mesh(new THREE.SphereGeometry(0.4, 12, 8), std(p[2], { rough: 0.5 }), 0, 0.1, 0, bg2);
        cyl(0.05, 0.12, 0.7, 8, std(p[2]), 0, 0.6, 0, bg2);
        var gl = glow(p[2], 0.9, 0, 1.0, 0, bg2);
        buoys.push({ g: bg2, gl: gl, ph: rnd() * 6 });
      });
      var light = new THREE.PointLight(0xffe2a8, 18, 16, 1.6); light.position.set(3.5, 6.0, -2.4); g.add(light);
      function waveH(x, z, t) { return Math.sin(x * 0.9 + t * 1.3) * 0.12 + Math.sin(z * 1.3 - t * 1.0) * 0.09 + Math.sin((x + z) * 2.1 + t * 2.0) * 0.04; }
      var frame = 0;
      return {
        light: light, baseI: 18,
        update: function (t) {
          var p = seaG.attributes.position.array;
          for (var k = 0; k < p.length; k += 3) {
            var x = base[k], z = base[k + 2], r = Math.sqrt(x * x + z * z);
            p[k + 1] = waveH(x, z, t) * clamp01((7.7 - r) * 0.8);
          }
          seaG.attributes.position.needsUpdate = true;
          if ((frame++ & 1) === 0) seaG.computeVertexNormals();
          rot.rotation.y = t * 0.9;
          boat.position.y = 0.35 + waveH(-1, 0.6, t) + 0.05;
          boat.rotation.z = Math.sin(t * 1.1) * 0.06; boat.rotation.x = Math.sin(t * 0.8 + 1) * 0.05;
          var a = Math.sin(t * Math.PI * 1.6) > 0;                 // 경광등 0.8Hz 교대
          lbR.material.opacity = a ? 1 : 0.15; lbB.material.opacity = a ? 0.15 : 1;
          for (var j = 0; j < buoys.length; j++) {
            var bb = buoys[j]; bb.g.position.y = 0.35 + waveH(bb.g.position.x, bb.g.position.z, t);
            bb.g.rotation.z = Math.sin(t * 1.4 + bb.ph) * 0.12;
            bb.gl.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.0 + bb.ph));
          }
        }
      };
    }

    /* =====================================================================
     * 3 현장대응단: 불난 건물 · 불꽃 · 연기 · 진압
     * ===================================================================== */
    function zone3(s, g) {
      platform(g, 0x2f2d2b, 0xff7a2a);
      var COLS = 4, ROWS = 5, LIT = { '1,1': 1, '2,3': 1, '0,3': 1, '3,2': 1, '1,4': 1 };
      function winTex(lit) {
        return canvasTex(256, 384, function (c, w, h) {
          c.fillStyle = lit ? '#000' : '#3a3835'; c.fillRect(0, 0, w, h);
          if (!lit) for (var i = 0; i < 300; i++) { c.fillStyle = 'rgba(0,0,0,' + Math.random() * 0.25 + ')'; c.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
          for (var r = 0; r < ROWS; r++) for (var q = 0; q < COLS; q++) {
            var x = 22 + q * 58, y = 26 + r * 70, on = LIT[q + ',' + r];
            if (lit) { if (on) { var gr = c.createLinearGradient(0, y, 0, y + 48); gr.addColorStop(0, '#ffd27a'); gr.addColorStop(1, '#ff5a12'); c.fillStyle = gr; c.fillRect(x, y, 40, 48); } }
            else { c.fillStyle = on ? '#ff8a2a' : '#15181c'; c.fillRect(x, y, 40, 48); c.fillStyle = '#55524d'; c.fillRect(x - 3, y + 48, 46, 5); }
          }
          if (!lit) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, w, 60); }     // 그을음
        });
      }
      var BW = 5.6, BH = 8.4, BD = 4.2, bz = -2.6;
      var bt = winTex(false), et = winTex(true);
      var facade = std(0xffffff, { map: bt, emissive: 0xffffff, emissiveMap: et, ei: 1.0, rough: 0.9 });
      var side = std(0x34312e, { rough: 0.95 });
      var bld = box(BW, BH, BD, [side, side, side, side, facade, side], -0.6, BH / 2 + 0.14, bz, g);
      box(BW + 0.3, 0.3, BD + 0.3, std(0x24221f), -0.6, BH + 0.29, bz, g);
      // 옆 낮은 건물
      box(3.0, 3.6, 3.4, std(0x403c37, { rough: 0.95 }), 4.0, 1.94, bz + 0.3, g);
      box(1.2, 1.0, 0.05, std(0x101214, { emissive: 0x301808, ei: 1 }), 4.0, 2.4, bz + 2.03, g);
      // 불꽃(가산 혼합 스프라이트)
      var flameT = canvasTex(64, 128, function (c, w, h) {
        var gr = c.createRadialGradient(w / 2, h * 0.72, 2, w / 2, h * 0.6, h * 0.55);
        gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.25, 'rgba(255,190,60,0.95)');
        gr.addColorStop(0.6, 'rgba(255,80,10,0.55)'); gr.addColorStop(1, 'rgba(255,30,0,0)');
        c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, 0); c.quadraticCurveTo(w, h * 0.6, w / 2, h); c.quadraticCurveTo(0, h * 0.6, w / 2, 0); c.fill();
      });
      var smokeT = canvasTex(128, 128, function (c, w, h) {
        for (var i = 0; i < 6; i++) {
          var x = w / 2 + (Math.random() - 0.5) * 40, y = h / 2 + (Math.random() - 0.5) * 40, r = 30 + Math.random() * 20;
          var gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gr; c.fillRect(0, 0, w, h);
        }
      });
      var flames = [];
      var fz = bz + BD / 2 + 0.25;
      Object.keys(LIT).forEach(function (key) {
        var q = +key.split(',')[0], r = +key.split(',')[1];
        var x = -0.6 - BW / 2 + (22 + q * 58 + 20) / 256 * BW;
        var y = 0.14 + BH - (26 + r * 70 + 24) / 384 * BH;
        for (var n = 0; n < 2; n++) {
          var m = new THREE.SpriteMaterial({ map: flameT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); disposables.push(m);
          var sp = new THREE.Sprite(m); sp.position.set(x + (n - 0.5) * 0.25, y + 0.5, fz); g.add(sp);
          flames.push({ s: sp, bx: sp.position.x, by: y + 0.5, ph: rnd() * 10, sz: 1.1 + rnd() * 0.5 });
        }
      });
      var roofFire = [];
      for (var n2 = 0; n2 < 3; n2++) {
        var m2 = new THREE.SpriteMaterial({ map: flameT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); disposables.push(m2);
        var sp2 = new THREE.Sprite(m2); sp2.position.set(-1.8 + n2 * 1.3, BH + 1.0, bz + 0.5); g.add(sp2);
        flames.push({ s: sp2, bx: sp2.position.x, by: BH + 1.1, ph: rnd() * 10, sz: 2.0 + rnd() * 0.6 });
      }
      var glowF = glow(0xff6a1a, 9, -0.6, BH * 0.6, fz + 0.4, g, 0.35);
      // 연기
      var smokes = [];
      for (var k = 0; k < 14; k++) {
        var sm = new THREE.SpriteMaterial({ map: smokeT, color: 0x3a3634, transparent: true, depthWrite: false, opacity: 0 }); disposables.push(sm);
        var sp3 = new THREE.Sprite(sm); g.add(sp3);
        smokes.push({ s: sp3, ph: k / 14, x: -0.6 + (rnd() - 0.5) * 3.5 });
      }
      // 소화전 · 호스
      cyl(0.22, 0.26, 0.8, 12, std(0xd02a1e, { rough: 0.5 }), 3.6, 0.54, 3.6, g);
      mesh(new THREE.SphereGeometry(0.24, 10, 8), std(0xd02a1e), 3.6, 0.96, 3.6, g);
      var hose = mesh(new THREE.TorusGeometry(2.2, 0.08, 6, 24, Math.PI * 0.8), std(0xe8e0c8), 1.6, 0.2, 3.4, g); hose.rotation.x = Math.PI / 2;
      // 안전 콘
      [[-4.4, 4.2], [-3.2, 5.0], [5.6, 2.2]].forEach(function (p) { mesh(new THREE.ConeGeometry(0.25, 0.7, 10), std(0xff6a00, { emissive: 0x401800, ei: 1 }), p[0], 0.49, p[1], g); });
      var light = new THREE.PointLight(0xff7a2a, 30, 16, 1.6); light.position.set(-0.6, 4.5, fz + 1.5); g.add(light);
      var fire = 1, target = 1, sup = 0;   // sup: 진압 시간
      return {
        light: light, baseI: 30,
        update: function (t, dt) {
          if (target < fire) fire = Math.max(target, fire - dt / 6 * 0.85);  // 약 6초에 걸쳐 줄어듦
          else fire = Math.min(target, fire + dt / 3);
          for (var k = 0; k < flames.length; k++) {
            var f = flames[k];
            var fl = 0.85 + 0.15 * Math.sin(t * 7.0 + f.ph) * Math.sin(t * 3.1 + f.ph * 2);
            var sz = f.sz * fire * fl;
            f.s.scale.set(sz * 0.6, sz, 1);
            f.s.position.set(f.bx + Math.sin(t * 2.3 + f.ph) * 0.05, f.by + sz * 0.25, f.s.position.z);
            f.s.material.opacity = clamp01(fire * 1.4);
          }
          glowF.material.opacity = 0.35 * fire;
          // 부드러운 불빛 흔들림(급한 점멸 없음)
          this.light.intensity = this.baseI * (0.15 + 0.85 * fire) * (0.82 + 0.12 * Math.sin(t * 5.3) + 0.06 * Math.sin(t * 11.7));
          facade.emissiveIntensity = 0.35 + 0.65 * fire;
          for (var j = 0; j < smokes.length; j++) {
            var sm = smokes[j], u = (t / 9 + sm.ph) % 1;
            sm.s.position.set(sm.x + u * 2.2 + Math.sin(t * 0.5 + j) * 0.3, BH + 1.0 + u * 7, bz + 0.3 - u * 1.5);
            var sc = 1.5 + u * 4.5; sm.s.scale.set(sc, sc, 1);
            sm.s.material.opacity = Math.sin(u * Math.PI) * (0.25 + 0.45 * fire);
            var grey = lerp(0.85, 0.22, fire); sm.s.material.color.setRGB(grey, grey, grey * 0.98);
          }
        },
        arrive: function () { target = 0; },
        leave: function () { target = 1; }
      };
    }

    /* =====================================================================
     * 4 APEC 2025: 광장 · 깃발 5 · 단상 · 간판 · 금색 별 · 불꽃놀이
     * ===================================================================== */
    function zone4(s, g) {
      var tileT = canvasTex(256, 256, function (c, w, h) {
        c.fillStyle = '#4a4d55'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#5c606a'; c.lineWidth = 2;
        for (var i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke(); }
      }, { repeat: true });
      tileT.repeat.set(3, 3);
      cyl(8, 8.15, 0.14, 48, std(0xffffff, { map: tileT, rough: 0.8 }), 0, 0.07, 0, g);
      var ring = mesh(new THREE.RingGeometry(7.75, 8.0, 64), basic(0xffcf5a, { add: true, opacity: 0.8, side: THREE.DoubleSide }), 0, 0.15, 0, g); ring.rotation.x = -Math.PI / 2;
      // 깃발 5개(글자 없는 색 캔버스)
      var designs = [   // 특정 나라 국기와 닮지 않은 추상 색 조합
        function (c, w, h) { c.fillStyle = '#1d4ea8'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, h * 0.4, w, h * 0.2); },
        function (c, w, h) { c.fillStyle = '#12a3a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4f1e8'; c.beginPath(); c.moveTo(0, h); c.lineTo(w, 0); c.lineTo(w, h); c.fill(); },
        function (c, w, h) { c.fillStyle = '#1b2f6b'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2b632'; c.fillRect(0, h * 0.3, w, h * 0.12); c.fillRect(0, h * 0.58, w, h * 0.12); },
        function (c, w, h) { var gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1c3f94'); gr.addColorStop(0.5, '#2a9bd8'); gr.addColorStop(1, '#3dbf86'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(w * 0.5, h * 0.5, h * 0.24, 0, 7); c.lineWidth = 10; c.strokeStyle = '#fff'; c.stroke(); },
        function (c, w, h) { c.fillStyle = '#c8202f'; c.fillRect(0, 0, w, h / 2); c.fillStyle = '#ffffff'; c.fillRect(0, h / 2, w, h / 2); c.fillStyle = '#1d3f8a'; c.fillRect(0, 0, w * 0.3, h); }
      ];
      var flags = [], pole = std(0xd8d8de, { metal: 0.6, rough: 0.35 });
      for (var k = 0; k < 5; k++) {
        var a = (k - 2) * 0.42, px = Math.sin(a) * 5.4, pz = -Math.cos(a) * 5.4 + 1.2;
        cyl(0.06, 0.08, 6.2, 8, pole, px, 3.24, pz, g);
        mesh(new THREE.SphereGeometry(0.12, 8, 6), std(0xffd25a, { metal: 0.5, emissive: 0x553a00 }), px, 6.4, pz, g);
        flags.push(makeFlag(g, designs[k], 1.9, 1.2, px + 0.06, 5.6, pz));
      }
      // 단상
      var stage = std(0x1e2a4a, { rough: 0.6 }), carpet = std(0x8a1622, { rough: 0.9 });
      box(5.2, 0.6, 2.6, stage, 0, 0.44, 0.6, g);
      box(5.4, 0.08, 2.8, std(0xffd25a, { emissive: 0x6a4a00, ei: 0.8, metal: 0.4 }), 0, 0.78, 0.6, g);
      box(1.8, 0.3, 1.0, carpet, 0, 0.29, 2.35, g);
      box(0.9, 1.25, 0.6, std(0x2a2f3a, { rough: 0.5 }), 0, 1.45, 0.8, g);       // 연설대
      box(0.95, 0.06, 0.66, std(0xffd25a, { metal: 0.5, emissive: 0x4a3200 }), 0, 2.1, 0.8, g);
      // 간판 "APEC 2025 KOREA"
      var signT = canvasTex(1024, 256, function (c, w, h) {
        var gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#0d2a6b'); gr.addColorStop(1, '#0a6a8a');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffd25a'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
        c.font = '900 120px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffffff';
        c.shadowColor = 'rgba(120,200,255,0.8)'; c.shadowBlur = 16;
        c.fillText('APEC 2025 KOREA', w / 2, h / 2 + 6);
      });
      box(6.4, 1.7, 0.15, std(0x101420), 0, 3.25, -1.2, g);
      mesh(new THREE.PlaneGeometry(6.2, 1.55), basic(0xffffff, { map: signT }), 0, 3.25, -1.11, g);
      cyl(0.08, 0.08, 2.4, 8, pole, -2.9, 1.2, -1.25, g); cyl(0.08, 0.08, 2.4, 8, pole, 2.9, 1.2, -1.25, g);
      // 금색 별(계급 상징)
      var shape = new THREE.Shape();
      for (var i = 0; i < 10; i++) { var r = i % 2 ? 0.42 : 1.0, an = i / 10 * Math.PI * 2 + Math.PI / 2; var x = Math.cos(an) * r, y = Math.sin(an) * r; if (i) shape.lineTo(x, y); else shape.moveTo(x, y); }
      var sg = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 1 }); sg.center();
      var star = mesh(sg, std(0xffc83a, { metal: 0.55, rough: 0.3, emissive: 0x8a5a00, ei: 0.9 }), 0, 5.4, -1.2, g);
      var starGlow = glow(0xffd36a, 4.5, 0, 5.4, -1.3, g, 0.6);
      // 가로등 2개
      [[-6.2, 3.2], [6.2, 3.2]].forEach(function (p) { cyl(0.07, 0.09, 3.2, 8, pole, p[0], 1.74, p[1], g); glow(0xfff0d0, 1.6, p[0], 3.4, p[1], g); });
      // 불꽃놀이(Points 4묶음 × 60 = 240)
      var BURST = 4, N = 60, bursts = [];
      var cols = [0xff5a5a, 0xffd25a, 0x5ac8ff, 0xb98cff];
      for (var bI = 0; bI < BURST; bI++) {
        var pos = new Float32Array(N * 3), vel = [];
        for (var n = 0; n < N; n++) {
          var u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, sq = Math.sqrt(1 - u * u), sp = 2.6 + rnd() * 0.9;
          vel.push(sq * Math.cos(th) * sp, u * sp, sq * Math.sin(th) * sp);
        }
        var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); disposables.push(pg);
        var pm = new THREE.PointsMaterial({ color: cols[bI], size: 0.32, map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }); disposables.push(pm);
        var pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.visible = false; g.add(pts);
        bursts.push({ p: pts, vel: vel, t0: -1, c: new V3(-3 + bI * 2 + (bI % 2) * 0.6, 8.5 + (bI % 2) * 1.6, -3 + (bI % 3)) });
      }
      var fwStart = -1, clock = 0;
      var light = new THREE.PointLight(0xffe0b0, 16, 14, 1.6); light.position.set(0, 4.5, 3.5); g.add(light);
      return {
        light: light, baseI: 16,
        update: function (t, dt) {
          clock = t;
          for (var k = 0; k < flags.length; k++) flags[k](t);
          star.rotation.y = t * 0.8; star.position.y = 5.4 + Math.sin(t * 1.2) * 0.12;
          starGlow.material.opacity = 0.45 + 0.15 * Math.sin(t * 1.5);
          if (fwStart >= 0) {
            var et = t - fwStart;
            for (var b = 0; b < bursts.length; b++) {
              var B = bursts[b], lt = et - b * 1.1;           // 1.1초 간격(1초 1번 미만)
              if (lt < 0 || lt > 2.6) { B.p.visible = false; continue; }
              B.p.visible = true;
              var arr = B.p.geometry.attributes.position.array, dr = 1 - Math.exp(-lt * 1.6);
              for (var n = 0; n < N; n++) {
                arr[n * 3] = B.c.x + B.vel[n * 3] * dr; arr[n * 3 + 1] = B.c.y + B.vel[n * 3 + 1] * dr - 0.6 * lt * lt; arr[n * 3 + 2] = B.c.z + B.vel[n * 3 + 2] * dr;
              }
              B.p.geometry.attributes.position.needsUpdate = true;
              B.p.material.opacity = lt < 0.15 ? lt / 0.15 : clamp01(1 - (lt - 0.6) / 2.0);
            }
            if (et > 4 * 1.1 + 3) fwStart = -1;
          }
        },
        arrive: function () { fwStart = clock + 0.4; }
      };
    }

    /* =====================================================================
     * 5 인천소방학교 지휘역량강화센터: 학교 정면 · IFA 휘장 · 센터 패치
     * ===================================================================== */
    function zone5(s, g) {
      platform(g, 0x3a3c40, 0x7fb0ff);
      var W = 13, H = 7, D = 3.6, z0 = -3.6;
      var winT = canvasTex(512, 256, function (c, w, h) {
        c.fillStyle = '#7b7a76'; c.fillRect(0, 0, w, h);
        for (var r = 0; r < 3; r++) for (var q = 0; q < 12; q++) {
          if (q >= 4 && q <= 7 && r < 2) continue;           // 휘장 자리
          var x = 12 + q * 41.5, y = 22 + r * 78, on = (q * 7 + r * 3) % 5 !== 0;
          c.fillStyle = on ? '#ffd99a' : '#1b2230'; c.fillRect(x, y, 28, 44);
          c.fillStyle = '#5e5d59'; c.fillRect(x - 2, y + 44, 32, 4);
        }
      });
      var winE = canvasTex(512, 256, function (c, w, h) {
        c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
        for (var r = 0; r < 3; r++) for (var q = 0; q < 12; q++) {
          if (q >= 4 && q <= 7 && r < 2) continue;
          var x = 12 + q * 41.5, y = 22 + r * 78, on = (q * 7 + r * 3) % 5 !== 0;
          if (on) { c.fillStyle = '#ffcf80'; c.fillRect(x, y, 28, 44); }
        }
      });
      var fac = std(0xffffff, { map: winT, emissive: 0xffffff, emissiveMap: winE, ei: 0.9, rough: 0.9 });
      var wall = std(0x6d6c68, { rough: 0.95 });
      box(W, H, D, [wall, wall, wall, wall, fac, wall], 0, H / 2 + 0.14, z0, g);
      box(W + 0.4, 0.35, D + 0.4, std(0x4a4a48), 0, H + 0.3, z0, g);
      // 휘장 판(밝은 배경판 + 그림)
      var zf = z0 + D / 2 + 0.06;
      box(5.6, 3.6, 0.12, std(0x14203a, { rough: 0.5, emissive: 0x0a1430, ei: 0.8 }), 0, 4.9, zf, g);
      var ifa = mesh(new THREE.PlaneGeometry(1, 1), basic(0xffffff, { map: tex.ifa, transparent: true, alphaTest: 0.04 }), -1.35, 4.9, zf + 0.08, g); fitPlane(ifa, tex.ifa, 3.1);
      var patch = mesh(new THREE.PlaneGeometry(1, 1), basic(0xffffff, { map: tex.patch, transparent: true, alphaTest: 0.04 }), 1.35, 4.9, zf + 0.08, g); fitPlane(patch, tex.patch, 3.1);
      glow(0x9cc4ff, 7.5, 0, 4.9, zf - 0.2, g, 0.35);
      // 현관 · 차양 · 기둥
      box(3.4, 2.4, 0.1, std(0x2a2418, { emissive: 0xffc47a, ei: 0.55 }), 0, 1.6, zf + 0.0, g);
      box(4.6, 0.25, 2.2, std(0xdedad2, { rough: 0.6 }), 0, 3.05, zf + 1.05, g);
      cyl(0.16, 0.16, 2.5, 10, std(0xdedad2), -2.0, 1.9, zf + 1.9, g); cyl(0.16, 0.16, 2.5, 10, std(0xdedad2), 2.0, 1.9, zf + 1.9, g);
      // 계단
      var step = std(0xa8a49c, { rough: 0.9 });
      for (var k = 0; k < 3; k++) box(5.2 - k * 0.5, 0.22, 1.0, step, 0, 0.25 + k * 0.22, zf + 2.6 - k * 0.6, g);
      // 깃대 + 깃발
      var pole = std(0xd8d8de, { metal: 0.6, rough: 0.35 });
      cyl(0.06, 0.09, 6.6, 8, pole, 5.6, 3.44, 2.4, g);
      var flag = makeFlag(g, function (c, w, h) { c.fillStyle = '#c7261e'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0c040'; c.fillRect(0, h * 0.78, w, h * 0.22); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w * 0.45, h * 0.4, h * 0.2, 0, 7); c.fill(); }, 1.9, 1.2, 5.66, 6.1, 2.4);
      // 나무 · 가로등
      var leaf = std(0x1e3a26, { rough: 1, flat: true });
      [[-5.6, 2.2], [-6.4, -0.2], [6.6, -0.6]].forEach(function (p) { cyl(0.12, 0.15, 0.8, 6, std(0x4a3324), p[0], 0.54, p[1], g); mesh(new THREE.ConeGeometry(0.8, 2.0, 7), leaf, p[0], 1.9, p[1], g); });
      [[-3.4, 4.4], [3.4, 4.4]].forEach(function (p) { cyl(0.06, 0.08, 2.6, 8, pole, p[0], 1.44, p[1], g); glow(0xfff0d0, 1.4, p[0], 2.8, p[1], g); });
      var light = new THREE.PointLight(0xffe6c0, 26, 16, 1.5); light.position.set(0, 3.2, 3.6); g.add(light);
      return { light: light, baseI: 26, update: function (t) { flag(t); } };
    }

    /* =====================================================================
     * 6 교육혁신 경연 4위 · 피지컬 AI: 네온 격자 실험실 · 로봇개 · 드론 · 은메달
     * ===================================================================== */
    function zone6(s, g) {
      var gridT = canvasTex(512, 512, function (c, w, h) {
        c.fillStyle = '#05080e'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#18e0ff'; c.lineWidth = 2; c.shadowColor = '#18e0ff'; c.shadowBlur = 6;
        for (var i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke(); }
      });
      var gm = std(0xffffff, { map: gridT, emissive: 0xffffff, emissiveMap: gridT, ei: 0.7, rough: 0.6 });
      cyl(8, 8.15, 0.14, 48, [std(0x0b1420), gm, gm], 0, 0.07, 0, g);
      var ring = mesh(new THREE.RingGeometry(7.75, 8.0, 64), basic(0x18e0ff, { add: true, opacity: 0.85, side: THREE.DoubleSide }), 0, 0.15, 0, g); ring.rotation.x = -Math.PI / 2;
      // 로봇개(박스 조립, 다리 피벗)
      var dog = new THREE.Group(); dog.scale.setScalar(1.6); g.add(dog);
      var body = std(0xe8e8ea, { rough: 0.45, metal: 0.2 }), dark = std(0x24272d, { rough: 0.5 });
      box(1.6, 0.45, 0.6, body, 0, 0.95, 0, dog);
      box(1.2, 0.12, 0.5, dark, 0, 1.22, 0, dog);
      box(0.45, 0.32, 0.42, body, 0.95, 1.05, 0, dog);
      box(0.06, 0.08, 0.34, basic(0x18e0ff), 1.18, 1.08, 0, dog);
      var legs = [];
      [[0.62, 0.32], [0.62, -0.32], [-0.62, 0.32], [-0.62, -0.32]].forEach(function (p, k) {
        var hip = new THREE.Group(); hip.position.set(p[0], 0.85, p[1]); dog.add(hip);
        box(0.16, 0.45, 0.16, dark, 0, -0.2, 0, hip);
        var knee = new THREE.Group(); knee.position.set(0, -0.42, 0); hip.add(knee);
        box(0.12, 0.42, 0.12, body, 0, -0.2, 0, knee);
        legs.push({ hip: hip, knee: knee, ph: (k === 0 || k === 3) ? 0 : Math.PI });   // 대각 걸음(트롯)
      });
      // 드론
      var drone = new THREE.Group(); g.add(drone);
      box(0.6, 0.18, 0.6, std(0x2a2e36, { rough: 0.4 }), 0, 0, 0, drone);
      var arm1 = box(1.7, 0.06, 0.08, dark, 0, 0, 0, drone); arm1.rotation.y = Math.PI / 4;
      var arm2 = box(1.7, 0.06, 0.08, dark, 0, 0, 0, drone); arm2.rotation.y = -Math.PI / 4;
      var props = [];
      for (var k = 0; k < 4; k++) {
        var an = Math.PI / 4 + k * Math.PI / 2, px = Math.cos(an) * 0.6, pz = Math.sin(an) * 0.6;
        cyl(0.07, 0.07, 0.12, 8, dark, px, 0.06, pz, drone);
        var pr = box(0.6, 0.02, 0.06, std(0xaab4c0, { rough: 0.3 }), px, 0.14, pz, drone);
        props.push(pr);
      }
      var dGlow = glow(0x18e0ff, 1.2, 0, -0.2, 0, drone, 0.8);
      // 받침대 + 은메달(회전) + "4위"
      cyl(0.9, 1.1, 1.4, 20, std(0x141c28, { emissive: 0x0a2a3a, ei: 0.8 }), 0, 0.84, -3.8, g);
      cyl(1.0, 1.0, 0.06, 24, basic(0x18e0ff, { add: true, opacity: 0.8 }), 0, 1.56, -3.8, g);
      var medal = new THREE.Group(); medal.position.set(0, 3.5, -3.8); g.add(medal);
      var faceT = canvasTex(256, 256, function (c, w, h) {
        var gr = c.createRadialGradient(w * 0.4, h * 0.35, 10, w / 2, h / 2, w / 2);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#cfd5dc'); gr.addColorStop(1, '#8b939c');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#7a828b'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 22, 0, 7); c.stroke();
        c.font = '900 92px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#3b434c'; c.fillText('4위', w / 2, h / 2 + 4);
      });
      var silver = std(0xc8ced6, { metal: 0.6, rough: 0.3, emissive: 0x2a3038, ei: 1 });
      var faceM = std(0xffffff, { map: faceT, metal: 0.3, rough: 0.35, emissive: 0xffffff, emissiveMap: faceT, ei: 0.35 });
      var disc = mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.16, 40), [silver, faceM, faceM], 0, 0, 0, medal); disc.rotation.x = Math.PI / 2;
      var rib1 = box(0.35, 1.5, 0.04, std(0x1f4fbf, { emissive: 0x0a1a50 }), -0.25, 1.6, 0, medal); rib1.rotation.z = 0.25;
      var rib2 = box(0.35, 1.5, 0.04, std(0xc0303a, { emissive: 0x400a10 }), 0.25, 1.6, 0, medal); rib2.rotation.z = -0.25;
      glow(0xbfe8ff, 4.0, 0, 3.5, -4.0, g, 0.45);
      // 홀로그램 화면 2개(격자 · 파형, 글자 없음)
      var holoT = canvasTex(256, 160, function (c, w, h) {
        c.fillStyle = 'rgba(0,0,0,1)'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(24,224,255,0.9)'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
        c.lineWidth = 3; c.beginPath(); for (var x = 10; x < w - 10; x += 4) { var y = h / 2 + Math.sin(x * 0.08) * 26 * Math.sin(x * 0.013); x === 10 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
        c.fillStyle = 'rgba(24,224,255,0.5)'; for (var b = 0; b < 8; b++) c.fillRect(16 + b * 28, h - 30 - b * 3 % 17, 16, 18 + (b * 7) % 20);
      });
      var holos = [];
      [[-4.6, -2.0, 0.5], [4.6, -2.0, -0.5]].forEach(function (p) {
        var hm = mesh(new THREE.PlaneGeometry(2.6, 1.6), basic(0x9ff4ff, { map: holoT, add: true, opacity: 0.8, side: THREE.DoubleSide }), p[0], 2.4, p[1], g);
        hm.rotation.y = p[2]; holos.push(hm);
        cyl(0.5, 0.6, 0.25, 16, std(0x1a2330, { emissive: 0x0a3040 }), p[0], 0.27, p[1], g);
      });
      // 서버 랙
      box(1.0, 2.4, 0.8, std(0x161a20, { rough: 0.5 }), -6.2, 1.34, -2.8, g);
      var leds = box(0.7, 1.8, 0.02, basic(0x18e0ff, { add: true, opacity: 0.5 }), -6.2, 1.34, -2.39, g);
      var light = new THREE.PointLight(0x5fe8ff, 16, 14, 1.6); light.position.set(0, 4, 1); g.add(light);
      return {
        light: light, baseI: 16,
        update: function (t) {
          // 로봇개: 원(반지름 3.2)을 따라 걷기
          var w = t * 0.35, R = 3.2;
          dog.position.set(Math.cos(w) * R, 0.14, Math.sin(w) * R * 0.75 + 1.0);
          dog.rotation.y = -Math.atan2(Math.cos(w) * R * 0.75, -Math.sin(w) * R);
          var gait = t * 6.5;                         // 다리 스윙(위치 변화, 점멸 아님)
          for (var k = 0; k < legs.length; k++) {
            var L = legs[k], sw = Math.sin(gait + L.ph);
            L.hip.rotation.z = sw * 0.45; L.knee.rotation.z = -Math.max(0, Math.cos(gait + L.ph)) * 0.7;
          }
          dog.position.y = 0.14 + Math.abs(Math.sin(gait)) * 0.06;
          // 드론: 8자 호버링
          drone.position.set(Math.sin(t * 0.4) * 3.2, 4.6 + Math.sin(t * 1.3) * 0.25, Math.sin(t * 0.8) * 1.4 + 0.5);
          drone.rotation.y = t * 0.3; drone.rotation.z = Math.cos(t * 0.4) * 0.12;
          for (var j = 0; j < props.length; j++) props[j].rotation.y = t * (j % 2 ? -17 : 17);
          dGlow.material.opacity = 0.6 + 0.2 * Math.sin(t * 2);
          medal.rotation.y = t * 0.7; medal.position.y = 3.5 + Math.sin(t * 1.1) * 0.1;
          for (var h = 0; h < holos.length; h++) holos[h].material.opacity = 0.65 + 0.15 * Math.sin(t * 1.7 + h);
          leds.material.opacity = 0.35 + 0.2 * Math.sin(t * 2.4);
        }
      };
    }

    /* =====================================================================
     * 7 119 AI 챌린지 대상: 원형 무대 · 빛 고리 · 빛기둥 · 금 트로피 · 홀로그램 · 꽃가루
     * ===================================================================== */
    function zone7(s, g) {
      platform(g, 0x1c1a24, 0xffcf5a);
      cyl(5.0, 5.3, 0.6, 48, std(0x15131c, { rough: 0.5, metal: 0.3 }), 0, 0.44, 0, g);
      var ringM = basic(0xffd36a, { add: true, opacity: 0.9 });
      var r1 = mesh(new THREE.TorusGeometry(5.05, 0.06, 8, 96), ringM, 0, 0.75, 0, g); r1.rotation.x = Math.PI / 2;
      var ringM2 = basic(0xff9be0, { add: true, opacity: 0.7 });
      var r2 = mesh(new THREE.TorusGeometry(3.2, 0.05, 8, 72), ringM2, 0, 0.76, 0, g); r2.rotation.x = Math.PI / 2;
      var r3 = mesh(new THREE.TorusGeometry(1.6, 0.04, 8, 48), ringM, 0, 0.77, 0, g); r3.rotation.x = Math.PI / 2;
      // 빛기둥 6개(위로 옅어짐)
      var pillarT = canvasTex(8, 128, function (c, w, h) {
        var gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
      });
      var pillars = [];
      for (var k = 0; k < 6; k++) {
        var an = k / 6 * Math.PI * 2 + 0.3, px = Math.cos(an) * 4.4, pz = Math.sin(an) * 4.4;
        var pm = basic(k % 2 ? 0xffd36a : 0x9fd8ff, { map: pillarT, add: true, opacity: 0.5, side: THREE.DoubleSide });
        var pc = mesh(new THREE.CylinderGeometry(0.25, 0.4, 12, 12, 1, true), pm, px, 6.75, pz, g);
        cyl(0.4, 0.4, 0.1, 12, basic(k % 2 ? 0xffe39a : 0xcbe9ff), px, 0.8, pz, g);
        pillars.push(pc);
      }
      // 금 트로피(LatheGeometry)
      var pts = [[0, 0], [0.75, 0], [0.75, 0.12], [0.55, 0.18], [0.5, 0.45], [0.22, 0.55], [0.14, 0.75], [0.12, 1.05], [0.2, 1.2], [0.45, 1.35], [0.7, 1.7], [0.82, 2.2], [0.86, 2.5], [0.8, 2.52], [0.72, 2.2], [0.6, 1.8], [0.0, 1.5]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
      var gold = std(0xffc640, { metal: 0.55, rough: 0.28, emissive: 0x6a4200, ei: 0.9 });
      var trophy = new THREE.Group(); trophy.position.set(0, 0.74, -0.4); trophy.scale.setScalar(1.3); g.add(trophy);
      mesh(new THREE.LatheGeometry(pts, 40), gold, 0, 0.35, 0, trophy).material.side = THREE.DoubleSide;
      box(1.4, 0.35, 1.4, std(0x2a1d10, { rough: 0.5 }), 0, 0.17, 0, trophy);
      var h1 = mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 20, Math.PI * 1.2), gold, 0.82, 2.25, 0, trophy); h1.rotation.z = -Math.PI * 0.6;
      var h2 = mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 20, Math.PI * 1.2), gold, -0.82, 2.25, 0, trophy); h2.rotation.z = Math.PI * 0.6 + Math.PI;
      h2.rotation.set(0, 0, Math.PI * 1.6);
      glow(0xffd36a, 6, 0, 2.8, -0.6, g, 0.5);
      // 홀로그램 "대상"
      var holoT = canvasTex(512, 256, function (c, w, h) {
        c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
        c.font = '900 170px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.shadowColor = '#ffcf5a'; c.shadowBlur = 24; c.fillStyle = '#ffe9a8'; c.fillText('대상', w / 2, h / 2 + 8);
        c.shadowBlur = 0; c.fillStyle = 'rgba(0,0,0,0.28)'; for (var y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);   // 주사선
      });
      var holo = mesh(new THREE.PlaneGeometry(4.2, 2.1), basic(0xffffff, { map: holoT, add: true, opacity: 0.85, side: THREE.DoubleSide }), 0, 6.9, -0.6, g);
      // 꽃가루(Points 280)
      var CN = 280, cpos = new Float32Array(CN * 3), ccol = new Float32Array(CN * 3), cvel = [];
      var palette = [new THREE.Color(0xffd36a), new THREE.Color(0xff6aa8), new THREE.Color(0x6ad8ff), new THREE.Color(0xffffff), new THREE.Color(0x9cff8a)];
      for (var n = 0; n < CN; n++) { var c = palette[n % palette.length]; ccol[n * 3] = c.r; ccol[n * 3 + 1] = c.g; ccol[n * 3 + 2] = c.b; cvel.push(rnd() * 6.28, 0.7 + rnd() * 0.8, rnd()); }
      var cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cpos, 3)); cg.setAttribute('color', new THREE.BufferAttribute(ccol, 3)); disposables.push(cg);
      var cm = new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0 }); disposables.push(cm);
      var confetti = new THREE.Points(cg, cm); confetti.visible = false; confetti.frustumCulled = false; g.add(confetti);
      var cStart = -1, clock = 0, seeds = [];
      for (var q = 0; q < CN; q++) seeds.push((rnd() - 0.5) * 11, (rnd() - 0.5) * 9, rnd() * 3.5);
      var light = new THREE.PointLight(0xffe2a0, 22, 14, 1.5); light.position.set(0, 5, 2.5); g.add(light);
      return {
        light: light, baseI: 22,
        update: function (t) {
          clock = t;
          trophy.rotation.y = t * 0.5;
          holo.position.y = 6.9 + Math.sin(t * 1.0) * 0.12;
          holo.material.opacity = 0.88 + 0.12 * Math.sin(t * 1.9);
          holoT.offset.y = 0;
          r2.rotation.z = t * 0.4; r3.rotation.z = -t * 0.6;
          ringM.opacity = 0.75 + 0.2 * Math.sin(t * 1.6);
          for (var k = 0; k < pillars.length; k++) pillars[k].material.opacity = 0.35 + 0.2 * Math.sin(t * 1.2 + k);
          if (cStart >= 0) {
            var et = t - cStart, a = cg.attributes.position.array;
            confetti.visible = true;
            for (var n = 0; n < CN; n++) {
              var lt = Math.max(0, et - seeds[n * 3 + 2] * 0.4);
              a[n * 3] = seeds[n * 3] + Math.sin(lt * 2 + cvel[n * 3]) * 0.4;
              a[n * 3 + 1] = Math.max(0.8, 12 - lt * cvel[n * 3 + 1] * 1.6);
              a[n * 3 + 2] = seeds[n * 3 + 1] + Math.cos(lt * 1.7 + cvel[n * 3]) * 0.4;
            }
            cg.attributes.position.needsUpdate = true;
            cm.opacity = et < 0.5 ? et / 0.5 : clamp01(1 - (et - 8) / 2);
            if (et > 10) { cStart = -1; confetti.visible = false; }
          }
        },
        arrive: function () { cStart = clock; }
      };
    }

    /* ---------- 조립 ---------- */
    var makers = [zone0, zone1, zone2, zone3, zone4, zone5, zone6, zone7];
    stops.forEach(function (s, idx) {
      var i = s.i != null ? s.i : idx;
      var mk = makers[i]; if (!mk) return;
      var z;
      if (i === 0) z = zone0(s);
      else {
        var origin = s.pos.clone().addScaledVector(s.R, 12); origin.y = 0;
        var grp = placeGroup(origin, s.R.clone().negate());
        z = mk(s, grp); z.group = grp;
      }
      z.i = i;
      zones[i] = z;
    });

    var api = {
      groups: zones.map(function (z) { return z && z.group; }),
      update: function (time, dt, cur) {
        dt = Math.min(dt || 0.016, 0.1);
        if (fitters.length) fitters = fitters.filter(function (f) { return !f(); });
        for (var k = 0; k < zones.length; k++) {
          var z = zones[k]; if (!z) continue;
          var near = cur == null || Math.abs(k - cur) <= 2;
          if (z.light) { if (!near) z.light.intensity = 0; else if (k !== 3) z.light.intensity = z.baseI; }
          if (near && z.update) z.update(time, dt);
        }
      },
      onArrive: function (i) { var z = zones[i]; if (z && z.arrive) z.arrive(); },
      onLeave: function (i) { var z = zones[i]; if (z && z.leave) z.leave(); },
      dispose: function () {
        zones.forEach(function (z) { if (z && z.group) scene.remove(z.group); });
        disposables.forEach(function (d) { if (d && d.dispose) d.dispose(); });
      }
    };
    return api;
  }

  window.PTZones = { build: build };
})();
