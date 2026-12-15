/* 한국 소방 펌프차(인천소방) — 강사 프로필 3D 화면용. 코드(지오메트리 + 캔버스 텍스처)로만 그린다.
 *
 * 사용: window.PTTruck.build(THREE, { logo, eagle, w119 }) → { group, ladderPivot, update(time, dist, moving) }
 *  - 좌표: 차 앞 = 로컬 +Z, 위 = +Y, 바닥 y = 0, 차 중심이 원점. 길이 약 8.5 · 폭 2.5 · 높이 약 3.3(경광등 포함).
 *  - tex 의 텍스처는 아직 로드 중이어도 된다(로드되면 그대로 보인다). 없는 항목은 건너뛴다.
 *  - ladderPivot.rotation.x: 0 = 접힘, **음수일수록 사다리 앞끝이 위로 들린다**(예: -0.6 ≈ 34°).
 *  - update: 바퀴 회전(dist / 반지름), 경광등 빨강·파랑 교대 1.2Hz(1초에 3번 이하, 접근성),
 *    moving = false 이면 둘 다 천천히 맥동한다.
 *  - 그림자맵을 쓰지 않는다(차 아래 블롭 그림자 + 바퀴 접지 그림자만).
 *  - 재질은 scene.environment(PMREM) 반사를 받도록 Physical/Standard 로 만든다(도장 clearcoat, 크롬 metalness 1).
 *  - 같은 재질의 부품은 한 지오메트리로 합쳐 그린다(메시 수 · 그리기 호출을 줄임).
 */
(function () {
  'use strict';

  // ---------- 캔버스 · 텍스처 ----------
  function canvasEl(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function canvasTex(THREE, w, h, draw, linear) {
    var c = canvasEl(w, h);
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  // 높이(회색) 캔버스 → 노멀맵. 높이 캔버스도 거칠기맵으로 쓸 수 있게 함께 돌려준다.
  function bumpTex(THREE, w, h, drawH, strength) {
    var c = canvasEl(w, h), g = c.getContext('2d');
    drawH(g, w, h);
    var src = g.getImageData(0, 0, w, h).data;
    var n = canvasEl(w, h), ng = n.getContext('2d'), out = ng.createImageData(w, h), d = out.data;
    function H(x, y) { x = (x + w) % w; y = (y + h) % h; return src[(y * w + x) * 4] / 255; }
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var nx = -(H(x + 1, y) - H(x - 1, y)) * strength;
        var ny = (H(x, y + 1) - H(x, y - 1)) * strength; // 캔버스 y 는 아래로, 텍스처 v 는 위로
        var l = Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4;
        d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
    }
    ng.putImageData(out, 0, 0);
    var nt = new THREE.CanvasTexture(n); nt.colorSpace = THREE.NoColorSpace; nt.anisotropy = 4;
    nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
    var ht = new THREE.CanvasTexture(c); ht.colorSpace = THREE.NoColorSpace;
    ht.wrapS = ht.wrapT = THREE.RepeatWrapping;
    return { normal: nt, height: ht };
  }

  function build(THREE, tex) {
    tex = tex || {};
    var V3 = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion, EU = THREE.Euler;
    var PI = Math.PI;
    var group = new THREE.Group();
    group.name = 'PTTruck';

    // ---------- 치수 ----------
    var W = 2.5, HW = W / 2;
    var FRONT = 4.2, BACK = -4.2;           // 차 앞 · 뒤 끝(z)
    var CAB_BACK = 1.75, BODY_FRONT = 1.68; // 캡 뒤 · 장비실 앞(사이 틈)
    var CAB_BOT = 0.70, BODY_BOT = 0.62;
    var CAB_TOP = 2.85, BODY_TOP = 2.95;
    var WR = 0.52, WT = 0.34;               // 바퀴 반지름 · 폭
    var AXLES = [3.0, -1.5, -2.7];          // 앞축 · 뒤 탠덤축(복륜)
    var RA = 0.64;                          // 바퀴집 반지름
    var WX = HW - WT / 2 - 0.03;            // 바깥 바퀴 중심 x

    // ---------- 재질 ----------
    var mats = {
      red: new THREE.MeshPhysicalMaterial({ color: 0xa8071a, metalness: 0.05, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
      white: new THREE.MeshPhysicalMaterial({ color: 0xf2f2ee, metalness: 0.0, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xeef0f3, metalness: 1, roughness: 0.15 }),
      reflector: new THREE.MeshStandardMaterial({ color: 0xf4f4f4, metalness: 1, roughness: 0.08, side: THREE.DoubleSide }),
      alu: new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 0.9, roughness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x17181c, metalness: 0.25, roughness: 0.55 }),
      seam: new THREE.MeshStandardMaterial({ color: 0x3a0308, metalness: 0.1, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      liner: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, metalness: 0.0, roughness: 0.95, side: THREE.DoubleSide }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x151515, metalness: 0.0, roughness: 0.9 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1320, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      frame: new THREE.MeshStandardMaterial({ color: 0x101114, metalness: 0.2, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff8a00, emissiveIntensity: 0.9, roughness: 0.25 }),
      head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 2.2, roughness: 0.2 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x7a0000, emissive: 0xff1010, emissiveIntensity: 0.9, roughness: 0.25 }),
      lens: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false })
    };

    // ---------- 지오메트리 도우미 ----------
    var buckets = {};
    function put(key, geo, m) { if (m) geo.applyMatrix4(m); (buckets[key] = buckets[key] || []).push(geo); return geo; }
    function T(x, y, z, rx, ry, rz, sx, sy, sz) {
      return new M4().compose(new V3(x, y, z), new Q().setFromEuler(new EU(rx || 0, ry || 0, rz || 0)),
        new V3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
    }
    function merge(list) {
      var total = 0;
      list = list.map(function (g) { var n = g.index ? g.toNonIndexed() : g; total += n.attributes.position.count; return n; });
      var P = new Float32Array(total * 3), N = new Float32Array(total * 3), U = new Float32Array(total * 2), o = 0;
      list.forEach(function (g) {
        var a = g.attributes, c = a.position.count;
        P.set(a.position.array, o * 3);
        if (a.normal) N.set(a.normal.array, o * 3);
        if (a.uv) U.set(a.uv.array, o * 2);
        o += c;
      });
      var r = new THREE.BufferGeometry();
      r.setAttribute('position', new THREE.BufferAttribute(P, 3));
      r.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      r.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      r.computeBoundingSphere();
      return r;
    }
    function rrectShape(w, h, r) {
      var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      r = Math.max(0.0005, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005));
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }
    // 모서리 둥근 상자(중심 원점)
    function rbox(w, h, d, r, segs) {
      r = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
      var depth = Math.max(d - 2 * r, 0.0005);
      var g = new THREE.ExtrudeGeometry(rrectShape(w - 2 * r, h - 2 * r, r * 0.6), {
        depth: depth, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: segs || 2, curveSegments: 3
      });
      g.translate(0, 0, -depth / 2);
      return g;
    }
    function rrectGeo(w, h, r) { return new THREE.ShapeGeometry(rrectShape(w, h, r), 4); }
    // 옆면(z,y) 프로필을 차 폭 방향(x)으로 밀어 만든다. 가장자리는 bevel 로 둥글게.
    function sideExtrude(shape, width, bevel, curveSeg) {
      var d = width - 2 * bevel;
      var g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curveSeg || 14 });
      g.applyMatrix4(new M4().set(0, 0, -1, d / 2, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); // (lx,ly,lz) → (x=-(lz-d/2), y, z=lx)
      return g;
    }
    function cylBetween(a, b, r, seg) {
      var d = new V3().subVectors(b, a), L = d.length();
      var g = new THREE.CylinderGeometry(r, r, L, seg || 8, 1);
      g.applyMatrix4(new M4().compose(a.clone().add(b).multiplyScalar(0.5), new Q().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1)));
      return g;
    }
    // 옆면 평면: s = +1(+x 면) / -1(-x 면). 바깥에서 글자가 바르게 읽힌다(+x 면에서 평면 +x = 차 뒤쪽).
    function sideM(s, x, y, z) { return T(x, y, z, 0, s * PI / 2, 0); }
    function scaleUV(g, su, sv, ou, ov) {
      var uv = g.attributes.uv;
      for (var k = 0; k < uv.count; k++) uv.setXY(k, (ou || 0) + uv.getX(k) * su, (ov || 0) + uv.getY(k) * sv);
      uv.needsUpdate = true;
      return g;
    }
    function mirrorX(g) { // 좌우 뒤집기(감김 방향도 되돌림)
      g.scale(-1, 1, 1);
      g = g.index ? g.toNonIndexed() : g;
      var attrs = [g.attributes.position, g.attributes.normal, g.attributes.uv];
      for (var i = 0; i < g.attributes.position.count; i += 3) {
        attrs.forEach(function (a) {
          if (!a) return;
          var s = a.itemSize, A = a.array;
          for (var c = 0; c < s; c++) { var t = A[(i + 1) * s + c]; A[(i + 1) * s + c] = A[(i + 2) * s + c]; A[(i + 2) * s + c] = t; }
        });
      }
      return g;
    }
    var E = 0.004; // 표면 바깥 띄움

    // ---------- 텍스처(코드로) ----------
    // 체크 무늬 알루미늄(디딤판)
    var chk = bumpTex(THREE, 128, 128, function (g, w, h) {
      g.fillStyle = '#404040'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f0f0f0';
      for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) {
        g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.rotate((x + y) % 2 ? PI / 4 : -PI / 4);
        g.beginPath(); g.ellipse(0, 0, 13, 3.2, 0, 0, PI * 2); g.fill(); g.restore();
      }
    }, 6);
    mats.checker = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.95, roughness: 0.45, normalMap: chk.normal, roughnessMap: chk.height });
    mats.checker.normalScale.set(1.2, 1.2);

    // 롤업 셔터(가로 슬랫) — v 1 = 슬랫 1개
    var slatH = bumpTex(THREE, 16, 64, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#202020'); gr.addColorStop(0.12, '#c0c0c0'); gr.addColorStop(0.5, '#ffffff');
      gr.addColorStop(0.85, '#b0b0b0'); gr.addColorStop(1, '#202020');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, 3);
    var slatC = canvasTex(THREE, 16, 64, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#6d7279'); gr.addColorStop(0.15, '#d4d8dd'); gr.addColorStop(0.55, '#eef0f2');
      gr.addColorStop(0.9, '#b9bec5'); gr.addColorStop(1, '#5d6168');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    slatC.wrapS = slatC.wrapT = THREE.RepeatWrapping;
    mats.shutter = new THREE.MeshStandardMaterial({ map: slatC, normalMap: slatH.normal, metalness: 0.85, roughness: 0.32, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

    // 그릴 바탕(벌집 망)
    var honey = bumpTex(THREE, 64, 64, function (g, w, h) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000000';
      for (var y = 0; y < 4; y++) for (var x = 0; x < 5; x++) { g.beginPath(); g.arc(x * 16 + (y % 2) * 8, y * 16 + 8, 5.5, 0, PI * 2); g.fill(); }
    }, 4);
    mats.grille = new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.6, roughness: 0.45, normalMap: honey.normal, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

    // 사이렌 스피커 망
    var spk = canvasTex(THREE, 128, 64, function (g, w, h) {
      g.fillStyle = '#2a2c30'; g.fillRect(0, 0, w, h); g.fillStyle = '#050505';
      for (var y = 6; y < h; y += 8) for (var x = 6 + (y % 16 ? 4 : 0); x < w; x += 8) { g.beginPath(); g.arc(x, y, 2.4, 0, PI * 2); g.fill(); }
    });
    mats.speaker = new THREE.MeshStandardMaterial({ map: spk, metalness: 0.5, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

    // 호스(감긴 노랑 호스)
    var hoseB = bumpTex(THREE, 32, 64, function (g, w, h) {
      for (var y = 0; y < h; y += 8) { var gr = g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#000'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, y, w, 8); }
    }, 3);
    mats.hose = new THREE.MeshStandardMaterial({ color: 0xe8d9a8, roughness: 0.75, metalness: 0, normalMap: hoseB.normal });

    // 타이어 트레드(러그 홈) — u = 둘레, v = 단면
    var tread = bumpTex(THREE, 512, 64, function (g, w, h) {
      g.fillStyle = '#c0c0c0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#101010';
      var n = 40, step = w / n;
      for (var i = 0; i < n; i++) {
        var x = i * step;
        g.beginPath(); g.moveTo(x, h * 0.22); g.lineTo(x + 5, h * 0.22); g.lineTo(x + 9, h * 0.47); g.lineTo(x + 4, h * 0.47); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(x + step / 2, h * 0.53); g.lineTo(x + step / 2 + 5, h * 0.53); g.lineTo(x + step / 2 + 1, h * 0.78); g.lineTo(x + step / 2 - 4, h * 0.78); g.closePath(); g.fill();
      }
      g.fillStyle = '#a0a0a0'; g.fillRect(0, h * 0.06, w, 2); g.fillRect(0, h * 0.92, w, 2);
    }, 5);
    mats.rubber.normalMap = tread.normal;
    mats.rubber.normalScale.set(1.4, 1.4);

    // 림(은색 강철 휠 · 통풍 구멍)
    var rimTex = canvasTex(THREE, 256, 64, function (g, w, h) {
      g.fillStyle = '#e4e7ea'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1a1b1e';
      for (var k = 0; k < 8; k++) { g.beginPath(); g.ellipse((k + 0.5) * w / 8, h * 0.47, 9, 5, 0, 0, PI * 2); g.fill(); }
    });
    var rimMat = new THREE.MeshStandardMaterial({ map: rimTex, metalness: 0.75, roughness: 0.28 });

    // ================= 차체 =================
    // 캡(옆 프로필: 앞바퀴집 · 앞면 경사 · 둥근 지붕)
    (function () {
      var b = 0.08, s = new THREE.Shape();
      var yb = CAB_BOT + b, zb = CAB_BACK + b, zf = FRONT - b, yt = CAB_TOP - b;
      var ra = RA + b, ac = AXLES[0], ah = yb - WR, adz = Math.sqrt(ra * ra - ah * ah), aa = Math.asin(ah / ra);
      s.moveTo(zb + 0.04, yb);
      s.lineTo(ac - adz, yb);
      s.absarc(ac, WR, ra, PI - aa, aa, true);
      s.lineTo(zf - 0.06, yb); s.quadraticCurveTo(zf, yb, zf, yb + 0.06);
      s.lineTo(zf, 1.9); s.quadraticCurveTo(zf, 1.98, zf - 0.03, 2.05);
      s.lineTo(zf - 0.29, 2.62); s.quadraticCurveTo(zf - 0.36, yt, zf - 0.56, yt);
      s.lineTo(zb + 0.14, yt); s.quadraticCurveTo(zb, yt, zb, yt - 0.14);
      s.lineTo(zb, yb + 0.04); s.quadraticCurveTo(zb, yb, zb + 0.04, yb);
      put('red', sideExtrude(s, W, b, 16));
    })();
    // 장비실(옆 프로필: 뒤 탠덤 바퀴집)
    (function () {
      var b = 0.06, s = new THREE.Shape();
      var yb = BODY_BOT + b, zb = BACK + b, zf = BODY_FRONT - b, yt = BODY_TOP - b;
      var ra = RA + b, a1 = AXLES[1], a2 = AXLES[2], ah = yb - WR, adz = Math.sqrt(ra * ra - ah * ah), aa = Math.asin(ah / ra);
      s.moveTo(zb + 0.05, yb);
      s.lineTo(a2 - adz, yb);
      s.absarc(a2, WR, ra, PI - aa, PI / 2, true);
      s.lineTo(a1, WR + ra);
      s.absarc(a1, WR, ra, PI / 2, aa, true);
      s.lineTo(zf - 0.05, yb); s.quadraticCurveTo(zf, yb, zf, yb + 0.05);
      s.lineTo(zf, yt - 0.1); s.quadraticCurveTo(zf, yt, zf - 0.1, yt);
      s.lineTo(zb + 0.1, yt); s.quadraticCurveTo(zb, yt, zb, yt - 0.1);
      s.lineTo(zb, yb + 0.05); s.quadraticCurveTo(zb, yb, zb + 0.05, yb);
      put('red', sideExtrude(s, W, b, 16));
    })();
    // 캡과 장비실 사이 틈(어두운 판)
    put('dark', new THREE.BoxGeometry(W - 0.16, CAB_TOP - 0.85, 0.06), T(0, (CAB_TOP + 0.85) / 2, (CAB_BACK + BODY_FRONT) / 2));

    // 바퀴집 안쪽 라이너(검정) · 펜더 아치 트림(검정 고무) · 흙받이
    function liner(zc) {
      put('liner', new THREE.CylinderGeometry(RA - 0.01, RA - 0.01, W - 0.1, 20, 1, true, 0.12, PI - 0.24), T(0, WR, zc, 0, 0, PI / 2));
    }
    liner(AXLES[0]); liner(AXLES[1]); liner(AXLES[2]);
    put('liner', new THREE.PlaneGeometry(W - 0.1, AXLES[1] - AXLES[2]), T(0, WR + RA - 0.02, (AXLES[1] + AXLES[2]) / 2, PI / 2, 0, 0));
    function archRing(centers, yb, r1, r2) {
      var s = new THREE.Shape(), h = yb - WR;
      var a1 = Math.asin(h / r1), a2 = Math.asin(h / r2), c0 = centers[0], c1 = centers[centers.length - 1];
      s.moveTo(c0 - Math.sqrt(r2 * r2 - h * h), yb);
      if (centers.length === 1) {
        s.absarc(c0, WR, r2, PI - a2, a2, true);
        s.lineTo(c0 + Math.sqrt(r1 * r1 - h * h), yb);
        s.absarc(c0, WR, r1, a1, PI - a1, false);
      } else {
        s.absarc(c0, WR, r2, PI - a2, PI / 2, true); s.lineTo(c1, WR + r2);
        s.absarc(c1, WR, r2, PI / 2, a2, true);
        s.lineTo(c1 + Math.sqrt(r1 * r1 - h * h), yb);
        s.absarc(c1, WR, r1, a1, PI / 2, false); s.lineTo(c0, WR + r1);
        s.absarc(c0, WR, r1, PI / 2, PI - a1, false);
      }
      s.closePath();
      [HW + 0.03, -(HW - 0.02)].forEach(function (c) {
        var g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 14 });
        g.applyMatrix4(new M4().set(0, 0, -1, c, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
        put('dark', g);
      });
    }
    archRing([AXLES[0]], CAB_BOT + 0.02, RA - 0.01, RA + 0.07);
    archRing([AXLES[2], AXLES[1]], BODY_BOT + 0.02, RA - 0.01, RA + 0.07);
    [1, -1].forEach(function (s) {
      put('liner', new THREE.BoxGeometry(0.4, 0.5, 0.025), T(s * (WX - 0.02), 0.42, AXLES[0] - RA - 0.06));
      put('liner', new THREE.BoxGeometry(0.7, 0.4, 0.025), T(s * (WX - 0.17), 0.43, AXLES[2] - RA - 0.06));
    });

    // 차대 · 아래 부품
    put('dark', new THREE.BoxGeometry(0.95, 0.24, 7.7), T(0, 0.56, -0.1));
    put('dark', new THREE.BoxGeometry(1.9, 0.12, 0.12), T(0, 0.5, -2.1));
    put('dark', rbox(0.5, 0.36, 0.9, 0.06), T(0.62, 0.55, 0.9));
    put('alu', new THREE.CylinderGeometry(0.2, 0.2, 0.9, 16), T(-0.62, 0.52, 0.9, PI / 2, 0, 0));

    // ---- 흰 띠 ----
    var STR_Y0 = 1.32, STR_Y1 = 1.6;
    [1, -1].forEach(function (s) {
      put('white', new THREE.PlaneGeometry(FRONT - BACK - 0.16, STR_Y1 - STR_Y0), sideM(s, s * (HW + E), (STR_Y0 + STR_Y1) / 2, 0));
    });

    // ---- 셰브런(형광 연두 + 빨강 사선) ----
    var chevTex = canvasTex(THREE, 256, 128, function (g, w, h) {
      g.fillStyle = '#c8ff00'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e0102a';
      for (var x = -h; x < w + h; x += 128) {
        g.beginPath(); g.moveTo(x, h); g.lineTo(x + 64, h); g.lineTo(x + 64 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill();
      }
    });
    chevTex.wrapS = chevTex.wrapT = THREE.RepeatWrapping;
    var chevMat = new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.35, metalness: 0.1, emissive: 0x1a2000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var chevGeos = [];
    function chevPlane(w, h, m, flip) {
      var g = new THREE.PlaneGeometry(w, h);
      scaleUV(g, (flip ? -1 : 1) * w / h / 2, 1);
      g.applyMatrix4(m); chevGeos.push(g);
    }
    // 뒷면: 가운데서 만나는 ∧ 모양(좌우 대칭)
    [1, -1].forEach(function (s) { chevPlane(1.16, 0.7, T(s * 0.59, 1.12, BACK - E, 0, PI, 0), s > 0); });
    // 옆 아래(바퀴 사이 · 뒤 돌출부)
    [1, -1].forEach(function (s) {
      var x = s * (HW + E), za = AXLES[1] + RA + 0.12, zb = BODY_FRONT - 0.1, zc = BACK + 0.12, zd = AXLES[2] - RA - 0.12;
      chevPlane(zb - za, 0.16, sideM(s, x, BODY_BOT + 0.12, (za + zb) / 2), s < 0);
      chevPlane(zd - zc, 0.16, sideM(s, x, BODY_BOT + 0.12, (zc + zd) / 2), s < 0);
    });
    var chev = new THREE.Mesh(merge(chevGeos), chevMat); chev.name = 'truck-chevron'; group.add(chev);

    // ---- 앞 유리 · 옆 창 ----
    (function () {
      var z0 = FRONT, y0 = 2.0, z1 = FRONT - 0.3, y1 = 2.7;
      var th = Math.atan2(z0 - z1, y1 - y0), len = Math.hypot(z0 - z1, y1 - y0);
      var nz = Math.cos(th), ny = Math.sin(th);
      var cz = (z0 + z1) / 2 - 0.02, cy = (y0 + y1) / 2;
      put('frame', rrectGeo(W - 0.16, len - 0.02, 0.08), T(0, cy + ny * 0.004, cz + nz * 0.004, -th, 0, 0));
      put('glass', rrectGeo(W - 0.3, len - 0.14, 0.06), T(0, cy + ny * 0.008, cz + nz * 0.008, -th, 0, 0));
      [1, -1].forEach(function (s) { // 와이퍼
        put('dark', new THREE.BoxGeometry(0.78, 0.022, 0.022), T(s * 0.42 - 0.05, y0 + 0.1 + ny * 0.03, z0 - 0.06 + nz * 0.03, -th, 0, s * 0.12));
      });
    })();
    [1, -1].forEach(function (s) {
      var x = s * (HW + E);
      // 앞문 창: 앞쪽 위가 앞유리 경사를 따른다. 평면 +x 가 차 앞이 되도록 오른쪽(+x 면)은 좌우를 뒤집는다.
      var fw = new THREE.Shape();
      fw.moveTo(-0.45, -0.28); fw.lineTo(0.36, -0.28); fw.quadraticCurveTo(0.44, -0.28, 0.43, -0.2);
      fw.lineTo(0.24, 0.27); fw.quadraticCurveTo(0.22, 0.3, 0.17, 0.3); fw.lineTo(-0.41, 0.3);
      fw.quadraticCurveTo(-0.45, 0.3, -0.45, 0.26); fw.closePath();
      var fwG = new THREE.ShapeGeometry(fw, 4), fwF = new THREE.ShapeGeometry(fw, 4);
      fwF.scale(1.09, 1.13, 1);
      if (s > 0) { fwG = mirrorX(fwG); fwF = mirrorX(fwF); }
      put('frame', fwF, sideM(s, x, 2.34, 3.4));
      put('glass', fwG, sideM(s, x + s * E, 2.34, 3.4));
      put('frame', rrectGeo(0.84, 0.66, 0.07), sideM(s, x, 2.34, 2.3));     // 뒷문 창
      put('glass', rrectGeo(0.76, 0.58, 0.05), sideM(s, x + s * E, 2.34, 2.3));
    });

    // ---- 문틈 · 손잡이 · 디딤판 · 손잡이 봉 ----
    [1, -1].forEach(function (s) {
      var x = s * (HW + 0.003);
      function seamV(z, y0, y1) { put('seam', new THREE.BoxGeometry(0.008, y1 - y0, 0.016), T(x, (y0 + y1) / 2, z)); }
      function seamH(y, z0, z1) { put('seam', new THREE.BoxGeometry(0.008, 0.016, z1 - z0), T(x, y, (z0 + z1) / 2)); }
      seamV(1.83, 1.3, 2.74); seamV(2.86, 1.3, 2.74); seamV(3.93, 1.3, 2.0);
      seamH(1.3, 1.83, 2.34); seamH(1.3, 3.66, 3.93); seamH(2.74, 1.83, 3.62);
      put('chrome', rbox(0.035, 0.045, 0.18, 0.015), T(s * (HW + 0.018), 1.98, 2.98));
      put('chrome', rbox(0.035, 0.045, 0.18, 0.015), T(s * (HW + 0.018), 1.98, 1.96));
      put('chrome', cylBetween(new V3(s * (HW + 0.05), 1.45, 1.79), new V3(s * (HW + 0.05), 2.4, 1.79), 0.018, 8));
      [1.45, 2.4].forEach(function (y) { put('chrome', new THREE.BoxGeometry(0.06, 0.03, 0.03), T(s * (HW + 0.025), y, 1.79)); });
      [[1.0, 0.16], [0.6, 0.24]].forEach(function (st) { // 디딤판 2단(체크 알루미늄)
        var xc = s * (HW - 0.02 + st[1] / 2);
        put('checker', new THREE.BoxGeometry(st[1], 0.035, 0.44), T(xc, st[0], 2.06));
        put('dark', new THREE.BoxGeometry(st[1], 0.06, 0.02), T(xc, st[0] - 0.04, 2.06 - 0.22));
        put('dark', new THREE.BoxGeometry(st[1], 0.06, 0.02), T(xc, st[0] - 0.04, 2.06 + 0.22));
      });
    });

    // ---- 사이드미러(팔 + 거울) ----
    [1, -1].forEach(function (s) {
      var hx = s * (HW + 0.3), hz = FRONT - 0.18;
      put('chrome', cylBetween(new V3(s * (HW - 0.02), 2.6, FRONT - 0.35), new V3(hx, 2.62, hz), 0.017, 8));
      put('chrome', cylBetween(new V3(s * (HW - 0.02), 1.95, FRONT - 0.25), new V3(hx, 2.02, hz), 0.017, 8));
      put('dark', rbox(0.08, 0.52, 0.2, 0.035), T(hx, 2.32, hz));
      put('chrome', new THREE.PlaneGeometry(0.16, 0.46), T(hx, 2.32, hz - 0.101, 0, PI, 0));
      put('dark', rbox(0.07, 0.17, 0.17, 0.03), T(hx - s * 0.02, 1.9, hz + 0.03));
    });

    // ---- 앞면: 그릴 · 휘장 · 전조등 · 범퍼 · 사이렌 스피커 ----
    put('grille', scaleUV(new THREE.PlaneGeometry(1.2, 0.58), 8, 4), T(0, 1.24, FRONT + E));
    for (var gi = 0; gi < 6; gi++) put('chrome', rbox(1.18, 0.034, 0.03, 0.012), T(0, 1.0 + gi * 0.096, FRONT + 0.02));
    put('chrome', rbox(1.3, 0.045, 0.05, 0.02), T(0, 1.55, FRONT + 0.02));
    put('chrome', rbox(1.3, 0.045, 0.05, 0.02), T(0, 0.95, FRONT + 0.02));
    [1, -1].forEach(function (s) { put('chrome', rbox(0.045, 0.64, 0.05, 0.02), T(s * 0.63, 1.25, FRONT + 0.02)); });
    var cupPts = [];
    for (var ci = 0; ci <= 6; ci++) { var rr = 0.012 + ci * 0.012; cupPts.push(new THREE.Vector2(rr, rr * rr * 5)); }
    [1, -1].forEach(function (s) {
      put('dark', rbox(0.48, 0.28, 0.1, 0.04), T(s * 0.92, 1.2, FRONT - 0.01));
      [0.81, 1.03].forEach(function (hx) {
        put('reflector', new THREE.LatheGeometry(cupPts, 16), T(s * hx, 1.2, FRONT + 0.004, PI / 2, 0, 0));
        put('head', new THREE.SphereGeometry(0.022, 8, 6), T(s * hx, 1.2, FRONT + 0.03));
      });
      put('lens', rbox(0.46, 0.26, 0.03, 0.012), T(s * 0.92, 1.2, FRONT + 0.05));
      put('amber', rbox(0.16, 0.07, 0.03, 0.012), T(s * 0.95, 1.4, FRONT + 0.01)); // 방향지시등
    });
    put('chrome', rbox(W + 0.1, 0.32, 0.24, 0.08, 3), T(0, 0.66, FRONT + 0.06)); // 범퍼(크롬)
    put('dark', rbox(W - 0.1, 0.1, 0.2, 0.03), T(0, 0.45, FRONT + 0.03));
    [1, -1].forEach(function (s) { // 안개등
      put('dark', new THREE.CylinderGeometry(0.065, 0.065, 0.04, 16), T(s * 0.88, 0.66, FRONT + 0.18, PI / 2, 0, 0));
      put('head', new THREE.CylinderGeometry(0.048, 0.048, 0.02, 16), T(s * 0.88, 0.66, FRONT + 0.2, PI / 2, 0, 0));
    });
    put('dark', rbox(0.4, 0.2, 0.08, 0.03), T(0, 0.66, FRONT + 0.2));          // 사이렌 스피커
    put('speaker', new THREE.PlaneGeometry(0.34, 0.15), T(0, 0.66, FRONT + 0.242));

    // ---- 장비실 셔터(프레임 + 슬랫 + 크롬 손잡이 바) ----
    var shutters = [
      { z0: -4.05, z1: -2.18, y0: 1.76, y1: 2.82 },
      { z0: -2.08, z1: -0.22, y0: 1.76, y1: 2.82 },
      { z0: -0.12, z1: 1.55, y0: 1.76, y1: 2.82 },
      { z0: AXLES[1] + RA + 0.14, z1: 1.55, y0: 0.94, y1: 1.24 },
      { z0: BACK + 0.15, z1: AXLES[2] - RA - 0.14, y0: 0.94, y1: 1.24 }
    ];
    [1, -1].forEach(function (s) {
      var x = s * (HW + E);
      shutters.forEach(function (r) {
        var w = r.z1 - r.z0, h = r.y1 - r.y0, zc = (r.z0 + r.z1) / 2, yc = (r.y0 + r.y1) / 2;
        put('frame', rrectGeo(w + 0.06, h + 0.06, 0.04), sideM(s, x, yc, zc));
        put('shutter', scaleUV(new THREE.PlaneGeometry(w, h), Math.max(1, w), h / 0.055), sideM(s, x + s * E, yc, zc));
        var hy = r.y0 + Math.min(0.07, h * 0.25);
        put('chrome', cylBetween(new V3(s * (HW + 0.04), hy, r.z0 + 0.12), new V3(s * (HW + 0.04), hy, r.z1 - 0.12), 0.014, 8));
        [r.z0 + 0.12, r.z1 - 0.12].forEach(function (z) { put('dark', new THREE.BoxGeometry(0.05, 0.03, 0.03), T(s * (HW + 0.02), hy, z)); });
      });
    });
    // ---- 차 옆 표시등(주황) ----
    [1, -1].forEach(function (s) {
      [1.5, 0.35, AXLES[1] + RA + 0.25, BACK + 0.2].forEach(function (z) {
        put('amber', rbox(0.03, 0.05, 0.12, 0.012), T(s * (HW + 0.012), 0.87, z));
      });
      put('amber', rbox(0.03, 0.06, 0.12, 0.012), T(s * (HW + 0.012), 1.05, FRONT - 0.2));
    });

    // ---- 뒷면 ----
    put('frame', rrectGeo(1.86, 1.12, 0.05), T(0, 2.25, BACK - E, 0, PI, 0));
    put('shutter', scaleUV(new THREE.PlaneGeometry(1.8, 1.06), 2, 1.06 / 0.055), T(0, 2.25, BACK - 2 * E, 0, PI, 0));
    put('chrome', cylBetween(new V3(-0.75, 1.8, BACK - 0.04), new V3(0.75, 1.8, BACK - 0.04), 0.016, 8));
    [1, -1].forEach(function (s) {
      put('dark', rbox(0.18, 0.72, 0.06, 0.025), T(s * 1.08, 2.2, BACK - 0.01));
      put('tail', rbox(0.13, 0.2, 0.03, 0.012), T(s * 1.08, 2.42, BACK - 0.04));
      put('amber', rbox(0.13, 0.17, 0.03, 0.012), T(s * 1.08, 2.2, BACK - 0.04));
      put('head', rbox(0.13, 0.13, 0.03, 0.012), T(s * 1.08, 2.0, BACK - 0.04));
      put('tail', rbox(0.1, 0.06, 0.03, 0.01), T(s * 1.0, 0.68, BACK - 0.02));
    });
    put('checker', rbox(W - 0.4, 0.05, 0.32, 0.015), T(0, 0.5, BACK - 0.14)); // 뒤 디딤판
    put('dark', new THREE.BoxGeometry(W - 0.5, 0.12, 0.26), T(0, 0.42, BACK - 0.11));

    // ---- 지붕: 난간 · 호스 릴 · 사다리 받침 ----
    [1, -1].forEach(function (s) {
      var x = s * 1.14, y = BODY_TOP + 0.17;
      put('chrome', cylBetween(new V3(x, y, -4.0), new V3(x, y, 1.45), 0.02, 8));
      for (var p = 0; p < 5; p++) {
        var z = -4.0 + p * (5.45 / 4);
        put('chrome', cylBetween(new V3(x, BODY_TOP - 0.02, z), new V3(x, y, z), 0.016, 6));
      }
    });
    (function () {
      var zc = 0.75, yc = BODY_TOP + 0.21, x0 = 0.6, x1 = 1.04;
      [x0, x1].forEach(function (x) { put('red', new THREE.CylinderGeometry(0.19, 0.19, 0.02, 28), T(x, yc, zc, 0, 0, PI / 2)); });
      var core = new THREE.CylinderGeometry(0.145, 0.145, x1 - x0 - 0.02, 28, 1, true);
      scaleUV(core, 4, 6);
      put('hose', core, T((x0 + x1) / 2, yc, zc, 0, 0, PI / 2));
      put('dark', new THREE.BoxGeometry(0.04, 0.26, 0.08), T(x0 - 0.03, BODY_TOP + 0.12, zc));
      put('dark', new THREE.BoxGeometry(0.04, 0.26, 0.08), T(x1 + 0.03, BODY_TOP + 0.12, zc));
      put('chrome', new THREE.CylinderGeometry(0.03, 0.03, x1 - x0 + 0.12, 10), T((x0 + x1) / 2, yc, zc, 0, 0, PI / 2));
    })();
    put('dark', new THREE.BoxGeometry(1.1, 0.2, 0.16), T(0, BODY_TOP + 0.1, BACK + 0.25));
    put('dark', new THREE.BoxGeometry(1.1, 0.12, 0.12), T(0, BODY_TOP + 0.06, BACK + 5.4));

    // ---- 지붕 경광등 바(투명 렌즈 커버 + 안쪽 발광체) ----
    var LB_Z = FRONT - 0.92, LB_Y = CAB_TOP;
    put('dark', rbox(1.96, 0.07, 0.42, 0.03), T(0, LB_Y + 0.035, LB_Z));
    put('dark', new THREE.BoxGeometry(0.06, 0.15, 0.36), T(0, LB_Y + 0.145, LB_Z));
    var redLamp = new THREE.MeshStandardMaterial({ color: 0x5a0606, emissive: 0xff1a1a, emissiveIntensity: 0.2, roughness: 0.3 });
    var blueLamp = new THREE.MeshStandardMaterial({ color: 0x06104a, emissive: 0x2a5bff, emissiveIntensity: 0.2, roughness: 0.3 });
    var ledR = [], ledB = [];
    for (var li = 0; li < 4; li++) {
      [0.09, -0.09].forEach(function (dz) {
        var gx = 0.16 + li * 0.2;
        var a = new THREE.BoxGeometry(0.14, 0.07, 0.05); a.applyMatrix4(T(-gx, LB_Y + 0.14, LB_Z + dz)); ledR.push(a);
        var c = new THREE.BoxGeometry(0.14, 0.07, 0.05); c.applyMatrix4(T(gx, LB_Y + 0.14, LB_Z + dz)); ledB.push(c);
      });
    }
    put('reflector', new THREE.BoxGeometry(1.8, 0.1, 0.012), T(0, LB_Y + 0.14, LB_Z));
    var ledRM = new THREE.Mesh(merge(ledR), redLamp), ledBM = new THREE.Mesh(merge(ledB), blueLamp);
    group.add(ledRM, ledBM);
    var lensRed = new THREE.MeshPhysicalMaterial({ color: 0xff3a3a, emissive: 0xff1010, emissiveIntensity: 0, metalness: 0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.5, depthWrite: false });
    var lensBlue = new THREE.MeshPhysicalMaterial({ color: 0x4a74ff, emissive: 0x2050ff, emissiveIntensity: 0, metalness: 0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.5, depthWrite: false });
    var covR = new THREE.Mesh(rbox(0.92, 0.17, 0.38, 0.07, 3), lensRed); covR.position.set(-0.48, LB_Y + 0.145, LB_Z); covR.renderOrder = 2;
    var covB = new THREE.Mesh(rbox(0.92, 0.17, 0.38, 0.07, 3), lensBlue); covB.position.set(0.48, LB_Y + 0.145, LB_Z); covB.renderOrder = 2;
    group.add(covR, covB);
    var pRed = new THREE.PointLight(0xff2020, 0, 12, 2);
    pRed.position.set(-0.6, CAB_TOP + 0.45, LB_Z);
    var pBlue = new THREE.PointLight(0x3060ff, 0, 12, 2);
    pBlue.position.set(0.6, CAB_TOP + 0.45, LB_Z);
    group.add(pRed, pBlue);

    // ---- 데칼(로고 · 독수리 휘장 · 119 · 인천소방) ----
    function decal(map, w, h, side, x, y, z, opts) {
      opts = opts || {};
      var mat = new THREE.MeshStandardMaterial({
        map: map, transparent: opts.transparent !== false, alphaTest: opts.alphaTest || 0.02,
        metalness: opts.metalness || 0.05, roughness: opts.roughness == null ? 0.4 : opts.roughness,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
      });
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      if (side === 'R') m.rotation.y = PI / 2;
      else if (side === 'L') m.rotation.y = -PI / 2;
      else if (side === 'B') m.rotation.y = PI;
      m.position.set(x, y, z);
      group.add(m);
      return m;
    }
    if (tex.eagle) decal(tex.eagle, 0.7, 0.308, 'F', 0, 1.78, FRONT + 2 * E, { metalness: 0.75, roughness: 0.28, alphaTest: 0.3 });
    if (tex.logo) {
      decal(tex.logo, 0.44, 0.44, 'R', HW + 2 * E, 1.86, 3.38);
      decal(tex.logo, 0.44, 0.44, 'L', -HW - 2 * E, 1.86, 3.38);
    }
    var nameTex = canvasTex(THREE, 512, 128, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#c20c1e';
      g.font = '900 96px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('인천소방', w / 2, h / 2 + 4); // '인천소방'(페이지 charset 과 무관하게)
    });
    ['R', 'L'].forEach(function (sd) {
      var s = sd === 'R' ? 1 : -1, x = s * (HW + 2 * E);
      if (tex.w119) {
        // 원본(160×118)에서 119 글자 부분만 UV 로 잘라 쓴다. 바탕의 회색 격자는 셰이더에서 뺀다(채도 낮은 픽셀 버림).
        var m119 = decal(tex.w119, 0.62, 0.3, sd, x, (STR_Y0 + STR_Y1) / 2, 0.8, { transparent: false });
        scaleUV(m119.geometry, 0.72, 0.48, 0.14, 0.24);
        m119.material.onBeforeCompile = function (sh) {
          sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
            '#include <map_fragment>\n{ float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); float mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); if (mx - mn < 0.25) discard; }');
        };
      }
      decal(nameTex, 1.3, 0.325, sd, x, (STR_Y0 + STR_Y1) / 2, -1.2);
    });

    // ---- 사다리(지붕 위, 뒤쪽 축에 매달림) ----
    // rotation.x 가 음수면 앞끝이 위로 들린다: (0,0,1) → (0, -sinθ, cosθ).
    var ladderPivot = new THREE.Group();
    ladderPivot.name = 'ladderPivot';
    ladderPivot.position.set(0, BODY_TOP + 0.22, BACK + 0.25);
    group.add(ladderPivot);
    (function () {
      var LL = 6.0, LW = 0.9, parts = [];
      [1, -1].forEach(function (s) {
        var r = rbox(0.06, 0.12, LL, 0.02); r.translate(s * LW / 2, 0, LL / 2 - 0.1); parts.push(r);
        var f = new THREE.BoxGeometry(0.03, 0.02, LL); f.translate(s * (LW / 2 - 0.03), -0.05, LL / 2 - 0.1); parts.push(f);
      });
      var nR = 16;
      for (var i = 0; i < nR; i++) {
        var c = new THREE.CylinderGeometry(0.022, 0.022, LW, 8);
        c.applyMatrix4(T(0, 0, 0.05 + i * (LL - 0.3) / (nR - 1), 0, 0, PI / 2));
        parts.push(c);
      }
      var lm = new THREE.Mesh(merge(parts), mats.alu);
      lm.name = 'truck-ladder';
      ladderPivot.add(lm);
    })();

    // ================= 바퀴(InstancedMesh) =================
    var tirePts = [
      [0.30, -0.15], [0.40, -0.168], [0.465, -0.163], [0.5, -0.148], [0.518, -0.122],
      [0.524, -0.09], [0.508, -0.085], [0.508, -0.058], [0.524, -0.052],
      [0.526, -0.016], [0.511, -0.012], [0.511, 0.012], [0.526, 0.016],
      [0.524, 0.052], [0.508, 0.058], [0.508, 0.085], [0.524, 0.09],
      [0.518, 0.122], [0.5, 0.148], [0.465, 0.163], [0.40, 0.168], [0.30, 0.15]
    ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    var tireGeo = new THREE.LatheGeometry(tirePts, 44);
    var rimPts = [
      [0.33, -0.13], [0.335, 0.1], [0.352, 0.118], [0.345, 0.13], [0.322, 0.126],
      [0.29, 0.085], [0.2, 0.06], [0.165, 0.075], [0.13, 0.1], [0.1, 0.11],
      [0.085, 0.15], [0.05, 0.168], [0.0, 0.172]
    ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    var rimGeo = new THREE.LatheGeometry(rimPts, 32);
    var nutGeo = new THREE.CylinderGeometry(0.017, 0.019, 0.04, 6);

    var wheelDefs = [];
    AXLES.forEach(function (z, ai) {
      [1, -1].forEach(function (s) {
        wheelDefs.push({ x: s * WX, z: z, s: s, outer: true });
        if (ai > 0) wheelDefs.push({ x: s * (WX - WT - 0.025), z: z, s: s, outer: false }); // 복륜 안쪽
      });
    });
    var outerDefs = wheelDefs.filter(function (d) { return d.outer; });
    var NUTS = 8, NUT_R = 0.118;
    var tireIM = new THREE.InstancedMesh(tireGeo, mats.rubber, wheelDefs.length);
    var rimIM = new THREE.InstancedMesh(rimGeo, rimMat, outerDefs.length);
    var nutIM = new THREE.InstancedMesh(nutGeo, mats.chrome, outerDefs.length * NUTS);
    [tireIM, rimIM, nutIM].forEach(function (m) { m.frustumCulled = false; group.add(m); });
    function sideRot(s) { return new M4().makeRotationZ(-s * PI / 2); } // 림 바깥면(+y)을 차 바깥(±x)으로
    var tireL = wheelDefs.map(function (d) { return { p: new V3(d.x, WR, d.z), L: sideRot(d.s) }; });
    var rimL = outerDefs.map(function (d) { return { p: new V3(d.x, WR, d.z), L: sideRot(d.s) }; });
    var nutL = [];
    outerDefs.forEach(function (d) {
      for (var k = 0; k < NUTS; k++) {
        var a = k * 2 * PI / NUTS;
        nutL.push({ p: new V3(d.x, WR, d.z), L: sideRot(d.s).multiply(new M4().makeTranslation(Math.cos(a) * NUT_R, 0.115, Math.sin(a) * NUT_R)) });
      }
    });
    var _t = new M4(), _r = new M4(), _m = new M4();
    function placeIM(im, list) {
      for (var i = 0; i < list.length; i++) {
        _t.makeTranslation(list[i].p.x, list[i].p.y, list[i].p.z);
        _m.multiplyMatrices(_t, _r).multiply(list[i].L);
        im.setMatrixAt(i, _m);
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // ================= 그림자(블롭 + 바퀴 접지) =================
    var shTex = canvasTex(THREE, 128, 128, function (g, w, h) {
      var gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.36)');
      gr.addColorStop(0.8, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.8, FRONT - BACK + 2.0),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.rotation.x = -PI / 2; shadow.position.y = 0.01; shadow.renderOrder = -2;
    group.add(shadow);
    var ctTex = canvasTex(THREE, 64, 64, function (g, w, h) {
      var gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    var contact = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: ctTex, transparent: true, depthWrite: false, toneMapped: false }), 6);
    contact.renderOrder = -1; contact.frustumCulled = false;
    var ci2 = 0;
    AXLES.forEach(function (z, ai) {
      [1, -1].forEach(function (s) {
        var wdt = ai ? 0.95 : 0.55, xc = ai ? s * (WX - WT / 2 - 0.01) : s * WX;
        contact.setMatrixAt(ci2++, T(xc, 0.014, z, -PI / 2, 0, 0, wdt, 0.75, 1));
      });
    });
    group.add(contact);

    // ================= 합치기 =================
    Object.keys(buckets).forEach(function (k) {
      var m = new THREE.Mesh(merge(buckets[k]), mats[k]);
      m.name = 'truck-' + k;
      if (k === 'lens') m.renderOrder = 1;
      group.add(m);
    });

    // ================= 애니메이션 =================
    function update(time, dist, moving) {
      var spin = (dist || 0) / WR; // 앞(+z)으로 갈 때 바퀴 윗부분이 앞으로 → +x 축 양의 회전
      _r.makeRotationX(spin);
      placeIM(tireIM, tireL); placeIM(rimIM, rimL); placeIM(nutIM, nutL);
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
      redLamp.emissiveIntensity = 0.2 + 3.0 * r;
      blueLamp.emissiveIntensity = 0.2 + 3.0 * b;
      lensRed.emissiveIntensity = 0.9 * r;
      lensBlue.emissiveIntensity = 0.9 * b;
      pRed.intensity = 14 * r;
      pBlue.intensity = 14 * b;
    }
    update(0, 0, false);

    return { group: group, ladderPivot: ladderPivot, update: update };
  }

  window.PTTruck = { build: build };
})();
