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
      /* 사이드미러 · 팔 */
      const blk = new THREE.MeshStandardMaterial({ color: '#111', roughness: .4, metalness: .3 });
      [1, -1].forEach(sd => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .05), blk); arm.position.set(sd * (W / 2 + .2), 2.55, L / 2 - .55); group.add(arm);
        const m = new THREE.Mesh(new THREE.BoxGeometry(.32, .55, .06), blk); m.position.set(sd * (W / 2 + .45), 2.3, L / 2 - .55); group.add(m);
        const m2 = new THREE.Mesh(new THREE.BoxGeometry(.28, .26, .06), blk); m2.position.set(sd * (W / 2 + .45), 1.85, L / 2 - .55); group.add(m2);
      });
      /* 경광등(사진 위치 · 크기): px x 125~405, y 30~65 */
      const zF = L / 2 - 125 * S, zB = L / 2 - 405 * S, yT = (PX.h - 30) * S, yB = (PX.h - 65) * S;
      const red = new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff1a1a', emissiveIntensity: 0, roughness: .2 });
      const blue = new THREE.MeshStandardMaterial({ color: '#2a5cff', emissive: '#1a4dff', emissiveIntensity: 0, roughness: .2 });
      const lbR = new THREE.Mesh(new THREE.BoxGeometry(W * .42, yT - yB, zF - zB), red); lbR.position.set(W * .22, (yT + yB) / 2, (zF + zB) / 2); group.add(lbR);
      const lbB = new THREE.Mesh(new THREE.BoxGeometry(W * .42, yT - yB, zF - zB), blue); lbB.position.set(-W * .22, (yT + yB) / 2, (zF + zB) / 2); group.add(lbB);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(W * .7, (PX.h - 65) * S - (PX.h - 72) * S + .02, .12), blk); foot.position.set(0, yB - .02, (zF + zB) / 2); group.add(foot);
      const pr = new THREE.PointLight('#ff2a2a', 0, 12); pr.position.set(W * .3, yT + .2, (zF + zB) / 2); group.add(pr);
      const pb = new THREE.PointLight('#2a5cff', 0, 12); pb.position.set(-W * .3, yT + .2, (zF + zB) / 2); group.add(pb);
      /* 지붕 짐(사다리 · 빨간 덮개): 옆 사진 위쪽 띠(px y 0~100, x 430~1500)를 양쪽 가장자리에 세운 판 + 덮개 상자 */
      const strip = (sd) => { const t = tex(sd > 0 ? 'left' : 'right'); t.repeat.set(1070 / PX.w, 100 / PX.h);
        t.offset.set((sd > 0 ? 430 : PX.w - 1500) / PX.w, 1 - 100 / PX.h);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1070 * S, 100 * S), photo(t, { transparent: true, alphaTest: .5, side: THREE.DoubleSide }));
        m.position.set(sd * (W / 2 - .12), (PX.h - 50) * S, L / 2 - (430 + 535) * S); m.rotation.y = sd * Math.PI / 2; group.add(m); };
      strip(1); strip(-1);
      const bag = new THREE.Mesh(new THREE.BoxGeometry(W * .76, 70 * S, 300 * S), new THREE.MeshStandardMaterial({ color: '#b3161a', roughness: .7 }));
      bag.position.set(0, (PX.h - 100) * S + 35 * S, L / 2 - 1255 * S); group.add(bag);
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
          red.emissiveIntensity = p * 2.2; blue.emissiveIntensity = q * 2.2; pr.intensity = p * 10; pb.intensity = q * 10;
        }
      };
    }
  };
})();
