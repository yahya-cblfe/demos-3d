// Building engine: blueprint → construction → exploded floors → explore.
// Reusable for any client: everything specific lives in buildings/<id>.js.
// Only three.js (vendored) is used: no GSAP, no CDN, no build step.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s) => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const LANGS = ['es', 'ca', 'en'];
const SLAB = 0.25;
const NO_SHADOW = new Set(['glass', 'glass_lit', 'glow', 'curtain', 'ao_v', 'cheek', 'backing', 'backing_room']);          // slab thickness (belongs to the floor above it)
const CUT = 1.3;            // cutaway height in the exploded / plan views

const UI = {
  es: { book: 'Reservar', explore: 'Explorar el hotel', skip: 'Saltar al modelo', back: 'Volver a la historia', all: 'Todo el edificio',
    enter: 'Ver en 3D', room: 'Habitación', hint: 'Arrastra para girar · Toca una zona', note: 'Distribución orientativa',
    loading: 'Dibujando el plano…', close: 'Cerrar', scroll: 'Desliza' },
  ca: { book: 'Reservar', explore: 'Explorar l’hotel', skip: 'Saltar al model', back: 'Tornar a la història', all: 'Tot l’edifici',
    enter: 'Veure en 3D', room: 'Habitació', hint: 'Arrossega per girar · Toca una zona', note: 'Distribució orientativa',
    loading: 'Dibuixant el plànol…', close: 'Tancar', scroll: 'Llisca' },
  en: { book: 'Book now', explore: 'Explore the hotel', skip: 'Skip to the model', back: 'Back to the story', all: 'Whole building',
    enter: 'View in 3D', room: 'Room', hint: 'Drag to rotate · Tap an area', note: 'Indicative layout',
    loading: 'Drawing the plan…', close: 'Close', scroll: 'Scroll' },
};

// floor colours per zone kind (plan view)
const KIND = {
  room: '#d8bf9c', corridor: '#ece6dc', core: '#bdb6aa', lobby: '#e4d7c2', lounge: '#d9c6a8',
  restaurant: '#d6bd9d', service: '#cfc9bf', bar: '#c9aa86',   // calm sand tones: a saturated slab reads as a toy from above
};

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, repeatMetres, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / repeatMetres[0], 1 / repeatMetres[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function stoneTextures() {
  const r = rng(7);
  const draw = (bump) => (g, w, h) => {
    g.fillStyle = bump ? '#202020' : '#6b5a48'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, rx = 14 + r() * 26, ry = 9 + r() * 15;
      const tone = 0.75 + r() * 0.5;
      const base = [[150, 125, 98], [128, 112, 96], [170, 148, 118], [112, 96, 80], [158, 140, 122]][Math.floor(r() * 5)];
      g.fillStyle = bump ? `rgb(${120 + r() * 120 | 0},${120 + r() * 120 | 0},${120 + r() * 120 | 0})`
        : `rgb(${base[0] * tone | 0},${base[1] * tone | 0},${base[2] * tone | 0})`;
      g.beginPath();
      const n = 6 + (r() * 4 | 0);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, j = 0.75 + r() * 0.35;
        const px = x + Math.cos(a) * rx * j, py = y + Math.sin(a) * ry * j;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.fill();
      // wrap so the tile repeats seamlessly
      for (const [dx, dy] of [[w, 0], [-w, 0], [0, h], [0, -h]]) { g.save(); g.translate(dx, dy); g.fill(); g.restore(); }
    }
  };
  return { map: canvasTex(512, 512, draw(false), [2.2, 2.2]), bump: canvasTex(512, 512, draw(true), [2.2, 2.2], false) };
}
function ribbedTextures() {
  // one panel joint per tile; the facade's `joint` spacing scales the UVs
  const draw = (bump) => (g, w, h) => {
    g.fillStyle = bump ? '#909090' : '#f3f2ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = bump ? '#3a3a3a' : '#dcdad5'; g.fillRect(0, 0, 2, h);
    g.fillStyle = bump ? '#707070' : '#ebe9e4'; g.fillRect(2, 0, 2, h);
    g.fillStyle = bump ? '#b4b4b4' : '#f8f7f4'; g.fillRect(w - 2, 0, 2, h);
  };
  return { map: canvasTex(128, 32, draw(false), [1, 1]), bump: canvasTex(128, 32, draw(true), [1, 1], false) };
}
function shutterTexture() {
  // Fine timber grain and 38 mm louvres, filtered as a texture at street distance.
  const random = rng(31);
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#b48a5b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const x = random() * w, y = random() * h;
      g.strokeStyle = random() > 0.5 ? 'rgba(70,42,22,.10)' : 'rgba(230,195,143,.12)';
      g.lineWidth = 0.5 + random(); g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + 2, y + 12, x - 2, y + 25, x, y + 45 + random() * 60); g.stroke();
    }
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = 'rgba(55,33,17,.42)'; g.fillRect(15, y, w - 30, 3);
      g.fillStyle = 'rgba(242,213,170,.22)'; g.fillRect(15, y + 3, w - 30, 2);
    }
    g.fillStyle = 'rgba(76,48,26,.18)'; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h);
  }, [0.6, 1.2]);
}
// fill: stretch (or condense) the text horizontally so it runs the whole width at full height
function signCanvas(text, color, aspect, font, W = 2048, fill = false) {
  const H = Math.max(32, Math.min(1024, Math.round(W / aspect)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const spaced = text.split('').join(String.fromCharCode(8202));
  let px = H * 0.92;
  g.font = font.replace('{px}', px);
  const metrics = g.measureText(spaced);
  px *= H * 0.9 / Math.max(1, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent);
  g.font = font.replace('{px}', px);
  const tw = g.measureText(spaced).width;
  if (fill) g.setTransform((W * 0.98) / tw, 0, 0, 1, W / 2, 0);
  else if (tw > W * 0.98) { px *= (W * 0.98) / tw; g.font = font.replace('{px}', px); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const fm = g.measureText(spaced);
  g.fillStyle = color; g.fillText(spaced, fill ? 0 : W / 2, (H + fm.actualBoundingBoxAscent - fm.actualBoundingBoxDescent) / 2);
  return c;
}
// channel letters: the text mask turned into a solid (front face + side walls), local x = right, y = up, z = out
function lettersGeo(text, aspect, font, w, ht, depth, fill = false) {
  const W = Math.min(900, Math.round(w / 0.012)), c = signCanvas(text, '#000', aspect, font, W, fill), H = c.height;
  const a = c.getContext('2d').getImageData(0, 0, W, H).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 110;
  const cx = w / W, cy = ht / H, P = [], N = [], U = [];
  const quad = (v, n) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); N.push(...n); U.push(0, 0); } };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!on(x, y)) continue;
    const x0 = -w / 2 + x * cx, x1 = x0 + cx, y1 = ht / 2 - y * cy, y0 = y1 - cy;
    let xe = x; while (xe + 1 < W && on(xe + 1, y) && on(xe + 1, y - 1) === on(x, y - 1)) xe++;
    quad([[x0, y0, depth], [-w / 2 + (xe + 1) * cx, y0, depth], [-w / 2 + (xe + 1) * cx, y1, depth], [x0, y1, depth]], [0, 0, 1]);
    for (let k = x; k <= xe; k++) {
      const a0 = -w / 2 + k * cx, a1 = a0 + cx;
      if (!on(k, y - 1)) quad([[a0, y1, depth], [a1, y1, depth], [a1, y1, 0], [a0, y1, 0]], [0, 1, 0]);
      if (!on(k, y + 1)) quad([[a1, y0, depth], [a0, y0, depth], [a0, y0, 0], [a1, y0, 0]], [0, -1, 0]);
      if (!on(k - 1, y)) quad([[a0, y0, depth], [a0, y1, depth], [a0, y1, 0], [a0, y0, 0]], [-1, 0, 0]);
      if (!on(k + 1, y)) quad([[a1, y1, depth], [a1, y0, depth], [a1, y0, 0], [a1, y1, 0]], [1, 0, 0]);
    }
    x = xe;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}
function signTexture(text, color = '#3a3634', aspect = 4, font = '800 {px}px Assistant, Arial, sans-serif', fill = false) {
  const c = signCanvas(text, color, aspect, font, 2048, fill);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// free-standing totem: panel colour, a large disc, text lines separated by '|'
function totemTexture(sg) {
  const W = 1024, H = Math.round(1024 * sg.h / sg.w);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = sg.panel; g.fillRect(0, 0, W, H);
  g.fillStyle = sg.disc; g.beginPath(); g.ellipse(W * 0.47, H * 0.56, W * 0.42, H * 0.52, 0, 0, Math.PI * 2); g.fill();
  const lines = sg.text.split('|');
  g.fillStyle = sg.color || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const px = Math.min(H / (lines.length + 1.2), W / 6.2);
  g.font = `700 ${px}px Assistant, Arial, sans-serif`;
  lines.forEach((l, i) => g.fillText(l, W * 0.5, H * 0.56 + (i - (lines.length - 1) / 2) * px * 1.05));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function aoRamp() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#555'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'multiply';
  for (let x = 0; x < 64; x++) { const v = Math.round(226 + 29 * Math.sin(x / 64 * Math.PI) ** 2); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 64); }
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- geometry helpers
// Box with UVs in metres (so texture repeat = real size).
function boxGeo(x0, y0, z0, x1, y1, z1) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
// collects geometries per material key, merged at the end (few draw calls)
class Bucket {
  constructor() { this.map = new Map(); }
  // everything is stored non-indexed so boxes and extruded polygons merge together
  add(key, geo) {
    if (geo.index) { const g = geo.toNonIndexed(); geo.dispose(); geo = g; }
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'tangent'].includes(k)) geo.deleteAttribute(k);   // tangent: thin bars (markWire)
    geo.clearGroups();
    if (!this.map.has(key)) this.map.set(key, []); this.map.get(key).push(geo);
  }
  box(key, a, b) { this.add(key, boxGeo(a[0], a[1], a[2], b[0], b[1], b[2])); }
}

// Thin vertical bars (railings) are far thinner than a pixel from the story cameras: drawn as they are, the regular
// 0.11 m bars beat against the pixel grid into moiré arcs and shimmer while the camera moves (the corner-bay
// railings in the hero view, 21 Nov 2026). Each bar vertex carries its offset from the bar's axis (`tangent`: unit
// direction + length); the iron material's vertex shader widens a bar to at least about a pixel and fades it by
// the same factor, so it keeps its true coverage (the "phone-wire" antialiasing trick). Close up nothing changes.
// `tangent` is used because BufferGeometry.applyMatrix4 turns it with the block frame when floors are batched.
function markWire(g) {
  const p = g.attributes.position; g.computeBoundingBox();
  const cx = (g.boundingBox.min.x + g.boundingBox.max.x) / 2, cz = (g.boundingBox.min.z + g.boundingBox.max.z) / 2;
  const t = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) - cx, dz = p.getZ(i) - cz, l = Math.hypot(dx, dz);
    if (l > 1e-6) t.set([dx / l, 0, dz / l, l], i * 4);
  }
  g.setAttribute('tangent', new THREE.BufferAttribute(t, 4));
  return g;
}
const WIRE_PX = { value: 1000 };   // drawing-buffer height in pixels, set before each render
function wireShader(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWirePx = WIRE_PX;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tangent;\nuniform float uWirePx;\nvarying float vWireFade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vWireFade = 1.;
      if (tangent.w > 0.) {
        vec3 axis = transformed - tangent.xyz * tangent.w;
        float dist = max(-(modelViewMatrix * vec4(axis, 1.)).z, 0.01);
        float px = 2. * dist / (projectionMatrix[1][1] * uWirePx);   // one pixel in metres at the bar
        float k = max(1., 0.6 * px / (tangent.w * 0.7071));           // half-width at least 0.6 px
        transformed = axis + tangent.xyz * tangent.w * k;
        vWireFade = 1. / k;
      }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWireFade;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= vWireFade;');
  };
  m.customProgramCacheKey = () => 'wire-aa';
}

// Remove the part of each triangle inside a solid box. Used at stone fins: the
// cornice terminates at the fin instead of laying a second face on its surface.
// Interpolate UVs/normals at cuts; this runs only once, before material merging.
function outsideBox(geo, bounds) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  // 21 Nov 2026: the thin-bar data (`tangent`, see markWire) is carried through the cut too
  const attrs = ['position', 'normal', 'uv', ...(g.attributes.tangent ? ['tangent'] : [])], sizes = attrs.map(a => g.attributes[a].itemSize), out = attrs.map(() => []);
  const planes = [0, 1, 2].flatMap(axis => [[axis, 1, bounds[axis] - 0.0001], [axis, -1, -bounds[axis + 3] - 0.0001]]);
  const emit = poly => { for (let j = 1; j < poly.length - 1; j++) for (const v of [poly[0], poly[j], poly[j + 1]]) {
    let off = 0; sizes.forEach((n, k) => { out[k].push(...v.slice(off, off + n)); off += n; });
  } };
  for (let i = 0; i < g.attributes.position.count; i += 3) {
    let poly = [0, 1, 2].map(j => attrs.flatMap((a, k) => Array.from(g.attributes[a].array.slice((i + j) * sizes[k], (i + j + 1) * sizes[k]))));
    for (const [axis, sign, limit] of planes) {
      if (!poly.length) break;
      const inside = [], outside = [];
      for (let j = 0; j < poly.length; j++) {
        const a = poly[j], b = poly[(j + 1) % poly.length], da = sign * a[axis] - limit, db = sign * b[axis] - limit;
        (da >= 0 ? inside : outside).push(a);
        if ((da >= 0) !== (db >= 0)) { const t = da / (da - db), v = a.map((x, k) => x + (b[k] - x) * t); inside.push(v); outside.push(v); }
      }
      emit(outside); poly = inside;
    }
  }
  const result = new THREE.BufferGeometry();
  attrs.forEach((a, k) => result.setAttribute(a, new THREE.Float32BufferAttribute(out[k], sizes[k])));
  if (g !== geo) g.dispose(); geo.dispose(); return result;
}

// ---------------------------------------------------------------- block outlines
// A block is either a rectangle (`size: [w, d]`) or a polygon (`poly: [[x, z], ...]`),
// both in the block's local frame. Each outline edge carries: p0 (start), u (unit
// direction), n (unit outward normal), len, the usable range s0..s1 and the keys
// a config can use for it in `facades`, `roof.overhang`, `sign.side`:
//   rectangle: 'S' | 'z0' (z = 0), 'N' | 'z1' (z = d), 'W' | 'x0' (x = 0), 'E' | 'x1' (x = w)
//   polygon:   the edge index as a string ('0' = poly[0] → poly[1], ...), then the
//              compass-like side of its outward normal in the block frame (S = -z, N = +z, W = -x, E = +x).
function inPoly(p, P) {
  let r = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) r = !r;
  }
  return r;
}
const sideOf = (n) => (Math.abs(n[1]) >= Math.abs(n[0]) ? (n[1] < 0 ? 'S' : 'N') : (n[0] < 0 ? 'W' : 'E'));
function ringEdges(P, keysOf) {
  return P.map((p0, i) => {
    const p1 = P[(i + 1) % P.length];
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], len = Math.hypot(dx, dz) || 1e-6;
    const u = [dx / len, dz / len];
    let n = [u[1], -u[0]];
    if (inPoly([(p0[0] + p1[0]) / 2 + n[0] * 0.02, (p0[1] + p1[1]) / 2 + n[1] * 0.02], P)) n = [-n[0], -n[1]];
    return { p0, p1, u, n, len, s0: 0, s1: len, keys: keysOf ? keysOf(i, n) : [String(i), sideOf(n)] };
  });
}
// Fillet the polygon corners listed in `round: [{ at: vertex index, r: radius, steps?: n }]`.
// The corner is replaced by a tangent arc of n short edges. Edges keep the key of the original
// edge they belong to; the arc edges get the key 'r<vertex>' (e.g. facades: { r1: ... }).
function roundPoly(P, round) {
  const rd = new Map((round || []).map((c) => [c.at, c]));
  const pts = [], keys = [], n = P.length;
  P.forEach((V, k) => {
    const c = rd.get(k);
    if (!c) { pts.push([V[0], V[1]]); keys.push(String(k)); return; }
    const A0 = P[(k - 1 + n) % n], B0 = P[(k + 1) % n];
    const li = Math.hypot(V[0] - A0[0], V[1] - A0[1]), lo = Math.hypot(B0[0] - V[0], B0[1] - V[1]);
    const ui = [(V[0] - A0[0]) / li, (V[1] - A0[1]) / li], uo = [(B0[0] - V[0]) / lo, (B0[1] - V[1]) / lo];
    const phi = Math.acos(clamp(ui[0] * uo[0] + ui[1] * uo[1], -1, 1));
    if (phi < 1e-3) { pts.push([V[0], V[1]]); keys.push(String(k)); return; }
    let r = c.r, T = r * Math.tan(phi / 2);
    const Tmax = 0.95 * Math.min(li, lo);
    if (T > Tmax) { T = Tmax; r = T / Math.tan(phi / 2); }
    const A = [V[0] - ui[0] * T, V[1] - ui[1] * T];
    const sg = Math.sign(ui[0] * uo[1] - ui[1] * uo[0]) || 1;
    const ctr = [A[0] + sg * -ui[1] * r, A[1] + sg * ui[0] * r];
    const a0 = Math.atan2(A[1] - ctr[1], A[0] - ctr[0]), steps = c.steps ?? 12;
    for (let i = 0; i < steps; i++) {
      const a = a0 + sg * phi * (i / steps);
      pts.push([ctr[0] + Math.cos(a) * r, ctr[1] + Math.sin(a) * r]); keys.push('r' + k);
    }
    pts.push([V[0] + uo[0] * T, V[1] + uo[1] * T]); keys.push(String(k));
  });
  return { pts, keys };
}
function blockShape(B) {
  if (B.poly) {
    const { pts: poly, keys } = roundPoly(B.poly, B.round);
    const kf = (i, n) => [keys[i], sideOf(n)];
    return { rect: false, poly, edges: ringEdges(poly, kf), ring: ringEdges(poly, kf) };
  }
  const [W, D] = B.size, t = 0.3;
  const poly = [[0, 0], [W, 0], [W, D], [0, D]];
  const RK = [['S', 'z0'], ['E', 'x1'], ['N', 'z1'], ['W', 'x0']];
  return {
    rect: true, W, D, poly, ring: ringEdges(poly, (i) => RK[i]),
    // same order, extents and wall ranges as the original rectangle code
    edges: [
      { keys: ['S', 'z0'], p0: [0, 0], u: [1, 0], n: [0, -1], len: W, s0: 0, s1: W },
      { keys: ['N', 'z1'], p0: [0, D], u: [1, 0], n: [0, 1], len: W, s0: 0, s1: W },
      { keys: ['W', 'x0'], p0: [0, 0], u: [0, 1], n: [-1, 0], len: D, s0: t, s1: D - t },
      { keys: ['E', 'x1'], p0: [W, 0], u: [0, 1], n: [1, 0], len: D, s0: t, s1: D - t },
    ],
  };
}
// value of a per-edge option: a number, or { <edge key>: number, default: number }
function perEdge(v, e, dflt) {
  if (v == null) return dflt;
  if (typeof v !== 'object' || Array.isArray(v)) return v;
  for (const k of e.keys) if (v[k] !== undefined) return v[k];
  return v.default ?? dflt;
}
// facade spec of an edge on a level. A spec is a type string or
// { type, bays, stone, joint, every, balcony, curtains }, or an array of specs
// with `levels: [...]` (the first one that matches the level wins).
function facadeOf(B, e, level) {
  const f = B.facades || {};
  let v;
  for (const k of e.keys) if (f[k] !== undefined) { v = f[k]; break; }
  if (v === undefined) v = f.default ?? 'blank';
  if (Array.isArray(v)) v = v.find((s) => !s.levels || s.levels.includes(level)) ?? 'none';
  else if (v && typeof v === 'object' && v.levels && !v.levels.includes(level)) v = v.other ?? 'none';
  return typeof v === 'string' ? { type: v } : v;
}
// position along the edge of a point lying on the edge line (else null)
function onLine(e, p) {
  const dx = p[0] - e.p0[0], dz = p[1] - e.p0[1];
  if (Math.abs(dx * e.n[0] + dz * e.n[1]) > 1e-3) return null;
  return dx * e.u[0] + dz * e.u[1];
}
// per-edge outward offset of a polygon (roof overhangs); d[i] belongs to ring edge i
function offsetPoly(P, d) {
  const E = ringEdges(P, () => []);
  const n = P.length;
  return P.map((p, i) => {
    const a = E[(i - 1 + n) % n], b = E[i];
    const da = d[(i - 1 + n) % n], db = d[i];
    const ra = [a.n[0] * da, a.n[1] * da], rb = [b.n[0] * db, b.n[1] * db];
    const cross = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(cross) < 1e-6) return [p[0] + rb[0], p[1] + rb[1]];
    const w = [rb[0] - ra[0], rb[1] - ra[1]];
    const t = (w[0] * b.u[1] - w[1] * b.u[0]) / cross;
    return [p[0] + ra[0] + t * a.u[0], p[1] + ra[1] + t * a.u[1]];
  });
}
// extruded polygon between y0 and y1 (UVs in metres)
function polyPrism(P, y0, y1, bevel = 0) {
  const r = Math.min(bevel, (y1 - y0) / 4);
  if (r) P = offsetPoly(P, P.map(() => -r));
  const sh = new THREE.Shape(P.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0 - 2 * r, bevelEnabled: r > 0, bevelThickness: r, bevelSize: r, bevelSegments: 1, steps: 1 });
  g.rotateX(Math.PI / 2); g.translate(0, y1 - r, 0);
  return g;
}
const _basis = [new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3()];
// box along an edge: s in [a, b] along it, y in [y0, y1], depth d in [d0, d1]
// measured inwards from the edge line (negative = outside). uvScale stretches the UVs.
function edgeBoxGeo(e, a, b, y0, y1, d0, d1, bevel = 0) {
  const [ux, uz] = e.u, [nx, nz] = e.n;
  const lo = Math.min(d0, d1), hi = Math.max(d0, d1);
  if (bevel) {
    const P = (s, d) => [e.p0[0] + ux * s - nx * d, e.p0[1] + uz * s - nz * d];
    return polyPrism([P(a, lo), P(b, lo), P(b, hi), P(a, hi)], y0, y1, Math.min(bevel, (b - a) / 4, (hi - lo) / 4));
  }
  if (Math.abs(ux) < 1e-9 || Math.abs(uz) < 1e-9) {
    const P = (s, d) => [e.p0[0] + ux * s - nx * d, e.p0[1] + uz * s - nz * d];
    const A = P(a, lo), C = P(b, hi);
    return boxGeo(Math.min(A[0], C[0]), y0, Math.min(A[1], C[1]), Math.max(A[0], C[0]), y1, Math.max(A[1], C[1]));
  }
  const g = boxGeo(a, y0, lo, b, y1, hi);
  _basis[0].set(ux, 0, uz); _basis[2].set(-nx, 0, -nz);
  const m = new THREE.Matrix4().makeBasis(..._basis).setPosition(e.p0[0], 0, e.p0[1]);
  g.applyMatrix4(m);
  if (m.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  return g;
}
function ebox(bucket, key, e, a, b, y0, y1, d0, d1, uvScale, bevel = 0) {
  if (b - a < 0.005 || y1 - y0 < 0.005 || Math.abs(d1 - d0) < 0.001) return;
  const g = edgeBoxGeo(e, a, b, y0, y1, d0, d1, bevel);
  if (uvScale) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale[0], uv.getY(i) * uvScale[1]); }
  bucket.add(key, g);
}
// A folding leaf is authored in its own frame, then merged into the floor's
// existing shutter mesh. Slats have real gaps; no panel is hidden underneath them.
function shutterLeaf(bucket, e, x, y, depth, width, height, angle, detailed, mirrored = false) {
  const local = new Bucket(), rail = 0.045; // ASSUMED 45 mm stiles, read from Catastro's horizontal rails.
  if (!detailed) {
    // Texture carries the stiles/louvres; only the silhouette and middle rail
    // need geometry on a phone (24 triangles per leaf instead of 84).
    local.box('shutter', [0, 0, -0.025], [width, height, 0.025]);
    local.box('shutter', [0.002, height * 0.48, -0.038], [width - 0.002, height * 0.48 + 0.065, -0.022]);
  } else {
    local.box('shutter', [0, 0, -0.025], [rail, height, 0.025]);
    local.box('shutter', [width - rail, 0, -0.025], [width, height, 0.025]);
    const bands = [[0, rail], [height * 0.48, height * 0.48 + 0.065], [height - rail, height]];
    for (const [a, b] of bands) local.box('shutter', [rail, a, -0.025], [width - rail, b, 0.025]);
    for (const [a, b] of [[rail, bands[1][0]], [bands[1][1], height - rail]]) {
      const n = Math.max(1, Math.round((b - a) / 0.038)); // ASSUMED 38 mm pitch; photo resolves fine horizontal slats, not their exact spacing.
      const pitch = (b - a) / n, positions = [], uvs = [];
      const quad = (v) => { for (const i of [0, 1, 2, 0, 2, 3]) { positions.push(...v[i]); uvs.push(v[i][0], v[i][1]); } };
      for (let i = 0; i < n; i++) {
        const yy = a + i * pitch + 0.002, top = yy + pitch - 0.004;
        // A pitched board and its bevelled front lip: four triangles per slat.
        quad([[rail, yy, -0.021], [width - rail, yy, -0.021], [width - rail, top, 0.017], [rail, top, 0.017]]);
        quad([[rail, yy, -0.021], [rail, yy + 0.006, -0.026], [width - rail, yy + 0.006, -0.026], [width - rail, yy, -0.021]]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals();
      local.add('shutter', g);
    }
  }
  const g = mergeGeometries(local.map.get('shutter'), false);
  local.map.get('shutter').forEach(g => g.dispose());
  if (mirrored) g.scale(1, 1, -1); // Both jambs shed rain outwards, including closed right-hand leaves.
  g.rotateY(angle); g.translate(x, y, depth);
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(e.u[0], 0, e.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-e.n[0], 0, -e.n[1]));
  m.setPosition(e.p0[0], 0, e.p0[1]); g.applyMatrix4(m);
  if (m.determinant() * (mirrored ? -1 : 1) < 0) {
    // Non-indexed mirrored frames: reverse all vertex attributes with the winding.
    for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let j = 0; j < a.itemSize; j++) {
      const b = (i + 1) * a.itemSize + j, c = (i + 2) * a.itemSize + j, tmp = a.array[b]; a.array[b] = a.array[c]; a.array[c] = tmp;
    }
  }
  bucket.add('shutter', g);
}

// union of 1D intervals, then subtract holes
function unionIntervals(list) {
  const s = list.map((r) => [...r]).sort((a, b) => a[0] - b[0]); const out = [];
  for (const r of s) { const l = out[out.length - 1]; if (l && r[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], r[1]); else out.push(r); }
  return out;
}
function subtract(intervals, holes) {
  let cur = intervals;
  for (const [h0, h1] of holes) {
    const next = [];
    for (const [a, b] of cur) {
      if (h1 <= a || h0 >= b) { next.push([a, b]); continue; }
      if (h0 > a) next.push([a, h0]);
      if (h1 < b) next.push([h1, b]);
    }
    cur = next;
  }
  return cur.filter(([a, b]) => b - a > 0.02);
}

// ---------------------------------------------------------------- materials
// ---------------------------------------------------------------- textures from disk
// PBR sets live in assets/tex/<ambientCG id>/{color,normal,rough}.jpg (CC0, fetched with
// tools/fetch-texture.py). A building can swap them with cfg.textures: { key: { id, scale, tint } }.
const TEX_DEFAULT = {
  render: { id: 'Plaster001', scale: 2.5, tint: '#e9e6df' },
  concrete: { id: 'Concrete034', scale: 3, tint: '#dcd8d0' },
  // warm ochre-brown rubble: linear factors on the grey texture, from facade-1's sunlit stone
  stone: { id: 'PavingStones025', scale: 1.6, tint: [2.15, 1.55, 1.12] },
  asphalt: { id: 'Asphalt031', scale: 4, tint: '#9a9a9a' },
  grass: { id: 'Grass004', scale: 2.5 },
};
async function loadTextures(cfg, aniso, maxSize = 1024) {
  const loader = new THREE.TextureLoader();
  const one = (url, srgb, scale) => new Promise((res) => loader.load(url, (t) => {
    if (Math.max(t.image.width, t.image.height) > maxSize) {
      const ratio = maxSize / Math.max(t.image.width, t.image.height), c = document.createElement('canvas');
      c.width = Math.round(t.image.width * ratio); c.height = Math.round(t.image.height * ratio);
      c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c;
    }
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / scale, 1 / scale); t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t);
  }, undefined, () => res(null)));
  const spec = { ...TEX_DEFAULT, ...(cfg.textures || {}) };
  const out = {};
  await Promise.all(Object.entries(spec).map(async ([k, v]) => {
    if (!v) return;
    const dir = `assets/tex/${v.id}/`;
    const [map, normalMap, roughnessMap] = await Promise.all([one(dir + 'color.jpg', true, v.scale), one(dir + 'normal.jpg', false, v.scale), one(dir + 'rough.jpg', false, v.scale)]);
    if (map && v.contrast != null) {
      const canvas = document.createElement('canvas'); canvas.width = map.image.width; canvas.height = map.image.height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(map.image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), a = pixels.data, mean = [0, 0, 0];
      for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) mean[c] += a[i + c] / (a.length / 4);
      for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) a[i + c] = mean[c] + (a[i + c] - mean[c]) * v.contrast;
      ctx.putImageData(pixels, 0, 0); map.image = canvas; map.needsUpdate = true;
    }
    if (map) out[k] = { map, normalMap, roughnessMap, tint: v.tint, normalScale: v.normalScale };
  }));
  const hdr = cfg.sky === false ? null : await new RGBELoader().loadAsync(cfg.skyHdr || 'assets/hdri/day.hdr').catch(() => null);
  if (hdr) { hdr.mapping = THREE.EquirectangularReflectionMapping; out.sky = hdr; }
  return out;
}
function pbr(t, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  if (t) {
    m.map = t.map; m.normalMap = t.normalMap; m.roughnessMap = t.roughnessMap;
    const ns = t.normalScale ?? 0.8; m.normalScale = new THREE.Vector2(ns, ns);
    if (Array.isArray(t.tint)) m.color.setRGB(...t.tint); else if (t.tint) m.color.set(t.tint);
  }
  return m;
}
// leaf texture: opaque (hedges, cypress skin) or with alpha (tree / shrub cards)
function foliageTex(dark, light, alpha, flowers) {
  const r = rng(alpha ? 5 : 9);
  return canvasTex(256, 256, (g, w, h) => {
    if (!alpha) { g.fillStyle = '#18220f'; g.fillRect(0, 0, w, h); }
    const n = alpha ? 900 : 5200;
    const A = new THREE.Color(dark), B = new THREE.Color(light), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h;
      if (alpha) { const dx = x / w - 0.5, dy = y / h - 0.5; if (dx * dx + dy * dy > 0.2 + r() * 0.05) continue; }
      c.copy(A).lerp(B, Math.pow(r(), 1.5));
      g.fillStyle = `#${c.getHexString()}`;
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI);
      g.beginPath(); g.ellipse(0, 0, alpha ? 2 + r() * 5 : 1.2 + r() * 2.6, alpha ? 1 + r() * 2.2 : 0.5 + r() * 1.1, 0, 0, Math.PI * 2); g.fill(); g.restore();
      for (const [dx, dy] of [[w, 0], [-w, 0], [0, h], [0, -h]]) if (!alpha) { g.save(); g.translate(x + dx, y + dy); g.beginPath(); g.ellipse(0, 0, 3, 1.5, 0, 0, 7); g.fill(); g.restore(); }
    }
    if (flowers) for (let i = 0; i < 140; i++) {
      const x = r() * w, y = r() * h, dx = x / w - 0.5, dy = y / h - 0.5;
      if (dx * dx + dy * dy > 0.17) continue;
      g.fillStyle = flowers[Math.floor(r() * flowers.length)];
      g.beginPath(); g.arc(x, y, 2 + r() * 3, 0, Math.PI * 2); g.fill();
    }
  }, [1, 1]);
}
// smooth value noise (3D), for leafy surfaces
function noise3(x, y, z) {
  const h = (i, j, k) => { let n = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t), u = s(xf), v = s(yf), w = s(zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(xi, yi, zi), h(xi + 1, yi, zi), u), L(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    L(L(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), L(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
function displace(g, amp, freq, seed) {
  const p = g.attributes.position;
  g.computeVertexNormals();
  const nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = (noise3(x * freq + seed, y * freq, z * freq) - 0.5) * 2 * amp + (noise3(x * freq * 3, y * freq * 3 + seed, z * freq * 3) - 0.5) * amp * 0.6;
    p.setXYZ(i, x + nr.getX(i) * d, y + nr.getY(i) * d, z + nr.getZ(i) * d);
  }
  g.computeVertexNormals();
  return g;
}
function hedgeGeo(x0, y0, z0, x1, y1, z1, r) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const g = new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.35)), Math.max(1, Math.round(h / 0.35)), Math.max(1, Math.round(d / 0.35)));
  const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const per = g.groups.map((gr) => gr);
  per.forEach((gr, f) => { for (let i = gr.start; i < gr.start + gr.count; i++) { const k = g.index.array[i]; uv.setXY(k, uv.getX(k) * dims[f][0] / 0.6, uv.getY(k) * dims[f][1] / 0.6); } });
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.toNonIndexed && null;
  // merge coincident vertices of the box faces so the displaced skin stays closed
  const m = mergeVerts(g);
  return displace(m, 0.09, 1.6, r() * 50);
}
function mergeVerts(g) {
  const p = g.attributes.position, uv = g.attributes.uv, map = new Map(), remap = [];
  const pos = [], uvs = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(key)) { map.set(key, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); uvs.push(uv.getX(i), uv.getY(i)); }
    remap.push(map.get(key));
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  o.setIndex(Array.from(g.index.array, (i) => remap[i]));
  return o;
}
// Italian cypress: a closed spindle with a leafy, irregular skin
function cypressGeo(x, z, hgt, r) {
  const rad = hgt * (0.075 + r() * 0.02), pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.75) * (1 - 0.35 * t) * (t < 0.05 ? 0.6 : 1);
    pts.push(new THREE.Vector2(Math.max(0.02, rad * prof), t * hgt));
  }
  const g = new THREE.LatheGeometry(pts, 20);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rad * 6 / 1.2, uv.getY(i) * hgt / 1.2);
  const m = mergeVerts(g);
  displace(m, rad * 0.22, 1.6, r() * 50);
  m.translate(x, -0.36 + 0.3, z);
  return m;
}
function blobGeo(x, y, z, rx, ry, r) {
  const g = new THREE.IcosahedronGeometry(1, 3); g.scale(rx * 0.85, ry * 0.85, rx * 0.85);
  const m = mergeVerts(g.index ? g : (g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)), g));
  displace(m, rx * 0.15, 0.9 / Math.max(rx, 0.5), r() * 50);
  m.translate(x, y, z);
  return m;
}
// leaf cards scattered in an ellipsoid (canopies of broad trees and shrubs)
function cardsGeo(x, y, z, rx, ry, n, size, r) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(size * (0.7 + r() * 0.6), size * (0.7 + r() * 0.6));
    g.rotateX(r() * Math.PI); g.rotateY(r() * Math.PI * 2); g.rotateZ((r() - 0.5) * 1.2);
    let px, py, pz;
    do { px = r() * 2 - 1; py = r() * 2 - 1; pz = r() * 2 - 1; } while (px * px + py * py + pz * pz > 1);
    const k = 0.55 + 0.45 * Math.cbrt(r());
    g.translate(x + px * rx * k, y + py * ry * k, z + pz * rx * k);
    out.push(g);
  }
  return out;
}

// ---------- glass and painted render (18 Nov 2026, owner: "the outside glass doesn't look like glass, the building
// material doesn't look like material") ----------
// What the glass mirrors: a painted panorama of what stands opposite a facade (sky with a few clouds, a skyline of
// trees and low buildings on the horizon, pale ground with the road). The scene's own HDRI is a smooth sky with
// nothing in it to recognise, so a pane mirroring it read as a flat grey-green sheet.
function glassPanorama() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), r = mulberry(77), H = 256;
  let grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2f66b8'); grad.addColorStop(0.55, '#6f9fdc'); grad.addColorStop(1, '#dfeaf6');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, H);
  for (let i = 0; i < 26; i++) {                       // clouds: soft white lumps, more towards the horizon
    const x = r() * 1024, y = 70 + r() * 150, w = 40 + r() * 110, h = 8 + r() * 16;
    const cg = g.createRadialGradient(x, y, 0, x, y, w); cg.addColorStop(0, 'rgba(255,255,255,.9)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(x, y); g.scale(1, h / w); g.translate(-x, -y); g.fillStyle = cg; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); g.restore();
  }
  grad = g.createLinearGradient(0, H, 0, 512);
  grad.addColorStop(0, '#6d6b64'); grad.addColorStop(0.08, '#858075'); grad.addColorStop(1, '#8f897d');   // mid tones: a pane at a glancing angle must not turn into a white board
  g.fillStyle = grad; g.fillRect(0, H, 1024, H);
  g.fillStyle = '#5d5f60'; g.fillRect(0, H + 4, 1024, 7);                                   // the road
  for (let x = 0; x < 1024;) {                         // skyline: hills far off, then trees and low buildings
    const w = 18 + r() * 60, tree = r() < 0.62, h = tree ? 6 + r() * 20 : 5 + r() * 13;
    if (tree) { g.fillStyle = `rgb(${40 + r() * 25 | 0},${62 + r() * 30 | 0},${38 + r() * 18 | 0})`; g.beginPath(); g.ellipse(x + w / 2, H + 1, w / 2, h, 0, Math.PI, 0); g.fill(); }
    else { g.fillStyle = r() < 0.5 ? '#e9e2d4' : '#cdbfa8'; g.fillRect(x, H - h, w, h + 2); g.fillStyle = '#9a5a3c'; g.fillRect(x - 1, H - h - 2, w + 2, 2.5); }
    x += w * (0.55 + r() * 0.5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
// The room behind a pane: dark, with a pale floor strip, curtains drawn to the sides and a row of lamp glows.
// One picture per bay (the backing box's faces carry 0..1 uvs).
function interiorTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d'), r = mulberry(31);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0d0f10'); grad.addColorStop(0.62, '#1c1f20'); grad.addColorStop(0.78, '#3a3630'); grad.addColorStop(1, '#5a5348');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5; i++) {                        // tables with white cloths, back in the room
    const x = 28 + i * 48 + r() * 10, y = 176 + r() * 14;
    g.fillStyle = 'rgba(214,208,196,.5)'; g.fillRect(x - 13, y, 26, 5); g.fillStyle = 'rgba(40,30,22,.8)'; g.fillRect(x - 17, y - 10, 4, 22); g.fillRect(x + 13, y - 10, 4, 22);
  }
  for (let i = 0; i < 4; i++) {                        // lamps
    const x = 34 + i * 62, y = 58, lg = g.createRadialGradient(x, y, 0, x, y, 30);
    lg.addColorStop(0, 'rgba(255,214,150,.75)'); lg.addColorStop(0.25, 'rgba(255,190,110,.22)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = lg; g.fillRect(x - 30, y - 30, 60, 60);
  }
  for (const [x0, w] of [[0, 26], [230, 26]]) for (let x = x0; x < x0 + w; x += 4) { g.fillStyle = `rgba(232,224,208,${0.4 + r() * 0.25})`; g.fillRect(x, 0, 3, 256); }   // curtains
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// A bedroom behind its balcony door: a dim room, sheer curtains drawn part-way from both sides (the pale patches
// behind the open shutters in the 2017 street photos), a dark gap between them and a faint bedside lamp.
function bedroomTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d'), r = mulberry(47);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0e0f10'); grad.addColorStop(0.7, '#191a1a'); grad.addColorStop(1, '#2a2723');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 256);
  const lg = g.createRadialGradient(74, 150, 0, 74, 150, 26);
  lg.addColorStop(0, 'rgba(255,206,140,.32)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = lg; g.fillRect(40, 116, 70, 70);
  for (const [x0, x1] of [[0, 44], [86, 128]]) for (let x = x0; x < x1; x += 3) {     // folds of the sheers
    const k = 0.5 + 0.5 * Math.sin((x - x0) * 0.9) * 0.6 + r() * 0.15;
    g.fillStyle = `rgba(${206 + k * 30 | 0},${200 + k * 30 | 0},${186 + k * 30 | 0},${0.62 + k * 0.2})`; g.fillRect(x, 4, 3, 248);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// A pane lets less through where it mirrors more: head-on you look into the room, at a glancing angle or where the
// bright sky is mirrored it turns into a mirror. three.js fades the reflection with the opacity; this adds it back.
function glassShader(m) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a = clamp(diffuseColor.a + dot(totalSpecular, vec3(.3, .59, .11)) * 1.2, 0., 1.);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'glass-fresnel';
}
// Painted render is never one flat colour: it is lighter and darker in broad patches, has fine grain, and rain
// leaves faint vertical streaks down the walls. All in world space, so it runs across the merged wall pieces.
function renderShader(m, amount = 1) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn;
      float rh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float wall = 1. - smoothstep(.35, .7, abs(vWn.y));
        vec2 q = mix(vWp.xz, vec2(vWp.x + vWp.z, vWp.y), wall);
        float patches = rn(q * .32) * .6 + rn(q * 1.3 + 7.) * .4;
        float grain = rn(q * 46.) * .5 + rn(q * 120.) * .5;
        float streak = wall * smoothstep(.52, .9, rn(vec2(q.x * 3.4, q.y * .22))) * (.55 + .45 * rn(vec2(q.x * 11., q.y * .6)));
        float k = 1. + ${(0.085 * amount).toFixed(4)} * (patches - .5) * 2. + ${(0.05 * amount).toFixed(4)} * (grain - .5) * 2. - ${(0.075 * amount).toFixed(4)} * streak;
        diffuseColor.rgb *= k * mix(vec3(1.), vec3(1.012, 1., .975), patches);
      }`);
  };
  m.customProgramCacheKey = () => 'render-weather-' + amount;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeMaterials(env, quality, TEX = {}, look = {}) {
  const stone = stoneTextures(), ribbed = ribbedTextures(), shutter = shutterTexture();
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const M = {
    white: TEX.render ? pbr(TEX.render, { roughness: 0.92 }) : std({ color: '#f2f0eb', roughness: 0.92 }),
    concrete: TEX.concrete ? pbr(TEX.concrete) : std({ color: '#e9e6df', roughness: 0.9 }),
    ribbed: std({ color: '#f6f4ef', map: ribbed.map, bumpMap: ribbed.bump, bumpScale: 0.008, roughness: 0.9 }),
    stone: TEX.stone ? pbr(TEX.stone, { roughness: 0.95 }) : std({ color: '#ffffff', map: stone.map, bumpMap: stone.bump, bumpScale: 2.5, roughness: 0.95 }),
    shutter: std({ color: look.shutter || '#ffffff', map: shutter, bumpMap: quality ? shutter : null, bumpScale: 0.006, side: THREE.DoubleSide, roughness: 0.58 }),   // look.shutter: tint of the wooden shutters
    // Recessed, single outward glazing faces: sky reflection over curtains/interior, no transmission render target.
    glass_lit: new THREE.MeshPhysicalMaterial({ color: '#20282a', transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.03, metalness: 0, ior: 1.52, envMapIntensity: 3.2 }),
    glow: new THREE.MeshStandardMaterial({ color: '#2a2218', emissive: '#ffcf94', emissiveIntensity: 1.25, roughness: 1 }),
    // clear glass over a dark room: its look comes from what it mirrors (glassPanorama) and what is behind it
    glass: new THREE.MeshPhysicalMaterial({ color: '#141c1e', transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.02, metalness: 0, ior: 1.52, envMapIntensity: 5 }),
    // transparent, no depth write: the faded thin bars (wireShader) add up where they overlap at a slant
    iron: std({ color: '#26221f', roughness: 0.45, metalness: 0.6, transparent: true, depthWrite: false }),
    roof: TEX.concrete ? pbr(TEX.concrete, { color: '#c9c4ba' }) : std({ color: '#dcd8cf', roughness: 0.95 }),
    tiles: std({ color: '#d6d0c6', roughness: 0.9 }),
    linen: std({ color: '#f7f4ee', roughness: 0.95 }),
    wood: std({ color: '#9b6a45', roughness: 0.6 }),
    ceramic: std({ color: '#fbfbfa', roughness: 0.3 }),
    tableTop: std({ color: '#f6f2ea', roughness: 0.8 }),
    frame: std({ color: '#5a5550', roughness: 0.45, metalness: 0.5 }),
    cheek: new THREE.MeshBasicMaterial({ color: '#0f1112' }),
    backing_room: new THREE.MeshBasicMaterial({ map: bedroomTexture() }),   // a bedroom behind its balcony door
    backing: new THREE.MeshBasicMaterial({ map: interiorTexture() }),   // the room behind shop glass, unlit (it is indoors)
    curtain: std({ color: '#efe6d6', roughness: 0.95 }),
    paving: TEX.concrete ? pbr(TEX.concrete, { color: '#d8d2c8' }) : std({ color: '#cfc9bf', roughness: 0.9 }),
    // contact shade: black with a vertical alpha ramp (opaque at v = 0)
    ao_v: new THREE.MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false, alphaMap: aoRamp(), opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
  for (const k of ['white', 'ribbed', 'concrete']) M[k].vertexColors = true;
  renderShader(M.white, 1); renderShader(M.ribbed, 0.8); renderShader(M.concrete, 1.3);
  glassShader(M.glass); glassShader(M.glass_lit); wireShader(M.iron);
  for (const [k, c] of Object.entries(KIND)) M['floor_' + k] = std({ color: c, roughness: 0.8 });
  for (const m of Object.values(M)) { m.clipShadows = true; if (!m.isMeshBasicMaterial && !m.envMap) m.envMap = env; }
  // matt render takes less of the blue sky into its shade (warm white, as in the photos)
  for (const k of ['white', 'ribbed', 'stone', 'concrete', 'roof', 'paving']) M[k].envMapIntensity = TEX.sky ? (look.envIntensity ?? 0.55) : 1;
  return M;
}

// ---------------------------------------------------------------- engine
export async function start(cfg) {
  const params = new URLSearchParams(location.search);
  const navLang = (navigator.language || 'es').slice(0, 2);
  const state = {
    lang: LANGS.includes(params.get('lang')) ? params.get('lang') : LANGS.includes(navLang) ? navLang : 'es',
    mode: 'story',          // 'story' | 'explore'
    p: 0, pTarget: 0,       // story progress 0..1
    floor: 'all',           // explore: selected level index or 'all'
    hover: null, selected: null,
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const low = coarse || Math.min(innerWidth, innerHeight) < 700;
  // ?legacy=1 keeps the old always-on loop, the old pixel-ratio cap and per-frame shadows.
  const legacy = params.get('legacy') === '1';
  const dpr = window.devicePixelRatio || 1;
  // Device tiers (17 Nov 2026). A still frame is drawn once, so it can afford far more than a moving one:
  //   desktop / laptop: still 1.5-2x, supersampled even on a 1x screen (railings, window frames and slab edges are
  //     thin lines that 4x MSAA alone leaves jagged); moving 1x
  //   phone / tablet: still up to 2x of its 2-3x screen (was 1x, which drew a third of the screen's pixels: blurry);
  //     moving 1x
  // both under a pixel budget, so a 4K monitor or a large tablet does not allocate a huge buffer.
  const stage = $('#stage');
  const PX_BUDGET = coarse ? 4.5e6 : 9e6;
  const stillPr = () => {
    if (legacy) return Math.min(dpr, low ? 1.5 : 2);
    const want = coarse ? Math.min(dpr, 2) : Math.min(Math.max(dpr, 1.5), 2);
    const fit = Math.sqrt(PX_BUDGET / Math.max(1, stage.clientWidth * stage.clientHeight));
    return Math.max(1, Math.round(Math.min(want, fit) * 100) / 100);
  };
  let qualityPr = stillPr();

  // ---------- renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(qualityPr);
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  // cfg.look = { toneMapping: 'aces' | 'neutral', exposure, sun, sunColor, hemi, envIntensity, shadowRadius, sky }
  const look = cfg.look || {};
  renderer.toneMapping = look.toneMapping === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  stage.appendChild(renderer.domElement);
  // A restored GL context has empty render-target contents, including PMREM.
  // Keep the event even if it occurs while textures are still loading.
  let contextWasLost = false, recoverContext = null;
  renderer.domElement.addEventListener('webglcontextlost', () => { contextWasLost = true; });
  renderer.domElement.addEventListener('webglcontextrestored', () => { recoverContext?.(); });

  const scene = new THREE.Scene();
  const BLUE = new THREE.Color('#0c2341'), WARM = new THREE.Color('#ece6dc');
  scene.background = BLUE.clone();
  scene.fog = new THREE.Fog(BLUE.clone(), 120, 260);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const TEX = await loadTextures(cfg, Math.min(renderer.capabilities.getMaxAnisotropy(), coarse ? 8 : 16), low ? 512 : 1024);   // sharp stone and render at grazing angles
  // image-based light: the sky HDRI when present (reflections in glass), else a studio room
  let envTarget = TEX.sky ? pmrem.fromEquirectangular(TEX.sky) : pmrem.fromScene(new RoomEnvironment(), 0.04);
  let env = envTarget.texture;
  const M = makeMaterials(env, low, TEX, cfg.look || {});
  const glassPano = glassPanorama();
  let glassTarget = pmrem.fromEquirectangular(glassPano);
  M.glass.envMap = M.glass_lit.envMap = glassTarget.texture;

  const camera = new THREE.PerspectiveCamera(38, stage.clientWidth / stage.clientHeight, 0.5, 600);
  const hemi = new THREE.HemisphereLight(look.hemiSky || '#dfe9f5', look.hemiGround || '#8a7a64', 0.6);
  const sun = new THREE.DirectionalLight(look.sunColor || '#ffeed6', 2.6);
  if (look.shadowRadius) sun.shadow.radius = look.shadowRadius;
  sun.castShadow = true;
  // desktop: 4096 where the card allows (crisp railing and slab shadows; the map is redrawn only when the building changes)
  const shadowSize = coarse ? 1024 : low ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  // The building does not move. Shadow maps render once, then again only when a
  // clip, a floor offset, visibility or the site scale changes — not when the
  // camera orbits. ?legacy=1 updates them every frame.
  renderer.shadowMap.autoUpdate = legacy;
  sun.shadow.autoUpdate = legacy;
  sun.shadow.needsUpdate = true;
  scene.add(hemi, sun, sun.target);

  // ---------- levels: elevations and per-level clip planes / materials ----------
  const levels = cfg.levels.map((L, i) => ({ ...L, index: i }));
  let y = 0;
  for (const L of levels) { L.y = y; y += L.h; }
  const topY = y;
  for (const L of levels) {
    L.clipSolid = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    L.clipLine = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    L.sweep = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e4);
    L.mats = {};
    L.lineMat = new THREE.LineBasicMaterial({ color: '#8fd3ff', transparent: true, opacity: 1, clippingPlanes: [L.clipLine, L.sweep], depthWrite: false });
    L.group = new THREE.Group(); L.group.name = 'level-' + L.id;
    L.solids = []; L.lineGeos = []; L.zones = [];
    L.build = 0; L.lineBuild = 0; L.offset = 0; L.away = 0;
    scene.add(L.group);
  }
  // a material key for `base` multiplied by a colour (config tints such as porch.soffit)
  const tinted = (base, hex) => {
    const k = `${base}_${String(hex).replace('#', '')}`;
    if (!M[k]) { M[k] = M[base].clone(); M[k].color = M[base].color.clone().multiply(new THREE.Color(hex)); }
    return k;
  };
  const mat = (L, key) => {
    if (!L.mats[key]) {
      const m = M[key].clone(); m.clippingPlanes = [L.clipSolid]; m.clipShadows = true; L.mats[key] = m;
      // Material.clone() drops onBeforeCompile; keep the thin-bar shader on the iron (21 Nov 2026)
      if (key === 'iron') { m.onBeforeCompile = M[key].onBeforeCompile; m.customProgramCacheKey = M[key].customProgramCacheKey; }
    }
    return L.mats[key];
  };

  // bounding box of the whole building (world), for cameras and the ground
  const bounds = new THREE.Box3();
  const blockFrames = [];

  // ---------- build every block ----------
  for (const B of cfg.blocks) {
    const frame = new THREE.Object3D();
    frame.position.set(B.origin[0], 0, B.origin[1]);
    frame.rotation.y = THREE.MathUtils.degToRad(B.rot || 0);
    frame.updateMatrixWorld();
    blockFrames.push(frame);
    const shape = blockShape(B);
    const [W, D] = shape.rect ? [shape.W, shape.D] : [0, 0];
    for (const c of shape.poly) bounds.expandByPoint(new THREE.Vector3(c[0], 0, c[1]).applyMatrix4(frame.matrixWorld));
    const maxLevel = Math.max(...B.floors.map((f) => f.level));
    // a zone side lying on the outline is an exterior wall, not a partition
    const outer = (A, C) => shape.ring.some((e) => {
      const a = onLine(e, A), c = onLine(e, C);
      return a !== null && c !== null && Math.min(a, c) > -1e-3 && Math.max(a, c) < e.len + 1e-3;
    });

    for (const F of B.floors) {
      const L = levels[F.level];
      const h = B.h ?? L.h;               // a block may be lower than its level (`h`)
      const bk = new Bucket();
      const noEdges = new Bucket();       // railings etc.: solid only, no blueprint lines
      const top = h - SLAB;               // walls stop under the next slab

      // slab (ground floor gets a plinth)
      if (B.porch) { buildPorch(bk, B, shape, F, h); finishFloor(bk, new Bucket(), B, F, L, frame); continue; }
      if (shape.rect) {
        if (F.level === 0) bk.box('concrete', [-0.05, -0.35, -0.05], [W + 0.05, 0, D + 0.05]);
        else bk.box('white', [0, -SLAB, 0], [W, 0, D]);
      } else if (F.level === 0) bk.add('concrete', polyPrism(offsetPoly(shape.poly, shape.poly.map(() => 0.05)), -0.35, 0));
      else bk.add('white', polyPrism(shape.poly, -SLAB, 0));

      // zones: floor finish, partitions, furniture
      const segs = new Map();   // "x|z=coord" -> {intervals, holes}
      const seg = (axis, c, a, b) => {
        const k = `${axis}|${c.toFixed(3)}`;
        if (!segs.has(k)) segs.set(k, { axis, c, iv: [], holes: [] });
        segs.get(k).iv.push([Math.min(a, b), Math.max(a, b)]);
        return segs.get(k);
      };
      const hole = (axis, c, center, w) => {
        const k = `${axis}|${c.toFixed(3)}`;
        if (segs.has(k)) segs.get(k).holes.push([center - w / 2, center + w / 2]);
      };
      const pendingHoles = [];

      for (const Z of F.zones) {
        const [x0, z0, x1, z1] = Z.rect;
        bk.box('floor_' + (KIND[Z.kind] ? Z.kind : 'service'), [x0 + 0.02, 0, z0 + 0.02], [x1 - 0.02, 0.03, z1 - 0.02]);
        // edges: 'z' axis segments run along x at constant z
        if (!outer([x0, z0], [x1, z0])) seg('z', z0, x0, x1);
        if (!outer([x0, z1], [x1, z1])) seg('z', z1, x0, x1);
        if (!outer([x0, z0], [x0, z1])) seg('x', x0, z0, z1);
        if (!outer([x1, z0], [x1, z1])) seg('x', x1, z0, z1);
        const doors = [...(Z.doors || [])];
        if (Z.door) doors.push({ side: Z.door, w: 0.9, room: true });
        if (Z.kind === 'room') furnishRoom(bk, Z, seg, pendingHoles);
        for (const d of doors) {
          const at = d.at;
          if (d.side === 'S') pendingHoles.push(['z', z0, at ?? Z._doorAt ?? (x0 + x1) / 2, d.w]);
          if (d.side === 'N') pendingHoles.push(['z', z1, at ?? Z._doorAt ?? (x0 + x1) / 2, d.w]);
          if (d.side === 'W') pendingHoles.push(['x', x0, at ?? Z._doorAt ?? (z0 + z1) / 2, d.w]);
          if (d.side === 'E') pendingHoles.push(['x', x1, at ?? Z._doorAt ?? (z0 + z1) / 2, d.w]);
        }
        if (Z.kind === 'restaurant') furnishRestaurant(bk, Z);
        if (Z.kind === 'lobby') bk.box('wood', [x0 + 1.2, 0, z0 + 3.2], [x0 + 4.2, 1.1, z0 + 3.9]);
        if (Z.kind === 'lounge') furnishLounge(bk, Z);
      }
      for (const [axis, c, center, w] of pendingHoles) hole(axis, c, center, w);
      // parts of a partition lying on the outline belong to the exterior wall
      const outerIv = (axis, c) => shape.ring
        .filter((e) => (axis === 'z' ? Math.abs(e.u[1]) < 1e-6 && Math.abs(e.p0[1] - c) < 1e-3 : Math.abs(e.u[0]) < 1e-6 && Math.abs(e.p0[0] - c) < 1e-3))
        .map((e) => { const i = axis === 'z' ? 0 : 1; return [Math.min(e.p0[i], e.p1[i]), Math.max(e.p0[i], e.p1[i])]; });
      for (const s of segs.values()) {
        for (const [a, b] of subtract(unionIntervals(s.iv), [...s.holes, ...outerIv(s.axis, s.c)])) {
          if (s.axis === 'z') bk.box('white', [a, 0, s.c - 0.05], [b, top, s.c + 0.05]);
          else bk.box('white', [s.c - 0.05, 0, a], [s.c + 0.05, top, b]);
        }
      }

      // exterior walls + openings
      buildFacades(bk, noEdges, B, F, shape, top, h);

      // canopy + columns (ground floor portico)
      if (B.canopy && F.level === 0) buildCanopy(bk, B, W, D, h);
      // balconies
      if (F.level > 0) buildBalconies(bk, noEdges, B, F, shape);
      // roof of the block sits on top of its highest floor
      if (F.level === maxLevel) buildRoof(bk, noEdges, B, shape, h);
      if (B.sign && F.level === maxLevel) buildSign(noEdges, B, shape, L, frame, h);
      // solids: plain boxes in the block frame, y from the ground (piers, fins, chimneys); each floor
      // takes its own slice so they build up with the story, the top floor takes what rises above the roof
      for (const S of B.solids || []) {
        const b = [...S.box]; b[1] -= L.y; b[4] -= L.y;
        for (const bucket of [bk, noEdges]) for (const [key, geos] of bucket.map)
          bucket.map.set(key, geos.map(g => outsideBox(g, b)));
      }
      for (const S of B.solids || []) {
        const [x0, y0, z0, x1, y1, z1] = S.box;
        const ya = Math.max(y0, L.y) - L.y, yb = (F.level === maxLevel ? y1 : Math.min(y1, L.y + h)) - L.y;
        if (yb > ya + 1e-3) bk.box(S.material || 'white', [x0, ya, z0], [x1, yb, z1]);
        // how far a rooftop solid rises above the level (a mast): the level's clip plane must clear it (21 Nov 2026)
        if (F.level === maxLevel) L.over = Math.max(L.over || 0, yb - L.h);
      }
      finishFloor(bk, noEdges, B, F, L, frame);
    }
  }

  // merge per material → one mesh each; blueprint lines from the same geometry; pick targets
  function finishFloor(bk, noEdges, B, F, L, frame) {
    {
      for (const key of new Set([...bk.map.keys(), ...noEdges.map.keys()])) {
        const structural = bk.map.get(key) || [];
        if (structural.length && key !== 'glass' && !key.startsWith('ao')) {
          const source = mergeGeometries(structural, false), edge = new THREE.EdgesGeometry(source, 25);
          source.dispose(); edge.applyMatrix4(frame.matrixWorld); L.lineGeos.push(edge);
        }
        const geos = [...structural, ...(noEdges.map.get(key) || [])];
        // iron pieces that are not thin bars get a zero `tangent` (no widening), so all of them merge
        if (key === 'iron') for (const x of geos) if (!x.attributes.tangent) x.setAttribute('tangent', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 4), 4));
        {
          const g = mergeGeometries(geos, false);
          geos.forEach((x) => x.dispose());
          if (['white', 'stone', 'concrete', 'roof', 'paving'].includes(key)) {
            const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
            for (let i = 0; i < p.count; i++) {
              const x = p.getX(i), y = p.getY(i) + L.y, z = p.getZ(i);
              if (Math.abs(n.getY(i)) > 0.8) uv.setXY(i, x, z);
              else uv.setXY(i, Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? z : x, y);
            }
          }
          if (M[key].vertexColors) {
            const p = g.attributes.position, colors = [];
            for (let i = 0; i < p.count; i++) {
              const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
              // ASSUMED 2–4% mottling; facade-1 shows gentle runoff, not heavy dirt.
              const tone = 0.975 + 0.015 * Math.sin(x * 1.7 + z * 1.1 + y * 0.8);
              colors.push(tone, tone * 0.998, tone * 0.993);
            }
            g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
          }
          const m = new THREE.Mesh(g, mat(L, key));
          m.name = `${B.id}:${key}`;
          m.castShadow = !NO_SHADOW.has(key);
          m.receiveShadow = !key.startsWith('ao');
          if (key.startsWith('ao') || key === 'iron') m.renderOrder = 1;   // iron: drawn over the glass behind it (it writes no depth)
          place(m, frame, L);
        }
      }

      // pick targets (one per zone) + data
      for (const Z of F.zones) {
        const [x0, z0, x1, z1] = Z.rect;
        const hit = new THREE.Mesh(boxGeo(x0, 0, z0, x1, 0.06, z1), new THREE.MeshBasicMaterial({ visible: false }));
        place(hit, frame, L);
        const center = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(frame.matrixWorld);
        const z = { ...Z, level: L.index, block: B.id, hit, frame, center };
        hit.userData.zone = z;
        L.zones.push(z);
      }
    }
  }

  function place(mesh, frame, L) {
    mesh.applyMatrix4(frame.matrixWorld);
    mesh.position.y += L.y;
    L.group.add(mesh);
    L.solids.push(mesh);
  }
  // Batch opaque surfaces and backed glazing across blocks on the same floor. They share one
  // material and clipping plane; pick meshes remain separate, with their zone data.
  for (const L of levels) {
    const batches = new Map();
    for (const m of L.solids) {
      // Glass has one outward face and an opaque backing at each opening. It
      // cannot reveal a distant pane, so these disjoint surfaces can share a draw.
      const pane = ['glass', 'glass_lit', 'iron'].includes(m.name.split(':')[1]);   // iron: thin bars, no overlap issue
      if (!m.name.includes(':') || (m.material.transparent && !pane)) continue;
      const key = `${m.material.id}/${m.castShadow}/${m.receiveShadow}`;
      if (!batches.has(key)) batches.set(key, []); batches.get(key).push(m);
    }
    for (const meshes of batches.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0], geos = meshes.map(m => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); });
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), first.material);
      mesh.name = 'merged:' + first.name.split(':')[1];
      mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
      geos.forEach(g => g.dispose());
      for (const m of meshes) { L.group.remove(m); m.geometry.dispose(); }
      L.group.add(mesh);
    }
    L.solids = L.group.children.filter(m => m.isMesh);
  }
  // lines: one LineSegments per level
  for (const L of levels) {
    if (!L.lineGeos.length) continue;
    const g = mergeGeometries(L.lineGeos, false);
    const ls = new THREE.LineSegments(g, L.lineMat);
    ls.position.y = L.y; ls.renderOrder = 2;
    L.group.add(ls); L.lines = ls;
  }

  // ---------- furniture / details ----------
  function furnishRoom(bk, Z, seg, pendingHoles) {
    // local frame of the room: u along the door wall, v from the door wall to the facade
    const [x0, z0, x1, z1] = Z.rect;
    const side = Z.door;
    const alongX = side === 'N' || side === 'S';
    const uLen = alongX ? x1 - x0 : z1 - z0, vLen = alongX ? z1 - z0 : x1 - x0;
    const P = (u, v) => {   // → [x, z]
      if (side === 'S') return [x0 + u, z0 + v];
      if (side === 'N') return [x0 + u, z1 - v];
      if (side === 'W') return [x0 + v, z0 + u];
      return [x1 - v, z0 + u]; // 'E'
    };
    const box = (key, u0, v0, u1, v1, y0, y1) => {
      const a = P(u0, v0), b = P(u1, v1);
      bk.box(key, [Math.min(a[0], b[0]), y0, Math.min(a[1], b[1])], [Math.max(a[0], b[0]), y1, Math.max(a[1], b[1])]);
    };
    // bathroom in the corner by the door: walls added to the partition set
    const bw = Math.min(2.0, uLen * 0.55), bd = Math.min(2.1, vLen * 0.4);
    const flip = Z.number ? Number(Z.number) % 2 === 0 : false;
    const u0 = flip ? uLen - bw : 0, u1 = flip ? uLen : bw;
    const inner = flip ? u0 : u1;
    // bath wall parallel to the door wall (v = bd), and the side wall (u = inner)
    const a = P(u0, bd), b = P(u1, bd);
    if (alongX) seg('z', a[1], a[0], b[0]); else seg('x', a[0], a[1], b[1]);
    const c = P(inner, 0), d = P(inner, bd);
    if (alongX) seg('x', c[0], c[1], d[1]); else seg('z', c[1], c[0], d[0]);
    // bathroom door in the side wall, room door in the free part of the door wall
    const mid = P(inner, bd / 2);
    pendingHoles.push(alongX ? ['x', c[0], mid[1], 0.7] : ['z', c[1], mid[0], 0.7]);
    const freeMid = flip ? (uLen - bw) / 2 : bw + (uLen - bw) / 2;
    const dm = P(freeMid, 0);
    Z._doorAt = alongX ? dm[0] : dm[1];
    // bath fixtures
    box('ceramic', u0 + 0.05, 0.05, u0 + bw - 0.05, 0.75, 0, 0.55);
    box('ceramic', inner + (flip ? 0.15 : -0.6), bd - 0.55, inner + (flip ? 0.6 : -0.15), bd - 0.12, 0, 0.42);
    // bed: headboard against the side wall opposite the bathroom side
    const twin = Z.room === 'triple';
    const bedW = Z.room === 'suite' ? 1.8 : 1.6;
    const vMid = bd + (vLen - bd) * 0.5;
    const hu = flip ? 0.05 : uLen - 0.05;
    const dir = flip ? 1 : -1;
    const bedLen = Math.min(2.05, uLen - 1.0);
    box('wood', hu, vMid - bedW / 2 - 0.1, hu + dir * 0.08, vMid + bedW / 2 + 0.1, 0, 1.1);
    box('linen', hu + dir * 0.08, vMid - bedW / 2, hu + dir * (0.08 + bedLen), vMid + bedW / 2, 0, 0.55);
    box('wood', hu, vMid + bedW / 2 + 0.12, hu + dir * 0.45, vMid + bedW / 2 + 0.55, 0, 0.5);
    box('wood', hu, vMid - bedW / 2 - 0.55, hu + dir * 0.45, vMid - bedW / 2 - 0.12, 0, 0.5);
    if (twin) box('linen', hu + dir * 0.08, vLen - 0.95, hu + dir * (0.08 + Math.min(1.95, uLen - 1.2)), vLen - 0.05, 0, 0.5);
    // desk on the opposite wall
    const du = flip ? uLen - 0.05 : 0.05;
    box('wood', du, vMid - 0.6, du - dir * 0.5, vMid + 0.6, 0.72, 0.76);
  }
  function furnishRestaurant(bk, Z) {
    const [x0, z0, x1, z1] = Z.rect;
    for (let x = x0 + 1.8; x < x1 - 1.2; x += 2.4) for (let z = z0 + 1.8; z < z1 - 1.2; z += 2.3) {
      const g = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 20); g.translate(x, 0.75, z); bk.add('tableTop', g);
      const l = new THREE.CylinderGeometry(0.06, 0.12, 0.72, 8); l.translate(x, 0.36, z); bk.add('wood', l);
    }
  }
  function furnishLounge(bk, Z) {
    const [x0, z0, x1, z1] = Z.rect;
    for (let x = x0 + 2; x < x1 - 1.5; x += 3.4) for (let z = z0 + 2; z < z1 - 1.5; z += 3) {
      bk.box('wood', [x - 0.45, 0, z - 0.45], [x + 0.45, 0.42, z + 0.45]);
      bk.box('linen', [x - 1.1, 0, z - 0.4], [x - 0.6, 0.45, z + 0.4]);
      bk.box('linen', [x + 0.6, 0, z - 0.4], [x + 1.1, 0.45, z + 0.4]);
    }
  }

  // which zones touch an outline edge → [s0, s1, zone] along it
  function zonesOnEdge(F, e) {
    const out = [];
    for (const Z of F.zones) {
      const [x0, z0, x1, z1] = Z.rect;
      for (const [A, C] of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]]]) {
        const a = onLine(e, A), c = onLine(e, C);
        if (a === null || c === null) continue;
        const lo = Math.max(Math.min(a, c), 0), hi = Math.min(Math.max(a, c), e.len);
        if (hi - lo > 1e-3) out.push([lo, hi, Z]);
      }
    }
    return out;
  }
  // openings of one edge on one floor: explicit `bays` (measured), else one per zone
  // touching the edge (as before), else evenly spaced every `every` metres
  function edgeOpenings(B, F, e, spec, top, ground) {
    const type = spec.type, out = [];
    if (['blank', 'ribbed', 'stone'].includes(type)) return out;
    const dflt = B.balcony?.shutters ? 'open' : null;
    if (spec.bays) {
      for (const by of spec.bays) {
        if (by.levels && !by.levels.includes(F.level)) continue;
        const w = by.w ?? 1.4, kind = by.kind ?? (type === 'balconies' ? 'door' : type === 'glazed' ? 'glazed' : 'window');
        const y0 = kind === 'window' ? (by.sill ?? 0.9) : 0;
        const y1 = Math.min(top - 0.12, kind === 'window' ? y0 + (by.h ?? 1.35) : (by.h ?? (kind === 'glazed' ? top - 0.45 : 2.2)));
        // leaves may differ per floor: { <level>: state, default: state }
        const lv = by.leaves && typeof by.leaves === 'object' ? (by.leaves[F.level] ?? by.leaves.default ?? null) : by.leaves;
        // blind: a pale blind drawn down behind the pane (instead of the dark room); panes: number of glass panes
        out.push({ a: by.at - w / 2, b: by.at + w / 2, y0, y1, kind, leaves: lv === undefined ? (spec.leaves ?? dflt) : lv, door: !!by.door, lit: !!(by.lit ?? by.door), blind: !!(by.blind ?? spec.blind), panes: by.panes });
      }
      return out;
    }
    const zs = zonesOnEdge(F, e);
    for (const [a, b, Z] of zs) {
      const w = b - a, m = (a + b) / 2;
      if (Z.kind === 'room') {
        if (type === 'balconies') out.push({ a: m - Math.min(1.5, w - 0.9) / 2, b: m + Math.min(1.5, w - 0.9) / 2, y0: 0, y1: top - 0.3, kind: 'door', leaves: dflt, Z });
        else out.push({ a: m - 0.65, b: m + 0.65, y0: 0.9, y1: 2.25, kind: 'window', leaves: 'open', Z });
      } else if (Z.kind === 'corridor' || Z.kind === 'core') {
        if (w > 1.2 && !ground) out.push({ a: m - 0.45, b: m + 0.45, y0: 1.0, y1: 2.1, kind: 'window' });
      } else {
        // public spaces: large glazing between piers
        const bays = Math.max(1, Math.round(w / 4.6));
        for (let i = 0; i < bays; i++) {
          const ba = a + (w * i) / bays, bb = a + (w * (i + 1)) / bays;
          { const door = !!Z.entrance && i === Math.floor(bays / 2); out.push({ a: ba + 0.35, b: bb - 0.35, y0: door ? 0 : 0.45, y1: top - 0.45, kind: 'glazed', door, lit: door }); }
        }
      }
    }
    if (zs.length || e.s1 - e.s0 < 1.6) return out;
    const every = spec.every ?? (type === 'glazed' || type === 'portico' ? 4.6 : 3.5);
    const n = Math.max(1, Math.floor((e.s1 - e.s0) / every)), step = (e.s1 - e.s0) / n;
    for (let i = 0; i < n; i++) {
      const m = e.s0 + step * (i + 0.5);
      if (type === 'glazed' || type === 'portico') out.push({ a: m - step / 2 + 0.35, b: m + step / 2 - 0.35, y0: ground ? 0.1 : 0.45, y1: top - 0.45, kind: 'glazed' });
      else if (type === 'balconies') out.push({ a: m - 0.7, b: m + 0.7, y0: 0, y1: Math.min(2.2, top - 0.3), kind: 'door', leaves: spec.leaves ?? dflt });
      else out.push({ a: m - 0.65, b: m + 0.65, y0: 0.9, y1: Math.min(2.25, top - 0.2), kind: 'window', leaves: spec.leaves ?? 'open' });
    }
    return out;
  }
  function buildFacades(bk, noEdges, B, F, shape, top, h) {
    const t = 0.3;
    const ground = F.level === 0;
    for (const e of shape.edges) {
      const spec = facadeOf(B, e, F.level);
      const type = spec.type;
      if (type === 'none') continue;
      const { s0, s1 } = e;
      const openings = edgeOpenings(B, F, e, spec, top, ground);
      const key = type === 'ribbed' ? 'ribbed' : type === 'stone' ? 'stone' : 'white';
      const uvs = type === 'ribbed' ? [1 / (spec.joint ?? 1), 1] : null;
      const fw = spec.frame ?? 0.06, fl = spec.flush ?? 0;   // wall skin proud of the slab edges by `flush` metres (no slab line on a continuous wall)
      const piece = (k, a, b, y0, y1, d0 = -fl, d1 = t, bucket = bk) => ebox(bucket, k, e, a, b, y0, y1, d0, d1, k === 'ribbed' ? uvs : null, !low && k === 'white' && d1 - d0 > 0.15 ? 0.006 : 0); // ASSUMED 6 mm render arris; stone solids stay untouched.
      // stone cladding: measured ranges on the edge, plus rooms flagged `stone`
      const stoneRanges = [...(spec.stone || [])];
      if (!['blank', 'ribbed', 'stone'].includes(type)) for (const [a, b, Z] of zonesOnEdge(F, e)) if (Z.stone) stoneRanges.push([a, b]);
      const inStone = (a, b) => stoneRanges.some(([sa, sb]) => a >= sa - 1e-3 && b <= sb + 1e-3);
      // wall pieces: full-height between openings, plus sill and lintel under/over each opening
      const runs = subtract([[s0, s1]], openings.map((o) => [o.a, o.b]));
      for (const [a, b] of runs) {
        for (const [pa, pb] of subtract([[a, b]], stoneRanges)) piece(key, pa, pb, 0, top);
        for (const [sa, sb] of stoneRanges) piece('stone', Math.max(a, sa), Math.min(b, sb), 0, top);
      }
      for (const o of openings) {
        const k = o.Z?.stone || inStone(o.a, o.b) ? 'stone' : key;
        piece(k, o.a, o.b, 0, o.y0);
        piece(k, o.a, o.b, o.y1, top);
        // ASSUMED 18 cm setback, 6 cm timber/metal frame; the photos show a pale
        // reveal separating the dark opening from the render. Wall boxes own the reveals.
        const recess = 0.18, gy0 = o.y0 + 0.05, gy1 = o.y1 - 0.06;
        const xs = [o.a + fw], xe = [], mullions = [];
        const count = o.panes ?? (o.kind === 'glazed' ? Math.max(1, Math.round((o.b - o.a) / 1.25)) : 2);
        for (let i = 1; i < count; i++) {
          const x = o.a + (o.b - o.a) * i / count;
          xe.push(x - fw / 2); xs.push(x + fw / 2); mullions.push(x);
        }
        xe.push(o.b - fw);
        const transom = o.y1 - o.y0 > 2.6 ? o.y0 + 2.2 : null;
        const rows = transom ? [[gy0, transom], [transom + fw, gy1]] : [[gy0, gy1]];
        for (let i = 0; i < xs.length; i++) for (const [ya, yb] of rows) {
          // Extract the outward face only; no transparent back face doubles the tint.
          const g = edgeBoxGeo(e, xs[i], xe[i], ya, yb, recess + 0.015, recess + 0.02);
          const ix = [], n = g.attributes.normal;
          for (let j = 0; j < g.index.count; j += 3) {
            const v = g.index.getX(j);
            if (n.getX(v) * e.n[0] + n.getZ(v) * e.n[1] > 0.9) ix.push(g.index.getX(j), g.index.getX(j + 1), g.index.getX(j + 2));
          }
          g.setIndex(ix); noEdges.add(o.door ? 'glass_lit' : 'glass', g);
        }
        piece('frame', o.a, o.b, o.y0, gy0, recess, recess + 0.07, noEdges);
        piece('frame', o.a, o.b, gy1, o.y1, recess, recess + 0.07, noEdges);
        piece('frame', o.a, o.a + fw, gy0, gy1, recess, recess + 0.07, noEdges);
        piece('frame', o.b - fw, o.b, gy0, gy1, recess, recess + 0.07, noEdges);
        for (const x of mullions) piece('frame', x - fw / 2, x + fw / 2, gy0, gy1, recess, recess + 0.07, noEdges);
        if (transom) for (let i = 0; i < xs.length; i++) piece('frame', xs[i], xe[i], transom, transom + fw, recess, recess + 0.07, noEdges);
        if (o.y0 > 0.1) piece('concrete', o.a - 0.025, o.b + 0.025, o.y0 - 0.025, o.y0 + 0.005, -0.055, 0.175, noEdges);
        // Shadowed backing stays behind the glass, with a small warm entrance panel.
        {
          // the room picture: the outward face of a thin box 0.2 m behind the pane (further back, another block's white wall can stand in front of it at a corner), with uvs laid across the bay
          const g = edgeBoxGeo(e, o.a + fw, o.b - fw, gy0, gy1, recess + 0.2, recess + 0.22), ix = [], n = g.attributes.normal, P = g.attributes.position, uv = g.attributes.uv;
          for (let j = 0; j < g.index.count; j += 3) {
            const v = g.index.getX(j);
            if (n.getX(v) * e.n[0] + n.getZ(v) * e.n[1] > 0.9) ix.push(g.index.getX(j), g.index.getX(j + 1), g.index.getX(j + 2));
          }
          g.setIndex(ix);
          let t0 = Infinity, t1 = -Infinity, ya = Infinity, yb = -Infinity;
          const along = (i) => P.getX(i) * -e.n[1] + P.getZ(i) * e.n[0];
          for (const i of ix) { t0 = Math.min(t0, along(i)); t1 = Math.max(t1, along(i)); ya = Math.min(ya, P.getY(i)); yb = Math.max(yb, P.getY(i)); }
          for (const i of ix) uv.setXY(i, (along(i) - t0) / (t1 - t0 || 1), (P.getY(i) - ya) / (yb - ya || 1));
          // 21 Nov 2026: `blind` bays show a pale lit blind here (the attic's closed beige blinds in 41M56 / 41M34)
          noEdges.add(o.blind ? 'curtain' : ground || o.kind === 'glazed' ? 'backing' : spec.curtains !== false ? 'backing_room' : 'cheek', g);
          // dark returns at both ends and overhead: seen at a slant, the gap beside the picture showed the white wall behind
          for (const [a, b] of [[o.a + fw - 0.03, o.a + fw], [o.b - fw, o.b - fw + 0.03]]) piece('cheek', a, b, gy0, gy1, recess + 0.03, recess + 0.22, noEdges);
          piece('cheek', o.a + fw, o.b - fw, gy1 - 0.03, gy1, recess + 0.03, recess + 0.22, noEdges);
          piece('cheek', o.a + fw, o.b - fw, gy0, gy0 + 0.03, recess + 0.03, recess + 0.22, noEdges);
        }
        if (o.lit) piece('glow', o.a + fw + 0.02, o.b - fw - 0.02, gy0 + 0.02, gy1 - 0.02, 0.65, 0.67, noEdges);
        if (o.door) {
          // double door: heavy frame, centre stile, a door-head transom, push bars and a threshold step
          const cm = (o.a + o.b) / 2, dh = Math.min(o.y1 - 0.15, o.y0 + 2.2);
          piece('frame', o.a, o.b, dh, dh + 0.1, 0.09, 0.19, noEdges);
          piece('frame', cm - 0.05, cm + 0.05, o.y0, dh, 0.09, 0.19, noEdges);
          piece('frame', o.a, o.a + fw * 1.8, o.y0, o.y1, 0.09, 0.19, noEdges);
          piece('frame', o.b - fw * 1.8, o.b, o.y0, o.y1, 0.09, 0.19, noEdges);
          for (const x of [cm - 0.2, cm + 0.2]) piece('frame', x - 0.015, x + 0.015, o.y0 + 0.95, o.y0 + 1.25, 0.04, 0.09, noEdges);
          piece('concrete', o.a - 0.1, o.b + 0.1, 0, 0.05, -0.35, 0.12);
        }
        if (o.leaves) {
          const st = o.leaves === true ? 'open' : o.leaves, lw = (o.b - o.a) / 2;
          // Catastro 2008 and 41M30 show folding pairs projecting from the jamb.
          // ASSUMED angles: 72° open, 38° half-open, 155° second folding leaf.
          for (const side of [0, 1]) {
            const closed = st === 'closed' || st === (side ? 'right' : 'left');
            const sign = side ? -1 : 1, hinge = side ? o.b - 0.012 : o.a + 0.012;
            const w = (lw - 0.024) / 2, angle = closed ? 0 : (st === 'half' ? 38 : 72) * Math.PI / 180;
            const a1 = side ? Math.PI - angle : angle;
            shutterLeaf(noEdges, e, hinge, o.y0 + 0.012, -0.045, w, o.y1 - o.y0 - 0.024, a1, !low && type === 'balconies', !!side);
            const x2 = hinge + Math.cos(a1) * (w + 0.006), d2 = -0.045 - Math.sin(a1) * (w + 0.006);
            const a2 = closed ? a1 : a1 - sign * 155 * Math.PI / 180;
            shutterLeaf(noEdges, e, x2, o.y0 + 0.012, d2, w, o.y1 - o.y0 - 0.024, a2, !low && type === 'balconies', !!side);
          }
        }
      }
      // The structural slab owns this band. Only a proud finish skin covers it;
      // never overlay a full wall box on the slab's outer face.
      if (fl > 0) for (const [a, b] of subtract([[s0, s1]], stoneRanges)) piece(key, a, b, top, h, -fl, -0.001);
      for (const [sa, sb] of stoneRanges) piece('stone', Math.max(s0, sa), Math.min(s1, sb), top, h, -0.012, -0.001);
      // contact shade where the wall meets the ground / the balcony slab
      if (spec.shade !== false && (!ground || !spec.noShade)) aoStrip(noEdges, e, s0, s1, 0, -0.01, 0.55, 'up');
      // under a balcony or roof slab: the top of the wall is darker
      if (type === 'balconies' && spec.shade !== false) aoStrip(noEdges, e, s0, s1, top - 0.75, -0.012, 0.75 + SLAB, 'down');
    }
  }
  // soft contact darkening: a strip on the outside face of a wall (d = -0.01),
  // dark at y0 ('up' fades upwards) or at y1 ('down' fades downwards)
  function aoStrip(bucket, e, a, b, y0, d, hgt, dir) {
    if (b - a < 0.05) return;
    const g = edgeBoxGeo(e, a, b, y0, y0 + hgt, d - 0.004, d);
    // keep only the outward face (the box's -depth face) and give it a 0..1 v coordinate
    const pos = g.attributes.position, uv = g.attributes.uv;
    const nrm = g.attributes.normal;
    const keep = [];
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const v = ix[i];
      if (nrm.getX(v) * e.n[0] + nrm.getZ(v) * e.n[1] > 0.9) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    g.setIndex(keep);
    for (let i = 0; i < pos.count; i++) {
      const f = (pos.getY(i) - y0) / hgt;
      const u = ((pos.getX(i) - e.p0[0]) * e.u[0] + (pos.getZ(i) - e.p0[1]) * e.u[1] - a) / (b - a);
      uv.setXY(i, u, dir === 'up' ? f : 1 - f);
    }
    bucket.add('ao_v', g);
  }
  function buildCanopy(bk, B, W, D, h) {
    const c = B.canopy;
    for (const side of c.sides) {
      const d = c.depth;
      if (side === 'S') bk.box('white', [-0.3, h - c.fascia, -d], [W + 0.3, h + 0.05, 0]);
      if (side === 'N') bk.box('white', [-0.3, h - c.fascia, D], [W + 0.3, h + 0.05, D + d]);
      const n = Math.max(2, Math.round(W / c.columns));
      for (let i = 0; i <= n; i++) {
        const x = 0.4 + ((W - 0.8) * i) / n;
        const z = side === 'S' ? -d + 0.45 : D + d - 0.45;
        bk.box('white', [x - 0.22, 0, z - 0.22], [x + 0.22, h - c.fascia, z + 0.22]);
      }
    }
  }
  // open porch: a flat roof slab on columns over the block outline (no walls)
  //   porch: { height, thickness, fascia, columns: { edges: [keys], every, size, inset } }
  function buildPorch(bk, B, shape, F, h) {
    const p = B.porch, top = p.height ?? h, th = p.thickness ?? 0.3, fas = p.fascia ?? 0.5;
    roofShell(bk, shape.poly, shape.ring, top, th, fas, 0, 'white', 0.05, p.soffit ? tinted('white', p.soffit) : 'white');
    bk.add(p.floor ? tinted('paving', p.floor) : 'paving', polyPrism(shape.poly, -0.35, 0.02));
    const c = p.columns;
    if (!c) return;
    const size = c.size ?? 0.45, inset = c.inset ?? 0.45, every = c.every ?? 4.6;
    for (const e of shape.ring) {
      if (!e.keys.some((k) => c.edges.includes(k))) continue;
      const at = c.at ? c.at : (() => { const n = Math.max(1, Math.round((e.len - 0.8) / every)); return Array.from({ length: n + 1 }, (_, i) => 0.4 + ((e.len - 0.8) * i) / n); })();
      for (const s of at) ebox(bk, 'white', e, s - size / 2, s + size / 2, 0, top - fas, inset - size / 2, inset + size / 2);
    }
  }
  function buildBalconies(bk, noEdges, B, F, shape) {
    // Adjacent cantilevers share a mitred boundary, including the rounded corner.
    // Rectangular strips used to overlap on every arc segment and fight for depth.
    const depths = shape.ring.map(e => {
      const spec = facadeOf(B, e, F.level);
      return spec.type === 'balconies' ? (spec.balcony?.depth ?? B.balcony?.depth ?? 1.3) : 0;
    });
    const outer = offsetPoly(shape.poly, depths);
    for (const e of shape.edges) {
      const spec = facadeOf(B, e, F.level);
      if (spec.type !== 'balconies') continue;
      const rooms = zonesOnEdge(F, e).filter(([, , Z]) => Z.kind === 'room');
      if (!rooms.length && !spec.bays && !spec.balcony && !spec.every) continue;
      const bal = { ...(B.balcony || {}), ...(spec.balcony || {}) };
      const bd = bal.depth || 1.3, fas = bal.fascia ?? 0.18;
      const [start, end] = bal.span ?? [0, e.len];
      const a0 = Math.max(0, start), a1 = Math.min(e.len, end);
      const point = (a, d) => [e.p0[0] + e.u[0] * a + e.n[0] * d, e.p0[1] + e.u[1] * a + e.n[1] * d];
      const i = shape.ring.findIndex(r => r.keys.some(k => e.keys.includes(k)) && Math.abs(r.n[0] - e.n[0]) < 1e-5 && Math.abs(r.n[1] - e.n[1]) < 1e-5);
      // For polygon arcs use vertex identity (all arc segments share a facade key).
      const ri = shape.rect ? i : shape.ring.findIndex(r => r.p0 === e.p0);
      const j = (ri + 1) % outer.length;
      const reverse = ri >= 0 && e.u[0] * shape.ring[ri].u[0] + e.u[1] * shape.ring[ri].u[1] < 0;
      const A = a0 <= 0.001 && ri >= 0 ? outer[reverse ? j : ri] : point(a0, bd);
      const C = a1 >= e.len - 0.001 && ri >= 0 ? outer[reverse ? ri : j] : point(a1, bd);
      const P = [point(a0, 0), point(a1, 0), C, A];
      bk.add('white', polyPrism(P, -0.02 - fas, -0.02, low ? 0 : 0.012));
      bk.add('tiles', polyPrism(offsetPoly(P, P.map(() => -0.025)), -0.019, 0));
      const rail = ringEdges([A, C, point(a1, 0), point(a0, 0)])[0];
      const rh = bal.railing ?? 0.98, gap = bal.bars ?? 0.13;
      const bar = (a, b, y0, y1, d0, d1) => ebox(noEdges, 'iron', rail, a, b, y0, y1, d0, d1);
      const wire = (e2, a, b, y0, y1, d0, d1) => noEdges.add('iron', markWire(edgeBoxGeo(e2, a, b, y0, y1, d0, d1)));   // a thin vertical bar
      bar(0, rail.len, rh, rh + 0.03, 0.03, 0.07);
      bar(0, rail.len, 0.025, 0.05, 0.038, 0.062);
      for (let a = 0.055; a < rail.len - 0.025; a += gap) wire(rail, a - 0.008, a + 0.008, 0.025, rh, 0.042, 0.058);
      const ret = bal.returns || [];
      [[0, a0 + 0.04], [1, a1 - 0.04]].forEach(([i, a]) => {
        if (!ret[i]) return;
        ebox(noEdges, 'iron', e, a - 0.02, a + 0.02, rh, rh + 0.03, -bd + 0.05, -0.05);
        for (let o = 0.12; o < bd - 0.06; o += gap) wire(e, a - 0.008, a + 0.008, 0.025, rh, -o - 0.016, -o);
      });
      if (bal.dividers !== false) for (const [a] of rooms.slice(1)) ebox(bk, 'white', e, a - 0.05, a + 0.05, 0, 2.0, -bd + 0.1, 0);
      // 21 Nov 2026: balcony.sets: [{ at, levels? }]: a small folding table between two folding chairs, wooden slats on
      // thin metal legs (the street photos show them on several balconies). Existing material keys of a room floor
      // (wood, frame), so no extra draw call; about 200 triangles a set. Sizes ASSUMED (common bistro furniture).
      for (const st of bal.sets || []) {
        if (st.levels && !st.levels.includes(F.level)) continue;
        const c = st.at, dm = -Math.min(0.6, bd / 2);
        const piece = (k, a, b, y0, y1, d0, d1) => ebox(noEdges, k, e, Math.min(a, b), Math.max(a, b), y0, y1, d0, d1);
        const leg = (a, d, y1) => piece('frame', a - 0.012, a + 0.012, 0, y1, d - 0.012, d + 0.012);
        piece('wood', c - 0.3, c + 0.3, 0.7, 0.73, dm - 0.3, dm + 0.3);   // table top
        for (const [da, dd] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) leg(c + da, dm + dd, 0.7);
        for (const side of [-1, 1]) {
          const s = c + side * 0.62, back = s + side * 0.2;   // chair centre; its back on the side away from the table
          piece('wood', s - 0.2, s + 0.2, 0.44, 0.47, dm - 0.2, dm + 0.2);           // seat
          piece('wood', back, back + side * 0.03, 0.56, 0.86, dm - 0.19, dm + 0.19);  // back
          leg(s - side * 0.18, dm - 0.18, 0.44); leg(s - side * 0.18, dm + 0.18, 0.44);
          leg(back, dm - 0.18, 0.86); leg(back, dm + 0.18, 0.86);
        }
      }
    }
  }
  // One inset roof core and a mitred perimeter ring: no duplicate outer faces
  // between roof slab / fascia / parapet. The underside is white render.
  function roofShell(bk, P, ring, h, thickness, fascia, parapet, material = 'roof', lip = 0.08, soffit = 'white') {
    const widths = ring.map(e => perEdge(parapet, e, 0) ? 0.15 : 0.12);
    const inner = offsetPoly(P, widths.map(w => -w));
    const g = polyPrism(inner, h - thickness, h), pos = g.attributes.position, normal = g.attributes.normal;
    const top = [], rest = [];
    for (let i = 0; i < pos.count; i += 3) (normal.getY(i) > 0.9 ? top : rest).push(i, i + 1, i + 2);
    const cap = g.clone(); cap.setIndex(top); bk.add(material, cap);
    g.setIndex(rest); bk.add(soffit, g);
    ring.forEach((e, i) => {
      const j = (i + 1) % P.length, f = perEdge(fascia, e, thickness), pp = perEdge(parapet, e, 0);
      bk.add('white', polyPrism([P[i], P[j], inner[j], inner[i]], h - f, h + (pp || lip)));
    });
  }
  function buildRoof(bk, noEdges, B, shape, h) {
    const r = B.roof || { overhang: 0.3, fascia: 0.3 };
    const P = offsetPoly(shape.poly, shape.ring.map(e => perEdge(r.overhang, e, 0.3)));
    roofShell(bk, P, shape.ring, h, SLAB, r.fascia, r.parapet, r.material || 'roof');
  }
  // rooftop letters: sign: { text, color, height, side (edge key), from, to (along the edge), inset, lift, font }
  function buildSign(noEdges, B, shape, L, frame, h) {
    const S = B.sign;
    const e = shape.edges.find((x) => x.keys.includes(String(S.side ?? 'S'))) || shape.edges[0];
    const from = S.from ?? e.len * 0.2, to = S.to ?? e.len * 0.8;
    const w = to - from, ht = S.height ?? 1, inset = S.inset ?? 0.4, lift = S.lift ?? 0.25;
    const key = 'sign_' + B.id;
    if (S.depth && !M[key]) {
      // real 3D channel letters: `depth` metres deep, solid `color`
      M[key] = new THREE.MeshStandardMaterial({ color: S.color || '#3a3634', emissive: S.color || '#000', emissiveIntensity: S.glow ?? 0.18, roughness: 0.4, metalness: 0.1 });
      M[key].clipShadows = true; M[key].envMap = env;
    }
    if (!M[key]) {
      M[key] = new THREE.MeshStandardMaterial({ map: signTexture(S.text ?? 'HOTEL', S.color, w / ht, S.font, !!S.fill), transparent: true, alphaTest: 0.4, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide });
      M[key].clipShadows = true;
    }
    const m = new THREE.Mesh(S.depth ? lettersGeo(S.text ?? 'HOTEL', w / ht, S.font || '800 {px}px Assistant, Arial, sans-serif', w, ht, S.depth, !!S.fill) : new THREE.PlaneGeometry(w, ht), mat(L, key));
    const mid = (from + to) / 2;
    m.position.set(e.p0[0] + e.u[0] * mid - e.n[0] * inset, h + lift + ht / 2, e.p0[1] + e.u[1] * mid - e.n[1] * inset);
    m.rotation.y = Math.atan2(e.n[0], e.n[1]);
    m.castShadow = true;
    place(m, frame, L);
    if (S.frame === false) return;
    // light steel frame behind the letters
    ebox(noEdges, 'iron', e, from, to, h + lift + 0.12, h + lift + 0.132, inset + 0.08, inset + 0.092);
    ebox(noEdges, 'iron', e, from, to, h + lift + ht - 0.22, h + lift + ht - 0.208, inset + 0.08, inset + 0.092);
    // the posts are thin bars too (markWire): a solid black stroke where one shows between the words (21 Nov 2026)
    for (let s = from + 0.25; s < to; s += 1.5) noEdges.add('iron', markWire(edgeBoxGeo(e, s - 0.009, s + 0.009, h, h + lift + ht - 0.15, inset + 0.08, inset + 0.098)));
  }

  // ---------- site: ground (blueprint grid → real ground), streets, planting, sky ----------
  const C = bounds.getCenter(new THREE.Vector3());
  const R = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z);
  const HAZE = new THREE.Color(cfg.haze || '#d5dde2');
  const grassTex = TEX.grass?.map || null;
  const groundU = { uBlue: { value: 1 }, uBg: { value: BLUE.clone() }, uCenter: { value: new THREE.Vector2(C.x, C.z) }, uR: { value: R },
    uGrass: { value: grassTex }, uHasGrass: { value: grassTex ? 1 : 0 }, uTint: { value: new THREE.Color(look.groundTint || '#ffffff') },
    // look.ground: a plain colour instead of grass (the building alone on a clean stage)
    uPlain: { value: new THREE.Color(look.ground || '#ffffff') }, uHasPlain: { value: look.ground ? 1 : 0 } };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.ShaderMaterial({
    uniforms: groundU, depthWrite: true,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uBlue; uniform vec3 uBg; uniform vec2 uCenter; uniform float uR; uniform sampler2D uGrass; uniform float uHasGrass; uniform vec3 uTint; uniform vec3 uPlain; uniform float uHasPlain; varying vec3 vW;
      float grid(vec2 p, float s){ vec2 g = abs(fract(p/s-.5)-.5)/fwidth(p/s); return 1.-min(min(g.x,g.y),1.); }
      void main(){
        float d = length(vW.xz-uCenter);
        vec3 blue = vec3(.047,.137,.255);
        vec3 bp = blue + vec3(.25,.45,.6)*(grid(vW.xz,1.)*.18 + grid(vW.xz,5.)*.45);
        vec3 g1 = texture2D(uGrass, vW.xz/2.5).rgb, g2 = texture2D(uGrass, vW.xz/11.).rgb;
        vec3 dry = vec3(.55,.50,.38);
        vec3 tex = g1 * (0.7 + 0.6 * g2.g) * vec3(1.05, 1.0, 0.8);
        tex = mix(vec3(dot(tex, vec3(.3, .59, .11))), tex, .5) * 1.1;
        float lum = dot(tex, vec3(.3, .59, .11));
        vec3 grass = mix(vec3(.42,.42,.30), mix(vec3(.46,.56,.30) * (.55 + 1.1 * lum), dry, smoothstep(.35, .75, g2.r) * .3), uHasGrass);
        vec3 real = mix(grass * uTint, vec3(.55,.53,.42), smoothstep(uR*1.1, uR*3.0, d));
        real = mix(real, uPlain, uHasPlain);
        vec3 c = mix(real, bp, uBlue);
        c = mix(c, uBg, smoothstep(uR*2.0, uR*6.0, d));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.36;
  scene.add(ground);
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(R * 5, R * 5), new THREE.ShadowMaterial({ opacity: 0.3 }));
  shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.set(C.x, -0.345, C.z); shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  // sky dome: the HDRI sky in the finished views, the plain page colour in the blueprint
  const skyU = { uMap: { value: TEX.sky || null }, uMix: { value: 0 }, uBg: { value: BLUE.clone() }, uHaze: { value: HAZE.clone() }, uRot: { value: THREE.MathUtils.degToRad(cfg.skyRotation ?? 0) },
    // look.sky = { zenith, horizon, clouds (0..1 cover) }: painted sky with soft clouds instead of the HDRI backdrop (the HDRI still lights the scene)
    uPaint: { value: look.sky ? 1 : 0 }, uZen: { value: new THREE.Color(look.sky?.zenith || '#2b6cc4') }, uHor: { value: new THREE.Color(look.sky?.horizon || '#a8cbef') },
    uCloud: { value: look.sky?.clouds ?? 0.5 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize((modelMatrix*vec4(position,1.)).xyz - cameraPosition); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform sampler2D uMap; uniform float uMix; uniform vec3 uBg; uniform vec3 uHaze; uniform float uRot; uniform float uPaint; uniform vec3 uZen; uniform vec3 uHor; uniform float uCloud; varying vec3 vD;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      void main(){
        vec3 d = normalize(vD);
        float a = atan(d.z, d.x) + uRot;
        vec2 uv = vec2(fract(a/6.2831853 + .5), asin(clamp(d.y,-1.,1.))/3.1415927 + .5);
        vec3 s = texture2D(uMap, uv).rgb;
        if (uPaint > .5) {
          float up = clamp(d.y, 0., 1.);
          s = mix(uHor, uZen, pow(smoothstep(0., .75, up), .65));
          vec2 cp = d.xz / (d.y + .22) * 1.1 + vec2(3.7, 1.3);
          float cv = fbm(cp * .9) * .72 + fbm(cp * 2.3 + 5.) * .28;
          // More cloud towards the horizon, clearer overhead (the facade photos look up).
          float cover = uCloud * mix(1., .88, smoothstep(.25, .65, d.y));
          float cl = smoothstep(1. - cover * .62 - .22, 1. - cover * .62 + .12, cv) * smoothstep(.0, .12, d.y);
          float lit = clamp(.55 + (fbm(cp * .9 + vec2(.15, .25)) - cv) * 5., .55, 1.);
          vec3 cc = mix(vec3(.62, .68, .78), vec3(1.04, 1.03, 1.0), lit);
          s = mix(s, cc, cl * .96);
        }
        s = mix(uHaze, s, smoothstep(0.0, uPaint > .5 ? 0.04 : 0.22, d.y));      // hazy horizon meeting the ground fade
        gl_FragColor = vec4(mix(uBg, s, uMix), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);

  const site = new THREE.Group(); scene.add(site);
  const siteBk = new Bucket();
  const siteMats_hills = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.BackSide });   // already hazy by colour; scene fog would wash it white
  const S = cfg.site || {};
  if (cfg.street) {
    const z = cfg.street.z, w = cfg.street.width;
    siteBk.box('asphalt', [bounds.min.x - 60, -0.36, z - w / 2], [bounds.max.x + 60, -0.33, z + w / 2]);
    for (let x = bounds.min.x - 60; x < bounds.max.x + 60; x += 6) siteBk.box('stripe', [x, -0.33, z - 0.06], [x + 3, -0.325, z + 0.06]);
  }
  // streets from map polylines: asphalt, kerbs, markings
  const segEdge = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1e-6; const u = [dx / len, dz / len]; return { p0: a, u, n: [u[1], -u[0]], len }; };
  for (const r of S.roads || []) {
    const w = r.width || 7;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const e = segEdge(r.pts[i], r.pts[i + 1]);
      ebox(siteBk, 'asphalt', e, -0.3, e.len + 0.3, -0.37, -0.34, -w / 2, w / 2);
      ebox(siteBk, 'kerb', e, 0, e.len, -0.37, -0.2, w / 2, w / 2 + 0.22);
      ebox(siteBk, 'kerb', e, 0, e.len, -0.37, -0.2, -w / 2 - 0.22, -w / 2);
      ebox(siteBk, 'stripe', e, 0, e.len, -0.34, -0.335, w / 2 - 0.35, w / 2 - 0.25);
      ebox(siteBk, 'stripe', e, 0, e.len, -0.34, -0.335, -w / 2 + 0.25, -w / 2 + 0.35);
      if (r.lines === 'centre') for (let s = 1; s < e.len - 1; s += 9) ebox(siteBk, 'stripe', e, s, Math.min(s + 4.5, e.len), -0.34, -0.335, -0.06, 0.06);
    }
    for (const p of r.pts) { const g = new THREE.CylinderGeometry(w / 2, w / 2, 0.03, 20); g.translate(p[0], -0.355, p[1]); siteBk.add('asphalt', g); }
  }
  // paved areas: a polygon (asphalt) or { pts, surface: 'asphalt' | 'paving' } (pale concrete / flags)
  for (const A of S.paved || []) {
    const P = Array.isArray(A) ? A : A.pts, key = (!Array.isArray(A) && A.surface) || 'asphalt';
    const y = A.height ?? -0.345; // Optional apron top; default preserves existing paved areas.
    siteBk.add(key, polyPrism(P, -0.37, y));
    const outer = offsetPoly(P, P.map(() => 0.18));
    for (let i = 0; i < P.length; i++) {
      const j = (i + 1) % P.length;
      siteBk.add('kerb', polyPrism([P[i], P[j], outer[j], outer[i]], -0.37, y + 0.018, low ? 0 : 0.008));
    }
  }
  // footpaths / pavements: polylines with a width, in pale paving { pts, width }
  for (const W of S.walks || []) {
    for (let i = 0; i + 1 < W.pts.length; i++) {
      const e = segEdge(W.pts[i], W.pts[i + 1]);
      ebox(siteBk, 'paving', e, -0.05, e.len + 0.05, -0.37, -0.335, -(W.width || 2) / 2, (W.width || 2) / 2);
    }
  }
  for (const p of S.parking || []) {
    const e = segEdge(p.a, p.b);
    for (let s = 0; s <= e.len; s += p.every || 2.5) ebox(siteBk, 'stripe', e, s - 0.06, s + 0.06, -0.345, -0.34, 0, p.depth || 5);
  }
  for (const [x0, z0, x1, z1] of S.rails || []) {
    const e = segEdge([x0, z0], [x1, z1]);
    ebox(siteBk, 'rail', e, 0, e.len, 0.25, 0.6, -0.03, 0.03);
    for (let s = 0; s <= e.len; s += 2) ebox(siteBk, 'rail', e, s - 0.05, s + 0.05, -0.36, 0.55, 0.03, 0.12);
  }
  // planting: leafy hedges, displaced cypress spindles, card-canopy trees, oleanders
  const rnd = rng(11);
  for (const hd of S.hedges || []) {
    if (Array.isArray(hd)) { const [x0, z0, x1, z1, hh] = hd; siteBk.add('hedge', hedgeGeo(x0, -0.36, z0, x1, (hh ?? 1.8) - 0.36, z1, rnd)); continue; }
    // clipped cypress hedge: a row of leafy columns with an irregular top { from, to, h, w, columns: true, pitch }
    if (hd.columns) {
      const len = Math.hypot(hd.to[0] - hd.from[0], hd.to[1] - hd.from[1]), pitch = hd.pitch ?? 0.5, w = hd.w ?? 0.9;
      const n = Math.max(2, Math.round(len / pitch)), ux = (hd.to[0] - hd.from[0]) / len, uz = (hd.to[1] - hd.from[1]) / len;
      const core = new THREE.BoxGeometry(len, (hd.h ?? 1.8) * 0.82, w * 0.7);
      core.rotateY(Math.atan2(-uz, ux)); core.translate((hd.from[0] + hd.to[0]) / 2, (hd.h ?? 1.8) * 0.41 - 0.36, (hd.from[1] + hd.to[1]) / 2);
      siteBk.add('treeCore', core);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, hh = (hd.h ?? 1.8) * (0.95 + 0.07 * rnd()), rad = w * (0.34 + 0.08 * rnd());
        const pts = [[0.85, 0], [1, 0.2], [1, 0.7], [0.95, 0.94], [0.7, 0.99], [0.3, 1]].map(([f, v]) => new THREE.Vector2(rad * f, v * hh));
        const g = new THREE.LatheGeometry(pts, 8);
        const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * rad * 3 / 0.45, uv.getY(k) * hh / 0.45);   // fine leaf scale: these hedges are seen from close by
        const m = mergeVerts(g); displace(m, rad * 0.07, 3.0, rnd() * 50);
        m.translate(hd.from[0] + ux * len * t + (rnd() - 0.5) * 0.12, -0.36, hd.from[1] + uz * len * t + (rnd() - 0.5) * 0.12);
        siteBk.add('cypress', m);
      }
      continue;
    }
    // oriented hedge { from: [x, z], to: [x, z], h, w }
    const len = Math.hypot(hd.to[0] - hd.from[0], hd.to[1] - hd.from[1]), w = hd.w ?? 0.8;
    const g = hedgeGeo(-len / 2, -0.36, -w / 2, len / 2, (hd.h ?? 1.8) - 0.36, w / 2, rnd);
    g.rotateY(Math.atan2(-(hd.to[1] - hd.from[1]), hd.to[0] - hd.from[0]));
    g.translate((hd.from[0] + hd.to[0]) / 2, 0, (hd.from[1] + hd.to[1]) / 2);
    siteBk.add('hedge', g);
  }
  for (const [x, z, hh] of S.cypresses || []) siteBk.add('cypress', cypressGeo(x, z, hh ?? 10, rnd));
  for (const [x, z, s] of S.trees || []) {
    const t = new THREE.CylinderGeometry(0.07 * s / 8 + 0.05, 0.16 * s / 8 + 0.09, s * 0.6, 8); t.translate(x, s * 0.3 - 0.36, z);   /* slim tapered trunk: a thick post reads as a toy tree */ siteBk.add('trunk', t);
    // crown: 4–6 leafy clumps (small dark core + alpha leaf cards), merged
    const nc = 4 + Math.floor(rnd() * 3);
    for (let c = 0; c < nc; c++) {
      const a = rnd() * Math.PI * 2, rr = s * 0.25 * rnd();
      const cx = x + Math.cos(a) * rr, cz = z + Math.sin(a) * rr, cy = s * (0.62 + 0.25 * rnd()), cs = s * (0.24 + 0.1 * rnd());
      siteBk.add('treeCore', blobGeo(cx, cy, cz, cs * 0.6, cs * 0.5, rnd));
      for (const g of cardsGeo(cx, cy, cz, cs, cs * 0.8, Math.round(14 + s * 1.5), 1.6 + s * 0.08, rnd)) siteBk.add('leaves', g);
    }
  }
  // surrounding buildings as plain pale volumes { poly: [[x, z], ...], h, color? }: context, so the
  // building does not stand alone on an empty plain (take them from OSM with tools/footprint.mjs)
  const paint = (g, col, top) => {
    const c = new THREE.Color(col), t = new THREE.Color(top ?? col), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let i = 0; i < n; i++) { const k = (g.attributes.position.getY(i) - y0) / Math.max(1e-6, y1 - y0); arr[i * 3] = c.r + (t.r - c.r) * k; arr[i * 3 + 1] = c.g + (t.g - c.g) * k; arr[i * 3 + 2] = c.b + (t.b - c.b) * k; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  };
  const NEIGHBOUR_TINTS = ['#e9e4d9', '#ded8cc', '#efe9df', '#d9d2c4', '#e4ddd0'];
  (S.neighbours || []).forEach((nb, i) => {
    if (!nb.poly || nb.poly.length < 3) return;
    const shape = new THREE.Shape(nb.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: nb.h ?? 6, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, -0.36, 0);
    const ng = g.index ? g.toNonIndexed() : g; ng.deleteAttribute('uv'); ng.computeVertexNormals();
    siteBk.add(`neighbour${i % NEIGHBOUR_TINTS.length}`, ng);   // the bucket keeps position/normal/uv only, so the tint is per material
  });
  // distant hills / tree line all round { radius, height, color, haze }: a far silhouette in the haze
  if (S.hills) {
    const R = S.hills.radius ?? 240, H = S.hills.height ?? 22, seg = 160;
    const g = new THREE.CylinderGeometry(R, R, 1, seg, 1, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const top = H * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(a * 3 + 1.3) * Math.cos(a * 7 + 0.4)) + 0.12 * Math.sin(a * 23));
      p.setY(i, p.getY(i) > 0 ? Math.max(2, top) - 0.36 : -0.36);
    }
    const ng = g.toNonIndexed(); ng.deleteAttribute('uv'); ng.deleteAttribute('normal');
    const hills = paint(ng, S.hills.color || '#93a596', S.hills.haze || '#8fa3ad');
    const hm = new THREE.Mesh(hills, siteMats_hills()); hm.renderOrder = -1; site.add(hm);
  }
  for (const [x, z, s = 1] of S.oleanders || []) {
    siteBk.add('treeCore', blobGeo(x, 0.75 * s - 0.36, z, 0.55 * s, 0.5 * s, rnd));
    for (const g of cardsGeo(x, 0.95 * s - 0.36, z, 1.1 * s, 0.85 * s, 34, 0.9, rnd)) siteBk.add('oleander', g);
  }
  const siteMats = {
    asphalt: pbr(TEX.asphalt, { color: '#8a8a8a', roughness: 0.95 }),
    paving: pbr(TEX.concrete, { color: '#cfc8bb', roughness: 0.92 }),
    stripe: new THREE.MeshStandardMaterial({ color: '#eeeee8', roughness: 0.8 }),
    kerb: pbr(TEX.concrete, { color: '#c9c6bf', roughness: 0.9 }),
    rail: new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.35, metalness: 0.8 }),
    hedge: new THREE.MeshStandardMaterial({ map: foliageTex('#2a4018', '#a2c25a', false), roughness: 0.95 }),
    cypress: new THREE.MeshStandardMaterial({ map: foliageTex('#2a3b1c', '#5c7434', false), roughness: 0.95 }),
    treeCore: new THREE.MeshStandardMaterial({ color: '#33481f', roughness: 1 }),
    leaves: new THREE.MeshStandardMaterial({ map: foliageTex('#3e5a26', '#7b9446', true), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9 }),
    oleander: new THREE.MeshStandardMaterial({ map: foliageTex('#365227', '#5d7a3a', true, ['#e05a8a', '#f4f0f0', '#d63d6e']), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#4b3f33', roughness: 1 }),
    ...Object.fromEntries(NEIGHBOUR_TINTS.map((c, i) => [`neighbour${i}`, new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })])),
    signBox: new THREE.MeshStandardMaterial({ color: '#2b2a29', roughness: 0.6, metalness: 0.2 }),
  };
  if ((S.paved || []).some(a => a.surface === 'paving')) {
    const joints = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#e4e1db'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b2ada3'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
      // ASSUMED 0.8 m pale flags: photo evidence is pavement, exact paving is hidden.
    }, [0.8, 0.8]);
    siteMats.paving.map = joints;
    if (!low) { siteMats.paving.bumpMap = joints; siteMats.paving.bumpScale = 0.006; }
  }
  for (const [key, geos] of siteBk.map) {
    const m = new THREE.Mesh(mergeGeometries(geos, false), siteMats[key]);
    geos.forEach(g => g.dispose());
    m.castShadow = !['asphalt', 'stripe', 'kerb', 'paving'].includes(key); m.receiveShadow = true;
    site.add(m);
  }
  // free-standing signs (e.g. the restaurant sign by the road)
  for (const sg of S.signs || []) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(boxGeo(-sg.w / 2, sg.post, -0.2, sg.w / 2, sg.post + sg.h, 0.2), siteMats.signBox);
    const base = new THREE.Mesh(boxGeo(-sg.w / 2 + 0.2, -0.36, -0.15, sg.w / 2 - 0.2, sg.post, 0.15), siteMats.signBox);
    const faceTex = sg.disc ? totemTexture(sg) : signTexture(sg.text, sg.color || '#e9e2cf', sg.w / sg.h, '600 {px}px Assistant, Arial, sans-serif');
    if (sg.panel) box.material = new THREE.MeshStandardMaterial({ color: sg.panel, roughness: 0.6 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sg.w * (sg.disc ? 0.98 : 0.9), sg.h * (sg.disc ? 0.96 : 0.8)), new THREE.MeshStandardMaterial({ map: faceTex, transparent: !sg.disc, roughness: 0.5 }));
    face.position.set(0, sg.post + sg.h / 2, -0.205); face.rotation.y = Math.PI;
    box.castShadow = base.castShadow = true;
    g.add(box, base, face); g.position.set(sg.at[0], 0, sg.at[1]); g.rotation.y = THREE.MathUtils.degToRad(sg.rot || 0);
    site.add(g);
  }

  // sun: compass azimuth / elevation (cfg.sun) turned into this building's frame.
  // __building.setSun(az, el) moves it at run time (tools/compare.mjs lights the model like each photo).
  const placeSun = (azDeg, elDeg) => {
    const b = THREE.MathUtils.degToRad(cfg.geo?.bearing ?? 0);
    const az = THREE.MathUtils.degToRad(azDeg), el = THREE.MathUtils.degToRad(elDeg);
    const e = Math.sin(az), n = Math.cos(az);
    const dir = new THREE.Vector3((-Math.cos(b) * e + Math.sin(b) * n) * Math.cos(el), Math.sin(el), (Math.sin(b) * e + Math.cos(b) * n) * Math.cos(el));
    sun.position.copy(C).addScaledVector(dir, R * 2);
  };
  placeSun(cfg.sun?.azimuth ?? 215, cfg.sun?.elevation ?? 45);

  // sun / shadow camera around the building
  sun.target.position.copy(C);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 4 });
  sun.shadow.camera.updateProjectionMatrix();

  // ---------- camera keyframes (story) ----------
  const target0 = new THREE.Vector3(C.x, 0, C.z);
  // hero: the presented side as the building's best real photo shows it
  //   cfg.hero = { pos: [x, y, z], target: [x, y, z], fov } (world metres, vertical fov in degrees)
  const hero = cfg.hero ? {
    pos: new THREE.Vector3(...cfg.hero.pos), tgt: new THREE.Vector3(...cfg.hero.target), fov: cfg.hero.fov ?? 38,
  } : null;
  let heroAz = 200;
  const heroKey = (t) => {
    const off = hero.pos.clone().sub(hero.tgt), d = off.length();
    return { t, az: THREE.MathUtils.radToDeg(Math.atan2(off.x, off.z)), el: THREE.MathUtils.radToDeg(Math.asin(off.y / d)), dist: d, tgt: hero.tgt, fov: hero.fov, hero: true };
  };
  if (hero) heroAz = heroKey(0).az;
  const tgtAt = (ty) => new THREE.Vector3(C.x, ty, C.z);
  const K = [
    { t: 0.00, az: heroAz, el: 88, dist: R * 1.35, tgt: tgtAt(0) },
    { t: 0.12, az: heroAz, el: 88, dist: R * 1.25, tgt: tgtAt(0) },
    { t: 0.24, az: heroAz + 35, el: 34, dist: R * 1.55, tgt: tgtAt(topY * 0.25) },
    { t: 0.50, az: heroAz + 18, el: 20, dist: R * 1.45, tgt: tgtAt(topY * 0.45) },
    ...(hero ? [heroKey(0.58), heroKey(0.64)] : [{ t: 0.64, az: heroAz - 22, el: 8, dist: R * 1.15, tgt: tgtAt(topY * 0.42) }]),
    { t: 0.82, az: heroAz + 25, el: 30, dist: R * 1.75, tgt: tgtAt(topY * 0.95) },
    { t: 1.00, az: heroAz + 30, el: 32, dist: R * 1.75, tgt: tgtAt(topY * 0.95) },
  ];
  // portrait screens need the camera further back to fit the building's width
  const fit = () => Math.max(1, Math.pow(1.3 / camera.aspect, 0.75));
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  let camFov = 38, heroW = 0, shiftNow = -1;
  // move the picture away from the story card while the hero view is on screen
  function applyShift(w) {
    const sh = cfg.hero?.shift || [0, 0];
    const W = stage.clientWidth, Hh = stage.clientHeight, wide = W >= Hh;
    const v = Math.round(w * 1000) / 1000;
    if (v === shiftNow && camera.view?.fullWidth === W && camera.view?.fullHeight === Hh) return;
    shiftNow = v;
    if (v <= 0) { camera.clearViewOffset(); return; }
    camera.setViewOffset(W, Hh, wide ? -sh[0] * v * W : 0, wide ? 0 : sh[1] * v * Hh, W, Hh);
  }
  const setFov = (f) => { if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); } };
  // [vertical fov, distance factor] of a key on this screen. Hero keys keep the photo's
  // framing: the photo's frame stays inside the screen (wider screens see a little more,
  // capped), and past an 80° fov the camera backs off along its own ray.
  function keyLens(k) {
    if (!k.hero) return [k.fov ?? 38, fit()];
    const ratio = Math.max((cfg.hero.aspect ?? camera.aspect) / camera.aspect, 0.62);
    let t = Math.tan(THREE.MathUtils.degToRad(k.fov) / 2) * ratio, mul = 1;
    const cap = Math.tan(THREE.MathUtils.degToRad(40));
    if (t > cap) { mul = t / cap; t = cap; }
    return [THREE.MathUtils.radToDeg(2 * Math.atan(t)), mul];
  }
  function camAt(p) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1].t) i++;
    const a = K[i], b = K[i + 1];
    const s = ease(clamp((p - a.t) / (b.t - a.t), 0, 1));
    const az = THREE.MathUtils.degToRad(lerp(a.az, b.az, s)), el = THREE.MathUtils.degToRad(lerp(a.el, b.el, s));
    const fa = keyLens(a), fb = keyLens(b);
    const dist = lerp(a.dist * fa[1], b.dist * fb[1], s);
    camTgt.lerpVectors(a.tgt, b.tgt, s);
    camPos.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(dist).add(camTgt);
    camFov = lerp(fa[0], fb[0], s);
    heroW = (a.hero ? 1 - s : 0) + (b.hero ? s : 0);
    return { pos: camPos, tgt: camTgt };
  }

  // ---------- story → scene state ----------
  const nLev = levels.length;
  const EXPLODE_GAP = 3.4;
  function applyStory(p) {
    const blue = 1 - smooth(0.46, 0.6, p);
    for (const L of levels) {
      const i = L.index;
      // ground floor plan lines sweep in during the first chapter
      setIf(L.sweep, 'constant', i === 0 ? lerp(bounds.min.x - 2, bounds.max.x + 4, smooth(0.02, 0.14, p)) : 1e4, 1e-3);
      const a = 0.22 + (i / nLev) * 0.24, b = a + 0.1;
      L.lineBuild = i === 0 ? Math.max(0.02 + 0.98 * smooth(0.18, 0.26, p), 0) : smooth(a - 0.04, a + 0.05, p);
      L.build = smooth(a + 0.02, b, p);
      if (i === 0 && p < 0.18) L.lineBuild = 0.06;   // plan only
      L.explode = smooth(0.66, 0.8, p);
      L.away = 0;
    }
    // Blueprint edges must fade completely: a 3% residue tinted every finished joint blue.
    applyCommon(blue, 1 - smooth(0.5, 0.6, p), smooth(0.66, 0.8, p));
    const siteOn = p > 0.46;
    if (site.visible !== siteOn) site.visible = siteOn;
    const g = Math.max(smooth(0.46, 0.58, p), 0.001);
    if (Math.abs(site.scale.y - g) > 1e-4) site.scale.set(1, g, 1);
  }
  // explode e: 0..1; cut: cutaway factor 0..1
  // Planes stay the same objects. Only .constant changes, which does not rebuild
  // the clipping shader. Writes are skipped when the value already matches.
  const bgColor = new THREE.Color();
  const setIf = (obj, key, v, eps = 1e-4) => { if (Math.abs(obj[key] - v) > eps) obj[key] = v; };
  function applyCommon(blue, lineOpacity, cut) {
    for (const L of levels) {
      const yOff = L.explode * L.index * EXPLODE_GAP + L.away * 140;
      setIf(L.group.position, 'y', yOff, 1e-3);
      const base = L.y + L.group.position.y;
      const full = L.h + Math.max(1.6, (L.over || 0) + 0.1);   // + roof fascia / sign / rooftop solids above the floor
      const cutH = lerp(full, CUT, cut);
      setIf(L.clipSolid, 'constant', base + Math.min(L.build * full, cutH) + (L.build <= 0 ? -1 : 0));
      setIf(L.clipLine, 'constant', base + Math.min(L.lineBuild * full, cutH) + 0.001);
      setIf(L.lineMat, 'opacity', lineOpacity);
      if (L.lines) L.lines.visible = lineOpacity > 0.001;
      const vis = L.away < 0.6 && (L.build > 0 || L.lineBuild > 0);
      if (L.group.visible !== vis) L.group.visible = vis;
    }
    groundU.uBlue.value = blue;
    bgColor.copy(BLUE).lerp(HAZE, 1 - blue);
    scene.background.copy(bgColor); scene.fog.color.copy(bgColor); groundU.uBg.value.copy(bgColor);
    skyU.uBg.value.copy(bgColor); skyU.uMix.value = TEX.sky ? 1 - blue : 0;
    hemi.intensity = lerp(0.25, look.hemi ?? (TEX.sky ? 0.35 : 0.75), 1 - blue);
    sun.intensity = lerp(1.0, look.sun ?? (TEX.sky ? 2.0 : 2.6), 1 - blue);
    renderer.toneMappingExposure = lerp(0.85, look.exposure ?? (TEX.sky ? 0.97 : 1.05), 1 - blue);
  }

  // ---------- explore mode ----------
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(84);
  controls.minDistance = 8; controls.maxDistance = R * 3;
  controls.enablePan = false;
  controls.addEventListener('start', () => kick());
  controls.addEventListener('change', () => kick());
  controls.addEventListener('end', () => kick());
  const ex = { explode: 1, floorTarget: 'all' };
  const levelAnim = levels.map(() => ({ explode: 1, away: 0 }));
  let camTween = null;
  function tweenCamera(pos, tgt, dur = 1.1) {
    camTween = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: tgt.clone() };
  }
  function focusFloor(f) {
    state.floor = f;
    state.selected = null; hideCard();
    renderFloorButtons();
    if (f === 'all') {
      const { pos, tgt } = camAt(1);
      tweenCamera(pos, tgt);
    } else {
      const L = levels[f];
      const tgt = target0.clone(); tgt.y = L.y + 0.5;
      const dir = camera.position.clone().sub(controls.target).setY(0).normalize();
      const pos = tgt.clone().addScaledVector(dir, R * 0.95 * fit()); pos.y = tgt.y + R * 0.85 * fit();
      tweenCamera(pos, tgt);
    }
    kick();
  }
  function updateExplore(dt) {
    const k = 1 - Math.exp(-dt * 5);
    let moving = false;
    for (const L of levels) {
      const a = levelAnim[L.index];
      const wantExplode = state.floor === 'all' ? 1 : 0;
      const wantAway = state.floor === 'all' ? 0 : L.index > state.floor ? 1 : 0;
      a.explode += (wantExplode - a.explode) * k;
      a.away += (wantAway - a.away) * k;
      if (Math.abs(wantExplode - a.explode) < 1e-3) a.explode = wantExplode;
      if (Math.abs(wantAway - a.away) < 1e-3) a.away = wantAway;
      if (a.explode !== wantExplode || a.away !== wantAway) moving = true;
      L.explode = a.explode; L.away = a.away;
      L.build = 1; L.lineBuild = 1;
    }
    applyCommon(0, 0, 1);
    if (!site.visible) site.visible = true;
    if (site.scale.y !== 1) site.scale.set(1, 1, 1);
    if (camTween) {
      camTween.t += dt;
      const s = ease(clamp(camTween.t / camTween.dur, 0, 1));
      camera.position.lerpVectors(camTween.p0, camTween.p1, s);
      controls.target.lerpVectors(camTween.t0, camTween.t1, s);
      if (s >= 1) camTween = null;
      else moving = true;
    }
    if (controls.enabled && controls.update()) moving = true;
    return moving;
  }

  // ---------- picking ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hl = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#d4a94f', transparent: true, opacity: 0.45, depthWrite: false }));
  const hlEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#b8862e' }));
  hl.add(hlEdge); hl.visible = false; hl.renderOrder = 3; scene.add(hl);
  const selHl = hl.clone(); selHl.material = hl.material.clone(); selHl.material.color.set('#c9963a'); selHl.material.opacity = 0.6; scene.add(selHl); selHl.visible = false;
  const pickList = [];
  function pickables() {
    pickList.length = 0;
    for (const L of levels) if (L.group.visible && L.away < 0.5) for (const z of L.zones) pickList.push(z.hit);
    return pickList;
  }
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables(), false);
    return hits.length ? hits[0].object.userData.zone : null;
  }
  function setHighlight(mesh, z) {
    if (!z) { mesh.visible = false; return; }
    const [x0, z0, x1, z1] = z.rect;
    mesh.visible = true;
    mesh.scale.set(x1 - x0 - 0.1, 0.12, z1 - z0 - 0.1);
    mesh.rotation.set(0, z.frame.rotation.y, 0);
    const L = levels[z.level];
    mesh.position.copy(z.center); mesh.position.y = L.y + L.group.position.y + 0.1;
  }
  const tip = $('#tip');
  renderer.domElement.addEventListener('pointermove', (ev) => {
    if (state.mode !== 'explore' || ev.pointerType === 'touch') return;
    const z = pick(ev);
    state.hover = z;
    renderer.domElement.style.cursor = z ? 'pointer' : 'grab';
    if (z) {
      tip.textContent = zoneTitle(z);
      tip.style.transform = `translate(${ev.clientX + 14}px, ${ev.clientY + 14}px)`;
      tip.hidden = false;
    } else tip.hidden = true;
    kick();
  });
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (ev) => { down = [ev.clientX, ev.clientY]; });
  renderer.domElement.addEventListener('pointerup', (ev) => {
    if (state.mode !== 'explore' || !down) return;
    if (Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
    const z = pick(ev);
    if (z) selectZone(z); else { state.selected = null; hideCard(); kick(); }
  });

  // ---------- zone card ----------
  const roomCache = new Map();
  // room categories for the labels and tips (rooms/index.js), loaded with the page
  const roomNames = await import(`${cfg.roomsDir}index.js`).then((m) => Object.fromEntries(m.ROOMS.map((r) => [r.id, r.name]))).catch(() => ({}));
  async function roomConfig(id) {
    if (!roomCache.has(id)) roomCache.set(id, import(`${cfg.roomsDir}${id}.js`).then((m) => m.default).catch(() => null));
    return roomCache.get(id);
  }
  function zoneTitle(z) {
    const t = UI[state.lang];
    if (z.name) return z.name[state.lang];
    // a room shows its category only: the room numbers come from an assumed layout (docs/BUILDING_AUTHORING.md)
    if (z.kind === 'room') return roomNames[z.room]?.[state.lang] || t.room;
    return z.id;
  }
  const card = $('#card');
  async function selectZone(z) {
    state.selected = z;
    kick();
    if (state.floor === 'all') { /* stay exploded, just highlight */ }
    const t = UI[state.lang];
    const rc = z.room ? await roomConfig(z.room) : null;
    if (state.selected !== z) return;
    const rt = rc?.text?.[state.lang];
    const lvl = levels[z.level].name[state.lang];
    const title = zoneTitle(z);
    const sub = z.kind !== 'room' && rt?.name && rt.name !== title ? rt.name : '';
    const facts = z.kind === 'room' ? (rt?.facts || '') : (z.info?.[state.lang] || '');
    let photo = '';
    if (rc?.photoDir && rc.photos) {
      const first = Object.values(rc.photos).flat()[0];
      if (first) photo = rc.photoDir + first;
    }
    card.innerHTML = `
      ${photo ? `<div class="ph" style="background-image:url('${photo}')"></div>` : ''}
      <div class="cb">
        <div class="lv">${lvl}</div>
        <h3>${title}</h3>
        ${sub ? `<div class="sub">${sub}</div>` : ''}
        ${facts ? `<p>${facts}</p>` : ''}
        <div class="acts">
          ${z.room ? `<button class="btn ghost" data-act="enter">${t.enter}</button>` : ''}
          ${z.kind === 'room' || z.room ? `<a class="btn gold" target="_blank" rel="noopener" href="${rc?.booking || cfg.booking}">${t.book}</a>` : ''}
        </div>
      </div>
      <button class="x" aria-label="${t.close}">×</button>`;
    card.hidden = false;
    card.querySelector('.x').onclick = () => { state.selected = null; hideCard(); };
    const enter = card.querySelector('[data-act=enter]');
    if (enter) enter.onclick = () => openRoom(z.room);
  }
  function hideCard() { card.hidden = true; }
  const viewer = $('#viewer');
  function openRoom(id) {
    // inside the hotel site (?host=site, building.html): the site opens the room in its own dialog, one 3D at a time
    if (window.__hostTell) { window.__hostTell({ type: 'open-room', id }); return; }
    viewer.querySelector('iframe').src = `${cfg.roomViewer}?room=${encodeURIComponent(id)}&lang=${state.lang}`;
    viewer.hidden = false;
  }
  viewer.querySelector('.x').onclick = () => { viewer.hidden = true; viewer.querySelector('iframe').src = 'about:blank'; };

  // ---------- labels for public spaces ----------
  const labelsEl = $('#labels');
  const labels = [];
  for (const L of levels) for (const z of L.zones) {
    if (z.kind === 'room' || z.kind === 'corridor' || z.kind === 'core' || !z.name) continue;
    if (z.block === 'atico') continue;
    const el = document.createElement('div'); el.className = 'lbl'; labelsEl.appendChild(el);
    labels.push({ z, el });
  }
  const v3 = new THREE.Vector3();
  const labelState = new WeakMap();
  function updateLabels() {
    const show = state.mode === 'explore';
    const w = stage.clientWidth, h = stage.clientHeight;
    for (const { z, el } of labels) {
      let st = labelState.get(el);
      if (!st) labelState.set(el, st = { opacity: '', transform: '', text: '' });
      const L = levels[z.level];
      const vis = show && L.group.visible && L.away < 0.3 && (state.floor === 'all' ? z.level === 0 : z.level === state.floor);
      const hide = () => { if (st.opacity !== '0') { st.opacity = '0'; el.style.opacity = '0'; } };
      if (!vis) { hide(); continue; }
      v3.copy(z.center); v3.y = L.y + L.group.position.y + 1.6;
      v3.project(camera);
      if (v3.z > 1) { hide(); continue; }
      const title = zoneTitle(z);
      if (st.text !== title) { st.text = title; el.textContent = title; }
      const tr = `translate(-50%,-100%) translate(${(v3.x * 0.5 + 0.5) * w}px, ${(-v3.y * 0.5 + 0.5) * h}px)`;
      if (st.transform !== tr) { st.transform = tr; el.style.transform = tr; }
      if (st.opacity !== '1') { st.opacity = '1'; el.style.opacity = '1'; }
    }
  }

  // ---------- UI ----------
  const story = cfg.story;
  const chapters = $('#chapters');
  const progress = $('#progress');
  const floorsEl = $('#floors');
  function renderText() {
    const t = UI[state.lang];
    document.documentElement.lang = state.lang;
    $('#brand').innerHTML = `<div class="hotel">${cfg.name}</div><small>${cfg.place[state.lang]}</small>`;
    chapters.innerHTML = story[state.lang].map((c, i) => `
      <section class="ch" data-i="${i}"><div class="kicker">${c.kicker}</div><h2>${c.title}</h2><p>${c.body}</p>
      ${i === story[state.lang].length - 1 ? `<button class="btn gold big" data-act="explore">${t.explore}</button>` : ''}</section>`).join('');
    chapters.querySelector('[data-act=explore]').onclick = () => enterExplore();
    progress.innerHTML = story[state.lang].map(() => '<i></i>').join('');
    $('#skip').textContent = t.skip;
    $('#back').textContent = '← ' + t.back;
    $('#book').textContent = t.book; $('#book').href = cfg.booking;
    $('#hint').textContent = t.hint;
    $('#note').textContent = t.note;
    $('#scrollcue span').textContent = t.scroll;
    $('#loading span').textContent = t.loading;
    document.querySelectorAll('#langs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === state.lang));
    renderFloorButtons();
    if (state.selected) selectZone(state.selected);
  }
  function renderFloorButtons() {
    const t = UI[state.lang];
    const used = levels.filter((L) => L.zones.length && L.zones.some((z) => z.kind !== 'service' || L.index === 0));
    floorsEl.innerHTML = [`<button data-f="all" aria-pressed="${state.floor === 'all'}">${t.all}</button>`,
      ...used.slice().reverse().map((L) => `<button data-f="${L.index}" aria-pressed="${state.floor === L.index}">${L.name[state.lang]}</button>`)].join('');
    floorsEl.querySelectorAll('button').forEach((b) => { b.onclick = () => focusFloor(b.dataset.f === 'all' ? 'all' : Number(b.dataset.f)); });
  }
  document.querySelectorAll('#langs button').forEach((b) => { b.onclick = () => { state.lang = b.dataset.lang; renderText(); }; });
  $('#skip').onclick = () => enterExplore();
  // inside the hotel site the story is the site's own page: "Volver a la historia" closes this explorer
  $('#back').onclick = () => (window.__hostTell ? window.__hostTell({ type: 'close-tour' }) : leaveExplore());

  let raf = 0;
  let loopOn = false;
  let dirty = true;
  function kick() {
    dirty = true;
    if (!loopOn || raf) return;
    raf = requestAnimationFrame(frame);
  }

  function enterExplore() {
    state.mode = 'explore';
    document.body.classList.add('exploring');
    const { pos, tgt } = camAt(1);
    camera.position.copy(pos); controls.target.copy(tgt); setFov(camFov); applyShift(0);
    for (const a of levelAnim) { a.explode = 1; a.away = 0; }
    state.floor = 'all';
    controls.enabled = true;
    renderFloorButtons();
    kick();
  }
  function leaveExplore() {
    state.mode = 'story';
    document.body.classList.remove('exploring');
    controls.enabled = false;
    hideCard(); tip.hidden = true; hl.visible = false; selHl.visible = false;
    camTween = null;
    followScroll = true;
    window.scrollTo({ top: document.documentElement.scrollHeight - innerHeight - 2 });
    kick();
  }

  // Scroll only marks the page dirty. Layout is read in the frame, so a burst of
  // wheel events does not measure scrollHeight or allocate once per event.
  // ?p= holds the camera until the visitor actually scrolls.
  let followScroll = !params.has('p');
  let scrollPending = false;
  function readScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    state.pTarget = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
  }
  addEventListener('scroll', () => { followScroll = true; scrollPending = true; kick(); }, { passive: true });
  if (followScroll) readScroll();
  state.p = state.pTarget;

  // A page that is hidden (the hotel site sets its film's frame to display: none while a viewer is open) has a 0 x 0
  // stage: 0 / 0 made the aspect NaN, the story camera NaN through fit(), and three.js threw on the NaN clipping
  // planes ("firstElem.toArray is not a function"). Keep the last real size until the page is shown again.
  const hiddenStage = () => !stage.clientWidth || !stage.clientHeight;
  addEventListener('resize', () => {
    if (hiddenStage()) return;
    camera.aspect = stage.clientWidth / stage.clientHeight; camera.updateProjectionMatrix();
    qualityPr = stillPr();   // the pixel budget follows the window
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    kick();
  });

  renderText();
  if (params.get('explore') === '1') enterExplore();
  if (params.has('p')) { state.pTarget = state.p = Number(params.get('p')); }
  // ?stage=1: this page is the moving picture behind another page. The hotel site (site/index.html) pins it and
  // plays the story as its own page scrolls: the texts and buttons here are hidden (building.html, body.stage) and
  // the story's progress comes from the host page: postMessage({ type: 'story', p: 0..1 }), same origin only.
  if (params.get('stage') === '1') {
    document.body.classList.add('stage');
    followScroll = false;
    addEventListener('message', (e) => {
      if (e.origin !== location.origin) return;
      const d = e.data;
      if (d && d.type === 'story' && typeof d.p === 'number') { state.pTarget = clamp(d.p, 0, 1); kick(); }
    });
    if (parent !== window) parent.postMessage({ type: 'story-ready' }, location.origin);
  }

  // ---------- loop ----------
  // One frame when the camera, the story or the pointer changes. Idle schedules nothing.
  const CHAPTERS = [0, 0.12, 0.24, 0.52, 0.66, 1.01];
  const cue = $('#scrollcue');
  let lastTick = 0;
  let lastChapter = -1;
  let cueOpacity = '';
  let reducedPr = false;
  const shadowPrev = new Float64Array(4 + levels.length * 5);
  let shadowReady = false;
  // Moving frames (18 Nov 2026, owner: "the building reconstruction goes too bad on performance"). Measured on an
  // integrated Radeon through the site's film: 19-24 ms a frame at 1920x1080, so under 60 a second, and more on a
  // larger window. Three things keep motion smooth on such a chip:
  //  - at most MOVE_PX render pixels while moving (1080p still gets one per CSS pixel; 1440p and 4K get fewer);
  //  - motionScale: if the frames still come slower than ~48 a second, the moving picture drops to 0.8x of that,
  //    step by step down to 0.5x, and climbs back only where frames come much faster than 60 a second;
  //  - the full-quality still frame (supersampled, with ambient occlusion: 70-300 ms on that chip) waits SETTLE_MS
  //    after the last movement, so a pause between two wheel ticks no longer freezes the scroll.
  const MOVE_PX = coarse ? 1.3e6 : 2.6e6, SETTLE_MS = 220;
  let motionScale = 1, lastMoveAt = -1e9, settleTimer = 0, wasMoving = false, lastScaleAt = 0;
  const gaps = [];
  function motionRatio() {
    const cap = Math.sqrt(MOVE_PX / Math.max(1, stage.clientWidth * stage.clientHeight));
    return Math.max(0.35, Math.min(qualityPr, 1, cap) * motionScale);
  }
  function noteFrameGap(moving, raw, now) {
    if (moving && wasMoving && raw < 250) {
      gaps.push(raw);
      if (gaps.length >= 14) {
        // the mean, not the median: when every second frame misses the screen's refresh the median still reads 16.7
        const med = gaps.reduce((a, b) => a + b, 0) / gaps.length; gaps.length = 0;
        if (med > 21 && motionScale > 0.5) { motionScale = Math.max(0.5, motionScale * 0.8); lastScaleAt = now; }
        else if (med < 11 && motionScale < 1 && now - lastScaleAt > 4000) { motionScale = Math.min(1, motionScale * 1.12); lastScaleAt = now; }
      }
    } else if (!moving) gaps.length = 0;
    wasMoving = moving;
  }
  let aoFx = null;
  function ensureAo() {
    if (aoFx) return aoFx;
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: coarse ? 0 : 4 });
    const composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = look.ao ?? 0.85;
    gtao.updateGtaoMaterial({ radius: look.aoRadius ?? 1.1, distanceExponent: 1.3, thickness: 1.2, scale: 1.0, samples: coarse ? 8 : 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 2, rings: 2, samples: 16 });
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
    return (aoFx = { composer, gtao });
  }
  function applyPixelRatio(moving) {
    if (legacy) return;
    const next = moving ? motionRatio() : qualityPr;
    reducedPr = next < qualityPr - 1e-3;
    if (Math.abs(renderer.getPixelRatio() - next) < 1e-3) return;
    renderer.setPixelRatio(next);
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  }
  function noteShadows() {
    if (legacy) return;
    let i = 0;
    let changed = !shadowReady;
    const take = (v) => {
      if (!changed && Math.abs(shadowPrev[i] - v) > 1e-4) changed = true;
      shadowPrev[i++] = v;
    };
    take(sun.intensity);
    take(renderer.toneMappingExposure);
    take(site.scale.y);
    take(site.visible ? 1 : 0);
    for (const L of levels) {
      take(L.group.position.y);
      take(L.group.visible ? 1 : 0);
      take(L.clipSolid.constant);
      take(L.clipLine.constant);
      take(L.sweep.constant);
    }
    shadowReady = true;
    if (!changed) return;
    renderer.shadowMap.needsUpdate = true;
    sun.shadow.needsUpdate = true;
  }
  function frame(now) {
    raf = 0;
    if (hiddenStage()) { lastTick = 0; return; }   // nothing to draw; the resize on showing it kicks a frame
    const raw = lastTick ? now - lastTick : 16;
    lastTick = now || performance.now();
    const dt = Math.min(raw / 1000, 0.05);
    let moving = false;
    if (state.mode === 'story') {
      if (scrollPending && followScroll) { scrollPending = false; readScroll(); }
      if (Math.abs(state.p - state.pTarget) > 1e-4) {
        const k = reduced ? 1 : 1 - Math.exp(-dt * 6);
        state.p += (state.pTarget - state.p) * k;
        if (Math.abs(state.p - state.pTarget) <= 1e-4) state.p = state.pTarget;
        else moving = true;
      }
      applyStory(state.p);
      camAt(state.p);
      if (state.fixedCam) { camPos.copy(state.fixedCam.pos); camTgt.copy(state.fixedCam.tgt); camFov = state.fixedCam.fov; }
      setFov(camFov);
      applyShift(state.fixedCam ? (state.fixedCam.hero ? 1 : 0) : heroW);
      camera.position.copy(camPos);
      camera.lookAt(camTgt);
      const n = story[state.lang].length;
      let ci = 0; while (ci < n - 1 && state.p >= CHAPTERS[ci + 1] - 0.02) ci++;
      if (ci !== lastChapter) {
        chapters.querySelectorAll('.ch').forEach((el, i) => el.classList.toggle('on', i === ci));
        progress.querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', i <= ci));
        lastChapter = ci;
      }
      const op = state.p < 0.03 ? '1' : '0';
      if (cueOpacity !== op) { cueOpacity = op; cue.style.opacity = op; }
      if (hl.visible) hl.visible = false;
      if (selHl.visible) selHl.visible = false;
    } else {
      moving = updateExplore(dt);
      setHighlight(hl, state.hover && state.hover !== state.selected ? state.hover : null);
      setHighlight(selHl, state.selected);
      lastChapter = -1;
    }
    dirty = false;
    noteFrameGap(moving, raw, lastTick);
    // a frame right after movement is still drawn the cheap way; the full one follows once things have been still
    let cheap = moving;
    if (moving) { lastMoveAt = lastTick; if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; } }
    else if (!legacy && !reduced && lastTick - lastMoveAt < SETTLE_MS) {
      cheap = true;
      if (!settleTimer) settleTimer = setTimeout(() => { settleTimer = 0; kick(); }, SETTLE_MS - (lastTick - lastMoveAt) + 8);
    }
    applyPixelRatio(cheap);
    WIRE_PX.value = Math.max(1, stage.clientHeight * renderer.getPixelRatio());   // thin bars: pixels of this frame
    updateLabels();
    noteShadows();
    // Settled frames of the finished building get ambient occlusion (soft shade under the slabs, in the window
    // reveals and where walls meet): without it every white face is one flat tone. Not while it moves (cost) and
    // not while floors are clipped or lifted (the occlusion pass does not see the clip planes).
    const whole = state.mode === 'story' && levels.every((L) => L.build >= 0.999 && Math.abs(L.offset) < 1e-3 && L.group.visible);
    if (!legacy && !cheap && whole && params.get('ao') !== '0') {
      const A = ensureAo(), pr = renderer.getPixelRatio(), w = stage.clientWidth, h = stage.clientHeight;
      if (A.pr !== pr || A.w !== w || A.h !== h) { A.composer.setPixelRatio(pr); A.composer.setSize(w, h); Object.assign(A, { pr, w, h }); }
      A.composer.render();
    } else renderer.render(scene, camera);
    // The settled frame is full resolution. Keep going only while something is still moving.
    if (legacy || moving) kick();
  }
  recoverContext = () => {
    if (renderer.getContext().isContextLost()) return;
    const old = envTarget;
    envTarget = TEX.sky ? pmrem.fromEquirectangular(TEX.sky) : pmrem.fromScene(new RoomEnvironment(), 0.04);
    env = envTarget.texture;
    const oldGlass = glassTarget; glassTarget = pmrem.fromEquirectangular(glassPano);
    const update = m => { if (m?.envMap === old.texture) { m.envMap = env; m.needsUpdate = true; } else if (m?.envMap === oldGlass.texture) { m.envMap = glassTarget.texture; m.needsUpdate = true; } };
    Object.values(M).forEach(update);
    scene.traverse(o => (Array.isArray(o.material) ? o.material : [o.material]).forEach(update));
    old.dispose(); oldGlass.dispose();
    shadowReady = false;
    renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true;
    contextWasLost = false; kick();
  };
  if (contextWasLost) recoverContext();
  $('#loading').classList.add('done');
  loopOn = true;
  frame(performance.now());
  // setCamera(px, py, pz, tx, ty, tz, fov) holds a fixed story camera (photo matching);
  // setCamera() goes to the hero view; setCamera(null) releases it.
  function setCamera(...a) {
    if (a[0] === null) state.fixedCam = null;
    else if (!a.length) state.fixedCam = hero ? { pos: hero.pos.clone(), tgt: hero.tgt.clone(), fov: keyLens(heroKey(0))[0], hero: true } : null;
    else state.fixedCam = { pos: new THREE.Vector3(a[0], a[1], a[2]), tgt: new THREE.Vector3(a[3], a[4], a[5]), fov: a[6] ?? 38 };
    kick();
  }
  const setSun = (az, el) => { placeSun(az ?? cfg.sun?.azimuth ?? 215, el ?? cfg.sun?.elevation ?? 45); renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true; kick(); };
  window.__building = { state, levels, camera, scene, quality: () => ({ motionScale, motionRatio: motionRatio(), still: qualityPr }), invalidate: kick, enterExplore, focusFloor, selectZone, setCamera, setSun, pickZones: () => levels.flatMap((L) => L.zones) };
}
