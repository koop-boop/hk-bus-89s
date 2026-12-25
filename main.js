import * as THREE from 'three';
import { ROUTE_89S_DATA, getNextStopInfo } from './route89s.js';
import { buildRoadAndCity, DoubleDeckerBus } from './busEngine.js';

// 若你的 busEngine.js 車頭朝向為本地 -Z，將此值改為 -1 即可自動翻轉雙視角與香港右軚位置
const BUS_FORWARD_SIGN = 1;
const STOP_RANGE_METERS = 22;
const ARRIVAL_BANNER_METERS = 40;
const BOARDING_DURATION_SEC = 2.6;
const STOPPED_SPEED_KMH = 1.5;

// DOM 參照
const container = document.getElementById('game-container');
const ledStopZh = document.getElementById('led-stop-zh');
const ledStopEn = document.getElementById('led-stop-en');
const ledDistance = document.getElementById('led-distance');
const ledSpeed = document.getElementById('led-speed');
const dingdongBanner = document.getElementById('dingdong-banner');
const dingdongText = document.getElementById('dingdong-text');
const boardingToast = document.getElementById('boarding-toast');

const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnGas = document.getElementById('btn-gas');
const btnBrake = document.getElementById('btn-brake');
const btnDoor = document.getElementById('btn-door');
const doorLabel = document.getElementById('door-label');
const btnCamera = document.getElementById('btn-camera');
const btnReset = document.getElementById('btn-reset');

// 禁用右鍵選單與長按干擾
window.addEventListener('contextmenu', (e) => e.preventDefault());

// 1. 建立 Three.js 場景、日光天空與防發熱 WebGLRenderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x9fd3ef, 0.0022);

const camera = new THREE.PerspectiveCamera(
  60,
  Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
  0.2,
  1200
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(container.clientWidth, container.clientHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

// 日光照明與跟隨巴士的陰影光源
const hemiLight = new THREE.HemisphereLight(0xe6f4ff, 0x4c5a67, 0.85);
hemiLight.position.set(0, 120, 0);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 220;
const shadowBound = 55;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// 2. 載入 89S 道路、城市與雙層巴士引擎
const getRoadHeightAt = buildRoadAndCity(scene, ROUTE_89S_DATA);
const bus = new DoubleDeckerBus();
if (bus.group && !bus.group.parent) {
  scene.add(bus.group);
}
bus.resetToStart(ROUTE_89S_DATA);

// 3. ResizeObserver 自動適配 Fold 8 摺合／展開切換
function handleResize() {
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  camera.aspect = width / height;
  camera.fov = width > 600 ? 58 : 65;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
}

const resizeObserver = new ResizeObserver(() => {
  handleResize();
});
resizeObserver.observe(container);
window.addEventListener('orientationchange', handleResize);

// 4. Web Audio 合成「叮咚」到站提示音（無需外部音效檔）
let audioCtx = null;
function playDingDong() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const notes = [
      { freq: 880, start: 0, duration: 0.28 },
      { freq: 659.25, start: 0.24, duration: 0.42 }
    ];
    for (const note of notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration);
    }
  } catch {
    // 忽略瀏覽器未解鎖音效前的例外
  }
}

// 5. 多點觸控（Pointer Events）與鍵盤 WASD 操控
const touchPointers = {
  left: new Set(),
  right: new Set(),
  gas: new Set(),
  brake: new Set()
};

const keyState = {
  left: false,
  right: false,
  gas: false,
  brake: false
};

let doorsOpen = false;
let cameraMode = 'chase'; // 'chase' | 'driver'

function bindHoldButton(buttonEl, actionKey) {
  const pointerSet = touchPointers[actionKey];

  const onDown = (e) => {
    e.preventDefault();
    pointerSet.add(e.pointerId);
    buttonEl.classList.add('pressed');
    try {
      buttonEl.setPointerCapture(e.pointerId);
    } catch {
      // 略過不支援 capture 的情況
    }
  };

  const onRelease = (e) => {
    e.preventDefault();
    pointerSet.delete(e.pointerId);
    if (pointerSet.size === 0) {
      buttonEl.classList.remove('pressed');
    }
  };

  buttonEl.addEventListener('pointerdown', onDown, { passive: false });
  buttonEl.addEventListener('pointerup', onRelease, { passive: false });
  buttonEl.addEventListener('pointercancel', onRelease, { passive: false });
  buttonEl.addEventListener('lostpointercapture', onRelease, { passive: false });
}

bindHoldButton(btnLeft, 'left');
bindHoldButton(btnRight, 'right');
bindHoldButton(btnGas, 'gas');
bindHoldButton(btnBrake, 'brake');

function updateDoorUI() {
  btnDoor.classList.toggle('door-open', doorsOpen);
  doorLabel.textContent = doorsOpen ? '關門' : '開門';
}

function toggleDoors() {
  doorsOpen = !doorsOpen;
  updateDoorUI();
}

btnDoor.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  toggleDoors();
}, { passive: false });

function toggleCameraMode() {
  cameraMode = cameraMode === 'chase' ? 'driver' : 'chase';
  btnCamera.textContent = cameraMode === 'chase' ? '視角：追尾' : '視角：司機位';
  snapCameraToBus();
}

btnCamera.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  toggleCameraMode();
}, { passive: false });

// 路線與報站狀態
let currentStopIndex = 0;
let isBoarding = false;
let boardingTimer = 0;
let chimedStopIndex = -1;
let routeCompleted = false;

function resetBusGame() {
  bus.resetToStart(ROUTE_89S_DATA);
  currentStopIndex = 0;
  isBoarding = false;
  boardingTimer = 0;
  chimedStopIndex = -1;
  routeCompleted = false;
  doorsOpen = false;
  updateDoorUI();
  boardingToast.classList.remove('visible');
  dingdongBanner.classList.remove('visible');
  prevBusPos.copy(bus.group.position);
  snapCameraToBus();
}

btnReset.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  resetBusGame();
}, { passive: false });

// 鍵盤 WASD 支援
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keyState.gas = true;
  if (code === 'KeyS' || code === 'ArrowDown' || code === 'Space') keyState.brake = true;
  if (code === 'KeyA' || code === 'ArrowLeft') keyState.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') keyState.right = true;

  if (!e.repeat) {
    if (code === 'KeyE') toggleDoors();
    if (code === 'KeyC') toggleCameraMode();
    if (code === 'KeyR') resetBusGame();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keyState.gas = false;
  if (code === 'KeyS' || code === 'ArrowDown' || code === 'Space') keyState.brake = false;
  if (code === 'KeyA' || code === 'ArrowLeft') keyState.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') keyState.right = false;
});

function buildInputState() {
  const left = touchPointers.left.size > 0 || keyState.left;
  const right = touchPointers.right.size > 0 || keyState.right;
  const gas = touchPointers.gas.size > 0 || keyState.gas;
  const brake = touchPointers.brake.size > 0 || keyState.brake;

  // 乘客上落期間鎖定油門並保持煞車
  const effectiveGas = isBoarding ? false : gas;
  const effectiveBrake = isBoarding ? true : brake;
  const steerValue = (left ? 1 : 0) - (right ? 1 : 0);

  return {
    throttle: effectiveGas ? 1 : 0,
    brake: effectiveBrake ? 1 : 0,
    steer: steerValue,
    forward: effectiveGas,
    backward: effectiveBrake,
    left,
    right,
    doorsOpen
  };
}

// 6. 雙視角平滑跟隨系統（第三身追尾＋第一身香港右軚雙層巴士司機位）
const currentCamPos = new THREE.Vector3();
const currentLookAt = new THREE.Vector3();
const desiredCamPos = new THREE.Vector3();
const desiredLookAt = new THREE.Vector3();
const tempOffset = new THREE.Vector3();
const tempLookOffset = new THREE.Vector3();

function computeCameraTargets() {
  const busPos = bus.group.position;
  const busQuat = bus.group.quaternion;

  if (cameraMode === 'driver') {
    // 香港右軚雙層巴士司機位
    tempOffset.set(-0.78 * BUS_FORWARD_SIGN, 2.15, 4.65 * BUS_FORWARD_SIGN);
    tempLookOffset.set(-0.78 * BUS_FORWARD_SIGN, 1.95, 28.0 * BUS_FORWARD_SIGN);
  } else {
    // 第三身追尾視角
    tempOffset.set(0, 5.8, -13.5 * BUS_FORWARD_SIGN);
    tempLookOffset.set(0, 2.3, 6.5 * BUS_FORWARD_SIGN);
  }

  desiredCamPos.copy(tempOffset).applyQuaternion(busQuat).add(busPos);
  desiredLookAt.copy(tempLookOffset).applyQuaternion(busQuat).add(busPos);

  // 防止追尾鏡頭穿入路面
  if (cameraMode === 'chase' && typeof getRoadHeightAt === 'function') {
    const roadY = getRoadHeightAt(desiredCamPos.x, desiredCamPos.z);
    if (Number.isFinite(roadY) && desiredCamPos.y < roadY + 1.5) {
      desiredCamPos.y = roadY + 1.5;
    }
  }
}

function snapCameraToBus() {
  computeCameraTargets();
  currentCamPos.copy(desiredCamPos);
  currentLookAt.copy(desiredLookAt);
  camera.position.copy(currentCamPos);
  camera.lookAt(currentLookAt);
}

function updateCamera(dt) {
  computeCameraTargets();
  const posSmooth = cameraMode === 'driver' ? 22 : 6.5;
  const lookSmooth = cameraMode === 'driver' ? 26 : 9.0;

  const posAlpha = 1 - Math.exp(-posSmooth * dt);
  const lookAlpha = 1 - Math.exp(-lookSmooth * dt);

  currentCamPos.lerp(desiredCamPos, posAlpha);
  currentLookAt.lerp(desiredLookAt, lookAlpha);

  camera.position.copy(currentCamPos);
  camera.lookAt(currentLookAt);
}

// 7. 報站資訊解析與乘客上落邏輯
function getTotalStopsCount() {
  if (Array.isArray(ROUTE_89S_DATA?.stops)) {
    return ROUTE_89S_DATA.stops.length;
  }
  if (Array.isArray(ROUTE_89S_DATA)) {
    return ROUTE_89S_DATA.length;
  }
  return Infinity;
}

function normalizeStopInfo(raw) {
  if (!raw) {
    return {
      nameZh: '總站（已完成行程）',
      nameEn: 'TERMINUS - ROUTE COMPLETED',
      distance: 0,
      inRange: false,
      isFinished: true
    };
  }

  const stopObj = raw.stop || raw;
  const nameZh =
    raw.nameZh ??
    raw.nameTC ??
    raw.zh ??
    stopObj.nameZh ??
    stopObj.nameTC ??
    stopObj.zh ??
    stopObj.name ??
    '下一站';

  const nameEn =
    raw.nameEn ??
    raw.nameEN ??
    raw.en ??
    stopObj.nameEn ??
    stopObj.nameEN ??
    stopObj.en ??
    'NEXT STOP';

  const distance = Number.isFinite(raw.distance)
    ? raw.distance
    : Number.isFinite(raw.dist)
      ? raw.dist
      : 0;

  const inRange = Boolean(
    raw.inRange || raw.atStop || raw.arrived || distance <= STOP_RANGE_METERS
  );

  return {
    nameZh,
    nameEn,
    distance: Math.max(0, distance),
    inRange,
    isFinished: Boolean(raw.isFinished || raw.finished)
  };
}

function updateStopAndHUD(dt, speedKmh) {
  const pos = bus.group.position;
  const totalStops = getTotalStopsCount();

  if (currentStopIndex >= totalStops) {
    routeCompleted = true;
  }

  const rawStop = routeCompleted
    ? null
    : getNextStopInfo(pos.x, pos.z, currentStopIndex);
  const stopInfo = normalizeStopInfo(rawStop);

  // 更新頂部九巴 LED 報站條
  ledStopZh.textContent = stopInfo.nameZh;
  ledStopEn.textContent = stopInfo.nameEn;
  ledDistance.textContent = stopInfo.isFinished ? '0' : Math.round(stopInfo.distance).toString();
  ledSpeed.textContent = Math.round(speedKmh).toString();

  // 到站「叮咚」橫幅與音效觸發
  if (!stopInfo.isFinished && stopInfo.distance <= ARRIVAL_BANNER_METERS) {
    dingdongText.textContent = `即將到達：${stopInfo.nameZh}`;
    dingdongBanner.classList.add('visible');
    if (chimedStopIndex !== currentStopIndex) {
      chimedStopIndex = currentStopIndex;
      playDingDong();
    }
  } else {
    dingdongBanner.classList.remove('visible');
  }

  // 巴士停定、在車站範圍內且打開車門 -> 觸發乘客上落並自動跳往下一站
  if (
    !stopInfo.isFinished &&
    !isBoarding &&
    stopInfo.inRange &&
    doorsOpen &&
    speedKmh <= STOPPED_SPEED_KMH
  ) {
    isBoarding = true;
    boardingTimer = BOARDING_DURATION_SEC;
    boardingToast.textContent = `乘客上落中（${stopInfo.nameZh}）...`;
    boardingToast.classList.add('visible');
  }

  if (isBoarding) {
    boardingTimer -= dt;
    if (boardingTimer <= 0) {
      isBoarding = false;
      boardingToast.classList.remove('visible');
      currentStopIndex += 1;
      doorsOpen = false;
      updateDoorUI();
    }
  }
}

// 8. 主遊戲迴圈
const prevBusPos = new THREE.Vector3().copy(bus.group.position);
let smoothedSpeedKmh = 0;
let lastTime = performance.now();

snapCameraToBus();

function animate(now) {
  requestAnimationFrame(animate);

  // 限制單幀時間步長，防止手機摺疊切換或切出背景後物理爆衝
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (dt <= 0) return;

  const input = buildInputState();
  bus.update(input, dt, getRoadHeightAt);

  // 計算車速（優先讀取引擎公開數值，否則由實際位移推算）
  let instantSpeedKmh = 0;
  if (Number.isFinite(bus.speedKmh)) {
    instantSpeedKmh = Math.abs(bus.speedKmh);
  } else if (Number.isFinite(bus.speed)) {
    instantSpeedKmh = Math.abs(bus.speed) * 3.6;
  } else {
    const movedMeters = bus.group.position.distanceTo(prevBusPos);
    instantSpeedKmh = (movedMeters / dt) * 3.6;
  }
  prevBusPos.copy(bus.group.position);
  smoothedSpeedKmh += (instantSpeedKmh - smoothedSpeedKmh) * Math.min(1, dt * 10);

  // 讓日光陰影跟隨巴士移動
  sunLight.position.set(
    bus.group.position.x + 45,
    bus.group.position.y + 85,
    bus.group.position.z + 35
  );
  sunLight.target.position.copy(bus.group.position);
  sunLight.target.updateMatrixWorld();

  updateCamera(dt);
  updateStopAndHUD(dt, smoothedSpeedKmh);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
