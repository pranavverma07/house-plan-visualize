import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function tex(c, { srgb = true, rep = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// height canvas (white = high) -> tangent space normal map
export function normalFromHeight(hc, strength = 2) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h);
  const og = out.getContext('2d');
  const img = og.createImageData(w, h);
  const d = img.data;
  const H = (x, y) => src[((((y + h) % h) * w) + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      d[i] = (dx / l * 0.5 + 0.5) * 255;
      d[i + 1] = (dy / l * 0.5 + 0.5) * 255;
      d[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  return tex(out, { srgb: false });
}

const hex = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;

// Large-format vitrified / marble look tiles
export function tileSet({ size = 1024, n = 2, base = [236, 231, 222], vary = 6, grout = [196, 189, 177], gw = 3, veins = 26, veinCol = [150, 140, 128], veinAlpha = 0.09, speck = 0, seed = 3, rough = [70, 225] }) {
  const R = rng(seed);
  const c = canvas(size), g = c.getContext('2d');
  const hc = canvas(size), hg = hc.getContext('2d');
  const rc = canvas(size), rg = rc.getContext('2d');
  g.fillStyle = hex(...grout); g.fillRect(0, 0, size, size);
  hg.fillStyle = '#000'; hg.fillRect(0, 0, size, size);
  rg.fillStyle = hex(rough[1], rough[1], rough[1]); rg.fillRect(0, 0, size, size);
  const ts = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * ts + gw / 2, y = j * ts + gw / 2, s = ts - gw;
    const v = (R() - 0.5) * vary;
    g.fillStyle = hex(base[0] + v, base[1] + v, base[2] + v);
    g.fillRect(x, y, s, s);
    // subtle cloudiness
    for (let k = 0; k < 14; k++) {
      const gx = x + R() * s, gy = y + R() * s, rr = s * (0.15 + R() * 0.4);
      const grd = g.createRadialGradient(gx, gy, 0, gx, gy, rr);
      const dv = (R() - 0.5) * 10;
      const cc = `${base[0] + dv},${base[1] + dv},${base[2] + dv}`;
      grd.addColorStop(0, `rgba(${cc},0.5)`);
      grd.addColorStop(1, `rgba(${cc},0)`);
      g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
      g.fillStyle = grd; g.fillRect(x, y, s, s); g.restore();
    }
    // veins
    g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
    for (let k = 0; k < veins; k++) {
      g.strokeStyle = `rgba(${veinCol[0]},${veinCol[1]},${veinCol[2]},${veinAlpha * (0.4 + R())})`;
      g.lineWidth = 0.6 + R() * 1.8;
      g.beginPath();
      let px = x + R() * s, py = y + R() * s;
      g.moveTo(px, py);
      for (let q = 0; q < 4; q++) {
        const nx = px + (R() - 0.3) * s * 0.6, ny = py + (R() - 0.5) * s * 0.5;
        g.quadraticCurveTo(px + (R() - 0.5) * s * 0.3, py + (R() - 0.5) * s * 0.3, nx, ny);
        px = nx; py = ny;
      }
      g.stroke();
    }
    for (let k = 0; k < speck; k++) {
      const dv = (R() - 0.5) * 60;
      g.fillStyle = `rgba(${base[0] + dv},${base[1] + dv},${base[2] + dv},0.5)`;
      g.fillRect(x + R() * s, y + R() * s, 1.5, 1.5);
    }
    g.restore();
    hg.fillStyle = '#fff'; hg.fillRect(x, y, s, s);
    rg.fillStyle = hex(rough[0], rough[0], rough[0]); rg.fillRect(x, y, s, s);
  }
  hg.filter = 'blur(1px)'; hg.drawImage(hc, 0, 0); hg.filter = 'none';
  const map = tex(c);
  const normalMap = normalFromHeight(hc, 3);
  const roughnessMap = tex(rc, { srgb: false });
  return { map, normalMap, roughnessMap };
}

export function wood({ w = 512, h = 512, base = [176, 132, 92], dark = [120, 82, 52], seed = 5, planks = 0, lines = 90 }) {
  const R = rng(seed);
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = hex(...base); g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++) {
    const y = R() * h, a = 0.05 + R() * 0.18, amp = 2 + R() * 8, f = 0.004 + R() * 0.01, ph = R() * 10;
    g.strokeStyle = `rgba(${dark[0]},${dark[1]},${dark[2]},${a})`;
    g.lineWidth = 0.5 + R() * 2.5;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const yy = y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph) * amp * 0.3;
      x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
    }
    g.stroke();
  }
  for (let i = 0; i < 6; i++) { // knots / tone patches
    const x = R() * w, y = R() * h;
    const grd = g.createRadialGradient(x, y, 0, x, y, 30 + R() * 60);
    grd.addColorStop(0, `rgba(${dark[0]},${dark[1]},${dark[2]},0.12)`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }
  if (planks) {
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      g.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.06})`;
      g.fillRect(0, i * ph, w, ph);
      g.fillStyle = 'rgba(40,25,15,0.55)';
      g.fillRect(0, i * ph, w, 2);
      const off = R() * w;
      g.fillRect(off, i * ph, 2, ph);
    }
  }
  return tex(c);
}

export function granite({ size = 512, base = [24, 24, 26], seed = 9 }) {
  const R = rng(seed);
  const c = canvas(size), g = c.getContext('2d');
  g.fillStyle = hex(...base); g.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const t = R();
    const col = t < 0.6 ? [60, 60, 64] : t < 0.85 ? [110, 108, 112] : t < 0.95 ? [170, 165, 160] : [140, 110, 70];
    g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.35 + R() * 0.5})`;
    const s = 0.8 + R() * 2.6;
    g.fillRect(R() * size, R() * size, s, s * (0.6 + R()));
  }
  return tex(c);
}

export function fabric({ size = 256, seed = 11, contrast = 18 }) {
  const R = rng(seed);
  const c = canvas(size), g = c.getContext('2d');
  g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.05})`; g.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 2) {
    g.fillStyle = `rgba(255,255,255,${0.03 + R() * 0.05})`; g.fillRect(x, 0, 1, size);
  }
  for (let i = 0; i < 2500; i++) {
    const v = 200 + (R() - 0.5) * contrast * 2;
    g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(R() * size, R() * size, 1, 1);
  }
  return tex(c, { rep: [3, 3] });
}

export function rug() {
  const w = 1024, h = 512;
  const R = rng(21);
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#b9b4ab'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8f877b'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44);
  g.strokeStyle = '#d9d3c8'; g.lineWidth = 3; g.strokeRect(42, 42, w - 84, h - 84);
  g.save(); g.beginPath(); g.rect(50, 50, w - 100, h - 100); g.clip();
  const cols = ['#9c958a', '#cfc8bc', '#7f8a86', '#a6705a'];
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = cols[i % cols.length]; g.globalAlpha = 0.55; g.lineWidth = 2 + R() * 6;
    g.beginPath();
    const y = R() * h;
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + (R() - 0.5) * 300, w * 0.7, y + (R() - 0.5) * 300, w, y + (R() - 0.5) * 120);
    g.stroke();
  }
  g.restore(); g.globalAlpha = 1;
  for (let i = 0; i < 40000; i++) {
    const v = R() * 255;
    g.fillStyle = `rgba(${v},${v},${v},0.06)`; g.fillRect(R() * w, R() * h, 2, 2);
  }
  return tex(c);
}

export function deck() {
  const s = 512, R = rng(31);
  const c = canvas(s), g = c.getContext('2d');
  const n = 6, pw = s / n;
  for (let i = 0; i < n; i++) {
    const v = (R() - 0.5) * 24;
    g.fillStyle = hex(150 + v, 112 + v, 80 + v);
    g.fillRect(i * pw, 0, pw, s);
    for (let k = 0; k < 18; k++) {
      g.strokeStyle = `rgba(90,60,38,${0.08 + R() * 0.12})`; g.lineWidth = 0.6 + R() * 1.4;
      const x = i * pw + R() * pw;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (R() - 0.5) * 8, s * 0.3, x + (R() - 0.5) * 8, s * 0.7, x + (R() - 0.5) * 6, s); g.stroke();
    }
    g.fillStyle = 'rgba(40,26,16,0.7)'; g.fillRect(i * pw, 0, 3, s);
  }
  return tex(c);
}

export function art(seed, palette) {
  const w = 512, h = 384, R = rng(seed);
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = palette[0]; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = palette[1 + (i % (palette.length - 1))];
    g.globalAlpha = 0.85;
    const t = R();
    g.beginPath();
    if (t < 0.4) g.arc(R() * w, R() * h, 40 + R() * 120, 0, Math.PI * 2);
    else if (t < 0.7) { g.ellipse(R() * w, R() * h, 60 + R() * 160, 20 + R() * 50, R() * 3, 0, Math.PI * 2); }
    else { const x = R() * w; g.rect(x, 0, 18 + R() * 60, h); }
    g.fill();
  }
  g.globalAlpha = 0.25;
  g.strokeStyle = '#1d1d1d'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, h * (0.3 + R() * 0.4));
  g.bezierCurveTo(w * 0.3, R() * h, w * 0.6, R() * h, w, h * R()); g.stroke();
  g.globalAlpha = 1;
  return tex(c);
}

export function noiseTex(size = 256, base = 128, amt = 40, seed = 41) {
  const R = rng(seed);
  const c = canvas(size), g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = base + (R() - 0.5) * amt;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { srgb: false });
}

export function radialAlpha() {
  const s = 512, c = canvas(s), g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s / 2);
  grd.addColorStop(0, '#fff'); grd.addColorStop(0.55, '#bbb'); grd.addColorStop(1, '#000');
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function skyTex(top, mid, bottom) {
  const c = canvas(4, 512), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, top); grd.addColorStop(0.55, mid); grd.addColorStop(1, bottom);
  g.fillStyle = grd; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function screenTex() {
  const w = 512, h = 288, c = canvas(w, h), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#0f1a2b'); grd.addColorStop(0.5, '#1e3a52'); grd.addColorStop(1, '#0c1420');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.5;
  const g2 = g.createRadialGradient(w * 0.7, h * 0.35, 5, w * 0.7, h * 0.35, 140);
  g2.addColorStop(0, '#f2b880'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = g2; g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
  g.fillStyle = '#0a0f16';
  g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.72); g.lineTo(w * 0.25, h * 0.55); g.lineTo(w * 0.45, h * 0.7); g.lineTo(w * 0.7, h * 0.5); g.lineTo(w, h * 0.68); g.lineTo(w, h); g.fill();
  return tex(c);
}

// block-print style fabric for the deewan mattress
export function print() {
  const s = 256, c = canvas(s), g = c.getContext('2d');
  g.fillStyle = '#e9dcc4'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#b4573a';
  for (let y = 16; y < s; y += 32) for (let x = 16; x < s; x += 32) {
    const o = (y / 32) % 2 ? 16 : 0;
    g.beginPath(); g.arc((x + o) % s, y, 6, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#2f5d62';
  for (let y = 0; y < s; y += 32) for (let x = 0; x < s; x += 32) { g.save(); g.translate(x + 16, y); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore(); }
  g.strokeStyle = '#8f3f2a'; g.lineWidth = 6; g.strokeRect(3, 3, s - 6, s - 6);
  return tex(c, { rep: [2, 1] });
}

// carved wooden lattice (jaali) with see-through holes
export function jaali() {
  const s = 256, c = canvas(s), g = c.getContext('2d');
  g.fillStyle = '#7a4a26'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(40,20,8,${Math.random() * 0.12})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 6); }
  g.globalCompositeOperation = 'destination-out';
  const n = 4, cell = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = i * cell + cell / 2, cy = j * cell + cell / 2;
    for (let k = 0; k < 4; k++) {           // four petals
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      g.beginPath(); g.ellipse(cx + Math.cos(a) * cell * 0.22, cy + Math.sin(a) * cell * 0.22, cell * 0.17, cell * 0.08, a, 0, Math.PI * 2); g.fill();
    }
    g.beginPath(); g.arc(cx, cy, cell * 0.06, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(i * cell, j * cell + cell * 0.12); g.lineTo(i * cell + cell * 0.12, j * cell); g.lineTo(i * cell + cell * 0.24, j * cell + cell * 0.12); g.lineTo(i * cell + cell * 0.12, j * cell + cell * 0.24); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  return tex(c, { rep: [1, 2] });
}

// floor rangoli
export function rangoli() {
  const s = 512, c = canvas(s), g = c.getContext('2d');
  const cx = s / 2, cols = ['#e2462f', '#f2b33d', '#2f8f6b', '#d43d8f', '#ffffff', '#f07a22'];
  for (let r = 6; r >= 1; r--) {
    const rad = (r / 6) * s * 0.48, petals = 8 + r * 2;
    g.fillStyle = cols[r % cols.length];
    g.beginPath();
    for (let i = 0; i <= petals * 2; i++) {
      const a = (i / (petals * 2)) * Math.PI * 2, rr = i % 2 ? rad : rad * 0.86;
      i ? g.lineTo(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr) : g.moveTo(cx + rr, cx);
    }
    g.fill();
  }
  g.fillStyle = '#fff';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * s * 0.3, cx + Math.sin(a) * s * 0.3, 6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#f2b33d'; g.beginPath(); g.arc(cx, cx, s * 0.06, 0, Math.PI * 2); g.fill();
  return tex(c);
}
