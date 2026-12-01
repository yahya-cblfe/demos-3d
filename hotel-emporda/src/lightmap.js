// Baked lighting ("lightmaps").
//
// The realistic light (sun and sky through the terrace door, the room lamps,
// light bouncing between walls, soft contact shadows) is computed once, offline,
// in Blender (tools/bake.py) and stored in one atlas image per lighting state.
// The viewer only reads it back, so it costs almost nothing at run time.
//
// For that, every surface needs its own place in the atlas: a second UV set
// (`uv1`). It is generated here, deterministically, every time the room loads,
// so the same layout is used for exporting to Blender and for display:
//   - each mesh's triangles are grouped by the axis they face (±x, ±y, ±z)
//     and projected flat: one "chart" per group, sized in real metres;
//   - charts are packed into the atlas on shelves, at `density` texels/metre.
import * as THREE from 'three';
// GLTFExporter (80 kB) is imported by exportForBake when a bake export asks for it, not with the viewer.

/** Meshes that take part in the bake (opaque lit surfaces under `root`). */
export function bakeableMeshes(root, exclude = new Set()) {
  const list = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || exclude.has(o)) return;
    const m = o.material;
    if (Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent) return;
    list.push(o);
  });
  return list;
}

/**
 * Adds `uv1` (lightmap UVs) to every mesh in `meshes` (geometry is made
 * non-indexed and unique per mesh). Returns { size, density, charts, triangles }.
 */
export function generateLightmapUVs(meshes, { size = 2048, density = 110, pad = 3 } = {}) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  const charts = [];
  let triangles = 0;
  for (const mesh of meshes) {
    const src = mesh.geometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    mesh.geometry = g;
    const pos = g.attributes.position, count = pos.count;
    triangles += count / 3;
    const world = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      world[i * 3] = a.x; world[i * 3 + 1] = a.y; world[i * 3 + 2] = a.z;
    }
    const uv1 = new Float32Array(count * 2);
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    const groups = new Map();
    for (let t = 0; t < count / 3; t++) {
      a.fromArray(world, t * 9); b.fromArray(world, t * 9 + 3); c.fromArray(world, t * 9 + 6);
      n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      const axis = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
      const key = axis * 2 + (n.getComponent(axis) >= 0 ? 1 : 0);
      if (!groups.has(key)) groups.set(key, { axis, tris: [] });
      groups.get(key).tris.push(t);
    }
    for (const [, grp] of [...groups.entries()].sort((p, q) => p[0] - q[0])) {
      // flat projection in metres: x-facing -> (z, y), y-facing -> (x, z), z-facing -> (x, y)
      const [iu, iv] = grp.axis === 0 ? [2, 1] : grp.axis === 1 ? [0, 2] : [0, 1];
      let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity, d0 = Infinity;
      for (const t of grp.tris) for (let k = 0; k < 3; k++) {
        const o = (t * 3 + k) * 3, u = world[o + iu], v = world[o + iv], d = world[o + grp.axis];
        if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; if (d < d0) d0 = d;
      }
      charts.push({ uv1, world, tris: grp.tris, iu, iv, u0, v0, d0, mw: u1 - u0, mh: v1 - v0 });
    }
  }
  // pack on shelves (tallest first); shrink density until everything fits
  const order = charts.map((ch, i) => i);
  let d = density, placed = false;
  for (let attempt = 0; attempt < 30 && !placed; attempt++, d *= 0.93) {
    for (const ch of charts) {
      ch.w = Math.max(2, Math.ceil(ch.mw * d)) + 2 * pad;
      ch.h = Math.max(2, Math.ceil(ch.mh * d)) + 2 * pad;
    }
    order.sort((p, q) => charts[q].h - charts[p].h || charts[q].w - charts[p].w || p - q);
    let x = 0, y = 0, shelf = 0;
    placed = true;
    for (const i of order) {
      const ch = charts[i];
      if (x + ch.w > size) { x = 0; y += shelf; shelf = 0; }
      if (y + ch.h > size) { placed = false; break; }
      ch.x = x; ch.y = y; x += ch.w; shelf = Math.max(shelf, ch.h);
    }
    if (placed) density = d;
  }
  if (!placed) throw new Error('lightmap atlas overflow');
  for (const ch of charts) {
    const sx = (Math.ceil(ch.mw * density) || 1) / (ch.mw || 1), sy = (Math.ceil(ch.mh * density) || 1) / (ch.mh || 1);
    for (const t of ch.tris) for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k, o = vi * 3;
      const u = (ch.x + pad + (ch.world[o + ch.iu] - ch.u0) * sx) / size;
      const v = (ch.y + pad + (ch.world[o + ch.iv] - ch.v0) * sy) / size;
      ch.uv1[vi * 2] = u; ch.uv1[vi * 2 + 1] = v;
    }
  }
  // fingerprint of the whole layout: any moved/resized surface changes it. Each surface's place in the room counts
  // too (to the millimetre): a piece moved without changing size keeps its patch in the map, and the old bake would
  // be accepted with its light and shadows where the piece used to stand (14 Nov 2026). The 0.137 keeps values
  // written in the room files (multiples of a quarter millimetre) away from a rounding edge, so two browsers that
  // differ in the last digit of a product still agree.
  const mm = (x) => Math.round(x * 1000 + 0.137) | 0;
  let h = 2166136261;
  for (const ch of charts) for (const n of [ch.x, ch.y, ch.w, ch.h, mm(ch.u0), mm(ch.v0), mm(ch.d0)]) { h ^= n; h = Math.imul(h, 16777619) >>> 0; }
  return { size, density, charts: charts.length, triangles, meshes: meshes.length, layout: h.toString(16) };
}

/** Average linear colour of a material's colour map (for the export). */
function averageColor(tex) {
  const img = tex && tex.image;
  if (!img || !(img.width || img.videoWidth)) return null;
  const c = document.createElement('canvas'); c.width = c.height = 8;
  const g = c.getContext('2d');
  try { g.drawImage(img, 0, 0, 8, 8); } catch { return null; }
  const d = g.getImageData(0, 0, 8, 8).data;
  let r = 0, gg = 0, bb = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bb += d[i + 2]; }
  const k = 1 / (255 * 64);
  return new THREE.Color().setRGB(r * k, gg * k, bb * k, THREE.SRGBColorSpace);
}

/**
 * GLB for Blender: the room with simple materials (average colours, so light
 * bounces pick up the right tint), lightmap UVs as TEXCOORD_1, glass kept
 * (transparent) so daylight passes through it. Returns an ArrayBuffer.
 */
export async function exportForBake(root, meshes, { full = false } = {}) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  // full: keep the real materials and textures (for film-quality renders)
  if (full) return new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
  const inBake = new Set(meshes);
  const saved = [];
  const simple = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!inBake.has(o) && !(m && m.transparent && m.isMeshStandardMaterial)) { saved.push([o, 'visible', o.visible]); o.visible = false; return; }
    if (!simple.has(m)) {
      const col = m.color.clone();
      const avg = averageColor(m.map);
      // the viewer blends a grain material's scan towards white before the multiply (materials.js, GRAIN_K):
      // bounce off that colour, not the raw dark scan
      const grainK = m.defines && m.defines.GRAIN_K !== undefined ? parseFloat(m.defines.GRAIN_K) : 1;
      if (avg && grainK < 1) avg.lerp(new THREE.Color(1, 1, 1), 1 - grainK);
      if (avg) col.multiply(avg);
      simple.set(m, new THREE.MeshStandardMaterial({
        name: m.name || 'm', color: col, roughness: m.roughness ?? 1, metalness: m.metalness ?? 0,
        transparent: !!m.transparent, opacity: m.opacity ?? 1,
      }));
    }
    saved.push([o, 'material', m]);
    o.material = simple.get(m);
  });
  try {
    return await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true });
  } finally {
    for (let i = saved.length - 1; i >= 0; i--) { const [o, k, v] = saved[i]; o[k] = v; }
  }
}
