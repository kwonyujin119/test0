# 3D 차량 모델

## 펌프차(인천)

인천소방 펌프차 3D 모델(2026-12-15, 사용자 확정 이름 「펌프차(인천)」).

- 보기 화면: `fx/profile-truck/truck.html` (끌어서 돌리기 · 확대 · 정면/옆/뒤 · 경광등)
- 모듈: `fx/profile-truck/truck.js` — `PTTruck.build(THREE)` → `{ group, ladderPivot, update(time, dist, moving) }`. 앞 +Z, 바닥 y=0, 운전석(왼쪽) +X. Three.js r160(`sim/scene3d/vendor/three.min.js`).
- 만드는 법: GPT 4면 사진(「9.몰입형 훈련」 세션, GPT-6.3 Astra Light 이하)의 옆모습 윤곽을 그대로 뽑아낸 입체에 사진을 입힘. 바퀴 · 사이드미러 · LED 경광등 · 뒤 사다리(왼쪽에만) · 지붕 에어매트는 3D 부품.
- 표면 그림: `assets/profile-truck/skin_{left,right,front,rear}.webp` (배경 제거 + 실제 심벌 합성)
  - 앞문 흰 띠: 인천소방 원형 심벌(사이드미러 · 문 손잡이와 띄움)
  - 가운데 셔터 정중앙: 빨간 기울임 119
  - 앞 패널: 「인천 [새매] 소방」 큰 글씨
  - 뒤: 사다리는 왼쪽에만(오른쪽 그림 사다리는 지움)
  - **운전석 문 앞쪽 빨간 화살표는 붙이지 않는다(사용자 지시).**
- 원본 사진: 브랜치 `claude/profile-truck-gpt` 의 `assets/profile-truck/gpt/`
- 쓰는 곳: `1000. 강사 프로필 (출동 경로)` 교안(`fx/profile-truck/index.html`)
- 이전 코드 모델: `fx/profile-truck/truck3d.js`

### 내보낸 파일(XVR 등 다른 프로그램용, 2026-12-15)

- FBX(cm 단위): `downloads/pumper-incheon-fbx.zip` → https://kwonyujin119.github.io/test0/downloads/pumper-incheon-fbx.zip
- OBJ(m 단위): `downloads/pumper-incheon-obj.zip` → https://kwonyujin119.github.io/test0/downloads/pumper-incheon-obj.zip
- 만드는 법: 브라우저에서 `PTTruck.build` → GLTFExporter(모든 변환을 형태에 굽고, 거울 면은 삼각형 순서 뒤집기, 사진 재질의 발광은 빼기) → assimp 로 FBX · OBJ 변환. 내보낸 뒤 FBXLoader · OBJLoader 로 다시 열어 모양 · 크기를 확인함.
