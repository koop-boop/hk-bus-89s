import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* 常數                                                                */
/* ------------------------------------------------------------------ */

const DEFAULT_ROAD_WIDTH = 10;
const ROAD_EXTENSION = 14;      // 路線頭尾各延長的米數，避免車尾懸空
const PAVEMENT_WIDTH = 2.5;
const KERB_HEIGHT = 0.15;
const TERRAIN_DROP = 0.3;       // 地面比路面低的距離，避免地面穿過路面
const FALL_START = 60;          // 離路多遠開始變成山坡
const FALL_END = 110;
const HASH_CELL = 32;
const CITY_MIN = 12;
const CITY_MAX = 45;
const CHUNK_LENGTH = 500;       // 街景每 500 米一組，方便視錐剔除
const CITY_VIEW_DISTANCE = 1400;

/* ------------------------------------------------------------------ */
/* 共用工具                                                            */
/* ------------------------------------------------------------------ */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(value + maxDelta, target);
  return Math.max(value - maxDelta, target);
}

function finite(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// 固定種子亂數：每次載入街景都一樣
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toVector3(p) {
  if (Array.isArray(p)) {
    return p.length >= 3
      ? new THREE.Vector3(finite(p[0], 0), finite(p[1], 0), finite(p[2], 0))
      : new THREE.Vector3(finite(p[0], 0), 0, finite(p[1], 0));
  }
  return new THREE.Vector3(finite(p.x, 0), finite(p.y, 0), finite(p.z, 0));
}

// 讀取路點，並移除水平距離太近的重複點
function readRoadPoints(routeData) {
  const raw = routeData && Array.isArray(routeData.roadPoints) ? routeData.roadPoints : [];
  const points = [];
  for (const item of raw) {
    if (!item) continue;
    const p = toVector3(item);
    const last = points[points.length - 1];
    if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.5) continue;
    points.push(p);
  }
  if (points.length < 2) {
    throw new Error('busEngine: routeData.roadPoints 至少需要 2 個不同位置的路點');
  }
  return points;
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace !== undefined) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const CJK_FONT = '"Noto Sans HK","Noto Sans TC","Noto Sans CJK TC","PingFang HK","Microsoft JhengHei",sans-serif';

// 畫一行文字，過長時自動縮細
function drawFittedText(ctx, text, x, y, maxWidth, fontSize, weight) {
  let size = fontSize;
  do {
    ctx.font = `${weight} ${size}px ${CJK_FONT}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  } while (size > 10);
  ctx.fillText(text, x, y, maxWidth);
}

// 將多個幾何體合併成一個（帶頂點顏色），大幅減少 Draw Call
class GeometryBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.color = new THREE.Color();
  }

  add(geometry, colorHex, x = 0, y = 0, z = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const uv = g.attributes.uv;
    this.color.set(colorHex);
    for (let i = 0; i < pos.count; i++) {
      this.positions.push(pos.getX(i) + x, pos.getY(i) + y, pos.getZ(i) + z);
      this.normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      this.uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    if (g !== geometry) g.dispose();
    geometry.dispose();
    return this;
  }

  box(w, h, d, colorHex, x, y, z) {
    return this.add(new THREE.BoxGeometry(w, h, d), colorHex, x, y, z);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/* ------------------------------------------------------------------ */
/* 路線取樣與空間索引                                                   */
/* ------------------------------------------------------------------ */

// 將路點變成等距、平滑的中心線
function sampleRoad(points) {
  const first = points[0];
  const second = points[1];
  const last = points[points.length - 1];
  const beforeLast = points[points.length - 2];

  const startLen = Math.hypot(second.x - first.x, second.z - first.z);
  const endLen = Math.hypot(last.x - beforeLast.x, last.z - beforeLast.z);
  const head = new THREE.Vector3(
    first.x - ((second.x - first.x) / startLen) * ROAD_EXTENSION,
    first.y,
    first.z - ((second.z - first.z) / startLen) * ROAD_EXTENSION
  );
  const tail = new THREE.Vector3(
    last.x + ((last.x - beforeLast.x) / endLen) * ROAD_EXTENSION,
    last.y,
    last.z + ((last.z - beforeLast.z) / endLen) * ROAD_EXTENSION
  );
  const control = [head, ...points, tail];

  const curve = new THREE.CatmullRomCurve3(control, false, 'centripetal');
  const dense = [];
  const segments = control.length - 1;
  for (let i = 0; i < segments; i++) {
    const length = control[i].distanceTo(control[i + 1]);
    const divisions = clamp(Math.ceil(length / 1.5), 4, 400);
    for (let k = 0; k < divisions; k++) {
      dense.push(curve.getPoint((i + k / divisions) / segments, new THREE.Vector3()));
    }
  }
  dense.push(tail.clone());

  const cumulative = new Float64Array(dense.length);
  for (let i = 1; i < dense.length; i++) {
    cumulative[i] = cumulative[i - 1] +
      Math.hypot(dense[i].x - dense[i - 1].x, dense[i].z - dense[i - 1].z);
  }

  const total = cumulative[dense.length - 1];
  const count = Math.max(8, Math.ceil(total / Math.max(2.5, total / 5000)) + 1);
  const step = total / (count - 1);

  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const zs = new Float64Array(count);
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = i * step;
    while (j < dense.length - 2 && cumulative[j + 1] < s) j++;
    const span = cumulative[j + 1] - cumulative[j];
    const t = span > 1e-9 ? clamp((s - cumulative[j]) / span, 0, 1) : 0;
    xs[i] = dense[j].x + (dense[j + 1].x - dense[j].x) * t;
    ys[i] = dense[j].y + (dense[j + 1].y - dense[j].y) * t;
    zs[i] = dense[j].z + (dense[j + 1].z - dense[j].z) * t;
  }

  // 輕微平滑高度，令上落斜的坡度變化更自然
  const reach = Math.max(1, Math.round(8 / step));
  for (let pass = 0; pass < 2; pass++) {
    const source = ys.slice();
    for (let i = 0; i < count; i++) {
      const r = Math.min(reach, i, count - 1 - i);
      let sum = 0;
      for (let k = i - r; k <= i + r; k++) sum += source[k];
      ys[i] = sum / (r * 2 + 1);
    }
  }

  // 每個取樣點的單位切線（XZ 平面）；左方向量 = (tz, -tx)
  const tx = new Float64Array(count);
  const tz = new Float64Array(count);
  let minY = Infinity;
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(count - 1, i + 1);
    const dx = xs[b] - xs[a];
    const dz = zs[b] - zs[a];
    const len = Math.hypot(dx, dz) || 1;
    tx[i] = dx / len;
    tz[i] = dz / len;
    if (ys[i] < minY) minY = ys[i];
  }

  return { xs, ys, zs, tx, tz, count, step, total, minY };
}

function hashKey(cx, cz) {
  return (cx + 32768) * 65536 + (cz + 32768);
}

// 用網格雜湊快速搵最近路段；結果寫入同一個物件，避免每幀產生垃圾
function createRoadQuery(road) {
  const { xs, ys, zs, count } = road;
  const grid = new Map();
  for (let i = 0; i < count - 1; i++) {
    const x0 = Math.floor(Math.min(xs[i], xs[i + 1]) / HASH_CELL);
    const x1 = Math.floor(Math.max(xs[i], xs[i + 1]) / HASH_CELL);
    const z0 = Math.floor(Math.min(zs[i], zs[i + 1]) / HASH_CELL);
    const z1 = Math.floor(Math.max(zs[i], zs[i + 1]) / HASH_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = hashKey(cx, cz);
        const list = grid.get(key);
        if (list) list.push(i);
        else grid.set(key, [i]);
      }
    }
  }

  const result = { index: -1, t: 0, distance: Infinity, height: 0 };

  // hintY：可選，目前高度；天橋與橋下道路重疊時用來揀返同一層
  // skipCenter / skipRange：可選，略過某段附近的路段（用來搵另一條分支）
  return function query(x, z, hintY, skipCenter = -1, skipRange = 0) {
    const useHint = Number.isFinite(hintY);
    const cx = Math.floor(x / HASH_CELL);
    const cz = Math.floor(z / HASH_CELL);
    let best = Infinity;
    result.index = -1;
    result.distance = Infinity;

    for (let ring = 0; ring <= 5; ring++) {
      for (let gx = cx - ring; gx <= cx + ring; gx++) {
        const onSide = gx === cx - ring || gx === cx + ring;
        const stride = onSide || ring === 0 ? 1 : ring * 2;
        for (let gz = cz - ring; gz <= cz + ring; gz += stride) {
          const list = grid.get(hashKey(gx, gz));
          if (!list) continue;
          for (let n = 0; n < list.length; n++) {
            const i = list[n];
            if (skipCenter >= 0 && Math.abs(i - skipCenter) < skipRange) continue;
            const dx = xs[i + 1] - xs[i];
            const dz = zs[i + 1] - zs[i];
            const len2 = dx * dx + dz * dz;
            const t = len2 > 0
              ? clamp(((x - xs[i]) * dx + (z - zs[i]) * dz) / len2, 0, 1)
              : 0;
            const ex = xs[i] + dx * t - x;
            const ez = zs[i] + dz * t - z;
            const d2 = ex * ex + ez * ez;
            if (d2 >= best) continue;
            const h = ys[i] + (ys[i + 1] - ys[i]) * t;
            let score = d2;
            if (useHint) {
              const gap = Math.max(0, Math.abs(h - hintY) - 2);
              score += gap * gap * 4;
            }
            if (score < best) {
              best = score;
              result.index = i;
              result.t = t;
              result.distance = Math.sqrt(d2);
              result.height = h;
            }
          }
        }
      }
      if (Math.sqrt(best) <= ring * HASH_CELL) break;
    }
    return result;
  };
}

/* ------------------------------------------------------------------ */
/* 路面、行人路、地面                                                   */
/* ------------------------------------------------------------------ */

function createRoadTexture(roadWidth) {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = createRng(89);

  ctx.fillStyle = '#3b3d41';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const shade = 48 + Math.floor(rng() * 32);
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 3},0.55)`;
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  const px = size / roadWidth;
  ctx.fillStyle = '#f2f2ee';
  const edge = 0.18 * px;
  ctx.fillRect(0.25 * px, 0, edge, size);                 // 左路邊線
  ctx.fillRect(size - 0.25 * px - edge, 0, edge, size);   // 右路邊線
  const dash = 0.16 * px;
  ctx.fillRect(size / 2 - dash / 2, size * 0.28, dash, size * 0.44); // 中間虛線

  const texture = canvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function buildRoadMesh(road, halfWidth) {
  const { xs, ys, zs, tx, tz, count, step } = road;
  const positions = new Float32Array(count * 6);
  const uvs = new Float32Array(count * 4);
  const indices = new Uint32Array((count - 1) * 6);

  for (let i = 0; i < count; i++) {
    const lx = tz[i] * halfWidth;
    const lz = -tx[i] * halfWidth;
    positions.set([xs[i] + lx, ys[i], zs[i] + lz, xs[i] - lx, ys[i], zs[i] - lz], i * 6);
    const v = (i * step) / 9;
    uvs.set([0, v, 1, v], i * 4);
    if (i < count - 1) {
      const a = i * 2;
      indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ map: createRoadTexture(halfWidth * 2) })
  );
  mesh.name = 'Road';
  mesh.receiveShadow = true;
  return mesh;
}

function buildPavement(road, query, halfWidth) {
  const { xs, ys, zs, tx, tz, count } = road;
  const outer = halfWidth + PAVEMENT_WIDTH;
  const kerb = new THREE.Color(0x8d8f90);
  const top = new THREE.Color(0xa9a7a0);
  const wall = new THREE.Color(0x77756f);
  // 每條帶由左至右排列：[左偏移, 左高度, 右偏移, 右高度, 顏色]（偏移正數 = 左邊）
  const leftStrips = [
    [outer, -1.5, outer, KERB_HEIGHT, wall],
    [outer, KERB_HEIGHT, halfWidth, KERB_HEIGHT, top],
    [halfWidth, KERB_HEIGHT, halfWidth, -0.02, kerb]
  ];
  const rightStrips = [
    [-halfWidth, -0.02, -halfWidth, KERB_HEIGHT, kerb],
    [-halfWidth, KERB_HEIGHT, -outer, KERB_HEIGHT, top],
    [-outer, KERB_HEIGHT, -outer, -1.5, wall]
  ];

  const positions = [];
  const colors = [];
  const indices = [];

  const emitSide = (strips, sign) => {
    // 路線自己交叉或急彎內側時，略過會壓住另一段馬路的行人路
    const open = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const o = sign * (halfWidth + 1.5);
      open[i] = query(xs[i] + tz[i] * o, zs[i] - tx[i] * o, ys[i]).distance > halfWidth + 0.5 ? 1 : 0;
    }
    for (const [oa, ha, ob, hb, color] of strips) {
      const base = positions.length / 3;
      for (let i = 0; i < count; i++) {
        positions.push(
          xs[i] + tz[i] * oa, ys[i] + ha, zs[i] - tx[i] * oa,
          xs[i] + tz[i] * ob, ys[i] + hb, zs[i] - tx[i] * ob
        );
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
        if (i < count - 1 && open[i] && open[i + 1]) {
          const a = base + i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
  };
  emitSide(leftStrips, 1);
  emitSide(rightStrips, -1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'Pavement';
  mesh.receiveShadow = true;
  return mesh;
}

function createTerrainHeight(road, query, baseY) {
  const skipRange = Math.ceil(80 / road.step);
  return function terrainHeight(x, z) {
    const near = query(x, z);
    if (near.index < 0) return baseY - 1;
    const distance = near.distance;
    let height = near.height;
    // 附近有另一條較低的路（例如橋底）時，地面跟低嗰條
    const other = query(x, z, undefined, near.index, skipRange);
    if (other.index >= 0 && other.distance < 26 && other.height < height) height = other.height;
    height -= TERRAIN_DROP;
    const fall = smoothstep(FALL_START, FALL_END, distance);
    return height + (baseY - 1 - height) * fall;
  };
}

function buildTerrain(road, query, terrainHeight, baseY) {
  const { xs, zs, count, step, total } = road;
  const cell = Math.max(10, total / 1500);
  const radius = Math.ceil((FALL_END + 10) / cell);
  const nodes = new Map();
  const positions = [];
  const colors = [];
  const indices = [];
  const nearColor = new THREE.Color(0x98988c);
  const grassColor = new THREE.Color(0x6f9a58);
  const hillColor = new THREE.Color(0x4f7d45);
  const color = new THREE.Color();

  const stride = Math.max(1, Math.floor(cell / step));
  for (let i = 0; i < count; i += stride) {
    const cx = Math.round(xs[i] / cell);
    const cz = Math.round(zs[i] / cell);
    for (let gx = cx - radius; gx <= cx + radius; gx++) {
      for (let gz = cz - radius; gz <= cz + radius; gz++) {
        const dx = gx - cx;
        const dz = gz - cz;
        if (dx * dx + dz * dz > radius * radius) continue;
        const key = hashKey(gx, gz);
        if (nodes.has(key)) continue;
        nodes.set(key, { gx, gz, index: nodes.size });
      }
    }
  }

  for (const node of nodes.values()) {
    const x = node.gx * cell;
    const z = node.gz * cell;
    positions.push(x, terrainHeight(x, z), z);
    const distance = Math.min(query(x, z).distance, 1000);
    color.copy(nearColor).lerp(grassColor, smoothstep(10, 26, distance));
    color.lerp(hillColor, smoothstep(45, 90, distance));
    const shade = 0.94 + 0.12 * Math.abs(Math.sin(node.gx * 12.9898 + node.gz * 78.233));
    colors.push(color.r * shade, color.g * shade, color.b * shade);
  }

  for (const node of nodes.values()) {
    const b = nodes.get(hashKey(node.gx + 1, node.gz));
    const c = nodes.get(hashKey(node.gx, node.gz + 1));
    const d = nodes.get(hashKey(node.gx + 1, node.gz + 1));
    if (b && c && d) indices.push(node.index, c.index, b.index, b.index, c.index, d.index);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.name = 'Terrain';
  terrain.receiveShadow = true;

  // 遠景大地面，填滿地平線
  geometry.computeBoundingSphere();
  const sphere = geometry.boundingSphere;
  const planeGeometry = new THREE.CircleGeometry(sphere.radius + 3000, 48);
  planeGeometry.rotateX(-Math.PI / 2);
  const plane = new THREE.Mesh(planeGeometry, new THREE.MeshLambertMaterial({ color: 0x5f8a5a }));
  plane.name = 'FarGround';
  plane.position.set(sphere.center.x, baseY, sphere.center.z);

  return [terrain, plane];
}

/* ------------------------------------------------------------------ */
/* 巴士站                                                              */
/* ------------------------------------------------------------------ */

function getStopName(stop, index) {
  const name = stop.name ?? stop.nameTc ?? stop.name_tc ?? stop.nameZh ?? stop.title;
  if (name && typeof name === 'object') {
    return String(name.tc ?? name.zh ?? name.en ?? `巴士站 ${index + 1}`);
  }
  return name ? String(name) : `巴士站 ${index + 1}`;
}

// 計算巴士站在路線上的距離（米）
function getStopDistance(stop, index, stopCount, road, query, roadPoints) {
  const project = (p) => {
    const hit = query(p.x, p.z, Number.isFinite(p.y) ? p.y : undefined);
    if (hit.index >= 0) return (hit.index + hit.t) * road.step;
    // 離路太遠時，直接逐點比較
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < road.count; i++) {
      const d = (road.xs[i] - p.x) ** 2 + (road.zs[i] - p.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best * road.step;
  };

  const innerLength = road.total - ROAD_EXTENSION * 2;
  const position = stop.position ?? stop.pos;
  const pointIndex = stop.pointIndex ?? stop.roadPointIndex;
  let s;
  if (Number.isFinite(stop.x) && Number.isFinite(stop.z)) {
    s = project(stop);
  } else if (Array.isArray(stop)) {
    s = project(toVector3(stop));
  } else if (position) 
