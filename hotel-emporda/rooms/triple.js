// Room definition: Habitación Triple.
// Units: metres. Frame and gauge of docs/measurements/triple.md (keep them: the photo cameras in
// assets/photos/triple/cameras.json are fitted in this frame): x = across the room, 0 = face of the maple
// TV panel, 3.168 = headboard / corridor-door wall; z = depth, 6.35 = far wall with the alcove opening
// (GAUGE: every z is really "6.35 minus the distance from the far wall"), 7.345 = alcove back wall; y up.
// SCALE: the corridor-door leaf is 2.03 m high (standard Spanish leaf). If it is 2.10, every measured
// length below is 3.4 % larger. Systematic ±2 %; fit noise ±0.01-0.02 unless stated.
//
// MEASURED (joint fit of room-1, beds-1, alcove-1: docs/measurements/triple.md, rms 1.3-1.7 px):
//   headboard/door wall x 3.168 ±0.012 (width rests on the TV-panel/wardrobe-box assumption, ±0.08);
//   clear height 2.722 ±0.06; alcove opening x 1.361-3.168, depth 1.00 (back wall z 7.345 ±0.03), ONE
//   lowered ceiling at 2.14 ±0.05 over the whole recess; wainscot cap top 0.773 (headboard), 0.75 (alcove);
//   corridor door casing z 4.907-5.856, top 2.099, leaf 0.812 x 2.03; wardrobe box front x 0.547, end face
//   z 5.042, door tops 2.10; TV panel top 2.081; cot foot legs x 1.459-2.324 at z 5.789.
// MEASURED HERE (back-projected on the measured cameras with tools/out/triple/px.mjs, picks on the photos;
//   about ±0.03 on a known plane, ±0.05 triangulated; the docs' estimates are overruled where they differ):
//   - reading spot over the near bed: z 4.13, head y 1.07 (room-1 + beds-1; the doc guessed z 3.3, y 1.4);
//   - alcove spot on the door wall: z 6.82, head y 0.97 (room-1 + beds-1 triangulated, 5 mm apart);
//   - thermostat / key-card / switch by the door: z 4.81, centres 1.685 / 1.56 / 1.0 (beds-1);
//   - A/C grille z 5.08-5.68, y 2.33-2.47 (beds-1); radiator shelf z 5.70-6.35, top 0.97, columns 0.12-0.93
//     (room-1 + beds-1): the shelf overlaps the hinge-side door casing in plan by ~0.15 m (see TO CONFIRM);
//   - beds pushed together (all photos); the near bed's door-side duvet edge at z 4.30-4.33 (room-1, beds-1),
//     so the pair sits 0.25 m nearer the door than before; bed foot at x ~1.2 (room-1);
//   - door-side nightstand z 4.50-4.92, top ~0.5; socket plate z 4.40-4.58, y 0.69 (beds-1);
//   - slatted box x 2.48-3.05 (between the cot and the door wall; the doc's "x 1.5-1.9" had the axis flipped),
//     front z 6.92, top 0.48 (alcove-1);
//   - cot: head on the back wainscot, mattress foot at ~5.63 (room-1), so the frame is ~1.70 long with the foot
//     legs 0.17 in; it sticks 0.6-0.7 m out of the alcove (the doc's "about 0.9 m" in one place is not supported);
//   - wardrobe: maple doors start at z 5.18 (white stile 5.04-5.18), knobs at z ~5.85, y 1.075 (room-1, alcove-1);
//   - TV desk: desk top 0.76, front x 0.46; minibar z 4.62-5.04, front x 0.40; closed maple cube z 4.09-4.52,
//     front x 0.45, top ~0.65; TV centre about z 4.55, x 0.3 (room-1);
//   - far wall: socket x 1.18, y 0.32; blank plate x 0.92-1.09, y 0.26-0.38 (alcove-1, beds-1);
//   - bedding: the near bed's cushion tops are ~0.85-0.88 (room-1, alcove-1): pillows and cushions lean back
//     and the cushions are 15 % smaller than the shared ones (shapes and folds are not measured).
// ASSUMED (no photo shows it): the terrace facade and the room depth from it (every camera faces away), the
//   terrace and its door (table/chairs removed by owner; railing kept); the bathroom (only a sink close-up exists) with its tub, toilet and door;
//   the TV panel thickness (0.03) and its near end (desk length 1.4); the second nightstand, socket plate and
//   reading spot (mirrored about the beds); the headboard wainscot's start towards the facade; which way the
//   corridor door swings (into the room, stopping at ~80° on the radiator shelf); the two ceiling downlights
//   near the facade (no downlight shows on the ceiling in any photo, so the others were removed).
// TEMPORARY (stand-ins for light the model does not produce yet, docs/INTERIORS_V2.md part 3; drop them when the
//   shared lighting rig lands): the darker paint 'wallFar' on the far wall and in the alcove, the darker cot
//   linen 'linenC', the day exposure / aoIntensity of this room. 'doorLeaf' duplicates doorDark only so the moving leaves
//   kept their grain (the engine's material clone now carries the grain; the wardrobe doors use the shared maple).
// ROUND 8 (tools/out/triple8, shapes from the measured cameras; see the furniture comments): runner of the pushed-together
//   beds set back from the foot and deeper; propped heads (two white pillows, two smaller grey cushions) on all three beds;
//   the TV desk's cube open at the front with a shelf; dark skirting on the far wall and a dark plinth band on the wardrobe
//   doors. The bake could not be redone, so every changed piece keeps its baked surfaces hidden and draws the new ones
//   outside the bake (builders-triple.js "round 8"); at the next re-bake drop the hidden ones. Left as they are: the
//   door-side thermostat / key-card plates read ~1.5x the photos' size, the reading spot sits ~3 cm above the measured 1.07.
// ROUND 21 (21 Nov 2026, tools/out/round21/triple; each change is commented where it is made): the third bed sunk 0.08 onto
//   a lower steel frame (frameLower), the minibar on its maple plinth (barPlinth), the alcove's slatted rack (slatStand
//   rack), the wardrobe's dark band carried round the white end stile, the bathroom's make-up mirror at the photo's size
//   (magScale) and a fill over the basin, the entrance camera off the wardrobe face, the terrace door's swing kept clear of
//   the bathroom's parked sliding leaf. Plain geometry (no round-8 `unbaked`): both bakes are stale until the re-bake.
// NO PHOTO: the TV screen (it switches on and off) and the bathroom mirror (a reflection) never take a photo.
// CONTRADICTIONS: none between the photos (door closed, wardrobe closed, beds together in all three).
//   Exposure differs strongly between them (the same far wall is L 83 in room-1, 69 in beds-1, 63 in
//   alcove-1): the modelled materials sit between them, and the cross-view test is limited by it.
// TO CONFIRM ON SITE: door-leaf height (2.03 or 2.10: sets every size); room depth from the facade; wardrobe
//   box depth / TV-panel thickness (room width); whether the radiator shelf really overlaps the hinge-side door
//   casing and how far the door opens; the bathroom plan (door hinge and swing, bathtub, what hangs right of the
//   sink: bath-1 shows a portrait mirror ~0.62 x 0.82, a full-height beige leaf at the left, a peach wall with a
//   small dark frame at the right).

import { pbr, std } from '../src/materials.js';

export default {
  id: 'triple',
  booking: 'https://reservations.hotelemporda.com/hotelemporda.com/es/availability?1=1&il_like=tpl',
  // measured (docs/measurements/triple.md): headboard/door wall x 3.168, clear height 2.722, alcove back wall z 7.345
  size: { w: 3.17, d: 7.35, h: 2.72 },
  extWall: 0.2,
  intWall: 0.1,
  slab: [-0.23, -1.35, 3.37, 7.55],

  materials: {
    // linen, cushion, throw, sapele, sapeleH, wainscot, maple, mapleH, chair, floor and blackSatin are not defined here:
    // they are the shared ones in src/builders.js, the same in every room whose photos show the same thing
    // tuned against the named regions of the three measured photos (compare: below); the photos differ by
    // ~10-20 L in exposure on the same surfaces, so each colour sits between them
    wall: () => pbr('PaintedPlaster017', { size: 4, color: '#f8e4cc', maps: ['normal', 'rough'], roughness: 0.94, normalScale: 0.015 }),
    // the same paint on the far wall and in the alcove; kept at the photo-matched tint — the three photos
    // differ ~20 L in exposure on this wall (room-1 bright, alcove-1 shaded), so a darker tint only shifts
    // the error between views and drops room-1 (lighting-limited, not a material fix)
    wallFar: () => pbr('PaintedPlaster017', { size: 4, color: '#e2cfbc', maps: ['normal', 'rough'], roughness: 0.94, normalScale: 0.015 }),
    ceiling: () => pbr('PaintedPlaster017', { size: 4, color: '#f6ecdc', maps: ['normal', 'rough'], roughness: 0.92, normalScale: 0.02 }),
    steel: () => std('#242424', 0.45, { metalness: 0.55 }),
    doorDark: () => pbr('Wood026', { size: 1.0, rotate: true, grain: 0.6, color: '#bc7c50', roughness: 0.55, normalScale: 0.7 }),
    // the same wood for the moving door leaves only: a material shared between the baked (casing) and the moving
    // parts is cloned by the engine without its grain patch, which made the leaf twice as dark
    doorLeaf: () => pbr('Wood026', { size: 1.0, rotate: true, grain: 0.6, color: '#bc7c50', roughness: 0.55, normalScale: 0.7 }),
    // bath-1's fins are frosted: nothing behind them shows through (the old 0.45 let the tub read through)
    frosted: () => std('#e6ebe4', 0.3, { transparent: true, opacity: 0.9 }),
    // cream bathroom floor and warm white bath walls (bath-1: floor L~71 a2 b8)
    bathFloor: () => pbr('Tiles107', { size: 2.4, color: '#e3d6c6', roughness: 0.55, normalScale: 0.7, envMapIntensity: 0.5 }),
    // teal glass shelf: deep teal edge-on (bath-1 from its fitted camera: L 51 a -7; the shared glass read paler)
    tealGlass: () => std('#145c55', 0.05, { transparent: true, opacity: 0.9, envMapIntensity: 1.2 }),
    bathWall: () => pbr('PaintedPlaster017', { size: 2, color: '#f6e8d8', maps: ['normal', 'rough'], roughness: 0.6, normalScale: 0.05 }),
    // round 8: the dark skirting and wardrobe plinth (alcove-1: L ~15-20, a little brown)
    skirting: () => std('#2a201b', 0.55),
  },
  builders: 'builders-triple.js',
  // baked occlusion on the fill light, and the day exposure: balanced between room-1 (brighter) and alcove-1
  aoIntensity: 1.1,
  // more fill than the global grade: the photos are bright and warm (no baked light here)
  light: {
    // light3 (14 Nov 2026), with the shared linen, wood and floor: the photos' light is warm (tungsten and afternoon sun:
    // the pale floor reads honey, b 28-33, the duvet cream), so a warmer sky and fill (hemiSky #eedcc0 -> #f2cc98,
    // skyTint #f2e2cc -> #f6d4a4) at a little more exposure (1.38 -> 1.48, the fresh ambient-shadow map darkens the room)
    // 14 Nov 2026 (lead): the photos were taken with the reading lamps on (beds-1: a bright pool on the wall round the
    // lamp, wall L 93 where the room rendered 73), so the spots are lit by day (spot 0 -> 5) with their glow on the
    // wall (look.haloDay 0 -> 1.5); and the ceiling, lit only by the floor's bounce, stayed grey (bounce 1.3).
    // room-1 67 -> 69, beds-1 76 -> 78, alcove-1 62 -> 63, bath 70 -> 71. Bounce 1.6 and 2.2 were worse overall.
    day: { hemi: 0.9, sun: 5.0, sky: 1.0, env: 0.8, spot: 5, down: 0.9, glow: 1.2, exp: 1.48, hemiSky: '#f2cc98', skyTint: '#f6d4a4', bounce: 1.3 },
  },
  // realistaExposure 0.80 -> 0.66 (light3, 14 Nov 2026, the bake of that day): the baked room read 6-9 L lighter than
  // beds-1 and alcove-1 (Realista room-1 68, beds-1 67 -> 72, alcove-1 58 -> 65; its bath 66 -> 61)
  // realistaNightGain 0.25 -> 0.1 (same day): the baked night read 11-20 L brighter than the live night in the bedroom
  // views; now within 7 L. The bathroom stays ~18 L darker baked than live (its only light is the doorway downlight,
  // raised for the night in triple.bake.json)
  look: { tone: 'neutral', realistaTone: 'neutral', realistaExposure: 0.66, realistaAmbient: 0.5, realistaAmbientAO: 1, realistaNightGain: 0.1, glare: 0.4, glareDay: 0, halo: 0.45, haloDay: 1.5, haloDrop: 0.2, haloDist: 0.7 },
  // brightness of the baked light, matched to the hotel's photos (neutral-sky recipe, as Doble Superior)
  bakeGain: 4.0,

  // Frame and gauge of the measurement (do not change: the photo cameras depend on it): x 0 = face of the maple
  // TV panel, z 6.35 = far wall (alcove opening); scale = corridor-door leaf height 2.03.
  walls: [
    // terrace facade (assumed: no photo sees it)
    { id: 'S', a: [-0.03, 0], b: [3.168, 0], out: [0, -1], openings: [{ from: 1.98, to: 3.08, bottom: 0, top: 2.2 }] },
    // TV / wardrobe wall: 3 cm behind the TV-panel face (panel thickness assumed)
    { id: 'W', a: [-0.03, 6.35], b: [-0.03, 0], out: [-1, 0] },
    // far wall beside the alcove: from the wardrobe box to the alcove jamb x 1.361 (m). An exterior wall is
    // lengthened by its thickness at a free corner, so it is drawn to 1.161 and ends at 1.361
    { id: 'N1', a: [-0.03, 6.35], b: [1.161, 6.35], out: [0, 1], mat: 'wallFar' },
    // alcove: side wall at the jamb x 1.361 and back wall z 7.345 (m); starts behind N1's end (6.55, drawn from 6.75)
    { id: 'E2', a: [1.361, 6.75], b: [1.361, 7.345], out: [-1, 0], mat: 'wallFar' },
    { id: 'N2', a: [1.361, 7.345], b: [3.168, 7.345], out: [0, 1], mat: 'wallFar' },
    // headboard / door wall x 3.168 (m); corridor-door leaf opening z 4.971-5.783, 2.03 high (m)
    { id: 'E', a: [3.168, 7.345], b: [3.168, 0], out: [1, 0], openings: [{ from: 1.562, to: 2.374, bottom: 0, top: 2.03 }] },
    // bathroom (assumed: only a sink close-up exists)
    // round two (14 Nov 2026, GUESS, see the bathroom block below): the door is in B1, beside bath-1's camera;
    // bath-1's mirror shows B2 plain white from x -0.1 to 1.4 up to its ceiling line, so no door there
    // 19 Nov 2026: the doorway is where it was; its leaf now slides (see the bathroom block below)
    { id: 'B1', a: [1.85, 0], b: [1.85, 2.1], openings: [{ from: 0.96, to: 1.66, bottom: 0, top: 2.1 }] },
    { id: 'B2', a: [-0.03, 2.1], b: [1.85, 2.1] },
    // terrace side walls (assumed)
    { id: 'TW', a: [0.02, -1.35], b: [0.02, -0.2], h: 1.1 },
    { id: 'TE', a: [3.12, -1.35], b: [3.12, -0.2], h: 1.1 },
  ],

  floors: [
    { rect: [1.85, 0, 3.168, 6.35], mat: 'floor' },
    { rect: [-0.03, 2.1, 1.85, 6.35], mat: 'floor' },
    { rect: [1.361, 6.35, 3.168, 7.345], mat: 'floor' },
    { rect: [-0.03, 0, 1.85, 2.1], mat: 'bathFloor' },
    { rect: [-0.03, -1.35, 3.168, -0.2], mat: 'terraceFloor' },
    { rect: [1.95, -0.2, 3.05, 0], mat: 'slab' },
  ],
  // main ceiling 2.72 (m); the alcove has its own lowered ceiling at 2.14 (the soffit blocks below)
  ceilings: [[-0.03, 0, 3.168, 6.35]],

  walkable: [
    { rect: [0.65, 1.55, 1.1, 6.15], look: [2.75, 1.0, 3.2] },
    { rect: [1.1, 1.55, 2.0, 2.2], look: [2.75, 1.0, 3.2] },     // the floor between the bathroom wall and the first bed: joins the door side to the window side
    { rect: [0.65, 4.45, 2.85, 5.5], look: [2.25, 0.9, 7.0] },
    { rect: [2.45, 5.5, 2.85, 6.75], look: [1.9, 0.9, 7.0] },    // beside the cot, up to the slatted box
    { rect: [1.95, 0.3, 2.95, 1.6], look: [1.65, 1.0, 5.5] },
    { rect: [0.65, 0.6, 1.6, 1.25], look: [1.3, 1.2, 0] },
    { rect: [0.35, -1.1, 2.95, -0.35], look: [1.65, 0.7, -12] },
  ],

  furniture: [
    // headboard wall: wainscot (cap top 0.773, m) from the door casing z 4.906 (m) towards the facade (its start assumed)
    { type: 'wainscot', pos: [3.168, 3.278], rot: -90, len: 3.256, h: 0.773 },
    // two single beds pushed together (all photos); door-side duvet edge z 4.30-4.33 (room-1, beds-1)
    // round 8 (tools/out/triple8): the runner lies set back from the foot and reaches further up the bed: its edges
    // back-project (room-1 and alcove-1 agree within 2 cm) to x 1.93-1.95 (head side) and x 1.33 (foot side) on the
    // duvet top, where it lay from x 1.67 to the foot edge (1.21): runner [throwZ 0.12, throwDepth 0.61]. And the heads
    // are made up as the photos show them (beds-1, room-1, alcove-1): two white pillows propped against the wainscot and
    // two smaller grey cushions in front, the shared bed's `propped` head (its defaults were taken from these photos),
    // where the plain head showed one flat pillow behind two big cushions (room-1's bottom-left corner: white pillow in
    // the photo, dark cushion in the 3D). Both outside the bake, lit there like the beds' own covers (builders-triple.js,
    // round 8); bedA carries the double cover's new runner (0.45 = the double's centre, z 3.41, in its own frame).
    // Cushions (beds-1 + room-1 back-projections): back cushion top y 0.85-0.89 at x 2.6, z 3.75-4.09; front cushion
    // foot at x 2.29-2.43, z 3.73-4.17. The propped defaults put the back top at 0.96 (x 2.7) and both 6-9 cm nearer the
    // facade: xs [0.06, 0.09] (along the bed's width = +z), back cushion further out and less upright (cushionZ 0.64, lean
    // 0.35: top 0.884 at x 2.68). Bed A's cushions are in no photo: the same make-up (GUESS).
    { id: 'bedA', type: 'bed', pos: [3.13, 2.96], rot: -90, seed: 3, rumple: false, runner: [0.12, 0.61, 0.45], own: true, remake: { propped: true, xs: [0.06, 0.09], cushionZ: [0.64, 0.8], cushionLean: [0.35, 0.4] } },   // the Doble Standard's bed: room-1 and beds-1 show the same one
    { id: 'bedB', type: 'bed', pos: [3.13, 3.86], rot: -90, seed: 5, rumple: false, runner: [0.12, 0.61], own: true, remake: { propped: true, xs: [0.06, 0.09], cushionZ: [0.64, 0.8], cushionLean: [0.35, 0.4] } },
    // nightstands: door side z 4.50-4.92, top ~0.5 (beds-1); the other one mirrored (assumed, not in any photo)
    { type: 'nightstand', pos: [3.143, 4.71], rot: -90 },
    { type: 'nightstand', pos: [3.143, 2.11], rot: -90 },
    // socket plates on the wainscot: z 4.40-4.58, centre y 0.69 (beds-1); the other mirrored (assumed)
    { type: 'sockets', pos: [3.142, 4.49], y: 0.69, rot: -90 },
    { type: 'sockets', pos: [3.142, 2.33], y: 0.69, rot: -90 },
    // corridor door: leaf 0.812 x 2.03, casing outer z 4.907-5.856, top 2.099 (m); hinges on the far side (photos);
    // opens into the room (assumed); the radiator shelf no longer stands in its swing (moved, see below)
    { type: 'door', pos: [3.19, 5.377], rot: -90, wall: 'E', w: 0.812, h: 2.03, frame: false, hinge: 'right', swing: 1, openTo: 75, mat: 'doorLeaf' },   // 75 degrees: clear of the moved radiator at any angle; past ~78 the leaf meets the third bed's duvet (measured cot place)
    { type: 'casing', pos: [3.168, 5.377], rot: -90, w: 0.812, h: 2.03, t: 0.0685, mat: 'doorDark' },
    // thermostat, key-card switch and light switch: z 4.81, centres 1.685 / 1.56 / 1.0 (beds-1)
    { type: 'doorControls', pos: [3.168, 4.81], rot: -90 },
    // A/C return grille above the door: z 5.08-5.68, y 2.33-2.47 (beds-1)
    { type: 'grille', pos: [3.168, 5.38], y: 2.40, rot: -90, w: 0.6, h: 0.15 },
    // radiator under a wood shelf, between the door casing and the alcove (room-1 + beds-1): columns 0.12-0.93,
    // shelf top 0.97, front ~x 3.03. The measured shelf (z 5.70-6.35) butted the hinge-side casing and stood in
    // the door's swing (owner: "the stove blocks the door"); it now starts clear of both (casing outer 5.852,
    // leaf sweep to 5.803) and ends at the alcove jamb: shelf z 5.86-6.36, columns 5.88-6.34.
    { type: 'shelfRadiator', pos: [3.168, 6.11], rot: -90, w: 0.46, shelfLen: 0.5, shelfD: 0.14 },
    // alcove: one lowered ceiling at 2.14 over the whole recess x 1.361-3.168, z 6.35-7.345 (m)
    { type: 'block', pos: [2.2645, 6.35], y: 2.14, size: [1.807, 0.02, 0.995], mat: 'ceiling', ceiling: true },
    { type: 'block', pos: [2.2645, 6.35], y: 2.16, size: [1.807, 0.562, 0.995], mat: 'wallFar', ceiling: true },
    // alcove wainscot 0.75 (m) on its three walls
    { type: 'wainscot', pos: [2.2645, 7.345], rot: 180, len: 1.807, h: 0.75, butt: [true, true] },
    { type: 'wainscot', pos: [3.168, 6.8475], rot: -90, len: 0.995, h: 0.75 },
    { type: 'wainscot', pos: [1.361, 6.8475], rot: 90, len: 0.995, h: 0.75 },
    // third bed: foot legs x 1.459-2.324, z 5.789 (m); head on the back wainscot; mattress foot ~5.63 (room-1).
    // Owner (walkthrough): made up exactly like the two doubles — same linen, duvet, runner, cushions and
    // upholstered base (the photos' steel folding frame and darker linen are overruled by that decision).
    // 19 Nov 2026 (owner): the base is the photos' open steel frame on legs after all (frame: 'steel'); the bedding stays.
    // 1.70 long: builders-triple.js bed scales the shared 1.95 m bed (simulated duvet and runner, as on bedA/bedB); the
    // doubles' 0.90 width (was 0.92: the mattress stood out of the 0.90 duvet); its own seed (was bedA's: twin cushions)
    // 21 Nov 2026: on its steel frame the bed stood a hand's width too tall. alcove-1 (from its measured camera) and beds-1
    // put the frame's side rail at ~0.22 and the made-up top at the foot at ~0.47-0.49, the pillows ~0.1 lower than the
    // model's; the shared mattress lay at 0.32-0.54 on a rail at 0.30. frameLower 0.08 sinks mattress, bedding and head
    // onto a rail at 0.22 (legs shortened with it). The mattress thickness itself (0.22, the shared one) is not changed.
    { id: 'bedC', type: 'bed', pos: [1.89, 7.32], rot: 180, len: 1.70, frame: 'steel', frameLower: 0.08, seed: 4, rumple: false, throwDepth: 0.85, remake: { propped: true, cushionZ: [0.64, 0.8], cushionLean: [0.35, 0.4] } },   // alcove-1: the runner covers the foot half of this bed (about 0.85 m: its head edge back-projects to z 6.43-6.51 in alcove-1 and room-1), not a 0.46 m band; round 8: propped head as on bedA/bedB (alcove-1: two white pillows, two small grey cushions)
    // slatted box between the cot and the door wall: x 2.48-3.05, front z 6.92, top 0.48 (alcove-1)
    // 21 Nov 2026: alcove-1 and beds-1 show it as a slatted rack, not a box with a board top: slats on top, 3 cm sides, the
    // low slatted shelf at ~0.155 (back-projected: front edge 0.15-0.16) over a solid apron to the floor (rack, see the builder);
    // its back 1 cm off the wainscot (z 7.31), in front of the wainscot's skirting instead of 1 cm into it (front 6.90)
    { type: 'slatStand', pos: [2.77, 7.31], rot: 180, w: 0.56, h: 0.48, d: 0.41, rack: true },
    // far wall: single socket x 1.18, y 0.32 and a blank plate x 0.92-1.09, y 0.26-0.38 (alcove-1, beds-1)
    { type: 'sockets', pos: [1.18, 6.35], y: 0.32, rot: 180, n: 1 },
    { type: 'block', pos: [1.0, 6.35], y: 0.26, rot: 180, size: [0.17, 0.12, 0.01], mat: 'socket' },
    // round 8: dark skirting along the far wall, from the wardrobe to the alcove jamb (alcove-1, room-1, beds-1; top
    // back-projects to y 0.048-0.062 on the wall plane: 0.055). Starts 1.3 cm off the wardrobe front, clear of its leaf's
    // hinge corner; outside the bake (unbake). Its thickness (12 mm) is a GUESS.
    { type: 'block', pos: [0.9575, 6.35], rot: 180, size: [0.795, 0.055, 0.012], mat: 'skirting', unbake: true },
    // TV wall: maple panel top 2.081, far end z 5.042 (m, gauge); length 1.4 assumed (its near end is off every photo);
    // desk 0.46 deep, minibar under its far end, TV at about z 4.55, x 0.3 (room-1)
    // minibar front x 0.40, z 4.62-5.04; closed maple cube z 4.09-4.52, front x 0.45, top ~0.65 (room-1)
    // round 8: the cube is open at the front (room-1: inner back and a shelf lit inside); openCube = shelf top 0.2 (its front
    // edge back-projects to y 0.22 on the front plane; below it is out of frame)
    // 21 Nov 2026: the minibar stood on the floor; room-1 shows it on a maple plinth, the black box ending ~0.10 above the
    // floor at its near edge (back-projected on the measured camera: 0.07-0.11 along its front) with its top under the desk
    // as before. barPlinth 0.10: the minibar 0.60 tall on a 0.10 maple plinth (plinth depth: GUESS, 1 cm behind the door)
    { id: 'tv', type: 'tvDesk', pos: [-0.03, 4.342], rot: 90, w: 1.4, h: 2.081, depth: 0.49, tvScale: 0.85, tvAt: [-0.21, 0.33], bar: [0.0, 0.42, 0.43], cube: [0.52, 0.95, 0.48, 0.66], openCube: 0.2, barPlinth: 0.1 },
    { type: 'lightBar', pos: [-0.03, 4.342], y: 2.106, rot: 90, len: 1.4 },
    // wardrobe box: front x 0.547, end face z 5.042, to the ceiling (m); maple doors z 5.18-6.35 up to 2.10 (m),
    // meeting at z 5.85 (knobs, room-1 + alcove-1)
    // round 8: kick 0.055 = the dark plinth band under the doors (alcove-1: its top back-projects to y 0.047-0.049 on the
    // door plane; the same height as the far wall's skirting it continues)
    { type: 'wardrobeBox', pos: [-0.03, 5.696], rot: 90, len: 1.308, depth: 0.577, h: 2.72, doorH: 2.1, doorX0: -0.654, doorX1: 0.516, doorSplit: -0.154, kick: 0.055, kickMat: 'skirting' },
    // 21 Nov 2026: room-1 shows that dark band running on round the white box, under the end stile (z 5.042-5.18) and
    // along the end face (z 5.042) to the minibar (back-projected 0.058 high), where the model's stopped with the doors:
    // the same 0.055 band, 3 mm proud like the doors' (the stile's ends 4 mm clear of the hinge-side leaf's edge)
    { type: 'block', pos: [0.547, 5.109], rot: 90, size: [0.134, 0.055, 0.003], mat: 'skirting' },
    { type: 'block', pos: [0.4775, 5.042], rot: 180, size: [0.145, 0.055, 0.003], mat: 'skirting' },
    // ---------- bathroom (round two, 14 Nov 2026; tools/out/bath2/tri, docs/measurements/triple.md) ----------
    // bath-1 is the only photo of it (the bedroom photos all face the alcove), so the plan is a GUESS built round what
    // bath-1 shows from its fitted camera (views.bath), its mirror included:
    // - the basin in a niche between two frosted glass fins on the wall z 0. The fit with the fins' edges
    //   (tri/fins.mjs) puts the left fin at x 0.81 +-0.03, 0.48-0.51 deep. The right band cannot be a fin square to
    //   the wall from this camera (every such plane passes through it): round one's fin stays, it renders there.
    // - left of the left fin a timber leaf fills the photo's left fifth. It cannot stand in the fin's line: the mirror
    //   would show it, and the mirror shows only white wall. In the plane of the fin's free edge (z 0.5), from the
    //   side wall to the fin, it fills exactly that fifth and stays out of the mirror: a shallow cupboard, shut.
    // - the mirror shows the wall behind the camera (B2) plain white with its ceiling line (no door, no frame);
    //   that line puts a lowered ceiling at ~2.45 if B2 stands where it does (not built: lights are not this job's).
    // - right of the right fin, the side wall B1 with a small dark-framed sign, the camera ~0.1 m from it; the wall
    //   runs on unbroken to the photo's right edge (z ~0.85), so the doorway (frame included) starts beyond that.
    // So the door is in B1 by the camera, opening out into the bedroom; the tub runs along B2 and the WC stands on
    // the left wall between the cupboard and the tub. GUESSES: all of that plan, the door's width and swing.
    // PLAN OF 19 NOV 2026 (owner: "why is the bathroom on that position and why the shower like that"; no answer on the
    // real plan, so an ordinary hotel bathroom, a GUESS like the plan before it). What was wrong: the tub's tap end, its
    // shower rail and its glass screen stood free in the room, 0.28 m short of any wall and across the doorway; a shut
    // cupboard leaf filled the corner beside the basin; the door opened out across the way to the terrace. Now:
    // - the tub runs along the side wall W, taps, shower and hinged screen on B2, a tiled ledge between its foot and
    //   the basin wall; bath-1's left glass fin stands at its rim (x 0.81 against the rim's 0.70): the tub's fixed screen;
    // - the WC hangs on B2 beside the tub, the hair dryer beside it by the doorway;
    // - the door slides along B1's bedroom face (nothing swings into the bathroom or across the way to the terrace);
    // - the basin, its mirror, shelf and the two fins stay where bath-1's fitted camera put them; B1 is plain from the
    //   basin wall to z 0.96, as bath-1's right edge shows; the view's camera stands on free floor inside the doorway.
    //   bath-1's left fifth (a timber leaf) is no longer modelled.
    { type: 'slidingBathDoor', pos: [1.85, 1.31], rot: 90, w: 0.7, h: 2.1, park: 1, mat: 'doorLeaf', frameMat: 'doorDark' },
    { type: 'bathtub', pos: [-0.025, 1.2], rot: 90, len: 1.7 },
    { type: 'block', pos: [0.33, 0.003], y: 0, size: [0.715, 0.55, 0.345], mat: 'ceramic' },
    // mirror, shelf and make-up mirror placed from bath-1's fitted camera (tools/out/bathcams/tri, docs/measurements/
    // triple.md "Bathroom cameras"), the basin as the gauge: mirror 0.56 x 0.63 at 1.16-1.79 (was 0.84 x 0.70 at
    // 1.08-1.78), shelf x -0.28..+0.29 of the basin, top 1.04, 28 mm thick; the make-up mirror left of it at 1.36
    { type: 'sink', pos: [1.3, 0], rot: 0, bowlD: 0.14, mirror: [0.56, 0.63], mirrorY: 1.158, mirrorX: 0.003, shelf: [-0.276, 0.291], shelfY: 1.043, shelfT: 0.028, magnifier: true, magPos: [-0.33, 1.364], magScale: 0.45, towelRail: true },   // 21 Nov 2026 magScale: bath-1's make-up mirror is ~0.09 across (52 px tall where the 0.63 mirror is 425), the shared one 0.21   // bowlD 0.14: a thick rim over a shallow underside (bath photos; tools/out/bath2/w4)   // bath-1: a towel each side of the pedestal
    // the fins: left x 0.81, 0.50 deep (fit); right as round one (x 1.75, 0.42)
    { type: 'frostedPanel', pos: [0.81, 0], rot: 0, len: 0.5 },
    { type: 'frostedPanel', pos: [1.75, 0], rot: 0, len: 0.42 },
    // WC on B2, facing the basin wall
    { type: 'toilet', pos: [1.22, 2.045], rot: 180 },
    // hair dryer on B2 by the doorway, behind bath-1's camera
    { type: 'hairDryer', pos: [1.69, 2.05], y: 1.4, rot: 180 },
    // (towel bar at 1.25 m removed: bath-1 shows no rail there, only the pedestal towels)
    // terrace (assumed)
    // 21 Nov 2026: openTo 1.4 rad (80 degrees; the builder's 1.6 is 92): opened on a click, the left leaf swung past square
    // into the bathroom's sliding leaf parked on B1's bedroom face (tools/interact-check.js: THROUGH slidingBathDoor)
    { type: 'frenchDoor', pos: [2.53, -0.1], rot: 0, w: 1.1, wall: 'S', openTo: 1.4 },
    { type: 'railing', pos: [1.57, -1.3], rot: 0, len: 3.1 },
    // terrace table and chairs removed (owner): bare terrace, railing kept
  ],

  beds: { ids: ['bedA', 'bedB'], together: [2.96, 3.86], apart: [2.8, 3.95] },

  lights: {
    spots: [
      // reading spots on the headboard wall: z 4.13, head y 1.07 (room-1 + beds-1); the other one mirrored (assumed)
      { pos: [3.168, 4.13], y: 1.1, rot: -90 },
      { pos: [3.168, 2.69], y: 1.1, rot: -90 },
      // alcove spot on the door wall: z 6.82, head y 0.97 (room-1 + beds-1 triangulated)
      { pos: [3.168, 6.82], y: 1.0, rot: -90 },
    ],
    // no downlight shows on the ceiling in any photo (z > 3); these two, nearer the facade, are assumed
    downlights: [[2.45, 1.0], [0.9, 1.1]],
    points: [
      // low omni fills wash the maple panel and wardrobe fronts (room-1, tv wall)
      { pos: [0.3, 1.5, 4.35], color: '#ffe2bc', day: 0.8, night: 1.2, distance: 2.2 },
      { pos: [0.3, 1.5, 5.6], color: '#ffe2bc', day: 0.5, night: 1.0, distance: 2.0 },
      // the alcove's reading spot pools on the wainscot and the slatted box (alcove-1, beds-1: the wood there is
      // lit orange, L 50-61, where the model's stayed L 19-25 in the recess's shade)
      { pos: [2.8, 0.8, 7.05], color: '#ffc68a', day: 1.6, night: 1.6, distance: 1.25 },
      // 21 Nov 2026: bath-1 shows the basin niche bright and nearly neutral white (wall L ~89-93, b 6-8) where the model's
      // stayed a dim taupe (L 69 with the ambient-shadow map of 21 Nov): its only light was the downlight behind the left
      // fin. A soft, near-white fill in front of the mirror stands in for the light over the basin (no fitting shows in the
      // photo or its mirror: GUESS); below 1.63 m it is a plain omni without a shadow map. It is the bathroom's (switches
      // with it). Without the ambient-shadow map it lifts the niche only ~2-4 L; with it, more (direct light is not occluded)
      { pos: [1.3, 1.55, 0.75], color: '#f8f4ee', day: 1.6, night: 1.2, distance: 2.0 },
    ],
    sunFrom: [1.75, 7.5, -7],
  },

  // photographic views instead of the painted town (the hotel's own Empordà photo
  // and Sant Ferran castle); which one this room faces is unconfirmed
  backdrop: {
    center: [1.65, -0.2], radius: 38, bottom: -16, height: 30, options: ['castell', 'emporda'],
    picture: { distance: 7.2, height: 11, y: 2.15, fill: true },
    pictures: [
      { id: 'emporda', src: 'assets/views/emporda.jpg',
        credit: { es: 'Foto: Hotel Empordà', ca: 'Foto: Hotel Empordà', en: 'Photo: Hotel Empordà' } },
      { id: 'castell', src: 'assets/views/castell.jpg',
        credit: { es: 'Foto: MolinencVolador · CC BY-SA 3.0 · Wikimedia Commons', ca: 'Foto: MolinencVolador · CC BY-SA 3.0 · Wikimedia Commons', en: 'Photo: MolinencVolador · CC BY-SA 3.0 · Wikimedia Commons' } },
    ],
  },

  views: {
    overview: { mode: 'dollhouse', pos: [8.6, 14.0, -3.6], target: [1.65, 0.2, 4.2] },
    // by the corridor door, the room ahead (it stood over the bed). 21 Nov 2026: from x 0.75 the camera stood 0.2 m from the
    // wardrobe doors, whose maple face filled the left fifth of the picture as a blank slab; 0.35 m further out it shows
    // the TV desk there instead (beds, window and door as before)
    entrance: { pos: [1.1, 1.55, 6.2], look: [2.75, 0.85, 2.2], fov: 68 },
    // room / beds / alcove: the plain (pos, look, fov) refits of the measured cameras (assets/photos/triple/cameras.json);
    // room-1 and alcove-1 were shot from above bed A (the photographer knelt on it)
    room: { pos: [1.764, 1.301, 2.846], look: [1.788, 1.25, 5.345], fov: 75.65 },
    beds: { pos: [0.402, 1.204, 3.369], look: [2.294, 1.209, 5.002], fov: 57.96 },
    bedView: { pos: [2.35, 1.2, 3.1], look: [0, 1.0, 4.2] },
    alcove: { pos: [2.233, 1.222, 2.745], look: [2.144, 1.172, 5.243], fov: 53.16 },
    // bath-1's camera, fitted to the basin, mirror and shelf (tools/out/bathcams/tri, level, rms 6.0 px)
    bath: { pos: [1.693, 1.196, 1.284], look: [0.626, 1.196, -0.977], fov: 57.8 },
    terrace: { pos: [2.95, 1.5, -1.2], look: [2.2, 1.1, 0.9], fov: 56 },   // from the railing, back at the door and the room (looking out was a blank)
  },
  viewOrder: ['overview', 'entrance', 'room', 'beds', 'bedView', 'alcove', 'bath', 'terrace'],
  orbit: { minDistance: 5, maxDistance: 26 },

  photoDir: 'assets/photos/triple/',
  photos: {
    room: ['room-1.jpg'],
    beds: ['beds-1.jpg'],
    alcove: ['alcove-1.jpg'],
    bath: ['bath-1.jpg'],
    terrace: ['facade-1.jpg'],
  },

  // named surfaces per photo (fractions of the photo; clean patches, picked from the measured cameras)
  compare: {
    terrace: false,   // its photo is the landscape; nothing is shown outside for now (owner decision)
    'room-1': [
      { name: 'wall', rect: [0.37, 0.25, 0.52, 0.31] },
      { name: 'farwall', rect: [0.57, 0.38, 0.62, 0.55] },
      { name: 'doorwall', rect: [0.02, 0.13, 0.15, 0.48] },
      { name: 'floor', rect: [0.58, 0.73, 0.65, 0.79] },
      { name: 'wardrobe', rect: [0.665, 0.33, 0.715, 0.66] },
      { name: 'door', rect: [0.24, 0.35, 0.28, 0.51] },
      { name: 'bedding', rect: [0.33, 0.86, 0.42, 0.98] },
    ],
    'beds-1': [
      { name: 'doorwall', rect: [0.21, 0.24, 0.31, 0.48] },
      { name: 'farwall', rect: [0.90, 0.23, 0.99, 0.60] },
      { name: 'wainscot', rect: [0.655, 0.59, 0.73, 0.63] },
      { name: 'door', rect: [0.41, 0.34, 0.48, 0.50] },
      { name: 'bedding', rect: [0.62, 0.75, 0.72, 0.80] },
      { name: 'floor', rect: [0.42, 0.87, 0.53, 0.97] },
      { name: 'runner', rect: [0.60, 0.80, 0.72, 0.86] },
    ],
    'alcove-1': [
      { name: 'wall', rect: [0.36, 0.10, 0.58, 0.19] },
      { name: 'farwall', rect: [0.66, 0.30, 0.75, 0.56] },
      { name: 'wardrobe', rect: [0.80, 0.22, 0.92, 0.70] },
      { name: 'door', rect: [0.21, 0.24, 0.25, 0.49] },
      { name: 'wainscot', rect: [0.35, 0.58, 0.44, 0.64] },
      { name: 'floor', rect: [0.67, 0.82, 0.77, 0.86] },
      { name: 'bedding', rect: [0.46, 0.73, 0.65, 0.80] },
      { name: 'cushion', rect: [0.465, 0.585, 0.555, 0.685] },
      { name: 'runner', rect: [0.45, 0.78, 0.63, 0.84] },
    ],
    // bath: shot from bath-1's fitted camera (views.bath), so each box holds the same object in the photo and the 3D
    bath: [
      { name: 'wall', rect: [0.42, 0.18, 0.46, 0.34] },
      { name: 'mirror', rect: [0.5, 0.18, 0.7, 0.5] },
      { name: 'shelf', rect: [0.46, 0.615, 0.715, 0.645] },
      { name: 'basin', rect: [0.44, 0.78, 0.69, 0.85] },
      { name: 'tap', rect: [0.56, 0.7, 0.585, 0.755] },
      { name: 'panelL', rect: [0.26, 0.12, 0.38, 0.9] },
      { name: 'panelR', rect: [0.76, 0.12, 0.83, 0.9] },
      { name: 'doorleaf', rect: [0.02, 0.12, 0.22, 0.9] },
      { name: 'peachWall', rect: [0.89, 0.35, 0.99, 0.9] },
      { name: 'towel-mat', rect: [0.425, 0.89, 0.48, 0.99] },
      { name: 'towel-bath', rect: [0.555, 0.95, 0.645, 0.99] },
    ],
  },

  hotspots: [
    { id: 'beds', pos: [2.25, 0.85, 3.41], view: 'beds', action: 'beds' },
    { id: 'reading', pos: [3.08, 1.12, 4.13], view: 'beds' },
    { id: 'third', pos: [1.89, 0.85, 6.6], view: 'alcove' },
    { id: 'tv', pos: [0.32, 1.2, 4.55], view: 'bedView', action: 'tv' },
    { id: 'minibar', pos: [0.48, 0.35, 4.77], view: 'bedView' },
    { id: 'ac', pos: [3.12, 2.4, 5.38], view: 'room' },
    { id: 'safe', pos: [0.6, 1.25, 5.77], view: 'room' },
    { id: 'bath', pos: [0.35, 0.75, 1.2], view: 'bath' },
    { id: 'dryer', pos: [1.69, 1.4, 1.98], view: 'bath' },
    { id: 'toiletries', pos: [1.3, 1.07, 0.1], view: 'bath' },
    { id: 'terrace', pos: [2.5, 1.3, -0.7], view: 'terrace', action: 'view' },
  ],

  text: {
    es: {
      name: 'Habitación Triple',
      facts: '18 m² · Máx. 3 personas',
      views: { overview: 'Vista general', entrance: 'Entrada', room: 'Habitación', beds: 'Dormitorio', bedView: 'Desde la cama', alcove: 'Tercera cama', bath: 'Baño', terrace: 'Terraza' },
      hotspots: {
        beds: ['Camas juntas o separadas', 'Dos camas individuales que se unen o se separan según prefieras. Pruébalo con el botón.'],
        reading: ['Focos de lectura', 'Un foco orientable sobre cada cama.'],
        third: ['Tercera cama', 'Cama individual en su propio rincón, con mesita y foco de lectura. Ideal para familias.'],
        tv: ['Televisión vía satélite', 'Pantalla plana con canales vía satélite y radio.'],
        minibar: ['Minibar', 'Bebidas frías siempre a mano.'],
        ac: ['Aire acondicionado', 'Climatización regulable desde la habitación.'],
        safe: ['Caja fuerte', 'En el armario, para guardar tus objetos de valor.'],
        bath: ['Baño de Corian con hidromasaje', 'Bañera de hidromasaje con mampara de cristal.'],
        dryer: ['Secador de pelo', 'Siempre listo junto al espejo.'],
        toiletries: ['Artículos de tocador', 'Amenities de cortesía en cada estancia.'],
        terrace: ['Terraza', 'Con vistas al Castell de Sant Ferran y a Figueres.'],
      },
    },
    ca: {
      name: 'Habitació Triple',
      facts: '18 m² · Màx. 3 persones',
      views: { overview: 'Vista general', entrance: 'Entrada', room: 'Habitació', beds: 'Dormitori', bedView: 'Des del llit', alcove: 'Tercer llit', bath: 'Bany', terrace: 'Terrassa' },
      hotspots: {
        beds: ['Llits junts o separats', 'Dos llits individuals que s’uneixen o se separen com prefereixis. Prova-ho amb el botó.'],
        reading: ['Focus de lectura', 'Un focus orientable sobre cada llit.'],
        third: ['Tercer llit', 'Llit individual en el seu propi racó, amb tauleta i focus de lectura. Ideal per a famílies.'],
        tv: ['Televisió via satèl·lit', 'Pantalla plana amb canals via satèl·lit i ràdio.'],
        minibar: ['Minibar', 'Begudes fresques sempre a mà.'],
        ac: ['Aire condicionat', 'Climatització regulable des de l’habitació.'],
        safe: ['Caixa forta', 'A l’armari, per guardar els teus objectes de valor.'],
        bath: ['Bany de Corian amb hidromassatge', 'Banyera d’hidromassatge amb mampara de vidre.'],
        dryer: ['Assecador de cabell', 'Sempre a punt al costat del mirall.'],
        toiletries: ['Articles de bany', 'Amenities de cortesia a cada estada.'],
        terrace: ['Terrassa', 'Amb vistes al Castell de Sant Ferran i a Figueres.'],
      },
    },
    en: {
      name: 'Triple Room',
      facts: '18 m² · Up to 3 guests',
      views: { overview: 'Overview', entrance: 'Entrance', room: 'Room', beds: 'Bedroom', bedView: 'From the bed', alcove: 'Third bed', bath: 'Bathroom', terrace: 'Terrace' },
      hotspots: {
        beds: ['Twin or double', 'Two single beds, set together or apart as you prefer. Try it with the button.'],
        reading: ['Reading lights', 'An adjustable spotlight above each bed.'],
        third: ['Third bed', 'A single bed in its own nook, with bedside table and reading light. Ideal for families.'],
        tv: ['Satellite TV', 'Flat screen with satellite channels and radio.'],
        minibar: ['Minibar', 'Cold drinks always at hand.'],
        ac: ['Air conditioning', 'Climate control adjustable from the room.'],
        safe: ['Safe', 'Inside the wardrobe, for your valuables.'],
        bath: ['Corian bathroom with jacuzzi tub', 'Hydromassage bathtub with glass screen.'],
        dryer: ['Hair dryer', 'Always ready next to the mirror.'],
        toiletries: ['Toiletries', 'Complimentary amenities for every stay.'],
        terrace: ['Terrace', 'Views of Sant Ferran Castle and Figueres.'],
      },
    },
  },
};
