// Geometry builders: materials, walls, furniture.
// Convention for wall-mounted pieces: the back sits on local z = 0, the front
// faces +z, width runs along x centred on 0, y = 0 is the floor.
// Rotation (deg) about Y turns local +z into the wall's inward normal:
//   inward +x -> 90, inward -z -> 180, inward -x -> -90, inward +z -> 0
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr, std as stdMat, createLibrary, tex } from './materials.js';

// Models made outside the code (tools/bedding.py: cloth-simulated bedding).
// The engine fills this before building the room; builders fall back to their
// procedural shapes when an asset is missing.
export const ASSETS = {};



// ---------- helpers ----------
/** Box whose UVs are in metres, so a texture with repeat 1 maps 1:1 per metre. */
export function worldBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}

/**
 * worldBox with softly rounded edges (radius r). Real furniture never has
 * razor-sharp edges: the thin highlight along every edge is one of the main
 * cues that separates a photo from a CG render. UVs stay in metres.
 */
export function bevelBox(w, h, d, r) {
  const g = new RoundedBoxGeometry(w, h, d, 1, r);
  const uv = g.attributes.uv, per = uv.count / 6;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / per);
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}
const BEVEL = 0.006; // metres — wide enough to catch a highlight, still a real edge

function shadow(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }

// A soft darkening on the floor under a piece. MeshBasicMaterial, so it stays
// out of the lightmap and the occlusion bake. It does not catch clicks.
let contactMat = null;
function contactMaterial() {
  if (contactMat) return contactMat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 10, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.34)');
  grd.addColorStop(0.7, 'rgba(0,0,0,0.2)');
  grd.addColorStop(0.9, 'rgba(0,0,0,0.06)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  contactMat = new THREE.MeshBasicMaterial({
    map: t, transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  return contactMat;
}
function contactShadow(parent, w, d, z0 = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contactMaterial());
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.012, z0 + d / 2);
  m.castShadow = false;
  m.receiveShadow = false;
  m.raycast = () => {};
  m.userData.probeSkip = true;
  parent.add(m);
  return m;
}

/** Box from min corner to max corner (edges rounded unless it is paper-thin, or sharp = true). */
export function bx(parent, mat, [x0, y0, z0], [x1, y1, z1], cast = true, sharp = false) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, t = Math.min(w, h, d);
  const geo = !sharp && t >= 0.008 ? bevelBox(w, h, d, Math.min(BEVEL, t * 0.3)) : worldBox(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  parent.add(shadow(m, cast));
  return m;
}

function rbox(parent, mat, [w, h, d], [x, y, z], radius = 0.04, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), mat);
  m.position.set(x, y, z); m.rotation.set(...rot);
  parent.add(shadow(m));
  return m;
}

function cyl(parent, mat, rt, rb, h, [x, y, z], seg = 20, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.rotation.set(...rot);
  parent.add(shadow(m));
  return m;
}

// ---------- materials ----------
const std = stdMat;

/**
 * Shared material definitions (name -> factory). Wood scans have their grain
 * running along u, so `rotate: true` gives vertical grain on upright panels.
 * Real-world sizes are matched to the hotel photos (9 cm floor strips,
 * ~30 cm bathroom tiles).
 */
export const MATERIAL_DEFS = {
  // shell
  wall: () => pbr('PaintedPlaster017', { size: 2, color: '#eeedf1', maps: ['normal', 'rough'], roughness: 0.92, normalScale: 0.2, clearcoat: 0.05, clearcoatRoughness: 0.3 }), // smooth paint, as in the photos
  ceiling: () => pbr('PaintedPlaster017', { size: 2, color: '#faf0e8', maps: ['normal', 'rough'], roughness: 0.8, normalScale: 0.2 }),
  bathWall: () => pbr('PaintedPlaster017', { size: 2, color: '#f7f6f3', maps: ['normal', 'rough'], roughness: 0.60, normalScale: 0.15 }),
  floor: () => pbr('WoodFloor040', { size: 1.0, colorFile: 'color_pale.jpg', color: '#fbf1e4', roughness: 0.85, normalScale: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.45 }),
  bathFloor: () => pbr('Tiles107', { size: 2.4, colorFile: 'color-teal.jpg', roughness: 0.55, normalScale: 0.7, envMapIntensity: 0.5 }),
  // terracotta tiles, dark bronze railings, weathered timber screens: as on the hotel's terraces (photo 111)
  terraceFloor: () => pbr('Tiles142', { size: 0.7, maps: ['normal', 'rough'], color: '#e0936a', normalScale: 1.2, roughness: 0.45, envMapIntensity: 1.3 }),
  slab: () => std('#d6cfc3', 0.9),
  // woods (sapele wainscot + furniture, maple TV wall/wardrobe, wenge doors)
  sapele: () => pbr('Wood026', { size: 0.9, rotate: true, color: '#82533e', grain: 0.6, roughness: 0.55, normalScale: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
  sapeleH: () => pbr('Wood026', { size: 0.9, color: '#8b5d49', grain: 0.6, roughness: 0.5, normalScale: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
  wainscot: () => pbr('Wood026', { size: 0.9, rotate: true, color: '#82533e', grain: 0.6, roughness: 0.65, normalScale: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.5 }),
  // maple veneer: even and calm, little grain (photo tv-1)
  maple: () => pbr('Wood095', { size: 1.4, rotate: true, colorFile: 'color_soft.jpg', color: '#fdd2a4', grain: 0.9, roughness: 0.7, normalScale: 0.15, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  mapleH: () => pbr('Wood095', { size: 1.4, colorFile: 'color_soft.jpg', color: '#fdd2a4', grain: 0.9, roughness: 0.68, normalScale: 0.15, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
  wenge: () => pbr('Wood027', { size: 1.0, rotate: true, color: '#c8a493', roughness: 0.7, normalScale: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
  // Beds, red-brown joinery, maple, bedroom floor, chair fabric and the minibar's black: the hotel's photos show the
  // same ones in the Doble Standard, Doble Superior and Triple, so there is ONE definition of each, here, and it is the
  // Doble Standard's (owner, 13 Nov 2026: "if two or more rooms have the same bed or wood or floor, just use the best
  // one duplicated"). A room file overrides one of these only where its photos show a different thing (the Suite).
  // textiles
  // cotton piqué bedding: a fine woven relief (photos bed-1..4)
  linen: () => pbr('Fabric062', { size: 0.08, maps: ['normal', 'rough'], color: '#f3f2ee', roughness: 0.94, normalScale: 1.15, sheen: 0.4, sheenColor: '#fffaf3', sheenRoughness: 0.6 }),
  // ribbed chenille cushions and a grey-taupe knitted throw (photos bed-1..4)
  cushion: () => pbr('Fabric019', { size: [0.2, 0.2], maps: ['color', 'normal', 'rough'], grain: 0.7, color: '#52483c', roughness: 0.96, normalScale: 2.8, sheen: 0.3, sheenColor: '#b8b2a8', sheenRoughness: 0.5 }),
  throw: () => pbr('Fabric019', { size: 0.14, maps: ['color', 'normal', 'rough'], grain: 0.7, color: '#918479', roughness: 1, normalScale: 2.8, sheen: 0.1, sheenColor: '#c8b8a4', sheenRoughness: 0.55 }),
  // vivid orange wool-blend upholstery; reddish teak frame (photo desk-1)
  chair: () => pbr('Fabric085', { size: 0.18, maps: ['normal', 'rough'], color: '#e85a22', roughness: 0.86, normalScale: 0.7, sheen: 0.32, sheenColor: '#f08a4a', sheenRoughness: 0.52 }),
  chairWood: () => pbr('Wood026', { size: 0.6, rotate: true, maps: ['normal', 'rough'], color: '#8b4526', roughness: 0.5, normalScale: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
  lampGlowSoft: () => new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#ffe0b0', emissiveIntensity: 0.5, roughness: 0.4 }),
  // ceramics, metals, glass, plastics
  ceramic: () => std('#fbfbfa', 0.08, { envMapIntensity: 1.2 }),
  ceramicIn: () => std('#eef0f0', 0.1),
  ceramicDS: () => Object.assign(std('#fbfbfa', 0.12, { envMapIntensity: 1.0 }), { side: THREE.DoubleSide, shadowSide: THREE.BackSide }),   // thin shells (basin)
  // warm bright chrome (owner, 13 Nov 2026: "the colour is different"; bath-3's tap averages #cfbdad where the 3D's
  // cold #e8ecef chrome averaged #b3b7b9)
  chrome: () => std('#fbf0de', 0.12, { metalness: 1, envMapIntensity: 1.9 }),
  // A clear tint, not transmission. Transmission resamples the whole view and
  // softens the terrace photo, which has to stay sharp. The green edge is tealGlass.
  glass: () => new THREE.MeshPhysicalMaterial({ color: '#e3f1f0', transparent: true, opacity: 0.18, roughness: 0.03, metalness: 0, depthWrite: false, envMapIntensity: 1.5 }),
  frosted: () => pbr('Glass01', { color: '#e6eae8', transparent: true, opacity: 0.95, roughness: 0.06, metalness: 0, depthWrite: false, envMapIntensity: 0.9 }),
  tealGlass: () => pbr('Glass01', { color: '#3c9a90', transparent: true, opacity: 0.6, roughness: 0.04, metalness: 0, clearcoat: 1, depthWrite: false, envMapIntensity: 1.5 }),
  black: () => std('#141414', 0.28),
  screen: () => new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.12, emissive: '#ffffff', emissiveIntensity: 0 }),
  whiteMatte: () => std('#f1f1ef', 0.6),
  plastic: () => std('#f4f4f2', 0.38),
  alu: () => std('#c6c8ca', 0.32, { metalness: 0.75 }),
  grey: () => std('#5f5f5f', 0.6),
  dryerGrey: () => std('#aaa59d', 0.5),   // the hair dryer's ribbed cone (photo bath-3: a light warm grey)
  dark: () => std('#1d1d1d', 0.55),
  blackGloss: () => std('#121214', 0.18, { envMapIntensity: 1.2 }),
  blackSatin: () => std('#33261c', 0.3, { envMapIntensity: 1.4 }),
  // bathroom door pull: a dark bottle green in bath-1 and bath-3 (L ~33, a -24, b 9), not the blue-green '#2f8277' it had
  // (owner, 20 Nov 2026: "why do doors have that green blue thing")
  teal: () => std('#1f5a40', 0.3),
  // reads as a mirror reflecting a bright white bathroom (no live reflection needed)
  mirror: () => std('#e4e8e7', 0.12, { envMapIntensity: 1.6 }),
  railing: () => std('#3a2f27', 0.5, { metalness: 0.45 }),
  // rough, weathered terrace screens: tan boards with grey patches (photo 111)
  weatheredWood: () => pbr('Wood095', { size: 0.8, rotate: true, colorFile: 'color_weathered.jpg', color: '#ffffff', roughness: 1, normalScale: 2.2 }),
  soffit: () => std('#efe9df', 0.9),
  bottle: () => std('#4f8e86', 0.3),
  towel: () => pbr('Fabric019', { size: 0.15, color: '#f3ebe1', roughness: 1, normalScale: 1.1 }),   // warm off-white terry (bath-1..3: never paper white)
  socket: () => std('#f6f6f3', 0.35),
  safe: () => std('#3b3d40', 0.38, { metalness: 0.55 }),
  socketIn: () => std('#e9e9e5', 0.5),
  curtain: () => pbr('Fabric019', { size: 0.3, color: '#f1ebe0', roughness: 1, normalScale: 0.6, sheen: 0.5, sheenColor: '#ffffff', sheenRoughness: 0.7 }),
  lampGlow: () => new THREE.MeshStandardMaterial({ color: '#ffe0b3', emissive: '#ffcc80', emissiveIntensity: 1.2, roughness: 0.05 }),
};

/** Material library for a room: shared definitions plus the room's own. */
export function makeMaterials(extra = {}) {
  return createLibrary(MATERIAL_DEFS, extra);
}

// ---------- room shell ----------
/**
 * Walls from config. Exterior walls (with `out`) grow outward by `t`,
 * interior walls are centred on their line. Openings are cut as gaps.
 */
export function buildWalls(cfg, M, root) {
  const byId = {};
  const cornerTaken = new Set(), key = (p) => p.map((v) => v.toFixed(3)).join(',');
  for (const w of cfg.walls) {
    const [ax, az] = w.a, [bx_, bz] = w.b;
    const L = Math.hypot(bx_ - ax, bz - az);
    const ux = (bx_ - ax) / L, uz = (bz - az) / L;
    // w.t: a wall's own thickness (the Doble Standard's bathroom door wall is 0.30 deep, bath-1 + bath-3)
    const t = w.t ?? (w.out ? cfg.extWall : cfg.intWall);
    const off = w.out ? t / 2 : 0;
    const nx = w.out ? w.out[0] : 0, nz = w.out ? w.out[1] : 0;
    const H = w.h ?? cfg.size.h;
    // an outside corner is filled by the first exterior wall that reaches it;
    // the other stops at its face (overlapping walls flicker as you move)
    // ...and where a straight exterior wall is written as two pieces (the paint changes), the joint is not a corner:
    // lengthening the first piece there laid it over the second, two faces in one plane in two paints, flickering
    // in dots (found in the Suite, 13 Nov 2026)
    const runsOn = (p) => cfg.walls.some((o) => o !== w && o.out && (key(o.a) === key(p) || key(o.b) === key(p)) &&
      Math.abs(((o.b[0] - o.a[0]) * uz - (o.b[1] - o.a[1]) * ux) / Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1])) < 0.02);
    const ext = (p) => { if (!w.out || runsOn(p) || cornerTaken.has(key(p))) return false; cornerTaken.add(key(p)); return true; };
    // w.ext = [a, b]: false stops that end at its point (an exterior wall ending inside an interior one)
    const s0 = w.ext?.[0] !== false && ext(w.a) ? -t : 0, s1 = w.ext?.[1] !== false && ext(w.b) ? L + t : L;
    const pieces = [];
    let cur = s0;
    for (const o of [...(w.openings || [])].sort((p, q) => p.from - q.from)) {
      if (o.from > cur) pieces.push([cur, o.from, 0, H]);
      if (o.bottom > 0) pieces.push([o.from, o.to, 0, o.bottom]);
      if (o.top < H) pieces.push([o.from, o.to, o.top, H]);
      cur = o.to;
    }
    if (cur < s1) pieces.push([cur, s1, 0, H]);
    const group = new THREE.Group();
    group.userData.wallId = w.id;
    const mat = w.mat ? M[w.mat] : M.wall;
    for (const [p0, p1, y0, y1] of pieces) {
      const len = p1 - p0, mid = (p0 + p1) / 2;
      const m = new THREE.Mesh(worldBox(len, y1 - y0, t), mat);
      m.position.set(ax + ux * mid + nx * off, (y0 + y1) / 2, az + uz * mid + nz * off);
      m.rotation.y = Math.atan2(-uz, ux);
      group.add(shadow(m));
    }
    root.add(group);
    byId[w.id] = { group, out: w.out ? new THREE.Vector3(nx, 0, nz) : null };
  }
  return byId;
}

export function buildFloors(cfg, M, root) {
  const floors = [];
  for (const f of cfg.floors) {
    const [x0, z0, x1, z1] = f.rect;
    // floors and ceilings keep hard edges: rounded ones leave hairline gaps
    // along the walls that leak light in renders and bakes
    const m = bx(root, M[f.mat], [x0, -0.02, z0], [x1, 0, z1], false, true);
    m.userData.floor = true;
    floors.push(m);
  }
  // structural slab under everything (reads well in the dollhouse view)
  const [x0, z0, x1, z1] = cfg.slab;
  bx(root, M.slab, [x0, -0.25, z0], [x1, -0.02, z1], false, true);
  return floors;
}

export function buildCeiling(cfg, M, root) {
  const g = new THREE.Group();
  // the slab runs 10 cm into the walls all round, so no light can slip past its edges
  const e = cfg.intWall ?? 0.1;
  for (const [x0, z0, x1, z1] of cfg.ceilings) bx(g, M.ceiling, [x0 - e, cfg.size.h, z0 - e], [x1 + e, cfg.size.h + 0.06, z1 + e], true, true);
  root.add(g);
  return g;
}

/**
 * Wall panelling with a ledge and skirting. butt: [start, end] — true where
 * that end meets another run of panelling at an inside corner: each layer then
 * stops at the other run's matching layer, so nothing overlaps (overlapping
 * faces in the same plane flicker) and nothing gaps.
 */
export function wainscot(M, len, { h = 1.0, butt = [false, false] } = {}) {
  if (typeof len === 'object') ({ len, h = 1.0, butt = [false, false] } = len);
  const g = new THREE.Group();
  const a = (d) => -len / 2 + (butt[0] ? d : 0), b = (d) => len / 2 - (butt[1] ? d : 0);
  bx(g, M.wainscot, [a(0.025), 0, 0], [b(0.025), h - 0.03, 0.025]);   // panel up to the ledge
  bx(g, M.sapeleH, [a(0.075), h - 0.03, 0], [b(0.075), h, 0.075]);   // continuous ledge
  bx(g, M.sapeleH, [a(0.035), 0, 0.025], [b(0.035), 0.06, 0.035]);   // skirting
  return g;
}

// ---------- furniture ----------
// ---------- soft furnishings ----------
/**
 * Cloth draped over a box top: the flat part covers [x0..x1] x [z0..z1] at height
 * `top`, then rolls over a rounded edge (radius r) and hangs down by `hang`.
 * `sides` picks which edges drape: 'l', 'r' (x), 'f' (z1, foot), 'h' (z0, head).
 * UVs are in metres (works with the material library's real-world sizes).
 */
export function drapeGeometry({ x0, x1, z0, z1, top, hang = 0.25, r = 0.04, sides = 'lrf', seg = 0.03, wrinkle = 0.008, seed = 1 }) {
  const ext = hang + r * 1.6;
  const ex0 = sides.includes('l') ? x0 - ext : x0, ex1 = sides.includes('r') ? x1 + ext : x1;
  const ez0 = sides.includes('h') ? z0 - ext : z0, ez1 = sides.includes('f') ? z1 + ext : z1;
  const nx = Math.max(2, Math.ceil((ex1 - ex0) / seg)), nz = Math.max(2, Math.ceil((ez1 - ez0) / seg));
  const g = new THREE.PlaneGeometry(1, 1, nx, nz);
  const pos = g.attributes.position, uv = g.attributes.uv;
  const quarter = (r * Math.PI) / 2;
  const n1 = (a, b) => Math.sin(a * 12.9898 + b * 78.233 + seed) * 0.5 + Math.sin(a * 4.1 + b * 2.7 + seed * 3) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i);
    const px = ex0 + (ex1 - ex0) * u, pz = ez0 + (ez1 - ez0) * v;
    const qx = THREE.MathUtils.clamp(px, x0, x1), qz = THREE.MathUtils.clamp(pz, z0, z1);
    let dx = px - qx, dz = pz - qz;
    const d = Math.hypot(dx, dz);
    let x = px, y = top, z = pz;
    if (d > 1e-6) {
      dx /= d; dz /= d;
      let h, yy;
      if (d <= quarter) { const a = d / r; h = r * Math.sin(a); yy = top - r * (1 - Math.cos(a)); }
      else { h = r; yy = top - r - (d - quarter); }
      // hanging folds: gentle waves along the edge, growing towards the hem but
      // dying out over its last 5 cm: a hem hangs straight, it does not scallop
      const along = Math.abs(dx) > Math.abs(dz) ? pz : px;
      const hemFade = Math.min(1, Math.max(0, (quarter + hang - d) / 0.05));
      const fold = d > quarter ? Math.sin(along * 17 + seed) * 0.012 * Math.min(1, (d - quarter) / 0.15) * hemFade : 0;
      x = qx + dx * (h + fold); z = qz + dz * (h + fold); y = Math.max(yy, top - r - hang);
    } else {
      y += n1(px * 3, pz * 3) * wrinkle;
    }
    pos.setXYZ(i, x, y, z);
    uv.setXY(i, px, pz);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Pillow / cushion: a soft rectangle (w along x, thickness h along y, d along z)
 * that is full in the middle and pinches towards the seams and corners, like a
 * real stuffed cover. UVs are in metres (top/bottom projection).
 * puff: how much thinner the seams are than the middle (0..0.9).
 */
export function pillowGeometry(w, h, d, { puff = 0.55, seed = 0, corner = 1, ears = 0 } = {}) {
  // corner < 1: squarer outline (cushions); the edge still pinches to a seam
  const r = Math.min(h * 0.48, w * 0.2, d * 0.2) * corner;
  let g = new RoundedBoxGeometry(w, h, d, 5, r);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ex = Math.min(1, Math.abs(x) / (w / 2)), ez = Math.min(1, Math.abs(z) / (d / 2));
    const e = Math.pow(Math.pow(ex, 6) + Math.pow(ez, 6), 1 / 6);   // rounded-rect distance to the seam
    const corner = Math.pow(ex * ez, 3);                              // extra pinch at the corners
    const k = Math.max(0.12, 1 - puff * Math.pow(Math.min(1, e), 3.5) - puff * 0.5 * corner);
    const wobble = 1 + 0.035 * Math.sin(x * 23 + z * 17 + seed) * Math.sin(x * 9 - z * 13 + seed * 2);
    p.setY(i, y * k * wobble);
    // ears: the sides bow inwards so the corners stick out, as stuffed cushions do
    if (ears) { p.setX(i, x * (1 - ears * (1 - ez * ez))); p.setZ(i, z * (1 - ears * 1.4 * (1 - ex * ex))); }
    uv[i * 2] = x + w / 2; uv[i * 2 + 1] = z + d / 2;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function soft(parent, mat, geo, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  parent.add(shadow(m));
  return m;
}

/**
 * Soft cloth folds: a copy of `geo` pushed in and out along its normals by a
 * smooth sum-of-waves noise (same position -> same offset, so seams stay shut).
 * `side` stretches the noise vertically on steep faces, giving the hanging
 * vertical folds of a duvet. Used only when a bed asks for `rumple`.
 */
export function rumple(geo, { amp = 0.01, freq = 7, seed = 1, side = 1, shade = 0.22 } = {}) {
  const g = geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position, nor = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const waves = Array.from({ length: 7 }, (_, i) => {
    const th = rnd() * Math.PI * 2, ph = rnd() * Math.PI * 2, el = (rnd() - 0.5) * 1.2;
    const f = freq * (0.6 + rnd() * 0.9) * (i < 3 ? 1 : 1.9);
    return [f * Math.cos(th) * Math.cos(el), f * Math.sin(el), f * Math.sin(th) * Math.cos(el), ph, i < 3 ? 1 : 0.45];
  });
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
    const steep = 1 - Math.abs(n.y);                       // 0 on top, 1 on hanging sides
    const ys = 1 - 0.8 * steep * side;                     // stretch along y on the sides
    let d = 0, wsum = 0;
    for (const [fx, fy, fz, ph, wt] of waves) { d += wt * Math.sin(v.x * fx + v.y * fy * ys + v.z * fz + ph); wsum += wt; }
    const k = d / wsum;                                    // -1..1: valley .. ridge
    d = k * amp * (1 + 0.8 * steep * side);
    pos.setXYZ(i, v.x + n.x * d, v.y + n.y * d, v.z + n.z * d);
    // the valleys of the folds hold a little shadow (the live light alone is too even to show them)
    const c = Math.min(1, 1 + shade * Math.min(0, k * 1.6) + shade * 0.15 * Math.max(0, k));
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
  }
  pos.needsUpdate = true;
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const shadedMats = new WeakMap();
/** The same material with vertex colours on, for rumpled cloth (cached per material). */
export function shadedCloth(mat) {
  if (!shadedMats.has(mat)) { const m = mat.clone(); m.vertexColors = true; shadedMats.set(mat, m); }
  return shadedMats.get(mat);
}

/**
 * Seam and corner pinch for a cloth-simulated cover (pillow / cushion): the
 * middle stays plump while the seams thin out and the corners draw in to a
 * point, as a stuffed cover does. Opt-in per bed (`rumple`); the simulated
 * covers alone read as flat slabs at view distance.
 */
export function pinchCloth(geo, { puff = 0.4, ears = 0.05 } = {}) {
  const g = geo.clone();
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const cx = (bb.max.x + bb.min.x) / 2, cy = (bb.max.y + bb.min.y) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const w = bb.max.x - bb.min.x, d = bb.max.z - bb.min.z;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - cx, y = p.getY(i) - cy, z = p.getZ(i) - cz;
    const ex = Math.min(1, Math.abs(x) / (w / 2)), ez = Math.min(1, Math.abs(z) / (d / 2));
    const e = Math.pow(Math.pow(ex, 6) + Math.pow(ez, 6), 1 / 6);
    const corner = Math.pow(ex * ez, 3);
    const k = Math.max(0.3, 1 - puff * Math.pow(Math.min(1, e), 3.5) - puff * 0.5 * corner);
    p.setY(i, cy + y * k);
    const cr = 1 - 0.1 * Math.pow(ex * ez, 2);   // rounded outline corners
    if (ears) { p.setX(i, cx + x * cr * (1 - ears * (1 - ez * ez))); p.setZ(i, cz + z * cr * (1 - ears * 1.4 * (1 - ex * ex))); }
  }
  g.computeVertexNormals();
  return g;
}

/** Gives a cloth surface a thickness `t` (back face pushed in along the normals, open edges closed). */
export function thicken(geo, t = 0.018) {
  const src = mergeVertices(geo.index ? geo.toNonIndexed() : geo.clone());
  src.computeVertexNormals();
  const P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv, n = P.count, idx = src.index.array;
  const pos = new Float32Array(n * 6), uv = U ? new Float32Array(n * 4) : null, col = src.attributes.color ? new Float32Array(n * 6) : null;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { const v = P.array[i * 3 + k]; pos[i * 3 + k] = v; pos[(i + n) * 3 + k] = v - N.array[i * 3 + k] * t; }
    if (uv) { uv[i * 2] = uv[(i + n) * 2] = U.array[i * 2]; uv[i * 2 + 1] = uv[(i + n) * 2 + 1] = U.array[i * 2 + 1]; }
    if (col) for (let k = 0; k < 3; k++) col[i * 3 + k] = col[(i + n) * 3 + k] = src.attributes.color.array[i * 3 + k];
  }
  const out = [], edges = new Map();
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [idx[f], idx[f + 1], idx[f + 2]];
    out.push(a, b, c, a + n, c + n, b + n);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) edges.set(u + ',' + v, [u, v]);
  }
  for (const [key, [u, v]] of edges) if (!edges.has(v + ',' + u)) out.push(u, v + n, v, u, u + n, v + n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(out);
  g.computeVertexNormals();
  return g;
}

/**
 * Reads a duvet surface (simulated or draped) as two height fields: topAt(x, z)
 * the cloth's top under a point, and sideAt(y, z) how far its hanging side stands
 * out at a height. Binned maxima with a bilinear read, so a runner laid on it can
 * follow every fold instead of floating over the valleys. Empty side bins (below
 * the duvet's own hem) fall back to the mattress / base side they hang against.
 */
function clothSampler(geo, w, len) {
  // Lead, 13 Nov 2026: fine grids of MAXIMA (1.25 cm bins) read over a window as wide as the caller's own mesh
  // spacing. A cloth mesh laid on these values cannot dip under a fold between two of its points, which is how the
  // duvet came through the runner (the owner's "visual bug" on almost every bed).
  const P = geo.attributes.position.array, n = geo.attributes.position.count, B = 0.0125;
  const x0 = -w / 2 - 0.14, z0 = 0.3, y0 = 0.15, y1 = 0.82;
  const NX = Math.ceil((w + 0.28) / B), NZ = Math.ceil((len + 0.16 - z0) / B), NY = Math.ceil((y1 - y0) / B);
  const top = new Float32Array(NX * NZ).fill(-1), side = new Float32Array(NY * NZ).fill(-1);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], iz = Math.floor((z - z0) / B);
    if (iz < 0 || iz >= NZ) continue;
    if (y > 0.45) { const ix = Math.floor((x - x0) / B); if (ix >= 0 && ix < NX && y > top[iz * NX + ix]) top[iz * NX + ix] = y; }
    if (Math.abs(x) > w / 2 - 0.03 && y >= y0 && y < y1) { const iy = Math.floor((y - y0) / B), k = iz * NY + iy; if (Math.abs(x) > side[k]) side[k] = Math.abs(x); }
  }
  // the duvet's own triangles are wider than a bin: empty bins take the highest neighbour (never an average)
  const grow = (a, nu, nv, passes) => { for (let pass = 0; pass < passes; pass++) {
    const src = a.slice(); let empty = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * nu + i; if (src[k] >= 0) continue;
      let m = -1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nu && jj < nv && src[jj * nu + ii] > m) m = src[jj * nu + ii]; }
      if (m >= 0) a[k] = m; else empty++;
    }
    if (!empty) break;
  } };
  grow(top, NX, NZ, 5); grow(side, NY, NZ, 3);
  const win = (a, nu, nv, u, v, ru, rv) => {                                               // the maximum over a window, in bins
    const i0 = Math.max(0, Math.floor(u - ru)), i1 = Math.min(nu - 1, Math.ceil(u + ru)), j0 = Math.max(0, Math.floor(v - rv)), j1 = Math.min(nv - 1, Math.ceil(v + rv));
    let m = -1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (a[j * nu + i] > m) m = a[j * nu + i];
    return m;
  };
  const baseSide = (y) => (y > 0.32 ? (w - 0.01) / 2 : (w - 0.03) / 2);                     // the mattress / base the cloth hangs against below the duvet's hem
  return {
    // the cloth's top within rx, rz of a point (-1: no cloth there)
    topAt: (x, z, rx = 0.02, rz = 0.02) => win(top, NX, NZ, (x - x0) / B, (z - z0) / B, rx / B, rz / B),
    // how far its hanging side stands out within ry, rz of a height
    sideAt: (y, z, ry = 0.02, rz = 0.02) => Math.max(win(side, NY, NZ, (y - y0) / B, (z - z0) / B, ry / B, rz / B), baseSide(y)),
  };
}

/**
 * A bed runner / sheet band as one closed piece of cloth, laid on the duvet:
 * its top follows the duvet's own folds (sampler) `proud` above them, rolls over
 * both long edges of the bed and hangs against the sides, following the duvet's
 * hang and then the mattress, to a straight hem that curls in like a folded hem.
 * The long edges (z0, z1) curl under into a rolled hem; every open edge is closed
 * by `thicken`, so the cloth has its own thickness and no face lies in the duvet's
 * plane. sides: false gives a band that lies on the duvet only (the turned-down
 * sheet). UVs in metres (u across the cloth, v along the bed); vertex colours
 * carry a soft shade on the hang for the rumpled rooms' shaded cloth material.
 */
export function runnerGeometry({ w = 0.9, len = 1.95, z0 = 1.2, z1 = 1.7, surf, hemY = 0.31, thick = 0.006, proud = 0.004, seed = 1, sides = true }) {
  const o = proud + thick / 2, rE = 0.045, xt = w / 2 - 0.02;
  const NH = 12, NR = 6, NT = Math.max(24, Math.ceil((w - 0.04) / 0.035));
  const nz = Math.max(8, Math.ceil((z1 - z0) / 0.02));
  const dxT = (w - 0.04) / NT, dzT = (z1 - z0) / nz;                                        // the mesh's own spacing: the windows it reads the duvet over
  const topY = (x, z, fb) => { const t = surf.topAt(x, z, dxT, dzT); return t >= 0 ? t + o : fb; };
  const pos = [], uv = [], col = [], idx = [];
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let j = 0; j <= nz; j++) {
    const z = z0 + ((z1 - z0) * j) / nz;
    const endFade = smooth(Math.min(1, Math.min(j, nz - j) / 3));   // hems stay clean
    const tE = topY(xt, z, 0.555 + o), yE = tE - rE, cx = xt, cy = tE - rE, dyH = (yE - hemY) / NH;
    // the hang never stands inside the duvet's side: at least the side's reach at that height, read over the mesh's spacing
    const hangX = (y) => { const sx = surf.sideAt(y, z, dyH, dzT) + o, blend = smooth(Math.min(1, Math.max(0, (yE - y) / 0.07))); return Math.max(sx, xRE + (sx - xRE) * blend); };
    // the roll over the edge never dips into the duvet's own rounded edge
    const rollY = (x, y) => Math.max(y, topY(x, z, -1));
    const xRE = xt + rE;
    const row = [];
    const hang = (s) => {
      for (let k = 0; k <= NH; k++) {
        const y = hemY + ((yE - hemY) * k) / NH;
        let x = hangX(y);
        if (y - hemY < 0.012) x -= 0.004 * Math.sin((1 - (y - hemY) / 0.012) * Math.PI / 2);   // folded hem
        x += 0.002 * Math.sin(z * 13 + seed) * smooth(Math.min(1, (y - hemY) / 0.05)) * smooth(Math.min(1, (yE - y) / 0.05)) * endFade;
        row.push([s * x, y, 0.93, 0]);
      }
      for (let k = 1; k < NR; k++) {
        const a = (k / NR) * Math.PI / 2;
        row.push([s * (cx + rE * Math.cos(a)), rollY(cx + rE * Math.cos(a), cy + rE * Math.sin(a)), 0.97, k / NR]);
      }
    };
    if (sides) hang(-1);
    const xe = sides ? xt : w / 2 - 0.03;
    for (let k = 0; k <= NT; k++) {
      const x = -xe + (2 * xe * k) / NT;
      const wr = 0.0015 * Math.sin(x * 9 + seed) * Math.sin(z * 11 + seed * 2) * endFade * smooth(Math.min(1, Math.max(0, (xe - Math.abs(x)) / 0.06)));
      row.push([x, topY(x, z, 0.555 + o) + wr, 1, 1]);
    }
    if (sides) {
      // right roll and hang, walked back from the top edge to the hem
      const right = [];
      for (let k = NR - 1; k >= 1; k--) { const a = (k / NR) * Math.PI / 2; right.push([cx + rE * Math.cos(a), rollY(cx + rE * Math.cos(a), cy + rE * Math.sin(a)), 0.97, k / NR]); }
      for (let k = NH; k >= 0; k--) {
        const y = hemY + ((yE - hemY) * k) / NH;
        let x = hangX(y);
        if (y - hemY < 0.012) x -= 0.004 * Math.sin((1 - (y - hemY) / 0.012) * Math.PI / 2);
        x += 0.002 * Math.sin(z * 13 + seed) * smooth(Math.min(1, (y - hemY) / 0.05)) * smooth(Math.min(1, (yE - y) / 0.05)) * endFade;
        right.push([x, y, 0.93, 0]);
      }
      row.push(...right);
    }
    // rolled hems at the two long edges: the first/last rows fold back up over the
    // cloth (a hem rolls onto itself, never down into the duvet). The roll fades
    // to nothing down the side roll, so the hang's top edge stays shut against
    // the duvet and its end stays a straight vertical.
    const e = j < 3 ? Math.sin((1 - j / 3) * Math.PI / 2) : j > nz - 3 ? Math.sin((1 - (nz - j) / 3) * Math.PI / 2) : 0;
    let u = 0;
    for (let k = 0; k < row.length; k++) {
      const [x, y, c, f] = row[k];
      if (k) u += Math.hypot(x - row[k - 1][0], y - row[k - 1][1]);
      pos.push(x, y + 0.004 * e * f, z + (j < 3 ? 0.004 * e : j > nz - 3 ? -0.004 * e : 0));
      uv.push(u, z); col.push(c, c, c);
    }
  }
  const n = pos.length / 3, per = Math.round(n / (nz + 1));
  for (let j = 0; j < nz; j++) for (let k = 0; k < per - 1; k++) {
    const a = j * per + k, b = a + 1, c = a + per + 1, d = a + per;
    idx.push(a, d, b, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return thicken(g, thick);
}

/**
 * A stuffed cover for the beds' pillows and cushions (photos bed-1..4 of every room): two faces sewn at one seam,
 * full in the middle and rounding down to the seam, the sides drawn in by the stuffing so the corners stand out,
 * soft folds running in from the corners. Lies flat like the simulated models: w across (x), d along z, thickness t
 * (y), stuffing centred on the origin. A pillowcase adds a flat border (`flange`) and its open end (`flap`, at +x)
 * that hangs towards `droop` (a local direction, [y, z]). UVs in metres; vertex colours carry a light shade at
 * the seam and in the folds, centred on 1 so the cloth's colour stays the material's.
 * square: outline of the stuffing (higher = squarer); dome / round: the face profile (round 0.5 is a rounded
 * edge, lower is fuller); bow: how far the middle of each side draws in, as a share of t; corner: how much the
 * outline's corners are eased.
 */
export function coverGeometry(w, d, t, { nx = 26, nz = 18, square = 4, dome = 2.2, round = 0.5, bow = 0.3, flange = 0, flap = 0, crease = 0.004, folds = 6, lump = 0.06, seed = 1, droop = null, shade = 0.1, corner = 0.03 } = {}) {
  const xa = -w / 2 - flange, xb = w / 2 + flange + flap, za = -d / 2 - flange, zb = d / 2 + flange;
  const cx = (xa + xb) / 2, hx = (xb - xa) / 2, hz = (zb - za) / 2;
  const cl = (s) => 0.5 - 0.5 * Math.cos(Math.PI * s);       // rows bunch up at the edges, where the cover turns
  let r = (seed * 7919 + 13) % 233280;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const ph = Array.from({ length: 16 }, () => rnd() * Math.PI * 2);
  const n = nx * nz, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), col = new Float32Array(n * 6);
  const rc = 0.32 * Math.min(w, d);                             // reach of the corner folds
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const X0 = xa + (xb - xa) * cl(i / (nx - 1)), Z0 = za + (zb - za) * cl(j / (nz - 1));
    const ex = Math.abs(X0) / (w / 2), ez = Math.abs(Z0) / (d / 2);
    const e = Math.pow(Math.pow(ex, square) + Math.pow(ez, square), 1 / square);
    const hn = e < 1 ? Math.pow(1 - Math.pow(e, dome), round) : 0;
    // the stuffing draws the sides in
    const xn = (X0 - cx) / hx, zn = Z0 / hz;
    // and the outline's corners are eased (a sewn corner, not a point)
    const ce = 1 - corner * Math.pow(Math.abs(xn * zn), 6);
    const X = (X0 - xn * bow * t * (1 - zn * zn) * (flap ? 0.5 : 1)) * ce, Z = (Z0 - zn * bow * t * (1 - xn * xn)) * ce;
    // flat cloth outside the stuffing: two layers 2 mm apart closing at the outer edge, hanging under its weight
    const edge = Math.min(X0 - xa, xb - X0, Z0 - za, zb - Z0), skin = 0.002 * Math.min(1, edge / 0.006);
    const out = Math.max(0, X0 - w / 2, -w / 2 - X0, Z0 - d / 2, -d / 2 - Z0);
    const hang = droop ? out * out * 6 + 0.012 * Math.sin(Z0 * 13 + ph[15]) * Math.min(1, out / 0.06) : 0;
    const fade = Math.min(1, hn * 4);                            // folds vanish at the seam so the faces stay shut
    for (let f = 0; f < 2; f++) {
      const s = f ? -1 : 1, k = f * n + j * nx + i, o = f * 6;
      // corner folds: ridges fanning in from each corner of the stuffing
      let c = 0;
      for (let q = 0; q < 4; q++) {
        const sx = q & 1 ? 1 : -1, sz = q & 2 ? 1 : -1, dx = (X0 - sx * w / 2) * -sx, dz = (Z0 - sz * d / 2) * -sz;
        const rr = Math.hypot(dx, dz);
        if (rr > 3 * rc) continue;
        const a = Math.atan2(dz, dx);
        c += Math.exp(-rr / rc) * (1 - Math.exp(-rr / 0.025)) * Math.sin(a * folds * 2 + ph[q + o]);
      }
      const lumpy = 1 + lump * Math.sin(X0 * 9 + ph[4 + o]) * Math.sin(Z0 * 11 + ph[5 + o]);
      const y = s * Math.max(t / 2 * hn * lumpy + crease * c * fade, skin);
      pos[k * 3] = X; pos[k * 3 + 1] = y + (droop ? droop[0] * hang : 0); pos[k * 3 + 2] = Z + (droop ? droop[1] * hang : 0);
      uv[k * 2] = f ? xb - X : X - xa; uv[k * 2 + 1] = Z - za;
      const cc = Math.min(1.04, 1 + shade * (0.25 - Math.pow(1 - hn, 4) * (out ? 0.3 : 1) - 0.5 * Math.max(0, -c) * fade));
      col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = cc;
    }
  }
  const idx = [];
  for (let f = 0; f < 2; f++) for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = f * n + j * nx + i, b = a + 1, c = a + nx + 1, dd = a + nx;
    if (f === 0) idx.push(a, dd, b, b, dd, c); else idx.push(a, b, dd, b, c, dd);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// The bed head's cloth with vertex colours on (the covers carry their seam and fold shade). Unlike shadedCloth it
// keeps the material's shader hook: a plain clone dropped pbr()'s `grain` (the colour scan blended towards white),
// so the cushions rendered the dark scan at full strength, about 9 L darker than their material (cached per material).
const headMats = new WeakMap();
function headCloth(mat) {
  if (!headMats.has(mat)) {
    const m = mat.clone();
    m.defines = { ...m.defines, ...mat.defines }; m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey;
    m.vertexColors = true; headMats.set(mat, m);
  }
  return headMats.get(mat);
}

/** Turns `m` by `rot`, then moves it so its lowest point is at `y` and its front (largest z) at `zf` (or its back at `zb`). */
function restOn(m, { rot = [0, 0, 0], x = 0, y, zf, zb }) {
  m.rotation.set(...rot); m.position.set(0, 0, 0); m.updateMatrix();
  const p = m.geometry.attributes.position, v = new THREE.Vector3();
  let y0 = Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); y0 = Math.min(y0, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
  m.position.set(x, y - y0, zf != null ? zf - z1 : zb - z0);
  return m;
}

/**
 * The head of a bed: white pillows and two decorative cushions, as the photos show them (bed-1..4 of each room).
 * Pillows: long and soft in a pillowcase with a flat border, the case's open end hanging loose on the bed's outer
 * side (`flapSide`, local x). `propped` (rooms with rumpled bedding: Superior, Triple, Suite): one pillow stands
 * steeply against the headboard and a second lies in front of it; otherwise one pillow lies nearly flat (Standard).
 * Cushions: two, standing and leaning back on the pillows, the back one higher, the front one overlapping it.
 * `cushion` = [w, d, t] of each cushion; `square` cushions (the Suite's velvet) are plumper with a fuller face.
 * xs: [back, front] cushion x instead of the default small seed-dependent offsets; cushionZ: [back, front] z of the
 * cushions' fronts; cushionLean: [back, front] lean from upright (rad); pillowLean: the (propped) pillow's tilt.
 * zs: the bed's length scale (the Suite's 1.82 m bed), applied to the positions only so nothing is squashed.
 * Three meshes: the pillows (one merged geometry), the back and the front cushion (userData.cushion). Named 'bedHead'.
 */
export function bedHead(M, { w = 0.9, seed = 1, propped = false, cushions = 2, L = M.linen, C = M.cushion, C2 = C, flapSide = 1, cushion = propped ? [0.46, 0.31, 0.12] : [0.6, 0.4, 0.14], square = false, zs = 1, xs = null, pillowLean = propped ? 0.6 : 0.3, cushionLean = propped ? [0.25, 0.35] : [0.42, 0.36], cushionZ = propped ? [0.6, 0.8] : [0.56, 0.72] } = {}) {
  const g = new THREE.Group(); g.name = 'bedHead';
  const top = 0.555, fs = flapSide < 0 ? -1 : 1;
  // pillows: stuffing 0.75 wide in a case with a 1.5 cm border and a 7 cm open end; the case spans the bed's width
  const flap = 0.07, fl = 0.015, pw = w - 0.15;
  const pillow = (t, d, sd, rot, at, droop) => {
    const geo = coverGeometry(pw, d, t, { nx: 36, nz: 22, square: 5, dome: 2.4, round: 0.45, bow: 0.18, flange: fl, flap, crease: 0.006, folds: 4, lump: 0.08, seed: sd, droop, shade: 0.08 });
    if (fs < 0) { geo.scale(-1, 1, 1); const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const tmp = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = tmp; } geo.computeVertexNormals(); }
    const m = restOn(new THREE.Mesh(geo), { rot, x: -fs * (flap / 2) + at.x, ...at.r });
    m.updateMatrix();
    return geo.applyMatrix4(m.matrix);
  };
  // the open end hangs down: world down in the pillow's own frame, for a pillow tilted by a about x
  const down = (a) => [-Math.cos(a), Math.sin(a)];
  const parts = [];
  if (propped) {
    const b = 0.25;
    parts.push(pillow(0.17, 0.5, seed + 1, [pillowLean, 0, fs * 0.03], { x: 0, r: { y: top - 0.012, zb: 0.01 } }, down(pillowLean)));
    parts.push(pillow(0.13, 0.46, seed + 2, [b, 0, -fs * 0.02], { x: 0.01 * fs, r: { y: top - 0.015, zb: 0.12 } }, down(b)));
  } else {
    parts.push(pillow(0.16, 0.48, seed + 1, [pillowLean, 0, 0], { x: 0, r: { y: top - 0.012, zb: 0.02 } }, down(pillowLean)));
  }
  const pgeo = parts.length > 1 ? mergeGeometries(parts) : parts[0];
  // height of the pillows' top at z (around x), where a cushion standing there rests
  const surface = (z, x) => {
    const p = pgeo.attributes.position; let y = top;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 0.12 && Math.abs(p.getZ(i) - z) < 0.03) y = Math.max(y, p.getY(i));
    return y;
  };
  const pm = new THREE.Mesh(pgeo, headCloth(L));
  // cushions: standing, leaning back from upright, the back one resting on the pillows and sunk a little into them,
  // the front one on the bed in front of it
  const [cw, cd, ct] = cushion;
  const cgeo = (sd, s = 1) => coverGeometry(cw * s, cd * s, ct, square
    ? { nx: 24, nz: 22, square: 5, dome: 2.4, round: 0.4, bow: 0.14, corner: 0.05, crease: 0.004, folds: 5, lump: 0.05, seed: sd, shade: 0.08 }
    : { nx: 26, nz: 18, square: 6, dome: 3, round: 0.38, bow: 0.16, corner: 0.04, crease: 0.004, folds: 5, lump: 0.06, seed: sd, shade: 0.08 });
  const side = seed % 2 ? 1 : -1;                                 // the two beds' sets are not drilled copies
  const zb = cushionZ[0], zf = cushionZ[1];
  const xb = xs ? xs[0] : -0.03 * side, xf = xs ? xs[1] : 0.03 * side;
  if (cushions > 0) {
    const m = restOn(new THREE.Mesh(cgeo(seed + 3), headCloth(C)), { rot: [Math.PI / 2 - cushionLean[0], 0.05 * side, 0.02 * side], x: xb, y: surface(zb - 0.05, xb) - 0.03, zf: zb });
    m.position.z *= zs; m.userData.cushion = true; g.add(shadow(m));
  }
  if (cushions > 1) {
    const m = restOn(new THREE.Mesh(cgeo(seed + 5, 0.97), headCloth(C2)), { rot: [Math.PI / 2 - cushionLean[1], -0.06 * side, -0.015 * side], x: xf, y: surface(zf - 0.05, xf) - 0.02, zf });
    m.position.z *= zs; m.userData.cushion = true; g.add(shadow(m));
  }
  if (zs !== 1) { pgeo.scale(1, 1, zs); pgeo.computeVertexNormals(); }
  g.add(shadow(pm));
  return g;
}

/**
 * Single bed (default 90 x 195) on a white upholstered base with castors, as in
 * the hotel photos: duvet draped over three sides, turned-down sheet, pillows,
 * two chenille cushions, throw across the foot.
 * Options: linenMat, cushionMat, throwMat, baseMat (material names), cushions (0-2),
 * throw (false to hide), seed (varies the wrinkles), flapSide (local x side of the pillowcases' open end; by
 * default the bed's outer side, from its id bedA / bedB and rotation), head (options for bedHead: pillowLean,
 * cushion size, cushionLean, cushionZ, for a room whose photos differ).
 */
export function bed(M, { len = 1.95, w = 0.9, linenMat = 'linen', cushionMat = 'cushion', throwMat = 'throw', baseMat = 'whiteMatte', cushions = 2, throw: hasThrow = true, seed = 1, rumple: rmp = false, fold = 1, throwZ = 0, throwDepth = 0.46, id = '', rot = 0, flapSide, head = {} } = {}) {
  const g = new THREE.Group();
  const L = M[linenMat], C = M[cushionMat];
  contactShadow(g, w * 1.6, len * 1.18, -len * 0.08);
  rbox(g, M[baseMat], [w - 0.03, 0.22, len - 0.05], [0, 0.21, len / 2 + 0.005], 0.02);
  // upholstered base on chrome legs, castors at the foot (photo entrance-1)
  for (const [x, z, castor] of [[-w / 2 + 0.07, 0.12, 0], [w / 2 - 0.07, 0.12, 0], [-w / 2 + 0.07, len / 2, 0], [w / 2 - 0.07, len / 2, 0], [-w / 2 + 0.07, len - 0.12, 1], [w / 2 - 0.07, len - 0.12, 1]]) {
    if (castor) {
      cyl(g, M.chrome, 0.012, 0.012, 0.04, [x, 0.08, z], 12);
      bx(g, M.chrome, [x - 0.012, 0.045, z - 0.02], [x + 0.012, 0.06, z + 0.03]);
      cyl(g, M.dark, 0.024, 0.024, 0.018, [x, 0.025, z + 0.015], 16, [0, 0, Math.PI / 2]);
    } else cyl(g, M.chrome, 0.013, 0.011, 0.1, [x, 0.05, z], 12);
  }
  // mattress
  rbox(g, L, [w - 0.01, 0.22, len - 0.02], [0, 0.43, len / 2], 0.06);
  bedCover(M, { len, w, linenMat, throwMat, throw: hasThrow, seed, rumple: rmp, fold, throwZ, throwDepth }, g);
  // pillows and cushions (rumpled rooms prop the pillows up, as their photos show); the open end of the
  // pillowcases on the bed's outer side: bedA and bedB stand side by side, bedA at the smaller z
  const fs = flapSide ?? ((id === 'bedB') === (rot > 0) ? -1 : 1);
  const hd = bedHead(M, { w, seed, propped: rmp, cushions, L, C, flapSide: fs, ...head });
  // (inside the head group: the Triple's bed wrapper, which leaned, lowered and shrank the old cushions that were
  // the bed's own children, leaves these as they are; its photos are what set the propped defaults below)
  g.add(hd);
  return g;
}

/**
 * Duvet (draped over the sides and foot), turned-down sheet and throw. Used by
 * each bed, and on its own as one wide cover when two singles are pushed
 * together and made up as a double, as the hotel does.
 * Meshes are tagged userData.cover so the engine can swap them.
 */
export function bedCover(M, { len = 1.95, w = 0.9, linenMat = 'linen', throwMat = 'throw', throw: hasThrow = true, seed = 1, rumple: rmp = false, fold = 1, throwZ = 0, throwDepth = 0.46 } = {}, g = new THREE.Group()) {
  const R = (geo, o) => (rmp ? rumple(geo, { ...o, seed: seed + (o.s || 0) }) : geo);
  const sh = (m) => (rmp ? shadedCloth(m) : m);
  const L = M[linenMat], T = M[throwMat];
  const top = 0.555, dz0 = 0.5;
  // cloth-simulated duvet and throw (single 90 cm or double 180 cm) when available
  const A = ASSETS.bedding, tag = Math.abs(w - 1.8) < 0.05 ? 'double' : Math.abs(w - 0.9) < 0.05 ? 'single' : null;
  const sim = A && tag && Math.abs(len - 1.95) < 0.05;
  // with rumple: broader, deeper folds so the duvet reads as cloth, not a sheet
  // fold (opt-in per room, default 1): scales the simulated duvet's fold depth
  // and vertex shading for rooms whose photos show softer cotton
  const dgeo = sim ? R(A[`duvet_${tag}`], { amp: rmp ? 0.034 * fold : 0.02, freq: rmp ? 10 : 14, s: 1, shade: rmp ? 0.3 * fold : 0.22, side: rmp ? 1.5 : 1 }) : drapeGeometry({ x0: -w / 2 + 0.01, x1: w / 2 - 0.01, z0: dz0, z1: len - 0.01, top: top + 0.035, hang: 0.2, r: 0.07, sides: 'lrf', wrinkle: 0.006, seed });
  // the procedural duvet is a single sheet: give it a cloth thickness so its hem
  // reads as a folded edge, not a cut plane (the simulated one carries its own)
  const parts = [soft(g, sim ? sh(L) : L, sim ? dgeo : thicken(dgeo, 0.02))];
  // the runner and the sheet band lie ON the duvet: read its folds as a surface
  const surf = clothSampler(dgeo, w, len);
  // turned-down sheet roll (only with the procedural duvet; the pillows hide the simulated one's edge)
  if (!sim) parts.push(soft(g, L, new THREE.CapsuleGeometry(0.035, w - 0.02, 6, 16), [0, top + 0.03, dz0 + 0.02], [0, 0, Math.PI / 2]));
  // with rumple: the sheet turned down over the duvet top shows as a soft band
  // (photos): one piece of cloth following the duvet, rolled hems at both long
  // edges, its own thickness — no plank floating over the folds.
  if (sim && rmp) {
    parts.push(soft(g, sh(L), runnerGeometry({ w, len, z0: 0.51, z1: 0.85, surf, hemY: top, thick: 0.008, seed: seed + 5, sides: false })));
  }
  if (hasThrow) {
    // a woven runner across the foot: cloth laid on the duvet everywhere, turned
    // over both long edges of the bed and hanging against the sides, hemmed and
    // closed at the corners (the duvet stays visible beyond it, as in the photos)
    // where it lies: in the plain-made rooms (Doble Standard) right at the foot, as desk-1 shows from the foot end;
    // in the rumpled rooms set back from it, the duvet showing beyond (Triple alcove-1, room-1)
    const z1 = len - (rmp ? 0.26 : 0.03) - throwZ, z0 = z1 - throwDepth;
    parts.push(soft(g, rmp ? sh(T) : T, runnerGeometry({ w, len, z0, z1, surf, seed: seed + 7 })));
  }
  for (const p of parts) p.userData.cover = true;
  return g;
}

/** Wall-hung open box under the sockets: top, open shelf, floor showing beneath (photos bed-4, entrance-1). */
export function nightstand(M) {
  const g = new THREE.Group();
  contactShadow(g, 0.52, 0.5, -0.02);                                  // soft shadow on the floor under the box
  bx(g, M.sapeleH, [-0.21, 0.45, 0], [0.21, 0.48, 0.41]);               // top
  bx(g, M.sapele, [-0.21, 0.08, 0], [-0.19, 0.45, 0.4]);                // sides
  bx(g, M.sapele, [0.19, 0.08, 0], [0.21, 0.45, 0.4]);
  bx(g, M.sapeleH, [-0.19, 0.08, 0], [0.19, 0.105, 0.4]);               // bottom
  bx(g, M.sapele, [-0.19, 0.105, 0], [0.19, 0.45, 0.015]);              // back
  // the drawer is one moving part: click it and it slides out (engine: userData.interact)
  const dr = new THREE.Group(); g.add(dr);
  bx(dr, M.sapeleH, [-0.188, 0.33, 0.015], [0.188, 0.345, 0.385]);      // drawer floor
  bx(dr, M.sapele, [-0.19, 0.345, 0.385], [0.19, 0.45, 0.4]);           // closed drawer front (band)
  bx(dr, M.sapele, [-0.188, 0.345, 0.02], [-0.178, 0.43, 0.385]);       // drawer sides and back (seen only when open)
  bx(dr, M.sapele, [0.178, 0.345, 0.02], [0.188, 0.43, 0.385]);
  bx(dr, M.sapele, [-0.178, 0.345, 0.02], [0.178, 0.43, 0.03]);
  dr.userData.interact = { kind: 'slide', by: [0, 0, 0.17], dur: 0.5 };   // 17 cm: further, it ran into chairs standing beside the bed
  return g;
}

/** Dark rubber bumper rail on the wall beside the beds (photo entrance-1). */
export function bumperRail(M, { len = 1.9 } = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, len - 0.036, 6, 16), M.dark);
  m.rotation.z = Math.PI / 2; m.position.set(0, 0, 0.02); m.scale.set(1, 1, 0.8);
  g.add(shadow(m));
  return g;
}

/** Two-level wall shelf continuing the desk at the same height (photos desk-1, desk-2, bed-4). */
export function bench(M, { len = 0.5, top = 0.72, depth = 0.45 } = {}) {
  const g = new THREE.Group();
  const low = top - 0.2;
  bx(g, M.sapeleH, [-len / 2, top - 0.03, 0.03], [len / 2, top, depth]);                  // top, flush with the desk
  bx(g, M.sapeleH, [-len / 2 + 0.022, low - 0.025, 0.03], [len / 2, low, depth - 0.02]);  // lower shelf
  bx(g, M.sapele, [-len / 2, low - 0.025, 0.03], [-len / 2 + 0.022, top - 0.03, depth]);  // divider on the desk side
  return g;
}

/** Wall-hung desk: top with a short apron, end panel only a little way down (photo desk-1). */
export function desk(M, { len = 1.0, depth = 0.45, top = 0.72 } = {}) {
  const g = new THREE.Group();
  bx(g, M.sapeleH, [-len / 2, top - 0.03, 0.03], [len / 2, top, depth]);                 // top
  bx(g, M.sapele, [-len / 2, top - 0.1, depth - 0.022], [len / 2, top - 0.03, depth]);   // front apron
  bx(g, M.sapele, [-len / 2, top - 0.17, 0.03], [-len / 2 + 0.022, top - 0.03, depth]);  // free end, short
  return g;
}

// A bar swept along a path in a chair's side plane (z forwards, y up): a leg that turns into a rail, a post that bows.
// Its section is a ROUNDED rectangle (owner, 13 Nov 2026: "we lost the roundness of the chair's wood and legs"),
// shaded smoothly round the corners and along the bend. pts: [[z, y], ...]; wx its width across (x), wn its depth in
// the plane; scale: per-point factor on the section (tapered feet, rounded tops); r: the corner radius.
function sweptBar(pts, x, wx, wn, scale = null, r = 0.011) {
  const n = pts.length, SEG = 3, sec = [], pos = [], uv = [], idx = [];
  for (const [sa, sb, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, 1.5 * Math.PI]])
    for (let k = 0; k <= SEG; k++) { const a = a0 + (k / SEG) * Math.PI / 2; sec.push([sa, sb, Math.cos(a), Math.sin(a)]); }
  const m = sec.length;
  let run = 0; const dist = [0];
  for (let i = 1; i < n; i++) { run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); dist.push(run); }
  for (let i = 0; i < n; i++) {
    const [z, y] = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
    let tz = p1[0] - p0[0], ty = p1[1] - p0[1]; const L = Math.hypot(tz, ty) || 1; tz /= L; ty /= L;
    const nz = -ty, ny = tz, k = scale ? scale[i] : 1, hx = (wx / 2) * k, hn = (wn / 2) * k, rr = Math.min(r * k, hx * 0.92, hn * 0.92);
    for (let j = 0; j < m; j++) {
      const [sa, sb, c, sn] = sec[j], a = sa * (hx - rr) + rr * c, bb = sb * (hn - rr) + rr * sn;
      pos.push(x + a, y + ny * bb, z + nz * bb); uv.push(dist[i] * 2.5, j / m);
    }
  }
  // which way round faces outwards: one face's normal against its offset from the bar's centre line
  const V = (q) => [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]], A = V(0), Bq = V(1), C = V(m);
  const ux = Bq[0] - A[0], uy = Bq[1] - A[1], uz = Bq[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
  const out = (uy * vz - uz * vy) * (A[0] - x) + (uz * vx - ux * vz) * (A[1] - pts[0][1]) + (ux * vy - uy * vx) * (A[2] - pts[0][0]) > 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * m + j, b = i * m + (j + 1) % m, c = (i + 1) * m + j, d = (i + 1) * m + (j + 1) % m;
    if (out) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  for (const i of [0, n - 1]) {                                                            // end caps: a fan round the centre
    const base = pos.length / 3; pos.push(x, pts[i][1], pts[i][0]); uv.push(dist[i] * 2.5, 0.5);
    for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; if ((i === 0) === out) idx.push(base, b, a); else idx.push(base, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g.toNonIndexed();
}

/**
 * The rooms' orange chair, read off photo desk-1 (Doble Standard) enlarged, against the 0.72 m desk it stands at
 * (lead, 13 Nov 2026; the owner: "nice chair build, but we can add the curvy sticks it has"). A reddish-teak frame
 * of flat bars about 0.47 wide. The curvy sticks: each front leg turns through a round corner into the side seat
 * rail, one bent bar; each rear leg runs on up as the back post in one bowed bar, leaning back, with a rounded top.
 * Straight rails join the two sides at the front and the back. The orange seat is thick and domed with rounded
 * edges, lapping over the frame (its edge top at 0.46); the orange back pad lies against the front of the posts,
 * a little wider than the gap between them, hollowed towards the sitter, its lower edge sagging at the middle.
 * No knobs and no low stretchers: the photo shows neither. Two meshes (frame, upholstery).
 * arms: true (the Suite's bedroom chair, bed-1): the front legs run straight up to a flat arm that joins the post.
 */
export function chair(M, { seatMat = 'chair', frameMat = 'chairWood', arms = false } = {}) {
  const g = new THREE.Group();
  const F = M[frameMat], S = M[seatMat];
  contactShadow(g, 0.54, 0.54, 0);
  const hw = 0.218, zf = 0.2, zb = -0.2, rail = 0.335, railC = rail + 0.025, lean = 0.2;
  // four meshes, each tight round its own part (the chair check casts each mesh's box against the room: one mesh
  // for the whole frame would reach from the posts' tops to the front legs, straight through the desk it stands at)
  const frame = [], posts = [];
  const box = (list, size, pos, r, rot) => { const q0 = new RoundedBoxGeometry(size[0], size[1], size[2], 4, r), q = q0.index ? q0.toNonIndexed() : q0; if (rot) q.rotateX(rot); q.translate(...pos); list.push(q); return q; };
  // the bowed rear bar, foot to rounded top
  const rear = new THREE.CatmullRomCurve3([[zb - 0.014, 0], [zb - 0.004, 0.19], [zb, railC], [zb - 0.018, 0.55], [zb - 0.046, 0.69], [zb - 0.078, 0.8]].map(([z, y]) => new THREE.Vector3(0, y, z)));
  const rearPts = [], rearK = [], NRr = 22;
  for (let i = 0; i <= NRr; i++) { const t = i / NRr, p = rear.getPoint(t); rearPts.push([p.z, p.y]); rearK.push(t < 0.4 ? 0.86 + 0.14 * (t / 0.4) : 1); }
  { const [z, y] = rearPts[NRr], [z0, y0] = rearPts[NRr - 1], L = Math.hypot(z - z0, y - y0), dz = (z - z0) / L, dy = (y - y0) / L;   // the rounded top
    for (const [d, k] of [[0.006, 0.93], [0.011, 0.76], [0.0145, 0.45]]) { rearPts.push([z + dz * d, y + dy * d]); rearK.push(k); } }
  // the front bar: leg, round corner, side rail (arms: a straight leg up to the arm, and a separate straight rail)
  const R = 0.05, bend = [[zf, 0], [zf, 0.16], [zf, railC - R]], bendK = [0.84, 0.95, 1];
  for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; bend.push([zf - R + R * Math.cos(a), railC - R + R * Math.sin(a)]); bendK.push(1); }
  bend.push([zb + 0.012, railC]); bendK.push(1);
  for (const x of [-hw, hw]) {
    posts.push(sweptBar(rearPts, x, 0.03, 0.038, rearK));
    if (arms) {
      const fl = 0.635;
      frame.push(sweptBar([[zf, 0], [zf, 0.16], [zf, fl]], x, 0.032, 0.034, [0.84, 0.95, 1]));
      box(frame, [0.028, 0.05, zf - zb - 0.03], [x, railC, 0], 0.011);
      box(frame, [0.05, 0.026, 0.46], [x, fl + 0.01, -0.02], 0.012);                       // flat arm, front leg to back post
    } else frame.push(sweptBar(bend, x, 0.03, 0.034, bendK));
  }
  box(frame, [2 * hw - 0.03, 0.05, 0.028], [0, railC, zf - 0.006], 0.011);                // front rail
  box(frame, [2 * hw - 0.03, 0.05, 0.028], [0, railC, zb + 0.004], 0.011);                // back rail
  g.add(shadow(new THREE.Mesh(mergeGeometries(frame), F)));
  g.add(shadow(new THREE.Mesh(mergeGeometries(posts), F)));
  // seat: thick, domed, rounded edges, lapping over the frame
  { const sw = 2 * hw + 0.034, sd = zf - zb + 0.05, q = new RoundedBoxGeometry(sw, 0.078, sd, 5, 0.034), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 0) p.setY(i, y + 0.013 * (1 - (2 * x / sw) ** 2) * (1 - (2 * z / sd) ** 2)); }
    q.computeVertexNormals(); const s = q.index ? q.toNonIndexed() : q; s.translate(0, rail + 0.085, 0.012); g.add(shadow(new THREE.Mesh(s, S))); }
  // back pad: against the front of the posts, hollowed towards the sitter, the lower edge sagging at the middle
  { const pw = 2 * hw + 0.012, q = new RoundedBoxGeometry(pw, 0.255, 0.052, 5, 0.024), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), c = 1 - (2 * x / pw) ** 2; p.setZ(i, p.getZ(i) - 0.016 * c); if (y < 0) p.setY(i, y - 0.014 * c); }
    q.computeVertexNormals(); const s = q.index ? q.toNonIndexed() : q; s.rotateX(-lean); s.translate(0, 0.688, zb - 0.02); g.add(shadow(new THREE.Mesh(s, S))); }
  return g;
}

/**
 * The under-desk minibar (photo tv-1): black cabinet with a flush satin door,
 * grip slot and handle band. The door is a hinged part (click: it swings open on
 * its left edge) showing a white liner, two wire shelves and a door shelf with
 * the hotel's drinks: red cola cans, clear water bottles with blue caps, green
 * and brown beer bottles and a couple of beer cans. Plain colours and blank
 * label bands only — no brands, logos or lettering.
 * Local frame: cabinet x0..x1, floor to h, back z0, door front zf.
 */
export function minibar(M, { x0 = -0.56, x1 = -0.1, h = 0.69, z0 = 0.04, zf = 0.42, hinge = 'left' } = {}) {
  const g = new THREE.Group();
  const w = x1 - x0, t = 0.015, d = zf - z0;
  const box = (xa, ya, za, xb, yb, zb) => { const q = new THREE.BoxGeometry(xb - xa, yb - ya, zb - za); q.translate((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2); return q; };
  const merge = (geos, mat, parent = g) => { const m = new THREE.Mesh(mergeGeometries(geos), mat); parent.add(shadow(m)); return m; };
  // cabinet shell and white liner, each one mesh
  merge([box(x0, 0, z0, x1, h, z0 + t), box(x0, 0, z0, x0 + t, h, zf), box(x1 - t, 0, z0, x1, h, zf), box(x0, 0, z0, x1, t, zf), box(x0, h - t, z0, x1, h, zf)], M.black);
  merge([box(x0 + t, t, z0 + t, x1 - t, t + 0.004, zf), box(x0 + t, t, z0 + t, x0 + t + 0.004, h - t, zf), box(x1 - t - 0.004, t, z0 + t, x1 - t, h - t, zf), box(x0 + t, t, z0 + t, x1 - t, h - t, z0 + t + 0.004), box(x0 + t, h - t - 0.004, z0 + t, x1 - t, h - t, zf)], M.whiteMatte);
  // two wire shelves: side rails, cross wires and a front lip, one chrome mesh
  const wires = [];
  const wire = (r, len, x, y, z, alongX = true) => { const q = new THREE.CylinderGeometry(r, r, len, 6); if (alongX) q.rotateZ(Math.PI / 2); else q.rotateX(Math.PI / 2); q.translate(x, y, z); return q; };
  for (const sy of [0.24, 0.44]) {
    wires.push(wire(0.003, w - 2 * t, (x0 + x1) / 2, sy, z0 + t + 0.02), wire(0.003, w - 2 * t, (x0 + x1) / 2, sy, zf - 0.02));
    for (let i = 0; i < 6; i++) wires.push(wire(0.0025, d - t - 0.04, x0 + t + 0.03 + i * (w - 2 * t - 0.06) / 5, sy, (z0 + t + zf) / 2, false));
    wires.push(wire(0.003, w - 2 * t, (x0 + x1) / 2, sy + 0.015, zf - 0.02));
  }
  merge(wires, M.chrome);
  // drinks: plain bodies with blank label bands; merged per colour
  const red = [], label = [], water = [], cap = [], green = [], brown = [], beerCan = [];
  const can = (arr, x, y, z, r = 0.033, hh = 0.115) => { const q = new THREE.CylinderGeometry(r, r, hh, 12); q.translate(x, y + hh / 2, z); arr.push(q); const l = new THREE.CylinderGeometry(r + 0.0006, r + 0.0006, hh * 0.45, 12); l.translate(x, y + hh * 0.45, z); label.push(l); };
  const bottle = (arr, x, y, z, r, hh, neck) => {
    const b = new THREE.CylinderGeometry(r, r, hh, 12); b.translate(x, y + hh / 2, z); arr.push(b);
    const sh = new THREE.CylinderGeometry(neck, r, 0.03, 12); sh.translate(x, y + hh + 0.015, z); arr.push(sh);
    const n = new THREE.CylinderGeometry(neck, neck, 0.045, 10); n.translate(x, y + hh + 0.05, z); arr.push(n);
    const l = new THREE.CylinderGeometry(r + 0.0006, r + 0.0006, hh * 0.4, 12); l.translate(x, y + hh * 0.45, z); label.push(l);
  };
  const cz = (z0 + t + zf) / 2;
  for (const [i, x] of [x0 + 0.07, x0 + 0.15, x0 + 0.23].entries()) can(red, x, 0.445, cz - 0.04 + (i % 2) * 0.07);
  for (const x of [x0 + 0.07, x0 + 0.15, x0 + 0.23]) { const q = new THREE.CylinderGeometry(0.032, 0.032, 0.19, 12); q.translate(x, 0.245 + 0.095, cz); water.push(q); const c = new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10); c.translate(x, 0.245 + 0.20, cz); cap.push(c); const l = new THREE.CylinderGeometry(0.0326, 0.0326, 0.07, 12); l.translate(x, 0.245 + 0.08, cz); label.push(l); }
  bottle(green, x0 + 0.07, t, cz - 0.05, 0.03, 0.15, 0.011);
  bottle(green, x0 + 0.15, t, cz + 0.04, 0.03, 0.15, 0.011);
  bottle(brown, x0 + 0.23, t, cz - 0.04, 0.03, 0.15, 0.011);
  bottle(brown, x0 + 0.31, t, cz + 0.03, 0.03, 0.15, 0.011);
  can(beerCan, x0 + 0.31, t, cz - 0.06, 0.033, 0.115);
  can(beerCan, x0 + 0.38, t, cz + 0.02, 0.033, 0.115);
  const drinkMat = (color, rough, extra) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  merge(red, drinkMat('#b0202a', 0.35, { metalness: 0.4 }));
  merge(beerCan, drinkMat('#c8a23a', 0.35, { metalness: 0.4 }));
  merge(label, drinkMat('#efe9dc', 0.6));
  merge(water, drinkMat('#dfe9ea', 0.15, { transparent: true, opacity: 0.45 }));
  merge(cap, drinkMat('#2e6fb5', 0.4));
  merge(green, drinkMat('#2e6b34', 0.25));
  merge(brown, drinkMat('#5a3a1e', 0.25));
  // the door: hinged on one vertical edge, swings out into the room. hinge 'right'
  // mirrors it (the Triple's wardrobe box stands past the left edge's swing).
  const s = hinge === 'right' ? -1 : 1;
  const door = new THREE.Group(); door.position.set(s > 0 ? x0 : x1, 0, zf); g.add(door);
  const dw = w - 0.01;
  const db = (xa, xb, ya, yb, za, zb) => box(Math.min(s * xa, s * xb), ya, za, Math.max(s * xa, s * xb), yb, zb);
  merge([db(0.005, dw, 0.01, h - 0.085, 0, 0.018), db(0, dw, h - 0.07, h, 0.0, 0.03)], M.blackSatin, door);
  merge([db(0.005, dw, h - 0.085, h - 0.07, 0, 0.012)], M.dark, door);
  merge([db(dw / 2 - 0.04, dw / 2 + 0.04, h - 0.04, h - 0.03, 0.027, 0.0275)], M.alu, door);
  // door liner and its shelf with two cans (they travel with the door)
  merge([db(0.005, dw, 0.01, h - 0.085, -0.004, 0), db(0.02, dw - 0.02, 0.2, 0.215, -0.05, -0.004), db(0.02, dw - 0.02, 0.215, 0.245, -0.05, -0.042)], M.whiteMatte, door);
  const dred = [], dlabel = [];
  for (const x of [0.09, 0.17]) { const q = new THREE.CylinderGeometry(0.033, 0.033, 0.115, 12); q.translate(s * x, 0.215 + 0.0575, -0.028); dred.push(q); const l = new THREE.CylinderGeometry(0.0336, 0.0336, 0.05, 12); l.translate(s * x, 0.215 + 0.05, -0.028); dlabel.push(l); }
  merge(dred, drinkMat('#b0202a', 0.35, { metalness: 0.4 }), door);
  merge(dlabel, drinkMat('#efe9dc', 0.6), door);
  door.userData.interact = { kind: 'hinge', to: s * -THREE.MathUtils.degToRad(100), axis: 'y', label: { es: 'Minibar', ca: 'Minibar', en: 'Minibar' } };
  return g;
}

/** Maple TV wall: panel, desk shelf, minibar, cube stool, flat TV. */
export function tvUnit(M, { w = 1.4, h = 2.3, depth = 0.45, tvScale = 1 } = {}) {
  const g = new THREE.Group();
  bx(g, M.maple, [-w / 2, 0, 0], [w / 2, h, 0.03]);
  bx(g, M.mapleH, [-w / 2, 0.72, 0.03], [w / 2, 0.76, depth]);
  bx(g, M.maple, [w / 2 - 0.03, 0, 0.03], [w / 2, 0.72, depth]);
  // minibar (photo tv-1): black cabinet under the desk, its door opens on a click
  const m0 = -w / 2 + 0.04, m1 = -w / 2 + 0.5, mf = depth - 0.03;
  g.add(minibar(M, { x0: m0, x1: m1, h: 0.69, z0: 0.04, zf: mf }));
  // open box stool tucked under the desk, its top just below the desk top (photo tv-1)
  const sx0 = 0.03, sx1 = 0.55, sz1 = depth + 0.04, st = 0.69;
  bx(g, M.mapleH, [sx0, st - 0.03, 0.06], [sx1, st, sz1]);
  bx(g, M.maple, [sx0, 0, 0.06], [sx0 + 0.025, st - 0.03, sz1]);
  bx(g, M.maple, [sx1 - 0.025, 0, 0.06], [sx1, st - 0.03, sz1]);
  bx(g, M.maple, [sx0 + 0.025, 0, 0.06], [sx1 - 0.025, st - 0.03, 0.08]);   // back
  // TV remote lying on the stool (photo tv-1)
  rbox(g, M.black, [0.045, 0.018, 0.17], [0.3, st + 0.01, 0.3], 0.008, [0, 0.4, 0]);
  // TV (photo tv-1): gloss black frame, silver curved strip with the brand
  // along the bottom, slim back, short neck on an oval black base.
  // tvScale: room-config size trim (the triple's screen is a little smaller)
  {
    const tv = new THREE.Group(); tv.position.set(0, 0.76, 0.2); tv.scale.setScalar(tvScale); g.add(tv);
    const b = cyl(tv, M.blackGloss, 0.17, 0.175, 0.014, [0, 0.007, 0], 40); b.scale.z = 0.6;
    bx(tv, M.blackGloss, [-0.035, 0.014, -0.01], [0.035, 0.05, 0.015]);                // short neck
    rbox(tv, M.blackGloss, [0.74, 0.44, 0.035], [0, 0.305, 0], 0.008);                 // ~60% of the desk's width
    rbox(tv, M.black, [0.56, 0.3, 0.05], [0, 0.305, -0.035], 0.03);                    // back housing
    rbox(tv, M.alu, [0.745, 0.05, 0.04], [0, 0.075, 0.005], 0.016);                    // silver strip
    bx(tv, M.dark, [-0.04, 0.072, 0.025], [0.04, 0.08, 0.0255], false);                // brand
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.395), M.screen);
    screen.position.set(0, 0.315, 0.0181);
    tv.add(screen);
    return { group: g, screen };
  }
}

/** Plain wall cladding panel (e.g. the tall maple panel beside the TV). */
export function panel(M, { w = 0.8, h = 2.3, depth = 0.03, mat = 'maple', seam = true } = {}) {
  const g = new THREE.Group();
  bx(g, M[mat], [-w / 2, 0, 0], [w / 2, h, depth]);
  if (seam) bx(g, M.grey, [w / 2 - 0.004, 0.02, depth], [w / 2, h - 0.02, depth + 0.002], false);
  return g;
}

/**
 * Wardrobe. With `interior: true` it is built as a real cabinet that opens:
 * returns { group, doors } where each door is a hinge group with
 * userData.open = its open angle. Inside: hat shelf, hanging rail with
 * hangers, and a low shelf with the room safe.
 */
export function wardrobe(M, { w = 1.0, h = 2.4, depth = 0.58, mat = 'maple', interior = false } = {}) {
  if (interior) return openWardrobe(M, { w, h, depth, mat });
  const g = new THREE.Group();
  bx(g, M[mat], [-w / 2, 0, 0], [w / 2, h, depth]);
  bx(g, M.grey, [-0.003, 0.02, depth], [0.003, h - 0.02, depth + 0.002], false);
  bx(g, M.chrome, [-0.06, 0.9, depth], [-0.045, 1.25, depth + 0.03]);
  bx(g, M.chrome, [0.045, 0.9, depth], [0.06, 1.25, depth + 0.03]);
  return g;
}

export function radiator(M, { w = 0.55 } = {}) {
  const g = new THREE.Group();
  const n = 8, cw = w / n;
  for (let i = 0; i < n; i++) rbox(g, M.whiteMatte, [cw * 0.7, 0.62, 0.08], [-w / 2 + cw * (i + 0.5), 0.45, 0.07], 0.015);
  bx(g, M.whiteMatte, [-w / 2, 0.2, 0.05], [w / 2, 0.23, 0.09]);
  bx(g, M.whiteMatte, [-w / 2, 0.68, 0.05], [w / 2, 0.71, 0.09]);
  bx(g, M.sapeleH, [-w / 2 - 0.06, 0.8, 0], [w / 2 + 0.06, 0.83, 0.16]);
  // chrome valves at both ends (photo tv-1)
  for (const s of [-1, 1]) {
    cyl(g, M.chrome, 0.012, 0.012, 0.05, [s * (w / 2 + 0.025), 0.66, 0.07], 12, [0, 0, Math.PI / 2]);
    cyl(g, M.chrome, 0.016, 0.016, 0.03, [s * (w / 2 + 0.055), 0.66, 0.07], 16, [0, 0, Math.PI / 2]);
  }
  return g;
}

/** Small white reading spot, as in the hotel photos: round rose, short stem, tilted head. */
export function wallSpot(M) {
  const g = new THREE.Group();
  cyl(g, M.plastic, 0.026, 0.032, 0.014, [0, 0, 0.007], 24, [Math.PI / 2, 0, 0]); // wall rose
  cyl(g, M.plastic, 0.007, 0.009, 0.045, [0, -0.012, 0.028], 12, [1.05, 0, 0]);   // stem, tipped down
  const head = new THREE.Group();
  head.position.set(0, -0.028, 0.05);
  head.rotation.x = -0.62;
  rbox(head, M.plastic, [0.05, 0.034, 0.046], [0, 0, 0], 0.012);
  const bezel = cyl(head, M.alu, 0.016, 0.018, 0.006, [0, -0.018, 0], 20, [0, 0, 0]);
  bezel.castShadow = false;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 24), M.lampGlow);
  lens.position.set(0, -0.0215, 0); lens.rotation.x = Math.PI / 2;
  head.add(lens);
  g.add(head);
  return { group: g, head, lens };
}

/** Short aluminium cylinder wall light, glowing up and down (photo desk-1, above the desk). */
export function wallCylinder(M) {
  const g = new THREE.Group();
  bx(g, M.alu, [-0.012, -0.012, 0], [0.012, 0.012, 0.03]);
  cyl(g, M.alu, 0.034, 0.034, 0.1, [0, 0, 0.065], 32);
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), M.lampGlowSoft);
    lens.rotation.x = s * Math.PI / 2; lens.position.set(0, s * 0.0505, 0.065);
    g.add(lens);
  }
  return g;
}

export function downlight(M) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 20), M.plastic);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), M.lampGlow);
  lens.rotation.x = Math.PI / 2; lens.position.y = -0.006;
  g.add(ring, lens);
  return { group: g, lens };
}

export function acUnit(M) {
  const g = new THREE.Group();
  rbox(g, M.plastic, [0.8, 0.26, 0.2], [0, 0, 0.1], 0.03);
  bx(g, M.grey, [-0.36, -0.12, 0.17], [0.36, -0.1, 0.19], false);
  return g;
}

/**
 * Door lever modelled in Blender (tools/door-hardware.py, assets/models/door-hardware.glb; the engine loads it into
 * ASSETS.hardware): a satin tube on a round rose, bent through a quarter turn, closed by a coloured end cap, as on the
 * hotel's room doors (Triple room-1 and beds-1: black cap; Suite door-1: green cap). Placed with the rose's centre at
 * [x, y, z] on a face of the leaf: face 1 stands out towards +z, -1 towards -z; dir 1 runs the arm towards +x, -1 -x
 * (towards the hinge). Without the model, the flat bar it replaces. 21 Nov 2026 (owner: "use Blender" for the doors).
 */
export function leverHandle(parent, M, { x = 0, y = 1.0, z = 0, face = 1, dir = 1, cap = 'black', metal = 'chrome' } = {}) {
  const A = ASSETS.hardware;
  if (!A) {
    const x0 = dir > 0 ? x : x - 0.06;
    return bx(parent, M[metal] || M.chrome, [x0, y - 0.01, face > 0 ? z : z - 0.04], [x0 + 0.06, y + 0.01, face > 0 ? z + 0.04 : z]);
  }
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // the lever is round about its own arm, so turning it half a turn about x, y or z gives every face and direction
  if (face < 0 && dir > 0) g.rotation.x = Math.PI;
  else if (face > 0 && dir < 0) g.rotation.z = Math.PI;
  else if (face < 0 && dir < 0) g.rotation.y = Math.PI;
  g.add(shadow(new THREE.Mesh(A.lever, M[metal] || M.chrome)), shadow(new THREE.Mesh(A.leverCap, M[cap] || M.black)));
  parent.add(g);
  return g;
}

/** Barrel-hinge knuckles (tools/door-hardware.py) on a leaf's hinge edge, at [x, z], three up a leaf h high. */
export function hingeKnuckles(parent, M, { x = 0, z = 0, h = 2.03, metal = 'chrome' } = {}) {
  const A = ASSETS.hardware;
  if (!A) return;
  for (const y of [0.24, h / 2 + 0.12, h - 0.2]) {
    const k = shadow(new THREE.Mesh(A.hinge, M[metal] || M.chrome), false);
    k.position.set(x, y, z);
    parent.add(k);
  }
}

export function door(M, { w = 0.86, h = 2.05, mat = 'wenge', frame = true, hinge = 'left', swing = 1, openTo = 100, cap = 'black' } = {}) {
  // The leaf hangs on its hinge edge and can be clicked open (docs/INTERIORS_V2.md, part 4).
  // hinge: 'left' | 'right' as seen from the room side (+z); swing: 1 opens into the room, -1 outwards; openTo: degrees.
  const g = new THREE.Group();
  const side = hinge === 'right' ? 1 : -1;
  const leaf = new THREE.Group();
  leaf.position.set(side * w / 2, 0, 0);
  const x0 = side < 0 ? 0 : -w, x1 = side < 0 ? w : 0, hx = side < 0 ? w - 0.12 : -w + 0.06;
  // the leaf hangs with a real gap all round: built exactly as wide as its opening, its edges lay in the plane of the
  // frame's and the wall's reveal and the two flickered in dots (the owner's "visual bugs" on door edges, 13 Nov 2026)
  bx(leaf, M[mat], [x0 + 0.003, 0.005, -0.02], [x1 - 0.003, h - 0.003, 0.02]);
  // levers on both faces near the free edge, arms towards the hinge (room-1, beds-1)
  const rx = side < 0 ? w - 0.065 : -w + 0.065, dir = side < 0 ? -1 : 1;
  for (const f of [1, -1]) leverHandle(leaf, M, { x: rx, y: 1.0, z: f * 0.02, face: f, dir, cap });
  leaf.userData.interact = { kind: 'hinge', to: side * swing * THREE.MathUtils.degToRad(openTo), label: { es: 'Puerta', ca: 'Porta', en: 'Door' } };
  g.add(leaf);
  // hinge knuckles on the side the leaf opens towards, at its hinge edge
  hingeKnuckles(g, M, { x: side * w / 2, z: swing * 0.027, h });
  if (frame) {
    // inner faces 2 mm into the opening, not flush with it (flush, they flickered against the wall's reveal)
    bx(g, M[mat], [-w / 2 - 0.05, 0, -0.03], [-w / 2 + 0.002, h + 0.05, 0.04]);
    bx(g, M[mat], [w / 2 - 0.002, 0, -0.03], [w / 2 + 0.05, h + 0.05, 0.04]);
    bx(g, M[mat], [-w / 2 - 0.05, h - 0.002, -0.03], [w / 2 + 0.05, h + 0.05, 0.04]);
  }
  return g;
}

/** Pocket sliding bathroom door (dark wood), shown open inside the wall. */
export function slidingDoor(M, { w = 0.75, h = 2.05, knob = true } = {}) {
  const g = new THREE.Group();
  bx(g, M.wenge, [-w / 2 + 0.003, 0.005, -0.02], [w / 2 - 0.003, h - 0.003, 0.02]);   // clear of its opening's edges all round (see door)
  if (knob) {
    // round teal pull on both faces near the leading edge (photo bath-3)
    for (const s of [-1, 1]) {
      const k = cyl(g, M.teal, 0.032, 0.035, 0.012, [w / 2 - 0.09, 1.0, s * 0.026], 28, [Math.PI / 2, 0, 0]);
      k.scale.set(1, 1, 0.75);
    }
  }
  return g;
}

/**
 * Hinged bathroom door leaf standing open into the bathroom (Doble Standard bath-1 + bath-3, round two, 13 Nov 2026):
 * bath-1 shows the open leaf almost edge-on at its left edge, about 0.8 m in, its round pull's stem pointing back at
 * the camera; the strike plate sits on the near jamb by the bathroom face. Local frame: the opening runs along x
 * (width w, centred), the leaf's plane is z = 0 (thickness t), it swings towards -z. hinge: 'left' (local -x) or
 * 'right'. open: degrees (0 = shut). The pivot is the leaf's -z corner, so it swings clear of its own jamb. No frame:
 * a room lines its reveal itself. Click it to shut or open.
 */
export function bathDoor(M, { w = 0.75, h = 2.03, t = 0.045, open = 90, hinge = 'left', mat = 'wenge', knob = true } = {}) {
  const g = new THREE.Group();
  const s = hinge === 'right' ? -1 : 1;
  const leaf = new THREE.Group();
  leaf.position.set(-s * w / 2, 0, -t / 2);
  // a real gap all round (flush edges flickered against their frames)
  bx(leaf, M[mat], [Math.min(0, s * w) + 0.003, 0.005, 0], [Math.max(0, s * w) - 0.003, h - 0.003, t]);
  if (knob) {
    // round teal pull on a short chrome stem, both faces, near the free edge, 1.0 high (bath-1, bath-3)
    const kx = s * (w - 0.075);
    for (const [z0, dir] of [[t, 1], [0, -1]]) {
      cyl(leaf, M.chrome, 0.009, 0.011, 0.045, [kx, 1.0, z0 + dir * 0.0225], 14, [Math.PI / 2, 0, 0]);
      cyl(leaf, M.teal, 0.036, 0.038, 0.022, [kx, 1.0, z0 + dir * 0.056], 28, [Math.PI / 2, 0, 0]);
    }
  }
  leaf.rotation.y = s * THREE.MathUtils.degToRad(open);
  leaf.userData.interact = { kind: 'hinge', to: 0, label: { es: 'Puerta del baño', ca: 'Porta del bany', en: 'Bathroom door' } };
  g.add(leaf);
  return g;
}

/** Terrace door: aluminium frame, two glazed leaves. */
export function terraceDoor(M, { w = 1.4, h = 2.2 } = {}) {
  const g = new THREE.Group();
  const f = 0.05;
  bx(g, M.alu, [-w / 2, 0, -0.04], [w / 2, f, 0.04]);
  bx(g, M.alu, [-w / 2, h - f, -0.04], [w / 2, h, 0.04]);
  bx(g, M.alu, [-w / 2, 0, -0.04], [-w / 2 + f, h, 0.04]);
  bx(g, M.alu, [w / 2 - f, 0, -0.04], [w / 2, h, 0.04]);
  bx(g, M.alu, [-0.03, 0, -0.03], [0.03, h, 0.03]);
  for (const s of [-1, 1]) {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w / 2 - f - 0.03, h - 2 * f), M.glass);
    glass.position.set(s * (w / 4 + 0.0), h / 2, 0);
    glass.userData.noOcclude = true;
    g.add(glass);
    bx(g, M.chrome, [s * 0.06 - 0.008, 1.0, 0.03], [s * 0.06 + 0.008, 1.15, 0.05]);
  }
  return g;
}

function openWardrobe(M, { w, h, depth, mat }) {
  const g = new THREE.Group();
  const D = M[mat], t = 0.02;
  bx(g, D, [-w / 2, 0, 0], [w / 2, h, t]);                                   // back
  bx(g, D, [-w / 2, 0, t], [-w / 2 + t, h, depth - t]);                      // sides
  bx(g, D, [w / 2 - t, 0, t], [w / 2, h, depth - t]);
  bx(g, D, [-w / 2 + t, h - t, t], [w / 2 - t, h, depth - t]);               // top
  bx(g, D, [-w / 2 + t, 0, t], [w / 2 - t, 0.08, depth - t]);                // bottom
  bx(g, D, [-w / 2 + t, h - 0.34, t], [w / 2 - t, h - 0.32, depth - t]);     // hat shelf
  bx(g, D, [-w / 2 + t, 0.5, t], [w / 2 - t, 0.52, depth - t]);              // low shelf
  cyl(g, M.chrome, 0.012, 0.012, w - 2 * t, [0, h - 0.44, depth / 2], 10, [0, 0, Math.PI / 2]);
  for (const x of [-0.22, -0.1, 0.04, 0.16]) {                               // hangers
    cyl(g, M.chrome, 0.003, 0.003, 0.06, [x, h - 0.47, depth / 2], 6);
    bx(g, M.sapeleH, [x - 0.008, h - 0.53, depth / 2 - 0.2], [x + 0.008, h - 0.5, depth / 2 + 0.2]);
  }
  // the room safe on the low shelf: dark steel box, keypad, handle
  const sd = Math.min(0.32, depth - 0.1), sz0 = t + 0.02, sz1 = sz0 + sd, sy = 0.52;
  bx(g, M.safe, [-0.21, sy, sz0], [0.21, sy + 0.27, sz1]);
  bx(g, M.black, [0.07, sy + 0.08, sz1], [0.17, sy + 0.21, sz1 + 0.004], false);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
    bx(g, M.grey, [0.085 + i * 0.028, sy + 0.1 + j * 0.03, sz1 + 0.004], [0.1 + i * 0.028, sy + 0.115 + j * 0.03, sz1 + 0.007], false);
  cyl(g, M.chrome, 0.018, 0.018, 0.025, [-0.06, sy + 0.135, sz1 + 0.012], 16, [Math.PI / 2, 0, 0]);
  // doors on hinges at the outer edges, swinging out
  const doors = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(s * w / 2, 0, depth);
    const a = 0, b = -s * (w / 2 - 0.002);
    bx(hinge, D, [Math.min(a, b), 0.01, -t], [Math.max(a, b), h - 0.01, 0]);
    const hx = -s * (w / 2 - 0.06);
    bx(hinge, M.chrome, [hx - 0.0075, 0.9, 0], [hx + 0.0075, 1.25, 0.03]);
    hinge.userData.open = s * 1.75;   // ~100° outwards
    g.add(hinge);
    doors.push(hinge);
  }
  return { group: g, doors };
}

// ---------- small fittings ----------
/**
 * Wall plate with switch / socket modules in a row (photos bed-2, desk-1:
 * white plates on the wood panelling by the nightstands).
 * modules: e.g. ['switch', 'socket', 'socket'].
 */
export function socketPlate(M, { modules = ['socket', 'socket'] } = {}) {
  const g = new THREE.Group();
  const s = 0.082, x0 = -(modules.length * s) / 2;
  modules.forEach((kind, i) => {
    const cx = x0 + s * (i + 0.5);
    bx(g, M.socket, [cx - s / 2 + 0.001, -0.041, 0], [cx + s / 2 - 0.001, 0.041, 0.01]);
    if (kind === 'socket') {
      cyl(g, M.socketIn, 0.024, 0.024, 0.004, [cx, 0, 0.011], 24, [Math.PI / 2, 0, 0]);
      for (const dx of [-0.01, 0.01]) cyl(g, M.black, 0.0025, 0.0025, 0.002, [cx + dx, 0, 0.0135], 8, [Math.PI / 2, 0, 0]);
    } else {
      bx(g, M.socket, [cx - 0.022, -0.026, 0.01], [cx + 0.022, 0.026, 0.017]).userData.lightSwitch = true;   // rocker
    }
  });
  return g;
}

/** Room thermostat / AC control panel. */
export function thermostat(M) {
  const g = new THREE.Group();
  bx(g, M.socket, [-0.045, -0.06, 0], [0.045, 0.06, 0.016]);
  bx(g, M.black, [-0.03, 0.0, 0.016], [0.03, 0.035, 0.018], false);
  for (const dx of [-0.018, 0, 0.018]) cyl(g, M.grey, 0.006, 0.006, 0.004, [dx, -0.03, 0.018], 12, [Math.PI / 2, 0, 0]);
  return g;
}

/** Ceiling smoke detector (place at the ceiling height, y = room height). */
export function smokeDetector(M) {
  const g = new THREE.Group();
  cyl(g, M.plastic, 0.055, 0.06, 0.035, [0, -0.0175, 0], 28);
  cyl(g, M.grey, 0.004, 0.004, 0.002, [0.03, -0.036, 0], 8);
  return g;
}

/**
 * Curtain panel gathered in soft folds, hanging from a rail (back on z = 0,
 * front +z, width along x). `w` is the gathered width, `folds` the wave count.
 */
export function curtain(M, { w = 0.35, h = 2.25, folds = 5, depth = 0.05, rail = true, railLen = 0, railX = 0, mat = 'curtain' } = {}) {
  const g = new THREE.Group();
  const nx = folds * 8, ny = 24;
  const geo = new THREE.PlaneGeometry(w, h, nx, ny);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const u = x / w + 0.5, v = y / h + 0.5;               // v = 0 at the hem
    const t = u * folds * Math.PI * 2;
    // a second harmonic so the folds are not a perfect sine
    const wave = Math.sin(t) * 0.78 + Math.sin(t * 2.05 + 0.7) * 0.22;
    const flare = 1 + 0.62 * (1 - v);                    // folds open toward the hem
    const sag = 0.018 * (1 - v) * (1 - Math.abs(wave));  // the valleys hang lower
    p.setZ(i, 0.045 + wave * depth * 0.55 * flare);
    p.setY(i, y - sag);
    uv.setXY(i, u * w * 2.4, v * h);
  }
  geo.translate(0, h / 2, 0);
  geo.computeVertexNormals();
  const cloth = M[mat].clone();
  cloth.side = THREE.DoubleSide;
  const clothMesh = shadow(new THREE.Mesh(geo, cloth)); g.add(clothMesh);
  g.userData.drawPart = clothMesh;   // what a click draws along the rail (engine: interact kind 'draw')
  if (rail) {
    const L = railLen || w;
    cyl(g, M.alu, 0.01, 0.01, L, [railX, h + 0.03, 0.06], 12, [0, 0, Math.PI / 2]);
  }
  return g;
}

// ---------- bathroom ----------
/**
 * fixtures: which end (local x) has the mixer, shower rail and glass screen.
 * mixerOn: 'end' (on the end wall) or 'back' (on the long back wall near that
 * end, with the grab bar on the opposite end wall).
 */
export function bathtub(M, { len = 1.6, w = 0.72, h = 0.55, fixtures = 'left', mixerOn = 'end' } = {}) {
  const g = new THREE.Group();
  contactShadow(g, len * 1.05, w * 1.15, -0.04);
  const r = 0.07;
  // shell and rim pieces meet edge to edge, never overlapping: overlapping
  // faces in the same plane flicker ("z-fighting") as the camera moves
  const rb = h - 0.03;                                                      // rim underside
  // front panel set 2.5 cm back under the rim, so the rim overhangs with a shadow line (photo bath-1)
  bx(g, M.ceramic, [-len / 2 + 0.02, 0, w - 0.045], [len / 2 - 0.02, rb, w - 0.025]);   // front apron
  bx(g, M.ceramic, [-len / 2, 0, 0], [-len / 2 + 0.02, rb, w - 0.025]);     // end panels
  bx(g, M.ceramic, [len / 2 - 0.02, 0, 0], [len / 2, rb, w - 0.025]);
  bx(g, M.ceramic, [-len / 2, rb, 0], [len / 2, h, r]);                    // rim: back, front
  bx(g, M.ceramic, [-len / 2, rb, w - r], [len / 2, h, w]);
  bx(g, M.ceramic, [-len / 2, rb, r], [-len / 2 + r, h, w - r]);           // rim: ends
  bx(g, M.ceramic, [len / 2 - r, rb, r], [len / 2, h, w - r]);
  bx(g, M.ceramicIn, [-len / 2 + r, 0.12, r], [len / 2 - r, 0.14, w - r]); // basin floor
  bx(g, M.ceramicIn, [-len / 2 + r, 0.14, r], [len / 2 - r, h - 0.03, r + 0.01]);
  bx(g, M.ceramicIn, [-len / 2 + r, 0.14, w - r - 0.01], [len / 2 - r, h - 0.03, w - r]);
  bx(g, M.ceramicIn, [-len / 2 + r, 0.14, r], [-len / 2 + r + 0.01, h - 0.03, w - r]);
  bx(g, M.ceramicIn, [len / 2 - r - 0.01, 0.14, r], [len / 2 - r, h - 0.03, w - r]);
  // hydromassage jets
  for (const x of [-0.35, 0.1, 0.45]) {
    cyl(g, M.chrome, 0.025, 0.025, 0.012, [x, 0.3, r + 0.015], 16, [Math.PI / 2, 0, 0]);
    cyl(g, M.chrome, 0.025, 0.025, 0.012, [x, 0.3, w - r - 0.015], 16, [Math.PI / 2, 0, 0]);
  }
  // fixtures at one end: mixer + slide rail with hand shower on the end
  // wall, hinged glass screen standing on the front rim (as in the photos)
  const s = fixtures === 'right' ? 1 : -1, e = s * len / 2;       // end-wall plane
  const span = (a, b) => [Math.min(e - s * a, e - s * b), Math.max(e - s * a, e - s * b)];
  if (mixerOn === 'back') {
    // exposed bar mixer with two knobs, slide rail beside it towards the
    // end, the handset clipped at the top and hanging on the right (photo bath-1)
    const mx = e - s * 0.24, rx = e - s * 0.1;
    cyl(g, M.chrome, 0.022, 0.022, 0.2, [mx, 0.82, 0.06], 20, [0, 0, Math.PI / 2]);
    for (const k of [-1, 1]) {
      cyl(g, M.chrome, 0.014, 0.014, 0.05, [mx + k * 0.065, 0.82, 0.025], 12, [Math.PI / 2, 0, 0]);   // wall legs
      cyl(g, M.chrome, 0.026, 0.026, 0.035, [mx + k * 0.115, 0.82, 0.06], 20, [0, 0, Math.PI / 2]);   // knobs
    }
    cyl(g, M.chrome, 0.012, 0.009, 0.1, [mx, 0.79, 0.1], 12, [Math.PI / 2 + 0.4, 0, 0]);               // spout
    cyl(g, M.chrome, 0.011, 0.011, 0.75, [rx, 1.4, 0.03], 12);                                          // slide rail
    for (const y of [1.03, 1.77]) cyl(g, M.chrome, 0.016, 0.016, 0.03, [rx, y, 0.015], 14, [Math.PI / 2, 0, 0]);
    bx(g, M.chrome, [rx - 0.02, 1.7, 0.03], [rx + 0.02, 1.74, 0.06]);                                   // holder
    const head = new THREE.Group(); head.position.set(rx + s * 0.03, 1.75, 0.09); head.rotation.set(0.5, 0, -s * 0.55);
    cyl(head, M.chrome, 0.012, 0.015, 0.2, [0, -0.06, 0], 14);
    cyl(head, M.chrome, 0.045, 0.04, 0.025, [0, 0.05, 0.012], 28, [0.6, 0, 0]);
    g.add(head);
    const hose2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx + s * 0.04, 1.62, 0.08), new THREE.Vector3(rx + s * 0.02, 1.1, 0.11),
      new THREE.Vector3(mx + s * 0.02, 0.98, 0.12), new THREE.Vector3(mx, 0.74, 0.11)]), 32, 0.006, 6), M.chrome);
    g.add(shadow(hose2));
    cyl(g, M.chrome, 0.012, 0.012, 0.45, [-e + s * 0.04, 0.85, w / 2], 10, [Math.PI / 2, 0, 0]);   // grab bar on the end wall
    bx(g, M.tealGlass, [-len / 2, h, 0], [len / 2, h + 0.025, 0.012], false);
    { const ex = -e, x0 = Math.min(ex, ex + s * 0.012), x1 = Math.max(ex, ex + s * 0.012); bx(g, M.tealGlass, [x0, h, 0], [x1, h + 0.025, w], false); }
  } else {
    // on the end wall (the toilet wall), from the upscaled photo bath-1: a
    // single-lever bath tap just above the rim with its spout along the tub; a
    // fixed holder high up beside the glass's top hinge holding the hand shower
    // tilted up and out; the hose drops out of the tap and runs up to it
    const zc = w * 0.62, at = (d) => e - s * d;
    const my = h + 0.16;
    // Wall bath mixer (bath-2, and how these are made; lead, 13 Nov 2026): two wall roses and offset unions carry a
    // cast barrel lying across; from its top a short tilted housing with the same wide lever as the basin's; from its
    // underside a short spout into the tub; a diverter knob on one side, the hose union under the other. One frame
    // `mx`: origin on the wall at the mixer's height, +z out along the tub, x across. Click it and the bath tap runs.
    { const mx = new THREE.Group(); mx.position.set(at(0), my, zc); mx.rotation.y = -s * Math.PI / 2; g.add(mx);
      mx.userData.interact = { kind: 'tap' };
      const parts = [], put = (geo, m) => { const q = geo.index ? geo.toNonIndexed() : geo; if (m) q.applyMatrix4(m); parts.push(q); };
      const m4 = (p = [0, 0, 0], r = [0, 0, 0], sc = [1, 1, 1]) => new THREE.Matrix4().compose(
        new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...sc));
      for (const x of [-0.075, 0.075]) {
        put(new THREE.CylinderGeometry(0.03, 0.031, 0.007, 28), m4([x, 0, 0.0035], [Math.PI / 2, 0, 0]));        // wall rose
        put(new THREE.CylinderGeometry(0.0125, 0.0135, 0.05, 16), m4([x, 0, 0.03], [Math.PI / 2, 0, 0]));        // offset union
        put(new THREE.SphereGeometry(0.0236, 20, 14), m4([x * 1.13, 0, 0.06], [0, 0, 0], [0.6, 1, 1]));          // the barrel's rounded end
      }
      put(new THREE.CylinderGeometry(0.0236, 0.0236, 0.17, 28), m4([0, 0, 0.06], [0, 0, Math.PI / 2]));          // barrel, across
      const tilt = 0.5, H = m4([0, 0.016, 0.068], [tilt, 0, 0]);                                                 // housing: leans out over the tub
      put(new THREE.LatheGeometry([[0.0005, 0], [0.0222, 0], [0.0226, 0.03], [0.0236, 0.0306], [0.0236, 0.036]].map(([r, y]) => new THREE.Vector2(r, y)), 32), H);
      put(tapLever(1), H.clone().multiply(m4([0, 0.0322 + TAP_HEAD_Y - 0.0628, 0])));   // the same head as the basin's: cap and lever in one
      const sp = new THREE.CatmullRomCurve3([[-0.012, 0.066], [-0.022, 0.1], [-0.04, 0.138], [-0.058, 0.15]].map(([y, z]) => new THREE.Vector3(0, y, z)));
      { const N = 20, geo = new THREE.TubeGeometry(sp, N, 0.0135, 16, false), p = geo.attributes.position;
        for (let i = 0; i <= N; i++) { const t = i / N, c = sp.getPointAt(t), f = 1.12 - 0.16 * t;
          for (let j = 0; j <= 16; j++) { const q = i * 17 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * f * 1.2, c.y + (p.getY(q) - c.y) * f * 0.9, c.z + (p.getZ(q) - c.z) * f * 0.9); } }
        geo.computeVertexNormals(); put(geo); }
      const tip = sp.getPointAt(1), dir = sp.getTangentAt(1).normalize(), rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      put(new THREE.CylinderGeometry(0.0145, 0.0145, 0.012, 22), m4(tip.clone().addScaledVector(dir, 0.004).toArray(), [rot.x, rot.y, rot.z]));   // aerator
      put(new THREE.CylinderGeometry(0.0085, 0.0095, 0.016, 14), m4([-0.055, 0.03, 0.06]));                       // diverter stem
      put(new THREE.SphereGeometry(0.0125, 14, 10), m4([-0.055, 0.042, 0.06], [0, 0, 0], [1, 0.62, 1]));         // diverter knob
      put(new THREE.CylinderGeometry(0.0125, 0.0125, 0.026, 6), m4([s * 0.06, -0.034, 0.06]));                   // hose union (hex), underneath
      mx.add(shadow(new THREE.Mesh(mergeGeometries(parts), M.chrome)));
      { const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.0015, 16), M.dark); mouth.position.copy(tip).addScaledVector(dir, 0.0104); mouth.rotation.copy(rot); mx.add(mouth); }
      { const L = my - 0.075 - 0.12, o = tip.clone().addScaledVector(dir, 0.011), wt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, L, 10), WATER);
        wt.position.set(o.x, o.y - L / 2, o.z); wt.userData.whenOn = true; wt.userData.noPhoto = true; wt.userData.noCast = true; wt.castShadow = false; mx.add(wt); } }
    // Shower set as the photos show it (Suite bath2-1, Doble Standard bath-1 and bath-2): a slim chrome riser rail on
    // the end wall beside the glass, held by two wall brackets; a slider near its top carrying the hand shower; the
    // hand shower a slim handle with a round flat head, its face turned down into the tub; the hose hanging from the
    // mixer in a loop and rising to the handle. (It was a block on the wall with a thick stub pointing up.)
    const hz = w - 0.12, rx = at(0.045), r0 = h + 0.55, r1 = h + 1.47, hy = h + 1.38;
    cyl(g, M.chrome, 0.009, 0.009, r1 - r0, [rx, (r0 + r1) / 2, hz], 16);                                  // riser rail
    for (const y of [r0 + 0.02, r1 - 0.02]) {
      cyl(g, M.chrome, 0.0075, 0.0075, 0.045, [at(0.0225), y, hz], 12, [0, 0, Math.PI / 2]);              // bracket arm
      cyl(g, M.chrome, 0.019, 0.019, 0.006, [at(0.003), y, hz], 20, [0, 0, Math.PI / 2]);                 // wall rosette
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), M.chrome); cap.position.set(rx, y, hz); g.add(shadow(cap));
    }
    rbox(g, M.chrome, [0.034, 0.05, 0.034], [rx, hy, hz], 0.008);                                          // slider
    cyl(g, M.chrome, 0.008, 0.008, 0.03, [at(0.07), hy, hz], 12, [0, 0, Math.PI / 2]);                    // holder arm
    const hs = new THREE.Group(); hs.position.set(at(0.088), hy - 0.01, hz); hs.rotation.set(0, 0, s * 0.96); g.add(hs);
    cyl(hs, M.chrome, 0.0115, 0.0095, 0.17, [0, 0.075, 0], 16);                                            // handle, thinner towards the hose end
    cyl(hs, M.chrome, 0.012, 0.012, 0.014, [0, -0.012, 0], 14);                                            // hose nut
    { const neck = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 16, 12), M.chrome); neck.position.set(0, 0.162, 0); hs.add(shadow(neck)); }
    // round flat head at the end of the handle, its face turned towards the tub (local -s x)
    { const hd = new THREE.Group(); hd.position.set(-s * 0.012, 0.178, 0); hd.rotation.z = s * Math.PI / 2; hs.add(hd);   // hd +y = out of the face
      cyl(hd, M.chrome, 0.044, 0.047, 0.012, [0, 0.0, 0], 36);                                             // head body
      cyl(hd, M.chrome, 0.047, 0.03, 0.012, [0, -0.012, 0], 36);                                           // domed back
      cyl(hd, M.grey, 0.04, 0.04, 0.003, [0, 0.0075, 0], 36);                                              // rubber face
      // click the hand shower: it sprays (engine: userData.interact). Thin jets fanning out from the face.
      hs.userData.interact = { kind: 'tap' };
      for (let j = 0; j < 9; j++) {
        const a = (j / 8) * Math.PI * 2, rr = j === 8 ? 0 : 0.026, L = 1.5;
        const jg = new THREE.Group(); jg.position.set(Math.cos(a) * rr, 0.01, Math.sin(a) * rr); jg.rotation.set(Math.sin(a) * 0.06 * (rr ? 1 : 0), 0, -Math.cos(a) * 0.06 * (rr ? 1 : 0)); hd.add(jg);
        const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0016, L, 5), WATER);
        jet.position.y = L / 2; jet.userData.whenOn = true; jet.userData.noPhoto = true; jet.userData.noCast = true; jet.castShadow = false; jg.add(jet);
      } }
    const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(at(0.06), my - 0.045, zc + 0.06), new THREE.Vector3(at(0.085), h + 0.08, zc + 0.09),
      new THREE.Vector3(at(0.15), h + 0.2, (zc + hz) / 2 + 0.06), new THREE.Vector3(at(0.16), h + 0.75, hz - 0.03),
      new THREE.Vector3(at(0.115), hy - 0.1, hz - 0.004), new THREE.Vector3(at(0.097), hy - 0.03, hz)]), 80, 0.0055, 8), M.chrome);
    g.add(shadow(hose));
    // grab bar on the long wall near the far end: level, then bending up at 45° (photo bath-1)
    { const gy = h + 0.32, xa = -e + s * 0.6, xb = -e + s * 0.32, up = 0.24;
      const pts = [new THREE.Vector3(xa, gy, 0.05), new THREE.Vector3(xb, gy, 0.05), new THREE.Vector3(xb - s * up * 0.7, gy + up, 0.05)];
      const path = new THREE.CurvePath(); path.add(new THREE.LineCurve3(pts[0], pts[1])); path.add(new THREE.LineCurve3(pts[1], pts[2]));
      g.add(shadow(new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.013, 12, false), M.chrome)));
      for (const pnt of [pts[0], pts[2]]) {
        cyl(g, M.chrome, 0.011, 0.011, 0.05, [pnt.x, pnt.y, 0.025], 12, [Math.PI / 2, 0, 0]);
        cyl(g, M.chrome, 0.026, 0.026, 0.008, [pnt.x, pnt.y, 0.004], 20, [Math.PI / 2, 0, 0]);
      }
      for (const pnt of [pts[0], pts[2]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8), M.chrome); c.position.copy(pnt); g.add(c); }
    }
    // teal sealing strip along the walls at rim height
    bx(g, M.tealGlass, [-len / 2, h, 0], [len / 2, h + 0.025, 0.012], false);
    { const [x0, x1] = span(0, 0.012); bx(g, M.tealGlass, [x0, h, 0], [x1, h + 0.025, w], false); }
  }
  // glass screen on the front rim: a narrow fixed strip at the end wall and the
  // swinging panel, joined by two square chrome hinges, top and bottom (photo bath-1)
  const gz = w - 0.035, eb = 0.006, pw = 0.75, strip = 0.07;
  const pc = e - s * (strip + 0.012 + pw / 2);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(pw, 1.4), M.glass);
  glass.position.set(pc, h + 0.72, gz); glass.userData.noOcclude = true; g.add(glass);
  const fixed = new THREE.Mesh(new THREE.PlaneGeometry(strip, 1.4), M.glass);
  fixed.position.set(e - s * strip / 2, h + 0.72, gz); fixed.userData.noOcclude = true; g.add(fixed);
  { const edge = (x0, y0, x1, y1) => { const m = bx(g, M.tealGlass, [Math.min(x0, x1), y0, gz - eb], [Math.max(x0, x1), y1, gz + eb], false); m.userData.noOcclude = true; };
    const far = pc - s * pw / 2, near = pc + s * pw / 2;
    edge(far, h + 0.02, far + s * 0.008, h + 1.42);                  // free vertical edge (green glass edge)
    edge(far, h + 1.412, near, h + 1.42); edge(far, h + 0.02, near, h + 0.028);
    edge(e - s * strip, h + 1.412, e, h + 1.42);
    for (const y of [h + 0.16, h + 1.32]) {                           // square hinges, and a wall clamp beside each
      const hx = e - s * (strip + 0.006);
      rbox(g, M.chrome, [0.07, 0.07, 0.026], [hx, y, gz], 0.004);
      rbox(g, M.chrome, [0.034, 0.034, 0.032], [hx, y, gz], 0.003);
      rbox(g, M.chrome, [0.035, 0.045, 0.024], [e - s * 0.018, y, gz], 0.003);
    }
  }
  bx(g, M.chrome, [Math.min(e, e - s * strip), h, gz - 0.008], [Math.max(e, e - s * strip), h + 0.012, gz + 0.008]);   // foot of the fixed strip
  return g;
}

/**
 * Wall-hung toilet or bidet (photos bath-1, bath-2): a rounded egg-shaped
 * bowl clear of the floor, fixed to the boxed-in cistern ledge. The toilet has
 * a seat and closed lid; the bidet an open, deep bowl with a mixer on its back.
 */
export function toilet(M, { bidet = false, offset = 0, flushY = 0.9, rim = 0.42, size = 1.08, plateMat = 'alu', plate = [0.15, 0.22] } = {}) {
  const g = new THREE.Group();
  // size: the hotel's are bigger and sit higher than a standard bowl (photos bath-1, bath-2)
  const out = new THREE.Group(); out.position.z = offset; out.scale.setScalar(size); g.add(out);
  // wall-hung bowl sits clear of the floor; a soft blob lands where the shadow would fall
  contactShadow(g, 0.4, 0.52, 0.04);
  const R = 0.18, sz = 1.45, cz = 0.06 + R * sz - 0.02;            // radius, front-back stretch, centre
  // one lathe: outside from the underside up, over the rim, down into the bowl
  const prof = (bidet
    ? [[0.001, -0.3], [0.11, -0.3], [0.124, -0.294], [0.136, -0.24], [0.152, -0.16], [0.168, -0.08], [0.18, -0.012], [0.172, 0], [0.15, 0], [0.142, -0.015], [0.128, -0.06], [0.1, -0.11], [0.06, -0.14], [0.02, -0.15], [0.001, -0.151]]
    : [[0.001, -0.3], [0.11, -0.3], [0.124, -0.294], [0.136, -0.24], [0.152, -0.16], [0.168, -0.08], [0.18, -0.012], [0.172, 0], [0.135, 0], [0.12, -0.03], [0.09, -0.09], [0.05, -0.13], [0.001, -0.14]])
    .map(([r, y]) => new THREE.Vector2(r, y));
  // round in front; at the back the sides square off into a block that meets the wall (photos bath-1, bath-2)
  const bowl = new THREE.Mesh(wallBack(new THREE.LatheGeometry(prof, 96), prof.length, 7, sz, -(cz - 0.002), R, 0.2, 0.32), M.ceramicDS);   // flared like an upturned cone; the back narrows towards the wall
  bowl.position.set(0, rim, cz);
  bowl.userData.noAO = true;
  out.add(shadow(bowl));
  // neck into the wall / ledge
  if (bidet) {
    // drain and a single-lever mixer on the back deck
    cyl(out, M.chrome, 0.018, 0.018, 0.004, [0, rim - 0.149, cz], 20);
    const mz = cz - R * sz + 0.025;                                 // on the back rim
    out.add(roundTap(M, { pos: [0, rim, mz], h: 0.075, spout: 0.075, bidet: true }));
  } else {
    // seat ring and closed lid
    const seat = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.024, 12, 48), M.ceramic);
    seat.rotation.x = Math.PI / 2; seat.scale.set(1, sz * 0.97, 0.45); seat.position.set(0, rim + 0.01, cz + 0.005);
    seat.userData.noAO = true;
    out.add(shadow(seat));
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.18, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.ceramic);
    lid.scale.set(1, 0.16, sz * 0.98); lid.position.set(0, rim + 0.02, cz + 0.005);
    lid.userData.noAO = true;
    out.add(shadow(lid));
    // brushed chrome flush plate with a round two-part button (photos bath-1, bath-2)
    // plate [w, h] from flushY up: the bathroom photos measure 0.125 x 0.16 (Doble Standard) and 0.075 x 0.125
    // (Superior, Suite) through their fitted cameras; a room may give it its own finish (plateMat)
    const PM = M[plateMat] || M.alu, [pw, ph] = plate, br = Math.min(pw, ph) * 0.28, cy0 = flushY + ph / 2;
    bx(g, PM, [-pw / 2, flushY, 0], [pw / 2, flushY + ph, 0.01]);
    cyl(g, M.chrome, br, br, 0.006, [0, cy0, 0.013], 32, [Math.PI / 2, 0, 0]);
    bx(g, PM, [-br, cy0 - 0.001, 0.016], [br, cy0 + 0.001, 0.0165], false);
  }
  return g;
}

/**
 * Pedestal sink with mirror and glass shelf. Options (defaults keep the
 * original look): mirror [w, h], magnifier (round make-up mirror to the
 * left), towelRail (bath mat and bath towel over bars out of the pedestal sides; matW,
 * towelW narrow them where something stands close on that side),
 * handRail (bent wall bar with a hand towel left of the basin).
 */
/**
 * Turns a lathe (round in plan) into the shape of wall-hung sanitaryware:
 * rounded at the front, while towards the back the outside squares off into a
 * straight-sided block that runs to the wall. The inside of the bowl stays
 * round. outer: how many profile points (from the bottom) are the outside,
 * up to the rim's outer edge. Scale: zFront for the front half; the back
 * reaches the wall at zWall (negative, local). y is untouched.
 */
function wallBack(geo, nProfile, outer, zFront, zWall, R, p = 0.25, narrow = 0) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
    if (z >= 0 || i % nProfile > outer) { pos.setZ(i, z * zFront); continue; }
    const a = Math.atan2(x, -z), s = Math.sin(a), c = Math.cos(a);      // a: 0 straight back, ±π/2 at the sides
    const k = r / R;                                                      // 1 at the widest point
    pos.setX(i, Math.sign(s) * r * Math.pow(Math.abs(s), p) * (1 - narrow * Math.abs(c)));   // a little narrower at the wall
    pos.setZ(i, zWall * k * Math.pow(Math.abs(c), p));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single-lever basin mixer (photos bath-3 and bath-2 enlarged; lead, 13 Nov 2026): a stout chrome barrel on a
 * flange, a shadow groove under the cartridge cap, a wide flat lever lying over the cap and reaching forwards (+z),
 * arcing down to its tip, a short straight spout low at the front with the aerator under its tip,
 * a small hot/cold mark on the cap, the waste rod behind. bidet: smaller, the spout ends in a ball-jointed nozzle.
 * Click it: the lever lifts and water runs (engine: userData.interact, onRot, whenOn). Five draw calls.
 */
const WATER = new THREE.MeshStandardMaterial({ color: '#e6f3fa', transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0, depthWrite: false });
const TAP_HOT = new THREE.MeshStandardMaterial({ color: '#b8332a', roughness: 0.4 }), TAP_COLD = new THREE.MeshStandardMaterial({ color: '#2f68ad', roughness: 0.4 });
// The mixers' head (photo bath-3; owner, 13 Nov 2026: the lever "is attached to the body" and its curve down is "not
// too pronounced"): the domed cartridge cap and the lever are ONE casting. The lever grows out of the cap's top as a
// wide blade, narrows to a rounded tip and dips gently towards it. Origin at the cap's centre, where the head tilts
// when the tap runs; the blade reaches +z.
const TAP_HEAD_Y = 0.072;
function tapLever(k = 1) {
  const yc = TAP_HEAD_Y, apex = 0.0826 - yc, top = apex + 0.002;
  const cap = new THREE.LatheGeometry([[0.0236, 0.0628], [0.0256, 0.0634], [0.0259, 0.071], [0.0253, 0.0765], [0.0228, 0.0806], [0.0185, 0.0821], [0.0005, 0.0826]]
    .map(([r, y]) => new THREE.Vector2(r, y - yc)), 40).toNonIndexed();
  const s = new THREE.Shape(), side = (x0, z0, x1, z1, n) => { for (let i = 1; i <= n; i++) s.lineTo(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); };
  s.moveTo(0.0105, 0.094); s.quadraticCurveTo(0.0105, 0.1, 0, 0.1); s.quadraticCurveTo(-0.0105, 0.1, -0.0105, 0.094);
  side(-0.0105, 0.094, -0.016, 0.016, 7); s.lineTo(-0.016, 0);
  s.absarc(0, 0, 0.016, Math.PI, 2 * Math.PI, false);                                     // round the back, inside the cap's flat top
  s.lineTo(0.016, 0.016); side(0.016, 0.016, 0.0105, 0.094, 7);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3, curveSegments: 10 });
  geo.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, apex, 0));   // the outline's y becomes forwards; the blade's top stands 2 mm over the cap, the rest is inside it
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {                                                      // thinner towards the tip, and a gentle dip
    const z = p.getZ(i), t = Math.min(1, Math.max(0, z / 0.1));
    p.setY(i, top + (p.getY(i) - top) * (1 - 0.55 * t) + 0.03 * z - 2.2 * Math.max(0, z - 0.03) ** 2);
  }
  geo.computeVertexNormals();
  const out = mergeGeometries([cap, geo]); out.scale(k, k, k);
  return out;
}
function roundTap(M, { pos = [0, 0, 0], h = 0.09, spout = 0.1, bidet = false } = {}) {
  const g = new THREE.Group(); g.position.set(...pos);
  const k = h / 0.095;                                                                     // the bidet's is a little smaller
  const fixed = [];
  const put = (list, geo, m) => { const q = geo.index ? geo.toNonIndexed() : geo; if (m) q.applyMatrix4(m); list.push(q); };
  const m4 = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(
    new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
  const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * k, y * k)), seg);   // rising profiles face outwards
  // flange, waisted barrel, shoulder; then the groove and the domed cartridge cap
  put(fixed, lathe([[0.0005, 0], [0.0285, 0], [0.0296, 0.0015], [0.0296, 0.004], [0.027, 0.0062], [0.0245, 0.008], [0.0232, 0.02], [0.023, 0.04], [0.0242, 0.056], [0.0252, 0.0605], [0.0236, 0.0612]]));
  put(fixed, lathe([[0.0236, 0.0612], [0.0236, 0.066]]));                                   // the neck inside the shadow groove; the cap above it belongs to the lever
  // head: cap and lever in one piece, tilting at the cap's centre while the water runs (engine: userData.onRot)
  const lv = new THREE.Group(); lv.position.set(0, TAP_HEAD_Y * k, 0); lv.userData.onRot = ['x', -0.35]; g.add(lv);
  lv.add(shadow(new THREE.Mesh(tapLever(k), M.chrome)));
  // hot / cold: one small two-colour mark on the cap's front (it tilts with the head)
  for (const [x, mat] of [[-0.0026, TAP_HOT], [0.0026, TAP_COLD]]) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.0023, 12), mat); d.position.set(x, -0.0018 * k, Math.sqrt((0.0259 * k) ** 2 - x * x) + 0.0002); d.rotation.y = x * 8; lv.add(d);
  }
  // spout (owner, 13 Nov 2026: "the mouth is just straight and shorter"): a short straight cast spout leaving the
  // barrel low at the front and pointing a little down, round, slightly tapered, the aerator under its tip
  const droop = 0.3, L = 0.66 * spout, y0 = 0.031 * k, z0 = 0.016 * k, R0 = 0.0138 * k, R1 = 0.012 * k;
  const S = m4([0, y0, z0], [droop, 0, 0]);                                                // +z runs along the spout
  put(fixed, new THREE.CylinderGeometry(R1, R0, L, 24), S.clone().multiply(m4([0, 0, L / 2], [Math.PI / 2, 0, 0])));
  put(fixed, new THREE.SphereGeometry(R1, 20, 12), S.clone().multiply(m4([0, 0, L], [0, 0, 0], [1, 1, 0.55])));          // rounded end
  put(fixed, new THREE.SphereGeometry(0.0158 * k, 20, 14), m4([0, y0 + 0.001, z0 - 0.003], [0, 0, 0], [1.05, 0.95, 1]));   // where it grows out of the barrel
  const tip = new THREE.Vector3(0, y0 - Math.sin(droop) * L, z0 + Math.cos(droop) * L);    // the spout's end, in the tap's frame
  const mouth = [];
  let wo;                                                                                  // where the water leaves
  if (bidet) {
    put(fixed, new THREE.SphereGeometry(0.0135, 20, 12), m4([0, tip.y, tip.z + 0.004]));
    put(fixed, new THREE.CylinderGeometry(0.0095, 0.0105, 0.018, 20), m4([0, tip.y - 0.008, tip.z + 0.014], [0.75, 0, 0]));
    put(mouth, new THREE.CylinderGeometry(0.0065, 0.0065, 0.0015, 14), m4([0, tip.y - 0.0145, tip.z + 0.02], [0.75, 0, 0]));
    wo = new THREE.Vector3(0, tip.y - 0.016, tip.z + 0.021);
  } else {
    const ay = tip.y - 0.0075 * k, az = tip.z - 0.0085 * k;                                 // the aerator: the spout's end turned down, not a separate stub
    put(fixed, new THREE.CylinderGeometry(0.0121 * k, 0.0121 * k, 0.017, 24), m4([0, ay, az]));
    put(mouth, new THREE.CylinderGeometry(0.0084 * k, 0.0084 * k, 0.0015, 16), m4([0, ay - 0.0092, az]));
    put(fixed, new THREE.CylinderGeometry(0.0032, 0.0032, 0.05, 8), m4([0, 0.045 * k, -0.034 * k]));                      // waste rod at the back
    put(fixed, new THREE.SphereGeometry(0.0062, 12, 8), m4([0, 0.045 * k + 0.027, -0.034 * k]));
    wo = new THREE.Vector3(0, ay - 0.01, az);
  }
  g.add(shadow(new THREE.Mesh(mergeGeometries(fixed), M.chrome)));
  g.add(shadow(new THREE.Mesh(mergeGeometries(mouth), M.dark), false));
  // the water, from the mouth straight down
  { const Lw = bidet ? 0.07 : 0.14, w = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0035, Lw, 10), WATER);
    w.position.set(wo.x, wo.y - Lw / 2, wo.z); w.userData.whenOn = true; w.userData.noPhoto = true; w.userData.noCast = true; w.castShadow = false;
    g.add(w); g.userData.interact = { kind: 'tap' }; }
  return g;
}

/**
 * Wall-hung ceramic basin on a pedestal (photos bath-2, bath-3): rounded front,
 * thick rim, a deep sunken bowl with a chrome drain, a flat back ledge with a
 * single-lever mixer; mirror, teal glass shelf; towels on rails by option.
 */
// Placement options measured on the bathroom photos (tools/out/bathcams, docs/measurements/<room>.md "Bathroom cameras"):
// mirrorX (mirror centre, along the wall from the basin's centre), shelf [x0, x1] / shelfY (top) / shelfD (depth) /
// shelfT (thickness), magPos [x, y] (make-up mirror centre), handRailY / handRailX [x0, x1]. The defaults are the old fixed values.
export function sink(M, { mirror: mirrorSize = [0.84, 0.7], mirrorY = 1.08, mirrorX = 0, magnifier = false, magPos = null, towelRail = false, matW = 0.19, towelW = 0.2, handRail = false, handRailY = 0.885, handRailX = [-0.62, -0.25], shelf = [-0.3, 0.3], shelfY = 1.015, shelfD = 0.13, shelfT = 0.015, lidMat = 'whiteMatte', shelfMat = 'tealGlass', tumblerMat = 'glass', tumblers = [-0.2, -0.1], bottles = [0.08, 0.125], top = 0.86, bw = 0.55, bowlD = 0.19 } = {}) {
  // top: rim height; bw: the basin's width (the Doble Standard's measures 0.71 wide, rim 0.82: bath-1..3 fitted jointly,
  // tools/out/bath2/ds; the bowl is widened across, its depth from the wall stays 0.49)
  // bowlD: how far the bowl's underside hangs below the rim. 0.19 is the old rounded bowl; the hotel's basin (Doble
  // Standard bath-1..3) is a thick rim over a shallow underside that meets the pedestal ~0.12 below the rim, so
  // there it is 0.14 (round two, tools/out/bath2/w4). Everything below the rim's lip, bowl and drain included,
  // is scaled with it; the pedestal starts where the underside ends.
  const g = new THREE.Group();
  contactShadow(g, 0.36, 0.4, 0.02);
  const R = 0.275, sz = 0.82, cz = 0.265;          // rim height, radius, front-back squash, centre from wall
  const lip = 0.025, ky = (bowlD - lip) / (0.19 - lip), dy = (y) => (y < -lip ? -lip + (y + lip) * ky : y);
  // one lathe: outside from the bottom up, over the rim, down into the bowl
  const prof = [[0.001, -0.19], [0.09, -0.188], [0.17, -0.168], [0.235, -0.125], [0.266, -0.07], [0.275, -0.025], [0.275, -0.006],
    [0.268, 0.0], [0.245, 0.0], [0.232, -0.008], [0.222, -0.03], [0.2, -0.07], [0.16, -0.105], [0.1, -0.126], [0.04, -0.134], [0.001, -0.135]]
    .map(([r, y]) => new THREE.Vector2(r, dy(y)));
  // semicircular basin seen from above: round front, straight back on the wall (photos bath-2, bath-3)
  const basin = new THREE.Mesh(wallBack(new THREE.LatheGeometry(prof, 96), prof.length, 7, sz, -(cz - 0.004), R, 0.18), M.ceramicDS);
  basin.position.set(0, top, cz);
  basin.scale.x = bw / 0.55;
  basin.userData.noAO = true;                 // curved shells don't take the baked shading well
  g.add(shadow(basin));
  // flat back ledge against the wall, carrying the mixer
  const backZ = cz - 0.232 * sz;
  // drain: chrome ring and dark hole at the bottom of the bowl
  cyl(g, M.chrome, 0.024, 0.024, 0.004, [0, top + dy(-0.133), cz], 28);
  cyl(g, M.dark, 0.011, 0.011, 0.005, [0, top + dy(-0.132), cz], 20);
  // overflow slot near the front of the bowl
  bx(g, M.dark, [-0.018, top - 0.05, cz + 0.205 * sz - 0.004], [0.018, top - 0.04, cz + 0.205 * sz + 0.002], false);
  // pedestal (half column against the wall)
  // half pedestal hanging under the basin, stopping well above the floor (photo bath-2)
  const pb = 0.3, pt = top + dy(-0.17);
  cyl(g, M.ceramic, 0.085, 0.07, pt - pb, [0, (pb + pt) / 2, 0.11], 32);
  { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.ceramic);
    cap.scale.y = 0.35; cap.position.set(0, pb, 0.11); g.add(shadow(cap)); }
  // single-lever mixer: round body, curved spout, lever on top
  const mz = backZ - 0.03;
  g.add(roundTap(M, { pos: [0, top, mz], h: 0.095, spout: 0.105 }));
  // mirror, teal glass shelf, toiletries, towel ring
  const [mw, mh] = mirrorSize;
  const mirror = bx(g, M.mirror, [mirrorX - mw / 2, mirrorY, 0], [mirrorX + mw / 2, mirrorY + mh, 0.01], false);
  g.add(realMirror(mw - 0.008, mh - 0.008, [mirrorX, mirrorY + mh / 2, 0.0106]));
  const [magX, magY] = magPos || [mirrorX - mw / 2 - 0.2, mirrorY + mh * 0.55];
  if (magnifier) {
    cyl(g, M.chrome, 0.012, 0.012, 0.06, [magX, magY, 0.03], 10, [Math.PI / 2, 0, 0]);
    // small round mirror in a white housing (photos bath-1, bath-3)
    const mag = cyl(g, M.whiteMatte, 0.104, 0.1, 0.02, [magX, magY, 0.063], 40, [Math.PI / 2, 0, 0]);
    mag.userData.noOcclude = true;
    // the glass itself, just in front of the housing (the live reflection sits a hair further out)
    const glass = cyl(g, M.mirror, 0.094, 0.094, 0.001, [magX, magY, 0.0735], 40, [Math.PI / 2, 0, 0]);
    glass.userData.noOcclude = true;
    g.add(realMirror(0.188, 0.188, [magX, magY, 0.0758], { round: true, scale: 0.35 }));
  }
  if (towelRail) {
    // a chrome bar out of each side of the pedestal (bath-1..3, triple bath-1, superior bath-1, suite bath2-1):
    // left, just under the bowl, the bath mat with woven lettering down it; right, a hand's width
    // lower, a bath towel folded in three lengthwise, its hem a little above the floor. Both bars (with
    // their collars and end knobs) are one chrome mesh, both cloths one terry mesh: 2 draw calls.
    const z = 0.11, bars = [], cloths = [];
    const pedR = (y) => 0.07 + (0.085 - 0.07) * (y - 0.3) / (pt - 0.3);   // pedestal radius at y
    for (const [sx, y, w, drop, kind] of [[-1, 0.64, matW, [0.27, 0.24], 'mat'], [1, 0.55, towelW, [0.4, 0.37], 'towel']]) {
      const r0 = pedR(y) - 0.004, len = w + 0.027;
      const bar = new THREE.CylinderGeometry(0.008, 0.008, len, 12);
      bar.rotateZ(Math.PI / 2); bar.translate(sx * (r0 + len / 2), y, z);
      const collar = new THREE.CylinderGeometry(0.014, 0.014, 0.014, 16);
      collar.rotateZ(Math.PI / 2); collar.translate(sx * (r0 + 0.005), y, z);
      const knob = new THREE.SphereGeometry(0.011, 12, 8);
      knob.translate(sx * (r0 + len), y, z);
      bars.push(bar, collar, knob);
      // thick terry folded in three, hanging close in to the pedestal (bath-1..3, superior and triple bath-1: the
      // cloth starts right at the pedestal's side; it was 16 mm out and 12-14 mm thick)
      cloths.push(towelGeometry({ w, drop, at: [sx * (r0 + 0.006 + w / 2), y, z], th: kind === 'mat' ? 0.02 : 0.018, kind, seed: sx }));
    }
    g.add(shadow(new THREE.Mesh(mergeGeometries(bars.map((b) => b.index ? b : mergeVertices(b))), M.chrome))).children.at(-1).userData.linen = true;
    const linen = g.add(shadow(new THREE.Mesh(mergeGeometries(cloths), M.towel))).children.at(-1);
    linen.userData.linen = true; linen.userData.noAO = true;   // a folded double sheet bakes black inside: flat ambient
  }
  if (handRail) {
    // bent satin bar on the wall left of the basin, at rim height, its ends curving back into round wall
    // roses (bath-1..3); a hand towel folded in three hangs over its far end, bare bar towards the basin (bath-1, bath-2)
    const y = handRailY, d = 0.06, [x0, x1] = handRailX, rb = 0.025;
    const path = new THREE.CurvePath();
    const P = (x, zz) => new THREE.Vector3(x, y, zz);
    path.add(new THREE.LineCurve3(P(x0, 0.004), P(x0, d - rb)));
    path.add(new THREE.QuadraticBezierCurve3(P(x0, d - rb), P(x0, d), P(x0 + rb, d)));
    path.add(new THREE.LineCurve3(P(x0 + rb, d), P(x1 - rb, d)));
    path.add(new THREE.QuadraticBezierCurve3(P(x1 - rb, d), P(x1, d), P(x1, d - rb)));
    path.add(new THREE.LineCurve3(P(x1, d - rb), P(x1, 0.004)));
    const parts = [new THREE.TubeGeometry(path, 48, 0.008, 12, false)];
    for (const xe of [x0, x1]) {
      const rose = new THREE.CylinderGeometry(0.017, 0.019, 0.008, 20);
      rose.rotateX(Math.PI / 2); rose.translate(xe, y, 0.004);
      parts.push(rose.toNonIndexed());
    }
    parts[0] = parts[0].index ? parts[0].toNonIndexed() : parts[0];
    g.add(shadow(new THREE.Mesh(mergeGeometries(parts), M.chrome))).children.at(-1).userData.linen = true;
    g.add(towel(M, { w: 0.27, drop: [0.21, 0.18], at: [x0 + 0.155, y, d], seed: 3 }));
  }
  mirror.userData.noOcclude = true;
  bx(g, M[shelfMat], [shelf[0], shelfY - shelfT, 0], [shelf[1], shelfY, shelfD]);
  const tz = Math.min(0.07, shelfD - 0.036);                  // toiletries' line, clear of the shelf's front edge
  // two lidded tumblers and two small toiletry bottles (photo bath-2)
  for (const x of tumblers) {
    cyl(g, M[tumblerMat] || M.glass, 0.034, 0.03, 0.085, [x, shelfY + 0.0425, tz], 24);
    cyl(g, M[lidMat] || M.whiteMatte, 0.036, 0.036, 0.008, [x, shelfY + 0.089, tz], 24);
  }
  for (const x of bottles) {
    cyl(g, M.bottle, 0.017, 0.017, 0.07, [x, shelfY + 0.035, tz], 16);
    cyl(g, M.whiteMatte, 0.009, 0.009, 0.014, [x, shelfY + 0.077, tz], 12);
  }
  return g;
}

/**
 * A real mirror: reflects the room (a second render from the mirrored camera).
 * The engine shows it only when the camera is close (userData.mirror), and the
 * plain mirror box behind it stands in further away.
 */
const MIRROR_SHADER = {
  name: 'MirrorShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: Reflector.ReflectorShader.vertexShader,
  fragmentShader: /* glsl */`
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb * color, 1.0);   // silvered glass: a touch darker, faintly green
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
export const MIRROR_RES = { base: 1024, scissor: true };
function realMirror(w, h, pos, { round = false, scale = 1 } = {}) {
  const tw = Math.round(MIRROR_RES.base * scale), th = Math.round(tw * h / w);
  const r = new Reflector(round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, h), { textureWidth: tw, textureHeight: th, color: new THREE.Color(0.9, 0.93, 0.92), clipBias: 0.002, shader: MIRROR_SHADER });
  r.position.set(...pos);
  r.userData.mirror = true; r.userData.noOcclude = true;
  r.visible = false;
  // Reflect only in a real colour render: not in a normal/depth pre-pass
  // (scene.overrideMaterial, e.g. the AO pass, which would also overwrite the
  // reflection with normals), and not from inside another mirror's render
  // (that one keeps its last image).
  // The reflection pass covers the whole mirrored view, but only the part the
  // mirror itself covers is ever sampled: it is drawn inside that rectangle
  // only (scissor), which makes a small mirror cheap at the same resolution.
  const reflect = r.onBeforeRender;
  r.onBeforeRender = function (renderer, scene, camera) {
    if (!MIRROR_RES.scissor) return reflect.call(this, renderer, scene, camera);   // the engine's ?legacy=1
    if (scene.overrideMaterial || mirrorBusy) return;
    mirrorBusy = true;
    const render = renderer.render;
    renderer.render = function (s, c) {     // the Reflector's own render call: textureMatrix is current now
      renderer.render = render;
      scissorToMirror(r);
      renderer.setRenderTarget(r.getRenderTarget());   // re-applies the target's scissor
      return render.call(renderer, s, c);
    };
    try { reflect.call(this, renderer, scene, camera); } finally { renderer.render = render; mirrorBusy = false; }
  };
  return r;
}
let mirrorBusy = false;
const _mc = new THREE.Vector4();
function scissorToMirror(r) {
  const rt = r.getRenderTarget(), W = rt.width, H = rt.height;
  const g = r.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox, tm = r.material.uniforms.textureMatrix.value;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    _mc.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z, 1).applyMatrix4(tm);
    if (_mc.w <= 1e-6) { rt.scissor.set(0, 0, W, H); rt.scissorTest = false; return; }   // a corner behind the eye: draw it all
    x0 = Math.min(x0, _mc.x / _mc.w); x1 = Math.max(x1, _mc.x / _mc.w);
    y0 = Math.min(y0, _mc.y / _mc.w); y1 = Math.max(y1, _mc.y / _mc.w);
  }
  // a few texels of margin for the linear filter
  const px0 = Math.max(0, Math.floor(x0 * W) - 3), py0 = Math.max(0, Math.floor(y0 * H) - 3);
  const px1 = Math.min(W, Math.ceil(x1 * W) + 3), py1 = Math.min(H, Math.ceil(y1 * H) + 3);
  rt.scissor.set(px0, py0, Math.max(1, px1 - px0), Math.max(1, py1 - py0));
  rt.scissorTest = true;
}

// 3x5 glyphs for the column of woven lettering on the bath mats (bath-1, bath-2, triple bath-1, suite bath2-1)
const MAT_GLYPHS = {
  E: ['111', '100', '110', '100', '111'], M: ['101', '111', '111', '101', '101'], P: ['110', '101', '110', '100', '100'],
  O: ['010', '101', '101', '101', '010'], R: ['110', '101', '110', '101', '101'], D: ['110', '101', '101', '101', '110'],
  A: ['010', '101', '111', '101', '101'],
};

/**
 * Geometry of a terry towel folded over a round bar whose axis runs along x
 * through `at`: ONE continuous thick sheet (back layer up, round over the
 * bar, front layer down) with lens-shaped folded edges and hems, layers that
 * flare a little apart and ripple towards the hem, and the weave raised on the
 * front face. kind 'towel': a dobby border band above the hem (bath-3);
 * 'mat': the heavier bath mat with a column of woven letters down its face
 * (bath-1, bath-2: faint at this scale). UVs in metres (u across, v along the
 * cloth) so the terry texture keeps its scale. drop = [front, back].
 */
export function towelGeometry({ w = 0.2, drop = [0.3, 0.26], at = [0, 0, 0], th = 0.012, bar = 0.008, kind = 'towel', seed = 0 } = {}) {
  const [dF, dB] = drop;
  const rc = bar + th / 2 + 0.002;                      // centre radius of the fold: clears the bar
  const L = dB + Math.PI * rc + dF;
  const step = 0.007;
  const nx = Math.max(8, Math.round(w / step)), ns = Math.max(16, Math.round(L / step));
  const re = th * 0.7;                                  // width of the rounded folded edge
  // woven name: one column of letters reading down the mat's face, left of centre
  const word = 'EMPORDA';
  const letterAt = (i, j) => {                          // i across (0..nx), j cells from the front fold downward
    const c0 = Math.round(nx * 0.28), r = i - c0;       // glyph rows run across the face
    if (r < 0 || r > 4 || j < 3) return 0;
    const cell = (j - 3) % 4, k = Math.floor((j - 3) / 4) % word.length;
    if (cell === 3) return 0;
    return MAT_GLYPHS[word[k]][r][cell] === '1' ? 1 : 0;
  };
  const pos = [], uv = [], idx = [];
  const C = new THREE.Vector3(), N = new THREE.Vector3();
  const centre = (s) => {                               // centreline point + outward normal in the (y, z) plane
    if (s <= dB) { C.set(0, -(dB - s), -rc); N.set(0, 0, -1); return { hang: (dB - s) / dB, front: false }; }
    if (s >= dB + Math.PI * rc) { const h = s - dB - Math.PI * rc; C.set(0, -h, rc); N.set(0, 0, 1); return { hang: h / dF, front: true }; }
    const f = (s - dB) / rc;
    C.set(0, rc * Math.sin(f), -rc * Math.cos(f)); N.set(0, Math.sin(f), -Math.cos(f));
    return { hang: 0, front: f > Math.PI / 2 };
  };
  for (const side of [1, -1]) {                         // outer surface, then inner (wound the other way)
    const base = pos.length / 3;
    for (let j = 0; j <= ns; j++) {
      const s = (j / ns) * L;
      const { hang: t, front } = centre(s);
      const hemDist = Math.min(s, L - s);
      for (let i = 0; i <= nx; i++) {
        const x = (i / nx - 0.5) * w;
        const ex = Math.max(0, (Math.abs(x) - (w / 2 - re)) / re), eh = Math.max(0, (re - hemDist) / re);
        const f = Math.sqrt(Math.max(0, 1 - ex * ex)) * Math.sqrt(Math.max(0, 1 - eh * eh));
        let off = side * (th / 2) * f;
        // weave on the outer face of the front layer, kept off the rounded edges
        if (side === 1 && front && t > 0 && ex === 0 && eh === 0) {
          const jj = Math.round((s - dB - Math.PI * rc) / step);
          if (kind === 'mat') off += letterAt(i, jj) * 0.0035;
          else {
            const hb = (dF - (s - dB - Math.PI * rc));          // height above the front hem
            if (hb > 0.05 && hb < 0.11) {
              const edge = hb < 0.058 || hb > 0.102;
              off += (edge || (i + jj) % 2 === 0) ? 0.0016 : 0;
            }
          }
        }
        const sx = Math.sign(N.z) || 1;
        // cloth: soft vertical ripples and a belly growing towards the hem, layers flaring apart
        const ripple = Math.sin(x * 90 + seed + (front ? 0 : 1.9)) * 0.0028 * t + Math.cos(x * 37 + seed * 0.7) * 0.0018 * t;
        const belly = 0.004 * t * t * (1 - (2 * x / w) ** 2) + 0.004 * t * t;
        const sag = 0.006 * t * t * (1 - (2 * x / w) ** 2);    // the hem dips a little mid-width
        pos.push(at[0] + x * (1 - 0.035 * (1 - t)),                // drawn in a touch at the bar
          at[1] + C.y + N.y * off - (t > 0 ? sag : 0),
          at[2] + C.z + N.z * off + (t > 0 ? sx * (ripple + belly) : 0));
        uv.push(x, s);
      }
    }
    for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
      const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      if (side === 1) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** A towel folded over a rail at `at` (see towelGeometry): one terry-cloth mesh, one draw call. */
export function towel(M, opts = {}) {
  const m = shadow(new THREE.Mesh(towelGeometry(opts), M.towel));
  m.userData.linen = true; m.userData.noAO = true;   // a folded double sheet bakes black inside: flat ambient
  return m;
}

/** Architrave round a door opening (one face); w = opening width, t = trim width. */
export function doorCasing(M, { w = 0.75, h = 2.1, t = 0.06, d = 0.012, mat = 'wenge', knob = false } = {}) {
  const g = new THREE.Group();
  bx(g, M[mat], [-w / 2 - t, 0, 0], [-w / 2, h + t, d]);
  bx(g, M[mat], [w / 2, 0, 0], [w / 2 + t, h + t, d]);
  bx(g, M[mat], [-w / 2, h, 0], [w / 2, h + t, d]);
  // latch plate on the jamb (photo bath-1)
  bx(g, M.chrome, [w / 2 + 0.018, 0.98, d], [w / 2 + 0.042, 1.1, d + 0.003]);
  return g;
}

/**
 * Hotel wall hair dryer (photo bath-3, enlarged; lead, 13 Nov 2026). A shield-shaped holder on the wall, widest at
 * the top where a collar carries the dryer; the dryer stands in it upright, leaning back a little: a short white
 * cap above the collar, a grey ribbed cone below it narrowing to a dark nozzle that points down and forwards. A
 * slim tapered handle leaves the cap sideways towards the mirror (local -x), dipping to its tip; the coiled cord
 * drops from the tip in one loose loop and comes back up to a straight lead under the holder. Three draw calls.
 */
export function hairDryer(M, { socket = false } = {}) {
  const g = new THREE.Group();
  const white = [], grey = [], dark = [], cone = [];
  const put = (list, geo, m) => { const q = geo.index ? geo.toNonIndexed() : geo; q.applyMatrix4(m); list.push(q); };
  const mat4 = (pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => new THREE.Matrix4().compose(
    new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl));
  // profiles are written top to bottom; the lathe wants them rising to face outwards
  const lathe = (pts, seg = 36) => new THREE.LatheGeometry(pts.slice().reverse().map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const cz = 0.085;                                                                    // the dryer's axis, out from the wall
  // holder: a shield against the wall, bevelled all round
  { const r = 0.016, s = new THREE.Shape();
    s.moveTo(-0.046 + r, 0.045); s.lineTo(0.046 - r, 0.045); s.quadraticCurveTo(0.046, 0.045, 0.046, 0.045 - r);
    s.lineTo(0.03, -0.128); s.quadraticCurveTo(0.027, -0.158, 0, -0.158); s.quadraticCurveTo(-0.027, -0.158, -0.03, -0.128);
    s.lineTo(-0.046, 0.045 - r); s.quadraticCurveTo(-0.046, 0.045, -0.046 + r, 0.045);
    put(white, new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 4, curveSegments: 10 }), mat4([0, 0, 0.009])); }
  put(white, new RoundedBoxGeometry(0.062, 0.04, 0.05, 3, 0.014), mat4([0, -0.004, 0.042]));   // the arm out to the collar
  // the dryer itself, leaning back so the nozzle looks down and forwards
  const D = mat4([0, 0, cz], [-0.2, 0, 0]);
  const on = (list, geo, m = new THREE.Matrix4()) => put(list, geo, D.clone().multiply(m));
  on(white, lathe([[0.046, 0.013], [0.057, 0.013], [0.0615, 0.006], [0.0595, -0.006], [0.052, -0.014], [0.046, -0.014]]));   // collar
  on(white, lathe([[0, 0.094], [0.026, 0.0935], [0.039, 0.0895], [0.045, 0.081], [0.0465, 0.07], [0.0465, 0.012]]));          // cap
  on(grey, new THREE.BoxGeometry(0.03, 0.0038, 0.001), mat4([0, 0.064, 0.0468]));         // maker's mark: two plain bars
  on(grey, new THREE.BoxGeometry(0.019, 0.0026, 0.001), mat4([0.0055, 0.0575, 0.0468]));
  on(cone, lathe([[0.0455, -0.012], [0.0445, -0.02], [0.039, -0.04], [0.031, -0.058], [0.0255, -0.068], [0.0235, -0.07]], 40));   // cone
  [0.0452, 0.0424, 0.0392, 0.0343].forEach((r, k) => on(grey, new THREE.TorusGeometry(r, 0.0011, 6, 36), mat4([0, -0.019 - k * 0.011, 0], [Math.PI / 2, 0, 0])));   // the cone's ribs, just proud of it
  on(dark, new THREE.CylinderGeometry(0.0215, 0.0215, 0.004, 24), mat4([0, -0.0685, 0]));   // the nozzle's mouth
  // handle: tapered, a little flattened, dipping to its tip
  const HL = 0.165, HP = [-0.036, 0.064, 0.004], dip = 0.2, yaw = 0.1;
  const H = mat4(HP, [0, yaw, dip]);
  on(white, new THREE.CylinderGeometry(0.0105, 0.0175, HL, 18), H.clone().multiply(mat4([-HL / 2, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.78])));
  on(white, new THREE.SphereGeometry(0.0105, 14, 10), H.clone().multiply(mat4([-HL, 0, 0], [0, 0, 0], [1, 1, 0.78])));
  on(white, new THREE.SphereGeometry(0.0205, 16, 10), H.clone().multiply(mat4([0.004, 0, 0], [0, 0, 0], [1.5, 0.9, 0.7])));   // where it grows out of the cap
  on(grey, new RoundedBoxGeometry(0.024, 0.006, 0.009, 2, 0.002), H.clone().multiply(mat4([-0.062, 0.0005, 0.0125])));        // slide switch
  const tip = new THREE.Vector3(-HL - 0.004, -0.006, 0).applyMatrix4(D.clone().multiply(H));
  // cord: a boot at the tip, a loose loop of coils, a straight lead back into the holder's foot
  put(white, new THREE.CylinderGeometry(0.0062, 0.0042, 0.03, 10), mat4([tip.x, tip.y - 0.014, tip.z]));
  const foot = new THREE.Vector3(0.006, -0.156, 0.02), leadEnd = new THREE.Vector3(0.012, -0.262, 0.03);
  put(white, new THREE.TubeGeometry(new THREE.LineCurve3(foot, leadEnd), 3, 0.0027, 6), new THREE.Matrix4());
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(tip.x, tip.y - 0.03, tip.z), new THREE.Vector3(tip.x - 0.012, tip.y - 0.13, 0.062), new THREE.Vector3(tip.x + 0.004, tip.y - 0.27, 0.05),
    new THREE.Vector3(-0.145, -0.385, 0.042), new THREE.Vector3(-0.075, -0.425, 0.04), new THREE.Vector3(-0.012, -0.37, 0.036), leadEnd]);
  const turns = Math.round(path.getLength() / 0.0105), N = turns * 10, F = path.computeFrenetFrames(N, false), pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = t * Math.PI * 2 * turns, c = path.getPointAt(t), rr = 0.0082 * Math.min(1, 6 * t, 6 * (1 - t)) + 0.0005;
    pts.push(c.addScaledVector(F.normals[i], Math.cos(a) * rr).addScaledVector(F.binormals[i], Math.sin(a) * rr));
  }
  put(white, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, 0.0026, 5, false), new THREE.Matrix4());
  g.add(shadow(new THREE.Mesh(mergeGeometries(white), M.plastic)));
  g.add(shadow(new THREE.Mesh(mergeGeometries(grey), M.grey)));
  g.add(shadow(new THREE.Mesh(mergeGeometries(cone), M.dryerGrey || M.grey)));
  g.add(shadow(new THREE.Mesh(mergeGeometries(dark), M.dark), false));
  if (socket) {
    const y0 = -0.56;
    rbox(g, M.socket, [0.08, 0.08, 0.012], [0, y0 + 0.08, 0.006], 0.006);               // switch
    bx(g, M.socketIn, [-0.024, y0 + 0.07, 0.012], [0.024, y0 + 0.095, 0.014], false);
    rbox(g, M.socket, [0.08, 0.08, 0.012], [0, y0, 0.006], 0.006);                      // socket
    cyl(g, M.grey, 0.022, 0.022, 0.006, [0, y0, 0.0125], 24, [Math.PI / 2, 0, 0]);
  }
  return g;
}

export function towelBar(M, { len = 0.55 } = {}) {
  const g = new THREE.Group();
  cyl(g, M.chrome, 0.01, 0.01, len, [0, 0, 0.07], 10, [0, 0, Math.PI / 2]);
  g.add(towel(M, { w: len - 0.1, drop: [0.32, 0.28], at: [0, 0, 0.07], bar: 0.01 }));   // no room uses it now
  return g;
}

/** Low boxed-in cistern ledge behind back-to-wall toilet and bidet. */
export function cisternLedge(M, { len = 1.0, h = 0.5, depth = 0.18 } = {}) {
  const g = new THREE.Group();
  bx(g, M.ceramic, [-len / 2, 0, 0], [len / 2, h, depth]);
  return g;
}

/** Double toilet-roll holder (two rolls on spindles, one above the other). */
export function rollHolder(M) {
  const g = new THREE.Group();
  // two rolls, one above the other, each on a chrome spindle straight out of the wall (photo bath-2)
  for (const y of [0, -0.15]) {
    cyl(g, M.chrome, 0.02, 0.02, 0.01, [0, y, 0.005], 18, [Math.PI / 2, 0, 0]);       // wall rosette
    cyl(g, M.chrome, 0.007, 0.007, 0.13, [0, y, 0.07], 10, [Math.PI / 2, 0, 0]);
    cyl(g, M.towel, 0.055, 0.055, 0.1, [0, y, 0.075], 24, [Math.PI / 2, 0, 0]);
    cyl(g, M.whiteMatte, 0.021, 0.021, 0.101, [0, y, 0.075], 14, [Math.PI / 2, 0, 0]);  // cardboard core
  }
  return g;
}

// ---------- terrace ----------
/** Terrace railing: flat top rail, bottom rail, thin vertical bars (photo 111). One mesh: it was one per bar, about
 *  thirty draw calls a railing, and the Suite's terrace view went over its budget (13 Nov 2026). */
export function railing(M, { len = 3.1, h = 1.0 } = {}) {
  const g = new THREE.Group(), parts = [];
  const bar = (x0, y0, z0, x1, y1, z1) => { const q = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); q.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parts.push(q); };
  bar(-len / 2, h - 0.012, -0.025, len / 2, h, 0.025);      // flat top rail
  bar(-len / 2, h - 0.05, -0.006, len / 2, h - 0.012, 0.006);
  bar(-len / 2, 0.06, -0.01, len / 2, 0.085, 0.01);
  for (const x of [-len / 2 + 0.01, len / 2 - 0.01]) bar(x - 0.015, 0, -0.015, x + 0.015, h, 0.015);
  for (let x = -len / 2 + 0.06; x <= len / 2 - 0.05; x += 0.115) bar(x - 0.006, 0.085, -0.006, x + 0.006, h - 0.05, 0.006);
  g.add(shadow(new THREE.Mesh(mergeGeometries(parts), M.railing)));
  return g;
}

/** Privacy screen of weathered vertical planks in a timber frame (photo 111). */
export function woodScreen(M, { w = 1.3, h = 1.9 } = {}) {
  const g = new THREE.Group();
  const W = M.weatheredWood, f = 0.05;
  bx(g, W, [-w / 2, 0, -0.03], [-w / 2 + f, h, 0.03]);
  bx(g, W, [w / 2 - f, 0, -0.03], [w / 2, h, 0.03]);
  bx(g, W, [-w / 2 + f, h - f, -0.03], [w / 2 - f, h, 0.03]);     // rails fit between the posts
  bx(g, W, [-w / 2 + f, 0, -0.03], [w / 2 - f, 0.06, 0.03]);
  // boards butt tight (photo terrace-1: no daylight between them), each a hair proud or shy of its neighbour so the
  // joints read as shadow lines; a thin backing closes whatever is left
  const pw = 0.14;
  bx(g, W, [-w / 2 + f, 0.06, -0.016], [w / 2 - f, h - f, -0.011]);
  for (let x = -w / 2 + f, k = 0; x < w / 2 - f - 0.01; x += pw, k++) {
    const b = bx(g, W, [x + 0.0008, 0.06, -0.011], [Math.min(x + pw, w / 2 - f) - 0.0008, h - f, 0.011 + (k % 3) * 0.0015]);
    // every board its own stretch of the weathered picture (they all showed the same blotches, side by side)
    b.geometry = b.geometry.clone();
    const uv = b.geometry.attributes.uv, du = (k * 0.381966) % 1, dv = (k * 0.618034 * 1.7) % 1;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + du, uv.getY(i) + dv);
  }
  return g;
}

/** Plain slab/box (e.g. the white floor slab of the terrace above). size = [w, h, d], sits on y = 0. */
export function block(M, { size = [1, 0.2, 1], mat = 'soffit' } = {}) {
  const g = new THREE.Group();
  const [w, h, d] = size;
  bx(g, M[mat], [-w / 2, 0, -d / 2], [w / 2, h, d / 2], true, true);
  return g;
}

export function terraceSet(M) {
  const g = new THREE.Group();
  cyl(g, M.alu, 0.3, 0.3, 0.02, [0, 0.72, 0], 28);
  cyl(g, M.alu, 0.02, 0.02, 0.7, [0, 0.36, 0], 10);
  cyl(g, M.alu, 0.2, 0.2, 0.02, [0, 0.01, 0], 20);
  for (const s of [-1, 1]) {
    const c = new THREE.Group();
    bx(c, M.alu, [-0.22, 0.43, -0.22], [0.22, 0.46, 0.22]);
    bx(c, M.alu, [-0.22, 0.46, -0.24], [0.22, 0.85, -0.21]);
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) bx(c, M.alu, [x - 0.015, 0, z - 0.015], [x + 0.015, 0.43, z + 0.015]);
    c.position.set(s * 0.55, 0, 0); c.rotation.y = -s * Math.PI / 2;
    g.add(c);
  }
  return g;
}

export const BUILDERS = {
  tvUnit, wallSpot, downlight, bed, bedCover, panel, nightstand, bench, desk, chair, wardrobe, radiator, acUnit, door, slidingDoor,
  terraceDoor, bathtub, toilet, sink, towel, doorCasing, bathDoor, wallCylinder, bumperRail, hairDryer, towelBar, cisternLedge, rollHolder, railing, terraceSet, wainscot,
  socketPlate, thermostat, smokeDetector, curtain, woodScreen, block,
};
