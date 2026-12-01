// Room-specific builders for Restaurante El Motel (Hotel Empordà, Figueres).
// Conventions as in src/builders.js: wall-mounted pieces have their back on
// local z = 0 and face +z; free-standing pieces are centred on their origin.
// Repeated items (chairs, plates, glasses, bottles) are InstancedMeshes built
// from one merged geometry per material, so the whole room stays light.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bx, drapeGeometry } from './builders.js';

// Round 8 (18 Nov 2026): the restaurant drew 685-745k triangles a frame, 358k of them chairs, cloths and covers. The
// models below keep their outlines but drop the triangles that do not show: rounded edges cut finer than a pixel at
// any view, the flat middle of each cloth, hidden caps. LITE: phones (the engine's own test: a coarse pointer) and
// ?q=low get coarser versions of the repeated pieces (chairs, cloths, glasses, bottles) on top of that.
const LITE = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
  || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('q') === 'low');

// ---------- helpers ----------
const shadow = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();

/** Bake a transform into a geometry (returns the same geometry). */
function put(geo, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) {
  geo.applyMatrix4(new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
  return geo;
}
const rbg = (w, h, d, r = 0.01) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
// one-segment rounding for small repeated parts (chair frames)
const rbg1 = (w, h, d, r = 0.01) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
/**
 * A box with its edges rounded by one bevel (44 triangles; rbg1 is 108). Each vertex keeps its face's normal, so the
 * bevel shades as a round; UVs are rbg1's on every face. Silhouette within ~0.2 r of rbg1's.
 */
const bevelCache = {};
function bevelBox(w, h, d, r = 0.01) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const key = `${w}|${h}|${d}|${r}`;
  if (bevelCache[key]) return bevelCache[key].clone();
  const half = [w / 2, h / 2, d / 2];
  const ref = rbg1(w, h, d, r), rp = ref.attributes.position, rn = ref.attributes.normal, ru = ref.attributes.uv;
  // vertex of corner s (signs) on the face across axis k
  const vert = (k, s) => {
    const p = [0, 1, 2].map((j) => s[j] * (j === k ? half[j] : half[j] - r)), n = [0, 0, 0];
    n[k] = s[k];
    let uv = [0, 0];
    for (let i = 0; i < rp.count; i++) {
      if (Math.abs(rp.getX(i) - p[0]) + Math.abs(rp.getY(i) - p[1]) + Math.abs(rp.getZ(i) - p[2]) < 1e-6 && rn.getComponent(i, k) * s[k] > 0.999) { uv = [ru.getX(i), ru.getY(i)]; break; }
    }
    return { p, n, uv };
  };
  const pos = [], nor = [], uvs = [];
  const tri = (a, b, c) => {
    const e1 = [0, 1, 2].map((j) => b.p[j] - a.p[j]), e2 = [0, 1, 2].map((j) => c.p[j] - a.p[j]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const nn = [0, 1, 2].map((j) => a.n[j] + b.n[j] + c.n[j]);
    if (cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] < 0) [b, c] = [c, b];
    for (const v of [a, b, c]) { pos.push(...v.p); nor.push(...v.n); uvs.push(...v.uv); }
  };
  const quad = (a, b, c, d2) => { tri(a, b, c); tri(a, c, d2); };
  const S2 = [-1, 1];
  for (let k = 0; k < 3; k++) {
    const [i, j] = [0, 1, 2].filter((x) => x !== k);
    for (const sk of S2) {   // the face across k: its four corners in order round the face
      quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const s = [0, 0, 0]; s[k] = sk; s[i] = a; s[j] = b; return vert(k, s); }));
    }
    for (const si of S2) for (const sj of S2) {   // the bevel along axis k, between the faces across i and j
      const at = (sk, ax) => { const s = [0, 0, 0]; s[k] = sk; s[i] = si; s[j] = sj; return vert(ax, s); };
      quad(at(-1, i), at(1, i), at(1, j), at(-1, j));
    }
  }
  for (const sx of S2) for (const sy of S2) for (const sz of S2) tri(vert(0, [sx, sy, sz]), vert(1, [sx, sy, sz]), vert(2, [sx, sy, sz]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bevelCache[key] = g;
  return g.clone();
}
/**
 * pillowGeometry of src/builders.js with the rounding's segment count as a parameter (fixed at 5 there: 10 steps per
 * quarter round, 1452 triangles). Its puff and pinch move only the rounded band (the top is one flat quad), so fewer
 * segments keep the same shape: at 3 (588 triangles) within a fraction of a millimetre on a 2.5 cm round.
 */
function pillowGeo(w, h, d, { puff = 0.55, seed = 0, corner = 1, ears = 0, segments = 5 } = {}) {
  const r = Math.min(h * 0.48, w * 0.2, d * 0.2) * corner;
  let g = new RoundedBoxGeometry(w, h, d, segments, r);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ex = Math.min(1, Math.abs(x) / (w / 2)), ez = Math.min(1, Math.abs(z) / (d / 2));
    const e = Math.pow(Math.pow(ex, 6) + Math.pow(ez, 6), 1 / 6);
    const cr = Math.pow(ex * ez, 3);
    const k = Math.max(0.12, 1 - puff * Math.pow(Math.min(1, e), 3.5) - puff * 0.5 * cr);
    const wobble = 1 + 0.035 * Math.sin(x * 23 + z * 17 + seed) * Math.sin(x * 9 - z * 13 + seed * 2);
    p.setY(i, y * k * wobble);
    if (ears) { p.setX(i, x * (1 - ears * (1 - ez * ez))); p.setZ(i, z * (1 - ears * 1.4 * (1 - ex * ex))); }
    uv[i * 2] = x + w / 2; uv[i * 2 + 1] = z + d / 2;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
/**
 * An upholstered pad lying in x / z (thickness h along y, centred on y = 0) whose OUTLINE is a rectangle w x d with
 * corners rounded to R (21 Nov 2026, the dining armchairs' seat and back, salon-1 / dining-1). Its top and bottom are
 * grids over the outline, denser towards the rim, and the thickness falls off as (1 - e^8)^0.5 towards it (e: 0 at the
 * middle, 1 on the rim), so the top stays flat and the edge rolls round like stuffed velvet. UVs in metres, as
 * pillowGeo's. `lite`: fewer rings (phones, and tables seen from CHAIR_FAR).
 */
function cushionGeo(w, h, d, R, { lite = false } = {}) {
  const half = lite ? [0, 0.7, 0.95, 1] : [0, 0.45, 0.75, 0.9, 0.97, 1];
  const ts = [...half.slice(1).reverse().map((t) => -t), ...half], n = ts.length;
  const hw = w / 2, hd = d / 2, cx = hw - R, cz = hd - R;
  const pos = [], uv = [], idx = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let x = ts[i] * hw, z = ts[j] * hd;
      const ax = Math.abs(x) - cx, az = Math.abs(z) - cz;
      if (ax > 0 && az > 0) { const s = Math.max(ax, az) / Math.hypot(ax, az); x = Math.sign(x) * (cx + ax * s); z = Math.sign(z) * (cz + az * s); }
      const e = Math.max(Math.abs(ts[i]), Math.abs(ts[j]));
      pos.push(x, (side * h) / 2 * Math.sqrt(Math.max(0, 1 - e ** 8)), z); uv.push(x + hw, z + hd);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = base + j * n + i, b = a + 1, c = a + n, dd = c + 1;
      if (side > 0) idx.push(a, c, b, b, c, dd); else idx.push(a, b, c, b, dd, c);
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g = mergeVertices(g, 1e-6);   // top and bottom share the rim: one smooth rolled edge
  g.computeVertexNormals();
  return g;
}
/** Bend a pillow lying in x/z (thickness along y) so its long sides curve back: y -= k * x^2. */
function curveX(g, k) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - k * p.getX(i) ** 2); g.computeVertexNormals(); return g; }
const V2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));

/** Merge geometries (position / normal / uv) into one non-indexed geometry. */
function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
    const arr = new Float32Array(total * n);
    let o = 0;
    for (const g of parts) {
      const a = g.attributes[name];
      if (a) arr.set(a.array.subarray(0, a.count * n), o);
      o += g.attributes.position.count * n;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  return out;
}

function mesh(parent, geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  parent.add(shadow(m, cast));
  return m;
}

/** One InstancedMesh from a list of matrices. */
function instanced(parent, geo, mat, matrices, { cast = true, colors = null } = {}) {
  if (!matrices.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, c));
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
  m.computeBoundingBox?.();
  parent.add(shadow(m, cast));
  return m;
}
const mat4 = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, s, s));


/**
 * Merge a builder's static meshes that share a material (and shadow flags)
 * into one mesh each: fewer draw calls. Skips instanced, transparent,
 * mirrored (negative scale) and tagged (noOcclude) meshes.
 */
function compact(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map(), M4 = new THREE.Matrix4();
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.noOcclude || o.material.transparent || Array.isArray(o.material)) return;
    M4.multiplyMatrices(inv, o.matrixWorld);
    if (M4.determinant() < 0) return;
    const k = o.material.uuid + '|' + o.castShadow;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push([o, M4.clone()]);
  });
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(([o, m]) => { const g2 = o.geometry.clone(); if (!g2.attributes.uv) g2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2)); g2.applyMatrix4(m); return g2; });
    const merged = new THREE.Mesh(merge(geos), list[0][0].material);
    merged.castShadow = list[0][0].castShadow; merged.receiveShadow = true;
    for (const [o] of list) o.parent.remove(o);
    group.add(merged);
  }
  return group;
}

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Tube along a polyline (smoothed), for bent wood (chair arms) and wrought iron. */
function tube(points, r, { seg = 24, radial = 8, scale = [1, 1, 1] } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const g = new THREE.TubeGeometry(c, seg, r, radial, false);
  if (scale.some((s) => s !== 1)) g.scale(...scale);
  return g;
}

// ---------- procedural textures (stone wall, stained glass, art, cane) ----------
const texCache = {};
const OWN = {}; // materials made here from canvas textures (not in the shared library)
function canvasTex(key, w, h, paint, { repeat = [1, 1], srgb = true } = {}) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return (texCache[key] = t);
}

/** Irregular flagstone wall (tileable Voronoi), as on the rincón's back wall (rincon-1/2). */
function stoneMaps() {
  if (texCache.stone) return texCache.stone;
  const N = 512, R = rng(17), seeds = [];
  for (let i = 0; i < 64; i++) seeds.push([R() * N, R() * N, R()]);
  const col = document.createElement('canvas'); col.width = col.height = N;
  const bump = document.createElement('canvas'); bump.width = bump.height = N;
  const cx = col.getContext('2d'), bxx = bump.getContext('2d');
  const ci = cx.createImageData(N, N), bi = bxx.createImageData(N, N);
  // warm sandy browns with a few rusty and pale stones (rincon-2 close-up)
  const tones = seeds.map(([, , t]) => {
    const base = [[160, 104, 64], [182, 124, 80], [136, 86, 56], [196, 146, 98], [118, 74, 48]][Math.floor(t * 5)];
    const k = 0.88 + R() * 0.24;
    return base.map((v) => v * k);
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let d1 = 1e9, d2 = 1e9, k1 = 0;
    for (let i = 0; i < seeds.length; i++) {
      let dx = Math.abs(x - seeds[i][0]), dy = Math.abs(y - seeds[i][1]);
      if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy;
      const d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; k1 = i; } else if (d < d2) d2 = d;
    }
    const edge = Math.sqrt(d2) - Math.sqrt(d1);
    const o = (y * N + x) * 4, n = (Math.sin(x * 0.9 + y * 0.37) + Math.sin(x * 0.23 - y * 0.61)) * 7 + (Math.sin(x * 0.07 + k1) * 10);
    const mortar = edge < 2.2;
    const t = tones[k1];
    const sh = mortar ? 0.3 : 1 - Math.max(0, 0.12 - edge / 60);
    ci.data[o] = t[0] * sh + n; ci.data[o + 1] = t[1] * sh + n; ci.data[o + 2] = t[2] * sh + n; ci.data[o + 3] = 255;
    const hgt = mortar ? 20 : Math.min(255, 170 + Math.min(edge, 6) * 6 + n * 2);
    bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = hgt; bi.data[o + 3] = 255;
  }
  cx.putImageData(ci, 0, 0); bxx.putImageData(bi, 0, 0);
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.7, 1 / 1.7); t.anisotropy = 8; return t; };
  return (texCache.stone = { map: mk(col, true), bump: mk(bump, false) });
}

/** Abstract stained glass (rincon-1): blues, greens, yellows on much pale glass, with a web of thin dark lead lines. */
// Round 5: rincon-1 shows the panel mostly pale (cream, white, light blue) with patches of blue, teal, yellow-green
// and a little pink, and thin sketchy leading; it was saturated blue with thick black lines
function mosaicTex() {
  return canvasTex('mosaic2', 256, 512, (g, w, h) => {
    const R = rng(5);
    const pal = ['#4a90c8', '#8ccbe6', '#5cb88a', '#b8d878', '#f0dc78', '#f2f0e4', '#e8eee8', '#f6f1e0', '#3a78b8', '#a8dcd0', '#d4e48a', '#eaa0b0', '#f4f4ec'];
    g.fillStyle = '#e6eee8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const x = R() * w, y = R() * h, s = 6 + R() * 20;
      g.fillStyle = pal[Math.floor(R() * pal.length)];
      g.beginPath();
      const n = 3 + Math.floor(R() * 3), a0 = R() * 6.28;
      for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.28 + R() * 0.5; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * 1.5); }
      g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(40,36,30,0.7)'; g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      g.lineWidth = 0.6 + R() * 1.0;
      g.beginPath(); const x = R() * w, y = R() * h, a = R() * 6.28, L = 40 + R() * 160;
      g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
  });
}

/** Framed pictures by the fireplace (fireplace-1) and elsewhere. */
// The four pictures of the fireplace wall are the real ones: cut out of photo fireplace-1 (which looks square at
// that wall) inside each wooden frame, mount included, enlarged four times. The cut follows each frame's inner
// edge as read off the photo's pixels (portrait 528..677 x 167..360, kitchen 850..1032 x 168..342, sketches
// 358..400 x 160..276 and 350..405 x 300..352), so the picture sits centred in its mount as it does on the wall.
// They are small in the photo (the portrait is 149 x 193 px), so they are soft close up, but they are the hotel's own.
const REAL_ART = { portrait: 'portrait.jpg', kitchen: 'kitchen.jpg', sketch: 'sketch.jpg', sketch2: 'sketch2.jpg' };
function artTex(kind) {
  if (REAL_ART[kind]) {
    const t = new THREE.TextureLoader().load('assets/art/restaurante/' + REAL_ART[kind]);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  // (other pictures are drawn: proportions, palette and composition from the photo they appear in)
  const size = { portrait: [512, 640], kitchen: [512, 600], sketch: [192, 448], sketch2: [256, 256] }[kind] || [256, 320];
  return canvasTex('art-' + kind, size[0], size[1], (g, w, h) => {
    const R = rng(kind.length * 13 + 3);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // a loose hand-drawn stroke through normalised points, a little jitter on each pass
    const S = (pts, lw, a, col, passes = 1, jit = 0.004) => {
      g.strokeStyle = col;
      for (let p = 0; p < passes; p++) {
        g.lineWidth = lw * (0.8 + R() * 0.4); g.globalAlpha = a * (0.7 + R() * 0.3); g.beginPath();
        pts.forEach(([x, y], i) => { const X = (x + (R() - 0.5) * jit) * w, Y = (y + (R() - 0.5) * jit) * h; i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
        g.stroke();
      }
      g.globalAlpha = 1;
    };
    const hatch = (x0, y0, x1, y1, n, len, ang, lw, a, col) => {
      for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); S([[x, y], [x + Math.cos(ang) * len, y + Math.sin(ang) * len * (w / h)]], lw, a, col); }
    };
    const box = (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x * w, y * h, ww * w, hh * h); };
    if (kind === 'portrait') {
      // loose charcoal head and shoulders of a smiling elderly man, turned a little to his right,
      // hands folded at the lower right, on off-white paper (the mount is the frame's own)
      g.fillStyle = '#f3eee4'; g.fillRect(0, 0, w, h);
      const C = '#26221e';
      // bald crown and a fringe of hair over the ear
      S([[0.3, 0.3], [0.31, 0.2], [0.37, 0.13], [0.46, 0.11], [0.55, 0.13], [0.6, 0.19]], 3.2, 0.85, C, 2);
      hatch(0.27, 0.2, 0.33, 0.3, 30, 0.03, 1.2, 1.4, 0.45, C);
      // face: brow, closed smiling eyes, nose, wide smile, jowl and chin
      S([[0.6, 0.19], [0.62, 0.26], [0.61, 0.33], [0.58, 0.39], [0.52, 0.43], [0.45, 0.44], [0.39, 0.41], [0.35, 0.36]], 3, 0.85, C, 2);
      S([[0.42, 0.22], [0.47, 0.215]], 2.6, 0.9, C); S([[0.53, 0.215], [0.58, 0.225]], 2.6, 0.9, C);
      S([[0.43, 0.245], [0.46, 0.235], [0.48, 0.245]], 2.4, 0.9, C); S([[0.53, 0.24], [0.56, 0.232], [0.58, 0.242]], 2.4, 0.9, C);
      S([[0.51, 0.25], [0.5, 0.3], [0.52, 0.315], [0.55, 0.31]], 2.4, 0.85, C);
      S([[0.42, 0.34], [0.47, 0.37], [0.53, 0.37], [0.58, 0.34]], 3, 0.9, C, 2);
      S([[0.44, 0.355], [0.5, 0.385], [0.56, 0.355]], 1.6, 0.6, C);
      S([[0.38, 0.27], [0.4, 0.33]], 1.6, 0.5, C); S([[0.31, 0.25], [0.29, 0.29], [0.32, 0.32]], 2.4, 0.8, C);   // cheek line, ear
      hatch(0.56, 0.22, 0.61, 0.38, 50, 0.025, 1.9, 1.3, 0.3, C);                                                 // shadow side
      // neck, open collar, shoulders and jacket sloping out to the frame
      S([[0.4, 0.43], [0.39, 0.5], [0.33, 0.53], [0.18, 0.58], [0.1, 0.66], [0.06, 0.8]], 3.2, 0.85, C, 2);
      S([[0.53, 0.44], [0.55, 0.5], [0.62, 0.53], [0.76, 0.57], [0.86, 0.64], [0.92, 0.75]], 3.2, 0.85, C, 2);
      S([[0.4, 0.5], [0.46, 0.6], [0.5, 0.52]], 2.2, 0.75, C); S([[0.5, 0.52], [0.53, 0.62], [0.55, 0.5]], 2, 0.6, C);
      S([[0.32, 0.56], [0.36, 0.7], [0.4, 0.86]], 1.8, 0.55, C); S([[0.66, 0.56], [0.64, 0.7]], 1.8, 0.5, C);
      // folded hands, lower right
      S([[0.5, 0.78], [0.56, 0.74], [0.64, 0.73], [0.72, 0.75], [0.76, 0.79], [0.7, 0.83], [0.6, 0.84], [0.52, 0.82]], 2.8, 0.85, C, 2);
      S([[0.6, 0.75], [0.62, 0.8]], 1.6, 0.6, C); S([[0.66, 0.745], [0.68, 0.8]], 1.6, 0.6, C);
      S([[0.76, 0.79], [0.86, 0.8], [0.94, 0.84]], 2.2, 0.7, C); S([[0.5, 0.8], [0.4, 0.79], [0.3, 0.8]], 2, 0.6, C);
      hatch(0.1, 0.64, 0.45, 0.95, 90, 0.05, 1.0, 1.2, 0.18, C); hatch(0.7, 0.6, 0.95, 0.75, 40, 0.04, 1.1, 1.2, 0.2, C);
    } else if (kind === 'kitchen') {
      // naive kitchen scene (fireplace-1, right): shelves of pots top left, a window of dark panes,
      // a woman in a dark green top and brown skirt at the right, a table with a plate of food
      box('#e6e1d6', 0, 0, 1, 1);                                     // pale grey-cream wall
      box('#d9cfc0', 0, 0.62, 1, 0.38);                               // floor, warm
      box('#c8bba6', 0, 0.6, 1, 0.025);
      // shelves with jars and pots, top left
      for (let i = 0; i < 3; i++) {
        box('#8d8478', 0.06, 0.12 + i * 0.1, 0.26, 0.012);
        for (let k = 0; k < 4; k++) box(['#6d7a80', '#b07850', '#e8e4dc', '#4b5458'][(i + k) % 4], 0.08 + k * 0.06, 0.07 + i * 0.1, 0.035, 0.05);
      }
      // window: four dark slate panes in a pale frame
      box('#f2efe8', 0.4, 0.06, 0.34, 0.22);
      for (const [x, y] of [[0.42, 0.08], [0.58, 0.08], [0.42, 0.175], [0.58, 0.175]]) box('#3f4a50', x, y, 0.14, 0.085);
      // a cupboard / dresser under the shelves
      box('#b9ad9a', 0.06, 0.4, 0.26, 0.2); box('#a39784', 0.18, 0.4, 0.006, 0.2);
      // the table, seen from above, dark grey, with a white plate of food and dishes
      box('#5a5c5c', 0.24, 0.42, 0.42, 0.3);
      const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h, r * w, r * w * 0.8, 0, 0, 6.28); g.fill(); };
      disc(0.36, 0.5, 0.075, '#f4f2ee'); disc(0.36, 0.5, 0.045, '#b8543a'); disc(0.34, 0.49, 0.015, '#e2b040'); disc(0.38, 0.52, 0.012, '#4a7a3a');
      disc(0.55, 0.47, 0.04, '#ece8e0'); disc(0.5, 0.62, 0.035, '#d7c08a'); disc(0.6, 0.6, 0.03, '#ece8e0');
      box('#3a3a3a', 0.27, 0.72, 0.02, 0.12); box('#3a3a3a', 0.62, 0.72, 0.02, 0.12);
      // a chair in front of the table
      box('#8a6e52', 0.36, 0.76, 0.2, 0.025); box('#8a6e52', 0.37, 0.78, 0.015, 0.12); box('#8a6e52', 0.54, 0.78, 0.015, 0.12);
      // the woman at the right, seen from behind: dark hair, green top, brown skirt
      disc(0.8, 0.33, 0.04, '#2a2420');
      g.fillStyle = '#3e5a46'; g.beginPath(); g.moveTo(0.74 * w, 0.37 * h); g.lineTo(0.86 * w, 0.37 * h); g.lineTo(0.88 * w, 0.52 * h); g.lineTo(0.72 * w, 0.52 * h); g.fill();
      g.fillStyle = '#8a6448'; g.beginPath(); g.moveTo(0.72 * w, 0.52 * h); g.lineTo(0.88 * w, 0.52 * h); g.lineTo(0.9 * w, 0.66 * h); g.lineTo(0.7 * w, 0.66 * h); g.fill();
      box('#d8b8a0', 0.76, 0.66, 0.018, 0.08); box('#d8b8a0', 0.82, 0.66, 0.018, 0.08);
      // fine dark outlines and a little texture, as in a print
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(80,70,60,${0.06 * R()})`; g.fillRect(R() * w, R() * h, 2, 2); }
    } else if (kind === 'sketch' || kind === 'sketch2') {
      // sepia sketches on warm paper: three small studies stacked (upper frame), one on ochre (lower)
      const tall = kind === 'sketch';
      g.fillStyle = tall ? '#f4dcb4' : '#efc38c'; g.fillRect(0, 0, w, h);
      const C = '#6a3e22';
      const study = (cx, cy, s) => {
        S([[cx - 0.25 * s, cy + 0.05 * s], [cx - 0.1 * s, cy - 0.08 * s], [cx + 0.08 * s, cy - 0.06 * s], [cx + 0.25 * s, cy + 0.04 * s]], 1.8, 0.8, C, 2, 0.01);
        S([[cx - 0.15 * s, cy + 0.08 * s], [cx, cy + 0.02 * s], [cx + 0.14 * s, cy + 0.1 * s]], 1.4, 0.7, C, 1, 0.01);
        S([[cx + 0.05 * s, cy - 0.12 * s], [cx + 0.1 * s, cy - 0.18 * s], [cx + 0.16 * s, cy - 0.12 * s]], 1.4, 0.7, C, 1, 0.01);
        hatch(cx - 0.2 * s, cy - 0.02 * s, cx + 0.2 * s, cy + 0.1 * s, 10, 0.03 * s, 0.8, 1, 0.35, C);
      };
      if (tall) { for (let k = 0; k < 3; k++) { box('#e9cfa2', 0.1, 0.04 + k * 0.32, 0.8, 0.29); study(0.5, 0.19 + k * 0.32, 0.9); } }
      else study(0.5, 0.52, 1.1);
    } else if (kind === 'olives') {
      // bar-2: the white panel behind the table lamp carries a small sprig of three green olives
      g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, w, h);
      S([[0.42, 0.62], [0.5, 0.5], [0.58, 0.4]], 2, 0.7, '#7a8a6a');
      const ol = (x, y, r) => { g.fillStyle = '#8a9a6a'; g.beginPath(); g.ellipse(x * w, y * h, r * w, r * w * 1.2, 0.4, 0, 6.28); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse((x - r * 0.3) * w, (y - r * 0.4) * h, r * w * 0.3, r * w * 0.4, 0.4, 0, 6.28); g.fill(); };
      ol(0.44, 0.52, 0.055); ol(0.55, 0.46, 0.05); ol(0.5, 0.6, 0.045);
      g.fillStyle = '#6a7a5a'; g.beginPath(); g.ellipse(0.6 * w, 0.38 * h, 0.09 * w, 0.025 * w, -0.5, 0, 6.28); g.fill();
    } else {
      g.fillStyle = '#f3efe6'; g.fillRect(0, 0, w, h);
      const pal = ['#c8553d', '#e0a458', '#4f6d7a', '#7a9e7e', '#2d3142', '#d9c5a0'];
      for (let i = 0; i < 18; i++) {
        g.fillStyle = pal[Math.floor(R() * pal.length)]; g.globalAlpha = 0.85;
        const x = 20 + R() * (w - 60), y = 30 + R() * (h - 80);
        if (R() < 0.5) g.fillRect(x, y, 20 + R() * 60, 14 + R() * 50);
        else { g.beginPath(); g.arc(x, y, 8 + R() * 22, 0, 6.28); g.fill(); }
      }
      g.globalAlpha = 1;
    }
  });
}

/** Woven cane (rincón chairs): octagonal weave, see-through holes (alpha-tested). */
function caneMat() {
  if (OWN.cane) return OWN.cane;
  // fireplace-1 / rincon-1: at table distance the cane panel reads as a pale golden mesh (photo L ~75), not open holes.
  // The open weave (1 mm strands, 22 repeats, alpha-tested) aliased away into the dark seat behind and rendered olive;
  // now an opaque weave: pale strands over a mid-tan ground standing for the gaps, a coarser repeat (round 3)
  const t = canvasTex('cane2', 128, 128, (g, w, h) => {
    g.fillStyle = '#b89a6c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#efd9aa'; g.lineCap = 'butt';
    g.lineWidth = 12;
    for (const d of [0, 64]) {
      g.beginPath(); g.moveTo(d + 32, 0); g.lineTo(d + 32, h); g.stroke();
      g.beginPath(); g.moveTo(0, d + 32); g.lineTo(w, d + 32); g.stroke();
    }
    g.lineWidth = 9; g.strokeStyle = '#e4cc98';
    for (let k = -2; k <= 2; k++) {
      g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + w, h); g.stroke();
      g.beginPath(); g.moveTo(k * 64 + w, 0); g.lineTo(k * 64, h); g.stroke();
    }
  }, { repeat: [12, 12] });
  t.colorSpace = THREE.SRGBColorSpace;
  return (OWN.cane = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.75 }));
}

/**
 * The bar plinth's black studded covering (bar-1 zoom): rows of small round studs, each row half a stud offset, so it
 * reads as fish scales catching the light. Stud ~3 cm (about 9 px apart at the plinth in bar-1). A bump map gives each
 * stud its dome; the colour is a dark warm brown-black (bar-1: step face RGB ~45/32/20) with a lighter crown. UVs in metres (arcBand / arcSlab).
 */
function studMat() {
  if (OWN.stud) return OWN.stud;
  const S = 0.24, n = 8;   // metres per tile, studs across it
  const paint = (lift) => (g, w, h) => {
    g.fillStyle = lift ? '#000000' : '#1c150f'; g.fillRect(0, 0, w, h);
    const r = w / n / 2;
    const rows = 12;   // even, so the half-stud offset tiles
    for (let row = -1; row <= rows + 1; row++) {
      const y = (row * h) / rows, off = (((row % 2) + 2) % 2) * r;
      for (let i = -1; i <= n; i++) {
        const x = i * 2 * r + off;
        const gr = g.createRadialGradient(x - r * 0.2, y - r * 0.3, r * 0.1, x, y, r * 0.95);
        if (lift) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#808080'); gr.addColorStop(1, '#000000'); }
        else { gr.addColorStop(0, '#4a3a2c'); gr.addColorStop(0.75, '#2a2018'); gr.addColorStop(1, '#120d09'); }
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 0.95, 0, Math.PI * 2); g.fill();
      }
    }
  };
  const map = canvasTex('stud', 256, 256, paint(false), { repeat: [1 / S, 1 / S] });
  const bump = canvasTex('studBump', 256, 256, paint(true), { repeat: [1 / S, 1 / S], srgb: false });
  return (OWN.stud = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.8, roughness: 0.55, envMapIntensity: 0.3, side: THREE.DoubleSide }));
}

// ---------- chairs ----------
const chairGeoCache = {};
// A table seen from 5 m or more (CHAIR_FAR, from its centre; always on phones) gets light chairs and covers: frame
// members with one bevel (bevelBox, 44 triangles) instead of rbg1's two-step round (108), pads with one rounding
// segment, coarser plates and glasses (tableware). Within that distance they are the full ones, whose pads have 2
// segments (round 8: 5 before, the same outline). From 4 m a bevel moves a chair's outline by under a pixel at
// 1280 x 800; within 2 m it reads as a facet on the oak (pixel test, round 8).
const CHAIR_FAR = 5;
/** Merged geometries per material for one chair style. Front faces +z, floor y = 0. */
function chairGeos(style, lite = LITE) {
  const ck = style + (lite ? '|lite' : '');
  if (chairGeoCache[ck]) return chairGeoCache[ck];
  const fbox = lite ? bevelBox : rbg1, PSEG = lite ? 1 : 2;
  let r;
  if (style === 'cane') {
    // rincón / fireplace armchair (rincon-1, fireplace-1): pale ash, straight
    // back posts with a framed square cane panel, thin flat arms on the front
    // legs, grey seat pad. Low back and arms: in fireplace-1, seen side-on at a
    // known distance (the chairs flank the measured table), the arms stand about
    // 0.10 and the back's top about 0.27 above the seat pad (back top ~0.78, arms ~0.62)
    const f = [];
    for (const s of [-1, 1]) {
      f.push(put(fbox(0.04, 0.6, 0.04, 0.008), [s * 0.245, 0.3, 0.21]));                      // front leg up to the arm
      f.push(put(fbox(0.04, 0.78, 0.042, 0.008), [s * 0.245, 0.39, -0.215], [-0.06, 0, 0]));   // back leg + post
      f.push(put(fbox(0.05, 0.022, 0.5, 0.008), [s * 0.25, 0.612, -0.0]));                     // flat arm
      f.push(put(fbox(0.026, 0.05, 0.4, 0.008), [s * 0.245, 0.4, 0]));                          // side rail
    }
    f.push(put(fbox(0.46, 0.06, 0.026, 0.008), [0, 0.4, 0.21]));
    f.push(put(fbox(0.46, 0.06, 0.026, 0.008), [0, 0.4, -0.2]));
    // back frame: top rail and lower rail round the cane
    f.push(put(fbox(0.47, 0.045, 0.028, 0.008), [0, 0.755, -0.237], [-0.06, 0, 0]));
    f.push(put(fbox(0.47, 0.03, 0.024, 0.008), [0, 0.5, -0.221], [-0.06, 0, 0]));
    const cane = [put(new THREE.PlaneGeometry(0.45, 0.225), [0, 0.627, -0.229], [-0.06, 0, 0])];
    const seat = [put(pillowGeo(0.47, 0.07, 0.45, { puff: 0.25, corner: 0.6, segments: PSEG }), [0, 0.46, 0.01])];
    r = { frame: merge(f), cane: merge(cane), seat: merge(seat) };
  } else {
    // dining armchair (dining-1, salon-1): honey oak frame; flat wide arms that
    // run from the back posts and sweep down into splayed front legs; a thick
    // grey seat and a tall upholstered back panel floating between the posts
    const f = [];
    // Read off salon-1 and dining-1, enlarged: a sculpted oak frame. Each front leg is a stout post standing a little
    // splayed; it carries a flat, wide arm that runs back to the rear post, slopes down slightly towards it and juts
    // a few centimetres past the leg in a rounded horn, with a carved elbow under the joint. The rear legs are raked
    // and run on up as the posts that hold the back pad. (It was one round hoop per side, bent like cane.)
    for (const s of [-1, 1]) {
      f.push(put(fbox(0.04, 0.63, 0.036, 0.01), [s * 0.262, 0.315, 0.228], [0.035, 0, 0]));          // front leg
      f.push(put(fbox(0.044, 0.07, 0.085, 0.014), [s * 0.262, 0.6, 0.2], [0.5, 0, 0]));              // carved elbow under the arm
      f.push(put(fbox(0.065, 0.027, 0.57, 0.0125), [s * 0.262, 0.648, 0.0], [0.045, 0, 0]));         // flat arm, front horn past the leg
      f.push(put(fbox(0.036, 0.76, 0.042, 0.01), [s * 0.262, 0.38, -0.232], [-0.12, 0, 0]));          // rear leg and back post, raked
      f.push(put(fbox(0.022, 0.045, 0.42, 0.008), [s * 0.245, 0.4, 0]));                             // side seat rail
    }
    f.push(put(fbox(0.48, 0.045, 0.022, 0.008), [0, 0.4, 0.215]));
    f.push(put(fbox(0.48, 0.045, 0.022, 0.008), [0, 0.4, -0.21]));
    // 21 Nov 2026 (salon-1, dining-1 enlarged): seen from behind, the back pad is a soft cushion whose outline has
    // well-rounded corners (~5 cm), and the seat's front corners are rounded too; both pads' outlines were sharp
    // rectangles (1.4 cm edge round), which made every armchair in the salon, dining and table views read boxy.
    // roundPlan rounds each pad's outline in its own plane (the pillow's x / z) without changing its size
    // cushionGeo rounds each pad's outline in its own plane without changing its size (RoundedBoxGeometry's flat faces
    // are one cell, so their outline cannot be rounded after the fact)
    const seat = [
      put(cushionGeo(0.5, 0.075, 0.47, 0.045, { lite }), [0, 0.455, 0.01]),   // thick velvet seat (salon-1)
      // back panel: slim, curved round the sitter, raked (0.53..0.83 m)
      // back pad: thick, 0.5 wide and 0.3 tall, curved round the sitter, raked (0.53..0.83 m): salon-1 shows a padded
      // cushion, not the thin board it was
      put(curveX(cushionGeo(0.5, 0.05, 0.3, 0.06, { lite }), -1.1), [0, 0.68, -0.262], [Math.PI / 2 - 0.16, 0, 0]),
    ];
    r = { frame: merge(f), seat: merge(seat) };
  }
  return (chairGeoCache[ck] = r);
}

// ---------- tableware ----------
const tablewareGeo = {};
function tableware(lite = LITE) {
  if (tablewareGeo[lite]) return tablewareGeo[lite];
  // white charger with a wide rim (salon-1), bread plate, two stemmed glasses, folded napkin
  // lite (phones, and a table seen from CHAIR_FAR or more): fewer sides, and the profiles start at the foot's rim (the
  // undersides lie on the cloth). Near, the full profile stays: without its first point the lathe shades the foot's rim
  // a little differently (round 8, pixel test)
  const foot = (pts) => V2(lite ? pts.slice(1) : pts);
  const plate = new THREE.LatheGeometry(foot([[0, 0], [0.1, 0], [0.105, 0.006], [0.15, 0.013], [0.155, 0.017], [0.15, 0.018], [0.105, 0.01], [0, 0.01]]), lite ? 20 : 32);
  const side = new THREE.LatheGeometry(foot([[0, 0], [0.05, 0], [0.055, 0.004], [0.075, 0.01], [0.07, 0.011], [0.05, 0.006], [0, 0.006]]), lite ? 16 : 24);
  const glass = new THREE.LatheGeometry(foot([[0, 0], [0.035, 0], [0.036, 0.004], [0.006, 0.008], [0.004, 0.1], [0.03, 0.12], [0.044, 0.165], [0.036, 0.22], [0.034, 0.22], [0.041, 0.165], [0.028, 0.122], [0, 0.112]]), lite ? 10 : 16);
  // folded napkin: a box so the top face carries the embroidered logo (table-4) over a full 0..1 UV
  // 21 Nov 2026: it was a sharp 2.8 cm box centred 2.8 cm up, so it floated 1.4 cm over the plate's well and read as a
  // book or a cake box on every plate of the `table` view (table-1 shows a soft folded linen square; table-4 the cloth's
  // softness). Now a soft pad 1.8 cm thick at its middle, thinning to rounded folded edges, resting on the plate; its
  // top keeps the box's 0..1 mapping (u along x, v down z) so the embroidery reads as before. Phones / far: a thin box
  const napkin = lite ? put(new THREE.BoxGeometry(0.1, 0.016, 0.17), [0, 0.0085, 0]) : (() => {
    const g = pillowGeo(0.1, 0.018, 0.17, { puff: 0.4, corner: 1, segments: 2, seed: 3 });
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.1 + 0.5, 0.5 - p.getZ(i) / 0.17);
    return put(g, [0, 0.0095, 0]);
  })();
  // cutlery beside each cover (table-1, salon-1): fork left, knife right, long axis local +z
  // (plain boxes: the 1 mm rounding on 1.5-3 mm thick pieces cost 108 triangles a piece and never showed)
  const fork = merge([
    put(new THREE.BoxGeometry(0.013, 0.002, 0.09), [0, 0.001, -0.02]),
    put(new THREE.BoxGeometry(0.02, 0.0015, 0.035), [0, 0.001, 0.045]),
    ...[-0.007, 0, 0.007].map((x) => put(new THREE.BoxGeometry(0.003, 0.0015, 0.02), [x, 0.001, 0.07])),
  ]);
  const knife = merge([
    put(new THREE.BoxGeometry(0.014, 0.003, 0.09), [0, 0.0015, -0.02]),
    put(new THREE.BoxGeometry(0.018, 0.0015, 0.1), [0, 0.001, 0.05]),
  ]);
  return (tablewareGeo[lite] = { plate, side, glass, napkin, fork, knife });
}

/**
 * One place setting laid out for a chair facing the table's centre along local +z, pr from it, the cloth at `top`: plate,
 * bread plate, two glasses, napkin, fork and knife where each one stood before (round 8: merged by material, so a table's
 * covers are four instanced draws, not six). Matrix per cover: the table's centre, turned to the chair.
 */
const coverCache = {};
function coverGeos(pr, top, lite = LITE) {
  const k = `${pr}|${top}|${lite}`;
  if (coverCache[k]) return coverCache[k];
  const tw = tableware(lite);
  const at = (geo, ang, rad, y, ry = 0, sc = 1) => put(geo.clone(), [Math.sin(ang) * rad, y, Math.cos(ang) * rad], [0, ry, 0], [sc, sc, sc]);
  const gr = pr - 0.08;
  return (coverCache[k] = {
    china: merge([at(tw.plate, 0, pr, top + 0.007), at(tw.side, 0.42, pr - 0.02, top + 0.007)]),
    napkin: at(tw.napkin, 0, pr - 0.01, top + 0.017, 0.15),
    silver: merge([at(tw.fork, 0.17, pr, top + 0.008), at(tw.knife, -0.17, pr, top + 0.008)]),
    crystal: merge([at(tw.glass, -0.36, gr, top + 0.006), at(tw.glass, -0.54, gr - 0.05, top + 0.006, 0, 0.82)]),
  });
}

/** White linen napkin with the tan "Hotel Empordà" embroidery (table-4 close-up). */
export function napkinMat() {
  if (OWN.napkin) return OWN.napkin;
  const t = canvasTex('napkinEmb', 256, 256, (g, w, h) => {
    g.fillStyle = '#f2eee6'; g.fillRect(0, 0, w, h);
    const R = rng(4);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(200,190,170,${0.05 * R()})`; g.fillRect(R() * w, R() * h, 1, 1); }
    g.fillStyle = '#c9b28a'; g.textAlign = 'center'; g.font = '600 34px Georgia, serif';
    g.fillText('Hotel', w / 2, h * 0.44); g.fillText('Empordà', w / 2, h * 0.62);
  });
  return (OWN.napkin = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
}

// ---------- tablecloths ----------
const clothCache = {};
/** Floor-length round undercloth: top disc, soft lip, slight flare and folds. */
function underclothGeo(R, T) {
  const k = `u${R}|${T}`;
  if (clothCache[k]) return clothCache[k];
  const prof = [[0, T], [R - 0.04, T], [R - 0.008, T - 0.006], [R + 0.004, T - 0.03], [R + 0.01, T - 0.1]];
  const nY = 18;
  for (let j = 1; j <= nY; j++) { const u = j / nY; prof.push([R + 0.01 + 0.05 * u * u, (T - 0.1) * (1 - u) + 0.0 * u]); }
  const g = new THREE.LatheGeometry(V2(prof), 160);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < R - 0.02 || y > T - 0.1) continue;
    const a = Math.atan2(z, x), fall = Math.min(1, (T - 0.1 - y) / (T - 0.1));
    const amp = 0.016 + 0.12 * fall * fall;   // deep loose folds towards the hem (dining-1)
    const f = 1 + amp * (Math.sin(a * 11 + Math.sin(a * 3) * 1.5 + fall * 1.2) * 0.8 + Math.sin(a * 25 + 1.3 + fall * 2) * 0.35 + 0.2 * Math.sin(a * 6 - fall * 2));
    p.setX(i, x * f); p.setZ(i, z * f);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * R, uv.getY(i) * (T + R));
  return (clothCache[k] = g);
}

/** Square overcloth laid on a round table: corners fall over the edge in folds (dining-1). */
function overclothGeo(R, T, half) {
  // Round 8: built in rings round the table's centre instead of a 96 x 96 grid (18 432 triangles, most of them on the
  // flat top). The top is one fan; the roll over the edge and the hang keep the grid's density round the table (240
  // steps, 1.5 deg, as the grid had at the edge; phones 160) and its shape: every vertex is placed by the same rule.
  const na = LITE ? 160 : 240;
  const k = `o${R}|${T}|${half}|${na}`;
  if (clothCache[k]) return clothCache[k];
  const rr = 0.02, quarter = (rr * Math.PI) / 2;
  // rings by overhang beyond the table's edge: the roll at fixed steps, the hang as fractions of the way to the hem
  const roll = [0, quarter / 3, (2 * quarter) / 3, quarter];
  const hang = LITE ? [0.15, 0.35, 0.6, 1] : [0.08, 0.18, 0.3, 0.45, 0.62, 0.8, 1];
  const nr = roll.length + hang.length;
  const pos = new Float32Array((1 + na * nr) * 3), uv = new Float32Array((1 + na * nr) * 2);
  pos[1] = T + 0.006;
  for (let i = 0; i < na; i++) {
    const a = (i / na) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const exMax = half / Math.max(Math.abs(ca), Math.abs(sa)) - R;   // to the square cloth's edge along this ray
    const exs = [...roll, ...hang.map((f) => quarter + (exMax - quarter) * f)];
    exs.forEach((ex, j) => {
      const r = R + ex, x = r * ca, z = r * sa, o = 1 + i * nr + j;
      uv[o * 2] = x; uv[o * 2 + 1] = z;
      if (ex <= 0) { pos.set([x, T + 0.006, z], o * 3); return; }
      let h, y;
      if (ex <= quarter) { const t = ex / rr; h = rr * Math.sin(t); y = T + 0.006 - rr * (1 - Math.cos(t)); }
      else { h = rr; y = T + 0.006 - rr - (ex - quarter); }
      const fold = ex > quarter ? (Math.sin(a * 24) * 0.028 + Math.sin(a * 9 + 1) * 0.03) * Math.min(1, (ex - quarter) / 0.2) : 0;
      const out = R + h + 0.012 + Math.max(0, ex - quarter) * 0.07 + fold;
      pos.set([ca * out, y, sa * out], o * 3);
    });
  }
  const idx = [], at = (i, j) => 1 + (i % na) * nr + j;
  for (let i = 0; i < na; i++) {
    idx.push(0, at(i + 1, 0), at(i, 0));
    for (let j = 0; j < nr - 1; j++) idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); }   // the top faces up
  return (clothCache[k] = g);
}

/**
 * The restaurant's tables and chairs in one go (world coordinates; place the
 * furniture entry at pos [0, 0]). Each table:
 *   { x, z, r, seats, chair: 'dining'|'cane', seat: <material>, start (deg), skip:[i], bare:[i] (chair, no tableware),
 *     centre: 'box'|false, dessert: <deg> (millefeuille on slate, table-1) }   round, with cloths
 *   { x, z, w, d, square: true, cloth: true|false, chair, seat, seats: 2|4, rot (deg), flowers }               square
 */
export function diningSet(M, { tables = [], top: topAll = 0.76, settings = true } = {}) {
  const root = new THREE.Group();
  // Round 8: each table is a group of its own (its chairs, covers and cloth instanced or merged within it), so a view
  // draws only the tables in front of it: one InstancedMesh of every chair in the room was drawn whole from anywhere
  let g, chairs, covers;
  const R = rng(9);
  let top = topAll;
  const place = (cx, cz, a, dist, style, seat, onCloth, bare = false) => {
    const sx = Math.sin(a), sz = Math.cos(a);
    const key = `${style}|${seat}`;
    (chairs[key] ||= []).push(mat4(cx + sx * dist, 0, cz + sz * dist, a + Math.PI + (R() - 0.5) * 0.1));
    // one cover: turned about the table's centre to face its chair (coverGeos lays it out)
    if (settings && onCloth && !bare) (covers[`${onCloth}|${top}`] ||= []).push(mat4(cx, 0, cz, a));
  };
  // The group being filled: a table, or tables pushed together (centres under 0.9 m apart: the rincón's pair)
  let acc = null;
  const close = () => {
    if (!acc) return;
    const cx = acc.x / acc.n, cz = acc.z / acc.n;
    // Chairs and covers: near and far versions switched by the distance to the group's centre (one THREE.LOD per
    // instanced pair, updated by the renderer for each camera, so `visible` is on the mesh drawn); phones: far only
    const back = new THREE.Matrix4().makeTranslation(-cx, 0, -cz);
    const pair = (geoOf, mat, list, opts) => {
      if (LITE) return [instanced(g, geoOf(true), mat, list, opts)];
      const lod = new THREE.LOD(), ms = list.map((m) => m.clone().premultiply(back));
      lod.position.set(cx, 0, cz);
      const near = instanced(lod, geoOf(false), mat, ms, opts), far = instanced(lod, geoOf(true), mat, ms, opts);
      lod.addLevel(near, 0); lod.addLevel(far, CHAIR_FAR);
      g.add(lod);
      return [near, far];
    };
    for (const [key, list] of Object.entries(chairs)) {
      const [style, seat] = key.split('|');
      pair((lite) => chairGeos(style, lite).frame, style === 'cane' ? M.ash : M.oak, list);
      pair((lite) => chairGeos(style, lite).seat, M[seat], list);
      if (style === 'cane') pair((lite) => chairGeos(style, lite).cane, caneMat(), list);
    }
    for (const [key, list] of Object.entries(covers)) {
      const [pr, tp] = key.split('|').map(Number), cv = (lite) => coverGeos(pr, tp, lite);
      pair((lite) => cv(lite).china, M.china, list, { cast: false });
      pair((lite) => cv(lite).napkin, M.napkin, list, { cast: false });
      pair((lite) => cv(lite).silver, M.silver, list, { cast: false });
      for (const m of pair((lite) => cv(lite).crystal, M.crystal, list, { cast: false })) m.userData.noOcclude = true;
    }
    root.add(compact(g));
  };
  tables.forEach((t, ti) => {
    const prev = tables[ti - 1];
    if (!prev || Math.hypot(t.x - prev.x, t.z - prev.z) > 0.9) {
      close();
      g = new THREE.Group(); chairs = {}; covers = {};   // chairs: key `${style}|${seatMat}` -> matrices; covers: `${pr}|${top}` -> matrices
      acc = { x: 0, z: 0, n: 0 };
    }
    acc.x += t.x; acc.z += t.z; acc.n++;
    const style = t.chair || 'dining', seat = t.seat || 'velvet';
    top = topAll;
    if (!t.square) {
      // pedestal (hidden by the cloth, but gives the dollhouse a believable base; its underside shows in the floor's
      // reflection, round 8)
      mesh(g, put(new THREE.CylinderGeometry(t.r, t.r, 0.03, 40), [t.x, top - 0.015, t.z]), M.tableWood);
      // One cloth, as dining-1 and salon-1 show: a square cloth on the round top, its sides hanging about 0.2 m and
      // its four corners almost to the floor. (A second, floor-length cloth stood under it; no photo shows one, and
      // its hem picked up the floor's colour in brown patches.) What carries the top is hidden in every photo:
      // a centre column on a round foot, ASSUMED.
      mesh(g, put(new THREE.CylinderGeometry(0.055, 0.055, top - 0.06, 20), [t.x, (top - 0.06) / 2 + 0.03, t.z]), M.ironBlack);
      mesh(g, put(new THREE.CylinderGeometry(0.3, 0.32, 0.03, 36), [t.x, 0.015, t.z]), M.ironBlack);
      mesh(g, put(overclothGeo(t.r, top + 0.002, t.clothHalf ?? t.r * 1.3).clone(), [t.x, 0, t.z], [0, ((t.clothRot ?? 45) * Math.PI) / 180, 0]), M[t.clothMat || 'overcloth']);   // clothMat: the salon's linen (salon-1)   // clothHalf: half the cloth's side (a longer cloth hangs lower)
      // Where a chair stands is worked out, not guessed: the front ends of its arms stay just clear of the hanging
      // cloth, and its arms clear the neighbours' (the ten chairs of the salon's table
      // stood inside one another at the old fixed distance; an automatic check found all ten pairs).
      const cg = chairGeos(style).frame; if (!cg.boundingBox) cg.computeBoundingBox();
      const cw = cg.boundingBox.max.x - cg.boundingBox.min.x, cdp = Math.max(cg.boundingBox.max.z, -cg.boundingBox.min.z);
      const chairDist = Math.max(t.r + 0.045 + cdp, (cw / 2 + 0.03) / Math.sin(Math.PI / t.seats) + cdp);   // arms' front ends just clear of the hanging cloth
      for (let i = 0; i < t.seats; i++) {
        if (t.skip?.includes(i)) continue;
        const a = ((t.start || 0) * Math.PI) / 180 + (i / t.seats) * Math.PI * 2;
        place(t.x, t.z, a, t.dist ?? chairDist, style, seat, t.r - 0.2, t.bare?.includes(i));
      }
      if (t.centre !== false) centrepiece(g, M, t.x, top, t.z, t.r > 0.8 ? 1.5 : 0.9);
      if (t.dessert != null) dessert(g, M, t.x, top, t.z, t.dessert);
      if (t.tart != null) strawberryTart(g, M, t.x, top, t.z, t.tart);
      if (t.fishSeat != null) {
        const a = ((t.start || 0) * Math.PI) / 180 + (t.fishSeat / t.seats) * Math.PI * 2, pr = t.r - 0.2;
        fishPlate(g, M, t.x + Math.sin(a) * pr, top + 0.012, t.z + Math.cos(a) * pr, (a * 180) / Math.PI);
      }
      // stoneware: [[dx, dz, r]] charcoal stoneware plates set by hand (round 5: table-1 shows one at its bottom right,
      // the photographer's own cover)
      if (t.stoneware) for (const [dx, dz, r] of t.stoneware) {
        const prof = [[0, 0], [r * 0.6, 0], [r * 0.64, 0.005], [r * 0.86, 0.009], [r, 0.02], [r * 0.97, 0.023], [r * 0.84, 0.013], [r * 0.6, 0.009], [0, 0.009]];
        mesh(g, put(new THREE.LatheGeometry(V2(prof), 40), [t.x + dx, top + 0.002, t.z + dz]), M.stoneware);
      }
    } else {
      const w = t.w || 0.8, d = t.d || 0.8, rot = ((t.rot || 0) * Math.PI) / 180;
      // per-table height and chair gap (fireplace-1: the rincón's oak tables are 0.72 high; with a 0.26 gap the
      // cane chairs' arms (0.683) stay clear of the top's underside)
      top = t.top ?? topAll; const gap = t.gap ?? 0.2;
      const tg = new THREE.Group();
      tg.position.set(t.x, 0, t.z); tg.rotation.y = rot;
      if (t.cloth) {
        bx(tg, M.tableWood, [-w / 2, top - 0.04, -d / 2], [w / 2, top - 0.005, d / 2]);
        for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(tg, M.tableWood, [lx * (w / 2 - 0.07) - 0.025, 0, lz * (d / 2 - 0.07) - 0.025], [lx * (w / 2 - 0.07) + 0.025, top - 0.04, lz * (d / 2 - 0.07) + 0.025]);
        mesh(tg, drapeGeometry({ x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, top: top + 0.002, hang: 0.3, r: 0.015, sides: 'lrfh', wrinkle: 0.002, seed: t.x }), M.overcloth);
      } else {
        // solid oak top (thick, light) on a black column and cross foot (rincon-1, fireplace-1)
        mesh(tg, put(rbg(w, 0.045, d, 0.006), [0, top - 0.0225, 0]), M.tableWood);
        mesh(tg, put(new THREE.CylinderGeometry(0.04, 0.04, top - 0.09, 16), [0, (top - 0.09) / 2 + 0.035, 0]), M.ironBlack);
        mesh(tg, put(rbg(0.56, 0.035, 0.07, 0.01), [0, 0.0175, 0], [0, Math.PI / 4, 0]), M.ironBlack);
        mesh(tg, put(rbg(0.56, 0.035, 0.07, 0.01), [0, 0.0175, 0], [0, -Math.PI / 4, 0]), M.ironBlack);
        mesh(tg, put(rbg(0.36, 0.02, 0.36, 0.004), [0, top - 0.055, 0]), M.ironBlack);
      }
      g.add(tg);
      const sidesIdx = t.seats === 4 ? [0, 1, 2, 3] : [1, 3];
      // chairs: [[dx, dz, deg]] places each chair explicitly (offset from the table's centre, the way its seat faces,
      // 0 = +z), for a set photographed as it stands (fireplace-1)
      if (t.chairs) for (const [dx, dz, deg] of t.chairs) {
        R();   // keep the jitter sequence of the other tables
        (chairs[`${style}|${seat}`] ||= []).push(mat4(t.x + dx, 0, t.z + dz, (deg * Math.PI) / 180));
      }
      else for (const s of sidesIdx) {
        const la = rot + (s * Math.PI) / 2, dist = (s % 2 ? w : d) / 2 + gap;
        place(t.x, t.z, la, dist, style, seat, t.cloth ? (s % 2 ? w : d) / 2 - 0.17 : 0);
      }
      if (t.flowers) centrepiece(g, M, t.x, top, t.z, 0.5, true);
    }
  });
  close();
  return root;
}

/** Clipped boxwood ball in a white pot (table centrepiece) or red flowers in a glass (fireplace-1). */
function centrepiece(parent, M, x, top, z, s = 1, rose = false) {
  if (rose) {
    mesh(parent, put(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 14), [x, top + 0.05, z]), M.crystal).userData.noOcclude = true;
    const R = rng(Math.round(x * 100));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3, rr = i ? 0.05 : 0;
      mesh(parent, put(new THREE.IcosahedronGeometry(0.04, 1), [x + Math.cos(a) * rr, top + 0.14 + R() * 0.03, z + Math.sin(a) * rr], [0, 0, 0], [1, 0.6, 1]), M.rose);
    }
    return;
  }
  mesh(parent, put(new THREE.CylinderGeometry(0.06 * s, 0.05 * s, 0.08 * s, 18), [x, top + 0.04 * s, z]), M.potWhite);
  mesh(parent, put(bushGeo(0.1 * s, 3), [x, top + 0.08 * s + 0.095 * s, z]), M.boxwood);
}

/**
 * Raspberry millefeuille on a long slate (table-1): slate 0.52 x 0.17 m, cake 0.42 m long with
 * pastry and cream layers, icing sugar on top, raspberries in pairs with vanilla pods.
 */
function dessert(parent, M, x, top, z, rotDeg = 0) {
  const ry = (rotDeg * Math.PI) / 180;
  if (!OWN.cakeSide) {
    const t = canvasTex('cakeSide4', 512, 128, (g, w, h) => {
      // table-1: thin golden pastry leaves between ivory cream layers flecked with raspberry (the icing sugar is on the
      // top face only). Round 5 had pastry / cream / pastry / cream / pastry in ruler-straight flat bands.
      // 21 Nov 2026: table-1's side, enlarged, shows THREE cream layers between four flaky leaves (the bottom one the
      // thickest), the leaves' edges ragged and streaked darker, the raspberry in the cream as soft purple-red smudges,
      // not printed dashes. Bottom to top as fractions of the height
      g.fillStyle = '#f2ece2'; g.fillRect(0, 0, w, h);   // cream
      const R = rng(5);
      for (let i = 0; i < 70; i++) {   // raspberry pieces folded into the cream
        const y = [0.22, 0.51, 0.79][i % 3] + (R() - 0.5) * 0.12;
        g.fillStyle = R() < 0.55 ? 'rgba(150,40,80,0.55)' : 'rgba(205,130,150,0.5)';
        g.beginPath(); g.ellipse(R() * w, h * (1 - y), 2 + R() * 5, 1.2 + R() * 2.2, (R() - 0.5) * 0.6, 0, Math.PI * 2); g.fill();
      }
      const leaf = (y0, y1, base) => {   // a flaky pastry leaf with a ragged top and bottom edge
        const top = [], bot = [];
        for (let x = 0; x <= w; x += 8) { top.push([x, h * (1 - y1) + (R() - 0.5) * 3]); bot.push([x, h * (1 - y0) + (R() - 0.5) * 3]); }
        g.fillStyle = base; g.beginPath(); top.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); bot.reverse().forEach(([x, y]) => g.lineTo(x, y)); g.fill();
        for (let i = 0; i < 60; i++) {   // the leaf's flakes: darker caramel and paler streaks along it
          g.fillStyle = R() < 0.6 ? `rgba(120,78,36,${0.25 + R() * 0.3})` : `rgba(232,196,140,${0.3 + R() * 0.3})`;
          g.fillRect(R() * w, h * (1 - y0 - R() * (y1 - y0)), 6 + R() * 18, 1);
        }
      };
      leaf(0, 0.1, '#c08c52'); leaf(0.34, 0.39, '#c4925a'); leaf(0.63, 0.68, '#c4925a'); leaf(0.93, 1.0, '#cc9d62');
    }, { repeat: [1, 1] });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    OWN.cakeSide = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
    // the top: a thick dusting of icing sugar, rough and bright, the pastry faintly golden through it
    const ts = canvasTex('sugar2', 128, 128, (g, w, h) => {
      g.fillStyle = '#f4f3f1'; g.fillRect(0, 0, w, h);   // round 5: icing sugar is white, not cream (table-1)
      const R = rng(11);
      for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.7 ? `rgba(255,255,255,${0.6 * R()})` : `rgba(200,160,110,${0.15 * R()})`; g.fillRect(R() * w, R() * h, 2, 2); }
    }, { repeat: [3, 1] });
    OWN.cakeTop = new THREE.MeshStandardMaterial({ map: ts, roughness: 1 });
    OWN.slate = new THREE.MeshStandardMaterial({ color: '#1f201c', roughness: 0.38 });
    OWN.greenSlate = new THREE.MeshStandardMaterial({ color: '#5a7a3a', roughness: 0.5 });
    // raspberries: matte drupelets, not the glossy clear-coated balls that read as cherries
    OWN.raspberry = new THREE.MeshStandardMaterial({ color: '#a8182e', roughness: 0.62 });
    OWN.pod = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.6 });
  }
  const g = new THREE.Group();
  g.position.set(x, top + 0.009, z); g.rotation.y = ry;
  // table-1: the black slate rests on a slightly larger green board
  // 21 Nov 2026: table-1 shows the green only at the slate's two ENDS, beyond the cake's ends; along the long sides, in
  // front of the cake, the slate is black to its edge. The board ran 1.5 cm proud all round the slate and framed it
  // in green like a placemat. It is now a narrow green strip under the cake, longer than the cake, on the slate: what
  // shows is green at the ends only. (It may be the garden's reflection in the polished slate rather than a board:
  // GUESS; nothing is shown outside the windows, so it stays modelled.)
  mesh(g, put(rbg(0.52, 0.006, 0.17, 0.003), [0, 0.003, 0]), OWN.slate, false);
  mesh(g, put(rbg(0.5, 0.003, 0.08, 0.001), [0, 0.0075, 0]), OWN.greenSlate, false);
  // table-1: berries about half the bar's height across (2.2 cm raspberries on a ~5.5 cm bar), so the bar is lower
  // than modelled before (0.075)
  const L = 0.42, H = 0.056, W = 0.085;
  const cake = new THREE.Mesh(put(new THREE.BoxGeometry(L, H, W), [0, 0.008 + H / 2, 0]), [OWN.cakeSide, OWN.cakeSide, OWN.cakeTop, OWN.cakeTop, OWN.cakeSide, OWN.cakeSide]);
  g.add(shadow(cake));
  // one raspberry: a cluster of small drupelets round a core, a little taller than wide
  // 21 Nov 2026 (table-1 enlarged): the drupelets are soft round beads packed close; the faceted icosahedra standing
  // 2.7 mm proud of the core read as spiky balls (a "virus" look) from the table view. Now rounder, smaller beads, more
  // of them, sunk halfway into a core that narrows a little to the tip. Each pair's two berries TOUCH and sit across
  // the bar more than along it (table-1: the pairs read as twins side by side, ~3 berries apart); they stood 6 mm apart
  // along it, so the ten read as one even row
  const berry = () => {
    const parts = [put(new THREE.SphereGeometry(0.0088, 12, 9), [0, 0, 0], [0, 0, 0], [1, 1.12, 1])];
    const bead = new THREE.SphereGeometry(0.0026, 6, 4);
    for (let r = 0; r < 6; r++) {
      const yy = -0.0078 + r * 0.0033, rr = Math.sqrt(Math.max(0, 1 - (yy / 0.0108) ** 2)) * 0.0083 * (1 - 0.12 * (yy > 0 ? yy / 0.0108 : 0)), n = Math.max(5, Math.round((rr / 0.0083) * 11));
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r * 0.5; parts.push(put(bead.clone(), [Math.cos(a) * rr, yy, Math.sin(a) * rr])); }
    }
    return merge(parts);
  };
  const berries = [], pods = [];
  for (let i = 0; i < 5; i++) {
    const bx0 = -0.16 + i * 0.08, by = 0.008 + H + 0.0105;
    for (const s of [-1, 1]) berries.push(put(berry(), [bx0 + s * 0.006, by, s * 0.0098], [0, i + s, 0]));
    if (i % 2 === 0) pods.push(put(new THREE.CylinderGeometry(0.0012, 0.0016, 0.035, 5), [bx0 + 0.016, by + 0.01, 0.004], [0, 0, -0.9]));
  }
  mesh(g, merge(berries), OWN.raspberry);
  mesh(g, merge(pods), OWN.pod, false);
  parent.add(g);
}
const pbrLike = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: '#ff8090' });

/**
 * Strawberry tart on a round black slate (table-2): a nest of golden fried threads, a fluted
 * cream ring, overlapping strawberry slices in a rosette, dark berries and a tall chocolate curl.
 */
export function strawberryTart(parent, M, x, top, z, rotDeg = 0) {
  if (!OWN.tartBase) {
    OWN.slate ||= new THREE.MeshStandardMaterial({ color: '#1f201c', roughness: 0.38 });
    OWN.nest = new THREE.MeshStandardMaterial({ color: '#d8a850', roughness: 1 });
    OWN.tartBase = new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.7 });
    OWN.berry = pbrLike('#c8202a');
    OWN.blueberry = new THREE.MeshStandardMaterial({ color: '#2a2436', roughness: 0.4 });
    OWN.curl = new THREE.MeshStandardMaterial({ color: '#241a12', roughness: 0.5 });
  }
  const g = new THREE.Group();
  g.position.set(x, top + 0.008, z); g.rotation.y = (rotDeg * Math.PI) / 180;
  mesh(g, put(new THREE.CylinderGeometry(0.16, 0.16, 0.006, 40), [0, 0.003, 0]), OWN.slate, false);
  mesh(g, put(new THREE.TorusGeometry(0.125, 0.018, 6, 40), [0, 0.012, 0], [Math.PI / 2, 0, 0], [1, 1, 0.5]), OWN.nest, false);
  // fluted cream ring
  const base = new THREE.CylinderGeometry(0.112, 0.118, 0.05, 72, 1);
  const bp = base.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const xx = bp.getX(i), zz = bp.getZ(i), r = Math.hypot(xx, zz);
    if (r > 0.05) { const a = Math.atan2(zz, xx), f = 1 + 0.035 * Math.sin(a * 28); bp.setX(i, xx * f); bp.setZ(i, zz * f); }
  }
  base.computeVertexNormals();
  mesh(g, put(base, [0, 0.032, 0]), OWN.tartBase);
  // strawberry slices: overlapping wedges in concentric rings, tilted up towards the centre
  const slices = [];
  const R = rng(7);
  for (const [rr, n, tilt] of [[0.095, 20, 0.5], [0.065, 14, 0.65], [0.035, 8, 0.8]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rr * 9;
      const s = new THREE.ConeGeometry(0.016, 0.042, 4);
      s.scale(1, 0.4, 0.7);
      s.rotateX(Math.PI / 2 - tilt);
      s.rotateY(-a);
      slices.push(put(s, [Math.sin(a) * rr, 0.062 + (0.095 - rr) * 0.25, Math.cos(a) * rr], [0, 0, 0], [1, 1, 1]));
    }
  }
  mesh(g, merge(slices), OWN.berry);
  const centre = [];
  for (let i = 0; i < 3; i++) centre.push(put(new THREE.IcosahedronGeometry(0.009, 1), [Math.sin(i * 2.1) * 0.012, 0.075, Math.cos(i * 2.1) * 0.012]));
  mesh(g, merge(centre), OWN.blueberry, false);
  const curl = [
    tube([[0, 0.07, 0], [0.008, 0.12, 0.004], [-0.004, 0.17, 0], [0.006, 0.21, -0.004]], 0.0022, { seg: 12, radial: 5 }),
    tube([[0.004, 0.07, 0.004], [0.014, 0.11, 0.006], [0.01, 0.15, 0.002]], 0.0018, { seg: 10, radial: 5 }),
  ];
  mesh(g, merge(curl), OWN.curl, false);
  parent.add(g);
  return g;
}

/**
 * White fish on a green sauce (table-5): a wide white plate, a herb/pea purée smear, a flaked
 * white fillet with crisp silver skin, zucchini rounds, yellow wedges and a mint sprig.
 */
export function fishPlate(parent, M, x, top, z, rotDeg = 0) {
  if (!OWN.sauce) {
    OWN.sauce = new THREE.MeshStandardMaterial({ color: '#8aa84a', roughness: 0.95 });
    OWN.flesh = new THREE.MeshStandardMaterial({ color: '#f5f2ea', roughness: 0.55 });
    OWN.skin = new THREE.MeshStandardMaterial({ color: '#9a9a94', roughness: 0.5, metalness: 0.15 });
    OWN.zucSkin = new THREE.MeshStandardMaterial({ color: '#2e5a2a', roughness: 0.6 });
    OWN.zucFlesh = new THREE.MeshStandardMaterial({ color: '#dfe8c8', roughness: 0.7 });
    OWN.yellow = new THREE.MeshStandardMaterial({ color: '#e8b820', roughness: 0.6 });
    OWN.mint = new THREE.MeshStandardMaterial({ color: '#3a7a30', roughness: 0.7, side: THREE.DoubleSide });
  }
  const g = new THREE.Group();
  g.position.set(x, top, z); g.rotation.y = (rotDeg * Math.PI) / 180;
  mesh(g, put(tableware().plate.clone(), [0, 0, 0], [0, 0, 0], [1.2, 1, 1.2]), M.china, false);
  mesh(g, put(new THREE.SphereGeometry(0.13, 20, 12), [0, 0.012, 0], [0, 0, 0], [1.15, 0.09, 0.8]), OWN.sauce, false);
  // flaked fillet: a tapered white body with a few lobes
  const flesh = [
    put(rbg(0.11, 0.05, 0.07, 0.02), [0, 0.045, 0], [0, 0.3, 0.12]),
    put(rbg(0.06, 0.045, 0.06, 0.02), [0.05, 0.06, 0.02], [0, 0.5, 0.2]),
    put(rbg(0.05, 0.04, 0.05, 0.02), [-0.05, 0.05, -0.02], [0, 0.2, -0.15]),
  ];
  mesh(g, merge(flesh), OWN.flesh);
  mesh(g, put(rbg(0.12, 0.008, 0.075, 0.004), [-0.005, 0.075, 0], [0, 0.3, 0.14]), OWN.skin);
  const zg = [], zp = [];
  for (const [zx, zz, ry] of [[-0.09, 0.06, 0.4], [0.11, -0.02, 0.2], [0.02, -0.09, 0.9]]) {
    zg.push(put(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 18), [zx, 0.02, zz], [0.2, ry, 0.15]));
    zp.push(put(new THREE.CylinderGeometry(0.03, 0.03, 0.015, 18), [zx, 0.021, zz], [0.2, ry, 0.15]));
  }
  mesh(g, merge(zg), OWN.zucSkin, false);
  mesh(g, merge(zp), OWN.zucFlesh, false);
  const yel = [put(rbg(0.05, 0.015, 0.03, 0.006), [-0.08, 0.02, -0.04], [0, 0.5, 0]), put(rbg(0.05, 0.015, 0.03, 0.006), [0.03, 0.018, 0.08], [0, -0.4, 0])];
  mesh(g, merge(yel), OWN.yellow, false);
  const mint = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.25; mint.push(put(new THREE.SphereGeometry(0.02, 6, 4), [Math.sin(a) * 0.02, 0.095, Math.cos(a) * 0.02], [0.3, a, 0], [1, 0.15, 0.6])); }
  mesh(g, merge(mint), OWN.mint, false);
  parent.add(g);
  return g;
}

/** Lumpy sphere for clipped boxwood. */
function bushGeo(r, seed = 1, detail = 3) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = 1 + 0.07 * Math.sin(v.x * 23 + seed) * Math.sin(v.y * 19) * Math.sin(v.z * 21 + seed) + 0.05 * Math.sin(v.x * 51 + v.y * 47);
    p.setXYZ(i, v.x * r * n, v.y * r * n, v.z * r * n);
  }
  g.computeVertexNormals();
  return g;
}

/** Topiary ball in a pot, for window sills and corners. */
export function topiary(M, { s = 1, pot = 'potTerracotta' } = {}) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.11, 0], [0.13, 0.2], [0.145, 0.22], [0.145, 0.24], [0.12, 0.24], [0.11, 0.22], [0, 0.22]];
  mesh(g, new THREE.LatheGeometry(V2(prof.map(([x, y]) => [x * s, y * s])), 28), M[pot]);
  mesh(g, put(bushGeo(0.2 * s, s * 7), [0, 0.38 * s, 0]), M.boxwood);
  return g;
}

// ---------- shell pieces ----------
/** Pleated (plissé) blind sheet: horizontal folds, w wide, hanging `drop` below y = 0. */
function pleatGeo(w, drop, pitch = 0.028, depth = 0.009) {
  const n = Math.max(2, Math.round(drop / (pitch / 2)));
  const g = new THREE.PlaneGeometry(w, drop, 1, n);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const row = Math.round((p.getY(i) + drop / 2) / (drop / n));
    p.setZ(i, row % 2 ? depth : 0);
    p.setY(i, p.getY(i) - drop / 2);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Window or glazed doors in a wall opening (place at the wall's centre line,
 * rot so +z faces the room): wooden frame and mullions, glass, a blind on the
 * room side and a sill.
 *   blind: 'pleated' (dining-1, salon-1: tan plissé, one per pane or `blinds` per opening, drops[]) |
 *          'venetian' (wood slats, table-3) | 'roller' (sheer, rincon-1) | 'none'
 *   sillSide: 1 = sill on the +z side, -1 = on the other side (glazed partitions)
 */
export function glazing(M, { w = 2, bottom = 0.55, top = 2.45, panes = 2, blind = 'pleated', blinds = 0, drop = 0.6, drops = null,
  sill = true, sillDepth = 0.16, sillT = 0.035, sillSide = 1, sillMat = 'sill', wallT = 0.2, transom = false, blindOneSide = false,
  tilt = 0.32, blindMat = 'blind', frame = 0.065 } = {}) {
  const g = new THREE.Group();
  const f = frame, d = 0.07, h = top - bottom;   // frame: stile and rail width (salon-1's side glazing has wide teak posts)
  const F = M.windowWood;
  bx(g, F, [-w / 2, bottom, -d / 2], [w / 2, bottom + f, d / 2]);
  bx(g, F, [-w / 2, top - f, -d / 2], [w / 2, top, d / 2]);
  for (let i = 0; i <= panes; i++) {
    const x = -w / 2 + (w * i) / panes;
    const x0 = i === 0 ? x : i === panes ? x - f : x - f * 0.6, x1 = i === 0 ? x + f : i === panes ? x : x + f * 0.6;
    // stiles run between the rails, not through them: overlapping faces in one plane z-fought
    bx(g, F, [x0, bottom + f, -d / 2], [x1, top - f, d / 2]);
  }
  if (transom) bx(g, F, [-w / 2, top - 0.42, -d / 2 - 0.002], [w / 2, top - 0.37, d / 2 + 0.002]);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - f, h - f), M.glass);
  glass.position.set(0, bottom + h / 2, 0);
  glass.userData.noOcclude = true;
  g.add(glass);
  const z0 = d / 2;
  if (blind === 'pleated') {
    const nb = blinds || panes, bw = w / nb;
    for (let i = 0; i < nb; i++) {
      const dr = drops ? drops[i % drops.length] : drop;
      const cx = -w / 2 + bw * (i + 0.5);
      bx(g, M.alu, [cx - bw / 2 + 0.02, top - 0.035, z0], [cx + bw / 2 - 0.02, top, z0 + 0.03]);
      const sheet = mesh(g, put(pleatGeo(bw - 0.05, dr), [cx, top - 0.035, z0 + 0.01]), M.pleated, false);
      sheet.userData.noOcclude = true;
      bx(g, M.alu, [cx - bw / 2 + 0.025, top - 0.035 - dr - 0.02, z0 + 0.004], [cx + bw / 2 - 0.025, top - 0.035 - dr, z0 + 0.024], false);
      // two thin cords
      for (const s of [-0.3, 0.3]) bx(g, M.cord, [cx + s * bw - 0.0015, top - 0.035 - dr, z0 + 0.02], [cx + s * bw + 0.0015, top - 0.035, z0 + 0.023], false);
    }
  } else if (blind === 'venetian') {
    // wooden louvres (table-3): wide thick slats, tilted, between vertical stiles. With `blinds` (or `drops`), one blind
    // per bay, each at its own drop (salon-1: the three glazed doors' louvres stop at different heights)
    const nb = drops ? (blinds || drops.length) : 1, bw = w / nb, slats = [], pitch = 0.058;
    for (let b = 0; b < nb; b++) {
      const dr = drops ? drops[b % drops.length] : drop, cx = -w / 2 + bw * (b + 0.5), sw = bw - (nb > 1 ? 0.03 : 0.02);
      slats.push(put(new THREE.BoxGeometry(sw + 0.01, 0.07, 0.09), [cx, top - 0.035, z0 + 0.045]));
      const n = Math.max(3, Math.round(dr / pitch));
      for (let i = 0; i < n; i++) slats.push(put(new THREE.BoxGeometry(sw - 0.01, 0.011, 0.075), [cx, top - 0.1 - i * pitch, z0 + 0.045], [tilt, 0, 0]));
      slats.push(put(new THREE.BoxGeometry(sw, 0.03, 0.08), [cx, top - 0.1 - n * pitch, z0 + 0.045]));
      const ns = Math.max(2, Math.round(bw / 0.8));
      for (let k = 0; k <= ns; k++) {
        const x = cx - bw / 2 + 0.04 + ((bw - 0.08) * k) / ns;
        slats.push(put(new THREE.BoxGeometry(0.035, n * pitch + 0.03, 0.03), [x, top - 0.085 - (n * pitch) / 2, z0 + 0.09]));
      }
    }
    mesh(g, merge(slats), M[blindMat]);
  } else if (blind === 'roller') {
    bx(g, M.whiteMatte, [-w / 2, top - 0.1, z0], [w / 2, top, z0 + 0.1]);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, drop), M.sheer);
    s.position.set(0, top - 0.1 - drop / 2, z0 + 0.06); s.userData.noOcclude = true;
    g.add(s);
    bx(g, M.alu, [-w / 2 + 0.02, top - 0.1 - drop - 0.015, z0 + 0.05], [w / 2 - 0.02, top - 0.1 - drop, z0 + 0.07], false);
  }
  if (sill && bottom > 0.2) {
    // the board's top sits 3 mm under the frame's bottom rail (flush, the two flickered against each other); a deep
    // board (over 0.15) gets a slim apron under it against the wall, so it does not read as a plank floating in
    // the air (the apron is ASSUMED: no photo shows the underside)
    if (sillSide > 0) {
      bx(g, M[sillMat], [-w / 2 - 0.04, bottom - sillT - 0.003, -0.02], [w / 2 + 0.04, bottom - 0.003, wallT / 2 + sillDepth]);
      if (sillDepth > 0.15) bx(g, M[sillMat], [-w / 2 - 0.02, bottom - sillT - 0.073, wallT / 2], [w / 2 + 0.02, bottom - sillT - 0.003, wallT / 2 + 0.03]);
    }
    else bx(g, M[sillMat], [-w / 2 - 0.04, bottom - sillT, -wallT / 2 - sillDepth], [w / 2 + 0.04, bottom, 0.02]);
  }
  compact(g);
  // a blind on a glazed partition can belong to one room only (the salon's
  // louvres are not seen from the dining room in dining-1): collapse it when the
  // camera is on the other side
  if (blindOneSide) {
    const v = new THREE.Vector3();
    g.traverse((o) => {
      if (!o.isMesh || (o.material !== M[blindMat] && o.material !== M.tape)) return;
      o.onBeforeRender = (r, sc, cam) => { v.setFromMatrixPosition(cam.matrixWorld); g.worldToLocal(v); if (v.z < 0) o.matrixWorld.makeScale(0, 0, 0); };
    });
  }
  return g;
}

/**
 * Load an image and repaint it in a canvas (async: the texture updates when
 * ready). paint(src ImageData, extra ImageData|null) -> ImageData.
 */
function repaintTex(key, url, paint, { extraUrl = null, repeat = [1, 1], size = 0 } = {}) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 4;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  const load = (u) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u; });
  Promise.all([load(url), extraUrl ? load(extraUrl) : null]).then(([im, ex]) => {
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    const read = (i) => { g.drawImage(i, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); };
    const extra = ex ? read(ex) : null, src = read(im);
    const out = paint(src, extra, c.width, c.height);
    if (size) { c.width = c.height = size; }
    c.getContext('2d').putImageData(out, 0, 0);
    t.needsUpdate = true;
  }).catch(() => {});
  return (texCache[key] = t);
}

/**
 * A CC0 PBR set (assets/tex/<id>) whose colour map is repainted onto `target`
 * by luminance: color = target * (L / mean L)^contrast. Keeps the pile, chips
 * or grain of the scan while setting its hue (Carpet012 is blue-grey, the
 * dining carpet is warm brown-mauve). size: metres per tile; rotate: 90°.
 * Other options go to the material (clearcoat etc. -> MeshPhysicalMaterial).
 */
export function lumaPbr(id, { size = 1, target = '#808080', contrast = 1, rotate = false, normalScale = 1, roughness = 1, maps = ['normal', 'rough'], ...rest } = {}) {
  const dir = `assets/tex/${id}/`, tc = new THREE.Color(target).convertLinearToSRGB();
  const T = [tc.r * 255, tc.g * 255, tc.b * 255];
  const setup = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = 8; if (rotate) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; } return t; };
  const map = setup(repaintTex(`luma-${id}-${target}-${contrast}`, dir + 'color.jpg', (src) => {
    const d = src.data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const mean = sum / (d.length / 4);
    for (let i = 0; i < d.length; i += 4) {
      const k = Math.pow((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / mean, contrast);
      d[i] = T[0] * k; d[i + 1] = T[1] * k; d[i + 2] = T[2] * k;
    }
    return src;
  }));
  const tl = new THREE.TextureLoader();
  const physical = ['clearcoat', 'sheen'].some((k) => k in rest);
  const m = new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ map, roughness, ...rest });
  if (maps.includes('normal')) { m.normalMap = setup(tl.load(dir + 'normal.jpg')); m.normalScale.set(normalScale, normalScale); }
  if (maps.includes('rough')) m.roughnessMap = setup(tl.load(dir + 'rough.jpg'));
  return m;
}

/**
 * Flagstone wall (rincon-1/2): large flat-faced polygonal slabs (0.2–0.5 m),
 * ochre to rust, nearly flush, with tight dark joints. Slab outlines are a
 * relaxed Voronoi (tileable); each slab takes its grain from the CC0 scan
 * Rocks025 (luminance only) and its own tone; a bump map sinks the joints.
 */
function flagstoneMat() {
  if (OWN.stone) return OWN.stone;
  // round 5: rincon-1's stones are small (about 0.1-0.2 m across, some 20 over the wall's width) with thin joints in a
  // mid-brown mortar; the 2.2 m tile made 0.25-0.5 m slabs outlined in near-black
  const S = 1.2, N = 1024;                // metres per tile, pixels
  const Rn = rng(31), seeds = [];
  for (let i = 0; i < 80; i++) seeds.push([Rn() * N, Rn() * N, 0.75 + Rn() * 0.5]);
  // two Lloyd steps: evener slab sizes, straighter edges
  for (let it = 0; it < 1; it++) {
    const acc = seeds.map(() => [0, 0, 0]);
    for (let y = 0; y < N; y += 8) for (let x = 0; x < N; x += 8) {
      let best = 1e12, k = 0;
      seeds.forEach(([sx, sy], i) => { let dx = Math.abs(x - sx), dy = Math.abs(y - sy); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = dx * dx + dy * dy; if (d < best) { best = d; k = i; } });
      let dx = x - seeds[k][0], dy = y - seeds[k][1];
      if (dx > N / 2) dx -= N; if (dx < -N / 2) dx += N; if (dy > N / 2) dy -= N; if (dy < -N / 2) dy += N;
      acc[k][0] += dx; acc[k][1] += dy; acc[k][2]++;
    }
    seeds.forEach((sd, i) => { if (acc[i][2]) { sd[0] = (sd[0] + acc[i][0] / acc[i][2] + N) % N; sd[1] = (sd[1] + acc[i][1] / acc[i][2] + N) % N; } });
  }
  // 21 Nov 2026 (rincon-1 against the rincon view): the photo's stones are flat, ANGULAR shards of one warm ochre-brown
  // that differ mainly in lightness (wall p10..p90 of a 3 px blur: L 80..122 mid-wall); the model's five tones ran from
  // pale pinkish grey to dark brown (L 71..142, blue spread twice the photo's), and its weighted cells had curved,
  // pebble-like outlines: together a rounded "giraffe" mosaic. Now ONE base colour (the old palette's mean, a little
  // more saturated), each stone a lightness of 0.78..1.18 with a few per cent of hue drift (some rustier, some more
  // ochre), and plain (unweighted) Voronoi cells, whose edges are straight.
  const tones = seeds.map(() => {
    const k = 0.78 + Rn() * 0.4, rust = (Rn() - 0.5) * 0.12;
    return [164 * k * (1 + rust * 0.5), 119 * k, 90 * k * (1 - rust)];
  });
  for (const s of seeds) s[2] = 1;   // unweighted: straight joints
  const tilt = seeds.map(() => [(Rn() - 0.5) * 2, (Rn() - 0.5) * 2, Rn()]);
  const bumpC = document.createElement('canvas'); bumpC.width = bumpC.height = N;
  const bump = new THREE.CanvasTexture(bumpC);
  const map = repaintTex('flagstone2', 'assets/tex/Rocks025/color.jpg', (src) => {
    const d = src.data, W = src.width, H = src.height;
    const bg = bumpC.getContext('2d'), bi = bg.createImageData(N, N);
    let mean = 0; for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2]; mean /= d.length * 0.75;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let d1 = 1e12, d2 = 1e12, k = 0;
      for (let i = 0; i < seeds.length; i++) {
        let dx = Math.abs(x - seeds[i][0]), dy = Math.abs(y - seeds[i][1]);
        if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy;
        const dd = (dx * dx + dy * dy) / (seeds[i][2] * seeds[i][2]);
        if (dd < d1) { d2 = d1; d1 = dd; k = i; } else if (dd < d2) d2 = dd;
      }
      const edge = (Math.sqrt(d2) - Math.sqrt(d1)) / 2;        // px to the joint
      const o = ((y * H / N | 0) * W + (x * W / N | 0)) * 4;
      const grain = Math.pow((d[o] + d[o + 1] + d[o + 2]) / 3 / mean, 1.3);
      const j = edge < 2.6 ? 0 : edge < 3.8 ? (edge - 2.6) / 1.2 : 1;   // thin joints (~6 mm at this scale), rounded arris
      const t = tones[k], q = (y * N + x) * 4;
      // the scan's grain on each slab, dark mortar in the joints
      const tl = tilt[k], sx0 = x - seeds[k][0], sy0 = y - seeds[k][1];
      bi.data[q] = bi.data[q + 1] = bi.data[q + 2] = 30 + 190 * j + tl[2] * 25 + (tl[0] * sx0 + tl[1] * sy0) * 0.04 * j + (grain - 1) * 18; bi.data[q + 3] = 255;
      const o2 = q;
      tmp[o2] = (t[0] * grain) * j + 96 * (1 - j); tmp[o2 + 1] = (t[1] * grain) * j + 70 * (1 - j); tmp[o2 + 2] = (t[2] * grain) * j + 52 * (1 - j); tmp[o2 + 3] = 255;   // mid-brown mortar (rincon-1)
    }
    bg.putImageData(bi, 0, 0); bump.needsUpdate = true;
    return new ImageData(tmp, N, N);
  }, { repeat: [1 / S, 1 / S], size: N });
  const tmp = new Uint8ClampedArray(N * N * 4);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(1 / S, 1 / S);
  return (OWN.stone = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.0, roughness: 0.85, color: '#ffffff' }));
}

/** Veined travertine for the fireplace surround (fireplace-1): warm beige, horizontal bands, grey-brown veins and pits. */
export function travertineMat() {
  if (OWN.travertine) return OWN.travertine;
  // warm beige travertine of the surround (fireplace-1 samples ~ #c0997a lit): soft horizontal
  // bands that vary in lightness only (no colour noise), small dark pits, a few faint veins
  const t = canvasTex('travertine', 512, 512, (g, w, h) => {
    const Rn = rng(12);
    g.fillStyle = '#c3a587'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = Rn() * h, th = 2 + Rn() * 14, k = 0.82 + Rn() * 0.3;
      g.fillStyle = `rgba(${Math.round(196 * k)},${Math.round(168 * k)},${Math.round(138 * k)},0.35)`;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 6);
      g.lineTo(w, y + th); g.lineTo(0, y + th); g.fill();
    }
    g.strokeStyle = 'rgba(110,88,66,0.35)';
    for (let i = 0; i < 18; i++) {
      g.lineWidth = 0.6 + Rn() * 1.2; g.beginPath();
      let x = Rn() * w, y = Rn() * h; g.moveTo(x, y);
      for (let k = 0; k < 12; k++) { x += 10 + Rn() * 30; y += (Rn() - 0.5) * 12; g.lineTo(x % w, y); }
      g.stroke();
    }
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(88,70,52,${0.25 + Rn() * 0.4})`; g.beginPath(); g.ellipse(Rn() * w, Rn() * h, 0.8 + Rn() * 3.5, 0.6 + Rn() * 1.6, 0, 0, 6.28); g.fill(); }
  }, { repeat: [1 / 0.8, 1 / 0.8] });
  return (OWN.travertine = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
}

/** Flagstone wall cladding (rincon-1/2). */
export function stoneWall(M, { len = 4, h = 2.8 } = {}) {
  const g = new THREE.Group();
  bx(g, flagstoneMat(), [-len / 2, 0, 0], [len / 2, h, 0.05]);
  return g;
}

/** Ashlar cladding (right of rincon-1): large smooth-faced sandstone blocks of varied size (up to 0.6 m), with a wood ledge. */
export function ashlar(M, { w = 0.9, h = 2.8, depth = 0.1, ledgeY = 1.55 } = {}) {
  const g = new THREE.Group();
  const Rn = rng(3), mats = [], cols = [];
  // pale pinkish sandstone, measured on rincon-1 (about 225/193/162 where lit). 21 Nov 2026: a little more golden (the
  // photo's pier: G/R 0.87, B/R 0.74; the model rendered 0.88 / 0.76 and read pink-grey beside it)
  const pal = ['#f0d6b4', '#e4c49e', '#f4dec2', '#d9b48c', '#ebcfa8', '#e0c09a', '#f2dabc', '#cfa982'];
  let y = 0;
  while (y < h - 0.01) {
    const bh = Math.min(h - y, [0.17, 0.24, 0.33][Math.floor(Rn() * 3)]);
    let x = -w / 2 - Rn() * 0.25;
    while (x < w / 2) {
      const bw = 0.2 + Rn() * 0.4, x0 = Math.max(-w / 2, x), x1 = Math.min(w / 2, x + bw);
      if (x1 - x0 > 0.03) {
        // 21 Nov 2026 (rincon-1 enlarged): the blocks stand nearly flush with tight joints. Their faces varied by up to
        // 4 cm, and the mortar box's face (depth - 0.03) stood IN FRONT of every block thinner than that, so a third of
        // the pier showed flat grey-brown mortar slabs and deep shadow steps (a cartoon of stonework). Now within 8 mm,
        // always proud of the mortar, with 8 mm joints
        const dz = depth - Rn() * 0.008;
        mats.push(new THREE.Matrix4().compose(P.set((x0 + x1) / 2, y + bh / 2, dz / 2), Q.identity(), S.set(x1 - x0 - 0.008, bh - 0.008, dz)));
        cols.push(new THREE.Color(pal[Math.floor(Rn() * pal.length)]));
      }
      x += bw;
    }
    y += bh;
  }
  instanced(g, new RoundedBoxGeometry(1, 1, 1, 2, 0.012), M.ashlarStone, mats, { colors: cols });
  bx(g, M.mortar, [-w / 2, 0, 0], [w / 2, h, depth - 0.014], false);
  if (ledgeY) bx(g, M.darkWood, [-w / 2, ledgeY, depth], [w / 2, ledgeY + 0.05, depth + 0.12]);
  return g;
}

/**
 * Polished-terrazzo reflection (bar-1, rincon-1, fireplace-1: windows and
 * furniture mirrored in the floor). A planar reflection laid over the floor
 * and blended at `opacity`, slightly blurred. rects: [[x0, z0, x1, z1], ...]
 * in world metres (place at pos [0, 0]). It renders only while on screen with
 * the camera inside the room, and skips the depth/normal pre-passes.
 */
// `zones` (round 6): up to two [x0, z0, x1, z1, gain, soft] boxes in room coordinates where the reflection is scaled by
// `gain`, fading to full strength over `soft` metres round the box (no seam on the floor, no second reflection pass)
export function floorGloss(M, { rects = [], opacity = 0.32, res = 1024, y = 0.002, zones = [] } = {}) {
  const g = new THREE.Group();
  const pos = [];
  for (const [x0, z0, x1, z1] of rects) pos.push(x0, -z0, 0, x1, -z1, 0, x1, -z0, 0, x0, -z0, 0, x0, -z1, 0, x1, -z1, 0);   // counter-clockwise from above
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeBoundingBox();
  const bb = geo.boundingBox, aspect = (bb.max.y - bb.min.y) / (bb.max.x - bb.min.x);
  const shader = {
    name: 'FloorGloss',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, opacity: { value: opacity },
      zBox: { value: [0, 1].map((i) => new THREE.Vector4(...(zones[i] ? zones[i].slice(0, 4) : [0, 0, 0, 0]))) },
      zGain: { value: [0, 1].map((i) => new THREE.Vector2(...(zones[i] ? zones[i].slice(4, 6) : [1, 1]))) } },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix;
      varying vec4 vUv; varying vec3 vW;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
      }`,
    // Round 5: the reflection was a flat 50 % of the room's linear light on every floor pixel (L 75-90 floors where
    // bar-1 / fireplace-1 show L 48-61, the sunlit chairs mirrored as white smears). A polished floor reflects by
    // Fresnel: about 5 % looking down at the feet, rising towards grazing, so the far floor mirrors the counter and the
    // windows (bar-1, rincon-1) and the near floor keeps its own colour. `opacity` scales that; values over 1.5 (sun
    // patches) are clamped so they do not smear.
    fragmentShader: /* glsl */`
      uniform vec3 color; uniform sampler2D tDiffuse; uniform float opacity;
      uniform vec4 zBox[2]; uniform vec2 zGain[2];
      varying vec4 vUv; varying vec3 vW;
      float zoneK(vec4 b, vec2 g) {
        vec2 d = max(vec2(b.x - vW.x, b.y - vW.z), vec2(vW.x - b.z, vW.z - b.w));
        float out_ = length(max(d, 0.0));
        return mix(g.x, 1.0, smoothstep(0.0, max(g.y, 1e-3), out_));
      }
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec2 uv = vUv.xy / vUv.w; vec2 o = vec2(0.0015, 0.003);
        vec3 c = texture2D(tDiffuse, uv).rgb * 0.4 + (texture2D(tDiffuse, uv + o).rgb + texture2D(tDiffuse, uv - o).rgb
               + texture2D(tDiffuse, uv + vec2(o.x, -o.y)).rgb + texture2D(tDiffuse, uv + vec2(-o.x, o.y)).rgb) * 0.15;
        c = min(c, vec3(1.5));
        float ct = clamp(normalize(cameraPosition - vW).y, 0.0, 1.0);
        float F = 0.05 + 0.95 * pow(1.0 - ct, 5.0);
        gl_FragColor = vec4(c * color * F * opacity * zoneK(zBox[0], zGain[0]) * zoneK(zBox[1], zGain[1]), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const r = new Reflector(geo, { textureWidth: res, textureHeight: Math.round(res * aspect), clipBias: 0.003, color: new THREE.Color(1, 0.86, 0.78), shader });
  // additive: the reflection adds its highlights and keeps the floor's own colour
  r.material.transparent = true; r.material.depthWrite = false; r.material.blending = THREE.AdditiveBlending;
  r.rotation.x = -Math.PI / 2; r.position.y = y;
  r.userData.noOcclude = true; r.userData.noCast = true;
  const reflect = r.onBeforeRender;
  let busy = false;
  r.onBeforeRender = function (renderer, scene, camera) {
    const inside = camera.position.y < 2.7;
    r.material.uniforms.opacity.value = inside ? opacity : 0;
    if (!inside || scene.overrideMaterial || busy) return;
    busy = true;
    try { reflect.call(this, renderer, scene, camera); } finally { busy = false; }
  };
  g.add(r);
  return g;
}

/** Back-lit stained glass panel in a dark frame (rincon-1). */
export function mosaic(M, { w = 1.3, h = 2.3, y0 = 0.35 } = {}) {
  const g = new THREE.Group();
  if (!OWN.mosaic) {
    const t = mosaicTex();
    OWN.mosaic = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.2 });
  }
  bx(g, M.frameDark, [-w / 2 - 0.04, y0 - 0.04, 0], [w / 2 + 0.04, y0 + h + 0.04, 0.03]);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), OWN.mosaic);
  p.position.set(0, y0 + h / 2, 0.032);
  g.add(p);
  return g;
}

/** Framed picture. kind: 'portrait' | 'kitchen' | 'sketch' | 'sketch2' | 'stillLife'. */
export function artFrame(M, { w = 0.6, h = 0.75, kind = 'stillLife', frame = 'frameWood', mat = 0.06, mount = 'passepartout', fw: fwOpt = 0 } = {}) {
  const g = new THREE.Group();
  const key = '__art' + kind;
  if (!OWN[key]) OWN[key] = new THREE.MeshStandardMaterial({ map: artTex(kind), roughness: 0.85 });
  const fw = fwOpt || (kind === 'portrait' ? 0.018 : 0.03);
  mesh(g, put(rbg(w, h, 0.03, 0.005), [0, 0, 0.015]), M[frame]);
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(w - fw * 2, h - fw * 2), M[mount]);
  pm.position.set(0, 0, 0.034); g.add(pm);   // 4 mm steps between frame, mount and picture (1 mm flickered at 5 m)
  if (REAL_ART[kind]) mat = 0;   // the real picture's own mount is in the image
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w - fw * 2 - mat * 2, h - fw * 2 - mat * 2), OWN[key]);
  pic.position.set(0, 0, 0.038); g.add(pic);
  return g;
}

/**
 * Fireplace on a flat wall (fireplace-1): white plaster chimney breast that
 * tapers from the mantel to the ceiling, thin oak mantel shelf, travertine
 * surround round a black firebox, a stone hearth flush with the surround, the
 * portrait on the breast. Sizes are passed from the room config (measured on
 * fireplace-1 through its fitted camera, see rooms/restaurante.js).
 */
export function fireplace(M, { ceil = 2.8, mantelY = 1.035, baseW = 1.33, topW = 0.52, depth = 0.4,
  mantel = { len: 1.64, t: 0.05, out: 0.1 }, surround = { w: 1.064, top: 0.903 }, firebox = { w: 0.79, y0: 0.175, y1: 0.775 },
  hearth = { w: 1.8, h: 0.135 }, portrait = { w: 0.55, h: 0.7, y: 1.58 } } = {}) {
  const g = new THREE.Group();
  // tapered hood: a frustum whose front leans back a little towards the ceiling,
  // so its faces catch the light differently from the wall (fireplace-1)
  const hood = new THREE.BoxGeometry(1, 1, 1);
  const hp = hood.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const top = hp.getY(i) > 0, hw = top ? topW : baseW, d = top ? depth * 0.72 : depth;
    hp.setXYZ(i, hp.getX(i) * hw, top ? ceil : mantelY, (hp.getZ(i) + 0.5) * d);
  }
  hood.computeVertexNormals();
  mesh(g, hood, M.breast);
  // breast below the mantel, in the same plaster, built round the surround (a solid
  // block here put its front face on the firebox's front face: they z-fought in stripes)
  const sw = surround.w, ow = firebox.w, y0 = hearth.h, fz = depth;
  const sTop = surround.top, oy0 = firebox.y0, oy1 = firebox.y1;
  bx(g, M.breast, [-baseW / 2, y0, 0], [-sw / 2, mantelY, depth]);
  bx(g, M.breast, [sw / 2, y0, 0], [baseW / 2, mantelY, depth]);
  bx(g, M.breast, [-sw / 2, sTop, 0], [sw / 2, mantelY, depth]);
  // thin oak mantel shelf, its top at mantelY, standing `out` proud of the breast
  // (2 mm low so its top is not in the plane of the hood's bottom face)
  const mt = mantel.t, mOut = mantel.out;
  mesh(g, put(rbg(mantel.len, mt, mOut + 0.06, 0.008), [0, mantelY - mt / 2 - 0.002, depth + (mOut - 0.06) / 2]), M.mantelWood);
  // soft shadow lines on the wall beside the breast's sloping edges (it stands proud)
  const shadowLine = (sgn) => {
    const sh = new THREE.PlaneGeometry(0.07, Math.hypot(ceil - mantelY, (baseW - topW) / 2));
    const m = new THREE.Mesh(sh, M.breastShadow);
    m.position.set(sgn * ((baseW + topW) / 4 + 0.035), (mantelY + ceil) / 2, 0.008);
    m.rotation.z = sgn * Math.atan2((baseW - topW) / 2, ceil - mantelY);
    m.userData.noCast = true; g.add(m);
  };
  shadowLine(-1); shadowLine(1);
  // travertine surround: two jambs, a lintel and a low sill band under the firebox, 2 cm proud of the breast
  const TV = travertineMat();
  bx(g, TV, [-sw / 2, y0, fz - 0.04], [-ow / 2, sTop, fz + 0.02]);
  bx(g, TV, [ow / 2, y0, fz - 0.04], [sw / 2, sTop, fz + 0.02]);
  bx(g, TV, [-ow / 2, oy1, fz - 0.04], [ow / 2, sTop, fz + 0.02]);
  bx(g, TV, [-ow / 2, y0, fz - 0.04], [ow / 2, oy0, fz + 0.02]);
  // the firebox: an open sooty recess (back, sides, top, floor), matte black
  for (const [a, b] of [[[-ow / 2, oy0, 0.05], [ow / 2, oy1, 0.1]], [[-ow / 2, oy0, 0.05], [-ow / 2 + 0.02, oy1, fz - 0.04]],
    [[ow / 2 - 0.02, oy0, 0.05], [ow / 2, oy1, fz - 0.04]], [[-ow / 2, oy1 - 0.02, 0.05], [ow / 2, oy1, fz - 0.04]],
    [[-ow / 2, oy0 - 0.01, 0.05], [ow / 2, oy0, fz - 0.04]]]) bx(g, M.soot, a, b, false);
  bx(g, M.ironBlack, [-ow / 2 + 0.03, oy0, fz - 0.1], [ow / 2 - 0.03, oy0 + 0.08, fz - 0.09], false);
  // stone hearth, its front flush with the surround's (fireplace-1: front 0.41 m off the wall, top 0.135)
  bx(g, TV, [-hearth.w / 2, 0, 0], [hearth.w / 2, y0, fz + 0.01]);
  // fireplace-1: thin mid-brown wood frame, a wide grey-taupe mount, the drawing on off-white paper
  const art = artFrame(M, { w: portrait.w, h: portrait.h, kind: 'portrait', frame: 'frameWood', mount: 'mountTaupe', fw: 0.026, mat: 0 });
  art.position.set(0, portrait.y, depth * (1 - 0.28 * (portrait.y - mantelY) / (ceil - mantelY))); art.rotation.x = -Math.atan2(depth * 0.28, ceil - mantelY); g.add(art);
  return compact(g);
}

/** Walnut low sideboard with open bays, copper pans and two silver vases of eucalyptus (rincon-1/2). */
export function sideboard(M, { w = 2.0, h = 0.78, depth = 0.4, bays = 3 } = {}) {
  const g = new THREE.Group();
  const W = M.walnut, t = 0.025;
  bx(g, W, [-w / 2, 0, 0], [w / 2, 0.06, depth]);
  bx(g, W, [-w / 2, h - t, 0], [w / 2, h, depth]);
  bx(g, W, [-w / 2, 0.06, 0], [w / 2, 0.06 + t, depth]);
  bx(g, W, [-w / 2, (h + 0.06) / 2 - t / 2, 0], [w / 2, (h + 0.06) / 2 + t / 2, depth]);
  for (let i = 0; i <= bays; i++) { const x = -w / 2 + (w * i) / bays; bx(g, W, [Math.max(-w / 2, x - t / 2), 0.06, 0], [Math.min(w / 2, x + t / 2), h - t, depth]); }
  bx(g, W, [-w / 2, 0.06, 0], [w / 2, h, 0.012]);   // the back is the same sapele as the carcass (rincon-1; it was near-black)
  const midY = (h + 0.06) / 2 + t / 2, lowY = 0.06 + t;
  const pan = (x, y, r, hgt) => {
    mesh(g, put(new THREE.CylinderGeometry(r, r * 0.92, hgt, 22), [x, y + hgt / 2, depth / 2]), M.copper);
    mesh(g, put(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), [x + r + 0.07, y + hgt * 0.8, depth / 2], [0, 0, Math.PI / 2 - 0.15]), M.copper);
  };
  const bw = w / bays;
  pan(-w / 2 + bw * 0.5 - 0.05, midY, 0.07, 0.05);
  pan(-w / 2 + bw * 0.5 - 0.1, lowY, 0.08, 0.09);
  pan(0 - 0.02, lowY, 0.06, 0.05);
  pan(w / 2 - bw * 0.5 - 0.02, lowY, 0.1, 0.1);
  // copper jug in the right upper bay
  mesh(g, new THREE.LatheGeometry(V2([[0, 0], [0.05, 0], [0.055, 0.05], [0.04, 0.12], [0.03, 0.15], [0.036, 0.17], [0, 0.17]]), 18), M.copper).position.set(w / 2 - bw * 0.5, midY, depth / 2);
  // two hammered silver vases with eucalyptus
  // 21 Nov 2026 (rincon-1 and rincon-2): the vases are round gourds of mottled silver leaf, as tall as wide (~0.24), the
  // body widest a third of the way up and closing to a short neck; the eucalyptus is a spray of SMALL dark grey-green
  // leaves. The model's vases were a taller pear with a long neck in a mirror chrome (they read white) and its 26 leaves
  // big pale mint flakes: now the gourd in a duller pewter, and 70 leaves at about half the size in a deep sage
  OWN.pewter ||= new THREE.MeshStandardMaterial({ color: '#9a9894', roughness: 0.42, metalness: 0.75 });
  OWN.eucalyptusLeaf ||= new THREE.MeshStandardMaterial({ color: '#566b52', roughness: 0.8, side: THREE.DoubleSide });
  for (const [x, s] of [[-0.13, 1], [0.13, 1.05]]) {
    mesh(g, put(new THREE.LatheGeometry(V2([[0, 0], [0.07, 0], [0.105, 0.03], [0.12, 0.08], [0.115, 0.13], [0.09, 0.18], [0.05, 0.21], [0.03, 0.225], [0.032, 0.24], [0, 0.24]]), 28), [x, h, depth / 2], [0, 0, 0], [s, s, s]), OWN.pewter);
    const R = rng(x > 0 ? 11 : 7);
    const leaves = [];
    for (let i = 0; i < 70; i++) {
      const a = R() * 6.28, rr = 0.03 + R() * 0.22, yy = h + 0.24 + R() * 0.34;
      leaves.push(put(new THREE.IcosahedronGeometry(0.016 + R() * 0.012, 0), [x + Math.cos(a) * rr * 1.2, yy, depth / 2 + Math.sin(a) * rr * 0.5], [R(), R(), R()], [1, 0.35, 1]));
    }
    mesh(g, merge(leaves), OWN.eucalyptusLeaf);
    const stems = [];
    for (let i = 0; i < 6; i++) { const a = R() * 6.28; stems.push(tube([[x, h + 0.19, depth / 2], [x + Math.cos(a) * 0.1, h + 0.42, depth / 2 + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.22, h + 0.55, depth / 2 + Math.sin(a) * 0.08]], 0.004, { seg: 6, radial: 4 })); }
    mesh(g, merge(stems), M.ironBlack, false);
  }
  return compact(g);
}

/** Wrought-iron vine branch with two white cylinder shades (rincon-1 sconces). */
export function sconce(M) {
  const g = new THREE.Group();
  const iron = [];
  iron.push(tube([[0, -0.38, 0.02], [0.03, -0.25, 0.06], [-0.02, -0.12, 0.08], [0.01, 0, 0.1], [-0.06, 0.08, 0.14], [-0.12, 0.13, 0.16]], 0.012, { seg: 28, radial: 6 }));
  iron.push(tube([[0.01, 0, 0.1], [0.07, 0.07, 0.14], [0.12, 0.12, 0.16]], 0.01, { seg: 12, radial: 6 }));
  iron.push(tube([[0.02, -0.2, 0.07], [0.08, -0.22, 0.09], [0.1, -0.3, 0.07]], 0.006, { seg: 10, radial: 5 }));
  iron.push(tube([[-0.01, -0.3, 0.04], [-0.07, -0.28, 0.06], [-0.1, -0.34, 0.05]], 0.006, { seg: 10, radial: 5 }));
  mesh(g, merge(iron), M.ironBlack);
  for (const s of [-1, 1]) {
    const shade = mesh(g, put(new THREE.CylinderGeometry(0.07, 0.072, 0.2, 24, 1, true), [s * 0.14, 0.22, 0.17], [0, 0, -s * 0.28]), M.shade, false);
    shade.userData.noOcclude = true;
  }
  return compact(g);
}

/** Dark-oak beamed ceiling (rincon-1): close joists running along x. Origin at floor centre. */
export function beamCeiling(M, { w = 3, d = 3, h = 2.8, drop = 0.16, pitch = 0.3 } = {}) {
  const g = new THREE.Group();
  bx(g, M.darkWood, [-w / 2, h - 0.02, -d / 2], [w / 2, h - 0.002, d / 2]);
  const beams = [];
  for (let z = -d / 2 + pitch / 2; z < d / 2; z += pitch) beams.push(put(new THREE.BoxGeometry(w, drop, 0.09), [0, h - 0.02 - drop / 2, z]));
  mesh(g, merge(beams), M.darkWood);
  // perimeter beam along the window side
  bx(g, M.darkWood, [-w / 2, h - 0.3, -d / 2], [-w / 2 + 0.18, h - 0.02, d / 2]);
  return compact(g);
}

/** Plain ceiling beam / header, along local x, hanging from the ceiling. */
export function beam(M, { len = 4, w = 0.3, drop = 0.3, ceil = 2.8 } = {}) {
  const g = new THREE.Group();
  bx(g, M.ceiling, [-len / 2, ceil - drop, -w / 2], [len / 2, ceil + 0.01, w / 2]);
  return g;
}

/** Small black rectangular wall light (salon-1, between the windows). */
export function wallBox(M) {
  const g = new THREE.Group();
  mesh(g, put(rbg(0.16, 0.05, 0.06, 0.006), [0, 0, 0.03]), M.ironBlack);
  return g;
}

/** Window radiator for under the rincón windows (rincon-1 left). */
export function radiatorLong(M, { w = 1.2, h = 0.55 } = {}) {
  const g = new THREE.Group();
  const fins = [];
  for (let x = -w / 2 + 0.02; x < w / 2; x += 0.05) fins.push(put(rbg(0.03, h, 0.08, 0.008), [x, 0.15 + h / 2, 0.06]));
  mesh(g, merge(fins), M.whiteMatte);
  return g;
}

/** Leaf with a frosted chequer glass (fireplace-1) or a narrow clear panel (bar-1). */
function doorLeaf(M, w, h, glassMat, panel, F = M.frameDark, strip = false) {
  const g = new THREE.Group();
  const f = 0.09;
  if (strip) {
    // bar-1, left edge: a solid wooden leaf with one tall, narrow clear glass light (about a third of the leaf's width,
    // from ~0.2 above the floor to ~0.12 under the head), the stair rail visible through it
    const gw = Math.min(0.32, w * 0.53), g0 = 0.22, g1 = h - 0.13;
    bx(g, F, [-w / 2, 0, -0.025], [-gw / 2, h, 0.025]);
    bx(g, F, [gw / 2, 0, -0.025], [w / 2, h, 0.025]);
    bx(g, F, [-gw / 2, 0, -0.025], [gw / 2, g0, 0.025]);
    bx(g, F, [-gw / 2, g1, -0.025], [gw / 2, h, 0.025]);
    // a thin bead round the light
    for (const s of [-1, 1]) {
      bx(g, F, [-gw / 2 - 0.015, g0 - 0.015, s * 0.025], [gw / 2 + 0.015, g0, s * 0.032], false);
      bx(g, F, [-gw / 2 - 0.015, g1, s * 0.025], [gw / 2 + 0.015, g1 + 0.015, s * 0.032], false);
      bx(g, F, [-gw / 2 - 0.015, g0, s * 0.025], [-gw / 2, g1, s * 0.032], false);
      bx(g, F, [gw / 2, g0, s * 0.025], [gw / 2 + 0.015, g1, s * 0.032], false);
    }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(gw, g1 - g0), glassMat);
    gl.position.set(0, (g0 + g1) / 2, 0); gl.userData.noOcclude = true; g.add(gl);
    mesh(g, put(rbg(0.02, 0.02, 0.12, 0.006), [w / 2 - 0.06, 1.05, 0.06]), M.brass);
    return g;
  }
  bx(g, F, [-w / 2, 0, -0.025], [-w / 2 + f, h, 0.025]);
  bx(g, F, [w / 2 - f, 0, -0.025], [w / 2, h, 0.025]);
  bx(g, F, [-w / 2, h - f, -0.025], [w / 2, h, 0.025]);
  const bot = panel ? 0.75 : 0.15;
  bx(g, F, [-w / 2, 0, -0.025], [w / 2, bot, 0.025]);
  if (panel) bx(g, F, [-w / 2 + f, bot, -0.02], [w / 2 - f, h - f, 0.02]);
  const gw = panel ? 0.22 : w - 2 * f, gl = new THREE.Mesh(new THREE.PlaneGeometry(gw, h - f - bot), glassMat);
  gl.position.set(0, bot + (h - f - bot) / 2, panel ? 0.021 : 0); gl.userData.noOcclude = true;
  if (panel) { bx(g, M.glassFrost, [-gw / 2, bot + 0.05, 0.02], [gw / 2, h - f - 0.05, 0.022], false); }
  else g.add(gl);
  mesh(g, put(rbg(0.02, 0.02, 0.12, 0.006), [w / 2 - f - 0.04, 1.05, 0.06]), M.brass);
  return g;
}

/** Glazed door in a wall opening: dark wood leaves and casing. leaves: 1 | 2; style: 'frosted' | 'panel'. */
/* lining / panel: a plain white surround filling the opening between the leaves and the casing, at the sides and
 * above the leaves (fireplace-1: 0.096 m at the sides, a 0.30 m panel over the leaves); casingTop: the casing's head. */
export function glassDoor(M, { w = 1.2, h = 2.15, leaves = 2, style = 'frosted', casing = 0.08, wallT = 0.1, lining = 0, panel = 0, casingTop = 0, frameMat = 'frameDark', hinge = 'left', swing = 1, openTo = 100 } = {}) {
  // style: 'frosted' | 'panel' | 'clear' (plain glass in a wooden frame) | 'strip' (a wooden leaf with one tall narrow
  // clear light: the door beside the bar, bar-1); frameMat: the wood
  // Every leaf hangs on a hinge group at its hinge edge and answers a click (engine: userData.interact kind 'hinge'),
  // as the room viewer's doors do. hinge: 'left' | 'right' in the leaf's own frame; a pair hinges at its outer edges.
  // swing: 1 opens towards the group's +z, -1 towards -z; openTo: degrees.
  const g = new THREE.Group();
  const stat = new THREE.Group();   // the fixed lining and casing: merged apart from the moving leaves
  g.add(stat);
  const FR = M[frameMat];
  if (!OWN.frost) {
    const t = canvasTex('frost2', 128, 128, (c, W, H) => {
      // fireplace-1 (crop of the door): a pale grey frosted ground (photo L 86, neutral) with fine vertical streaks
      // and a regular grid of small warmer squares, about 6 across a 0.61 m leaf and 0.09 m apart down it. One tile
      // carries 4 x 4 squares and is repeated 1.5 x 5 over the leaf's glass. Opaque: the see-through version let the
      // bright room behind wash it to cream (3D L 96 against the photo's 86).
      c.fillStyle = '#c9c9c8'; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 4) { c.fillStyle = `rgba(255,255,255,${0.05 + 0.08 * ((x * 7) % 5) / 5})`; c.fillRect(x, 0, 2, H); }
      c.fillStyle = '#c4b49a';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(i * 32 + 10, j * 32 + 10, 13, 13);
    }, { repeat: [1.5, 5] });
    // light through the frosting: the ground glows a little (emissive through the same map), as backlit frosted glass does
    OWN.frost = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.42, roughness: 0.5, side: THREE.DoubleSide });
  }
  const lw = w / leaves;
  for (let i = 0; i < leaves; i++) {
    const leaf = doorLeaf(M, lw, h, style === 'clear' || style === 'strip' ? M.glass : OWN.frost, style === 'panel', FR, style === 'strip');
    const side = leaves === 2 ? (i === 0 ? -1 : 1) : (hinge === 'right' ? 1 : -1);
    const hg = new THREE.Group();
    hg.position.set(-w / 2 + lw * i + (side < 0 ? 0 : lw), 0, 0);   // pivot on the hinge edge
    leaf.position.x = side < 0 ? lw / 2 : -lw / 2;
    if (leaves === 2 && i === 1) leaf.scale.x = -1;
    hg.add(leaf);
    hg.userData.interact = { kind: 'hinge', axis: 'y', to: side * swing * THREE.MathUtils.degToRad(openTo), label: { es: 'Puerta', ca: 'Porta', en: 'Door' } };
    g.add(hg);
  }
  // white lining and panel through the wall's thickness, flush with both faces
  const W2 = w / 2 + lining, H2 = h + panel, cT = casingTop || casing;
  if (lining > 0) for (const s of [-1, 1]) bx(stat, M.wall, [s < 0 ? -W2 : w / 2, 0, -wallT / 2], [s < 0 ? -w / 2 : W2, H2, wallT / 2]);
  if (panel > 0) bx(stat, M.wall, [-w / 2, h, -wallT / 2], [w / 2, H2, wallT / 2]);
  // casing on both faces
  for (const s of [-1, 1]) {
    const z0 = s * (wallT / 2), z1 = s * (wallT / 2 + 0.02);
    bx(stat, FR, [-W2 - casing, 0, Math.min(z0, z1)], [-W2, H2 + cT, Math.max(z0, z1)]);
    bx(stat, FR, [W2, 0, Math.min(z0, z1)], [W2 + casing, H2 + cT, Math.max(z0, z1)]);
    bx(stat, FR, [-W2, H2, Math.min(z0, z1)], [W2, H2 + cT, Math.max(z0, z1)]);
  }
  compact(stat);
  return g;
}

/** The service corridor behind the bar's door (bar-1: daylight and a white stair rail through the door's light).
 *  A bright end panel and a painted balustrade; the room's own walls close the rest. */
export function barCorridor(M) {
  const g = new THREE.Group();
  const day = new THREE.MeshStandardMaterial({ color: '#fff8ec', emissive: '#fff2dc', emissiveIntensity: 1.1, roughness: 0.9 });
  mesh(g, put(new THREE.PlaneGeometry(1.05, 2.3), [0, 1.15, 0.88]), day, false);
  const rail = [];
  rail.push(put(rbg(1.0, 0.05, 0.06, 0.01), [0, 0.95, 0.72]));
  rail.push(put(rbg(0.06, 0.95, 0.06, 0.01), [-0.48, 0.475, 0.72]));
  for (let x = -0.4; x <= 0.45; x += 0.085) rail.push(put(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 8), [x, 0.45, 0.72]));
  mesh(g, merge(rail), M.potWhite);
  return compact(g);
}

// ---------- bar ----------
/**
 * One board of the bar front (round 8): rbg's cross-section (rounded vertical edges, four steps a quarter at the front,
 * two at the back against the backing) run straight up, with flat caps. rbg also rounded the top and bottom ends, which
 * stand under the band and on the plinth where no view sees them: 300 triangles a board, now 60. Centred like rbg.
 */
function boardGeo(w, h, t, r) {
  const loop = [];   // [x, z, nx, nz] round the section, counter-clockwise seen from above
  const corner = (cx, cz, a0, steps) => { for (let k = 0; k <= steps; k++) { const a = a0 + (k / steps) * (Math.PI / 2), nx = Math.cos(a), nz = Math.sin(a); loop.push([cx + nx * r, cz + nz * r, nx, nz]); } };
  const hx = w / 2 - r, hz = t / 2 - r;
  corner(hx, hz, 0, 4); corner(-hx, hz, Math.PI / 2, 4); corner(-hx, -hz, Math.PI, 2); corner(hx, -hz, -Math.PI / 2, 2);
  const pos = [], nor = [], uv = [], idx = [], n = loop.length;
  for (const y of [-h / 2, h / 2]) for (const [x, z, nx, nz] of loop) { pos.push(x, y, z); nor.push(nx, 0, nz); uv.push(0, 0); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, n + j, j, i, n + i, n + j); }
  for (const [y, ny] of [[-h / 2, -1], [h / 2, 1]]) {   // caps: a fan of their own (flat normals)
    const b = pos.length / 3;
    for (const [x, z] of loop) { pos.push(x, y, z); nor.push(0, ny, 0); uv.push(0, 0); }
    for (let i = 1; i < n - 1; i++) idx.push(...(ny > 0 ? [b, b + i + 1, b + i] : [b, b + i, b + i + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Ellipse-arc band (thin wall) from angle a0 to a1 (0 = +z), radii rx, rz, height y0..y1. */
function arcBand(rx, rz, cz, a0, a1, y0, y1, { seg = 240, flute = 0, flutes = 0, lean = 0 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, seg, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  const L = Math.abs(a1 - a0) * (rx + rz) / 2;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const a = a0 + (a1 - a0) * u;
    // staves: rounded boards with a narrow dark groove between them
    const ph = (u * flutes) % 1;
    const fl = flutes ? flute * Math.sqrt(Math.max(0, Math.sin(ph * Math.PI))) : 0;
    const out = fl + lean * (1 - v);
    const sx = Math.sin(a), czz = Math.cos(a);
    p.setXYZ(i, sx * (rx + out), y0 + (y1 - y0) * v, cz + czz * (rz + out));
    uv.setXY(i, u * L, v * (y1 - y0));
  }
  g.computeVertexNormals();
  return g;
}

/** Ring-sector slab between two ellipses (counter top / soffit). */
function arcSlab(rx, rz, cz, inset, a0, a1, y, t, bevel = 0.008) {
  const s = new THREE.Shape(), n = 64;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; s.lineTo(Math.sin(a) * rx, -(cz + Math.cos(a) * rz)); }
  for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; s.lineTo(Math.sin(a) * (rx - inset), -(cz + Math.cos(a) * (rz - inset))); }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}

/**
 * A profile swept along a half-ellipse. Each profile point is [rx, rz, y]: the ellipse it lies on (centre z = cz)
 * and its height, so one sweep can join two different ellipses (the canopy's ring between its fascia and its drum).
 * `a1` may be a function of a point's rx giving its end angle, so every layer of a piece stops at the same wall.
 */
function ellSweep(pts, cz, a0, a1, seg = 160) {
  const n = pts.length, pos = [], uv = [], idx = [];
  const vlen = [0];
  for (let j = 1; j < n; j++) vlen.push(vlen[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][2] - pts[j - 1][2]) + Math.abs(pts[j][1] - pts[j - 1][1]) * 0.3);
  for (let i = 0; i <= seg; i++) {
    for (let j = 0; j < n; j++) {
      const [rx, rz, y] = pts[j];
      const e = typeof a1 === 'function' ? a1(rx) : a1, a = a0 + ((e - a0) * i) / seg;
      pos.push(Math.sin(a) * rx, y, cz + Math.cos(a) * rz);
      uv.push(((a - a0) * (rx + rz)) / 2, vlen[j]);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) {
    const p = i * n + j, q = p + n;
    idx.push(p, q, p + 1, q, q + 1, p + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/**
 * The espresso machine on the back bar (bar-1, bar-2): a two-group machine with a stainless body, a glossy black
 * swept side panel at each end, a raised brow over the group heads with two blue-lit key pads, two group heads with
 * portafilters and black handles, steam wands, a stainless drip tray with its grate and a wood-faced front, and a
 * cup-warmer tray on top behind a chrome rail. Origin at the middle of its foot on the work top, back at z = 0,
 * front +z. Merged by material.
 */
function espresso(M, { w = 0.74 } = {}) {
  const g = new THREE.Group();
  const steel = [], black = [], dark = [], wood = [], blue = [];
  const hw = w / 2, side = 0.055, iw = w - 2 * side;
  // drip tray: stainless pan, dark grate on top, a wood-faced front (bar-2)
  steel.push(put(rbg(iw, 0.055, 0.36, 0.012), [0, 0.0275, 0.2]));
  dark.push(put(rbg(iw - 0.03, 0.006, 0.3, 0.002), [0, 0.057, 0.22]));
  wood.push(put(rbg(iw + 0.01, 0.05, 0.012, 0.004), [0, 0.028, 0.383]));
  // body: the back block full height, the brow over the groups standing forward
  steel.push(put(rbg(iw - 0.004, 0.356, 0.2, 0.02), [0, 0.237, 0.1]));
  black.push(put(rbg(iw - 0.004, 0.12, 0.17, 0.025), [0, 0.355, 0.265]));   // the dark brow (bar-1)
  // key strip across the brow, a blue-lit pad over each group (bar-1, bar-2)
  dark.push(put(rbg(iw - 0.06, 0.045, 0.01, 0.004), [0, 0.372, 0.352]));
  for (const x of [-0.16, 0.16]) blue.push(put(new THREE.PlaneGeometry(0.11, 0.01), [x, 0.38, 0.3595]));
  // two group heads, each with its portafilter: chrome bell and basket, black handle sloping down and out
  for (const x of [-0.16, 0.16]) {
    steel.push(put(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 20), [x, 0.27, 0.27]));
    steel.push(put(new THREE.CylinderGeometry(0.042, 0.036, 0.035, 20), [x, 0.23, 0.27]));
    black.push(tube([[x, 0.225, 0.3], [x, 0.215, 0.36], [x, 0.2, 0.43]], 0.012, { seg: 8, radial: 8 }));
    black.push(put(new THREE.SphereGeometry(0.014, 10, 8), [x, 0.2, 0.43]));
  }
  // steam wands at each end of the brow
  for (const s of [-1, 1]) steel.push(tube([[s * (hw - side - 0.02), 0.32, 0.3], [s * (hw - side - 0.025), 0.25, 0.32], [s * (hw - side - 0.03), 0.12, 0.33]], 0.005, { seg: 10, radial: 6 }));
  // glossy black swept side panels (bar-2): full height at the back, the front swooping in under the brow and out
  // again over the drip tray
  const prof = new THREE.Shape();
  prof.moveTo(0.0, 0.0); prof.lineTo(0.0, 0.43);
  prof.quadraticCurveTo(0.0, 0.46, 0.04, 0.46); prof.lineTo(0.3, 0.46);
  prof.quadraticCurveTo(0.37, 0.45, 0.36, 0.38);
  prof.quadraticCurveTo(0.24, 0.28, 0.27, 0.14);
  prof.quadraticCurveTo(0.29, 0.06, 0.4, 0.03); prof.lineTo(0.4, 0.0); prof.lineTo(0.0, 0.0);
  for (const s of [-1, 1]) {
    const sp = new THREE.ExtrudeGeometry(prof, { depth: side - 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
    // shape x -> machine z, shape y -> up, extrusion -> across
    sp.rotateY(-Math.PI / 2);
    sp.translate(s < 0 ? -hw + side - 0.006 : hw - 0.006, 0, 0);
    black.push(sp);
  }
  // cup tray on top and its chrome rail
  dark.push(put(rbg(iw - 0.02, 0.012, 0.3, 0.004), [0, 0.4235, 0.17]));
  const rail = [];
  for (const z of [0.03, 0.335]) rail.push(put(new THREE.CylinderGeometry(0.005, 0.005, iw - 0.02, 8), [0, 0.475, z], [0, 0, Math.PI / 2]));
  for (const x of [-(iw / 2 - 0.01), iw / 2 - 0.01]) rail.push(put(new THREE.CylinderGeometry(0.005, 0.005, 0.305, 8), [x, 0.475, 0.1825], [Math.PI / 2, 0, 0]));
  for (const x of [-(iw / 2 - 0.01), iw / 2 - 0.01]) for (const z of [0.03, 0.335]) rail.push(put(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 8), [x, 0.45, z]));
  steel.push(...rail);
  mesh(g, merge(steel), M.chrome);
  mesh(g, merge(black), M.blackGloss);
  mesh(g, merge(dark), M.ironBlack, false);
  mesh(g, merge(wood), M.barWoodH, false);
  mesh(g, merge(blue), new THREE.MeshBasicMaterial({ color: '#7fb4ff' }), false);
  return g;
}

/**
 * The El Motel bar (bar-1, bar-2): wide elliptical counter with a front of
 * rounded teak staves on an angled black plinth, polished bullnose top;
 * vertical teak panelling behind; back bar with two warm-lit banks of bottle
 * shelves, copper hood over the espresso machine, cups and plates, silver
 * cone lamp on a brass box; a curved teak fascia with a white pleated band
 * above the counter. Wall-mounted: back wall at z = 0.
 */
export function barCounter(M, { w = 4.0, rx = 2.0, rz = 0.93, cz = 0.3, ceil = 2.8 } = {}) {
  const g = new THREE.Group();
  const a0 = -Math.PI / 2, a1 = Math.PI / 2;
  // 19 Nov 2026 (owner: "the bartender's place has no space to be in, and to enter it from the right"): the counter
  // stood 0.26 m in front of the back bar with both ends closed against it. cz now sets how far it stands out (0.9:
  // an aisle of ~0.85 behind it); what stands on the counter moves with it (dz). The left end is closed by a return
  // to the back bar; the right end stays open: the way in, from the teak recess right of the alcove.
  const dz = cz - 0.3;
  if (dz > 0.2) {
    bx(g, M.barWoodV, [-rx + 0.02, 0, 0.47], [-rx + 0.42, 1.02, cz + 0.02]);
    bx(g, M.barTop, [-rx - 0.08, 1.02, 0.45], [-rx + 0.5, 1.056, cz + 0.03]);
  }
  // panelled back wall: wide vertical boards with fine grooves
  bx(g, M.barWoodV, [-w / 2, 0, 0], [w / 2, ceil, 0.03]);
  for (let x = -w / 2 + 0.45; x < w / 2; x += 0.45) bx(g, M.barGroove, [x - 0.004, 0, 0.03], [x + 0.004, ceil, 0.033], false);
  bx(g, M.darkWood, [-w / 2, 0, 0.03], [w / 2, 0.1, 0.045], false);    // skirting
  // counter (round 7, bar-1 read row by row down its centre through the bar view's camera, ~280 px/m at the front):
  // a thin dark polished top (y ~1.02..1.07), a band of horizontal-grain teak (0.87..1.02) with a bead under it, the
  // slatted front (0.24..0.87), then a black studded plinth: a recessed band leaning back and a deep rounded step.
  // The front was one fluted surface (it read flat); bar-1 shows SEPARATE boards in a wide / narrow rhythm: a wide
  // slightly convex board (~0.10) standing proud, then a narrow one (~0.045) set back, each with a dark shadow gap,
  // about 0.15 m a pair (30 px a pair at the front in bar-1). Widths read off bar-1 at ~280 px/m; the depths (board
  // 0.026, narrow one 0.012 further back) are GUESSES: the photo is front-on and only shows their shadow.
  const ell = (a, d = 0) => {   // point on the ellipse at angle a, pushed d along its outward normal; and that normal's yaw
    const sx = Math.sin(a), cs = Math.cos(a), tx = cs * rx, tz = -sx * rz, l = Math.hypot(tx, tz);
    const nx = -tz / l, nz = tx / l;   // outward normal (tangent turned to the outside)
    return [sx * rx + nx * d, cz + cs * rz + nz * d, Math.atan2(-tz, tx)];
  };
  const NA = 720, arc = [0];   // arc length along the ellipse, to space the boards evenly
  for (let i = 1; i <= NA; i++) { const p = ell(a0 + ((a1 - a0) * (i - 1)) / NA), q = ell(a0 + ((a1 - a0) * i) / NA); arc.push(arc[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const angAt = (s) => { let i = 1; while (i < NA && arc[i] < s) i++; const f = (s - arc[i - 1]) / (arc[i] - arc[i - 1] || 1); return a0 + ((a1 - a0) * (i - 1 + f)) / NA; };
  const SY0 = 0.24, SY1 = 0.87, SH = SY1 - SY0, PITCH = 0.15;
  const nPair = Math.round(arc[NA] / PITCH), pitch = arc[NA] / nPair;
  const Rs = rng(77), slats = [];
  const board = (s, w, t, d) => {   // one rounded board centred at arc length s, its back d off the ellipse
    const a = angAt(s), [x, z, ry] = ell(a, d + t / 2);
    const geo = boardGeo(w, SH, t, Math.min(0.012, t * 0.45));
    // UVs in metres (vertical grain like the old staves), each board its own patch of the scan: its own tone and figure
    const p = geo.attributes.position, uv = geo.attributes.uv, ou = Rs() * 3, ov = Rs() * 3;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + p.getZ(i) + ou, p.getY(i) + ov);
    slats.push(put(geo, [x, (SY0 + SY1) / 2, z], [0, ry, 0]));
  };
  for (let k = 0; k < nPair; k++) {
    const s0 = k * pitch;
    board(s0 + 0.004 + 0.049, 0.098, 0.026, 0.0);              // wide board, proud
    board(s0 + 0.106 + 0.0225, 0.045, 0.016, -0.002);          // narrow board, set back (its face 0.012 behind)
  }
  mesh(g, merge(slats), M.barStave);
  // the dark backing seen in the gaps between the boards
  mesh(g, arcBand(rx - 0.004, rz - 0.004, cz, a0, a1, SY0, SY1, { seg: 240 }), M.barGroove, false);
  // band under the top, standing just proud of the boards, with a rounded bead along its foot (bar-1: the thin dark
  // line between the band and the slats)
  mesh(g, arcBand(rx + 0.032, rz + 0.032, cz, a0, a1, SY1, 1.02, { seg: 200 }), M.barWoodH);
  const bead = [];
  for (let k = 0; k <= 6; k++) { const t = (k / 6) * Math.PI; bead.push([rx + 0.032 + 0.011 * Math.sin(t), rz + 0.032 + 0.011 * Math.sin(t), SY1 + 0.011 - 0.011 * Math.cos(t)]); }
  mesh(g, ellSweep(bead, cz, a0, a1, 200), M.barWoodDeep, false);
  // plinth (bar-1 zoom): matt black covered in small round studs like fish scales, a band leaning back under the
  // boards (0.12..0.24) and a deep step with a rounded nose standing ~0.2 m out (0..0.12). It was a smooth 0.14 band
  // and a 7 cm lip; the step's height is read off bar-1 at its front (~0.12, rows 745-790)
  const stud = studMat();
  mesh(g, arcBand(rx - 0.03, rz - 0.03, cz, a0, a1, 0.1, SY0, { seg: 200, lean: 0.05 }), stud);
  mesh(g, arcSlab(rx + 0.08, rz + 0.2, cz, 0.3, a0, a1, 0.014, 0.092, 0.014), stud);   // ~0.2 out at the front, hugging the ends (bar-1: the step ends ~0.08 past the counter's ends)
  // the polished top: a thin dark slab with a rounded edge (bar-1: only ~3 cm of dark edge shows; it was 0.1)
  mesh(g, arcSlab(rx + 0.1, rz + 0.1, cz, 0.6, a0, a1, 1.032, 0.024, 0.012), M.barTop);
  mesh(g, arcSlab(rx - 0.02, rz - 0.02, cz, 0.42, a0, a1, 0.86, 0.02), M.darkWood);
  mesh(g, arcBand(rx - 0.45, rz - 0.45, cz, a0, a1, 0, 1.0, { seg: 80 }), M.darkWood2s);
  // back bar: cabinets and a dark top (bar-1: the work top stands at 1.05, close behind the counter)
  bx(g, M.barWoodV, [-w / 2 + 0.1, 0, 0.03], [w / 2 - 0.1, 1.05, 0.45]);
  for (let x = -w / 2 + 0.1 + 0.55; x < w / 2 - 0.2; x += 0.55) bx(g, M.barGroove, [x - 0.004, 0.08, 0.45], [x + 0.004, 0.98, 0.453], false);
  bx(g, M.barTop, [-w / 2 + 0.08, 1.05, 0.03], [w / 2 - 0.08, 1.08, 0.47]);
  // shelf banks: left (three shelves) and right (two), packed with mixed bottles,
  // each shelf lit from a warm strip under the one above (bar-2)
  const R = rng(21);
  // bar-1 / bar-2 (round 5): mostly clear spirits glowing in the shelf light, amber whisky and rum, some green gin and
  // dark bottles; no red bottles (the red ones read as a sweet shop). Labels mostly cream, white, black and gold
  const bpal = ['#b06820', '#c8862c', '#8a5a18', '#3a6a28', '#2a4a1e', '#d8d8ce', '#e8e4d8', '#f0ece2', '#e4e8e0', '#3a2010', '#201810', '#caa040', '#d8b47a', '#a0602a'];
  const shapes = [
    V2([[0, 0], [0.032, 0], [0.034, 0.01], [0.034, 0.2], [0.014, 0.26], [0.012, 0.31], [0.013, 0.32], [0, 0.32]]),   // spirits
    V2([[0, 0], [0.04, 0], [0.042, 0.01], [0.042, 0.14], [0.03, 0.17], [0.014, 0.19], [0.014, 0.24], [0, 0.24]]),     // squat (gin, vermouth)
    V2([[0, 0], [0.036, 0], [0.037, 0.2], [0.03, 0.24], [0.013, 0.28], [0.012, 0.34], [0, 0.34]]),                     // wine / tall
    V2([[0, 0], [0.045, 0], [0.046, 0.005], [0.046, 0.16], [0.02, 0.18], [0.02, 0.21], [0, 0.21]]),                   // square-shouldered
    V2([[0, 0], [0.038, 0], [0.039, 0.02], [0.039, 0.22], [0.034, 0.27], [0.016, 0.31], [0.012, 0.36], [0.013, 0.38], [0, 0.38]]),  // burgundy wine
    V2([[0, 0], [0.028, 0], [0.029, 0.01], [0.029, 0.15], [0.024, 0.19], [0.012, 0.22], [0.011, 0.26], [0, 0.26]]),   // slim liqueur
    V2([[0, 0], [0.05, 0], [0.052, 0.02], [0.05, 0.1], [0.036, 0.15], [0.016, 0.17], [0.016, 0.2], [0, 0.2]]),        // round decanter
  ];
  // lite (phones, and the bar seen from BAR_FAR or more: the dollhouse): no base (it stands on the shelf; near, its edge
  // shows through the glass) and 8 sides
  const BAR_FAR = 7;
  const bottleGeo = (lite) => shapes.map((pts) => new THREE.LatheGeometry(lite ? pts.slice(1) : pts, lite ? 8 : 10));
  const bottles = shapes.map(() => []), cols = shapes.map(() => []), labels = shapes.map(() => []), lcols = shapes.map(() => []);
  const lpal = ['#f0e8d0', '#1a1a1a', '#c8a040', '#f8f8f4', '#f4efe2', '#d8c08a', '#2a2a2a', '#8a2a24'];
  const addBottle = (x, y, z) => { const k = Math.floor(R() * shapes.length), sc = 0.8 + R() * 0.4, ry = R() * 6; bottles[k].push(mat4(x, y, z, ry, sc)); cols[k].push(new THREE.Color(bpal[Math.floor(R() * bpal.length)])); if (R() < 0.7) { labels[k].push(mat4(x, y, z, ry, sc)); lcols[k].push(new THREE.Color(lpal[Math.floor(R() * lpal.length)])); } };
  const bank = (x0, x1, ys, topY) => {
    bx(g, M.niche, [x0, ys[0] - 0.02, 0.031], [x1, topY, 0.035], false);
    bx(g, M.barWoodV, [x0 - 0.05, ys[0] - 0.03, 0.03], [x0, topY + 0.04, 0.32]);
    bx(g, M.barWoodV, [x1, ys[0] - 0.03, 0.03], [x1 + 0.05, topY + 0.04, 0.32]);
    ys.forEach((y, i) => {
      bx(g, M.barWoodH, [x0, y - 0.02, 0.035], [x1, y, 0.3], false);
      const ceilY = i + 1 < ys.length ? ys[i + 1] - 0.02 : topY;
      bx(g, M.shelfGlow, [x0 + 0.02, ceilY - 0.008, 0.2], [x1 - 0.02, ceilY, 0.26], false);
      for (let x = x0 + 0.04; x < x1 - 0.03; x += 0.036 + R() * 0.022) { addBottle(x, y, 0.08 + R() * 0.06); if (R() < 0.85) addBottle(x + 0.02, y, 0.17 + R() * 0.04); if (R() < 0.6) addBottle(x + 0.01, y, 0.25 + R() * 0.03); }
    });
  };
  // bar-1 back-projected: left bank 1.3 wide with three lit rows, right bank 0.54 with two
  bank(-1.21, 0.09, [1.11, 1.38, 1.65], 1.93);
  bank(0.92, 1.46, [1.38, 1.65], 1.93);
  for (let x = -1.15; x < -0.55; x += 0.055) addBottle(x, 1.08, 0.26 + R() * 0.1);
  const putBottles = (parent, lite) => bottleGeo(lite).forEach((geo, k) => instanced(parent, geo, M.bottleGlass, bottles[k], { colors: cols[k], cast: false }));
  if (LITE) putBottles(g, true);
  else { const lod = new THREE.LOD(), near = new THREE.Group(), far = new THREE.Group(); putBottles(near, false); putBottles(far, true); lod.addLevel(near, 0); lod.addLevel(far, BAR_FAR); g.add(lod); }
  const lab = [[0.07, 0.07, 0.034], [0.05, 0.06, 0.042], [0.08, 0.08, 0.037], [0.05, 0.06, 0.046], [0.09, 0.09, 0.039], [0.06, 0.06, 0.029], [0.05, 0.05, 0.051]];
  shapes.forEach((geo, k) => { const [y0, h, r] = lab[k]; instanced(g, new THREE.CylinderGeometry(r + 0.0015, r + 0.0015, h, 10, 1, true).translate(0, y0 + h / 2, 0), M.bottleLabel, labels[k], { colors: lcols[k], cast: false }); });
  // tumblers on the work top and stemmed glasses on the right bank's bottom shelf
  const tum = [], stems = [];
  for (let x = -0.35; x > -0.75; x -= 0.07) tum.push(mat4(x, 1.08, 0.2 + R() * 0.08));
  for (let x = 0.95; x < 1.45; x += 0.07) stems.push(mat4(x, 1.38, 0.12 + R() * 0.08));
  instanced(g, new THREE.CylinderGeometry(0.032, 0.026, 0.09, 12, 1, true).translate(0, 0.045, 0), M.crystal, tum, { cast: false });
  instanced(g, new THREE.LatheGeometry(V2([[0, 0], [0.03, 0], [0.004, 0.004], [0.004, 0.07], [0.03, 0.1], [0.034, 0.15], [0.028, 0.17]]), 10), M.crystal, stems, { cast: false });
  // lintel band above the shelves, under the canopy's drum (bar-1: the strip of panelling under the drum's band)
  bx(g, M.barWoodH, [-1.95, 1.91, 0.03], [1.95, 1.975, 0.3]);
  // hood between the banks: copper-brown, sloped front, riveted rim (bar-1, bar-2), espresso machine below
  const hood = new THREE.CylinderGeometry(0.42, 0.56, 0.29, 4, 1, true);
  hood.rotateY(Math.PI / 4); hood.scale(1, 1, 0.62);
  mesh(g, put(hood, [0.53, 1.745, 0.26]), M.copper);
  bx(g, M.copper, [0.05, 1.86, 0.03], [1.01, 1.9, 0.42], false);
  bx(g, M.copper, [0.03, 1.585, 0.05], [1.03, 1.615, 0.44], false);   // riveted bottom rim
  const riv = [];
  for (let x = 0.07; x < 1.0; x += 0.06) riv.push(put(new THREE.SphereGeometry(0.006, 6, 4), [x, 1.6, 0.445]));
  mesh(g, merge(riv), M.copper, false);
  // round 6: the plain chrome box is now the two-group machine of bar-2 (espresso())
  // the recess behind the machine, under the hood, is a dark hammered brown, not lit teak (bar-2; bar-1 reads L 36 there)
  bx(g, M.walnutDark, [0.14, 1.08, 0.031], [0.87, 1.58, 0.037], false);
  // bar-1: the machine reads ~145 x 72 px at ~5 m, so 0.62 wide and 0.33 high (built at 0.74 x 0.46, scaled)
  const em = espresso(M, { w: 0.74 });
  em.position.set(0.53, 1.08, 0.05); em.scale.set(0.84, 0.72, 0.9); g.add(em);
  // two coffee grinders right of the machine, black with a blue light, a smoked hopper on top (bar-1)
  const gr = { black: [], hop: [], steel: [], blue: [] };
  for (const x of [0.86, 1.04]) {
    gr.black.push(put(rbg(0.11, 0.2, 0.14, 0.02), [x, 1.18, 0.38]));
    gr.black.push(put(new THREE.CylinderGeometry(0.035, 0.05, 0.03, 16), [x, 1.095, 0.38]));
    gr.hop.push(put(new THREE.CylinderGeometry(0.055, 0.035, 0.1, 16), [x, 1.33, 0.38]));
    gr.steel.push(put(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), [x, 1.13, 0.46], [Math.PI / 2, 0, 0]));
    gr.blue.push(put(new THREE.PlaneGeometry(0.04, 0.012), [x, 1.24, 0.453]));
  }
  mesh(g, merge(gr.black), M.blackGloss);
  mesh(g, merge(gr.hop), M.ironBlack);
  mesh(g, merge(gr.steel), M.chrome, false);
  mesh(g, merge(gr.blue), new THREE.MeshBasicMaterial({ color: '#7fb4ff' }), false);
  // cups stacked two high on the machine's cup tray, saucers beside it (bar-1, bar-2)
  const cups = [];
  for (let i = 0; i < 20; i++) cups.push(mat4(0.36 + (i % 5) * 0.085, 1.389 + Math.floor(i / 10) * 0.05, 0.13 + (Math.floor(i / 5) % 2) * 0.13));
  instanced(g, new THREE.CylinderGeometry(0.035, 0.028, 0.06, 12).translate(0, 0.03, 0), M.china, cups, { cast: false });
  for (const [x, n] of [[0.02, 8], [0.16, 6]]) mesh(g, put(new THREE.CylinderGeometry(0.1, 0.09, n * 0.012, 24), [x, 1.08 + n * 0.006, 0.28]), M.china);
  // chrome beer tower with a star on top, on the counter (bar-1)
  mesh(g, put(new THREE.CylinderGeometry(0.022, 0.028, 0.4, 12), [0.52, 1.26, 0.8 + dz]), M.chrome);
  mesh(g, put(rbg(0.05, 0.05, 0.1, 0.01), [0.52, 1.44, 0.8 + dz]), M.chrome);
  const star = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    star.push(put(new THREE.ConeGeometry(0.016, 0.075, 4), [0.52 + Math.sin(a) * 0.035, 1.5 + Math.cos(a) * 0.035, 0.8 + dz], [0, 0, -a]));
  }
  mesh(g, merge(star), M.chrome, false);
  // tall cocktail glass with limes at the counter's right end (bar-1)
  mesh(g, put(new THREE.LatheGeometry(V2([[0, 0], [0.035, 0], [0.005, 0.005], [0.005, 0.16], [0.05, 0.24], [0.055, 0.3], [0.05, 0.32]]), 12), [1.36, 1.06, 0.8 + dz]), M.crystal, false).userData.noOcclude = true;
  const limes = [];
  for (let i = 0; i < 3; i++) limes.push(put(new THREE.SphereGeometry(0.022, 10, 8), [1.34 + i * 0.025, 1.38 + (i % 2) * 0.02, 0.8 + dz + (i % 2) * 0.02]));
  mesh(g, merge(limes), M.boxwood, false);
  // bar-2: stepped tea-box display left of the espresso machine, two silver cloche domes and a
  // stirrer cup on the back counter (all instanced / merged)
  const teaM = [], teaC = [];
  const teaPal = ['#b23a6a', '#3a7a3a', '#2f5a8a', '#d8b420', '#c8553d', '#7a4a9a'];
  for (let s = 0; s < 3; s++) {
    bx(g, M.barWoodH, [-0.62, 1.08 + s * 0.05, 0.18 - s * 0.05], [-0.24, 1.08 + s * 0.05 + 0.02, 0.28 - s * 0.05], false);
    for (let i = 0; i < 4; i++) { teaM.push(mat4(-0.57 + i * 0.09, 1.08 + s * 0.05 + 0.05, 0.23 - s * 0.05)); teaC.push(new THREE.Color(teaPal[(s * 4 + i) % 6])); }
  }
  instanced(g, new THREE.BoxGeometry(0.05, 0.06, 0.02), M.china, teaM, { colors: teaC, cast: false });
  instanced(g, new THREE.SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.silver, [mat4(-0.12, 1.08, 0.26), mat4(-0.28, 1.08, 0.26)], { cast: false });
  mesh(g, put(new THREE.CylinderGeometry(0.03, 0.026, 0.09, 12, 1, true), [-0.85, 1.125, 0.22]), M.crystal, false).userData.noOcclude = true;
  const sticks = [];
  for (let i = 0; i < 8; i++) sticks.push(put(new THREE.CylinderGeometry(0.002, 0.002, 0.12, 4), [-0.85 + Math.sin(i) * 0.015, 1.18, 0.22 + Math.cos(i) * 0.015], [0.1 * Math.sin(i), 0, 0.1 * Math.cos(i)]));
  mesh(g, merge(sticks), M.ironBlack, false);
  // till screen on the right
  mesh(g, put(rbg(0.26, 0.18, 0.03, 0.006), [1.3, 1.2, 0.4], [-0.3, 0, 0]), M.ironBlack);
  // brass box with the pleated metallic table lamp, white panel behind (bar-1, bar-2)
  bx(g, M.bronze, [-1.85, 1.02, 0.08], [-1.29, 1.35, 0.42]);
  // 21 Nov 2026 (bar-1, bar-2): the box's whole front is polished brass (it reads as the bright gold block left of the
  // shelves in bar-1), with a darker recessed panel along its top; the model had a small 30 x 8 cm plaque on a khaki box
  OWN.brassFront ||= new THREE.MeshStandardMaterial({ color: '#d6a650', roughness: 0.3, metalness: 0.5 });   // the shared brass read khaki here
  bx(g, OWN.brassFront, [-1.835, 1.035, 0.42], [-1.305, 1.335, 0.428], false);
  bx(g, M.bronze, [-1.76, 1.25, 0.428], [-1.38, 1.315, 0.432], false);
  mesh(g, put(new THREE.CylinderGeometry(0.01, 0.014, 0.38, 10), [-1.57, 1.54, 0.25]), M.chrome);
  const shadeG = new THREE.CylinderGeometry(0.1, 0.19, 0.28, 96, 1, true);
  { const p = shadeG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x); const k = 1 + 0.05 * Math.sin(a * 24); p.setX(i, x * k); p.setZ(i, z * k); } shadeG.computeVertexNormals(); }
  mesh(g, put(shadeG, [-1.57, 1.79, 0.25]), M.silverShade).userData.noOcclude = true;
  const pic = artFrame(M, { w: 0.6, h: 0.6, kind: 'olives', frame: 'whiteFrame', mat: 0.02 });
  pic.position.set(-1.57, 1.65, 0.03); g.add(pic);
  // canopy over the counter (round 6, bar-1 read against the bar view's camera: the layers' heights in the photo
  // only fit a DRUM with a RING round it). An elliptical drum hangs from the ceiling: white pleated valance above,
  // a mahogany band below (y 1.99..2.18, front 0.25 off the back wall). Round it, a crescent ring: a thick glossy
  // mahogany fascia with a bullnose turning under (2.15..2.36, front 1.05 off the back wall, so 0.2 behind the
  // counter's front), its underside recessed above the fascia's lip and washed by a warm LED strip hidden behind
  // that lip: the bright white crescent between the fascia and the drum's band in bar-1. Ring and drum end at the
  // back wall on the left.
  // Round 7, the RIGHT end: bar-1's fascia keeps descending to the right and ends at column ~1150, top row ~218. Read
  // through the bar view's level camera that is NOT a lower fascia: the canopy is level (left end 2.18..2.39 at the
  // back wall, centre 2.15..2.36), its right part simply runs deeper, past the back wall's plane into the teak-lined
  // recess right of the alcove, and ends against that recess's side wall (world x 5.0, ~0.6 m behind the back wall:
  // top 2.36 at that depth lands on row 217, column 1152). The right half of the fascia therefore follows a larger
  // ellipse (rx 2.5, centre 0.6 behind the wall) that meets the left half tangentially at the front; the drum stays
  // on its own ellipse and now runs to the back wall's plane at its right end too. It used to stop against a teak
  // return wall at x 5.79, 0.68 off the back wall, which bar-1 does not show (see the room's P4 wall).
  // 21 Nov 2026: the canopy moves forward with the counter (dz). bar-1 shows the fascia's front just behind the
  // counter's front (0.15 m) with the lit cove and the drum's band behind it; after the counter stood out 0.6 m for the
  // bartender's aisle (19 Nov, owner) the ring hung 0.75 m behind the counter's front, over the aisle, and read narrower
  // than the counter. Ring and drum are now that much deeper (the drum's front 0.85 off the back wall, ASSUMED to keep
  // bar-1's fascia / cove / band rows from the bar view); the right half's spline takes the same push at its apex,
  // tapering to nothing where it turns into the recess (its end against the recess's side wall is unchanged).
  const sg = new THREE.Group(); sg.position.x = 0.15; g.add(sg);
  const ccz = 0.035;                                   // the panelling's face
  const D = { rx: 2.0, rz: 0.22 + Math.max(0, dz) }, F = { rx: 2.15, rz: 1.05 + Math.max(0, dz) };
  const xWall = 2.645 - sg.position.x - 0.005;         // the recess's side wall (world x 5.0 = local 2.65), 5 mm clear
  const fY0 = 2.15, fY1 = 2.36, uY = 2.18, dY0 = 1.99, br = 0.1;
  const A0 = -Math.PI / 2, A1 = Math.PI / 2;
  // The right half's plan (sg-local x, z), read off bar-1's fascia top edge taken level at 2.36 (columns 750..1150,
  // rows 141, 159, 177, 198, ~212 give z 0.92, 0.64, 0.31, -0.13, -0.6 at x 0.28, 0.72, 1.21, 1.81, 2.5) and eased
  // towards the left half's ellipse, which the fascia's apparent thickness there favours (55-60 px, as at the centre):
  // a GUESS between the two readings. (The left half fits its ellipse within 2 cm on the same reading.) It passes the
  // alcove's top right corner (x 1.85, z 0) 5 cm clear, then turns into the recess and ends against its side wall
  // 0.6 m behind the back wall's plane.
  const push = (x) => Math.max(0, dz) * Math.min(1, Math.max(0, (2.45 - x) / 1.45));   // full to x 1.0, none from 2.45
  const ctrl = [[-0.5, 0.97], [0, ccz + 1.05], [0.5, 0.97], [1.0, 0.72], [1.5, 0.42], [1.85, 0.22], [2.2, -0.08], [2.45, -0.45], [xWall, -0.6]].map(([x, z]) => [x, z + push(x)]);
  const spl = new THREE.SplineCurve(ctrl.map(([x, z]) => new THREE.Vector2(x, z)));
  const RP = [], RN = [];
  { // sample from the apex (x 0) to the end, by arc length
    const raw = spl.getSpacedPoints(800).filter((p) => p.x >= 0);
    raw[0].set(0, ccz + F.rz);
    const acc = [0];
    for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + raw[i].distanceTo(raw[i - 1]));
    const L = acc[acc.length - 1];
    for (let k = 0, j = 1; k <= 200; k++) {
      const s = (k / 200) * L; while (j < raw.length - 1 && acc[j] < s) j++;
      const f = Math.min(1, (s - acc[j - 1]) / (acc[j] - acc[j - 1] || 1)), p = raw[j - 1].clone().lerp(raw[j], f), t = raw[j].clone().sub(raw[j - 1]).normalize();
      RP.push(p); RN.push(new THREE.Vector2(-t.y, t.x));   // outward: the tangent turned to the outside
    }
    RN[0].set(0, 1);
  }
  const rAt = (a, d) => { const u = (a / (Math.PI / 2)) * 200, i = Math.min(199, Math.floor(u)), f = u - i;
    const p = RP[i].clone().lerp(RP[i + 1], f), n = RN[i].clone().lerp(RN[i + 1], f).normalize();
    return [Math.min(xWall, p.x + n.x * d), p.y + n.y * d]; };
  // a point on the fascia path, pushed d along its normal (left half: the F ellipse about ccz; right half: the spline)
  const fp = (d) => (a) => (a <= 0 ? [Math.sin(a) * (F.rx + d), ccz + Math.cos(a) * (F.rz + d)] : rAt(a, d));
  const dp = (dx, dz = dx) => (a) => [Math.sin(a) * (D.rx + dx), ccz + Math.cos(a) * (D.rz + dz)];
  // fascia profile, as offsets d from the fascia path: top, upright face, bullnose under, inner lip up to the soffit
  const off = (d, y) => [fp(d), y];
  const bull = [];
  for (let k = 0; k <= 6; k++) { const t = (k / 6) * Math.PI / 2; bull.push(off(-br + br * Math.cos(t), fY0 + br - br * Math.sin(t))); }
  const fasc = [off(-0.12, fY1), off(-0.01, fY1), off(0, fY1 - 0.01), ...bull, off(-0.13, fY0), off(-0.13, uY)];
  mesh(sg, pathSweep(fasc, A0, A1, 240), M.mahogany);
  // the ring's top (hidden from the floor, seen in the dollhouse) and its recessed, lit underside
  mesh(sg, pathSweep([[dp(0), fY1], off(-0.12, fY1)], A0, A1, 160), M.mahogany, false);
  mesh(sg, pathSweep([off(-0.13, uY), [dp(0.003), uY]], A0, A1, 160), M.cove, false);
  // the ring's right end, between the drum's end and the fascia's, closed (it faces the bar view)
  {
    const [x0, z0] = dp(0)(A1), [x1, z1] = fp(-0.13)(A1);
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute([x0, uY, z0, x1, uY, z1, x1, fY1, z1, x0, uY, z0, x1, fY1, z1, x0, fY1, z0], 3));
    cap.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.7, 0, 0.7, 0.18, 0, 0, 0.7, 0.18, 0, 0.18], 2));
    cap.computeVertexNormals();
    mesh(sg, cap, M.mahogany, false);
  }
  // the LED strip behind the lip, facing in and up
  mesh(sg, pathSweep([off(-0.124, fY0 + 0.004), off(-0.124, fY0 + 0.022)], A0, A1, 160), M.shelfGlow, false);
  // the drum: mahogany band under the ring, closed underneath, pleated valance above it to the ceiling
  mesh(sg, pathSweep([[dp(0), uY], [dp(0), dY0 + 0.015], [dp(-0.015), dY0]], A0, A1, 160), M.mahogany);
  const bot = new THREE.Shape(), bR = [D.rx - 0.015, D.rz - 0.015];
  for (let i = 0; i <= 64; i++) { const a = A0 + ((A1 - A0) * i) / 64; bot[i ? 'lineTo' : 'moveTo'](Math.sin(a) * bR[0], ccz + Math.cos(a) * bR[1]); }
  mesh(sg, new THREE.ShapeGeometry(bot, 1).rotateX(Math.PI / 2).translate(0, dY0, 0), M.mahogany, false);
  mesh(sg, arcBand(D.rx, D.rz, ccz, A0, A1, fY1, ceil - 0.002, { flutes: 120, flute: 0.03, seg: 1440 }), M.pleat);
  return compact(g);
}

/**
 * A profile swept along a path: each profile point is [f, y] where f(a) gives the point's plan position [x, z] at the
 * sweep parameter a (a0..a1), so the points of one profile may follow different curves (the canopy's fascia, whose
 * right half follows a larger ellipse than its left, and the drum it joins).
 */
function pathSweep(pts, a0, a1, seg = 160) {
  const n = pts.length, pos = [], uv = [], idx = [];
  const u = [0];
  for (let i = 1; i <= seg; i++) {
    const p = pts[0][0](a0 + ((a1 - a0) * (i - 1)) / seg), q = pts[0][0](a0 + ((a1 - a0) * i) / seg);
    u.push(u[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    let v = 0, prev = null;
    for (let j = 0; j < n; j++) {
      const [x, z] = pts[j][0](a), y = pts[j][1];
      if (prev) v += Math.hypot(x - prev[0], z - prev[1]) + Math.abs(y - prev[2]) * 0.3;
      pos.push(x, y, z); uv.push(u[i], v); prev = [x, z, y];
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) {
    const p = i * n + j, q = p + n;
    idx.push(p, q, p + 1, q, q + 1, p + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
