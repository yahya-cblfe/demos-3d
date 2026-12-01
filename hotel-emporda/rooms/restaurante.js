// Room definition: Restaurante El Motel (Hotel Empordà, Figueres).
// Units: metres. x = across (0 = west facade), z = depth (0 = south garden
// facade, 11 = north wall), y = up. Ceiling 2.8 m.
//
// LAYOUT (from the 13 photos in assets/photos/restaurante; the handedness of
// each photo was checked against the plan):
//   Salón Josep Pla  x 0..4.8,  z 0..4.8   salon-1 looks south: three tall glazed
//                    doors ahead, floor-to-ceiling glazing on the left (west facade),
//                    a glazed partition with dark wood venetian blinds on the right.
//   Dining room      x 4.8..11, z 0..6.4   dining-1 looks south from the hall: a
//                    ribbon window with three plissé blinds ahead, glazed doors to
//                    the terrace on the right (east), and on the left the same glazed
//                    partition to the salon (deep sill with boxwood balls on this side).
//                    The beam across the top of dining-1 is the header over the wide
//                    opening between the hall and the dining room.
//   Rincón           x 0..3.6,  z 4.8..7.8 rincon-1 looks south: flagstone wall with
//                    sideboard and two vine sconces, windows with sheer roller blinds
//                    on the left (west), stained glass then ashlar on the right, close
//                    dark beams overhead.
//   Fireplace end    x 0..5.2,  z 7.8..11  fireplace-1 looks north: frosted double door
//                    on the left, fireplace on a flat wall, window on the right (west),
//                    so it is the same west-glazed room as the rincón, widened.
//   The rincón and the fireplace end are ONE space (MEASURED: fireplace-1's fitted camera
//   stands 5.35 m from the fireplace wall, 0.8 m from the flagstone wall, on open floor).
//   Bar              x 5.2..11, z 6.4..9.9  bar-1 looks north from the dining aisle: wide
//                    elliptical bar against teak panelling. The door with the glass panel is
//                    in the BAR'S BACK WALL (z 9.9), left of the teak alcove (OWNER, twice:
//                    not in the side wall); the service corridor runs behind that wall.
//                    Plain white return wall on the right.
//   table-1..5 are close-ups (desserts, fish, napkin, a waiter by the wood venetian
//   blinds). The "table" view is compared with table-1 (lead's decision, 12 Nov 2026):
//   table-3, the waiter with a tray in front of the louvres, shows no room a view can
//   match; table-1 is the only laid table seen as a place setting (white cloth, glasses,
//   bread plate, a raspberry millefeuille on a slate in the middle, bright glazing
//   behind). Its view sits at a bare cover of the dining room's back right table, which
//   carries the millefeuille, looking north-east at the terrace doors. Not matched: the
//   photo's dark area top right, which is WOOD VENETIAN BLINDS FULLY DOWN (round 3: table-3
//   shows the same red-brown louvres and ladder tapes fully down behind a laid table). Only
//   the salon has them and salon-1 shows them a quarter to a third down, which the model
//   follows; and a charcoal plate bottom right (unknown object).
//   dining-2 (the outdoor vermouth terrace with the wine press) has no indoor match
//   and is not mapped to a view.
// FOOD (from the dish photos; simple shaded models, not cut-outs; repeated parts instanced):
//   table-1 raspberry millefeuille on a black slate over a green board (kept, improved) on the
//   `table` view's table; table-2 strawberry tart on a round slate with a thread nest and a
//   chocolate curl on the dining front-left table; table-5 white fish on a green sauce with
//   zucchini, yellow wedges and mint at a far salon seat. table-3 (waiter) and table-4 (napkin)
//   show no dish: table-4's tan "Hotel Empordà" embroidery is on the napkins; table-3's tray is
//   not placed (no photo shows it on a table). Cutlery beside each cover (table-1, salon-1).
//   No bread, bottle or filled glass is added: no photo shows them on a set table.
//   Bar-2 details: stepped tea-box display, two silver cloche domes, a stirrer cup.
//   Hotspots dishDining / dishSalon / dishRincon fly to the `table` view (real dish photo).
// SCALED from the photos (chair seat 0.45 m, door 2.05 m; estimates, not fitted):
//   round tables Ø1.5 m (6 chairs) and Ø1.7 m (salon, 10 chairs, at z 1.95: its width
//   against the back wall's in salon-1 puts it there; Ø2.0 at z 2.3 filled the frame and
//   pushed chairs into both bottom corners where the photo has floor); ribbon-window sill
//   0.85 m, heads 2.45 m; the bar counter ~4.6 m wide; the rincón flagstone wall ~3.6 m
//   wide (sideboard 2.0 m).
// MEASURED through fireplace-1's fitted camera (docs/measurements/restaurante.md, 0.8 px;
//   gauge: fireplace wall z = 11, window wall x = 0, scale: door leaf 2.03 m). Each photo
//   edge is back-projected onto the plane it lies in (tools/out/restaurante/fp/cam.py):
//   - wall plane: door casing x 2.936 (right edge) to an assumed-symmetric 4.80, leaves
//     2.03 high, right leaf 3.075..3.867, panel above to 2.333, casing head 2.451; sketches
//     x 2.64..2.84 / 2.62..2.86; kitchen picture x 0.34..1.05, y 1.18..1.98.
//   - fireplace centre x 1.925; hearth front 0.41 off the wall (its floor line), top 0.135;
//     surround 1.064 wide, top 0.903, firebox 0.79 wide, 0.175..0.775.
//   - ASSUMED breast depth 0.40 (the photo is square-on and cannot give it): with it the
//     breast is 1.33 wide at the mantel and 0.52 at the ceiling, the mantel 1.64 long
//     (top 1.035, 0.05 thick), the portrait 0.55 x 0.70 at y 1.58. At the wall plane the
//     same angles give 1.46 / 1.81: every size on the breast scales with its depth.
//   - window: frame from the corner (z 10.99), sill 0.48..0.56 high, 0.215 deep, blind
//     down to 2.07; the meeting stiles at z 9.9..10.03 make it two sashes, about z 8.92..11
//     (the far end and the head 2.45 are assumed).
//   - fireplace table 0.6 square, 0.72 high, centre x 1.95, z 8.41 (from its four top
//     corners); its chairs set by eye against the projected photo. The cane chairs' back top ~0.78 and
//     arms ~0.62 (from their height above the seat pad, side-on at the table's distance).
//   - UNRESOLVED fireplace-1 / rincon-1 (listed, not averaged): from the hand-set rincon view
//     (z 10.6) rincon-1 shows tables at both bottom corners and open floor where fireplace-1
//     has its one table. Either the furniture was moved between the two shots, or rincon-1
//     was taken from nearer the flagstone wall with a wider lens (the joined tables' width
//     against the wall's suggests about z 8.3), with the fireplace table behind the
//     photographer. The model follows fireplace-1 (measured camera); tables at the hand-set
//     view's bottom corners are not modelled, as they would stand in fireplace-1's frame.
// CAMERAS: the photographers shot level from ~1.0–1.2 m (horizons read from each
//   photo); rincon-1 was read as ~1.6 m tilted 8° down, but the round-3 solver attempt
//   (not adopted) finds it nearly level (-2°); its height is not determined. Only fireplace-1 is measured.
//   Round 3 tried rincon-1 and salon-1 with the solver: neither is determined well enough to
//   adopt (docs/measurements/restaurante.md, "Round 3 camera attempts"). What they do show:
//   the flagstone wall is about as wide as high (~2.6 m, model 3.55) and the salon's doors'
//   head sits ~0.24 under the ceiling (now 2.55). Both want more depth than the 11 m plan.
// ROUND 3 (13 Nov 2026), each read off its photo:
//   salon-1: every salon blind is a wood venetian (tan, nearly closed on the garden side,
//   per-bay drops), the side glazing has wide teak posts, the table's one cloth is oatmeal
//   linen; bar-1: the door left of the bar is one oak leaf with a tall narrow clear light,
//   the counter stands in a teak-lined alcove (side panels ASSUMED 1.5 deep), the hood is
//   stainless, the soffit stands back over the counter, the bar view re-aimed to the photo's
//   framing (hand-set); fireplace-1: frosted door glass with the photo's grid of small squares,
//   opaque cane backs (the open weave aliased to olive), lighter seat pads and oak tops, a
//   lighter terrazzo body for the whole rincón + fireplace end ('terrazzoFire', a compromise with rincon-1);
//   table-1: the millefeuille rebuilt (thin pastry leaves, sugar-dusted top, 2.2 cm matte
//   drupelet raspberries; it read as a toy with glossy cherries).
// MATERIALS (round two, realism): CC0 ambientCG scans, recoloured to the photos —
//   flagstone Rocks025 (ochre/rust stones, dark joints from its roughness map, strong
//   normal), ashlar Bricks084, terrazzo Terrazzo019S (red-brown, clearcoat) with a
//   planar floor reflection (floorGloss), carpet Carpet012 (warm brown-mauve), teak
//   Wood030 (vertical, clearcoat). Sun low from the south-west.
// OUTSIDE (OWNER DECISION, 12 Nov 2026): nothing is shown through the windows, only the
//   engine's plain bright colour by day and dark by night (no garden pictures, no backdrop
//   panorama, no modelled plants). The photos do show a garden, so the window areas of
//   the views are a known gap that is not to be chased.
// PERFORMANCE: settled frames ≤ ~600 draw calls (busiest: entrance), ~430 in the rincón
//   (floor reflection pass), ≤ 1.4 M triangles incl. shadow passes: chairs, plates, glasses and
//   cutlery are instanced; the dishes and bar details are merged by material (compact()); each
//   builder merges its static meshes; point lights stay ≤ 1.6 m so the engine does not turn them
//   into shadowed spots.
//   Round 8 (18 Nov 2026, src/builders-restaurante.js only): 0.4-0.94 M -> 0.06-0.41 M triangles a frame on a desktop
//   (1366x768), 0.05-0.27 M on phones, for 0-100 more draw calls (entrance 413 -> 513, the most). Each table (the
//   rincón's pushed-together pair as one) is its own group, so views draw only the tables in front of them; chairs and
//   covers switch to a lighter model from 5 m (CHAIR_FAR, THREE.LOD; always on phones), bar bottles from 7 m; pads,
//   cloths, cutlery and the bar's boards lost triangles no view showed. Pictures: mean difference under 0.25 levels
//   per view; the visible change is the cloth's edge, now smooth where the old 96 x 96 grid left small lumps.
// ROUND 4 (13 Nov 2026), bar-1 re-read at full size and in crops (tools/out/restaurante4/):
//   the door stands in the bar's back wall beside the alcove, not in the east wall (owner's
//   second correction); the side wall is closed where it was. The bar's back wall plane is
//   z 9.9 (1.1 m in front of the fireplace wall): with that gauge the door's threshold lands
//   on the floor, its head and glass light run level (a frontal plane), the counter reads
//   4.1 m wide and the glass light 0.27 m: all as bar-1 shows. The alcove's left return is a
//   shallow full-height jamb (0.08 deep at x 9.75), the right a broad teak wall (z 8.16..9.9).
//   Canopy: thick glossy mahogany crescent (0.25 fascia) wider than the counter and standing
//   back over it, white pleated valance above up to the ceiling, white underside; hood copper;
//   three lit rows left / two right; counter staves glossier; every door leaf now hinged.
// ROUND 5 (14 Nov 2026), every view against its photo (docs/measurements/restaurante.md): Fresnel floor reflection, one
//   terrazzo, one velvet, the dining tables in the salon's linen, dining camera moved back, salon louvres, smaller
//   flagstones, sideboard, stained glass, table-1's charcoal plate, door frames, fireplace-end skirting, bar plinth step.
// ROUND 6 (17 Nov 2026): bar canopy, espresso machine, floor tone (tools/out/restaurante6/).
//   Canopy: bar-1's layers read down the centre column (photo rows: fascia 131-195, lit strip 196-220, band 223-262,
//   valance top ~75) fit only a DRUM with a RING round it, through the bar view's camera: an elliptical drum (front 0.25
//   off the back wall) with the pleated valance above and a mahogany band (1.99..2.18) below; round it a crescent ring
//   whose fascia (2.15..2.36, front 1.085 off the wall, 0.15 behind the counter's front) has a bullnose turning under,
//   and whose underside is recessed just above the lip and washed by a hidden LED strip (the bright crescent). Both end
//   at the back wall on the left and against the teak return wall on the right. Model rows now match the photo's.
//   Espresso machine (bar-2): two groups, glossy black swept side panels, dark brow with blue key lights, portafilters,
//   steam wands, drip tray with a wood front, cup tray and rail; scaled to bar-1 (~0.62 x 0.33 m); two black grinders
//   right of it; a dark panel in the recess behind it (bar-2; bar-1 reads L 36 there, the lit teak rendered L 48).
//   Floor: the terrazzo's clearcoat mirrored the engine's cool environment, washing every floor pale and blue
//   (fireplace-1: L 73 b 8 where the photo is L 61 b 29; without the environment L 47 b 35). The clearcoat is gone
//   (roughness 0.5); the floor's shine is the planar floorGloss alone, which shows the reflections the photos show.
//   In the rincón that reflection is scaled to 0.2 (a soft-edged zone of floorGloss): it mirrored the sideboard and
//   flagstone as a red glow (clean floor patch L 45 a 29 b 31 against rincon-1's L 36-39 a 16-19 b 14-22). The rincón
//   lamp is a shade less orange. NOTE: compare's rincón 'floor' box falls on the fireplace table and chair pads in the
//   3D (the UNRESOLVED camera above), so its number says little about the floor.
// ROUND 7 (17 Nov 2026): bar front, canopy's right end, bar floor, rincón camera (tools/out/restaurante7/REPORT.md).
//   Bar front: separate rounded boards in bar-1's wide / narrow rhythm (one fluted surface read flat), a thin dark top,
//   a band with a bead, and a studded black plinth with a deep rounded step (bar-1 read row by row at ~280 px/m).
//   Right of the bar: bar-1's skirtings put the white side wall at x ~4.95 and show a teak-lined recess behind the back
//   wall's plane there; the canopy's fascia runs into it (its right half is a spline, the left keeps its ellipse).
//   Bar floor: a near-neutral fill over it and a stronger floor reflection there (floorGloss zone); the one terrazzo is
//   a touch less red (bar-1 / fireplace-1 hue ~55 deg against 52).
//   Rincón: rincon-1's far wall (sideboard top row 496, floor line 645, wall top 140, corners at columns 275 / 895)
//   fits a LEVEL camera at 1.1 m about 5.6 m from the flagstone wall (184 px/m), not 1.6 m tilted down: refitted.
//   The fireplace table still stands in its frame (the UNRESOLVED note above).
// 21 NOV 2026 (tools/out/round21/restaurante/, before | after sheets ba-*.jpg; each change commented where it is made):
//   bar: the canopy's ring and drum come forward with the counter (owner's bartender aisle, 19 Nov) so the fascia stands
//   over the counter's front as in bar-1, and the bar view steps back the same 0.6 m; entrance view reframed from the
//   passage beside the counter's end (it looked down on the counter's dark top); counter top warm brown, not slate blue;
//   lamp shade smoked metal, its box brass-fronted. Rincón: angular flagstones of one ochre (were rounded "giraffe"
//   cells), the ashlar's blocks flush (mortar showed as slabs) with its ledge at ~1.0 m (ASSUMED from rincon-1), gourd
//   pewter vases with small sage leaves. Tables: the dining armchairs' pads are rounded cushions (were sharp boards);
//   napkins soft pads lying on the plates (were 2.8 cm boxes floating 1.4 cm up); table-1's millefeuille with three
//   cream layers, berries in touching pairs and the green only at the slate's ends.
// ASSUMED (to confirm on site): the overall plan and how the zones connect, the
//   depths of every room, the ceiling height (2.8 m), where the restaurant entrance is
//   (the bar's back-wall door), table positions behind the photographers, night lighting, the
//   rincón tables' size (taken as the fireplace table's: same model) and the hall table at
//   x 4.4 (in no photo).
import { pbr, std } from '../src/materials.js';
import * as THREE from 'three';
import { lumaPbr, napkinMat } from '../src/builders-restaurante.js';

const T = {
  views: {
    es: { overview: 'Vista general', entrance: 'Entrada', dining: 'Comedor', table: 'En la mesa', salon: 'Salón Josep Pla', bar: 'Bar', rincon: 'Rincón de piedra', fireplace: 'Chimenea' },
    ca: { overview: 'Vista general', entrance: 'Entrada', dining: 'Menjador', table: 'A taula', salon: 'Saló Josep Pla', bar: 'Bar', rincon: 'Racó de pedra', fireplace: 'Xemeneia' },
    en: { overview: 'Overview', entrance: 'Entrance', dining: 'Dining room', table: 'At the table', salon: 'Josep Pla Room', bar: 'Bar', rincon: 'Stone corner', fireplace: 'Fireplace' },
  },
};

const H = 2.8;

export default {
  id: 'restaurante',
  booking: 'https://www.hotelemporda.com/es/restaurantes/',
  size: { w: 11, d: 11, h: H },
  extWall: 0.2,
  intWall: 0.1,
  slab: [-0.25, -0.25, 11.25, 11.25],
  builders: 'builders-restaurante.js',

  materials: {
    // warm white plaster, as in every photo (no grey cast)
    // a touch of warm emissive stands in for the sunlit bounce of the photos (no GI here)
    wall: () => pbr('PaintedPlaster017', { size: 3, color: '#ffeedb', maps: ['normal', 'rough'], roughness: 0.93, normalScale: 0.05, emissive: '#fff0dc', emissiveIntensity: 0.05 }),
    ceiling: () => pbr('PaintedPlaster017', { size: 4, color: '#fdf6ea', maps: ['normal', 'rough'], roughness: 0.92, normalScale: 0.02, emissive: '#fff2e0', emissiveIntensity: 0.18 }),
    // mauve-taupe carpet of the dining room (dining-1) and the paler grey of the salon (salon-1)
    carpet: () => lumaPbr('Carpet012', { size: 0.5, target: '#6a4230', contrast: 1.1, normalScale: 1.2, roughness: 1 }),
    carpetLight: () => pbr('Carpet012', { size: 0.6, maps: ['normal', 'rough'], color: '#dec6bc', roughness: 1, normalScale: 0.6 }),
    // ONE polished terrazzo for the whole restaurant (round 5, the owner's one-version rule: the bar, the dining room
    // by owner decision, the rincón and the fireplace end are the same floor). Dark red-brown body with light and dark
    // chips (CC0 Terrazzo019S recoloured), set from bar-1's floor (L 52 a 29 b 45; fireplace-1 L 48-61, rincon-1 L 36).
    // The four near-copies it replaces (terrazzo, terrazzoFire, terrazzoBar, terrazzoBarWarm) all rendered L 55-80.
    // Round 6: no clearcoat (it mirrored the engine's cool environment over every floor, pale and blue), roughness 0.5
    // and a darker body; the polish is floorGloss's planar reflection. Round 7: a touch less red (#7a3e16 -> #7c4418): bar-1's
    // and fireplace-1's floors read at hue ~55 deg, the 3D's at ~52
    terrazzo: () => lumaPbr('Terrazzo019S', { size: 0.9, target: '#7c4418', contrast: 1.6, normalScale: 0.15, roughness: 0.5, maps: ['normal'] }),
    tablecloth: () => pbr('Fabric019', { size: 0.3, color: '#c6a693', roughness: 1, normalScale: 0.5, side: THREE.DoubleSide }),
    overcloth: () => pbr('Fabric019', { size: 0.16, color: '#f3f0ea', roughness: 1, normalScale: 0.22, side: THREE.DoubleSide }),
    // the salon table's one cloth is natural oatmeal linen, not white (salon-1: hanging part L 51 a 10 b 13 in shade)
    linen: () => pbr('Fabric019', { size: 0.16, color: '#d6c2a8', roughness: 1, normalScale: 0.35, side: THREE.DoubleSide }),
    napkin: () => napkinMat(),   // white linen with the tan "Hotel Empordà" embroidery (table-4)
    tableWood: () => pbr('Wood095', { size: 1.0, color: '#ffe8c2', roughness: 0.55, normalScale: 0.3 }),   // pale oak tops (fireplace-1 table top L 71: it rendered 58)
    // chairs: honey oak (dining) and pale ash (rincón)
    oak: () => pbr('Wood095', { size: 0.6, rotate: true, color: '#e9b77a', roughness: 0.5, normalScale: 0.3 }),
    ash: () => pbr('Wood095', { size: 0.6, rotate: true, color: '#f2cf9c', roughness: 0.6, normalScale: 0.3 }),
    // chair velvet: mid grey with a paler nap (salon-1, dining-1); `grain` keeps the weave scan from multiplying the
    // tint down to near-black, which is how it rendered
    velvet: () => pbr('Fabric066', { size: 0.1, grain: 0.35, color: '#4a4744', roughness: 1, normalScale: 0.8, sheen: 0.7, sheenColor: '#c4c0bc', sheenRoughness: 0.5 }),
    // (round 5: the salon's and the dining room's armchairs are the same chair, one velvet: warm charcoal whose nap
    // catches the light, as both photos show: dining-1's pads read L 25 (rendered 44), salon-1's sunlit backs mid grey.
    // 'velvetDark' is gone)
    caneSeat: () => pbr('Fabric066', { size: 0.1, grain: 0.35, color: '#a9adb3', roughness: 1, normalScale: 0.7, sheen: 0.3, sheenColor: '#c4c8d0', sheenRoughness: 0.6 }),
    china: () => std('#fbfbf8', 0.15),
    stoneware: () => std('#5e5d5a', 0.55, { side: THREE.DoubleSide }),   // table-1's charcoal plate
    // window and door glass: a faint unlit tint. The shared glossy glass caught each point light as a
    // hard white dot in the middle of the panes (owner: "bugging" light on the windows)
    glass: () => new THREE.MeshBasicMaterial({ color: '#eef4f2', transparent: true, opacity: 0.1, depthWrite: false }),
    crystal: () => new THREE.MeshPhysicalMaterial({ color: '#f2f7f7', transparent: true, opacity: 0.28, roughness: 0.02, depthWrite: false, envMapIntensity: 2 }),
    rose: () => std('#e01848', 0.6),
    potWhite: () => std('#f2f0ea', 0.4),
    potTerracotta: () => std('#b9714b', 0.85),
    boxwood: () => pbr('Fabric062', { size: 0.08, color: '#5f8a3a', roughness: 0.95, normalScale: 2.5 }),
    eucalyptus: () => std('#7f9a88', 0.8, { side: THREE.DoubleSide }),
    // reddish teak window frames and plissé blinds glowing tan in the sun (dining-1, salon-1)
    windowWood: () => pbr('Wood095', { size: 0.8, rotate: true, color: '#e8a24e', roughness: 0.45, normalScale: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    // dining-1's plissé in the sun: a pinkish tan (photo RGB about 195/155/132), not yellow (round 5)
    pleated: () => new THREE.MeshStandardMaterial({ color: '#d4ae98', emissive: '#a8806e', emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide }),
    blind: () => pbr('Wood026', { size: 0.8, color: '#8a4a26', roughness: 0.55, normalScale: 0.3, side: THREE.DoubleSide }),
    // the salon's sunlit louvres on the garden side (salon-1): nearly closed, a warm tan with the sun through them
    // round 5: salon-1's louvres read pinkish tan (far doors RGB 205/162/137, left 184/142/116), not orange (137/93/53)
    blindLit: () => pbr('Wood026', { size: 0.8, color: '#e2b8a0', emissive: '#c08868', emissiveIntensity: 0.55, roughness: 0.6, normalScale: 0.3, side: THREE.DoubleSide }),
    // salon-1's window on the right, seen from its shaded side: red-brown slats with the daylight coming through and
    // between them (the area reads RGB about 176/139/112 in the photo; the plain dark `blind` read 123/100/85 and the
    // sunlit tan of the garden side made it a pink panel)
    blindShade: () => pbr('Wood026', { size: 0.8, color: '#b87650', emissive: '#7a4630', emissiveIntensity: 0.5, roughness: 0.6, normalScale: 0.3, side: THREE.DoubleSide }),
    tape: () => std('#5a3420', 0.9),
    sheer: () => new THREE.MeshStandardMaterial({ color: '#f1ece2', emissive: '#f4efe6', emissiveIntensity: 0.7, transparent: true, opacity: 0.55, roughness: 0.95, side: THREE.DoubleSide, depthWrite: false }),
    cord: () => std('#e8e2d6', 0.9),
    sill: () => std('#ece6db', 0.35),
    breastShadow: () => new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.12, depthWrite: false }),
    mantelWood: () => pbr('Wood095', { size: 1.0, color: '#d9a46a', roughness: 0.5, normalScale: 0.4 }),
    frameNearBlack: () => std('#2a201a', 0.5),
    // the chimney breast: the same plaster, a shade warmer (fireplace-1)
    breast: () => pbr('PaintedPlaster017', { size: 3, color: '#ecdecb', maps: ['normal', 'rough'], roughness: 0.93, normalScale: 0.05 }),
    // dark brown varnished sill of the fireplace window (fireplace-1: L 31 a 12 b 20); dimmer reflections, the glossy
    // version took the sky's blue
    sillWood: () => pbr('Wood026', { size: 0.9, grain: 0.6, color: '#8a5a34', roughness: 0.6, normalScale: 0.3, envMapIntensity: 0.4 }),
    sandstone: () => pbr('PaintedPlaster017', { size: 0.8, color: '#ead2a6', roughness: 0.95, normalScale: 1.2 }),
    travertine: () => pbr('PaintedPlaster017', { size: 0.6, color: '#cdbb9c', roughness: 0.7, normalScale: 1.4 }),
    // the ashlar's joints: rincon-1 shows them tight and light, a sandy mortar a shade under the stone (21 Nov 2026; it
    // was a mid grey-brown that read as dark slabs where blocks stood back)
    mortar: () => std('#b9a284', 1),
    soot: () => std('#221e1b', 1),   // sooty firebrick, dark grey-brown as in fireplace-1 (not pure black)
    ironBlack: () => std('#1b1b1b', 0.45, { metalness: 0.4 }),
    frameWood: () => std('#8a5a33', 0.6),
    // the frosted door's frames and the sketches' frames (fireplace-1: door stile RGB 157/97/47, casing 100/69/47): without
    // `grain` the dark Wood026 scan multiplied this down to near-black red (66/19/3); round 5
    frameDark: () => pbr('Wood026', { size: 0.9, rotate: true, grain: 0.55, color: '#b0743e', roughness: 0.55, normalScale: 0.3 }),
    whiteFrame: () => std('#f4f2ee', 0.6),
    passepartout: () => std('#f7f3ea', 0.9),
    mountTaupe: () => std('#c4ad92', 0.9),
    matGrey: () => std('#8a8680', 0.9),
    glassFrost: () => std('#dcd8d0', 0.5),
    brass: () => std('#b8935a', 0.35, { metalness: 0.8 }),
    darkWood: () => pbr('Wood026', { size: 0.9, grain: 0.55, color: '#a05a30', emissive: '#5a2c1a', emissiveIntensity: 0.3, roughness: 0.35, normalScale: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    darkWood2s: () => pbr('Wood026', { size: 0.9, color: '#6a3820', roughness: 0.6, normalScale: 0.4, side: THREE.DoubleSide }),
    walnut: () => pbr('Wood026', { size: 0.9, color: '#b06a40', roughness: 0.45, normalScale: 0.3 }),
    doorOak: () => pbr('Wood095', { size: 0.8, rotate: true, color: '#b07a46', roughness: 0.5, normalScale: 0.3 }),   // bar-1's door: mid-brown oak
    walnutDark: () => pbr('Wood026', { size: 0.9, color: '#5a301c', roughness: 0.6, normalScale: 0.3 }),
    // the bar's teak: warm orange-brown, varnished (bar-1, bar-2)
    // varnished teak, strong grain (CC0 Wood030), vertical on the staves and panelling
    barWoodV: () => lumaPbr('Wood030', { size: 0.8, rotate: true, target: '#b86630', contrast: 1.5, normalScale: 0.6, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide }),
    barWoodH: () => lumaPbr('Wood030', { size: 0.8, target: '#7a4018', contrast: 1.5, normalScale: 0.6, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide }),
    barWoodDeep: () => lumaPbr('Wood030', { size: 0.8, target: '#4a2410', contrast: 1.5, normalScale: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
    // bar-1: the counter staves are darker and glossier than the alcove panelling; the soffit fascia is a thick
    // glossy mahogany with strong specular highlights
    barStave: () => lumaPbr('Wood030', { size: 0.8, rotate: true, target: '#ad6232', contrast: 1.5, normalScale: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }),
    mahogany: () => lumaPbr('Wood030', { size: 0.8, target: '#8a5028', contrast: 1.4, normalScale: 0.4, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide }),
    barGroove: () => std('#4a2814', 0.8),
    // 21 Nov 2026: seen from near the counter (the entrance path, bar-2's angle) the top read slate blue-grey (~88/88/95
    // whatever its colour: a red test colour came out 210/85/94): at a grazing angle its gloss mirrors the engine's
    // pale, cool environment, whose strength is the scene's (envMapIntensity has no effect here). bar-2 shows a dark warm
    // brown top whose reflections are the warm bar round it. The base layer's reflection is now tinted that warm brown
    // (specularColor, 0.65) and the clear coat nearly gone (0.6 -> 0.08): the top reads dark polished wood
    barTop: () => pbr('Wood026', { size: 0.9, grain: 0.6, color: '#5a2e16', roughness: 0.25, normalScale: 0.2, clearcoat: 0.08, clearcoatRoughness: 0.12, specularColor: '#bb7e4c', specularIntensity: 0.65 }),   // bar-1: a dark warm-brown polished top (it multiplied to near-black blue); round 5
    shelfGlow: () => new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffc070', emissiveIntensity: 1.6 }),
    // 21 Nov 2026: contrast 0.6 -> 1.0: rincon-1's blocks show a rough sandstone grain across each face; at 0.6 they read
    // as flat painted panels
    ashlarStone: () => lumaPbr('Concrete034', { size: 0.7, target: '#ffffff', contrast: 1.0, normalScale: 0.9, roughness: 0.85 }),
    plinth: () => std('#151413', 0.7, { side: THREE.DoubleSide }),
    niche: () => new THREE.MeshStandardMaterial({ color: '#9a5c30', emissive: '#d07a38', emissiveIntensity: 0.5, roughness: 0.5 }),
    bottleGlass: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2 }),
    bottleLabel: () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }),
    copper: () => std('#c27a4c', 0.3, { metalness: 0.85, side: THREE.DoubleSide }),
    // the lamp box's hammered bronze (bar-2: dark warm brown; it was an olive khaki, 21 Nov 2026)
    bronze: () => std('#6e4c2e', 0.45, { metalness: 0.6, envMapIntensity: 0.5 }),
    silver: () => std('#c9c9c6', 0.3, { metalness: 0.9 }),
    // the bar lamp's shade (bar-1, bar-2): a smoked bronze-silver metal cone, mid to dark with bright streaks; the pale
    // metal mirrored the engine's white environment and read as a white paper shade (21 Nov 2026)
    silverShade: () => std('#a08c78', 0.3, { metalness: 0.65, envMapIntensity: 0.3, side: THREE.DoubleSide }),
    shade: () => new THREE.MeshStandardMaterial({ color: '#fbf6ec', emissive: '#ffe2b0', emissiveIntensity: 0.35, roughness: 0.9, side: THREE.DoubleSide }),
    pleat: () => new THREE.MeshStandardMaterial({ color: '#f7f4ee', emissive: '#ffe2b4', emissiveIntensity: 0.95, roughness: 0.85, side: THREE.DoubleSide }),
    // round 6: the bar canopy's recessed underside, washed by the LED strip behind the fascia's lip (bar-1: the bright
    // near-white crescent between the fascia and the drum's band)
    cove: () => new THREE.MeshStandardMaterial({ color: '#fbf6ee', emissive: '#fff1dc', emissiveIntensity: 0.9, roughness: 0.9, side: THREE.DoubleSide }),
  },

  // bright daylight on every side, as in the photos
  // Neutral tone mapping: keeps the photos' near-white walls warm instead of greyed (engine `look`)
  look: { tone: 'neutral', glare: 0.4, glareDay: 0.1, halo: 0.3 },

  light: {
    day: { hemi: 0.68, sun: 8.0, sky: 1.1, env: 0.5, spot: 2.6, glow: 1.2, exp: 1.08 },
  },

  walls: [
    // south facade: the salon's three tall glazed doors, the dining room's ribbon window
    { id: 'S', a: [0, 0], b: [11, 0], out: [0, -1], openings: [
      { from: 0.65, to: 4.05, bottom: 0.02, top: 2.55 },   // salon-1: the doors' head is ~0.24 below the ceiling line (2.55 with the 2.8 ceiling)
      { from: 5.3, to: 10.3, bottom: 0.85, top: 2.45 },
    ] },
    // east facade: glazed doors to the terrace (dining). The bar's door is NOT here (owner, twice): it stands in the
    // bar's back wall beside the alcove; this wall is closed where the door used to be (bar-1)
    { id: 'E', a: [11, 0], b: [11, 11], out: [1, 0], openings: [
      { from: 0.5, to: 4.7, bottom: 0.02, top: 2.45 },
    ] },
    // the bar's back wall (bar-1): the wall the bottles stand against, 1.1 m in front of the north wall: the service
    // corridor runs behind it (daylight and a white stair rail show through the door's light). The door is in THIS
    // plane, left of the teak alcove (photo left = +x): leaf x 9.97..10.62, head 2.0. Read off bar-1 by back-projection
    // through the re-aimed bar view (level camera, gauge: this wall z = 9.9, door threshold on the floor)
    // round 7: it ends at the alcove's right edge (x 5.65): right of it the teak-lined recess runs back to the north wall
    { id: 'B', a: [11, 9.9], b: [5.65, 9.9], out: [0, 1], ext: [true, false], openings: [
      { from: 0.38, to: 1.03, bottom: 0, top: 2.0 },
    ] },
    // the corridor's left wall, behind the bar's back wall
    { id: 'B2', a: [9.9, 9.9], b: [9.9, 11] },
    // north: the frosted double door beside the fireplace. Openings count from x = 11: the hole inside the casing
    // is x 2.979..4.755 (fireplace-1: right casing edge 2.936-2.979, panel top 2.333; the left half is assumed symmetric)
    { id: 'N', a: [11, 11], b: [0, 11], out: [0, 1], openings: [{ from: 6.245, to: 8.021, bottom: 0, top: 2.333 }] },
    // west facade: rincón / fireplace windows, the salon's floor-to-ceiling glazing
    { id: 'W', a: [0, 11], b: [0, 0], out: [-1, 0], openings: [
      // fireplace window (fireplace-1): its frame starts at the corner (z 10.99), sill top 0.56; the far end
      // (z 8.92: two equal sashes either side of the meeting stiles at z 9.9-10.03) and the head are assumed
      { from: 0.01, to: 2.09, bottom: 0.56, top: 2.45 },
      { from: 3.4, to: 6.0, bottom: 0.85, top: 2.4 },
      { from: 6.4, to: 10.8, bottom: 0.02, top: 2.55 },
    ] },
    // salon / dining glazed partition, with the door between them
    { id: 'P1', a: [4.8, 0], b: [4.8, 6.35], openings: [
      { from: 0.35, to: 3.55, bottom: 0.85, top: 2.45 },
      { from: 3.85, to: 4.65, bottom: 0, top: 2.1 },
    ] },
    // salon / rincón (flagstone on the rincón side)
    { id: 'P2', a: [0, 4.8], b: [4.75, 4.8] },
    // rincón east wall (stained glass, ashlar)
    { id: 'R1', a: [3.6, 4.85], b: [3.6, 8.4] },
    // hall / dining: the wide opening with a header beam (top of dining-1 and bar-1)
    { id: 'P3', a: [3.65, 6.4], b: [11, 6.4], openings: [{ from: 1.25, to: 7.3, bottom: 0, top: 2.45 }] },
    // the white return wall right of the bar (bar-1). Round 7: back-projected through the bar view's level camera
    // (gauge: the door threshold on the floor at z 9.9), the skirtings on the photo's right put this wall at x ~4.95-5.0,
    // not 5.7: the white plaster's skirting runs x 4.98 at z 9.2 to 4.91 at z 9.9 (rows 740 / 700), and the teak beyond it
    // runs back to a corner at about z 11 (rows 695 -> 650, higher than the door threshold, so DEEPER than the back wall).
    // So right of the alcove (x 5.0..5.65) there is a teak-lined recess back to the north wall, and the canopy's fascia
    // runs into it (its right tip, bar-1). The old wall (x 5.7, z 8.16..9.9, all teak) put its skirting on rows 700-810.
    // Where the wall begins (z 8.6) is a GUESS: bar-1 shows it only from z ~9.05 back; it starts past the hall passage.
    { id: 'P4', a: [4.95, 8.6], b: [4.95, 11] },
  ],

  floors: [
    { rect: [0, 0, 4.8, 4.8], mat: 'carpetLight' },
    // OWNER DECISION (12 Nov 2026): the dining room floor is the same polished terrazzo as the bar,
    // shining the same way. Do not change it back to carpet.
    { rect: [4.8, 0, 11, 6.4], mat: 'terrazzo' },
    { rect: [0, 4.8, 4.8, 6.4], mat: 'terrazzo' },   // the rincón and the fireplace end are one space: one floor (no seam at z 6.4)
    { rect: [0, 6.4, 5.2, 11], mat: 'terrazzo' },
    { rect: [5.2, 6.4, 11, 11], mat: 'terrazzo' },
  ],
  ceilings: [[0, 0, 11, 11]],

  doorways: [
    [[4.35, 4.25], [5.25, 4.25]],     // salon <-> dining (the glazed door in the partition)
  ],
  // The free floor of every zone, kept ~0.3 m off the walls; tables (cloth or top) are left out so a
  // guest walks round them, between the chairs. Zones overlap or face each other within 0.9 m across
  // each real opening: salon -> dining (door), dining -> hall/bar (the wide opening under the header),
  // hall -> fireplace end (open past the rincón's east wall) -> rincón aisle.
  walkable: [
    // Salón Josep Pla: round the big table (x 1.0..3.8, z 0.6..3.3)
    { rect: [0.3, 3.35, 4.5, 4.5], look: [2.4, 0.9, 0] },
    { rect: [0.3, 0.3, 1.0, 4.5], look: [2.4, 0.9, 0] },
    { rect: [3.8, 0.3, 4.5, 4.5], look: [2.4, 0.9, 0] },
    { rect: [0.3, 0.3, 4.5, 0.6], look: [2.4, 0.9, 4.8] },
    // dining room: aisles round the four round tables (cores x 5.6..7.3 / 8.5..10.3, z 0.7..2.4 / 3.25..4.95)
    { rect: [5.1, 0.3, 5.6, 6.3], look: [7.9, 1.0, 0] },
    { rect: [7.3, 0.3, 8.5, 6.3], look: [7.9, 1.0, 0] },
    { rect: [10.3, 0.3, 10.7, 6.3], look: [7.9, 1.0, 0] },
    { rect: [5.1, 2.4, 10.7, 3.25], look: [7.9, 1.0, 0] },
    { rect: [5.1, 0.3, 10.7, 0.7], look: [7.9, 1.0, 0] },
    { rect: [5.1, 4.95, 10.7, 6.3], look: [7.9, 1.0, 0] },
    // bar: in front of the counter, and the passage left of it to the door in the back wall
    { rect: [5.4, 6.5, 10.75, 7.7], look: [7.65, 1.2, 9.9] },
    { rect: [9.7, 8.0, 10.9, 9.8], look: [10.3, 1.2, 9.9] },
    // hall between the dining opening and the fireplace end (beside the small table at x 4.0..4.8)
    { rect: [4.8, 6.5, 5.45, 8.5], look: [8.1, 1.2, 11] },
    { rect: [3.6, 8.3, 4.6, 10.7], look: [1.9, 1.2, 11] },   // round 7: the bar's side wall now stands at x 4.9..5.0 from z 8.6
    // fireplace end: across the room between the rincón's chairs and the fireplace table's, in front of the hearth,
    // the window side and the door side (the fireplace table and its chairs: x 1.21..2.89, z 8.1..8.7)
    { rect: [0.3, 7.1, 3.3, 7.95], look: [1.9, 1.2, 11] },
    { rect: [0.3, 9.0, 3.7, 10.15], look: [1.9, 1.2, 11] },
    { rect: [0.3, 7.1, 1.05, 10.7], look: [1.9, 1.2, 11] },
    { rect: [3.05, 7.1, 3.3, 10.2], look: [1.9, 1.2, 11] },
    // rincón: the open middle between the two columns of tables, up to the sideboard (the fireplace view stands here)
    { rect: [1.4, 5.4, 2.65, 8.0], look: [1.9, 1.2, 11] },
  ],

  furniture: [
    // ---- windows and doors ----
    // salon-1: every salon blind is a WOOD VENETIAN (brown slats, ladder tapes), not plissé: the three glazed doors' stop
    // 0.56 / 0.47 / 0.71 below the head (left to right; read off salon-1 against the doors' 2.45 head, ASSUMED), the
    // side glazing's about 0.5
    { type: 'glazing', pos: [2.35, -0.1], rot: 0, wall: 'S', w: 3.4, bottom: 0.02, top: 2.55, panes: 3, blind: 'venetian', drops: [0.56, 0.47, 0.71], tilt: 1.15, blindMat: 'blindLit' },
    { type: 'glazing', pos: [7.8, -0.1], rot: 0, wall: 'S', w: 5.0, bottom: 0.85, top: 2.45, panes: 3, drops: [0.62, 0.6, 0.64], sillDepth: 0.1 },
    { type: 'glazing', pos: [11.1, 2.6], rot: -90, wall: 'E', w: 4.2, bottom: 0.02, top: 2.45, panes: 4, blinds: 2, drops: [0.92, 0.88] },
    { type: 'glazing', pos: [-0.1, 2.4], rot: 90, wall: 'W', w: 4.4, bottom: 0.02, top: 2.55, panes: 4, blind: 'venetian', blinds: 3, drops: [0.5, 0.48, 0.52], tilt: 1.15, blindMat: 'blindLit', frame: 0.12 },   // wide teak posts (salon-1, left)
    // rincón window: a narrow sill (rincon-1), so the window-side chairs clear it
    { type: 'glazing', pos: [-0.1, 6.3], rot: 90, wall: 'W', w: 2.6, bottom: 0.85, top: 2.4, panes: 2, blind: 'roller', drop: 1.3, sillDepth: 0.08 },
    // fireplace window (fireplace-1): dark wood sill 0.48..0.56 high standing 0.215 off the wall, roller blind down to 2.07
    { type: 'glazing', pos: [-0.1, 9.95], rot: 90, wall: 'W', w: 2.08, bottom: 0.56, top: 2.45, panes: 2, blind: 'roller', drop: 0.28, sillMat: 'sillWood', sillDepth: 0.215, sillT: 0.08 },
    // glazed partition salon / dining: wood venetian blinds on the salon side, deep sill with boxwood on the dining side
    { type: 'glazing', pos: [4.8, 1.95], rot: -90, w: 3.2, bottom: 0.85, top: 2.45, panes: 3, blind: 'venetian', drop: 0.85, blindMat: 'blindShade', blindOneSide: true, sillSide: -1, sillDepth: 0.22, wallT: 0.1 },
    { type: 'glassDoor', pos: [4.8, 4.25], rot: 90, w: 0.8, h: 2.1, leaves: 1, style: 'panel', hinge: 'left', swing: -1, openTo: 95 },
    // frosted double door (fireplace-1): leaves 2.03 high (the scale of the fitted camera), right leaf 3.075..3.867, so
    // the pair is 1.584 wide centred at 3.867 (left leaf past the photo's edge: assumed equal); white lining 0.096 and a
    // panel up to 2.333, dark casing 0.044 wide with its head at 2.451
    { type: 'glassDoor', pos: [3.867, 11.1], rot: 180, w: 1.584, h: 2.03, leaves: 2, wall: 'N', wallT: 0.2, lining: 0.096, panel: 0.303, casing: 0.044, casingTop: 0.118, swing: 1, openTo: 95 },
    // door left of the bar (bar-1; OWNER, twice: it is NOT in the side wall): ONE wooden leaf in mid-brown oak with a
    // single tall, narrow clear light (the white stair rail of the service corridor shows through it), in a plain
    // casing in the BAR'S BACK WALL, left of the teak alcove. Place and size back-projected from bar-1 through the
    // re-aimed bar view onto that wall's plane (z 9.9): leaf 0.65 x 2.0, glass light 0.23 wide from 0.22 to 1.87
    { type: 'glassDoor', pos: [10.295, 10.0], rot: 180, w: 0.65, h: 2.0, leaves: 1, style: 'strip', frameMat: 'doorOak', wall: 'B', wallT: 0.2, casing: 0.07, hinge: 'left', swing: -1, openTo: 95 },
    // the service corridor behind that door: daylight and a white stair rail through the light (bar-1)
    { type: 'barCorridor', pos: [10.45, 10.1], rot: 0 },
    { type: 'radiatorLong', pos: [0, 6.3], rot: 90, w: 1.6 },
    // OWNER DECISION (12 Nov 2026): nothing outside the windows (no garden pictures, no backdrop): the
    // engine's default plain bright emptiness by day, dark at night
    // polished terrazzo: windows and furniture mirrored in the floor (bar-1, rincon-1)
    // round 6: the rincón's floor is in shade and mirrors the sideboard and flagstone only faintly (rincon-1: clean floor
    // patches L 36-39 a 16-19 b 14-22). The full reflection made it L 45 a 29 b 31; without it, L 41 a 16 b 18. So its
    // reflection is scaled down there, fading back to full over 0.8 m (fireplace-1 sees the floor only beyond z 9.1)
    { type: 'floorGloss', pos: [0, 0], rects: [[0, 6.4, 11, 11], [0, 4.85, 3.55, 6.4], [4.8, 0, 11, 6.4]], opacity: 1,   // Fresnel gain (round 5)
      // round 7: in front of the bar the reflection is raised (gain 1.8): bar-1's floor there is lit by what it mirrors
      // (L 52 against the 3D's 41-45); it fades out by z 6.4 so the dining view's floor is untouched
      zones: [[0, 4.85, 3.6, 7.6, 0.2, 0.8], [5.2, 6.7, 11, 9.9, 1.8, 0.3]] },

    // ---- all tables and chairs (world coordinates) ----
    { type: 'diningSet', pos: [0, 0], tables: [
      // dining room: two rows of two (dining-1)
      // no centrepieces on these tables in dining-1 (glasses only); the raspberry millefeuille of
      // table-1 sits on the back right one (the `table` view)
      // dining-1: each round table wears ONE oatmeal linen cloth, square, its corners nearly to the floor: the salon's
      // cloth (one material, round 5; they were white overcloths). The back right table keeps table-1's white cloth:
      // the `table` view is that photo's table (one state only)
      { x: 6.45, z: 1.55, r: 0.75, seats: 6, start: 30, seat: 'velvet', centre: false, tart: 20, clothMat: 'linen', clothHalf: 1.05, clothRot: 60, dist: 1.11 },   // the long cloth's corner hem touched a chair leg: chairs 2.5 cm further out   // strawberry tart served (table-2)
      { x: 9.35, z: 1.55, r: 0.75, seats: 6, start: 0, seat: 'velvet', centre: false, dessert: -68, bare: [4], stoneware: [[-0.35, 0.17, 0.1]] },   // table-1's charcoal plate, bottom right (back-projected through the `table` view)
      { x: 6.4, z: 4.15, r: 0.75, seats: 6, start: 0, seat: 'velvet', clothRot: 30, centre: false, clothMat: 'linen', clothHalf: 1.05 },
      { x: 9.4, z: 4.22, r: 0.75, seats: 6, start: 30, seat: 'velvet', clothRot: 60, centre: false, clothMat: 'linen', clothHalf: 1.05 },   // 0.12 further from its neighbour: their chairs stood back to back inside each other
      // Salón Josep Pla: one table for ten (salon-1); a fish course served at the far seat (table-5)
      { x: 2.4, z: 1.95, r: 0.85, seats: 10, start: 18, seat: 'velvet', clothHalf: 1.22, fishSeat: 4, clothMat: 'linen' },   // salon-1: the linen cloth hangs to mid-leg
      // rincón (rincon-1): near the flagstone wall, either side of the sideboard. By the windows two tables pushed
      // together with four chairs, by the stained glass one table with two; the middle of the floor is open.
      // They are the fireplace table's model (oak top on a black column, cane chairs), so its measured 0.6 square and
      // 0.72 height are used (inferred). Placed so that nothing enters fireplace-1's frame (its camera stands at
      // x 1.96, z 5.65, 0.35 m in front of the sideboard): the right-hand pair's front chair ends at x 1.30, the frame's
      // edge at that depth and height is x 1.33. rincon-1's two tables at its bottom corners cannot stand there too
      // (see the header).
      { x: 0.41, z: 6.15, square: true, w: 0.6, d: 0.6, top: 0.72, gap: 0.26, rot: 90, seats: 2, chair: 'cane', seat: 'caneSeat' },
      { x: 1.01, z: 6.15, square: true, w: 0.6, d: 0.6, top: 0.72, gap: 0.26, rot: 90, seats: 2, chair: 'cane', seat: 'caneSeat' },
      { x: 3.08, z: 6.15, square: true, w: 0.6, d: 0.6, top: 0.72, gap: 0.26, rot: 90, seats: 2, chair: 'cane', seat: 'caneSeat' },
      // fireplace end (fireplace-1: one table in front of the hearth, a chair either side facing across it)
      // MEASURED on fireplace-1 (camera fitted to 0.8 px): 0.59 +/- 0.05 m square, 0.72 m high, centred 2.6 +/- 0.2 m from the fireplace wall
      // Its centre, re-measured from the top's four corners on fireplace-1: x 1.95, z 8.41 (it stands square in front of
      // the fireplace, 0.1 m nearer the window than first set). The two chairs were set BY EYE against fireplace-1 projected
      // on the model (a fit of their back rails alone gave a back-to-front pose); both turned the same way round the
      // table, clear of its column and foot (checked with tools/out/restaurante/fp/chairfit.py)
      { x: 1.95, z: 8.4, square: true, w: 0.6, d: 0.6, top: 0.72, seats: 2, chair: 'cane', seat: 'caneSeat', flowers: true,
        chairs: [[0.47, 0.2, 290], [-0.47, 0.15, 110]] },
      { x: 4.4, z: 7.45, square: true, w: 0.75, d: 0.75, rot: 90, seats: 2, chair: 'cane', seat: 'caneSeat' },
    ] },

    // ---- rincón: flagstone wall, sideboard, sconces, beams, stained glass, ashlar ----
    { type: 'stoneWall', pos: [1.775, 4.85], rot: 0, len: 3.55, h: H },
    { type: 'sideboard', pos: [1.8, 4.9], rot: 0, w: 2.25 },   // round 3's rincon-1 attempt: ~2.2-2.3 m (it was 2.0)
    { type: 'sconce', pos: [1.0, 4.9], y: 1.9, rot: 0 },
    { type: 'sconce', pos: [2.6, 4.9], y: 1.9, rot: 0 },
    { type: 'beamCeiling', pos: [1.72, 6.375], w: 3.44, d: 2.95, h: H, ceiling: true },
    { type: 'mosaic', pos: [3.55, 6.05], rot: -90, w: 2.3, h: 2.1, y0: 0.4 },
    // 21 Nov 2026: the wood ledge on the pier stands just below rincon-1's horizon (row ~470 against 435, level camera at
    // 1.1 m: about 1.0 m up, a leaning shelf for a glass); it was at the default 1.55, above the eye. Height ASSUMED
    // from that reading (the photo's camera is not fitted)
    { type: 'ashlar', pos: [3.55, 7.8], rot: -90, w: 1.2, h: H, ledgeY: 1.0 },

    // ---- fireplace wall (fireplace-1): door, two small frames, breast, painting ----
    // Every size and position below is a photo edge back-projected through fireplace-1's fitted camera onto the plane
    // it lies in (tools/out/restaurante/fp/cam.py). The wall plane z = 11 is the camera's gauge. The breast's depth is
    // ASSUMED (0.40, as before); only the hearth's front is measured (0.41 off the wall, from its floor line), and the
    // surround's front is taken 1 cm proud of it. Widths on the breast scale with that depth: at the wall plane the
    // breast would read 1.46 at the mantel, at 0.40 proud it is 1.33.
    { type: 'fireplace', pos: [1.925, 11], rot: 180, ceil: H, wall: 'N', depth: 0.4,
      mantelY: 1.035, baseW: 1.33, topW: 0.52,                      // breast: 1.33 at the mantel, 0.67 at y 2.48 (photo top)
      mantel: { len: 1.64, t: 0.05, out: 0.1 },                    // shelf x 1.10..2.74, top 1.035, 0.05 thick
      surround: { w: 1.064, top: 0.903 }, firebox: { w: 0.79, y0: 0.175, y1: 0.775 },
      hearth: { w: 1.8, h: 0.135 },                                 // ends hidden by the chairs: about x 1.07..2.9
      portrait: { w: 0.55, h: 0.7, y: 1.58 } },                    // x 1.65..2.20, y 1.23..1.93
    // dark varnished skirting, the sill's wood (fireplace-1: along the fireplace wall from the hearth to the corner and
    // along the window wall; ~0.10 high read against the chair seat); round 5
    { type: 'panel', pos: [0.5125, 11], rot: 180, w: 1.025, h: 0.1, depth: 0.018, mat: 'sillWood', seam: false },
    { type: 'panel', pos: [0, 9.32], rot: 90, w: 3.34, h: 0.1, depth: 0.018, mat: 'sillWood', seam: false },
    { type: 'artFrame', pos: [2.736, 11], y: 1.766, rot: 180, w: 0.2, h: 0.48, kind: 'sketch', frame: 'frameDark', mat: 0.02, wall: 'N' },
    { type: 'artFrame', pos: [2.738, 11], y: 1.379, rot: 180, w: 0.247, h: 0.256, kind: 'sketch2', frame: 'frameDark', mat: 0.03, wall: 'N' },
    { type: 'artFrame', pos: [0.695, 11], y: 1.61, rot: 180, w: 0.711, h: 0.72, kind: 'kitchen', frame: 'frameWood', mat: 0, fw: 0.026, wall: 'N' },   // 0.71 x 0.72 (198 x 199 px in fireplace-1, top level with the sketches' frame less 10 px): it was modelled 0.80 tall

    // ---- bar ----
    // bar-1 back-projected through the re-aimed bar view (gauge: back wall z 9.9): counter 4.1 wide, the teak alcove
    // 5.7..9.67; the left return is a shallow jamb (0.4 deep, full height), the right a broad teak wall (2.1 deep)
    // cz 0.9 (was 0.3): room for the bartender behind the counter, way in at the right end (19 Nov 2026, owner)
    // 21 Nov 2026: the canopy's ring and drum now come forward with it (barCounter), so the fascia stands over the
    // counter's front as in bar-1 (it hung 0.75 m behind it, over the bartender's aisle)
    { type: 'barCounter', pos: [7.65, 9.9], rot: 180, w: 4.0, ceil: H, rx: 2.0, rz: 0.93, cz: 0.9 },
    // the recess right of the alcove (round 7, bar-1): teak on its side wall from where the plaster stops (z 9.6, bar-1's
    // teak / white edge at column ~1230 on the wall x 5.0) back to the north wall, on the north wall across it, and on
    // the back wall's end, up to 2.3 (bar-1: the teak stops at rows ~215-230 at that depth, white plaster above)
    { type: 'panel', pos: [5.0, 10.3], rot: 90, w: 1.4, h: 2.3, depth: 0.02, mat: 'barWoodV', seam: false },
    { type: 'panel', pos: [5.3375, 11], rot: 180, w: 0.625, h: 2.3, depth: 0.02, mat: 'barWoodV', seam: false },
    { type: 'panel', pos: [5.65, 10.0], rot: -90, w: 0.2, h: 2.3, depth: 0.015, mat: 'barWoodV', seam: false },
    { type: 'panel', pos: [9.75, 9.86], rot: 90, w: 0.08, h: H, depth: 0.03, mat: 'barWoodV', seam: false },

    // ---- dining room / salon details ----
    { type: 'topiary', pos: [5.02, 0.75], y: 0.85, s: 0.55, pot: 'potWhite' },
    { type: 'topiary', pos: [5.02, 1.6], y: 0.85, s: 0.55, pot: 'potWhite' },
    { type: 'topiary', pos: [5.02, 2.45], y: 0.85, s: 0.55, pot: 'potWhite' },
    { type: 'topiary', pos: [5.02, 3.25], y: 0.85, s: 0.5, pot: 'potWhite' },
    { type: 'wallBox', pos: [0.32, 0], y: 1.95, rot: 0 },
    { type: 'wallBox', pos: [4.45, 0], y: 1.95, rot: 0 },
    { type: 'artFrame', pos: [10.95, 5.6], y: 1.6, rot: -90, w: 0.6, h: 0.75, kind: 'stillLife' },
  ],

  lights: {
    // the white wall spots of dining-1 (each one casts a shadow, so only two)
    spots: [
      { pos: [4.85, 5.7], y: 2.05, rot: 90 },
      { pos: [10.6, 0.02], y: 2.05, rot: 0 },
    ],
    downlights: [],
    // Kept at or below 1.6 m: the engine turns higher points into shadowed
    // ceiling spots, and this room has many zones. Each does day bounce and night light.
    points: [
      { pos: [7.9, 1.5, 3.4], color: '#fff0dc', day: 2.6, night: 3.0, distance: 9 },    // dining room
      { pos: [7.9, 1.2, 5.6], color: '#fff0dc', day: 0.5, night: 0.4, distance: 5 },    // under the header
      { pos: [2.4, 1.5, 2.4], color: '#fff0dc', day: 2.0, night: 2.4, distance: 6 },    // salon
      { pos: [1.8, 1.6, 5.7], color: '#ffe8d4', day: 3.8, night: 2.4, distance: 7 },    // rincón, by the sconces
      // fireplace end, window side (shades the breast): kept 1.3 m off the window and 1.5 m off the
      // breast, so it leaves no hot spot on the window frame or the plaster
      { pos: [1.3, 1.6, 9.0], color: '#ffe2c0', day: 3.8, night: 1.4, distance: 6 },
      { pos: [7.6, 1.6, 9.5], color: '#ffc27a', day: 2.2, night: 2.2, distance: 3 },   // bar shelves
      { pos: [8.1, 1.6, 8.0], color: '#ffe2c0', day: 3.6, night: 2.4, distance: 7 },    // bar (bar-1 is brightly lit)
      // round 7: the floor in front of the bar (bar-1: L 52 a 29 b 45 against the 3D's L 41, redder) is lit by the bright
      // dining room behind the photographer; a near-neutral fill over that floor stands in for it. At 1.6 m it leaves no
      // hot spot on the floor and its highlight on the varnished staves falls above the counter
      { pos: [7.6, 1.6, 7.0], color: '#fff2de', day: 1.5, night: 0.5, distance: 3 },
      { pos: [10.4, 1.8, 10.5], color: '#fff4e0', day: 3.0, night: 1.0, distance: 3 },  // service corridor behind the bar door
    ],
    // low sun from the south-south-west (~14°): through the ribbon window it lays patches
    // across the dining carpet and cloths in the foreground, as in dining-1
    sunFrom: [1.5, 4.6, -13.5],
    sunTarget: [7.5, 0, 3.5],
  },


  // OWNER DECISION (12 Nov 2026): no picture outside. The entry stays (without `show: true`) so the engine
  // paints its plain outside colour, bright by day and dark by night; without it the canvas is see-through.
  backdrop: { center: [5.5, 11.3], radius: 40, bottom: -6, height: 26, options: ['emporda'] },

  views: {
    overview: { mode: 'dollhouse', pos: [-4.5, 14, -6.5], target: [5.5, 0, 5.2] },
    // 21 Nov 2026: one step further in from the bar's back-wall door (it stood at z 9.55, just inside it). Since the
    // counter stands 0.6 m further out (19 Nov), that spot looked down over the counter's end: its dark top and the
    // hollow behind it filled the bottom left third of the first view, the canopy's ring cut across the top left corner.
    // From the passage beside the counter's end the view opens on the dining room through the wide opening, with only
    // the counter's curved end at the left edge (no photo is taken from here: framing by eye)
    entrance: { pos: [10.5, 1.6, 8.3], look: [5.6, 1.25, 2.9], fov: 60 },
    // dining-1 (round 5, read off the photo, not fitted): level at 1.0 (horizon on the far wall at 1.0 of 2.8), the far
    // window 122 px/m and the front tables' centres 640 px apart on the 1300 px photo put the photographer ~9.8 m from
    // the window wall and ~4.6 m behind the header: further back than the model's plan allows (the bar is there). As
    // far back as the model allows (z 7.95) with the lens between what the two sizes want (far wall -12 %, tables +7 %)
    dining: { pos: [7.9, 1.0, 7.95], look: [7.9, 1.0, 0], fov: 54 },
    table: { pos: [8.86, 1.0, 1.27], look: [9.42, 0.78, 1.59], fov: 48 },
    // salon-1 (round 5): the doors' head and the near chairs read ~1.25x larger in the photo than here, but a longer
    // lens (tried: fov 50) crops the side glazings to white wall where the photo shows glass on both sides: the salon
    // reads narrower than modelled (~3.9 m against 4.8, round 3), a plan question, so the lens stays
    salon: { pos: [2.4, 1.1, 4.75], look: [2.4, 1.1, 0], fov: 58 },
    // re-aimed (round 4) to bar-1: solved offline against the photo's landmarks (tools/out/restaurante4/fit.mjs):
    // level camera in the dining aisle, 5.5 m from the bar's back wall, f 1532 px on the 1300x870 photo (fov 31.7).
    // Gauge: the bar's back wall z 9.9, the door threshold on the floor, the counter 4.1 m wide
    // 21 Nov 2026: 0.6 m further back (z 4.6 -> 4.0), the distance the counter came forward on 19 Nov, so the counter
    // and the canopy over it (moved with it) stand where bar-1 sees them: the counter reads ~70 % of the frame's width as
    // in the photo (it had grown to ~82 %); the back bar, which did not move, now reads ~10 % smaller than in bar-1
    bar: { pos: [7.6, 1.23, 4.0], look: [7.6, 1.23, 9.9], fov: 41.8 },
    // round 7, read off rincon-1 (not solved): its far wall is 505 px tall for 2.64 m (to the beams) and 620 px wide for
    // 3.55 m, so ~184 px/m at the wall; the horizon (row 435) puts the sideboard's top (0.78) on row 496 and the wall's
    // foot on 645 only with the eye at 1.1 m, level. 184 px/m with this lens is 5.55 m from the wall; x 2.1 splits the
    // two corners' readings (1.96 from the window wall, 1.28 from the stained glass). It stood at 1.6 m tilted 8 deg
    // down, which put the wall ~55 px high in the frame. z 10.45 keeps it in front of the mantel (10.5)
    rincon: { pos: [2.1, 1.1, 10.45], look: [2.1, 1.1, 4.8], fov: 46 },
    // fireplace-1's fitted camera (assets/photos/restaurante/cameras.json, its plain three.js refit `plainView`, 1.2 px)
    fireplace: { pos: [1.96, 1.159, 5.688], look: [1.864, 1.076, 8.185], fov: 33.34 },
  },
  viewOrder: ['overview', 'entrance', 'dining', 'table', 'salon', 'bar', 'rincon', 'fireplace'],
  orbit: { minDistance: 6, maxDistance: 30 },

  photoDir: 'assets/photos/restaurante/',
  photos: {
    dining: ['dining-1.jpg'],
    // best first: table-1 stays first (the `table` view is built and scored against it, lead's
    // decision 12 Nov); then the other two dishes (tart, fish), then the napkin and the waiter.
    table: ['table-1.jpg', 'table-2.jpg', 'table-5.jpg', 'table-4.jpg', 'table-3.jpg'],
    salon: ['salon-1.jpg'],
    bar: ['bar-1.jpg', 'bar-2.jpg'],
    rincon: ['rincon-1.jpg', 'rincon-2.jpg'],
    fireplace: ['fireplace-1.jpg'],
  },
  // named surfaces for tools/compare.mjs (rect in fractions of the photo, on a clean patch in both pictures)
  compare: {
    salon: [
      { name: 'wall', rect: [0.775, 0.45, 0.8, 0.62] }, { name: 'ceiling', rect: [0.3, 0.02, 0.7, 0.1] },
      { name: 'floor', rect: [0, 0.9, 0.1, 1] }, { name: 'tablecloth', rect: [0.47, 0.72, 0.53, 0.85] },
      { name: 'window', rect: [0.45, 0.3, 0.55, 0.5] }, { name: 'chair pad', rect: [0.24, 0.84, 0.3, 0.95] },
    ],
    dining: [
      { name: 'ceiling', rect: [0.3, 0.03, 0.7, 0.12] }, { name: 'window', rect: [0.32, 0.45, 0.58, 0.5] },
      { name: 'blind', rect: [0.3, 0.345, 0.58, 0.375] },
      { name: 'chair pad', rect: [0.03, 0.62, 0.11, 0.72] },
      { name: 'floor (owner: terrazzo, photo carpet)', rect: [0.45, 0.9, 0.6, 1] },
    ],
    table: [
      { name: 'window', rect: [0.05, 0, 0.6, 0.12] }, { name: 'tablecloth left', rect: [0.02, 0.6, 0.15, 0.78] },
      { name: 'tablecloth front', rect: [0.5, 0.85, 0.75, 1] }, { name: 'cake', rect: [0.33, 0.5, 0.45, 0.6] },
    ],
    bar: [
      { name: 'wall', rect: [0.94, 0.35, 0.99, 0.6] }, { name: 'ceiling', rect: [0.4, 0, 0.7, 0.06] },
      { name: 'bar front', rect: [0.35, 0.65, 0.6, 0.8] }, { name: 'floor', rect: [0.3, 0.92, 0.6, 1] },
      { name: 'back bar', rect: [0.55, 0.42, 0.7, 0.5] },
    ],
    rincon: [
      { name: 'flagstone', rect: [0.3, 0.3, 0.4, 0.5] }, { name: 'beams', rect: [0.3, 0.02, 0.6, 0.1] },
      { name: 'floor', rect: [0.4, 0.85, 0.6, 0.98] }, { name: 'sheer blind', rect: [0.02, 0.3, 0.12, 0.5] },
      { name: 'ashlar', rect: [0.88, 0.15, 0.98, 0.45] },
    ],
    // fireplace-1 has a measured camera, so it is compared under its photo's name (the `fireplace` view is not)
    'fireplace-1': [
      { name: 'wall', rect: [0.6, 0.03, 0.64, 0.15] }, { name: 'breast', rect: [0.43, 0.03, 0.5, 0.15] },
      { name: 'door glass', rect: [0.09, 0.3, 0.17, 0.5] }, { name: 'floor left', rect: [0, 0.9, 0.13, 1] },
      { name: 'floor right', rect: [0.85, 0.9, 1, 1] }, { name: 'window sill', rect: [0.86, 0.655, 0.9, 0.665] },
      { name: 'table top', rect: [0.36, 0.72, 0.43, 0.76] },
    ],
  },

  hotspots: [
    { id: 'cuisine', pos: [9.35, 0.95, 1.55], view: 'table' },
    { id: 'wine', pos: [9.8, 1.0, 2.05], view: 'table' },
    // clicking a served table flies to the `table` view, where the real dish photo comes up
    { id: 'dishDining', pos: [6.45, 0.95, 1.55], view: 'table' },
    { id: 'dishSalon', pos: [2.6, 0.95, 1.33], view: 'table' },
    { id: 'dishRincon', pos: [3.08, 0.9, 6.15], view: 'table' },
    { id: 'awards', pos: [6.45, 1.05, 1.55], view: 'dining' },
    { id: 'garden', pos: [7.8, 1.9, 0.05], view: 'dining' },
    { id: 'salon', pos: [2.4, 1.25, 1.95], view: 'salon' },
    { id: 'bar', pos: [7.65, 1.2, 8.6], view: 'bar' },
    { id: 'coffee', pos: [7.1, 1.3, 9.6], view: 'bar' },
    { id: 'winebar', pos: [1.8, 1.05, 5.15], view: 'rincon' },
    { id: 'glass', pos: [3.5, 1.6, 6.0], view: 'rincon' },
    { id: 'history', pos: [1.925, 1.58, 10.58], view: 'fireplace' },
  ],

  text: {
    es: {
      name: 'Restaurante El Motel',
      facts: 'Cocina de mercado · Desde 1961 · 12:45–15:30',
      book: 'Reservar mesa', bookSub: 'Cada día 12:45–15:30',
      views: T.views.es,
      amenities: ['Mencionado en la Guía Michelin', 'Un Sol Guía Repsol', 'Primer Table Distinguée de Logis de Catalunya', 'Salones privados para grupos y eventos', 'Amplia selección de vinos', 'Coffee Shop: desayunos 7:30–12:00', 'Vermutería en la terraza: mediodía y tarde', 'Wine Bar: cenas para huéspedes, 20:00–21:30', 'No se admiten mascotas'],
      hotspots: {
        cuisine: ['Cocina de producto', 'Producto local, de temporada y de mercado. Platos clásicos y opciones más contemporáneas, siempre con la justa sofisticación. El menú Empordà: mar y montaña, tradición y evolución.'],
        wine: ['Vinos y maridaje', 'Una amplia selección de vinos y bebidas, con maridaje si lo deseas.'],
        dishDining: ['La mesa del comedor', 'Las fotos muestran la mesa servida: un milhojas con frambuesas y una tarta de fresas sobre pizarra, con copas y cubiertos. Toca para ver el plato real.'],
        dishSalon: ['La mesa del salón', 'En el salón Josep Pla la mesa se sirve con pescado blanco y verduras, como en las fotos. Toca para ver el plato real.'],
        dishRincon: ['La mesa del rincón', 'En el rincón de piedra las mesas de roble se sirven como en las fotos del restaurante. Toca para ver los platos reales.'],
        awards: ['Michelin y Repsol', 'El Motel se menciona en la Guía Michelin, tiene un Sol en la Guía Repsol y fue el primer Table Distinguée de Logis de Catalunya.'],
        garden: ['Comedor luminoso', 'Grandes ventanales con estores plisados y mucha luz natural.'],
        salon: ['Salón Josep Pla', 'Salón privado con una gran mesa redonda, ideal para celebraciones, empresas y reuniones familiares.'],
        bar: ['El bar del Motel', 'La barra de madera de siempre, con vermuts, cócteles y cervezas artesanas.'],
        coffee: ['Coffee Shop', 'Desayunos cada día de 7:30 a 12:00 h.'],
        winebar: ['Wine Bar', 'Cenas maridadas para los huéspedes del hotel, cada día por la noche.'],
        glass: ['Vidriera de colores', 'Un rincón con muro de piedra, vidriera y luz cálida.'],
        history: ['Desde 1961', 'Josep Mercader abrió El Motel en 1961 y revolucionó la cocina catalana, creando una escuela. Hoy siguen su escuela Jaume Subirós y su familia.'],
      },
    },
    ca: {
      name: 'Restaurant El Motel',
      facts: 'Cuina de mercat · Des de 1961 · 12:45–15:30',
      book: 'Reservar taula', bookSub: 'Cada dia 12:45–15:30',
      views: T.views.ca,
      amenities: ['Esmentat a la Guia Michelin', 'Un Sol Guia Repsol', 'Primer Table Distinguée de Logis de Catalunya', 'Salons privats per a grups i esdeveniments', 'Àmplia selecció de vins', 'Coffee Shop: esmorzars 7:30–12:00', 'Vermuteria a la terrassa: migdia i tarda', 'Wine Bar: sopars per als hostes, 20:00–21:30', 'No s’admeten mascotes'],
      hotspots: {
        cuisine: ['Cuina de producte', 'Producte local, de temporada i de mercat. Plats clàssics i opcions més contemporànies, sempre amb la justa sofisticació. El menú Empordà: mar i muntanya, tradició i evolució.'],
        wine: ['Vins i maridatge', 'Una àmplia selecció de vins i begudes, amb maridatge si ho vols.'],
        dishDining: ['La taula del menjador', 'Les fotos mostren la taula servida: un milfulls amb gerds i un pastís de maduixes sobre pissarra, amb copes i coberts. Toca per veure el plat real.'],
        dishSalon: ['La taula del saló', 'Al saló Josep Pla la taula se serveix amb peix blanc i verdures, com a les fotos. Toca per veure el plat real.'],
        dishRincon: ['La taula del racó', 'Al racó de pedra les taules de roure se serveixen com a les fotos del restaurant. Toca per veure els plats reals.'],
        awards: ['Michelin i Repsol', 'El Motel és esmentat a la Guia Michelin, té un Sol a la Guia Repsol i va ser el primer Table Distinguée de Logis de Catalunya.'],
        garden: ['Menjador lluminós', 'Grans finestrals amb estors plisats i molta llum natural.'],
        salon: ['Saló Josep Pla', 'Saló privat amb una gran taula rodona, ideal per a celebracions, empreses i trobades familiars.'],
        bar: ['El bar del Motel', 'La barra de fusta de sempre, amb vermuts, còctels i cerveses artesanes.'],
        coffee: ['Coffee Shop', 'Esmorzars cada dia de 7:30 a 12:00 h.'],
        winebar: ['Wine Bar', 'Sopars maridats per als hostes de l’hotel, cada dia al vespre.'],
        glass: ['Vitrall de colors', 'Un racó amb mur de pedra, vitrall i llum càlida.'],
        history: ['Des de 1961', 'Josep Mercader va obrir El Motel el 1961 i va revolucionar la cuina catalana, creant una escola. Avui en segueixen l’escola Jaume Subirós i la seva família.'],
      },
    },
    en: {
      name: 'El Motel Restaurant',
      facts: 'Market cuisine · Since 1961 · 12:45–15:30',
      book: 'Book a table', bookSub: 'Daily 12:45–15:30',
      views: T.views.en,
      amenities: ['Listed in the Michelin Guide', 'One Repsol Guide Sun', 'First Table Distinguée of Logis de Catalunya', 'Private rooms for groups and events', 'Wide selection of wines', 'Coffee Shop: breakfast 7:30–12:00', 'Vermouth terrace: midday and afternoon', 'Wine Bar: dinner for hotel guests, 20:00–21:30', 'No pets allowed'],
      hotspots: {
        cuisine: ['Produce-led cooking', 'Local, seasonal market produce. Classic dishes and more contemporary options, always with just the right sophistication. The Empordà menu: sea and mountain, tradition and evolution.'],
        wine: ['Wine & pairing', 'A wide selection of wines and drinks, with pairing if you wish.'],
        dishDining: ['The dining table', 'The photos show the table laid: a raspberry millefeuille and a strawberry tart on slate, with glasses and cutlery. Tap to see the real dish.'],
        dishSalon: ['The salon table', 'In the Josep Pla Room the table is served with white fish and vegetables, as in the photos. Tap to see the real dish.'],
        dishRincon: ['The stone-corner table', 'In the stone corner the oak tables are laid as in the restaurant photos. Tap to see the real dishes.'],
        awards: ['Michelin & Repsol', 'El Motel is listed in the Michelin Guide, holds a Repsol Guide Sun and was the first Table Distinguée of Logis de Catalunya.'],
        garden: ['A bright dining room', 'Large windows with pleated blinds and plenty of daylight.'],
        salon: ['Josep Pla Room', 'A private room with one large round table, ideal for celebrations, companies and family gatherings.'],
        bar: ['The Motel bar', 'The classic wooden bar, with vermouths, cocktails and craft beers.'],
        coffee: ['Coffee Shop', 'Breakfast every day from 7:30 to 12:00.'],
        winebar: ['Wine Bar', 'Wine-pairing dinners for hotel guests every evening.'],
        glass: ['Stained glass', 'A corner with a stone wall, stained glass and warm light.'],
        history: ['Since 1961', 'Josep Mercader opened El Motel in 1961 and revolutionised Catalan cooking, founding a school of his own. Jaume Subirós and his family carry on his legacy today.'],
      },
    },
  },
};
