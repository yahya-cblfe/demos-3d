// Room-specific pieces for the Doble Standard (rooms/doble-standard.js).
// Same wall-mounted convention as src/builders.js: back on local z = 0, front faces +z,
// width along x centred on 0, y = 0 is the floor.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bx, wainscot as sharedWainscot, socketPlate as sharedSocketPlate } from './builders.js';

function cyl(parent, mat, r, h, [x, y, z], seg = 32) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * The aluminium wall light over the desk, as desk-1 shows it (21 Nov 2026): a short, wide drum on a vertical axis
 * (a straight top edge, a curved lower one, a vertical highlight band), about 0.13-0.15 across and 0.085 high read
 * through desk-1's camera (3.9 m away; the chair in the same photo reads ~13 % larger than the model, so ~0.13 is
 * taken). The shared one is a narrow tube 0.068 across and 0.10 high, which read as a small vertical slot. Same
 * place, same glowing up and down lenses (lampGlowSoft, so it still switches with its lamp circuit).
 */
export function wallCylinder(M, { r = 0.065, h = 0.085 } = {}) {
  const g = new THREE.Group();
  const A = M.lampAlu;
  bx(g, A, [-0.018, -0.02, 0], [0.018, 0.02, 0.012]);                  // wall bracket
  const zc = r + 0.008;
  cyl(g, A, r, h, [0, 0, zc], 48);
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(r - 0.008, 40), M.lampGlowSoft);
    lens.rotation.x = s * Math.PI / 2; lens.position.set(0, s * (h / 2 + 0.0005), zc);
    g.add(lens);
  }
  return g;
}

/**
 * Wall plate. With `frame: [w, h]` (21 Nov 2026), one white plate with the modules set in it, as the facade-side
 * plate by the beds is in bed-2, bed-3, desk-2 and entrance-1: a single frame about 0.30 x 0.11 holding two
 * Schuko sockets (a square insert with a round cup, two pin holes and the earth clips) and a double rocker switch.
 * The shared plate (three separate 0.082 squares, 0.246 wide, a blank switch) is used without `frame`.
 * The double rocker is one mesh tagged lightSwitch, so the plate keeps its one switch for the engine's circuits.
 */
export function socketPlate(M, o = {}) {
  const { modules = ['socket', 'socket'], frame = null, pitch = 0.092 } = o;
  if (!frame) return sharedSocketPlate(M, { modules });
  const g = new THREE.Group();
  const [fw, fh] = frame, ft = 0.009;
  bx(g, M.socket, [-fw / 2, -fh / 2, 0], [fw / 2, fh / 2, ft]);       // the frame plate
  const ins = 0.062, x0 = -((modules.length - 1) * pitch) / 2;
  modules.forEach((kind, i) => {
    const cx = x0 + pitch * i;
    bx(g, M.plateShade, [cx - ins / 2 - 0.002, -ins / 2 - 0.002, ft], [cx + ins / 2 + 0.002, ins / 2 + 0.002, ft + 0.001], false, true);   // its shadow line
    bx(g, M.socket, [cx - ins / 2, -ins / 2, ft], [cx + ins / 2, ins / 2, ft + 0.002], true, true);   // insert, a step proud
    if (kind === 'socket') {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.001, 32), M.socketIn);
      cup.rotation.x = Math.PI / 2; cup.position.set(cx, 0, ft + 0.0026); g.add(cup);
      // the cup's shaded rim: in the photos the round recess reads by its shadow line
      const rim = new THREE.Mesh(new THREE.RingGeometry(0.0182, 0.0215, 40), M.plateShade);
      rim.position.set(cx, 0, ft + 0.0032); g.add(rim);
      for (const dx of [-0.0095, 0.0095]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.001, 10), M.black);
        pin.rotation.x = Math.PI / 2; pin.position.set(cx + dx, 0.002, ft + 0.0034); g.add(pin);
      }
      for (const dy of [-0.0175, 0.0175]) bx(g, M.alu, [cx - 0.004, dy - 0.0018, ft + 0.0026], [cx + 0.004, dy + 0.0018, ft + 0.0042], false, true);   // earth clips
    } else {
      // double rocker: two narrow paddles side by side, one clickable mesh, with the shaded slot between them
      bx(g, M.plateShade, [cx - 0.0026, -0.026, ft + 0.002], [cx + 0.0026, 0.026, ft + 0.004], false, true);
      const geos = [-1, 1].map((s) => { const q = new THREE.BoxGeometry(0.0255, 0.052, 0.006); q.translate(s * 0.0142, 0, 0); return q; });
      const rocker = new THREE.Mesh(mergeBoxes(geos), M.socket);
      rocker.position.set(cx, 0, ft + 0.005);   // its origin at the switch, where the engine reads its place
      rocker.castShadow = true; rocker.receiveShadow = true; rocker.userData.lightSwitch = true;
      g.add(rocker);
    }
  });
  return g;
}

function mergeBoxes(geos) {
  const pos = [], nor = [], uv = [], idx = [];
  let off = 0;
  for (const q of geos) {
    const p = q.attributes.position, n = q.attributes.normal, t = q.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(t.getX(i), t.getY(i)); }
    for (let i = 0; i < q.index.count; i++) idx.push(q.index.getX(i) + off);
    off += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * Wall panelling as this room's photos show it (21 Nov 2026). The sapele panel does not reach the floor: it
 * stops about 0.18 above it, the white wall shows below it, and a dark rounded rail runs along the floor under
 * it. entrance-1 shows it on the plain wall right of the beds (P1) and under the facade-side nightstand, desk-1
 * at the free end of the desk-wall panelling, desk-2 under the bench and the nightstand. Read off entrance-1
 * through its measured camera, with the model's own cap (0.77) and floor as the gauge: panel bottom 0.176-0.19,
 * rail top 0.066-0.081 (three columns). The shared panelling (src/builders.js) runs to the floor with a wood
 * skirting; it stays as it is for the other rooms.
 * Options as the shared one (len, h, butt) plus lift (the panel's bottom; 0 = the shared panelling unchanged)
 * and rail ([height, depth] of the floor rail). Needs the room material skirtingRail (the pieces above need lampAlu and plateShade).
 * butt: as the shared one, each layer stops at the other run's matching layer at an inside corner.
 */
export function wainscot(M, f) {
  const { len, h = 1.0, butt = [false, false], lift = 0, rail = [0.07, 0.03] } = f;
  if (!lift) return sharedWainscot(M, len, { h, butt });
  const g = new THREE.Group();
  const a = (d) => -len / 2 + (butt[0] ? d : 0), b = (d) => len / 2 - (butt[1] ? d : 0);
  bx(g, M.wainscot, [a(0.025), lift, 0], [b(0.025), h - 0.03, 0.025]);   // panel, lifted off the floor
  bx(g, M.sapeleH, [a(0.075), h - 0.03, 0], [b(0.075), h, 0.075]);      // continuous ledge (as the shared one)
  // the dark floor rail: a rounded bar against the wall, 5 mm prouder than the panel face (entrance-1's zoom shows
  // its rounded top catching the light)
  const [rh, rd] = rail, x0 = a(rd), x1 = b(rd);
  const geo = new RoundedBoxGeometry(x1 - x0, rh, rd, 3, Math.min(0.012, rd * 0.45));
  const m = new THREE.Mesh(geo, M.skirtingRail);
  m.position.set((x0 + x1) / 2, rh / 2, rd / 2);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return g;
}
