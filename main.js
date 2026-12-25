import * as THREE from 'three';
import { buildRealHKWorld, createKmbBus } from './busEngine.js?v=4';

const loadEl = document.getElementById('loading');
loadEl.innerHTML = `<div style="font-weight:800;font-size:18px;color:#ff9d00">KMB 89S 真實沙田 3D</div>
<div id="lmsg" style="font-size:13px;color:#cbd5e1">準備載入地圖數據...</div>
<div style="width:240px;height:10px;background:#1e293b;border-radius:99px;overflow:hidden;border:1px solid #334155">
<div id="lbar" style="width:12%;height:100%;background:linear-gradient(90deg,#c8102e,#ff9d00);transition:width .25s"></div></div>
<div id="lerr" style="color:#f87171;font-size:12px;max-width:85%;text-align:center"></div>`;
const setProg = (p, m) => { document.getElementById('lbar').style.width = p + '%'; document.getElementById('lmsg').textContent = `${m} (${p}%)`; };

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x93c5fd);
scene.fog = new THREE.FogExp2(0xbfdbfe, 0.0011);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 1400);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.getElementById('wrap').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x475569, 1.05));
const sun = new THREE.DirectionalLight(0xfff7ed, 1.25); sun.position.set(220, 320, 180); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshLambertMaterial({ color: 0x64748b }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);

const busObj = createKmbBus(scene);
const state = { x: 0, z: 0, h: 0, spd: 0, cam: 0 };
const inp = { gas: false, brk: false, left: false, right: false };
let mapData = null;

function bind(id, k) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); inp[k] = true; el.classList.add('on'); };
  const off = e => { e.preventDefault(); inp[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
}
bind('gas', 'gas'); bind('brk', 'brk'); bind('left', 'left'); bind('right', 'right');
document.getElementById('cam').onclick = () => { state.cam = (state.cam + 1) % 2; };

function spawnOnNearestRoad() {
  if (!mapData || !mapData.roads.length) return;
  let best = Infinity, sx = 0, sz = 0, sh = 0;
  for (const r of mapData.roads) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
      const d = x1 * x1 + z1 * z1;
      if (d < best) { best = d; sx = x1; sz = z1; sh = Math.atan2(x2 - x1, z2 - z1); }
    }
  }
  state.x = sx; state.z = sz; state.h = sh; state.spd = 0;
}
document.getElementById('rst').onclick = spawnOnNearestRoad;

const mm = document.getElementById('minimap').getContext('2d');
function drawMinimap() {
  if (!mapData) return;
  mm.fillStyle = '#0f172a'; mm.fillRect(0, 0, 160, 160);
  mm.save(); mm.translate(80, 80); mm.scale(0.28, 0.28);
  mm.strokeStyle = '#64748b'; mm.lineWidth = 5;
  for (const r of mapData.roads) {
    const p0 = r.pts[0];
    if (Math.hypot(p0[0] - state.x, p0[1] - state.z) > 450) continue;
    mm.beginPath();
    r.pts.forEach(([x, z], i) => i ? mm.lineTo(x - state.x, z - state.z) : mm.moveTo(x - state.x, z - state.z));
    mm.stroke();
  }
  mm.restore(); mm.save(); mm.translate(80, 80); mm.rotate(-state.h + Math.PI);
  mm.fillStyle = '#ef4444'; mm.beginPath(); mm.moveTo(0, -7); mm.lineTo(5, 6); mm.lineTo(-5, 6); mm.closePath(); mm.fill();
  mm.restore();
}

function updateHUD() {
  if (!mapData) return;
  let nearS = null, bestS = Infinity, nearR = '', bestR = Infinity;
  for (const s of mapData.stops) { const d = Math.hypot(s.x - state.x, s.z - state.z); if (d < bestS) { bestS = d; nearS = s; } }
  for (const r of mapData.roads) { if (!r.n) continue; const d = Math.hypot(r.pts[0][0] - state.x, r.pts[0][1] - state.z); if (d < bestR) { bestR = d; nearR = r.n; } }
  if (nearS) document.getElementById('st').textContent = `${nearS.n} (${Math.round(bestS)}m)`;
  document.getElementById('rd').textContent = nearR || '沙田區真實路網';
  document.getElementById('spd').textContent = Math.round(Math.abs(state.spd * 3.6));
}

new ResizeObserver(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }).observe(document.body);

let last = performance.now(), hudTick = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (inp.gas) state.spd += 9 * dt; if (inp.brk) state.spd -= 15 * dt;
  if (!inp.gas && !inp.brk) state.spd *= Math.max(0, 1 - 1.3 * dt);
  state.spd = THREE.MathUtils.clamp(state.spd, -6, 22);
  busObj.brkMat.color.setHex(inp.brk ? 0xff1111 : 0x550000);
  const st = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  if (Math.abs(state.spd) > 0.2) state.h += st * 0.95 * dt * Math.sign(state.spd) * Math.min(1, Math.abs(state.spd) / 4);
  state.x += Math.sin(state.h) * state.spd * dt; state.z += Math.cos(state.h) * state.spd * dt;
  busObj.group.position.set(state.x, 0, state.z);
  busObj.group.rotation.set(0, state.h, -st * Math.min(Math.abs(state.spd) / 22, 1) * 0.04);
  if (state.cam === 0) {
    camera.position.lerp(new THREE.Vector3(state.x - Math.sin(state.h) * 16, 7.5, state.z - Math.cos(state.h) * 16), 0.14);
    camera.lookAt(state.x + Math.sin(state.h) * 12, 2.5, state.z + Math.cos(state.h) * 12);
  } else {
    camera.position.set(state.x + Math.sin(state.h) * 5.2, 2.4, state.z + Math.cos(state.h) * 5.2);
    camera.lookAt(state.x + Math.sin(state.h) * 38, 1.9, state.z + Math.cos(state.h) * 38);
  }
  if (++hudTick % 6 === 0) { updateHUD(); drawMinimap(); }
  renderer.render(scene, camera);
}

(async () => {
  try {
    setProg(25, '下載真實沙田／水泉澳地圖');
    const r = await fetch('./world_89s.json?v=4');
    if (!r.ok) throw new Error('讀取 world_89s.json 失敗: HTTP ' + r.status);
    setProg(55, '解析路網與屋苑數據');
    const d = await r.json();
    setProg(80, `建立 ${d.buildings.length} 棟大廈與 ${d.roads.length} 條真實馬路`);
    await new Promise(res => setTimeout(res, 30));
    mapData = d;
    buildRealHKWorld(scene, d);
    spawnOnNearestRoad();
    setProg(100, '完成！');
    setTimeout(() => { loadEl.style.display = 'none'; }, 200);
    requestAnimationFrame(loop);
  } catch (e) {
    document.getElementById('lerr').textContent = '載入出錯：' + (e.message || e);
  }
})();
