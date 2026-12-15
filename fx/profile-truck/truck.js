/* 인천소방 펌프차 — GPT 옆모습 윤곽을 그대로 뽑아낸 입체(실물 비례) + 사진 표면 + 3D 바퀴 · 미러 · 경광등 · 지붕 사다리
   인터페이스: window.PTTruck.build(THREE, tex) → { group, ladderPivot, update(time, dist, moving) }
   앞 = +Z, 위 = +Y, 바닥 y=0, 차의 왼쪽(운전석) = +X. 경광등 점멸 1.2Hz(1초 3번 이하). */
(function () {
  const PX = { w: 1512, h: 714 }, H = 3.6, S = H / PX.h;           // 1px = S m(크기 단위)
  const L = PX.w * S, W = 2.5;                                       // 길이 ≈ 7.6, 폭 2.5
  const POLY = [[1,505],[3,467],[7,463],[8,377],[12,351],[15,300],[45,300],[98,107],[106,106],[115,98],[128,93],[129,72],[398,72],[399,82],[428,82],[430,100],[1483,100],[1484,107],[1487,107],[1488,122],[1492,122],[1498,127],[1502,373],[1509,375],[1511,380],[1511,415],[1506,420],[1504,601],[1480,601],[1476,606],[1467,606],[1459,603],[1454,597],[1450,597],[1407,609],[1388,611],[1346,611],[1342,606],[1328,606],[1325,655],[1319,655],[1316,570],[1309,548],[1299,529],[1286,512],[1261,491],[1237,479],[1208,472],[1178,472],[1144,481],[1114,499],[1095,518],[1077,548],[1070,570],[1067,655],[1033,655],[1024,644],[1013,623],[996,623],[988,630],[981,630],[975,627],[973,616],[955,619],[953,617],[916,617],[909,614],[907,616],[906,614],[901,623],[868,623],[866,626],[842,624],[838,619],[836,602],[833,602],[828,611],[807,610],[800,606],[725,607],[720,603],[714,603],[712,620],[708,621],[705,628],[696,629],[695,631],[684,629],[634,629],[625,631],[614,628],[611,616],[581,616],[577,621],[526,622],[517,620],[515,614],[499,614],[497,621],[491,623],[463,623],[461,620],[446,620],[444,655],[426,655],[424,575],[418,553],[406,529],[393,512],[368,491],[344,479],[315,472],[285,472],[256,479],[229,493],[207,512],[191,534],[179,562],[175,582],[174,622],[137,624],[132,617],[99,614],[95,609],[51,610],[43,609],[37,605],[14,602],[9,598],[3,586],[1,564]];
  const WHEELS = [[300, 598, 112], [1193, 598, 112]];
  const FR = { w: 955, h: 1004, x0: 89, x1: 869 }, RR = { w: 796, h: 999, x0: 8, x1: 788 }; // 앞 · 뒤 그림에서 차체 폭 구간(px)
  const base = (document.currentScript && document.currentScript.src) ? new URL('../../assets/profile-truck/', document.currentScript.src).href : '../../assets/profile-truck/';
  window.PTTruck = {
    build(THREE) {
      const TL = new THREE.TextureLoader(), group = new THREE.Group();
      const tex = (n) => { const t = TL.load(base + 'skin_' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const photo = (t, extra) => new THREE.MeshStandardMaterial(Object.assign({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .4, roughness: .45, metalness: .05 }, extra || {}));
      const tL = tex('left'), tR = tex('right'), tF = tex('front'), tB = tex('rear');
      const paint = new THREE.MeshPhysicalMaterial({ color: '#c40f12', roughness: .35, clearcoat: 1, clearcoatRoughness: .1 });
      const under = new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: .9 });
      /* 몸체: 옆모습 윤곽(px: x 오른쪽 = 뒤, y 아래)을 폭 W 만큼 뽑아냄 */
      const shape = new THREE.Shape(POLY.map(([x, y]) => new THREE.Vector2(x * S, (PX.h - y) * S)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: W - .08, bevelEnabled: true, bevelThickness: .04, bevelSize: .035, bevelSegments: 3, curveSegments: 4 }).toNonIndexed();
      // 면 방향별로 재질 · UV 다시 지정: 0 왼쪽 사진, 1 오른쪽 사진, 2 앞 사진, 3 뒤 사진, 4 도장(지붕), 5 아래
      const pos = geo.attributes.position, n = pos.count, uv = new Float32Array(n * 2), kind = new Int8Array(n / 3);
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
      const D = W - .08, z0 = -.04, z1 = D + .04;
      for (let f = 0; f < n / 3; f++) {
        a.fromBufferAttribute(pos, f * 3); b.fromBufferAttribute(pos, f * 3 + 1); c.fromBufferAttribute(pos, f * 3 + 2);
        nn.subVectors(c, b).cross(b.clone().sub(a)).normalize().negate();
        let k; if (nn.z > .6) k = 0; else if (nn.z < -.6) k = 1; else if (nn.x < -.35) k = 2; else if (nn.x > .35) k = 3; else if (nn.y > 0) k = 4; else k = 5;
        kind[f] = k;
        for (let j = 0; j < 3; j++) {
          const p = j === 0 ? a : j === 1 ? b : c, i = f * 3 + j, px = p.x / S, py = PX.h - p.y / S, dz = (p.z - z0) / (z1 - z0);
          let u = 0, v = 0;
          if (k === 0) { u = px / PX.w; v = 1 - py / PX.h; }
          else if (k === 1) { u = 1 - px / PX.w; v = 1 - py / PX.h; }
          else if (k === 2) { u = (FR.x0 + dz * (FR.x1 - FR.x0)) / FR.w; v = p.y / H; }          // 앞: 차 왼쪽(+X)은 그림 오른쪽
          else if (k === 3) { u = (RR.x0 + (1 - dz) * (RR.x1 - RR.x0)) / RR.w; v = p.y / H * (1004 / 999); }
          else { u = px / PX.w; v = dz; }
          uv[i * 2] = u; uv[i * 2 + 1] = v;
        }
      }
      // 재질 묶음별로 삼각형 정렬
      const order = []; for (let k = 0; k < 6; k++) for (let f = 0; f < n / 3; f++) if (kind[f] === k) order.push(f);
      const P2 = new Float32Array(n * 3), U2 = new Float32Array(n * 2); const g2 = new THREE.BufferGeometry(); let start = 0, last = -1, cnt = 0;
      order.forEach((f, idx) => { for (let j = 0; j < 3; j++) { const s = f * 3 + j, d = idx * 3 + j; P2[d * 3] = pos.getX(s); P2[d * 3 + 1] = pos.getY(s); P2[d * 3 + 2] = pos.getZ(s); U2[d * 2] = uv[s * 2]; U2[d * 2 + 1] = uv[s * 2 + 1]; }
        if (kind[f] !== last) { if (last >= 0) g2.addGroup(start, cnt * 3, last); start = idx * 3; cnt = 0; last = kind[f]; } cnt++; });
      g2.addGroup(start, cnt * 3, last);
      g2.setAttribute('position', new THREE.BufferAttribute(P2, 3)); g2.setAttribute('uv', new THREE.BufferAttribute(U2, 2)); g2.computeVertexNormals();
      const body = new THREE.Mesh(g2, [photo(tL), photo(tR), photo(tF), photo(tB), paint, under]);
      // 윤곽 좌표 → 차 좌표: px x 작을수록 앞(+Z), 뽑아낸 방향 → 폭(X)
      body.position.set(0, 0, 0); body.rotation.y = Math.PI / 2; body.position.set(-(W - .08) / 2, 0, L / 2);
      // rotation.y=+90°: (x, y, z) → (z, y, -x)  ⇒ 앞(px 0) = +Z, 뽑아낸 z → +X(왼쪽 면 = 사진 왼쪽)
      group.add(body);
      /* 바퀴(3D, 돌아감): 타이어 + 사진에서 잘라 낸 휠 면 */
      const wheels = [];
      const tire = new THREE.MeshStandardMaterial({ color: '#141416', roughness: .85 });
      const hubT = (flip) => { const t = TL.load(base + 'skin_left.webp'); t.colorSpace = THREE.SRGBColorSpace; return t; };
      WHEELS.forEach(([cx, cy, r], wi) => {
        const R = r * S, zc = L / 2 - cx * S, yc = (PX.h - cy) * S;
        [1, -1].forEach(sd => {
          const g = new THREE.Group(); g.position.set(sd * (W / 2 - .2), yc, zc);
          const t = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .42, 40, 1), tire); t.rotation.z = Math.PI / 2; g.add(t);
          const ht = hubT(); ht.repeat.set(2 * r / PX.w, 2 * r / PX.h); ht.offset.set((cx - r) / PX.w, 1 - (cy + r) / PX.h);
          ht.center.set(0, 0);
          const face = new THREE.Mesh(new THREE.CircleGeometry(R * .99, 40), photo(ht, { roughness: .4, metalness: .2 }));
          face.position.x = sd * .212; face.rotation.y = sd * Math.PI / 2; if (sd < 0) face.scale.x = -1; g.add(face);
          group.add(g); wheels.push({ g, R });
        });
      });
      /* 사이드미러(실물형): 둥근 하우징 2개(위 큰 평면경 · 아래 볼록경) + 굽은 파이프 팔 2개 + 받침 */
      const blk = new THREE.MeshPhysicalMaterial({ color: '#0d0d0f', roughness: .32, clearcoat: .8, clearcoatRoughness: .2 });
      const glass = new THREE.MeshStandardMaterial({ color: '#cfd6e0', metalness: 1, roughness: .04 });
      const rbox = (w, h, d, r) => { const sh = new THREE.Shape(); const x = -w / 2, y = -h / 2; sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
        const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: d * .35, bevelSize: Math.min(w, h) * .08, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g; };
      const tube = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 8), blk);
      [1, -1].forEach(sd => {
        const zm = L / 2 - .62, xm = sd * (W / 2 + .3);
        const up = new THREE.Group(); up.position.set(xm, 2.5, zm);
        up.add(new THREE.Mesh(rbox(.2, .42, .08, .05), blk));
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(.17, .37), glass); gl.position.z = -.1; gl.rotation.y = Math.PI; up.add(gl);
        up.rotation.y = sd * .12; group.add(up);
        const lo = new THREE.Group(); lo.position.set(xm, 2.03, zm + .02);
        lo.add(new THREE.Mesh(rbox(.19, .17, .08, .06), blk));
        const g2 = new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 12, 0, Math.PI * 2, 0, .55), glass); g2.rotation.x = -Math.PI / 2; g2.scale.set(.7, .62, .35); g2.position.z = -.06; lo.add(g2);
        lo.rotation.y = sd * .12; group.add(lo);
        const ax = sd * (W / 2 + .01);
        group.add(tube([[ax, 2.86, L / 2 - .32], [sd * (W / 2 + .16), 2.92, L / 2 - .42], [xm, 2.8, zm + .02]], .022));
        group.add(tube([[ax, 1.95, L / 2 - .78], [sd * (W / 2 + .18), 1.92, L / 2 - .7], [xm, 1.9, zm + .04]], .022));
        group.add(tube([[xm, 2.8, zm + .02], [xm, 1.9, zm + .04]], .018));
        const ft1 = new THREE.Mesh(new THREE.BoxGeometry(.04, .14, .1), blk); ft1.position.set(ax, 2.86, L / 2 - .32); group.add(ft1);
      });
      /* 경광등(실물형 LED 바): 검정 받침 · 크롬 끝 마개 · 투명 렌즈 덮개 · 안쪽 LED 모듈(빨강 · 흰 · 파랑) · 받침 다리 */
      const yT = (PX.h - 40) * S, yB = (PX.h - 72) * S + .02, zc = L / 2 - .62, depth = .42, hh = yT - yB, bw = W * .92;
      const chrome = new THREE.MeshStandardMaterial({ color: '#e6e9ee', metalness: 1, roughness: .12 });
      const tray = new THREE.Mesh(rbox(bw, depth, hh * .35, .06), blk); tray.rotation.x = -Math.PI / 2; tray.position.set(0, yB + hh * .18, zc); group.add(tray);
      const lensM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .14, roughness: .03, clearcoat: 1, metalness: 0, depthWrite: false });
      const lens = new THREE.Mesh(rbox(bw * .98, depth * .96, hh * .62, .12), lensM); lens.rotation.x = -Math.PI / 2; lens.position.set(0, yB + hh * .62, zc); group.add(lens);
      [1, -1].forEach(sd => { const cap = new THREE.Mesh(new THREE.CylinderGeometry(hh * .45, hh * .45, depth * .96, 20, 1, false, 0, Math.PI), chrome); cap.rotation.x = Math.PI / 2; cap.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; cap.position.set(sd * bw * .49, yB + hh * .55, zc); group.add(cap);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(.06, yB - (PX.h - 75) * S + .04, .3), blk); leg.position.set(sd * bw * .36, (yB + (PX.h - 75) * S) / 2, zc); group.add(leg); });
      const leds = []; const NX = 12, NZ = 1;
      for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) {
        const isW = i === 5 || i === 6, side = i < 6 ? 1 : -1;
        const m = new THREE.MeshStandardMaterial({ color: isW ? '#f4f6ff' : side > 0 ? '#ff2b2b' : '#2e60ff', emissive: isW ? '#ffffff' : side > 0 ? '#ff0000' : '#0030ff', emissiveIntensity: 0, roughness: .3 });
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw / NX * .82, hh * .4, depth / NZ * .78), m);
        b.position.set(bw / 2 - (i + .5) * bw / NX, yB + hh * .55, zc + (k - .5) * depth / NZ); group.add(b); leds.push({ m, i, side, isW });
      }
      const pr = new THREE.PointLight('#ff2a2a', 0, 12); pr.position.set(W * .3, yT + .2, zc); group.add(pr);
      const pb = new THREE.PointLight('#2a5cff', 0, 12); pb.position.set(-W * .3, yT + .2, zc); group.add(pb);
      /* 뒤 사다리(왼쪽에만): 크롬 기둥 2개 + 체크 무늬 발판 4단, 차체에서 조금 띄움 */
      {
        const dc = document.createElement('canvas'); dc.width = dc.height = 64; const dg = dc.getContext('2d'); dg.fillStyle = '#b9bec6'; dg.fillRect(0, 0, 64, 64);
        dg.strokeStyle = '#8f959e'; dg.lineWidth = 3; for (let i = -64; i < 128; i += 12) { dg.beginPath(); dg.moveTo(i, 0); dg.lineTo(i + 10, 10); dg.stroke(); dg.beginPath(); dg.moveTo(i + 6, 40); dg.lineTo(i - 4, 50); dg.stroke(); }
        const dt = new THREE.CanvasTexture(dc); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(3, 1);
        const plate = new THREE.MeshStandardMaterial({ map: dt, metalness: .7, roughness: .35 });
        const zr = -L / 2 - .1, xA = W / 2 - .12, xB = W / 2 - .48, y0 = 1.08, y1 = 2.62;
        [xA, xB].forEach(x => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, y1 - y0, 12), chrome); r.position.set(x, (y0 + y1) / 2, zr); group.add(r);
          [y0 + .05, y1 - .05].forEach(y => { const st = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .12, 8), chrome); st.rotation.x = Math.PI / 2; st.position.set(x, y, zr + .06); group.add(st); }); });
        [1.37, 1.73, 2.07, 2.43].forEach(y => { const st = new THREE.Mesh(new THREE.BoxGeometry(xA - xB + .02, .04, .14), plate); st.position.set((xA + xB) / 2, y, zr - .02); group.add(st); });
      }
      /* 지붕: 사다리(옆 사진 위쪽 띠 x 430~1085 를 양쪽에 세운 판) + 에어매트(붉은 천 덮개, 부풀어 오른 모양, 검은 고정끈 2줄 · 버클) */
      const strip = (sd) => { const t = tex(sd > 0 ? 'left' : 'right'); const x0 = sd > 0 ? 430 : PX.w - 1085; t.repeat.set(655 / PX.w, 100 / PX.h); t.offset.set(x0 / PX.w, 1 - 100 / PX.h);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(655 * S, 100 * S), photo(t, { transparent: true, alphaTest: .5, side: THREE.DoubleSide }));
        m.position.set(sd * (W / 2 - .12), (PX.h - 50) * S, L / 2 - (430 + 327) * S); m.rotation.y = sd * Math.PI / 2; group.add(m); };
      strip(1); strip(-1);
      {
        const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d'); fg.fillStyle = '#b5121a'; fg.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2600; i++) { fg.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .05})`; fg.fillRect(Math.random() * 256, Math.random() * 256, 2, 1); }
        for (let y = 0; y < 256; y += 4) { fg.fillStyle = 'rgba(0,0,0,.035)'; fg.fillRect(0, y, 256, 1); }
        const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(2, 2);
        const fabric = new THREE.MeshPhysicalMaterial({ map: ft, roughness: .78, sheen: 1, sheenColor: new THREE.Color('#ff6a6a'), sheenRoughness: .6 });
        const bw2 = W * .86, bh = 92 * S, bd = 330 * S;
        const g = new THREE.BoxGeometry(bw2, bh, bd, 24, 8, 24), P = g.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const nx = v.x / (bw2 / 2), ny = v.y / (bh / 2), nz = v.z / (bd / 2);
          const k = Math.pow(Math.max(Math.abs(nx), Math.abs(nz)), 6); v.y *= 1 - .45 * k * (ny > 0 ? 1 : .2);          // 가장자리는 낮고 가운데가 부푼 쿠션
          v.x *= 1 - .06 * Math.pow(Math.abs(ny), 3); v.z *= 1 - .06 * Math.pow(Math.abs(ny), 3);
          v.y += .012 * Math.sin(nx * 9) * Math.sin(nz * 7) * (ny > 0 ? 1 : 0);                                         // 천 주름
          P.setXYZ(i, v.x, v.y, v.z); }
        g.computeVertexNormals();
        const mat = new THREE.Mesh(g, fabric); const yb = (PX.h - 100) * S; mat.position.set(0, yb + bh / 2 - .02, L / 2 - 1250 * S); group.add(mat);
        const strapM = new THREE.MeshStandardMaterial({ color: '#141414', roughness: .7 });
        [-.25, .25].forEach(f => { const z = mat.position.z + f * bd;
          const st = new THREE.Mesh(new THREE.BoxGeometry(bw2 + .03, bh * .62, .07), strapM); st.position.set(0, yb + bh * .5, z); group.add(st);
          const top = new THREE.Mesh(new THREE.BoxGeometry(bw2 * .9, .012, .07), strapM); top.position.set(0, yb + bh + .005, z); group.add(top);
          const bk = new THREE.Mesh(new THREE.BoxGeometry(.06, .1, .09), chrome); bk.position.set(W * .3, yb + bh * .7, z); group.add(bk); });
      }
      /* 바닥 그림자 */
      { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
        const rg = g.createRadialGradient(64, 64, 6, 64, 64, 64); rg.addColorStop(0, 'rgba(0,0,0,.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, L * 1.15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
        s.rotation.x = -Math.PI / 2; s.position.y = .02; group.add(s); }
      const ladderPivot = new THREE.Object3D(); ladderPivot.userData.up = 0; group.add(ladderPivot);
      return {
        group, ladderPivot,
        update(time, dist, moving) {
          wheels.forEach(w => { w.g.rotation.x = dist / w.R; });
          let p, q;
          if (moving) { const ph = (time * 1.2) % 1; p = ph < .5 ? 1 : .08; q = ph < .5 ? .08 : 1; }
          else { const k = .35 + .25 * Math.sin(time * Math.PI * .5); p = k; q = .6 - k * .5; }
          leds.forEach(L2 => { const on = L2.isW ? (moving ? .5 : .15) : (L2.side > 0 ? p : q); L2.m.emissiveIntensity = on * (L2.isW ? .9 : 1.25); });
          pr.intensity = p * 10; pb.intensity = q * 10;
        }
      };
    }
  };
})();
