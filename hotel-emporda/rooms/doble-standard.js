// Room definition: Doble Standard (pilot), rebuilt on the measured cameras (docs/INTERIORS_V2.md).
// Units: metres. x = across the room (0 = headboard wall, 3.45 = TV wall),
// z = depth (0 = hallway wall with the room door, 1.96 = bedroom face of the partition P1 between the
// entry strip and the bedroom, 5.7 = facade with the terrace door), y = up.
// Frame, gauge and scale are those of docs/measurements/doble-standard.md: gauge x = 0 (headboard wall)
// and z = 5.7 (facade); scale = top of the wainscot cap at 0.77. Do not move these three, or the cameras
// in assets/photos/doble-standard/cameras.json stop being valid.
//
// MEASURED (6-photo joint fit, docs/measurements/doble-standard.md; ± is the fit, plus about ±10 % scale,
// since the scale is transferred from the triple's wainscot):
//   wainscot cap top 0.77 on every wall (was 1.00)                                  ±0.04
//   P1 bedroom face z 1.96, so the bedroom part is 3.74 deep                          ±0.06 (pick sets ±0.5)
//   reading spots: wall plates at y 1.15, z 2.63 / 4.62 (were 1.55 at 3.0 / 4.95)    ±0.06
//   facade-side 3-gang plate: z 4.75-5.05, y 0.57-0.68 (was 0.84)                    ±0.03
//   facade-wall wainscot ends at x 2.24; desk free end x 1.94; desk-wall lamp x 1.40, y 1.43   ±0.05-0.06 (desk-1 only)
//   back-projected here through the measured cameras (tools/out/doble-standard/ray.mjs), ±0.05-0.1:
//   P1-side single socket z 2.21, y 0.60 (bed-2; was a 3-gang plate); nightstand tops 0.41 and the
//   facade-side nightstand's P1 end at z 4.70 (entrance-1 and desk-2 agree); the beds' foot legs at
//   x 1.77-1.80 and their outer legs at z 2.86 / 4.47 (entrance-1, floor contact); P1 runs to x >= 2.26
//   (entrance-1's right edge still shows its panelling).
// SETTLED FROM THE CAMERAS, NOT MEASURED:
//   width 3.45 (was 3.3), low confidence. No photo shows the TV wall and the headboard wall together.
//     Three cameras stand at x 3.05-3.32 (bed-2 at 3.32, z 5.37, in the TV-wall/facade corner where
//     entrance-1 and bed-3 were also taken), and a camera cannot stand in a wall, so the TV wall is at
//     least ~3.42; 3.45 is that minimum. If the single-wall cameras sit too far back, 3.3 would still fit:
//     desk-2's floor line (v 845 under the nightstand) lands at y -0.26 on the wall through its camera while
//     the cap (v 425) lands at 0.776, i.e. desk-2 would be about 1.95 m from the wall, not 2.65. The south-facade
//     limit of ~2.9 m clear only applies if this room is on the south facade; the building config puts
//     it in the east wing, whose bays cannot be counted.
//   clear height 2.70 (was 2.60), low-medium: no ceiling in any photo; taken from the triple (2.72,
//     measured, same floors and joinery).
//   beds: two 0.90 x 1.95 singles together, spanning z 2.73-4.53, flanked by the lamps 0.1 m each side.
//   chair tucked under the desk (desk-1's leg feet back-project to z 5.5; desk-2 shows no chair at all).
// desk-1: probably NOT the same shot set as the other five. It puts the facade-side lamp and plate 0.44 m
//   from where the other five do, and through its camera the chair's leg feet (y = 0) come out 0.82 m
//   apart (x 0.93-1.75), about twice a chair's width. Either it is another Doble Standard or its camera
//   is off. Its geometry here follows the other five photos. (It cannot be left out of the
//   projection from this file: the projector takes every camera in cameras.json.)
// ASSUMED (no photo shows them; to confirm on site): the TV wall layout (tv-1 is the same file as the
//   Superior's tv-1), room door and its swing, wardrobe and corridor, terrace door position and width,
//   curtains, AC unit, thermostat, smoke detector, downlights, switches by the bathroom door, the
//   bathroom's size and layout (bath-1..3 have no measured camera), terrace size and furniture.
// HOTEL TO CONFIRM: room width (headboard -> TV wall), bedroom depth (P1 -> facade), clear height,
//   wainscot cap height, the 3-gang plate's size (0.30 x 0.11 in the photos, larger than a standard frame),
//   which facade the room is on, the entry strip and bathroom plan, whether desk-1 is this room.
//
// Layout: facing the headboard, the left wall (facade) has the low bench in the corner, then the desk
// with the orange chair, then the terrace door near the TV corner; the right wall (P1) is plain wainscot
// (bathroom and corridor behind it). Every panel run stops 0.18 above the floor over a dark floor rail
// (21 Nov 2026, entrance-1 / desk-1 / desk-2; it was a mid-height "bumper rail" on P1). Bathroom (photos bath-1..3): tub across the far
// wall; toilet, bidet and sink on the right wall facing left.
// LOOK: neutral curve; wall, wood, cushion and runner colours set from the named regions of
// tools/compare.mjs (photo vs model alone), so the model continues the photos where none covers it.

import { pbr, std } from '../src/materials.js';
import * as THREE from 'three';

export default {
  id: 'doble-standard',
  booking: 'https://reservations.hotelemporda.com/hotelemporda.com/es/availability?1=1&il_like=dbl',
  size: { w: 3.45, d: 5.7, h: 2.7 },
  // brightness of the baked light, matched to the hotel's photos (wall tone).
  // Tuned with the comparison tool together with look.realistaExposure, for the recipe in rooms/doble-standard.bake.json
  bakeGain: 3.0,
  extWall: 0.2,
  intWall: 0.1,
  slab: [-0.59, -0.2, 3.65, 7.3],

  // finishes matched to the hotel photos (assets/photos/doble-standard)
  // and the Unreal Doble Standard renders. Room-level only, so the Superior
  // overrides stay as they are.
  materials: {
    // linen, cushion, throw, sapele, sapeleH, wainscot, maple, mapleH, chair, floor and blackSatin are not defined here:
    // they are the shared ones in src/builders.js, the same in every room whose photos show the same thing
    // smooth warm cream paint, as in desk-1 and entrance-1; a touch brighter than the old cream (the
    // atlas-free walls in desk-1 / tv-1 read light), normalScale lowered — the photos show smooth matte paint
    wall: () => pbr('PaintedPlaster017', { size: 4, color: '#ded2cb', maps: ['normal', 'rough'], roughness: 0.95, normalScale: 0.03 }),
    ceiling: () => pbr('PaintedPlaster017', { size: 4, color: '#f7f4ee', maps: ['normal', 'rough'], roughness: 0.92, normalScale: 0.02 }),

    // teal glass shelf and tub edge (photos bath-1..3): seen edge-on the shelf reads a deep teal, L 40-45 a -6..-12
    // (bath-1, bath-2 from their fitted cameras; the old #2d8c84 at 0.7 opacity read L 75, pale)
    tealGlass: () => new THREE.MeshPhysicalMaterial({ color: '#145c55', transparent: true, opacity: 0.9, roughness: 0.05, metalness: 0, clearcoat: 1 }),
    // the flush plate's light satin steel (bath-1, bath-2: L 70-73 b 7-10; the shared 'alu' read L 54, neutral)
    flushPlate: () => std('#d6cfc4', 0.45, { metalness: 0.3 }),
    // deep teal floor of bath-1 (the shared tile was reading pale under the fill)
    bathFloor: () => pbr('Tiles107', { size: 2.4, colorFile: 'color-teal.jpg', color: '#5f8a83', roughness: 0.55, normalScale: 0.7, envMapIntensity: 0.3 }),
    // the photo's ceramics are a warm white (bath-1..3 tub/sink b ~8), not the old neutral grey
    ceramic: () => std('#d9cdbb', 0.08, { envMapIntensity: 1.2 }),
    ceramicDS: () => Object.assign(std('#d9cdbb', 0.12, { envMapIntensity: 1.0 }), { side: THREE.DoubleSide, shadowSide: THREE.BackSide }),
    // 21 Nov 2026: the dark rounded rail along the floor under the panelling (entrance-1, desk-1, desk-2; see the
    // wainscot entries). entrance-1 reads it L 40-50 lit from the window, a dull brown-grey with a soft sheen on
    // its rounded top; darker in the shade under the nightstands (desk-2). Colour a GUESS from those readings.
    skirtingRail: () => std('#3b302d', 0.42),
    // 21 Nov 2026: the desk wall light's satin aluminium. desk-1 reads it a bright silver-white with a soft vertical
    // highlight (L ~88); the shared 'alu' (a metal, lit only by its reflections) read it a dull mid grey there
    lampAlu: () => std('#dedcd8', 0.3, { metalness: 0.2 }),
    // 21 Nov 2026: the shadow lines of the facade-side plate (the sockets' round recesses, the slot between the two
    // rockers), which is what makes them read in desk-2 and bed-2
    plateShade: () => std('#b3afa8', 0.6),
  },
  // 21 Nov 2026: this room's own pieces (src/builders-doble-standard.js): the panelling with its lifted panel and
  // floor rail
  builders: 'builders-doble-standard.js',

  // a little more fill than the global grade, so the windowless bathroom
  // and the chair under the desk don't go muddy
  light: {
    // exp 0.95: the neutral curve at 1.45 clipped the white walls to ~244 sRGB;
    // the hotel's bed-1/bed-2 walls measure ~210-220 warm (round 3 sampling)
    day: { hemi: 0.9, sun: 5.0, sky: 1.7, env: 0.8, spot: 3.5, down: 0.9, glow: 1.2, exp: 1.35, hemiSky: '#e8e0d2', skyTint: '#efe6d8' },
  },
  // live view matched to the photos (neutral curve, warm white walls, no lamp glow by day).
  // Realista keeps the SAME neutral curve (as the Doble Superior): AgX desaturates the warm
  // surfaces; realistaExposure is the baked-mode exposure (engine.js applyLight)
  // realistaNightGain 0.55 -> 0.7 (light3, 14 Nov 2026), with the night lamps of doble-standard.bake.json dimmed (ceiling
  // lights 0.05, desk wall light 0.25, floor bounce 0.1, under-desk 0.2, bathroom 0.4 of the warm default): the baked night
  // was 15-25 L brighter than the live one; now within 4 L in the bedroom, bath and bath2, bedView +11, bath3 -10
  look: { tone: 'neutral', realistaTone: 'neutral', realistaExposure: 0.80, realistaAmbient: 0.8, realistaAmbientAO: 1, realistaNightGain: 0.7, glare: 0.4, glareDay: 0.1, halo: 0.45, haloDay: 0.35, haloDrop: 0.2, haloDist: 0.7 },

  walls: [
    // facade with the terrace door near the TV corner
    // terrace door: ASSUMED position and width (no photo shows it); it starts past the end of the
    // facade-wall wainscot (x 2.24, desk-1) and the gathered curtain, out of desk-1's frame (which reaches x 2.35)
    { id: 'F', a: [0, 5.7], b: [3.45, 5.7], out: [0, 1], openings: [{ from: 2.5, to: 3.38, bottom: 0, top: 2.2 }] },
    // TV wall at x 3.45: three measured cameras stand at x 3.05-3.32 (bed-2 at 3.32), so the wall is at least
    // ~0.1 m behind that (see the header)
    { id: 'E', a: [3.45, 0], b: [3.45, 5.7], out: [1, 0] },
    // hallway wall with the room door (x 2.4..3.2; ASSUMED, no photo)
    // runs on to the bathroom's far wall (x -0.39; see Wb)
    // room door opening x 2.664-3.384, centred in the entry between the bathroom's door wall (corridor face 2.598) and
    // the TV wall (14 Nov 2026: at x 2.4-3.2 its frame and swing lay inside the door wall, 0.31 deep since round two)
    { id: 'N', a: [3.45, 0], b: [-0.39, 0], out: [0, -1], openings: [{ from: 0.066, to: 0.786, bottom: 0, top: 2.1 }] },
    // headboard wall: it ends inside P1 (the bathroom behind P1 is deeper than the bedroom is wide, see Wb)
    { id: 'W', a: [0, 5.7], b: [0, 1.91], out: [-1, 0], ext: [true, false] },
    // the bathroom's far (tub) wall. bath-1..3 fitted jointly with the focal length free (round two, 13 Nov 2026;
    // tools/out/bath2/ds, docs/measurements/doble-standard.md "Bathroom cameras"): from the tub wall to the door wall's
    // bathroom face the bathroom is 2.68 deep (scale: see the bathroom block below), 0.63 more than the 2.05 round one
    // assumed. The door wall's corridor face stands at x 2.60 so the entry keeps ~0.85 to the wardrobe line; the
    // bathroom therefore reaches 0.39 behind the headboard wall's plane. Which way it really extends is a GUESS
    // (the bedroom could instead be wider than 3.45); no photo shows both.
    { id: 'Wb', a: [-0.39, 1.96], b: [-0.39, 0], out: [-1, 0] },
    // bedroom / bathroom partition (the plain wall right of the beds): bedroom face at z 1.96
    // (measured, 6-photo fit, ±0.06), so the 0.1 m wall is centred on 1.91; it runs to x 2.3 at least,
    // since entrance-1's right edge still shows its panelling at x 2.26
    { id: 'P1', a: [-0.44, 1.91], b: [2.386, 1.91] },   // into Wb at one end, up to the door wall's bathroom face at the other
    // bathroom / corridor wall; the bathroom door slides into a pocket towards the hallway wall
    // (it stops at P1's face: overlapping walls leave flickering coplanar faces). The opening's near jamb is at
    // z 0.47 (its bathroom-side edge read through the fitted cameras: bath-1 0.42, bath-2 0.47, bath-3 0.55;
    // tools/out/bathcams/ds, docs/measurements/doble-standard.md "Bathroom cameras"); it was 1.0, which hid the
    // basin from where bath-1 and bath-2 were taken
    // The door wall, 0.31 deep (bathroom face x 2.286, corridor face 2.598; bath-1 and bath-3 both see the near jamb's
    // face and its cream/wenge break, which triangulate; bath-2 its bathroom-side corner). Opening: near jamb z 0.56 (fit), far jamb 1.32: the open
    // leaf's pull stands ~0.8 m into the bathroom in bath-1, which a 0.73 leaf hinged there gives (far jamb a GUESS).
    // Head 2.05 (GUESS: standard leaf; the bathroom ceiling is at 2.33). It runs to P1's bedroom face.
    // 19 Nov 2026 (owner: "the standard still has a double wall in the bathroom door"): the door wall was 0.31 thick,
    // three times the partition it meets, with a seam where its end stood beside that partition's face, and a dark
    // lining half-way through it next to the open dark leaf. It is now one ordinary 0.10 partition (bathroom face kept
    // at 2.286, corridor face 2.386), it stops at P1's bathroom face, and P1 runs on to the corridor face, so the
    // bedroom sees one unbroken wall.
    { id: 'P2', a: [2.336, 0], b: [2.336, 1.86], t: 0.1, openings: [{ from: 0.56, to: 1.32, bottom: 0, top: 2.05 }] },
  ],

  floors: [
    { rect: [0, 1.91, 3.45, 5.7], mat: 'floor' },
    { rect: [2.286, 0, 3.45, 1.91], mat: 'floor' },
    { rect: [-0.39, 0, 2.286, 1.91], mat: 'bathFloor' },
    { rect: [0, 5.9, 3.45, 7.25], mat: 'terraceFloor' },
    { rect: [2.5, 5.7, 3.38, 5.9], mat: 'slab' },
  ],
  ceilings: [[0, 1.91, 3.45, 5.7], [-0.39, 0, 3.45, 1.91]],

  // where a tap on the floor may move the visitor, and where to face when
  // stepping in from the dollhouse
  // doorways the camera walks through (one side, other side), for moves that
  // would otherwise pass through a wall
  doorways: [
    [[2.94, 5.25], [2.94, 6.2]],      // terrace door
    [[2.8, 0.92], [2.0, 0.92]],       // bathroom door
  ],
  walkable: [
    { rect: [0.25, 2.2, 2.95, 5.4], look: [0.6, 1.0, 3.7] },
    { rect: [2.68, 0.35, 2.9, 1.95], look: [2.2, 1.0, 5.5] },
    { rect: [0.6, 0.75, 2.1, 1.7], look: [-0.3, 0.9, 0.6] },
    { rect: [0.3, 5.95, 3.15, 7.0], look: [1.725, 0.7, 18] },
  ],

  // type -> builder in src/builders.js. pos = [x, z], y optional, rot in degrees
  furniture: [
    // wainscot, cap top 0.77 m on every wall: the scale of the measured cameras (transferred from the
    // triple's cap, 0.773; docs/measurements/doble-standard.md "Frame, gauge and scale"). Was 1.00.
    // 21 Nov 2026, lift 0.18: the photos show the panel stopping about 0.18 above the floor, the white wall below it
    // and a dark rounded rail along the floor (entrance-1 on P1 and the headboard wall, desk-1 and desk-2 on the
    // facade wall). It ran down to the floor with a wood skirting. Read off entrance-1 through its measured camera
    // (cap 0.77 and floor as the gauge): panel bottom 0.18 ±0.01, rail 0.07 high (src/builders-doble-standard.js)
    // headboard wall: P1 face (z 1.96) to the facade (5.7)
    { type: 'wainscot', pos: [0, 3.83], rot: 90, len: 3.74, h: 0.77, lift: 0.18 },
    // P1 wall, from the headboard corner to the end of the wall (entrance-1 sees it to x 2.26; bed-2)
    { type: 'wainscot', pos: [1.15, 1.96], rot: 0, len: 2.3, h: 0.77, butt: [true, false], lift: 0.18 },
    // facade (desk) wall: the panelling ends at x 2.24 (desk-1, measured ±0.06)
    { type: 'wainscot', pos: [1.12, 5.7], rot: 180, len: 2.24, h: 0.77, butt: [false, true], lift: 0.18 },
    // two single beds pushed together; the reading lamps (z 2.63 / 4.62, measured) flank them by
    // about 0.1 m, so the pair spans z 2.73-4.53 (not measured directly)
    { id: 'bedA', type: 'bed', pos: [0.04, 3.18], rot: 90, seed: 3, rumple: false },
    { id: 'bedB', type: 'bed', pos: [0.04, 4.08], rot: 90, seed: 5, rumple: false },
    // nightstands: wall-hung open boxes whose top is at about 0.41 (entrance-1 and desk-2 both put the top's
    // back edge at 0.38-0.41 on the wall), so the shared 0.48 m box is hung 0.07 lower
    // P1-side nightstand, under the 1-gang socket (bed-2, bed-1 edge)
    { type: 'nightstand', pos: [0.04, 2.24], y: -0.07, rot: 90 },
    // (21 Nov 2026: the black bumper rail that stood here at y 0.3 on P1's panelling is gone. No photo shows a rail
    // half-way up the panel: entrance-1's "bumper rail" is the dark rail along the floor, now under every panel run.)
    // facade-side nightstand: its P1-side end at z 4.70 in both entrance-1 and desk-2 (back-projected)
    { type: 'nightstand', pos: [0.04, 4.91], y: -0.07, rot: 90 },
    // desk and two-level shelf: one wall-hung unit, tops at the same height (photos desk-1, desk-2);
    // the desk's free end at x 1.94 (desk-1, measured ±0.05)
    { type: 'bench', pos: [0.495, 5.665], rot: 180, len: 0.85 },
    { type: 'desk', pos: [1.43, 5.665], rot: 180, len: 1.02 },
    // cylinder wall lamp over the desk at x 1.40, y 1.43 (desk-1, measured ±0.05)
    // 21 Nov 2026: desk-1 shows a short wide aluminium drum (about 0.13 across, 0.085 high), not the shared narrow
    // upright tube (0.068 x 0.10) it was; this room's own wallCylinder (src/builders-doble-standard.js)
    { type: 'wallCylinder', pos: [1.4, 5.7], y: 1.43, rot: 180 },
    // orange chair pushed in at the desk, facing it: seat under the top, back pad standing just clear of the desk's
    // edge (z 5.215). desk-1 shows it pulled out and facing the room, but entrance-1 and desk-2 both show bare
    // floor where it would then stand (measured 13 Nov 2026: pulled out, entrance-1 fell from 83 to 79 and failed
    // on that area, desk-2 from 68 to 65, and desk-1 itself did not gain). Two photos against one: pushed in.
    { type: 'chair', pos: [1.43, 5.33], rot: 0 },
    // TV wall (x 3.45; its layout is from tv-1, which is the same file as the Superior's: ASSUMED
    // for this room): tall maple panel, TV desk with minibar and cube stool, radiator with wood
    // shelf on the right by the window; maple cladding up to the ceiling
    { type: 'panel', pos: [3.45, 2.5], rot: -90, w: 0.8, h: 2.695 },
    { id: 'tv', type: 'tvUnit', pos: [3.45, 3.5], rot: -90, w: 1.2, h: 2.695 },
    { type: 'radiator', pos: [3.45, 4.95], rot: -90, w: 0.5 },
    // terrace door and AC: no photo shows them (ASSUMED)
    { type: 'terraceDoor', pos: [2.94, 5.8], rot: 0, w: 0.88, wall: 'F' },
    { type: 'acUnit', pos: [2.94, 5.7], y: 2.5, rot: 180 },
    // small fittings
    // P1 side: a single socket at the corner, z 2.21, y 0.60 (bed-2, back-projected; was a 3-gang plate)
    { type: 'socketPlate', pos: [0.025, 2.21], y: 0.6, rot: 90, modules: ['socket'] },
    // facade side: socket, socket, switch; z 4.75-5.05, y 0.57-0.68 (joint fit; entrance-1 and desk-2
    // back-projected). The real plate reads about 0.30 x 0.11, larger than this 0.246 x 0.082 model.
    // 21 Nov 2026: now that plate: one white 0.30 x 0.11 frame holding two Schuko sockets and a double rocker (desk-2
    // close up, bed-2, bed-3), centred on the measured box (y 0.625, was 0.6); it was three separate small white squares
    // with a blank switch (src/builders-doble-standard.js socketPlate, `frame`)
    { type: 'socketPlate', pos: [0.025, 4.9], y: 0.625, rot: 90, modules: ['socket', 'socket', 'switch'], frame: [0.3, 0.11] },
    // ASSUMED (no photo): switches by the bathroom door, thermostat, smoke detector
    { type: 'socketPlate', pos: [2.388, 0.25], y: 1.05, rot: 90, modules: ['switch', 'switch'] }, // beside the bathroom door, on the door wall's corridor face (x 2.598)
    { type: 'thermostat', pos: [3.45, 2.03], y: 1.45, rot: -90 },
    { type: 'smokeDetector', pos: [1.725, 3.0], y: 2.7, rot: 0 },
    // curtains either side of the terrace door (ASSUMED, no photo)
    { type: 'curtain', pos: [2.44, 5.7], rot: 180, w: 0.1, folds: 2, railLen: 1.0, railX: -0.48 },
    { type: 'curtain', pos: [3.415, 5.7], rot: 180, w: 0.06, folds: 2, rail: false },
    // entry strip (ASSUMED, no photo): room door, corridor with wardrobe, bathroom door
    { type: 'door', pos: [3.024, -0.1], rot: 0, wall: 'N', w: 0.72, hinge: 'left', swing: 1, openTo: 88 },   // 0.72 + frames fits the 0.85 entry; 88 degrees: clear of the door wall
    { id: 'wardrobe', type: 'wardrobe', pos: [3.45, 1.35], rot: -90, w: 0.8, depth: 0.5, interior: true },
    // ---------- bathroom (round two, 13 Nov 2026) ----------
    // bath-1, bath-2 and bath-3 refitted jointly with the focal length and the photos' vertical shift free
    // (tools/out/bath2/ds/problem-refs2.mjs, report fit-report.txt; docs/measurements/doble-standard.md "Bathroom
    // cameras"). Round one's fixed lens put bath-1's photographer 0.9 m back in the entry with a long lens; the tub's
    // three long edges, the ceiling lines and a floor-tile joint fix the lens: 59 degrees vertical, taken at the
    // doorway's mouth. Round one's two gauges (basin rim 0.86 and the bathroom 2.05 deep) then contradict each other
    // by 40 %: with the floor under the tub and the WC on the floor, the photos give the shape, and one scale is chosen
    // from four references (WC lid top 0.40-0.44, the switch/socket pitch, the basin's width, its rim height): 0.95 of
    // the rim-0.86 fit, so the rim is 0.82 and the basin 0.68 wide. Their spread (about +-8 %) is the remaining guess.
    // Measured (fit, scaled): tub 0.80 deep with its deck at 0.39 (it was 0.72 x 0.64), the bathroom's ceiling 2.28,
    // a floor-tile joint 0.48 from the fixture wall (tiles ~0.48: only one joint pair is visible, so a bound).
    // The doorway (bath-1 right fifth, bath-3 right edge, bath-2 right edge): the near jamb's face, cream on its
    // bathroom half (x 2.286-2.45) and lined in wenge on its corridor half (2.45-2.598), carries the strike plate 1.0
    // high by the bathroom side (x 2.47), where the leaf's latch meets it. The leaf is HINGED, not sliding: bath-1 sees
    // it open, almost edge-on along the far jamb's side of the bathroom, its round pull ~0.8 m in (the pull's size,
    // ~9 cm as in bath-3, gives the distance) and its stem pointing back at the camera; shut (bath-3) it fills the
    // opening by the bathroom side of the wenge. So: hinged on the far (P1-side) jamb, opening into the bathroom,
    // shown open at 90 degrees as bath-1 has it (bath-3 has it shut). GUESSES: the far jamb (z 1.32), the head (2.05)
    // and its lining, the leaf's plane (bath-3's leaf edge sits ~0.3 further out than the strike: the least sure part).
    // click the leaf to shut or open it
    { id: 'bathDoor', type: 'bathDoor', pos: [2.31, 0.94], rot: 90, w: 0.734, h: 2.037, open: 90, hinge: 'left' },
    // wenge lining on the jambs' corridor half, 12-14 mm proud into the opening (nothing coplanar), and the head
    { type: 'block', pos: [2.336, 0.566], size: [0.112, 2.037, 0.012], mat: 'wenge' },
    { type: 'block', pos: [2.336, 1.314], size: [0.112, 2.037, 0.014], mat: 'wenge' },
    { type: 'block', pos: [2.336, 0.94], y: 2.037, size: [0.112, 0.015, 0.765], mat: 'wenge' },
    // strike plate on the near jamb at the latch, centre 1.0 high (bath-1)
    { type: 'block', pos: [2.35, 0.573], y: 0.968, size: [0.032, 0.065, 0.002], mat: 'chrome' },
    // the bathroom's ceiling at 2.28 (bath-1's ceiling lines; the room's is 2.70): a slab 5 mm into the walls all round
    { type: 'block', pos: [0.948, 0.93], y: 2.28, size: [2.686, 0.05, 1.87], mat: 'ceiling', ceiling: true },
    // tub across the far wall, end against the fixture wall (mixer and shower there), its glass screen on the deck
    { type: 'bathtub', pos: [-0.39, 0.93], rot: 90, len: 1.85, w: 0.797, h: 0.389, fixtures: 'right', mixerOn: 'end' },
    // fixture wall (z = 0), from the fit: flush plate x 0.949, centre 0.98, 0.12 x 0.15; WC lid top 0.41 (rim 0.36);
    // bidet x 1.43 (its tap triangulated from bath-1 + bath-2); rolls x 0.727, upper 0.721; basin x 1.917, rim 0.817,
    // 0.68 wide, 0.49 deep; mirror 0.635 x 0.675 from 1.154; shelf top 1.024, 0.087 deep, x -0.353..+0.328 of the
    // basin, its teal edge 2 cm (bath-2, bath-3); make-up mirror x -0.441, 1.366; hand rail 0.787, x -0.634..-0.381;
    // switch 1.122, z 0.34 on the door wall
    { type: 'toilet', pos: [0.949, 0], rot: 0, flushY: 0.905, plate: [0.12, 0.15], size: 1.0, rim: 0.358, plateMat: 'flushPlate' },
    { type: 'toilet', pos: [1.43, 0], rot: 0, bidet: true, size: 1.0, rim: 0.42 },
    { type: 'rollHolder', pos: [0.727, 0], y: 0.721, rot: 0 },
    { type: 'sink', pos: [1.917, 0], rot: 0, top: 0.817, bw: 0.682, bowlD: 0.14, mirror: [0.635, 0.675], mirrorY: 1.154, mirrorX: -0.017, shelf: [-0.353, 0.328], shelfY: 1.024, shelfD: 0.087, shelfT: 0.02, magnifier: true, magPos: [-0.441, 1.366], towelRail: true, matW: 0.18, towelW: 0.19, handRail: true, handRailY: 0.787, handRailX: [-0.634, -0.381] },   // bowlD 0.14: a thick rim over a shallow underside (bath photos; tools/out/bath2/w4)
    // dryer above its switch and socket on the door wall's bathroom face (bath-3: holder 1.46-1.64, z 0.32-0.34)
    { type: 'hairDryer', pos: [2.286, 0.34], y: 1.602, rot: -90, socket: true },
    // terrace, as on the hotel's real terraces (photos 111 and façade 135):
    // terracotta tiles, dark bronze railing, weathered timber privacy screens
    // at the sides, the white slab of the terrace above overhead
    { type: 'railing', pos: [1.725, 7.2], rot: 0, len: 3.31 },   // ends just clear of the wood screens
    { type: 'woodScreen', pos: [0.03, 6.58], rot: 90, w: 1.36, h: 1.9 },
    { type: 'woodScreen', pos: [3.42, 6.58], rot: -90, w: 1.36, h: 1.9 },
    { type: 'block', pos: [1.725, 6.6], y: 2.72, size: [3.85, 0.18, 1.8], ceiling: true },
  ],

  beds: { ids: ['bedA', 'bedB'], together: [3.18, 4.08], apart: [2.94, 4.28] },

  lights: {
    // reading spots: wall plates at y 1.15, z 2.63 / 4.62 (5 photos, measured ±0.06; were 1.55 at 3.0 / 4.95)
    spots: [{ pos: [0.035, 2.63], y: 1.15, rot: 90 }, { pos: [0.035, 4.62], y: 1.15, rot: 90 }],
    downlights: [[1.725, 3.83], [2.8, 1.0]],   // (the bathroom's would sit above its 2.33 ceiling: its fill below stands in)
    points: [
      // the wall light above the desk (photo desk-1)
      // 21 Nov 2026: distance 3 -> 1.5. A point light casts no shadow, so at night this one shone through the facade
      // wall onto the terrace: a warm glow and a bright glint on the terrace tiles and the left wood screen, in plain
      // sight from the new terrace view. At 1.5 it stops short of the terrace; the desk, the chair and the glow on the
      // wall round the lamp look the same (checked at night from the desk view). The bake ignores the reach.
      { pos: [1.4, 1.33, 5.55], day: 0.15, night: 1.4, distance: 1.5 },
      // warm floor bounce, so the pale oak and the duvet read as in the photos
      { pos: [1.725, 0.4, 3.6], color: '#ffe6c6', day: 2.6, night: 0.15, distance: 6 },
      // the bathroom has no window; a moderate ceiling fill.
      // bake 0.35: the white box inter-reflects ~5× (see doble-superior)
      // 21 Nov 2026: night 2.0 -> 3.6, and the fill over the basin 2.4 -> 4.3. A windowless bathroom with its lights on
      // looks the same by night as by day, but at night the room-wide fill and the sky fall away (they carry much of
      // its day light), so the night bathroom read a murky brown (walls L ~35). Raised by eye until it reads as a lit
      // white bathroom; the bedroom views do not change (checked at night from bed and entrance). The night bake
      // scales with these values, so the baked night bathroom brightens with it at the next bake.
      { pos: [0.94, 2.2, 0.93], color: '#fff1e0', day: 2.2, night: 3.6, distance: 3.2, bake: 0.35 },
      // light3 (14 Nov 2026): the bathroom's ceiling downlight went with the lower ceiling (2.28: a downlight sits at the
      // room's 2.70); this light under the new ceiling, over the basin, stands in for it: the basin's side wall read
      // 13 L darker than bath-3 without it (bath3 61 -> 70)
      { pos: [1.7, 2.2, 0.6], color: '#fff1e0', day: 3.0, night: 4.3, distance: 2.5, bake: 0.35 },   // night 2.4 -> 4.3 (21 Nov 2026, above)
      // a little light under the desk so the orange chair is visible (desk-1)
      { pos: [0.7, 0.85, 5.05], color: '#ffe8c8', day: 1.4, night: 0.2, distance: 2.4 },
      // 21 Nov 2026: the white bathroom's own bounce. bath-1 shows its ceiling as white as its walls (L ~89 over the
      // tub); here it read a dull grey (L ~61), because both bathroom fills above stand at 2.2, high enough for the
      // engine to make them downward ceiling spots, so nothing lit the ceiling but the faint room-wide fill. This
      // low, soft, shadowless light in the middle of the bathroom stands in for the light its white walls, floor and
      // fittings throw back up. Live light only (bake 0: the bake's own bounces already light that ceiling); short
      // reach, so it does not spill through the partitions. Level matched by eye to bath-1 (GUESS)
      { pos: [0.95, 1.45, 0.95], color: '#fff3e6', day: 0.6, night: 1.1, distance: 2.3, bake: 0 },
    ],
    sunFrom: [-1.5, 7.5, 12],
    sunTarget: [1.725, 0, 4.2],
  },

  // terrace view: the panorama faces +z (rotY = PI turns it from the default -z)
  // terrace view: the hotel's own terrace photo (fields and the Pyrenees, made
  // into a panorama by tools/make_view.py), with the town and castle views
  // as illustrations
  backdrop: {
    center: [1.725, 5.9], radius: 38, bottom: -12, height: 30, rotY: Math.PI,
    options: ['emporda', 'castell'],   // the two views these rooms have
    // shown as a photo print floating outside the balcony, arrows to switch
    // photos float outside the balcony on plain white: height (m), centre y
    picture: { distance: 9, height: 5.6, y: 2.0 },
    pictures: [
      { id: 'emporda', src: 'assets/views/emporda.jpg',
        credit: { es: 'Foto: Hotel Empordà', ca: 'Foto: Hotel Empordà', en: 'Photo: Hotel Empordà' } },
      { id: 'castell', src: 'assets/views/castell.jpg',
        credit: { es: 'Foto: MolinencVolador · CC BY-SA 3.0 · Wikimedia Commons', ca: 'Foto: MolinencVolador · CC BY-SA 3.0 · Wikimedia Commons', en: 'Photo: MolinencVolador · CC BY-SA 3.0 · Wikimedia Commons' } },
    ],
  },

  // entrance, bed and desk stand where entrance-1, bed-1 and desk-1 were taken (the plain pos/look/fov
  // refits of the measured cameras, assets/photos/doble-standard/cameras.json `plainView`, 1-2 px)
  views: {
    overview: { mode: 'dollhouse', pos: [-3.3, 10.2, 8.1], target: [1.725, 0.2, 3.3] },
    entrance: { pos: [2.98, 1.02, 5.34], look: [1.16, 0.76, 3.65], fov: 51 }, // entrance-1
    bed: { pos: [3.33, 1.11, 1.92], look: [1.21, 0.96, 3.25], fov: 31.3 }, // bed-1 (= bed-4)
    bedView: { pos: [0.85, 1.25, 3.75], look: [3.45, 1.02, 4.0], fov: 38 }, // sitting on the bed, framed like tv-1 (hand-set: tv-1 has no measured camera)
    desk: { pos: [2.98, 1.05, 2.03], look: [1.41, 1.08, 3.97], fov: 41.3 }, // desk-1
    // the entry is 0.8 m wide: seen along it, not face-on (it was a close-up of the doors).
    // 21 Nov 2026: only the safe hotspot leads here, and it opens the wardrobe; seen along the entry, the two open
    // doors (0.4 m each, swung out into the 0.56 m between the wardrobe and the bathroom wall) filled the frame edge-on
    // and hid the safe. Now from against the bathroom wall, square to the wardrobe between its open doors: the safe on
    // its low shelf in the middle, the doors either side; shut, the two doors and their handles. ASSUMED (no photo).
    wardrobe: { pos: [2.45, 1.45, 1.35], look: [3.45, 0.95, 1.35], fov: 72 },
    // bath-1's camera (round two: bath-1..3 refitted with the lens free, tools/out/bath2/ds, plain refit 3.7 px): at the
    // bathroom doorway's mouth in the entry, 59 degrees (bath-2's plain refit is 6.5 px: that photo has a 115 px vertical shift)
    bath: { pos: [2.686, 0.976, 1.297], look: [1.013, 0.921, -0.388], fov: 58.7 },
    // comparison only (not in viewOrder): bath-2 and bath-3's fitted cameras, so tools/compare.mjs shoots each photo
    bath2: { pos: [2.576, 0.887, 1.012], look: [0.64, 0.647, -0.343], fov: 42.4 },
    bath3: { pos: [1.393, 1.219, 0.851], look: [2.75, 1.221, -1.099], fov: 79.6 },
    // just outside the door, facing the view photo
    // from the railing, back at the door and the room (nothing is shown outside, so looking out was a blank).
    // 21 Nov 2026: it stood at x 1.9 looking square at the door: two fifths of the frame were the blank outside of the
    // facade wall and two fifths the right-hand wood screen 1.5 m away, filling the frame like a fence, with no tile or
    // railing in sight. Now from the terrace's right-hand corner by the railing, looking across the tiles at the door:
    // the tiles and the far screen on the left, and through the glass door the room (beds and panelling, the TV, the
    // wardrobe) in the middle, so it still looks back into the room (at night the room's lamps glow through the door).
    // The look point is on the wall 0.4 m left of the door, so a phone (narrow, centred on it) still gets the door and the beds;
    // aimed further left, a phone saw only the blank outside wall. No photo (ASSUMED view).
    terrace: { pos: [3.2, 1.55, 7.05], look: [2.1, 0.78, 5.6], fov: 66 },
  },
  viewOrder: ['overview', 'entrance', 'bed', 'bedView', 'desk', 'bath', 'terrace'],

  // clean surface patches (fractions of the photo) for the compare report; keyed by photo name for the
  // photos with a measured camera (compare.mjs shoots those from the measured camera), by view otherwise
  compare: {
    'entrance-1': [
      { name: 'wall', rect: [0.2, 0.05, 0.55, 0.3] },
      { name: 'wainscot', rect: [0.75, 0.48, 0.94, 0.6] },
      { name: 'cushion', rect: [0.28, 0.52, 0.36, 0.575] },
      { name: 'runner', rect: [0.35, 0.72, 0.5, 0.85] },
      { name: 'floor', rect: [0.75, 0.87, 0.98, 0.98] },
    ],
    'bed-1': [
      { name: 'wall', rect: [0.2, 0.05, 0.8, 0.3] },
      { name: 'wainscot', rect: [0.85, 0.55, 0.96, 0.66] },
      { name: 'cushion', rect: [0.54, 0.6, 0.75, 0.72] },
      { name: 'duvet', rect: [0.31, 0.8, 0.6, 0.86] },
      { name: 'runner', rect: [0.05, 0.85, 0.4, 0.97] },
    ],
    'bed-4': [
      { name: 'wall', rect: [0.2, 0.05, 0.8, 0.3] },
      { name: 'wainscot', rect: [0.85, 0.55, 0.96, 0.66] },
      { name: 'cushion', rect: [0.54, 0.6, 0.75, 0.72] },
      { name: 'duvet', rect: [0.31, 0.8, 0.6, 0.86] },
      { name: 'runner', rect: [0.05, 0.85, 0.4, 0.97] },
    ],
    'bed-2': [
      { name: 'wall', rect: [0.1, 0.05, 0.6, 0.3] },
      { name: 'wainscot', rect: [0.67, 0.64, 0.96, 0.78] },
      { name: 'cushion', rect: [0.25, 0.65, 0.38, 0.77] },
      { name: 'duvet', rect: [0.12, 0.84, 0.35, 0.95] },
    ],
    'bed-3': [
      { name: 'wall', rect: [0.1, 0.05, 0.9, 0.3] },
      { name: 'wainscot', rect: [0.92, 0.55, 0.99, 0.68] },
      { name: 'cushion', rect: [0.33, 0.58, 0.48, 0.71] },
      { name: 'duvet', rect: [0.19, 0.87, 0.5, 0.95] },
    ],
    // desk-1: chair is pulled out in the photo but pushed in here (geometry settled from the other
    // five photos), and the cushion box lands on the duvet in 3D — both unalignable, removed.
    'desk-1': [
      { name: 'wall', rect: [0.55, 0.05, 0.9, 0.35] },
      { name: 'wainscot', rect: [0.03, 0.66, 0.09, 0.8] },
      { name: 'duvet', rect: [0.7, 0.88, 0.95, 0.98] },
    ],
    'desk-2': [
      { name: 'wall', rect: [0.2, 0.05, 0.7, 0.35] },
      { name: 'wainscot', rect: [0.16, 0.56, 0.28, 0.66] },
      { name: 'desk', rect: [0.25, 0.78, 0.38, 0.88] },
      { name: 'cushion', rect: [0.54, 0.5, 0.74, 0.66] },
      { name: 'duvet', rect: [0.54, 0.72, 0.75, 0.79] },
    ],
    bedView: [
      { name: 'maple', rect: [0.1, 0.1, 0.4, 0.3] },
      { name: 'wall', rect: [0.6, 0.1, 0.75, 0.35] },
      { name: 'desk', rect: [0.1, 0.7, 0.3, 0.74] },
      { name: 'minibar', rect: [0.05, 0.8, 0.2, 0.95] },
    ],
    // bathroom: each photo is shot from its own fitted camera (views bath, bath2, bath3; tools/out/bathcams), so each
    // box holds the same object in the photo and the 3D
    bath: [
      { name: 'wall', rect: [0.43, 0.17, 0.49, 0.38] },
      { name: 'mirror', rect: [0.55, 0.05, 0.66, 0.35] },
      { name: 'shelf', rect: [0.53, 0.45, 0.67, 0.47] },
      { name: 'basin', rect: [0.5, 0.6, 0.65, 0.68] },
      { name: 'tap', rect: [0.627, 0.53, 0.65, 0.58] },
      { name: 'flush', rect: [0.396, 0.442, 0.42, 0.513] },
      { name: 'wc', rect: [0.28, 0.79, 0.34, 0.88] },
      { name: 'bidet', rect: [0.36, 0.82, 0.46, 0.94] },
      { name: 'tub', rect: [0.08, 0.8, 0.3, 0.88] },
      { name: 'floor', rect: [0.08, 0.93, 0.23, 0.99] },
      { name: 'towel-hand', rect: [0.455, 0.565, 0.5, 0.63] },
      { name: 'towel-mat', rect: [0.495, 0.72, 0.555, 0.84] },
      { name: 'towel-bath', rect: [0.62, 0.77, 0.67, 0.95] },
    ],
    bath2: [
      { name: 'wall', rect: [0.37, 0.06, 0.43, 0.23] },
      { name: 'mirror', rect: [0.67, 0.0, 0.84, 0.1] },
      { name: 'shelf', rect: [0.62, 0.22, 0.84, 0.26] },
      { name: 'basin', rect: [0.52, 0.5, 0.82, 0.62] },
      { name: 'tap', rect: [0.8, 0.36, 0.84, 0.45] },
      { name: 'flush', rect: [0.44, 0.25, 0.47, 0.36] },
      { name: 'wc', rect: [0.23, 0.77, 0.3, 0.9] },
      { name: 'bidet', rect: [0.33, 0.83, 0.52, 0.97] },
      { name: 'tub', rect: [0.0, 0.7, 0.2, 0.85] },
      { name: 'floor', rect: [0.0, 0.93, 0.17, 0.99] },
      { name: 'towel-hand', rect: [0.51, 0.44, 0.57, 0.54] },
      { name: 'towel-mat', rect: [0.56, 0.71, 0.65, 0.93] },
      { name: 'towel-bath', rect: [0.78, 0.8, 0.84, 0.98] },
    ],
    bath3: [
      { name: 'wall', rect: [0.08, 0.12, 0.3, 0.28] },
      { name: 'mirror', rect: [0.35, 0.2, 0.56, 0.53] },
      { name: 'magnifier', rect: [0.24, 0.32, 0.32, 0.43] },
      { name: 'shelf', rect: [0.35, 0.62, 0.58, 0.68] },
      { name: 'basin', rect: [0.37, 0.8, 0.66, 0.93] },
      { name: 'tap', rect: [0.475, 0.705, 0.525, 0.77] },
      { name: 'dryer', rect: [0.66, 0.24, 0.71, 0.35] },
      { name: 'sideWall', rect: [0.73, 0.12, 0.77, 0.57] },
      { name: 'door', rect: [0.89, 0.12, 0.99, 0.57] },
      { name: 'towel-hand', rect: [0.16, 0.88, 0.29, 0.99] },
    ],
  },

  // the hotel's own photographs, grouped by the viewpoint they were taken from
  photoDir: 'assets/photos/doble-standard/',
  photos: {
    entrance: ['entrance-1.jpg'],
    bed: ['bed-1.jpg', 'bed-2.jpg', 'bed-3.jpg', 'bed-4.jpg'],
    bedView: ['tv-1.jpg'],
    desk: ['desk-1.jpg', 'desk-2.jpg'],
    bath: ['bath-1.jpg', 'bath-2.jpg', 'bath-3.jpg'],
    // the comparison's own views (not offered to visitors): one photo each, shot from its fitted camera
    bath2: ['bath-2.jpg'],
    bath3: ['bath-3.jpg'],
  },

  hotspots: [
    { id: 'beds', pos: [1.1, 0.8, 3.7], view: 'bed', action: 'beds' },
    { id: 'reading', pos: [0.12, 1.18, 2.63], view: 'bed', action: 'lights' },
    { id: 'wakeup', pos: [0.24, 0.62, 2.24], view: 'bed' },
    { id: 'tv', pos: [3.2, 1.3, 3.5], view: 'bedView', action: 'tv' },
    { id: 'radio', pos: [3.15, 0.95, 3.98], view: 'bedView', action: 'tv' },
    { id: 'minibar', pos: [2.95, 0.3, 3.15], view: 'bedView' },
    { id: 'ac', pos: [2.94, 2.33, 5.45], view: 'desk' },
    { id: 'desk', pos: [1.43, 0.95, 5.45], view: 'desk' },
    { id: 'safe', pos: [2.91, 1.2, 1.35], view: 'wardrobe', action: 'wardrobe' },
    { id: 'bath', pos: [0.0, 0.55, 1.0], view: 'bath' },
    { id: 'dryer', pos: [2.16, 1.6, 0.34], view: 'bath' },
    { id: 'toiletries', pos: [1.92, 1.1, 0.08], view: 'bath' },
    { id: 'terrace', pos: [2.94, 1.3, 6.4], view: 'terrace', action: 'view' },
  ],

  text: {
    es: {
      name: 'Doble Standard',
      facts: '18 m² · Máx. 2 personas',
      // 'entrance' keeps its id but not its name: its photo (entrance-1) was taken from the corner by the terrace door,
      // looking back into the room, not from the corridor door (Suite round, 13 Nov 2026). "Entrada" misled the owner.
      views: { overview: 'Vista general', entrance: 'Desde la ventana', bed: 'Dormitorio', bedView: 'Desde la cama', desk: 'Escritorio', bath: 'Baño', terrace: 'Terraza' },
      hotspots: {
        beds: ['Camas juntas o separadas', 'Dos camas individuales que se unen o se separan según prefieras. Pruébalo con el botón.'],
        reading: ['Focos de lectura', 'Un foco orientable a cada lado de la cama.'],
        tv: ['Televisión vía satélite', 'Pantalla plana con canales vía satélite y radio.'],
        minibar: ['Minibar', 'Bebidas frías siempre a mano.'],
        ac: ['Aire acondicionado', 'Climatización regulable desde la habitación.'],
        desk: ['Escritorio y WiFi gratuito', 'Zona de trabajo integrada en el revestimiento de madera, con WiFi gratuito.'],
        safe: ['Caja fuerte', 'Dentro del armario, para guardar tus objetos de valor. Ábrelo para verla.'],
        radio: ['Radio', 'Emisoras de radio en la televisión de la habitación.'],
        wakeup: ['Servicio de despertador', 'Pide en recepción que te despierten a la hora que quieras.'],
        bath: ['Baño de Corian con hidromasaje', 'Bañera de hidromasaje con mampara de cristal.'],
        dryer: ['Secador de pelo', 'Siempre listo junto al espejo.'],
        toiletries: ['Artículos de tocador', 'Amenities de cortesía en cada estancia.'],
        terrace: ['Terraza', 'Según la habitación, vistas al Empordà y el Pirineo o al Castell de Sant Ferran.'],
      },
    },
    ca: {
      name: 'Doble Standard',
      facts: '18 m² · Màx. 2 persones',
      views: { overview: 'Vista general', entrance: 'Des de la finestra', bed: 'Dormitori', bedView: 'Des del llit', desk: 'Escriptori', bath: 'Bany', terrace: 'Terrassa' },
      hotspots: {
        beds: ['Llits junts o separats', 'Dos llits individuals que s’uneixen o se separen com prefereixis. Prova-ho amb el botó.'],
        reading: ['Focus de lectura', 'Un focus orientable a cada costat del llit.'],
        tv: ['Televisió via satèl·lit', 'Pantalla plana amb canals via satèl·lit i ràdio.'],
        minibar: ['Minibar', 'Begudes fresques sempre a mà.'],
        ac: ['Aire condicionat', 'Climatització regulable des de l’habitació.'],
        desk: ['Escriptori i WiFi gratuït', 'Zona de treball integrada al revestiment de fusta, amb WiFi gratuït.'],
        safe: ['Caixa forta', 'Dins l’armari, per guardar els teus objectes de valor. Obre’l per veure-la.'],
        radio: ['Ràdio', 'Emissores de ràdio a la televisió de l’habitació.'],
        wakeup: ['Servei de despertador', 'Demana a recepció que et despertin a l’hora que vulguis.'],
        bath: ['Bany de Corian amb hidromassatge', 'Banyera d’hidromassatge amb mampara de vidre.'],
        dryer: ['Assecador de cabell', 'Sempre a punt al costat del mirall.'],
        toiletries: ['Articles de bany', 'Amenities de cortesia a cada estada.'],
        terrace: ['Terrassa', 'Segons l’habitació, vistes a l’Empordà i el Pirineu o al Castell de Sant Ferran.'],
      },
    },
    en: {
      name: 'Doble Standard',
      facts: '18 m² · Up to 2 guests',
      views: { overview: 'Overview', entrance: 'From the window', bed: 'Bedroom', bedView: 'From the bed', desk: 'Desk', bath: 'Bathroom', terrace: 'Terrace' },
      hotspots: {
        beds: ['Twin or double', 'Two single beds, set together or apart as you prefer. Try it with the button.'],
        reading: ['Reading lights', 'An adjustable spotlight on each side of the bed.'],
        tv: ['Satellite TV', 'Flat screen with satellite channels and radio.'],
        minibar: ['Minibar', 'Cold drinks always at hand.'],
        ac: ['Air conditioning', 'Climate control adjustable from the room.'],
        desk: ['Desk & free WiFi', 'Work space built into the wood panelling, with free WiFi.'],
        safe: ['Safe', 'Inside the wardrobe, for your valuables. Open it to see.'],
        radio: ['Radio', 'Radio stations on the room’s TV.'],
        wakeup: ['Wake-up service', 'Ask reception to wake you at any time you like.'],
        bath: ['Corian bathroom with jacuzzi tub', 'Hydromassage bathtub with glass screen.'],
        dryer: ['Hair dryer', 'Always ready next to the mirror.'],
        toiletries: ['Toiletries', 'Complimentary amenities for every stay.'],
        terrace: ['Terrace', 'Depending on the room, views over the Empordà to the Pyrenees or of Sant Ferran Castle.'],
      },
    },
  },
};
