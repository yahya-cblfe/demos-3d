// Suite-only builders: tufted lounge armchairs, turned coffee table, tiered
// floor lamp, maple Parsons table, salon TV corner, pine french doors/windows,
// hinged doors, ducted AC grille, hydromassage shower, suite bed cushions.
// Same conventions as src/builders.js (back on local z = 0, front +z, y = 0 floor).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bx, bed, bedHead, sink as baseSink, bathtub as baseBathtub, leverHandle } from './builders.js';

/** The shared sink, with its mirror kept free of projected photos (it shows a reflection, not a surface). */
export function sink(M, f) {
  const r = baseSink(M, f);
  const root = r.isObject3D ? r : r.group;
  // the round magnifier keeps a plain mirror face, not a live reflection: each live mirror draws the whole room
  // again, and the bathroom views were over the draw-call budget (check.mjs)
  const swap = [];
  root.traverse((o) => { if (o.userData.mirror && o.geometry?.type === 'CircleGeometry') swap.push(o); });
  for (const o of swap) {
    const m = new THREE.Mesh(o.geometry, M.mirror);
    m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
    o.parent.add(m); o.parent.remove(o);
  }
  root.traverse((o) => { if (o.isMesh && (o.material === M.mirror || o.userData.mirror)) o.userData.noPhoto = true; });
  return r;
}

/**
 * White lining between a window reveal and a narrower frame set in it (salon-1: the pine frame is about 1.47 wide
 * in a 1.69 reveal, frame top 2.06 under a 2.21 head). Local z = 0 is the frame's room-side face; the lining is
 * `t` thick behind it. w x h: the reveal; fw x fh: the frame.
 */
export function revealLining(M, { w = 1.69, h = 2.21, fw = 1.47, fh = 2.06, t = 0.03 } = {}) {
  const g = new THREE.Group();
  bx(g, M.wall, [-w / 2, 0, -t], [-fw / 2, h, 0]);
  bx(g, M.wall, [fw / 2, 0, -t], [w / 2, h, 0]);
  bx(g, M.wall, [-fw / 2, fh, -t], [fw / 2, h, 0]);
  mergeChildren(g);
  return g;
}

/**
 * Sliding door leaf on a wall face, with a face casing round the opening on the other jamb and the head
 * (salon-1: the wenge leaf stands parallel to the wall left of the salon doorway, its round knob at the jamb).
 * Built OPEN (slid by `w - lap` towards local -x); a click slides it shut. Local z = 0 is the wall face.
 */
// knob 'edge' (round 4, salon-1 enlarged): a round metal knob seen in profile, pointing along the doorway, so it stands
// on the leaf's leading edge: a satin bronze neck, a black rim and a pale flat face; 1.08 high (back-projected)
export function slidingLeaf(M, { w = 0.7, h = 2.03, lap = 0.03, mat = 'wenge', frameMat, casing = 0.09, knob = 'ball' } = {}) {
  const g = new THREE.Group();
  const F = M[frameMat || mat], L = M[mat], lw = w + 2 * lap;
  bx(g, F, [w / 2, 0, 0], [w / 2 + casing, h + casing, 0.015]);          // casing: far jamb and head
  bx(g, F, [-w / 2 - lap, h, 0], [w / 2, h + casing, 0.015]);
  const leaf = new THREE.Group();
  leaf.position.set(-w, 0, 0);              // open: leading edge `lap` inside the near jamb
  leaf.userData.interact = { kind: 'slide', to: [0, 0, 0], label: { es: 'Puerta', ca: 'Porta', en: 'Door' } };
  bx(leaf, L, [-lw / 2, 0.005, 0.02], [lw / 2, h + lap, 0.06]);
  if (knob === 'edge') {
    const ax = [0, 0, -Math.PI / 2], x0 = lw / 2, y = 1.08, z = 0.04;
    cy(leaf, M.knobBronze || M.alu, 0.016, 0.019, 0.034, [x0 + 0.017, y, z], 20, ax);       // neck
    cy(leaf, M.black, 0.027, 0.027, 0.012, [x0 + 0.04, y, z], 28, ax);                  // rim
    cy(leaf, M.whiteMatte || M.wall, 0.021, 0.021, 0.004, [x0 + 0.047, y, z], 28, ax);  // pale face
  } else {
    // round pull right at the leading edge (salon-1: the knob sits ~1 cm in from the leaf's edge, 1.06 high)
    cy(leaf, M.black, 0.014, 0.014, 0.05, [lw / 2 - 0.03, 1.06, 0.085], 12, [Math.PI / 2, 0, 0]);
    mesh(leaf, M.black, new THREE.SphereGeometry(0.03, 16, 12), [lw / 2 - 0.03, 1.06, 0.11]);
  }
  g.add(leaf);
  return g;
}

/**
 * Several coats of one paint in one mesh: `patches` are world boxes [x0, y0, z0, x1, y1, z1] (place the piece at
 * pos [0, 0], rot 0). For the salon's walls, which are parts of walls shared with other rooms, round their openings.
 */
// 21 Nov 2026: a patch may name its painted face (a 7th value, '+x', '-x', '+z' or '-z': the face towards the room);
// it is then that face alone, a plane where the box's face was. The 2 mm boxes' buried back faces shared lightmap and
// occlusion texels with the lit faces of other patches (the round-5 note in rooms/suite.js); without them the next bake
// can light the paint properly. Patches that meet edge to edge share their corners (no T-junctions), so joins stay shut.
export function paintPatches(M, { mat = 'wall', patches = [] } = {}) {
  const g = new THREE.Group();
  const geos = patches.map(([x0, y0, z0, x1, y1, z1, face]) => {
    if (face) {
      const alongX = face[1] === 'x', s = face[0] === '-' ? -1 : 1;
      const geo = new THREE.PlaneGeometry(alongX ? z1 - z0 : x1 - x0, y1 - y0);
      geo.rotateY(alongX ? (s * Math.PI) / 2 : s < 0 ? Math.PI : 0);
      geo.translate(alongX ? (s > 0 ? x1 : x0) : (x0 + x1) / 2, (y0 + y1) / 2, alongX ? (z0 + z1) / 2 : s > 0 ? z1 : z0);
      const p = geo.attributes.position, uv = geo.attributes.uv;   // UVs in metres, as the boxes'
      for (let i = 0; i < p.count; i++) uv.setXY(i, alongX ? p.getZ(i) : p.getX(i), p.getY(i));
      return geo;
    }
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {   // UVs in metres, in the plane of each face
      const x = p.getX(i) + (x0 + x1) / 2, y = p.getY(i) + (y0 + y1) / 2, z = p.getZ(i) + (z0 + z1) / 2;
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z, y); else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x, z); else uv.setXY(i, x, y);
    }
    return geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  });
  const m = new THREE.Mesh(mergeGeometries(geos), M[mat]);
  m.receiveShadow = true;
  g.add(m);
  return g;
}

/** Flat wooden panel on a wall (salon-1: the red-brown panel on the hall side, right of the salon doorway). */
export function woodPanel(M, { w = 0.3, h = 2.1, mat = 'mahogany', t = 0.02 } = {}) {
  const g = new THREE.Group();
  bx(g, M[mat], [-w / 2, 0, 0], [w / 2, h, t]);
  return g;
}

const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
function rb(parent, mat, [w, h, d], [x, y, z], r = 0.02, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat);
  m.position.set(x, y, z); m.rotation.set(...rot);
  parent.add(sh(m));
  return m;
}
function cy(parent, mat, rt, rbt, h, [x, y, z], seg = 20, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rbt, h, seg), mat);
  m.position.set(x, y, z); m.rotation.set(...rot);
  parent.add(sh(m));
  return m;
}
function mesh(parent, mat, geo, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  parent.add(sh(m));
  return m;
}
/**
 * Fewer draw calls: the plain meshes directly under `group` (no userData: nothing clickable, glass or mirror) are
 * merged into one mesh per material. Sub-groups (a door's moving leaf) are left alone.
 */
function mergeChildren(group) {
  const by = new Map();
  for (const o of [...group.children]) {
    if (!o.isMesh || Object.keys(o.userData).length) continue;
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(o);
  }
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); });
    const keys = (q) => Object.keys(q.attributes).sort().join();
    if (geos.some((q) => keys(q) !== keys(geos[0]))) continue;
    const m = merged(geos, mat);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    for (const o of list) group.remove(o);
    group.add(m);
  }
}
// dark lines of the outside shutters seen through the glass
const BAR = new THREE.MeshStandardMaterial({ color: '#4d5a5c', roughness: 0.6 });
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// ---------- bedroom ----------
/** Two-single "matrimonio" half: shared bed with navy throw and velvet cushions (blue behind, teal in front). */
export function suiteBed(M, f) {
  // The cloth-simulated bedding exists only for 1.95 m beds (builders.js bedCover); a shorter bed (the suite's measure
  // 1.82, docs/measurements/suite.md) is that bed scaled along its length, so it keeps the simulated duvet and throw.
  // `throwZ` / `throwDepth` stay in the scaled bed's own metres (they are divided back here).
  const L0 = 1.95, k = (f.len || L0) / L0;
  const inner = bed(M, { ...f, len: L0, cushions: 0, throwMat: f.throwMat || 'navyThrow', throwZ: (f.throwZ || 0) / k + 0.26 * (1 / k - 1), throwDepth: (f.throwDepth ?? 0.46) / k });
  inner.scale.z = k;
  // one draw call for the chrome legs and castor brackets and one for the castor wheels (were 10 meshes a bed; the
  // tub bathroom's view sits at the draw-call budget)
  for (const mat of [M.chrome, M.dark]) {
    const parts = inner.children.filter((o) => o.isMesh && o.material === mat && o.geometry.index);
    if (parts.length < 2) continue;
    const geos = parts.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); });
    if (geos.some((q) => Object.keys(q.attributes).join() !== Object.keys(geos[0].attributes).join())) continue;
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = parts[0].castShadow; m.receiveShadow = parts[0].receiveShadow;
    for (const o of parts) { inner.remove(o); o.geometry.dispose(); }
    inner.add(m);
  }
  const g = new THREE.Group(); g.add(inner);
  // the shared bed head (builders.js bedHead) rebuilt on the unscaled group so the cushions are not squashed by k:
  // pillows propped against the headboard with a second lying in front (bed-1..4); square velvet cushions standing
  // against them, blue behind and to the left, teal in front (bed-1: about 0.40 wide at 2.7 m, plump; 0.42 measures
  // best on bed-1..3), leaning back on the pillows as the old set did (bed-2 lost 3 with them standing in front)
  const old = inner.getObjectByName('bedHead');
  if (old) inner.remove(old);
  const fs = f.flapSide ?? ((f.id === 'bedB') === ((f.rot || 0) > 0) ? -1 : 1);
  const cs = f.cushion || 0.42;
  g.add(bedHead(M, { w: f.w || 0.9, seed: f.seed || 1, propped: true, L: M[f.linenMat || 'linen'], C: M.blueVelvet, C2: M.tealVelvet, cushion: [cs, cs, 0.17], square: true, zs: k, xs: [-0.1, 0.04], cushionZ: [0.5, 0.62], cushionLean: [0.57, 0.47], flapSide: fs }));
  return g;
}

/** Slatted dark-wood luggage rack (foot of the bed in photo 93). */
export function luggageRack(M, { len = 0.62, depth = 0.42 } = {}) {
  const g = new THREE.Group();
  for (const x of [-len / 2 + 0.03, len / 2 - 0.03]) rb(g, M.mahogany, [0.04, 0.42, depth], [x, 0.21, depth / 2], 0.01);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const z = 0.04 + (i * (depth - 0.08)) / (n - 1);
    rb(g, M.mahoganyH, [len - 0.02, 0.025, 0.045], [0, 0.43, z], 0.008);
  }
  mergeChildren(g);
  return g;
}

/** Ducted air-conditioning grille (photo 96, above the door). */
export function acGrille(M, { w = 0.6, h = 0.14 } = {}) {
  const g = new THREE.Group();
  bx(g, M.whiteMatte, [-w / 2, -h / 2, 0], [w / 2, h / 2, 0.015]);
  for (let i = 0; i < 6; i++) {
    const y = -h / 2 + 0.025 + (i * (h - 0.05)) / 5;
    bx(g, M.grey, [-w / 2 + 0.025, y - 0.004, 0.0], [w / 2 - 0.025, y + 0.004, 0.017], false);
  }
  mergeChildren(g);
  return g;
}

/**
 * Hinged door with frame; `open` in degrees (0 = closed), hinge on the left (local -x).
 * reveal > 0 (the wall thickness): no deep jamb, the wall's own white reveal shows (salon-1 shows white reveals with
 * the casing on the face only); casing = [front, back] face-casing widths (0 = none), leaf flush with the front face.
 */
// swing: how far a door that is shut at rest opens on a click (degrees; less where a wall stops it)
export function hingedDoor(M, { w = 0.8, h = 2.05, mat = 'wenge', open = 0, frameMat, knob = 'round', flip = false, reveal = 0, casing = [0.06, 0.06], swing = 95, cap = 'teal' } = {}) {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  // flip: hinge on the right (local +x) instead of the left
  if (flip) g.scale.x = -1;
  outer.add(g);
  const F = M[frameMat || mat];
  // the frame's head pieces stay meshes of their own (added after the merge below): the walking grid leaves out
  // whatever is wholly above head height, and a head merged with its jambs is not, so it closed the doorway to
  // walking (the tub bathroom could not be reached, 13 Nov 2026)
  const heads = [];
  if (reveal > 0) {
    casing.forEach((cw, i) => {
      if (!cw) return;
      const s = i === 0 ? 1 : -1, z0 = s * reveal / 2, z1 = s * (reveal / 2 + 0.015), za = Math.min(z0, z1), zb = Math.max(z0, z1);
      bx(g, F, [-w / 2 - cw, 0, za], [-w / 2, h + cw, zb]);
      bx(g, F, [w / 2, 0, za], [w / 2 + cw, h + cw, zb]);
      heads.push([[-w / 2, h, za], [w / 2, h + cw, zb]]);
    });
  } else {
    bx(g, F, [-w / 2 - 0.06, 0, -0.06], [-w / 2, h + 0.06, 0.06]);
    bx(g, F, [w / 2, 0, -0.06], [w / 2 + 0.06, h + 0.06, 0.06]);
    heads.push([[-w / 2 - 0.06, h, -0.06], [w / 2 + 0.06, h + 0.06, 0.06]]);
  }
  const leaf = new THREE.Group();
  leaf.position.set(-w / 2, 0, reveal > 0 ? reveal / 2 - 0.02 : 0.04);
  leaf.rotation.y = -THREE.MathUtils.degToRad(open);
  // clickable: from the pose the photos show to shut (or, if it is shut in the photos, to 95 degrees open)
  leaf.userData.interact = { kind: 'hinge', to: open ? 0 : -THREE.MathUtils.degToRad(swing), label: { es: 'Puerta', ca: 'Porta', en: 'Door' } };
  // 3 mm clear of each jamb and of the head, 5 mm off the floor: a leaf as wide as its opening has its edges in the
  // plane of the frame's inner faces, and two faces in one plane flicker in dots on screen (the shared door's rule)
  bx(leaf, M[mat], [0.003, 0.005, -0.02], [w - 0.003, h - 0.003, 0.02]);
  for (const s of [-1, 1]) {
    if (knob === 'round') {
      cy(leaf, M.black, 0.012, 0.012, 0.05, [w - 0.07, 1.0, s * 0.045], 12, [Math.PI / 2, 0, 0]);
      mesh(leaf, M.black, new THREE.SphereGeometry(0.03, 16, 12), [w - 0.07, 1.0, s * 0.075]);
    }
  }
  // hinge plates on the hinge edge (photo door-1)
  for (const y of [0.22, h / 2, h - 0.22]) bx(g, M.alu, [-w / 2 - 0.004, y - 0.05, 0.055], [-w / 2 + 0.012, y + 0.05, 0.062], false);
  mergeChildren(g); mergeChildren(leaf);   // casing and hinge plates, knobs: one mesh per material
  // the lever modelled in Blender (builders.js leverHandle), green-capped as on door-1, both faces, arm towards the hinge
  if (knob === 'lever') for (const s of [-1, 1]) leverHandle(leaf, M, { x: w - 0.065, y: 1.0, z: s * 0.02, face: s, dir: -1, cap });
  for (const [a, c] of heads) bx(g, F, a, c);
  if (mat === 'frosted') leaf.traverse((o) => { if (o.isMesh) o.userData.noOcclude = true; });
  g.add(leaf);
  return outer;
}

/**
 * The shared bath; `r5` (round 5, bath2-1): the tub's tap end, with its mixer, hand shower and the hinged glass screen,
 * stands against the east wall beside the WC (bath2-1: the screen's fixed strip, the mixer and the shower rail are on
 * the wall where the tub meets the WC's boxing). It had its fixtures at the far (door) end and stood 0.18 off the east
 * wall, out of bath2's frame. { dx, fixtures }: the new place (+x metres) and end. The old tub is kept hidden for the
 * bake (see `retire`); the new one is the shared builder's, drawn with `unbaked` materials.
 */
export function bathtub(M, f = {}) {
  const g = baseBathtub(M, f);
  if (!f.r5) return g;
  retire(g);
  const n = baseBathtub(M, { ...f, fixtures: f.r5.fixtures || f.fixtures });
  n.position.x += f.r5.dx || 0;
  // the copy goes without the occlusion map (unbaked): its ceramic, which the old tub took at about 0.8 under its rim
  // and in the corner, is shaded by that much (bath2-1: the front panel reads L 76 b 11; unshaded it read L 86 b 0)
  const shade = new Map();
  n.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    if (!o.material.isMeshStandardMaterial || o.material.transparent) return;
    if (o.material === M.ceramic) {
      if (!shade.has(o.material)) { const c = unbaked(o.material).clone(); c.defines = { ...unbaked(o.material).defines }; c.onBeforeCompile = o.material.onBeforeCompile; c.customProgramCacheKey = o.material.customProgramCacheKey; c.color.multiply(new THREE.Color(0.84, 0.81, 0.76)); shade.set(o.material, c); }
      o.material = shade.get(o.material);
    } else o.material = unbaked(o.material);
  });
  g.add(n);
  return g;
}

// ---------- round 5: pieces rebuilt without re-baking ----------
// The committed light bake (assets/bake/suite) is keyed to every opaque surface in the room, its place to the millimetre
// included (src/lightmap.js, the layout fingerprint): one surface added, removed or moved and the room drops both the
// baked light and the live mode's occlusion map. It cannot be re-baked on this machine (round 5 brief). So a piece
// rebuilt in round 5 keeps its old surfaces, built exactly as before but hidden (`retire`), and draws its new ones with
// materials outside the bake (`unbaked`: a copy marked transparent at full opacity: src/lightmap.js leaves transparent
// surfaces out; the baked mode lights them with the fit of the baked light around them, the live mode with its lights,
// without the occlusion map). The engine neither casts nor receives shadows with them, and does not pick (click)
// them; `proxy` stands in for both: an invisible box (no colour, no depth) that casts the piece's shadow and takes its
// clicks, also outside the bake. At the next re-bake: drop the old surfaces and `unbaked`, keep the new geometry.
const unbakedOf = new WeakMap();
function unbaked(m) {
  if (!m) return m;
  let c = unbakedOf.get(m);
  if (!c) {
    c = m.clone(); c.defines = { ...c.defines, ...m.defines }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
    c.transparent = true; c.opacity = 1; c.depthWrite = true;
    unbakedOf.set(m, c);
  }
  return c;
}
function retire(g) { g.traverse((o) => { if (o.isMesh) o.visible = false; }); }
const PROXY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function proxy(parent, [x0, y0, z0], [x1, y1, z1]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), PROXY);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = true;
  parent.add(m);
  return m;
}
/** Rounded boxes from min/max corners, merged into one mesh of material `mat` (UVs in metres along the long side). */
function rboxes(parent, mat, boxes, r = 0.004) {
  if (!boxes.length) return null;
  const geos = boxes.map(([[x0, y0, z0], [x1, y1, z1]]) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
    const uv = geo.attributes.uv, p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {   // metres, so a wood texture keeps its scale on long and short pieces alike
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      const u = ax > 0.5 ? p.getZ(i) + z0 : p.getX(i) + x0, v = ay > 0.5 ? p.getZ(i) + z0 : p.getY(i) + y0;
      uv.setXY(i, u, v);
    }
    return geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  });
  const m = merged(geos, mat);
  parent.add(m);
  return m;
}

/**
 * Round 5: the pine french door / window rebuilt from salon-1 (exact camera, the door 4.3 mm a pixel) and lounge-1.
 * Fixed frame 4 cm (jambs, head) with a 2.5 cm sill; two leaves: outer stile 5 cm, meeting stiles 5.8 cm, top rail
 * 6.7 cm, a solid bottom panel to 0.27 m (salon-1: glass from 0.27 to 1.95 in a 2.06 frame; the old leaves had 7 cm
 * stiles and rails and a 0.38 panel). Inside each leaf, on the room side of the glass, a white roman blind (salon-1:
 * the glass is filled with white cloth, backlit) with seven grey rods, a heavier grey bottom bar and a grey tape down
 * both sides (salon-1 enlarged: the rods are 6 mm, about 0.21 apart; they were dark lines behind the glass, read as the
 * slats of outside shutters). Three hinges on each jamb (salon-1 shows the top two of each side; bed-2 on its window),
 * a chrome espagnolette lever on the meeting stile 0.84..1.04 high (salon-1).
 * `shutters` (lounge-1): outside the frame, in the reveal's outer end, two leaves of horizontal pine boards (about 0.105
 * each, with a stile down each edge and a rail at 0.95 on the room side), hinged on the outer arrises. Built open,
 * folded back against the facade outside (salon-1: the blind is bright, no shutter in the reveal); `shutterOpen` [left,
 * right] in degrees (180 = flat on the facade; the salon's left one stops at the terrace's side wall: 90, ASSUMED).
 * `click`: one click opens both leaves into the room (`swing` degrees, lounge-1: about 95) and closes the shutters, as
 * lounge-1 shows them; the next puts both back.
 * Local frame as the old pineDoor: z = 0 is the frame's centre, +z the room. `rw`, `rd`: the reveal's width and the
 * depth from the frame's centre to the facade's outer face (the shutters' hinges).
 */
function frenchDoorR5(M, { w, h, rw, rd = 0.17, click = false, swing = 95, shutters = false, shutterOpen = [180, 180], rods = 7, handle = true }) {
  const g = new THREE.Group();
  const P = unbaked(M.pine), PH = unbaked(M.pineH), BL = unbaked(M.blindWhite || M.whiteMatte), ROD = unbaked(BAR), MET = unbaked(M.chrome), HNG = unbaked(M.alu);
  const fw = w / 2 - 0.002, fj = 0.04, sill = 0.025, fd = 0.035;   // 2 mm inside the old frame: off the lining's edge
  // fixed frame: jambs, head, sill
  rboxes(g, P, [[[-fw, 0, -fd], [-fw + fj, h - fj, fd]], [[fw - fj, 0, -fd], [fw, h - fj, fd]]]);
  rboxes(g, PH, [[[-fw, h - fj, -fd], [fw, h, fd]], [[-fw + fj, 0, -fd], [fw - fj, sill, fd]]]);
  // 21 Nov 2026: the frame's shadow. Its pine is `unbaked` (drawn as transparent), so it cast none, and only the leaves'
  // proxies stopped the sun: it came in through the jambs (4 cm), the 2 mm between frame and lining, the head and the
  // 4 mm where the leaves meet, and drew thin bright lines across the beds (bedSide: on the cushions and the throw).
  // Invisible boxes over the frame, a few mm wider than it, close those slots (the leaves' proxies now overlap at the
  // meeting stiles, below)
  for (const s of [-1, 1]) proxy(g, [Math.min(s * (fw + 0.006), s * (fw - fj)), 0, -fd], [Math.max(s * (fw + 0.006), s * (fw - fj)), h + 0.006, fd]);
  proxy(g, [-fw, h - fj - 0.004, -fd], [fw, h + 0.006, fd]);
  proxy(g, [-fw, 0, -fd], [fw, sill + 0.004, fd]);
  // hinge knuckles on the jamb's inner edge, at the room face (salon-1: dark metal, ~9 cm)
  const hx = fw - fj, hy = [0.3, 1.05, h - 0.32];
  const knuckles = [];
  for (const s of [-1, 1]) for (const y of hy) { const k = new THREE.CylinderGeometry(0.006, 0.006, 0.09, 12); k.translate(s * hx, y, fd + 0.004); knuckles.push(k); }
  g.add(merged(knuckles, HNG));
  // leaves
  const lw = hx - 0.002, y0 = sill + 0.003, y1 = h - fj - 0.003, os = 0.05, ms = 0.058, tr = 0.067, gy0 = 0.27, gy1 = y1 - tr;
  const lz0 = -0.02, lz1 = 0.03;
  const swingers = [];
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Group();
    leaf.position.set(s * hx, 0, lz1);   // hinge axis on the room face, at the jamb
    // leaf-local x runs from the hinge (0) to the meeting edge (-s * lw)
    const X = (a, b) => (s < 0 ? [a, b] : [-b, -a]);
    const [ox0, ox1] = X(0, os), [mx0, mx1] = X(lw - ms, lw), [ax0, ax1] = X(0, lw), [gx0, gx1] = X(os, lw - ms);
    rboxes(leaf, P, [[[ox0, y0, lz0 - lz1], [ox1, y1, 0]], [[mx0, y0, lz0 - lz1], [mx1, y1, 0]]]);
    rboxes(leaf, PH, [[[gx0, gy1, lz0 - lz1], [gx1, y1, 0]], [[gx0, y0, lz0 - lz1], [gx1, gy0, 0]]]);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(gx1 - gx0, gy1 - gy0), M.glass);
    gl.position.set((gx0 + gx1) / 2, (gy0 + gy1) / 2, -0.03); gl.userData.noOcclude = true;
    leaf.add(gl);
    // the blind, on the room side of the glass, 6 mm in from the rebate
    const bx0 = gx0 + 0.006, bx1 = gx1 - 0.006, by0 = gy0 + 0.008, by1 = gy1 - 0.006, bz = -0.016;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0, by1 - by0), BL);
    cloth.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, bz); cloth.userData.noOcclude = true;
    leaf.add(cloth);
    const parts = [];
    for (let i = 1; i <= rods; i++) {   // rods across, evenly between the head and the bottom bar
      const y = by0 + 0.02 + ((by1 - by0 - 0.02) * i) / (rods + 1);
      const c = new THREE.CylinderGeometry(0.003, 0.003, bx1 - bx0, 8); c.rotateZ(Math.PI / 2); c.translate((bx0 + bx1) / 2, y, bz + 0.004);
      parts.push(c);
    }
    const bar = new RoundedBoxGeometry(bx1 - bx0, 0.016, 0.008, 2, 0.003); bar.translate((bx0 + bx1) / 2, by0 + 0.008, bz + 0.004); parts.push(bar);
    for (const x of [bx0 + 0.006, bx1 - 0.006]) { const t = new THREE.BoxGeometry(0.012, by1 - by0, 0.002); t.translate(x, (by0 + by1) / 2, bz + 0.0015); parts.push(t); }
    leaf.add(merged(parts.map((q) => (q.index ? q.toNonIndexed() : q)), ROD));
    if (handle && s > 0) {   // espagnolette on the right leaf's meeting stile (salon-1: plate and lever, 0.84..1.04)
      const hx0 = (mx0 + mx1) / 2;
      const hp = [new RoundedBoxGeometry(0.026, 0.2, 0.008, 2, 0.003).translate(hx0, 0.94, 0.004), new RoundedBoxGeometry(0.018, 0.11, 0.014, 2, 0.006).translate(hx0, 0.9, 0.018)];
      leaf.add(merged(hp, MET));
    }
    // stands in for the leaf: its shadow (the blind's cloth is opaque) and its clicks; 3 mm past the meeting edge, so
    // the two leaves' shadows overlap there (the 4 mm between them let a line of sun in)
    const [px0, px1] = X(0, lw + 0.003);
    proxy(leaf, [Math.min(px0, px1), y0, lz0 - lz1], [Math.max(px0, px1), y1, 0]);
    if (click) { leaf.userData.onRot = ['y', s * THREE.MathUtils.degToRad(swing)]; swingers.push(leaf); }
    g.add(leaf);
    return leaf;
  });
  if (shutters) {
    // shutters: hinged on the reveal's outer arrises (z = -rd), boards on the outside face, stiles and a rail behind
    const sw = rw / 2 - 0.004, sh = Math.min(2.19, h + 0.12), st = 0.028, board = 0.105, gap = 0.003;
    [-1, 1].forEach((s, i) => {
      const sh0 = new THREE.Group();
      sh0.position.set(s * rw / 2, 0.01, -rd);
      const X = (a, b) => (s < 0 ? [a, b] : [-b, -a]);   // from the hinge (0) to the meeting edge
      const [ax0, ax1] = X(0.002, sw);
      const n = Math.round(sh / board), bh = sh / n, boards = [];
      for (let k = 0; k < n; k++) boards.push([[ax0, k * bh + gap / 2, 0.004], [ax1, (k + 1) * bh - gap / 2, 0.004 + st * 0.6]]);
      rboxes(sh0, PH, boards, 0.003);
      const [e0, e1] = X(0.002, 0.07), [f0, f1] = X(sw - 0.07, sw);
      rboxes(sh0, P, [[[e0, 0, 0.004 + st * 0.6], [e1, sh, 0.004 + st]], [[f0, 0, 0.004 + st * 0.6], [f1, sh, 0.004 + st]]]);
      const [r0, r1] = X(0.07, sw - 0.07);
      rboxes(sh0, PH, [[[r0, 0.9, 0.004 + st * 0.6], [r1, 0.98, 0.004 + st]], [[r0, sh - 0.12, 0.004 + st * 0.6], [r1, sh - 0.05, 0.004 + st]]]);
      proxy(sh0, [Math.min(ax0, ax1), 0, 0.004], [Math.max(ax0, ax1), sh, 0.004 + st]);
      // built open: turned outwards about the hinge (180 = folded flat on the facade); the click shuts it
      sh0.rotation.y = -s * THREE.MathUtils.degToRad(shutterOpen[i]);
      if (click) { sh0.userData.onRot = ['y', 0]; swingers.push(sh0); }
      g.add(sh0);
    });
  }
  if (click) g.userData.interact = { kind: 'switch', dur: 1.3, label: { es: 'Puerta y postigos', ca: 'Porta i finestrons', en: 'Door and shutters' } };
  return g;
}

/**
 * Pine french door / window: frame, two glazed leaves with horizontal glazing
 * bars (the hotel's backlit slatted look). y = sill height; h = clear height.
 * `r5` (round 5): the old geometry is kept, hidden, for the bake, and the door is drawn by frenchDoorR5 with these
 * options ({ rw, rd, click, swing, shutters, shutterOpen }).
 */
export function pineDoor(M, opts = {}) {
  const g = pineDoorV4(M, opts);
  if (!opts.r5) return g;
  retire(g);
  g.add(frenchDoorR5(M, { w: opts.w ?? 1.3, h: opts.h ?? 2.25, ...opts.r5 }));
  return g;
}
function pineDoorV4(M, { w = 1.3, h = 2.25, bars = 9, open = 0, panel = 0, blind = false } = {}) {
  const g = new THREE.Group();
  const P = M.pine, PH = M.pineH, f = 0.06;
  bx(g, P, [-w / 2, 0, -0.05], [-w / 2 + f, h, 0.05]);
  bx(g, P, [w / 2 - f, 0, -0.05], [w / 2, h, 0.05]);
  bx(g, PH, [-w / 2, h - f, -0.05], [w / 2, h, 0.05]);
  bx(g, PH, [-w / 2, 0, -0.05], [w / 2, 0.035, 0.05]);
  const lw = (w - 2 * f) / 2, lh = h - f - 0.035;
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group();
    const hx = s * (w / 2 - f);
    leaf.position.set(hx, 0.035, 0.03);
    leaf.rotation.y = s * THREE.MathUtils.degToRad(open);
    const x0 = s < 0 ? 0 : -lw, x1 = s < 0 ? lw : 0;
    const st = 0.07;
    bx(leaf, P, [x0, 0, -0.025], [x0 + st, lh, 0.025]);
    bx(leaf, P, [x1 - st, 0, -0.025], [x1, lh, 0.025]);
    bx(leaf, PH, [x0, lh - st, -0.025], [x1, lh, 0.025]);
    const b0 = panel || (h > 1.95 ? 0.16 : st), b1 = lh - st;
    bx(leaf, PH, [x0, 0, -0.025], [x1, b0, 0.025]);
    // the slatted shutters outside read through the glass as thin dark lines (photos salon-1, bed-2)
    // one mesh for all the lines of a leaf (one draw call, not one per bar)
    const barMeshes = [];
    for (let i = 1; i < bars; i++) {
      const y = b0 + ((b1 - b0) * i) / bars;
      barMeshes.push(bx(leaf, BAR, [x0 + st, y - 0.005, -0.03], [x1 - st, y + 0.005, -0.024], false, true));
    }
    if (barMeshes.length > 1) {
      const geos = barMeshes.map((m) => { m.updateMatrix(); leaf.remove(m); return m.geometry.clone().applyMatrix4(m.matrix); });
      const merged = new THREE.Mesh(mergeGeometries(geos), BAR);
      merged.receiveShadow = true;
      leaf.add(merged);
    }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(lw - 2 * st, b1 - b0), M.glass);
    gl.position.set((x0 + x1) / 2, (b0 + b1) / 2, 0);
    gl.userData.noOcclude = true;
    leaf.add(gl);
    // closed outside blind, backlit: a warm white field behind the slat lines
    // (salon-1, bed-1/2, lounge-1 side window) instead of the open sky
    if (blind) {
      const bl = new THREE.Mesh(new THREE.PlaneGeometry(lw - 2 * st, b1 - b0), M.blindWhite);
      bl.position.set((x0 + x1) / 2, (b0 + b1) / 2, -0.045);
      bl.userData.noOcclude = true;
      leaf.add(bl);
    }
    // brass-ish espagnolette handle on one leaf
    if (s > 0 && h > 1.5) bx(leaf, M.chrome, [x0 + 0.02, h * 0.45, 0.025], [x0 + 0.04, h * 0.45 + 0.16, 0.045]);
    mergeChildren(leaf);   // stiles, rails: one mesh per wood (the glass and blind keep their own)
    g.add(leaf);
  }
  if (!open) {
    // shut leaves never move (nothing to click): build them into the frame, then one mesh per material, glass and
    // blind included (they keep their flags), so a door is six draw calls
    for (const leaf of g.children.filter((o) => o.isGroup)) {
      leaf.updateMatrix();
      for (const o of [...leaf.children]) { o.applyMatrix4(leaf.matrix); g.add(o); }
      g.remove(leaf);
    }
    for (const flag of ['noOcclude']) {
      const list = g.children.filter((o) => o.isMesh && o.userData[flag]);
      const byMat = new Map(); for (const o of list) { if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(o); }
      for (const [mat, l] of byMat) {
        if (l.length < 2) continue;
        const m = new THREE.Mesh(mergeGeometries(l.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); })), mat);
        m.userData[flag] = true; m.receiveShadow = l[0].receiveShadow; m.castShadow = l[0].castShadow;
        for (const o of l) g.remove(o);
        g.add(m);
      }
    }
  }
  mergeChildren(g);
  return g;
}

/** Hydromassage shower: low tray, two glass panels, column with head and jets. */
export function showerCorner(M, { w = 0.9, d = 0.9 } = {}) {
  const g = new THREE.Group();
  rb(g, M.ceramic, [w, 0.06, d], [0, 0.03, d / 2], 0.015);
  bx(g, M.ceramicIn, [-w / 2 + 0.04, 0.06, 0.04], [w / 2 - 0.04, 0.062, d - 0.04], false);
  cy(g, M.chrome, 0.035, 0.035, 0.005, [0, 0.064, d / 2], 16);
  // column (the back wall is local z = 0)
  rb(g, M.alu, [0.22, 1.35, 0.06], [0, 0.95, 0.04], 0.02);
  for (const y of [0.75, 0.95, 1.15]) cy(g, M.chrome, 0.018, 0.018, 0.01, [0, y, 0.075], 12, [Math.PI / 2, 0, 0]);
  cy(g, M.chrome, 0.012, 0.012, 0.35, [0, 1.75, 0.04], 10);
  cy(g, M.chrome, 0.11, 0.11, 0.015, [0, 1.95, 0.2], 24);
  cy(g, M.chrome, 0.012, 0.012, 0.18, [0, 1.93, 0.11], 10, [Math.PI / 2, 0, 0]);
  // glass: front panel and side panel. Double-sided so the screen reads from the room as well as from
  // inside the shower (a single-sided plane faced away and vanished from the bathroom view).
  const G = M.glass.clone(); G.side = THREE.DoubleSide;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, 1.9), G);
  front.position.set(-w * 0.2, 1.01, d); front.userData.noOcclude = true;
  const side = new THREE.Mesh(new THREE.PlaneGeometry(d, 1.9), G);
  side.position.set(w / 2, 1.01, d / 2); side.rotation.y = Math.PI / 2; side.userData.noOcclude = true;
  g.add(front, side);
  bx(g, M.chrome, [-w / 2, 1.94, d - 0.01], [w / 2, 1.96, d + 0.01], false);
  bx(g, M.chrome, [w / 2 - 0.01, 1.94, 0], [w / 2 + 0.01, 1.96, d], false);
  mergeChildren(g);
  return g;
}

/**
 * Walk-in shower across the whole back of a room (19 Nov 2026, the Suite's shower room rebuilt as an ordinary one):
 * a low tray from wall to wall, the hydromassage column on the back wall and one frameless glass door in the gap
 * beside the basin wall. Local frame: back wall z = 0, front edge z = d, width w centred on x; colX = the column's
 * place along the back wall; door = [x0, x1], the glass door's span on the front edge (hinged at x1, on the wall).
 */
export function showerWalkIn(M, { w = 1.88, d = 1.0, colX = 0, door = [0, 0.9], h = 1.95 } = {}) {
  const g = new THREE.Group();
  rb(g, M.ceramic, [w - 0.006, 0.05, d - 0.006], [0, 0.025, d / 2], 0.012);
  bx(g, M.ceramicIn, [-w / 2 + 0.05, 0.05, 0.05], [w / 2 - 0.05, 0.052, d - 0.05], false);
  cy(g, M.chrome, 0.04, 0.04, 0.005, [colX, 0.054, d * 0.55], 20);
  // column (as showerCorner's): body jets, riser, rain head
  rb(g, M.alu, [0.22, 1.35, 0.06], [colX, 0.95, 0.04], 0.02);
  for (const y of [0.75, 0.95, 1.15]) cy(g, M.chrome, 0.018, 0.018, 0.01, [colX, y, 0.075], 12, [Math.PI / 2, 0, 0]);
  cy(g, M.chrome, 0.012, 0.012, 0.35, [colX, 1.75, 0.04], 10);
  cy(g, M.chrome, 0.12, 0.12, 0.015, [colX, 1.95, 0.22], 24);
  cy(g, M.chrome, 0.012, 0.012, 0.2, [colX, 1.93, 0.12], 10, [Math.PI / 2, 0, 0]);
  // glass door, double-sided so it reads from both sides; two hinges on the wall side, a bar pull at the free edge
  const [x0, x1] = door, gw = x1 - x0 - 0.016, gz = d - 0.02;
  const G = M.glass.clone(); G.side = THREE.DoubleSide;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(gw, h - 0.06), G);
  pane.position.set((x0 + x1) / 2 - 0.004, 0.06 + (h - 0.06) / 2, gz); pane.userData.noOcclude = true;
  g.add(pane);
  for (const y of [0.35, h - 0.3]) rb(g, M.chrome, [0.05, 0.08, 0.03], [x1 - 0.022, y, gz], 0.004);
  // the pull stands in from the free edge, behind the basin wall's end (at the edge it showed beside the basin)
  for (const z of [gz - 0.03, gz + 0.03]) cy(g, M.chrome, 0.008, 0.008, 0.3, [x0 + 0.2, 1.05, z], 10);
  for (const y of [0.93, 1.17]) cy(g, M.chrome, 0.005, 0.005, 0.06, [x0 + 0.2, y, gz], 8, [Math.PI / 2, 0, 0]);
  // green glass edges (top and free edge), as on the tub's screen: without them a clear pane does not read
  if (M.tealGlass) {
    const e1 = bx(g, M.tealGlass, [x0 + 0.004, h - 0.008, gz - 0.005], [x1 - 0.012, h, gz + 0.005], false);
    const e2 = bx(g, M.tealGlass, [x0 + 0.004, 0.06, gz - 0.005], [x0 + 0.012, h - 0.008, gz + 0.005], false);
    e1.userData.noOcclude = e2.userData.noOcclude = true;
  }
  mergeChildren(g);
  return g;
}

/** Round magnifying mirror on a wall arm (bathroom photos). */
export function makeupMirror(M) {
  const g = new THREE.Group();
  cy(g, M.chrome, 0.03, 0.03, 0.02, [0, 0, 0.01], 16, [Math.PI / 2, 0, 0]);
  cy(g, M.chrome, 0.008, 0.008, 0.1, [0, 0, 0.06], 8, [Math.PI / 2, 0, 0]);
  cy(g, M.plastic, 0.11, 0.11, 0.02, [0, 0, 0.12], 32, [Math.PI / 2, 0, 0]);
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), M.mirror);
  m.position.set(0, 0, 0.131); m.userData.noOcclude = true;
  g.add(m);
  return g;
}

// ---------- upholstery and bent-wood helpers ----------
const smooth = (a, b, u) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Rounded box as a loose geometry (for merging), centred at c. */
function boxGeo(w, h, d, c, r = 0.008) {
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  geo.translate(...c);
  return geo;
}
/**
 * A bent-wood member lying in the chair's side plane: `pts` are [z, y] points along its centre line (z forward,
 * y up), `th` its thickness across the line (a number or a function of 0..1 along it), `wx` its width across the
 * chair (x). Centred on x = 0; UVs in metres (the extrusion's world UVs).
 */
function sideMember(pts, th, wx, seg = 56) {
  const path = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(z, y, 0)), false, 'centripetal');
  const P = path.getSpacedPoints(seg), top = [], bot = [];
  P.forEach((p, k) => {
    const t = path.getTangentAt(k / seg), h = (typeof th === 'function' ? th(k / seg) : th) / 2;
    top.push(new THREE.Vector2(p.x - t.y * h, p.y + t.x * h)); bot.push(new THREE.Vector2(p.x + t.y * h, p.y - t.x * h));
  });
  const b = Math.min(0.007, wx * 0.18);
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape([...top, ...bot.reverse()]), { depth: wx - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -(wx - 2 * b) / 2);
  geo.rotateY(-Math.PI / 2);                     // shape x -> chair z, extrusion -> across the chair
  return geo;
}
/**
 * Upholstered cushion: w along x, thickness h along y, d along z, the +y face carrying the buttons ([x, z] each).
 * A subdivided box whose faces stay separate (the box edges keep a seam crease): corners rounded in plan, the faces
 * domed by `puff`, the edge pinched towards the seam by `pinch`, each button pulling a dimple into the pile.
 * Returns { geo, tops } with the dimple bottoms ([x, y, z]) for the button heads. UVs in metres.
 */
function cushionGeometry(w, h, d, { seg = 36, round = 0.12, puff = 0.25, pinch = 0.2, buttons = [], dimple = 0.55, sigma = 0.024 } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d, seg, 4, seg);
  const p = geo.attributes.position, uv = geo.attributes.uv, n0 = geo.attributes.normal;
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const shape = (x, z) => {
    const ux = x / hw, uz = z / hd, e = Math.min(1, (Math.abs(ux) ** 4 + Math.abs(uz) ** 4) ** 0.25);
    return { e, t: hh * (1 - pinch * e ** 6 + puff * (1 - e * e)) };
  };
  const dent = (x, z) => buttons.reduce((s, [bx_, bz]) => s + Math.exp(-((x - bx_) ** 2 + (z - bz) ** 2) / (2 * sigma * sigma)), 0);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n0.getY(i), nx = n0.getX(i);
    if (Math.abs(ny) > 0.5) uv.setXY(i, x, z); else if (Math.abs(nx) > 0.5) uv.setXY(i, z, y); else uv.setXY(i, x, y);
    const ux = x / hw, uz = z / hd;
    const { t } = shape(x, z);
    let yy = (y / hh) * t;
    if (ny > 0.5) yy -= dimple * hh * Math.min(1, dent(x, z));
    p.setXYZ(i, x * (1 - round * Math.abs(uz) ** 8), yy, z * (1 - round * Math.abs(ux) ** 8));
  }
  geo.computeVertexNormals();
  const tops = buttons.map(([bx_, bz]) => [bx_, shape(bx_, bz).t - dimple * hh * Math.min(1, dent(bx_, bz)), bz]);
  return { geo, tops };
}
/** Merge loose geometries into one mesh (one draw call); indexed and non-indexed parts are made alike. */
function merged(geos, mat) {
  const anyIndexed = geos.some((q) => q.index), allIndexed = geos.every((q) => q.index);
  const list = anyIndexed && !allIndexed ? geos.map((q) => (q.index ? q.toNonIndexed() : q)) : geos;
  return sh(new THREE.Mesh(mergeGeometries(list), mat));
}

// ---------- salon ----------
/**
 * 1970s lounge armchair (salon-1, salon-2, lounge-1), rebuilt from the photos (plan round 3). Dark wood frame: on
 * each side one bent piece that is the flat arm and the front leg (the arm sweeps up at the back into the back
 * post and bends down at the front in a round corner into the straight front leg), and one long back post that
 * runs in a gentle S from the back foot up the side of the back; a side seat rail below the cushion. Upholstery:
 * a thick buttoned seat cushion, a deep-buttoned back cushion leaning back between the posts, and a rolled head
 * cushion lying over the top of the back. Origin at the centre of the footprint, front faces +z.
 * Three meshes (wood, velvet, buttons).
 */
export function armchair(M, { w = 0.72 } = {}) {
  const g = new THREE.Group();
  const W = M.chairFrame || M.mahogany, F = M.tufted;
  const wood = [];
  const at = (geo, x) => { geo.translate(x, 0, 0); wood.push(geo); };
  for (const s of [-1, 1]) {
    // arm and front leg: 3.4 cm thick on the arm, 5 cm in the leg below the bend; 5.8 cm wide (salon-1, lounge-1)
    // (salon-1's near chair and lounge-1's: the arm leaves the back post high, under the roll, and runs down in one
    // long sweep to the front corner)
    at(sideMember([[-0.318, 0.735], [-0.215, 0.655], [-0.09, 0.597], [0.08, 0.566], [0.25, 0.55], [0.322, 0.524],
      [0.346, 0.46], [0.351, 0.32], [0.352, 0.0]], (u) => 0.034 + 0.016 * smooth(0.6, 0.78, u), 0.058), s * (w / 2 - 0.029));
    // back post: back foot raked back a little, then up the side of the back and leaning back under the roll
    at(sideMember([[-0.345, 0.0], [-0.322, 0.2], [-0.302, 0.4], [-0.299, 0.53], [-0.318, 0.65], [-0.352, 0.74],
      [-0.372, 0.772]], 0.044, 0.042), s * (w / 2 - 0.036));
    at(boxGeo(0.03, 0.055, 0.62, [0, 0.29, 0.005]), s * (w / 2 - 0.05));                 // side seat rail
  }
  at(boxGeo(w - 0.1, 0.055, 0.032, [0, 0.29, 0.32]), 0);                                   // front rail
  at(boxGeo(w - 0.1, 0.055, 0.032, [0, 0.29, -0.3]), 0);                                   // back rail
  at(boxGeo(w - 0.12, 0.018, 0.6, [0, 0.31, 0.01]), 0);                                    // seat boards
  g.add(merged(wood, W));
  // velvet: seat cushion (top ~0.46, buttons in two rows), back cushion (3 x 3 buttons) and the head roll. Heights
  // from salon-1's fitted camera at the measured chair places (+-0.03): seat front 0.45, arm front 0.54, roll top 0.85
  const soft = [], heads = [];
  const seat = cushionGeometry(w - 0.11, 0.13, 0.6, { puff: 0.22, pinch: 0.18, round: 0.16,
    buttons: [[-0.17, -0.07], [0, -0.07], [0.17, -0.07], [-0.17, 0.14], [0, 0.14], [0.17, 0.14]], dimple: 0.45 });
  const seatM = new THREE.Matrix4().makeTranslation(0, 0.384, 0.02);
  soft.push(seat.geo.applyMatrix4(seatM));
  heads.push(...seat.tops.map((q) => new THREE.Vector3(...q).applyMatrix4(seatM)));
  const back = cushionGeometry(w - 0.12, 0.11, 0.42, { puff: 0.4, pinch: 0.25, round: 0.14, sigma: 0.022,
    buttons: [-0.13, 0, 0.13].flatMap((bz) => [[-0.17, bz], [0, bz], [0.17, bz]]), dimple: 0.85 });
  // leaning back about 14 deg: the button face forward and a little up, the top end back under the roll
  const backM = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.56, -0.28),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(76), 0, 0)), new THREE.Vector3(1, 1, 1));
  soft.push(back.geo.applyMatrix4(backM));
  heads.push(...back.tops.map((q) => new THREE.Vector3(...q).applyMatrix4(backM)));
  // head roll over the top of the back (salon-1: a full bolster, overhanging front and back)
  const r = 0.072, len = w - 0.14;
  const roll = new THREE.CapsuleGeometry(r, len, 6, 24);
  { const uv = roll.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * (len + Math.PI * r)); }
  roll.scale(0.92, 1, 1);   // a little flattened where it lies on the frame
  roll.rotateZ(Math.PI / 2); roll.translate(0, 0.79, -0.35);
  soft.push(roll);
  g.add(merged(soft, F));
  const btns = heads.map((v) => new THREE.SphereGeometry(0.011, 10, 8).scale(1, 1, 1).translate(v.x, v.y, v.z));
  g.add(merged(btns, M.tuftBtn));
  return g;
}

/**
 * Round coffee table (salon-1, lounge-1). 21 Nov 2026, rebuilt from both photos enlarged: a thin round top (about 2.2
 * cm) with a rounded edge, a deep plain apron ring under it (about 7 cm, set ~3.5 cm in from the edge) and four
 * straight square legs (about 4.5 cm) standing at the apron, under the top's edge, straight to the floor. It had turned
 * baluster legs set well in, a thick top with a bead round it and a shallow drum, which neither photo shows. `mat` /
 * `topMat`: the legs and apron / the top (sizes from the photos by eye: GUESS within 1 cm).
 */
export function coffeeTable(M, { r = 0.3, h = 0.5, mat = 'mahogany', topMat = 'mahoganyH' } = {}) {
  const g = new THREE.Group();
  const W = M[mat] || M.mahogany, T = M[topMat] || M.mahoganyH;
  const t = 0.022, e = t / 2;
  cy(g, T, r - e, r - e, t, [0, h - e, 0], 64);                                                        // top
  mesh(g, T, new THREE.TorusGeometry(r - e, e, 10, 64), [0, h - e, 0], [Math.PI / 2, 0, 0]);          // its rounded edge
  // apron ring: inner wall, bottom and outer wall in one profile
  const ra = r - 0.035, at = 0.018, ah = 0.07, y1 = h - t + 0.001, y0 = y1 - ah;
  mesh(g, W, lathe([[ra - at, y1], [ra - at, y0], [ra, y0], [ra, y1]], 56));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    // centred on the apron's outer face, turned to face out
    rb(g, W, [0.045, y1, 0.045], [Math.cos(a) * (ra - 0.006), y1 / 2, Math.sin(a) * (ra - 0.006)], 0.004, [0, -a, 0]);
  }
  mergeChildren(g);
  return g;
}

/** Floor lamp: chrome stem, round base, three-tier fabric drum shade. */
export function floorLamp(M, { h = 1.75 } = {}) {
  const g = new THREE.Group();
  cy(g, M.chrome, 0.14, 0.15, 0.02, [0, 0.01, 0], 32);
  cy(g, M.chrome, 0.009, 0.009, h - 0.3, [0, (h - 0.3) / 2, 0], 10);
  const shade = lathe([[0.17, 0], [0.17, 0.08], [0.115, 0.08], [0.115, 0.085], [0.2, 0.085], [0.2, 0.22], [0.13, 0.22], [0.13, 0.225], [0.16, 0.225], [0.16, 0.3]], 48);
  const s = new THREE.Mesh(shade, M.shade);
  s.position.y = h - 0.32; g.add(sh(s));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), M.lampGlow);
  bulb.position.y = h - 0.18; g.add(bulb);
  mergeChildren(g);
  return g;
}

/** Pale maple Parsons table (legs flush with the top). `len` along local x. */
export function parsonsTable(M, { len = 1.1, depth = 0.72, h = 0.75 } = {}) {
  const g = new THREE.Group();
  rb(g, M.mapleH, [len, 0.045, depth], [0, h - 0.0225, 0], 0.006);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    rb(g, M.maple, [0.065, h - 0.045, 0.065], [sx * (len / 2 - 0.0325), (h - 0.045) / 2, sz * (depth / 2 - 0.0325)], 0.005);
  bx(g, M.mapleH, [-len / 2 + 0.06, h - 0.13, -depth / 2 + 0.01], [len / 2 - 0.06, h - 0.045, -depth / 2 + 0.03]);
  bx(g, M.mapleH, [-len / 2 + 0.06, h - 0.13, depth / 2 - 0.03], [len / 2 - 0.06, h - 0.045, depth / 2 - 0.01]);
  mergeChildren(g);
  return g;
}

/** Wooden-cased radio + arched desk lamp, sitting on a table top at y. */
export function deskItems(M) {
  const g = new THREE.Group();
  rb(g, M.mahoganyH, [0.22, 0.12, 0.12], [0.0, 0.06, 0.0], 0.012);
  bx(g, M.black, [-0.1, 0.02, 0.06], [0.03, 0.1, 0.062], false);
  cy(g, M.alu, 0.022, 0.022, 0.02, [0.065, 0.06, 0.065], 16, [Math.PI / 2, 0, 0]);
  // lamp
  cy(g, M.alu, 0.07, 0.075, 0.02, [0.32, 0.01, -0.05], 24);
  const arc = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.32, 0.02, -0.05), new THREE.Vector3(0.32, 0.5, -0.1), new THREE.Vector3(0.12, 0.4, -0.02)), 20, 0.008, 8);
  mesh(g, M.alu, arc);
  cy(g, M.plastic, 0.025, 0.045, 0.09, [0.11, 0.37, -0.02], 20);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), M.lampGlow);
  lens.rotation.x = Math.PI / 2; lens.position.set(0.11, 0.324, -0.02); g.add(lens);
  mergeChildren(g);
  return g;
}

/** Salon TV corner: tall maple panel, low maple stand with open shelf, flat TV. */
// tvW / tvH: the set's outer size; turn: degrees the set is turned on its foot towards local +x. lounge-1 (fitted
// camera, 17 Nov 2026): the set reads about 0.80 x 0.47 and faces the doorway, not the room across (it was 0.56 x 0.33,
// flat to the panel)
// `r5` (round 5, lounge-1 with its fitted camera): the unit's top stands at 0.80, not 0.59 (its front edge back-projects
// to 0.78 +-0.03, against the table top beside it at 0.75), and the set on it 0.86..1.36: the old set read 0.2 m low.
// The set is an older LCD, about 0.72 x 0.50 with a silver band along its bottom and a wide flat foot (lounge-1
// enlarged; it was a thin 0.80 x 0.47 16:9 set). Under the top: a black box (a minibar, as the bedroom's: ASSUMED from
// its dark front) and a maple end panel with vertical vent slots (lounge-1). Old geometry kept hidden for the bake
// (see `retire`); { top, tvW, tvH }
export function salonTv(M, opts = {}) {
  const g = salonTvV4(M, opts);
  if (!opts.r5) return g;
  retire(g);
  const { w = 0.8, turn = 0 } = opts, { top = 0.8, tvW = 0.72, tvH = 0.5 } = opts.r5;
  const MA = unbaked(M.maple), MH = unbaked(M.mapleH), BK = unbaked(M.black), AL = unbaked(M.alu), DK = unbaked(M.dark || M.black);
  const n = new THREE.Group(), d = 0.45;
  rboxes(n, MA, [[[-w / 2 - 0.1, 0, 0], [w / 2 + 0.1, 2.2, 0.025]]], 0.003);                 // the tall panel, as before
  rboxes(n, MH, [[[-w / 2, top - 0.03, 0.025], [w / 2, top, d]]], 0.006);                   // top
  rboxes(n, MA, [[[-w / 2, 0, 0.03], [-w / 2 + 0.03, top - 0.03, d - 0.005]], [[w / 2 - 0.16, 0, 0.03], [w / 2, top - 0.03, d - 0.005]]], 0.004);   // left side, vented end
  rboxes(n, BK, [[[-w / 2 + 0.04, 0.03, 0.04], [w / 2 - 0.17, top - 0.05, d - 0.03]]], 0.006);   // black box under the top
  const slots = []; for (let i = 0; i < 5; i++) slots.push([[w / 2 - 0.14 + i * 0.026, 0.12, d - 0.004], [w / 2 - 0.13 + i * 0.026, top - 0.12, d]]);
  rboxes(n, DK, slots, 0.002);
  proxy(n, [-w / 2, 0, 0.025], [w / 2, top, d]);
  // the set, turned on its foot as before
  const tv = new THREE.Group(), y0 = top + 0.06;
  rboxes(tv, BK, [[[-0.17, top, -0.1], [0.17, top + 0.014, 0.1]], [[-0.03, top + 0.01, -0.02], [0.03, y0 + 0.05, 0.0]], [[-tvW / 2, y0, -0.03], [tvW / 2, y0 + tvH, 0.02]]], 0.005);
  rboxes(tv, AL, [[[-tvW / 2 + 0.004, y0 + 0.004, 0.02], [tvW / 2 - 0.004, y0 + 0.05, 0.024]]], 0.002);   // silver band
  // the picture keeps the shared screen material (the engine sets its picture and switches it with the TV), given as a
  // one-material list: src/lightmap.js leaves such meshes out of the bake as it does transparent ones
  const sg = new THREE.PlaneGeometry(tvW - 0.05, tvH - 0.09); sg.addGroup(0, sg.index.count, 0);
  const screen = new THREE.Mesh(sg, [M.screen]);
  screen.position.set(0, y0 + 0.05 + (tvH - 0.09) / 2 + 0.01, 0.0215);
  screen.userData.noPhoto = true;
  tv.add(screen);
  proxy(tv, [-tvW / 2, y0, -0.03], [tvW / 2, y0 + tvH, 0.02]);
  tv.position.set(0, 0, turn ? 0.27 : 0.205);
  tv.rotation.y = THREE.MathUtils.degToRad(turn);
  n.add(tv);
  g.add(n);
  return g;
}
function salonTvV4(M, { w = 0.8, tvW = 0.56, tvH = 0.33, turn = 0 } = {}) {
  const g = new THREE.Group();
  bx(g, M.maple, [-w / 2 - 0.1, 0, 0], [w / 2 + 0.1, 2.2, 0.025]);
  bx(g, M.mapleH, [-w / 2, 0.55, 0.025], [w / 2, 0.59, 0.45]);
  bx(g, M.mapleH, [-w / 2, 0.25, 0.025], [w / 2, 0.28, 0.43]);
  bx(g, M.maple, [-w / 2, 0, 0.025], [-w / 2 + 0.03, 0.55, 0.45]);
  bx(g, M.maple, [w / 2 - 0.03, 0, 0.025], [w / 2, 0.55, 0.45]);
  mergeChildren(g);
  // the set on its foot, a group of its own so it can stand turned (its back corner stays clear of the panel)
  const tv = new THREE.Group();
  bx(tv, M.black, [-0.1, 0.59, -0.075], [0.1, 0.605, 0.075]);
  bx(tv, M.black, [-0.02, 0.6, -0.01], [0.02, 0.66, 0.01]);
  bx(tv, M.black, [-tvW / 2, 0.65, -0.015], [tvW / 2, 0.65 + tvH, 0.015]);
  mergeChildren(tv);
  // the picture: a plane with 0..1 UVs, as the bedroom set's, so the welcome screen fills it whatever the set's size
  // (a box here has UVs in metres, which showed a cut-off corner of the picture on the 0.80 m set)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(tvW - 0.02, tvH - 0.02), M.screen);
  screen.position.set(0, 0.65 + tvH / 2, 0.0158);
  screen.userData.noPhoto = true;
  tv.add(screen);
  tv.position.set(0, 0, turn ? 0.27 : 0.205);
  tv.rotation.y = THREE.MathUtils.degToRad(turn);
  g.add(tv);
  return g;
}

/** Thin light bar on top of the bedroom TV panel (photo 94). */
export function lightBar(M, { w = 0.5 } = {}) {
  const g = new THREE.Group();
  rb(g, M.alu, [w, 0.03, 0.06], [0, 0, 0.03], 0.01);
  bx(g, M.lampGlow, [-w / 2 + 0.01, -0.016, 0.01], [w / 2 - 0.01, -0.014, 0.055], false);
  return g;
}

// ---------- bedroom TV wall (photos tv-1, door-1) ----------
/**
 * Maple TV corner: narrow tall panel with a light bar on top, a wider desk top
 * resting on a slotted side panel (left) and an open cube box (right), the
 * black minibar on a maple plinth under the desk, flat TV on the desk.
 * Returns { group, screen } so the TV hotspot can switch it on.
 */
// tvW / tvH: the set's outer size, tx: its centre along the panel (door-1: 0.75 x 0.46, 4 cm feet)
export function suiteTvDesk(M, { pw = 0.66, ph = 2.25, w = 1.02, depth = 0.46, top = 0.74, tvW = 0.62, tvH = 0.37, tx = 0 } = {}) {
  const g = new THREE.Group();
  bx(g, M.maple, [-pw / 2, 0.06, 0], [pw / 2, ph, 0.03]);                       // tall panel, off the floor
  // desk top, overhanging the panel on the right
  const x0 = -pw / 2 + 0.03, x1 = x0 + w;
  rb(g, M.mapleH, [w, 0.035, depth], [(x0 + x1) / 2, top - 0.0175, depth / 2 + 0.03], 0.004);
  // left side panel with vent slots
  bx(g, M.maple, [x0, 0, 0.03], [x0 + 0.03, top - 0.035, depth + 0.02]);
  for (let i = 0; i < 6; i++) bx(g, M.dark, [x0 + 0.03, 0.42 + i * 0.035, 0.12], [x0 + 0.032, 0.435 + i * 0.035, 0.2], false, true);
  for (let i = 0; i < 3; i++) bx(g, M.dark, [x0 + 0.03, 0.12 + i * 0.035, 0.12], [x0 + 0.032, 0.135 + i * 0.035, 0.2], false, true);
  // minibar on a plinth
  const m0 = x0 + 0.04, m1 = m0 + 0.44;
  bx(g, M.mapleH, [m0 - 0.01, 0, 0.06], [m1 + 0.04, 0.12, depth + 0.05]);
  bx(g, M.black, [m0, 0.12, 0.08], [m1, 0.68, depth]);
  rb(g, M.blackSatin || M.black, [m1 - m0 - 0.01, 0.06, 0.03], [(m0 + m1) / 2, 0.65, depth + 0.01], 0.01);
  bx(g, M.dark, [m0 + 0.01, 0.6, depth + 0.002], [m1 - 0.01, 0.612, depth + 0.02], false);
  // open cube box on the right, a little proud of the desk front
  const c0 = m1 + 0.06, c1 = x1 - 0.02, cz = depth + 0.06;
  bx(g, M.mapleH, [c0, top - 0.17, 0.05], [c1, top - 0.14, cz]);
  bx(g, M.maple, [c0, 0, 0.05], [c0 + 0.025, top - 0.14, cz]);
  bx(g, M.maple, [c1 - 0.025, 0, 0.05], [c1, top - 0.14, cz]);
  bx(g, M.mapleH, [c0 + 0.025, 0, 0.05], [c1 - 0.025, 0.04, cz]);
  bx(g, M.mapleH, [c0 + 0.025, 0.2, 0.05], [c1 - 0.025, 0.225, cz]);
  // flat TV on two feet
  const fx = tvW * 0.4, ty = top + 0.06 + tvH / 2 - 0.005;
  for (const s of [-1, 1]) bx(g, M.black, [tx + s * fx - 0.04, top, 0.2], [tx + s * fx + 0.04, top + 0.008, 0.26]);
  for (const s of [-1, 1]) bx(g, M.black, [tx + s * fx - 0.006, top, 0.215], [tx + s * fx + 0.006, top + 0.06, 0.225]);
  rb(g, M.blackGloss || M.black, [tvW, tvH, 0.03], [tx, ty, 0.215], 0.006);
  rb(g, M.black, [tvW * 0.72, tvH * 0.68, 0.04], [tx, ty + 0.005, 0.185], 0.02);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(tvW - 0.02, tvH - 0.025), M.screen);
  screen.position.set(tx, ty + 0.005, 0.2305);
  screen.userData.noPhoto = true;   // a reflective screen: no projected photo on it
  g.add(screen);
  mergeChildren(g);
  return { group: g, screen };
}

/**
 * Cast-iron column radiator without a shelf (photo tv-1).
 * `r5` (round 5, the bedroom's): the old geometry kept hidden for the bake (see `retire`), the radiator rebuilt from
 * tv-1 enlarged: cast sections about 6 cm apart, each a flat-fronted column 5 cm wide with a rounded top and a dark
 * gap between them (the old one had slim 3.5 cm bars and two rails across its front, which tv-1 does not show), on
 * the floor on its two end sections, 0.10..0.74 high (tv-1: the top a little under the desk top beside it, ~0.70 +-0.05;
 * 0.74 keeps it under the old one's occlusion in the bake, which ends at 0.78), a valve with a white head at the top
 * right. { n, pitch, h, y0, depth }: 11 sections (0.66, to stay on the pier between the bedroom windows: the count in
 * tv-1 is about 12-13, ASSUMED), 0.06, 0.64, 0.10, 0.12 (depth ASSUMED).
 */
export function columnRadiator(M, opts = {}) {
  const g = columnRadiatorV4(M, opts);
  if (!opts.r5) return g;
  retire(g);
  const { n = 11, pitch = 0.06, h = 0.64, y0 = 0.1, depth = 0.12, z0 = 0.035 } = opts.r5;
  const W = unbaked(M.whiteMatte), MET = unbaked(M.chrome), r = new THREE.Group();
  const sw = pitch - 0.01, x0 = -(n * pitch) / 2 + pitch / 2, boxes = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * pitch, foot = i === 0 || i === n - 1 ? y0 : 0;   // the end sections stand on the floor
    boxes.push([[x - sw / 2, y0 - foot, z0], [x + sw / 2, y0 + h, z0 + depth]]);
  }
  rboxes(r, W, boxes, 0.009);
  // the hubs joining the sections, seen in the gaps (top and bottom)
  const hubs = [y0 + 0.06, y0 + h - 0.06].map((y) => new THREE.CylinderGeometry(0.02, 0.02, n * pitch - 0.02, 16).rotateZ(Math.PI / 2).translate(0, y, z0 + depth / 2));
  r.add(merged(hubs, W));
  // valve at the top right: chrome body and a white head
  const vx = (n * pitch) / 2, vy = y0 + h - 0.06, vz = z0 + depth / 2;
  r.add(merged([new THREE.CylinderGeometry(0.011, 0.011, 0.04, 12).rotateZ(Math.PI / 2).translate(vx + 0.015, vy, vz)], MET));
  r.add(merged([new THREE.CylinderGeometry(0.02, 0.022, 0.045, 20).rotateZ(Math.PI / 2).translate(vx + 0.055, vy, vz)], W));
  proxy(r, [-(n * pitch) / 2, 0, z0], [(n * pitch) / 2, y0 + h, z0 + depth]);
  g.add(r);
  return g;
}
function columnRadiatorV4(M, { w = 0.55, h = 0.62, y0 = 0.16 } = {}) {
  const g = new THREE.Group();
  const n = Math.round(w / 0.045), cw = w / n;
  for (let i = 0; i < n; i++) rb(g, M.whiteMatte, [cw * 0.78, h, 0.11], [-w / 2 + cw * (i + 0.5), y0 + h / 2, 0.085], 0.016);
  for (const y of [y0 + 0.05, y0 + h - 0.05]) bx(g, M.whiteMatte, [-w / 2, y - 0.02, 0.06], [w / 2, y + 0.02, 0.11]);
  for (const s of [-1, 1]) {
    cy(g, M.chrome, 0.011, 0.011, 0.05, [s * (w / 2 + 0.025), y0 + h - 0.05, 0.085], 12, [0, 0, Math.PI / 2]);
    cy(g, M.whiteMatte, 0.012, 0.012, y0 + 0.05, [s * (w / 2 - 0.02), (y0 + 0.05) / 2, 0.06], 10);
  }
  mergeChildren(g);
  return g;
}

/**
 * Built-in wardrobe in a white wall box (photos tv-1, door-1): the box fills
 * the corner, two flush maple doors with small round knobs on its front,
 * black plinth. `len` along local x, `depth` out from the wall.
 */
export function closet(M, { len = 1.0, depth = 0.6, h = 2.6, dh = 2.15 } = {}) {
  const g = new THREE.Group();
  bx(g, M.wall, [-len / 2, 0, 0], [len / 2, h, depth - 0.02], true, true);
  const dw = (len - 0.1) / 2;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -len / 2 + 0.05 : 0.002, x1 = x0 + dw - 0.002;
    bx(g, M.maple, [x0, 0.1, depth - 0.02], [x1, dh, depth + 0.002]);
    cy(g, M.alu, 0.008, 0.008, 0.03, [s * 0.04, 1.15, depth + 0.015], 10, [Math.PI / 2, 0, 0]);
    mesh(g, M.alu, new THREE.SphereGeometry(0.014, 12, 8), [s * 0.04, 1.15, depth + 0.032]);
  }
  // plinth stands a little proud of the white box front: coplanar faces z-fought into a hatched band
  bx(g, M.dark, [-len / 2 + 0.05, 0, depth - 0.04], [len / 2 - 0.05, 0.1, depth - 0.014]);
  mergeChildren(g);
  return g;
}

/** Maple dado behind the salon table (photo lounge-1). */
export function mapleDado(M, { len = 2.0, h = 0.9 } = {}) {
  const g = new THREE.Group();
  bx(g, M.maple, [-len / 2, 0.06, 0], [len / 2, h, 0.018]);
  rb(g, M.mapleH, [len, 0.02, 0.035], [0, h + 0.01, 0.0175], 0.006);
  bx(g, M.dark, [-len / 2, 0, 0], [len / 2, 0.06, 0.012]);
  mergeChildren(g);
  return g;
}

/** Thin dark skirting (photos door-1, tv-1). */
export function skirting(M, { len = 1.0 } = {}) {
  const g = new THREE.Group();
  bx(g, M.dark, [-len / 2, 0, 0], [len / 2, 0.06, 0.012], false);
  return g;
}

/**
 * Bedroom chair by the window (bed-1, bed-2; the owner's shot 17), rebuilt from the photos (plan round 3): slim dark
 * legs, the rear legs carried on up as back posts that lean back a little; between the posts a wide upholstered
 * back panel with rounded corners and a soft crown; a thick seat cushion with a rounded front, a little wider than
 * the frame; on each side a short flat arm from the back post whose front end curls down and back into the seat
 * rail (bed-2's left arm, bed-1's right one). Its own piece, no longer the shared dining chair with arms. Two meshes.
 */
export function chairArms(M, { frameMat = 'chairFrame', seatMat = 'chair' } = {}) {
  const g = new THREE.Group();
  const F = M[frameMat] || M.chairFrame, S = M[seatMat] || M.chair;
  const hw = 0.255, zf = 0.205, zb = -0.195, rail = 0.355;
  const wood = [];
  const at = (geo, x) => { geo.translate(x, 0, 0); wood.push(geo); };
  for (const s of [-1, 1]) {
    at(boxGeo(0.032, rail, 0.032, [0, rail / 2, zf], 0.006), s * hw);                                      // front leg
    at(sideMember([[zb + 0.008, 0], [zb, 0.36], [zb - 0.026, 0.58], [zb - 0.05, 0.775]], 0.034, 0.032), s * hw);   // rear leg + back post
    at(boxGeo(0.024, 0.05, zf - zb, [0, rail - 0.025, (zf + zb) / 2], 0.006), s * hw);                       // side seat rail
    // arm: flat, out of the back post, its front end curling down and back to the seat rail
    at(sideMember([[zb - 0.03, 0.598], [zb + 0.09, 0.606], [0.05, 0.602], [0.13, 0.59], [0.155, 0.555], [0.135, 0.495],
      [0.09, 0.43], [0.05, rail - 0.01]], (u) => 0.026 + 0.012 * smooth(0.45, 0.65, u), 0.046), s * (hw + 0.006));
  }
  at(boxGeo(2 * hw - 0.03, 0.05, 0.024, [0, rail - 0.025, zf], 0.006), 0);                                  // front rail
  at(boxGeo(2 * hw - 0.03, 0.05, 0.024, [0, rail - 0.025, zb], 0.006), 0);                                  // back rail
  g.add(merged(wood, F));
  const soft = [];
  // seat: top ~0.46, its front rounded over the front rail
  soft.push(cushionGeometry(2 * hw + 0.05, 0.088, zf - zb + 0.07, { puff: 0.14, pinch: 0.3, round: 0.1 }).geo.translate(0, rail + 0.05, 0.018));
  // back panel between the posts, leaning back with them (about 7 deg): 0.48 wide, from ~0.49 to ~0.76 (bed-2 through
  // its fitted camera at the chair's place: panel 0.49 x 0.26 from 0.49, arm top 0.61, seat front 0.46; +-0.03)
  const lean = 0.12;
  const back = cushionGeometry(2 * hw - 0.03, 0.058, 0.27, { puff: 0.22, pinch: 0.35, round: 0.14 }).geo;
  back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0.622, zb - 0.03),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - lean, 0, 0)), new THREE.Vector3(1, 1, 1)));
  soft.push(back);
  g.add(merged(soft, S));
  return g;
}
