import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './textures.js';
import { H as CEIL } from './plan.js';

let M = null;      // material library
let CLIP = null;   // (mat) => clipped clone
export const lampShades = [];
export const fans = [];
export function initFurniture(mats, clip) { M = mats; CLIP = clip; }

const geoCache = new Map();
function rbox(w, h, d, r) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r.toFixed(3)}`;
  if (!geoCache.has(k)) geoCache.set(k, r > 0.002 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
  return geoCache.get(k);
}
// box with bottom at y
export function B(p, w, h, d, m, x = 0, y = 0, z = 0, r = 0) {
  const me = new THREE.Mesh(rbox(w, h, d, r), m);
  me.position.set(x, y + h / 2, z);
  p.add(me);
  return me;
}
export function Cy(p, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 24, open = false) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), m);
  me.position.set(x, y + h / 2, z);
  p.add(me);
  return me;
}
function between(p, a, b, r, m) {
  const d = new THREE.Vector3().subVectors(b, a);
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), m);
  me.position.copy(a).addScaledVector(d, 0.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  p.add(me);
  return me;
}
const G = () => new THREE.Group();

// ---------------------------------------------------------------- beds
export function bed({ w = 1.6, l = 2.05, head = M.headboard, duvet = M.linen, throwM = M.mustard, cushion = M.terracotta }) {
  const g = G();
  const zc = 0.05; // shift so headboard sits at -l/2
  B(g, w + 0.06, 0.24, l - 0.06, M.walnut, 0, 0.08, zc, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.06, 0.08, 0.06, M.metalDark, sx * (w / 2 - 0.04), 0, zc + sz * (l / 2 - 0.1));
  B(g, w - 0.02, 0.22, l - 0.14, M.sheet, 0, 0.3, zc + 0.02, 0.07);
  const dz = l * 0.62;
  B(g, w + 0.06, 0.07, dz, duvet, 0, 0.47, zc + l / 2 - dz / 2 - 0.05, 0.035);
  B(g, w + 0.06, 0.09, 0.2, M.sheet, 0, 0.47, zc + l / 2 - dz - 0.12, 0.045);
  B(g, w + 0.1, 0.075, 0.48, throwM, 0, 0.5, zc + l / 2 - 0.36, 0.035);
  const np = w > 1.3 ? 2 : 1;
  for (let i = 0; i < np; i++) {
    const x = np === 1 ? 0 : (i ? 1 : -1) * (w / 4 - 0.01);
    const pw = np === 1 ? w - 0.25 : w / 2 - 0.1;
    const pl = B(g, pw, 0.15, 0.42, M.sheet, x, 0.5, -l / 2 + 0.36, 0.07);
    pl.rotation.x = -0.25;
  }
  const c1 = B(g, 0.42, 0.36, 0.12, cushion, -w / 5, 0.5, -l / 2 + 0.6, 0.05); c1.rotation.set(-0.35, 0.12, 0.04);
  const c2 = B(g, 0.42, 0.36, 0.12, cushion, w / 5, 0.5, -l / 2 + 0.6, 0.05); c2.rotation.set(-0.35, -0.12, -0.04);
  if (w > 1.3) { const c3 = B(g, 0.34, 0.26, 0.1, throwM, 0, 0.52, -l / 2 + 0.7, 0.04); c3.rotation.x = -0.3; }
  // upholstered headboard with channels
  B(g, w + 0.28, 1.18, 0.1, M.walnut, 0, 0, -l / 2 - 0.03, 0.02);
  const nc = Math.round((w + 0.16) / 0.2);
  const cw = (w + 0.16) / nc;
  for (let i = 0; i < nc; i++) B(g, cw - 0.012, 0.86, 0.06, head, -(w + 0.16) / 2 + cw * (i + 0.5), 0.26, -l / 2 + 0.035, 0.025);
  return g;
}

export function lamp(h = 0.5, shadeCol = M.shade) {
  const g = G();
  Cy(g, 0.06, 0.08, 0.03, M.brass, 0, 0, 0);
  Cy(g, 0.012, 0.012, h - 0.2, M.brass, 0, 0.03, 0, 8);
  const shade = Cy(g, 0.1, 0.14, 0.19, shadeCol, 0, h - 0.2, 0, 32, true);
  shade.userData.ns = true;
  lampShades.push(shadeCol);
  return g;
}

export function bedside(m = M.walnut) {
  const g = G();
  B(g, 0.46, 0.42, 0.4, m, 0, 0.14, 0, 0.012);
  B(g, 0.42, 0.005, 0.005, M.metalDark, 0, 0.35, 0.2);
  B(g, 0.12, 0.012, 0.015, M.brass, 0, 0.44, 0.2);
  B(g, 0.12, 0.012, 0.015, M.brass, 0, 0.26, 0.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) Cy(g, 0.012, 0.01, 0.14, M.metalDark, sx * 0.19, 0, sz * 0.16, 8);
  const l = lamp(0.52); l.position.set(0.04, 0.56, -0.04); g.add(l);
  const bk = B(g, 0.16, 0.04, 0.22, M.terracotta, -0.1, 0.56, 0.05, 0.005); bk.rotation.y = 0.3;
  return g;
}

export function wardrobe(w, { h = 2.15, d = 0.6, m = M.oak, handle = M.metalDark, loft = true } = {}) {
  const g = G();
  B(g, w, 0.08, d - 0.06, M.metalDark, 0, 0, -0.03);
  B(g, w, h - 0.08, d, m, 0, 0.08, 0, 0.006);
  const n = Math.max(2, Math.round(w / 0.5));
  const dw = w / n;
  for (let i = 1; i < n; i++) B(g, 0.006, h - 0.1, 0.006, M.shadowLine, -w / 2 + dw * i, 0.09, d / 2);
  if (loft) B(g, w, 0.006, 0.006, M.shadowLine, 0, h - 0.48, d / 2);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + dw * i + (i % 2 ? 0.05 : dw - 0.05);
    B(g, 0.016, 0.38, 0.025, handle, x, 0.95, d / 2 + 0.012, 0.006);
  }
  return g;
}

// ---------------------------------------------------------------- living
export function sofa(w = 2.1, fab = M.sofa, pillows = [M.mustard, M.cream, M.teal]) {
  const g = G(), d = 0.92;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) Cy(g, 0.02, 0.015, 0.1, M.walnut, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 8);
  B(g, w, 0.3, d, fab, 0, 0.1, 0, 0.04);
  B(g, w - 0.04, 0.5, 0.2, fab, 0, 0.36, -d / 2 + 0.1, 0.05);
  for (const sx of [-1, 1]) B(g, 0.17, 0.32, d, fab, sx * (w / 2 - 0.085), 0.36, 0, 0.06);
  const n = Math.max(1, Math.round((w - 0.34) / 0.62)), sw = (w - 0.34) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.17 + sw * (i + 0.5);
    B(g, sw - 0.015, 0.14, d - 0.26, fab, x, 0.38, 0.1, 0.05);
    const bc = B(g, sw - 0.03, 0.44, 0.18, fab, x, 0.47, -d / 2 + 0.28, 0.07);
    bc.rotation.x = -0.16;
  }
  pillows.forEach((pm, i) => {
    if (i >= n + 1) return;
    const x = -w / 2 + 0.36 + (i * (w - 0.72)) / Math.max(1, Math.min(pillows.length, n + 1) - 1);
    const p = B(g, 0.42, 0.4, 0.12, pm, x, 0.52, -d / 2 + 0.42, 0.05);
    p.rotation.set(-0.25, (i - 1) * 0.15, 0);
  });
  return g;
}

export function armchair(fab = M.sofa) {
  const g = G(), w = 0.82, d = 0.82;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) Cy(g, 0.02, 0.014, 0.14, M.walnut, sx * 0.33, 0, sz * 0.32, 8);
  B(g, w, 0.26, d, fab, 0, 0.14, 0, 0.05);
  B(g, w - 0.04, 0.48, 0.16, fab, 0, 0.38, -d / 2 + 0.08, 0.06);
  for (const sx of [-1, 1]) B(g, 0.13, 0.26, d, fab, sx * (w / 2 - 0.065), 0.38, 0, 0.05);
  B(g, w - 0.28, 0.12, d - 0.2, fab, 0, 0.4, 0.08, 0.05);
  const p = B(g, 0.38, 0.36, 0.11, M.cream, 0, 0.48, -0.22, 0.05); p.rotation.x = -0.25;
  return g;
}

export function coffeeTable() {
  const g = G();
  const top = B(g, 1.05, 0.03, 0.55, M.glass, 0, 0.4, 0, 0.01); top.userData.ns = true;
  B(g, 1.0, 0.03, 0.5, M.walnut, 0, 0.12, 0, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.03, 0.4, 0.03, M.metalDark, sx * 0.49, 0, sz * 0.24);
  // decor
  const v = Cy(g, 0.05, 0.035, 0.16, M.ceramic, 0.2, 0.43, 0.02); v.castShadow = true;
  const pl = plantSmall(); pl.position.set(0.2, 0.55, 0.02); g.add(pl);
  B(g, 0.24, 0.03, 0.18, M.terracotta, -0.22, 0.43, 0, 0.004);
  B(g, 0.22, 0.025, 0.16, M.cream, -0.21, 0.46, 0.005, 0.004);
  B(g, 0.3, 0.05, 0.2, M.oak, -0.02, 0.15, 0.04, 0.005);
  return g;
}

export function sideTable(withLamp = true) {
  const g = G();
  Cy(g, 0.22, 0.22, 0.03, M.walnut, 0, 0.52, 0, 32);
  Cy(g, 0.025, 0.025, 0.5, M.brass, 0, 0.02, 0, 10);
  Cy(g, 0.15, 0.17, 0.02, M.brass, 0, 0, 0, 24);
  if (withLamp) { const l = lamp(0.55); l.position.y = 0.55; g.add(l); }
  return g;
}

export function rugMesh(w, d) {
  const g = G();
  const me = B(g, w, 0.012, d, M.rug, 0, 0.002, 0, 0.004);
  me.userData.ns = true;
  return g;
}

export function tvUnit(w = 1.8, { slats = true, tvW = 1.23 } = {}) {
  const g = G(), d = 0.4;
  if (slats) {
    const pw = w + 0.6, n = Math.round(pw / 0.07);
    B(g, pw, CEIL - 0.12, 0.02, CLIP(M.walnutDark), 0, 0.08, -d / 2 + 0.01);
    for (let i = 0; i < n; i++) B(g, 0.04, CEIL - 0.12, 0.03, CLIP(M.walnut), -pw / 2 + 0.035 + i * (pw / n), 0.08, -d / 2 + 0.035);
  }
  B(g, w, 0.4, d - 0.05, M.walnut, 0, 0.2, 0.02, 0.012);
  const nd = 3, dw = w / nd;
  for (let i = 1; i < nd; i++) B(g, 0.005, 0.38, 0.005, M.shadowLine, -w / 2 + dw * i, 0.21, d / 2 - 0.03);
  B(g, w, 0.2, d - 0.06, M.metalDark, 0, 0, 0.0);
  // tv
  const tz = -d / 2 + (slats ? 0.08 : 0.04);
  B(g, tvW, tvW * 0.575, 0.035, CLIP(M.tvBody), 0, 1.0, tz, 0.006);
  const sc = B(g, tvW - 0.02, tvW * 0.575 - 0.02, 0.004, CLIP(M.screen), 0, 1.01, tz + 0.018);
  sc.userData.ns = true;
  // decor
  const s = B(g, 0.32, 0.22, 0.16, M.metalDark, w / 2 - 0.3, 0.6, 0.02, 0.01);
  const v = Cy(g, 0.06, 0.045, 0.22, M.ceramic, -w / 2 + 0.2, 0.6, 0.04);
  const b1 = B(g, 0.05, 0.24, 0.17, M.terracotta, -w / 2 + 0.42, 0.6, 0.02); const b2 = B(g, 0.05, 0.22, 0.17, M.cream, -w / 2 + 0.48, 0.6, 0.02); b2.rotation.z = 0.15;
  return g;
}

// ---------------------------------------------------------------- dining
export function diningChair(m = M.chairFab) {
  const g = G();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = B(g, 0.03, 0.45, 0.03, M.walnut, sx * 0.19, 0, sz * 0.19);
    leg.rotation.z = sx * 0.04; leg.rotation.x = -sz * 0.04;
  }
  B(g, 0.47, 0.08, 0.46, m, 0, 0.43, 0.01, 0.03);
  const bk = B(g, 0.45, 0.46, 0.07, m, 0, 0.5, -0.21, 0.03); bk.rotation.x = -0.1;
  return g;
}

export function diningTable(w = 1.8, d = 0.95) {
  const g = G();
  B(g, w, 0.045, d, M.marble, 0, 0.73, 0, 0.012);
  B(g, w - 0.2, 0.06, d - 0.2, M.walnut, 0, 0.67, 0);
  for (const sx of [-1, 1]) {
    B(g, 0.08, 0.67, 0.08, M.walnut, sx * (w / 2 - 0.15), 0, d / 2 - 0.14, 0.01);
    B(g, 0.08, 0.67, 0.08, M.walnut, sx * (w / 2 - 0.15), 0, -d / 2 + 0.14, 0.01);
  }
  // runner and centrepiece
  const run = B(g, w * 0.6, 0.004, 0.3, M.linen, 0, 0.775, 0); run.userData.ns = true;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.ceramicDark);
  bowl.position.set(0, 0.92, 0); bowl.scale.y = 0.9; g.add(bowl);
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), i % 2 ? M.fruitA : M.fruitB);
    f.position.set(Math.cos(i * 1.3) * 0.06, 0.83 + (i > 3 ? 0.05 : 0), Math.sin(i * 1.3) * 0.06); g.add(f);
  }
  // place settings
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pl = Cy(g, 0.12, 0.11, 0.012, M.ceramic, sx * 0.4, 0.775, sz * (d / 2 - 0.2), 32);
    pl.userData.ns = true;
  }
  return g;
}

export function pendant(drop = 1.2, H = CEIL) {
  const g = G();
  Cy(g, 0.06, 0.06, 0.02, CLIP(M.metalDark), 0, H - 0.02, 0);
  Cy(g, 0.004, 0.004, drop, CLIP(M.metalDark), 0, H - drop, 0, 6);
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), CLIP(M.pendant));
  shade.material.side = THREE.DoubleSide;
  shade.position.y = H - drop - 0.18; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 8), CLIP(M.bulb));
  bulb.position.y = H - drop - 0.14; bulb.userData.ns = true; g.add(bulb);
  lampShades.push(bulb.material);
  return g;
}

// low day-bed with bolsters and back cushions, back against a wall
export function deewan(w = 1.9, d = 0.85) {
  const g = G();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = Cy(g, 0.035, 0.025, 0.14, M.teak, sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07), 12);
    Cy(g, 0.04, 0.04, 0.02, M.brass, leg.position.x, 0.12, leg.position.z, 12);
  }
  B(g, w, 0.16, d, M.teak, 0, 0.14, 0, 0.015);
  B(g, w - 0.04, 0.14, d - 0.04, M.mattressPrint, 0, 0.3, 0, 0.05);
  // cylindrical bolsters at each end
  for (const sx of [-1, 1]) {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, d - 0.12, 28), M.mustard);
    bol.rotation.x = Math.PI / 2; bol.position.set(sx * (w / 2 - 0.16), 0.56, 0.02); g.add(bol);
    for (const sz of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24), M.brass);
      cap.rotation.x = Math.PI / 2; cap.position.set(sx * (w / 2 - 0.16), 0.56, 0.02 + sz * ((d - 0.12) / 2 + 0.004)); g.add(cap);
    }
  }
  // back cushions resting against the wall
  const cols = [M.terracotta, M.teal, M.terracotta];
  for (let i = 0; i < 3; i++) {
    const c = B(g, 0.44, 0.42, 0.14, cols[i], (i - 1) * 0.46, 0.42, -d / 2 + 0.12, 0.06);
    c.rotation.x = -0.18;
  }
  const t = B(g, 0.5, 0.03, d - 0.02, M.cream, w / 2 - 0.55, 0.44, 0, 0.012);
  return g;
}

// small pooja room: wooden enclosure, jaali doors opening at the front (+z)
export function pooja({ w = 1.0, d = 0.9, h = 2.25 } = {}) {
  const g = G();
  const wood = M.teak, jm = M.jaali;
  B(g, w, 0.1, d, M.marble, 0, 0, 0, 0.01);                          // raised marble floor
  B(g, w, h, 0.04, wood, 0, 0, -d / 2 + 0.02);                        // back
  for (const sx of [-1, 1]) B(g, 0.04, h, d, wood, sx * (w / 2 - 0.02), 0, 0); // sides
  for (const sx of [-1, 1]) B(g, 0.07, h, 0.07, wood, sx * (w / 2 - 0.035), 0, d / 2 - 0.02, 0.01); // door posts
  B(g, w, 0.2, 0.07, wood, 0, h - 0.2, d / 2 - 0.02);                 // lintel
  B(g, w + 0.1, 0.08, d + 0.1, wood, 0, h, 0, 0.01);                  // roof + cornice
  B(g, w + 0.16, 0.03, d + 0.16, M.brass, 0, h + 0.08, 0, 0.01);
  // little shikhara-style top
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.32, 0.38, 4, 1), wood);
  top.rotation.y = Math.PI / 4; top.position.y = h + 0.11 + 0.19; g.add(top);
  const kal = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), M.brass); kal.position.y = h + 0.53; g.add(kal);
  Cy(g, 0.012, 0.012, 0.12, M.brass, 0, h + 0.56, 0, 8);
  // brass bells on the lintel
  for (const sx of [-0.25, 0.25]) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.045, 0.07, 16), M.brass);
    bell.position.set(sx, h - 0.25, d / 2 + 0.02); g.add(bell);
  }
  // jaali doors, opened outwards
  const lw = (w - 0.14) / 2, lh = h - 0.2 - 0.12;
  for (const side of [-1, 1]) {
    const piv = G();
    piv.position.set(side * (w / 2 - 0.07), 0.11, d / 2 + 0.02);
    piv.rotation.y = side * 1.15;
    const dir = -side;
    for (const [x, y, ww, hh] of [[lw / 2, 0, lw, 0.06], [lw / 2, lh - 0.06, lw, 0.06], [0.03, 0, 0.06, lh], [lw - 0.03, 0, 0.06, lh], [lw / 2, lh * 0.45, lw, 0.05]]) {
      B(piv, ww, hh, 0.035, wood, dir * x, y, 0);
    }
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(lw - 0.1, lh - 0.12), jm);
    panel.position.set(dir * lw / 2, lh / 2, 0); piv.add(panel);
    B(piv, 0.02, 0.1, 0.03, M.brass, dir * (lw - 0.07), lh * 0.5, 0.03, 0.006);
    g.add(piv);
  }
  // altar inside
  B(g, w - 0.1, 0.62, 0.42, M.marble, 0, 0.1, -d / 2 + 0.25, 0.008);
  B(g, w - 0.34, 0.2, 0.2, M.marble, 0, 0.72, -d / 2 + 0.14, 0.008);
  B(g, w - 0.12, 0.012, 0.3, M.redCloth, 0, 0.72, -d / 2 + 0.3);
  // brass kalash in the middle
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 12), M.brass); k.position.set(0, 0.99, -d / 2 + 0.14); g.add(k);
  Cy(g, 0.03, 0.04, 0.05, M.brass, 0, 1.04, -d / 2 + 0.14, 16);
  for (let i = 0; i < 5; i++) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.leaf);
    lf.scale.set(0.5, 0.3, 1.4); lf.position.set(Math.cos(i * 1.26) * 0.04, 1.1, -d / 2 + 0.14 + Math.sin(i * 1.26) * 0.04);
    lf.rotation.y = i * 1.26; g.add(lf);
  }
  const coco = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), M.coconut); coco.position.set(0, 1.14, -d / 2 + 0.14); g.add(coco);
  // oil lamps (diyas) with flames
  for (const sx of [-0.3, 0.3]) {
    Cy(g, 0.04, 0.05, 0.03, M.brass, sx, 0.732, -d / 2 + 0.36, 16);
    Cy(g, 0.012, 0.016, 0.16, M.brass, sx, 0.762, -d / 2 + 0.36, 10);
    Cy(g, 0.05, 0.02, 0.03, M.brass, sx, 0.92, -d / 2 + 0.36, 16);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 10), M.flame);
    fl.position.set(sx, 0.975, -d / 2 + 0.36); fl.userData.ns = true; g.add(fl);
  }
  // flowers on the altar
  for (let i = 0; i < 14; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), i % 3 ? M.marigold : M.marigoldRed);
    f.position.set(-0.32 + i * 0.05, 0.745, -d / 2 + 0.46); g.add(f);
  }
  // marigold toran across the door
  for (let i = 0; i <= 22; i++) {
    const t = i / 22, x = -w / 2 + 0.06 + t * (w - 0.12);
    const y = h - 0.22 - Math.sin(t * Math.PI) * 0.12;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), i % 4 === 0 ? M.leaf : i % 2 ? M.marigold : M.marigoldRed);
    f.position.set(x, y, d / 2 + 0.05); g.add(f);
  }
  // warm glow inside
  const glow = new THREE.PointLight(0xffb36b, 0.9, 2.2, 1.8);
  glow.position.set(0, 1.3, 0); g.add(glow);
  // rangoli on the floor in front of the doors
  const r = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), M.rangoli);
  r.rotation.x = -Math.PI / 2; r.position.set(0, 0.004, d / 2 + 0.48); r.userData.ns = true; g.add(r);
  return g;
}

// ---------------------------------------------------------------- study / dresser
export function desk(w = 1.0, d = 0.55) {
  const g = G();
  B(g, w, 0.035, d, M.oak, 0, 0.72, 0, 0.006);
  for (const sx of [-1, 1]) B(g, 0.035, 0.72, d - 0.05, M.metalDark, sx * (w / 2 - 0.04), 0, 0);
  B(g, 0.34, 0.15, d - 0.08, M.oak, w / 2 - 0.22, 0.57, 0, 0.005);
  // laptop
  B(g, 0.32, 0.015, 0.22, M.metalLight, -0.05, 0.755, 0.08, 0.004);
  const scr = B(g, 0.32, 0.21, 0.01, M.metalLight, -0.05, 0.765, -0.04, 0.004); scr.rotation.x = -0.25;
  const l = lamp(0.45); l.position.set(-w / 2 + 0.14, 0.755, -d / 2 + 0.14); g.add(l);
  const pl = plantSmall(); pl.position.set(w / 2 - 0.12, 0.755, -d / 2 + 0.1); g.add(pl);
  return g;
}

export function officeChair() {
  const g = G();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = B(g, 0.04, 0.03, 0.3, M.metalDark, Math.sin(a) * 0.15, 0.05, Math.cos(a) * 0.15);
    leg.rotation.y = a;
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M.metalDark);
    w.position.set(Math.sin(a) * 0.29, 0.025, Math.cos(a) * 0.29); g.add(w);
  }
  Cy(g, 0.025, 0.025, 0.35, M.metalLight, 0, 0.07, 0, 10);
  B(g, 0.5, 0.08, 0.48, M.chairFab, 0, 0.42, 0, 0.035);
  const bk = B(g, 0.46, 0.55, 0.06, M.chairFab, 0, 0.55, -0.24, 0.03); bk.rotation.x = -0.12;
  return g;
}

export function dresser(w = 1.1) {
  const g = G(), d = 0.42;
  B(g, w, 0.035, d, M.oak, 0, 0.74, 0, 0.006);
  for (const sx of [-1, 1]) B(g, 0.03, 0.74, d - 0.04, M.oak, sx * (w / 2 - 0.02), 0, 0);
  B(g, w - 0.06, 0.18, d - 0.04, M.oak, 0, 0.56, 0, 0.005);
  B(g, w - 0.1, 0.004, 0.004, M.shadowLine, 0, 0.65, d / 2 - 0.02);
  const mir = B(g, 0.62, 0.9, 0.02, CLIP(M.mirror), 0, 1.0, -d / 2 + 0.02, 0.01); mir.userData.ns = true;
  B(g, 0.66, 0.94, 0.012, CLIP(M.brass), 0, 0.98, -d / 2 + 0.006, 0.006);
  const st = G(); Cy(st, 0.18, 0.18, 0.12, M.chairFab, 0, 0.34, 0, 24); Cy(st, 0.02, 0.03, 0.34, M.brass, 0, 0, 0, 8);
  st.position.set(0, 0, 0.45); g.add(st);
  for (let i = 0; i < 3; i++) Cy(g, 0.025, 0.03, 0.1 + i * 0.03, i === 1 ? M.brass : M.ceramic, 0.3 + i * 0.07, 0.775, -0.05, 12);
  return g;
}

// ---------------------------------------------------------------- plants
function leafGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.12, 0.05, 0.13, 0.26, 0, 0.36);
  s.bezierCurveTo(-0.13, 0.26, -0.12, 0.05, 0, 0);
  return new THREE.ShapeGeometry(s, 8);
}
let LEAF = null;
export function plant({ h = 1.2, potR = 0.18, potH = 0.34, potM = M.potWhite, n = 18, leafS = 1, narrow = 1, seed = 1 } = {}) {
  LEAF ??= leafGeo();
  const R = rng(seed);
  const g = G();
  Cy(g, potR, potR * 0.78, potH, potM, 0, 0, 0, 28);
  Cy(g, potR * 0.94, potR * 0.94, 0.01, M.soil, 0, potH - 0.03, 0, 20);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + R() * 0.4;
    const t = i / n;
    const rr = 0.05 + R() * 0.22 * (0.4 + t);
    const y = potH + 0.12 + (h - potH - 0.3) * (0.15 + 0.85 * Math.pow(R(), 0.7));
    const tip = new THREE.Vector3(Math.sin(a) * rr, y, Math.cos(a) * rr);
    between(g, new THREE.Vector3(0, potH - 0.02, 0), tip, 0.006, M.stem);
    const lf = new THREE.Mesh(LEAF, R() > 0.5 ? M.leaf : M.leaf2);
    const s = (0.7 + R() * 0.6) * leafS;
    lf.scale.set(s * narrow, s, s);
    lf.position.copy(tip);
    lf.rotation.order = 'YXZ';
    lf.rotation.y = a;
    lf.rotation.x = 0.5 + R() * 0.9;
    lf.rotation.z = (R() - 0.5) * 0.6;
    g.add(lf);
  }
  return g;
}
export function plantSmall() {
  return plant({ h: 0.32, potR: 0.055, potH: 0.09, potM: M.ceramic, n: 9, leafS: 0.32, seed: 4 });
}

// ---------------------------------------------------------------- kitchen
export function counter(len, { d = 0.6, doors = true, top = M.granite, cab = M.cabinet } = {}) {
  const g = G();
  B(g, len, 0.1, d - 0.08, M.metalDark, 0, 0, -0.04);
  B(g, len, 0.76, d - 0.02, cab, 0, 0.1, -0.01, 0.006);
  if (doors) {
    const n = Math.max(1, Math.round(len / 0.6)), dw = len / n;
    for (let i = 1; i < n; i++) B(g, 0.005, 0.74, 0.005, M.shadowLine, -len / 2 + dw * i, 0.11, d / 2 - 0.02);
    B(g, len, 0.005, 0.005, M.shadowLine, 0, 0.68, d / 2 - 0.02);
    for (let i = 0; i < n; i++) B(g, Math.min(0.3, dw * 0.5), 0.014, 0.02, M.metalLight, -len / 2 + dw * (i + 0.5), 0.75, d / 2 - 0.01, 0.005);
  }
  B(g, len, 0.04, d + 0.02, top, 0, 0.86, 0, 0.004);
  return g;
}
export function upperCabinets(len, { d = 0.35, h = 0.72, y = 1.5, cab = M.cabinetUpper } = {}) {
  const g = G();
  B(g, len, h, d, CLIP(cab), 0, y, 0, 0.006);
  const n = Math.max(1, Math.round(len / 0.5)), dw = len / n;
  for (let i = 1; i < n; i++) B(g, 0.005, h - 0.02, 0.005, CLIP(M.shadowLine), -len / 2 + dw * i, y + 0.01, d / 2);
  for (let i = 0; i < n; i++) B(g, 0.016, 0.014, 0.02, CLIP(M.metalLight), -len / 2 + dw * (i + 0.5), y + 0.06, d / 2 + 0.01);
  // under-cabinet light strip
  const strip = B(g, len - 0.05, 0.01, 0.02, CLIP(M.bulb), 0, y - 0.011, d / 2 - 0.05);
  strip.userData.ns = true;
  return g;
}
export function sink() {
  const g = G();
  B(g, 0.78, 0.008, 0.46, M.steel, 0, 0.9, 0, 0.01);
  B(g, 0.72, 0.004, 0.38, M.steelDark, 0, 0.906, 0.01, 0.01);
  // faucet
  Cy(g, 0.022, 0.025, 0.06, M.chrome, 0, 0.9, -0.2, 12);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 24, Math.PI), M.chrome);
  arc.position.set(0, 1.04, -0.12); arc.rotation.y = Math.PI / 2; g.add(arc);
  Cy(g, 0.012, 0.012, 0.08, M.chrome, 0, 0.96, -0.2, 8);
  return g;
}
export function hob() {
  const g = G();
  const top = B(g, 0.72, 0.012, 0.5, M.blackGlass, 0, 0.9, 0, 0.01); top.userData.ns = true;
  for (const [x, z, r] of [[-0.2, -0.1, 0.08], [0.2, -0.1, 0.08], [-0.2, 0.12, 0.06], [0.2, 0.12, 0.07]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 24), M.metalDark);
    t.rotation.x = Math.PI / 2; t.position.set(x, 0.92, z); g.add(t);
    Cy(g, r * 0.45, r * 0.45, 0.02, M.metalDark, x, 0.912, z, 16);
  }
  // pot
  Cy(g, 0.1, 0.1, 0.13, M.steel, -0.2, 0.93, -0.1, 24);
  return g;
}
export function chimney(H = CEIL) {
  const g = G();
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.14, 4, 1), CLIP(M.steel));
  hood.rotation.y = Math.PI / 4; hood.scale.set(1.25, 1, 0.85); hood.position.set(0, 1.78, 0.03); g.add(hood);
  B(g, 0.3, H - 1.85, 0.26, CLIP(M.steel), 0, 1.85, -0.06);
  return g;
}
export function fridge() {
  const g = G();
  B(g, 0.72, 1.82, 0.7, M.steel, 0, 0.02, 0, 0.03);
  B(g, 0.7, 0.005, 0.01, M.shadowLine, 0, 1.2, 0.35);
  B(g, 0.005, 1.78, 0.01, M.shadowLine, 0, 0.04, 0.35);
  for (const sx of [-1, 1]) B(g, 0.02, 0.5, 0.03, M.metalDark, sx * 0.04, 0.8, 0.36, 0.008);
  return g;
}

// ---------------------------------------------------------------- bath
export function wc() {
  const g = G();
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(0.12 + 0.08 * Math.sin(t * Math.PI * 0.55), t * 0.38)); }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), M.ceramic);
  bowl.scale.set(1, 1, 1.35); bowl.position.z = 0.08; g.add(bowl);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), M.ceramic);
  seat.scale.set(1, 1, 1.3); seat.position.set(0, 0.395, 0.08); g.add(seat);
  B(g, 0.4, 0.4, 0.18, M.ceramic, 0, 0.36, -0.2, 0.04);
  B(g, 0.06, 0.012, 0.03, M.chrome, 0.1, 0.76, -0.2, 0.004);
  return g;
}
export function vanity({ w = 0.6, mirror = true, wallM = true } = {}) {
  const g = G(), d = 0.46;
  B(g, w, 0.4, d, M.walnut, 0, 0.42, 0, 0.012);
  B(g, w + 0.02, 0.03, d + 0.02, M.marble, 0, 0.82, 0, 0.006);
  const basin = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.ceramic);
  basin.material = M.ceramicDS; basin.scale.set(1, 0.6, 0.78); basin.position.set(0, 0.97, 0.02); g.add(basin);
  Cy(g, 0.016, 0.016, 0.22, M.chrome, 0, 0.85, -d / 2 + 0.05, 10);
  B(g, 0.024, 0.024, 0.12, M.chrome, 0, 1.05, -d / 2 + 0.11);
  if (mirror) {
    const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 48), CLIP(M.mirror));
    mg.rotation.x = Math.PI / 2; mg.position.set(0, 1.55, -d / 2 + 0.015); mg.userData.ns = true; g.add(mg);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 48), CLIP(M.brass));
    ring.position.set(0, 1.55, -d / 2 + 0.02); g.add(ring);
  }
  return g;
}
export function shower(w, d, { H = CEIL } = {}) {
  // local: back wall at z=-d/2 ; glass screen on the +z edge (partial)
  const g = G();
  const gl = B(g, w * 0.55, 1.95, 0.01, CLIP(M.glass), -w / 2 + w * 0.275, 0.02, d / 2);
  gl.userData.ns = true;
  B(g, w * 0.55, 0.02, 0.03, CLIP(M.metalDark), -w / 2 + w * 0.275, 1.97, d / 2);
  B(g, 0.02, 1.97, 0.03, CLIP(M.metalDark), -w / 2 + w * 0.55, 0.0, d / 2);
  const kerb = B(g, w, 0.03, 0.06, M.marble, 0, 0, d / 2); kerb.userData.ns = true;
  // rain head + arm
  B(g, 0.02, 0.02, 0.3, CLIP(M.chrome), 0, 2.12, -d / 2 + 0.15);
  const head = Cy(g, 0.12, 0.12, 0.012, CLIP(M.chrome), 0, 2.08, -d / 2 + 0.3, 32);
  Cy(g, 0.04, 0.04, 0.03, CLIP(M.chrome), 0, 1.05, -d / 2 + 0.01, 16).rotation.x = Math.PI / 2;
  const drain = B(g, 0.12, 0.004, 0.12, M.steel, 0, 0.0, 0);
  drain.userData.ns = true;
  return g;
}
export function towelRail() {
  const g = G();
  B(g, 0.5, 0.02, 0.02, CLIP(M.chrome), 0, 1.3, 0.04);
  B(g, 0.44, 0.34, 0.03, CLIP(M.towel), 0, 1.0, 0.055, 0.012);
  return g;
}

export function washer() {
  const g = G();
  B(g, 0.6, 0.85, 0.58, M.ceramic, 0, 0, 0, 0.03);
  B(g, 0.58, 0.1, 0.01, M.metalLight, 0, 0.72, 0.29);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 10, 36), M.metalLight);
  ring.position.set(0, 0.42, 0.3); g.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), M.blackGlass);
  glass.position.set(0, 0.42, 0.296); g.add(glass);
  Cy(g, 0.025, 0.025, 0.02, M.metalDark, 0.2, 0.75, 0.3, 16).rotation.x = Math.PI / 2;
  return g;
}

export function acUnit() {
  const g = G();
  B(g, 0.92, 0.3, 0.22, CLIP(M.ceramic), 0, 2.32, 0.11, 0.05);
  B(g, 0.8, 0.01, 0.01, CLIP(M.metalLight), 0, 2.36, 0.222);
  return g;
}

export function artFrame(map, w = 0.9, h = 0.65) {
  const g = G();
  B(g, w + 0.05, h + 0.05, 0.03, CLIP(M.frame), 0, 0, 0.015, 0.004);
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  const cv = B(g, w, h, 0.012, CLIP(m), 0, 0.025, 0.031);
  cv.userData.ns = true;
  return g;
}

// ---------------------------------------------------------------- balcony
export function bistroTable() {
  const g = G();
  Cy(g, 0.32, 0.32, 0.03, M.walnut, 0, 0.7, 0, 36);
  Cy(g, 0.025, 0.025, 0.68, M.metalDark, 0, 0.02, 0, 10);
  Cy(g, 0.2, 0.22, 0.02, M.metalDark, 0, 0, 0, 24);
  const cup = Cy(g, 0.04, 0.035, 0.08, M.ceramic, 0.08, 0.73, 0.05, 14);
  return g;
}
export function balconyChair() {
  const g = G();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = B(g, 0.02, 0.44, 0.02, M.metalDark, sx * 0.2, 0, sz * 0.2);
    leg.rotation.z = sx * 0.06;
  }
  B(g, 0.46, 0.05, 0.46, M.wicker, 0, 0.42, 0, 0.02);
  const bk = B(g, 0.46, 0.42, 0.04, M.wicker, 0, 0.47, -0.22, 0.02); bk.rotation.x = -0.18;
  const cu = B(g, 0.4, 0.06, 0.4, M.teal, 0, 0.47, 0.02, 0.03);
  return g;
}

// ---------------------------------------------------------------- ceiling
export function ceilingFan(H = CEIL) {
  const g = G();
  const rod = Math.max(0.35, H - 2.7); // downrod keeps the blades near 2.65 m
  Cy(g, 0.012, 0.012, rod, M.metalLight, 0, H - rod, 0, 8);
  const rot = G(); rot.position.y = H - rod - 0.07;
  Cy(rot, 0.1, 0.08, 0.09, M.metalLight, 0, 0, 0, 24);
  for (let i = 0; i < 3; i++) {
    const arm = G(); arm.rotation.y = (i / 3) * Math.PI * 2;
    const bl = B(arm, 0.12, 0.008, 0.62, M.oak, 0, 0.03, 0.42, 0.004);
    bl.rotation.z = 0.08;
    rot.add(arm);
  }
  g.add(rot);
  fans.push(rot);
  return g;
}
export function downlight(H = CEIL) {
  const g = G();
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 20), M.bulb);
  d.position.y = H - 0.004; d.userData.ns = true; g.add(d);
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.008, 6, 20), M.metalLight);
  r.rotation.x = Math.PI / 2; r.position.y = H - 0.004; g.add(r);
  return g;
}
