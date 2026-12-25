const SPOTS = [
  { name: '水泉澳多石街', lon: 114.19738, lat: 22.37328, h: 4.3, alt: 76 },
  { name: '圓洲角威院', lon: 114.20185, lat: 22.38065, h: 0.6, alt: 8 },
  { name: '黃泥頭小瀝源路', lon: 114.21435, lat: 22.38265, h: -0.6, alt: 28 },
  { name: '馬鞍山新港城', lon: 114.23235, lat: 22.42415, h: 0.4, alt: 9 },
  { name: '烏溪沙站', lon: 114.24355, lat: 22.42895, h: 1.0, alt: 10 },
  { name: '中環干諾道中', lon: 114.15880, lat: 22.28360, h: 1.7, alt: 6 }
];

// Driver-view windshield & interior mirror overlay (auto-shown in 司機視角)
const cabEl = document.createElement('div');
cabEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:12;display:none;';
cabEl.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
  <rect x="0" y="0" width="100" height="7" fill="rgba(10,14,20,0.82)"/>
  <polygon points="0,0 5,0 3,100 0,100" fill="#0f172a"/><polygon points="95,0 100,0 100,100 97,100" fill="#0f172a"/>
  <rect x="40" y="6.5" width="20" height="4.2" rx="1.5" fill="#1e293b" stroke="#475569" stroke-width="0.5"/>
  <path d="M0 84 Q50 79 100 84 L100 100 L0 100 Z" fill="rgba(15,23,42,0.92)"/>
</svg>`;
document.body.appendChild(cabEl);

const setProg = (p, m) => { document.getElementById('lbar').style.width = p + '%'; document.getElementById('lmsg').textContent = `${m} (${p}%)`; };
const state = { lon: SPOTS[0].lon, lat: SPOTS[0].lat, alt: SPOTS[0].alt, baseAlt: SPOTS[0].alt, h: SPOTS[0].h, spd: 0, cam: 0, snapUntil: 0, gear: 'D', park: false, d1: false, d2: false, steer: 0 };
const inp = { gas: false, brk: false, left: false, right: false };

function hold(id, k) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); inp[k] = true; el.classList.add('on'); };
  const off = e => { e.preventDefault(); inp[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
}
hold('gas', 'gas'); hold('brk', 'brk'); hold('left', 'left'); hold('right', 'right');

const wWrap = document.getElementById('wheelWrap'), wSvg = document.getElementById('wheel');
let wActive = false, wStartX = 0;
wWrap.addEventListener('pointerdown', e => { e.preventDefault(); wActive = true; wStartX = e.clientX; wWrap.setPointerCapture(e.pointerId); });
wWrap.addEventListener('pointermove', e => { if (!wActive) return; state.steer = Math.max(-1, Math.min(1, (e.clientX - wStartX) / 55)); });
const endW = () => { wActive = false; };
wWrap.addEventListener('pointerup', endW); wWrap.addEventListener('pointercancel', endW);

function setGear(g) { state.gear = g; document.getElementById('gearTxt').textContent = g; ['R', 'N', 'D'].forEach(k => document.getElementById('g' + k).classList.toggle('on', k === g)); }
['R', 'N', 'D'].forEach(k => document.getElementById('g' + k).onclick = () => setGear(k));
document.getElementById('pBtn').onclick = e => { state.park = !state.park; e.currentTarget.classList.toggle('p-on', state.park); document.getElementById('pLight').textContent = state.park ? '(P) 手掣' : ''; };
['d1', 'd2'].forEach(k => document.getElementById(k).onclick = e => { state[k] = !state[k]; e.currentTarget.classList.toggle('on', state[k]); });
document.getElementById('blL').onclick = e => { e.currentTarget.classList.toggle('blink'); document.getElementById('blR').classList.remove('blink'); };
document.getElementById('blR').onclick = e => { e.currentTarget.classList.toggle('blink'); document.getElementById('blL').classList.remove('blink'); };
document.getElementById('blH').onclick = e => e.currentTarget.classList.toggle('haz');
document.getElementById('horn').addEventListener('pointerdown', e => {
  e.preventDefault();
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(); [320, 405].forEach(f => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.25); }); } catch {}
});

document.getElementById('menuBtn').onclick = () => document.getElementById('drawer').classList.toggle('open');
let useWheel = true;
document.getElementById('modeBtn').onclick = () => { useWheel = !useWheel; wWrap.style.display = useWheel ? 'block' : 'none'; document.getElementById('btnSteer').style.display = useWheel ? 'none' : 'flex'; };
const camNames = ['視角:追尾', '視角:司機', '視角:俯瞰'];
let busParts = [];
document.getElementById('cam').onclick = () => {
  state.cam = (state.cam + 1) % 3;
  document.getElementById('cam').textContent = camNames[state.cam];
  cabEl.style.display = state.cam === 1 ? 'block' : 'none';
  busParts.forEach(p => { p.show = state.cam !== 1; });
};

(async () => {
  try {
    setProg(35, '啟動 3D 引擎');
    const viewer = new Cesium.Viewer('cesiumBox', {
      baseLayer: new Cesium.ImageryLayer(new Cesium.UrlTemplateImageryProvider({ url: 'https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png' })),
      baseLayerPicker: false, geocoder: false, homeButton: false, infoBox: false, sceneModePicker: false, selectionIndicator: false, timeline: false, navigationHelpButton: false, animation: false, fullscreenButton: false
    });
    viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 1.4);
    viewer.scene.globe.depthTestAgainstTerrain = false;

    setProg(65, '串流地政總署全港 3D 實景');
    const tileset = await Cesium.Cesium3DTileset.fromUrl('https://data.map.gov.hk/api/3d-data/3dtiles/f2/tileset.json?key=3967f8f365694e0798af3e7678509421', { maximumScreenSpaceError: 10, dynamicScreenSpaceError: true });
    viewer.scene.primitives.add(tileset);

    const makePos = z => new Cesium.CallbackProperty(() => Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + z), false);
    const makeOri = () => new Cesium.CallbackProperty(() => Cesium.Transforms.headingPitchRollQuaternion(Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt), new Cesium.HeadingPitchRoll(state.h, 0, 0)), false);
    busParts = [
      viewer.entities.add({ position: makePos(1.1), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(2.55, 11.8, 1.9), material: Cesium.Color.fromCssColorString('#c8102e') } }),
      viewer.entities.add({ position: makePos(3.0), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(2.50, 11.6, 1.9), material: Cesium.Color.fromCssColorString('#d9b35f') } }),
      viewer.entities.add({ position: makePos(3.1), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(2.56, 10.6, 0.95), material: Cesium.Color.fromCssColorString('#0f172a') } }),
      viewer.entities.add({ position: makePos(4.15), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(1.6, 3.2, 0.35), material: Cesium.Color.WHITE } })
    ];

    function jumpTo(s) {
      state.lon = s.lon; state.lat = s.lat; state.alt = s.alt; state.baseAlt = s.alt; state.h = s.h; state.spd = 0; state.snapUntil = performance.now() + 3000;
      document.getElementById('st').textContent = s.name; document.getElementById('drawer').classList.remove('open');
    }
    SPOTS.forEach(s => { const b = document.createElement('button'); b.className = 'jbtn'; b.textContent = s.name; b.onclick = () => jumpTo(s); document.getElementById('jumps').appendChild(b); });
    jumpTo(SPOTS[0]);
    setProg(100, '完成！'); setTimeout(() => { document.getElementById('loading').style.display = 'none'; }, 300);

    let last = performance.now(), tick = 0;
    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (!wActive) state.steer = useWheel ? state.steer * Math.max(0, 1 - 6 * dt) : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      wSvg.style.transform = `rotate(${state.steer * 135}deg)`;

      const locked = state.park || state.d1 || state.d2;
      if (locked || inp.brk) state.spd *= Math.max(0, 1 - 7 * dt);
      else if (inp.gas && state.gear === 'D') state.spd += 8.5 * dt;
      else if (inp.gas && state.gear === 'R') state.spd -= 5.5 * dt;
      else state.spd *= Math.max(0, 1 - 1.3 * dt);
      state.spd = Math.max(-7, Math.min(25, state.spd));

      if (Math.abs(state.spd) > 0.15) state.h += state.steer * 0.9 * dt * Math.sign(state.spd) * Math.min(1, Math.abs(state.spd) / 4);
      const cosLat = Math.cos(state.lat * Math.PI / 180);
      state.lon += (Math.sin(state.h) * state.spd * dt) / (111320 * cosLat);
      state.lat += (Math.cos(state.h) * state.spd * dt) / 110540;

      const smp = viewer.scene.sampleHeight(Cesium.Cartographic.fromDegrees(state.lon, state.lat), busParts);
      if (Number.isFinite(smp) && smp > -5 && smp < 450) {
        if (now < state.snapUntil && Math.abs(smp - state.baseAlt) < 22) state.alt = smp;
        else if (Math.abs(smp - state.alt) < 5) state.alt += (smp - state.alt) * 0.25;
      }

      if (state.cam === 1) {
        const fLon = state.lon + (Math.sin(state.h) * 5.6) / (111320 * cosLat);
        const fLat = state.lat + (Math.cos(state.h) * 5.6) / 110540;
        viewer.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(fLon, fLat, state.alt + 2.45), orientation: { heading: state.h, pitch: -0.07, roll: 0 } });
      } else {
        const range = state.cam === 0 ? 22 : 85, pitch = state.cam === 0 ? -0.32 : -0.72;
        viewer.camera.lookAt(Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + 2.8), new Cesium.HeadingPitchRange(state.h, pitch, range));
      }

      if (++tick % 3 === 0) {
        const kmh = Math.round(Math.abs(state.spd * 3.6));
        document.getElementById('spdNum').textContent = kmh;
        document.getElementById('spdNeedle').setAttribute('transform', `rotate(${-130 + Math.min(kmh, 100) * 2.6} 50 50)`);
        const rpm = Math.min(3000, 650 + (inp.gas ? 1400 : 0) + kmh * 22);
        document.getElementById('rpmNeedle').setAttribute('transform', `rotate(${-130 + (rpm / 3000) * 260} 50 50)`);
        document.getElementById('alt').textContent = `海拔 ${Math.round(state.alt)}m · ${locked ? '鎖定中(門/手掣)' : '可開行'}`;
      }
    }
    requestAnimationFrame(loop);
  } catch (e) { document.getElementById('lerr').textContent = '載入錯誤：' + (e.message || e); }
})();
