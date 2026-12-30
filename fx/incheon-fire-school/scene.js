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
R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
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
sun.shadow.mapSize.set(4096, 4096);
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
/* 승용차(단순) */
function car(parent, x, z, ry, color) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const bm = new T.MeshStandardMaterial({ color, roughness: .3, metalness: .6, envMapIntensity: 1.2 });
  add(g, new T.BoxGeometry(4.6, .75, 1.8), bm, 0, .62, 0);
  add(g, new T.BoxGeometry(2.6, .62, 1.62), bm, -.2, 1.3, 0);
  add(g, new T.BoxGeometry(2.4, .5, 1.66), new T.MeshStandardMaterial({ color: 0x1a222c, roughness: .05, metalness: .9 }), -.2, 1.32, 0);
  const wg = new T.CylinderGeometry(.33, .33, .24, 16), wm = new T.MeshStandardMaterial({ color: 0x151515, roughness: .9 });
  for (const wx of [1.45, -1.45]) for (const s of [-1, 1]) add(g, wg, wm, wx, .33, s * .86, { rx: Math.PI / 2 });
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
const SITE = { x0: -44, x1: 40, z0: -62, z1: 46 };
const POOL = { x0: 9e9, x1: 9e9, z0: 9e9, z1: 9e9 };
function hillH(x, z) {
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
{ const pl = new T.Mesh(boxGeo(76, 3.4, 60, 6, 6), ground.conc); pl.position.set(-6, 1.7, -36); pl.castShadow = pl.receiveShadow = true; groundG.add(pl); }  // 북쪽 큰 마당(항공사진) = 본관동 1층 높이
flat(76, 60, ground.conc, -6, -36, 3.42, 6);
flat(26, 34, ground.asphalt, 24, 22, .03, 8);          // 본관동 동쪽 주차장(사진 2 · 항공)
for (let i = 0; i < 8; i++) { flat(5, .15, ground.line, 33, 9 + i * 2.7, .05); flat(5, .15, ground.line, 17.5, 26 + i * 2.7, .05); }
{ const pl = new T.Mesh(boxGeo(30, 3.4, 10, 6, 6), ground.conc); pl.position.set(-2, 1.7, 3); pl.castShadow = pl.receiveShadow = true; groundG.add(pl); flat(30, 10, ground.conc, -2, 3, 3.42, 6); }  // 마당 ↔ 본관동 1층 테라스
flat(520, 14, ground.asphalt, 0, 92, .02, 8);          // 남쪽 길(추정)
for (let x = -250; x < 250; x += 9) flat(4, .2, ground.line, x, 92, .05);
/* ---------- 건물 묶음 ---------- */
const B = {};          // 건물별 그룹과 정보
const pickables = [];
function building(id, info) { const g = new T.Group(); g.name = id; root.add(g); B[id] = { g, info, inner: new T.Group() }; g.add(B[id].inner); return B[id]; }
function hitbox(b, w, h, d, x, y, z) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ visible: false })); o.position.set(x, y, z); o.userData.id = b.g.name; b.g.add(o); pickables.push(o); }
const rooms = []; // 방 이름표 {pos, text, b, floor}
function room(b, text, x, y, z, floor, fact) { rooms.push({ p: new T.Vector3(x, y, z), text, b: b.g.name, floor, fact }); }

/* ===== 제2청사 (2011, 지상4/지하1, 1,711㎡) ===== */
{
  const b = building('main', { name: '본관동(제2청사)', sub: '2011 · 지상4층 / 지하1층(필로티) · 1,711.31㎡', rows: ['4층 응급처치실습실 · 휴게실 · 탈의실', '3층 시민체험장 · 강의실 · 탈의실', '2층 지휘훈련실', '1층 학교장실 · 사무실', '지하 지하저수조'] });
  const g = b.g; g.position.set(0, 0, 22); g.rotation.y = .19;   // 항공사진: 부지 남쪽 끝, 남북으로 긴 직사각형, 10° 남짓 틀어짐
  const W = 20, D = 26, FH = 3.9, H = FH * 4;                 // 가로세로 비 약 20 × 26 m(항공사진), 층당 390~505㎡
  // 사진 2장(사용자 제공) + 항공사진 기준
  //  · 주차장 쪽(동): 맨 아래 필로티 주차층, 그 위 4개 층. 가운데 튀어나온 파란 격자 유리 매스(새매 무늬), 왼쪽(남) 계단식 테라스, 지붕 위로 솟은 석재 계단탑(세로 유리창)
  //  · 마당 쪽(북): 석재 벽에 IFA 휘장 · 「인천소방학교」, 위층 격자 창, 맨 위 유리 띠 + 한쪽으로 올라가는 경사 지붕, 앞 난간 테라스 · 계단
  //  · 항공: 청록 평지붕, 서쪽 가장자리 옥상 설비
  const t = .3, P = 3.4, H4 = FH * 4, TOP = P + H4, SM = mat.stone;
  const SX = { sx: 1.5, sy: .75 };
  // 필로티(지하1층, 주차장 쪽으로 열림): 서쪽 절반은 벽, 동쪽 절반은 기둥
  box(g, t, P, D, SM, -W / 2, P / 2, 0, SX);
  box(g, W / 2, P, t, SM, -W / 4, P / 2, -D / 2, SX); box(g, W / 2, P, t, SM, -W / 4, P / 2, D / 2, SX);
  box(g, t, P, D, SM, 0, P / 2, 0, SX);
  for (const x of [W / 2 - .5, W / 4]) for (let i = 0; i < 4; i++) box(g, .7, P, .7, SM, x, P / 2, -D / 2 + .5 + i * (D - 1) / 3, SX);
  box(g, W, .45, D, SM, 0, P - .2, 0, SX);                                    // 필로티 천장(1층 바닥)
  // 1~4층 석재 몸체(남쪽 끝 3 · 4층은 계단식으로 물러남)
  const SB = 3.5;                                                             // 물러난 깊이
  const body = (z0, z1, y0, y1) => { const d = z1 - z0, zc = (z0 + z1) / 2, h = y1 - y0, yc = (y0 + y1) / 2;
    box(g, W, h, t, SM, 0, yc, z0, SX); box(g, W, h, t, SM, 0, yc, z1, SX); box(g, t, h, d, SM, -W / 2, yc, zc, SX); box(g, t, h, d, SM, W / 2, yc, zc, SX); };
  body(-D / 2, D / 2, P, P + FH * 2);
  body(-D / 2, D / 2 - SB, P + FH * 2, P + FH * 3);
  body(-D / 2, D / 2 - SB * 2, P + FH * 3, TOP);
  for (let f = 1; f <= 4; f++) box(g, W + .4, .22, (f <= 2 ? D : f === 3 ? D - SB : D - SB * 2) + .4, SM, 0, P + f * FH - .1, (f <= 2 ? 0 : f === 3 ? -SB / 2 : -SB), SX);
  // 계단식 테라스 난간
  const rail = (x0, x1, z, y) => { box(g, x1 - x0, .06, .06, mat.frame, (x0 + x1) / 2, y + 1.1, z, { plain: true }); const n = Math.round((x1 - x0) / .6); const im = new T.InstancedMesh(new T.BoxGeometry(.04, 1.1, .04), mat.frame, n + 1), m4 = new T.Matrix4(); for (let i = 0; i <= n; i++) im.setMatrixAt(i, m4.makeTranslation(x0 + (x1 - x0) * i / n, y + .55, z)); g.add(im); };
  rail(-W / 2, W / 2, D / 2 - .1, P + FH * 2); rail(-W / 2, W / 2, D / 2 - SB - .1, P + FH * 3); rail(-W / 2, W / 2, D / 2 - SB * 2 - .1, TOP);
  // 동쪽 유리 매스(1~4층, 1.6 m 튀어나옴, 폭 12 m) + 석재 테두리
  { const zc = -2, w = 12, y0 = P, h = H4, x = W / 2 + .8;
    box(g, 1.6, h + .6, .5, SM, x, y0 + h / 2, zc - w / 2, SX); box(g, 1.6, h + .6, .5, SM, x, y0 + h / 2, zc + w / 2, SX);
    box(g, 1.9, .6, w + .5, SM, x + .1, y0 + h + .3, zc, SX);
    box(g, .12, h, w, mat.blueGlass, x + .7, y0 + h / 2, zc, { plain: true });
    const cols = 6, rows = 8, gm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat.frame, cols + rows + 2), m4 = new T.Matrix4(); let k = 0;
    for (let i = 0; i <= cols; i++) gm.setMatrixAt(k++, m4.makeScale(.18, h, .1).setPosition(x + .78, y0 + h / 2, zc - w / 2 + i * w / cols));
    for (let j = 0; j <= rows; j++) gm.setMatrixAt(k++, new T.Matrix4().makeScale(.18, j % 2 ? .07 : .16, w).setPosition(x + .78, y0 + j * h / rows, zc));
    g.add(gm);
    // 새매 무늬(조류 충돌 방지 스티커)
    const bird = ctex(128, 64, (c) => { c.fillStyle = '#0d1520'; c.beginPath(); c.moveTo(64, 30); c.quadraticCurveTo(36, 8, 4, 22); c.quadraticCurveTo(34, 24, 56, 40); c.lineTo(64, 58); c.lineTo(72, 40); c.quadraticCurveTo(94, 24, 124, 22); c.quadraticCurveTo(92, 8, 64, 30); c.fill(); });
    const bm = new T.MeshBasicMaterial({ map: bird, transparent: true, side: T.DoubleSide }); clipMats.push(bm);
    for (const [zz, yy] of [[-4, 12.5], [1, 13.2], [3.5, 10.6], [-2.5, 9.4], [-5, 15.8], [4, 15.2], [-1, 6.8]]) { const o = new T.Mesh(new T.PlaneGeometry(1.1, .55), bm); o.position.set(x + .85, P + yy - 3.4, zc + zz); o.rotation.y = Math.PI / 2; g.add(o); } }
  // 계단 · 승강기 탑(지붕 위로 6 m, 세로 유리창)
  { const cx = W / 2 - 2.6, cz = 6, tw = 5, th = TOP + 6.2 - P;
    box(g, tw, th, tw, SM, cx, P + th / 2, cz, SX);
    box(g, .12, th - 3, 1.4, mat.blueGlass, cx + tw / 2 + .02, P + 1.5 + (th - 3) / 2, cz, { plain: true });
    for (let i = 0; i < 6; i++) box(g, .16, .08, 1.5, mat.frame, cx + tw / 2 + .06, P + 2 + i * (th - 3) / 6, cz, { plain: true });
    box(g, tw + .5, .4, tw + .5, SM, cx, P + th + .2, cz, SX); }
  // 지붕: 청록 방수 도장 + 난간 + 옥상 설비(서쪽 가장자리) + 안테나
  const roofD = D - SB * 2, roofZ = -SB;
  const teal = new T.MeshStandardMaterial({ color: 0x3f9e8f, roughness: .7 }); shellMats.push(teal); clipMats.push(teal); teal.userData.op = 1;
  box(g, W - .4, .2, roofD - .4, teal, 0, TOP + .05, roofZ, { plain: true });
  rail(-W / 2, W / 2, roofZ - roofD / 2 + .1, TOP);
  for (let i = 0; i < 4; i++) box(g, 1.6, 1.3, 1.6, mat.roofGray, -W / 2 + 1.4, TOP + .8, -D / 2 + 3 + i * 3, { plain: true });
  for (const dx of [0, .8]) add(g, new T.CylinderGeometry(.06, .06, 3.2, 6), mat.frame, 3 + dx, TOP + 1.7, 2);
  // 마당 쪽(북) 맨 위 유리 띠 + 한쪽으로 올라가는 경사 지붕(첫 사진)
  { const zc = -D / 2 + 3.2, d = 6.4, gh = 2.8, rise = 2.2;
    box(g, W - 1, gh, .12, mat.glass, 0, TOP + gh / 2, zc - d / 2, { plain: true });
    box(g, .12, gh, d, mat.glass, -W / 2 + .5, TOP + gh / 2, zc, { plain: true }); box(g, .12, gh, d, mat.glass, W / 2 - .5, TOP + gh / 2, zc, { plain: true });
    const mm = new T.InstancedMesh(new T.BoxGeometry(.1, gh, .16), mat.frame, 12), m4 = new T.Matrix4(); for (let i = 0; i < 12; i++) mm.setMatrixAt(i, m4.makeTranslation(-W / 2 + .5 + i * (W - 1) / 11, TOP + gh / 2, zc - d / 2 - .05)); g.add(mm);
    const roof = box(g, Math.hypot(W, rise) + 1, .3, d + 1, mat.paint, 0, TOP + gh + rise / 2, zc, { plain: true }); roof.rotation.z = Math.atan2(rise, W);
    const tri = new T.Shape(); tri.moveTo(-W / 2 + .5, 0); tri.lineTo(W / 2 - .5, 0); tri.lineTo(W / 2 - .5, rise - .1); tri.lineTo(-W / 2 + .5, 0);
    add(g, new T.ShapeGeometry(tri), mat.glass, 0, TOP + gh, zc - d / 2, { cast: false }); }
  // 창
  const win = Windows(g);
  for (let f = 0; f < 4; f++) {
    const y = P + f * FH + 2.1, zs = f < 2 ? D / 2 : f === 2 ? D / 2 - SB : D / 2 - SB * 2;
    for (let i = 0; i < 4; i++) win.add(-7 + i * 4.6, y, zs + .16, 1.2, 1.4, 'S');
    for (let i = 0; i < 3; i++) win.add(-W / 2 - .16, y, -8 + i * 7, 1.2, 1.4, 'W');
    win.add(W / 2 + .16, y, 9, .9, 1.2, 'E');                                // 계단탑 남쪽 작은 창(사진 왼쪽)
    if (f === 0) for (let i = 0; i < 6; i++) win.add(-1 + i * 1.9, y, -D / 2 - .16, 1.2, 1.4, 'N');   // 마당 쪽 1층
    if (f === 3) for (let i = 0; i < 4; i++) win.add(1 + i * 2.2, y, -D / 2 - .16, 1.0, 1.0, 'N');     // 마당 쪽 4층 작은 창
  }
  win.build();
  // 마당 쪽 격자 큰 창(2~3층 왼쪽)
  { const x0 = -W / 2 + 1, w = 5, y0 = P + FH + .7, h = FH * 2 - 1.4;
    box(g, w, h, .1, mat.blueGlass, x0 + w / 2, y0 + h / 2, -D / 2 - .1, { plain: true });
    const gm = new T.InstancedMesh(new T.BoxGeometry(1, 1, .14), mat.frame, 12), m4 = new T.Matrix4(); let k = 0;
    for (let i = 0; i <= 5; i++) gm.setMatrixAt(k++, m4.makeScale(.09, h, 1).setPosition(x0 + i * w / 5, y0 + h / 2, -D / 2 - .16));
    for (let j = 0; j <= 4; j++) gm.setMatrixAt(k++, new T.Matrix4().makeScale(w, .09, 1).setPosition(x0 + w / 2, y0 + j * h / 4, -D / 2 - .16));
    gm.count = k; g.add(gm); }
  // 휘장 + 글자(마당 쪽 2층 벽)
  { const em = ctex(256, 300, (c) => { c.fillStyle = '#1f4fa0'; c.beginPath(); c.moveTo(20, 20); c.lineTo(236, 20); c.lineTo(236, 170); c.quadraticCurveTo(236, 260, 128, 290); c.quadraticCurveTo(20, 260, 20, 170); c.closePath(); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.stroke(); c.fillStyle = '#fff'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText('I F A', 128, 92); c.fillStyle = '#d9b44a'; c.beginPath(); c.ellipse(128, 175, 60, 34, 0, 0, 7); c.fill(); });
    em.wrapS = em.wrapT = T.ClampToEdgeWrapping; const m = new T.MeshStandardMaterial({ map: em, transparent: true, roughness: .4 }); clipMats.push(m);
    const o = new T.Mesh(new T.PlaneGeometry(1.4, 1.65), m); o.position.set(-.8, P + FH * 1.55, -D / 2 - .17); o.rotation.y = Math.PI; g.add(o); }
  signPlane(g, '인천소방학교', '#1f4fa0', -6.2, P + FH * 1.55, -D / 2 - .17, 9, 1.4, Math.PI);
  // 마당 쪽 1층 테라스 · 난간 · 현관
  box(g, W + 1, .3, 3, ground.conc, 0, P - .15, -D / 2 - 1.5, { plain: true });
  rail(-W / 2 - .5, W / 2 + .5, -D / 2 - 3, P);
  box(g, 3, 2.6, .2, mat.glass, 6, P + 1.3, -D / 2 - .12, { plain: true });
  // 필로티 아래 차 · 주차장 차(사진)
  for (const [x, z, c] of [[W / 4 + 2.6, -5, 0xe9ecef], [W / 4 + 2.6, 2, 0xb9bec4], [W / 4 + 2.6, -11, 0x2b2f36]]) car(g, x, z, Math.PI / 2, c);
  // 큰 소나무(첫 사진: 마당 쪽 오른쪽)
  { const pine = new T.Group(); pine.position.set(W / 2 + 2.5, P, -D / 2 - 4); g.add(pine);
    add(pine, new T.CylinderGeometry(.28, .42, 10, 8), new T.MeshStandardMaterial({ color: 0x6b4a34, roughness: 1 }), 0, 5, 0);
    const fm = new T.MeshStandardMaterial({ color: 0x2c4a2a, roughness: .95 });
    for (const [y, r, ox, oz] of [[5.5, 2.6, .8, .4], [7.6, 2.9, -.6, .2], [9.6, 2.4, .5, -.5], [11.3, 1.8, -.2, .3]]) { const f = add(pine, new T.IcosahedronGeometry(r, 1), fm, ox, y, oz); f.scale.set(1.25, .55, 1.1); } }
  // ---- 내부(벽 반투명 · 단면 때 보임) ---- (1층 바닥 = 필로티 위 3.4 m)
  const I = b.inner; I.position.y = 3.4; const r0 = rooms.length;
  for (let f = 0; f <= 4; f++) box(I, W - .6, .25, D - .6, mat.slab, 0, f * FH, 0, { plain: true, cast: false });
  box(I, W - .6, .25, D - .6, mat.slab, 0, -3.6, 0, { plain: true, cast: false });
  box(I, 6, 2.4, 4, mat.water, -4, -2.2, -4, { plain: true, cast: false });                      // 지하저수조
  room(b, '지하저수조', -4, -1, -4, 0);
  const wallIn = (x, z, w, d, f) => box(I, w, FH - .3, d, mat.wallIn, x, f * FH + (FH - .3) / 2 + .12, z, { plain: true, cast: false });
  const desks = (f, x0, z0, nx, nz, dx, dz, w = 1.4, d = .7) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { box(I, w, .75, d, mat.desk, x0 + i * dx, f * FH + .5, z0 + j * dz, { plain: true, cast: false }); box(I, .5, .5, .5, mat.chair, x0 + i * dx, f * FH + .37, z0 + j * dz + d, { plain: true, cast: false }); } };
  // 1층: 학교장실 · 사무실 · 복도
  wallIn(-3, 0, .15, D - 1, 0); wallIn(5, -2, 15, .15, 0);
  desks(0, 0, -7, 4, 2, 2.6, 2.6); box(I, 2.6, .75, 1.1, mat.desk, -8, .5, -5, { plain: true, cast: false });
  room(b, '학교장실', -8, 1.6, -5, 1); room(b, '사무실', 4, 1.6, -6, 1); room(b, '현관 · 복도', 4, 1.6, 6, 1);
  // 2층: 지휘훈련실(큰 방, 화면 벽 · 지휘 탁자)
  box(I, 14, 2.2, .15, mat.screen, 1, FH + 1.8, -D / 2 + .7, { plain: true, cast: false });
  for (let i = 0; i < 4; i++) { box(I, 3.2, .78, 1.4, mat.desk, -6 + i * 4.2, FH + .52, -3, { plain: true, cast: false }); box(I, 3.0, .5, .1, mat.screen, -6 + i * 4.2, FH + 1.2, -3.5, { plain: true, cast: false }); }
  box(I, 5, .8, 3, mat.desk, 2, FH + .52, 3, { plain: true, cast: false });
  room(b, '지휘훈련실', 1, FH + 1.8, -1, 2);
  // 3층: 시민체험장 · 강의실
  wallIn(0, 0, .15, D - 1, 2);
  desks(2, 2.5, -6, 4, 4, 2.2, 2.8, 1.6, .6);
  box(I, 5, .1, 5, mat.mat, -6, 2 * FH + .2, 0, { plain: true, cast: false });
  room(b, '강의실', 6, 2 * FH + 1.8, -1, 3); room(b, '시민체험장', -6, 2 * FH + 1.8, 0, 3);
  // 4층: 응급처치실습실(실습 매트 · 마네킹 자리)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { box(I, 1.9, .5, .9, mat.bed, -7 + i * 3.4, 3 * FH + .35, -4 + j * 4, { plain: true, cast: false }); box(I, .9, .25, .4, mat.chair, -7 + i * 3.4, 3 * FH + .7, -4 + j * 4, { plain: true, cast: false }); }
  wallIn(6, 5, .15, 8, 3);
  room(b, '응급처치실습실', -1, 3 * FH + 1.8, -2, 4); room(b, '휴게실 · 탈의실', 9, 3 * FH + 1.8, 5, 4);
  for (let i = r0; i < rooms.length; i++) rooms[i].p.y += 3.4;
  hitbox(b, W + 3, H + 10, D + 4, 0, (H + 10) / 2, 0);
}

for (const [x, z, c] of [[33, 10.4, 0xf1f2f3], [33, 13.1, 0x8a9099], [33, 18.5, 0xe8e9ea], [33, 21.2, 0x30343a], [33, 26.6, 0xc9ccd0]]) car(root, x, z, 0, c);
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
    const o = new T.Mesh(geo, [ground.apt, ground.apt, ground.aptRoof, ground.aptRoof, ground.apt, ground.apt]); o.position.set(x, h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o);
  }
}

/* ---------- 숲(산자락) ---------- */
{
  const pos = [];
  for (let i = 0; i < 5200 && pos.length < 1400; i++) {
    const x = rr(-255, 255), z = rr(-255, 255), h = hillH(x, z);
    if (h < 1.2) continue; if (x > SITE.x0 - 3 && x < SITE.x1 && z > SITE.z0 - 3 && z < SITE.z1) continue;
    pos.push([x, h, z, rr(.75, 1.35), rnd() < .45]);
  }
  const trunk = new T.InstancedMesh(new T.CylinderGeometry(.18, .28, 1, 6), new T.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), pos.length);
  const pine = pos.filter(p => p[4]), broad = pos.filter(p => !p[4]);
  const pg = new T.ConeGeometry(2.6, 5.2, 10); pg.translate(0, 2.6, 0);
  const pg2 = new T.ConeGeometry(1.9, 4.2, 10); pg2.translate(0, 5.4, 0);
  const pineGeo = mergeGeo([pg, pg2]);
  const blob = (r, ox, oy, oz) => { const g = new T.IcosahedronGeometry(r, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (Math.sin(x * 2.3 + z) + Math.cos(z * 2.1 + y * 1.7)) * .06; p.setXYZ(i, x * k + ox, y * k * .82 + oy, z * k + oz); } return g; };
  const bg = mergeGeo([blob(2.6, 0, 0, 0), blob(1.9, 1.6, .6, .6), blob(1.8, -1.3, .9, -.8), blob(1.5, .2, 1.8, -.3)]); bg.computeVertexNormals();
  const pm = new T.InstancedMesh(pineGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), pine.length);
  const bm = new T.InstancedMesh(bg, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), broad.length);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), c = new T.Color();
  pos.forEach((t, i) => { s.set(1, 3 * t[3], 1); p.set(t[0], t[1] + 1.4 * t[3], t[2]); trunk.setMatrixAt(i, m4.compose(p, q, s)); });
  pine.forEach((t, i) => { s.setScalar(t[3]); p.set(t[0], t[1] + 2 * t[3], t[2]); q.setFromAxisAngle(new T.Vector3(0, 1, 0), rnd() * 6); pm.setMatrixAt(i, m4.compose(p, q, s)); pm.setColorAt(i, c.setHSL(.29 + rnd() * .03, .32, .17 + rnd() * .05)); });
  broad.forEach((t, i) => { s.set(t[3], t[3] * rr(.9, 1.2), t[3]); p.set(t[0], t[1] + 5.2 * t[3], t[2]); q.setFromAxisAngle(new T.Vector3(0, 1, 0), rnd() * 6); bm.setMatrixAt(i, m4.compose(p, q, s)); bm.setColorAt(i, c.setHSL(.21 + rnd() * .06, .33, .22 + rnd() * .08)); });
  q.identity();
  for (const o of [trunk, pm, bm]) { o.castShadow = true; o.receiveShadow = true; root.add(o); }
  // 부지 안 조경수
  const yard = [[-6, -24], [18, -24], [-40, 14], [-52, 20], [24, 46], [-4, 46], [52, 30], [-58, -30], [-58, -48], [52, -50]];
  const ym = new T.InstancedMesh(bg, new T.MeshStandardMaterial({ color: 0x55773a, roughness: .95 }), yard.length);
  const yt = new T.InstancedMesh(new T.CylinderGeometry(.15, .22, 3, 6), trunk.material, yard.length);
  yard.forEach(([x, z], i) => { s.setScalar(.75); ym.setMatrixAt(i, m4.compose(p.set(x, 4.2, z), q, s)); yt.setMatrixAt(i, m4.compose(p.set(x, 1.5, z), q, s.setScalar(1))); });
  ym.castShadow = yt.castShadow = true; root.add(ym, yt);
}

/* ---------- 이름표 ---------- */
const labelsEl = document.getElementById('labels');
const LB = [];
function label(text, sub, pos, cls, data) { const d = document.createElement('div'); d.className = 'lb ' + (cls || ''); d.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); labelsEl.appendChild(d); const o = { d, pos, data }; LB.push(o); return o; }
const BL = [
  ['main', '인천소방학교 본관동', '필로티 + 지상4층', new T.Vector3(0, 30, 22)],
].map(([id, t, s, p, c]) => label(t, s, p, c, { id }));
const siteLb = label('주변은 단순화', '다른 건물은 넣지 않음 · 지형과 숲만', new T.Vector3(-6, 6, -40), 'est');
root.updateMatrixWorld(true);
const roomLB = rooms.map(r => { const o = label(r.text, '', r.p.clone().applyMatrix4(B[r.b].g.matrixWorld), r.fact ? 'room' : 'room est', r); o.d.style.display = 'none'; return o; });

/* ---------- 카메라 조작(직접 구현: 끌기 회전 · 오른쪽 끌기/두 손가락 이동 · 휠/집기 확대) ---------- */
const ctl = { tgt: new T.Vector3(0, 8, 4), r: 120, th: .9, ph: 1.0 };
let goal = null, dirty = true;
function applyCam() { const { tgt, r, th, ph } = ctl; cam.position.set(tgt.x + r * Math.sin(ph) * Math.sin(th), tgt.y + r * Math.cos(ph), tgt.z + r * Math.sin(ph) * Math.cos(th)); cam.lookAt(tgt); }
const ptrs = new Map(); let pinch0 = 0, moved = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); moved = 0; goal = null; if (ptrs.size === 2) { multi = true; const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } dirty = true; });
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return; dirty = true; const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; p.x = e.clientX; p.y = e.clientY; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) ctl.r = Math.min(520, Math.max(18, ctl.r * pinch0 / d)); pinch0 = d; pan(dx / 2, dy / 2); }
  else if (p.b === 2 || p.sh) { pan(dx, dy); p.x = e.clientX; p.y = e.clientY; }
  else { ctl.th -= dx * .005; ctl.ph = Math.min(1.45, Math.max(.05, ctl.ph - dy * .005)); p.x = e.clientX; p.y = e.clientY; }
});
function pan(dx, dy) { const k = ctl.r / 900; const f = new T.Vector3(Math.sin(ctl.th), 0, Math.cos(ctl.th)), rgt = new T.Vector3(f.z, 0, -f.x); ctl.tgt.addScaledVector(rgt, -dx * k).addScaledVector(f, -dy * k); }
let multi = false;
const up = e => { const p = ptrs.get(e.pointerId); const was = ptrs.size; ptrs.delete(e.pointerId); pinch0 = 0; if (p && was === 1 && !multi && p.b === 0 && moved < 6 && e.type === 'pointerup') pick(e); if (!ptrs.size) multi = false; dirty = true; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); goal = null; ctl.r = Math.min(520, Math.max(18, ctl.r * Math.exp(e.deltaY * .0012))); dirty = true; }, { passive: false });

const VIEWS = {
  all: { tgt: [0, 8, 4], r: 120, th: .9, ph: 1.0 },
  park: { tgt: [6, 10, 22], r: 52, th: 1.75, ph: 1.32 },       // 주차장 쪽(동)에서 올려다봄(사진 2)
  yard: { tgt: [-2, 12, 14], r: 50, th: 2.95, ph: 1.28 },      // 마당 쪽(북) 정면(사진 1)
  top: { tgt: [0, 0, 18], r: 90, th: .19, ph: .08 },           // 위에서(항공사진과 비교)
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
function cutY(n) { return n === 0 ? 2.2 : n >= 5 ? 99 : 3.4 + (n - 1) * 3.9 + 2.2; }   // 그 층 바닥에서 2.2 m 위를 자름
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
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { setView(b.dataset.v); if (b.dataset.v !== 'out') flyTo({ tgt: [0, 10, 22], r: 62, th: 1.2, ph: .9 }); });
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
window.__ifs = { setView, flyTo, VIEWS, setCut(n) { cutLevel = n; cutEl.value = n; setView('cut'); }, night: () => document.getElementById('time').click() };
})();
