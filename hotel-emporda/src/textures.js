// Procedural textures (no external image files needed).
// Every texture is drawn on a canvas so the whole viewer stays self-contained.
import * as THREE from 'three';

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(canvas, { srgb = true, rotate = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (rotate) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; }
  return t;
}

function grain(g, w, h, r, { dark, light, lines = 260, bands = 40 }) {
  for (let i = 0; i < bands; i++) {
    const x = r() * w, bw = 4 + r() * 34;
    g.fillStyle = r() < 0.55 ? dark : light;
    g.globalAlpha = 0.06 + r() * 0.12;
    g.fillRect(x, 0, bw, h);
  }
  g.lineWidth = 1;
  for (let i = 0; i < lines; i++) {
    const x = r() * w;
    g.strokeStyle = r() < 0.7 ? dark : light;
    g.globalAlpha = 0.06 + r() * 0.22;
    g.beginPath(); g.moveTo(x, 0);
    const amp = 0.5 + r() * 2.5, f = 0.004 + r() * 0.02, ph = r() * 6;
    for (let y = 0; y <= h; y += 8) g.lineTo(x + Math.sin(y * f + ph) * amp, y);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Straight-grained veneer (grain runs vertically on the canvas). 1 tile = 1 m. */
export function woodCanvas({ base, dark, light, seed = 1, seams = 0 }) {
  const [c, g] = makeCanvas(512, 512);
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  grain(g, 512, 512, r, { dark, light });
  if (seams) {                       // vertical panel joints (wainscot)
    g.fillStyle = 'rgba(20,8,2,0.55)';
    for (let i = 0; i < seams; i++) g.fillRect(Math.round(i * 512 / seams), 0, 2, 512);
  }
  return c;
}

/** Floor planks: light beech-like boards, 1 tile = 1.2 m. */
export function planksCanvas({ base = '#d8b98e', dark = '#b38f63', light = '#ead2ae', seed = 7 }) {
  const [c, g] = makeCanvas(1024, 1024);
  const r = rng(seed);
  const cols = 6, cw = 1024 / cols;
  for (let i = 0; i < cols; i++) {
    let y = -r() * 700;
    while (y < 1024) {
      const len = 500 + r() * 500;
      const tone = (r() - 0.5) * 22;
      g.save();
      g.beginPath(); g.rect(i * cw, y, cw, len); g.clip();
      g.fillStyle = base; g.fillRect(i * cw, y, cw, len);
      g.fillStyle = tone > 0 ? `rgba(255,240,215,${tone / 90})` : `rgba(90,55,25,${-tone / 90})`;
      g.fillRect(i * cw, y, cw, len);
      g.translate(i * cw, y);
      grain(g, cw, len, r, { dark, light, lines: 50, bands: 8 });
      g.restore();
      g.fillStyle = 'rgba(70,45,20,0.45)';
      g.fillRect(i * cw, y, cw, 2);
      y += len;
    }
    g.fillStyle = 'rgba(70,45,20,0.45)';
    g.fillRect(i * cw, 0, 2, 1024);
  }
  return c;
}

/** Square tiles with grout. `n` tiles per canvas. */
export function tilesCanvas({ base, grout, n = 4, seed = 3, vary = 10 }) {
  const [c, g] = makeCanvas(512, 512);
  const r = rng(seed);
  const s = 512 / n;
  g.fillStyle = grout; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = base; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    const v = (r() - 0.5) * vary;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 100})` : `rgba(0,0,0,${-v / 100})`;
    g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
  }
  return c;
}

/** Chenille / weave fabric. `ribs` = 'v' (vertical ribbing) or 'x' (weave). */
export function fabricCanvas({ base, seed = 5, ribs = 'v', contrast = 0.22 }) {
  const N = 256;
  const [c, g] = makeCanvas(N, N);
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, N, N);
  const img = g.getImageData(0, 0, N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    let k = (r() - 0.5) * 30;
    if (ribs === 'v') k += (x % 4 < 2 ? 1 : -1) * 40 * contrast + Math.sin(y * 0.9 + x) * 6;
    else k += ((x % 6 < 3) !== (y % 6 < 3) ? 1 : -1) * 40 * contrast;
    d[i] += k; d[i + 1] += k; d[i + 2] += k;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** TV welcome screen. */
export function tvScreenCanvas(lines) {
  const [c, g] = makeCanvas(512, 288);
  const grd = g.createLinearGradient(0, 0, 512, 288);
  grd.addColorStop(0, '#1b2a3a'); grd.addColorStop(1, '#3c2f22');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 288);
  g.fillStyle = '#c9a76c'; g.fillRect(206, 70, 100, 2);
  g.textAlign = 'center';
  g.fillStyle = '#f3e7d2';
  g.font = '600 34px Georgia, serif'; g.fillText(lines[0], 256, 125);
  g.font = '400 20px sans-serif'; g.fillStyle = '#d8c7a8'; g.fillText(lines[1], 256, 165);
  g.font = '400 15px sans-serif'; g.fillStyle = '#a99a80'; g.fillText(lines[2], 256, 215);
  return c;
}
