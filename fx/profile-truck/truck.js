/* 한국 소방 펌프차(인천소방) — 강사 프로필 3D 화면용. 코드(지오메트리 + 캔버스 텍스처)로만 그린다.
 *
 * 사용: window.PTTruck.build(THREE, { logo, eagle, w119 }) → { group, ladderPivot, update(time, dist, moving) }
 *  - 좌표: 차 앞 = 로컬 +Z, 위 = +Y, 바닥 y = 0, 차 중심이 원점. 길이 약 8.5 · 폭 2.5 · 높이 약 3.3(경광등 포함).
 *  - tex 의 텍스처는 아직 로드 중이어도 된다(로드되면 그대로 보인다). 없는 항목은 건너뛴다.
 *  - ladderPivot.rotation.x: 0 = 접힘, **음수일수록 사다리 앞끝이 위로 들린다**(예: -0.6 ≈ 34°).
 *  - update: 바퀴 회전(dist / 반지름), 경광등 빨강·파랑 교대 1.2Hz(1초에 3번 이하, 접근성),
 *    moving = false 이면 둘 다 천천히 맥동한다.
 *  - 그림자맵을 쓰지 않는다(차 아래 반투명 블롭 그림자만). 메시 약 60개.
 */
(function () {
  'use strict';

  function canvasTex(THREE, w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function build(THREE, tex) {
    tex = tex || {};
    var group = new THREE.Group();
    group.name = 'PTTruck';

    // ---- 치수 ----
    var W = 2.5, HW = W / 2;
    var FRONT = 4.2, BACK = -4.2;      // 차 앞 · 뒤 끝(z)
    var CAB_BACK = 2.15;               // 캡 뒤 = 장비실 앞
    var BODY_BOT = 1.0;                // 차체 박스 아래(바퀴 위)
    var CAB_TOP = 2.85, BODY_TOP = 2.95;
    var WR = 0.52, WT = 0.36;          // 바퀴 반지름 · 폭
    var AXLES = [2.95, -1.55, -2.75];
    var WX = HW - WT / 2 - 0.02;       // 바퀴 중심 x

    // ---- 재질 ----
    var red = new THREE.MeshStandardMaterial({ color: 0xc8102e, metalness: 0.3, roughness: 0.45 });
    var white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, metalness: 0.1, roughness: 0.5 });
    var dark = new THREE.MeshStandardMaterial({ color: 0x1c1d22, metalness: 0.4, roughness: 0.6 });
    var chrome = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.85, roughness: 0.25 });
    var darkChrome = new THREE.MeshStandardMaterial({ color: 0x3a3e46, metalness: 0.8, roughness: 0.3 });
    var glass = new THREE.MeshStandardMaterial({ color: 0x0d1a33, metalness: 0.6, roughness: 0.12 });
    var tire = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.05, roughness: 0.9 });
    var headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 1.6, roughness: 0.2 });
    var tailMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 0.9, roughness: 0.3 });
    var redLamp = new THREE.MeshStandardMaterial({ color: 0x661010, emissive: 0xff1a1a, emissiveIntensity: 0.2, roughness: 0.25, transparent: true, opacity: 0.95 });
    var blueLamp = new THREE.MeshStandardMaterial({ color: 0x102266, emissive: 0x2a5bff, emissiveIntensity: 0.2, roughness: 0.25, transparent: true, opacity: 0.95 });

    function box(w, h, d, mat, x, y, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      group.add(m);
      return m;
    }
    // 텍스처 평면. side: 'R'(+x), 'L'(-x), 'F'(+z), 'B'(-z). 글자가 바깥에서 바르게 읽히게 돌린다.
    function decal(map, w, h, side, x, y, z, opts) {
      opts = opts || {};
      var mat = new THREE.MeshStandardMaterial({
        map: map, transparent: opts.transparent !== false, alphaTest: opts.alphaTest || 0.02,
        metalness: opts.metalness || 0.1, roughness: opts.roughness == null ? 0.5 : opts.roughness,
        polygonOffset: true, polygonOffsetFactor: -2
      });
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      if (side === 'R') m.rotation.y = Math.PI / 2;
      else if (side === 'L') m.rotation.y = -Math.PI / 2;
      else if (side === 'B') m.rotation.y = Math.PI;
      m.position.set(x, y, z);
      group.add(m);
      return m;
    }
    var E = 0.01; // 표면 바깥 띄움(z-fighting 방지)

    // ---- 차체 ----
    var cabLen = FRONT - CAB_BACK;
    box(W, CAB_TOP - BODY_BOT, cabLen, red, 0, (CAB_TOP + BODY_BOT) / 2, (FRONT + CAB_BACK) / 2);           // 캡
    box(W, BODY_TOP - BODY_BOT, CAB_BACK - BACK, red, 0, (BODY_TOP + BODY_BOT) / 2, (CAB_BACK + BACK) / 2); // 장비실
    box(1.7, 0.45, 8.0, dark, 0, 0.78, 0);                                                                   // 차대(프레임)
    // 바퀴 사이 아래 치마(빨강)
    function skirt(z0, z1) { box(W, 0.38, z1 - z0, red, 0, BODY_BOT - 0.19, (z0 + z1) / 2); }
    skirt(AXLES[1] + WR + 0.12, AXLES[0] - WR - 0.12);
    skirt(FRONT - 0.55, FRONT);
    skirt(BACK, AXLES[2] - WR - 0.12);
    // 앞 범퍼 · 뒤 범퍼
    box(W + 0.06, 0.28, 0.22, darkChrome, 0, 0.62, FRONT + 0.06);
    box(W, 0.2, 0.18, dark, 0, 0.6, BACK - 0.04);

    // 흰 가로 띠(양옆 + 앞 + 뒤를 감싸는 얇은 껍질)
    box(W + 2 * E, 0.42, FRONT - BACK + 2 * E, white, 0, 1.55, (FRONT + BACK) / 2);

    // 앞 유리(짙은 남색, 위가 뒤로 기울어짐)
    var ws = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.86, 0.05), glass);
    ws.position.set(0, 2.33, FRONT + 0.0);
    ws.rotation.x = -0.12;
    group.add(ws);
    // 옆 창(캡 양쪽)
    [1, -1].forEach(function (s) {
      box(0.04, 0.56, 1.1, glass, s * (HW + 0.005), 2.45, FRONT - 0.75);
    });
    // 백미러
    [1, -1].forEach(function (s) {
      box(0.08, 0.38, 0.14, dark, s * (HW + 0.22), 2.25, FRONT - 0.2);
    });

    // 그릴(어두운 크롬) + 독수리 휘장
    var grilleTex = canvasTex(THREE, 256, 128, function (g, w, h) {
      g.fillStyle = '#2b2f36'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5b616b';
      for (var y = 8; y < h; y += 16) g.fillRect(6, y, w - 12, 6);
    });
    var grilleMat = new THREE.MeshStandardMaterial({ map: grilleTex, metalness: 0.8, roughness: 0.3 });
    box(1.5, 0.62, 0.04, grilleMat, 0, 1.2, FRONT + 0.02);
    if (tex.eagle) decal(tex.eagle, 0.5, 0.53, 'F', 0, 1.62, FRONT + 0.04 + E, { metalness: 0.4, roughness: 0.35 });
    // 전조등(발광)
    [1, -1].forEach(function (s) { box(0.36, 0.2, 0.05, headMat, s * 0.98, 1.2, FRONT + 0.02); });

    // 장비실 롤업 셔터(은색 세로줄 — 셔터 가로 슬랫이 위아래로 쌓인 모양)
    var shutterTex = canvasTex(THREE, 64, 256, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, 16);
      g.fillStyle = '#c3c8cf'; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 16) {
        g.fillStyle = '#e6e9ed'; g.fillRect(0, y, w, 7);
        g.fillStyle = '#8b9099'; g.fillRect(0, y + 13, w, 3);
      }
    });
    shutterTex.wrapS = shutterTex.wrapT = THREE.RepeatWrapping;
    shutterTex.repeat.set(1, 3);
    var shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, metalness: 0.7, roughness: 0.35 });
    // 셔터: 흰 띠 위(1.75~2.8) 두 칸 · 아래(바퀴 사이) 한 칸
    var shutters = [
      { z0: 0.15, z1: 2.0, y0: 1.76, y1: 2.8 },
      { z0: -3.25, z1: 0.0, y0: 1.76, y1: 2.8 },
      { z0: AXLES[1] + WR + 0.2, z1: AXLES[0] - WR - 0.2, y0: 0.72, y1: 1.34 }
    ];
    shutters.forEach(function (r) {
      var w = r.z1 - r.z0, h = r.y1 - r.y0;
      // 한 메시로 양쪽을 덮는 얇은 박스(옆면만 보임)
      box(W + 2 * E, h, w, shutterMat, 0, (r.y0 + r.y1) / 2, (r.z0 + r.z1) / 2);
    });

    // 캡 문짝 로고(인천소방 119 원형 심벌)
    if (tex.logo) {
      decal(tex.logo, 0.5, 0.5, 'R', HW + E, 1.86, FRONT - 0.95);
      decal(tex.logo, 0.5, 0.5, 'L', -HW - E, 1.86, FRONT - 0.95);
    }
    // 흰 띠 위 119 글자(흰 배경) + "인천소방"
    var nameTex = canvasTex(THREE, 512, 128, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#c8102e';
      g.font = '900 96px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('\uC778\uCC9C\uC18C\uBC29', w / 2, h / 2 + 4); // '인천소방'(페이지 charset 과 무관하게)
    });
    ['R', 'L'].forEach(function (sd) {
      var s = sd === 'R' ? 1 : -1, x = s * (HW + 2 * E);
      if (tex.w119) {
        // 원본(160×118)에서 119 글자 부분만 UV 로 잘라 쓴다(텍스처 자체는 건드리지 않음)
        var m119 = decal(tex.w119, 0.8, 0.38, sd, x, 1.55, 0.85, { transparent: false });
        var uv = m119.geometry.attributes.uv;
        for (var k = 0; k < uv.count; k++) {
          uv.setXY(k, 0.14 + uv.getX(k) * 0.72, 0.24 + uv.getY(k) * 0.48);
        }
        uv.needsUpdate = true;
      }
      decal(nameTex, 1.6, 0.4, sd, s * (HW + 2 * E), 1.55, -1.55);
    });

    // 뒤판: 형광 연두 + 빨강 사선 반사띠(아래 절반)
    var chevTex = canvasTex(THREE, 512, 256, function (g, w, h) {
      g.fillStyle = '#ccff00'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e0102a';
      for (var x = -h; x < w + h; x += 80) {
        g.beginPath();
        g.moveTo(x, h); g.lineTo(x + 40, h); g.lineTo(x + 40 + h, 0); g.lineTo(x + h, 0);
        g.closePath(); g.fill();
      }
    });
    var chevMat = new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.4, emissive: 0x222200, polygonOffset: true, polygonOffsetFactor: -2 });
    var chev = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, 0.62), chevMat);
    chev.rotation.y = Math.PI; chev.position.set(0, 1.15, BACK - E); group.add(chev);
    // 뒤 셔터(위쪽)
    var rs = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 1.1), shutterMat);
    rs.rotation.y = Math.PI; rs.position.set(0, 2.3, BACK - E); group.add(rs);
    // 미등
    [1, -1].forEach(function (s) { box(0.18, 0.3, 0.04, tailMat, s * 1.08, 2.3, BACK - 0.02); });

    // ---- 지붕 경광등 바 ----
    box(2.0, 0.08, 0.36, dark, 0, CAB_TOP + 0.04, FRONT - 0.5);
    var lampR = box(0.95, 0.2, 0.32, redLamp, -0.49, CAB_TOP + 0.18, FRONT - 0.5);
    var lampB = box(0.95, 0.2, 0.32, blueLamp, 0.49, CAB_TOP + 0.18, FRONT - 0.5);
    var pRed = new THREE.PointLight(0xff2020, 0, 12, 2);
    pRed.position.set(-0.6, CAB_TOP + 0.45, FRONT - 0.5);
    var pBlue = new THREE.PointLight(0x3060ff, 0, 12, 2);
    pBlue.position.set(0.6, CAB_TOP + 0.45, FRONT - 0.5);
    group.add(pRed, pBlue);

    // ---- 사다리(지붕 위, 뒤쪽 축에 매달림) ----
    // 축: 장비실 지붕 뒤끝. 사다리는 축에서 앞(+z)으로 뻗는다.
    // rotation.x 가 음수면 앞끝이 위로 들린다: (0,0,1) → (0, -sinθ, cosθ).
    var ladderPivot = new THREE.Group();
    ladderPivot.name = 'ladderPivot';
    ladderPivot.position.set(0, BODY_TOP + 0.2, BACK + 0.25);
    group.add(ladderPivot);
    var LL = 6.0, LW = 0.9;
    [1, -1].forEach(function (s) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, LL), chrome);
      rail.position.set(s * LW / 2, 0, LL / 2 - 0.1);
      ladderPivot.add(rail);
    });
    var nR = 15;
    var rungs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, LW, 6), chrome, nR);
    var mtx = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    for (var i = 0; i < nR; i++) {
      mtx.compose(new THREE.Vector3(0, 0, 0.1 + i * (LL - 0.4) / (nR - 1)), q, new THREE.Vector3(1, 1, 1));
      rungs.setMatrixAt(i, mtx);
    }
    ladderPivot.add(rungs);
    // 받침(축 브래킷 · 앞 받침) — 차체에 고정
    box(1.1, 0.2, 0.16, dark, 0, BODY_TOP + 0.1, BACK + 0.25);
    box(1.1, 0.14, 0.12, dark, 0, BODY_TOP + 0.07, BACK + 5.4);

    // ---- 바퀴 6개 ----
    var hubTex = canvasTex(THREE, 128, 128, function (g, w, h) {
      g.fillStyle = '#c8ccd2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7d828a';
      g.beginPath(); g.arc(64, 64, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8eaee';
      g.beginPath(); g.arc(64, 64, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a3e46';
      for (var k = 0; k < 8; k++) {
        var a = k * Math.PI / 4;
        g.beginPath(); g.arc(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36, 6, 0, Math.PI * 2); g.fill();
      }
    });
    var hubMat = new THREE.MeshStandardMaterial({ map: hubTex, metalness: 0.75, roughness: 0.3 });
    var tireGeo = new THREE.CylinderGeometry(WR, WR, WT, 24);
    var hubGeo = new THREE.CylinderGeometry(WR * 0.6, WR * 0.6, WT + 0.02, 20);
    var wheels = [];
    AXLES.forEach(function (z) {
      [1, -1].forEach(function (s) {
        var wg = new THREE.Group();
        wg.position.set(s * WX, WR, z);
        var t = new THREE.Mesh(tireGeo, tire); t.rotation.z = Math.PI / 2;
        var hb = new THREE.Mesh(hubGeo, hubMat); hb.rotation.z = Math.PI / 2;
        wg.add(t, hb);
        group.add(wg);
        wheels.push(wg);
      });
    });
    // 바퀴집(어두운 안쪽) — 바퀴 위 차체 아래 그늘
    AXLES.forEach(function (z) { box(W - 0.02, 0.06, WR * 2 + 0.2, dark, 0, BODY_BOT - 0.03, z); });

    // ---- 블롭 그림자 ----
    var shTex = canvasTex(THREE, 128, 128, function (g, w, h) {
      var gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      gr.addColorStop(0, 'rgba(0,0,0,0.55)');
      gr.addColorStop(0.6, 'rgba(0,0,0,0.35)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.4, FRONT - BACK + 1.6),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.renderOrder = -1;
    group.add(shadow);

    // ---- 애니메이션 ----
    function update(time, dist, moving) {
      var spin = (dist || 0) / WR; // 앞(+z)으로 갈 때 바퀴 윗부분이 앞으로 → +x 축 양의 회전
      for (var i = 0; i < wheels.length; i++) wheels[i].rotation.x = spin;
      var r, b;
      if (moving) {
        var ph = (time * 1.2) % 1;          // 1.2Hz: 빨강 · 파랑이 반 주기씩 교대
        r = ph < 0.5 ? 1 : 0.08;
        b = ph < 0.5 ? 0.08 : 1;
      } else {
        var p = 0.5 + 0.5 * Math.sin(time * 1.6); // 정지: 천천히 맥동(약 0.25Hz)
        r = 0.15 + 0.35 * p;
        b = 0.15 + 0.35 * (1 - p);
      }
      redLamp.emissiveIntensity = 0.2 + 2.6 * r;
      blueLamp.emissiveIntensity = 0.2 + 2.6 * b;
      pRed.intensity = 14 * r;
      pBlue.intensity = 14 * b;
    }
    update(0, 0, false);

    return { group: group, ladderPivot: ladderPivot, update: update };
  }

  window.PTTruck = { build: build };
})();
