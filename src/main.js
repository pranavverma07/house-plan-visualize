import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { S, H, EXT, INT, X, Z, toPx, WALLS, ROOMS, SHAFTS, FOOTPRINT, PX_PER_FT } from './plan.js';
import * as F from './furniture.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const isTouch = matchMedia('(pointer: coarse)').matches;

// ======================================================================= renderer
const app = $('#app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
app.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.className = 'labels';
app.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.05, 300);
camera.position.set(9, 15, 15);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0.3, 0.6, 0);
controls.maxPolarAngle = 1.48;
controls.minDistance = 2.5;
controls.maxDistance = 45;
controls.screenSpacePanning = true;

// ======================================================================= materials
const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), H + 0.02);
const clipCache = new Map();
const CLIP = (m) => {
  if (!clipCache.has(m)) { const c = m.clone(); c.clippingPlanes = [clipPlane]; c.clipShadows = true; clipCache.set(m, c); }
  return clipCache.get(m);
};

const floorTile = T.tileSet({ n: 2, base: [239, 235, 227], vary: 4, grout: [205, 198, 187], gw: 3, veins: 12, veinAlpha: 0.06, seed: 3, rough: [55, 220] });
const bathTile = T.tileSet({ size: 512, n: 2, base: [152, 143, 132], vary: 10, grout: [120, 113, 104], gw: 3, veins: 0, speck: 2600, seed: 8, rough: [175, 235] });
const wallTile = T.tileSet({ size: 512, n: 2, base: [226, 222, 216], vary: 6, grout: [190, 186, 180], gw: 3, veins: 6, veinAlpha: 0.05, seed: 12, rough: [40, 210] });
const splashTile = T.tileSet({ size: 512, n: 4, base: [244, 243, 239], vary: 4, grout: [200, 198, 192], gw: 3, veins: 0, seed: 14, rough: [30, 200] });
const marbleT = T.tileSet({ size: 1024, n: 1, base: [240, 238, 234], vary: 0, grout: [240, 238, 234], gw: 0, veins: 40, veinAlpha: 0.14, veinCol: [120, 120, 125], seed: 19 });
const fab = T.fabric({});
const fabFine = T.fabric({ seed: 13, contrast: 10 });

const M = {
  paint: std(0xf4f1ec, 0.92),
  cap: std(0x2f3237, 0.85),
  slab: std(0xd8d3cb, 0.95),
  slabEdge: std(0xc9c3b9, 0.95),
  shaft: std(0x45484d, 1),
  floor: std(0xffffff, 1, 0, { map: floorTile.map, normalMap: floorTile.normalMap, roughnessMap: floorTile.roughnessMap, normalScale: new THREE.Vector2(0.6, 0.6) }),
  bathFloor: std(0xffffff, 1, 0, { map: bathTile.map, normalMap: bathTile.normalMap, roughnessMap: bathTile.roughnessMap }),
  bathWall: std(0xffffff, 1, 0, { map: wallTile.map, normalMap: wallTile.normalMap, roughnessMap: wallTile.roughnessMap, normalScale: new THREE.Vector2(0.5, 0.5) }),
  splash: std(0xffffff, 1, 0, { map: splashTile.map, normalMap: splashTile.normalMap, roughnessMap: splashTile.roughnessMap, normalScale: new THREE.Vector2(0.5, 0.5) }),
  deck: std(0xffffff, 0.75, 0, { map: T.deck() }),
  skirting: std(0x8b8378, 0.6),
  accentSage: std(0x93a08a, 0.95),
  accentBlue: std(0x8ea3b4, 0.95),
  accentClay: std(0xc4a38a, 0.95),
  oak: std(0xffffff, 0.62, 0, { map: T.wood({ base: [196, 160, 120], dark: [140, 104, 70], seed: 5 }) }),
  walnut: std(0xffffff, 0.55, 0, { map: T.wood({ base: [122, 84, 56], dark: [70, 44, 28], seed: 6 }) }),
  walnutDark: std(0x3a2a20, 0.7),
  teak: std(0xffffff, 0.45, 0, { map: T.wood({ base: [128, 78, 40], dark: [72, 40, 18], seed: 7, lines: 140 }) }),
  doorLam: std(0xffffff, 0.6, 0, { map: T.wood({ base: [214, 192, 164], dark: [176, 150, 120], seed: 8 }) }),
  doorBath: std(0xe9e6e0, 0.55),
  frameWood: std(0xffffff, 0.55, 0, { map: T.wood({ base: [110, 72, 44], dark: [70, 44, 26], seed: 9 }) }),
  granite: std(0xffffff, 0.22, 0, { map: T.granite({}) }),
  marble: std(0xffffff, 0.2, 0, { map: marbleT.map }),
  cabinet: std(0x47554f, 0.55),
  cabinetUpper: std(0xefece6, 0.45),
  sheet: std(0xf5f3ef, 0.95, 0, { map: fabFine }),
  linen: std(0xd9d0c1, 0.95, 0, { map: fabFine }),
  sofa: std(0x8d8f80, 0.95, 0, { map: fab }),
  chairFab: std(0x3b3532, 0.9, 0, { map: fab }),
  headboard: std(0xb9ab98, 0.95, 0, { map: fab }),
  headboardBlue: std(0x5f7488, 0.95, 0, { map: fab }),
  headboardGreen: std(0x6f7c62, 0.95, 0, { map: fab }),
  mustard: std(0xc79a3e, 0.95, 0, { map: fab }),
  terracotta: std(0xb46a49, 0.95, 0, { map: fab }),
  teal: std(0x2f6670, 0.95, 0, { map: fab }),
  cream: std(0xeae3d6, 0.95, 0, { map: fab }),
  navy: std(0x34405a, 0.95, 0, { map: fab }),
  rug: std(0xffffff, 1, 0, { map: T.rug() }),
  mattressPrint: std(0xffffff, 0.95, 0, { map: T.print() }),
  jaali: std(0xffffff, 0.6, 0, { map: T.jaali(), alphaTest: 0.5, side: THREE.DoubleSide }),
  rangoli: std(0xffffff, 0.9, 0, { map: T.rangoli(), transparent: true, alphaTest: 0.05 }),
  redCloth: std(0xa3201c, 0.9, 0, { map: fab }),
  marigold: std(0xf2a312, 0.8),
  marigoldRed: std(0xe0611a, 0.8),
  coconut: std(0x6b4a2b, 0.9),
  flame: std(0xffb347, 0.5, 0, { emissive: 0xff9a2e, emissiveIntensity: 3 }),
  metalDark: std(0x26282b, 0.45, 0.6),
  metalLight: std(0xb9bcbf, 0.35, 0.8),
  alu: std(0x3b3e42, 0.45, 0.55),
  brass: std(0xb8925a, 0.3, 0.9),
  chrome: std(0xe8eaec, 0.08, 1),
  steel: std(0xc5c8cb, 0.3, 0.85),
  steelDark: std(0x7d8185, 0.35, 0.85),
  ceramic: std(0xf7f7f5, 0.12),
  ceramicDS: std(0xf7f7f5, 0.12, 0, { side: THREE.DoubleSide }),
  ceramicDark: std(0x3b4a4a, 0.3),
  blackGlass: std(0x0c0d0f, 0.08, 0.2),
  tvBody: std(0x111214, 0.4, 0.3),
  screen: (() => { const t = T.screenTex(); return std(0x000000, 0.12, 0, { emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6 }); })(),
  mirror: std(0xf4f6f8, 0.03, 1, { envMapIntensity: 2.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xd9ebf0, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide }),
  shade: std(0xf1e8d8, 0.9, 0, { side: THREE.DoubleSide, emissive: 0xffc98a, emissiveIntensity: 0 }),
  pendant: std(0x23262a, 0.4, 0.5),
  bulb: std(0xfff1d6, 0.5, 0, { emissive: 0xffd9a0, emissiveIntensity: 0.4 }),
  potWhite: std(0xe8e5df, 0.6),
  potClay: std(0xa45d3c, 0.85),
  potDark: std(0x34373a, 0.6),
  soil: std(0x3a2b20, 1),
  stem: std(0x4f6b35, 0.8),
  leaf: std(0x3f6b34, 0.6, 0, { side: THREE.DoubleSide }),
  leaf2: std(0x5a8a3f, 0.6, 0, { side: THREE.DoubleSide }),
  fruitA: std(0xd98c2b, 0.5),
  fruitB: std(0x9fb83a, 0.5),
  frame: std(0x1d1e20, 0.5),
  shadowLine: std(0x1a1a1a, 1),
  towel: std(0xd7cbb8, 1, 0, { map: fab }),
  wicker: std(0x9a7650, 0.9, 0, { map: fab }),
  ceiling: std(0xfbfaf8, 0.95),
};
M.glass.castShadow = false;
F.initFurniture(M, CLIP);

// ======================================================================= groups
const world = new THREE.Group(); scene.add(world);
const wallGroup = new THREE.Group(); world.add(wallGroup);
const openingGroup = new THREE.Group(); world.add(openingGroup);
const floorGroup = new THREE.Group(); world.add(floorGroup);
const finishGroup = new THREE.Group(); world.add(finishGroup);
const furniture = new THREE.Group(); world.add(furniture);
const ceilingGroup = new THREE.Group(); world.add(ceilingGroup);
const labelGroup = new THREE.Group(); world.add(labelGroup);
const helperGroup = new THREE.Group(); world.add(helperGroup);
const colliders = [];

// ======================================================================= walls
function wallPieces(w, extend = true) {
  const isH = w.o === 'h';
  const U = isH ? X : Z;
  const e = extend ? w.t / 2 : 0;
  const u0 = U(w.a) - e, u1 = U(w.b) + e;
  const ops = (w.open || []).map((o) => ({ a: U(o.a), b: U(o.b), y0: o.sill, y1: o.head })).sort((p, q) => p.a - q.a);
  const out = [];
  let cur = u0;
  for (const o of ops) {
    if (o.a > cur) out.push([cur, o.a, 0, H]);
    if (o.y0 > 0) out.push([o.a, o.b, 0, o.y0]);
    if (o.y1 < H) out.push([o.a, o.b, o.y1, H]);
    cur = o.b;
  }
  if (u1 > cur) out.push([cur, u1, 0, H]);
  return out;
}

const wallMats = [M.paint, M.paint, M.cap, M.paint, M.paint, M.paint];
function buildWalls(cut) {
  for (const c of [...wallGroup.children]) { c.geometry.dispose(); wallGroup.remove(c); }
  for (const w of WALLS) {
    const isH = w.o === 'h';
    const c = isH ? Z(w.c) : X(w.c);
    for (const [ua, ub, y0, y1raw] of wallPieces(w)) {
      const y1 = Math.min(y1raw, cut);
      if (y1 - y0 < 0.005) continue;
      const len = ub - ua, h = y1 - y0;
      const g = isH ? new THREE.BoxGeometry(len, h, w.t) : new THREE.BoxGeometry(w.t, h, len);
      const m = new THREE.Mesh(g, wallMats);
      m.position.set(isH ? (ua + ub) / 2 : c, y0 + h / 2, isH ? c : (ua + ub) / 2);
      m.castShadow = m.receiveShadow = true;
      wallGroup.add(m);
    }
  }
}
// colliders from full-height pieces (anything below knee height blocks)
for (const w of WALLS) {
  const isH = w.o === 'h';
  const c = isH ? Z(w.c) : X(w.c);
  for (const [ua, ub, y0] of wallPieces(w)) {
    if (y0 > 0.5) continue;
    colliders.push(isH ? { x0: ua, x1: ub, z0: c - w.t / 2, z1: c + w.t / 2 } : { x0: c - w.t / 2, x1: c + w.t / 2, z0: ua, z1: ub });
  }
}

// ======================================================================= doors & windows
function openingFrame(w, o) {
  // local frame: x along wall from opening start, z across wall (thickness), y up
  const isH = w.o === 'h';
  const g = new THREE.Group();
  if (isH) g.position.set(X(o.a), 0, Z(w.c));
  else { g.position.set(X(w.c), 0, Z(o.a)); g.rotation.y = -Math.PI / 2; }
  openingGroup.add(g);
  return { g, len: (o.b - o.a) * S, t: w.t, toLocal: (s) => (isH ? s : -s) };
}

function addDoor(w, o) {
  const { g, len, t, toLocal } = openingFrame(w, o);
  const ls = toLocal(o.swing);
  const main = o.kind === 'main';
  const fm = CLIP(main ? M.frameWood : o.kind === 'bath' ? M.doorBath : M.frameWood);
  const fw = 0.055, head = o.head;
  F.B(g, fw, head, t + 0.03, fm, fw / 2, 0, 0);
  F.B(g, fw, head, t + 0.03, fm, len - fw / 2, 0, 0);
  F.B(g, len, fw, t + 0.03, fm, len / 2, head - fw, 0);
  const lw = len - fw * 2 - 0.01, lh = head - fw - 0.012;
  const atStart = o.hinge === 'a';
  const pivot = new THREE.Group();
  pivot.position.set(atStart ? fw + 0.005 : len - fw - 0.005, 0.006, ls * (t / 2 - 0.025));
  pivot.rotation.y = (atStart ? -ls : ls) * o.ang;
  g.add(pivot);
  const dir = atStart ? 1 : -1;
  const lm = CLIP(main ? M.teak : o.kind === 'bath' ? M.doorBath : M.doorLam);
  const leaf = F.B(pivot, lw, lh, 0.04, lm, dir * lw / 2, 0, -ls * 0.0, 0.004);
  if (main) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) F.B(pivot, lw - 0.2, 0.012, 0.008, CLIP(M.brass), dir * lw / 2, 0.45 + i * 0.4, s * 0.022);
    }
  } else {
    for (const s of [-1, 1]) F.B(pivot, lw - 0.08, 0.004, 0.004, CLIP(M.shadowLine), dir * lw / 2, 1.0, s * 0.021);
  }
  for (const s of [-1, 1]) {
    F.B(pivot, 0.14, 0.018, 0.018, CLIP(main ? M.brass : M.metalLight), dir * (lw - 0.1), 1.0, s * 0.04, 0.006);
    F.B(pivot, 0.04, 0.04, 0.02, CLIP(main ? M.brass : M.metalLight), dir * (lw - 0.06), 1.0, s * 0.028, 0.008);
  }
  if (main) F.B(g, len + 0.12, 0.012, t + 0.06, M.granite, len / 2, 0, 0);
}

function sash(g, x, w, y, h, z, depth = 0.035) {
  const fm = CLIP(M.alu);
  F.B(g, 0.04, h, depth, fm, x + 0.02, y, z);
  F.B(g, 0.04, h, depth, fm, x + w - 0.02, y, z);
  F.B(g, w, 0.04, depth, fm, x + w / 2, y, z);
  F.B(g, w, 0.04, depth, fm, x + w / 2, y + h - 0.04, z);
  const gl = F.B(g, w - 0.06, h - 0.06, 0.006, CLIP(M.glass), x + w / 2, y + 0.03, z);
  gl.castShadow = false;
}

const curtainSpots = [];
function addWindow(w, o) {
  const { g, len, t, toLocal } = openingFrame(w, o);
  const fm = CLIP(M.alu);
  const s = o.sill, hd = o.head, h = hd - s;
  // outer frame
  F.B(g, 0.05, h, 0.09, fm, 0.025, s, 0);
  F.B(g, 0.05, h, 0.09, fm, len - 0.025, s, 0);
  F.B(g, len, 0.05, 0.09, fm, len / 2, s, 0);
  F.B(g, len, 0.05, 0.09, fm, len / 2, hd - 0.05, 0);
  const iw = len - 0.1, ih = h - 0.1;
  if (o.type === 'window') {
    const sw = iw / 2 + 0.02;
    sash(g, 0.05, sw, s + 0.05, ih, -0.022);
    sash(g, 0.05 + iw - sw, sw, s + 0.05, ih, 0.022);
    F.B(g, len + 0.12, 0.03, t + 0.1, M.granite, len / 2, s - 0.03, 0);
  } else if (o.type === 'vent') {
    for (let i = 0; i < 4; i++) {
      const sl = F.B(g, iw, 0.004, ih / 4 + 0.03, CLIP(M.glass), len / 2, s + 0.05 + (i + 0.5) * (ih / 4), 0);
      sl.rotation.x = 0.8; sl.castShadow = false;
    }
  } else if (o.type === 'grill') {
    const n = Math.round(ih / 0.1);
    for (let i = 0; i < n; i++) {
      const sl = F.B(g, iw, 0.006, 0.07, fm, len / 2, s + 0.05 + (i + 0.5) * (ih / n), 0);
      sl.rotation.x = 0.6;
    }
    F.B(g, len + 0.08, 0.03, t + 0.08, M.granite, len / 2, s - 0.03, 0);
  } else if (o.type === 'slider') {
    const n = 4, sw = iw / n + 0.03;
    for (let i = 0; i < n; i++) {
      const x = 0.05 + i * (iw - sw) / (n - 1);
      const open = i === 2 ? -0.55 : 0; // one panel slid open
      sash(g, x + open, sw, s + 0.02, ih + 0.03, (i % 2 ? 1 : -1) * 0.022, 0.045);
    }
    F.B(g, len, 0.02, t + 0.02, fm, len / 2, 0, 0);
  }
  if (o.curtain) curtainSpots.push({ g, len, t, ls: toLocal(o.curtain), o });
}

for (const w of WALLS) for (const o of (w.open || [])) (o.type === 'door' ? addDoor : addWindow)(w, o);

// curtains
function curtainPanel(w, h, folds) {
  const geo = new THREE.PlaneGeometry(w, h, Math.round(folds * 8), 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin((x / w) * folds * Math.PI * 2) * 0.035);
  }
  geo.computeVertexNormals();
  return geo;
}
for (const c of curtainSpots) {
  const { g, len, t, ls, o } = c;
  const top = Math.min(H - 0.12, o.head + 0.25), z = ls * (t / 2 + 0.1);
  const pw = 0.5;
  const mat = CLIP(M.linen.clone()); mat.side = THREE.DoubleSide;
  const geo = curtainPanel(pw, top - 0.02, 6);
  for (const [x0] of [[-o.cl], [len + o.cr - pw]]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x0 + pw / 2, (top - 0.02) / 2 + 0.01, z);
    m.castShadow = true;
    g.add(m);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len + o.cl + o.cr + 0.1, 10), CLIP(M.brass));
  rod.rotation.z = Math.PI / 2;
  rod.position.set((len + o.cr - o.cl) / 2, top + 0.01, z);
  g.add(rod);
}

// balcony glass railing
function railing(x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const g = new THREE.Group();
  g.position.set(x0, 0, z0);
  g.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  const n = Math.max(1, Math.round(len / 1.2));
  for (let i = 0; i < n; i++) {
    const pw = len / n - 0.02;
    const gl = F.B(g, pw, 0.95, 0.012, CLIP(M.glass), (i + 0.5) * (len / n), 0.06, 0);
    gl.castShadow = false;
    F.B(g, 0.05, 0.1, 0.05, CLIP(M.steel), i * (len / n) + 0.03, 0, 0);
  }
  F.B(g, len + 0.05, 0.05, 0.07, CLIP(M.steel), len / 2, 1.02, 0, 0.02);
  F.B(g, len + 0.05, 0.06, 0.06, CLIP(M.slabEdge), len / 2, 0, 0);
  openingGroup.add(g);
  const pad = 0.05;
  colliders.push({ x0: Math.min(x0, x1) - pad, x1: Math.max(x0, x1) + pad, z0: Math.min(z0, z1) - pad, z1: Math.max(z0, z1) + pad });
}
railing(X(944), Z(405), X(997), Z(405));
railing(X(997), Z(405), X(997), Z(688));
railing(X(944), Z(688), X(997), Z(688));

// ======================================================================= floors, slab, shafts
function floorQuad(x0, z0, x1, z1, mat, tile, y = 0.001) {
  const g = new THREE.BufferGeometry();
  const pos = [x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0];
  const uv = [x0 / tile, -z0 / tile, x0 / tile, -z1 / tile, x1 / tile, -z1 / tile, x1 / tile, -z0 / tile];
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
const floorMatFor = { tile: [M.floor, 1.2], bath: [M.bathFloor, 0.6], deck: [M.deck, 0.9] };
for (const r of ROOMS) {
  const [m, tile] = floorMatFor[r.floor];
  r.mat = m.clone();
  const rects = [r.r, ...(r.extra || [])];
  const geos = rects.map(([a, b, c, d]) => floorQuad(X(a), Z(b), X(c), Z(d), r.mat, tile, r.wet ? 0.0008 : 0.001));
  const mesh = new THREE.Mesh(mergeGeometries(geos), r.mat);
  mesh.receiveShadow = true;
  mesh.userData.room = r;
  r.mesh = mesh;
  floorGroup.add(mesh);
  const [a, b, c, d] = r.r;
  r.cx = X((a + c) / 2); r.cz = Z((b + d) / 2);
  r.w = (c - a) * S; r.d = (d - b) * S;
  r.area = r.ft[0] * r.ft[1];
}
for (const [a, b, c, d] of SHAFTS) {
  const m = new THREE.Mesh(floorQuad(X(a), Z(b), X(c), Z(d), M.shaft, 1, 0.002), M.shaft);
  m.receiveShadow = true; floorGroup.add(m);
}
const SLAB_T = 0.3;
for (const [a, b, c, d] of FOOTPRINT) {
  const pad = EXT / 2 + 0.06;
  const x0 = X(a) - pad, x1 = X(c) + pad, z0 = Z(b) - pad, z1 = Z(d) + pad;
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, SLAB_T, z1 - z0), M.slab);
  m.position.set((x0 + x1) / 2, -SLAB_T / 2 - 0.0005, (z0 + z1) / 2);
  m.receiveShadow = true; m.castShadow = true;
  world.add(m);
}

// ground
const groundMat = std(0xe4e1da, 1, 0, { transparent: true, alphaMap: T.radialAlpha(), depthWrite: false });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), groundMat);
ground.rotation.x = -Math.PI / 2; ground.position.y = -SLAB_T - 0.002; ground.receiveShadow = true;
scene.add(ground);
const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.18 }));
shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = -SLAB_T; shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

// ======================================================================= wall finishes (tiles, accents, skirting)
const finishGeos = new Map();
function quad(p, n, uv) {
  // p: 4 corners [x,y,z]; ensure winding matches normal n
  const a = new THREE.Vector3(...p[0]), b = new THREE.Vector3(...p[1]), c = new THREE.Vector3(...p[2]);
  const cr = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  const idx = cr.dot(new THREE.Vector3(...n)) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n, ...n], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  g.setIndex(idx);
  return g;
}
function addFinish(mat, geo) { if (!finishGeos.has(mat)) finishGeos.set(mat, []); finishGeos.get(mat).push(geo); }

// covers the room-facing side of every wall on one side of room rect r
function finish(r, side, y0, y1, mat, { tile = 0.6, tileV = 0.6, off = 0.004, range = null } = {}) {
  const [rx0, ry0, rx1, ry1] = r;
  const isH = side === 'N' || side === 'S';
  const line = side === 'N' ? ry0 : side === 'S' ? ry1 : side === 'W' ? rx0 : rx1;
  const lo = isH ? rx0 : ry0, hi = isH ? rx1 : ry1;
  const sgn = side === 'N' || side === 'W' ? 1 : -1; // normal direction into room
  for (const w of WALLS) {
    if (w.shaft || (w.o === 'h') !== isH || Math.abs(w.c - line) > 4) continue;
    let a = Math.max(w.a, lo), b = Math.min(w.b, hi);
    if (range) { a = Math.max(a, range[0]); b = Math.min(b, range[1]); }
    if (b - a < 2) continue;
    // trim the ends by the half thickness of perpendicular walls
    const half = (p) => {
      let best = 0;
      for (const v of WALLS) if (!v.shaft && (v.o === 'h') !== isH && Math.abs(v.c - p) < 4) {
        const lo2 = Math.min(v.a, v.b) - 4, hi2 = Math.max(v.a, v.b) + 4;
        if (line >= lo2 && line <= hi2) best = Math.max(best, v.t / 2);
      }
      return best;
    };
    const U = isH ? X : Z;
    const ua = U(a) + (Math.abs(a - lo) < 3 ? half(lo) : 0);
    const ub = U(b) - (Math.abs(b - hi) < 3 ? half(hi) : 0);
    const face = (isH ? Z(w.c) : X(w.c)) + sgn * (w.t / 2 + off);
    const n = isH ? [0, 0, sgn] : [sgn, 0, 0];
    const pieces = [];
    const ops = (w.open || []).map((o) => ({ a: U(o.a), b: U(o.b), y0: o.sill, y1: o.head })).filter((o) => o.b > ua && o.a < ub).sort((p, q) => p.a - q.a);
    let cur = ua;
    for (const o of ops) {
      if (o.a > cur) pieces.push([cur, o.a, y0, y1]);
      pieces.push([Math.max(o.a, cur), Math.min(o.b, ub), y0, Math.min(y1, o.y0)]);
      pieces.push([Math.max(o.a, cur), Math.min(o.b, ub), Math.max(y0, o.y1), y1]);
      cur = o.b;
    }
    if (ub > cur) pieces.push([cur, ub, y0, y1]);
    for (const [pa, pb, py0, py1] of pieces) {
      if (pb - pa < 0.005 || py1 - py0 < 0.005) continue;
      const P = (u, y) => (isH ? [u, y, face] : [face, y, u]);
      addFinish(mat, quad([P(pa, py0), P(pb, py0), P(pb, py1), P(pa, py1)], n,
        [[pa / tile, py0 / tileV], [pb / tile, py0 / tileV], [pb / tile, py1 / tileV], [pa / tile, py1 / tileV]]));
    }
  }
}
const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
for (const r of ROOMS) {
  if (r.wet) for (const s of 'NSEW') finish(r.r, s, 0, 2.1, M.bathWall, { tile: 0.6, tileV: 0.6 });
  else if (!r.outdoor) for (const s of 'NSEW') finish(r.r, s, 0, 0.09, M.skirting, { off: 0.01 });
}
for (const ex of R.dining.extra) for (const s of 'NSEW') finish(ex, s, 0, 0.09, M.skirting, { off: 0.01 });
finish(R.bed2.r, 'W', 0.09, H, M.accentSage);
finish(R.bed1.r, 'S', 0.09, H, M.accentBlue, { range: [650, 872] });
finish(R.mbed.r, 'S', 0.09, H, M.accentClay);
finish(R.kitchen.r, 'E', 0.9, 1.5, M.splash, { tile: 0.6, tileV: 0.3 });
finish(R.kitchen.r, 'S', 0.9, 1.5, M.splash, { tile: 0.6, tileV: 0.3 });
for (const [mat, geos] of finishGeos) {
  const m = new THREE.Mesh(mergeGeometries(geos), CLIP(mat));
  m.receiveShadow = true;
  finishGroup.add(m);
}

// ======================================================================= furniture placement
const ROT = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
function place(obj, px, py, face = 'S', { solid = false, parent = furniture, y = 0 } = {}) {
  obj.position.set(X(px), y, Z(py));
  obj.rotation.y = typeof face === 'number' ? face : ROT[face];
  parent.add(obj);
  if (solid) {
    obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(obj);
    colliders.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z });
  }
  return obj;
}
const m2px = (m) => m / S;
const inner = (c, t, dir) => c + dir * (t / 2) / S; // wall face pixel

// --- Living
{
  const wy = inner(405, INT, 1);
  place(F.tvUnit(1.8), 300, wy + m2px(0.2), 'S', { solid: true });
  place(F.rugMesh(2.8, 1.75), 262, 588);
  place(F.sofa(2.15), 262, inner(685, INT, -1) - m2px(0.58), 'N', { solid: true });
  place(F.armchair(), 170, 580, 'E', { solid: true });
  place(F.armchair(), 356, 580, 'W', { solid: true });
  place(F.coffeeTable(), 262, 575, 'S');
  place(F.sideTable(), 168, 652, 'S');
  place(F.sideTable(), 357, 652, 'S');
  place(F.plant({ h: 1.6, potR: 0.2, potH: 0.42, potM: M.potClay, n: 22, leafS: 1.1, seed: 2 }), 150, 425, 'S', { solid: true });
  place(F.plant({ h: 1.3, potR: 0.17, potH: 0.36, potM: M.potWhite, n: 16, narrow: 0.45, leafS: 1.4, seed: 9 }), 462, 664, 'S', { solid: true });
  place(F.artFrame(T.art(3, ['#e9e3d7', '#c47a52', '#2f5d62', '#d8b26e']), 1.2, 0.8), 262, inner(685, INT, -1), 'N', { y: 1.35 });
  place(F.acUnit(), 140, 0, 'E', { parent: furniture }).position.set(X(inner(123, EXT, 1)), 0, Z(620));
}
// --- Dining + lobby
{
  // table in the middle of the dining area, near the fridge
  const tx = 625, ty = 578;
  // long side runs north-south
  place(F.diningTable(1.8, 0.95), tx, ty, 'E', { solid: true });
  for (const dy of [-0.45, 0.45]) {
    place(F.diningChair(), tx - m2px(0.62), ty + m2px(dy), 'E');
    place(F.diningChair(), tx + m2px(0.62), ty + m2px(dy), 'W');
  }
  place(F.diningChair(), tx, ty - m2px(1.1), 'S');
  place(F.diningChair(), tx, ty + m2px(1.1), 'N');
  place(F.pendant(H - 1.75, H), tx, ty);
  // deewan against the bedroom 1 wall
  place(F.deewan(1.9, 0.85), 762, inner(405, EXT, 1) + m2px(0.44), 'S', { solid: true });
  // pooja room in the corner by the master toilet, doors facing east towards the balcony
  place(F.pooja(), inner(483, INT, 1) + m2px(0.47), inner(773, INT, -1) - m2px(0.52), 'E', { solid: true });
  place(F.vanity({ w: 0.8 }), 530, inner(325, INT, 1) + m2px(0.23), 'S', { solid: true });
  place(F.plant({ h: 1.0, potR: 0.16, potH: 0.4, potM: M.potDark, n: 14, seed: 5 }), 850, 668, 'S');
  place(F.artFrame(T.art(11, ['#26343a', '#c9a15a', '#e3ddd2', '#8f5e45']), 1.0, 0.7), 760, inner(405, EXT, 1), 'S', { y: 1.35 });
}
// --- Balcony
{
  place(F.bistroTable(), 940, 545, 'S', { solid: true });
  place(F.balconyChair(), 940, 500, 'S');
  place(F.balconyChair(), 940, 592, 'N');
  place(F.plant({ h: 0.9, potR: 0.17, potH: 0.36, potM: M.potClay, n: 14, seed: 6 }), 975, 430, 'S', { solid: true });
  place(F.plant({ h: 1.2, potR: 0.18, potH: 0.4, potM: M.potWhite, n: 16, seed: 7, narrow: 0.5, leafS: 1.3 }), 975, 665, 'S', { solid: true });
  place(F.plant({ h: 0.6, potR: 0.13, potH: 0.28, potM: M.potDark, n: 10, seed: 8 }), 900, 425, 'S');
}
// --- Kitchen
{
  const eFace = inner(944, EXT, -1), sFace = inner(964, EXT, -1), nFace = inner(688, EXT, 1), wFace = inner(731, INT, 1);
  const d = m2px(0.6);
  const eLen = (sFace - d - nFace) * S;
  place(F.counter(eLen), eFace - d / 2, nFace + (sFace - d - nFace) / 2, 'W', { solid: true });
  // fridge against the utility wall, door facing east, next to the south counter
  const fy = sFace - d - m2px(0.7); // 30 cm clear of the counter
  place(F.fridge(), wFace + m2px(0.37), fy, 'E', { solid: true });
  place(F.upperCabinets(0.76, { h: 0.5, y: 2.0 }), wFace + m2px(0.175), fy, 'E');
  const cStart = wFace;
  const sLen = (eFace - cStart) * S;
  place(F.counter(sLen), cStart + (eFace - cStart) / 2, sFace - d / 2, 'N', { solid: true });
  place(F.sink(), 845, sFace - d / 2, 'N');
  place(F.hob(), eFace - d / 2, 745, 'W');
  place(F.chimney(H), eFace - m2px(0.25), 745, 'W');
  place(F.upperCabinets(sLen - 0.05), cStart + (eFace - cStart) / 2, sFace - m2px(0.175), 'N');
  const upLen = (sFace - 862) * S - 0.6;
  place(F.upperCabinets(upLen), eFace - m2px(0.175), 862 + m2px(upLen / 2), 'W');
  place(F.upperCabinets((745 - nFace) * S - 0.45), eFace - m2px(0.175), nFace + (745 - nFace - m2px(0.45)) / 2, 'W');
  place(F.plantSmall(), 913, 893, 'S', { y: 0.9 });
  const jar = new THREE.Group(); F.Cy(jar, 0.06, 0.06, 0.2, M.glass, 0, 0, 0); F.Cy(jar, 0.05, 0.05, 0.08, M.walnut, 0.14, 0, 0);
  place(jar, 805, sFace - m2px(0.45), 'S', { y: 0.9 });
}
// --- Master bedroom
{
  const sFace = inner(964, EXT, -1), wFace = inner(123, EXT, 1), nFace = inner(685, INT, 1);
  place(F.bed({ w: 1.83, l: 2.08, head: M.headboard, duvet: M.linen, throwM: M.terracotta, cushion: M.mustard }), 285, sFace - m2px(1.04), 'N', { solid: true });
  place(F.bedside(), 285 - m2px(1.24), sFace - m2px(0.22), 'N', { solid: true });
  place(F.bedside(), 285 + m2px(1.24), sFace - m2px(0.22), 'N', { solid: true });
  place(F.wardrobe(2.4), wFace + m2px(0.3), 868, 'E', { solid: true });
  place(F.desk(1.0, 0.55), wFace + m2px(0.275), 728, 'E', { solid: true });
  place(F.officeChair(), wFace + m2px(0.75), 728, 'W');
  place(F.tvUnit(1.4, { slats: false, tvW: 1.1 }), 285, nFace + m2px(0.2), 'S', { solid: true });
  place(F.rugMesh(2.4, 1.6), 285, sFace - m2px(1.5));
  place(F.artFrame(T.art(7, ['#efe8dc', '#b46a49', '#d9b26e', '#304a4f']), 1.3, 0.55), 285, sFace, 'N', { y: 1.5 });
  place(F.plant({ h: 1.4, potR: 0.18, potH: 0.4, potM: M.potWhite, n: 18, seed: 12 }), 455, 935, 'S', { solid: true });
  place(F.acUnit(), 285, sFace, 'N');
}
// --- Bedroom 1
{
  const sFace = inner(405, EXT, -1), eFace = inner(944, EXT, -1), nFace = inner(136, EXT, 1), wFace = inner(650, INT, 1);
  place(F.bed({ w: 1.65, l: 2.05, head: M.headboardBlue, duvet: M.sheet, throwM: M.navy, cushion: M.mustard }), 838, sFace - m2px(1.03), 'N', { solid: true });
  place(F.bedside(), 838 - m2px(1.13), sFace - m2px(0.22), 'N', { solid: true });
  place(F.bedside(), 838 + m2px(1.13), sFace - m2px(0.22), 'N', { solid: true });
  place(F.wardrobe(2.0), wFace + m2px(1.0) + 2, nFace + m2px(0.3), 'S', { solid: true });
  place(F.dresser(1.1), 875, nFace + m2px(0.21), 'S', { solid: true });
  place(F.artFrame(T.art(5, ['#dfe6ea', '#2f5d62', '#c9a15a', '#9fb0bf']), 1.1, 0.5), 838, sFace, 'N', { y: 1.55 });
  place(F.acUnit(), 0, 0, 'W').position.set(X(eFace), 0, Z(370));
  place(F.rugMesh(1.4, 0.8), 760, 300);
}
// --- Bedroom 2
{
  const wFace = inner(123, EXT, 1), sFace = inner(405, INT, -1), nFace = inner(136, EXT, 1);
  place(F.bed({ w: 1.55, l: 2.0, head: M.headboardGreen, duvet: M.linen, throwM: M.mustard, cushion: M.teal }), wFace + m2px(1.0), 228, 'E', { solid: true });
  place(F.bedside(), wFace + m2px(0.22), 228 - m2px(1.06), 'E', { solid: true });
  place(F.bedside(), wFace + m2px(0.22), 228 + m2px(1.06), 'E', { solid: true });
  place(F.wardrobe(1.9), wFace + m2px(0.95) + 2, sFace - m2px(0.3), 'N', { solid: true });
  place(F.artFrame(T.art(9, ['#f0ebe2', '#6f7c62', '#c79a3e', '#b46a49']), 1.0, 0.5), wFace, 228, 'E', { y: 1.55 });
  place(F.acUnit(), 0, 0, 'W').position.set(X(inner(410, INT, -1)), 0, Z(290));
  place(F.plant({ h: 0.9, potR: 0.15, potH: 0.32, potM: M.potClay, n: 12, seed: 14 }), 380, 160, 'S');
}
// --- Toilets
function bathFit(r, { wcAt, basin, showerSide = 'S', mirror = true }) {
  const [x0, y0, x1, y1] = r.r;
  const tf = INT / 2 / S;
  const ix0 = x0 + (x0 === 410 || x0 === 529 || x0 === 483 || x0 === 603 ? tf : EXT / 2 / S), ix1 = x1 - tf;
  const iy0 = y0 + (y0 === 136 ? EXT / 2 / S : tf), iy1 = y1 - (y1 === 964 ? EXT / 2 / S : tf);
  return { ix0, ix1, iy0, iy1 };
}
{
  // toilet 1 (bedroom 2)
  const b = bathFit(R.t1, {});
  place(F.wc(), 452, b.iy0 + m2px(0.3), 'S', { solid: true });
  place(F.vanity({ w: 0.6 }), b.ix1 - m2px(0.23), 222, 'W', { solid: true });
  place(F.shower((b.ix1 - b.ix0) * S, 0.9), (b.ix0 + b.ix1) / 2, b.iy1 - m2px(0.45), 'N');
  place(F.towelRail(), b.ix0, 168, 'E');
  // toilet 2 (bedroom 1)
  const c = bathFit(R.t2, {});
  place(F.wc(), 606, c.iy0 + m2px(0.3), 'S', { solid: true });
  place(F.vanity({ w: 0.6 }), c.ix0 + m2px(0.23), 222, 'E', { solid: true });
  place(F.shower((c.ix1 - c.ix0) * S, 0.9), (c.ix0 + c.ix1) / 2, c.iy1 - m2px(0.45), 'N');
  place(F.towelRail(), c.ix1, 168, 'W');
  // master toilet
  const m = bathFit(R.mt, {});
  place(F.wc(), 522, m.iy1 - m2px(0.3), 'N', { solid: true });
  place(F.vanity({ w: 0.6 }), m.ix1 - m2px(0.23), 872, 'W', { solid: true });
  place(F.shower((m.ix1 - m.ix0) * S, 0.95), (m.ix0 + m.ix1) / 2, m.iy0 + m2px(0.475), 'S');
  // utility
  const u = bathFit(R.utility, {});
  place(F.washer(), 640, u.iy1 - m2px(0.32), 'N', { solid: true });
  place(F.counter(0.6, { d: 0.5, top: M.granite }), 698, u.iy1 - m2px(0.25), 'N', { solid: true });
  const us = F.sink(); us.scale.set(0.6, 1, 0.8); place(us, 698, u.iy1 - m2px(0.25), 'N');
  place(F.wardrobe(0.5, { h: 2.0, d: 0.45, m: M.cabinetUpper, loft: false }), u.ix1 - m2px(0.225), 862, 'W', { solid: true });
}
for (const grp of [furniture, openingGroup]) grp.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.ns && !o.material.transparent; o.receiveShadow = true; } });

// ======================================================================= ceiling + lights
{
  const pad = EXT / 2;
  for (const [a, b, c, d] of [[123, 136, 944, 964], [872, 405, 1000, 690]]) {
    const x0 = X(a) - pad, x1 = X(c) + pad, z0 = Z(b) - pad, z1 = Z(d) + pad;
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.14, z1 - z0), M.ceiling);
    m.position.set((x0 + x1) / 2, H + 0.07, (z0 + z1) / 2);
    m.castShadow = true; m.receiveShadow = true; m.userData.slab = true;
    ceilingGroup.add(m);
  }
}
const roomLights = [];
for (const r of ROOMS) {
  const l = new THREE.PointLight(0xffd7a6, 0, Math.max(r.w, r.d) * 1.6 + 2.5, 1.6);
  l.position.set(r.cx, H - 0.35, r.cz);
  l.userData.base = 1.3 * (r.wet ? 2.2 : r.outdoor ? 1.6 : 4.5 * Math.min(1.6, (r.w * r.d) / 12));
  world.add(l);
  roomLights.push(l);
  const spots = r.w * r.d > 9 ? [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]] : [[0, 0]];
  for (const [sx, sz] of spots) {
    const dl = F.downlight(H); dl.position.set(r.cx + sx * r.w, 0, r.cz + sz * r.d); ceilingGroup.add(dl);
  }
  if (['living', 'mbed', 'bed1', 'bed2'].includes(r.id)) {
    const f = F.ceilingFan(H); f.position.set(r.cx, 0, r.cz + (r.id === 'living' ? 0.2 : 0)); ceilingGroup.add(f);
  }
}
ceilingGroup.traverse((o) => { if (o.isMesh && !o.userData.slab) o.castShadow = false; });
ceilingGroup.visible = false;

const hemi = new THREE.HemisphereLight(0xe4eef8, 0xb9a88f, 0.8);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2e0, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096);
const sc = sun.shadow.camera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 60;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun); scene.add(sun.target);

// ======================================================================= labels & dimensions
function fmtFtIn(m) {
  let inches = Math.round(m / 0.0254);
  const ft = Math.floor(inches / 12); inches -= ft * 12;
  return `${ft}′${inches}″`;
}
for (const r of ROOMS) {
  const el = document.createElement('div');
  el.className = 'lbl';
  el.innerHTML = `<b></b><span></span>`;
  el.querySelector('b').textContent = r.name.replace(/ \(.*\)/, '');
  el.querySelector('span').textContent = r.dims;
  const o = new CSS2DObject(el);
  let { cx, cz } = r;
  if (r.id === 'balcony') cx = X(936);
  if (r.id === 'living') cz = Z(520);
  if (r.id === 'dining') { cx = X(790); cz = Z(612); }
  if (r.id === 'mbed') { cx = X(300); cz = Z(760); }
  if (r.id === 'bed1') { cx = X(740); cz = Z(255); }
  if (r.id === 'bed2') { cx = X(300); cz = Z(320); }
  if (r.id === 'kitchen') { cx = X(810); cz = Z(800); }
  o.position.set(cx, 0.05, cz);
  labelGroup.add(o);
  r.label = el;
}
{
  const el = document.createElement('div'); el.className = 'lbl small'; el.textContent = 'Pooja';
  const o = new CSS2DObject(el); o.position.set(X(522), 0.05, Z(735)); labelGroup.add(o);
}
for (const [a, b, c, d] of SHAFTS) {
  const el = document.createElement('div'); el.className = 'lbl small'; el.textContent = 'PHE shaft';
  const o = new CSS2DObject(el); o.position.set(X((a + c) / 2), 0.05, Z((b + d) / 2)); labelGroup.add(o);
}
{
  const el = document.createElement('div'); el.className = 'lbl entry'; el.textContent = 'Entrance';
  const o = new CSS2DObject(el); o.position.set(X(123) - 0.75, 0.05, Z(470)); labelGroup.add(o);
}
// overall dimension lines
const dimMat = new THREE.LineBasicMaterial({ color: 0x5d636b });
function dimLine(p0, p1, off, text) {
  const pts = [p0.clone().add(off), p1.clone().add(off)];
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  labelGroup.add(new THREE.Line(g, dimMat));
  for (const p of [p0, p1]) {
    const t = new THREE.BufferGeometry().setFromPoints([p.clone().add(off.clone().multiplyScalar(0.6)), p.clone().add(off.clone().multiplyScalar(1.25))]);
    labelGroup.add(new THREE.Line(t, dimMat));
  }
  const el = document.createElement('div'); el.className = 'lbl dim'; el.textContent = text;
  const o = new CSS2DObject(el); o.position.copy(pts[0]).lerp(pts[1], 0.5); labelGroup.add(o);
}
{
  const x0 = X(123) - EXT / 2, x1 = X(944) + EXT / 2, z0 = Z(136) - EXT / 2, z1 = Z(964) + EXT / 2;
  dimLine(new THREE.Vector3(x0, 0.02, z1), new THREE.Vector3(x1, 0.02, z1), new THREE.Vector3(0, 0, 1.25), `${fmtFtIn(x1 - x0)}  ·  ${(x1 - x0).toFixed(2)} m`);
  dimLine(new THREE.Vector3(x0, 0.02, z0), new THREE.Vector3(x0, 0.02, z1), new THREE.Vector3(-1.4, 0, 0), `${fmtFtIn(z1 - z0)}  ·  ${(z1 - z0).toFixed(2)} m`);
}

// ======================================================================= post-processing
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 16 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
gtao.blendIntensity = 0.9;
composer.addPass(gtao);
composer.addPass(new OutputPass());

// ======================================================================= state & environment
const state = { mode: 'overview', cut: H, overviewCut: H, furniture: true, labels: true, ao: !isTouch, time: 10.5, lights: 'auto', measuring: false, hover: null };
let night = 0;

const C3 = (h) => new THREE.Color(h);
function mixC(a, b, t) { return a.clone().lerp(b, t); }
const SKY = {
  day: [C3('#86aed3'), C3('#cfdde6'), C3('#eef0ee')],
  gold: [C3('#5f78a6'), C3('#e9b98f'), C3('#f6d9b7')],
  night: [C3('#070b16'), C3('#141c30'), C3('#222b40')],
};
let skyTexture = null;
function setTime(t) {
  state.time = t;
  const phi = ((t - 6) / 12) * Math.PI;
  const elev = Math.sin(phi);
  const day = smooth(-0.06, 0.22, elev);
  const gold = 1 - smooth(0.05, 0.5, elev);
  night = 1 - day;
  // sun from the east in the morning, over the south at noon, west in the evening
  const dir = new THREE.Vector3(Math.cos(phi), Math.max(elev, 0) * 1.15 + 0.08, 0.38 + 0.3 * Math.max(elev, 0));
  if (day < 0.02) dir.set(-0.35, 1, 0.55);
  dir.normalize();
  sun.position.copy(dir).multiplyScalar(30);
  sun.target.position.set(0, 0, 0);
  sun.color.copy(mixC(C3('#fff4e6'), C3('#ffb06a'), gold * day));
  sun.intensity = day > 0.02 ? 3.1 * day * (0.55 + 0.45 * smooth(0, 0.45, elev)) : 0.35;
  if (day <= 0.02) sun.color.set('#9fb3e0');
  hemi.intensity = 0.25 + 0.7 * day;
  hemi.color.copy(mixC(C3('#2a3550'), C3('#e4eef8'), day));
  hemi.groundColor.copy(mixC(C3('#1a1a22'), C3('#b9a88f'), day));
  scene.environmentIntensity = 0.12 + 0.36 * day;
  // sky
  const pick = (i) => mixC(mixC(SKY.day[i], SKY.gold[i], gold * 0.85), SKY.night[i], night);
  const cs = [0, 1, 2].map(pick).map((c) => '#' + c.getHexString());
  skyTexture?.dispose();
  skyTexture = T.skyTex(...cs);
  scene.background = skyTexture;
  groundMat.color.copy(mixC(C3('#e4e1da'), C3('#1b2232'), night));
  shadowCatcher.material.opacity = 0.18 * day;
  updateLights();
  const hh = Math.floor(t), mm = Math.round((t - hh) * 60);
  const h12 = ((hh + 11) % 12) + 1;
  $('#timeVal').textContent = `${h12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
  $('#time').value = t;
}
function updateLights() {
  const k = state.lights === 'on' ? 1 : state.lights === 'off' ? 0 : clamp(night * 1.1 + (state.mode === 'walk' ? 0.25 : 0), 0, 1);
  for (const l of roomLights) l.intensity = l.userData.base * k;
  const lampK = state.lights === 'off' ? 0 : k;
  M.shade.emissiveIntensity = lampK * 1.4;
  for (const m of [M.bulb, CLIP(M.bulb)]) m.emissiveIntensity = 0.25 + lampK * 2.2;
  CLIP(M.screen).emissiveIntensity = 0.55 + 0.25 * night;
  document.body.classList.toggle('night', night > 0.5);
  renderer.toneMappingExposure = 1.0 + night * 0.15;
}

// ======================================================================= camera animation
let tween = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function flyTo(pos, target, fov = camera.fov, dur = 1.0, done) {
  tween = { t0: performance.now(), dur: dur * 1000, p0: camera.position.clone(), p1: pos.clone(), g0: controls.target.clone(), g1: target.clone(), f0: camera.fov, f1: fov, done };
}
function stepTween(now) {
  if (!tween) return false;
  const k = ease(clamp((now - tween.t0) / tween.dur, 0, 1));
  camera.position.lerpVectors(tween.p0, tween.p1, k);
  const tg = new THREE.Vector3().lerpVectors(tween.g0, tween.g1, k);
  controls.target.copy(tg);
  camera.fov = tween.f0 + (tween.f1 - tween.f0) * k;
  camera.updateProjectionMatrix();
  camera.lookAt(tg);
  if (k >= 1) { const d = tween.done; tween = null; d && d(); }
  return true;
}
let viewOff = 0;
function applyViewOffset() {
  const p = $('#panel');
  viewOff = innerWidth >= 761 && !p.classList.contains('min') ? (p.offsetWidth + 16) / 2 : 0;
  if (viewOff) camera.setViewOffset(innerWidth, innerHeight, -viewOff, 0, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
function fitDist(w, d, fov) {
  const vf = THREE.MathUtils.degToRad(fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * (innerWidth - 2 * viewOff - 40) / innerHeight);
  return Math.max((d / 2) / Math.tan(vf / 2), (w / 2) / Math.tan(hf / 2));
}
const PLAN_W = (1000 - 123) * S + 3.2, PLAN_D = (1026 - 80) * S + 3.0;
function overviewPose() {
  const dist = Math.max(13, fitDist(PLAN_W * 1.18, PLAN_D, 38));
  const dir = new THREE.Vector3(0.4, 0.8, 0.6).normalize();
  return { pos: dir.multiplyScalar(dist).add(new THREE.Vector3(0.3, 0, 0.6)), target: new THREE.Vector3(0.3, 0, 0.6) };
}
function planPose() {
  const d = fitDist(PLAN_W, PLAN_D, 30) * 1.02;
  return { pos: new THREE.Vector3(0.1, d, 0.3 + 0.0001), target: new THREE.Vector3(0.1, 0, 0.3) };
}

// ======================================================================= walk mode
const walk = { yaw: -Math.PI / 2, pitch: -0.05, keys: {}, target: null, bob: 0, joy: null, pos: new THREE.Vector3() };
const EYE = 1.6, RADIUS = 0.22;
function blocked(x, z) {
  for (const c of colliders) if (x > c.x0 - RADIUS && x < c.x1 + RADIUS && z > c.z0 - RADIUS && z < c.z1 + RADIUS) return true;
  const [px, py] = toPx(x, z);
  const inMain = px > 123 && px < 944 && py > 136 && py < 964;
  const inBal = px > 872 && px < 1000 && py > 405 && py < 690;
  return !(inMain || inBal);
}
function freeSpot(x, z) {
  if (!blocked(x, z)) return [x, z];
  for (let r = 0.1; r < 2.5; r += 0.1) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    const nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
    if (!blocked(nx, nz)) return [nx, nz];
  }
  return [x, z];
}
function walkLook() {
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walk.pitch, walk.yaw, 0);
}
function enterWalk(at, yaw) {
  const [x, z] = freeSpot(at.x, at.z);
  walk.pos.set(x, EYE, z);
  if (yaw !== undefined) walk.yaw = yaw;
  walk.pitch = -0.06;
  const fwd = new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw));
  flyTo(walk.pos, walk.pos.clone().add(fwd.multiplyScalar(2)).setY(EYE + Math.tan(walk.pitch) * 2), 68, 1.2, () => { walk.ready = true; walkLook(); });
}
function walkUpdate(dt) {
  if (!walk.ready) return;
  const k = walk.keys;
  let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
  let s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
  if (k.ArrowLeft) walk.yaw += dt * 1.8;
  if (k.ArrowRight) walk.yaw -= dt * 1.8;
  if (walk.joy) { f = -walk.joy.y; s = walk.joy.x; }
  const speed = (k.ShiftLeft || k.ShiftRight ? 3.2 : 1.7) * dt;
  let mx = 0, mz = 0;
  if (f || s) {
    walk.target = null;
    const fx = -Math.sin(walk.yaw), fz = -Math.cos(walk.yaw);
    mx = (fx * f + -fz * s); mz = (fz * f + fx * s);
    const l = Math.hypot(mx, mz) || 1; const m = Math.min(1, Math.hypot(f, s));
    mx = (mx / l) * speed * m; mz = (mz / l) * speed * m;
  } else if (walk.target) {
    const dx = walk.target.x - walk.pos.x, dz = walk.target.z - walk.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) walk.target = null;
    else {
      const sp = Math.min(d, 2.0 * dt); mx = (dx / d) * sp; mz = (dz / d) * sp;
      const want = Math.atan2(-dx, -dz);
      let dy = want - walk.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      walk.yaw += dy * Math.min(1, dt * 4);
    }
  }
  if (mx || mz) {
    let moved = false;
    if (!blocked(walk.pos.x + mx, walk.pos.z)) { walk.pos.x += mx; moved = true; }
    if (!blocked(walk.pos.x, walk.pos.z + mz)) { walk.pos.z += mz; moved = true; }
    if (!moved) walk.target = null;
    walk.bob += Math.hypot(mx, mz) * 9;
  }
  camera.position.set(walk.pos.x, EYE + Math.sin(walk.bob) * 0.012, walk.pos.z);
  walkLook();
}

// ======================================================================= modes
function setCut(v, save = true) {
  if (v >= H - 0.01) v = H;
  state.cut = v;
  if (save && state.mode === 'overview') state.overviewCut = v;
  clipPlane.constant = v >= H - 0.001 ? H + 0.5 : v;
  buildWalls(v);
  $('#cut').value = v;
  $('#cutVal').textContent = v >= H - 0.001 ? 'Full height' : `${v.toFixed(1)} m`;
}
function setMode(m, opts = {}) {
  const prev = state.mode;
  if (prev === 'walk' && m !== 'walk') { walk.ready = false; walk.target = null; camera.rotation.order = 'XYZ'; }
  state.mode = m;
  document.body.dataset.mode = m;
  for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.v === m);
  controls.enabled = m !== 'walk';
  ceilingGroup.visible = m === 'walk';
  labelGroup.visible = state.labels && m !== 'walk';
  $('#cut').disabled = m === 'walk';
  if (m === 'overview') {
    controls.minPolarAngle = 0; controls.maxPolarAngle = 1.48; controls.enableRotate = true;
    setCut(state.overviewCut, false);
    const p = overviewPose();
    flyTo(p.pos, p.target, 38, 1.1);
  } else if (m === 'plan') {
    setCut(1.15, false);
    controls.minPolarAngle = 0; controls.maxPolarAngle = 0; controls.enableRotate = true;
    const p = planPose();
    flyTo(p.pos, p.target, 30, 1.1);
  } else if (m === 'walk') {
    setCut(H, false);
    const at = opts.at || new THREE.Vector3(X(178), 0, Z(492));
    enterWalk(at, opts.yaw ?? (opts.at ? walk.yaw : -1.78));
  }
  updateLights();
  updateHint();
  drawMinimap();
}
function flyToRoom(r) {
  if (state.mode === 'walk') {
    const [x, z] = freeSpot(r.cx, r.cz);
    walk.target = null;
    walk.pos.set(x, EYE, z);
    return;
  }
  const size = Math.max(r.w, r.d);
  if (state.mode === 'plan') {
    const d = fitDist(r.w + 2, r.d + 2, 30);
    flyTo(new THREE.Vector3(r.cx, d, r.cz + 0.0001), new THREE.Vector3(r.cx, 0, r.cz), 30, 0.9);
    return;
  }
  const dist = size * 1.7 + 4.5;
  const dir = camera.position.clone().sub(controls.target).setY(0).normalize();
  if (!isFinite(dir.x)) dir.set(0.5, 0, 0.8);
  const pos = new THREE.Vector3(r.cx, 0, r.cz).addScaledVector(dir, dist * 0.55).setY(dist * 0.95);
  flyTo(pos, new THREE.Vector3(r.cx, 0.5, r.cz), 38, 0.9);
}

// ======================================================================= UI
const roomList = $('#rooms');
const total = ROOMS.reduce((s, r) => s + r.area, 0);
$('#total').textContent = `${Math.round(total).toLocaleString()} sq ft carpet area · 3 bedrooms · 3 toilets`;
roomList.innerHTML = ROOMS.map((r) => `<li><button data-id="${r.id}"><i style="background:${r.col}"></i><span class="n"></span><span class="d"></span><span class="a"></span></button></li>`).join('');
for (const r of ROOMS) {
  const b = roomList.querySelector(`[data-id="${r.id}"]`);
  b.querySelector('.n').textContent = r.name;
  b.querySelector('.d').textContent = r.dims;
  b.querySelector('.a').textContent = `${Math.round(r.area)} ft²`;
  b.addEventListener('click', () => flyToRoom(r));
  b.addEventListener('mouseenter', () => setHover(r));
  b.addEventListener('mouseleave', () => setHover(null));
  r.btn = b;
}
for (const b of document.querySelectorAll('#views button')) b.addEventListener('click', () => setMode(b.dataset.v));
const toggles = {
  furniture: (v) => { furniture.visible = v; },
  labels: (v) => { labelGroup.visible = v && state.mode !== 'walk'; },
  ao: (v) => { },
};
for (const [k, fn] of Object.entries(toggles)) {
  const el = $(`#t-${k}`);
  el.checked = state[k];
  el.addEventListener('change', () => { state[k] = el.checked; fn(el.checked); });
}
$('#cut').addEventListener('input', (e) => setCut(parseFloat(e.target.value)));
$('#time').addEventListener('input', (e) => setTime(parseFloat(e.target.value)));
for (const b of document.querySelectorAll('#lights button')) b.addEventListener('click', () => {
  state.lights = b.dataset.l;
  for (const o of document.querySelectorAll('#lights button')) o.setAttribute('aria-pressed', o === b);
  updateLights();
});
$('#reset').addEventListener('click', () => setMode(state.mode === 'walk' ? 'walk' : state.mode));
$('#measure').addEventListener('click', () => toggleMeasure());
$('#collapse').addEventListener('click', () => { $('#panel').classList.toggle('min'); applyViewOffset(); });
if (window.self !== window.top) $('#shot').hidden = true;
$('#shot').addEventListener('click', () => {
  render(performance.now(), true);
  const a = document.createElement('a');
  a.href = renderer.domElement.toDataURL('image/png');
  a.download = 'apartment-3d.png';
  a.click();
});

function setHover(r) {
  if (state.hover === r) return;
  if (state.hover) { state.hover.mat.emissive.setHex(0x000000); state.hover.btn.classList.remove('hot'); state.hover.label.classList.remove('hot'); }
  state.hover = r;
  if (r) { r.mat.emissive.setHex(0x0b5d63); r.mat.emissiveIntensity = 0.16; r.btn.classList.add('hot'); r.label.classList.add('hot'); }
}

function updateHint() {
  const h = {
    overview: isTouch ? 'Drag to orbit · pinch to zoom · two fingers to pan · tap a room to focus' : 'Drag to orbit · right-drag to pan · scroll to zoom · click a room to focus · double-click to walk in from there',
    plan: isTouch ? 'Drag to rotate · pinch to zoom · tap a room to focus' : 'Scroll to zoom · right-drag to pan · drag to rotate the plan · click a room to focus',
    walk: isTouch ? 'Drag to look · use the pad to move · tap the floor to walk there' : 'W A S D or arrows to move · Shift to run · drag to look · click the floor to walk there · Esc to leave',
  }[state.mode];
  $('#hint').textContent = state.measuring ? 'Click two points to measure · Esc to stop' : h;
}

// ======================================================================= picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function setNdc(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function roomAt(x, z) {
  const [px, py] = toPx(x, z);
  const inside = (q) => px >= q[0] && px <= q[2] && py >= q[1] && py <= q[3];
  return ROOMS.find((r) => inside(r.r) || (r.extra || []).some(inside)) || null;
}
function floorHit() {
  const hits = ray.intersectObjects([floorGroup, wallGroup, furniture], true);
  const h = hits.find((x) => x.object.visible !== false);
  if (h && h.object.parent === floorGroup) return h.point;
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(floorPlane, p) ? p : null;
}

// ======================================================================= measuring
const meas = { pts: [], objs: [] };
const measMat = new THREE.LineBasicMaterial({ color: 0xd2452b, depthTest: false });
const dotMat = new THREE.MeshBasicMaterial({ color: 0xd2452b, depthTest: false });
function clearMeasure() { for (const o of meas.objs) helperGroup.remove(o); meas.objs = []; meas.pts = []; }
function toggleMeasure(v = !state.measuring) {
  state.measuring = v;
  $('#measure').setAttribute('aria-pressed', v);
  document.body.classList.toggle('measuring', v);
  if (!v) clearMeasure();
  updateHint();
}
function addMeasurePoint(p) {
  if (meas.pts.length === 2) clearMeasure();
  meas.pts.push(p.clone());
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 8), dotMat); dot.position.copy(p); dot.renderOrder = 999;
  helperGroup.add(dot); meas.objs.push(dot);
  if (meas.pts.length === 2) {
    const [a, b] = meas.pts;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), measMat); line.renderOrder = 999;
    helperGroup.add(line); meas.objs.push(line);
    const d = a.distanceTo(b);
    const el = document.createElement('div'); el.className = 'lbl meas'; el.textContent = `${fmtFtIn(d)}  ·  ${d.toFixed(2)} m`;
    const o = new CSS2DObject(el); o.position.copy(a).lerp(b, 0.5); helperGroup.add(o); meas.objs.push(o);
  }
}

// ======================================================================= input
const canvasEl = renderer.domElement;
let down = null;
canvasEl.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false, button: e.button };
  if (state.mode === 'walk' && !walk.joy) canvasEl.setPointerCapture(e.pointerId);
});
canvasEl.addEventListener('pointermove', (e) => {
  if (down && e.pointerId === down.id) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 5) down.moved = true;
    if (state.mode === 'walk' && walk.ready && e.buttons) {
      walk.yaw += (e.movementX || 0) * 0.0042;
      walk.pitch = clamp(walk.pitch + (e.movementY || 0) * 0.0042, -1.2, 1.2);
    }
  }
  if (!down && state.mode !== 'walk' && !isTouch) {
    setNdc(e);
    const p = new THREE.Vector3();
    const r = ray.ray.intersectPlane(floorPlane, p) ? roomAt(p.x, p.z) : null;
    setHover(r);
    const tip = $('#tip');
    if (r && !state.measuring) {
      tip.hidden = false;
      tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`;
      tip.innerHTML = `<b></b><span></span>`;
      tip.querySelector('b').textContent = r.name;
      tip.querySelector('span').textContent = `${r.dims} · ${Math.round(r.area)} ft² · ${(r.area * 0.0929).toFixed(1)} m²`;
    } else tip.hidden = true;
  }
});
canvasEl.addEventListener('pointerleave', () => { $('#tip').hidden = true; if (state.mode !== 'walk') setHover(null); });
canvasEl.addEventListener('pointerup', (e) => {
  if (!down || e.pointerId !== down.id) return;
  const click = !down.moved && performance.now() - down.t < 500 && down.button === 0;
  down = null;
  if (!click) return;
  setNdc(e);
  if (state.measuring) {
    const hits = ray.intersectObjects([floorGroup, wallGroup, furniture, openingGroup], true).filter((h) => h.object.visible);
    if (hits[0]) addMeasurePoint(hits[0].point);
    return;
  }
  if (state.mode === 'walk') {
    const p = floorHit();
    if (p) { const [x, z] = freeSpot(p.x, p.z); walk.target = new THREE.Vector3(x, 0, z); }
    return;
  }
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(floorPlane, p)) { const r = roomAt(p.x, p.z); if (r) flyToRoom(r); }
});
canvasEl.addEventListener('dblclick', (e) => {
  if (state.mode === 'walk' || state.measuring) return;
  setNdc(e);
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(floorPlane, p) && roomAt(p.x, p.z)) {
    const dir = new THREE.Vector3().subVectors(p, camera.position).setY(0).normalize();
    walk.yaw = Math.atan2(-dir.x, -dir.z);
    setMode('walk', { at: p });
  }
});
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  walk.keys[e.code] = true;
  if (state.mode === 'walk' && e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'Escape') { if (state.measuring) toggleMeasure(false); else if (state.mode === 'walk') setMode('overview'); }
  if (e.code === 'Digit1') setMode('overview');
  if (e.code === 'Digit2') setMode('plan');
  if (e.code === 'Digit3') setMode('walk');
  if (e.code === 'KeyM') toggleMeasure();
  if (e.code === 'KeyF') { const el = $('#t-furniture'); el.checked = !el.checked; el.dispatchEvent(new Event('change')); }
  if (e.code === 'KeyL') { const el = $('#t-labels'); el.checked = !el.checked; el.dispatchEvent(new Event('change')); }
});
addEventListener('keyup', (e) => { walk.keys[e.code] = false; });
addEventListener('blur', () => { walk.keys = {}; });

// touch joystick
{
  const joy = $('#joy'), knob = joy.querySelector('i');
  let id = null, cx = 0, cy = 0;
  joy.addEventListener('pointerdown', (e) => { id = e.pointerId; joy.setPointerCapture(id); const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); });
  const move = (e) => {
    if (e.pointerId !== id) return;
    let x = (e.clientX - cx) / 45, y = (e.clientY - cy) / 45; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    walk.joy = { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  };
  joy.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== id) return; id = null; walk.joy = null; knob.style.transform = ''; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
}

// ======================================================================= minimap
const mm = $('#minimap'), mg = mm.getContext('2d');
const MM = { x0: 100, y0: 60, x1: 1020, y1: 1046 };
function mmXY(px, py) {
  const s = Math.min(mm.width / (MM.x1 - MM.x0), mm.height / (MM.y1 - MM.y0));
  return [(px - MM.x0) * s, (py - MM.y0) * s, s];
}
function drawMinimap() {
  const dpr = Math.min(devicePixelRatio, 2);
  const W = 176, Hh = Math.round(W * (MM.y1 - MM.y0) / (MM.x1 - MM.x0));
  if (mm.width !== W * dpr) { mm.width = W * dpr; mm.height = Hh * dpr; mm.style.width = W + 'px'; mm.style.height = Hh + 'px'; }
  mg.setTransform(1, 0, 0, 1, 0, 0);
  mg.clearRect(0, 0, mm.width, mm.height);
  for (const r of ROOMS) {
    for (const q of [r.r, ...(r.extra || [])]) {
      const [a, b] = mmXY(q[0], q[1]), [c, d] = mmXY(q[2], q[3]);
      mg.fillStyle = r === state.hover ? '#cfe3e1' : r.outdoor ? '#e6d6c4' : r.wet ? '#e3dfd8' : '#f6f3ee';
      mg.fillRect(a, b, c - a, d - b);
    }
  }
  mg.strokeStyle = '#2f3237';
  for (const w of WALLS) {
    const [, , s] = mmXY(0, 0);
    mg.lineWidth = Math.max(1.5, w.t / S * s);
    for (const [ua, ub, y0] of wallPieces(w, false)) {
      if (y0 > 0.5) continue;
      const p = (u) => (w.o === 'h' ? mmXY(u / S + 561, w.c) : mmXY(w.c, u / S + 553));
      const [ax, ay] = p(ua), [bx, by] = p(ub);
      mg.beginPath(); mg.moveTo(ax, ay); mg.lineTo(bx, by); mg.stroke();
    }
  }
  if (state.mode === 'walk') {
    const [px, py] = toPx(camera.position.x, camera.position.z);
    const [x, y] = mmXY(px, py);
    const a = -walk.yaw;
    mg.save(); mg.translate(x, y); mg.rotate(a);
    const grd = mg.createRadialGradient(0, 0, 2, 0, 0, 36 * dpr);
    grd.addColorStop(0, 'rgba(11,93,99,0.35)'); grd.addColorStop(1, 'rgba(11,93,99,0)');
    mg.fillStyle = grd; mg.beginPath(); mg.moveTo(0, 0); mg.arc(0, 0, 36 * dpr, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); mg.closePath(); mg.fill();
    mg.fillStyle = '#0b5d63'; mg.beginPath(); mg.arc(0, 0, 5 * dpr, 0, Math.PI * 2); mg.fill();
    mg.strokeStyle = '#fff'; mg.lineWidth = 2 * dpr; mg.stroke();
    mg.restore();
  }
}
// minimap draws in CSS pixels scaled by dpr
const _draw = drawMinimap;
mm.addEventListener('click', (e) => {
  const r = mm.getBoundingClientRect();
  const s = Math.min(r.width / (MM.x1 - MM.x0), r.height / (MM.y1 - MM.y0));
  const px = (e.clientX - r.left) / s + MM.x0, py = (e.clientY - r.top) / s + MM.y0;
  const x = (px - 561) * S, z = (py - 553) * S;
  if (state.mode === 'walk') { const [fx, fz] = freeSpot(x, z); walk.pos.set(fx, EYE, fz); walk.target = null; }
  else { const room = roomAt(x, z); if (room) flyToRoom(room); }
});

// ======================================================================= compass
const needle = $('#compass svg');
function updateCompass() {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const yaw = Math.atan2(-dir.x, -dir.z);
  needle.style.transform = `rotate(${THREE.MathUtils.radToDeg(yaw)}deg)`;
}

// ======================================================================= resize & loop
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h; applyViewOffset();
  renderer.setSize(w, h); labelRenderer.setSize(w, h);
  composer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio());
}
addEventListener('resize', resize);

let last = performance.now(), frames = 0, acc = 0, perfChecked = false, mmTick = 0;
function render(now, force) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const tw = stepTween(now);
  if (state.mode === 'walk') { if (!tw) walkUpdate(dt); }
  else if (!tw) controls.update();
  for (const f of F.fans) f.rotation.y += dt * 3.2;
  if (state.ao) composer.render(); else renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  updateCompass();
  if (state.mode === 'walk' && ++mmTick % 3 === 0) _draw();
  if (!perfChecked && !force) {
    frames++; acc += dt;
    if (frames === 90) {
      perfChecked = true;
      if (acc / frames > 0.05 && state.ao) { state.ao = false; $('#t-ao').checked = false; }
      if (acc / frames > 0.07) { renderer.setPixelRatio(1); resize(); }
    }
  }
}
renderer.setAnimationLoop((t) => render(t));

// ======================================================================= boot
if (innerWidth < 761) $('#panel').classList.add('min');
applyViewOffset();
setTime(state.time);
setCut(H);
{
  const p = overviewPose();
  camera.position.copy(p.pos).multiplyScalar(1.35).add(new THREE.Vector3(-6, 4, 0));
  controls.target.copy(p.target);
  setMode('overview');
}
const initialHash = location.hash.slice(1);
if (['plan', 'walk'].includes(initialHash)) setMode(initialHash);
requestAnimationFrame(() => requestAnimationFrame(() => $('#loader').classList.add('done')));

window.app = { setMode, setTime, setCut, flyToRoom: (id) => flyToRoom(R[id]), state, camera, controls, walk, toggleMeasure, enterWalkAt: (px, py, yaw) => setMode('walk', { at: new THREE.Vector3(X(px), 0, Z(py)), yaw }) };
