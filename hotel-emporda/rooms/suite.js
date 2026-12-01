// Room definition: Suite (rebuilt on the measured plan, base v2: docs/INTERIORS_V2.md).
// Units: metres. x = across (-0.71 = salon side-window wall, 6.46 = bedroom headboard wall), z = depth (0 = facade
// towards the terrace, 5.9 = corridor), y = up.
// ROUND 4 (suite-2, 14 Nov 2026): the salon is 3.41 wide, not 2.70. salon-1 (exact camera) shows plain facade wall,
// skirting level, up to its doorway reveal at x 2.90 in its own frame, where the old plan had the corner at 2.70;
// lounge-1, now fitted (1.5 px rms, 9 lines and corners), puts the salon's right wall at 3.41 (3.35-3.43 whichever
// point is left out or wherever the camera stands). The salon side was the free part of the plan (its left wall was
// held at 0, the partition at 2.70 assumed), so the whole salon side (salon, its doorway, lobby, shower room, their
// cameras and views) is moved 0.71 west as one piece; the partition and everything east of it are unchanged.
// lounge-1 also shows the right wall in two planes: a recess 1.03 deep from the facade holding the maple TV panel and
// TV unit, then the wall 0.29 proud of it with the maple dado and the desk against it (docs/measurements/suite.md). Measurements and fitted cameras: docs/measurements/suite.md and
// assets/photos/suite/cameras.json (door-1, bed-1, bed-2, bed-3 from round 3; salon-1, salon-2 from round 2).
//
// GAUGE (held at these values, NOT measured; changing them invalidates the cameras): bedroom back wall face z 3.65,
// TV wall face x 2.80 (partition centre 2.75), facade inner face z 0, salon side wall x 0.
// Scale: the bedroom door leaf = 2.03 m (a 2.10 leaf would scale everything by +3.4 %).
//
// MEASURED (source, +-1 sigma; round 3 = tools/out/measure/suite-r2/fit-report.txt, round 2 = .../suite/):
// - HEADBOARD WALL x 6.46 +-0.09 (round 3; was held at 6.30). bed-1/2/3 and door-1 refitted as one problem with the
//   wall free; the link between door-1 and the headboard photos is the navy throw (no rigid feature is seen from
//   both sides): its head-side edge (bed-1, bed-2, bed-3) fixes its height (0.56 +-0.02) and its foot-side edge
//   (bed-1, bed-2, door-1) the wall. Leave-one-out spread 5.97..6.56, so realistically +-0.2. bed-1 / bed-2 bounded
//   to stand in front of the back wall (z <= 3.60; they now stand 5-8 cm in front of it beside the door casing),
//   which costs nothing in rms (rigid features 1.08 / 1.81 px, bed-3 0.51, door-1 0.44).
// - clear height 2.64 +-0.05 (door-1; salon ceiling ASSUMED equal).
// - wainscot top 0.75 (fit 0.748 +-0.008, door-1), on the headboard wall, the back wall up to the door casing, and
//   the facade return to the window reveal (0.30, bed-2).
// - bedroom door in the back corner by the TV wall: casing x 2.80..3.76 +-0.03, leaf top 2.03 (scale), casing top
//   2.09; hinges on the TV-wall side, opening into the bedroom (knuckles on the bedroom face, door-1). AC grille
//   centred over it at ~2.42, ~0.55 wide (door-1, +-0.05).
// - wardrobe on the TV wall z 1.455..2.683 +-0.03 (0.97 m of plain wall to the back corner), box front 0.461 +-0.04
//   off the wall, door tops 2.08 +-0.04 (door-1).
// - TV panel: far (back-wall) end z 1.281 +-0.012, top 2.20 +-0.015 (door-1); maple up to door-1's right edge (z 0.285),
//   so >= 1.0 wide; TV set z 0.356..1.102 x 0.778..1.237 (door-1, +-0.02).
// - reading spots on the headboard wall z 1.187 / 3.047 +-0.03, 1.02 high; 3-gang plates centred z 0.958 / ~3.25,
//   0.636 high (were 0.84), the back nightstand's end at z 3.12-3.14 (round-3 cameras back-projected, +-0.03).
// - beds: the back bed's head leg on the floor at z 2.72 / 2.74 (bed-1 / bed-2): beds at z 1.45 / 2.35 (+-0.05, leg
//   inset ASSUMED 7 cm). Throw 1.10..1.60 from the headboard wall, 0.56 high (round 3); door-1's foot fold 1.76..1.84
//   from it: 1.82 m beds (low-medium; the cloth-simulated 1.95 m bedding scaled along its length).
// - headboard-side bedroom window: reveal arris x 6.156 (0.30 from the corner), head 2.20, pine frame top 2.07 set
//   0.11 inside the arris (bed-2, +-0.03); its width is not in any photo (>= 0.6).
// - orange bedroom chair: seat front (5.60, 0.50)..(5.89, 0.87) at the 0.46 seat height (bed-2, +-0.1).
// - luggage rack: the top corner of its +z end rail 1.80 +-0.13 from the headboard wall, z 2.39 +-0.16 (bed-1+bed-2).
// - salon french door reveal x 0.714..2.405 +-0.03, head 2.211 (fit; +-0.08 with the assumed salon ceiling); pine
//   frame ~1.47 x 2.06 set in it with white lining round it (salon-1).
// - measured here from salon-1 with its exact camera (+-0.05 unless stated): the side window's facade-side edge
//   z 0.40 and its head 2.50; the salon's back wall: both doorway reveals (edges at u 1051/1099 and 209/270 px)
//   put the hall face at z 3.04 +-0.10 (with a 0.10 wall) and the doorway at x 0.84..1.61, i.e. the salon is
//   2.94 deep and salon-1 was taken from a LOBBY 0.78 m behind the doorway, not from in it; casing 0.085 on the
//   hall face, white reveals; the floor lamp at x 0.42, z 0.25, shade ~1.5-1.9; the maple table's near-left corner
//   (1.59, 2.22); armchairs (0.65, 1.3) and (0.72, 2.05) (+-0.2, from seat rows; the near one's arm confirms
//   (0.69, 2.02) facing 110 deg); coffee table rim x 1.00..1.55, z 1.25..1.79: centre (1.27, 1.5) r 0.27.
// - shower room, from bath1-1's proportions (no fitted camera; scale from an assumed 0.70 doorway and 0.55 basin):
//   both door casings in frame and the basin ~45 % of the width put the basin wall ~0.7 m behind the doorway, the
//   side wall at x ~1.88, the mirror x 0.90..1.59 and the leaf open ~95 deg (+-0.1).
//
// CONTRADICTIONS between photos (the state most photos show is built; the other is the click):
// - bedroom door: shut in door-1; bed-1 and bed-2 (round 3) were shot from inside the room and do not see it. Built
//   SHUT.
// - tv-1 (no camera): the TV wall reads wardrobe, panel, desk, radiator, window; with the panel end measured at z
//   1.28 and maple to z 0.285 in door-1, no radiator fits before the facade. Fitted alone to this room (round 3,
//   tools/out/measure/suite-r2/tv1) it runs to 50 px rms with all picks, or to an 84 deg lens with the wardrobe and
//   panel only: tv-1 is another of the three suites; the bedTv view keeps its hand-set camera. The radiator and its wall spot stay on the facade pier between the bedroom windows (ASSUMED).
// - luggage rack: bed-1 and bed-2 show it across the bed foot; door-1 shows bare floor there. Built where the two
//   show it (door-1 was also shot from where the chair stands: furniture was moved between shots).
// - door-1 was taken from where bed-1/bed-2 show the orange chair: the chair stays where bed-1/2 put it.
// - lounge-1 (no camera; probably another suite): open french door, no side window, chair at the table's left end.
//   salon-1 (fitted) wins: french door shut, side window, two chairs at the table ends.
// - salon french door: shut in salon-1/2 (built), open in lounge-1.
//
// PLAN, ROUND 3 (docs/measurements/suite.md "Plan, round 3"): the bedroom has ONE door, the one in door-1 (all four
// of its walls are in the photos, no other opening), so that door opens onto the suite's own hall, not the hotel
// corridor; the corridor door is placed straight opposite it (x 2.86..3.70 on the corridor wall z 5.9), so you come
// in and the bedroom door and the beds are ahead. The lobby behind the salon, the shower room facing the salon
// doorway and the tub bathroom open off that hall. The store behind the shower room (no door, no photo) is gone:
// its floor is the shower room's, with the shower behind a basin partition.
// ASSUMED (no photo): the hall and its walls, the corridor door and its place, where the hall meets the lobby; the
// shower room behind its basin partition (the passage, the shower, its size); the bedroom window by the TV wall
// (tv-1 only) and both bedroom window widths (reveal 1.22 / frame 1.00); the tub bathroom's size and its door position (bath2-1: frosted
// door at the side, WC and basin side by side on the wall facing it, bath across the left end); the tub bathroom's
// east wall continuing the headboard wall's line (x 6.46); the terrace and its furniture; the salon door leaf read as
// a SLIDING leaf (salon-1 shows a wenge leaf parallel to the wall left of the doorway with its round knob at the
// jamb); the red-brown panel right of the salon door; the lobby ceiling lamp; all bathroom and hall heights of doors
// (2.03 like the bedroom door). Removed as in no photo: the third salon chair, both towel bars, the WC in the shower
// room. Terrace table/chairs removed by owner (railing kept).
//
// TO CONFIRM ON SITE (questions for the hotel):
// 1. Is the salon door a sliding door, and is there a lobby between it and the shower room door?
// 2. How deep is the salon (facade to its back wall: photo suggests 2.94 m) and how deep the bedroom (3.65 assumed)?
// 3. How wide is the bedroom (TV wall to headboard wall: 3.66 +-0.1 from the photos), and how long are the beds
//    (1.80-1.82 from the photos, or 1.90)?
// 4. Shower room: size, where its shower is, and is there a WC in it? Tub bathroom: size and where its door is.
// 8. Where is the suite's door from the corridor, and does the bedroom door (door-1) open onto a hall of the suite?
// 5. Does the bedroom have a second french window by the TV wall, and where is its radiator?
// 6. Door leaf height (2.03 or 2.10): it sets the scale of every measured number.
// 7. Is the salon ceiling the same height as the bedroom's (2.64)?
import * as THREE from 'three';
import { pbr, std } from '../src/materials.js';

// ROUND 5 (17 Nov 2026): the paint patches' baked light and occlusion are not usable. `paintPatches` (builders-suite.js)
// is ONE merged mesh of 2 mm boxes, and the lightmap (src/lightmap.js) gives a mesh one chart per facing direction: the
// lit face of one patch and the face of another buried in its wall share texels (the salon side wall's lit +x face with
// the proud wall's buried +x face; the proud wall's lit -x face with the side wall's buried -x face; the facade with
// the back wall; the shower room's side wall with the tub bathroom's east wall, and so on). The bake wrote whichever
// face it reached last: black, olive or a bluish grey (the buried faces see the world through the wall's back faces),
// with the patch edges as thin lines (the salon's dark walls and blue strips in Realista, the grey band on the proud
// wall in the live lounge view). The walls behind the patches cannot stand in: they were baked 2 mm behind them, in
// their shadow. A real fix splits the patches (or builds their lit faces only) and needs a re-bake, not possible here
// (the committed bake cannot be reproduced on this machine). Until then these materials read a flat level instead of
// the lightmap texel (`lm`, a sqrt-encoded texel, null keeps the lightmap; still scaled per state by the engine and with the Realista ambient,
// times `amb`) and a flat occlusion instead of the occlusion map (`ao`, an occlusion-map texel, scaled by aoIntensity:
// live mode; null keeps the map). Values matched to the photos (salon-1, lounge-1, bath1-1, bath2-1).
function flatBake(m, { lm = 0.7, ao = 0.8, amb = 1, sideColor = null } = {}) {
  const C = THREE.ShaderChunk, f = (v) => v.toFixed(4);
  // sideColor: the paint on the faces that face along x (the salon's side, proud and recess walls) instead of the
  // material's colour (the facade and back walls keep it)
  const side = sideColor ? new THREE.Color(sideColor) : null, base = m.color.clone();
  const tint = side ? `vec3( ${f(side.r / base.r)}, ${f(side.g / base.g)}, ${f(side.b / base.b)} )` : null;
  const maps = lm == null ? '#include <lights_fragment_maps>' : C.lights_fragment_maps
    .replace('vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );', `vec4 lightMapTexel = vec4( vec3( ${f(lm)} ), 1.0 );`)
    .replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', `vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity + bakeAmb * ${f(amb)};`);
  const aomap = ao == null ? '#include <aomap_fragment>' : C.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', f(ao));
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = function (shader, r) {
    if (prev) prev.call(this, shader, r);
    // before the engine's own lightmap hook (chained after this one): it then finds no include left to replace
    // (`bakeAmb` is declared by the engine's hook, which runs in the baked mode with look.realistaAmbient on, as here;
    // in the live mode the lightmap block is compiled out)
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', maps).replace('#include <aomap_fragment>', aomap);
    if (tint) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>',
      `if ( abs( inverseTransformDirection( normal, viewMatrix ).x ) > 0.5 ) diffuseColor.rgb *= ${tint};\n#include <lights_physical_fragment>`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + `|flatBake${lm},${ao},${amb},${sideColor}`;
  // The thin blue lines: the engine draws the walls a hair nearer (polygon offset -1 / -4, engine.js), and where a
  // wall is seen at a grazing angle that beats the patch 2 mm in front of it, so the wall's own surface shows in a
  // strip along the far end of the side and proud walls (salon, lounge), and of the bathrooms' outer walls. Its baked
  // light is the shadow of the patch (black, with the bluish ambient: the blue lines in Realista; a grey band in the
  // live mode, with the occlusion map). The patches are drawn nearer still, so the paint always wins.
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8;
  return m;
}

export default {
  id: 'suite',
  booking: 'https://reservations.hotelemporda.com/hotelemporda.com/es/availability?1=1&il_like=Suite',
  size: { w: 6.46, d: 5.9, h: 2.64 },
  extWall: 0.3,
  intWall: 0.1,
  slab: [-1.01, -1.55, 6.76, 6.2],
  builders: 'builders-suite.js',

  materials: {
    // white paint everywhere (plan round 3: the salon's walls are the bedroom's white, as salon-1 and lounge-1 show
    // them; the yellow 'salonWall' made the salon read cream-yellow), pale boards
    // bedroom walls read a cool white (door-1, bed-1: L 94-96 b -1)
    wall: () => pbr('PaintedPlaster017', { size: 4, color: '#f7f4f0', maps: ['normal', 'rough'], roughness: 0.94, normalScale: 0.015 }),
    // the salon's walls: the same white paint, but salon-1 shows them a warm off-white (far wall L 74 a 1 b 17, lounge-1
    // L 77 b 10) and the model's light does not give that warmth: pure white rendered L 93 b -1 there and the view
    // read blue-white (72 -> 66); the old '#d7c39c' read yellow. A light warm off-white: salon-1 72 -> 73, lounge 70
    // 17 Nov 2026, on the widened salon with a fresh bake: '#d6c8ae' read L 70 b 7 on salon-1's far wall (photo L 74
    // b 17), the grey-olive of the owner's note. '#e6cea0' reads L 72 b 14 there (dE 11 -> 4): salon-1 72 -> 76,
    // lounge 65 -> 66 (its wall, lit differently in that photo, then reads 6 b too warm)
    // round 5: with the flat baked light and occlusion of the paint patches (flatBake, top of this file)
    // Round 5: the blue lines fixed (flatBake), the side and proud walls show their paint where the bare wall used to
    // win: lounge-1 sees them near white (L 81-87 b 1-7; '#e6cea0' read b 17-21 there: lounge 67 -> 65) where salon-1's
    // far (facade) wall is L 74 b 17. Same paint, other light (the facade wall faces the room's warm floor and its
    // own window glare, the side walls take the window light across them: ASSUMED). One paint for every face read
    // either 74 / 69 ('#e8d6b4') or 73 / 71 ('#ecdcc4') for salon-1 / lounge: the facade and back walls keep
    // '#e6cea0' and the faces along x take '#ecdcc4' (sideColor)
    // 21 Nov 2026 (live look): the salon and lounge views showed the facade and back walls a khaki-olive (L 64 a 0 b 20)
    // where salon-1 has a warm greige (L 68 a 1-5 b 17) and lounge-1 a warm off-white (L 77 a 5 b 9). Two causes: the
    // occlusion map on the patches was the buried faces' (it darkened open wall by ~20 L: with a flat occlusion the same
    // paint read L 85 b 24, a yellow), and '#e6cea0' has no red in it (a 0 under the room's light = olive). The patches
    // are now their lit faces only (below), so the next ao bake gives them open-wall occlusion; tuned without the map
    // (as the stale bake shows it) to a warm greige: '#d0bba6' reads L 79 a 3 b 11 on salon-1's far wall, L 80 a 2 b 6
    // in the lounge; the faces along x '#e8ded3' (was '#ecdcc4', b 9 against lounge-1's L 87 b 2): L 83 a 1 b 2
    salonPaint: () => flatBake(pbr('PaintedPlaster017', { size: 4, color: '#d0bba6', maps: ['normal', 'rough'], roughness: 0.94, normalScale: 0.015 }), { lm: 0.27, ao: null, amb: 0.25, sideColor: '#e8ded3' }),
    ceiling: () => pbr('PaintedPlaster017', { size: 4, color: '#f8f6f1', maps: ['normal', 'rough'], roughness: 0.92, normalScale: 0.02 }),
    // warm honey boards with their joints, soft varnish sheen (tv-1, door-1, salon-1)
    floor: () => pbr('WoodFloor040', { size: 1.0, colorFile: 'color_pale.jpg', color: '#f4d2a6', roughness: 0.6, normalScale: 0.8, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    // a touch below pure white so the folds keep their shading under the neutral curve (a neutral '#e6e4df' was tried
    // against the photos' duvet b -1: it cooled the whole picture by 5-6 and cost bed-1/bed-2 2-3 points)
    // 21 Nov 2026 (by eye, owner's rule): '#e8d8be' made the duvets and pillows read butter-cream (bed L 87-89 b 10-11,
    // bedSide b 11) beside the photos' white bedding (bed-1 duvet L 86 a 2 b 5, pillows b 1-7). '#eae1d5' keeps the same
    // lightness, so the folds keep their shading, with the photos' slight warmth only ('#e8e2d9' read b 0-1: a touch cold)
    linen: () => pbr('Fabric062', { size: 0.06, maps: ['normal', 'rough'], color: '#eae1d5', roughness: 0.92, normalScale: 1.6, sheen: 0.5, sheenColor: '#ffffff', sheenRoughness: 0.5 }),
    // mahogany wainscot and nightstands (bed-1..4): deeper and redder than the standard rooms' sapele
    // glossy mahogany: grain at a real scale, varnish that catches the lamps (bed-1..4)
    wainscot: () => pbr('Wood026', { size: 0.6, rotate: true, grain: 0.75, color: '#9a5024', roughness: 0.4, normalScale: 0.7, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
    // 21 Nov 2026: the nightstands (and the wainscot's cap) are these two. Their mirror varnish (clearcoat 0.7 at 0.12)
    // showed the white walls in the tops and in the open shelf's inner sides, which read pale grey-pink (bed, bedSide)
    // where bed-1 and bed-3 show a red-brown top with a soft sheen and a dark shelf. A satin varnish (0.35 at 0.35)
    sapele: () => pbr('Wood026', { size: 0.6, rotate: true, grain: 0.7, color: '#9a5038', roughness: 0.6, normalScale: 0.9, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    sapeleH: () => pbr('Wood026', { size: 0.6, grain: 0.7, color: '#a05840', roughness: 0.6, normalScale: 0.9, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    // pale beech-maple TV wall and wardrobe (tv-1: L~67-79 a3 b14, not orange)
    maple: () => pbr('Wood095', { size: 1.4, rotate: true, colorFile: 'color_soft.jpg', color: '#cec6b8', roughness: 0.7, normalScale: 0.12, clearcoat: 0.25, clearcoatRoughness: 0.45 }),
    mapleH: () => pbr('Wood095', { size: 1.4, colorFile: 'color_soft.jpg', color: '#cec6b8', roughness: 0.68, normalScale: 0.12, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    // cream bathroom floor, not teal (bath2-1: L~67-71 a4-5 b11; '#e3d6c6' rendered L 86 in bath2: darker)
    bathFloor: () => pbr('Tiles107', { size: 2.4, color: '#c8b49a', roughness: 0.55, normalScale: 0.7, envMapIntensity: 0.5 }),
    bathWall: () => pbr('PaintedPlaster017', { size: 2, color: '#f4ebdc', maps: ['normal', 'rough'], roughness: 0.6, normalScale: 0.05 }),
    // the same paint on the bathrooms' paint patches (their outer walls), drawn over the bare walls (flatBake): their own baked
    // light reads right in bath1 and bath2 (the lit faces won there), so it is kept
    bathPaint: () => flatBake(pbr('PaintedPlaster017', { size: 2, color: '#f4ebdc', maps: ['normal', 'rough'], roughness: 0.6, normalScale: 0.05 }), { lm: null, ao: null }),
    // grey-brown wenge doors (salon-1 leaf L~35-75 a2 b7, bath1-1): not red
    wenge: () => pbr('Wood027', { size: 1.0, rotate: true, color: '#bcaaa0', roughness: 0.6, normalScale: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    // the door leaves themselves read a light warm grey (salon-1 leaf L~55-65 a~1 b~10, bath1-1): paler than the casings
    // 17 Nov 2026: salon-1's leaf is lit only round the knob (L 72 there, L 41-52 over the rest of it); at '#aaa6a0'
    // its two tiles read 20-29 L too light and failed the view. '#96908a' is the middle: tiles within 26, knob area
    // 16 L dark
    wengeLeaf: () => pbr('Wood095', { size: 1.2, rotate: true, colorFile: 'color_soft.jpg', color: '#96908a', roughness: 0.55, normalScale: 0.2, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
    // the salon door's knob (salon-1 enlarged): satin bronze neck (L 48 a 7 b 20 in the photo)
    knobBronze: () => std('#a07c56', 0.38, { metalness: 0.75 }),
    // 21 Nov 2026: the french doors' pine read a dark orange-brown (stile L 56 a 28 b 46) against salon-1's honey pine
    // (L 69-72, same hue): '#e8a86a' -> '#ffbe80' (L 62-64; brighter would bleach the grain)
    pine: () => pbr('Wood095', { size: 1.1, rotate: true, color: '#ffbe80', roughness: 0.6, normalScale: 0.5 }),
    pineH: () => pbr('Wood095', { size: 1.1, color: '#ffbe80', roughness: 0.6, normalScale: 0.5 }),
    mahogany: () => pbr('Wood026', { size: 0.8, rotate: true, grain: 0.65, color: '#96543c', roughness: 0.45, normalScale: 0.6, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    mahoganyH: () => pbr('Wood026', { size: 0.8, grain: 0.65, color: '#a05a42', roughness: 0.4, normalScale: 0.6, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
    // bright orange upholstery (lounge-1, salon-1)
    // orange velvet (lounge-1, salon-1): soft pile with a bright sheen on the rolls
    // lounge armchairs (salon-1, enlarged): bright orange velvet; `grain` keeps the weave from pulling the tint to brown
    // the coffee table's own wood (21 Nov 2026): salon-1 and lounge-1 show it a darker, plainer red-brown than the
    // panelling (legs L 28-30 a 20-22 b 16-22) with a glossy top that mirrors the window and is dark elsewhere; on the
    // shared mahogany its top read mauve (L 45 a 16 b 5: the room's reflection over the whole of it). The top lands cool
    // whatever its varnish or reflection strength (tried 0.45 env, 0.2 env, rougher: b stayed 1-2), so its albedo is
    // pushed orange ('#94501e': top L 37-43 a 14-17 b 4-8, a dark red-brown beside the legs' L 25 a 20 b 12)
    tableWood:() => pbr('Wood026', { size: 0.8, rotate: true, grain: 0.65, color: '#7a3e2a', roughness: 0.5, normalScale: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
    tableTop: () => pbr('Wood026', { size: 0.6, grain: 0.7, color: '#94501e', roughness: 0.6, normalScale: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.15 }),
    // 21 Nov 2026: '#ee6428' read a yellow, flat orange (seat L 59 a 45 b 49 in the salon view) against salon-1's
    // orange-red velvet (L 56 a 41 b 38); '#e96637' is that red-orange
    tufted: () => pbr('Fabric066', { size: 0.08, grain: 0.35, color: '#e96637', roughness: 0.85, normalScale: 1.2, sheen: 1.0, sheenColor: '#ffb07a', sheenRoughness: 0.35 }),
    // chair and armchair frames: darker and redder than the wall panelling (salon-1, bed-1)
    // 21 Nov 2026: '#6f3324' under a mirror varnish read a dark aubergine (front leg L 19 a 21 b 8 in the salon view)
    // where salon-1 shows a warm red-brown teak (L 29-40 a 33-40 b 32-33): '#8a3f22' with a satin varnish
    chairFrame: () => pbr('Wood026', { size: 0.8, rotate: true, grain: 0.65, color: '#8a3f22', roughness: 0.45, normalScale: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    chair: () => pbr('Fabric085', { size: 0.18, maps: ['normal', 'rough'], color: '#f0602a', roughness: 0.86, normalScale: 0.7, sheen: 0.32, sheenColor: '#f08a4a', sheenRoughness: 0.52 }),
    tuftBtn: () => std('#a8441e', 0.9),
    // muted teal / slate-blue velvet (bed-1..4): low sheen so the pile stays
    // muted instead of reading as saturated green under the neutral curve
    tealVelvet: () => pbr('Fabric066', { size: 0.05, maps: ['normal', 'rough'], color: '#69807c', roughness: 0.85, normalScale: 1.6, sheen: 0.35, sheenColor: '#9cb8b2', sheenRoughness: 0.35 }),
    blueVelvet: () => pbr('Fabric066', { size: 0.05, maps: ['normal', 'rough'], color: '#505a6c', roughness: 0.85, normalScale: 1.6, sheen: 0.2, sheenColor: '#9aa4b8', sheenRoughness: 0.35 }),
    // knitted navy throw (bed-1..4): coarse knit relief, soft sheen
    navyThrow: () => pbr('Fabric019', { size: 0.12, maps: ['color', 'normal', 'rough'], grain: 0.7, color: '#3e4e68', roughness: 1, normalScale: 3.0, sheen: 0.3, sheenColor: '#7f97c4', sheenRoughness: 0.55 }),
    // the floor lamp's drum shade. 21 Nov 2026: its glow 0.05 -> 0.6 (the engine scales it with the lamp's switch): with
    // the lamp's light now under the shade (lights.points, the floor lamp) the lit lamp stood at night as a dark brown
    // silhouette against its own bright wall; now it glows warm. By day it reads the cream of salon-1 as before
    shade: () => std('#fbf4e6', 0.95, { side: THREE.DoubleSide, emissive: '#ffe2b0', emissiveIntensity: 0.6 }),
    // backlit closed blind behind the glazing (white field, thin slat lines in front)
    // 21 Nov 2026: read cream (L 95 b 5) where salon-1's backlit blinds are white (L 98 b 0): '#f6efe2' -> '#f8f6f2'
    blindWhite:() => std('#f8f6f2', 0.9, { side: THREE.DoubleSide, emissive: '#fff8ee', emissiveIntensity: 0.22 }),
    // frosted green glass door (bath2-1: L 60-75 a -1..3 b 8-15 at its edge; '#dceae4' rendered L 97)
    // 21 Nov 2026 (owner: "why do doors have that green blue thing"): '#9fae9c' read as a flat mint-green panel under the
    // warm light; the photo's edge is a warm neutral (a -1..3, b 8-15), so a near-neutral satin glass at the same lightness
    frosted: () => new THREE.MeshPhysicalMaterial({ color: '#bdbdb3', transparent: true, opacity: 0.88, roughness: 0.35, envMapIntensity: 0.6 }),
    // the shelves read a deep teal edge-on (bath1-1 L 48 a -9, bath2-1 L 43 a -11 from their fitted cameras; #2d8c84 at
    // 0.7 read L 73-86)
    // 21 Nov 2026: '#145c55' read a bright saturated green-teal (bath1 shelf L 58 a -31, bath2 L 57 a -16) against the
    // photos' grey-teal (L 50 a -10 b -5, L 43 a -11): '#294745' reads L 50 a -15 / L 54 a -8 (also the shower door's and
    // the tub screen's edges)
    tealGlass: () => new THREE.MeshPhysicalMaterial({ color: '#294745', transparent: true, opacity: 0.9, roughness: 0.05, metalness: 0, clearcoat: 1 }),
  },

  // softer occlusion than the triple: the suite photos keep open, bright corners
  aoIntensity: 0.5,
  // a little more fill than the global grade (no baked light in this room)
  light: {
    night: { hemi: 0.05 },
    day: { hemi: 1.1, sun: 5.0, sky: 1.2, env: 0.8, spot: 0, down: 1.0, glow: 1.2, exp: 1.55, hemiSky: '#e8e4da', skyTint: '#ece5d8' },
  },
  // high-key photos: neutral tone curve keeps the white walls white (measured
  // wall ~230 sRGB in bed-1/2), small lens glare, none by day.
  // realistaNightGain 1.2 (light3, 14 Nov 2026, second pass after the grain fix): the baked night set beside the live
  // night from eight views (mean L per view and per ninth of the frame). The night lamps of suite.bake.json are far
  // dimmer than before (lampNightColors / downNightColors cut 4-30x; the bake's lightGamma 0.75 lifts every lamp's
  // spill, so a lamp's colour must fall ~1.33x as much as its light should) and the gain carries the reading spots,
  // which the recipe cannot set (bake.py fixes them at 10 W). Mean L of the baked night against live: bed +0, bedSide +1,
  // bedTv -2, bath1 -1, bath2 -0, door +4, salon +4, lounge -12. Still different: in the bedroom the bake lights the
  // wall above the beds and the live lamps the pillows and duvet (+/-15 L by region); the lounge's wall beside the desk
  // lamp, lit live, stays dark in the bake (the lamp's light is held inside its shade). Lights off at night within 1.3 L.
  // tools/out/light3/suite-night-*.jpg
  look: { tone: 'neutral', realistaTone: 'neutral', realistaExposure: 0.80, realistaAmbient: 0.5, realistaAmbientAO: 1, realistaNightGain: 1.2, glare: 0.4, glareDay: 0, halo: 0.45, haloDay: 0, haloDrop: 0.2, haloDist: 0.7 },
  // brightness of the baked light, matched to the hotel's photos (neutral-sky recipe, as Doble Superior)
  bakeGain: 4.0,

  walls: [
    // ONE exterior wall per side (plan round 3). They were split where the finish changed (S|S2, W|W2, E|E2, N|N2),
    // and the shell builder lengthens the first exterior wall at a free end by the wall thickness: every split
    // left 0.3 m of two coplanar wall faces with different paint, the dotted / hatched patches of the owner's
    // shots 15a (bedroom facade by the TV wall), 15c (tub bathroom), 15d (lobby). A room that needs another
    // finish gets a 2 mm `lining` on the wall instead.
    // facade: salon french door, reveal x 0.714..2.405 x 2.21 (salon-1, measured), and two bedroom french windows,
    // one by the TV wall (tv-1 only: assumed) and one by the headboard: its reveal arris x 6.156 (0.30 from the
    // corner), reveal head 2.20, pine frame top 2.07 set 0.11 in from the arris, as the salon's (bed-2 with the
    // round-3 camera, +-0.03); its width is not in any photo (>= 0.6): reveal 1.22 / frame 1.00 ASSUMED
    // (openings are measured from a: the salon's french door 0.714..2.405 from the side wall, the bedroom windows at
    // x 2.95..4.17 and 4.936..6.156 in the room)
    { id: 'S', a: [-0.71, 0], b: [6.46, 0], out: [0, -1], openings: [
      { from: 0.714, to: 2.405, bottom: 0, top: 2.21 },
      { from: 3.66, to: 4.88, bottom: 0, top: 2.21 },
      { from: 5.646, to: 6.866, bottom: 0, top: 2.21 },
    ] },
    // salon side window: its facade-side edge at z 0.40, top 2.50 (salon-1, +-0.05); its far edge is hidden by the
    // doorway reveal (>= 1.33): width 1.1 ASSUMED
    { id: 'W', a: [-0.71, 0], b: [-0.71, 5.9], out: [-1, 0], openings: [{ from: 0.4, to: 1.5, bottom: 0, top: 2.5 }] },
    // the headboard wall continued in a straight line behind the tub bathroom (ASSUMED)
    { id: 'E', a: [6.46, 5.9], b: [6.46, 0], out: [1, 0] },
    // corridor wall with the suite's door, straight opposite the bedroom door (x 2.86..3.70): you come in and the
    // bedroom door and the beds are ahead (plan round 3, docs/measurements/suite.md)
    { id: 'N', a: [-0.71, 5.9], b: [6.46, 5.9], out: [0, 1], openings: [{ from: 3.57, to: 4.41, bottom: 0, top: 2.03 }] },
    // salon | bedroom partition (TV wall face x 2.80, gauge), on to the bedroom's back wall.
    // Its facade end is embedded 0.1 m into the facade wall: ending flush at z 0 left its end face coplanar
    // with the facade inner face, a full-height z-fighting stripe left of the bedroom window.
    { id: 'PC', a: [2.75, -0.1], b: [2.75, 3.75] },
    // salon back wall (salon-1, from the edges of both doorway reveals with the exact camera, assuming a 0.10
    // wall): hall face z 3.04 +-0.10, salon face 2.94; doorway x 0.84..1.61 +-0.05. The camera stands 0.78 m
    // behind it, in a lobby, not in the doorway
    // (round 4: the salon side moved 0.71 west, so the doorway is x 0.07..0.90 in the room. Its left jamb re-read: in
    // salon-1 the white reveal is the band u 145..205 between the grey leaf and the side window's frame, both its
    // edges back-project to x 0.07 (old frame 0.78); round 3 had taken the window frame's edges, u 209/270, for it)
    { id: 'PS', a: [-0.71, 2.99], b: [2.7, 2.99], openings: [{ from: 0.78, to: 1.61, bottom: 0, top: 2.03 }] },
    // the salon's right wall in two planes (lounge-1, fitted: round 4): from the facade a recess 1.03 deep, the
    // partition's own face (x 2.70), with the maple TV panel and the TV unit in it; from z 1.03 to the back wall the
    // wall stands 0.29 proud (face x 2.41, +-0.05; recess depth +-0.1, it moves with where lounge-1's camera stood),
    // with the maple dado and the desk against it. What is inside it is not in any photo: a solid wall here (ASSUMED).
    // It runs 5 mm into the partition and 1 cm into the back wall, so no two wall faces share a plane
    { id: 'PST', a: [2.5575, 1.03], b: [2.5575, 2.95], t: 0.305 },
    // bedroom back wall (face z 3.65, gauge): door in the corner by the TV wall, opening x 2.86..3.70 (door-1)
    { id: 'PN', a: [2.8, 3.7], b: [6.46, 3.7], openings: [{ from: 0.06, to: 0.9, bottom: 0, top: 2.03 }] },
    // shower room: door facing the salon doorway across the lobby; from bath1-1's proportions (both casings in frame,
    // basin ~45 % of the width, leaf open ~95 deg reaching the basin wall) the basin wall is ~0.7 m behind the
    // doorway and the side wall at x ~1.88 (+-0.1; scale from the 0.70 doorway and 0.55 basin, ASSUMED sizes).
    // Door openings are 1 cm wider each side and 1 cm taller than their leaf: an opening exactly as wide as the
    // leaf put the casing's jamb face in the plane of the wall's reveal (same facing), the hatched door edges of
    // the owner's shots 15b (tub bathroom) and 15e (shower room)
    { id: 'PSR', a: [-0.76, 4.0], b: [1.24, 4.0], mat: 'bathWall', openings: [{ from: 0.89, to: 1.61, bottom: 0, top: 2.04 }] },
    // the basin wall is a partition (plan round 3): bath1-1 puts the basin ~0.7 m behind the doorway, and the open
    // leaf hides the room's -x side, where a 0.85 m passage leads past the partition to the shower behind it. The
    // store that stood there (no door, no photo) is gone: the shower room is 1.88 x 1.80 (ASSUMED behind the basin)
    { id: 'PSB', a: [0.19, 4.8], b: [1.24, 4.8], mat: 'bathWall' },
    { id: 'PB2', a: [1.22, 3.9], b: [1.22, 5.9], mat: 'bathWall' },
    // tub bathroom: frosted door from the hall (bath2-1: the door is at the side, WC and basin face it)
    { id: 'PB1', a: [4.4, 3.75], b: [4.4, 5.9], mat: 'bathWall', openings: [{ from: 1.34, to: 2.06, bottom: 0, top: 2.04 }] },
    // terrace side walls
    { id: 'TW', a: [-0.66, -1.55], b: [-0.66, -0.3], h: 1.1 },
    { id: 'TE', a: [6.41, -1.55], b: [6.41, -0.3], h: 1.1 },
  ],

  floors: [
    { rect: [-0.71, 0, 2.75, 2.99], mat: 'floor' },     // salon
    { rect: [2.75, 0, 6.46, 3.7], mat: 'floor' },       // bedroom
    { rect: [-0.71, 2.99, 2.75, 4.0], mat: 'floor' },   // lobby in front of the salon door
    { rect: [2.75, 3.7, 4.4, 4.0], mat: 'floor' },      // hall
    { rect: [1.22, 4.0, 4.4, 5.9], mat: 'floor' },
    { rect: [-0.71, 4.0, 1.22, 5.9], mat: 'bathFloor' },   // shower room (the store behind it is now its shower)
    { rect: [4.4, 3.7, 6.46, 5.9], mat: 'bathFloor' },
    { rect: [-0.71, -1.55, 6.46, -0.3], mat: 'terraceFloor' },
    { rect: [0.004, -0.3, 1.695, 0], mat: 'slab' },
    { rect: [2.95, -0.3, 4.17, 0], mat: 'slab' },
    { rect: [4.936, -0.3, 6.156, 0], mat: 'slab' },
  ],
  ceilings: [[-0.71, 0, 6.46, 5.9]],

  doorways: [
    [[0.85, 0.4], [0.85, -0.7]],      // salon french door
    [[3.56, 0.4], [3.56, -0.7]],      // bedroom french windows
    [[5.546, 0.4], [5.546, -0.7]],
    [[0.485, 2.65], [0.485, 3.35]],   // salon door
    [[3.28, 3.35], [3.28, 4.05]],     // bedroom door
    [[0.49, 3.7], [0.49, 4.35]],      // shower room
    [[4.1, 5.45], [4.8, 5.45]],       // bathroom
  ],
  walkable: [
    { rect: [3.4, 0.35, 4.15, 3.4], look: [6.46, 1.05, 1.9] },
    { rect: [-0.41, 2.4, 1.79, 2.75], look: [0.64, 1.0, 0] },
    { rect: [-0.41, 3.25, 1.79, 3.85], look: [0.49, 1.0, 0] },    // lobby: salon door ahead, shower room behind
    { rect: [1.44, 3.85, 4.2, 5.65], look: [3.28, 1.0, 3.7] },
    { rect: [0.29, 4.15, 0.89, 4.25], look: [0.51, 1.0, 4.8] },
    { rect: [4.6, 4.65, 5.5, 5.6], look: [6.46, 0.9, 5.3] },
    { rect: [-0.31, -1.25, 6.06, -0.5], look: [3.0, 0.7, -12] },
  ],

  furniture: [
    // ---- bedroom (x 2.8..6.46, z 0..3.65): headboard wall x 6.46 +-0.09 (round-3 refit, linked to door-1 by the
    // navy throw: docs/measurements/suite.md); everything on it moved with it (+0.16)
    // mahogany wainscot 0.75 high (door-1, fit 0.748 +-0.008): headboard wall, the back wall from the corner to the
    // door casing (x 3.76) (bed-3), and the facade return from the corner to the window reveal at x 6.156 (bed-2)
    { type: 'wainscot', pos: [6.46, 1.825], rot: -90, len: 3.65, h: 0.75 },
    { type: 'wainscot', pos: [5.11, 3.65], rot: 180, len: 2.70, h: 0.75, butt: [true, false] },
    { type: 'wainscot', pos: [6.308, 0], rot: 0, len: 0.304, h: 0.75, butt: [false, true] },
    // twin beds, 1.82 long (round-3 fit: the throw lies 1.10..1.60 from the headboard wall at 0.56 high, and
    // door-1's foot fold back-projects to x 4.62..4.70, i.e. 1.76..1.84 from the wall: old Spanish 90 x 180 beds,
    // not 1.95; low-medium confidence), head 4 cm off the wall; throw 0.50 deep, its foot edge 0.26 from the foot
    // The wall fittings are symmetric about z 2.11 (round-3 cameras, back-projected onto the wall, +-0.03): reading
    // spots 1.187 / 3.047; 3-gang plates centred 0.958 / ~3.25 at 0.636 high (bed-3: plate 0.855..1.061 x
    // 0.598..0.674; bed-1, bed-2: left edge 3.142), ON the wainscot, not above it (were 0.84); wall-hung nightstands
    // under them, the back one's end at 3.12-3.14 (bed-1), tops ~0.55 (bed-3; bed-1 reads 0.50: raised 7 cm on the
    // shared box). The beds are
    // NOT centred on them: the back bed's head leg stands on the floor at z 2.72 (bed-1) / 2.74 (bed-2), x 6.36-6.43,
    // so (legs 7 cm in from the side, as modelled) the beds stay at z 1.45 / 2.35 (tried centred at 1.66 / 2.56:
    // bed-1 / bed-2 3-5 points lower). The facade-side nightstand is kept clear of the bed (end 0.99; bed-3 reads
    // 1.03-1.10, depending on its assumed height)
    { id: 'bedA', type: 'suiteBed', pos: [6.42, 1.45], rot: -90, len: 1.82, seed: 2, throwMat: 'navyThrow', rumple: true, throwZ: 0, throwDepth: 0.5 },
    { id: 'bedB', type: 'suiteBed', pos: [6.42, 2.35], rot: -90, len: 1.82, seed: 5, throwMat: 'navyThrow', rumple: true, throwZ: 0, throwDepth: 0.5 },
    { type: 'nightstand', pos: [6.45, 0.78], rot: -90, y: 0.07 },
    { type: 'nightstand', pos: [6.45, 3.34], rot: -90, y: 0.07 },
    { type: 'socketPlate', pos: [6.435, 0.958], y: 0.636, rot: -90, modules: ['socket', 'socket', 'switch'] },
    { type: 'socketPlate', pos: [6.435, 3.25], y: 0.636, rot: -90, modules: ['socket', 'socket', 'switch'] },
    // orange chair in the corner by the window, turned into the room (bed-2: its seat front edge back-projects to
    // (5.60, 0.50)..(5.89, 0.87) at the 0.46 seat height, +-0.1; bed-1 agrees). Set 0.1-0.15 nearer the window than
    // that so the nightstand drawer opens past it (tools/interact-check.js). door-1 was shot from here: moved for it
    // (round 3: the rebuilt chair is 6 cm wider across the arms, so it stands 8 cm further from the nightstand)
    { type: 'chairArms', pos: [5.68, 0.38], rot: -58, frameMat: 'chairFrame' },
    // slatted luggage rack across the bed foot (bed-1, bed-2: its +z end rail's top corner fits at 1.80 +-0.13 from
    // the headboard wall, z 2.39 +-0.16; put just clear of the 1.82 m beds' foot). door-1 shows bare floor there:
    // moved for that shot (two photos against one)
    { type: 'luggageRack', pos: [4.16, 2.08], rot: 90 },
    // TV wall (door-1, fitted): built-in wardrobe z 1.455..2.683 (0.97 m of plain wall to the back corner),
    // box 0.46 deep, door tops 2.08; maple TV panel with its far end at z 1.281, top 2.20
    { type: 'closet', pos: [2.8, 2.069], rot: 90, len: 1.228, depth: 0.461, dh: 2.08, h: 2.64 },
    // panel: far end z 1.281 (door-1, fitted) and maple to door-1's right edge, which meets the TV wall at z 0.285:
    // >= 1.0 wide (was 0.66, an estimate); 1.0 used. TV set z 0.356..1.102 x 0.778..1.237 (door-1 back-projected
    // onto its screen plane, +-0.02): 0.75 x 0.46, centred 0.05 to the facade side of the panel's centre (was 0.62 x 0.37)
    { id: 'tv', type: 'suiteTvDesk', pos: [2.8, 0.781], rot: 90, ph: 2.2, pw: 1.0, tvW: 0.746, tvH: 0.46, tx: 0.052 },
    { type: 'lightBar', pos: [2.83, 0.781], y: 2.215, rot: 90, w: 0.75 },
    // radiator and wall spot: tv-1 shows them on the TV wall by the window, but with the measured panel end
    // (z 1.28) and desk there is no room before the facade (z 0, held): moved to the pier between the
    // bedroom windows (x 4.17..4.94; ASSUMED; tv-1 is probably another suite, docs/measurements/suite.md)
    // round 5: rebuilt from tv-1 (columnRadiator `r5`: cast sections 6 cm apart, on the floor, 0.10..0.74, valve right)
    { type: 'columnRadiator', pos: [4.55, -0.03], rot: 0, w: 0.55, wall: 'S', r5: { n: 11 } },
    // wall lamp rose embedded 12 mm into the wall so it reads attached (was coplanar, floating-looking)
    { type: 'wallCylinder', pos: [4.55, -0.012], y: 1.62, rot: 0, wall: 'S' },
    { type: 'skirting', pos: [2.8, 3.17], rot: 90, len: 0.96 },
    { type: 'skirting', pos: [2.8, 1.367], rot: 90, len: 0.176 },
    { type: 'skirting', pos: [2.8, 0.115], rot: 90, len: 0.23 },
    // bedroom french windows: pine frame 1.00 x 2.07 set 0.11 inside a white-lined reveal 1.22 x 2.21 (bed-2 for the
    // headboard-side one; widths ASSUMED; the TV-wall-side one ASSUMED alike)
    // round 5: rebuilt as the salon's door (frenchDoorR5 in builders-suite.js: roman blinds, hinges; no shutters, as no
    // photo shows the bedroom's: ASSUMED none; not clickable: the chair stands in the second one's swing)
    { type: 'pineDoor', pos: [3.56, -0.13], rot: 0, w: 1.0, h: 2.07, bars: 9, panel: 0.3, blind: true, wall: 'S', r5: { rw: 1.22, rd: 0.17 } },
    { type: 'revealLining', pos: [3.56, -0.08], rot: 0, w: 1.22, h: 2.21, fw: 1.0, fh: 2.07, wall: 'S' },
    { type: 'pineDoor', pos: [5.546, -0.13], rot: 0, w: 1.0, h: 2.07, bars: 9, panel: 0.3, blind: true, wall: 'S', r5: { rw: 1.22, rd: 0.17 } },
    { type: 'revealLining', pos: [5.546, -0.08], rot: 0, w: 1.22, h: 2.21, fw: 1.0, fh: 2.07, wall: 'S' },
    // bedroom door in the back corner: casing x 2.80..3.76, leaf top 2.03 (scale), casing top 2.09, hinges on the
    // TV-wall side, opens into the bedroom (door-1). Built SHUT as door-1 shows it (round 3: bed-1 and bed-2 were
    // shot from inside the room, in front of the back wall, and see neither the door nor its jamb; the click opens it)
    // white reveal and 6 cm face casings, as the salon doorway shows (salon-1)
    { type: 'hingedDoor', pos: [3.28, 3.7], rot: 180, w: 0.84, h: 2.03, mat: 'mahogany', knob: 'lever', flip: true, open: 0, swing: 86, reveal: 0.1, casing: [0.06, 0.06] },   // opens to 86 deg: the TV wall stops it
    { type: 'acGrille', pos: [3.28, 3.65], y: 2.42, rot: 180, w: 0.55 },
    // ---- salon (x -0.71..2.70, z 0..2.94; round 4: the salon side moved 0.71 west, every salon x below is the old
    // one minus 0.71: measured values are quoted in salon-1's old frame where the note says so)
    // french door: pine frame ~1.47 wide x 2.06 set in the white reveal x 0.004..1.695 x 2.21 (salon-1). salon-1
    // shows both glazed leaves shut with a white, backlit blind behind the glass and the dark lines in front of it,
    // as the bedroom windows: no terrace or railing reads through (the glass showed both)
    // round 5 (frenchDoorR5): leaves, blinds and hardware from salon-1; the outside shutters of lounge-1, built open
    // (folded on the facade; the left one only to 135 deg, where it meets the terrace's side wall: ASSUMED); a click
    // opens the leaves into the salon and shuts the shutters, lounge-1's state
    { type: 'pineDoor', pos: [0.85, -0.13], rot: 0, w: 1.47, h: 2.06, bars: 8, panel: 0.38, blind: true, wall: 'S', r5: { rw: 1.691, rd: 0.17, click: true, swing: 95, shutters: true, shutterOpen: [135, 180] } },
    { type: 'revealLining', pos: [0.85, -0.08], rot: 0, w: 1.691, h: 2.211, fw: 1.47, fh: 2.06, wall: 'S' },
    { type: 'pineDoor', pos: [-0.84, 0.95], rot: 90, w: 1.1, h: 2.5, bars: 10, panel: 0.38, blind: true, wall: 'W', r5: { rw: 1.1, rd: 0.17, rods: 9 } },
    // small column radiator in the facade corner, on the side wall before the side window (lounge-1, fitted camera:
    // its front back-projects to z 0.05..0.33, top ~0.80; +-0.1); salon-1 cannot see it behind the far armchair
    { type: 'columnRadiator', pos: [-0.68, 0.21], rot: 90, w: 0.3, h: 0.6, y0: 0.2 },
    // floor lamp in the facade corner: pole at x_img 0.345, shade ~1.5-1.9 high (salon-1)
    { type: 'floorLamp', pos: [-0.29, 0.25], h: 1.9 },
    // armchairs (salon-1, exact camera). Round 4: refitted on their key points (roll ends, arm ends, front feet,
    // seat corners) with the chair's own model, scale held at 1 (a free scale fits 0.94 / 1.04: the chairs are the
    // right size). The far one: 10 px rms at (0.72, 0.96) / 59 deg in salon-1's frame (was (0.66, 0.98) / 68).
    { type: 'armchair', pos: [0.02, 0.97], rot: 59 },
    // the near one fits at (0.095, 1.76) / 91 deg, where its back corner stands 7 cm into the far chair and its front
    // corner in the coffee table's rim: set 0.11 nearer the door, the nearest place clear of both (17 Nov 2026)
    { type: 'armchair', pos: [0.095, 1.87], rot: 91 },
    // coffee table: round 3, its two visible feet on the floor at (1.23, 1.13) and (1.48, 1.37) in salon-1's frame,
    // opposite legs: centre (1.36, 1.25), rim 0.37-0.38 high (a low side table)
    { type: 'coffeeTable', pos: [0.65, 1.25], r: 0.27, h: 0.38, mat: 'tableWood', topMat: 'tableTop' },   // 21 Nov 2026: straight legs and apron (coffeeTable, builders-suite.js)
    // maple dado on the proud part of the right wall, behind the desk (lounge-1: rail top ~0.83)
    { type: 'mapleDado', pos: [2.405, 1.985], rot: -90, len: 1.91, h: 0.81 },
    // maple table (round 4): its long side runs along x, its right end against the proud wall (lounge-1: the dado
    // meets its far edge, chairs on both long sides). Near-left corner (1.59, 2.17) and far edge z ~1.70 in salon-1's
    // frame (exact camera, top 0.75; the near edge at v 580, the far edge at v 545 where the chair back rises over it):
    // x 0.88..2.405 here, z 1.67..2.17 (0.50 deep)
    { type: 'parsonsTable', pos: [1.6425, 1.92], rot: 0, len: 1.525, depth: 0.5 },
    // salon-1: one chair tucked under the far side facing the room (seat under the table at x 1.84..2.04, z 1.6..1.96,
    // its back top at 0.82 just behind the far edge), the other pulled up on the near side, its seat corner at
    // (1.89, ~2.1), the rest behind the doorway casing (salon-1's frame)
    { type: 'chair', pos: [1.36, 1.75], rot: 0, frameMat: 'chairFrame' },
    { type: 'chair', pos: [1.41, 2.36], rot: 180, frameMat: 'chairFrame' },
    // radio with the desk lamp to its right, at the table's wall end (lounge-1); out of salon-1's frame
    { type: 'deskItems', pos: [1.95, 1.84], y: 0.75, rot: 0 },
    // TV corner in the recess (lounge-1): the maple panel fills the recess wall from the facade to the proud wall
    // (z 0..1.03), the low maple TV unit and the flat TV in front of it, the light bar along the panel's top
    // round 5: the unit's top at 0.80 and an older 0.72 x 0.50 set on it (lounge-1: the set read 0.2 m low; salonTv `r5`)
    { type: 'salonTv', pos: [2.7, 0.515], rot: -90, w: 0.83, tvW: 0.8, tvH: 0.47, turn: 30, r5: { top: 0.8, tvW: 0.72, tvH: 0.5 } },
    { type: 'lightBar', pos: [2.675, 0.515], y: 2.24, rot: -90, w: 0.6 },
    // salon door: doorway x 0.07..0.90 with white reveals and a 0.085 wenge casing on the hall face (salon-1). The
    // wenge leaf at the photo's left edge stands parallel to the wall with its round knob at the jamb: read as a
    // SLIDING leaf, slid open to the left (ASSUMED reading; a click slides it shut)
    { type: 'slidingLeaf', pos: [0.485, 3.04], rot: 0, w: 0.83, h: 2.03, mat: 'wengeLeaf', frameMat: 'wenge', casing: 0.085, knob: 'edge' },
    // red-brown panel on the hall side right of the salon door casing (salon-1 right edge; what it is: ASSUMED)
    { type: 'woodPanel', pos: [1.15, 3.04], rot: 0, w: 0.34, h: 2.1, mat: 'mahogany' },
    // ---- hall + entrance (plan round 3). The suite's door from the hotel corridor stands straight opposite the
    // bedroom door, 2.1 m away: the same dark leaf, casing and hardware as the bedroom door, which are the Triple's
    // corridor door's (ASSUMED: no photo shows this door). Shut; a click opens it into the hall
    { type: 'hingedDoor', pos: [3.28, 6.05], rot: 180, w: 0.84, h: 2.03, mat: 'mahogany', knob: 'lever', flip: true, open: 0, swing: 90, reveal: 0.3, casing: [0.06, 0.06], wall: 'N' },
    // ---- shower room (x -0.71..1.17, z 4.05..5.85; plan round 3, moved 0.71 west with the salon in round 4), door facing the salon doorway across the lobby
    // (bath1-1's mirror shows the salon's floor lamp and french door through it), leaf hinged on the -x jamb, open
    // inwards ~95 deg (bath1-1); basin centred on the door on a partition 0.7 m in, mirror x 0.90..1.59 (bath1-1);
    // the hydromassage shower (the hotel's text) behind the partition, reached by the passage the open leaf hides:
    // ASSUMED, no photo shows it
    { type: 'hingedDoor', pos: [0.49, 4.0], rot: 0, w: 0.7, h: 2.03, mat: 'wenge', open: 95, knob: 'lever' },   // its leaf reads L ~75 in bath1-1 (here L 38), but the pale 'wengeLeaf' took bath1 from 75 to 66 (whole picture warmer and lighter): kept
    // 19 Nov 2026 (owner: "why is the shower room like that"; no answer on the real plan, so an ordinary one, still a
    // GUESS): a 0.88 corner cabin stood behind the basin wall beside 0.85 x 1.8 m of empty floor. The shower is now a
    // walk-in one across the whole back of the room (1.88 x 1.0), column on the back wall, a glass door in the gap
    // between the side wall and the basin wall's end; the floor in front of that door is where one steps out
    { type: 'showerWalkIn', pos: [0.23, 5.895], rot: 180, w: 1.87, d: 1.04, colX: -0.37, door: [0.04, 0.935] },
    // mirror, shelf and make-up mirror placed from bath1-1's fitted camera (tools/out/bathcams/suite), the basin as the
    // gauge: mirror bottom 1.20 (was 1.17), shelf top 1.07 (was 1.015), x -0.33..+0.33; make-up mirror at x -0.42, 1.46
    { type: 'sink', pos: [0.51, 4.75], rot: 180, mirror: [0.69, 0.62], mirrorY: 1.2, shelf: [-0.326, 0.326], shelfY: 1.067, shelfT: 0.026, magnifier: true, magPos: [-0.421, 1.46] },
    { type: 'hairDryer', pos: [1.17, 4.13], y: 1.4, rot: -90 },
    // ---- bathroom with tub (x 4.45..6.46): bath across the left end, WC and basin side by side on the wall
    // facing the frosted door (bath2-1); sizes ASSUMED
    // round 5 (bath2-1): the tap end, its mixer, shower and screen at the east end beside the WC (they were at the door
    // end): bathtub `r5` in builders-suite.js. bath2-1 also puts the tub's end ON the east wall (it stands 0.18 off it);
    // moved there (dx 0.18) it came into bath2's frame much nearer and larger than in the photo (bath2 69 -> 68): the
    // view's camera, fitted to the wall's fixtures only, does not hold for things off that wall (REPORT.md, bath2).
    // Kept in place until that camera and the room behind it are refitted
    { type: 'bathtub', pos: [5.43, 3.75], rot: 0, len: 1.7, r5: { dx: 0, fixtures: 'right' } },
    // placed from bath2-1's fitted camera (tools/out/bathcams/suite), the basin (z 5.35, rim 0.86) as the gauge: flush
    // plate z 4.94, y 1.05 (WC was at 4.80); mirror 0.53 wide, z 5.13-5.66, bottom 1.18 (was 1.0 wide at 4.85-5.85,
    // 1.20); shelf z 5.12-5.65, top 1.05; make-up mirror left of the mirror at 1.35 (was 1.54)
    { type: 'toilet', pos: [6.46, 4.94], rot: -90, flushY: 0.989, plate: [0.075, 0.125] },
    { type: 'sink', pos: [6.46, 5.35], rot: -90, mirror: [0.53, 0.62], mirrorY: 1.183, mirrorX: 0.043, shelf: [-0.23, 0.3], shelfY: 1.051, shelfT: 0.022, magnifier: true, magPos: [-0.32, 1.35], towelRail: true, matW: 0.14 },   // bath2-1: a towel each side of the pedestal (the mat clears the WC)
    { type: 'hingedDoor', pos: [4.4, 5.45], rot: 90, w: 0.7, h: 2.03, mat: 'frosted', open: 80, knob: 'lever', frameMat: 'wenge' },
    // bathroom paint on both bathrooms' outer walls (the exterior walls are one white piece each: 2 mm coats)
    // 21 Nov 2026: every patch (here and the salon's below) is now its painted face only (the 7th value, paintPatches in
    // builders-suite.js): the buried back faces that spoiled the patches' baked light and occlusion (the round-5 note at
    // the top of this file) are gone, so the next bake can light them properly. Each wall is cut into rectangles that
    // share their corners (no T-junctions); the proud wall's end and face now meet at their corner (they left a 2 mm
    // slot there). NOT fixed by this: the thin light line down the facade over each edge of the french door's reveal
    // (salon, lounge). It is the end face of the wall piece beside the opening (buildWalls), drawn edge-on with the
    // engine's slope-scaled polygon offset, which pulls it through anything a few cm in front; the paler paint
    // (salonPaint) makes it fainter. A fix belongs in the engine (src/engine.js, wall offset): reported
    { type: 'paintPatches', pos: [0, 0], mat: 'bathPaint', patches: [
      [-0.71, 0, 4.05, -0.708, 2.64, 5.898, '+x'], [-0.708, 0, 5.898, 1.17, 2.64, 5.9, '-z'],    // shower room: side and corridor walls
      [6.458, 0, 3.75, 6.46, 2.64, 5.898, '-x'], [4.45, 0, 5.898, 6.458, 2.64, 5.9, '-z'],      // tub bathroom: east and corridor walls
    ] },
    // the salon's paint on its four walls, round the french door, the side window and the doorway (whose reveals
    // stay white, as salon-1 shows them)
    { type: 'paintPatches', pos: [0, 0], mat: 'salonPaint', patches: [
      // facade: beside the french door, and the band over it in three pieces
      [-0.708, 0, 0, 0.004, 2.21, 0.002, '+z'], [1.695, 0, 0, 2.698, 2.21, 0.002, '+z'],
      [-0.708, 2.21, 0, 0.004, 2.64, 0.002, '+z'], [0.004, 2.21, 0, 1.695, 2.64, 0.002, '+z'], [1.695, 2.21, 0, 2.698, 2.64, 0.002, '+z'],
      // side-window wall: beside the window, and the band over it
      [-0.71, 0, 0.002, -0.708, 2.5, 0.4, '+x'], [-0.71, 0, 1.5, -0.708, 2.5, 2.938, '+x'],
      [-0.71, 2.5, 0.002, -0.708, 2.64, 0.4, '+x'], [-0.71, 2.5, 0.4, -0.708, 2.64, 1.5, '+x'], [-0.71, 2.5, 1.5, -0.708, 2.64, 2.938, '+x'],
      // back wall: beside the doorway, and the band over it
      [-0.708, 0, 2.938, 0.13, 2.03, 2.94, '-z'], [0.90, 0, 2.938, 2.403, 2.03, 2.94, '-z'],
      [-0.708, 2.03, 2.938, 0.13, 2.64, 2.94, '-z'], [0.13, 2.03, 2.938, 0.90, 2.64, 2.94, '-z'], [0.90, 2.03, 2.938, 2.403, 2.64, 2.94, '-z'],
      [2.698, 0, 0.002, 2.7, 2.64, 1.028, '-x'],                                                                  // recess (partition)
      [2.403, 0, 1.028, 2.698, 2.64, 1.03, '-z'], [2.403, 0, 1.028, 2.405, 2.64, 2.938, '-x'],                   // proud wall: end, face
    ] },
    // ---- terrace
    { type: 'railing', pos: [2.875, -1.5], rot: 0, len: 7.17 },
    // terrace table and chairs removed (owner): bare terrace, railing kept
  ],

  // sharedCover off: the engine's one-double-duvet cover exists only at 1.95 m (its cloth simulation) and would come
  // out as a flat procedural sheet on these 1.82 m beds; each bed keeps its own simulated duvet and throw
  // apart: only the back bed moves (the facade-side nightstand ends at z 0.99, against bedA's side)
  beds: { ids: ['bedA', 'bedB'], together: [1.45, 2.35], apart: [1.45, 2.55], sharedCover: false },

  lights: {
    // reading spots at z 1.187 / 3.047, 1.021 high (door-1 + bed-1..3 joint fit, +-0.04 / 0.015)
    spots: [{ pos: [6.425, 1.187], y: 1.021, rot: -90 }, { pos: [6.425, 3.047], y: 1.021, rot: -90 }],
    downlights: [[4.6, 1.9], [0.64, 2.2], [3.1, 4.8]],
    points: [
      // 21 Nov 2026: the two bathroom fills, the lobby lamp and the floor lamp stood above 1.58 (0.6 of the height), where
      // the engine makes a point a wide downward spot with a small shadow map; at that width the map is too coarse for
      // the walls beside the light, which came out in horizontal stripes at night (bath2's every wall, bath1's door, the
      // salon's side wall and door leaf, the lounge's wall by the lamp; gone with ?quality=low, which turns those
      // shadows off). Brought down to 1.58 / 1.55 they are plain point lights without shadows: no stripes, the baths are
      // evenly lit at night (bath2 by day L 87 -> 91 against bath2-1's 92), and the floor lamp's light is now the lamp's
      // own (it lit the salon on the room's switch; the lamp's click now dims it) and also lights the wall and ceiling
      // above its shade, as an open drum shade does. Positions in plan unchanged; heights ASSUMED as before
      // bathrooms: dimmer ceiling fills with a falloff, as in the photos (the
      // full-strength downlights washed the walls flat and 10 L too bright)
      { pos: [0.24, 1.58, 4.4], color: '#ffdcb2', day: 0.5, night: 1.6, distance: 5 },
      { pos: [5.43, 1.58, 4.9], color: '#ffdcb2', day: 0.5, night: 1.6, distance: 5 },
      { pos: [6.06, 2.2, 2.11], color: '#ffd9a8', day: 0, night: 1.1, distance: 3 },   // night wash above the headboard
      // daylight fill off the salon side window: the armchairs sit in its light (lounge-1)
      { pos: [-0.36, 1.5, 0.95], color: '#eaf2ff', day: 0.9, night: 0, distance: 3.5 },
      // lobby ceiling lamp (assumed position): salon-1 shows the salon door leaf and the reveals lit from the lobby
      { pos: [0.49, 1.58, 3.55], color: '#fff0dc', day: 0.8, night: 1.0, distance: 3.5 },
      { pos: [-0.29, 1.55, 0.25], color: '#ffd59a', day: 0, night: 2.5, distance: 6 },
      { pos: [2.27, 1.15, 1.8], color: '#ffe0b0', day: 0, night: 1.2, distance: 3 },
    ],
    sunFrom: [2.8, 7.5, -7],
  },

  backdrop: {
    center: [3.23, -0.3], radius: 40, bottom: -16, height: 30, options: ['emporda'],
    picture: { distance: 7.2, height: 11, y: 2.15, fill: true },
    pictures: [
      { id: 'emporda', src: 'assets/views/emporda.jpg',
        credit: { es: 'Foto: Hotel Empordà', ca: 'Foto: Hotel Empordà', en: 'Photo: Hotel Empordà' } },
    ],
  },
  backdropView: 'terrace',

  views: {
    overview: { mode: 'dollhouse', pos: [9.9, 11.5, -3.8], target: [3.15, 0.2, 2.8] },
    // bed, bedSide, door, salon: the measured cameras of bed-1, bed-3, door-1, salon-1 (round 3 for the bedroom:
    // cameras.json pos/look and fov for bed; the plain refit for bedSide and door); bed-1 stands in the bedroom,
    // 8 cm in front of the back wall beside the door casing, salon-1 in the lobby
    bed: { pos: [3.712, 0.921, 3.567], look: [4.571, 0.921, 3.054], fov: 37.1 },
    bedSide: { pos: [4.451, 1.017, 0.519], look: [6.275, 0.958, 2.228], fov: 50.1 },
    // hand-set (tv-1 is another suite: no camera fits it). Round 3: from over the bed's foot, low, as tv-1 is shot: the
    // wardrobe left, the TV panel, the window right and the bed foot with its navy throw along the bottom (was higher
    // and further in, with no bed in the frame)
    // 21 Nov 2026: turned 9 deg towards the window (look z 0.7 -> 0.25), as tv-1 is composed: the plain wardrobe filled
    // the left 42 % of the frame and the radiator was cut by the edge; now wardrobe ~35 %, TV corner, window, wall lamp
    // and radiator all in frame (tv-1: wardrobe 33 %, TV corner, radiator, window). Same standpoint
    bedTv: { pos: [5.4, 1.0, 2.75], look: [2.8, 0.9, 0.25], fov: 52 },
    door: { pos: [5.727, 1.056, 0.416], look: [3.638, 1.071, 1.788], fov: 51.8 },
    // lounge-1, fitted in round 4 (tools/out/suite2/fitlounge3.py): the salon's left and right corners, the french
    // door reveal's right edge and head, the ceiling along the facade and along the TV recess, 1.5 px rms with the
    // camera held inside the salon (from z 2.82 to the back wall it fits within 0.3 px, with a longer lens further
    // back; the right wall comes out at 3.40-3.43 either way): a level camera 1.09 high against the back wall, just
    // right of the doorway, a 90 deg lens. lounge-1 shows the french door open (the click), not the default
    lounge: { pos: [0.944, 1.089, 2.92], look: [1.144, 1.08, 1.94], fov: 67.8 },
    salon: { pos: [0.509, 1.104, 3.822], look: [0.518, 1.104, 2.822], fov: 51.5 },
    // the bathroom photos' cameras, fitted to the basin, mirror and shelf (tools/out/bathcams/suite, level):
    // bath1-1 from the lobby through the shower-room door (rms 7.6 px), bath2-1 from inside the tub bathroom (rms 3.3 px)
    bath1: { pos: [0.478, 1.138, 3.395], look: [0.564, 1.138, 5.893], fov: 42.5 },
    bath2: { pos: [5.441, 1.056, 5.592], look: [7.802, 1.056, 4.769], fov: 56.8 },
    terrace: { pos: [-0.11, 1.55, -1.3], look: [1.89, 1.15, -0.25], fov: 66 },   // from the railing, back at the salon's door (looking out was a blank)
  },
  viewOrder: ['overview', 'bed', 'bedSide', 'bedTv', 'door', 'lounge', 'salon', 'bath1', 'bath2', 'terrace'],
  orbit: { minDistance: 5, maxDistance: 20 },

  photoDir: 'assets/photos/suite/',
  photos: {
    bed: ['bed-1.jpg', 'bed-2.jpg'],
    bedSide: ['bed-3.jpg', 'bed-4.jpg'],
    bedTv: ['tv-1.jpg'],
    door: ['door-1.jpg'],
    lounge: ['lounge-1.jpg'],
    salon: ['salon-1.jpg', 'salon-2.jpg'],
    bath1: ['bath1-1.jpg'],
    bath2: ['bath2-1.jpg'],
  },

  // named surfaces per photo (fractions of the photo, clean patches in both pictures); measured-camera photos are
  // keyed by photo name, the others by view
  // Regions re-aligned to the surfaces (materials pass): the fitted cameras sit a few cm off and the
  // bedding/armchair were moved between shots, so several old rects sampled a different surface in the
  // photo than in the 3D. bed-2 wainscot moved off the cushion onto the right-hand panel; bed-3 duvet left
  // of the throw edge; bath2 wall right of the mirror (off the magnifier). Unalignable / lighting-dominated
  // boxes removed: bed-1 throw (diagonal band offset), bed-1 wainscot (photo reading-spot wash L63 vs 3D
  // L26), bed-3 duvet (the throw/duvet boundary moves with the concurrent bedding rebuild — dE 58, cannot
  // be aligned tonight; bed-1/bed-2 foot-duvet regions are stable), bedTv throw (no throw in that view),
  // lounge table (radio/desk offset), lounge armchair (photo lit L76 vs 3D L49), salon-1 floor (the 3D
  // armchair stands over the photo's open floor), bedTv wall (hand-set view of another suite; the photo's
  // sunlit wall b26 vs the model's b11 is a light gap, not a material one). Before/after use these identical
  // final regions.
  compare: {
    'bed-1': [
      { name: 'wall', rect: [0.35, 0.10, 0.65, 0.35] },
      { name: 'duvet', rect: [0.30, 0.88, 0.45, 0.97] },
    ],
    'bed-2': [
      { name: 'wall', rect: [0.35, 0.15, 0.65, 0.40] },
      { name: 'wainscot', rect: [0.85, 0.62, 0.95, 0.70] },
      { name: 'duvet', rect: [0.42, 0.88, 0.55, 0.97] },
      { name: 'throw', rect: [0.32, 0.76, 0.45, 0.82] },
    ],
    'bed-3': [
      { name: 'wall', rect: [0.35, 0.15, 0.60, 0.35] },
      { name: 'wainscot', rect: [0.78, 0.62, 0.90, 0.68] },
      { name: 'throw', rect: [0.55, 0.85, 0.70, 0.95] },
    ],
    bedTv: [
      { name: 'wardrobe', rect: [0.03, 0.30, 0.15, 0.60] },
      { name: 'tvpanel', rect: [0.39, 0.12, 0.47, 0.17] },   // 21 Nov 2026: moved with the view's new heading (panel in both)
    ],
    'door-1': [
      { name: 'wall', rect: [0.00, 0.10, 0.05, 0.40] },
      { name: 'wardrobe', rect: [0.52, 0.30, 0.60, 0.60] },
      { name: 'wainscot', rect: [0.00, 0.65, 0.05, 0.75] },
    ],
    lounge: [
      { name: 'wall', rect: [0.45, 0.10, 0.60, 0.25] },
    ],
    'salon-1': [
      { name: 'wall', rect: [0.55, 0.08, 0.68, 0.18] },
      { name: 'leafL', rect: [0.02, 0.55, 0.08, 0.70] },
      { name: 'casingR', rect: [0.86, 0.30, 0.93, 0.60] },
      { name: 'armchair', rect: [0.20, 0.62, 0.30, 0.72] },
    ],
    // bathrooms: shot from the photos' fitted cameras (views bath1, bath2), so each box holds the same object in both
    bath1: [
      { name: 'wall', rect: [0.17, 0.47, 0.27, 0.74] },
      { name: 'mirror', rect: [0.31, 0.03, 0.68, 0.41] },
      { name: 'magnifier', rect: [0.19, 0.12, 0.27, 0.24] },
      { name: 'shelf', rect: [0.29, 0.578, 0.73, 0.598] },
      { name: 'basin', rect: [0.33, 0.86, 0.69, 0.94] },
      { name: 'tap', rect: [0.495, 0.71, 0.525, 0.79] },
      { name: 'leafR', rect: [0.77, 0.12, 0.89, 0.5] },
      { name: 'jambL', rect: [0.0, 0.12, 0.07, 0.9] },
    ],
    bath2: [
      { name: 'wall', rect: [0.28, 0.17, 0.38, 0.4] },
      { name: 'mirror', rect: [0.47, 0.04, 0.74, 0.34] },
      { name: 'magnifier', rect: [0.4, 0.21, 0.43, 0.27] },
      { name: 'shelf', rect: [0.42, 0.51, 0.75, 0.53] },
      { name: 'basin', rect: [0.35, 0.75, 0.73, 0.82] },
      { name: 'tap', rect: [0.54, 0.61, 0.57, 0.69] },
      { name: 'flush', rect: [0.333, 0.46, 0.362, 0.55] },
      { name: 'wc', rect: [0.15, 0.81, 0.32, 0.91] },
      { name: 'tub', rect: [0.0, 0.76, 0.24, 0.85] },
      { name: 'frosted', rect: [0.83, 0.12, 0.92, 0.9] },
      { name: 'towel-mat', rect: [0.365, 0.87, 0.42, 0.99] },
      { name: 'towel-bath', rect: [0.525, 0.955, 0.6, 0.995] },
    ],
  },

  hotspots: [
    { id: 'beds', pos: [5.5, 0.85, 1.9], view: 'bed', action: 'beds' },
    { id: 'reading', pos: [6.34, 1.1, 1.19], view: 'bedSide' },
    { id: 'tv', pos: [3.05, 1.0, 0.73], view: 'bedTv', action: 'tv' },
    { id: 'minibar', pos: [3.3, 0.4, 1.02], view: 'bedTv' },
    { id: 'safe', pos: [3.3, 1.2, 2.07], view: 'door' },
    { id: 'ac', pos: [3.28, 2.42, 3.6], view: 'door' },
    { id: 'lounge', pos: [0.04, 0.75, 1.5], view: 'lounge' },
    { id: 'desk', pos: [1.5, 0.85, 1.92], view: 'lounge' },
    { id: 'radio', pos: [1.95, 0.9, 1.84], view: 'lounge' },
    { id: 'shower', pos: [0.72, 1.3, 5.4], view: 'bath1' },
    { id: 'dryer', pos: [1.12, 1.4, 4.13], view: 'bath1' },
    { id: 'bath', pos: [5.43, 0.75, 4.1], view: 'bath2' },
    { id: 'toiletries', pos: [6.36, 1.08, 5.35], view: 'bath2' },
    { id: 'terrace', pos: [0.64, 1.3, -0.7], view: 'terrace', action: 'view' },
  ],

  text: {
    es: {
      name: 'Suite',
      facts: '28 m² · Máx. 2 personas',
      views: { overview: 'Vista general', bed: 'Dormitorio', bedSide: 'Cabecero', bedTv: 'Desde la cama', door: 'Armario y entrada', lounge: 'Salón', salon: 'Salón desde la puerta', bath1: 'Baño con ducha', bath2: 'Baño con bañera', terrace: 'Terraza' },
      hotspots: {
        beds: ['Camas juntas o separadas', 'Dos camas que se unen o se separan según prefieras. Pruébalo con el botón.'],
        reading: ['Focos de lectura', 'Un foco orientable a cada lado de la cama.'],
        tv: ['Televisión vía satélite', 'Pantalla plana con canales vía satélite y radio.'],
        minibar: ['Minibar', 'Bebidas frías siempre a mano.'],
        safe: ['Armario y caja fuerte', 'Armario empotrado con caja fuerte para tus objetos de valor.'],
        ac: ['Aire acondicionado', 'Climatización regulable desde la habitación.'],
        lounge: ['Salón independiente', 'Una segunda estancia con butacas y mesita, con vistas al Empordà.'],
        desk: ['Mesa y WiFi gratuito', 'Mesa de trabajo o para comer, con WiFi gratuito.'],
        radio: ['Radio', 'Música o noticias mientras te preparas.'],
        shower: ['Ducha de hidromasaje', 'Uno de los dos baños de Corian, junto al salón, con columna de hidromasaje.'],
        dryer: ['Secador de pelo', 'Siempre a mano en el baño.'],
        bath: ['Bañera', 'El segundo baño de Corian, con bañera y mampara.'],
        toiletries: ['Artículos de tocador', 'Artículos de tocador de cortesía en cada estancia.'],
        terrace: ['Terraza', 'Con vistas a la comarca del Alt Empordà.'],
      },
    },
    ca: {
      name: 'Suite',
      facts: '28 m² · Màx. 2 persones',
      views: { overview: 'Vista general', bed: 'Dormitori', bedSide: 'Capçal', bedTv: 'Des del llit', door: 'Armari i entrada', lounge: 'Saló', salon: 'Saló des de la porta', bath1: 'Bany amb dutxa', bath2: 'Bany amb banyera', terrace: 'Terrassa' },
      hotspots: {
        beds: ['Llits junts o separats', 'Dos llits que s’uneixen o se separen com prefereixis. Prova-ho amb el botó.'],
        reading: ['Focus de lectura', 'Un focus orientable a cada costat del llit.'],
        tv: ['Televisió via satèl·lit', 'Pantalla plana amb canals via satèl·lit i ràdio.'],
        minibar: ['Minibar', 'Begudes fresques sempre a mà.'],
        safe: ['Armari i caixa forta', 'Armari encastat amb caixa forta per als teus objectes de valor.'],
        ac: ['Aire condicionat', 'Climatització regulable des de l’habitació.'],
        lounge: ['Saló independent', 'Una segona estança amb butaques i tauleta, amb vistes a l’Empordà.'],
        desk: ['Taula i WiFi gratuït', 'Taula per treballar o menjar, amb WiFi gratuït.'],
        radio: ['Ràdio', 'Música o notícies mentre et prepares.'],
        shower: ['Dutxa d’hidromassatge', 'Un dels dos banys de Corian, al costat del saló, amb columna d’hidromassatge.'],
        dryer: ['Assecador de cabell', 'Sempre a mà al bany.'],
        bath: ['Banyera', 'El segon bany de Corian, amb banyera i mampara.'],
        toiletries: ['Articles de bany', 'Articles de bany de cortesia a cada estada.'],
        terrace: ['Terrassa', 'Amb vistes a la comarca de l’Alt Empordà.'],
      },
    },
    en: {
      name: 'Suite',
      facts: '28 m² · Up to 2 guests',
      views: { overview: 'Overview', bed: 'Bedroom', bedSide: 'Headboard', bedTv: 'From the bed', door: 'Wardrobe & entrance', lounge: 'Lounge', salon: 'Lounge from the door', bath1: 'Shower room', bath2: 'Bathroom', terrace: 'Terrace' },
      hotspots: {
        beds: ['Twin or double', 'Two beds, set together or apart as you prefer. Try it with the button.'],
        reading: ['Reading lights', 'An adjustable spotlight on each side of the bed.'],
        tv: ['Satellite TV', 'Flat screen with satellite channels and radio.'],
        minibar: ['Minibar', 'Cold drinks always at hand.'],
        safe: ['Wardrobe & safe', 'Built-in wardrobe with a safe for your valuables.'],
        ac: ['Air conditioning', 'Climate control adjustable from the room.'],
        lounge: ['Separate lounge', 'A second room with armchairs and a coffee table, looking out over the Empordà.'],
        desk: ['Table & free WiFi', 'A table to work or eat at, with free WiFi.'],
        radio: ['Radio', 'Music or news while you get ready.'],
        shower: ['Hydromassage shower', 'One of the two Corian bathrooms, next to the lounge, with a hydromassage column.'],
        dryer: ['Hair dryer', 'Always at hand in the bathroom.'],
        bath: ['Bathtub', 'The second Corian bathroom, with a bathtub and a glass screen.'],
        toiletries: ['Toiletries', 'Complimentary amenities for every stay.'],
        terrace: ['Terrace', 'Views over the Alt Empordà region.'],
      },
    },
  },
};
