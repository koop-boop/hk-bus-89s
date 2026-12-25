const SPOTS = [
  { name: '水泉澳多石街', lon: 114.19725, lat: 22.37355, h: 1.4, alt: 78 },
  { name: '圓洲角威院', lon: 114.20160, lat: 22.38020, h: 0.6, alt: 10 },
  { name: '黃泥頭總站', lon: 114.21620, lat: 22.38340, h: -0.4, alt: 35 },
  { name: '馬鞍山市中心', lon: 114.23140, lat: 22.42450, h: 0.3, alt: 12 },
  { name: '烏溪沙站', lon: 114.24370, lat: 22.42880, h: 1.0, alt: 12 }
];

const setProg = (p, m) => {
  document.getElementById('lbar').style.width = p + '%';
  document.getElementById('lmsg').textContent = `${m} (${p}%)`;
};

const state = { lon: SPOTS[0].lon, lat: SPOTS[0].lat, alt: SPOTS[0].alt, h: SPOTS[0].h, spd: 0, cam: 0 };
const inp = { gas: false, brk: false, left: false, right: false };

function bind(id, k) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); inp[k] = true; el.classList.add('on'); };
  const off = e => { e.preventDefault(); inp[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
}
bind('gas', 'gas'); bind('brk', 'brk'); bind('left', 'left'); bind('right', 'right');
document.getElementById('cam').onclick = () => { state.cam = (state.cam + 1) % 2; };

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

    const busLow = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + 1.1),
      box: { dimensions: new Cesium.Cartesian3(2.55, 11.8, 2.0), material: Cesium.Color.fromCssColorString('#c8102e') }
    });
    const busUp = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + 3.0),
      box: { dimensions: new Cesium.Cartesian3(2.50, 11.6, 1.9), material: Cesium.Color.fromCssColorString('#d9b35f') }
    });

    function jumpTo(s) {
      state.lon = s.lon; state.lat = s.lat; state.alt = s.alt; state.h = s.h; state.spd = 0;
      document.getElementById('st').textContent = s.name;
    }
    const jWrap = document.getElementById('jumps');
    SPOTS.forEach(s => {
      const b = document.createElement('button');
      b.className = 'jbtn'; b.textContent = s.name;
      b.onclick = () => jumpTo(s);
      jWrap.appendChild(b);
    });

    setProg(100, '載入完成！正在清晰化周邊實景...');
    setTimeout(() => { document.getElementById('loading').style.display = 'none'; }, 400);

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

      const sample = viewer.scene.sampleHeight(Cesium.Cartographic.fromDegrees(state.lon, state.lat), [busLow, busUp]);
      if (Number.isFinite(sample) && sample > -5 && sample < 450) {
        if (Math.abs(sample - state.alt) < 25 || state.spd === 0) state.alt += (sample - state.alt) * 0.22;
      }

      const posLow = Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + 1.2);
      const posUp = Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + 3.1);
      const ori = Cesium.Transforms.headingPitchRollQuaternion(posLow, new Cesium.HeadingPitchRoll(state.h, 0, 0));
      busLow.position = posLow; busLow.orientation = ori;
      busUp.position = posUp; busUp.orientation = ori;

      const camTarget = Cesium.Cartesian3.fromDegrees(state.lon, state.lat, state.alt + (state.cam === 0 ? 3.2 : 2.8));
      const range = state.cam === 0 ? 22 : 0.8;
      const pitch = state.cam === 0 ? -0.26 : -0.06;
      viewer.camera.lookAt(camTarget, new Cesium.HeadingPitchRange(state.h, pitch, range));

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
