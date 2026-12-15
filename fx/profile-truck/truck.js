/* 인천소방 펌프차 — GPT 4면 사진(배경 제거 · 심벌 합성)을 상자 4면에 입힌 모델
   인터페이스: window.PTTruck.build(THREE, tex) → { group, ladderPivot, update(time, dist, moving) }
   앞 = +Z, 위 = +Y, 바닥 y=0. 차의 왼쪽(운전석) = +X. 경광등 점멸 1.2Hz(1초 3번 이하). */
(function () {
  const H = 3.6;                                   // 전체 높이(지붕 짐 포함)
  const SIDE = { w: 1512, h: 714 }, FRONT = { w: 955, h: 1004 }, REAR = { w: 796, h: 999 };
  const L = SIDE.w * H / SIDE.h;                   // 길이 ≈ 7.6
  const W = 780 * H / FRONT.h;                     // 차체 폭(앞 그림에서 거울 뺀 차체 780px) ≈ 2.8
  const base = (document.currentScript && document.currentScript.src) ? new URL('../../assets/profile-truck/', document.currentScript.src).href : '../../assets/profile-truck/';
  window.PTTruck = {
    build(THREE) {
      const TL = new THREE.TextureLoader(), group = new THREE.Group();
      const skin = (n) => { const t = TL.load(base + 'skin_' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const mat = (t) => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .42, roughness: .55, metalness: .05, transparent: true, alphaTest: .5 });
      const plane = (w, h, t, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(t)); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
      // 옆(왼쪽 = +X, 앞이 그림 왼쪽), 옆(오른쪽 = -X), 앞, 뒤
      plane(L, H, skin('left'), W / 2, H / 2, 0, Math.PI / 2);
      plane(SIDE.w * H / SIDE.h * (1501 / 1512), H * (712 / 714), skin('right'), -W / 2, H * (712 / 714) / 2, 0, -Math.PI / 2);
      plane(FRONT.w * H / FRONT.h, H, skin('front'), 0, H / 2, L / 2, 0);
      plane(REAR.w * H / REAR.h, H * (999 / 1004), skin('rear'), 0, H * (999 / 1004) / 2, -L / 2, Math.PI);
      // 지붕(알루미늄 바닥 + 사다리 + 빨간 짐 덮개) — 위에서 보일 때를 위한 면
      {
        const c = document.createElement('canvas'); c.width = 256; c.height = 768; const g = c.getContext('2d');
        g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, 256, 768);
        for (let y = 0; y < 768; y += 8) { g.fillStyle = y % 16 ? '#8d939b' : '#a9afb7'; g.fillRect(0, y, 256, 4); }
        g.fillStyle = '#c62828'; g.fillRect(30, 0, 120, 260); g.fillStyle = '#9c1c1c'; for (let y = 20; y < 260; y += 60) g.fillRect(30, y, 120, 6);
        g.fillStyle = '#d7dbe0'; g.fillRect(170, 0, 10, 560); g.fillRect(230, 0, 10, 560); for (let y = 10; y < 560; y += 34) g.fillRect(170, y, 70, 6);
        g.fillStyle = '#b71c1c'; g.fillRect(0, 600, 256, 168);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const roof = new THREE.Mesh(new THREE.PlaneGeometry(W * .98, L * .98), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }));
        roof.rotation.x = -Math.PI / 2; roof.rotation.z = Math.PI; roof.position.y = 3.0; group.add(roof);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(W * .97, 2.6, L * .97), new THREE.MeshStandardMaterial({ color: '#7a0d0d', roughness: .7 }));
        inner.position.y = 1.7; group.add(inner); // 그림 틈으로 속이 비어 보이지 않게
      }
      // 경광등(사진 위치에 맞춘 발광 덮개) + 바닥을 물들이는 빛
      const zF = L / 2 - .08 * L, zB = L / 2 - .27 * L, lbY = 3.36, lbH = .2, lbD = zF - zB;
      const red = new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff1a1a', emissiveIntensity: 0, transparent: true, opacity: .92 });
      const blue = new THREE.MeshStandardMaterial({ color: '#2a5cff', emissive: '#1a4dff', emissiveIntensity: 0, transparent: true, opacity: .92 });
      const lbR = new THREE.Mesh(new THREE.BoxGeometry(W * .44, lbH, lbD), red); lbR.position.set(W * .23, lbY, (zF + zB) / 2); group.add(lbR);
      const lbB = new THREE.Mesh(new THREE.BoxGeometry(W * .44, lbH, lbD), blue); lbB.position.set(-W * .23, lbY, (zF + zB) / 2); group.add(lbB);
      const pr = new THREE.PointLight('#ff2a2a', 0, 12); pr.position.set(W * .3, 3.6, (zF + zB) / 2); group.add(pr);
      const pb = new THREE.PointLight('#2a5cff', 0, 12); pb.position.set(-W * .3, 3.6, (zF + zB) / 2); group.add(pb);
      // 바닥 그림자
      {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
        const rg = g.createRadialGradient(64, 64, 6, 64, 64, 64); rg.addColorStop(0, 'rgba(0,0,0,.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, L * 1.15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
        s.rotation.x = -Math.PI / 2; s.position.y = .02; group.add(s);
      }
      const ladderPivot = new THREE.Object3D(); ladderPivot.userData.up = 0; group.add(ladderPivot); // 사진 모델은 사다리를 들지 않음
      return {
        group, ladderPivot,
        update(time, dist, moving) {
          let a, b;
          if (moving) { const ph = (time * 1.2) % 1; a = ph < .5 ? 1 : .08; b = ph < .5 ? .08 : 1; }
          else { const k = .35 + .25 * Math.sin(time * Math.PI * .5); a = k; b = .6 - k * .5; }
          red.emissiveIntensity = a * 2.2; blue.emissiveIntensity = b * 2.2; pr.intensity = a * 10; pb.intensity = b * 10;
        }
      };
    }
  };
})();
