// Room-specific pieces for the Habitación Triple.
// Same conventions as src/builders.js: back on local z = 0, front faces +z,
// width along x centred on 0, y = 0 is the floor.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bx, drapeGeometry, pillowGeometry, thicken, minibar, sink as baseSink, tvUnit as baseTvUnit, bed as baseBed, bedHead, bedCover as baseBedCover } from './builders.js';

function sh(m) { m.castShadow = true; m.receiveShadow = true; return m; }
function mesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  parent.add(sh(m));
  return m;
}
const rbox = (p, mat, [w, h, d], pos, r = 0.02, rot) => mesh(p, new RoundedBoxGeometry(w, h, d, 3, r), mat, pos, rot);
const tube = (p, mat, r, len, pos, rot) => mesh(p, new THREE.CylinderGeometry(r, r, len, 10), mat, pos, rot);

// ---------- round 8 (Triple): pieces changed without re-baking ----------
// As builders-suite.js round 5: the committed bake (assets/bake/triple) is keyed to every opaque surface to the millimetre
// (src/lightmap.js) and cannot be re-baked on this machine. A piece changed in round 8 keeps its old surfaces, built exactly
// as before but hidden (`retire`), and draws its new ones with `unbaked` materials (a copy marked transparent at full
// opacity, which src/lightmap.js leaves out of the bake). Every option that does this defaults to off, so the Doble
// Superior (which shares this module) builds as before. At the next Triple re-bake: drop the retired surfaces and `unbaked`.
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
function retire(o) { o.traverse((c) => { if (c.isMesh) c.visible = false; }); }
function unbakeAll(o) { o.traverse((c) => { if (c.isMesh) c.material = unbaked(c.material); }); return o; }


/** Open sapele bedside box with a slatted bottom shelf (alcove). */
// rack (21 Nov 2026, off by default): the box as alcove-1 and beds-1 show it up close: a SLATTED top (slats along its width,
// as on a luggage rack, where the old one had a plain board), side panels 3 cm thick, the low slatted shelf at ~0.155 (not
// 0.07) and a solid apron under it down to the floor. Slat count and widths: GUESS from the photos' stripes.
export function slatStand(M, { w = 0.48, h = 0.46, d = 0.4, rack = false } = {}) {
  const g = new THREE.Group();
  if (rack) {
    const t = 0.03, iw = w - 2 * t, st = 0.018;
    for (const s of [-1, 1]) rbox(g, M.sapele, [t, h, d], [s * (w / 2 - t / 2), h / 2, d / 2], 0.006);
    bx(g, M.sapele, [-iw / 2, 0.02, 0], [iw / 2, h - 0.03, 0.012]);                       // back
    // top: front and back rails, five slats between
    for (const z of [0.02, d - 0.02]) rbox(g, M.sapeleH, [iw, 0.03, 0.04], [0, h - 0.015, z], 0.005);
    for (let i = 0; i < 5; i++) rbox(g, M.sapeleH, [iw, st, 0.05], [0, h - st / 2, 0.075 + i * ((d - 0.15) / 4)], 0.004);
    // low shelf: four slats on a rail at each side, the apron below it in front
    for (let i = 0; i < 4; i++) rbox(g, M.sapeleH, [iw, 0.014, 0.055], [0, 0.148, 0.06 + i * ((d - 0.1) / 3)], 0.004);
    bx(g, M.sapele, [-iw / 2, 0, d - 0.024], [iw / 2, 0.141, d - 0.006]);                // apron, 6 mm behind the side panels' front
    return g;
  }
  const t = 0.022;
  rbox(g, M.sapeleH, [w, t, d], [0, h - t / 2, d / 2], 0.006);
  rbox(g, M.sapele, [t, h - t, d], [-w / 2 + t / 2, (h - t) / 2, d / 2], 0.005);
  rbox(g, M.sapele, [t, h - t, d], [w / 2 - t / 2, (h - t) / 2, d / 2], 0.005);
  bx(g, M.sapele, [-w / 2 + t, 0.04, 0], [w / 2 - t, h - t, 0.012]);
  for (let i = 0; i < 6; i++) {
    const z = 0.04 + i * ((d - 0.08) / 5);
    rbox(g, M.sapeleH, [w - 2 * t, 0.014, 0.035], [0, 0.07, z], 0.004);
  }
  rbox(g, M.sapeleH, [w - 2 * t, 0.02, 0.02], [0, 0.07, d - 0.02], 0.004);
  return g;
}

/** Plain box (soffit / wardrobe enclosure). size [w, h, d] from the local origin, back at z = 0. */
export function block(M, { size = [1, 0.3, 0.4], mat = 'wall', unbake = false } = {}) {
  const [w, h, d] = size;
  const g = new THREE.Group();
  bx(g, unbake ? unbaked(M[mat]) : M[mat], [-w / 2, 0, 0], [w / 2, h, d]);   // unbake: a piece added after the bake (round 8)
  return g;
}

/** Ducted A/C return grille: white frame with horizontal louvres. */
export function grille(M, { w = 0.5, h = 0.16 } = {}) {
  const g = new THREE.Group();
  bx(g, M.plastic, [-w / 2, -h / 2, 0], [w / 2, -h / 2 + 0.02, 0.012]);
  bx(g, M.plastic, [-w / 2, h / 2 - 0.02, 0], [w / 2, h / 2, 0.012]);
  bx(g, M.plastic, [-w / 2, -h / 2, 0], [-w / 2 + 0.02, h / 2, 0.012]);
  bx(g, M.plastic, [w / 2 - 0.02, -h / 2, 0], [w / 2, h / 2, 0.012]);
  bx(g, M.grey, [-w / 2 + 0.02, -h / 2 + 0.02, 0], [w / 2 - 0.02, h / 2 - 0.02, 0.002], false);
  for (let y = -h / 2 + 0.035; y < h / 2 - 0.02; y += 0.018)
    mesh(g, new THREE.BoxGeometry(w - 0.04, 0.004, 0.016), M.plastic, [0, y, 0.008], [-0.6, 0, 0]);
  return g;
}

/** Thermostat + key-card switch and light switch plates by the door. */
// Heights measured on beds-1 (rooms/triple.js header): thermostat centre 1.685, key-card 1.56, switch 1.0.
export function doorControls(M, { thermo = 1.685, card = 1.56, sw = 1.0 } = {}) {
  const g = new THREE.Group();
  rbox(g, M.socket, [0.105, 0.12, 0.02], [0, thermo, 0.01], 0.008);
  mesh(g, new THREE.CylinderGeometry(0.026, 0.026, 0.012, 20), M.grey, [0, thermo + 0.005, 0.024], [Math.PI / 2, 0, 0]);
  rbox(g, M.socket, [0.105, 0.11, 0.02], [0, card, 0.01], 0.008);
  bx(g, M.grey, [-0.03, card - 0.006, 0.02], [0.03, card + 0.006, 0.024], false);
  rbox(g, M.socket, [0.085, 0.085, 0.015], [0, sw, 0.008], 0.006);
  return g;
}

/** Column radiator under a dark wood shelf (measured on room-1 + beds-1: columns 0.12-0.93, shelf top 0.97). */
export function shelfRadiator(M, { w = 0.56, n = 11, y0 = 0.12, y1 = 0.93, shelfY = 0.97, shelfLen = 0.65, shelfD = 0.17, shelfOff = 0 } = {}) {
  const g = new THREE.Group();
  const cw = w / n, ch = y1 - y0;
  for (let i = 0; i < n; i++) rbox(g, M.whiteMatte, [cw * 0.72, ch, 0.09], [-w / 2 + cw * (i + 0.5), y0 + ch / 2, 0.075], 0.016);
  bx(g, M.whiteMatte, [-w / 2, y0 + 0.06, 0.06], [w / 2, y0 + 0.09, 0.09]);
  bx(g, M.whiteMatte, [-w / 2, y1 - 0.09, 0.06], [w / 2, y1 - 0.06, 0.09]);
  bx(g, M.sapeleH, [-shelfLen / 2 + shelfOff, shelfY - 0.03, 0], [shelfLen / 2 + shelfOff, shelfY, shelfD]);
  for (const s of [-1, 1]) tube(g, M.chrome, 0.012, 0.05, [s * (w / 2 + 0.02), y0 + 0.08, 0.075], [0, 0, Math.PI / 2]);
  return g;
}

/** Door casing (architrave) without a latch plate: t = casing width, d = how far it stands off the wall. */
export function casing(M, { w = 0.81, h = 2.03, t = 0.07, d = 0.012, mat = 'doorDark' } = {}) {
  const g = new THREE.Group();
  bx(g, M[mat], [-w / 2 - t, 0, 0], [-w / 2, h + t, d]);
  bx(g, M[mat], [w / 2, 0, 0], [w / 2 + t, h + t, d]);
  bx(g, M[mat], [-w / 2, h, 0], [w / 2, h + t, d]);
  return g;
}

/**
 * Built-in wardrobe box (rooms/triple.js): a white box from the wall to the ceiling with two maple doors
 * in it. Local x runs along the wall (centre 0, length len), local z from the wall (0) to the door fronts
 * (depth). The doors cover x [doorX0, doorX1] up to doorH and split at doorSplit; above them and at the
 * +x end the box is white. The doors are built closed (as in the photos) and open on a click.
 */
export function wardrobeBox(M, { len = 1.308, depth = 0.577, h = 2.72, doorH = 2.1, doorX0 = -0.654, doorX1 = 0.516, doorSplit = -0.15, doorT = 0.018, knobY = 1.075, kick = 0, kickMat = 'dark' } = {}) {
  const g = new THREE.Group();
  const W = M.wall, I = M.whiteMatte, D = depth - doorT;
  const x0 = -len / 2, x1 = len / 2;
  bx(g, W, [x0, doorH, 0], [x1, h, depth]);                      // white box above the doors, to the ceiling
  bx(g, W, [doorX1, 0, 0], [x1, doorH, depth]);                   // white end stile (and the box's end face)
  if (doorX0 > x0 + 1e-3) bx(g, W, [x0, 0, 0], [doorX0, doorH, depth]);
  // cabinet inside: side, floor, top, hat shelf, rail, safe
  bx(g, I, [doorX0, 0, 0], [doorX0 + 0.018, doorH, D]);
  bx(g, I, [doorX0, 0, 0], [doorX1, 0.06, D]);
  bx(g, I, [doorX0, doorH - 0.02, 0], [doorX1, doorH, D]);
  bx(g, I, [doorX0, 1.78, 0.02], [doorX1, 1.8, D - 0.02]);
  tube(g, M.chrome, 0.012, doorX1 - doorX0 - 0.04, [(doorX0 + doorX1) / 2, 1.68, D / 2], [0, 0, Math.PI / 2]);
  rbox(g, M.black, [0.4, 0.28, 0.34], [(doorX0 + doorX1) / 2, 0.2, 0.2], 0.01);
  // doors: [hinge x, other edge x, open angle]
  const label = { es: 'Armario', ca: 'Armari', en: 'Wardrobe' };
  for (const [hx, ex, to] of [[doorX0, doorSplit, -1.3], [doorX1, doorSplit, 1.75]]) {   // the alcove-side leaf stops at 75 degrees: at 89 it lay in the alcove wall
    const pivot = new THREE.Group(); pivot.position.set(hx, 0, D); g.add(pivot);
    const a = Math.min(0, ex - hx), b = Math.max(0, ex - hx);
    bx(pivot, M.maple, [a + (hx < ex ? 0 : 0.002), 0.02, 0], [b - (hx < ex ? 0.002 : 0), doorH - 0.004, doorT]);   // the shared maple (owner: one wood)
    // small round knob near the meeting edge
    const kx = ex - hx + (hx < ex ? -0.035 : 0.035);
    mesh(pivot, new THREE.CylinderGeometry(0.012, 0.014, 0.025, 16), M.chrome, [kx, knobY, doorT + 0.0125], [Math.PI / 2, 0, 0]);
    // kick (round 8, off by default): the dark plinth band under the doors (alcove-1, room-1), 2 mm proud of the door face
    // and carried by the leaf, so nothing fixed stands in its swing; outside the bake (unbaked)
    if (kick > 0) bx(pivot, unbaked(M[kickMat]), [a + 0.002, 0.021, doorT + 0.0005], [b - 0.002, kick, doorT + 0.0025]);
    pivot.userData.interact = { kind: 'hinge', to, label };
  }
  return g;
}

/** Two-leaf glazed terrace door (assumed: no photo shows it). Built closed; each leaf opens inward on a click.
 *  openTo (rad): how far the leaves swing; keep it short where a bed or curtain stands in the sweep. */
export function frenchDoor(M, { w = 1.15, h = 2.2, openTo = 1.6 } = {}) {
  const g = new THREE.Group();
  const f = 0.05, lw = w / 2;
  bx(g, M.alu, [-w / 2 - f, 0, -0.04], [-w / 2, h + f, 0.04]);
  bx(g, M.alu, [w / 2, 0, -0.04], [w / 2 + f, h + f, 0.04]);
  bx(g, M.alu, [-w / 2 - f, h, -0.04], [w / 2 + f, h + f, 0.04]);
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * w / 2, 0, 0); g.add(pivot);
    const xa = s < 0 ? 0 : -lw, xb = s < 0 ? lw : 0;
    bx(pivot, M.alu, [xa, 0, -0.03], [xb, f, 0.03]);
    bx(pivot, M.alu, [xa, h - f, -0.03], [xb, h, 0.03]);
    bx(pivot, M.alu, [xa, 0, -0.03], [xa + f, h, 0.03]);
    bx(pivot, M.alu, [xb - f, 0, -0.03], [xb, h, 0.03]);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(lw - 2 * f, h - 2 * f), M.glass);
    glass.position.set((xa + xb) / 2, h / 2, 0);
    glass.userData.noOcclude = true; glass.userData.noPhoto = true;
    pivot.add(glass);
    const hx = s < 0 ? lw - 0.06 : -lw + 0.06;
    bx(pivot, M.chrome, [hx - 0.008, 1.0, 0.03], [hx + 0.008, 1.15, 0.05]);
    pivot.userData.interact = { kind: 'hinge', to: s * openTo, label: { es: 'Puerta de la terraza', ca: 'Porta de la terrassa', en: 'Terrace door' } };
  }
  return g;
}

// The Doble Superior shares this module (rooms/doble-superior.js `builders`): re-export its own pieces so it
// keeps them while gaining the clickable frenchDoor above.
export { woodScreen, eave, glassSlidingDoor } from './builders-doble-superior.js';

/**
 * Maple TV wall of the triple as room-1 shows it (rooms/triple.js header): tall panel, desk top along it, the
 * black minibar under the desk's far end (local -x) and a closed maple cube next to it, its top below the desk.
 * The TV is the shared one, standing at tvAt = [local x, local z]. Returns { group, screen } like tvUnit.
 */
export function tvDesk(M, { w = 1.4, h = 2.08, depth = 0.49, tvScale = 0.85, tvAt = [0, 0.2], bar = [0.0, 0.42, 0.43], cube = [0.52, 0.95, 0.48, 0.66], openCube = 0, barPlinth = 0 } = {}) {
  const r = baseTvUnit(M, { w, h, depth, tvScale });
  const tv = r.screen.parent;
  const g = new THREE.Group();
  g.add(tv); tv.position.x = tvAt[0]; tv.position.z = tvAt[1];
  // the screen switches on and off (the welcome screen is on by default): a projected photo would hide it
  r.screen.userData.noPhoto = true;
  const x0 = -w / 2;
  bx(g, M.maple, [x0, 0, 0], [w / 2, h, 0.03]);                         // panel
  bx(g, M.mapleH, [x0, 0.72, 0.03], [w / 2, 0.76, depth]);              // desk top
  bx(g, M.maple, [w / 2 - 0.03, 0, 0.03], [w / 2, 0.72, depth]);         // near-end leg (assumed: off the photo)
  // minibar: [from, to] along the unit from the far end, front face z; the shared
  // openable one (white liner, wire shelves, drinks behind a hinged door)
  const [b0, b1, bf] = bar, m0 = x0 + b0, m1 = x0 + b1;
  // barPlinth (21 Nov 2026, off by default): room-1 shows the minibar on a maple plinth, its top under the desk as before;
  // the minibar is that much shorter and stands on it (the plinth's front 1 cm behind the minibar door)
  const mb = minibar(M, { x0: m0, x1: m1, h: 0.7 - barPlinth, z0: 0.04, zf: bf, hinge: 'right' });   // left edge's swing met the wardrobe box
  if (barPlinth > 0) { mb.position.y = barPlinth; bx(g, M.maple, [m0, 0, 0.04], [m1, barPlinth, bf - 0.01]); }
  g.add(mb);
  // closed maple cube: [from, to] along the unit, front z, top
  const [c0, c1, cf, ct] = cube, k0 = x0 + c0, k1 = x0 + c1, t = 0.02;
  const old = [
    bx(g, M.mapleH, [k0, ct - t, 0.04], [k1, ct, cf]),
    bx(g, M.maple, [k0, 0, 0.04], [k0 + t, ct - t, cf]),
    bx(g, M.maple, [k1 - t, 0, 0.04], [k1, ct - t, cf]),
    bx(g, M.maple, [k0 + t, 0, cf - t], [k1 - t, ct - t, cf]),
  ];
  if (openCube > 0) {
    // round 8: room-1 shows the cube OPEN at the front (its inner back and a shelf at about y 0.2 lit inside, the side
    // panels' edges framing it), not closed. The closed one stays for the bake, hidden; the open one is drawn outside it.
    // openCube = the shelf's top (room-1: its front edge back-projects to y 0.22 on the front plane). Below the shelf is
    // out of every photo: a plain front panel there is a GUESS.
    for (const o of old) retire(o);
    const MA = unbaked(M.maple), MH = unbaked(M.mapleH), s = openCube;
    bx(g, MH, [k0, ct - t, 0.04], [k1, ct, cf]);
    bx(g, MA, [k0, 0, 0.04], [k0 + t, ct - t, cf]);
    bx(g, MA, [k1 - t, 0, 0.04], [k1, ct - t, cf]);
    bx(g, MH, [k0 + t, s - t, 0.05], [k1 - t, s, cf]);                   // shelf
    bx(g, MA, [k0 + t, 0, cf - t], [k1 - t, s - t, cf]);                 // front below the shelf (GUESS: unseen)
    bx(g, MA, [k0 + t, s, 0.04], [k1 - t, ct - t, 0.05]);                // inner back, 1 cm before the TV panel (its baked patch there is dark)
  }
  return { group: g, screen: r.screen };
}

/**
 * The shared bed (builders.js). A bed of another length (the third bed, 1.70 m: room-1) is the 1.95 m bed scaled along
 * its length, as the Suite's beds are (builders-suite.js suiteBed): the cloth-simulated duvet and runner exist only at
 * 1.95 m, so a shorter bed built directly fell back to the procedural duvet and sheet roll and did not look like the
 * two beds beside it (owner: made up exactly like the doubles). Pillows and cushions are rebuilt on the unscaled group
 * (`zs` places them along the scaled bed) so they keep their shape. The old lean / drop / cushionScale options acted on
 * cushions that now live inside the bed head and no room used them: removed.
 */
// Round 8 options (all off by default, so the Doble Superior's beds build as before):
//   remake: bedHead options for a head rebuilt outside the bake; the old head stays, hidden (see `retire`).
//   runner: [throwZ, throwDepth, double] for a bed in `beds.ids`: its own runner is built with them, and the bed with
//     `double` (the local x of the double cover's centre) also carries the double cover's new runner; the double cover's
//     baked runner is hidden (`bedCover` below).
//   own: the bed is in `beds.ids` with a shared double cover. The engine keeps such a bed's own covers (userData.cover)
//     out of the bake and lights them, in the baked mode, with the fit of the beds' baked light: the new head and the
//     double runner join them (`asCover`) instead of taking unbaked materials, whose fit from the surfaces round them
//     (the mattress and base under the duvet, dark in the bake) left them near black in the baked mode (Realista room-1
//     67 -> 66 that way). Without `own`, the new head takes unbaked materials (the third bed).
const sharedRunner = new WeakMap();   // M -> true: the double cover's baked runner is replaced
// The engine shows a bed's own covers only when the beds are apart (setCovers: visible = !together). A new piece made a
// cover is shown 'always' (the head) or only when together (the double runner): its `visible` ignores or inverts that.
function asCover(o, when) {
  o.traverse((c) => {
    if (!c.isMesh) return;
    c.userData.cover = true;
    let v = false;   // what setCovers last said (false: together, the start)
    Object.defineProperty(c, 'visible', { configurable: true, get: () => (when === 'always' ? !c.userData.hidden : !v), set: (x) => { v = x; } });
  });
  return o;
}
/**
 * The third bed's folding frame (19 Nov 2026, owner: "the single bed has single legs, not a whole white platform";
 * room-1, beds-1 and alcove-1 show it): the shared bed's white upholstered base and its short legs go, and the mattress
 * lies on an open dark steel frame: a tube round its edge with rounded corners, slats across, and a leg hoop near each
 * end (two legs 0.865 apart joined by a bar just above the floor; the foot hoop 0.17 in from the frame's end, both
 * measured on room-1). The bedding stays the doubles' (owner, 13 Nov). `bedGroup` is the shared bed (scaled along z
 * by k); the frame is built unscaled in `g`, at the bed's real length `len`.
 */
// lower (21 Nov 2026, off by default): how far the mattress, bedding and head sink onto a lower frame. room-1, beds-1 and
// alcove-1 put the folding frame's side rail at ~0.22 and the made-up top at ~0.47-0.49, where the shared bed's mattress
// on this frame stood at 0.32-0.54 (duvet ~0.59): the third bed read a hand's width too tall. The floor's contact shadow
// stays on the floor.
function steelFrame(M, g, bedGroup, { w = 0.9, len = 1.7, lower = 0 } = {}) {
  const drop = new Set([M.whiteMatte, M.chrome, M.dark]), box = new THREE.Box3();
  for (const c of [...bedGroup.children]) {
    if (!c.isMesh || !drop.has(c.material)) continue;
    box.setFromObject(c);
    if (box.max.y < 0.33) bedGroup.remove(c);   // the base (0.10-0.32), its legs and castors: all below the mattress
  }
  if (lower > 0) {
    bedGroup.position.y -= lower;
    for (const c of bedGroup.children) if (c.geometry?.type === 'PlaneGeometry' && Math.abs(c.position.y - 0.012) < 1e-4) c.position.y += lower;   // contact shadow
    for (const c of g.children) if (c.name === 'bedHead') c.position.y -= lower;
  }
  const S = M.dark, r = 0.0125, y = 0.303 - lower, hx = w / 2 - 0.02, z0 = 0.02, z1 = len - 0.02, cr = 0.07;
  // edge tube: a closed rounded rectangle
  const pts = [];
  const corner = (cx, cz, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * cr, y, cz + Math.sin(a) * cr)); } };
  corner(hx - cr, z1 - cr, 0); corner(-hx + cr, z1 - cr, Math.PI / 2); corner(-hx + cr, z0 + cr, Math.PI); corner(hx - cr, z0 + cr, 1.5 * Math.PI);
  const path = new THREE.CurvePath();
  for (let i = 0; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
  mesh(g, new THREE.TubeGeometry(path, 160, r, 8, true), S);
  // slats
  for (let z = z0 + 0.14; z < z1 - 0.08; z += 0.155) bx(g, S, [-hx + r, y - 0.004, z - 0.03], [hx - r, y + 0.006, z + 0.03]);
  // leg hoops
  const lx = 0.4325;
  for (const z of [0.19, len - 0.19]) {
    for (const x of [-lx, lx]) {
      tube(g, S, r, y - 0.012, [x, (y - 0.012) / 2 + 0.006, z]);
      tube(g, M.black || S, r + 0.003, 0.012, [x, 0.006, z]);   // foot cap
    }
    tube(g, S, r * 0.85, 2 * lx, [0, 0.095, z], [0, 0, Math.PI / 2]);
  }
  return g;
}

export function bed(M, f = {}) {
  const L0 = 1.95, len = f.len ?? L0;
  const fs = f.flapSide ?? ((f.id === 'bedB') === ((f.rot || 0) > 0) ? -1 : 1);   // as builders.js bed
  const headOpts = { w: f.w ?? 0.9, seed: f.seed ?? 1, propped: !!f.rumple, cushions: f.cushions ?? 2, L: M[f.linenMat || 'linen'], C: M[f.cushionMat || 'cushion'], flapSide: fs, ...(f.head || {}) };
  const remake = (g, zs) => {
    const old = g.getObjectByName('bedHead');
    if (!f.remake || !old) return g;
    retire(old); old.name = 'bedHeadBaked';
    const nh = bedHead(M, { ...headOpts, ...f.remake, zs });
    unbakeAll(nh);
    if (f.own) asCover(nh, 'always');
    nh.position.copy(old.position);
    old.parent.add(nh);
    return g;
  };
  if (Math.abs(len - L0) < 0.05) {
    const r = f.runner;
    const g = remake(baseBed(M, r ? { ...f, throwZ: r[0], throwDepth: r[1] } : f), 1);
    if (r && r[2] != null) {
      // the double cover's new runner, as the engine would build that cover (seed 3, twice the width), on this bed
      sharedRunner.set(M, true);
      const tmp = baseBedCover(M, { len: L0, w: 2 * (f.w || 0.9), seed: 3, linenMat: f.linenMat || 'linen', throwMat: f.throwMat || 'throw', rumple: f.rumple || false, fold: f.fold || 1, throwZ: r[0], throwDepth: r[1] });
      const nr = tmp.children.filter((o) => o.isMesh && o.userData.cover).pop();
      if (nr) { nr.position.x += r[2]; g.add(asCover(nr, 'together')); }
    }
    return g;
  }
  const k = len / L0;
  const inner = baseBed(M, { ...f, len: L0, throwZ: (f.throwZ || 0) / k, throwDepth: (f.throwDepth ?? 0.46) / k });
  inner.scale.z = k;
  const g = new THREE.Group(); g.add(inner);
  const old = inner.getObjectByName('bedHead');
  if (old) {
    inner.remove(old);
    g.add(bedHead(M, { ...headOpts, zs: k }));
  }
  if (f.frame === 'steel') steelFrame(M, g, inner, { w: f.w ?? 0.9, len, lower: f.frameLower || 0 });
  return remake(g, k);
}

/**
 * The shared bedCover, which the engine also calls for the double cover of two beds pushed together. When a bed carries
 * the double cover's new runner (`runner` with its third value, round 8, Triple only) the double cover's own runner is
 * built as before (it is in the bake) but hidden; otherwise this is exactly the shared one.
 */
export function bedCover(M, f = {}, g) {
  const out = baseBedCover(M, f, g);
  if (!sharedRunner.get(M) || !(f.w > 1.7) || f.throw === false) return out;
  const T = M[f.throwMat || 'throw'];
  const oldRunner = out.children.filter((o) => o.isMesh && o.userData.cover && o.material === T);
  if (oldRunner.length === 1) retire(oldRunner[0]);
  return out;
}

/** The shared sink, with its mirror kept free of projected photos (it shows a reflection, not a surface). */
// magScale (21 Nov 2026, default 1 = the shared size): the round make-up mirror (its arm, housing, glass and live
// reflection) scaled about its wall point; the parts are found by their centre, the shared sink's magPos.
export function sink(M, f) {
  const r = baseSink(M, f);
  const g = r.isObject3D ? r : r.group;
  g.traverse((o) => { if (o.isMesh && (o.material === M.mirror || o.userData.mirror)) o.userData.noPhoto = true; });
  const s = f?.magScale ?? 1;
  if (f?.magnifier && f.magPos && s !== 1) {
    const [mx, my] = f.magPos;
    // the glass and the live reflection keep their small gaps in front of the housing's face (0.073): squeezed with
    // the rest, the reflection fell within its clip bias (2 mm) of the glass and showed it, black at night
    for (const o of g.children) {
      if (Math.abs(o.position.x - mx) > 1e-6 || Math.abs(o.position.y - my) > 1e-6) continue;
      o.scale.multiplyScalar(s);
      o.position.z = o.position.z > 0.073 ? o.position.z - 0.073 * (1 - s) : o.position.z * s;
    }
  }
  return r;
}

/** Double socket plate (beside beds). */
export function sockets(M, { n = 2 } = {}) {
  const g = new THREE.Group();
  rbox(g, M.socket, [0.08 * n + 0.01, 0.085, 0.015], [0, 0, 0.008], 0.006);
  for (let i = 0; i < n; i++) mesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.004, 16), M.grey, [(i - (n - 1) / 2) * 0.08, 0, 0.016], [Math.PI / 2, 0, 0]);
  return g;
}

/** Bathroom door left open (light maple leaf, frame). hinge: 'left' (local -x) or 'right' (+x). */
export function openDoor(M, { w = 0.72, h = 2.05, mat = 'maple', frameMat, open = 100, hinge = 'left' } = {}) {
  const g = new THREE.Group();
  const F = M[mat], FF = M[frameMat || mat];
  // the frame's inner faces stand 2 mm into the opening: flush with it, they lay in the plane of the wall's own
  // reveal and the two flickered in dots (the owner's shot 13; a wider leaf gap alone did not cure it)
  bx(g, FF, [-w / 2 - 0.05, 0, -0.06], [-w / 2 + 0.002, h + 0.05, 0.06]);
  bx(g, FF, [w / 2 - 0.002, 0, -0.06], [w / 2 + 0.05, h + 0.05, 0.06]);
  bx(g, FF, [-w / 2 - 0.05, h - 0.002, -0.06], [w / 2 + 0.05, h + 0.05, 0.06]);
  const leaf = new THREE.Group();
  const s = hinge === 'right' ? -1 : 1;
  leaf.position.set(-s * w / 2, 0, 0.0);
  bx(leaf, F, [Math.min(0, s * w) + 0.003, 0.005, -0.02], [Math.max(0, s * w) - 0.003, h - 0.003, 0.02]);   // a real gap all round: flush edges flickered against the frame
  mesh(leaf, new THREE.CylinderGeometry(0.009, 0.009, 0.12, 10), M.chrome, [s * (w - 0.07), 1.0, 0.05], [0, 0, Math.PI / 2]);
  leaf.rotation.y = -s * THREE.MathUtils.degToRad(open);
  leaf.userData.interact = { kind: 'hinge', to: 0, label: { es: 'Puerta del baño', ca: 'Porta del bany', en: 'Bathroom door' } };
  g.add(leaf);
  return g;
}

/**
 * Bathroom door that slides along the wall's outer face (19 Nov 2026, the Triple's rebuilt bathroom): nothing swings.
 * Local frame: the opening runs along x (width w, centred), the wall is z -t/2..t/2, the leaf hangs on the +z face
 * and stands open beside the opening on the -x side (park: 1 for the +x side). A lining on the jambs and head, a rail above, a bar pull on each
 * face. Click the leaf to shut or open it. The head and rail are meshes of their own, above head height, so the
 * walking grid keeps the doorway open (docs/ARCHITECTURE.md, "Walking").
 */
export function slidingBathDoor(M, { w = 0.7, h = 2.1, t = 0.1, mat = 'doorLeaf', frameMat = 'doorDark', lap = 0.035, park = -1 } = {}) {
  const g = new THREE.Group();
  const F = M[frameMat] || M[mat], L = M[mat], d = t / 2, lw = w + 2 * lap, th = 0.012;
  // lining: 2 mm into the opening's faces and 6 mm proud of the wall each side (nothing in one plane with the wall)
  bx(g, F, [-w / 2 - 0.002, 0, -d - 0.006], [-w / 2 + th, h - th, d + 0.006]);
  bx(g, F, [w / 2 - th, 0, -d - 0.006], [w / 2 + 0.002, h - th, d + 0.006]);
  bx(g, F, [-w / 2 - 0.002, h - th, -d - 0.006], [w / 2 + 0.002, h + 0.002, d + 0.006]);
  // rail and its two stops, over the opening and the parked leaf
  const p = park > 0 ? 1 : -1, rx = [-w / 2 - lw - 0.02, w / 2 + lap + 0.02];
  bx(g, M.alu || M.chrome, [p < 0 ? rx[0] : -rx[1], h + 0.035, d + 0.008], [p < 0 ? rx[1] : -rx[0], h + 0.075, d + 0.05]);
  const leaf = new THREE.Group();
  leaf.position.set(p * ((w / 2 + lw / 2) - lap - 0.02), 0, 0);   // open: its leading edge a hand's width inside the near jamb
  leaf.userData.interact = { kind: 'slide', to: [0, 0, 0], label: { es: 'Puerta del baño', ca: 'Porta del bany', en: 'Bathroom door' } };
  bx(leaf, L, [-lw / 2, 0.012, d + 0.014], [lw / 2, h + 0.03, d + 0.05]);
  // bar pulls near the leading edge, one on each face; the inner one sits in the wall's thickness when shut
  for (const z of [d + 0.066, d + 0.006]) {
    tube(leaf, M.chrome, 0.008, 0.26, [-p * (lw / 2 - 0.07), 1.05, z]);
  }
  for (const y of [0.95, 1.15]) tube(leaf, M.chrome, 0.005, 0.02, [-p * (lw / 2 - 0.07), y, d + 0.058], [Math.PI / 2, 0, 0]);
  g.add(leaf);
  return g;
}

/** Frosted glass partition fin (bathroom), stands on the floor. */
export function frostedPanel(M, { len = 0.45, h = 2.0 } = {}) {
  const g = new THREE.Group();
  const p = bx(g, M.frosted, [-0.006, 0, 0], [0.006, h, len], false);
  p.userData.noOcclude = true;
  bx(g, M.chrome, [-0.012, h - 0.015, 0], [0.012, h, len]);
  return g;
}

/** Light strip on top of the maple TV wall: lit in the photos (room-1, tv wall
 *  wash), so the underside carries a warm emissive strip of its own. */
export function lightBar(M, { len = 1.4 } = {}) {
  const g = new THREE.Group();
  rbox(g, M.alu, [len, 0.05, 0.08], [0, 0, 0.04], 0.012);
  const glow = new THREE.MeshStandardMaterial({ color: '#fff6e4', emissive: '#ffe2b0', emissiveIntensity: 1.1, roughness: 0.6 });
  mesh(g, new THREE.BoxGeometry(len - 0.06, 0.012, 0.05), glow, [0, -0.026, 0.04]);
  return g;
}
