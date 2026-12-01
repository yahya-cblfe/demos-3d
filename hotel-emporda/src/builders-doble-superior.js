// Room-specific pieces for the Doble Superior (vistes Empordà).
// Same wall-mounted convention as src/builders.js: back on local z = 0,
// front faces +z, width along x centred on 0, y = 0 is the floor.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bx, woodScreen as sharedWoodScreen } from './builders.js';

function rbox(parent, mat, [w, h, d], [x, y, z], radius = 0.02) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Weathered timber privacy screen between neighbouring terraces (photos 111, terrace-1): the shared one, so this
 * room's and the Triple's terraces are the Doble Standard's (owner, 13 Nov 2026). The room's own version had dark
 * varnished boards with daylight between them, which no photo shows.
 */
export function woodScreen(M, o = {}) {
  return sharedWoodScreen(M, { h: 1.95, ...o });
}

/** Concrete eave over the terrace (seen at the top of photo 111). */
export function eave(M, { w = 3.5, depth = 1.45, t = 0.16 } = {}) {
  const g = new THREE.Group();
  bx(g, M.eave, [-w / 2, 0, 0], [w / 2, t, depth]);
  bx(g, M.eave, [-w / 2, -0.06, depth - 0.06], [w / 2, 0, depth]); // drip edge
  return g;
}

/**
 * Frosted green glass sliding bathroom door (edge visible in photo 104), shown open. A click slides the leaf (glass
 * and pull) along +x over the doorway and back (engine interaction 'slide'); it had no click and never closed.
 */
let trackExt = null;
export function glassSlidingDoor(M, { w = 0.78, h = 2.05 } = {}) {
  const g = new THREE.Group();
  // thin brushed-steel track and recessed pull. The track is added first: the baked surfaces keep the order they
  // had before the leaf became a moving part (track, then pull), so the room's light-bake layout is unchanged.
  bx(g, M.alu, [-w / 2 - 0.05, h + 0.01, -0.03], [w / 2 + 0.05, h + 0.06, 0.03]);
  const leaf = new THREE.Group();
  g.add(leaf);
  const glass = bx(leaf, M.frosted, [-w / 2 + 0.003, 0.01, -0.012], [w / 2 - 0.003, h - 0.003, 0.012]);   // clear of its opening's edges
  glass.userData.noOcclude = true;
  bx(leaf, M.alu, [w / 2 - 0.09, 0.95, 0.012], [w / 2 - 0.06, 1.15, 0.018]);
  // the track runs on over the doorway, so the closed leaf hangs from it. This run is drawn as a (fully opaque)
  // transparent-pass copy of the steel so it stays out of the room's light bake: a new baked surface would change the
  // bake's layout and switch the room's committed baked light off until the next bake. Fold it into the track at the
  // next bake of this room.
  if (!trackExt) { trackExt = M.alu.clone(); trackExt.transparent = true; trackExt.opacity = 1; }
  bx(g, trackExt, [w / 2 + 0.05, h + 0.01, -0.03], [w / 2 + 0.05 + w, h + 0.06, 0.03]);
  leaf.userData.interact = { kind: 'slide', by: [w - 0.01, 0, 0] };
  return g;
}
