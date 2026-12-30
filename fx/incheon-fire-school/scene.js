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
  paint: M({ map: TX.paint, roughness: .85, side: T.DoubleSide }, 'shell'),
  beige: M({ map: TX.beige, roughness: .6, metalness: .15, side: T.DoubleSide }, 'shell'),
  rock: M({ map: TX.rock, roughness: .95, side: T.DoubleSide }, 'shell'),
  shutter: M({ map: TX.shutter, roughness: .5, metalness: .4 }, 'shell'),
  frame: M({ color: 0x4a5058, roughness: .45, metalness: .7 }, 'shell'),
  glass: M({ color: 0x24384a, roughness: .06, metalness: .9, envMapIntensity: 1.4 }, 'shell'),
  blueGlass: M({ color: 0x2e6fb8, roughness: .08, metalness: .75, envMapIntensity: 1.5 }, 'shell'),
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
  conc: new T.MeshStandardMaterial({ map: TX.conc, roughness: .9 }),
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
const SITE = { x0: -62, x1: 58, z0: -56, z1: 58 };
const POOL = { x0: -40, x1: -8, z0: 24, z1: 36 };
function hillH(x, z) {
  const dn = SITE.z0 - z, dw = SITE.x0 - x;               // 북쪽 · 서쪽 산자락
  let h = 0;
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
flat(104, 52, ground.asphalt, -2, -3, .03, 8);          // 훈련 마당
flat(30, 14, ground.asphalt, 40, 16, .03, 8);           // 체험장 앞
flat(10, 40, ground.asphalt, 12, 42, .03, 8);           // 정문 진입로
flat(36, 22, ground.paving, 5, -38, .035, 4);           // 제2청사 앞 보도(건물 밑까지)
flat(520, 14, ground.asphalt, 0, 72, .02, 8);           // 남쪽 큰길(추정)
flat(14, 520, ground.asphalt, 84, 0, .021, 8);          // 동쪽 길(추정)
flat(520, 3, ground.paving, 0, 63.5, .04, 4); flat(520, 3, ground.paving, 0, 80.5, .04, 4);
flat(3, 520, ground.paving, 75.5, 0, .041, 4); flat(3, 520, ground.paving, 92.5, 0, .041, 4);
for (let x = -250; x < 250; x += 9) flat(4, .2, ground.line, x, 72, .05);
for (let z = -250; z < 250; z += 9) flat(.2, 4, ground.yellow, 84, z, .05);
/* 마당 경계석 */
{ const cm = ground.conc; const curb = (w, d, x, z) => { const o = new T.Mesh(new T.BoxGeometry(w, .18, d), cm); o.position.set(x, .09, z); o.castShadow = o.receiveShadow = true; groundG.add(o); };
  curb(104.4, .25, -2, -29.1); curb(104.4, .25, -2, 23.1); curb(.25, 52.4, -54.1, -3); curb(.25, 52.4, 50.1, -3); }
/* 마당 칠: 주차선 · 소방차 전용구역 */
for (let i = 0; i < 9; i++) flat(.15, 5.5, ground.line, -40 + i * 3, 19, .05);
flat(14, .3, ground.yellow, 33, -24, .05); flat(14, .3, ground.yellow, 33, -14, .05); flat(.3, 10, ground.yellow, 26, -19, .05); flat(.3, 10, ground.yellow, 40, -19, .05);
{ const t = signTex('소방차 전용', '#e6c02e', null, 512, 128, 'bold 70px "Noto Sans KR", sans-serif'); const m = new T.MeshStandardMaterial({ map: t, transparent: true }); const o = new T.Mesh(new T.PlaneGeometry(10, 2.5), m); o.rotation.x = -Math.PI / 2; o.position.set(33, .06, -19); groundG.add(o); }

/* ---------- 건물 묶음 ---------- */
const B = {};          // 건물별 그룹과 정보
const pickables = [];
function building(id, info) { const g = new T.Group(); g.name = id; root.add(g); B[id] = { g, info, inner: new T.Group() }; g.add(B[id].inner); return B[id]; }
function hitbox(b, w, h, d, x, y, z) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ visible: false })); o.position.set(x, y, z); o.userData.id = b.g.name; b.g.add(o); pickables.push(o); }
const rooms = []; // 방 이름표 {pos, text, b, floor}
function room(b, text, x, y, z, floor, fact) { rooms.push({ p: new T.Vector3(x, y, z), text, b: b.g.name, floor, fact }); }

/* ===== 제2청사 (2011, 지상4/지하1, 1,711㎡) ===== */
{
  const b = building('main', { name: '제2청사', sub: '2011 · 지상4층 / 지하1층 · 1,711.31㎡', rows: ['4층 응급처치실습실 · 휴게실 · 탈의실', '3층 시민체험장 · 강의실 · 탈의실', '2층 지휘훈련실', '1층 학교장실 · 사무실', '지하 지하저수조'] });
  const g = b.g; g.position.set(5, 0, -40);
  const W = 25, D = 20, FH = 3.9, H = FH * 4;                 // 층당 약 390~505㎡ → 25 × 20 m (추정)
  // 벽(앞 · 뒤 · 옆)을 따로 만들어 유리 띠 자리를 비움
  const t = .3;
  box(g, W - 4.2, H, t, mat.panel, 2.1, H / 2, D / 2);         // 앞(남) 벽, 왼쪽 4.2 m 는 파란 유리 띠
  box(g, W, H, t, mat.panel, 0, H / 2, -D / 2);                // 뒤
  box(g, t, H, D, mat.panel, -W / 2, H / 2, 0);                // 서
  box(g, t, H, D, mat.panel, W / 2, H / 2, 0);                 // 동
  box(g, W + .6, .6, D + .6, mat.panel, 0, H + .3, 0);         // 파라펫 띠
  box(g, W - .4, .25, D - .4, mat.roofGray, 0, H + .05, 0, { plain: true });
  // 파란 유리 띠(커튼월): 땅에서 지붕 위까지
  const cwX = -W / 2 + 2.1;
  box(g, 4.2, H + 2.4, .25, mat.blueGlass, cwX, (H + 2.4) / 2, D / 2 - .05, { plain: true });
  box(g, .3, H + 2.4, 4.2, mat.blueGlass, -W / 2 - .05, (H + 2.4) / 2, D / 2 - 2.1, { plain: true });
  const mull = new T.InstancedMesh(new T.BoxGeometry(.08, 1, .3), mat.frame, 10); { const m4 = new T.Matrix4(); let k = 0; for (let i = 0; i < 6; i++) mull.setMatrixAt(k++, m4.makeScale(1, H + 2.4, 1).setPosition(cwX - 2.1 + i * .84, (H + 2.4) / 2, D / 2 + .1)); for (let i = 0; i < 4; i++) mull.setMatrixAt(k++, new T.Matrix4().makeScale(1, .08, 14).setPosition(cwX, FH * (i + 1), D / 2 + .12)); } g.add(mull);
  // 물결 지붕(사진: 지붕 끝이 위로 휘어 오름)
  {
    const s = new T.Shape(); s.moveTo(-W / 2 - 1, 0); s.bezierCurveTo(-4, 0.2, 4, 3.2, W / 2 + 1.5, 3.6); s.lineTo(W / 2 + 1.5, 3.9); s.bezierCurveTo(4, 3.5, -4, .5, -W / 2 - 1, .3); s.lineTo(-W / 2 - 1, 0);
    const eg = new T.ExtrudeGeometry(s, { depth: D + 2, bevelEnabled: false, curveSegments: 24 }); eg.translate(0, 0, -(D + 2) / 2);
    add(g, eg, mat.panel, 0, H + .6, 0);
    for (let i = 0; i < 5; i++) { const x = -W / 2 + 3 + i * 5.2, y = H + .6 + (i / 4) * 2.8; box(g, .25, Math.max(.3, (i / 4) * 2.8 + .3), .25, mat.frame, x, (H + .6 + y) / 2, D / 2 - .5, { plain: true }); box(g, .25, Math.max(.3, (i / 4) * 2.8 + .3), .25, mat.frame, x, (H + .6 + y) / 2, -D / 2 + .5, { plain: true }); }
  }
  // 옥상 설비
  for (let i = 0; i < 3; i++) box(g, 2.2, 1.4, 1.4, mat.roofGray, -4 + i * 3, H + 1.0, -6, { plain: true });
  // 창: 앞 · 뒤는 층마다 가로로 긴 창, 옆은 세로 창
  const win = Windows(g);
  for (let f = 0; f < 4; f++) {
    const y = f * FH + 2.0;
    for (let i = 0; i < 5; i++) win.add(-5.4 + i * 3.9, y, D / 2 + .16, 3.0, 1.7, 'S');
    for (let i = 0; i < 6; i++) win.add(-10.2 + i * 4, y, -D / 2 - .16, 2.6, 1.5, 'N');
    for (let i = 0; i < 4; i++) { win.add(W / 2 + .16, y, -7 + i * 4.6, 1.6, 1.8, 'E'); win.add(-W / 2 - .16, y, -8 + i * 3.6, 1.4, 1.8, 'W'); }
  }
  win.build();
  // 1층 현관: 유리문 · 차양
  box(g, 6, 3.0, .2, mat.glass, 3, 1.5, D / 2 + .1, { plain: true });
  box(g, 8, .35, 3.2, mat.panel, 3, 3.4, D / 2 + 1.6);
  for (const x of [-.6, 6.6]) box(g, .25, 3.3, .25, mat.frame, x, 1.65, D / 2 + 3, { plain: true });
  signPlane(g, '인천소방학교', '#1f4fa0', 4, H - 1.2, D / 2 + .17, 11, 1.7);
  // ---- 내부(벽 반투명 · 단면 때 보임) ----
  const I = b.inner;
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
  hitbox(b, W + 1, H + 6, D + 4, 0, (H + 6) / 2, 1);
}

/* ===== 소방 훈련탑 (1996, 지상7/지하1, 359.87㎡) + 산악구조 훈련장(2009, 인공암벽 25 m × 3 m) ===== */
{
  const b = building('tower', { name: '소방 훈련탑', sub: '1996 · 지상7층 / 지하1층 · 359.87㎡', rows: ['7층 레펠 · 물탱크', '4~6층 인명구조훈련장(현수하강 · 외줄훈련)', '1~3층 옥외소화전 실습장 · 소화설비 교육장', '지하 내연단련실'] });
  const g = b.g; g.position.set(-26, 0, -38);
  const FH = 3.9, W1 = 12, D1 = 11;                           // 1~3층 130㎡ ≈ 12 × 11 m, 층높이는 확인 못 함 → 3.9 m(추정)
  const W2 = 11, D2 = 10.5;                                    // 4~6층 115㎡ ≈ 11 × 10.5 m
  const t = .3;
  const shell = (w, d, y0, h) => { box(g, w, h, t, mat.paint, 0, y0 + h / 2, -d / 2, { sx: 3, sy: 3 }); box(g, t, h, d, mat.paint, -w / 2, y0 + h / 2, 0, { sx: 3, sy: 3 }); box(g, t, h, d, mat.paint, w / 2, y0 + h / 2, 0, { sx: 3, sy: 3 }); };
  shell(W1, D1, 0, FH * 3); shell(W2, D2, FH * 3, FH * 3);
  // 앞면(남): 층마다 큰 개구부 + 난간(사진: 층마다 발코니)
  for (let f = 0; f < 6; f++) {
    const w = f < 3 ? W1 : W2, d = f < 3 ? D1 : D2, y = f * FH;
    box(g, w, .9, t, mat.paint, 0, y + .45, d / 2, { sx: 3, sy: 3 });                         // 허리벽
    box(g, w, .7, t, mat.paint, 0, y + FH - .35, d / 2, { sx: 3, sy: 3 });                    // 위 보
    box(g, 1.2, FH - 1.6, t, mat.paint, -w / 2 + .6, y + FH / 2 + .1, d / 2, { sx: 3, sy: 3 });
    box(g, 1.2, FH - 1.6, t, mat.paint, w / 2 - .6, y + FH / 2 + .1, d / 2, { sx: 3, sy: 3 });
    box(g, 1.0, FH - 1.6, t, mat.paint, 0, y + FH / 2 + .1, d / 2, { sx: 3, sy: 3 });
    box(g, w - .3, .25, 1.4, mat.paint, 0, y + .1, d / 2 + .7, { sx: 3, sy: 3 });             // 발코니 바닥
    box(g, w - .3, .06, .06, mat.frame, 0, y + 1.25, d / 2 + 1.35, { plain: true });            // 난간
    for (let i = 0; i < 9; i++) box(g, .05, 1.1, .05, mat.frame, -w / 2 + .5 + i * (w - 1) / 8, y + .7, d / 2 + 1.35, { plain: true });
    box(g, w - .9, FH - 1.6, .1, mat.dark, 0, y + FH / 2 + .1, d / 2 - .6, { plain: true });    // 개구부 안쪽 그늘
    if (f > 0) box(g, f < 3 ? W1 : W2, .3, f < 3 ? D1 : D2, mat.paint, 0, y, 0, { sx: 3, sy: 3 }); // 바닥판
  }
  box(g, W2 + .4, .5, D2 + .4, mat.paint, 0, FH * 6 + .25, 0, { sx: 3, sy: 3 });
  // 7층(38㎡ ≈ 6.2 × 6.2 m) + 물탱크 + 레펠 앵커
  box(g, 6.2, 3.4, 6.2, mat.paint, 2, FH * 6 + 2.2, -1.5, { sx: 3, sy: 3 });
  add(g, new T.CylinderGeometry(1.4, 1.4, 2.2, 24), mat.roofGray, 2, FH * 6 + 5.0, -1.5);
  for (let i = 0; i < 4; i++) box(g, .12, 1.2, .12, mat.red, -4 + i * 1.6, FH * 6 + 1.1, D2 / 2 - .2, { plain: true });
  // 북 · 옆 창
  const win = Windows(g);
  for (let f = 0; f < 6; f++) { const d = f < 3 ? D1 : D2, w = f < 3 ? W1 : W2; win.add(-2, f * FH + 2, -d / 2 - .16, 1.2, 1.2, 'N'); win.add(2, f * FH + 2, -d / 2 - .16, 1.2, 1.2, 'N'); win.add(w / 2 + .16, f * FH + 2, 0, .9, 1.4, 'E'); }
  win.build();
  // 1층 옥외소화전 · 설비함(빨강)
  for (let i = 0; i < 3; i++) { box(g, .9, 1.4, .35, mat.red, W1 / 2 + .25, .9 + 0, -3 + i * 3, { plain: true }); }
  // 세로 글자「소방훈련탑」(동쪽 면)
  { const tx = ctex(160, 900, (c, w, h) => { c.fillStyle = '#1b1b1b'; c.font = 'bold 120px "Noto Sans KR", sans-serif'; c.textAlign = 'center'; '소방훈련탑'.split('').forEach((ch, i) => c.fillText(ch, w / 2, 150 + i * 170)); }); tx.wrapS = tx.wrapT = T.ClampToEdgeWrapping; const m = new T.MeshStandardMaterial({ map: tx, transparent: true }); clipMats.push(m); const o = new T.Mesh(new T.PlaneGeometry(1.4, 8), m); o.position.set(W2 / 2 + .17, FH * 4.4, 3); o.rotation.y = Math.PI / 2; g.add(o); box(g, .2, 7, .35, mat.red, W2 / 2 + .2, FH * 4.4, 4.5, { plain: true }); }
  // 인공암벽(사진: 탑 옆에 붙은 휘어진 흰 바위벽, 꼭대기 고리)
  {
    const cg = new T.CylinderGeometry(4.2, 4.2, 25, 24, 20, true, -0.55, 1.1);
    const uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1, uv.getY(i) * 4);
    const pp = cg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i); const k = 1 + (Math.sin(y * 1.7 + x) * .04 + Math.sin(y * .5) * .05); pp.setXYZ(i, x * k, y, z * k); }
    cg.computeVertexNormals();
    const wall = add(g, cg, mat.rock, -W1 / 2 - 3.6, 12.5, 3.2, { ry: -Math.PI / 2 - .5 });
    const holdM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }); clipMats.push(holdM); const holds = new T.InstancedMesh(new T.IcosahedronGeometry(.13, 0), holdM, 160);
    const cols = [0xe8442b, 0xf2c230, 0x2d7fd3, 0x2da35a, 0x8b4fc8], m4 = new T.Matrix4(), c = new T.Color();
    for (let i = 0; i < 160; i++) { const a = -0.5 + rnd() * 1.0, y = .5 + rnd() * 24; const lx = Math.sin(a) * 4.32, lz = Math.cos(a) * 4.32; m4.makeRotationY(rnd() * 6).setPosition(lx, y - 12.5, lz); holds.setMatrixAt(i, m4); holds.setColorAt(i, c.set(cols[i % 5])); }
    holds.position.copy(wall.position); holds.rotation.y = wall.rotation.y; g.add(holds);
    const ring = add(g, new T.TorusGeometry(1.6, .28, 12, 32), mat.paint, -W1 / 2 - 4.2, 26.2, 2.6, { ry: .4 });
    for (let i = 0; i < 4; i++) box(g, .25, 25, .25, mat.frame, -W1 / 2 - .5 - i * .9, 12.5, .2 - i * .3, { plain: true }); // 뒤 철골
  }
  // 내부: 지하 내연단련실 · 층별 훈련 공간
  const I = b.inner;
  box(I, W1 - .6, .25, D1 - .6, mat.slab, 0, -3.6, 0, { plain: true, cast: false });
  for (let i = 0; i < 5; i++) box(I, .15, 2.6, 4, mat.smoke, -4 + i * 2, -2.2, (i % 2 ? 1 : -1) * 1.5, { plain: true, cast: false });
  room(b, '내연단련실(농연 미로)', 0, -1.2, 0, 0);
  for (let i = 0; i < 3; i++) box(I, .5, .9, .5, mat.red, -3 + i * 3, .55, -2, { plain: true, cast: false });
  room(b, '옥외소화전 실습장', 0, 1.8, -1, 1); room(b, '소화설비 교육장', 0, FH + 1.8, -1, 2); room(b, '소화설비 교육장', 0, 2 * FH + 1.8, -1, 3);
  for (let f = 3; f < 6; f++) { box(I, .1, FH - .4, .1, mat.frame, -2, f * FH + FH / 2, 2, { plain: true, cast: false }); room(b, '인명구조훈련장(현수하강)', 0, f * FH + 1.8, -1, f + 1); }
  room(b, '레펠 · 물탱크', 2, 6 * FH + 1.8, -1.5, 7);
  hitbox(b, W1 + 10, 28, D1 + 4, -3, 14, 1);
}

/* ===== 소방차고 (1개동, 외관 추정) ===== */
{
  const b = building('garage', { name: '소방차고', sub: '1개동 · 층수 · 면적 확인 못 함(외관 추정)', rows: ['차고 3칸으로 그림(추정)'] });
  const g = b.g; g.position.set(34, 0, -36);
  const W = 21, D = 12, H = 7;
  box(g, W, H, .3, mat.beige, 0, H / 2, -D / 2, { sx: 1, sy: 1 }); box(g, .3, H, D, mat.beige, -W / 2, H / 2, 0, { sx: 1, sy: 1 }); box(g, .3, H, D, mat.beige, W / 2, H / 2, 0, { sx: 1, sy: 1 });
  box(g, W, 2.2, .3, mat.beige, 0, H - 1.1, D / 2, { sx: 1, sy: 1 });
  for (let i = 0; i < 3; i++) { box(g, 5.6, 4.8, .2, mat.shutter, -7 + i * 7, 2.4, D / 2 - .1, { sx: 1, sy: 1 }); box(g, 1.4, 4.8, .3, mat.beige, -10.3 + i * 7 + 7, 2.4, D / 2, { sx: 1, sy: 1 }); }
  box(g, 1.4, 4.8, .3, mat.beige, -9.8, 2.4, D / 2, { sx: 1, sy: 1 });
  box(g, W + 1, .35, D + 1.2, mat.blueRoof, 0, H + .15, 0, { plain: true });
  signPlane(g, '119', '#c8261b', 0, H - 1.1, D / 2 + .17, 4, 1.4);
  hitbox(b, W, H + 1, D, 0, H / 2, 0);
}

/* ===== 비상탈출 체험장 (2013, 지상1층 168㎡, 사진: 베이지 패널 + 파란 박공지붕) ===== */
{
  const b = building('escape', { name: '비상탈출 체험장', sub: '2013 · 지상1층 · 168㎡', rows: ['비상탈출 체험장(2026년 하반기 예정)'] });
  const g = b.g; g.position.set(42, 0, 10);
  const W = 14, D = 12, H = 6.5;
  box(g, W, H, D, mat.beige, 0, H / 2, 0, { sx: 1, sy: 1 });
  const s = new T.Shape(); s.moveTo(-D / 2 - .4, 0); s.lineTo(0, 2.4); s.lineTo(D / 2 + .4, 0); s.lineTo(D / 2 + .4, .25); s.lineTo(0, 2.65); s.lineTo(-D / 2 - .4, .25);
  const rg = new T.ExtrudeGeometry(s, { depth: W + .8, bevelEnabled: false }); rg.translate(0, 0, -(W + .8) / 2);
  add(g, rg, mat.blueRoof, 0, H, 0, { ry: Math.PI / 2 });
  const gs = new T.Shape(); gs.moveTo(-D / 2, 0); gs.lineTo(0, 2.3); gs.lineTo(D / 2, 0);
  add(g, new T.ShapeGeometry(gs), mat.beige, W / 2 + .01, H, 0, { ry: Math.PI / 2 }); add(g, new T.ShapeGeometry(gs), mat.beige, -W / 2 - .01, H, 0, { ry: -Math.PI / 2 });
  const win = Windows(g); win.add(-4, 2, D / 2 + .16, 1.2, 1.1, 'S'); win.add(-1, 2, D / 2 + .16, 1.2, 1.1, 'S'); win.add(2, 2, D / 2 + .16, 1.2, 1.1, 'S'); win.build();
  box(g, 3, 4.2, .2, mat.shutter, 5, 2.1, D / 2 + .05, { sx: 1, sy: 1 });
  hitbox(b, W, H + 3, D, 0, (H + 3) / 2, 0);
}

/* ===== 샤워실 · 탈의실 (2000, 1층 200㎡, 사진: 베이지 패널 단층) ===== */
{
  const b = building('shower', { name: '샤워실 · 탈의실', sub: '2000 · 1층 · 200㎡', rows: ['수난구조 체험교육 · 교육생 탈의실 및 샤워실'] });
  const g = b.g; g.position.set(4, 0, 30);
  const W = 20, D = 10, H = 3.6;
  box(g, W, H, D, mat.beige, 0, H / 2, 0, { sx: 1, sy: 1 });
  box(g, W + .8, .3, D + .8, mat.roofGray, 0, H + .15, 0, { plain: true });
  box(g, W - 4, .15, 1.6, mat.roofGray, 0, 2.7, -D / 2 - .8, { plain: true });
  const win = Windows(g); for (let i = 0; i < 6; i++) win.add(-7.5 + i * 3, 2.6, D / 2 + .16, 1.2, .6, 'S'); win.build();
  box(g, 1.2, 2.2, .15, mat.frame, -9, 1.1, -D / 2 - .1, { plain: true }); box(g, 1.2, 2.2, .15, mat.frame, 9, 1.1, -D / 2 - .1, { plain: true });
  hitbox(b, W, H + 1, D, 0, H / 2, 0);
}

/* ===== 생존수영장 (2011, 32 × 12 m, 깊이 5 · 3 · 2 m) ===== */
{
  const b = building('pool', { name: '생존수영장', sub: '2011 · 32 m × 12 m = 384㎡', rows: ['깊이 5 m · 3 m · 2 m 세 구간', '생존수영 교육장'] });
  const g = b.g; g.position.set((POOL.x0 + POOL.x1) / 2, 0, (POOL.z0 + POOL.z1) / 2);
  const L = 32, Wd = 12, tm = ground.tile;
  const sec = [[-16, -8, 5], [-8, 4, 3], [4, 16, 2]];
  for (const [a, c, d] of sec) { box(g, c - a, .3, Wd, tm, (a + c) / 2, -d - .15, 0, { plain: true, cast: false }); }
  // 구간 경계 벽 · 바깥 벽
  box(g, .3, 5, Wd, tm, -16, -2.5, 0, { plain: true, cast: false }); box(g, .3, 2, Wd, tm, 16, -1, 0, { plain: true, cast: false });
  box(g, .3, 2, Wd, tm, -8, -4, 0, { plain: true, cast: false }); box(g, .3, 1, Wd, tm, 4, -2.5, 0, { plain: true, cast: false });
  for (const s of [-1, 1]) { box(g, 8, 5, .3, tm, -12, -2.5, s * Wd / 2, { plain: true, cast: false }); box(g, 12, 3, .3, tm, -2, -1.5, s * Wd / 2, { plain: true, cast: false }); box(g, 12, 2, .3, tm, 10, -1, s * Wd / 2, { plain: true, cast: false }); }
  const wg = new T.PlaneGeometry(L, Wd); wg.rotateX(-Math.PI / 2); const w = new T.Mesh(wg, ground.water); w.position.y = -.35; g.add(w);
  // 둘레 바닥 · 울타리(초록 유리판)
  box(g, L + 6, .4, 3, ground.paving, 0, .2, -Wd / 2 - 1.5, { plain: true }); box(g, L + 6, .4, 3, ground.paving, 0, .2, Wd / 2 + 1.5, { plain: true });
  box(g, 3, .4, Wd, ground.paving, -L / 2 - 1.5, .2, 0, { plain: true }); box(g, 3, .4, Wd, ground.paving, L / 2 + 1.5, .2, 0, { plain: true });
  const fence = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2); for (let i = 0; i < n; i++) { const k = (i + .5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; add(g, new T.PlaneGeometry(len / n - .1, 1.2), ground.fenceGlass, x, 1.0, z, { ry: Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, cast: false }); add(g, new T.BoxGeometry(.08, 1.3, .08), ground.post, x0 + (x1 - x0) * i / n, 1.05, z0 + (z1 - z0) * i / n); } };
  fence(-L / 2 - 3, -Wd / 2 - 3, L / 2 + 3, -Wd / 2 - 3); fence(-L / 2 - 3, Wd / 2 + 3, L / 2 + 3, Wd / 2 + 3); fence(-L / 2 - 3, -Wd / 2 - 3, -L / 2 - 3, Wd / 2 + 3);
  room(b, '깊이 5 m', -12, .6, 0, -1, 1); room(b, '깊이 3 m', -2, .6, 0, -1, 1); room(b, '깊이 2 m', 10, .6, 0, -1, 1);
  hitbox(b, L + 6, 3, Wd + 6, 0, 0, 0);
}

/* ===== 야외 교육장 (2008, 110석 83.19㎡, 사진: 초록 철골 · 반투명 지붕 · 주황 계단식 좌석) ===== */
{
  const b = building('outdoor', { name: '야외 교육장', sub: '2008 · 110석 · 83.19㎡', rows: ['야외 교육훈련'] });
  const g = b.g; g.position.set(-50, 0, -4); g.rotation.y = Math.PI / 2;  // 무대(동쪽 마당)를 봄
  const W = 11, D = 7.6;
  for (let r = 0; r < 5; r++) {
    box(g, W, .4 * (r + 1), 1.5, ground.conc, 0, .2 * (r + 1), -D / 2 + .75 + (4 - r) * 1.5, { plain: true });
  }
  const seat = new T.InstancedMesh(new T.BoxGeometry(.42, .38, .4), ground.orange, 110); const m4 = new T.Matrix4(); let k = 0;
  for (let r = 0; r < 5; r++) for (let i = 0; i < 22 && k < 110; i++) { m4.makeTranslation(-W / 2 + .35 + i * .48, .4 * (r + 1) + .2, -D / 2 + .75 + (4 - r) * 1.5); seat.setMatrixAt(k++, m4); }
  seat.castShadow = true; g.add(seat);
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2 - .3, D / 2 + .3]) add(g, new T.BoxGeometry(.25, z < 0 ? 5.2 : 4.0, .25), ground.steelGreen, x, z < 0 ? 2.6 : 2.0, z);
  const rf = new T.PlaneGeometry(W + 1, D + 1.6); rf.rotateX(-Math.PI / 2 + .16);
  add(g, rf, ground.greenRoof, 0, 4.6, 0, { cast: false });
  for (const x of [-W / 2, 0, W / 2]) add(g, new T.BoxGeometry(.18, .25, D + 1.6), ground.steelGreen, x, 4.6, 0, { rx: .16 });
  hitbox(b, W + 1, 6, D + 2, 0, 3, 0);
}

/* ---------- 소방차(펌프차 · 물탱크차, 단순화) ---------- */
function truck(x, z, ry, tank) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
  const L = tank ? 9.2 : 8.4;
  const body = add(g, new T.BoxGeometry(L - 2.4, 2.4, 2.45), ground.truckRed, -1.0, 1.95, 0);
  add(g, new T.BoxGeometry(2.3, 2.5, 2.45), ground.truckRed, L / 2 - 1.3, 2.0, 0);
  add(g, new T.BoxGeometry(.05, 1.0, 2.2), truckGlass, L / 2 - .14, 2.55, 0);
  for (const s of [-1, 1]) add(g, new T.BoxGeometry(1.4, .8, .05), truckGlass, L / 2 - 1.3, 2.6, s * 1.24);
  add(g, new T.BoxGeometry(L - 2.6, .18, 2.47), ground.white, -1.0, 1.25, 0);
  add(g, new T.BoxGeometry(.4, .18, 1.6), new T.MeshStandardMaterial({ color: 0x2a6df4, emissive: 0x1040ff, emissiveIntensity: .6 }), L / 2 - 1.3, 3.33, 0);
  if (tank) add(g, new T.CylinderGeometry(1.0, 1.0, L - 3, 20), ground.truckRed, -1.0, 3.6, 0, { rz: Math.PI / 2 });
  else add(g, new T.BoxGeometry(L - 3, .25, 1.4), ground.chrome, -1.3, 3.25, 0);
  const wg = new T.CylinderGeometry(.55, .55, .45, 20);
  for (const wx of [L / 2 - 1.5, -1.2, -2.6]) for (const s of [-1, 1]) add(g, wg, ground.tire, wx, .55, s * 1.05, { rx: Math.PI / 2 });
  const t = signTex('119', '#ffffff', null, 256, 128, 'bold 90px sans-serif'); const m = new T.MeshStandardMaterial({ map: t, transparent: true });
  for (const s of [-1, 1]) { const o = new T.Mesh(new T.PlaneGeometry(1.6, .8), m); o.position.set(-1.2, 2.2, s * 1.24); o.rotation.y = s > 0 ? 0 : Math.PI; g.add(o); }
}
truck(27, -19, Math.PI / 2, false); truck(39, -19, Math.PI / 2, true); truck(-12, -22, 0, false);

/* ---------- 정문 · 경비실 · 울타리 · 가로등 ---------- */
{
  const g = new T.Group(); root.add(g);
  box(g, 3, 3, 3, mat.panel, 19, 1.5, 56); box(g, 3.6, .3, 3.6, mat.roofGray, 19, 3.15, 56, { plain: true });
  add(g, new T.BoxGeometry(6, .12, .12), ground.truckRed, 13, 1.1, 58);
  const post = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 3); const inst = new T.InstancedMesh(new T.BoxGeometry(.08, 1.8, .08), ground.post, n + 1); const m4 = new T.Matrix4(); for (let i = 0; i <= n; i++) inst.setMatrixAt(i, m4.makeTranslation(x0 + (x1 - x0) * i / n, .9, z0 + (z1 - z0) * i / n)); g.add(inst); const net = new T.Mesh(new T.PlaneGeometry(len, 1.7), new T.MeshStandardMaterial({ color: 0x4d5a52, transparent: true, opacity: .25, side: T.DoubleSide })); net.position.set((x0 + x1) / 2, .9, (z0 + z1) / 2); net.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2; g.add(net); };
  post(-62, 60, 7, 60); post(17, 60, 60, 60); post(60, 60, 60, -56);
  const lamps = [[-30, 20], [0, 20], [30, 0], [-10, -18], [12, 48], [50, -10]];
  for (const [x, z] of lamps) { add(g, new T.CylinderGeometry(.08, .12, 7, 8), ground.post, x, 3.5, z); add(g, new T.BoxGeometry(.9, .2, .35), ground.lamp, x + .4, 7, z); }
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
  ['main', '제2청사', '4층 · 지하1층', new T.Vector3(5, 23, -40)],
  ['tower', '소방 훈련탑', '7층 · 지하1층 · 인공암벽 25 m', new T.Vector3(-28, 30, -38)],
  ['garage', '소방차고', '외관 추정', new T.Vector3(34, 10, -36), 'est'],
  ['escape', '비상탈출 체험장', '1층 168㎡', new T.Vector3(42, 11, 10)],
  ['shower', '샤워실 · 탈의실', '1층 200㎡', new T.Vector3(4, 6, 30)],
  ['pool', '생존수영장', '32 × 12 m · 깊이 5 · 3 · 2 m', new T.Vector3(-24, 4, 30)],
  ['outdoor', '야외 교육장', '110석', new T.Vector3(-50, 8, -4)],
].map(([id, t, s, p, c]) => label(t, s, p, c, { id }));
const siteLb = label('배치는 추정', '건물 간 위치 · 방향은 공개 자료로 확인 못 함', new T.Vector3(0, 2, 62), 'est');
root.updateMatrixWorld(true);
const roomLB = rooms.map(r => { const o = label(r.text, '', r.p.clone().applyMatrix4(B[r.b].g.matrixWorld), r.fact ? 'room' : 'room est', r); o.d.style.display = 'none'; return o; });

/* ---------- 카메라 조작(직접 구현: 끌기 회전 · 오른쪽 끌기/두 손가락 이동 · 휠/집기 확대) ---------- */
const ctl = { tgt: new T.Vector3(-4, 6, -12), r: 190, th: .62, ph: 1.0 };
let goal = null, dirty = true;
function applyCam() { const { tgt, r, th, ph } = ctl; cam.position.set(tgt.x + r * Math.sin(ph) * Math.sin(th), tgt.y + r * Math.cos(ph), tgt.z + r * Math.sin(ph) * Math.cos(th)); cam.lookAt(tgt); }
const ptrs = new Map(); let pinch0 = 0, moved = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); moved = 0; goal = null; if (ptrs.size === 2) { multi = true; const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } dirty = true; });
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return; dirty = true; const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; p.x = e.clientX; p.y = e.clientY; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) ctl.r = Math.min(520, Math.max(18, ctl.r * pinch0 / d)); pinch0 = d; pan(dx / 2, dy / 2); }
  else if (p.b === 2 || p.sh) { pan(dx, dy); p.x = e.clientX; p.y = e.clientY; }
  else { ctl.th -= dx * .005; ctl.ph = Math.min(1.45, Math.max(.12, ctl.ph - dy * .005)); p.x = e.clientX; p.y = e.clientY; }
});
function pan(dx, dy) { const k = ctl.r / 900; const f = new T.Vector3(Math.sin(ctl.th), 0, Math.cos(ctl.th)), rgt = new T.Vector3(f.z, 0, -f.x); ctl.tgt.addScaledVector(rgt, -dx * k).addScaledVector(f, -dy * k); }
let multi = false;
const up = e => { const p = ptrs.get(e.pointerId); const was = ptrs.size; ptrs.delete(e.pointerId); pinch0 = 0; if (p && was === 1 && !multi && p.b === 0 && moved < 6 && e.type === 'pointerup') pick(e); if (!ptrs.size) multi = false; dirty = true; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); goal = null; ctl.r = Math.min(520, Math.max(18, ctl.r * Math.exp(e.deltaY * .0012))); dirty = true; }, { passive: false });

const VIEWS = {
  all: { tgt: [-4, 6, -12], r: 190, th: .62, ph: 1.0 },
  main: { tgt: [5, 8, -38], r: 62, th: .35, ph: 1.12 },
  tower: { tgt: [-28, 13, -36], r: 62, th: -.45, ph: 1.15 },
  pool: { tgt: [-24, -1, 30], r: 52, th: .2, ph: .78 },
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
const LEVEL_NAME = ['지하', '1층', '2층', '3층', '4층', '5층', '6층', '7층', '옥상'];
function cutY(n) { return n === 0 ? -0.8 : (n - 1) * 3.9 + 2.2; }      // 그 층 바닥에서 2.2 m 위를 자름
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
  const under = v === 'cut' && cutLevel === 0;
  for (const m of [ground.grass, ground.asphalt, ground.paving, ground.line, ground.yellow]) { m.transparent = under; m.opacity = under ? .22 : 1; m.depthWrite = !under; m.needsUpdate = true; }
  cutPlane.constant = cutY(cutLevel); cutV.textContent = LEVEL_NAME[cutLevel]; dirty = true;
}
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { setView(b.dataset.v); if (b.dataset.v !== 'out' && ctl.r > 120) flyTo({ tgt: [-10, 6, -38], r: 95, th: .5, ph: .85 }); });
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
