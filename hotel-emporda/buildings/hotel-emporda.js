// Building definition: Hotel Empordà (Figueres), for building.html.
//
// Sources: buildings/sources/hotel-emporda/SOURCES.md. Measured vs assumed:
// docs/BUILDING_AUTHORING.md ("Hotel Empordà: what is measured and what is assumed").
//
// World frame (metres, y up), from `node tools/footprint.mjs --lat 42.27595
// --lon 2.95365 --bearing 342`:
//   +z points to bearing 342° (from the presented south facade into the building),
//   +x points to bearing 252° (geographic west, i.e. to the LEFT when you face the
//   south facade), local (0,0) = 42.2757646 N, 2.9539739 E.
// MEASURED (Catastro 6206601DG9860N, ±0.1 m): every outline below.
//   Snapped by at most 8 cm so that the south facade is z = 18.05, the corner
//   bay is x = 30.2 and the end wall is x = 32.23.
// MEASURED from photos (facade-1, Catastro 2008, Mapillary 2017), ±0.3–0.6 m: floor
//   heights, balcony depths and fascias, the 6 doors per floor on the south
//   facade, the stone pier, the attic set-back, the sign.
// ASSUMED: every interior partition, room positions and types, ground-floor uses
//   other than reception and restaurant, the light well, flat terrain.

// MEASURED by fitting cameras to the 2008 Catastro photo (rms 16 px) and Mapillary 41M56
// (rms 16 px): room floors 3.15 / 3.4 m, ground floor 3.7–4.5 m. Door and railing
// proportions in 41M56 (door 0.65 × floor, railing 0.29 × floor) agree with 3.15.
const H0 = 3.8;   // ±0.4
const H = 3.15;   // ±0.2
const levels = [
  { id: 'pb', h: H0, name: { es: 'Planta baja', ca: 'Planta baixa', en: 'Ground floor' } },
  { id: 'p1', h: H, name: { es: 'Planta 1', ca: 'Planta 1', en: 'Floor 1' } },
  { id: 'p2', h: H, name: { es: 'Planta 2', ca: 'Planta 2', en: 'Floor 2' } },
  { id: 'p3', h: H, name: { es: 'Planta 3', ca: 'Planta 3', en: 'Floor 3' } },
  { id: 'p4', h: 2.9, name: { es: 'Ático', ca: 'Àtic', en: 'Attic' } },
];

const T = (es, ca, en) => ({ es, ca, en });
const split = (a, b, n) => Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]);

// ---------- facade details shared by the room floors (MEASURED on the photos) ----------
const RAIL = { bars: 0.11, railing: 0.95 };
// south facade: 6 French doors per floor; centres measured from the west end
// (Mapillary 41M30 + 41M56, ±0.6 m). Shutter states vary per floor, as in the photos.
// 21 Nov 2026: size 1.4 x 2.1 -> 1.65 x 2.3 m (DW, DH below). Rendered with the 41M56 camera beside the photo, the
// photo's frame is 7 % larger overall (bay spacing and floor spacing agree), and after that its closed shutter pairs
// are still 22 % wider and about 10 % taller than the model's (floors 2 and 3, bays 1-3); the 2008 photo reads them
// as large too (pair 0.76 of the floor height). Closed shutters may overlap the jambs by a few cm, so this is the
// shutter size more than the clear opening. ±0.1 m.
const DW = 1.65, DH = 2.3;
const SOUTH_BAYS = [
  { at: 3.9, w: DW, h: DH, leaves: { 1: 'closed', 2: 'closed', 3: 'closed' } },
  { at: 6.6, w: DW, h: DH, leaves: { 1: 'closed', 2: 'right', 3: 'right' } },
  { at: 10.0, w: DW, h: DH, leaves: { 1: 'half', 2: 'closed', 3: 'closed' } }, // ASSUMED intermediate fold angle; Catastro shows this bay partly open.
  { at: 12.1, w: DW, h: DH, leaves: { 1: 'closed', 2: 'right', 3: 'open' } },
  { at: 15.3, w: DW, h: DH, leaves: { 1: 'closed', 2: 'closed', 3: 'right' } },
  { at: 19.1, w: DW, h: DH, leaves: { 1: 'closed', 2: 'closed', 3: 'closed' } },
];

// ---------- south wing (part4, south half): 6 south rooms + SE corner room per floor ----------
// poly edges: 0 south facade (W→E) · r1 the rounded SE corner (quarter round, `round` below, replaces the
// old 2.9 m chamfer) · 1 east facade, south part · 2, 3 internal · 4 end wall (south part) · 5 its 2 m return · 6 corner bay
const SUR = [[30.2, 18.05], [5.68, 18.05], [8.71, 27.11], [16.19, 24.6], [32.23, 24.6], [32.23, 22.62], [30.2, 22.62]];
const ROOMS_S = split(10.2, 30.2, 6).reverse();   // west → east
function surLevel(L) {
  if (L === 0) {
    return { level: 0, zones: [
      { id: 'desayunos', kind: 'lounge', rect: [9.2, 18.05, 30.2, 22.62], doors: [{ side: 'N', w: 2.4 }],
        name: T('Sala de desayunos', 'Sala d’esmorzars', 'Breakfast room'),
        info: T('Desayuno cada mañana.', 'Esmorzar cada matí.', 'Breakfast every morning.') },
    ] };
  }
  const zones = ROOMS_S.map(([x0, x1], i) => ({
    id: `r${L}0${i + 1}`, kind: 'room', room: i === 0 ? 'triple' : 'doble-superior', number: `${L}0${i + 1}`,
    rect: [+x0.toFixed(2), 18.05, +x1.toFixed(2), 23.0], door: 'N',
  }));
  zones.push({ id: `r${L}07`, kind: 'room', room: 'triple', number: `${L}07`, rect: [7.4, 18.4, 10.2, 23.0], door: 'N' });
  zones.push({ id: `corrS${L}`, kind: 'corridor', rect: [10.2, 23.0, 30.2, 24.6], name: T('Pasillo', 'Passadís', 'Corridor') });
  return { level: L, zones };
}

// ---------- west block (part4, behind the blank end wall): core, office, light well ----------
// poly edges: 0 internal · 1 end wall (north part) · 2–6 curved north side · 7 internal
const OESTE = [[16.19, 24.6], [32.23, 24.6], [32.23, 34.23], [30.01, 34.21], [27.82, 34.55], [25.71, 34.91], [25.1, 35.18], [20.37, 36.68]];
function oesteLevel(L) {
  if (L === 0) {
    return { level: 0, zones: [
      { id: 'recepcion', kind: 'lobby', rect: [24.4, 24.6, 32.23, 29.0], entrance: true, doors: [{ side: 'S', w: 2.4 }],
        name: T('Recepción', 'Recepció', 'Reception'),
        info: T('Recepción abierta las 24 horas.', 'Recepció oberta les 24 hores.', '24-hour front desk.') },
      { id: 'core0', kind: 'core', rect: [26.0, 29.0, 32.23, 34.2], door: 'S', name: T('Escalera y ascensor', 'Escala i ascensor', 'Stairs and lift') },
      { id: 'salon', kind: 'lounge', rect: [19.6, 26.2, 26.0, 34.2], doors: [{ side: 'S', w: 2 }], name: T('Salón', 'Saló', 'Lounge') },
      { id: 'pasillo0', kind: 'corridor', rect: [19.6, 24.6, 24.4, 26.2], name: T('Pasillo', 'Passadís', 'Corridor') },
    ] };
  }
  return { level: L, zones: [
    { id: `office${L}`, kind: 'service', rect: [26.0, 24.6, 32.23, 29.0], door: 'W', name: T('Office de planta', 'Office de planta', 'Floor pantry') },
    { id: `core${L}`, kind: 'core', rect: [26.0, 29.0, 32.23, 34.2], door: 'W', name: T('Escalera y ascensor', 'Escala i ascensor', 'Stairs and lift') },
    { id: `corrW${L}`, kind: 'corridor', rect: [19.6, 24.6, 26.0, 26.2], name: T('Pasillo', 'Passadís', 'Corridor') },
    { id: `patio${L}`, kind: 'service', rect: [19.6, 26.2, 26.0, 34.2], name: T('Patio de luces', 'Pati de llums', 'Light well') },
  ] };
}

// ---------- east wing (part4, along Catastro edge 10: 29.9 m facing 53°) ----------
// rotated rectangle: x' = 0 is the east facade, z' runs north along it.
function esteLevel(L) {
  if (L === 0) {
    return { level: 0, zones: [
      { id: 'cocina', kind: 'service', rect: [0, 0, 7.88, 9], name: T('Cocina', 'Cuina', 'Kitchen') },
      { id: 'servicios', kind: 'service', rect: [0, 9, 7.88, 20.95], name: T('Servicios', 'Serveis', 'Services') },
    ] };
  }
  const zones = split(0, 20.95, 6).map(([z0, z1], i) => ({
    id: `r${L}${10 + i}`, kind: 'room', room: 'doble-standard', number: `${L}${10 + i}`,
    rect: [0, +z0.toFixed(2), 5.3, +z1.toFixed(2)], door: 'E',
  }));
  zones.push({ id: `corrE${L}`, kind: 'corridor', rect: [5.3, 0, 7.88, 20.95], name: T('Pasillo', 'Passadís', 'Corridor') });
  return { level: L, zones };
}

// ---------- attic (part4, 5th floor above ground): 3 suites, set back ~1.55 m ----------
// 21 Nov 2026: the suites' party walls (ASSUMED) were at 5.1 and 10.2 m, through both measured south windows (the
// double window, 7.6-10.6 m, would show a wall standing behind its glass). Moved to 7.0 and 11.2 m: one suite gets
// the single window, the next the double one, the west suite (by the plant room) looks north only. Still ASSUMED.
const SUITES = [[0, 7.0], [7.0, 11.2], [11.2, 15.3]];
function aticoLevel() {
  return { level: 4, zones: [
    ...SUITES.map(([x0, x1], i) => ({ id: `s40${i + 1}`, kind: 'room', room: 'suite', number: `40${i + 1}`, rect: [x0, 0, x1, 5.4], door: 'N' })),
    { id: 'corr4', kind: 'corridor', rect: [0, 5.4, 15.3, 7.0], name: T('Pasillo', 'Passadís', 'Corridor') },
  ] };
}

export default {
  id: 'hotel-emporda',
  name: 'Hotel Empordà',
  place: T('Figueres · desde 1961', 'Figueres · des de 1961', 'Figueres · since 1961'),
  booking: 'https://reservations.hotelemporda.com/hotelemporda.com/es/availability',
  roomViewer: 'index.html',        // the existing 3D room viewer (?room=<id>)
  roomsDir: '../rooms/',            // room configs, relative to src/
  levels,
  // MEASURED: Catastro / footprint.json (lat/lon of local (0,0), bearing of +z)
  geo: { lat: 42.2757646, lon: 2.9539739, bearing: 342, catastro: '6206601DG9860N' },
  // sun for the finished view: compass azimuth / elevation in degrees (afternoon, as in facade-1)
  // sun at the time of the 2008 Catastro photo (EXIF 2008-10-02 14:39 CEST): az ≈ 200°, el ≈ 43°
  sun: { azimuth: 218, elevation: 31 },   // late-afternoon sun from the south-west: lights both presented faces, long soft shadows
  // render look: neutral tone mapping keeps the white render white; strong sun, soft sky fill
  // exposure 0.95 -> 0.88 (round 7): the model was lighter than the 2008 photo and 41M30 by 10-11 L overall,
  // and 0.88 raised all four photo scores (0.82 overshot: 41M56 fell). Shutters '#c8b49b' -> '#8d6643': darker
  // and warmer, the honey varnish read on the shutter patches of 2008 (L 33-37, b 17) and 41M30 (L 38, b 22);
  // ESTIMATED, the photos' exposures differ (41M56 reads L 19 in overcast shade).
  // Round 9: exposure 0.87 and cloud cover 0.56 are ESTIMATED from the same four photos;
  // clouds thin overhead. Kept only after all four scores met their clean baseline.
  // 18 Nov 2026 (owner: improve realism, judged by eye against the hotel's own facade photo, not the scanner): that
  // photo is a clear summer day (deep blue sky, hard sun, crisp shadows, warm tan fieldstone). The look had drifted
  // to the overcast Mapillary frames: grey sky, 56 % cloud, soft light. Sun 3.2 -> 3.9, sky fill 0.55 -> 0.42 and
  // bluer, shadow radius 3 -> 1.8, clouds 0.56 -> 0.2, deeper zenith.
  // 21 Nov 2026: shutter tint '#8d6643' -> '#dcc3ae'. Every photo (2008, 41M56, 41M30, 41M34; facade-1 in shade) shows
  // honey/tan varnished pine; the model's were dark mahogany. With the 41M56 camera the shutter/wall ratio was
  // R 0.55 G 0.28 B 0.14 against the photo's 0.81 / 0.52 / 0.33 (41M34 about 0.65 / 0.43 / 0.29); it is now 0.80 / 0.53 /
  // 0.24. The tint multiplies the shutter texture's own honey base (#b48a5b), hence the pale value. Judged by eye.
  look: { toneMapping: 'neutral', exposure: 0.87, sun: 3.9, hemi: 0.42, hemiSky: '#cfdcf2', hemiGround: '#f0e2c8', shutter: '#dcc3ae', envIntensity: 0.55, sunColor: '#fff1dc', shadowRadius: 1.8,
    ground: '#e3ddd2', sky: { zenith: '#3f78c8', horizon: '#bcd3ec', clouds: 0.2 } },
  // presented side: the SW corner seen from the N-IIa. Camera fitted to the 2008 Catastro
  // facade photo (600×800 portrait): position, target, vertical fov and that photo's aspect.
  // Camera fitted to that photo (rms 18 px) and moved back along the same line to where the
  // photographer stood: on the pavement behind the clipped street hedge, at eye height, with a
  // normal lens (fov 50). A close wide-angle camera made the building look like a toy model.
  // The hedge fills the bottom of the frame as in the photo. `shift` moves the building away from the story card:
  // [x on wide screens, y on tall screens], in screen fractions.
  // warm-white render (sunlit ~240), brighter than the default tint
  // stone tint x0.8 (round 7): the pier read 9 L (2008) and 22 L (41M56) lighter than the photos
  // round 8 (17 Nov 2026): contrast 1.9 and normalScale 0.85 -> 1.4 so it reads as rubble with dark joints (facade-1), not an
  // olive wash; tint [0.8, 0.69, 0.55] -> [0.7, 0.5, 0.33], browner: the pier's dE 5 -> 3 (2008) and 16 -> 13 (41M56)
  textures: { asphalt: { id: 'Asphalt031', scale: 4, tint: [0.75, 0.75, 0.75] }, stone: { id: 'Rocks025', scale: 2.6, tint: [0.98, 0.78, 0.56], normalScale: 1.5, contrast: 1.7 }, render: { id: 'Plaster001', scale: 2.5, tint: [1.3, 1.27, 1.2], normalScale: 0.42, contrast: 0.8 }, concrete: { id: 'Concrete034', scale: 3, tint: [1.2, 1.18, 1.12] } },
  hero: { pos: [58, 1.7, -18], target: [23.5, 7.4, 19], fov: 41, aspect: 0.75, shift: [0.1, 0.1] },

  // real photos of the outside and the camera fitted to each: `node tools/compare.mjs --building hotel-emporda`
  // measures the model against them. cam = [px, py, pz, tx, ty, tz, vertical fov]. Regions are in
  // fractions of the photo, on clean patches of that surface.
  compare: [
    // 2008: the end wall is in shade and the south facade in sun, so the sun stood in the south-east
    // (morning; the photo's EXIF time of 14:39 cannot be right). ESTIMATED from the shadows: az 140, el 35.
    { id: 'catastro-2008', photo: 'buildings/sources/hotel-emporda/catastro-fachada.jpg', cam: [44.42, 1.67, -3.81, 24.9, 5.85, 18.58, 63.3],
      sun: { azimuth: 140, elevation: 35 },
      // in the photo but deliberately not in the model (owner decision: the hotel alone): the street
      // hedge and the 2008 sign, the cypress in front of the facade, the trees at the left edge
      ignore: [[0, 0.60, 1, 1], [0.71, 0.36, 0.84, 0.60], [0, 0.40, 0.05, 0.60]],
      regions: [
        { name: 'end wall (white render, in shade)', rect: [0.08, 0.36, 0.18, 0.50] },
        { name: 'south wall (white render, in sun)', rect: [0.547, 0.375, 0.593, 0.398] },
        { name: 'stone pier', rect: [0.29, 0.31, 0.385, 0.49] },
        { name: 'shutters', rect: [0.44, 0.31, 0.475, 0.355] },
        { name: 'canopy edge', rect: [0.63, 0.515, 0.76, 0.53] },
        { name: 'sky', rect: [0.55, 0.05, 0.90, 0.20] },
      ] },
    // 2017 Mapillary (yaron, CC BY-SA): the south facade from the parking south-west of the building.
    // Camera fitted to 12 points (end-wall top corners, slab corners at the pier and the corner bay,
    // the two western door heads per floor; eye height held at 1.6 m): rms 12 px.
    // Overcast: no cast shadows, so the sun is read from how bright each face is (south 69, west end
    // wall 59 in this frame; south 82, east 62 in 41M30): az 140, el 30 gives the same order and levels.
    // (The sun's real place at 10:41 UTC was az 137, el 66, but it was behind the clouds.)
    { id: 'mapillary-41M56', photo: 'buildings/sources/hotel-emporda/photos/mapillary/2017-07-01_10H41M56S060.jpg', cam: [39.71, 1.6, -22.23, 37.0, -2.71, 21.66, 55.1],
      sun: { azimuth: 140, elevation: 30 },
      // not modelled (owner decision): parking, hedges, oleanders, guard rail, road, hills and the
      // cypresses (one tall one in front of the facade, a big one at the right edge)
      ignore: [[0, 0.36, 1, 1], [0, 0.17, 0.545, 0.36], [0.795, 0.2, 0.83, 0.36], [0.87, 0, 1, 0.36], [0.53, 0.30, 0.87, 0.36]],
      regions: [
        { name: 'south wall (white render)', rect: [0.766, 0.146, 0.797, 0.167] },
        { name: 'end wall (white render)', rect: [0.551, 0.20, 0.574, 0.30] },
        { name: 'stone pier', rect: [0.634, 0.125, 0.647, 0.31] },
        { name: 'shutters', rect: [0.682, 0.143, 0.708, 0.167] },
        { name: 'railing', rect: [0.766, 0.172, 0.80, 0.195] },
        { name: 'roof edge (fascia and soffit)', rect: [0.656, 0.088, 0.797, 0.13] },
        { name: 'sky (overcast)', rect: [0.05, 0.02, 0.45, 0.17] },
      ] },
    // 2017 Mapillary from the south-east on Av. de Perpinyà: the south facade, the rounded SE corner, the
    // east facade and the SE canopy. Camera at the frame's GPS position (eye height 1.6 m), orientation
    // and lens fitted to the door heads of the two eastern bays on floors 1–3: rms 9 px.
    { id: 'mapillary-41M30', photo: 'buildings/sources/hotel-emporda/photos/mapillary/2017-07-01_10H41M30S088.jpg', cam: [-22, 1.6, -34.6, 1.49, -2.95, 24.03, 43.4],
      sun: { azimuth: 140, elevation: 30 },
      // not modelled: the street, cars, bins, the street lamp, the plane trees (their crowns reach x 0.5 at the top), the cypresses and the shed
      ignore: [[0, 0.42, 1, 1], [0.72, 0, 1, 0.42], [0.50, 0, 0.72, 0.16], [0, 0.18, 0.06, 0.42], [0.07, 0.25, 0.21, 0.42], [0.36, 0.25, 0.44, 0.42], [0.43, 0.30, 0.72, 0.42]],
      regions: [
        { name: 'south wall (white render)', rect: [0.285, 0.198, 0.312, 0.224] },
        { name: 'shutters', rect: [0.32, 0.19, 0.34, 0.224] },
        { name: 'attic wall', rect: [0.156, 0.146, 0.234, 0.177] },
        { name: 'east facade', rect: [0.375, 0.21, 0.405, 0.27] },
        { name: 'sky (overcast)', rect: [0.44, 0.02, 0.50, 0.15] },
      ] },
    // the hotel's own close-up of the SW corner, looking up (hotelemporda.com, img0182). Camera fitted to
    // 5 points (corner-bay roof slab ends, slab corners at the pier, the end wall's north top corner;
    // eye height 1.6 m): rms 6 px. Clear sky; sun from the south-west, low (slab shadows on the stone).
    // KNOWN CONFLICT: this viewpoint is 1.5 m outside the porch's west edge (Catastro part1) and below it,
    // so in the model the porch slab hides 9 of the 19 scored tiles (raycast); the photo shows the building
    // there. Pushing the camera back or up to clear the porch costs 5-12x the fit error. Either the porch
    // edge here is lower than 3.4 m (the ortho shows a red tiled roof) or it changed after 2017: not modelled.
    // Round 7: the porch is now 3.15 m (measured on the 2008 photo), which still hides most of those tiles.
    // A refit to 9 points of my own (end-wall top corners, the slab ends at the pier, the pier top) gave rms
    // 24 px at eye height 1.6 m and only 20 px with the camera 3 m BELOW the model's ground and 4 m further
    // west; neither clears the porch convincingly, so the camera is left as it was.
    { id: 'facade-1', photo: 'assets/photos/triple/facade-1.jpg', cam: [39.05, 1.6, 14.07, 29.84, 10.92, 20.41, 50.4],
      sun: { azimuth: 235, elevation: 30 },
      // the hedge in the foreground
      ignore: [[0.45, 0.80, 1, 1], [0.60, 0.62, 1, 0.80], [0.74, 0.40, 1, 0.62], [0.08, 0.88, 0.45, 1]],
      regions: [
        { name: 'end wall (white render, sunlit)', rect: [0.09, 0.46, 0.30, 0.80] },
        { name: 'stone (corner bay back wall)', rect: [0.49, 0.23, 0.58, 0.34] },
        { name: 'balcony soffit', rect: [0.40, 0.55, 0.50, 0.60] },
        { name: 'railing over stone', rect: [0.36, 0.33, 0.43, 0.39] },
        { name: 'south facade', rect: [0.68, 0.36, 0.77, 0.47] },
        { name: 'sky', rect: [0.05, 0.05, 0.40, 0.25] },
      ] },
  ],

  blocks: [
    // ---- part4: room block ----
    {
      id: 'sur', origin: [0, 0], poly: SUR,
      round: [{ at: 1, r: 2.8, steps: 12 }],
      // the stone pier at the SW corner: a solid fin out to the roof fascia line, about 1 m wide, rising
      // ~0.9 m above the roof slab (2008 photo: top at y 181 px; 41M56: 20 px wide, top above the roof band)
      // The corner-bay roof slab and balconies stop at the pier: in facade-1 their south end faces are lit and
      // the pier's stone shows between them and its south face; in the 2008 photo the roof slab ends at the pier
      // too. A roof overhang on edge 6 would mitre round the pier's west face, so that slab is a plain box
      // (same 0.4 m edge as before) and edge 6 has no overhang.
      // Owner (17 Nov 2026): the pier is not cut off above the roof slab; it runs up until it joins the building.
      // 41M56 (zoomed): the pier's south face is about a third of a shutter pair wide (0.5 m, not 1 m), its top is
      // 0.3-0.4 m above the south roof band, and a white upstand runs back from its top along the corner bay's
      // wall line to the end wall's parapet (same height). So: pier 0.5 m thick to 14.1, parapet 0.8 on edge 6.
      // facade-1 and the 2008 photo: the stone also shows ABOVE the corner bay's roof slab, in the same plane, running
      // back north; so the stone upstand continues to where the wall's stone ends (z 20.32) and the white parapet
      // takes over from there. (Codex read the photos independently and came to the same shape.) ESTIMATED: the
      // top height (14.1; the views give 14.0-14.4) and where stone turns to white on the upstand.
      solids: [{ box: [29.7, 0, 16.75, 30.2, 14.1, 18.05], material: 'stone' },
        { box: [29.7, 12.93, 18.05, 30.2, 14.1, 20.32], material: 'stone' },
        { box: [30.2, 13.25 - 0.32, 18.05, 32.2, 13.25 + 0.08, 22.62], material: 'white' }],
      facades: {
        0: [{ levels: [0], type: 'none' },
          // 21 Nov 2026: 41M56 (zoomed) shows two folding chairs and a small table on floors 2 and 3 just west of
          // the first door and again between the second and third doors (41M34 shows more, further east, not
          // placed). The model's balconies were empty. `sets` (engine, new) at 2.3 and 8.4 m, ±0.5 m; sizes ASSUMED.
          { type: 'balconies', stone: [[0, 0.5]], bays: SOUTH_BAYS, curtains: true,
            balcony: { depth: 1.2, fascia: 0.18, dividers: false, span: [0.5, 20.75], ...RAIL, sets: [{ at: 2.3, levels: [2, 3] }, { at: 8.4, levels: [2, 3] }] } }],
        // the quarter-round corner: balconies and the roof fascia follow the curve (41M30 / 41M34)
        r1: [{ levels: [0], type: 'none' }, { type: 'balconies', bays: [], balcony: { depth: 1.2, fascia: 0.22, dividers: false, ...RAIL } }],
        1: [{ levels: [0], type: 'windows' },
          { type: 'balconies', bays: [{ at: 2.4, h: 2.1, leaves: 'right' }], balcony: { depth: 1.2, fascia: 0.18, dividers: false, span: [-0.2, 9.0], ...RAIL } }],
        2: 'none', 3: 'none',
        // ground floor under the porch: dark glazing set back, the rest of the end wall above
        // 21 Nov 2026: these two ground-floor glazed bays (here and edge 6) took the block's default open wooden
        // shutters (`balcony.shutters`), which stood under the porch as two loose brown boards in the hero view. The
        // 2008 photo shows glazing with dark wooden frames under the porch and no shutter leaves: leaves: null.
        4: [{ levels: [0], type: 'glazed', bays: [{ at: 1.0, w: 1.6, kind: 'glazed', leaves: null }] }, { type: 'ribbed', joint: 1.15, flush: 0.012, shade: false }],
        5: 'blank',
        // corner bay: deep balconies with a thick fascia (facade-1). Its back wall is white
        // render with the door near the end wall; the stone covers its southern part and
        // wraps the corner into the south pier (2008 photo, zoomed).
        6: [{ levels: [0], type: 'glazed', stone: [[2.3, 4.6]], bays: [{ at: 1.15, w: 1.9, kind: 'glazed', leaves: null }] },
          { type: 'balconies', stone: [[2.3, 4.6]], bays: [{ at: 1.15, w: 1.2, h: 2.1, leaves: 'right' }],
            balcony: { depth: 2.0, fascia: 0.3, dividers: false, span: [0, 4.56], returns: [false, true], ...RAIL } }],
      },
      balcony: { shutters: true },
      // the blank end wall rises about 0.6–1 m above the roof slab (facade-1, 2008 photo)
      roof: { overhang: { 0: 1.3, r1: 1.3, 1: 1.3, default: 0 }, fascia: { 0: 0.35, r1: 0.35, 1: 0.35, 6: 0.32, default: 0.3 }, parapet: { 0: 0.45, r1: 0.45, 1: 0.45, 4: 0.8, 5: 0.8, 6: 0.8, default: 0 } },   // the white roof edge band is ~0.8 m: fascia + an upstand (41M56, 41M30)
      floors: [0, 1, 2, 3].map(surLevel),
    },
    {
      id: 'oeste', origin: [0, 0], poly: OESTE,
      // edge 1 = end wall; on the ground floor the reception's glazed entrance under the porch
      facades: { 0: 'none', 7: 'none', 1: [{ levels: [0], type: 'glazed' }, { type: 'ribbed', joint: 1.15, flush: 0.012, shade: false }], default: 'windows' },
      roof: { overhang: { 2: 0.3, 3: 0.3, 4: 0.3, 5: 0.3, 6: 0.3, default: 0 }, fascia: 0.3, parapet: { 1: 0.8, default: 0 } },
      floors: [0, 1, 2, 3].map(oesteLevel),
    },
    {
      id: 'este', origin: [8.71, 27.11], rot: 18.55, size: [7.88, 20.95],
      facades: {
        x0: [{ levels: [0], type: 'windows' }, { type: 'balconies', balcony: { depth: 1.2, fascia: 0.18, dividers: false, ...RAIL } }],
        x1: 'blank', z0: 'none', z1: 'windows',
      },
      balcony: { shutters: true },
      roof: { overhang: { x0: 1.3, z0: 0, default: 0.3 }, fascia: { x0: 0.35, default: 0.3 } },
      floors: [0, 1, 2, 3].map(esteLevel),
    },
    // attic, set back from the south facade; the lower box at its west end (photo 41M56)
    {
      id: 'atico', origin: [11.2, 19.6], size: [15.3, 7.0],
      facades: {
        // 21 Nov 2026: 41M56 (zoomed) and 41M34 show these two windows as wide, shallow strips high in the wall,
        // filled with a closed beige blind (0.8 x the wall's brightness), not dark glass: double 2.6 m (two panes) and
        // single 1.3 m (one pane), both about 0.6 m tall (0.28 x the door height below them). Their tops stay where
        // they were (1.9 m); sill 0.9 -> 1.3, h 1.0 -> 0.6, `blind` and `panes` (engine, new). ±0.1 m.
        // Rendered with the fitted 41M56 camera beside the photo (scaled on the door spacing below), the photo's windows
        // sit 1.0 m (double) and 1.3 m (single) further east and are about 17 % wider; 41M30, read against the attic's
        // own ends, agrees (1-1.5 m east, 10-20 % wider). Double at 10.2 -> 9.1, w 2.6 -> 3.0; single at 7.15 -> 5.65,
        // w 1.3 -> 1.5. ±0.4 m.
        S: { type: 'windows', curtains: true, bays: [{ at: 9.1, w: 3.0, kind: 'window', sill: 1.3, h: 0.6, leaves: null, blind: true }, { at: 5.65, w: 1.5, kind: 'window', sill: 1.3, h: 0.6, leaves: null, blind: true, panes: 1 }] },
        N: 'windows', W: 'blank', E: 'blank',
      },
      // 21 Nov 2026: in 41M56, 41M34 and the 2008 photo the attic is a plain white box with a sharp top edge and
      // no projecting roof slab; the model had a 0.25 m overhang with a 0.3 m fascia, which read as a cornice cap.
      // Overhang 0.25 -> 0 (the 0.3 m roof band now stands flush with the wall).
      // Same photos: the letters stand right on that top edge (41M56: 1 px gap at 1280 px; 41M34, 2008 alike), where the
      // model showed a 0.25 m gap with the posts; and with the 41M56 camera the attic's top edge projects 0.4 m above
      // the model's once the fit's height trend (door heads, slab, band, window heads) is taken out. So a 0.3 m parapet
      // flush with the wall: the box reads 0.3 m taller and the letters (still 0.3 m above the roof) sit on its edge.
      // ESTIMATED ±0.15 m.
      roof: { overhang: 0, fascia: 0.3, parapet: 0.3 },
      // Photo-derived letters (41M56 / 41M30): about 0.7–0.8 m high, with light support rails.
      // Mint paint and 0.3 m roof clearance; dimensions have ±0.15 m uncertainty.
      // 21 Nov 2026: 'HOTEL Empordà' -> 'HOTEL   Empordà' (three spaces). In 41M56 the gap between the words is 12 % of
      // the sign's length, with the roof flue standing in it; with one space it was 6 %. `fill` keeps the overall length.
      sign: { text: 'HOTEL   Empordà', color: '#63a58f', glow: 0, depth: 0.14, font: '900 {px}px Assistant, Arial, sans-serif', height: 0.8, side: 'S', from: 6.1, to: 15.7, inset: 0.35, lift: 0.3, fill: true },
      floors: [aticoLevel()],
    },
    {
      id: 'atico-oeste', origin: [26.5, 19.6], size: [2.0, 4.0], h: 2.3,
      // 21 Nov 2026: 41M56 (zoomed) shows this box's south face as a white cap over a wide dark slot that runs almost
      // its whole width, right under the cap (about 1.8 x 0.5 m), not a 1.3 m window lower down. Window 1.3 x 0.9
      // (sill 0.7) -> 1.8 x 0.55 (sill 1.45, head 2.0 m under the 2.05 m cap). ±0.15 m.
      facades: { S: { type: 'windows', bays: [{ at: 1.0, w: 1.8, kind: 'window', sill: 1.45, h: 0.55, leaves: null, panes: 1 }] }, N: 'blank', W: 'none', E: 'blank' },
      // 21 Nov 2026: rooftop plant on the attic roof (41M56 zoomed; the 2008 photo and 41M34 show the mast too): a
      // white flue rising about 1.7 m, just behind the gap between HOTEL and Empordà (world x 23.0), and a TV mast
      // with two cross bars further east (world x 21.2), about 2.8 m tall. In this block's frame (origin x 26.5, z 19.6)
      // so the boxes clip only this small block's geometry. The flue is round in the photo, a 0.5 m box here.
      // ESTIMATED: positions ±0.5 m, heights ±0.3 m, depth behind the letters ASSUMED.
      solids: [{ box: [-4.05, 16.0, 0.95, -3.55, 17.85, 1.45], material: 'white' },
        { box: [-4.13, 17.85, 0.87, -3.47, 17.95, 1.53], material: 'white' },
        { box: [-5.33, 16.0, 1.87, -5.27, 18.95, 1.93], material: 'iron' },
        { box: [-5.8, 18.35, 1.885, -4.8, 18.38, 1.915], material: 'iron' },
        { box: [-5.65, 18.75, 1.885, -4.95, 18.78, 1.915], material: 'iron' }],
      roof: { overhang: 0.2, fascia: 0.25 },
      floors: [{ level: 4, zones: [{ id: 'maquinas', kind: 'service', rect: [0, 0, 2.0, 4.0], name: T('Instalaciones', 'Instal·lacions', 'Plant room') }] }],
    },

    // ---- part5: restaurant El Motel (Catastro: 2 floors = this one + a lower level on the slope) ----
    {
      id: 'restaurante', origin: [0, 0], h: 3.3,
      poly: [[29.73, 10.29], [30.2, 18.05], [8.75, 18.05], [5.88, 18.66], [3.41, 12.13], [1.59, 6.52], [7.1, 5.04], [10.52, 4.63], [15.66, 4.55], [25.35, 5.36], [25.66, 10.02], [29.3, 10.27]],
      facades: { 1: 'none', 2: 'none', 0: { type: 'glazed', frame: 0.1 }, default: { type: 'glazed', frame: 0.1 } },
      roof: { overhang: 0.35, fascia: 0.4 },
      floors: [{ level: 0, zones: [
        { id: 'restaurante', kind: 'restaurant', room: 'restaurante', rect: [8.0, 6.0, 25.0, 17.9],
          name: T('Restaurante El Motel', 'Restaurant El Motel', 'El Motel Restaurant'),
          // the hotel's own words (hotelemporda.com/es/restaurantes, read 14 Nov 2026): "la cuna de la cocina catalana
          // contemporánea de la mano de su fundador Josep Mercader"; "desde 1961" is on its home page
          info: T('La cuna de la cocina catalana contemporánea, de la mano de su fundador Josep Mercader. Abierto desde 1961.',
            'El bressol de la cuina catalana contemporània, de la mà del seu fundador Josep Mercader. Obert des del 1961.',
            'The cradle of contemporary Catalan cooking, founded by Josep Mercader. Open since 1961.') },
      ] }],
    },
    // ---- parts 6, 7, 2, 3: low volumes (MEASURED outlines and floors) ----
    { id: 'p6', origin: [0, 0], h: 3.3, poly: [[6.03, 1.65], [7.1, 5.04], [1.59, 6.52], [0.49, 3.24]], facades: { default: 'windows', 1: 'none' }, roof: { overhang: 0.2, fascia: 0.3 },
      floors: [{ level: 0, zones: [] }] },
    { id: 'p7', origin: [0, 0], h: 3.0, poly: [[0.49, 3.24], [0, 1.56], [5.62, 0], [6.03, 1.65]], facades: { default: 'blank', 3: 'none' }, roof: { overhang: 0.2, fascia: 0.3 },
      floors: [{ level: 0, zones: [] }] },
    { id: 'p2', origin: [0, 0], poly: [[32.23, 34.23], [30.22, 38.36], [30.9, 43.72], [28.38, 44.3], [29.08, 48.27], [27.17, 48.82], [25.65, 44.7], [23.21, 45.54], [22.86, 44.49], [20.37, 36.68], [25.1, 35.18], [25.71, 34.91], [27.82, 34.55], [30.01, 34.21]],
      facades: { default: 'windows', 9: 'none', 10: 'none', 11: 'none', 12: 'none', 13: 'none', 6: 'none', 7: 'none' }, roof: { overhang: 0.2, fascia: 0.3 },
      floors: [{ level: 0, zones: [] }] },
    { id: 'p3', origin: [0, 0], poly: [[27.17, 48.82], [22.59, 50.13], [25.45, 58.65], [20, 60.5], [15.38, 46.97], [22.86, 44.49], [23.21, 45.54], [25.65, 44.7]],
      facades: { default: 'windows', 5: 'none', 6: 'none', 7: 'none' }, roof: { overhang: 0.25, fascia: 0.3 },
      floors: [{ level: 0, zones: [] }, { level: 1, zones: [] }] },
    // ---- SE canopy at floor-1 level on white columns, east facade (Mapillary 41M30 / 41M34; ±1 m) ----
    {
      id: 'porche-se', origin: [0, 0], poly: [[6.76, 21.27], [8.47, 26.39], [5.35, 27.44], [3.63, 22.32]],
      porch: { height: 3.75, thickness: 0.3, fascia: 0.45, columns: { edges: ['2'], at: [0.7, 4.7], size: 0.4, inset: 0.5 } },
      floors: [{ level: 0, zones: [] }],
    },
    // ---- part1: porch along the N-IIa (Catastro "0 floors": a covered porch) ----
    {
      id: 'porche', origin: [0, 0],
      poly: [[29.73, 10.29], [29.41, 3.53], [36.98, 3.42], [38.52, 34.4], [36.04, 34.3], [35.28, 34.52], [34.52, 34.73], [33.72, 35.06], [33, 35.41], [32.36, 35.78], [31.75, 37.11], [31.39, 38.51], [31.26, 39.17], [31.17, 39.96], [31.15, 41.35], [31.37, 42.82], [31.59, 43.48], [30.9, 43.72], [30.22, 38.36], [32.23, 34.23], [32.23, 22.62], [30.2, 22.62], [30.2, 18.05]],
      porch: { height: 3.15, thickness: 0.22, fascia: 0.3, soffit: '#efeae1', floor: '#c4bfb5', columns: { edges: ['2'], every: 4.6, size: 0.45, inset: 0.5 } },
      // soffit and floor tinted darker: under the porch the 2008 photo reads L 34 where the lit model read L 56.
      // Height 3.4 -> 3.15 m and fascia 0.24 -> 0.3 m (round 7): with the 2008 camera, the slab top at the SW
      // corner column sits on the 3.15 m projection and its lit front face spans about 0.3 m below it (±0.1 m).
      // 41M56 puts the canopy lower still (about 2.3 m), which would need the ground there to fall away; the
      // terrain is flat in the model, so that is NOT followed. The photo's soffit near the edge is light; a
      // light soffit tint looked closer but lowered the 2008 score by 2 (the scene there is already too light).
      floors: [{ level: 0, zones: [] }],
    },
  ],

  // site context in the same frame (OpenStreetMap, ODbL)
  street: null,
  // PRESENTATION DECISION (owner, 12 Nov 2026): the hotel stands alone on a clean pale stage.
  // Roads, parking, hedges, trees, signs, neighbours and hills made it look like an awkward
  // diorama, above all from above. The surveyed site is kept below as `siteSurvey` (unused by
  // the engine) in case a context view is wanted later: rename it to `site` to show it again.
  site: {
    // ASSUMED presentation apron, not a survey of the sloping street. Pale paving
    // and a low kerb appear in 41M30; this outline hugs the hotel/porch only.
    paved: [{ surface: 'paving', height: -0.12, pts: [[-1, 1], [6, -2], [27, 2], [28, 1], [39, 1], [41, 35], [34, 46], [29, 61], [18, 63], [13, 47], [2, 27], [-1, 7]] }],
  },
  siteSurvey: {
    // MEASURED: the 15 surrounding buildings, from OpenStreetMap (osm-context.json), outlines in this
    // building's frame; heights from building:levels (ASSUMED 2 where missing). Plain context volumes.
    neighbours: [
      {poly: [[91.7, -26.4], [89.4, -26.2], [89.1, -29.4], [84.7, -29.0], [84.6, -30.2], [84.3, -30.2], [84.3, -30.6], [82.3, -30.5], [82.0, -33.4], [84.0, -33.6], [82.9, -45.4], [81.0, -45.2], [80.7, -48.2], [82.7, -48.3], [82.6, -48.8], [84.6, -49.0], [84.5, -50.4], [88.0, -50.8], [87.4, -57.4], [83.9, -57.1], [83.8, -58.7], [81.8, -58.5], [81.7, -58.9], [79.8, -58.7], [79.5, -61.7], [81.5, -61.9], [80.4, -73.7], [78.4, -73.5], [78.2, -76.5], [80.2, -76.7], [80.1, -77.1], [82.1, -77.2], [82.0, -78.7], [85.5, -79.0], [84.9, -85.7], [81.4, -85.4], [81.2, -87.0], [79.3, -86.8], [79.2, -87.2], [77.2, -87.0], [77.0, -90.0], [79.0, -90.2], [77.9, -102.0], [75.9, -101.8], [75.7, -104.8], [77.6, -105.0], [77.6, -105.3], [83.2, -105.8], [83.0, -107.3], [82.8, -110.5], [85.0, -110.7], [88.2, -111.0], [88.1, -112.0], [92.9, -112.4], [93.9, -100.6], [95.6, -100.7], [96.1, -95.2], [94.4, -95.0], [96.3, -71.9], [97.9, -72.0], [98.4, -66.6], [96.7, -66.4], [98.6, -43.3], [100.3, -43.4], [100.7, -38.0], [99.0, -37.8], [100.0, -26.1], [95.3, -25.7], [95.2, -26.7]], h: 12.8},
      {poly: [[4.9, -11.5], [-3.7, -9.9], [-4.3, -12.9], [-6.0, -18.6], [3.4, -20.2]], h: 3.8},
      {poly: [[-57.3, -29.1], [-60.6, -28.1], [-62.3, -33.4], [-59.0, -34.4], [-47.1, -38.2], [-46.2, -35.2], [-46.7, -35.0], [-46.0, -32.9], [-53.6, -30.3]], h: 6.8},
      {poly: [[-35.1, -48.3], [-41.3, -46.3], [-43.1, -51.7], [-36.9, -53.7], [-35.5, -49.6]], h: 3.8},
      {poly: [[-55.4, -23.6], [-58.8, -22.5], [-60.6, -28.1], [-57.3, -29.1], [-53.6, -30.3], [-46.0, -32.9], [-45.2, -33.1], [-44.4, -30.7], [-42.7, -31.2], [-41.6, -27.9]], h: 6.8},
      {poly: [[-48.5, -62.0], [-51.4, -61.0], [-60.1, -58.2], [-66.0, -56.3], [-69.4, -55.2], [-77.4, -79.5], [-68.2, -82.6], [-68.1, -82.6], [-62.2, -84.6], [-56.7, -86.4], [-55.5, -86.8], [-54.7, -84.8], [-48.0, -65.1], [-47.1, -62.4]], h: 6.8},
      {poly: [[-31.5, -37.5], [-33.5, -36.9], [-37.7, -35.6], [-39.4, -40.6], [-33.1, -42.5], [-32.1, -39.3]], h: 3.8},
      {poly: [[-38.9, -59.8], [-45.2, -57.7], [-46.8, -62.5], [-40.5, -64.6], [-39.3, -60.8]], h: 3.8},
      {poly: [[-59.0, -34.4], [-62.3, -33.4], [-64.2, -39.0], [-60.9, -40.1], [-48.4, -44.2], [-47.1, -44.6], [-46.1, -41.2], [-47.1, -40.9], [-46.3, -38.5], [-47.1, -38.2]], h: 6.8},
      {poly: [[-39.2, -31.6], [-40.3, -34.8], [-37.7, -35.6], [-33.5, -36.9], [-32.4, -33.8]], h: 3.8},
      {poly: [[-62.5, -45.2], [-65.8, -44.0], [-67.0, -47.8], [-63.7, -48.9], [-64.8, -52.0], [-57.4, -54.4], [-57.2, -53.7], [-51.4, -55.6], [-50.4, -52.5], [-51.1, -52.3], [-50.1, -49.4]], h: 6.8},
      {poly: [[-64.8, -52.0], [-68.0, -50.9], [-69.4, -55.2], [-66.0, -56.3], [-60.1, -58.2], [-51.4, -61.0], [-49.8, -56.1], [-51.4, -55.6], [-57.2, -53.7], [-57.4, -54.4]], h: 6.8},
      {poly: [[-60.9, -40.1], [-64.2, -39.0], [-65.8, -44.0], [-62.5, -45.2], [-50.1, -49.4], [-48.4, -44.2]], h: 6.8},
      {poly: [[-33.1, -42.5], [-39.4, -40.6], [-41.3, -46.3], [-35.1, -48.3], [-33.8, -44.3]], h: 3.8},
      {poly: [[-38.9, -59.8], [-37.3, -54.9], [-36.9, -53.7], [-43.1, -51.7], [-45.2, -57.7]], h: 3.8},
    ],
    // far silhouette (hills and tree lines round the Empordà plain; shape is not measured)
    hills: { radius: 235, height: 20 },
    roads: [
      { name: 'N-IIa', width: 9, lines: 'centre', pts: [[53.9, -54.5], [54.2, -12.2], [54.2, 2.3], [54.3, 26.7], [54.6, 49.0], [55, 90]] },
      { name: 'Av. de Perpinyà', width: 7, pts: [[-18.2, -30.2], [16.8, 77.7]] },
      { name: "C. d'Elx", width: 6.5, pts: [[41.9, -50.5], [42.5, -15.3], [44.1, -13.2], [46.6, -11.9], [54.2, -12.2]] },
      { name: 'C. Norfeu', width: 6.5, pts: [[-18.2, -30.2], [-14.5, -31.4], [41.9, -50.5]] },
    ],
    // paved forecourt and parking between the porch and the N-IIa, the yard south of the
    // restaurant, and the turning area at the end of C. d'Elx (Mapillary 41M56 / 41M58)
    paved: [{ pts: [[38.6, -9], [49.6, -9], [49.6, 46], [33, 46], [32, 44], [38.6, 34.5]], surface: 'paving' }, { pts: [[30, -9], [38.6, -9], [38.6, 3.4], [29.4, 3.5]], surface: 'paving' },
      [[35.5, -33], [49.5, -33], [49.5, -12.5], [35.5, -12.5]]],
    // footpaths seen on the PNOA ortho: along the east side of the building and out to the corner
    walks: [{ pts: [[4.5, 30.5], [-1.2, 31.5], [-4.5, 46], [-9, 62]], width: 2.2 }, { pts: [[6.5, 14.5], [-0.5, 14], [-2, 24]], width: 1.6 }],
    parking: [{ a: [49.4, -6], b: [49.4, 32], every: 2.5, depth: 5 }, { a: [49.4, 33], b: [49.4, 45], every: 2.5, depth: 5 }],
    // steel guard rail along the westward branch of C. d'Elx, cypress hedge behind it
    rails: [[35.6, -11.6, 49.4, -11.6]],
    hedges: [{ from: [36.0, -3.2], to: [45.0, 4.6], h: 1.6, w: 0.9, columns: true, pitch: 0.55 }, { from: [35.6, -8.0], to: [49.6, 4.0], h: 1.1, w: 0.9, columns: true, pitch: 0.5 }, { from: [49.6, 4.0], to: [53, 8], h: 1.1, w: 0.9, columns: true, pitch: 0.5 }, { from: [35.0, -10.4], to: [50.2, -10.4], h: 2.0, w: 0.95, columns: true, pitch: 0.55 }, { from: [50.2, -10.0], to: [50.2, 44], h: 1.9, w: 0.95, columns: true, pitch: 0.55 }, [-2, -2, -1.2, 12, 1.6]],
    // the tall cypress in front of the middle of the south facade (2008 photo, 41M56)
    cypresses: [[19, 15.0, 13], [24.5, 13.8, 9], [33.5, -8.5, 8], [-2.5, 8, 9], [-3.5, 14, 10], [2, -3, 8], [37.5, -9.2, 6.5]],
    oleanders: [[37.6, -30, 1.1], [37.4, -27, 1.2], [37.3, -24, 1.15], [37.2, -21, 1.2], [37.0, -18, 1.1], [36.8, -15, 1.0], [14, 2.6], [18, 2.5], [22, 2.8], [26.5, 3.0]],
    trees: [[-12, 5, 9], [-10, 22, 10], [-8, 31, 9], [-6, 40, 9], [-9, 14, 8], [4, 58, 8]],
    // 'el motel' box sign behind the C. d'Elx hedge (Mapillary 2017, the latest street photos).
    // The green-disc "Hotel Empordà" totem by the porch is in the 2008 Catastro photo only: it is
    // not in the 2017 frames (41M58) and the hotel's current logo is a grey oval, so it is left out.
    // To show it again: { text: 'Hotel|Empordà', at: [40.1, 5.7], rot: -33, w: 2.2, h: 1.45, post: 0.35, panel: '#f4f3ef', disc: '#2f8f3a', color: '#ffffff' }
    signs: [{ text: 'el motel', at: [40.5, -9.6], rot: 180, w: 2.4, h: 1.0, post: 0.9 }],
  },

  // the scroll story (shown while the building draws and builds itself)
  story: {
    es: [
      { kicker: 'Figueres · desde 1961', title: 'Hotel Empordà', body: 'Desliza para verlo nacer.' },
      { kicker: 'El plano', title: 'Todo empieza con un trazo', body: 'La planta baja: la recepción, el porche y el restaurante El Motel.' },
      { kicker: 'La construcción', title: 'Planta a planta', body: 'Tres plantas de habitaciones con balcón y el ático de las suites.' },
      { kicker: 'Hoy', title: 'Balcones al Empordà', body: 'Con vistas a la llanura y al Pirineo.' },
      { kicker: 'Por dentro', title: 'Cada planta, cada habitación', body: 'Abre el edificio y elige dónde quieres dormir.' },
    ],
    ca: [
      { kicker: 'Figueres · des del 1961', title: 'Hotel Empordà', body: 'Llisca per veure’l néixer.' },
      { kicker: 'El plànol', title: 'Tot comença amb un traç', body: 'La planta baixa: la recepció, el porxo i el restaurant El Motel.' },
      { kicker: 'La construcció', title: 'Planta a planta', body: 'Tres plantes d’habitacions amb balcó i l’àtic de les suites.' },
      { kicker: 'Avui', title: 'Balcons a l’Empordà', body: 'Amb vistes a la plana i al Pirineu.' },
      { kicker: 'Per dins', title: 'Cada planta, cada habitació', body: 'Obre l’edifici i tria on vols dormir.' },
    ],
    en: [
      { kicker: 'Figueres · since 1961', title: 'Hotel Empordà', body: 'Scroll to watch it take shape.' },
      { kicker: 'The plan', title: 'It starts with a line', body: 'The ground floor: reception, the porch and El Motel restaurant.' },
      { kicker: 'The build', title: 'Floor by floor', body: 'Three floors of rooms with balconies, and the suites in the attic.' },
      { kicker: 'Today', title: 'Balconies over the Empordà', body: 'Looking out over the plain and the Pyrenees.' },
      { kicker: 'Inside', title: 'Every floor, every room', body: 'Open up the building and choose where you’d like to stay.' },
    ],
  },
};
