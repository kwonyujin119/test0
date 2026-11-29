/* 305 실감 장면: 현장 도착 — 47 AI 가 화재 건물을 바라본다(가상 현장 · 교육용)
   구성: ① 배경 사진(AI 생성 · 글자 없음, assets/wargame/plate-arrival.jpg)
         ② 사진 좌표 위에 움직이는 불길 · 창 불빛 · 연기 · 불티 · 경광등 빛(셰이더)
         ③ 47 AI 뒷모습(SACHIL:47 앱 캐릭터, docs/47-ai.md) — 기존 47 AI 그림(assets/47ai)을 기준 그림으로 만든 투명 PNG
         ④ 빛 번짐(bloom) 후처리
   ?still=1 움직임 없이 한 장면 · ?ui=0 이름표 숨김 · ?s=enroute 출동 중 · ?s=meeting 상황판단회의(enroute.html · meeting.html 이 정해 둠)
   배경 사진을 바꾸면 PLATE 의 좌표(사진 픽셀)만 새 사진에 맞춰 고친다. */
(() => {
  const q = new URLSearchParams(location.search);
  const STILL = q.get('still') === '1';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (q.get('ui') === '0') document.body.classList.add('noui');
  const cv = document.getElementById('c'), ARIA = cv.getAttribute('aria-label'), veil = document.getElementById('veil');
  const toParent = m => { try { if (window.parent !== window) window.parent.postMessage(m, location.origin); } catch (e) { } };
  const fail = () => { document.getElementById('err').style.display = 'grid'; veil.classList.add('off'); toParent({ sim: 'fail' }); };
  if (!window.THREE) return fail();
  let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: STILL, powerPreference: 'high-performance' }); }
  catch (e) { return fail(); }
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  R.autoClear = false;

  /* 교안 안(iframe 1920×1080 을 축소해 보여 줌)에서는 실제로 보이는 크기에 맞춰 해상도를 낮춘다 */
  const shown = () => { try { const fe = window.frameElement; if (fe) { const r = fe.getBoundingClientRect(); return Math.max(.15, Math.min(1, r.width / innerWidth)); } } catch (e) { } return 1; };
  const MOBILE = /Mobi|Android|iPhone|iPad/.test(navigator.userAgent) || Math.min(innerWidth, innerHeight) < 600;
  const prMax = MOBILE ? 1.25 : 1.6;
  const PXBUDGET = (MOBILE ? 1.0 : 1.25) * 1536 * 864; /* 그리는 픽셀 수 상한(사진 해상도 기준) */
  let qScale = 1; /* 느린 기기에서 자동으로 줄이는 화질 배율(0.6~1) */
  const FRAME_MIN = 1000 / 45; /* 배경 장면은 45fps 이하로(120 · 144Hz 모니터에서 GPU를 아낌) */

  /* ---------- 배경 사진 좌표(1536×864 픽셀) — 장면마다 하나(window.SCENE 또는 ?s=) ---------- */
  const SCENES = {};
  SCENES.enroute = { /* 출동 중: 펌프차 운전석 뒤에서 앞유리 너머 먼 화재(47 AI 는 사진 속 조수석) */
    src: '../../assets/wargame/plate-enroute.jpg', w: 1536, h: 864, ai: false, wash: false, smokeK: .35, embers: 0, shake: true,
    flames: [[736, 330, 34, 26, .5]], glows: [[736, 318, 60, 26]], smoke: [[742, 292], [730, 300]],
    strobes: [[290, 44, 'r'], [1095, 92, 'b'], [1455, 58, 'r']],
    road: [[600, 492, 'r'], [905, 494, 'b']], roadSize: [300, 60],
    screens: [[1030, 615, 160, 120], [712, 615, 150, 95]], /* 태블릿 · 단말기 화면 */
    rain: [150, 90, 1150, 500], /* 앞유리(47 AI 헬멧 앞은 제외) */
    /* 달리는 연출: 소실점(도로 끝 · 화재 현장), 앞유리 영역, 헬멧(가림), 가로등 줄 · 차선 */
    drive: { vp: [735, 345], win: [[160, 92], [1362, 92], [1250, 120], [1180, 230], [1170, 470], [1000, 492], [700, 482], [400, 478], [235, 470], [175, 300]],
      helmet: [1335, 300, 178], lamps: [[300, 40], [1130, 40], [180, 250], [1190, 300]], lanes: [[560, 486], [690, 486], [805, 488], [965, 486]], push: .05 }
  };
  SCENES.meeting = { /* 상황판단회의: 지휘차 뒤 상황판, 초진 뒤 옅은 연기(47 AI 는 사진 속 단장) */
    src: '../../assets/wargame/plate-meeting.jpg', w: 1536, h: 864, ai: false, wash: false, smokeK: .5, heat: 0, embers: 0,
    flames: [], glows: [], smoke: [[1000, 250], [1090, 245], [940, 262]],
    strobes: [[90, 214, 'r'], [190, 208, 'b'], [240, 208, 'b'], [1500, 392, 'r'], [1255, 392, 'b']],
    road: [[1460, 640, 'r'], [1180, 560, 'b']], roadSize: [260, 90],
    screens: [[530, 640, 150, 95]], lamp: [540, 228, 170, 60] /* 뒷문 조명 */
  };
  /* 롤플레잉 장면(AI 생성 사진 · 글자 없음). 효과 좌표는 사진 픽셀(1536×864) */
  const SC = (src, o) => Object.assign({ src: '../../assets/wargame/plate-' + src + '.jpg', w: 1536, h: 864, ai: false, wash: false, embers: 0, flames: [], glows: [], smoke: [], strobes: [], road: [] }, o);
  SCENES.command = SC('command', { tag: '지휘대 도착', sub: '47 AI(현장대응단장)가 지휘차에서 내려 건물을 본다', aria: '밤, 화재 건물 건너편에 지휘차가 서고 47 AI가 태블릿을 들고 건물을 본다. 건물 앞에서는 대원 두 명이 수관을 끌고 출입구로 달려간다.', smokeK: .7, embers: .5, flames: [[862, 395, 110, 90, .4], [780, 398, 70, 60, .3]], glows: [[790, 380, 240, 50]], smoke: [[850, 330], [780, 340]], strobes: [[219, 540, 'r'], [300, 535, 'b'], [1300, 450, 'r'], [1360, 450, 'b']] });
  SCENES.hydrant = SC('hydrant', { tag: '중요탱크 · 소화전 점령', sub: '탱크차를 소화전에 연결해 1선 펌프로 용수 보급', aria: '밤, 물탱크차 옆 소화전에 대원이 수관을 연결하고, 수관이 펌프차로 이어진다. 뒤로 3층에서 불길이 보인다.', smokeK: .5, flames: [[1100, 270, 90, 60, .3]], glows: [[1080, 260, 200, 40]], smoke: [[1080, 230]], strobes: [[690, 195, 'b'], [760, 200, 'r'], [1310, 365, 'r'], [1395, 362, 'b']], road: [[1150, 700, 'r'], [1350, 690, 'b']], roadSize: [300, 90] });
  SCENES.aerial = SC('aerial', { tag: '굴절차 · 4층 구조', sub: '바스켓으로 4층 창가 2명 구조 · 아래 관창은 방수 대기', aria: '굴절사다리차 바스켓이 불난 3층 위 4층 창가에 붙어 구조대상자를 옮겨 태우고, 아래에서는 대원 둘이 관창을 잠근 채 방수 준비 자세로 대기한다.', smokeK: .8, embers: .6, flames: [[1010, 400, 150, 90, .45]], glows: [[1000, 385, 260, 50]], smoke: [[960, 330], [1060, 340]], strobes: [[60, 560, 'r'], [130, 560, 'b']], road: [[150, 820, 'r']], roadSize: [300, 90] });
  SCENES.drone = SC('drone', { tag: '드론 · 후면(C면) 확인', sub: '생활안전대 드론으로 옥외계단 · 연기 확산 확인', aria: '드론이 건물 후면 옥외계단과 연기를 비추며 떠 있고, 아래 생활안전차 옆 대원이 조종기를 든다.', smokeK: .8, embers: .4, flames: [[790, 375, 160, 70, .4]], glows: [[780, 362, 260, 45]], smoke: [[760, 320], [840, 320]], strobes: [[50, 500, 'r'], [140, 495, 'b'], [1560 - 40, 470, 'r']], screens: [[1980 / 2, 660, 30, 20]] });
  SCENES.ev = SC('ev', { tag: '전기차 화재', sub: '질식소화덮개 · 상방향관창(차 아래 배터리 냉각)', aria: '건물 앞 전기차 아래에서 불꽃과 흰 연기. 대원들이 질식소화덮개를 덮고 차 아래로 관창을 겨눈다.', smokeK: .6, embers: .5, flames: [[880, 375, 150, 70, .4], [930, 760, 140, 60, .7]], glows: [[860, 360, 260, 45]], smoke: [[860, 320], [960, 700]], strobes: [[80, 540, 'r'], [150, 535, 'b'], [1430, 550, 'r'], [1490, 548, 'b']], road: [[930, 820, 'r']], roadSize: [320, 80], water: [{ a: [1100, 763], c: [1000, 755], b: [890, 768], w: 6 }] });
  SCENES.search = SC('search', { tag: '3층 실내 검색', sub: '수관 · 유도선을 따라 낮은 자세로 검색, 열화상 확인', aria: '연기 찬 3층 노래연습장 복도에서 대원 두 명이 수관을 따라 낮게 기며 열화상카메라로 방을 확인한다.', smokeK: .7, flames: [[1258, 420, 90, 110, .6]], glows: [[1258, 380, 160, 140]], smoke: [[1000, 150], [700, 120], [1250, 260]], screens: [[770, 660, 70, 55]] });
  SCENES.collapse = SC('collapse', { tag: '붕괴 위험 · 전원 철수', sub: 'RIT 구출 중 추가 폭발 · B면 외벽 균열 — 전원 즉시 철수', aria: '밤, 불난 3층 오른쪽 외벽에 큰 세로 균열이 생겼다. 대원들이 공기호흡기를 멘 채 정문에서 빠져나오고, 빨간 헬멧의 구조대원 둘이 다친 대원을 끌고 나온다. 오른쪽 앞에서 청록 헬멧의 안전팀장이 무전기를 들고 균열을 가리키고, 건물 앞에는 붕괴 위험 구역 통제선이 쳐져 있다.', smokeK: .8, embers: .6, flames: [[860, 380, 130, 90, .45], [1010, 390, 80, 60, .3]], glows: [[860, 370, 300, 60]], smoke: [[860, 260], [960, 200]], strobes: [[40, 520, 'r'], [300, 520, 'b']] });
  SCENES.mayday = SC('mayday', { tag: '메이데이 · RIT 투입', sub: '폭발 뒤 3층 복도, 부상 대원에게 RIT 진입', aria: '폭발 직후 연기 찬 3층 복도에 다친 대원이 쓰러져 있고, 신속동료구조팀 세 명이 장비를 들고 달려간다.', smokeK: .7, embers: .4, flames: [[150, 300, 150, 140, .6]], glows: [[150, 250, 200, 160]], smoke: [[300, 200], [700, 150], [1100, 180]], strobes: [[1260, 80, 'r']] });
  SCENES.droneview = SC('droneview', { tag: '드론 · 현장 전체', sub: '60m 상공 · 연기는 D면(오른쪽 6층) 쪽으로', aria: '드론으로 위에서 본 현장 전체: 3층에서 불길과 연기가 오른쪽 6층 건물 쪽으로 번지고, 굴절차 바스켓이 4층에 붙어 있다. 길에는 펌프차 · 탱크차 · 지휘차가 있다.', smokeK: .8, embers: .4, flames: [[800, 395, 220, 80, .45], [900, 398, 120, 60, .35]], glows: [[800, 380, 330, 50]], smoke: [[820, 340], [900, 330], [720, 345]], strobes: [[267, 607, 'b'], [573, 593, 'r'], [827, 591, 'b'], [1440, 547, 'r'], [1107, 720, 'b']] });
  SCENES.dronerear = SC('dronerear', { tag: '드론 · 후면(C면)', sub: '옥외계단 · 3층 연기 · 1층 비상구 앞 적치물', aria: '드론으로 본 건물 후면: 지그재그 옥외계단, 3층 창에서 불빛과 짙은 연기, 1층 비상구 앞에 상자와 바구니가 쌓여 있다.', smokeK: .7, embers: .3, flames: [[610, 485, 280, 60, .4]], glows: [[610, 455, 320, 60]], smoke: [[507, 400], [693, 387], [600, 395]], strobes: [[1140, 440, 'b']] });
  SCENES.knockdown = SC('knockdown', { tag: '초진', sub: '3층 주 불길 잡음 · 흰 연기와 수증기 · 잔화 정리와 2차 검색', aria: '밤, 3층 창들이 검게 그을렸고 불꽃은 보이지 않는다. 깨진 창에서 흰 연기와 수증기가 천천히 오르고, 왼쪽에 경광등을 켠 펌프차가 서 있다.', smokeK: .5, heat: 0, smoke: [[700, 380], [860, 370], [980, 380]], strobes: [[40, 520, 'r'], [300, 520, 'b']] });
  SCENES.door = SC('door', { tag: '도어 엔트리', sub: '문 옆 낮은 자세 · 문 온도 확인 · 관창 준비 · 문 통제', aria: '연기 찬 3층 복도, 위틈으로 검은 연기가 새는 문 양옆에 대원 둘이 낮게 앉아 있다. 왼쪽 대원은 관창을 문 위쪽으로 겨누고, 오른쪽 대원은 열화상카메라로 문을 보며 손잡이를 조금만 당기고 문 고정 끈을 쥐고 있다.', smokeK: .6, heat: 0, glows: [[790, 750, 260, 20]], smoke: [[800, 90], [960, 120]] });
  SCENES.done = SC('done', { tag: '완진 · 새벽', sub: '재발화 점검 · 현장 보존 · 장비 정리', aria: '새벽, 3층 창이 그을린 건물에 흰 김만 조금 오르고, 대원들이 젖은 도로의 수관을 정리한다.', smokeK: .4, heat: 0, smoke: [[760, 375], [860, 372]], strobes: [[90, 540, 'r'], [1440, 545, 'b']] });
  SCENES.arrival = {
    src: '../../assets/wargame/plate-arrival.jpg', w: 1536, h: 864,
    flames: [ // [x, 아래 y, 폭, 높이, 세기] — 창에서 밖으로 나오는 불길
      [862, 420, 120, 120, .42], [912, 420, 70, 85, .36], [700, 418, 62, 70, .3], [1010, 420, 62, 58, .28]
    ],
    glows: [ // 안에서 비치는 창 불빛 [x, y, 폭, 높이]
      [520, 384, 150, 62], [650, 384, 120, 62], [790, 384, 150, 62], [1015, 384, 120, 62]
    ],
    smoke: [[870, 345], [720, 350], [1000, 352], [600, 360]], // 연기가 나오는 곳
    strobes: [[42, 523, 'r'], [272, 520, 'r'], [312, 527, 'b'], [118, 524, 'b']], // 펌프차 경광등
    road: [[90, 790, 'r'], [255, 800, 'b']] // 젖은 도로의 반사
  };
  SCENES.rescued = Object.assign({}, SCENES.arrival, { src: '../../assets/wargame/plate-arrival2.jpg' }); /* 4층 구조대상자 구조 뒤 */
  const SCN = (window.SCENE || q.get('s') || 'arrival').replace(/[^a-z]/g, '');
  const PLATE = Object.assign({ ai: true, wash: true, smokeK: 1, heat: 1, lamp: null, embers: 1, shake: false, screens: [], rain: null, roadSize: [330, 150] }, SCENES[SCN] || SCENES.arrival);
  if (PLATE.tag) { /* 장면별 왼쪽 위 표시 · 화면 읽기 문구 */
    const tg = document.getElementById('tag'); if (tg) tg.innerHTML = `<b>${PLATE.tag}</b><small>가상 현장 · 교육용 · ${PLATE.sub || ''}</small>`;
    if (PLATE.aria) cv.setAttribute('aria-label', PLATE.aria);
  }

  /* ---------- 렌더 타깃 · 후처리(빛 번짐) ---------- */
  const HF = THREE.HalfFloatType;
  const mkRT = (w, h, s, dep) => new THREE.WebGLRenderTarget(w, h, { type: HF, samples: s || 0, depthBuffer: !!dep });
  let W = 2, H = 2, rtMain = mkRT(2, 2, 0, false) /* 사진 · 평면뿐이라 MSAA · 깊이 버퍼 없이(메모리 절약) */, rtA = [], rtB = [];
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
  const VQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const brightMat = new THREE.ShaderMaterial({ vertexShader: VQ, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { t: { value: null }, thr: { value: .92 } },
    fragmentShader: 'uniform sampler2D t; uniform float thr; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); float k = clamp((l - thr) / (l + 1e-4), 0., 1.); gl_FragColor = vec4(c * k, 1.); }' });
  const blurMat = new THREE.ShaderMaterial({ vertexShader: VQ, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * .227;
        c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316;
        c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .070;
        gl_FragColor = vec4(c, 1.); }` });
  const compMat = new THREE.ShaderMaterial({ vertexShader: VQ, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tS: { value: null }, t0: { value: null }, t1: { value: null }, t2: { value: null }, str: { value: .55 }, vig: { value: .32 }, time: { value: 0 } },
    fragmentShader: `uniform sampler2D tS, t0, t1, t2; uniform float str, vig, time; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tS, vUv).rgb;
        c += str * (texture2D(t0, vUv).rgb * .55 + texture2D(t1, vUv).rgb * .75 + texture2D(t2, vUv).rgb * 1.0);
        vec2 v = vUv - .5; c *= 1. - vig * dot(v, v) * 2.2;            // 비네트
        c += (h(vUv * 931. + time) - .5) * .012;                       // 필름 입자
        vec3 hi = max(c - .82, 0.); c = min(c, .82) + hi / (1. + hi / .18);   // 사진(0~1)은 그대로 두고 밝은 부분만 부드럽게 눌러 줌
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });
  function pass(mat, target) { quad.material = mat; R.setRenderTarget(target); R.render(quadScene, quadCam); }

  /* ---------- 공용 셰이더 조각(노이즈) ---------- */
  const NOISE = `
    float hash3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;

  /* ---------- ① ② 배경 사진 + 사진 위 효과(사진 픽셀 좌표의 직교 카메라) ---------- */
  const P = new THREE.Scene();
  const pcam = new THREE.OrthographicCamera(0, PLATE.w, PLATE.h, 0, -10, 10); // 월드 y = 사진 높이 - 사진 y(위로). fit() 에서 맞춤
  const Y = y => PLATE.h - y;
  const plateTex = new THREE.TextureLoader().load(PLATE.src, () => { ready.plate = true; maybeStart(); }, undefined, () => { ready.plate = true; maybeStart(); });
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.w, PLATE.h), new THREE.MeshBasicMaterial({ map: plateTex, toneMapped: false, depthTest: false, depthWrite: false }));
  plate.position.set(PLATE.w / 2, PLATE.h / 2, -5); P.add(plate);
  // 사진은 이미 톤이 들어간 sRGB → 선형으로 바꿔 넣으면 톤매핑에서 어두워진다. 노출을 살짝 올려 원본에 가깝게 맞춘다.
  plate.material.color.setScalar(1.0);

  const addMat = (frag, uni, blend) => new THREE.ShaderMaterial({
    uniforms: Object.assign({ time: { value: 0 } }, uni || {}), transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: blend || THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: frag });
  const rect = (mat, x, y, w, h, ord) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, Y(y), 0); m.renderOrder = ord || 0; P.add(m); return m; };

  // 창 불빛(안쪽) — 깜박임
  PLATE.glows.forEach((g, i) => rect(addMat(`uniform float time, seed; varying vec2 vUv; ${NOISE}
    void main(){ vec2 p = vUv - .5; float m = smoothstep(.5, .2, abs(p.x)) * smoothstep(.5, .15, abs(p.y));
      float n = fbm(vec3(vUv * vec2(4., 2.) + seed, time * 1.6));
      float f = .35 + .65 * n + .25 * sin(time * 13. + seed * 5.);
      vec3 c = mix(vec3(1., .32, .05), vec3(1., .75, .3), n) * f * m * .42;
      gl_FragColor = vec4(c, 1.); }`, { seed: { value: i * 3.7 } }), g[0], g[1], g[2], g[3], 1));

  // 불길: 아래(창)에서 위로 흔들리며 타오름 — HDR 세기로 빛 번짐
  const flameFrag = `uniform float time, seed, inten; varying vec2 vUv; ${NOISE}
    void main(){ vec2 uv = vUv; // 위로 갈수록 1
      float t = time * 1.35;
      float n = fbm(vec3(uv.x * 3.2 + seed, uv.y * 2.3 - t * 1.9, seed + t * .25));
      float n2 = fbm(vec3(uv.x * 7. + seed * 2., uv.y * 5. - t * 3.1, seed));
      float w = 1. - pow(abs(uv.x - .5) * 2., 1.6);
      float n3 = vnoise(vec3(uv.x * 16. + seed, uv.y * 11. - t * 5.2, t * .7)); /* 잔 불꽃 혀 */
      float breathe = .9 + .12 * sin(t * 2.3 + seed) + .06 * sin(t * 7.1 + seed * 2.);
      float shape = (w * 1.1 - uv.y * 1.25 / breathe + (n - .5) * 1.5 + (n2 - .5) * .6 + (n3 - .5) * .32 - .05);
      float a = smoothstep(.0, .45, shape) * smoothstep(1., .55, uv.y + (n2 - .5) * .3);
      vec3 c = mix(vec3(.85, .12, .02), vec3(1., .5, .1), smoothstep(.02, .35, shape));
      c = mix(c, vec3(1., .9, .62), smoothstep(.32, .85, shape));
      c += vec3(.25, .35, 1.) * smoothstep(.12, .0, uv.y) * smoothstep(.2, .6, shape) * .25; /* 밑동의 푸른 기운 */
      gl_FragColor = vec4(c * a * inten * (1.6 + 1.4 * smoothstep(.3, .9, shape)), 1.); }`;
  /* 열기 아지랑이: 불길 위 사진을 노이즈로 살짝 흔들어 굴절 */
  if (!RM) PLATE.flames.forEach((f, i) => {
    const hx = f[0], hy = f[1] - f[3] - f[3] * .6, hw = f[2] * 1.4, hh = f[3] * 1.6;
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { time: { value: 0 }, map: { value: plateTex }, R: { value: new THREE.Vector4(hx - hw / 2, hy - hh / 2, hw, hh) }, S: { value: new THREE.Vector2(PLATE.w, PLATE.h) }, k: { value: f[4] } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float time, k; uniform sampler2D map; uniform vec4 R; uniform vec2 S; varying vec2 vUv; ${NOISE}
        void main(){ vec2 px = vec2(R.x + vUv.x * R.z, R.y + (1. - vUv.y) * R.w);
          float n = fbm(vec3(vUv * vec2(6., 4.) + vec2(0., -time * 1.6), time * .4)) - .5;
          float m = smoothstep(.5, .15, abs(vUv.x - .5)) * smoothstep(.0, .35, vUv.y) * smoothstep(1., .55, vUv.y);
          vec2 o = vec2(n * 5., n * 3.) * m * (.6 + k);
          vec3 c = texture2D(map, vec2((px.x + o.x) / S.x, 1. - (px.y + o.y) / S.y)).rgb;
          gl_FragColor = vec4(c, m * .9); }` });
    const r = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), m); r.position.set(hx, Y(hy), 0); r.renderOrder = 2; P.add(r);
  });
  PLATE.flames.forEach((f, i) => rect(addMat(flameFrag, { seed: { value: i * 11.3 + 1.7 }, inten: { value: f[4] } }), f[0], f[1] - f[3] / 2 + 6, f[2], f[3], 3));

  // 건물 앞면을 비추는 불빛(넓고 약하게 출렁임)
  if (PLATE.wash) rect(addMat(`uniform float time; varying vec2 vUv;
    void main(){ vec2 p = (vUv - vec2(.5, .55)) * vec2(1., 1.6); float m = exp(-dot(p, p) * 4.5);
      float f = .7 + .2 * sin(time * 7.) + .1 * sin(time * 17. + 1.);
      gl_FragColor = vec4(vec3(1., .42, .12) * m * f * .16, 1.); }`), 820, 420, 1100, 760, 0);

  // 연기 입자(인스턴스) — 뒤에서 앞으로 정렬하지 않아도 되도록 밀도는 낮고 어두운 일반 블렌딩
  const NS = MOBILE ? 80 : 170;
  const sg = new THREE.InstancedBufferGeometry(); sg.copy(new THREE.PlaneGeometry(1, 1)); sg.instanceCount = NS;
  const iP = new Float32Array(NS * 4), iQ = new Float32Array(NS * 4); // iP: x, y, size, alpha · iQ: rot, seed, heat, age
  sg.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4)); sg.setAttribute('iQ', new THREE.InstancedBufferAttribute(iQ, 4));
  const smokeMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `attribute vec4 iP; attribute vec4 iQ; varying vec2 vUv; varying vec4 vQ; varying float vA;
      void main(){ float c = cos(iQ.x), s = sin(iQ.x); vec2 q = mat2(c, -s, s, c) * position.xy * iP.z;
        vUv = uv; vQ = iQ; vA = iP.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(iP.xy + q, 0., 1.); }`,
    fragmentShader: `uniform float time; varying vec2 vUv; varying vec4 vQ; varying float vA; ${NOISE}
      void main(){ vec2 p = vUv - .5; float r = length(p) * 2.;
        float n = fbm(vec3(p * 2.4 + vQ.y, time * .12 + vQ.y));
        float n2 = fbm(vec3(p * 6.5 - vQ.y, time * .25 + vQ.y * 2.)); /* 가는 소용돌이 · 가장자리 */
        float d = smoothstep(1., .2, r + (n - .5) * .95 + (n2 - .5) * .35) * (.4 + .65 * n + .25 * (n2 - .5));
        float a = d * vA; if (a < .003) discard;
        vec3 col = mix(vec3(.012, .01, .009), vec3(.07, .062, .058), clamp(vQ.w * 1.2 + n * .35, 0., 1.));
        float under = clamp(.65 - vUv.y, 0., 1.);   // 아래쪽이 불빛을 받음
        col += vec3(1., .36, .08) * (vQ.z * (.9 * under + .15)) * (.6 + .6 * n);
        gl_FragColor = vec4(col, a); }` });
  const smoke = new THREE.Mesh(sg, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 4; P.add(smoke);
  const SP = [];
  const rnd = Math.random;
  function spawn(p, warm) {
    const s = PLATE.smoke[(rnd() * PLATE.smoke.length) | 0];
    const K = PLATE.smokeK; p.x = s[0] + (rnd() - .5) * 60 * K; p.y = s[1] + (rnd() - .5) * 14 * K; p.vx = (4 + rnd() * 10) * K; p.vy = -(16 + rnd() * 18) * K;
    p.life = 9 + rnd() * 7; p.age = warm ? rnd() : 0; p.s0 = (40 + rnd() * 50) * K; p.rot = rnd() * 6.28; p.vr = (rnd() - .5) * .25; p.seed = rnd() * 50;
  }
  for (let i = 0; i < NS; i++) { const p = {}; spawn(p, true); SP.push(p); }
  function stepSmoke(dt) {
    for (let i = 0; i < NS; i++) {
      const p = SP[i]; p.age += dt / p.life; if (p.age >= 1) spawn(p, false);
      const a = p.age, t = a * p.life;
      const K = PLATE.smokeK, x = p.x + p.vx * t + 9 * t * t * .5 * .35 * K + Math.sin(t * .7 + p.seed) * 10 * K; // 바람: 오른쪽으로 점점
      const y = p.y + p.vy * t - 1.6 * t * t * K;                                         // 뜨거워 위로 가속
      const size = p.s0 + a * 220 * K;
      const alpha = Math.min(1, a / .08) * (1 - a) * (1 - a) * .42;
      iP.set([x, PLATE.h - y, size, alpha], i * 4);
      iQ.set([p.rot + p.vr * t, p.seed, Math.max(0, 1 - a * 3.2) * PLATE.heat, a], i * 4);
    }
    sg.attributes.iP.needsUpdate = true; sg.attributes.iQ.needsUpdate = true;
  }

  // 불티(작은 점) — 불길에서 튀어 오름
  const NE = Math.round((MOBILE ? 60 : 120) * PLATE.embers), eP = new Float32Array(NE * 3), eA = new Float32Array(NE), EM = [];
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(eP, 3)); eg.setAttribute('a', new THREE.BufferAttribute(eA, 1));
  const emberMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { px: { value: 1 } },
    vertexShader: 'attribute float a; varying float vA; uniform float px; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (2. + 3. * a) * px; }',
    fragmentShader: 'varying float vA; void main(){ vec2 p = gl_PointCoord - .5; float d = smoothstep(.5, 0., length(p)); gl_FragColor = vec4(vec3(1., .55, .18) * d * vA * 3.5, 1.); }' });
  const embers = new THREE.Points(eg, emberMat); embers.frustumCulled = false; embers.renderOrder = 5; P.add(embers);
  function spawnE(e, warm) { const f = PLATE.flames[(rnd() * Math.min(3, PLATE.flames.length)) | 0]; e.x = f[0] + (rnd() - .5) * f[2] * .8; e.y = f[1] - rnd() * f[3] * .6; e.vx = 10 + rnd() * 25; e.vy = -(40 + rnd() * 70); e.life = 1.5 + rnd() * 2.5; e.age = warm ? rnd() : 0; e.s = rnd() * 9; }
  for (let i = 0; i < NE; i++) { const e = {}; spawnE(e, true); EM.push(e); }
  function stepEmbers(dt, T) {
    for (let i = 0; i < NE; i++) {
      const e = EM[i]; e.age += dt / e.life; if (e.age >= 1) spawnE(e, false);
      const t = e.age * e.life;
      eP[i * 3] = e.x + e.vx * t + Math.sin(T * 3 + e.s) * 6; eP[i * 3 + 1] = PLATE.h - (e.y + e.vy * t); eP[i * 3 + 2] = 0;
      eA[i] = (1 - e.age) * (.6 + .4 * Math.sin(T * 20 + e.s));
    }
    eg.attributes.position.needsUpdate = true; eg.attributes.a.needsUpdate = true;
  }

  // 경광등(빨강 · 파랑 번갈아) — 차량 등 + 젖은 도로 반사
  const strobeMat = (col, isRoad) => addMat(`uniform float time, ph; uniform vec3 col; varying vec2 vUv;
    void main(){ vec2 p = (vUv - .5) * ${isRoad ? 'vec2(1., 3.2)' : 'vec2(1.)'}; float m = exp(-dot(p, p) * ${isRoad ? '9.' : '18.'});
      float on = step(.5, fract(time * 1.6 + ph)) * (.75 + .25 * sin(time * 40.));
      gl_FragColor = vec4(col * m * on * ${isRoad ? '.9' : '3.2'}, 1.); }`, { ph: { value: 0 }, col: { value: new THREE.Color() } });
  const strobes = [];
  PLATE.strobes.forEach(s => { const m = strobeMat(0, false); m.uniforms.col.value.set(s[2] === 'r' ? 0xff1a1a : 0x2a5cff); m.uniforms.ph.value = s[2] === 'r' ? 0 : .5; strobes.push(rect(m, s[0], s[1], 120, 120, 6)); });
  PLATE.road.forEach(s => { const m = strobeMat(0, true); m.uniforms.col.value.set(s[2] === 'r' ? 0xff2020 : 0x2a5cff); m.uniforms.ph.value = s[2] === 'r' ? 0 : .5; strobes.push(rect(m, s[0], s[1], PLATE.roadSize[0], PLATE.roadSize[1], 2)); });
  /* 화면(태블릿 · 단말기) 깜박임 — 파랑 빛 */
  PLATE.screens.forEach((r, i) => rect(addMat(`uniform float time; varying vec2 vUv;
    void main(){ vec2 p = (vUv - .5) * 2.; float m = smoothstep(1., .3, max(abs(p.x), abs(p.y)));
      float f = .55 + .25 * sin(time * 2.3 + ${i}.0) + .2 * step(.97, fract(time * .4 + ${(i * .37).toFixed(2)}));
      gl_FragColor = vec4(vec3(.25, .65, 1.) * m * f * .55, 1.); }`), r[0], r[1], r[2], r[3], 5));
  /* 방수: 관창에서 나가는 물줄기(포물선) · 흩어지는 물방울 · 물안개 */
  (PLATE.water || []).forEach((w, wi) => {
    const [a, c, b] = [w.a, w.c, w.b], W2 = w.w || 10, pad = 60;
    const x0 = Math.min(a[0], b[0], c[0]) - pad, x1 = Math.max(a[0], b[0], c[0]) + pad, y0 = Math.min(a[1], b[1], c[1]) - pad, y1 = Math.max(a[1], b[1], c[1]) + pad;
    rect(addMat(`uniform float time; varying vec2 vUv; ${NOISE}
      const vec2 A = vec2(${a[0]}., ${a[1]}.), C = vec2(${c[0]}., ${c[1]}.), B = vec2(${b[0]}., ${b[1]}.);
      vec2 bz(float t){ return mix(mix(A, C, t), mix(C, B, t), t); }
      void main(){
        vec2 p = vec2(${x0}. + vUv.x * ${x1 - x0}., ${y1}. - vUv.y * ${y1 - y0}.);
        float best = 1e5, bt = 0.;
        for (int i = 0; i <= 24; i++) { float t = float(i) / 24.; float d = length(p - bz(t)); if (d < best) { best = d; bt = t; } }
        float wid = ${W2}. * (.35 + 1.6 * bt * bt);                       /* 멀수록 퍼짐 */
        float core = exp(-pow(best / (wid * .45), 2.));
        float drops = step(.72, vnoise(vec3(bt * 90. - time * 22., best * .35, ${wi}.))) * exp(-pow(best / wid, 2.));
        float mist = fbm(vec3(p * .02 + vec2(-time * .6, time * .2), time * .3)) * exp(-pow(best / (wid * 2.4), 2.)) * smoothstep(.3, 1., bt);
        float flick = .8 + .2 * vnoise(vec3(bt * 30. - time * 14., 0., ${wi}.));
        vec3 col = vec3(.78, .88, 1.) * (core * .55 * flick + drops * .7) + vec3(.55, .65, .8) * mist * .35;
        gl_FragColor = vec4(col, 1.); }`), (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 6);
    if (w.mist) { const [mx0, my0, mx1, my1] = w.mist; rect(addMat(`uniform float time; varying vec2 vUv; ${NOISE}
      void main(){ float n = fbm(vec3(vUv * vec2(5., 3.) + vec2(-time * .25, time * .5), time * .2));
        float m = smoothstep(.0, .25, vUv.x) * smoothstep(1., .7, vUv.x) * smoothstep(.0, .3, vUv.y) * smoothstep(1., .75, vUv.y);
        float rain = step(.86, vnoise(vec3(vUv.x * 160., vUv.y * 18. + time * 9., 3.))) * .5;
        gl_FragColor = vec4(vec3(.7, .8, .95) * (n * .22 + rain * .25) * m, 1.); }`), (mx0 + mx1) / 2, (my0 + my1) / 2, mx1 - mx0, my1 - my0, 5); }
  });
  /* 등 · 조명의 부드러운 빛(빛 번짐) */
  if (PLATE.lamp) rect(addMat(`uniform float time; varying vec2 vUv;
    void main(){ vec2 p = (vUv - .5) * 2.; float m = exp(-dot(p, p) * 3.5) * smoothstep(1., .55, length(p)); gl_FragColor = vec4(vec3(1., .86, .62) * m * (.5 + .03 * sin(time * 50.)), 1.); }`), PLATE.lamp[0], PLATE.lamp[1], PLATE.lamp[2], PLATE.lamp[3], 5);
  /* 달리는 연출(출동 중): 소실점에서 퍼지는 속도선 · 지나가는 가로등 · 다가오는 차선 · 현장 불빛 맥동. 앞유리 영역 안에만 */
  if (PLATE.drive) {
    const dv = PLATE.drive, MW = 384, MH = 216, mc = document.createElement('canvas'); mc.width = MW; mc.height = MH;
    const mg = mc.getContext('2d'), sx = MW / PLATE.w, sy = MH / PLATE.h;
    mg.fillStyle = '#000'; mg.fillRect(0, 0, MW, MH); mg.filter = 'blur(3px)'; mg.fillStyle = '#fff'; mg.beginPath();
    dv.win.forEach(([x, y], i) => i ? mg.lineTo(x * sx, y * sy) : mg.moveTo(x * sx, y * sy)); mg.closePath(); mg.fill();
    if (dv.helmet) { mg.fillStyle = '#000'; mg.beginPath(); mg.arc(dv.helmet[0] * sx, dv.helmet[1] * sy, dv.helmet[2] * sx, 0, 7); mg.fill(); }
    const maskTex = new THREE.CanvasTexture(mc);
    rect(addMat(`uniform float time; uniform sampler2D mask; varying vec2 vUv; ${NOISE}
      const vec2 VP = vec2(${dv.vp[0].toFixed(1)}, ${dv.vp[1].toFixed(1)});
      const vec2 SZ = vec2(${PLATE.w}.0, ${PLATE.h}.0);
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
      void main(){
        float m = texture2D(mask, vUv).r; if (m < .01) discard;
        vec2 p = vec2(vUv.x, 1. - vUv.y) * SZ, d = p - VP; float r = length(d), a = atan(d.y, d.x);
        vec3 col = vec3(0.);
        // 1) 속도선: 소실점에서 바깥으로 흐르는 가는 빛줄기(가장자리일수록 강함)
        float ang = (a + 3.1416) * 70.; float id = floor(ang), fr = fract(ang);
        float h = hash3(vec3(id, 3., 7.));
        float flow = fract(log(r + 1.) * 1.9 - time * (1.1 + h) + h * 9.);
        float streak = step(.8, h) * smoothstep(.5, .0, abs(fr - .5)) * smoothstep(.0, .25, flow) * smoothstep(1., .55, flow);
        col += vec3(.75, .85, 1.) * streak * smoothstep(140., 560., r) * .12 * (.4 + .6 * smoothstep(-.2, .6, d.y / max(r, 1.)));
        // 2) 지나가는 가로등: 양쪽 가로등 줄을 따라 커지며 다가와 뒤로 꼬리
        vec2 LP[4]; ${dv.lamps.map((q, i) => `LP[${i}] = vec2(${q[0].toFixed(1)}, ${q[1].toFixed(1)});`).join(' ')}
        for (int i = 0; i < 4; i++) for (int k = 0; k < 3; k++) {
          float u = fract(time * .32 + float(k) / 3. + float(i) * .17);
          float e = pow(u, 2.3); vec2 dir = LP[i] - VP; vec2 pos = VP + dir * e, tail = VP + dir * max(0., e - .06 - .1 * e);
          float w = 1.2 + 9. * e; float g = exp(-pow(seg(p, tail, pos) / w, 2.)) * smoothstep(0., .15, u) * smoothstep(1., .85, u);
          col += vec3(1., .72, .38) * g * (.45 + .9 * e);
        }
        // 3) 다가오는 차선: 젖은 노면 위 반사 점선(원근: 1/(1-t))
        vec2 LN[4]; ${dv.lanes.map((q, i) => `LN[${i}] = vec2(${q[0].toFixed(1)}, ${q[1].toFixed(1)});`).join(' ')}
        for (int i = 0; i < 4; i++) {
          vec2 ba = LN[i] - VP; float t = clamp(dot(d, ba) / dot(ba, ba), 0., 1.); float pd = length(d - ba * t);
          float w = .6 + 5. * t; float dash = step(.55, fract(.55 / (1.04 - t) - time * 2.2 + float(i) * .3));
          col += vec3(.85, .9, 1.) * exp(-pow(pd / w, 2.)) * dash * smoothstep(.04, .2, t) * .55;
        }
        // 4) 현장 불빛 맥동 · 아지랑이 빛(도로 끝)
        float fl = .55 + .25 * sin(time * 6.3) + .2 * fbm(vec3(time * 1.7, 0., 0.));
        col += vec3(1., .45, .12) * exp(-dot(d, d) / (2. * 55. * 55.)) * fl * .55;
        col += vec3(1., .3, .08) * exp(-pow(d.y + 10., 2.) / 900.) * exp(-pow(d.x / 260., 2.)) * .08 * fl; // 노면에 비친 불빛
        gl_FragColor = vec4(col * m, 1.);
      }`, { mask: { value: maskTex } }), PLATE.w / 2, PLATE.h / 2, PLATE.w, PLATE.h, 4);
  }
  /* 앞유리 빗방울: 칸마다 하나를 흩어 놓고, 일부만 천천히 흘러내리며 거리 불빛을 받아 반짝임 */
  if (PLATE.rain) {
    const [x0, y0, x1, y1] = PLATE.rain;
    rect(addMat(`uniform float time; varying vec2 vUv; ${NOISE}
      void main(){ vec2 uv = vUv * vec2(${((x1 - x0) / 26).toFixed(1)}, ${((y1 - y0) / 26).toFixed(1)});
        uv.x += hash3(vec3(floor(uv.y), 3., 3.)) * 7.;
        vec2 c = floor(uv), f = fract(uv); float h = hash3(vec3(c, 1.)), h2 = hash3(vec3(c, 7.)), h3 = hash3(vec3(c, 13.));
        float run = step(.9, h);
        float fall = fract(h3 - time * (.05 + .08 * h2));
        vec2 pos = vec2(.2 + .6 * h2, mix(.2 + .6 * h3, fall, run));
        vec2 d = f - pos; float r = .05 + .07 * h3;
        float drop = smoothstep(r, r * .3, length(d * vec2(1., .85))) * step(.62, h);
        float trail = run * smoothstep(.025, .0, abs(d.x)) * step(d.y, 0.) * smoothstep(-.6, 0., d.y) * .35;
        float glint = .45 + .55 * sin(time * 2.2 + h * 40.);
        vec3 col = mix(vec3(.7, .78, .95), vec3(1., .55, .45), h2) * (drop * (.18 + .25 * glint) + trail * .18);
        gl_FragColor = vec4(col, 1.); }`), (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 7);
  }

  /* ---------- ③ 47 AI 뒷모습(기존 47 AI 그림을 기준으로 만든 3D 렌더 그림, 투명 배경) ---------- */
  const AIW = 414, AIH = 900; // assets/wargame/47ai-back.webp 크기
  const aiTex = PLATE.ai ? new THREE.TextureLoader().load('../../assets/wargame/47ai-back.webp', () => kick()) : null;
  if (aiTex) { aiTex.colorSpace = THREE.SRGBColorSpace; aiTex.anisotropy = 4; }
  const aiGeo = new THREE.PlaneGeometry(1, 1); aiGeo.translate(0, .5, 0); // 원점 = 발
  const aiMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: aiTex }, time: { value: 0 }, fl: { value: 1 }, sc: { value: new THREE.Color(0xff2020) }, so: { value: 1 }, bc: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float fl, so, bc; uniform vec3 sc; varying vec2 vUv;
      void main(){ vec4 t = texture2D(map, vUv); if (t.a < .01) discard;
        vec3 lin = pow(t.rgb, vec3(2.2));                       // 텍스처는 이미 선형 — 한 번 더 제곱해 밤 장면 대비를 낮춤(눈으로 맞춘 값)
        vec3 c = lin * (.78 + .14 * fl);                         // 밤 장면 밝기 + 불빛 출렁임
        c += vec3(1., .4, .1) * lin * .25 * fl * smoothstep(.3, 1., vUv.y); // 앞(불)에서 오는 주황빛이 어깨 · 헬멧에
        c += sc * lin * so * .55 * smoothstep(.45, .0, vUv.x);  // 왼쪽 펌프차 경광등(빨강 · 파랑)
        float bk = smoothstep(.035, .0, length((vUv - vec2(.5, .975)) * vec2(1., 2.2)));
        c += vec3(1., .1, .06) * bk * bc * 6.;                   // 머리 위 경광등 깜박임(빛 번짐)
        gl_FragColor = vec4(c * t.a, t.a); }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const ai = new THREE.Mesh(aiGeo, aiMat); ai.renderOrder = 9; ai.visible = PLATE.ai; P.add(ai);
  const aiSh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vUv; void main(){ vec2 p = (vUv - .5) * 2.; gl_FragColor = vec4(0., 0., 0., .75 * exp(-dot(p, p) * 3.)); }' }));
  aiSh.renderOrder = 8; aiSh.visible = PLATE.ai; P.add(aiSh);

  /* ---------- 화면 맞춤(사진은 cover) ---------- */
  let px = 1, fitK = 1;
  function fit() {
    const sw = Math.max(1, innerWidth), shh = Math.max(1, innerHeight), asp = sw / shh, pa = PLATE.w / PLATE.h;
    let vw = PLATE.w, vh = PLATE.h; if (asp > pa) vh = PLATE.w / asp; else vw = PLATE.h * asp; // 사진에서 보이는 영역
    const cx = PLATE.w / 2, cy = PLATE.h / 2; // 가운데
    pcam.left = cx - vw / 2; pcam.right = cx + vw / 2; pcam.top = Y(cy - vh / 2); pcam.bottom = Y(cy + vh / 2);
    pcam.updateProjectionMatrix();
    fitK = vh / PLATE.h;
    // 47 AI: 보이는 화면 가운데 아래, 길 위에 선다(세로 화면은 조금 작게)
    const portrait = asp < .9, h = vh * (portrait ? .30 : .44), w = h * AIW / AIH;
    if (PLATE.ai) cv.setAttribute('aria-label', portrait ? '밤, 상가 건물 3층 창문에서 불길이 치솟고 검은 연기가 위로 피어오른다. 화면 가운데 아래에 47 AI가 등을 보이고 서서 화재 건물을 바라본다.' : ARIA);
    const footY = pcam.bottom + vh * (portrait ? .07 : .035);
    ai.position.set(cx, footY, 1); ai.scale.set(w, h, 1); ai.userData.h = h;
    aiSh.position.set(cx, footY + h * .005, .5); aiSh.scale.set(w * 1.25, h * .07, 1);
  }
  function resize() {
    const s = shown(); px = Math.max(.6, Math.min((devicePixelRatio || 1) * s, prMax));
    /* PC 큰 화면: 사진 해상도(약 1536x864)보다 크게 그려도 더 선명해지지 않고 GPU만 무거워진다 → 그리는 픽셀 수 상한 + 느리면 자동으로 낮춤 */
    if (!STILL) px = Math.max(.45, Math.min(px, Math.sqrt(PXBUDGET / Math.max(1, innerWidth * innerHeight))) * qScale);
    W = Math.max(2, Math.round(innerWidth * px)); H = Math.max(2, Math.round(innerHeight * px));
    R.setPixelRatio(1); R.setSize(W, H, false); cv.style.width = '100%'; cv.style.height = '100%';
    rtMain.setSize(W, H);
    const lv = [2, 4, 8]; [rtA, rtB].forEach(a => a.forEach(r => r.dispose())); rtA = []; rtB = [];
    lv.forEach(d => { rtA.push(mkRT(Math.max(2, W / d | 0), Math.max(2, H / d | 0))); rtB.push(mkRT(Math.max(2, W / d | 0), Math.max(2, H / d | 0))); });
    fit(); emberMat.uniforms.px.value = (H / (pcam.top - pcam.bottom)) * 1.1;
    kick();
  }

  /* ---------- 그리기 ---------- */
  const ready = { plate: false };
  let started = false;
  function maybeStart() { if (started || !ready.plate) return; started = true; resize(); if (STILL) { prewarm(); draw(T); veil.classList.add('off'); window.__ready = true; } else { prewarm(); veil.classList.add('off'); kick(); window.__ready = true; } toParent({ sim: 'ready' }); }
  function prewarm() { for (let i = 0; i < 200; i++) { stepSmoke(1 / 15); } stepEmbers(.01, 0); }
  let T = 3.2, last = performance.now(), running = false;
  const SPEED = RM ? .3 : 1;
  function animate(t, dt) {
    [P].forEach(s => s.traverse(o => { const u = o.material && o.material.uniforms; if (u && u.time) u.time.value = t; }));
    compMat.uniforms.time.value = t;
    stepSmoke(dt); stepEmbers(dt, t);
    const fl = .8 + .15 * Math.sin(t * 9) + .1 * Math.sin(t * 23 + 1.3);
    const on = (Math.floor(t * 1.6 * 2) % 2) === 0;
    aiMat.uniforms.fl.value = fl; aiMat.uniforms.sc.value.set(on ? 0xff2020 : 0x2a5cff); aiMat.uniforms.so.value = .75 + .25 * Math.sin(t * 40);
    aiMat.uniforms.bc.value = RM ? .6 : (Math.sin(t * 5) > 0 ? 1 : .1);
    // 숨쉬는 듯 아주 작은 움직임 · 카메라 천천히 밀기
    if (ai.userData.h) ai.scale.y = ai.userData.h * (1 + Math.sin(t * 1.3) * .003);
    const push = RM ? 0 : PLATE.drive ? (Math.sin(t * .09) * .5 + .5) : (Math.sin(t * .05) * .5 + .5);
    const k = 1 + push * (PLATE.drive ? PLATE.drive.push : .035) + (PLATE.shake ? .006 : 0); /* 흔들릴 때 가장자리가 드러나지 않게 살짝 확대 */
    const cxp = PLATE.drive ? PLATE.drive.vp[0] : (pcam.left + pcam.right) / 2, cyp = PLATE.drive ? Y(PLATE.drive.vp[1]) : (pcam.top + pcam.bottom) / 2; /* 달릴 때는 도로 끝(현장) 쪽으로 다가감 */
    const sh = PLATE.shake && !RM ? [Math.sin(t * 13.1) * .8 + Math.sin(t * 29.7) * .5, Math.sin(t * 17.3) * 1.1 + Math.sin(t * 41.9) * .4] : [0, 0]; /* 달리는 차의 잔떨림 */
    P.scale.set(k, k, 1); P.position.set(cxp * (1 - k) + sh[0], cyp * (1 - k) + sh[1], 0);
  }
  function draw(t) {
    // ① ② ③ 사진 + 효과 + 47 AI → 빛 번짐 합성
    R.setRenderTarget(rtMain); R.setClearColor(0x05070c, 1); R.clear(true, true, true);
    R.render(P, pcam);
    brightMat.uniforms.t.value = rtMain.texture; pass(brightMat, rtA[0]);
    for (let i = 0; i < 3; i++) {
      const src = i === 0 ? rtA[0] : rtA[i - 1];
      blurMat.uniforms.t.value = src.texture; blurMat.uniforms.d.value.set(1 / rtB[i].width, 0); pass(blurMat, rtB[i]);
      blurMat.uniforms.t.value = rtB[i].texture; blurMat.uniforms.d.value.set(0, 1 / rtA[i].height); pass(blurMat, rtA[i]);
    }
    compMat.uniforms.tS.value = rtMain.texture; compMat.uniforms.t0.value = rtA[0].texture; compMat.uniforms.t1.value = rtA[1].texture; compMat.uniforms.t2.value = rtA[2].texture;
    pass(compMat, null);
  }
  let slowT = 0, fastT = 0, slowSent = false;
  function frame(now) {
    if (!STILL && !document.hidden && now - last < FRAME_MIN - 2) { requestAnimationFrame(frame); return; } /* 프레임 상한 */
    const gap = now - last;
    const dt0 = Math.min(.05, gap / 1000), dt = dt0 * SPEED; last = now; T += dt;
    animate(T, dt); draw(T);
    /* 자동 화질: 2초 넘게 25fps 아래면 해상도를 15% 낮추고, 8초 넘게 여유가 있으면 조금 올린다 */
    if (gap < 200) {
      if (gap > 40) { slowT += gap; fastT = 0; } else if (gap < 28) { fastT += gap; slowT = Math.max(0, slowT - gap); }
      if (slowT > 2000 && qScale > .6) { qScale = Math.max(.6, qScale * .85); slowT = 0; resize(); }
      else if (slowT > 3000 && qScale <= .6 && !slowSent) { slowSent = true; toParent({ sim: 'slow' }); } /* 가장 낮춰도 느리면 부모에게 알림 → 정지 사진으로 바꿈 */
      else if (fastT > 8000 && qScale < 1) { qScale = Math.min(1, qScale * 1.1); fastT = 0; resize(); }
    }
    if (!STILL && !document.hidden) requestAnimationFrame(frame); else running = false;
  }
  function kick() { if (!started) return; if (STILL) { animate(T, 0); draw(T); return; } if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', kick);
  /* 교안 안: 교안이 iframe(1920)을 축소해 보여 주므로 부모 창 크기가 바뀌어도 여기엔 resize 가 오지 않음 → 보이는 크기를 가끔 다시 잼 */
  if (window.frameElement) { let lastS = shown(); setInterval(() => { const s = shown(); if (Math.abs(s - lastS) > .05) { lastS = s; resize(); } }, 1500); }

  /* 교안 안에 넣었을 때: 장 넘김 키는 교안으로 돌려줌(같은 사이트) · 누르면 교안 메뉴 깨우기 */
  addEventListener('pointerdown', e => { try { if (window.parent !== window) window.parent.dispatchEvent(new window.parent.PointerEvent('pointerdown', { pointerType: e.pointerType })); } catch (x) { } }, true);
  addEventListener('keydown', e => {
    const NAV = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageDown', 'PageUp', ' ', 'Home', 'End', 'Escape', 'Enter', 'b', 'B', '.', 'f', 'F', 'n', 'N', 'p', 'P', 'w', 'W'];
    if (e.ctrlKey || e.metaKey || e.altKey) return; // 단축키(Ctrl+P 등)는 넘기지 않음
    if (window.parent === window || !(NAV.includes(e.key) || /^[0-9]$/.test(e.key) || e.key === 'Backspace')) return;
    let pd; try { pd = window.parent.document; } catch (x) { return; }
    e.preventDefault(); window.parent.focus();
    pd.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, code: e.code, bubbles: true, cancelable: true }));
  });
  window.__real = { get T() { return T; } };
})();
