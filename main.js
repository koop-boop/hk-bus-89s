const SPOTS = [
  { name: '水泉澳多石街', lon: 114.19705, lat: 22.37352, h: 1.2, alt: 78 },
  { name: '圓洲角威院', lon: 114.20185, lat: 22.38065, h: 0.6, alt: 8 },
  { name: '黃泥頭小瀝源路', lon: 114.21495, lat: 22.38305, h: -0.5, alt: 32 },
  { name: '馬鞍山新港城', lon: 114.23235, lat: 22.42415, h: 0.4, alt: 9 },
  { name: '烏溪沙站', lon: 114.24355, lat: 22.42895, h: 1.0, alt: 10 },
  { name: '中環(全港測試)', lon: 114.15880, lat: 22.28360, h: 1.7, alt: 6 }
];

const setProg = (p, m) => {
  document.getElementById('lbar').style.width = p + '%';
  document.getElementById('lmsg').textContent = `${m} (${p}%)`;
};

const state = { lon: SPOTS[0].lon, lat: SPOTS[0].lat, alt: SPOTS[0].alt, h: SPOTS[0].h, spd: 0, cam: 0, snapUntil: 0 };
const inp = { gas: false, brk: false, left: false, right: false };

function bind(id, k) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); inp[k] = true; el.classList.add('on'); };
  const off = e => { e.preventDefault(); inp[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
}
bind('gas', 'gas'); bind('brk', 'brk'); bind('left', 'left'); bind('right', 'right');
const camNames = ['視角:追尾', '視角:司機', '視角:俯瞰'];
document.getElementById('cam').onclick = () => {
  state.cam = (state.cam + 1) % 3;
  document.getElementById('cam').textContent = camNames[state.cam];
};

(async () => {
  try {
    setProg(35, '初始化 3D 地球引擎');
    const viewer = new Cesium.Viewer('cesiumBox', {
      baseLayer: new Cesium.ImageryLayer(new Cesium.UrlTemplateImageryProvider({
        url: 'https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png'
      })),
      baseLayerPicker: false, geocoder: false, homeButton: false, infoBox: false,
      sceneModePicker: false, selectionIndicator: false, timeline: false,
      navigationHelpButton: false, animation: false, fullscreenButton: false
    });
    viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 1.4);
    viewer.scene.globe.depthTestAgainstTerrain = false;

    setProg(65, '串流地政總署全港 3D 實景樓宇');
    const tileset = await Cesium.Cesium3DTileset.fromUrl(
      'https://data.map.gov.hk/api/3d-data/3dtiles/f2/tileset.json?key=3967f8f365694e0798af3e7678509421',
      { maximumScreenSpaceError: 10, dynamicScreenSpaceError: true }
    );
    viewer.scene.primitives.add(tileset);

    const makePos = zOff => new Cesium.CallbackProperty(() => Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + zOff), false);
    const makeOri = () => new Cesium.CallbackProperty(() => Cesium.Transforms.headingPitchRollQuaternion(
      Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt), new Cesium.HeadingPitchRoll(state.h, 0, 0)
    ), false);

    const busParts = [
      viewer.entities.add({ position: makePos(1.1), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(2.55, 11.8, 1.9), material: Cesium.Color.fromCssColorString('#c8102e') } }),
      viewer.entities.add({ position: makePos(3.0), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(2.50, 11.6, 1.9), material: Cesium.Color.fromCssColorString('#d9b35f') } }),
      viewer.entities.add({ position: makePos(3.1), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(2.56, 10.6, 0.95), material: Cesium.Color.fromCssColorString('#0f172a') } }),
      viewer.entities.add({ position: makePos(4.15), orientation: makeOri(), box: { dimensions: new Cesium.Cartesian3(1.6, 3.2, 0.35), material: Cesium.Color.WHITE } })
    ];

    function jumpTo(s) {
      state.lon = s.lon; state.lat = s.lat; state.alt = s.alt; state.h = s.h; state.spd = 0;
      state.snapUntil = performance.now() + 3500;
      document.getElementById('st').textContent = s.name;
    }
    const jWrap = document.getElementById('jumps');
    SPOTS.forEach(s => {
      const b = document.createElement('button');
      b.className = 'jbtn'; b.textContent = s.name;
      b.onclick = () => jumpTo(s);
      jWrap.appendChild(b);
    });
    jumpTo(SPOTS[0]);

    setProg(100, '載入完成！');
    setTimeout(() => { document.getElementById('loading').style.display = 'none'; }, 350);

    let last = performance.now(), tick = 0;
    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (inp.gas) state.spd += 8.5 * dt;
      if (inp.brk) state.spd -= 15 * dt;
      if (!inp.gas && !inp.brk) state.spd *= Math.max(0, 1 - 1.4 * dt);
      state.spd = Math.max(-6, Math.min(24, state.spd));

      const st = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (Math.abs(state.spd) > 0.2) state.h += st * 0.85 * dt * Math.sign(state.spd) * Math.min(1, Math.abs(state.spd) / 4);

      const cosLat = Math.cos(state.lat * Math.PI / 180);
      state.lon += (Math.sin(state.h) * state.spd * dt) / (111320 * cosLat);
      state.lat += (Math.cos(state.h) * state.spd * dt) / 110540;

      const sample = viewer.scene.sampleHeight(Cesium.Cartographic.fromDegrees(state.lon, state.lat), busParts);
      if (Number.isFinite(sample) && sample > -5 && sample < 450) {
        if (now < state.snapUntil) state.alt = sample;
        else if (Math.abs(sample - state.alt) < 6) state.alt += (sample - state.alt) * 0.25;
      }

      const zAim = state.cam === 1 ? 2.6 : 2.8;
      const range = state.cam === 0 ? 22 : (state.cam === 1 ? 0.5 : 85);
      const pitch = state.cam === 0 ? -0.32 : (state.cam === 1 ? -0.05 : -0.72);
      const target = Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + zAim);
      viewer.camera.lookAt(target, new Cesium.HeadingPitchRange(state.h, pitch, range));

      if (++tick % 6 === 0) {
        document.getElementById('spd').textContent = Math.round(Math.abs(state.spd * 3.6));
        document.getElementById('alt').textContent = `真實海拔：${Math.round(state.alt)}m`;
      }
    }
    requestAnimationFrame(loop);
  } catch (e) {
    document.getElementById('lerr').textContent = '載入錯誤：' + (e.message || e);
  }
})();
