import * as THREE from 'three';

function makeFacadeTex(base, winColor, stripe) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = stripe;
  for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 4);
  for (let y = 8; y < 256; y += 32) {
    for (let x = 8; x < 256; x += 24) {
      ctx.fillStyle = Math.random() > 0.2 ? winColor : '#fef3c7';
      ctx.fillRect(x, y, 14, 18);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, y + 18, 14, 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.06, 0.06); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeAsphaltTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d323b'; ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  ctx.fillStyle = '#e2e8f0'; ctx.fillRect(2, 0, 4, 128); ctx.fillRect(122, 0, 4, 128);
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(62, 16, 4, 48); ctx.fillRect(62, 84, 4, 32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function pushArr(dst, src) {
  for (let i = 0; i < src.length; i++) dst.push(src[i]);
}

export function buildRealHKWorld(scene, data) {
  const rPos = [], rUv = [];
  for (const r of (data.roads || [])) {
    const hw = (r.w || 7) / 2; let distAcc = 0;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const nx = -dz / len * hw, nz = dx / len * hw;
      const v0 = distAcc / 14, v1 = (distAcc + len) / 14; distAcc += len;
      rPos.push(x1 - nx, 0.06, z1 - nz, x1 + nx, 0.06, z1 + nz, x2 - nx, 0.06, z2 - nz);
      rPos.push(x1 + nx, 0.06, z1 + nz, x2 + nx, 0.06, z2 + nz, x2 - nx, 0.06, z2 - nz);
      rUv.push(0, v0, 1, v0, 0, v1, 1, v0, 1, v1, 0, v1);
    }
  }
  if (rPos.length) {
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    rGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(rGeo, new THREE.MeshLambertMaterial({ map: makeAsphaltTex(), side: THREE.DoubleSide })));
  }

  const buckets = [[[], [], []], [[], [], []], [[], [], []]];
  const mats = [
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#d6d3d1', '#334155', '#a8a29e'), roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#e5dfd3', '#1e3a5f', '#cbd5e1'), roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ map: makeFacadeTex('#f3e5d8', '#374151', '#d6ccc2'), roughness: 0.85 })
  ];
  (data.buildings || []).forEach((b, idx) => {
    if (!b.pts || b.pts.length < 4) return;
    try {
      const shape = new THREE.Shape();
      shape.moveTo(b.pts[0][0], -b.pts[0][1]);
      for (let i = 1; i < b.pts.length; i++) shape.lineTo(b.pts[i][0], -b.pts[i][1]);
      const g = new THREE.ExtrudeGeometry(shape, { depth: b.h || 24, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      const bk = buckets[idx % 3];
      pushArr(bk[0], g.attributes.position.array);
      pushArr(bk[1], g.attributes.normal.array);
      pushArr(bk[2], g.attributes.uv.array);
      g.dispose();
    } catch {}
  });
  buckets.forEach((bk, i) => {
    if (!bk[0].length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bk[0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(bk[1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(bk[2], 2));
    scene.add(new THREE.Mesh(g, mats[i]));
  });

  if (data.stops && data.stops.length) {
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 3.6, 8), new THREE.MeshLambertMaterial({ color: 0xc8102e }), data.stops.length);
    const d = new THREE.Object3D();
    data.stops.forEach((s, i) => { d.position.set(s.x, 1.8, s.z); d.updateMatrix(); poles.setMatrixAt(i, d.matrix); });
    scene.add(poles);
  }
}

export function createKmbBus(scene) {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.35, metalness: 0.15 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b35f, roughness: 0.4, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6 });
  const low = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.0, 11.9), red); low.position.y = 1.45; g.add(low);
  const up = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.9, 11.7), gold); up.position.y = 3.35; g.add(up);
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.05, 10.6), glass); w1.position.y = 3.45; g.add(w1);
  const w2 = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.9, 10.2), glass); w2.position.y = 1.78; g.add(w2);
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 3.2), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })); ac.position.set(0, 4.45, -1); g.add(ac);
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64;
  const sctx = sc.getContext('2d'); sctx.fillStyle = '#09090b'; sctx.fillRect(0, 0, 256, 64);
  sctx.fillStyle = '#ff9d00'; sctx.font = 'bold 34px sans-serif'; sctx.fillText('89S 烏溪沙站', 16, 44);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) }));
  sign.position.set(0, 2.55, 5.96); g.add(sign);
  const brkMat = new THREE.MeshBasicMaterial({ color: 0x550000 });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.1), brkMat); tail.position.set(0, 1.0, -5.96); g.add(tail);
  const wg = new THREE.CylinderGeometry(0.52, 0.52, 0.36, 12); wg.rotateZ(Math.PI / 2);
  const wm = new THREE.MeshLambertMaterial({ color: 0x111827 });
  [[-1.22, 3.8], [1.22, 3.8], [-1.22, -3.4], [1.22, -3.4], [-1.22, -4.6], [1.22, -4.6]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wg, wm); w.position.set(x, 0.52, z); g.add(w);
  });
  scene.add(g);
  return { group: g, brkMat };
}
