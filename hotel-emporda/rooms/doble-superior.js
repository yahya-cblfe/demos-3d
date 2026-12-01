// Room definition: Doble Superior ("habitació doble vistes Empordà").
// Units: metres. x = across the room (3.1 = headboard wall), z = depth
// (0 = terrace facade, 5.8 = corridor door), y = up.
//
// From the hotel's page and photos: 18 m², max. 2 guests, rear of the hotel
// facing the Alt Empordà plain, twin beds together or apart, Corian bathroom
// with hydromassage tub. Same finishes as the standard: walnut-tone wainscot
// with ledge, wall-hung sapele nightstands, two reading spots, desk with
// orange chair on the side wall, maple TV wall with minibar and cube stool,
// radiator with wood shelf. Photo 108 shows the desk to the RIGHT of the bed,
// so this plan is the mirror image of the standard room. Terrace (photo 111):
// terracotta tiles, dark iron railing with vertical bars, weathered timber
// privacy screens, concrete eave above. Bathroom (photo 104): amber glass
// shelf, toilet beside the pedestal sink on the mirror wall, tub on the left,
// frosted green glass door.
//
// MEASURED (docs/measurements/doble-superior.md, round 2 joint fit of bed-1..4;
// cameras in assets/photos/doble-superior/cameras.json). GAUGE kept fixed: headboard
// wall x = 3.1 and facade z = 0. SCALE transferred from the triple's wainscot cap.
//   - wainscot cap top 0.77 m (transferred scale, low confidence by analogy; was 1.00).
//   - reading lamps: wall plates y 1.07 (±0.12), z 0.61 (±0.25) / 2.60 (±1.0); spacing
//     1.995 m = the standard's two 0.90 beds between two nightstands. Were y 1.55, z 1.0/2.4.
//   - four fitted cameras (rms 0.5/2.1/2.8/0.9 px). Their distance from the headboard wall
//     is the weak direction (±0.6 m along the view): beds/cushions may project 0.2-0.5 m off.
// ASSUMED (NOT measured here; to confirm on site):
//   - room width/depth/height 3.1 × 5.8 × 2.7 (height raised 2.6→2.7 to match the sibling
//     rooms and the ceiling-free bed photos; no photo pins it).
//   - bed centres z 1.16/2.05 DERIVED from the lamp spacing (flank by ~0.1 m, as the standard);
//     bed size 0.90 × 1.95 (builder default). Nightstands z 0.37/3.0 (photo estimate).
//   - P1 bed/bath partition z 3.8: NOT determined by the fit (3.56 ± 1.4 m); kept at config.
//   - desk/chair on P1 (desk centre x 2.45, chair x 2.4, from the bed-2 photo, ±0.2 m),
//     radiator on the TV wall: tv-1 (shared, room uncertain) puts it by the facade window, but that corner
//     blocks the terrace door's left leaf, so it is ASSUMED on the free TV-wall stretch between TV unit and
//     wardrobe (z 2.6). Terrace table/chairs removed (owner); railing, screens, eave kept.
//   - terrace door opening x 0.7..2.3 widened so the fitted bed-2 camera (x 0.81, z -0.18,
//     standing in the doorway) looks through it; exact width/position ASSUMED.
//   - exact floor plan and bathroom layout, no bidet, wardrobe position, AC unit, terrace
//     depth and furniture, door positions, bathroom floor (kept teal like the standard).
// TO CONFIRM WITH THE HOTEL: every dimension above; which facade the room is on (the photos
//   suggest the east wing, not the south facade the building config uses); which room tv-1
//   shows (it is pixel-identical to the Doble Standard's tv-1).
// LOOK: the live view uses the neutral curve, warm white walls and no lamp glow by day to
// match the photos' ~210 sRGB walls; Realista keeps AgX + bake. Bedding: rumpled cloth-sim
// duvet, upright pillows, turned-down sheet, thick runner.
import { pbr, std } from '../src/materials.js';
import * as THREE from 'three';

export default {
  id: 'doble-superior',
  booking: 'https://reservations.hotelemporda.com/hotelemporda.com/es/availability?1=1&il_like=sup',
  size: { w: 3.1, d: 5.8, h: 2.7 },
  extWall: 0.2,
  intWall: 0.1,
  slab: [-0.2, -1.55, 3.3, 6.0],
  builders: 'builders-triple.js',

  materials: {
    // linen, cushion, throw, sapele, sapeleH, wainscot, maple, mapleH, chair, floor and blackSatin are not defined here:
    // they are the shared ones in src/builders.js, the same in every room whose photos show the same thing
    // smooth painted white: the plaster colour map is a grey cracked scan,
    // so only the normal and roughness are used (photos bed-1, bed-4). The photo
    // wall is smooth matte paint, so the normal is kept very low (0.025): at 0.06
    // the cracked scan read as a busy stipple under the bright baked light.
    wall: () => pbr('PaintedPlaster017', { size: 4, color: '#ecebe7', maps: ['normal', 'rough'], roughness: 0.95, normalScale: 0.025 }),
    // dark brown wrought-iron railing and terracotta tiles of photo 111
    // terrace: the shared terracotta tiles, railing and weathered screens, the same as the Doble Standard's (owner, 13 Nov 2026;
    // this room's own brighter tiles and polished railing are gone)
    // the flush plate's light satin steel (bath-1: L 76 b 10; the shared 'alu' read dark grey)
    flushPlate: () => std('#d6cfc4', 0.45, { metalness: 0.3 }),
    // amber glass shelf over the sink (photo 104); only the sink uses tealGlass
    tealGlass: () => new THREE.MeshPhysicalMaterial({ color: '#f2b13c', transparent: true, opacity: 0.8, roughness: 0.08, clearcoat: 1 }),
    // near-neutral satin glass (21 Nov 2026: '#cfe6d8' read mint green, as the owner noticed on the Suite's door)
    frosted: () => new THREE.MeshPhysicalMaterial({ color: '#dfe2dc', transparent: true, opacity: 0.78, roughness: 0.45, metalness: 0 }),
    eave: () => std('#ece6dc', 0.9),
    // cork lids on the tumblers (superior bath-1)
    cork: () => std('#c49a62', 0.78),
    // warm cream towels of bath-1 (the shared white read cool under the fill)
    towel: () => pbr('Fabric019', { size: 0.15, color: '#f5e7d2', roughness: 1, normalScale: 1.1 }),
    // the bath's warm light creams the ceramics in bath-1
    ceramic: () => std('#ece0cc', 0.08, { envMapIntensity: 1.2 }),
    // bathroom floor: the Doble Standard's teal tiles, the same material (owner, 13 Nov 2026: that floor is the
    // standard). Was the shared builder's plain teal scan (no tint, a stronger sheen), which read brighter and greener.
    bathFloor: () => pbr('Tiles107', { size: 2.4, colorFile: 'color-teal.jpg', color: '#5f8a83', roughness: 0.55, normalScale: 0.7, envMapIntensity: 0.3 }),

    // warm cream bathroom walls (bath-1): the photo wall is a mild cream (b~7), not
    // yellow, and smooth (panel seams, not plaster stipple) so the normal is low.
    bathWall: () => pbr('PaintedPlaster017', { size: 2, color: '#f0e6d8', maps: ['normal', 'rough'], roughness: 0.55, normalScale: 0.08 }),
    // white sheer curtains gathered at the terrace door (no compared photo shows
    // them; tuned by eye against the model): bright white with a soft sheer sheen
    curtain: () => pbr('Fabric019', { size: 0.3, color: '#f4efe4', roughness: 1, normalScale: 0.4, sheen: 0.6, sheenColor: '#ffffff', sheenRoughness: 0.7 }),
    // yellow timber shelf with three tumblers and two small green bottles (bath-1)
    shelfWood: () => pbr('Wood095', { size: 0.6, maps: ['normal', 'rough'], color: '#f0c060', roughness: 0.45, normalScale: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    tumblerGlass: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, clearcoat: 1 }),

  },

  // more fill than the global grade while the room is lit live (the photos are bright white)
  light: {
    // exp 1.08: the neutral curve at 1.45 clipped the white walls to ~238 sRGB;
    // the hotel's bed-1 walls measure ~206-210 (round 3 sampling)
    // light3 (14 Nov 2026), with the shared linen and wood: less open fill (hemi 1.1 -> 0.8) and more light from the
    // terrace side (sky 1.8 -> 2.2), the ceiling downlight over the beds dimmed by day (0.9 -> 0.3), the floor bounce
    // halved: the walls and the duvet read 8-16 L lighter than bed-1/3/4 (the photos' walls L 81-84, duvet L 77)
    day: { hemi: 0.8, sun: 4.0, sky: 2.2, env: 0.8, spot: 1.2, down: 0.3, glow: 1.2, exp: 1.18, hemiSky: '#e6e3dc', skyTint: '#eae7e0' },
  },
  // live view matched to the photos (neutral curve, warm white walls, no lamp glow by day).
  // Realista keeps the SAME neutral curve (round 2): AgX desaturated the warm surfaces
  // (maple dE 4 live -> 21 baked, orange chair db -5.6 -> -15). The bake is balanced for
  // neutral light; realistaExposure is the baked-mode exposure (engine.js applyLight).
  // realistaExposure 0.57 -> 0.52 (light3, 14 Nov 2026, with that day's bake): bed-1/3/4 read 6-8 L lighter than their
  // photos; bed-2's photo is exposed brighter (its wall L 95 against 81-84) and loses 2 (76 -> 74)
  // realistaNightGain 0.6 -> 1.05 with the night lamps of doble-superior.bake.json dimmed (bathroom 0.44, ceiling over the
  // beds 0.4): the baked night against the live one (?bake=off) within 2.5 L per view, bedView +8 (the bake lights the
  // TV wall's upper half that the live lamps leave dark); the bake lights the walls, the live spots the pillows
  look: { tone: 'neutral', realistaTone: 'neutral', realistaExposure: 0.52, realistaAmbient: 0.9, realistaAmbientAO: 1, realistaNightGain: 1.05, glare: 0.4, glareDay: 0.1, halo: 0.45, haloDay: 0.35, haloDrop: 0.2, haloDist: 0.7 },
  // the bake normalises to its brightest texel; the photos are high-key, so the
  // baked room needs this gain to sit at the same brightness (see REALISM_REPORT).
  // Tuned with the comparison tool for the 4096 bake of rooms/doble-superior.bake.json: the walls must reach the photos' L 84-95.
// baked light is this room's default look (owner, 13 Nov 2026: it reads as a real room); ?bake=off shows live lights
  useBake: true,
  bakeGain: 3.8,
  // 4096 atlas at ~150 texels/m (was 2048 @ ~77): twice the linear density so the
  // sun's soft shadow edges through the terrace door are not blocky. The engine
  // reads this in generateLightmapUVs; tools/bake.sh reads the size back from the
  // export's info.json so the Blender atlas matches the UV layout exactly.
  bakeAtlas: { size: 4096, density: 150 },

  walls: [
    // terrace door opening widened to x 0.7..2.3 so the fitted bed-2 camera (x 0.81, z -0.18,
    // standing in the doorway) looks through it, not into the jamb (was x 0.85..2.25; ASSUMED width)
    { id: 'S', a: [3.1, 0], b: [0, 0], out: [0, -1], openings: [{ from: 0.8, to: 2.4, bottom: 0, top: 2.2 }] },
    { id: 'W', a: [0, 0], b: [0, 5.8], out: [-1, 0] },
    { id: 'N', a: [0, 5.8], b: [1.5, 5.8], out: [0, 1], openings: [{ from: 0.3, to: 1.2, bottom: 0, top: 2.1 }] },
    { id: 'Nb', a: [1.5, 5.8], b: [3.1, 5.8], out: [0, 1], mat: 'bathWall' },
    { id: 'E', a: [3.1, 3.8], b: [3.1, 0], out: [1, 0] },
    { id: 'Eb', a: [3.1, 5.8], b: [3.1, 3.8], out: [1, 0], mat: 'bathWall' },
    { id: 'P1', a: [3.1, 3.8], b: [1.45, 3.8] },
    { id: 'P2', a: [1.5, 3.75], b: [1.5, 5.8], openings: [{ from: 0.85, to: 1.6, bottom: 0, top: 2.1 }] },
  ],

  floors: [
    { rect: [0, 0, 3.1, 3.8], mat: 'floor' },
    { rect: [0, 3.8, 1.5, 5.8], mat: 'floor' },
    { rect: [1.5, 3.8, 3.1, 5.8], mat: 'bathFloor' },
    { rect: [0, -1.55, 3.1, -0.2], mat: 'terraceFloor' },
    { rect: [0.7, -0.2, 2.3, 0], mat: 'slab' },
  ],
  ceilings: [[0, 0, 3.1, 3.8], [0, 3.8, 3.1, 5.8]],

  walkable: [
    { rect: [0.25, 0.25, 2.85, 3.55], look: [2.5, 1.0, 1.7] },
    { rect: [0.7, 3.6, 1.25, 5.55], look: [2.1, 1.0, 1.2] },
    { rect: [1.7, 4.65, 2.3, 5.6], look: [3.0, 0.8, 5.2] },
    { rect: [0.3, -1.3, 2.8, -0.35], look: [1.55, 0.7, -12] },
  ],

  furniture: [
    // wainscot cap top 0.77 m on every run: the transferred scale of the fitted bed cameras
    // (triple cap 0.773; docs/measurements/doble-superior.md round 2, "Change these first" #2).
    // Was the builder default 1.00 (~0.23 too high). Low confidence by analogy; confirm on site.
    { type: 'wainscot', pos: [3.1, 1.9], rot: -90, len: 3.8, h: 0.77, butt: [true, true] },
    { type: 'wainscot', pos: [2.3, 3.75], rot: 180, len: 1.6, h: 0.77, butt: [true, false] },
    // 21 Nov 2026: facade run x 2.25-3.1 -> 2.3-3.1: it was cut for the old door opening (to x 2.25); since the opening
    // was widened to 2.3 its free end stood 5 cm into the doorway, in front of the door's jamb.
    { type: 'wainscot', pos: [2.7, 0], rot: 0, len: 0.8, h: 0.77, butt: [false, true] },
    // twin beds together: the reading lamps (z 0.61 / 2.60, measured) flank the pair by ~0.1 m,
    // as in the standard (1.99 m spacing = two 0.90 beds). Bed centres DERIVED from that, ASSUMED.
    // 21 Nov 2026: the head made up as this room's photos show it. bed-1..bed-4: on each bed a white pillow propped
    // upright against the wainscot with a second one in front, and two small grey cushions (about 0.45 wide, the back
    // one higher). The plain head (one flat pillow, two 0.6 m cushions) hid the white pillows behind two big dark
    // squares and read as four black holes from the dollhouse. The bed, its linen and cushion cloth are unchanged
    // (the shared ones): `head` is the bed builder's option for a room whose photos dress it differently; the values
    // are the Triple's (its room-1 and beds-1 show the same dressing). Bake stale until re-baked.
    { id: 'bedA', type: 'bed', pos: [3.06, 1.155], rot: -90, seed: 3, rumple: false, head: { propped: true, xs: [0.06, 0.09], cushionZ: [0.64, 0.8], cushionLean: [0.35, 0.4] } },   // the Doble Standard's bed: bed-1 and bed-3 show the same one
    { id: 'bedB', type: 'bed', pos: [3.06, 2.055], rot: -90, seed: 5, rumple: false, head: { propped: true, xs: [0.06, 0.09], cushionZ: [0.64, 0.8], cushionLean: [0.35, 0.4] } },   // 0.90 apart: at 0.89 the two mattresses overlapped by 1 cm
    { type: 'nightstand', pos: [3.06, 0.37], rot: -90 },
    { type: 'nightstand', pos: [3.06, 3.0], rot: -90 },
    { type: 'bench', pos: [3.06, 3.55], rot: -90, len: 0.45, y: -0.004 },   // 4 mm under the desk top it meets: flush, the two tops flickered in a dark patch
    { type: 'desk', pos: [2.45, 3.715], rot: 180, len: 1.0 },
    { type: 'chair', pos: [2.22, 3.3], rot: 0 },   // 0.18 along the desk, away from the bed: the nightstand's drawer opened into it
    { id: 'tv', type: 'tvUnit', pos: [0, 1.6], rot: 90 },
    // radiator: white columns under a wood shelf. 21 Nov 2026: back where tv-1 shows it, on the TV wall just right
    // of the maple panel, between it and the facade (the Doble Standard, this room's mirror image, has it there too:
    // 0.85 m from its facade). It had been moved to z 2.6, left of the TV unit, because "the terrace door's left leaf
    // swings there": it does not. That leaf hinges at x 0.7 and swings into the room to x 0.97 at most, the gathered
    // curtain hangs at x 0.36-0.68, and this radiator with its shelf stays within x 0-0.16, z 0.21-0.83 (the panel
    // starts at z 0.9). The bedView, framed like tv-1, now has the radiator right of the TV as the photo does.
    // Position along the wall from tv-1's proportions (shelf from about 6 cm off the panel): GUESS, +-0.1 m.
    { type: 'radiator', pos: [0, 0.52], rot: 90, w: 0.5 },
    // clickable two-leaf glazed terrace door (the shared terraceDoor had no click). openTo ~70 deg so the
    // leaves clear the bed foot (z 0.71) and the gathered curtains.
    { type: 'frenchDoor', pos: [1.5, -0.1], rot: 0, w: 1.6, h: 2.2, openTo: 1.22, wall: 'S' },
    // 21 Nov 2026: `wall: 'S'`, so it goes with the facade wall in the dollhouse. Without it the unit stayed at 2.42 m
    // with nothing behind it and floated in mid air beside the TV desk in the overview.
    { type: 'acUnit', pos: [1.5, 0], y: 2.42, rot: 0, wall: 'S' },
    // sheer curtain gathered beside the terrace door (no photo shows a curtain: ASSUMED), hung 8.5 cm off the facade
    // wall (was 5). It carries the rail and draws across the whole door on a click.
    // 21 Nov 2026: the second curtain, gathered right of the door (x 2.29-2.59), is removed: bed-1, square to the
    // headboard, shows the facade wall from about x 2.33 to the corner as plain white wall over the wainscot, where
    // the 3D showed that curtain down the left edge of the bed view; bed-4 shows the same stretch plain too.
    // Its rail now ends at x 2.28, just short of the door's right jamb (was 2.575, over the facade wainscot): alone on the
    // rail it draws across all of it, and drawn to 2.575 its folds went through the wainscot's cap (tools/interact-check.js).
    { type: 'curtain', pos: [0.52, 0.085], rot: 0, w: 0.32, h: 2.15, folds: 10, depth: 0.08, railLen: 1.92, railX: 0.8, wall: 'S' },
    // sockets on the walnut panel above each nightstand (photos bed-1, bed-6)
    // 21 Nov 2026: centre y 0.82 -> 0.65. 0.82 was on the panel when the wainscot was 1.0 m high; since the cap came
    // down to 0.77 the plates hung on the white wall above it, 3 cm off the plaster. bed-1 puts each plate on the wood,
    // its top about 8 cm under the cap's top and its bottom about 16 cm under (cap to nightstand top 107 px, plate
    // 537-567 px against the cap's 508), the same in bed-5/6. Their z (over each nightstand's middle) is unchanged.
    { type: 'socketPlate', pos: [3.072, 0.37], y: 0.65, rot: -90, modules: ['socket', 'socket', 'switch'] },
    { type: 'socketPlate', pos: [3.072, 3.0], y: 0.65, rot: -90, modules: ['switch', 'socket', 'socket'] },
    { type: 'door', pos: [0.75, 5.9], rot: 180, wall: 'N' },
    // frosted glass sliding bathroom door, parked open on the bedroom face of P2. Kept 2 cm proud of the wall
    // (track back was coplanar with the wall face -> flickering seam) and 2 cm clear of the opening jamb
    // (its edge overlapped the jamb -> a sliver of glass and a light seam showed in the doorway).
    { type: 'glassSlidingDoor', pos: [1.4, 4.19], rot: -90, w: 0.78 },
    { type: 'wardrobe', pos: [0, 4.35], rot: 90 },
    // bathroom: tub along the partition; toilet + sink on the mirror wall
    // with a boxed-in cistern behind the toilet (superior bath-1), towels
    // under the basin, cork-lidded tumblers, teal floor like the standard
    { type: 'bathtub', pos: [2.325, 3.85], rot: 0, len: 1.5 },
    // placed from bath-1's fitted camera (tools/out/bathcams/sup, docs/measurements/doble-superior.md "Bathroom
    // cameras"), the basin (z 5.36, rim 0.86) as the gauge: flush plate z 4.94, y 1.07 (was 4.85, 1.01), so the WC
    // and its box move 0.09 towards the basin; mirror's left edge z 5.13, bottom 1.19 (was 4.94, 1.08: 0.65 wide now,
    // its right end still at the back wall); shelf from z 5.12, top 1.07, 23 mm thick (was 5.06, 1.015, 15 mm)
    { type: 'cisternLedge', pos: [3.1, 4.94], rot: -90, len: 0.4, h: 0.48, depth: 0.18 },
    { type: 'toilet', pos: [3.1, 4.94], rot: -90, offset: 0.12, flushY: 0.996, plate: [0.075, 0.14], plateMat: 'flushPlate' },
    // 21 Nov 2026: the double roll holder hung on the wall above the tub's end (z 4.57, y 0.8), where bath-1 shows only
    // the tub's glass screen and plain wall: in the bath view its two big rolls stood where the photo has the WC.
    // No photo shows where it is; GUESS: on the end of the cistern box facing the tub, beside the WC, out of bath-1's
    // frame (rolls at 0.42 and 0.27 m, 4 cm clear of the tub, the bowl's back 6 mm away).
    { type: 'rollHolder', pos: [3.01, 4.74], y: 0.42, rot: 180 },
    { type: 'sink', pos: [3.1, 5.36], rot: -90, bowlD: 0.14, mirror: [0.65, 0.7], mirrorY: 1.19, mirrorX: 0.092, shelf: [-0.244, 0.4], shelfY: 1.07, shelfT: 0.023, towelRail: true, matW: 0.15, lidMat: 'cork', shelfMat: 'shelfWood', tumblers: [0.04, 0.13, 0.22], bottles: [-0.2, -0.155], tumblerMat: 'tumblerGlass' },   // bowlD 0.14: a thick rim over a shallow underside (bath photos; tools/out/bath2/w4)
    // on the door wall, past the door (bath-1 was taken from where it hung, by the back wall: no photo shows it)
    // 21 Nov 2026: x 1.5 -> 1.55, the partition's bathroom face (P2 is centred on x 1.5, 0.1 thick): at 1.5 the holder
    // and half the dryer were buried 5 cm in the wall (tools/overlap.js), only the nozzle and cord showing.
    { type: 'hairDryer', pos: [1.55, 5.57], y: 1.45, rot: 90 },
    // (towel bar at 1.1 m on this wall removed: bath-1 shows no rail or towel here; the mat under the basin is
    // narrowed to 0.16 to clear the cistern box beside it)
    // terrace
    { type: 'railing', pos: [1.55, -1.5], rot: 0, len: 3.0 },
    { type: 'woodScreen', pos: [0.04, -0.875], rot: 90, w: 1.35 },
    { type: 'woodScreen', pos: [3.06, -0.875], rot: -90, w: 1.35 },   // boards face the terrace, like the other one
    { type: 'eave', pos: [1.55, -0.2], y: 2.62, rot: 180, w: 3.5, depth: 1.45, wall: 'S' },
    // terrace table and chairs removed (owner): bare terrace, railing / screens / eave kept
  ],

  // 21 Nov 2026: apart 0.94 / 2.27 -> 1.05 / 2.26. At 0.94 bed A's mattress (0.445 either side) ran 8.5 cm into the
  // facade-side nightstand (z to 0.58) and its base 2 cm, so the pushed-apart bed cut through the box (tools/overlap.js).
  // Now 2.5 cm clear of it; the beds stand 0.32 m apart (was 0.43). No photo shows them apart: ASSUMED.
  beds: { ids: ['bedA', 'bedB'], together: [1.155, 2.055], apart: [1.05, 2.26] },

  lights: {
    spots: [
      // reading spots: wall plates at y 1.07, z 0.61 / 2.60 (4-photo joint fit, ±0.12 / ±0.25 / ±1.0;
      // docs/measurements/doble-superior.md round 2). Were y 1.55 at z 1.0 / 2.4 (~0.5 too high).
      { pos: [3.065, 0.61], y: 1.07, rot: -90, color: '#fff2d7' },
      { pos: [3.065, 2.6], y: 1.07, rot: -90, color: '#fff2d7' },
      { pos: [2.45, 3.745], y: 1.6, rot: 180 },
    ],
    downlights: [[2.0, 1.9], [0.9, 5.0, 0.25], [2.6, 5.0, 0.25]],
    // warm floor bounce, so the underside of the duvet is not black
    points: [
      { pos: [1.55, 0.4, 1.85], color: '#ffe6c6', day: 1.6, night: 0.15, distance: 7 },
      // the bathroom has no window; a moderate ceiling fill, not so bright it washes the teal floor.
      // bake 0.12: the white box inter-reflects ~5×, so the bake needs far less than the live fill
      { pos: [2.3, 2.2, 4.9], color: '#fff1e0', day: 3.4, night: 2.2, distance: 3.5, bake: 0.12 },
      // light3 (14 Nov 2026): a warm bounce low in the bathroom: bath-1's shaded surfaces are warm yellow (the basin's
      // underside b 35, the wall beside the pedestal b 28, the WC's side b 34) while its lit whites are b 6-10 (bath 72 -> 78)
      { pos: [2.6, 0.25, 5.2], color: '#ffa850', day: 1.5, night: 0.9, distance: 1.8, bake: 0.12 },
    ],
    // afternoon sun through the terrace door: aimed at the room, not the origin
    sunFrom: [-3, 4, -5],
    sunTarget: [1.55, 0.1, 1.7],
  },

  // upper floor at the back of the hotel: the plain lies well below the terrace
  // the hotel's own Empordà photograph, floating outside the railing
  backdrop: {
    center: [1.55, -0.2], radius: 38, bottom: -16, height: 30, options: ['emporda'],
    picture: { distance: 7.2, height: 11, y: 2.15, fill: true },
    pictures: [
      { id: 'emporda', src: 'assets/views/emporda.jpg',
        credit: { es: 'Foto: Hotel Empordà', ca: 'Foto: Hotel Empordà', en: 'Photo: Hotel Empordà' } },
    ],
  },

  views: {
    overview: { mode: 'dollhouse', pos: [6.5, 10.2, -2.4], target: [1.55, 0.2, 2.4] },
    entrance: { pos: [1.0, 1.6, 4.1], look: [1.6, 1.0, 0.6], fov: 52 },   // past the wardrobe, the room ahead (it stood wedged between wardrobe and bathroom glass)
    // bed and desk stand at the fitted cameras of their photos (assets/photos/doble-superior/cameras.json,
    // exact pos/look; the plainView refits are degenerate here). bed-2's camera is in the terrace doorway.
    // bed-1: square to the headboard. 21 Nov 2026: tilted 4.8 degrees down (look y 1.18 -> 1.095). bed-1 is shot with a
    // shifted lens, its horizon 80 px above the middle (cy 355 of 870, f 954); the level view put the wainscot and
    // pillows in the lower third and cut off the duvet and the runner the photo shows. Tilted by that same angle the
    // view spans 19.7 degrees above the horizon and 29.3 below (the photo: 20.4 and 28.4).
    bed: { pos: [0.54, 1.18, 1.22], look: [1.54, 1.095, 1.28], fov: 49 },
    // framed like tv-1: tight on the maple wall (tv-1 has no fitted camera). 21 Nov 2026: eye 1.25 -> 1.11 (seated on
    // the bed), same pitch: tv-1 has the TV from 34 to 65 % of the frame height and the desk top at 66-73 %; from 1.25
    // the 3D had them at 43-76 % and 72 %, too much wall above. Now about 35-62 % and 69 %. GUESS within +-0.1 m.
    bedView: { pos: [2.25, 1.11, 1.7], look: [0, 1.03, 1.2], fov: 45 },
    desk: { pos: [0.81, 0.99, -0.18], look: [1.47, 0.99, 0.57], fov: 44 }, // bed-2: from the terrace doorway, diagonal to the P1 corner
    // bath-1's camera, fitted to the fixtures (tools/out/bathcams/sup, rms 3.6 px): from the corner by the back wall.
    // The photo is perspective-corrected (level, shifted lens); a view has no lens shift, so this is the plain
    // pos/look/fov refit, tilted 6.7 degrees down (a level one leaves 8 px rms and puts the camera 0.15 m too low)
    bath: { pos: [1.9, 1.084, 5.74], look: [4.128, 0.791, 4.644], fov: 36.9 },
    terrace: { pos: [2.75, 1.55, -1.3], look: [1.2, 1.15, -0.15], fov: 66 },   // from the railing, back at the door and the room (looking out was a blank)
  },
  viewOrder: ['overview', 'entrance', 'bed', 'bedView', 'desk', 'bath', 'terrace'],

  // clean surface patches (fractions of each photo) for the compare report. Keyed by photo name:
  // the measured-camera targets are bed-1..bed-4; bedView/bath keep their hand-set cameras.
  compare: {
    terrace: false,   // its photo is the landscape; nothing is shown outside for now (owner decision)
    'bed-1': [
      { name: 'wall', rect: [0.3, 0.08, 0.7, 0.35] },
      { name: 'wainscot', rect: [0.02, 0.62, 0.16, 0.7] },
      { name: 'cushion', rect: [0.42, 0.6, 0.52, 0.72] },
      // duvet on the white band between pillows and runner: the foot of the bed
      // projects differently in photo vs 3D (fitted-camera offset), so the old
      // foot rect sampled the runner in one and duvet in the other
      { name: 'duvet', rect: [0.42, 0.73, 0.7, 0.8] },
      { name: 'floor', rect: [0.05, 0.92, 0.2, 0.99] },
    ],
    'bed-2': [
      { name: 'wall', rect: [0.35, 0.08, 0.65, 0.3] },
      { name: 'wainscot', rect: [0.0, 0.6, 0.12, 0.68] },
      { name: 'cushion', rect: [0.2, 0.62, 0.3, 0.72] },
      { name: 'duvet', rect: [0.15, 0.8, 0.4, 0.9] },
      { name: 'runner', rect: [0.3, 0.82, 0.6, 0.88] },
      { name: 'chair', rect: [0.78, 0.6, 0.9, 0.72] },
    ],
    'bed-3': [
      { name: 'wall', rect: [0.3, 0.08, 0.65, 0.3] },
      { name: 'wainscot', rect: [0.0, 0.62, 0.1, 0.7] },
      { name: 'cushion', rect: [0.35, 0.6, 0.45, 0.72] },
      // white duvet band above the runner: the old foot rect sampled the runner
      // in the photo but the duvet in the 3D (fitted-camera offset)
      { name: 'duvet', rect: [0.45, 0.75, 0.75, 0.82] },
      { name: 'runner', rect: [0.3, 0.8, 0.55, 0.86] },
      { name: 'floor', rect: [0.85, 0.9, 0.98, 0.98] },
    ],
    'bed-4': [
      { name: 'wall', rect: [0.3, 0.08, 0.7, 0.3] },
      { name: 'cushion', rect: [0.4, 0.55, 0.55, 0.7] },
      { name: 'duvet', rect: [0.5, 0.85, 0.85, 0.95] },
    ],
    bedView: [
      { name: 'maple', rect: [0.1, 0.1, 0.4, 0.3] },
      { name: 'wall', rect: [0.68, 0.1, 0.8, 0.35] },
      { name: 'desk', rect: [0.1, 0.7, 0.3, 0.74] },
      { name: 'minibar', rect: [0.05, 0.8, 0.2, 0.95] },
    ],
    // bath: shot from bath-1's fitted camera (views.bath), so each box holds the same object in the photo and the 3D
    bath: [
      { name: 'wall', rect: [0.24, 0.12, 0.32, 0.28] },
      { name: 'mirror', rect: [0.5, 0.03, 0.84, 0.17] },
      { name: 'shelf', rect: [0.44, 0.35, 0.86, 0.39] },
      { name: 'basin', rect: [0.39, 0.65, 0.53, 0.73] },
      { name: 'pedestal', rect: [0.47, 0.8, 0.68, 0.85] },
      { name: 'tap', rect: [0.625, 0.5, 0.665, 0.6] },
      { name: 'flush', rect: [0.345, 0.28, 0.383, 0.4] },
      { name: 'wc', rect: [0.1, 0.79, 0.29, 0.9] },
      { name: 'tub', rect: [0.0, 0.65, 0.1, 0.73] },
      { name: 'towel-mat', rect: [0.37, 0.86, 0.46, 0.99] },
      { name: 'towel-bath', rect: [0.58, 0.94, 0.73, 0.99] },
    ],
  },

  photoDir: 'assets/photos/doble-superior/',
  photos: {
    bed: ['bed-1.jpg', 'bed-4.jpg', 'bed-3.jpg', 'bed-5.jpg', 'bed-6.jpg'],
    desk: ['bed-2.jpg'],
    bedView: ['tv-1.jpg'],
    bath: ['bath-1.jpg'],
    terrace: ['terrace-1.jpg'],
  },

  hotspots: [
    { id: 'beds', pos: [2.0, 0.8, 1.7], view: 'bed', action: 'beds' },
    { id: 'reading', pos: [2.98, 1.1, 0.61], view: 'bed' },
    { id: 'tv', pos: [0.25, 1.3, 1.6], view: 'bedView', action: 'tv' },
    { id: 'minibar', pos: [0.5, 0.3, 2.07], view: 'bedView' },
    { id: 'ac', pos: [1.5, 2.25, 0.25], view: 'bed' },
    { id: 'desk', pos: [2.45, 0.95, 3.5], view: 'desk' },
    { id: 'safe', pos: [0.6, 1.2, 4.35], view: 'entrance' },
    { id: 'bath', pos: [2.3, 0.75, 4.2], view: 'bath' },
    { id: 'dryer', pos: [1.6, 1.45, 5.57], view: 'bath' },
    { id: 'toiletries', pos: [3.0, 1.08, 5.36], view: 'bath' },
    { id: 'terrace', pos: [1.55, 1.3, -0.9], view: 'terrace' },
  ],

  text: {
    es: {
      name: 'Doble Superior',
      facts: '18 m² · Máx. 2 personas · Vistas al Empordà',
      views: { overview: 'Vista general', entrance: 'Entrada', bed: 'Dormitorio', bedView: 'Desde la cama', desk: 'Escritorio', bath: 'Baño', terrace: 'Terraza' },
      hotspots: {
        beds: ['Camas juntas o separadas', 'Dos camas individuales que se unen o se separan según prefieras. Pruébalo con el botón.'],
        reading: ['Focos de lectura', 'Un foco orientable a cada lado de la cama.'],
        tv: ['Televisión vía satélite', 'Pantalla plana con canales vía satélite y radio.'],
        minibar: ['Minibar', 'Bebidas frías siempre a mano.'],
        ac: ['Aire acondicionado', 'Climatización regulable desde la habitación.'],
        desk: ['Escritorio y WiFi gratuito', 'Zona de trabajo integrada en el revestimiento de madera, con WiFi gratuito.'],
        safe: ['Caja fuerte', 'En el armario, para guardar tus objetos de valor.'],
        bath: ['Baño de Corian con hidromasaje', 'Bañera de hidromasaje con mampara de cristal.'],
        dryer: ['Secador de pelo', 'Siempre listo junto al espejo.'],
        toiletries: ['Artículos de tocador', 'Artículos de tocador de cortesía en cada estancia.'],
        terrace: ['Terraza con vistas al Empordà', 'En la parte posterior del hotel, abierta a la llanura del Alt Empordà y a los Pirineos.'],
      },
    },
    ca: {
      name: 'Doble Superior',
      facts: '18 m² · Màx. 2 persones · Vistes a l’Empordà',
      views: { overview: 'Vista general', entrance: 'Entrada', bed: 'Dormitori', bedView: 'Des del llit', desk: 'Escriptori', bath: 'Bany', terrace: 'Terrassa' },
      hotspots: {
        beds: ['Llits junts o separats', 'Dos llits individuals que s’uneixen o se separen com prefereixis. Prova-ho amb el botó.'],
        reading: ['Focus de lectura', 'Un focus orientable a cada costat del llit.'],
        tv: ['Televisió via satèl·lit', 'Pantalla plana amb canals via satèl·lit i ràdio.'],
        minibar: ['Minibar', 'Begudes fresques sempre a mà.'],
        ac: ['Aire condicionat', 'Climatització regulable des de l’habitació.'],
        desk: ['Escriptori i WiFi gratuït', 'Zona de treball integrada al revestiment de fusta, amb WiFi gratuït.'],
        safe: ['Caixa forta', 'A l’armari, per guardar els teus objectes de valor.'],
        bath: ['Bany de Corian amb hidromassatge', 'Banyera d’hidromassatge amb mampara de vidre.'],
        dryer: ['Assecador de cabell', 'Sempre a punt al costat del mirall.'],
        toiletries: ['Articles de bany', 'Articles de bany de cortesia a cada estada.'],
        terrace: ['Terrassa amb vistes a l’Empordà', 'A la part posterior de l’hotel, oberta a la plana de l’Alt Empordà i als Pirineus.'],
      },
    },
    en: {
      name: 'Doble Superior',
      facts: '18 m² · Up to 2 guests · Empordà views',
      views: { overview: 'Overview', entrance: 'Entrance', bed: 'Bedroom', bedView: 'From the bed', desk: 'Desk', bath: 'Bathroom', terrace: 'Terrace' },
      hotspots: {
        beds: ['Twin or double', 'Two single beds, set together or apart as you prefer. Try it with the button.'],
        reading: ['Reading lights', 'An adjustable spotlight on each side of the bed.'],
        tv: ['Satellite TV', 'Flat screen with satellite channels and radio.'],
        minibar: ['Minibar', 'Cold drinks always at hand.'],
        ac: ['Air conditioning', 'Climate control adjustable from the room.'],
        desk: ['Desk & free WiFi', 'Work space built into the wood panelling, with free WiFi.'],
        safe: ['Safe', 'Inside the wardrobe, for your valuables.'],
        bath: ['Corian bathroom with whirlpool bath', 'A whirlpool bath with a glass screen.'],
        dryer: ['Hair dryer', 'Always ready next to the mirror.'],
        toiletries: ['Toiletries', 'Complimentary amenities for every stay.'],
        terrace: ['Terrace with Empordà views', 'At the back of the hotel, open to the Alt Empordà plain and the Pyrenees.'],
      },
    },
  },
};
