/* 인천소방학교 제2캠퍼스(심곡동) 3D 모형
   - 층수 · 면적 · 층별 용도: 인천소방학교 누리집 시설안내(IFA010003)
   - 외관 색 · 형태: 같은 누리집의 제2캠퍼스 사진(제2청사, 훈련탑 + 인공암벽, 야외교육장, 생존수영장, 샤워실, 비상탈출 체험장)
   - 건물 배치 · 방 구획 · 소방차고 외관은 추정
   - 내부 보기: three.js 공식 예제(github.com/mrdoob/three.js, examples/webgl_clipping*.html)의 재질별 clippingPlanes 단면 방식
   단위: m, x = 동쪽, z = 남쪽, y = 위 */
(() => {
'use strict';
const T = THREE;
const cv = document.getElementById('c');
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
const LOW = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;   // 휴대폰 · 태블릿: 가볍게
R.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2));
const STAGES = [];                                           // 첫 화면 뒤에 차례로 불러올 것(나무 · 배경 건물 · 차 · 세부)
const stage = fn => STAGES.push(fn);
R.outputColorSpace = T.SRGBColorSpace;
R.toneMapping = T.ACESFilmicToneMapping;
R.toneMappingExposure = 1.0;
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.localClippingEnabled = true;

const S = new T.Scene();
const cam = new T.PerspectiveCamera(42, 1, 0.5, 2500);

/* ---------- 결정적 난수 ---------- */
let seed = 20261230;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();

/* ---------- 하늘(배경 + 반사 환경) ---------- */
function skyCanvas(night) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  if (night) { gr.addColorStop(0, '#0b1426'); gr.addColorStop(.45, '#1d2b4a'); gr.addColorStop(.5, '#4b4a62'); gr.addColorStop(.56, '#2a2f3d'); gr.addColorStop(1, '#14171f'); }
  else { gr.addColorStop(0, '#4f86c9'); gr.addColorStop(.38, '#8db7e2'); gr.addColorStop(.5, '#dfe9f2'); gr.addColorStop(.53, '#c9d3d6'); gr.addColorStop(1, '#8c9488'); }
  g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
  const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; return t;
}
const pmrem = new T.PMREMGenerator(R);
function envFrom(tex) { return pmrem.fromEquirectangular(tex).texture; }
let skyDay = skyCanvas(false), skyNight = skyCanvas(true);
const envDay = envFrom(skyDay), envNight = envFrom(skyNight);
S.background = skyDay; S.environment = envDay;
S.fog = new T.Fog(0xcfdbe6, 260, 1100);

/* ---------- 빛 ---------- */
const hemi = new T.HemisphereLight(0xdfeaff, 0x5b5a48, 1.15); S.add(hemi);
const sun = new T.DirectionalLight(0xfff1dc, 3.1);
sun.position.set(-90, 140, 110); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);                          // 처음엔 2048, 다 불러온 뒤 데스크톱만 4096
const sc = sun.shadow.camera; sc.left = -130; sc.right = 130; sc.top = 130; sc.bottom = -130; sc.near = 10; sc.far = 450;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
S.add(sun); S.add(sun.target);

/* ---------- 질감(캔버스로 그림, 외부 그림 없음) ---------- */
function ctex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8; if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
function noise(g, w, h, n, a, cols) { for (let i = 0; i < n; i++) { g.globalAlpha = a * rnd(); g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } g.globalAlpha = 1; }
/* 흰 복합 패널(제2청사): 1.2 m × 0.6 m 줄눈 */
const TX = {
  panel: ctex(256, 128, (g, w, h) => { g.fillStyle = '#e9ebea'; g.fillRect(0, 0, w, h); noise(g, w, h, 2500, .08, ['#cfd3d4', '#ffffff', '#d9dcd8']); g.fillStyle = '#b9bfc3'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); }),
  stone: ctex(256, 128, (g, w, h) => { g.fillStyle = '#cfc8bb'; g.fillRect(0, 0, w, h); noise(g, w, h, 3500, .12, ['#bdb5a6', '#ddd7cb', '#c4bcae', '#e2dcd0']); g.fillStyle = '#a69e90'; g.fillRect(0, 0, w, 3); g.fillStyle = '#b3ab9d'; g.fillRect(0, 0, 2, h); g.fillStyle = '#e4dfd4'; g.fillRect(0, 3, w, 1); }),
  grime: ctex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,55,45,0)'); gr.addColorStop(.75, 'rgba(60,55,45,0)'); gr.addColorStop(1, 'rgba(60,55,45,.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(70,64,52,.08)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, h * (.6 + rnd() * .4)); } }),
  paint: ctex(256, 256, (g, w, h) => { g.fillStyle = '#efefec'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, .07, ['#d7d8d3', '#ffffff', '#c9cbc5']); for (let i = 0; i < 18; i++) { g.globalAlpha = .05; g.fillStyle = '#8a8d86'; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, h * rnd()); } g.globalAlpha = 1; g.fillStyle = '#c4c6c0'; g.fillRect(0, 0, w, 1); }),
  beige: ctex(128, 128, (g, w, h) => { g.fillStyle = '#e3dcc6'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = '#cfc7ae'; g.fillRect(x, 0, 2, h); g.fillStyle = '#f0ead6'; g.fillRect(x + 2, 0, 1, h); } noise(g, w, h, 600, .08, ['#bdb59c', '#f4efde']); }),
  shutter: ctex(64, 64, (g, w, h) => { g.fillStyle = '#a9adb1'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = '#8b9095'; g.fillRect(0, y, w, 2); g.fillStyle = '#c3c7ca'; g.fillRect(0, y + 2, w, 1); } }),
  asphalt: ctex(256, 256, (g, w, h) => { g.fillStyle = '#5b5e60'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .25, ['#474a4c', '#6e7173', '#3c3e40', '#7c7e7d']); }),
  conc: ctex(256, 256, (g, w, h) => { g.fillStyle = '#b7b6ae'; g.fillRect(0, 0, w, h); noise(g, w, h, 6000, .15, ['#a3a29a', '#c9c8c0', '#9b998f']); g.strokeStyle = 'rgba(90,90,84,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }),
  grass: ctex(256, 256, (g, w, h) => { g.fillStyle = '#6f8a4c'; g.fillRect(0, 0, w, h); noise(g, w, h, 14000, .35, ['#5d7a3c', '#86a05c', '#4f6a33', '#93a86a', '#7a7a4a']); }),
  rock: ctex(256, 512, (g, w, h) => { g.fillStyle = '#d9d7cf'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 26; const gr = g.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(120,118,108,.35)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (.6 + rnd() * .6), rnd() * 3, 0, 7); g.fill(); } }),
  tile: ctex(128, 128, (g, w, h) => { g.fillStyle = '#7fd0ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5fb8db'; g.lineWidth = 2; for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }),
  paving: ctex(128, 128, (g, w, h) => { g.fillStyle = '#c9c3b6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a8a294'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) g.strokeRect(x + (y / 32 % 2) * 32, y, 64, 32); noise(g, w, h, 1500, .1, ['#b3ad9f', '#ddd7ca']); }),
  apt: ctex(256, 512, (g, w, h) => { g.fillStyle = '#e6e1d6'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 26) for (let x = 10; x < w; x += 42) { g.fillStyle = rnd() < .3 ? '#8597a6' : '#5f7282'; g.fillRect(x, y, 30, 14); g.fillStyle = '#f3efe6'; g.fillRect(x - 2, y + 15, 34, 4); } }),
};
const aptNight = ctex(256, 512, (g, w, h) => { g.fillStyle = '#8f8b84'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 26) for (let x = 10; x < w; x += 42) { g.fillStyle = rnd() < .55 ? '#ffd890' : '#2c3440'; g.fillRect(x, y, 30, 14); } });

/* 박스의 UV 를 실제 크기(m)에 맞춤 → 줄눈 크기가 건물마다 같게 */
function boxGeo(w, h, d, sx = 1.2, sy = 0.6) {
  const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / sx, uv.getY(i) * dims[f][1] / sy); }
  return g;
}

/* ---------- 재질 · 단면 ---------- */
const cutPlane = new T.Plane(new T.Vector3(0, -1, 0), 999);
const shellMats = [], innerMats = [], clipMats = [];
function M(opt, kind) {
  const m = new T.MeshStandardMaterial(opt);
  if (kind === 'shell') { shellMats.push(m); clipMats.push(m); m.userData.op = opt.opacity ?? 1; m.userData.tr = !!opt.transparent; }
  if (kind === 'inner') { innerMats.push(m); clipMats.push(m); }
  return m;
}
const mat = {
  panel: M({ map: TX.panel, roughness: .55, metalness: .05, side: T.DoubleSide }, 'shell'),
  stone: M({ map: TX.stone, roughness: .8, side: T.DoubleSide }, 'shell'),
  paint: M({ map: TX.paint, roughness: .85, side: T.DoubleSide }, 'shell'),
  beige: M({ map: TX.beige, roughness: .6, metalness: .15, side: T.DoubleSide }, 'shell'),
  rock: M({ map: TX.rock, roughness: .95, side: T.DoubleSide }, 'shell'),
  shutter: M({ map: TX.shutter, roughness: .5, metalness: .4 }, 'shell'),
  frame: M({ color: 0x4a5058, roughness: .45, metalness: .7 }, 'shell'),
  glass: M({ color: 0x24384a, roughness: .06, metalness: .9, envMapIntensity: 1.4 }, 'shell'),
  blueGlass: M({ color: 0x7fb4e0, roughness: .04, metalness: .55, envMapIntensity: 2.2, emissive: 0x16324d, emissiveIntensity: .35 }, 'shell'),
  dark: M({ color: 0x1c1f24, roughness: .9 }, 'shell'),
  roofGray: M({ color: 0x8e959b, roughness: .6, metalness: .3, side: T.DoubleSide }, 'shell'),
  blueRoof: M({ color: 0x2f62b0, roughness: .45, metalness: .45, side: T.DoubleSide }, 'shell'),
  red: M({ color: 0xc8261b, roughness: .5, metalness: .2 }, 'shell'),
  slab: M({ map: TX.conc, roughness: .9 }, 'inner'),
  wallIn: M({ color: 0xf2efe8, roughness: .9, side: T.DoubleSide }, 'inner'),
  floorIn: M({ color: 0xc9bfa8, roughness: .8 }, 'inner'),
  desk: M({ color: 0x9a7b55, roughness: .7 }, 'inner'),
  chair: M({ color: 0x31435c, roughness: .6 }, 'inner'),
  screen: M({ color: 0x0f1a2a, roughness: .2, metalness: .3, emissive: 0x1d4f8a, emissiveIntensity: .6 }, 'inner'),
  water: M({ color: 0x3b8fd6, roughness: .1, metalness: .2, transparent: true, opacity: .7 }, 'inner'),
  mat: M({ color: 0x2c6e4f, roughness: .8 }, 'inner'),
  smoke: M({ color: 0x3a3a3a, roughness: 1 }, 'inner'),
  bed: M({ color: 0xe8edf2, roughness: .7 }, 'inner'),
};
const ground = {
  asphalt: new T.MeshStandardMaterial({ map: TX.asphalt, roughness: .95 }),
  conc: new T.MeshStandardMaterial({ map: TX.conc, color: 0xb4afa4, roughness: .9 }),
  paving: new T.MeshStandardMaterial({ map: TX.paving, roughness: .85 }),
  line: new T.MeshStandardMaterial({ color: 0xf2f2ee, roughness: .7 }),
  yellow: new T.MeshStandardMaterial({ color: 0xe6c02e, roughness: .7 }),
  grass: new T.MeshStandardMaterial({ map: TX.grass, roughness: 1, vertexColors: true }),
  apt: new T.MeshStandardMaterial({ map: TX.apt, roughness: .8 }),
  aptRoof: new T.MeshStandardMaterial({ color: 0x9aa09e, roughness: .8 }),
  steelGreen: new T.MeshStandardMaterial({ color: 0x2f8a6f, roughness: .4, metalness: .6 }),
  greenRoof: new T.MeshStandardMaterial({ color: 0x5fd0a8, roughness: .2, metalness: .1, transparent: true, opacity: .45, side: T.DoubleSide }),
  orange: new T.MeshStandardMaterial({ color: 0xe8732c, roughness: .55 }),
  tile: new T.MeshStandardMaterial({ map: TX.tile, roughness: .3 }),
  water: new T.MeshStandardMaterial({ color: 0x47b4e6, roughness: .05, metalness: .1, transparent: true, opacity: .62, envMapIntensity: 1.2 }),
  fenceGlass: new T.MeshStandardMaterial({ color: 0x8fd9b0, roughness: .1, metalness: .1, transparent: true, opacity: .35, side: T.DoubleSide }),
  post: new T.MeshStandardMaterial({ color: 0x3e4a44, roughness: .5, metalness: .6 }),
  white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }),
  truckRed: new T.MeshStandardMaterial({ color: 0xc8231a, roughness: .35, metalness: .3, envMapIntensity: 1 }),
  tire: new T.MeshStandardMaterial({ color: 0x1b1b1b, roughness: .9 }),
  chrome: new T.MeshStandardMaterial({ color: 0xcfd4d8, roughness: .2, metalness: 1 }),
  lamp: new T.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffd88a, emissiveIntensity: 0 }),
};
const truckGlass = new T.MeshStandardMaterial({ color: 0x1d2a36, roughness: .05, metalness: .9 });

/* ---------- 도우미 ---------- */
const root = new T.Group(); S.add(root);
function add(parent, geo, m, x, y, z, opt = {}) {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z);
  if (opt.ry) o.rotation.y = opt.ry; if (opt.rx) o.rotation.x = opt.rx; if (opt.rz) o.rotation.z = opt.rz;
  o.castShadow = opt.cast !== false; o.receiveShadow = opt.recv !== false; parent.add(o); return o;
}
const box = (p, w, h, d, m, x, y, z, opt) => add(p, opt && opt.plain ? new T.BoxGeometry(w, h, d) : boxGeo(w, h, d, opt && opt.sx, opt && opt.sy), m, x, y, z, opt);
/* 창: 틀 + 유리를 인스턴스로 모음 */
function Windows(parent, glassMat) {
  const L = [];
  return {
    add(x, y, z, w, h, face) { L.push({ x, y, z, w, h, face }); },
    build() {
      if (!L.length) return;
      const fr = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat.frame, L.length * 3);
      const gl = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), glassMat || mat.glass, L.length);
      const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), p = new T.Vector3();
      L.forEach((W, i) => {
        const ry = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }[W.face]; e.set(0, ry, 0); q.setFromEuler(e);
        const n = new T.Vector3(Math.sin(ry), 0, Math.cos(ry));
        p.set(W.x, W.y, W.z).addScaledVector(n, -0.005); s.set(W.w, W.h, 0.03); gl.setMatrixAt(i, m4.compose(p, q, s));
        p.set(W.x, W.y + W.h / 2 + 0.05, W.z).addScaledVector(n, 0.02); s.set(W.w + .16, .1, .14); fr.setMatrixAt(i * 3, m4.compose(p, q, s));
        p.set(W.x, W.y - W.h / 2 - 0.07, W.z).addScaledVector(n, 0.06); s.set(W.w + .24, .1, .26); fr.setMatrixAt(i * 3 + 1, m4.compose(p, q, s));
        p.set(W.x, W.y, W.z).addScaledVector(n, -0.02); s.set(.07, W.h, .1); fr.setMatrixAt(i * 3 + 2, m4.compose(p, q, s));
      });
      fr.castShadow = true; gl.receiveShadow = true; parent.add(fr, gl);
    }
  };
}
/* 여러 도형을 하나로(BufferGeometryUtils 없이) */
function mergeGeo(list) {
  const pos = [], nor = [], idx = []; let off = 0;
  for (let g of list) { g = g.index ? g : g; const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); } if (g.index) for (const k of g.index.array) idx.push(k + off); else for (let i = 0; i < P.count; i++) idx.push(i + off); off += P.count; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out;
}
/* 승용차: 옆모습을 깎은 차체 + 유리 띠 + 휠 · 림 + 앞뒤 등 (재질 · 형상은 색마다 한 번만 만들어 나눠 씀) */
const CAR = (() => {
  const prof = new T.Shape(); prof.moveTo(-2.3, .3); prof.lineTo(-2.3, .85); prof.quadraticCurveTo(-2.25, 1.0, -1.7, 1.02); prof.lineTo(-1.15, 1.05); prof.quadraticCurveTo(-.7, 1.48, -.2, 1.5); prof.lineTo(.75, 1.48); prof.quadraticCurveTo(1.2, 1.42, 1.45, 1.05); prof.lineTo(2.1, .98); prof.quadraticCurveTo(2.32, .92, 2.32, .7); prof.lineTo(2.32, .3); prof.lineTo(-2.3, .3);
  const body = new T.ExtrudeGeometry(prof, { depth: 1.78, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 2, curveSegments: 6 }); body.translate(0, 0, -.89);
  const gl = new T.Shape(); gl.moveTo(-1.05, 1.07); gl.quadraticCurveTo(-.66, 1.44, -.2, 1.45); gl.lineTo(.72, 1.43); gl.quadraticCurveTo(1.12, 1.38, 1.35, 1.07); gl.lineTo(-1.05, 1.07);
  const glass = new T.ExtrudeGeometry(gl, { depth: 1.84, bevelEnabled: false }); glass.translate(0, 0, -.92);
  const tire = new T.CylinderGeometry(.34, .34, .24, 18); tire.rotateX(Math.PI / 2);
  const rim = new T.CylinderGeometry(.21, .21, .26, 12); rim.rotateX(Math.PI / 2);
  const M = { glass: new T.MeshStandardMaterial({ color: 0x18212b, roughness: .05, metalness: .9, envMapIntensity: 1.4 }), tire: new T.MeshStandardMaterial({ color: 0x141414, roughness: .9 }), rim: new T.MeshStandardMaterial({ color: 0xb9bec4, roughness: .3, metalness: .9 }), head: new T.MeshStandardMaterial({ color: 0xf4f2e8, emissive: 0x332f22, roughness: .2 }), tail: new T.MeshStandardMaterial({ color: 0xb01818, emissive: 0x3a0404, roughness: .3 }) };
  const paints = new Map();
  return { body, glass, tire, rim, M, paint(c) { if (!paints.has(c)) paints.set(c, new T.MeshStandardMaterial({ color: c, roughness: .28, metalness: .55, envMapIntensity: 1.3 })); return paints.get(c); } };
})();
function car(parent, x, z, ry, color) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const b = new T.Mesh(CAR.body, CAR.paint(color)); b.castShadow = true; b.receiveShadow = true; g.add(b);
  g.add(new T.Mesh(CAR.glass, CAR.M.glass));
  for (const wx of [1.45, -1.45]) for (const s of [-1, 1]) { const t = new T.Mesh(CAR.tire, CAR.M.tire); t.position.set(wx, .34, s * .84); t.castShadow = true; g.add(t); const r = new T.Mesh(CAR.rim, CAR.M.rim); r.position.set(wx, .34, s * .85); g.add(r); }
  for (const s of [-1, 1]) { add(g, new T.BoxGeometry(.06, .14, .34), CAR.M.head, 2.36, .82, s * .62, { cast: false }); add(g, new T.BoxGeometry(.06, .16, .36), CAR.M.tail, -2.36, .86, s * .6, { cast: false }); }
  return g;
}
/* 펌프차(인천소방 도색 단순화): 캡 · 유리 · 펌프 실 셔터 · 사다리 · 경광등 · 휠 */
function pumper(parent, x, y, z, ry) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const red = CAR.paint(0xc8231a), white = new T.MeshStandardMaterial({ color: 0xf4f4f2, roughness: .4 }), yel = new T.MeshStandardMaterial({ color: 0xf0c419, roughness: .4 }), grn = new T.MeshStandardMaterial({ color: 0x1f8a4c, roughness: .5 }), sh = new T.MeshStandardMaterial({ map: TX.shutter, roughness: .4, metalness: .6 });
  add(g, new T.BoxGeometry(5.4, 2.3, 2.45), red, -1.3, 1.95, 0);
  const cab = new T.Shape(); cab.moveTo(0, 0); cab.lineTo(2.2, 0); cab.lineTo(2.3, 1.2); cab.quadraticCurveTo(2.25, 2.35, 1.9, 2.4); cab.lineTo(0, 2.4); cab.lineTo(0, 0);
  const cg = new T.ExtrudeGeometry(cab, { depth: 2.45, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2 }); cg.translate(0, 0, -1.225);
  const c = new T.Mesh(cg, red); c.position.set(1.4, .75, 0); c.castShadow = true; g.add(c);
  add(g, new T.BoxGeometry(.06, 1.0, 2.2), CAR.M.glass, 3.66, 2.55, 0, { cast: false });
  for (const s of [-1, 1]) { add(g, new T.BoxGeometry(1.5, .8, .05), CAR.M.glass, 2.6, 2.6, s * 1.25, { cast: false }); for (let i = 0; i < 2; i++) add(g, new T.BoxGeometry(2.1, 1.7, .04), sh, -2.8 + i * 2.6, 1.95, s * 1.25, { cast: false }); }
  add(g, new T.BoxGeometry(2.3, .45, 2.49), grn, 2.5, .98, 0); add(g, new T.BoxGeometry(5.4, .22, 2.49), white, -1.3, 1.0, 0);
  add(g, new T.BoxGeometry(5.4, .3, 2.47), yel, -1.3, 3.18, 0);
  for (const s of [-.55, .55]) add(g, new T.BoxGeometry(5.2, .08, .08), CAR.M.rim, -1.4, 3.5, s);              // 사다리
  for (let i = 0; i < 12; i++) add(g, new T.BoxGeometry(.06, .06, 1.1), CAR.M.rim, -3.9 + i * .45, 3.5, 0, { cast: false });
  add(g, new T.BoxGeometry(.35, .16, 1.7), new T.MeshStandardMaterial({ color: 0xd21f1f, emissive: 0x6a0b0b, roughness: .3 }), 2.6, 3.24, 0);
  for (const wx of [2.6, -.9, -2.6]) for (const s of [-1, 1]) { const t = new T.Mesh(CAR.tire, CAR.M.tire); t.scale.set(1.6, 1.6, 1.6); t.position.set(wx, .55, s * 1.02); t.castShadow = true; g.add(t); const r = new T.Mesh(CAR.rim, CAR.M.rim); r.scale.set(1.5, 1.5, 1.5); r.position.set(wx, .55, s * 1.04); g.add(r); }
  return g;
}
/* 글자판 */
function signTex(text, color, bg, w = 1024, h = 160, font = 'bold 96px "Noto Sans KR", sans-serif') {
  return ctex(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = color; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, w / 2, h / 2 + 4); });
}
function signPlane(parent, text, color, x, y, z, w, h, ry = 0, bg) {
  const t = signTex(text, color, bg); t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  const m = new T.MeshStandardMaterial({ map: t, transparent: !bg, roughness: .4 }); clipMats.push(m);
  const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o;
}

/* ---------- 지형 ---------- */
const SITE = { x0: -44, x1: 40, z0: -72, z1: 56 };
const POOL = { x0: 9e9, x1: 9e9, z0: 9e9, z1: 9e9 };
function inYard(x, z) {                                    // 본관동 그룹(0, 0, 22 · 회전 .24) 기준 운동장 · 오르막 길 자리
  const c = Math.cos(.24), s = Math.sin(.24), wz = z - 22, lx = c * x - s * wz, lz = s * x + c * wz;
  return (lx > -50 && lx < 21.5 && lz > -96 && lz < -25.6) || (lx > 20.5 && lx < 64 && lz > -98 && lz < -40) || (lx > -92 && lx < -49 && lz > -96 && lz < -26);
}
function hillH(x, z) {
  if (inYard(x, z)) return -2.2;
  const dn = SITE.z0 - z, dw = SITE.x0 - x, ds = z - SITE.z1, de = x - SITE.x1;  // 둘레 산자락
  let h = 0;
  if (ds > 0) h = Math.max(h, 14 * (1 - Math.exp(-ds / 30)));
  if (de > 0) h = Math.max(h, 18 * (1 - Math.exp(-de / 35)));
  if (dn > 0) h = Math.max(h, 30 * (1 - Math.exp(-dn / 45)));
  if (dw > 0) h = Math.max(h, 26 * (1 - Math.exp(-dw / 40)));
  if (dn > 0 && dw > 0) h += 6 * (1 - Math.exp(-Math.min(dn, dw) / 30));
  const n = Math.sin(x * .045) * Math.cos(z * .05) * 3 + Math.sin(x * .11 + z * .07) * 1.2;
  return h > 0.2 ? h + n * Math.min(1, h / 8) : 0;
}
{
  const N = 130, SZ = 520, g = new T.PlaneGeometry(SZ, SZ, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [];
  const cA = new T.Color(0x6f8a4c), cB = new T.Color(0x3f5a2c), cC = new T.Color(0x9a9078), c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = hillH(x, z); p.setY(i, h - 0.02);
    const k = Math.min(1, h / 10); c.copy(cA).lerp(cB, k); if (h < .3 && (x > 70 || z > 70)) c.copy(cC); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 60);
  // 생존수영장 자리는 구멍
  const idx = g.index.array, keep = [];
  for (let t = 0; t < idx.length; t += 3) {
    let cx = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += p.getX(idx[t + k]) / 3; cz += p.getZ(idx[t + k]) / 3; }
    if (cx > POOL.x0 && cx < POOL.x1 && cz > POOL.z0 && cz < POOL.z1) continue; keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  g.setIndex(keep); g.computeVertexNormals();
  const terr = new T.Mesh(g, ground.grass); terr.receiveShadow = true; terr.name = 'terrain'; root.add(terr);
}
const groundG = new T.Group(); root.add(groundG);
/* 훈련 마당(아스팔트) · 진입로 · 큰길 */
function flat(w, d, m, x, z, y = 0.02, rep) { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); if (rep) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * d / rep); } const o = new T.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; groundG.add(o); return o; }
/* ---------- 건물 묶음 ---------- */
const B = {};          // 건물별 그룹과 정보
const pickables = [];
function building(id, info) { const g = new T.Group(); g.name = id; root.add(g); B[id] = { g, info, inner: new T.Group() }; g.add(B[id].inner); return B[id]; }
function hitbox(b, w, h, d, x, y, z) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ visible: false })); o.position.set(x, y, z); o.userData.id = b.g.name; b.g.add(o); pickables.push(o); }
const rooms = []; // 방 이름표 {pos, text, b, floor}
function room(b, text, x, y, z, floor, fact) { rooms.push({ p: new T.Vector3(x, y, z), text, b: b.g.name, floor, fact }); }

/* ===== 본관동(제2청사, 2011, 지상4/지하1, 1,711㎡) =====
   근거: 위성사진 2장(평면 · 지붕 · 주차), 사진 2장(남쪽 거리 쪽 · 북동쪽 주차장 쪽), 누리집 층별 면적
   · 평면: 북쪽 폭 약 25 m, 동쪽 면이 남쪽으로 가며 두 번 꺾이는 계단꼴, 정북에서 14° 남짓 틀어짐
   · 층: 지하1층 = 필로티(거리 · 주차장 높이), 1층 창 줄 + 남쪽 난간 테라스, 2층 = 창 없는 높은 벽(지휘훈련실, 2개 층 높이로 봄),
         3층 = 작은 창 3 + 격자 큰 창(동쪽 날개 제외, 470㎡), 4층 = 북쪽 띠 유리층(332㎡) + 동쪽으로 올라가는 경사 지붕 · 모서리 유리 상자
   · 동쪽 날개는 1 · 2층까지, 지붕은 난간 테라스(두 사진)
   · 주차: 줄 친 6칸(5대) + 동쪽 4대 + 필로티 아래 3대 = 12대
   치수 · 층높이는 사진 비율로 잰 추정 */
{
  const b = building('main', { name: '본관동(제2청사)', sub: '2011 · 지상4층 / 지하1층(필로티) · 1,711.31㎡', rows: ['4층 응급처치실습실 · 휴게실 · 탈의실 (북쪽 유리층 332㎡)', '3층 시민체험장 · 강의실 · 탈의실 (470㎡)', '2층 지휘훈련실 (504㎡, 2개 층 높이로 봄)', '1층 학교장실 · 사무실 (390㎡)', '지하 지하저수조 · 필로티 주차'] });
  const g = b.g; g.position.set(0, 0, 22); g.rotation.y = .24;
  const YD = -2.2;                                            // 운동장 높이(주차장 · 필로티 = 0)
  const Y1 = 3.4, Y2 = 7.3, Y3 = 13.9, Y4 = 17.8, Y5 = 21.2, t = .3, SM = mat.stone, SX = { sx: 1.5, sy: .75 };
  const PL = [[-12.5, -12.5], [12.5, -12.5], [12.5, -4], [9.9, -4], [9.9, 2.5], [4.9, 2.5], [4.9, 12.5], [-12.5, 12.5]];
  const PL3 = [[-12.5, -12.5], [12.5, -12.5], [12.5, -4], [4.9, -4], [4.9, 2.5], [0, 2.5], [0, 12.5], [-12.5, 12.5]];
  const PL4 = [[-12.5, -12.5], [12.5, -12.5], [12.5, 0], [-12.5, 0]];
  const shapeOf = (pts, k = 1) => { const sh = new T.Shape(); pts.forEach(([x, z], i) => i ? sh.lineTo(x * k, -z * k) : sh.moveTo(x * k, -z * k)); sh.closePath(); return sh; };
  const plate = (pts, y, h, m, k = 1, par = g) => { const eg = new T.ExtrudeGeometry(shapeOf(pts, k), { depth: h, bevelEnabled: false }); eg.rotateX(-Math.PI / 2); const o = new T.Mesh(eg, m); o.position.y = y; o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const wall = (x0, z0, x1, z1, y0, h, m = SM) => { const len = Math.hypot(x1 - x0, z1 - z0); const o = box(g, len, h, t, m, (x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2, SX); o.rotation.y = -Math.atan2(z1 - z0, x1 - x0); return o; };
  const ring = (pts, y0, h) => pts.forEach((p0, i) => { const p1 = pts[(i + 1) % pts.length]; wall(p0[0], p0[1], p1[0], p1[1], y0, h); });
  const rail = (x0, z0, x1, z1, y) => { const len = Math.hypot(x1 - x0, z1 - z0); const o = box(g, len, .06, .06, mat.frame, (x0 + x1) / 2, y + 1.1, (z0 + z1) / 2, { plain: true }); o.rotation.y = -Math.atan2(z1 - z0, x1 - x0); const n = Math.max(1, Math.round(len / .8)); const im = new T.InstancedMesh(new T.BoxGeometry(.04, 1.1, .04), mat.frame, n + 1), m4 = new T.Matrix4(); for (let i = 0; i <= n; i++) im.setMatrixAt(i, m4.makeTranslation(x0 + (x1 - x0) * i / n, y + .55, z0 + (z1 - z0) * i / n)); g.add(im); };
  // 지하1층(필로티): 북동쪽(x > 0, z < -4)만 기둥으로 열림
  wall(-12.5, -12.5, 0, -12.5, 0, Y1); wall(0, -12.5, 0, -4, 0, Y1); wall(0, -4, 9.9, -4, 0, Y1);
  for (let i = 3; i < PL.length; i++) { const p0 = PL[i], p1 = PL[(i + 1) % PL.length]; wall(p0[0], p0[1], p1[0], p1[1], 0, Y1); }
  for (const x of [4.2, 8.4, 12.2]) for (const z of [-12.2, -8, -4.3]) box(g, .7, Y1, .7, SM, x, Y1 / 2, z, SX);
  plate(PL, Y1 - .45, .45, SM);
  // 1 · 2층(전체 평면), 3층(PL3), 4층(북쪽 띠 유리)
  ring(PL, Y1, Y3 - Y1);
  plate(PL, Y2 - .22, .22, SM, 1.012); plate(PL, Y3 - .25, .3, SM, 1.012);
  ring(PL3, Y3, Y4 - Y3);
  plate(PL3, Y4 - .22, .25, SM, 1.012);
  const teal = new T.MeshStandardMaterial({ color: 0x4aa596, roughness: .7 }); shellMats.push(teal); clipMats.push(teal); teal.userData.op = 1;
  plate(PL, Y3 + .05, .1, teal, .985); plate(PL3, Y4 + .03, .1, teal, .985);
  // 동쪽 날개 지붕 테라스 난간(2층 위) · 3층 지붕 난간(남쪽 부분)
  rail(9.9, -4, 9.9, 2.5, Y3); rail(9.9, 2.5, 4.9, 2.5, Y3); rail(4.9, 2.5, 4.9, 12.5, Y3); rail(4.9, 12.5, 0, 12.5, Y3); rail(12.5, -4, 9.9, -4, Y3);
  rail(4.9, -4, 4.9, 2.5, Y4); rail(4.9, 2.5, 0, 2.5, Y4); rail(0, 2.5, 0, 12.5, Y4); rail(0, 12.5, -12.5, 12.5, Y4); rail(-12.5, 12.5, -12.5, 0, Y4); rail(12.5, -4, 4.9, -4, Y4);
  // 4층 유리층 + 동쪽으로 올라가는 경사 지붕 + 동쪽 끝 모서리 유리 상자(사진 1)
  { const x0 = -10, x1 = 12.3, z0 = -12.3, z1 = -.2, gh = Y5 - Y4, rise = 2.2, w = x1 - x0, d = z1 - z0, xc = 0, zc = (z0 + z1) / 2;
    box(g, w, gh, .12, mat.blueGlass, xc, Y4 + gh / 2, z0, { plain: true }); box(g, w, gh, .12, mat.blueGlass, xc, Y4 + gh / 2, z1, { plain: true });
    box(g, .12, gh, d, mat.blueGlass, x0, Y4 + gh / 2, zc, { plain: true }); box(g, .12, gh, d, mat.blueGlass, x1, Y4 + gh / 2, zc, { plain: true });
    const mm = new T.InstancedMesh(new T.BoxGeometry(.1, gh, .16), mat.frame, 30), m4 = new T.Matrix4(); for (let i = 0; i < 15; i++) { mm.setMatrixAt(i, m4.makeTranslation(x0 + i * w / 14, Y4 + gh / 2, z0 - .05)); mm.setMatrixAt(15 + i, m4.makeTranslation(x0 + i * w / 14, Y4 + gh / 2, z1 + .05)); } g.add(mm);
    const roofG = new T.MeshStandardMaterial({ color: 0x2a3440, roughness: .15, metalness: .7, envMapIntensity: 1.3 }); shellMats.push(roofG); clipMats.push(roofG); roofG.userData.op = 1;
    // 휘어 오르는 흰 곡면(돛) 지붕: 북쪽 낮고 남쪽 끝이 위로 휘어 올라감(드론 사진)
    const R2 = rise + 1.2, crv = u => R2 * Math.pow(u / d, 2.2);
    const sail = new T.Shape(); sail.moveTo(-.4, -.1); for (let i = 0; i <= 24; i++) { const u = i / 24 * (d + .6); sail.lineTo(u, crv(u)); } for (let i = 24; i >= 0; i--) { const u = i / 24 * (d + .6); sail.lineTo(u, crv(u) + .32); } sail.lineTo(-.4, .22);
    const sg = new T.ExtrudeGeometry(sail, { depth: w + 1.1, bevelEnabled: false, curveSegments: 24 });
    const sm = new T.MeshStandardMaterial({ color: 0xf1f2f0, roughness: .35, metalness: .35, side: T.DoubleSide }); shellMats.push(sm); clipMats.push(sm); sm.userData.op = 1;
    const so = new T.Mesh(sg, sm); so.rotation.y = -Math.PI / 2; so.position.set(x1 + .55, Y5, z0 - .3); so.castShadow = true; g.add(so);
    const cs = new T.Shape(); cs.moveTo(0, 0); for (let i = 0; i <= 20; i++) { const u = i / 20 * d; cs.lineTo(u, crv(u)); } cs.lineTo(d, 0); cs.lineTo(0, 0);
    for (const x of [x0, x1]) add(g, new T.ShapeGeometry(cs), mat.blueGlass, x, Y5, z0, { ry: -Math.PI / 2, cast: false });
    add(g, new T.PlaneGeometry(w, crv(d) - .05), mat.blueGlass, xc, Y5 + (crv(d) - .05) / 2, z1, { cast: false });
    for (let i = 0; i <= 8; i++) { const zz = z0 + i * d / 8; box(g, w + .2, .06, .08, mat.frame, xc, Y5 + crv(zz - z0) + .02, zz, { plain: true }); }
    const cx = x0 + 1.7, cz = z1 - 1.7, ch = gh + rise + 1.4;                                 // 남서 모서리 유리(사진: 경사 지붕 높은 끝)
    box(g, 3.4, ch, 3.4, mat.blueGlass, cx, Y4 + ch / 2, cz, { plain: true });
    for (const [dx, dz] of [[-1.7, 1.7], [1.7, 1.7], [-1.7, -1.7]]) box(g, .14, ch, .14, mat.frame, cx + dx, Y4 + ch / 2, cz + dz, { plain: true });
    for (let i = 1; i < 3; i++) box(g, 3.5, .08, 3.5, mat.frame, cx, Y4 + i * ch / 3, cz, { plain: true });
    box(g, 3.9, .4, 3.9, mat.paint, cx, Y4 + ch + .2, cz, { plain: true });
    // 4층 북서쪽 석재 계단실 + 안테나(사진: 유리층 왼쪽 위)
    box(g, 4.2, gh + 3.2, 4.2, SM, x0 + 2.1, Y4 + (gh + 3.2) / 2, z0 + 2.1, SX);
    add(g, new T.CylinderGeometry(.05, .05, 3, 6), mat.frame, x0 + 2.1, Y4 + gh + 4.7, z0 + 2.1);
    box(g, 1.6, .06, .06, mat.frame, x0 + 2.1, Y4 + gh + 5.4, z0 + 2.1, { plain: true }); }
  // 3층 지붕: 흰 루버(가운데 서쪽) · 설비 3개(서쪽 가장자리)
  { const x0 = -9, x1 = 2, z0 = 1.5, z1 = 8; const n = 16, im = new T.InstancedMesh(new T.BoxGeometry(x1 - x0, .12, .22), mat.paint, n), m4 = new T.Matrix4();
    for (let i = 0; i < n; i++) im.setMatrixAt(i, m4.makeTranslation((x0 + x1) / 2, Y4 + 3.0, z0 + i * (z1 - z0) / (n - 1))); im.castShadow = true; g.add(im);
    for (const x of [x0, x1]) for (const z of [z0, z1]) box(g, .25, 3, .25, mat.paint, x, Y4 + 1.5, z, { plain: true }); }
  stage(() => {                                                // 옥상 세부(드론 사진): 실외기 한 줄 · 태양광 패널 · 하늘색 옥탑 · 파라펫 갓돌
    const acM = new T.MeshStandardMaterial({ color: 0xeef0ee, roughness: .5, metalness: .2 }), fan = new T.MeshStandardMaterial({ color: 0x3a3f44, roughness: .6 });
    const acG = new T.BoxGeometry(1.0, 1.25, .7), fanG = new T.CylinderGeometry(.34, .34, .04, 16); fanG.rotateX(Math.PI / 2);
    const ac = new T.InstancedMesh(acG, acM, 8), fn = new T.InstancedMesh(fanG, fan, 8), m4 = new T.Matrix4();
    for (let i = 0; i < 8; i++) { ac.setMatrixAt(i, m4.makeTranslation(-3 + i * 1.1, Y4 + .72, 3.4)); fn.setMatrixAt(i, m4.makeTranslation(-3 + i * 1.1, Y4 + .78, 3.06)); }
    ac.castShadow = true; g.add(ac, fn);
    const pv = new T.MeshStandardMaterial({ color: 0x1b2a44, roughness: .2, metalness: .6, envMapIntensity: 1.2 }), pvF = new T.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .4, metalness: .8 });
    for (let i = 0; i < 4; i++) { const pnl = box(g, 1.7, .06, 2.4, pv, -10.6, Y4 + .9, 1.2 + i * 2.8, { plain: true }); pnl.rotation.x = -.45; box(g, .06, .9, .06, pvF, -10.6 + .8, Y4 + .45, 1.8 + i * 2.8, { plain: true }); box(g, .06, .9, .06, pvF, -10.6 - .8, Y4 + .45, 1.8 + i * 2.8, { plain: true }); }
    const hut = new T.MeshStandardMaterial({ color: 0x8fd0dc, roughness: .5 });
    box(g, 2.4, 2.3, 2.2, hut, -4.5, Y4 + 1.15, 9.6, { plain: true }); box(g, 2.7, .15, 2.5, mat.paint, -4.5, Y4 + 2.35, 9.6, { plain: true });
    box(g, .9, 1.9, .05, mat.frame, -4.5, Y4 + 1.0, 8.47, { plain: true });
    const cap = (pts, y) => pts.forEach((p0, i) => { const p1 = pts[(i + 1) % pts.length]; const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); const o = box(g, len + .3, .5, .35, SM, (p0[0] + p1[0]) / 2, y + .25, (p0[1] + p1[1]) / 2, SX); o.rotation.y = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); });
    cap(PL3, Y4); cap([[4.9, -4], [9.9, -4], [9.9, 2.5], [4.9, 2.5]], Y3); cap([[0, 2.5], [4.9, 2.5], [4.9, 12.5], [0, 12.5]], Y3);
    for (const pts of [PL, PL3]) { const y0 = pts === PL ? Y1 : Y3, h = pts === PL ? Y3 - Y1 : Y4 - Y3;
      pts.forEach((p0, i) => { const p1 = pts[(i + 1) % pts.length], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); const gm = new T.MeshBasicMaterial({ map: TX.grime, transparent: true, depthWrite: false }); clipMats.push(gm); const o = new T.Mesh(new T.PlaneGeometry(len, h), gm); const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); o.rotation.y = -ang; const nx = Math.sin(ang), nz = -Math.cos(ang); o.position.set((p0[0] + p1[0]) / 2 - nx * .17, y0 + h / 2, (p0[1] + p1[1]) / 2 - nz * .17); o.renderOrder = 2; g.add(o); }); }
  });
  for (const dx of [0, .8]) add(g, new T.CylinderGeometry(.06, .06, 3.2, 6), mat.frame, 9 + dx, Y5 + 3.6, -6);
  // 계단 · 승강기 탑(4층 지붕 위로 3 m, 세로 유리창)
  { const cx = 7.6, cz = -1.6, tw = 4.6, top = Y5 + 3, th = top - Y1;
    box(g, tw, th, tw, SM, cx, Y1 + th / 2, cz, SX);
    box(g, 1.4, th - 3, .12, mat.blueGlass, cx, Y1 + 1.5 + (th - 3) / 2, cz + tw / 2 + .02, { plain: true });
    box(g, .12, th - 3, 1.2, mat.blueGlass, cx + tw / 2 + .02, Y1 + 1.5 + (th - 3) / 2, cz, { plain: true });
    for (const yy of [Y5 + 1.2, Y5 - 2.5]) box(g, .12, .9, .9, mat.glass, cx + tw / 2 + .03, yy, cz + 1.4, { plain: true });
    box(g, tw + .5, .4, tw + .5, SM, cx, top + .2, cz, SX); }
  // 동쪽 면(주차장 쪽, 실사 사진) 5칸 격자 유리 매스: 북쪽 덩어리 동쪽 면, 필로티 2칸 위 1~4층, 1.6 m 튀어나옴, 석재 테두리, 새매 무늬
  { const zc = -8.3, w = 8.6, y0 = Y1, h = Y5 - Y1, x = 12.5 + .8;
    box(g, 1.6, h + .6, .5, SM, x, y0 + h / 2, zc - w / 2, SX); box(g, 1.6, h + .6, .5, SM, x, y0 + h / 2, zc + w / 2, SX);
    box(g, 1.9, .6, w + .5, SM, x + .1, y0 + h + .3, zc, SX); box(g, 1.9, .5, w + .5, SM, x + .1, y0 - .25, zc, SX);
    rail(x + .9, zc - w / 2, x + .9, zc + w / 2, y0 + h + .6);
    box(g, .12, h, w, mat.blueGlass, x + .7, y0 + h / 2, zc, { plain: true });
    const cols = 5, levels = [Y1, Y2, (Y2 + Y3) / 2, Y3, Y4, Y5], gm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat.frame, 40), m4 = new T.Matrix4(); let k = 0;
    for (let i = 0; i <= cols; i++) gm.setMatrixAt(k++, m4.makeScale(.12, h, .18).setPosition(x + .78, y0 + h / 2, zc - w / 2 + i * w / cols));
    for (let j = 0; j < levels.length; j++) { gm.setMatrixAt(k++, new T.Matrix4().makeScale(.12, .18, w).setPosition(x + .78, levels[j], zc)); if (j < levels.length - 1) gm.setMatrixAt(k++, new T.Matrix4().makeScale(.12, .06, w).setPosition(x + .78, (levels[j] + levels[j + 1]) / 2, zc)); }
    gm.count = k; g.add(gm);
    const bird = ctex(128, 64, (c) => { c.fillStyle = '#0d1520'; c.beginPath(); c.moveTo(64, 30); c.quadraticCurveTo(36, 8, 4, 22); c.quadraticCurveTo(34, 24, 56, 40); c.lineTo(64, 58); c.lineTo(72, 40); c.quadraticCurveTo(94, 24, 124, 22); c.quadraticCurveTo(92, 8, 64, 30); c.fill(); });
    const bm = new T.MeshBasicMaterial({ map: bird, transparent: true, side: T.DoubleSide }); clipMats.push(bm);
    for (const [dz, yy] of [[-3.1, 17.5], [1.1, 18.6], [3.2, 15.2], [-1.2, 12.6], [-3.6, 20.1], [3.6, 19.8], [-3.2, 9.5], [2.4, 10.4]]) { const o = new T.Mesh(new T.PlaneGeometry(1.1, .55), bm); o.position.set(x + .86, yy, zc + dz); o.rotation.y = Math.PI / 2; g.add(o); } }
  // 정면(북쪽) 통창: 훈련탑 바로 뒤 좁은 유리 띠(정면 사진)
  { const xc = .2, w = 3.6, y0 = Y1 + .4, h = Y4 - Y1 - .6, z = -12.5 - .12;
    box(g, w, h, .12, mat.blueGlass, xc, y0 + h / 2, z, { plain: true });
    const gm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat.frame, 14), m4 = new T.Matrix4(); let k = 0;
    for (let i = 0; i <= 3; i++) gm.setMatrixAt(k++, m4.makeScale(.09, h, .14).setPosition(xc - w / 2 + i * w / 3, y0 + h / 2, z - .06));
    for (let j = 0; j <= 7; j++) gm.setMatrixAt(k++, new T.Matrix4().makeScale(w, .09, .14).setPosition(xc, y0 + j * h / 7, z - .06));
    gm.count = k; g.add(gm); }
  // 창(사진에 보이는 남쪽 · 북동쪽은 센 그대로, 서쪽 · 북서쪽은 추정)
  const win = Windows(g);
  for (const x of [-11, -8.6, -6.2, -3.8, -1.4]) win.add(x, Y1 + 2.0, 12.5 + .16, 1.3, 1.3, 'S');        // 남 1층 5개
  for (const x of [-6, -3.7, -1.4]) win.add(x, Y3 + 2.3, 12.5 + .16, 1.0, 1.0, 'S');                     // 남 3층 작은 창 3개
  win.add(2.4, Y1 + 2.0, 12.5 + .16, 1.3, 1.3, 'S'); win.add(2.4, Y2 + 3.2, 12.5 + .16, 1.3, 2.2, 'S');  // 동쪽 날개 남면
  for (const z of [5, 9.5]) { win.add(4.9 + .16, Y1 + 2.0, z, 1.2, 1.3, 'E'); win.add(4.9 + .16, Y2 + 3.2, z, 1.2, 2.2, 'E'); }
  win.add(9.9 + .16, Y1 + 2.0, 1, 1.0, 1.2, 'E'); win.add(9.9 + .16, Y2 + 3.2, 1, 1.0, 2.0, 'E');
  for (const y of [2.0, Y1 + 2.0, Y2 + 3.2, Y3 + 2.0]) win.add(9.9 + .16, y, -2.6, .9, 1.1, 'E');               // 유리 매스 왼쪽 석재 면: 층마다 작은 창 1개(실사)
  win.add(4.9 + .16, Y3 + 2.0, -1, 1.0, 1.2, 'E');
  for (const x of [-12, -10.2, -8.4, -6.6, -4.8]) win.add(x + .4, Y1 + 2.0, -12.5 - .16, 1.2, 1.3, 'N');          // 정면 1층 창 줄(사진)
  for (const z of [-6, 0, 6]) for (const y of [Y1 + 2.0, Y3 + 2.0]) win.add(-12.5 - .16, y, z, 1.2, 1.3, 'W');   // 서쪽 측면(추정)
  win.build();
  // 정면 = 북쪽 면(마당 · 운동장 쪽, 사진 3~6). 왼쪽(동)부터: 훈련탑이 앞을 가림 → 통창 유리 → 휘장 · 글자 벽 → 앞으로 곧게 내려오는 계단
  { const em = ctex(256, 300, (c) => { c.fillStyle = '#1f4fa0'; c.beginPath(); c.moveTo(20, 20); c.lineTo(236, 20); c.lineTo(236, 170); c.quadraticCurveTo(236, 260, 128, 290); c.quadraticCurveTo(20, 260, 20, 170); c.closePath(); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.stroke(); c.fillStyle = '#fff'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText('I F A', 128, 92); c.fillStyle = '#d9b44a'; c.beginPath(); c.ellipse(128, 175, 60, 34, 0, 0, 7); c.fill(); });
    em.wrapS = em.wrapT = T.ClampToEdgeWrapping; const m = new T.MeshStandardMaterial({ map: em, transparent: true, roughness: .4 }); clipMats.push(m);
    const o = new T.Mesh(new T.PlaneGeometry(1.3, 1.55), m); o.position.set(-4.4, Y4 - 2.4, -12.5 - .17); o.rotation.y = Math.PI; g.add(o); }
  signPlane(g, '인천소방학교', '#1f4fa0', -9.4, Y4 - 2.4, -12.5 - .17, 8.6, 1.35, Math.PI);
  // 1층 테라스(마당보다 한 층 높음) + 난간
  box(g, 10, .3, 3.2, ground.conc, -7.5, Y1 - .15, -12.5 - 1.6, { plain: true });
  rail(-12.5, -15.7, -10.6, -15.7, Y1); rail(-7.4, -15.7, -2.5, -15.7, Y1); rail(-12.5, -12.5, -12.5, -15.7, Y1);
  // 운동장(계단 아래)은 주차장 · 필로티보다 YD 만큼 낮음(드론 사진). 계단은 운동장에서 1층 테라스까지 쉼참 2곳을 두고 곧게 오름(배치도 「계단참」)
  { const x = -9, w = 3.2, rise = .175, run = .3, flights = [11, 11, 10], land = 1.4, H = Y1 - YD;
    const st = new T.InstancedMesh(new T.BoxGeometry(w, 1, run + .02), ground.conc, 40), m4 = new T.Matrix4(); let k = 0, z = -15.7, y = Y1;
    const pts = [[z, y]];
    flights.forEach((n, fi) => { for (let i = 0; i < n; i++) { y -= rise; const top = y, hh = top - YD; st.setMatrixAt(k++, m4.makeScale(1, hh, 1).setPosition(x, YD + hh / 2, z - run / 2)); z -= run; } pts.push([z, y]);
      if (fi < flights.length - 1) { const hh = y - YD; box(g, w, hh, land, ground.conc, x, YD + hh / 2, z - land / 2, { plain: true }); z -= land; pts.push([z, y]); } });
    st.count = k; st.castShadow = st.receiveShadow = true; g.add(st);
    const zEnd = z, L = -15.7 - zEnd;
    for (const sx of [x - w / 2 - .15, x + w / 2 + .15]) { const sw = new T.Shape(); sw.moveTo(0, 0); pts.forEach(([zz, yy]) => sw.lineTo(-15.7 - zz, yy - YD + .3)); sw.lineTo(L, 0); sw.lineTo(0, 0);
      const eg = new T.ExtrudeGeometry(sw, { depth: .3, bevelEnabled: false }); eg.translate(0, 0, -.15); const o = new T.Mesh(eg, mat.paint); o.rotation.y = Math.PI / 2; o.position.set(sx, YD, -15.7); o.castShadow = true; g.add(o); }
    for (const sx of [x - w / 2 + .1, x + w / 2 - .1]) for (let i = 0; i < pts.length - 1; i++) { const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], len = Math.hypot(z0 - z1, y0 - y1); const hr = box(g, .06, .06, len, mat.frame, sx, (y0 + y1) / 2 + 1.0, (z0 + z1) / 2, { plain: true }); hr.rotation.x = Math.atan2(y0 - y1, z0 - z1); }
    // 바위 · 관목 조경 비탈(계단 왼쪽, 탑 기단까지)
    const sl = new T.Shape(); sl.moveTo(0, 0); sl.lineTo(L + 1.5, 0); sl.lineTo(0, H); sl.lineTo(0, 0);
    const eg = new T.ExtrudeGeometry(sl, { depth: 5.2, bevelEnabled: false });
    const mound = new T.Mesh(eg, new T.MeshStandardMaterial({ color: 0x6f7d4a, roughness: 1 })); mound.rotation.y = Math.PI / 2; mound.position.set(-7.1, YD, -15.7); mound.receiveShadow = true; g.add(mound);
    const rk = new T.InstancedMesh(new T.DodecahedronGeometry(.6, 0), new T.MeshStandardMaterial({ color: 0x9a968c, roughness: .95 }), 110), sh = new T.InstancedMesh(new T.IcosahedronGeometry(.6, 1), new T.MeshStandardMaterial({ color: 0x3f6a34, roughness: .95 }), 60);
    const q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
    for (let i = 0; i < 110; i++) { const u = rnd(), xx = -7 + rnd() * 5, zz = -15.7 - u * (L + 1.2), yy = YD + H * (1 - u) * (L / (L + 1.5)); q.setFromEuler(new T.Euler(rnd() * 3, rnd() * 3, rnd() * 3)); sc.set(rr(.6, 1.4), rr(.4, .8), rr(.6, 1.2)); rk.setMatrixAt(i, new T.Matrix4().compose(v.set(xx, yy, zz), q, sc)); }
    for (let i = 0; i < 60; i++) { const u = rnd(), xx = -7 + rnd() * 5, zz = -15.7 - u * (L + 1.2), yy = YD + H * (1 - u) * (L / (L + 1.5)) + .3; sc.setScalar(rr(.6, 1.2)); sh.setMatrixAt(i, new T.Matrix4().compose(v.set(xx, yy, zz), new T.Quaternion(), sc)); }
    rk.castShadow = sh.castShadow = true; g.add(rk, sh);
    box(g, 5.2, .45, 1.2, ground.conc, -4.5, YD + .22, zEnd - 1.6, { plain: true });                    // 비탈 앞 단
    for (const xx of [-6.2, -4.8, -3.4]) add(g, new T.CylinderGeometry(.06, .08, 11, 8), mat.frame, xx, YD + 5.5, zEnd - 1.6);   // 깃대 3개
    const fl = new T.MeshStandardMaterial({ color: 0xe8692c, roughness: .8, side: T.DoubleSide }); add(g, new T.PlaneGeometry(1.2, .8), fl, -3.4 + .6, YD + 10.4, zEnd - 1.6, { cast: false });
    // 계단 서쪽 · 탑 동쪽 위단과 운동장 사이 옹벽
    const RW = ground.conc;
    box(g, 37, -YD, .4, RW, -30.5, YD / 2, -26.2, { plain: true });
    box(g, 11, -YD, .4, RW, 14, YD / 2, -26.2, { plain: true });
    rail(-49, -26, -10.6, -26, 0); rail(8.5, -26, 19.5, -26, 0); }
  // 운동장(넓은 콘크리트 마당, 계단 아래 · YD 높이)
  { const yg = new T.PlaneGeometry(70, 46); yg.rotateX(-Math.PI / 2); const uv = yg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 7); const y = new T.Mesh(yg, ground.conc); y.position.set(-14, YD + .03, -49.2); y.receiveShadow = true; g.add(y);
    for (let i = 0; i < 7; i++) { const l = new T.Mesh(new T.PlaneGeometry(.12, 44).rotateX(-Math.PI / 2), ground.paving); l.position.set(-44 + i * 10, YD + .05, -49.2); g.add(l); }   // 콘크리트 줄눈
  // 운동장 → 주차장 오르막 아스팔트 길(동쪽 모서리, 드론 사진)
    const L = 16, rg = new T.PlaneGeometry(9, Math.hypot(L, -YD)); rg.rotateX(-Math.PI / 2); const uv2 = rg.attributes.uv; for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv2.getX(i) * 9 / 8, uv2.getY(i) * 2);
    const rp = new T.Mesh(rg, ground.asphalt); rp.rotation.x = Math.atan2(-YD, L); rp.position.set(25.5, YD / 2 + .05, -24 - L / 2); rp.receiveShadow = true; g.add(rp);
    box(g, .3, -YD + .9, L, ground.conc, 20.8, YD / 2 + .2, -24 - L / 2, { plain: true });
    const ap = new T.Mesh(new T.PlaneGeometry(12, 14).rotateX(-Math.PI / 2), ground.asphalt); ap.position.set(25.5, YD + .04, -47); ap.receiveShadow = true; g.add(ap); }
  // ===== 소방 훈련탑(1996, 지상7/지하1) + 인공암벽(2009, 25 m × 3 m): 본관동 북서쪽에 붙음(사진 · 위성사진) =====
  // 실사: 훈련탑은 본관동과 4~5 m 떨어져 섬(사이에 초록 그물 차양 · 통로)
  { const tx = 3, tz = -22.3, TW = 11, TD = 10, base = 3.4, FHt = 2.9, NF = 5, top = base + FHt * NF;   // 사진: 꼭대기가 본관동 3층 지붕 높이쯤
    const tg = new T.Group(); tg.position.set(tx, YD, tz); g.add(tg);
    const PM = mat.paint, S3 = { sx: 3, sy: 3 };
    // 기단(1층, 흰 상자, 문)
    box(tg, TW + 1.5, base, TD + 1.5, PM, 0, base / 2, -.5, S3);
    box(tg, 3.2, 2.6, .12, mat.shutter, -2, 1.3, -TD / 2 - 1.26, { sx: 1, sy: 1 });
    rail(tx - TW / 2 - .75, tz - TD / 2 - 1.25, tx + TW / 2 + .75, tz - TD / 2 - 1.25, base + YD);
    // 층마다 발코니 개구부(북 · 서 면), 뒤(남)와 동은 막힘
    for (let f = 0; f < NF; f++) { const y = base + f * FHt;
      box(tg, TW, .8, .3, PM, 0, y + .4, -TD / 2, S3); box(tg, TW, .7, .3, PM, 0, y + FHt - .35, -TD / 2, S3);
      for (const x of [-TW / 2 + .5, -1, 3.5, TW / 2 - .5]) box(tg, 1.0, FHt - 1.5, .3, PM, x, y + FHt / 2 + .05, -TD / 2, S3);
      box(tg, .3, .8, TD, PM, -TW / 2, y + .4, 0, S3); box(tg, .3, .7, TD, PM, -TW / 2, y + FHt - .35, 0, S3);
      for (const z of [-TD / 2 + .5, 0, TD / 2 - .5]) box(tg, .3, FHt - 1.5, 1.0, PM, -TW / 2, y + FHt / 2 + .05, z, S3);
      box(tg, TW - .8, FHt - 1.5, .1, mat.dark, 0, y + FHt / 2 + .05, -TD / 2 + 1.2, { plain: true });
      box(tg, .1, FHt - 1.5, TD - .8, mat.dark, -TW / 2 + 1.2, y + FHt / 2 + .05, 0, { plain: true });
      box(tg, TW, .25, TD, PM, 0, y, 0, S3); }
    box(tg, TW, top - base, .3, PM, 0, base + (top - base) / 2, TD / 2, S3);
    for (let f = 0; f < NF; f++) { const y = base + f * FHt;                                  // 동쪽 면 개구부(주차장 쪽 실사)
      box(tg, .3, .8, TD, PM, TW / 2, y + .4, 0, S3); box(tg, .3, .7, TD, PM, TW / 2, y + FHt - .35, 0, S3);
      for (const z of [-TD / 2 + .5, 0, TD / 2 - .5]) box(tg, .3, FHt - 1.5, 1.0, PM, TW / 2, y + FHt / 2 + .05, z, S3);
      box(tg, .1, FHt - 1.5, TD - .8, mat.dark, TW / 2 - 1.2, y + FHt / 2 + .05, 0, { plain: true }); }
    box(tg, TW + .3, .35, TD + .3, PM, 0, top, 0, S3);
    // 옥상 데크 난간 + 휘어진 차양(사진: 꼭대기 고리 모양)
    rail(tx - TW / 2, tz - TD / 2, tx + TW / 2, tz - TD / 2, top + YD); rail(tx - TW / 2, tz - TD / 2, tx - TW / 2, tz + TD / 2, top + YD);
    const can = new T.Mesh(new T.CylinderGeometry(5.2, 5.2, .35, 40, 1, true, -.3, 2.4), PM); can.position.set(1, top + 2.6, 0); tg.add(can);
    const can2 = new T.Mesh(new T.RingGeometry(4.2, 5.2, 40, 1, -.3, 2.4), PM); can2.rotation.x = -Math.PI / 2; can2.position.set(1, top + 2.8, 0); tg.add(can2);
    for (const a of [-.1, 1, 1.9]) box(tg, .18, 2.8, .18, mat.frame, 1 + Math.sin(a) * 4.7, top + 1.4, Math.cos(a) * 4.7, { plain: true });
    box(tg, 7, 3, .4, PM, TW / 2 + 3.5, 1.5, -TD / 2 - 1.2, S3);
    signPlane(tg, '인천소방학교 훈련탑', '#1f4fa0', 0, base + .9, -TD / 2 - .2, 6, .7, Math.PI, '#ffffff');
    // 인공암벽: 탑 남서 모서리(본관동 쪽), 서쪽을 봄
    const WH = top + 1.2, cg = new T.CylinderGeometry(3.6, 3.6, WH, 24, 22, true, -0.7, 1.4);   // 누리집 25 m 는 아래 마당부터 잰 높이로 봄
    const uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 4);
    const pp = cg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i); const k = 1 + (Math.sin(y * 1.3 + x) * .08 + Math.sin(y * .45) * .1); pp.setXYZ(i, x * k, y, z * k); } cg.computeVertexNormals();
    const wl = add(tg, cg, mat.rock, -TW / 2 - .6, WH / 2, -TD / 2 + 1.6, { ry: -Math.PI / 2 - .6 });
    const holdM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }); clipMats.push(holdM);
    const holds = new T.InstancedMesh(new T.IcosahedronGeometry(.13, 0), holdM, 160), cols = [0xe8442b, 0xf2c230, 0x2d7fd3, 0x2da35a, 0x8b4fc8], c = new T.Color(), m4 = new T.Matrix4();
    for (let i = 0; i < 160; i++) { const a = -.65 + rnd() * 1.3, yy = .5 + rnd() * (WH - 1); m4.makeRotationY(rnd() * 6).setPosition(Math.sin(a) * 3.75, yy - WH / 2, Math.cos(a) * 3.75); holds.setMatrixAt(i, m4); holds.setColorAt(i, c.set(cols[i % 5])); }
    holds.position.copy(wl.position); holds.rotation.copy(wl.rotation); tg.add(holds);
    const ov = add(tg, new T.SphereGeometry(2.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat.rock, -TW / 2 - 2.0, WH - .7, -TD / 2 + .4); ov.scale.set(1, .6, 1.2);
    room(b, '훈련탑 · 인공암벽', tx, top + YD + 4, tz, -2, 1); }
  // 훈련탑 ↔ 본관동 사이(실사): 초록 그물 차양 + 통로 지붕
  { const net = new T.MeshStandardMaterial({ color: 0x2f8f6a, roughness: .8, transparent: true, opacity: .6, side: T.DoubleSide }); clipMats.push(net);
    const zt = -17.3, zb = -12.6, yt = 10.2, yb = 7.6, L = Math.hypot(zt - zb, yt - yb);
    const o = new T.Mesh(new T.PlaneGeometry(9, L), net); o.position.set(4, (yt + yb) / 2, (zt + zb) / 2); o.rotation.x = -Math.PI / 2 + Math.atan2(yt - yb, zb - zt); g.add(o);
    for (const x of [-.4, 8.4]) { const c = box(g, .05, .05, L, mat.frame, x, (yt + yb) / 2, (zt + zb) / 2, { plain: true }); c.rotation.x = Math.atan2(yt - yb, zb - zt); }
    box(g, 6, .2, 4.6, mat.roofGray, 9.5, Y1 + .1, -15, { plain: true });
    for (const [x, z] of [[6.6, -16.9], [12.4, -16.9]]) box(g, .15, Y1, .15, mat.frame, x, Y1 / 2, z, { plain: true }); }
  // 펌프차 2대(사진: 탑 앞 · 운동장)
  stage(() => { pumper(g, 5, YD, -36, .1); pumper(g, 14, YD, -50, 1.5); });
  stage(() => {
    const ochre = new T.MeshStandardMaterial({ map: TX.paint, color: 0xd9b46a, roughness: .85 }), white = new T.MeshStandardMaterial({ map: TX.beige, color: 0xffffff, roughness: .7 }), blueR = new T.MeshStandardMaterial({ color: 0x2f8fd6, roughness: .5, metalness: .4 }), brownR = new T.MeshStandardMaterial({ color: 0x7a3b2c, roughness: .6, metalness: .3 }), glassC = CAR.M.glass;
    const gable = (w, d, h, x, y, z, m, ry = 0) => { const s = new T.Shape(); s.moveTo(-d / 2 - .4, 0); s.lineTo(0, h); s.lineTo(d / 2 + .4, 0); s.lineTo(d / 2 + .4, .18); s.lineTo(0, h + .18); s.lineTo(-d / 2 - .4, .18); const eg = new T.ExtrudeGeometry(s, { depth: w + .6, bevelEnabled: false }); eg.translate(0, 0, -(w + .6) / 2); const o = new T.Mesh(eg, m); o.rotation.y = Math.PI / 2 + ry; o.position.set(x, y, z); o.castShadow = true; g.add(o); };
    // 노란 별관동(3층, 파란 지붕, 옥상 태양열 집열기): 운동장 맞은편 끝
    box(g, 20, 10.5, 11, ochre, -10, YD + 5.25, -80, { sx: 3, sy: 3 }); gable(20, 11, 1.4, -10, YD + 10.5, -80, blueR);
    const wn = Windows(g, glassC); for (let f = 0; f < 3; f++) for (let i = 0; i < 5; i++) wn.add(-17.5 + i * 3.8, YD + 1.8 + f * 3.4, -80 + 5.66, 2.6, 1.4, 'S'); wn.build();
    for (let i = 0; i < 3; i++) { const p = box(g, 2.2, .08, 1.4, CAR.M.glass, -16 + i * 2.6, YD + 12.6, -77.5, { plain: true }); p.rotation.x = .6; add(g, new T.CylinderGeometry(.3, .3, 2.2, 12), CAR.M.rim, -16 + i * 2.6, YD + 13.2, -78.3, { rz: Math.PI / 2 }); }
    // 흰 창고 두 동(파란 지붕 · 적갈색 지붕, 끝벽 벽화)
    box(g, 18, 4.2, 8, white, 34, YD + 2.1, -60, { sx: 1, sy: 1 }); gable(18, 8, 1.1, 34, YD + 4.2, -60, brownR);
    box(g, 18, 4.4, 8, white, 36, YD + 2.2, -72, { sx: 1, sy: 1 }); gable(18, 8, 1.1, 36, YD + 4.4, -72, blueR);
    const wn2 = Windows(g, glassC); for (const z of [-60, -72]) for (let i = 0; i < 4; i++) wn2.add(28 + i * 4, YD + 2.4, z + 4.16, 1.2, .9, 'S'); wn2.build();
    // 붉은 그늘막 수영장(수난구조 훈련장) + 파란 컨테이너
    box(g, 30, 1.2, 11, mat.paint, 46, YD + .6, -88, { sx: 3, sy: 3 }); const pw = new T.Mesh(new T.PlaneGeometry(29, 10).rotateX(-Math.PI / 2), ground.water); pw.position.set(46, YD + 1.0, -88); g.add(pw);
    const sailM = new T.MeshStandardMaterial({ color: 0xd8553a, roughness: .8, side: T.DoubleSide });
    for (let i = 0; i < 6; i++) for (const zz of [-90.5, -85.5]) { const sg = new T.PlaneGeometry(4.6, 4.6, 4, 4); const pp = sg.attributes.position; for (let k = 0; k < pp.count; k++) { const a = pp.getX(k) / 2.3, b = pp.getY(k) / 2.3; pp.setZ(k, -(1 - a * a) * (1 - b * b) * .6); } sg.computeVertexNormals(); sg.rotateX(-Math.PI / 2); const o = new T.Mesh(sg, sailM); o.position.set(33.5 + i * 5, YD + 4.6, zz); o.castShadow = true; g.add(o); }
    for (let i = 0; i <= 6; i++) for (const zz of [-93, -83]) box(g, .14, 4.6, .14, mat.frame, 31 + i * 5, YD + 2.3, zz, { plain: true });
    const cont = new T.MeshStandardMaterial({ color: 0x2249a8, roughness: .5, metalness: .4 });
    box(g, 6, 2.6, 2.4, cont, 26, YD + 1.3, -82, { plain: true }); box(g, 6, 2.6, 2.4, cont, 26, YD + 3.9, -82, { plain: true });
    // 아치 지붕 체육관(운동장 서쪽 너머)
    const ar = new T.CylinderGeometry(14, 14, 60, 32, 1, true, -Math.PI / 2, Math.PI); ar.rotateZ(Math.PI / 2); ar.scale(1, .55, 1);
    const arM = new T.MeshStandardMaterial({ color: 0xd9dde0, roughness: .35, metalness: .6, side: T.DoubleSide });
    const arch = new T.Mesh(ar, arM); arch.rotation.y = Math.PI / 2; arch.position.set(-74, YD + 6, -60); arch.castShadow = true; g.add(arch);
    box(g, 28, 6, 60, white, -74, YD + 3, -60, { sx: 1, sy: 1 });
    // 운동장 둘레 차들
    [[-40, -36, 0x2b2f36], [-40, -39, 0xf1f2f3], [-40, -42, 0x8a9099], [-30, -70, 0xe8e9ea], [10, -66, 0xffffff]].forEach(([x, z, c]) => car(g, x, z, 0, c).position.y = YD);
  });
  // 주차장(지하1층 높이): 줄 친 6칸(5대) + 동쪽 줄 4칸(4대) + 필로티 아래 3대 = 12대
  { const pg = new T.PlaneGeometry(24, 30); pg.rotateX(-Math.PI / 2); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 36 / 8, uv.getY(i) * 18 / 8); const pk = new T.Mesh(pg, ground.asphalt); pk.position.set(27, .04, -9); pk.receiveShadow = true; g.add(pk);
    const ln = (w, d, x, z) => { const o = new T.Mesh(new T.PlaneGeometry(w, d), ground.line); o.rotation.x = -Math.PI / 2; o.position.set(x, .06, z); g.add(o); };
    for (let i = 0; i <= 6; i++) ln(5, .15, 34, -20 + i * 2.6);               // 6칸
    ln(.15, 15.6, 36.5, -12.2);
    [0xf1f2f3, 0xd9dbde, 0x8a9099, 0xe8e9ea, 0xb32020].forEach((c, i) => car(g, 34, -18.7 + i * 2.6, 0, c));
    { const blue = new T.Mesh(new T.PlaneGeometry(5, 2.45).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x2f6fd0, roughness: .7 })); blue.position.set(34, .055, -5.6); g.add(blue);
      const cg = new T.MeshStandardMaterial({ color: 0x9fc0c8, roughness: .1, metalness: .3, transparent: true, opacity: .45, side: T.DoubleSide }); clipMats.push(cg);
      const roof = new T.Mesh(new T.PlaneGeometry(6.4, 17).rotateX(-Math.PI / 2), cg); roof.position.set(34.2, 2.7, -12.3); roof.rotation.z = .06; g.add(roof);
      for (const z of [-20.6, -15, -9.6, -4]) { box(g, .14, 2.7, .14, mat.frame, 37.2, 1.35, z, { plain: true }); box(g, 6.4, .12, .14, mat.frame, 34.2, 2.7, z, { plain: true }); }
      box(g, .14, .14, 17, mat.frame, 37.2, 2.75, -12.3, { plain: true }); box(g, .14, .14, 17, mat.frame, 31.1, 2.55, -12.3, { plain: true }); }
    for (let i = 0; i <= 4; i++) ln(5, .15, 19, 2 - i * 2.6 + 2.6);                 // 동쪽 4칸
    [0xc9ccd0, 0x30343a, 0xf4f4f4, 0x6d737b].forEach((c, i) => car(g, 19, 3.3 - i * 2.6, 0, c));
    [[2.6, 0xe9ecef], [6.4, 0xb9bec4], [10.3, 0x2b2f36]].forEach(([x, c]) => car(g, x, -8.2, Math.PI / 2, c)); }   // 필로티 아래
  // 큰 소나무(사진 1: 남쪽 면 동쪽 앞)
  { const pine = new T.Group(); pine.position.set(-14.5, 0, -18); g.add(pine);
    add(pine, new T.CylinderGeometry(.28, .42, 12, 8), new T.MeshStandardMaterial({ color: 0x6b4a34, roughness: 1 }), 0, 6, 0);
    const fm = new T.MeshStandardMaterial({ color: 0x2c4a2a, roughness: .95 });
    for (const [y, r, ox, oz] of [[7, 2.6, .8, .4], [9.2, 2.9, -.6, .2], [11.4, 2.4, .5, -.5], [13.2, 1.8, -.2, .3]]) { const f = add(pine, new T.IcosahedronGeometry(r, 1), fm, ox, y, oz); f.scale.set(1.25, .55, 1.1); } }
  // ---- 내부(벽 반투명 · 단면 때 보임) ----  내부 좌표는 1층 바닥(Y1) 기준
  const I = b.inner; I.position.y = Y1; const r0 = rooms.length;
  const F1 = 0, F2 = Y2 - Y1, F3 = Y3 - Y1, F4 = Y4 - Y1;
  plate(PL, F1, .22, mat.slab, .985, I); plate(PL, F2, .22, mat.slab, .985, I); plate(PL3, F3, .22, mat.slab, .985, I); plate(PL4, F4, .22, mat.slab, .985, I);
  plate(PL, -Y1 + .05, .2, mat.slab, .985, I);
  box(I, 6, 2.4, 5, mat.water, -8, -Y1 + 1.4, 7, { plain: true, cast: false }); room(b, '지하저수조', -8, -Y1 + 2.6, 7, 0);
  const wi = (x, z, w, d, y, h = 3.6) => box(I, w, h, d, mat.wallIn, x, y + h / 2 + .12, z, { plain: true, cast: false });
  const dk = (y, x, z, w = 1.4, d = .7) => { box(I, w, .75, d, mat.desk, x, y + .5, z, { plain: true, cast: false }); box(I, .5, .5, .5, mat.chair, x, y + .37, z + d, { plain: true, cast: false }); };
  wi(-4, -8, .15, 8.5, F1); wi(2, -4, 12, .15, F1);
  box(I, 2.6, .75, 1.1, mat.desk, -8.5, .5, -8, { plain: true, cast: false });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) dk(F1, i * 2.6, -10 + j * 2.6);
  room(b, '학교장실', -8.5, 1.6, -8, 1); room(b, '사무실', 3, 1.6, -8, 1); room(b, '현관 · 복도', -6, 1.6, 6, 1);
  box(I, 16, 3.4, .15, mat.screen, -2, F2 + 2.6, -11.6, { plain: true, cast: false });
  for (let i = 0; i < 4; i++) { box(I, 3, .78, 1.4, mat.desk, -9 + i * 4, F2 + .52, -6, { plain: true, cast: false }); box(I, 2.8, .5, .1, mat.screen, -9 + i * 4, F2 + 1.2, -6.5, { plain: true, cast: false }); }
  box(I, 5, .8, 3, mat.desk, -4, F2 + .52, 2, { plain: true, cast: false });
  room(b, '지휘훈련실(높은 방)', -3, F2 + 2.2, -4, 2);
  wi(-6, 2.5, 13, .15, F3);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) dk(F3, -11 + i * 2.8, 4.5 + j * 2.6, 1.6, .6);
  box(I, 6, .1, 5, mat.mat, 2, F3 + .2, -7, { plain: true, cast: false });
  room(b, '강의실', -6, F3 + 1.8, 8, 3); room(b, '시민체험장', 2, F3 + 1.8, -7, 3);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { box(I, 1.9, .5, .9, mat.bed, -10 + i * 3.4, F4 + .35, -9.5 + j * 4, { plain: true, cast: false }); box(I, .9, .25, .4, mat.chair, -10 + i * 3.4, F4 + .7, -9.5 + j * 4, { plain: true, cast: false }); }
  wi(6.5, -6, .15, 11, F4, 3);
  room(b, '응급처치실습실', -4, F4 + 1.6, -6, 4); room(b, '휴게실 · 탈의실', 9, F4 + 1.6, -6, 4);
  for (let i = r0; i < rooms.length; i++) rooms[i].p.y += Y1;
  hitbox(b, 34, Y5 + 8, 34, 0, (Y5 + 8) / 2, -4);
}
/* ---------- 주변 아파트 · 큰 건물(위치 추정, 이름 없음) ---------- */
{
  const g = new T.Group(); root.add(g);
  const blocks = [];
  for (let i = 0; i < 9; i++) blocks.push([-200 + i * 42, 118 + (i % 2) * 12, 14, 38, 42 + (i % 3) * 9]);
  for (let i = 0; i < 6; i++) blocks.push([128 + (i % 2) * 44, -150 + i * 52, 38, 14, 38 + (i % 3) * 10]);
  blocks.push([150, 150, 60, 50, 46]);
  for (const [x, z, w, d, h] of blocks) {
    const geo = new T.BoxGeometry(w, h, d); const uv = geo.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / 24, uv.getY(i) * dims[f][1] / 48); }
    const o = new T.Mesh(geo, [ground.apt, ground.apt, ground.aptRoof, ground.aptRoof, ground.apt, ground.apt]); o.position.set(x, h / 2, z); o.castShadow = false; o.receiveShadow = true; g.add(o);
  }
}

/* ---------- 숲(산자락): 첫 화면 뒤에 불러옴. 가까운 나무만 그림자, 먼 나무는 그림자 없이 ---------- */
stage(() => {
  const N = LOW ? 1500 : 2600, pos = [];
  for (let i = 0; i < N * 5 && pos.length < N; i++) {
    const x = rr(-255, 255), z = rr(-255, 255), h = hillH(x, z);
    if (h < 0.8) continue; if (x > SITE.x0 - 3 && x < SITE.x1 && z > SITE.z0 - 3 && z < SITE.z1) continue;
    pos.push([x, h, z, rr(.85, 1.5), rnd() < .12]);
  }
  // 부지 둘레 조경수(운동장 · 건물 자리 제외)
  for (let i = 0; i < 900 && pos.length < N + 160; i++) { const x = rr(SITE.x0, SITE.x1), z = rr(SITE.z0, SITE.z1); if (inYard(x, z)) continue; const c = Math.cos(.24), s2 = Math.sin(.24), wz = z - 22, lx = c * x - s2 * wz, lz = s2 * x + c * wz; if (lx > -26 && lx < 46 && lz > -40 && lz < 22) continue; pos.push([x, hillH(x, z), z, rr(.8, 1.3), rnd() < .2]); }
  const blob = (r, ox, oy, oz) => { const gg = new T.IcosahedronGeometry(r, 1); const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (Math.sin(x * 2.7 + z * 1.3) + Math.cos(z * 2.3 + y * 1.9)) * .08; p.setXYZ(i, x * k + ox, y * k * .78 + oy, z * k + oz); } return gg; };
  const crown = mergeGeo([blob(2.8, 0, 0, 0), blob(2.1, 1.9, .5, .6), blob(2.0, -1.6, .8, -.9), blob(1.8, .3, 1.9, -.4), blob(1.7, -.6, .3, 1.8), blob(1.6, 1.0, -.3, -1.8)]); crown.computeVertexNormals();
  { const p = crown.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) + 2.4) / 5.2)); col.push(.55 + .45 * t, .62 + .38 * t, .5 + .5 * t); } crown.setAttribute('color', new T.Float32BufferAttribute(col, 3)); }  // 아래쪽 어둡게(자연 차폐 흉내)
  const pg = new T.ConeGeometry(2.4, 5, 9); pg.translate(0, 2.5, 0); const pg2 = new T.ConeGeometry(1.8, 4, 9); pg2.translate(0, 5, 0); const pineGeo = mergeGeo([pg, pg2]);
  const trunkG = new T.CylinderGeometry(.18, .3, 1, 6), trunkM = new T.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
  const leafM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95, vertexColors: true }), pineM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95 });
  const near = t => Math.hypot(t[0], t[2] - 10) < 95;
  for (const isNear of [true, false]) {
    const set = pos.filter(t => near(t) === isNear), pine = set.filter(t => t[4]), broad = set.filter(t => !t[4]);
    const tr = new T.InstancedMesh(trunkG, trunkM, set.length), pm = new T.InstancedMesh(pineGeo, pineM, Math.max(1, pine.length)), bm = new T.InstancedMesh(crown, leafM, Math.max(1, broad.length));
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), p = new T.Vector3(), c = new T.Color(), up = new T.Vector3(0, 1, 0);
    set.forEach((t, i) => { sc.set(1, 3.2 * t[3], 1); p.set(t[0], t[1] + 1.5 * t[3], t[2]); tr.setMatrixAt(i, m4.compose(p, q.identity(), sc)); });
    pine.forEach((t, i) => { sc.setScalar(t[3]); p.set(t[0], t[1] + 2 * t[3], t[2]); q.setFromAxisAngle(up, rnd() * 6); pm.setMatrixAt(i, m4.compose(p, q, sc)); pm.setColorAt(i, c.setHSL(.28 + rnd() * .03, .35, .16 + rnd() * .05)); });
    broad.forEach((t, i) => { sc.set(t[3], t[3] * rr(.85, 1.15), t[3]); p.set(t[0], t[1] + 5.4 * t[3], t[2]); q.setFromAxisAngle(up, rnd() * 6); bm.setMatrixAt(i, m4.compose(p, q, sc)); bm.setColorAt(i, c.setHSL(.24 + rnd() * .07, .38 + rnd() * .12, .24 + rnd() * .1)); });
    for (const o of [tr, pm, bm]) { o.castShadow = isNear; o.receiveShadow = isNear; root.add(o); }
  }
});
/* ---------- 이름표 ---------- */
const labelsEl = document.getElementById('labels');
const LB = [];
function label(text, sub, pos, cls, data) { const d = document.createElement('div'); d.className = 'lb ' + (cls || ''); d.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); labelsEl.appendChild(d); const o = { d, pos, data }; LB.push(o); return o; }
const BL = [
  ['main', '인천소방학교 본관동', '필로티 + 지상4층', new T.Vector3(2, 33, 18)],
  ['main', '소방 훈련탑 · 인공암벽', '정면 왼쪽 앞 · 암벽 25 m', new T.Vector3(-.6, 24, 3)],
].map(([id, t, s, p, c]) => label(t, s, p, c, { id }));
const siteLb = label('운동장', '주차장 · 필로티보다 2.2 m 낮음(추정)', new T.Vector3(-14, 1, -30), '');
root.updateMatrixWorld(true);
const roomLB = rooms.map(r => { const o = label(r.text, '', r.p.clone().applyMatrix4(B[r.b].g.matrixWorld), r.fact ? 'room' : 'room est', r); o.d.style.display = 'none'; return o; });

/* ---------- 카메라 조작(직접 구현: 끌기 회전 · 오른쪽 끌기/두 손가락 이동 · 휠/집기 확대) ---------- */
const ctl = { tgt: new T.Vector3(-2, 9, 6), r: 110, th: -2.75, ph: .95 };
let goal = null, dirty = true;
function applyCam() { const { tgt, r, th, ph } = ctl; cam.position.set(tgt.x + r * Math.sin(ph) * Math.sin(th), tgt.y + r * Math.cos(ph), tgt.z + r * Math.sin(ph) * Math.cos(th)); cam.lookAt(tgt); }
const ptrs = new Map(); let pinch0 = 0, moved = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); moved = 0; goal = null; if (ptrs.size === 2) { multi = true; const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } dirty = true; });
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return; dirty = true; const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; p.x = e.clientX; p.y = e.clientY; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) ctl.r = Math.min(520, Math.max(18, ctl.r * pinch0 / d)); pinch0 = d; pan(dx / 2, dy / 2); }
  else if (p.b === 2 || p.sh) { pan(dx, dy); p.x = e.clientX; p.y = e.clientY; }
  else { ctl.th -= dx * .005; ctl.ph = Math.min(1.45, Math.max(.03, ctl.ph - dy * .005)); p.x = e.clientX; p.y = e.clientY; }
});
function pan(dx, dy) { const k = ctl.r / 900; const f = new T.Vector3(Math.sin(ctl.th), 0, Math.cos(ctl.th)), rgt = new T.Vector3(f.z, 0, -f.x); ctl.tgt.addScaledVector(rgt, -dx * k).addScaledVector(f, -dy * k); }
let multi = false;
const up = e => { const p = ptrs.get(e.pointerId); const was = ptrs.size; ptrs.delete(e.pointerId); pinch0 = 0; if (p && was === 1 && !multi && p.b === 0 && moved < 6 && e.type === 'pointerup') pick(e); if (!ptrs.size) multi = false; dirty = true; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); goal = null; ctl.r = Math.min(520, Math.max(18, ctl.r * Math.exp(e.deltaY * .0012))); dirty = true; }, { passive: false });

const VIEWS = {
  all: { tgt: [-2, 9, 6], r: 110, th: -2.75, ph: .95 },
  front: { tgt: [-2, 11, 12], r: 62, th: -2.75, ph: 1.36 },    // 북서쪽 마당에서 정면(사진 3~6)
  park: { tgt: [10.6, 9, 10.8], r: 34, th: 1.81, ph: 1.5 },       // 동쪽 주차장에서 유리 매스 정면(실사)
  top: { tgt: [-2, 0, 10], r: 90, th: 0, ph: .03 },            // 위에서(위성사진과 비교)
};
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function flyTo(v) { if (reduce) { ctl.tgt.set(...v.tgt); ctl.r = v.r; ctl.th = v.th; ctl.ph = v.ph; dirty = true; return; } goal = { tgt: new T.Vector3(...v.tgt), r: v.r, th: v.th, ph: v.ph }; let d = goal.th - ctl.th; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; goal.th = ctl.th + d; }
document.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => flyTo(VIEWS[b.dataset.cam]));

addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = e.key; if (k === 'ArrowLeft') ctl.th += .08; else if (k === 'ArrowRight') ctl.th -= .08; else if (k === 'ArrowUp') ctl.ph = Math.max(.12, ctl.ph - .06); else if (k === 'ArrowDown') ctl.ph = Math.min(1.45, ctl.ph + .06); else if (k === '+' || k === '=') ctl.r = Math.max(18, ctl.r * .9); else if (k === '-') ctl.r = Math.min(520, ctl.r * 1.1); else return; goal = null; dirty = true; e.preventDefault(); });
/* ---------- 고르기 · 정보 ---------- */
const ray = new T.Raycaster(), info = document.getElementById('info');
function showInfo(id) { const b = B[id]; if (!b) return; const i = b.info; info.innerHTML = `<b>${i.name}</b> · ${i.sub}<br>${i.rows.join('<br>')}`; }
function pick(e) { const r = cv.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, cam); const h = ray.intersectObjects(pickables, false)[0]; if (h) { showInfo(h.object.userData.id); flyTo(VIEWS[h.object.userData.id] || { tgt: h.point.toArray(), r: 55, th: ctl.th, ph: 1.05 }); } }

/* ---------- 보기 방식: 외관 · 벽 반투명 · 층 단면 ---------- */
let view = 'out', cutLevel = 2, showLabels = true;
const cutEl = document.getElementById('cut'), cutV = document.getElementById('cutv'), cutL = document.getElementById('cutl');
const LEVEL_NAME = ['지하1층(필로티)', '1층', '2층', '3층', '4층', '옥상'];
function cutY(n) { return [2.2, 5.6, 9.9, 16.1, 19.8, 99][n]; }   // 층마다 바닥에서 2.2 m 안팎 위(2층은 높은 방이라 2.6 m)
function setView(v) {
  view = v;
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  cutL.hidden = v !== 'cut';
  for (const id in B) B[id].inner.visible = v !== 'out';
  for (const m of shellMats) {
    const x = v === 'xray';
    m.transparent = x || m.userData.tr; m.opacity = x ? .16 : m.userData.op; m.depthWrite = !x; m.needsUpdate = true;
  }
  for (const m of clipMats) { m.clippingPlanes = v === 'cut' ? [cutPlane] : null; m.clipShadows = true; m.needsUpdate = true; }
  const under = false;
  for (const m of [ground.grass, ground.asphalt, ground.paving, ground.line, ground.yellow]) { m.transparent = under; m.opacity = under ? .22 : 1; m.depthWrite = !under; m.needsUpdate = true; }
  cutPlane.constant = cutY(cutLevel); cutV.textContent = LEVEL_NAME[cutLevel]; dirty = true;
}
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { setView(b.dataset.v); if (b.dataset.v !== 'out') flyTo({ tgt: [-2, 10, 16], r: 62, th: -2.2, ph: .9 }); });
cutEl.oninput = () => { cutLevel = +cutEl.value; setView('cut'); };
document.getElementById('lab').onclick = e => { showLabels = !showLabels; e.currentTarget.setAttribute('aria-pressed', showLabels); dirty = true; };
document.getElementById('hide').onclick = e => { document.body.classList.toggle('min'); const mn = document.body.classList.contains('min'); e.currentTarget.textContent = mn ? '펼치기' : '접기'; e.currentTarget.setAttribute('aria-expanded', !mn); };

/* ---------- 낮 · 저녁 ---------- */
let night = false;
document.getElementById('time').onclick = e => {
  night = !night; e.currentTarget.setAttribute('aria-pressed', night);
  S.background = night ? skyNight : skyDay; S.environment = night ? envNight : envDay;
  sun.intensity = night ? .25 : 3.1; sun.color.set(night ? 0x9fb4ff : 0xfff1dc); hemi.intensity = night ? .25 : 1.15;
  S.fog.color.set(night ? 0x1b2333 : 0xcfdbe6); R.toneMappingExposure = night ? 1.25 : 1.0;
  mat.glass.emissive.set(night ? 0xffc06a : 0x000000); mat.glass.emissiveIntensity = night ? .9 : 0;
  ground.lamp.emissiveIntensity = night ? 3 : 0; ground.apt.map = night ? aptNight : TX.apt; ground.apt.needsUpdate = true; dirty = true;
};

/* ---------- 그리기 ---------- */
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); dirty = true; }); resize();
const v3 = new T.Vector3();
function placeLabels() {
  const w = innerWidth, h = innerHeight;
  const vis = (o, on) => { if (!on) { o.d.style.display = 'none'; return; } v3.copy(o.pos).project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { o.d.style.display = 'none'; return; } o.d.style.display = ''; o.d.style.left = ((v3.x + 1) / 2 * w) + 'px'; o.d.style.top = ((1 - v3.y) / 2 * h) + 'px'; };
  for (const o of BL) vis(o, showLabels && view !== 'cut');
  vis(siteLb, showLabels && view === 'out');
  for (const o of roomLB) { const r = o.data; let on = showLabels && view !== 'out'; if (view === 'cut') on = on && (r.floor === cutLevel || (r.floor === -1 && cutLevel <= 1)); else on = on && r.floor !== 0; vis(o, on); }
}
function tick() {
  if (goal) { const k = .09; ctl.tgt.lerp(goal.tgt, k); ctl.r += (goal.r - ctl.r) * k; ctl.th += (goal.th - ctl.th) * k; ctl.ph += (goal.ph - ctl.ph) * k; if (Math.abs(goal.r - ctl.r) < .05 && ctl.tgt.distanceTo(goal.tgt) < .05) goal = null; }
  if (dirty || goal) { applyCam(); R.render(S, cam); placeLabels(); dirty = false; }
  requestAnimationFrame(tick);
}
setView('out'); applyCam(); tick();
{ let i = 0; const next = () => { if (i >= STAGES.length) { if (!LOW) { sun.shadow.mapSize.set(4096, 4096); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } setView(view); dirty = true; return; }
    try { STAGES[i++](); } catch (e) { console.warn(e); } setView(view); dirty = true; (window.requestIdleCallback || ((f) => setTimeout(f, 30)))(next, { timeout: 120 }); };
  setTimeout(next, 60); }
window.__ifs = { setView, flyTo, VIEWS, setCut(n) { cutLevel = n; cutEl.value = n; setView('cut'); }, night: () => document.getElementById('time').click() };
})();
