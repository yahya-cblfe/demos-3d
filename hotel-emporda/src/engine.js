// Viewer engine: builds a room from its config and drives camera, hotspots and UI.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as B from './builders.js';
import { paintBackdrop } from './backdrops.js';
import { createPhotoProjector } from './base/photo-projector.js';
import { createPhotoAtlas } from './base/photo-atlas.js'; // photo-atlas
import { createNav } from './base/nav.js';
import { toTexture, tvScreenCanvas } from './textures.js';
import { UI } from './i18n.js';
import { bakeableMeshes, generateLightmapUVs, exportForBake } from './lightmap.js';
import { AMENITY_ICONS, AMENITY_IDS, AMENITY_LINKS } from './icons.js';
import { ROOMS } from '../rooms/index.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// realista.js (the post-processing stack: bloom, SMAA, their shaders; about 140 kB of modules) is imported when a
// room first needs it (loadRealista), not before the first frame of every room.

// Photos and tile scans decode off the main thread. flipY is read when the
// bitmap arrives (callers set it synchronously after load() returns). A bitmap
// ignores UNPACK_FLIP_Y in WebGL, so a flip the caller asked for is baked in
// and flipY is then cleared. Lightmaps set flipY = false before the callback.
//
// One file, one download, one decode, one GPU upload (perf, 17 Nov 2026). materials.js caches a texture per
// (file, tiling, rotation), so a scan used at two tile sizes was fetched, decoded and uploaded once per size:
// Doble Standard fetched Fabric019's three maps four times each and Wood026's three times, about 3.5 MB of
// repeats in every room, and held each copy in GPU memory. Now the file is fetched once (by URL), decoded once
// per (flip, size cap), and every texture made from it shares one THREE.Source, which three.js uploads once for
// all textures with the same sampler settings (repeat and offset are uniforms, not part of the upload).
// texture.userData.maxSize (read when the file arrives, like flipY): scale the picture down so its longer side
// is at most that many pixels, off the main thread (phones; see TEX_MAX).
// The fetch is marked low priority: the bedding model, the sky HDR and the code that the first frame waits for
// go first on a slow connection, the surface scans fill in after (they never held up the first frame).
function installAsyncTextures({ texMax = 0 } = {}) {
  if (typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return;
  const opts = { premultiplyAlpha: 'none', colorSpaceConversion: 'default' };
  const blobs = new Map(), decoded = new Map();
  const blobOf = (src) => {
    if (!blobs.has(src)) {
      const p = fetch(src, { priority: 'low' }).then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${src}`);
        return r.blob();
      });
      p.catch(() => blobs.delete(src));   // a failed fetch is tried again by the next texture that asks
      blobs.set(src, p);
    }
    return blobs.get(src);
  };
  // the decoded picture for one (file, flip, cap), plus the Source the first texture made from it
  const decode = (src, flip, cap) => {
    const key = `${src}|${+flip}|${cap}`;
    if (!decoded.has(key)) {
      const p = blobOf(src).then((blob) => createImageBitmap(blob, { ...opts, imageOrientation: 'none' })).then((bitmap) => {
        const big = Math.max(bitmap.width, bitmap.height), k = cap && big > cap ? cap / big : 1;
        if (!flip && k === 1) return bitmap;
        const o = { ...opts, imageOrientation: flip ? 'flipY' : 'none' };
        if (k < 1) Object.assign(o, { resizeWidth: Math.max(1, Math.round(bitmap.width * k)), resizeHeight: Math.max(1, Math.round(bitmap.height * k)), resizeQuality: 'high' });
        return createImageBitmap(bitmap, o).then((out) => { bitmap.close?.(); return out; });
      }).then((image) => ({ image, source: null }));
      p.catch(() => decoded.delete(key));
      decoded.set(key, p);
    }
    return decoded.get(key);
  };
  THREE.TextureLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    const texture = new THREE.Texture();
    const manager = this.manager || THREE.DefaultLoadingManager;
    let src = url || '';
    if (this.path) src = this.path + src;
    src = manager.resolveURL(src);
    manager.itemStart(src);
    const fail = (err) => { manager.itemError(src); manager.itemEnd(src); if (onError) onError(err); };
    // the material scans (assets/tex/) take the device's cap unless the caller set its own
    const capOf = () => texture.userData.maxSize ?? (texMax && /(^|\/)assets\/tex\//.test(src) ? texMax : 0);
    blobOf(src).then(() => decode(src, texture.flipY, capOf())).then((d) => {
      if (d.source) texture.source = d.source;
      else { texture.image = d.image; d.source = texture.source; }
      texture.flipY = false;   // already flipped (or never asked to be)
    }).then(() => {
      texture.needsUpdate = true;
      if (onLoad) onLoad(texture);
      manager.itemEnd(src);
    }).catch((err) => {
      // Bitmap decode can reject; an Image element is the same path the loader used before.
      const img = new Image();
      img.onload = () => {
        texture.image = img;
        texture.needsUpdate = true;
        if (onLoad) onLoad(texture);
        manager.itemEnd(src);
      };
      img.onerror = () => fail(err);
      img.src = src;
    });
    return texture;
  };
}

// Join static meshes that share a parent and a material. Opaque lit surfaces
// stay as they are: the occlusion bake is keyed by mesh count and chart layout,
// and merging them would drop the baked map. Glass and other unlit/transparent
// pieces are outside that bake.
function mergeStaticGeometry(root) {
  const parents = new Set();
  root.traverse((o) => { if (o.isMesh && o.parent) parents.add(o.parent); });
  const keep = (o) => {
    const u = o.userData || {};
    return u.floor || u.mirror || u.action || u.cover || u.aoSkip || u.noOcclude || u.noCast || u.slide || u.open != null || u.type;
  };
  let removed = 0, made = 0;
  for (const parent of parents) {
    const buckets = new Map();
    for (const o of [...parent.children]) {
      if (!o.isMesh || o.children.length || o.isSkinnedMesh || keep(o)) continue;
      const m = o.material;
      if (!m || Array.isArray(m)) continue;
      if (m.isMeshStandardMaterial && !m.transparent) continue;
      const g = o.geometry;
      if (!g?.attributes?.position || g.morphAttributes?.position) continue;
      o.updateMatrix();
      const attrs = Object.keys(g.attributes).sort().join(',');
      const key = [m.uuid, +o.castShadow, +o.receiveShadow, o.renderOrder, +o.visible, attrs].join('|');
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(o);
    }
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(o.matrix);
        return g;
      });
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, list[0].material);
      mesh.castShadow = list[0].castShadow;
      mesh.receiveShadow = list[0].receiveShadow;
      mesh.renderOrder = list[0].renderOrder;
      mesh.visible = list[0].visible;
      mesh.name = 'merged';
      parent.add(mesh);
      for (const o of list) parent.remove(o);
      removed += list.length;
      made++;
    }
  }
  if (removed) console.info(`[merge] ${removed} static meshes into ${made}`);
}

const $ = (s) => document.querySelector(s);
const V3 = THREE.Vector3;
const deg = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const EYE = 1.6;
const LANGS = ['es', 'ca', 'en'];

export async function start() {
  performance.mark?.('room:start');
  // TEX_MAX: phones (coarse pointer, a drawing buffer under 1.5 Mpx: a 390x844 phone at its 1.5x cap is 0.74 Mpx)
  // keep the surface scans at 512 px. A 1024 px scan there is a quarter of a gigabyte of texture memory over a
  // room (about 45 maps with mipmaps) for detail the screen cannot show; 512 is a quarter of that, decoded and
  // uploaded four times faster. Tablets and every pointer-driven screen keep the files' own 1024 px.
  const TEX_MAX = matchMedia('(pointer: coarse)').matches && innerWidth * innerHeight * Math.min(window.devicePixelRatio || 1, 1.5) ** 2 < 1.5e6 ? 512 : 0;
  installAsyncTextures({ texMax: TEX_MAX });
  const params = new URLSearchParams(location.search);
  const roomParam = params.get('room') || '';
  const roomId = ROOMS.some((r) => r.id === roomParam) ? roomParam : ROOMS[0].id;
  const room = (await import(`../rooms/${roomId}.js`)).default;
  room.id = roomId;
  room.lights = { spots: [], downlights: [], points: [], sunFrom: [4.5, 7.5, -7], ...(room.lights || {}) };
  // builders: shared ones plus the room's own module (src/builders-<id>.js)
  const BUILD = { ...B.BUILDERS, wainscot: (M, f) => B.wainscot(M, f.len, f), tvUnit: B.tvUnit };
  if (room.builders && /^builders-[a-z0-9-]+\.js$/.test(room.builders)) {
    const mod = await import(`./${room.builders}`);
    for (const [k, v] of Object.entries(mod)) if (typeof v === 'function') BUILD[k] = v;
  }
  const hasBackdrop = !!room.backdrop;
  // OWNER DECISION (12 Nov 2026): no pictures outside the windows or on the terraces for now; they looked
  // ugly. Outside is plain bright emptiness by day and dark by night. A room shows its panorama or
  // view photos again with `backdrop: { show: true, ... }`.
  const showOutside = room.backdrop?.show === true;
  if (!hasBackdrop) room.backdrop = { center: [room.size.w / 2, 0], radius: 40, bottom: -12, height: 30, options: ['figueres'] };

  const navLang = (navigator.language || 'es').slice(0, 2);
  const state = {
    lang: LANGS.includes(params.get('lang')) ? params.get('lang') : LANGS.includes(navLang) ? navLang : 'es',
    mode: 'transition',
    view: null,
    beds: 'together',
    night: false,
    backdrop: room.backdrop.options[0],
    roomId,
    tvOn: room.tv?.on !== false,  // the TV greets you with the welcome screen (measured 12 Nov 2026: starting it off, as three workers asked, lowered the TV views by 2-3 points and the Triple's photo views by up to 8); a click on the TV switches it
    lightsOn: true,
    viewPhotos: true,     // arriving at a view that has a hotel photo shows that photo, alone, until the visitor moves
    wardrobeOpen: false,
    card: null,
    real: false,
    photoIdx: 0,
    realista: params.get('realista') === '1',
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  // A room whose default is the baked light (room.useBake) opens with the Realista look on, screen effects
  // included: that is the picture its light was balanced and measured for (13 Nov 2026, Doble Superior: bed-2
  // scores 83 with them, 76 without). Phones keep the single plain pass; ?realista=0 or ?bake=off opts out.
  if (room.useBake && !coarse && params.get('realista') !== '0' && !['off', 'export'].includes(params.get('bake'))) state.realista = true;
  let realistaMod = null, realistaPromise = null;
  const loadRealista = () => (realistaPromise ||= import('./realista.js').then((m) => { realistaMod = m; return m; }));
  // a room that opens in Realista fetches the stack now, alongside the build, and the first frame waits for it
  if (state.realista) loadRealista().catch(() => {});

  // ---------- renderer / scene ----------
  const stage = $('#stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });

renderer.outputEncoding = THREE.sRGBEncoding;
  // ---------- quality ----------
  // auto: start at a capped pixel ratio; while moving frames stay slow, step
  // down (never back up): pixel ratio to a floor, then mirror reflections, then
  // the screen-space AO fallback, then the ceiling lights' shadows, then the
  // reading spots' shadows (see stepDown).
  // ?q=high keeps everything at full (never degrades), ?q=low starts cheap.
  const qParam = params.get('q');
  const dpr = window.devicePixelRatio || 1;
  // Still frames (17 Nov 2026): desktop / laptop 1.5-2x, supersampled even on a 1x screen (thin edges stay jagged
  // at 1x); phone / tablet up to 1.5x of its 2-3x screen (was 1x: soft). Both under a pixel budget (a 4K monitor
  // or a big tablet). Motion drops lower (motionRatio, unchanged) and comes back here when the camera settles;
  // the adaptive step-down still lowers this when moving frames stay slow.
  const pxFit = Math.sqrt((coarse ? 3.5e6 : 9e6) / Math.max(1, innerWidth * innerHeight));
  const prCap = Math.max(1, Math.round(Math.min(coarse ? 1.5 : 2, pxFit) * 100) / 100);
  const prFloor = Math.min(dpr, coarse ? 0.75 : 1);
  const quality = {
    mode: params.get('legacy') === '1' ? 'legacy' : qParam === 'high' || qParam === 'low' ? qParam : 'auto',
    // mirrors: real reflections everywhere (phones at a lower resolution, B.MIRROR_RES below). mirrorSettle: the
    // reflection is redrawn on every second moving frame (every third on phones) and when the view comes to rest (it
    // used to keep one picture for the whole movement: see the mirror passes below). The adaptive step-down goes to that instead of switching mirrors
    // off (a blank mirror); ?mirrors=settle | live forces either.
    pr: Math.min(coarse ? dpr : Math.max(dpr, 1.5), prCap), prFloor, prCap, motionPr: null, mirrors: true, mirrorSettle: coarse, gtao: true, ceilingShadows: !coarse, spotShadows: !coarse, level: 0,
  };
  if (coarse && (params.get('mirrors') === 'settle' || params.get('mirrors') === 'live')) quality.mirrorSettle = params.get('mirrors') === 'settle';
  if (quality.mode === 'legacy') quality.pr = Math.min(dpr, 2); // ?legacy=1 keeps the old cap for A/B
  if (quality.mode === 'low') Object.assign(quality, { pr: Math.min(prFloor, prCap), mirrorSettle: coarse, gtao: false, ceilingShadows: false, spotShadows: false });
  renderer.setPixelRatio(quality.pr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // AgX keeps sunlit cloth and lamp highlights from clipping the way a
  // linear curve does, and it holds colour better than ACES in this room.
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Opt-in per-room look (rooms without a `look` block render exactly as before):
  //   tone: 'neutral'  Khronos PBR Neutral instead of AgX: whites stay white, so a
  //                    high-key photo (bright warm walls) can be matched
  //   glare: 0..1      size of the lens glare discs on spots and downlights
  //   glareDay: 0..1   their opacity by day (the photos show no disc in daylight)
  //   halo: 0..1       the warm glow round each reading spot's housing (night)
  //   haloDay: 0..1    the same by day
  const LOOK = room.look || {};
  if (LOOK.tone === 'neutral') renderer.toneMapping = THREE.NeutralToneMapping;
  stage.appendChild(renderer.domElement);

  // ---------- render on demand ----------
  // A frame is drawn only when something changed: invalidate() asks for one.
  // Camera motion, tweens, animations, held keys and inertia keep the loop
  // drawing by themselves (see drawFrame). ?legacy=1 restores the old
  // always-on loop and per-frame shadow maps (for A/B comparisons).
  const LEGACY = params.get('legacy') === '1';
  let dirty = 2;
  let raf = 0;
  let loopOn = false; // armed after the shader warm-up, so setup invalidations don't draw early
  function kick() { if (!loopOn || LEGACY || raf) return; raf = requestAnimationFrame(onFrame); }
  const invalidate = (n = 1) => { dirty = Math.max(dirty, n); kick(); };
  // Shadow maps are rendered once, then again only when a caster, a blocker
  // or a light changes. The camera moving does not. Each lamp's own shadow
  // follows the same rule (a point light is six passes; it must not redo them
  // every frame). ?legacy=1 restores per-frame maps.
  renderer.shadowMap.autoUpdate = LEGACY;
  renderer.shadowMap.needsUpdate = true;
  const shadowLights = [];
  function trackShadow(L) {
    if (!L?.castShadow || !L.shadow) return;
    if (!LEGACY) { L.shadow.autoUpdate = false; L.shadow.needsUpdate = true; }
    if (!shadowLights.includes(L)) shadowLights.push(L);
  }
  const touchShadows = () => {
    renderer.shadowMap.needsUpdate = true;
    for (const L of shadowLights) if (L.shadow) L.shadow.needsUpdate = true;
  };
  const shadowsDirty = () => { touchShadows(); invalidate(); };
  {
    // textures and models arrive after the first frame: redraw (and re-shadow,
    // alpha-tested leaves) as each one lands
    const lm = THREE.DefaultLoadingManager, itemEnd = lm.itemEnd;
    lm.itemEnd = function (url) { itemEnd.call(this, url); shadowsDirty(); };
  }
  document.addEventListener('visibilitychange', () => invalidate());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1, 0.03, 200);
  camera.rotation.order = 'YXZ';
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studioEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = studioEnv;
  // Chrome, aluminium, steel: they keep the studio surroundings to mirror (see below). Every metal material is
  // registered here, copies included (cloneMat), and applyLight sets all of them from one rule (metalEnv).
  // Was a list filled once at start-up: copies made later (the occlusion map's plain copies for thin parts, which
  // is every tap, rail and leg; the baked light's copies) kept the builder's 1.8 for good: glowing white taps that
  // did not dim at night.
  const metalMats = new Set();
  const isMetal = (mm) => !!(mm && mm.isMeshStandardMaterial && mm.metalness >= 0.5);
  function registerMetal(mm) {
    if (!isMetal(mm)) return;
    if (!mm.envMap) { mm.envMap = studioEnv; mm.needsUpdate = true; }
    if (mm.envMap === studioEnv) metalMats.add(mm);
  }
  // every metal under the room (called at start-up and after anything that swaps materials)
  function scanMetals() {
    root.traverse((o) => { if (o.isMesh) for (const mm of [].concat(o.material)) registerMetal(mm); });
  }
  // How strongly a metal mirrors the studio: by day a lit bathroom (bath-1, bath-2: the tap body mid-grey with a
  // few bright streaks, clearly darker than the white basin), at night the lamps only, almost nothing with the
  // lights off. One rule for the live and the baked mode.
  const METAL_ENV = { day: 1.0, night: 0.3, dark: 0.04 };
  // The HDR fetch overlaps wall and furniture construction. It is applied
  // before the first frame, so the picture matches a blocking load.
  const hdrPromise = new RGBELoader().loadAsync('assets/hdri/day.hdr').then((hdr) => {
    const env = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    return env;
  }).catch((e) => { console.warn('[env] HDRI not loaded, using the room probe', e); return null; });
  // The cloth-simulated duvets (1.6 MB) are read only by the bed builders (B.bedCover, through a type named
  // ...bed...: bed, suiteBed). A room without one (the restaurant) no longer downloads them before its first frame.
  const hasBed = !!room.beds || room.furniture.some((f) => /bed/i.test(f.type || ''));
  const beddingPromise = !hasBed ? Promise.resolve() : new GLTFLoader().loadAsync('assets/models/bedding.glb').then((gltf) => {
    const geos = {};
    gltf.scene.traverse((o) => { if (o.isMesh) geos[o.name] = o.geometry; });
    B.ASSETS.bedding = geos;
  }).catch((e) => { console.warn('[assets] bedding.glb not loaded, using procedural bedding', e); });
  // door levers and hinge knuckles, modelled in Blender (tools/door-hardware.py, 56 kB)
  const hardwarePromise = new GLTFLoader().loadAsync('assets/models/door-hardware.glb').then((gltf) => {
    const geos = {};
    gltf.scene.traverse((o) => { if (o.isMesh) geos[o.name] = o.geometry; });
    if (geos.lever && geos.leverCap && geos.hinge) B.ASSETS.hardware = geos;
  }).catch((e) => { console.warn('[assets] door-hardware.glb not loaded, using plain handles', e); });

  B.MIRROR_RES.base = coarse ? 512 : 2048;          // real mirrors: reflection resolution
  B.MIRROR_RES.scissor = !LEGACY;                    // ...drawn only where the mirror is on screen
  const M = B.makeMaterials(room.materials || {});
  const root = new THREE.Group();
  scene.add(root);
  const walls = B.buildWalls(room, M, root);
  B.buildFloors(room, M, root);
  const ceiling = B.buildCeiling(room, M, root);
  await Promise.all([beddingPromise, hardwarePromise]);

  const named = {};
  const lightFixtures = [];
  const cabinetDoors = [], slideDoors = [], curtains = [];
  let tvScreen = null;
  for (const f of room.furniture) {
    const make = BUILD[f.type];
    if (!make) { console.warn(`[room] no builder for "${f.type}"`); continue; }
    const r = make(M, f);
    const obj = r.isObject3D ? r : r.group;
    if (r.screen) tvScreen = r.screen;
    if (r.doors) cabinetDoors.push(...r.doors);
    obj.position.set(f.pos[0], f.y || 0, f.pos[1]);
    obj.rotation.y = deg(f.rot || 0);
    // f.wall: hidden with that wall in the dollhouse; f.ceiling: hidden with the ceilings
    (f.wall && walls[f.wall] ? walls[f.wall].group : f.ceiling ? ceiling : root).add(obj);
    if (f.id) named[f.id] = obj;
    if (r.doors) obj.userData.action = 'wardrobe';      // click it to open / close
    if (f.action) obj.userData.action = f.action;       // e.g. 'slide:bathDoor' on a door frame
    if (f.slideTo) {                                    // sliding door: click to slide between pos and slideTo
      obj.userData.action = 'slide:' + f.id;
      obj.userData.slide = { a: new V3(f.pos[0], f.y || 0, f.pos[1]), b: new V3(f.slideTo[0], f.y || 0, f.slideTo[1]), shut: false };
      slideDoors.push(obj);
    }
    obj.userData.type = f.type;
    // base v2 part 4: everything a guest can touch answers a click
    if (/spot|cylinder|downlight|lamp|sconce|pendant|lightBar|deskItems/i.test(f.type)) lightFixtures.push(obj);
    if (r.screen?.parent && r.screen.parent !== obj) r.screen.parent.userData.action = 'tv';
    if (f.type === 'curtain') curtains.push({ f, obj });
  }
  // Curtains draw along their rail. The one that carries the rail (railLen, railX) says which way the window is;
  // a curtain without a rail closes towards the nearest railed one on the same wall. A pair meets in the middle.
  for (const c of curtains) {
    const w = c.f.w ?? 0.35, rot = deg(c.f.rot || 0);
    const railed = c.f.rail !== false && c.f.railLen ? c : curtains.filter((o) => o !== c && o.f.rail !== false && o.f.railLen && (o.f.rot || 0) === (c.f.rot || 0))
      .sort((p, q) => Math.hypot(p.f.pos[0] - c.f.pos[0], p.f.pos[1] - c.f.pos[1]) - Math.hypot(q.f.pos[0] - c.f.pos[0], q.f.pos[1] - c.f.pos[1]))[0];
    if (!railed) continue;
    const pair = curtains.some((o) => o !== c && (o === railed || (o.f.rail === false && (o.f.rot || 0) === (c.f.rot || 0))));
    const ux = Math.cos(rot), uz = -Math.sin(rot);   // the curtain's local +x in the room
    const centre = [railed.f.pos[0] + ux * (railed.f.railX || 0), railed.f.pos[1] + uz * (railed.f.railX || 0)];   // middle of the rail
    const along = (centre[0] - c.f.pos[0]) * ux + (centre[1] - c.f.pos[1]) * uz;   // signed distance to the middle, along the rail
    const dir = Math.sign(along) || 1;
    const full = pair ? Math.abs(along) + w / 2 : Math.min(railed.f.railLen, Math.abs(along) + railed.f.railLen / 2 + w / 2);
    if (full < w * 1.3) continue;
    const shift = dir * (full - w) / 2;
    c.obj.userData.interact = { kind: 'draw', scale: full / w, shift, dur: 1.1 };   // shift: along the curtain's own x (the rail)
  }

  // ---------- lights ----------
  // cool sky from above, warm bounce from the floor — the split the photos show.
  // light.day.hemiSky / light.day.skyTint retint the fill per room (opt-in):
  // the high-key hotel photos have a warm-neutral day fill, not a blue one.
  const hemi = new THREE.HemisphereLight(room.light?.day?.hemiSky || '#d7e6f6', '#e4cbb0', 0.25);
  // light.day.bounce (opt-in, default 1): how strongly the floor's light comes back up. The ceiling is lit by this
  // half alone (the sun and the sky fill point down), so in a room whose photos show a ceiling as bright as its
  // walls it stays grey at 1 (Triple, 14 Nov 2026). Walls get half of the change.
  if (room.light?.day?.bounce) hemi.groundColor.multiplyScalar(room.light.day.bounce);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3e2', 3);
  sun.position.set(...room.lights.sunFrom);
  sun.target.position.set(...(room.lights.sunTarget || [room.size.w / 2, 0, 1.5]));
  sun.castShadow = true;
  // Tight map on the room: 2048 over a fitted frustum beats a 4096 map spread over 16 m.
  const sunShadow = coarse ? 1024 : Math.min(2048, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(sunShadow, sunShadow);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = coarse ? 1.5 : 2;
  trackShadow(sun);
  scene.add(sun, sun.target);
  // shadowless sky fill from the same side as the sun, so the ceiling and the
  // far wall stay open without washing out the sun patch on the floor
  const skyFill = new THREE.DirectionalLight(room.light?.day?.skyTint || '#d5e4f6', 0.7);
  skyFill.position.set(room.lights.sunFrom[0], room.lights.sunFrom[1] + 6, room.lights.sunFrom[2]);
  skyFill.target.position.copy(sun.target.position);
  scene.add(skyFill, skyFill.target);

  // soft round glare (no post-processing needed, keeps antialiasing and the
  // transparent dollhouse background)
  const glareMat = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,244,225,1)'); grd.addColorStop(0.12, 'rgba(255,226,180,0.75)');
    grd.addColorStop(0.35, 'rgba(255,200,140,0.18)'); grd.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, opacity: 0 });
  })();
  const spotLights = room.lights.spots.map((s) => {
    const { group } = B.wallSpot(M);
    group.position.set(s.pos[0], s.y, s.pos[1]);
    group.rotation.y = deg(s.rot);
    root.add(group);
    lightFixtures.push(group);
    const n = new V3(Math.sin(deg(s.rot)), 0, Math.cos(deg(s.rot)));
    // decay 2 is inverse-square: a pool on the wall and the pillow, then it falls off
    const L = new THREE.SpotLight('#ffd2a4', 4, 6.5, 0.48, 0.7, 2);
    L.position.set(s.pos[0] + n.x * 0.1, s.y - 0.04, s.pos[1] + n.z * 0.1);
    L.target.position.set(s.pos[0] + n.x * 0.55, 0.5, s.pos[1] + n.z * 0.55);
    if (quality.spotShadows) { L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.0006; L.shadow.normalBias = 0.02; L.shadow.radius = 5; }
    trackShadow(L);
    scene.add(L, L.target);
    // the warm glow a real spot throws on the wall right around its housing
    // (just below the housing and close to the wall, so the housing doesn't
    // shadow it). look.haloDrop / look.haloDist place and size that pool
    // (opt-in; defaults keep the old housing-centred glow).
    const halo = new THREE.PointLight('#ffe2b8', 0, LOOK.haloDist ?? 1.1, 2);
    halo.position.set(s.pos[0] + n.x * 0.035, s.y - (LOOK.haloDrop ?? 0.075), s.pos[1] + n.z * 0.035);
    scene.add(halo);
    L.userData.halo = halo;
    L.userData.fixture = group;
    // the bright lens itself: a soft glare, as a camera sees a lit lamp
    const dir = L.target.position.clone().sub(L.position).normalize();
    L.userData.glare = addGlare(L.position.clone().addScaledVector(dir, 0.015), 0.2);
    return L;
  });
  function addGlare(pos, size, parent = root) {
    const g = new THREE.Sprite(glareMat.clone());
    g.position.copy(pos); g.scale.setScalar(size * (LOOK.glare ?? 1)); g.renderOrder = 2;
    parent.add(g);
    return g;
  }
  const downLights = room.lights.downlights.map(([x, z, bakeScale]) => {
    const { group } = B.downlight(M);
    group.position.set(x, room.size.h - 0.006, z);
    group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.noCast = true; } });
    root.add(group);
    group.userData.downlight = true;
    lightFixtures.push(group);
    // Recessed lights as downward spots so they can cast a soft shadow map (a point light would need a cube map).
    const L = new THREE.SpotLight('#ffdcb2', 0, 6, Math.PI / 2.6, 0.55, 2);
    L.position.set(x, room.size.h - 0.15, z);
    L.target.position.set(x, 0, z);
    if (quality.ceilingShadows) {
      L.castShadow = true;
      L.shadow.mapSize.set(512, 512);
      L.shadow.bias = -0.00035;
      L.shadow.normalBias = 0.025;
      L.shadow.radius = 3;
      L.shadow.camera.near = 0.12;
      L.shadow.camera.far = 6;
    }
    trackShadow(L);
    scene.add(L, L.target);
    L.userData.bake = bakeScale ?? 1;
    L.userData.fixture = group;
    L.userData.glare = addGlare(new V3(x, room.size.h - 0.03, z), 0.24, ceiling);
    return L;
  });

  // Ceiling fills (the bathroom has no window) as wide downward spots with a small shadow map.
  const pointLights = [];
  for (const p of room.lights.points) {
    const ceilingLike = p.pos[1] > room.size.h * 0.6;
    let L;
    if (ceilingLike) {
      L = new THREE.SpotLight(p.color || '#ffd9a8', p.day || 0, p.distance || 6, Math.PI / 2.2, 0.6, 2);
      L.position.set(...p.pos);
      L.target.position.set(p.pos[0], 0, p.pos[2]);
      if (quality.ceilingShadows) {
        L.castShadow = true;
        L.shadow.mapSize.set(512, 512);
        L.shadow.bias = -0.00035;
        L.shadow.normalBias = 0.025;
        L.shadow.radius = 3;
        L.shadow.camera.near = 0.12;
        L.shadow.camera.far = p.distance || 6;
      }
      trackShadow(L);
      scene.add(L, L.target);
    } else {
      L = new THREE.PointLight(p.color || '#ffd9a8', p.day || 0, p.distance || 6, 2);
      L.position.set(...p.pos);
      scene.add(L);
    }
    L.userData = { day: p.day || 0, night: p.night ?? 3, ceil: ceilingLike, bake: p.bake ?? 1 };
    pointLights.push(L);
  }

  function fitDirectionalShadow(light, obj, pad = 0.8) {
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return;
    const helper = new THREE.OrthographicCamera();
    helper.position.copy(light.position);
    helper.up.set(0, 1, 0);
    helper.lookAt(light.target.position);
    helper.updateMatrixWorld();
    const inv = helper.matrixWorldInverse;
    const tmp = new V3();
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const c = [
      [box.min.x, box.min.y, box.min.z], [box.min.x, box.min.y, box.max.z],
      [box.min.x, box.max.y, box.min.z], [box.min.x, box.max.y, box.max.z],
      [box.max.x, box.min.y, box.min.z], [box.max.x, box.min.y, box.max.z],
      [box.max.x, box.max.y, box.min.z], [box.max.x, box.max.y, box.max.z],
    ];
    for (const [x, y, z] of c) {
      tmp.set(x, y, z).applyMatrix4(inv);
      if (tmp.x < minX) minX = tmp.x; if (tmp.x > maxX) maxX = tmp.x;
      if (tmp.y < minY) minY = tmp.y; if (tmp.y > maxY) maxY = tmp.y;
      if (tmp.z < minZ) minZ = tmp.z; if (tmp.z > maxZ) maxZ = tmp.z;
    }
    const cam = light.shadow.camera;
    cam.left = minX - pad; cam.right = maxX + pad;
    cam.top = maxY + pad; cam.bottom = minY - pad;
    cam.near = Math.max(0.15, -maxZ - pad);
    cam.far = Math.max(cam.near + 1, -minZ + pad);
    cam.updateProjectionMatrix();
  }
  fitDirectionalShadow(sun, root);

  // Opaque furniture, walls and fixtures already tagged by builders; fill any gaps.
  // Floors and the ceiling slab only receive (casting them just self-shadows). Glass does neither well.
  ceiling.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = [].concat(o.material);
    const glass = mats.some((m) => m && (m.transparent || m.opacity < 1 || m.transmission > 0));
    if (glass || o.userData.floor || o.userData.noCast) { o.castShadow = false; o.receiveShadow = !glass && !o.userData.noCast; return; }
    o.receiveShadow = true;
    if (o.castShadow !== true) o.castShadow = true;
  });

  // ---------- terrace backdrop ----------
  const bd = room.backdrop;
  const bdCache = {};
  // ground: true for the floor below the panorama, which continues the
  // panorama's bottom rows outwards (so trees and fields carry on seamlessly)
  const bdTex = (kind, night, ground = false) => {
    // Nothing outside is shown (showOutside, the owner's decision of 12 Nov): the panorama meshes never become
    // visible, so their pictures are neither painted nor fetched (perf, 17 Nov 2026: four 2048x768 canvases
    // painted before every first frame, and the Triple's 520 kB view photo downloaded, for meshes kept hidden).
    if (!showOutside) return null;
    const k = kind + (night ? '-n' : '-d') + (ground ? '-g' : '');
    if (!bdCache[k]) {
      // real photo panoramas (tools/make_view.py) where the room has them, else the painted illustration
      const set = room.backdrop.images?.[kind];
      // the ground uses the panorama's own smoothed bottom strip when there is one
      const img = ground && set?.ground ? set[night ? 'groundNight' : 'ground'] : set?.[night ? 'night' : 'day'];
      const t = img ? new THREE.TextureLoader().load(img) : toTexture(paintBackdrop(kind, night));
      if (img) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.repeat.x = -1; t.offset.x = 1; // seen from inside the cylinder
      if (ground && !set?.ground) t.repeat.y = 0.02;    // else: the bottom 2 % of the panorama, stretched over the ground
      bdCache[k] = t;
    }
    return bdCache[k];
  };
  const bdGeo = new THREE.CylinderGeometry(bd.radius, bd.radius, bd.height, 96, 1, true, Math.PI / 2, Math.PI);
  const bdDayMat = new THREE.MeshBasicMaterial({ map: bdTex(state.backdrop, false), side: THREE.BackSide, toneMapped: false });
  const bdNightMat = new THREE.MeshBasicMaterial({ map: bdTex(state.backdrop, true), side: THREE.BackSide, toneMapped: false, transparent: true, opacity: 0, depthWrite: false });
  const bdDay = new THREE.Mesh(bdGeo, bdDayMat);
  const bdNight = new THREE.Mesh(bdGeo, bdNightMat);
  bdNight.scale.setScalar(0.99);
  // ground below the panorama: a flat half-disc (a cone of zero height) whose
  // rim meets the panorama's bottom edge at the same angle round the room
  const gGeo = new THREE.CylinderGeometry(0.01, bd.radius, 0, 96, 1, true, Math.PI / 2, Math.PI);
  const groundMat = new THREE.MeshBasicMaterial({ map: bdTex(state.backdrop, false, true), side: THREE.DoubleSide, toneMapped: false });
  const groundNightMat = new THREE.MeshBasicMaterial({ map: bdTex(state.backdrop, true, true), side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 0, depthWrite: false });
  const ground = new THREE.Mesh(gGeo, groundMat);
  const groundNight = new THREE.Mesh(gGeo, groundNightMat);
  ground.position.set(bd.center[0], bd.bottom, bd.center[1]);
  groundNight.position.set(bd.center[0], bd.bottom + 0.01, bd.center[1]);
  // the panorama covers the half-space outside the window; rotY turns it to face the room's facade (0 = -z)
  for (const m of [bdDay, bdNight, ground, groundNight]) { m.rotation.y = bd.rotY || 0; scene.add(m); }
  for (const m of [bdDay, bdNight]) m.position.set(bd.center[0], bd.bottom + bd.height / 2, bd.center[1]);
  const skyDay = new THREE.Color('#6fa6d8'), skyNight = new THREE.Color('#050a1c'), skyColor = skyDay.clone();
  const pageBg = new THREE.Color('#e4d8c6');

  // ---------- view pictures ----------
  // room.backdrop.pictures: outside the balcony there is only the view photo,
  // floating on plain white (dark at night). Switching slides the photos
  // sideways. Per photo: height (m) or width, y (centre height).
  const pics = bd.pictures || null;
  let picture = null;
  const picTint = new THREE.Color('#ffffff');
  const outsideDay = new THREE.Color(showOutside ? '#ffffff' : '#f4f6f8'), outsideNight = new THREE.Color('#14161c');
  const picMats = [];
  const picOut = new V3(0, 0, -1).applyAxisAngle(new V3(0, 1, 0), bd.rotY || 0);
  if (pics) {
    const P = bd.picture || {};
    picture = new THREE.Group();
    const slots = [0, 1].map(() => {
      // drawn behind everything 3D (no depth), blended in the opaque pass;
      // the canvas alpha is left alone (it is transparent in the dollhouse)
      const m = new THREE.MeshBasicMaterial({ toneMapped: false, opacity: 0, fog: false, depthTest: false, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
      picMats.push(m);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      mesh.renderOrder = -2.5;
      mesh.visible = false;
      picture.add(mesh);
      return mesh;
    });
    picture.position.set(bd.center[0] + picOut.x * (P.distance ?? 9), 0, bd.center[1] + picOut.z * (P.distance ?? 9));
    picture.rotation.y = bd.rotY || 0;
    picture.userData = { slots, cur: 0, P };
    scene.add(picture);
  }
  const picCache = {};
  function loadPicture(def) {
    if (!picCache[def.id]) picCache[def.id] = new THREE.TextureLoader().loadAsync(def.src).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    });
    return picCache[def.id];
  }
  if (pics && showOutside) pics.forEach(loadPicture);            // both ready before anyone switches
  let picSlide = 0;
  // on narrow (phone) screens, shrink the photos so they fit the width as seen
  // from the terrace viewpoint
  function fitPictures() {
    if (!picture) return;
    const tv = room.views.terrace, eye = tv ? new V3(...tv.pos) : camera.position;
    const D = Math.max(2, picture.position.distanceTo(new V3(picture.position.x, eye.y, eye.z)) ) ;
    const vf = (camera.aspect < 1 ? insideFov() : (tv?.fov ?? insideFov())) * Math.PI / 180;
    // picture.fill: a wide photo may cover the view (cropped by the camera).
    // Otherwise it shrinks to sit inside the frame, which letterboxes a panorama.
    const P = picture.userData.P || {};
    const maxW = 2 * D * Math.tan(vf / 2) * camera.aspect * (P.fill && camera.aspect >= 1 ? 4 : 0.88);
    for (const sl of picture.userData.slots) {
      if (!sl.userData.size) continue;
      const [W, H] = sl.userData.size, f = Math.min(1, maxW / W);
      sl.scale.set(W * f, H * f, 1);
    }
    invalidate();
  }
  async function showPicture(instant = false, dir = 1) {
    if (!picture) return;
    const def = pics.find((p) => p.id === state.backdrop) || pics[0];
    const t = await loadPicture(def);
    if ((pics.find((p) => p.id === state.backdrop) || pics[0]) !== def) return;
    const u = picture.userData, P = u.P;
    const next = u.slots[1 - u.cur], prev = u.slots[u.cur];
    const ar = t.image.width / t.image.height;
    const H = def.height ?? P.height ?? (def.width ?? P.width ?? 12) / ar, W = H * ar;
    next.userData.size = [W, H];
    next.material.map = t; next.material.needsUpdate = true;
    fitPictures();
    next.visible = true;
    u.cur = 1 - u.cur;
    const y = def.y ?? P.y ?? 1.9, x0 = prev.position.x, id = ++picSlide;
    const span = Math.max(next.scale.x, prev.scale.x) * 0.5 + 6;    // how far a photo slides
    const step = (e) => {
      if (id !== picSlide) return;
      next.position.set(dir * span * (1 - e), y, 0.01);
      next.material.opacity = Math.min(1, e * 1.4);
      prev.position.x = x0 - dir * span * e;
      prev.material.opacity = Math.max(0, 1 - e * 1.4);
      if (e >= 1) prev.visible = false;
    };
    if (instant || !prev.material.map) { step(1); invalidate(); } else animate(0.75, step);
  }
  // ---------- TV ----------
  let tvTex = null;
  function refreshTv() {
    if (tvTex) tvTex.dispose();
    tvTex = toTexture(tvScreenCanvas(['Hotel Empordà', UI[state.lang].welcome, room.text[state.lang].name]));
    tvTex.wrapS = tvTex.wrapT = THREE.ClampToEdgeWrapping;
    M.screen.emissiveMap = tvTex;
    M.screen.needsUpdate = true;
    invalidate();
  }
  refreshTv();
  M.screen.emissiveIntensity = state.tvOn ? 1.1 : 0;

  // ---------- floor cursor ----------
  const cursor = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.19, 40),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }),
  );
  cursor.rotation.x = -Math.PI / 2;
  cursor.visible = false;
  scene.add(cursor);

  // ---------- picking helpers ----------
  const occluders = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.noOcclude && !o.material.transparent) occluders.push(o); });
  const isShown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(cx, cy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    raycaster.far = 100;
    return raycaster.intersectObjects(occluders, false).find((h) => isShown(h.object));
  }

  // ---------- camera control ----------
  const orbit = new OrbitControls(camera, renderer.domElement);
  Object.assign(orbit, { enabled: false, enableDamping: true, enablePan: false, minDistance: 5, maxDistance: 18, minPolarAngle: 0.2, maxPolarAngle: 1.32, rotateSpeed: 0.7 }, room.orbit || {});
  const look = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
  const tmpCam = new THREE.PerspectiveCamera();
  const insideFov = () => (camera.aspect < 1 ? 80 : 66);
  const yawPitch = (from, to) => {
    const d = to.clone().sub(from).normalize();
    return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) };
  };

  let tween = null;
  // Inside, a move that would pass through a wall goes through a doorway
  // instead (room.doorways: [[x, z] one side, [x, z] other side]), so walking
  // out to the terrace steps through the terrace door.
  // Architectural walls only. Furniture hung on a wall (the terrace door,
  // the room door) stays visual, so a walk can pass through the opening.
  const wallMeshes = [];
  for (const w of Object.values(walls)) w.group.traverse((o) => {
    if (!o.isMesh || o.userData.noOcclude) return;
    for (let p = o.parent; p && p !== w.group; p = p.parent) if (p.userData.type) return;
    wallMeshes.push(o);
  });
  // A fitting that lies exactly in the plane of a wall (a door lining in its opening) fought the wall for each pixel:
  // fine stripes, dots or hatching that crawl as the camera moves (the owner's shots 13, 15b, 15e). The tie is now
  // settled for the wall: its depth is drawn a hair nearer, so where the two coincide the wall's own surface shows.
  // That is what the one measured place shows (Suite bath1: the photo has the white reveal, not the dark lining;
  // pushing the wall back instead dropped that view from 75 to 62). Depth only: nothing moves, nothing is relit.
  // Coplanar faces that are not a wall (inside one piece of furniture) are geometry: listed for the lead.
  for (const m of new Set(wallMeshes.flatMap((o) => [].concat(o.material)))) {
    if (!m || m.transparent) continue;
    m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4;
  }
  const wallRay = new THREE.Raycaster();
  const blocked = (a, b) => {
    const d = b.clone().sub(a), L = d.length();
    if (L < 1e-3) return false;
    wallRay.set(a, d.divideScalar(L)); wallRay.far = L;
    return wallRay.intersectObjects(wallMeshes, false).length > 0;
  };
  function routeThrough(p0, p1) {
    // A view's flight goes straight, as it always has; only when a wall stands between the two places does it go
    // round, through the doorway (along the walkable floor, or room.doorways where walking is drawn by hand).
    if (!blocked(p0, p1)) return null;
    if (autoNav) {
      const N = getNav();
      const pts = N.path(p0.x, p0.z, p1.x, p1.z);
      if (!pts || pts.length < 3) return null;
      const n = pts.length - 1;
      return new THREE.CatmullRomCurve3([p0.clone(), ...pts.slice(1, -1).map(([x, z], i) => new V3(x, p0.y + ((p1.y - p0.y) * (i + 1)) / n, z)), p1.clone()], false, 'centripetal');
    }
    if (!room.doorways || !blocked(p0, p1)) return null;
    let best = null, bestL = Infinity;
    for (const [a, b] of room.doorways) for (const [u, v] of [[a, b], [b, a]]) {
      const A = new V3(u[0], (p0.y + p1.y) / 2, u[1]), Bp = new V3(v[0], (p0.y + p1.y) / 2, v[1]);
      if (blocked(p0, A) || blocked(Bp, p1)) continue;
      const L = p0.distanceTo(A) + A.distanceTo(Bp) + Bp.distanceTo(p1);
      if (L < bestL) { bestL = L; best = [A, Bp]; }
    }
    return best && new THREE.CatmullRomCurve3([p0.clone(), ...best, p1.clone()], false, 'centripetal');
  }
  function flyTo({ pos, yaw, pitch, roll = 0, target, mode = 'inside', dur = 1.2, fov }) {
    walkRoute = null; avoidRoute = null;
    const fromMode = state.mode;
    // leaving an exact photo camera: back to the normal centred lens
    if (photoLens) { photoLens = null; setPhotoFeather(0.12); camera.clearViewOffset(); camera.aspect = stage.clientWidth / stage.clientHeight; camera.updateProjectionMatrix(); }
    const q1 = new THREE.Quaternion();
    if (mode === 'inside') q1.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
    else { tmpCam.position.copy(pos); tmpCam.lookAt(target); q1.copy(tmpCam.quaternion); }
    const finish = () => {
      tween = null;
      if (mode === 'inside') { state.mode = 'inside'; look.yaw = yaw; look.pitch = pitch; look.roll = roll; look.vy = look.vp = 0; }
      else { state.mode = 'dollhouse'; orbit.target.copy(target); orbit.enabled = true; orbit.update(); }
      updateHint();
    };
    state.mode = 'transition';
    orbit.enabled = false;
    cursor.visible = false;
    // dur 0 (goView instant) is always a jump: never stretch it into a doorway route
    const path = dur > 0 && mode === 'inside' && fromMode !== 'dollhouse' && camera.position.y < room.size.h ? routeThrough(camera.position, pos) : null;
    if (path) dur = Math.max(dur, path.getLength() * 0.42);
    tween = {
      t: 0, dur, mode, path, p0: camera.position.clone(), p1: pos.clone(), q0: camera.quaternion.clone(), q1,
      f0: camera.fov, f1: fov ?? (mode === 'inside' ? insideFov() : 42), finish,
    };
    if (dur <= 0) { tween.t = 1; stepTween(0); }
    invalidate();
  }
  // ---------- exact photo cameras (assets/photos/<room>/cameras.json, from docs/measurements) ----------
  // Each real photo with a fitted camera: position, look-at, up (its slight roll) and the lens, including the
  // vertical shift of perspective-corrected photos. photoView(name) stands exactly where the photographer stood.
  let photoLens = null, photoCamList = null;
  // the photo's frame fades into the modelled room: narrowly when the screen is exactly that frame, widely otherwise
  let photoFeather = 0.12;
  let photoSolo = false;
  const setPhotoFeather = (f) => { photoFeather = f; window.__photoProjector?.setFeather(f); };
  async function getPhotoCams() {
    if (photoCamList) return photoCamList;
    photoCamList = [];
    try {
      const r = await fetch(photoUrl('cameras.json'), { cache: 'no-store' });
      if (r.ok) { const cs = (await r.json()).cameras || []; photoCamList = (Array.isArray(cs) ? cs : Object.values(cs)).map((c) => ({ ...c, name: c.photo.split('/').pop().replace(/\.[a-z]+$/i, '') })); }
    } catch { /* no cameras for this room */ }
    return photoCamList;
  }
  async function photoView(name) {
    const c = (await getPhotoCams()).find((x) => x.name === name);
    if (!c) return false;
    const pos = new V3(...c.pos);
    tmpCam.position.copy(pos); tmpCam.up.set(...(c.up || [0, 1, 0])); tmpCam.lookAt(new V3(...c.look));
    const e = new THREE.Euler().setFromQuaternion(tmpCam.quaternion, 'YXZ'); tmpCam.up.set(0, 1, 0);
    flyTo({ pos, yaw: e.y, pitch: e.x, roll: e.z, fov: c.three.fov, dur: 0 });
    photoLens = { ...c.three, W: c.W, H: c.H };
    setPhotoFeather(0.03);
    camera.aspect = c.three.fullW / c.three.fullH;
    camera.setViewOffset(c.three.fullW, c.three.fullH, c.three.offsetX, c.three.offsetY, c.W, c.H);
    camera.updateProjectionMatrix(); invalidate();
    if (state.view) { state.view = null; renderChips(); }
    return true;
  }
  async function projectPhotos(ids) {
    if (!window.__photoProjector) window.__photoProjector = createPhotoProjector({ THREE, scene, renderer, invalidate });
    const P = window.__photoProjector; P.clear(); P.setFeather(photoFeather); P.setSolo(photoSolo);
    const cams = await getPhotoCams();
    if (cams.length) {            // measured cameras: one projector per photo
      const list = cams.filter((c) => !ids || ids.includes(c.name)).slice(0, 8);
      for (const c of list) await P.add({ url: c.photo, pos: c.pos, look: c.look, up: c.up, fov: c.three.fov, aspect: c.three.fullW / c.three.fullH,
        view: { fullW: c.three.fullW, fullH: c.three.fullH, offsetX: c.three.offsetX, offsetY: c.three.offsetY, W: c.W, H: c.H } });
      return list.map((c) => c.name);
    }
    // no measured cameras yet: fall back to the views that have a photo (approximate)
    const list = (ids || Object.keys(room.photos || {})).filter((v) => room.views[v] && room.photos?.[v]?.length && room.views[v].mode !== 'dollhouse');
    for (const v of list.slice(0, 8)) {
      const view = room.views[v];
      await P.add({ url: (room.photoDir || `assets/photos/${room.id}/`) + room.photos[v][0], pos: view.pos, look: view.look, fov: view.fov || insideFov() });
    }
    return list.slice(0, 8);
  }

  // The on-screen switch: real photos projected onto the room (only offered where measured cameras exist).
  // At night the photos (all taken by day) give way to the modelled lighting.
  // how strongly the photos show: not at night (they are daytime photos), not while the beds are pushed apart
  const photoMixNow = (night = state.night ? 1 : 0) => (1 - night) * (state.beds === 'apart' ? 0 : 1);
  async function setPhotos(on) {
    state.photos = !!on;
    if (state.photos) { await projectPhotos(); window.__photoProjector?.setMix(photoMixNow()); }
    else window.__photoProjector?.clear();
    renderToggles(); invalidate();
  }
  function stepTween(dt) {
    if (!tween) return;
    tween.t = Math.min(1, tween.t + dt / Math.max(tween.dur, 1e-3));
    const e = ease(tween.t);
    if (tween.path) tween.path.getPointAt(e, camera.position);
    else camera.position.lerpVectors(tween.p0, tween.p1, e);
    camera.quaternion.slerpQuaternions(tween.q0, tween.q1, e);
    camera.fov = tween.f0 + (tween.f1 - tween.f0) * e;
    camera.updateProjectionMatrix();
    if (tween.t >= 1) tween.finish();
  }

  function goView(id, { instant = false } = {}) {
    const v = room.views[id];
    if (!v) return;
    hideViewPhoto();
    state.view = id;
    renderChips();
    if (v.mode === 'dollhouse') {
      const pos = new V3(...v.pos), target = new V3(...v.target);
      if (camera.aspect < 1) pos.sub(target).multiplyScalar(1.85).add(target);
      flyTo({ pos, target, mode: 'dollhouse', dur: instant ? 0 : 1.5 });
    } else {
      const pos = new V3(...v.pos);
      const { yaw, pitch } = yawPitch(pos, new V3(...v.look));
      const far = camera.position.distanceTo(pos);
      flyTo({ pos, yaw, pitch, fov: v.fov && camera.aspect >= 1 ? v.fov : undefined, dur: instant ? 0 : clamp(0.6 + far * 0.12, 0.8, 1.7) });
      showViewPhoto(id, instant ? 0 : 250);
    }
    state.photoIdx = 0;
    renderPhoto();
  }

  // ---------- the real photo at a viewpoint ----------
  // The owner's rule (13 Nov 2026): arriving at a position shows the hotel's real photo of it, the picture alone,
  // never blended with the 3D. So it is a plain image laid over the stage once the camera has arrived; any drag,
  // click, scroll or key takes it away and the clean model is back. (Projecting the photos onto the model stays
  // available for the tools and with ?photos=1, but is no longer what a visitor gets.)
  const viewPhotoEl = $('#viewPhoto');
  const viewPhotoAllowed = params.get('photos') !== '0';   // tools that measure the bare model
  let viewPhotoTimer = 0;
  function hideViewPhoto() {
    clearTimeout(viewPhotoTimer);
    if (!viewPhotoEl || !viewPhotoEl.classList.contains('in')) return;
    viewPhotoEl.classList.remove('in'); document.body.classList.remove('viewphoto');
  }
  function showViewPhoto(id, delay = 0) {
    clearTimeout(viewPhotoTimer);
    const f = (room.photos?.[id] || [])[0];
    if (!viewPhotoEl || !viewPhotoAllowed || !state.viewPhotos || !f || state.night || state.beds === 'apart' || state.real) return;
    const arrive = () => {
      if (state.view !== id) return;
      if (tween) { viewPhotoTimer = setTimeout(arrive, 120); return; }   // still flying
      const url = (room.photoDir || '') + f;
      const on = () => { if (state.view === id) { viewPhotoEl.classList.add('in'); document.body.classList.add('viewphoto'); } };
      if (viewPhotoEl.getAttribute('src') === url && viewPhotoEl.complete) on(); else { viewPhotoEl.onload = on; viewPhotoEl.src = url; }
    };
    if (delay <= 0) arrive(); else viewPhotoTimer = setTimeout(arrive, delay);
  }

  // ---------- walking from the geometry itself ----------
  const autoNav = params.get('nav') !== 'rects';
  let nav = null, navVersion = -1, geomVersion = 0;   // geomVersion grows when furniture has moved (beds, wardrobe)
  function getNav() {
    if (!nav) nav = createNav({ THREE, renderer, scene, root, clearance: 0.07 });
    if (navVersion !== geomVersion || !nav.ready()) {
      const first = Object.values(room.views).find((v) => v.mode !== 'dollhouse');
      const doors = [];
      root.traverse((o) => { if (o.userData.type === 'pineDoor') doors.push(o); });
      nav.build({ start: first ? [[first.pos[0], first.pos[2]]] : [], hide: [ceiling, cursor, ...doors, ...interactables.filter((o) => !o.userData.lightControl)], show: Object.values(walls).map((w) => w.group) });
      navVersion = geomVersion; invalidate();
    }
    return nav;
  }
  function clampWalk(x, z) {
    if (autoNav) { const p = getNav().nearest(x, z); if (p) return [p[0], p[1], {}]; }
    let best = null, bestD = Infinity;
    for (const zone of room.walkable || []) {
      const [x0, z0, x1, z1] = zone.rect;
      const cx = clamp(x, x0, x1), cz = clamp(z, z0, z1);
      const d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < bestD) { bestD = d; best = [cx, cz, zone]; }
    }
    return best;
  }

  // Free walking stays inside the walkable rectangles. Short gaps between them
  // (doorways, the bedroom entrance) are bridges: a capsule around the gap,
  // kept only when a wall does not stand in it.
  function closestRects(A, B) {
    let ax, bx, az, bz;
    if (A[2] < B[0]) { ax = A[2]; bx = B[0]; }
    else if (B[2] < A[0]) { ax = A[0]; bx = B[2]; }
    else { const lo = Math.max(A[0], B[0]), hi = Math.min(A[2], B[2]); ax = bx = (lo + hi) / 2; }
    if (A[3] < B[1]) { az = A[3]; bz = B[1]; }
    else if (B[3] < A[1]) { az = A[1]; bz = B[3]; }
    else { const lo = Math.max(A[1], B[1]), hi = Math.min(A[3], B[3]); az = bz = (lo + hi) / 2; }
    return [ax, az, bx, bz];
  }
  const footBridges = [];
  {
    root.updateMatrixWorld(true);
    const zones = room.walkable || [];
    // Two zones that face each other across a short gap are joined along the WHOLE stretch where they
    // overlap and no wall stands between them (sampled every 0.25 m), not at one point: an opening
    // 4 m wide is 4 m wide on foot too. (One bridge at the midpoint made wide openings feel closed.)
    const open = (ax, az, bx, bz) => !blocked(new V3(ax, EYE, az), new V3(bx, EYE, bz)) && !blocked(new V3(ax, 0.45, az), new V3(bx, 0.45, bz));
    for (let i = 0; i < zones.length; i++) for (let j = i + 1; j < zones.length; j++) {
      const A = zones[i].rect, B = zones[j].rect;
      const [ax, az, bx, bz] = closestRects(A, B);
      const gap = Math.hypot(bx - ax, bz - az);
      if (gap < 0.04 || gap > 0.9) continue;
      const xLo = Math.max(A[0], B[0]), xHi = Math.min(A[2], B[2]), zLo = Math.max(A[1], B[1]), zHi = Math.min(A[3], B[3]);
      let made = 0;
      if (xHi - xLo > 0.3) {          // they overlap in x: the gap runs along z
        for (let x = xLo + 0.15; x <= xHi - 0.15 + 1e-6; x += 0.25) if (open(x, az, x, bz)) { footBridges.push({ ax: x, az, bx: x, bz, r: 0.34 }); made++; }
      } else if (zHi - zLo > 0.3) {   // they overlap in z: the gap runs along x
        for (let z = zLo + 0.15; z <= zHi - 0.15 + 1e-6; z += 0.25) if (open(ax, z, bx, z)) { footBridges.push({ ax, az: z, bx, bz: z, r: 0.34 }); made++; }
      }
      if (!made && open(ax, az, bx, bz)) footBridges.push({ ax, az, bx, bz, r: 0.34 });
    }
    for (const [a, b] of room.doorways || []) {
      if (blocked(new V3(a[0], EYE, a[1]), new V3(b[0], EYE, b[1]))) continue;
      footBridges.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r: 0.42 });
    }
  }
  const onBridge = (x, z) => {
    for (const s of footBridges) {
      const abx = s.bx - s.ax, abz = s.bz - s.az;
      const L2 = abx * abx + abz * abz || 1;
      const t = clamp(((x - s.ax) * abx + (z - s.az) * abz) / L2, 0, 1);
      const px = s.ax + abx * t, pz = s.az + abz * t;
      if ((x - px) ** 2 + (z - pz) ** 2 <= s.r * s.r) return true;
    }
    return false;
  };
  const insideFoot = (x, z) => {
    if (autoNav) return getNav().has(x, z);
    for (const zone of room.walkable || []) {
      const [x0, z0, x1, z1] = zone.rect;
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
    }
    return onBridge(x, z);
  };
  const passageClear = (x0, z0, x1, z1) => {
    const y = camera.position.y;
    if (blocked(new V3(x0, y, z0), new V3(x1, y, z1))) return false;
    const knee = Math.min(y, 0.45);
    return !blocked(new V3(x0, knee, z0), new V3(x1, knee, z1));
  };
  // tools: flood-fill the floor on a 0.2 m grid exactly as walking would (zones, bridges, walls) and
  // say which inside views can be reached on foot from `fromView` (default: the first inside view)
  function reach(fromView) {
    const ids = Object.keys(room.views).filter((k) => room.views[k].mode !== 'dollhouse');
    if (autoNav) {   // a view counts as reachable when a person can stand within a metre of its camera
      const N = getNav(), out = { from: ids[0], auto: true, area: +N.area().toFixed(1), reachable: [], unreachable: [] };
      for (const id of ids) (N.nearest(room.views[id].pos[0], room.views[id].pos[2], 1.0) ? out.reachable : out.unreachable).push(id);
      return out;
    }
    const start = room.views[fromView || ids[0]];
    if (!start) return { error: 'no inside view' };
    const G = 0.2, key = (i, j) => i + ',' + j, seen = new Set(), queue = [];
    const cell = (x, z) => [Math.round(x / G), Math.round(z / G)];
    const walk = (x0, z0, x1, z1) => insideFoot(x1, z1) && !blocked(new V3(x0, EYE, z0), new V3(x1, EYE, z1)) && !blocked(new V3(x0, 0.45, z0), new V3(x1, 0.45, z1));
    const [sx, sz] = clampWalk(start.pos[0], start.pos[2]);
    const [si, sj] = cell(sx, sz); seen.add(key(si, sj)); queue.push([si, sj]);
    while (queue.length && seen.size < 60000) {
      const [i, j] = queue.shift();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(i + di, j + dj);
        if (seen.has(k)) continue;
        if (walk(i * G, j * G, (i + di) * G, (j + dj) * G)) { seen.add(k); queue.push([i + di, j + dj]); }
      }
    }
    const out = { from: fromView || ids[0], cells: seen.size, area: +(seen.size * G * G).toFixed(1), reachable: [], unreachable: [] };
    for (const id of ids) {
      const [x, z] = clampWalk(room.views[id].pos[0], room.views[id].pos[2]);
      let ok = false;
      for (let di = -2; di <= 2 && !ok; di++) for (let dj = -2; dj <= 2 && !ok; dj++) { const [ci, cj] = cell(x, z); ok = seen.has(key(ci + di, cj + dj)); }
      (ok ? out.reachable : out.unreachable).push(id);
    }
    return out;
  }
  function tryStep(dx, dz) {
    if (autoNav) {
      const N = getNav(), x = camera.position.x, z = camera.position.z, distance = Math.hypot(dx, dz);
      if (distance < 1e-6) return false;
      // Off the walkable floor (a photo viewpoint over a bed or against a wall): any step that brings the visitor
      // nearer to the floor, or onto it, is taken; never a jump.
      if (!N.has(x, z)) {
        const f = N.nearest(x, z);
        if (!f) { camera.position.x += dx; camera.position.z += dz; return true; }
        const d0 = Math.hypot(f[0] - x, f[1] - z), nx = x + dx, nz = z + dz;
        if (N.has(nx, nz) || Math.hypot(f[0] - nx, f[1] - nz) < d0 - 1e-4) { camera.position.x = nx; camera.position.z = nz; return true; }
        // walking away from it: glide onto the floor first, at the same pace
        const k = Math.min(1, distance / d0);
        camera.position.x += (f[0] - x) * k; camera.position.z += (f[1] - z) * k; return true;
      }
      const can = (a, b) => N.clear(x, z, x + a, z + b);
      if (can(dx, dz)) { camera.position.x += dx; camera.position.z += dz; return true; }
      // Against a wall or a large piece of furniture: slide along it (the step's part along each axis, the larger
      // first, always in that order so a corner never alternates), then as far as the full step goes.
      const slides = Math.abs(dx) >= Math.abs(dz) ? [[dx, 0], [0, dz]] : [[0, dz], [dx, 0]];
      for (let [a, b] of slides) if (Math.hypot(a, b) > distance * 0.15 && can(a, b)) {
        // keep the pace: the slide gets the whole step's length, not only its share
        const L = Math.hypot(a, b), k = Math.min(distance / L, 1.6);
        if (can(a * k, b * k)) { a *= k; b *= k; }
        camera.position.x += a; camera.position.z += b; return true;
      }
      // Something small straight ahead (a chair, a stool, a bin, a floor lamp): a short route round it, kept until it
      // is passed or the visitor turns away (no left-right dithering).
      // Further ahead (past a bed's end, through the doorway beside a wall) when nothing short goes round; a detour
      // is taken only while it is short against the ground it gains. A place already found to have no way round is
      // not searched again until the visitor moves or turns.
      const ux = dx / distance, uz = dz / distance;
      if (noWayRound && Math.hypot(noWayRound[0] - x, noWayRound[1] - z) < 0.01 && noWayRound[2] * ux + noWayRound[3] * uz > 0.995) return false;
      for (const ahead of [0.9, 1.4, 2.2, 3.2]) {
        const path = N.path(x, z, x + ux * ahead, z + uz * ahead);
        if (!path || path.length < 2) continue;
        const end = path.at(-1), progress = (end[0] - x) * ux + (end[1] - z) * uz;
        const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
        if (progress > 0.35 && length < progress * (ahead > 1.5 ? 1.8 : 2.2) + 0.4) { avoidRoute = { points: path.slice(1), dir: [ux, uz] }; return followWalk(avoidRoute, distance); }
      }
      noWayRound = [x, z, ux, uz];
      return false;
    }
    const x0 = camera.position.x, z0 = camera.position.z;
    const opts = [[x0 + dx, z0 + dz]];
    if (dx && dz) opts.push([x0 + dx, z0], [x0, z0 + dz]);
    for (const [x, z] of opts) {
      if (insideFoot(x, z) && passageClear(x0, z0, x, z)) {
        camera.position.x = x;
        camera.position.z = z;
        return true;
      }
    }
    return false;
  }
  let walkRoute = null, avoidRoute = null, noWayRound = null;
  function walkingPath(x, z) {
    if (!autoNav) return null;
    return getNav().path(camera.position.x, camera.position.z, x, z);
  }
  // Walk a planned route at the given distance this frame. The route was checked when it was planned (on the same
  // floor map); it is planned again if furniture moved meanwhile (a door, the beds).
  function followWalk(route, distance) {
    if (route.goal) getNav();
    if (route.goal && route.nav !== navVersion) {
      const p = walkingPath(route.goal[0], route.goal[1]);
      route.points = p ? p : []; route.nav = navVersion;
    }
    let moved = false;
    while (route.points.length && distance > 1e-5) {
      const [x, z] = route.points[0], dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz);
      if (d < 0.005) { route.points.shift(); continue; }
      const step = Math.min(distance, d);
      camera.position.x += dx * step / d; camera.position.z += dz * step / d; distance -= step; moved = true;
      if (step >= d - 1e-5) route.points.shift();
    }
    return moved;
  }
  function walkTo(point) {
    const [x, z, zone] = clampWalk(point.x, point.z);
    const pos = new V3(x, EYE, z);
    // Stepping in from the dollhouse uses a 24 mm-style lens. Walking around
    // inside keeps whatever lens the current viewpoint was framed with.
    const enterFov = camera.aspect < 1 ? 80 : 52;
    if (state.mode === 'inside') {
      if (autoNav) {
        // click-to-move: round whatever stands in between, at walking pace, to the clicked spot or, when no one can
        // stand there, the nearest place that can (clampWalk). From a viewpoint off the floor it first steps onto it.
        const path = walkingPath(x, z);
        if (!path?.length) return false;
        walkRoute = { points: path, goal: [x, z], nav: navVersion }; avoidRoute = null;
        state.view = null; hideViewPhoto(); renderChips(); invalidate();
        return true;
      }
      const d = camera.position.distanceTo(pos);
      flyTo({ pos, yaw: look.yaw, pitch: look.pitch, fov: camera.fov, dur: clamp(d * 0.45, 0.45, 1.3) });
    } else if (zone.look && pos.distanceTo(new V3(...zone.look)) > 1.0) {
      // entering from the dollhouse: face the zone's point of interest
      const { yaw, pitch } = yawPitch(pos, new V3(...zone.look));
      flyTo({ pos, yaw, pitch, fov: enterFov, dur: 1.4 });
    } else {
      // too close to it: face the way the nearest preset viewpoint faces
      let best = null, bestD = Infinity;
      for (const [id, v] of Object.entries(room.views)) {
        if (v.mode === 'dollhouse') continue;
        const d = pos.distanceTo(new V3(...v.pos));
        if (d < bestD) { bestD = d; best = id; }
      }
      const v = room.views[best];
      let lookAt = new V3(...v.look);
      if (lookAt.distanceTo(pos) < 0.8) lookAt = pos.clone().add(new V3(...v.look).sub(new V3(...v.pos)));
      const { yaw, pitch } = yawPitch(pos, lookAt);
      flyTo({ pos, yaw, pitch, fov: enterFov, dur: 1.4 });
    }
    state.view = null;
    renderChips();
  }

  // pointer input (look-around inside; OrbitControls handles the dollhouse)
  const el = renderer.domElement;
  const pointers = new Map();
  let drag = null, pinch0 = 0, fov0 = 66;
  const pinchDist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  // A drag that leaves the picture (the page also sits in an iframe on the hotel site) must end cleanly: the canvas
  // keeps the pointer while a button is down (pointer capture), the release is caught wherever it happens, and a lost
  // capture, a cancel, the window losing focus or a move with no button held all end it. Nothing hovers after.
  el.addEventListener('pointerdown', (e) => {
    hideViewPhoto();
    try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0 };
    if (pointers.size === 2) { pinch0 = pinchDist(); fov0 = camera.fov; if (drag) drag.moved = 99; }
    look.vy = look.vp = 0;
    hideHint();
  });
  el.addEventListener('pointermove', (e) => {
    // the release happened where this page could not see it (outside the iframe): the drag is over
    if (e.pointerType === 'mouse' && e.buttons === 0 && pointers.has(e.pointerId)) { endPointer(e, false); }
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag) drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
    if (state.mode === 'inside' && pointers.size === 2) {
      camera.fov = clamp(fov0 * pinch0 / pinchDist(), 35, 85);
      camera.updateProjectionMatrix();
      invalidate();
      return;
    }
    if (state.mode === 'inside' && drag && pointers.size === 1) {
      const k = deg(camera.fov) / el.clientHeight;
      const dy = (e.clientX - drag.x) * k, dp = (e.clientY - drag.y) * k;
      look.yaw += dy; look.pitch = clamp(look.pitch + dp, -1.35, 1.35);
      look.vy = dy; look.vp = dp;
      drag.x = e.clientX; drag.y = e.clientY; drag.last = performance.now();
      invalidate();
      return;
    }
    if (!drag && e.pointerType === 'mouse' && state.mode === 'inside') hover(e);
  });
  function endPointer(e, canTap = true) {
    if (!pointers.has(e.pointerId) && !drag) return;
    pointers.delete(e.pointerId);
    try { if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch { /* released */ }
    if (drag && pointers.size === 0) {
      // a click is a short press released on the picture itself
      const onPicture = e.type === 'pointerup' && (e.target === el || document.elementFromPoint?.(e.clientX, e.clientY) === el);
      if (canTap && onPicture && drag.moved < 6 && performance.now() - drag.t < 500) tap(e);
      if (performance.now() - (drag.last || 0) > 80) look.vy = look.vp = 0;
      drag = null;
    }
  }
  function endAllPointers() {
    pointers.clear();
    if (drag) { drag = null; look.vy = look.vp = 0; }
    clearHover();
  }
  function clearHover() {
    if (cursor.visible) { cursor.visible = false; invalidate(); }
    el.style.cursor = '';
    if (el.title) el.title = '';
  }
  el.addEventListener('pointerup', endPointer);
  el.addEventListener('pointercancel', (e) => { endPointer(e, false); clearHover(); });
  el.addEventListener('lostpointercapture', (e) => { if (pointers.has(e.pointerId)) endPointer(e, false); });
  window.addEventListener('pointerup', (e) => { if (pointers.has(e.pointerId)) endPointer(e, false); });
  window.addEventListener('blur', endAllPointers);
  document.addEventListener('visibilitychange', () => { if (document.hidden) endAllPointers(); });
  el.addEventListener('pointerleave', () => { if (!drag) clearHover(); });
  // Mouse look (21 Nov 2026, for screen-recorded walkthroughs): press M inside a room and the cursor locks to the
  // camera, like a game: moving the mouse turns the view, WASD / arrows still walk. M or Escape gives the cursor back.
  // Sensitivity: ?sens=0.5 .. 2 (default 1).
  const mlSens = clamp(parseFloat(params.get('sens')) || 1, 0.2, 3);
  const mouseLocked = () => document.pointerLockElement === el;
  const lockMouse = () => { if (state.mode !== 'inside' || mouseLocked()) return; try { const r = el.requestPointerLock({ unadjustedMovement: true }); r?.catch?.(() => el.requestPointerLock()); } catch { el.requestPointerLock(); } };
  addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
      mouseLocked() ? document.exitPointerLock() : lockMouse();
    }
  });
  // While locked: a small dot marks the centre of the view (a click acts there: wardrobe, TV, lights, walk to a spot on
  // the floor) and a pill says how to get the cursor back. ?crosshair=0 hides the dot (clean screen recordings).
  const mlDot = document.createElement('div'), mlPill = document.createElement('div');
  mlDot.style.cssText = 'position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.45);pointer-events:none;z-index:50;display:none';
  mlPill.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:7px 14px;border-radius:999px;background:rgba(20,20,20,.6);color:#fff;font:13px/1.3 system-ui,sans-serif;pointer-events:none;z-index:50;display:none;transition:opacity .6s';
  document.body.append(mlDot, mlPill);
  let mlPillTimer = 0;
  document.addEventListener('pointerlockchange', () => {
    endAllPointers(); look.vy = look.vp = 0; hideHint(); invalidate();
    const on = mouseLocked();
    mlDot.style.display = on && params.get('crosshair') !== '0' ? 'block' : 'none';
    clearTimeout(mlPillTimer);
    if (on && params.get('crosshair') !== '0') { mlPill.textContent = UI[state.lang]?.mlRelease || ''; mlPill.style.opacity = '1'; mlPill.style.display = 'block'; mlPillTimer = setTimeout(() => { mlPill.style.opacity = '0'; }, 3500); }
    else mlPill.style.display = 'none';
  });
  el.addEventListener('click', () => { if (mouseLocked()) { const r = el.getBoundingClientRect(); tap({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); } });
  document.addEventListener('mousemove', (e) => {
    if (!mouseLocked() || state.mode !== 'inside') return;
    const k = deg(camera.fov) / el.clientHeight * 0.6 * mlSens;
    look.yaw -= e.movementX * k; look.pitch = clamp(look.pitch - e.movementY * k, -1.35, 1.35);
    invalidate();
  });
  el.addEventListener('wheel', (e) => {
    hideViewPhoto();
    if (state.mode !== 'inside') return;
    e.preventDefault();
    camera.fov = clamp(camera.fov + e.deltaY * 0.03, 35, 85);
    camera.updateProjectionMatrix();
    invalidate();
  }, { passive: false });
  // Held keys. Arrows and WASD walk relative to where the camera looks;
  // Q and E turn. The direction is read from the camera each frame, not from
  // a second yaw formula. Foto real keeps the arrows for the photo strip.
  const held = new Set();
  const WALK_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
  // Phones: a thumb stick walks (the owner, 13 Nov 2026: tapping the floor with a finger is uncomfortable). The stick
  // sits bottom left; the thumb's offset from its centre is the walking direction and speed; any other finger on
  // the picture still looks around. While it is held it counts as a held key, so the frame loop keeps running.
  const stickEl = $('#stick'), joy = { x: 0, y: 0 };
  function updateStick() { if (stickEl) stickEl.hidden = !(coarse && state.mode === 'inside' && !state.real); }
  if (stickEl) {
    const knob = stickEl.firstElementChild, R = 46;
    const move = (e) => {
      const r = stickEl.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
      joy.x = dx / R; joy.y = dy / R; knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const end = () => { joy.x = joy.y = 0; held.delete('Stick'); knob.style.transform = ''; stickEl.classList.remove('on'); invalidate(); };
    stickEl.addEventListener('pointerdown', (e) => {
      e.preventDefault(); stickEl.setPointerCapture(e.pointerId); stickEl.classList.add('on');
      hideViewPhoto(); if (state.mode === 'inside' || (tween && tween.mode === 'inside')) { releaseWalk(); hideHint(); }
      held.add('Stick'); move(e); invalidate();
    });
    stickEl.addEventListener('pointermove', (e) => { if (held.has('Stick')) { move(e); invalidate(); } });
    stickEl.addEventListener('pointerup', end); stickEl.addEventListener('pointercancel', end);
  }
  // m/s. 1.45 (a slow indoor walk) felt far too slow on screen; Shift walks faster still. room.walk.speed overrides.
  // ?speed=0.2 .. 2 scales walking and Q/E turning (default 1), e.g. ?speed=0.4 for slow cinematic recordings.
  const SPEED_MUL = clamp(parseFloat(params.get('speed')) || 1, 0.1, 3);
  const WALK_SPEED = (room.walk?.speed ?? (matchMedia('(pointer: coarse)').matches ? 1.8 : 2.6)) * SPEED_MUL, RUN_FACTOR = 1.7;   // phones: the thumb stick at full throw, a brisk walk
  let running = false;
  const TURN_SPEED = 1.7 * SPEED_MUL;  // rad/s
  const walkFwd = new V3(), walkRight = new V3(), walkUp = new V3(0, 1, 0);
  function releaseWalk() {
    walkRoute = null; avoidRoute = null;
    if (!tween || tween.mode !== 'inside') return;
    tween = null;
    const eul = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    look.yaw = eul.y;
    look.pitch = clamp(eul.x, -1.35, 1.35);
    look.vy = look.vp = 0;
    state.mode = 'inside';
    state.view = null;
    renderChips();
    updateHint();
  }
  function applyWalk(dt) {
    if (state.mode !== 'inside' || tween || state.real) return;
    if (walkRoute) {
      followWalk(walkRoute, WALK_SPEED * dt);
      camera.position.y += clamp(EYE - camera.position.y, -0.8 * dt, 0.8 * dt);
      if (!walkRoute.points.length) walkRoute = null;
      return;
    }
    if (held.size === 0) { avoidRoute = null; return; }
    let turn = 0;
    if (held.has('KeyQ')) turn += 1;
    if (held.has('KeyE')) turn -= 1;
    if (turn) { look.yaw += turn * TURN_SPEED * dt; look.vy = 0; }
    let f = 0, s = 0;
    if (held.has('ArrowUp') || held.has('KeyW')) f += 1;
    if (held.has('ArrowDown') || held.has('KeyS')) f -= 1;
    if (held.has('ArrowRight') || held.has('KeyD')) s += 1;
    if (held.has('ArrowLeft') || held.has('KeyA')) s -= 1;
    f -= joy.y; s += joy.x;   // the thumb stick: up is forward
    if (turn) camera.rotation.set(look.pitch, look.yaw, look.roll || 0, 'YXZ');
    if (Math.hypot(f, s) < 0.12) return;   // the stick's dead centre
    camera.getWorldDirection(walkFwd);
    walkFwd.y = 0;
    if (walkFwd.lengthSq() < 1e-6) return;
    walkFwd.normalize();
    walkRight.crossVectors(walkFwd, walkUp); // forward × up = right
    const scale = WALK_SPEED * (running ? RUN_FACTOR : 1) * dt * Math.min(1, Math.hypot(f, s)) / (Math.hypot(f, s) || 1);   // the stick's throw sets the pace
    const dx = (walkFwd.x * f + walkRight.x * s) * scale, dz = (walkFwd.z * f + walkRight.z * s) * scale;
    if (avoidRoute && ((dx * avoidRoute.dir[0] + dz * avoidRoute.dir[1]) / (Math.hypot(dx, dz) || 1) < 0.8 || !avoidRoute.points.length)) avoidRoute = null;
    if (avoidRoute ? followWalk(avoidRoute, Math.hypot(dx, dz)) : tryStep(dx, dz)) {
      // a low viewpoint (the bed photo) stands up to eye height once you walk
      const rise = EYE - camera.position.y;
      if (Math.abs(rise) > 0.005) camera.position.y += clamp(rise, -0.55 * dt, 0.55 * dt);
      if (state.view) { state.view = null; renderChips(); }
    }
  }
  window.addEventListener('keydown', (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey) hideViewPhoto();
    if (e.key === 'Escape') closeCard();
    const typing = e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable="true"]');
    if (typing) return;
    if (state.real) {
      if (e.key === 'ArrowLeft') stepPhoto(-1);
      if (e.key === 'ArrowRight') stepPhoto(1);
      return;
    }
    running = e.shiftKey;
    if (!WALK_KEYS.has(e.code)) return;
    e.preventDefault();
    if (held.has(e.code)) return;
    held.add(e.code);
    if (state.mode === 'inside' || (tween && tween.mode === 'inside')) { releaseWalk(); hideHint(); }
    invalidate();
  });
  window.addEventListener('keyup', (e) => { running = e.shiftKey; held.delete(e.code); invalidate(); });
  window.addEventListener('blur', () => { held.clear(); invalidate(); });

  const actionOf = (o) => { for (; o; o = o.parent) if (o.userData.action) return o.userData.action; return null; };
  function tap(e) {
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    const act = actionOf(hit.object);
    if (act === 'wardrobe' && hit.distance < 4.5) { toggleWardrobe(); return; }
    if (act && act.startsWith('slide:') && hit.distance < 4.5) { toggleSlide(named[act.slice(6)]); return; }
    if (act === 'tv' && hit.distance < 5) { toggleTv(); return; }
    if (act === 'lights' && hit.distance < 5) { toggleLights(); return; }
    const it = interactOf(hit.object);
    if (it && hit.distance < 5) { toggleInteract(it); return; }
    if (hit.object.userData.floor) walkTo(hit.point);
  }
  function hover(e) {
    const hit = pick(e.clientX, e.clientY);
    if (hit && hit.object.userData.floor) {
      const [x, z] = clampWalk(hit.point.x, hit.point.z);
      cursor.position.set(x, hit.point.y + 0.004, z);
      cursor.visible = true;
      el.style.cursor = 'pointer';
      if (el.title) el.title = '';
      invalidate();
    } else {
      if (cursor.visible) invalidate();
      cursor.visible = false;
      const it = hit && hit.distance < 5 ? interactOf(hit.object) : null;
      el.style.cursor = hit && (actionOf(hit.object) || it) && hit.distance < 5 ? 'pointer' : 'grab';
      // the name of what a click would work (a lamp, a switch, a door) as the pointer's hint
      const tip = it?.userData.interact.label?.[state.lang] || '';
      if (el.title !== tip) el.title = tip;
    }
  }

  // ---------- small animation helper ----------
  const anims = [];
  // moves: the animation moves something that casts shadows (beds, doors)
  const animate = (dur, fn, moves = false) => { anims.push({ t: 0, dur, fn, moves }); if (moves) geomVersion++; invalidate(); };

  // ---------- features ----------
  // Pushed together, two singles are made up as one double (one duvet, one
  // throw), as in the hotel's photos; apart, each bed has its own.
  let sharedCover = null;
  if (room.beds && room.beds.sharedCover !== false && room.beds.ids.length === 2) {
    const [a, b] = room.beds.ids.map((id) => room.furniture.find((f) => f.id === id));
    const [za, zb] = room.beds.together;
    const w = (a.w || 0.9), gapW = Math.abs(zb - za);
    if (Math.abs(gapW - w) < 0.02) {
      // the double cover uses the beds' own linen and throw (defaults as before)
      sharedCover = BUILD.bedCover(M, { len: a.len || 1.95, w: gapW + w, seed: 3, linenMat: a.linenMat || 'linen', throwMat: a.throwMat || 'throw', rumple: a.rumple || false, fold: a.fold || 1, throwZ: a.throwZ || 0 });
      sharedCover.position.set(a.pos[0], a.y || 0, (za + zb) / 2);
      sharedCover.rotation.y = deg(a.rot || 0);
      root.add(sharedCover);
      sharedCover.traverse((o) => { if (o.isMesh) occluders.push(o); });
    }
  }
  function setCovers(together) {
    if (!sharedCover) return;
    sharedCover.visible = together;
    for (const id of room.beds.ids) named[id].traverse((o) => { if (o.userData.cover) o.visible = !together; });
    shadowsDirty();
  }
  setCovers(true);

  // ---------- baked lighting (lightmaps from tools/bake.py) ----------
  // Every opaque surface gets lightmap UVs (deterministic, see lightmap.js).
  // When assets/bake/<room>/meta.json exists and matches, the room is lit by
  // the baked images instead of live lights: realistic light at no GPU cost.
  const bakeParam = params.get('bake'); // 'export' (tools) | 'off' (compare)
  const lmExclude = new Set();
  // ---------- interactions (base v2, docs/INTERIORS_V2.md part 4) ----------
  // Any object whose userData.interact = { kind, ... } can be clicked. It toggles between the pose it was built in
  // (the pose the photos show) and its other state. Builders declare it; nothing here knows what a door or a drawer is.
  //   hinge  { to, axis = 'y' }        rotation about one local axis, radians (doors, lids, flaps)
  //   slide  { to: [x, y, z] | by: [dx, dy, dz] }   local position, absolute or from the rest pose (sliding doors, drawers)
  //   draw   { shift, scale }          the part named in userData.drawPart slides and stretches along its local x (a curtain's cloth along its rail)
  //   tap | switch                     descendants with userData.whenOn show while on (running water, a glow);
  //                                    descendants with userData.onRot = [axis, radians] turn to that angle (a lever)
  const interactables = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const I = o.userData.interact;
    if (!I) return;
    I.axis = I.axis || 'y';
    I.rest = I.kind === 'hinge' ? o.rotation[I.axis] : o.position.clone();
    if (I.kind === 'slide' && !I.to && I.by) I.to = [o.position.x + I.by[0], o.position.y + I.by[1], o.position.z + I.by[2]];
    I.on = false; I.busy = false;
    interactables.push(o);
    // a moving part keeps the photo pixels it had in its rest pose (photo projector)
    o.traverse((m) => {
      if (m.isMesh) m.userData.photoRest = m.matrixWorld.clone();
      if (m.userData.whenOn) m.visible = false;
      if (m.userData.onRot) m.userData.restRot = m.rotation[m.userData.onRot[0]];
    });
  });
  // Material.clone() leaves the shader hooks and custom defines behind (wood grain, the photo projector): a plain
  // copy rendered a door leaf twice as dark as the frame beside it; hooks without the defines do not compile.
  const cloneMat = (m) => { const c = m.clone(); c.defines = { ...c.defines, ...m.defines }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; if (metalMats.has(m)) metalMats.add(c); return c; };
  const interactOf = (o) => { for (; o; o = o.parent) if (o.userData.interact) return o; return null; };
  function toggleInteract(o, instant = false) {
    const I = o?.userData.interact;
    if (!I || I.busy) return false;
    if (o.userData.lightControl) { toggleLightControl(o.userData.lightControl); return true; }
    I.on = !I.on;
    const run = (dur, step, moves = true) => {
      if (instant) { step(1); shadowsDirty(); return; }
      I.busy = true; animate(dur, (e) => { step(e); if (e >= 1) I.busy = false; }, moves);
    };
    if (I.kind === 'slide') {
      const p0 = o.position.clone(), p1 = I.on ? new V3(...I.to) : I.rest;
      run(I.dur ?? 0.9, (e) => { o.position.lerpVectors(p0, p1, e); });
    } else if (I.kind === 'draw') {
      // only the cloth moves and stretches (userData.drawPart); the rail stays where it is (stretched with the
      // cloth, it ran through the side wall)
      const part = o.userData.drawPart || o;
      if (I.px == null) I.px = part.position.x;
      const x0 = part.position.x, x1 = I.px + (I.on ? I.shift : 0), s0 = part.scale.x, s1 = I.on ? I.scale : 1;
      run(I.dur ?? 1.1, (e) => { part.position.x = x0 + (x1 - x0) * e; part.scale.x = s0 + (s1 - s0) * e; });
    } else if (I.kind === 'tap' || I.kind === 'switch') {
      const turn = [];
      o.traverse((m) => {
        if (m.userData.whenOn) m.visible = I.on;
        if (m.userData.onRot) turn.push([m, m.userData.onRot[0], m.rotation[m.userData.onRot[0]], I.on ? m.userData.onRot[1] : m.userData.restRot]);
      });
      run(I.dur ?? 0.25, (e) => { for (const [m, ax, r0, r1] of turn) m.rotation[ax] = r0 + (r1 - r0) * e; }, false);
    } else {
      const r0 = o.rotation[I.axis], r1 = I.on ? I.to : I.rest;
      run(I.dur ?? 0.9, (e) => { o.rotation[I.axis] = r0 + (r1 - r0) * e; });
    }
    return true;
  }
  // ---------- light circuits (every lamp and wall switch answers a click) ----------
  // Nothing here changes a mesh or the bake's charts: the fittings the builders made are grouped into circuits.
  //   a lamp (reading spot, wall cylinder, floor lamp, desk lamp, light bar, sconce) is its own circuit, with the live
  //   light(s) beside it and its own copies of the lens / shade materials, so its glow follows it;
  //   the ceiling lights and fills belong to the circuit of the space they are in (room, entry, bathroom, terrace);
  //   a wall switch switches its space; the switch by the entrance door switches the whole room (as the page button);
  //   a ceiling downlight, clicked, switches its space like the wall switch would.
  // The baked mode has pictures for all-on and all-off only: there any lamp or switch switches everything.
  const circuits = [], lampSurfaces = [], lightControls = [];
  const bathFloors = room.floors.filter((f) => /bath/i.test(f.mat));
  const inRect = (p, r, m) => p.x >= r[0] - m && p.x <= r[2] + m && p.z >= r[1] - m && p.z <= r[3] + m;
  const entryDoor = room.furniture.find((f) => f.type === 'door' && f.wall);
  function spaceAt(p, m = 0.02) {
    if (room.floors.some((f) => /terrace/i.test(f.mat) && inRect(p, f.rect, m))) return 'terrace';
    const i = bathFloors.findIndex((f) => inRect(p, f.rect, m));
    if (i >= 0) return bathFloors.length > 1 ? 'bath' + (i + 1) : 'bathroom';
    if (entryDoor && Math.hypot(p.x - entryDoor.pos[0], p.z - entryDoor.pos[1]) < 1.6) return 'entry';
    return 'room';
  }
  const spaceCircuits = {};
  const spaceCircuit = (space) => spaceCircuits[space] || (spaceCircuits[space] = (circuits.push({ space, on: true, sources: [] }), circuits.at(-1)));
  const LABEL = {
    lamp: { es: 'Lámpara', ca: 'Llum', en: 'Lamp' },
    space: { es: 'Interruptor', ca: 'Interruptor', en: 'Light switch' },
    ceiling: { es: 'Luz del techo', ca: 'Llum del sostre', en: 'Ceiling light' },
  };
  function addLightControl(o, control, label = LABEL[control.kind]) {
    o.userData.lightControl = control;
    o.userData.interact = { kind: 'switch', on: true, label };
    lightControls.push(o); interactables.push(o);
  }
  // materials that glow when a lamp is on: only those this room has made (the library builds any name it is asked for)
  const glowKinds = new Map(['lampGlow', 'lampGlowSoft', 'shade'].filter((k) => Object.prototype.hasOwnProperty.call(M, k)).map((k) => [M[k], k]));
  root.updateMatrixWorld(true);
  for (const fixture of lightFixtures) {
    const position = fixture.getWorldPosition(new V3());
    const down = !!fixture.userData.downlight;
    const c = down ? spaceCircuit(spaceAt(position)) : { fixture, position, space: spaceAt(position), on: true, sources: [] };
    const copies = new Map(), luminous = [];
    fixture.traverse((o) => {
      if (!o.isMesh || !glowKinds.has(o.material)) return;
      const original = o.material, kind = glowKinds.get(original);
      if (!copies.has(original)) copies.set(original, cloneMat(original));
      o.material = copies.get(original);
      o.userData.lampSurface = true;
      lampSurfaces.push({ m: o.material, circuit: c, kind, base: original.emissiveIntensity || 0 });
      if (kind !== 'shade') luminous.push(o.getWorldPosition(new V3()));
    });
    if (down) { addLightControl(fixture, { kind: 'space', space: c.space }, LABEL.ceiling); continue; }
    if (luminous.length) c.position.copy(luminous.reduce((p, q) => p.add(q), new V3()).multiplyScalar(1 / luminous.length));
    circuits.push(c);
    addLightControl(fixture, { kind: 'lamp', circuit: c, space: c.space });
  }
  // each live light: its fitting's circuit, or a lamp right beside it (a lamp's own fill), or its space's circuit
  for (const L of [...spotLights, ...downLights, ...pointLights]) {
    let c = circuits.find((x) => x.fixture && x.fixture === L.userData.fixture);
    if (!c && !L.userData.ceil && !downLights.includes(L)) {
      c = circuits.filter((x) => x.fixture && x.position.distanceTo(L.position) < 0.85).sort((a, b) => a.position.distanceToSquared(L.position) - b.position.distanceToSquared(L.position))[0];
    }
    if (!c) c = spaceCircuit(spaceAt(L.position));
    c.sources.push(L); L.userData.circuit = c;
  }
  // wall switches: the rockers tagged by socketPlate, and the switch plates of the older builders (door controls,
  // the hair dryer's plate), told from their sockets and the thermostat by size
  const wallSwitches = [];
  root.traverse((o) => {
    if (o.userData.lightSwitch) { wallSwitches.push(o); return; }
    if (!o.isMesh || o.material !== M.socket) return;
    let owner = o.parent; while (owner && !owner.userData.type) owner = owner.parent;
    if (!['doorControls', 'hairDryer'].includes(owner?.userData.type)) return;
    const size = new THREE.Box3().setFromObject(o).getSize(new V3());
    if (size.y > 0.07 && size.y < 0.09) wallSwitches.push(o);
  });
  const plates = new Map();
  for (const o of wallSwitches) { const k = o.parent; if (!plates.has(k)) plates.set(k, []); plates.get(k).push(o); }
  for (const [plate, rockers] of plates) {
    const p = rockers[0].getWorldPosition(new V3());
    const own = spaceAt(p);   // a plate inside the bathroom (by the mirror) is the bathroom's, however near the door
    const byDoor = plate?.userData.type === 'doorControls' || (!/^bath|terrace/.test(own) && entryDoor && Math.hypot(p.x - entryDoor.pos[0], p.z - entryDoor.pos[1]) < 1.3);
    // a two-way plate by the entrance: the first rocker is the room's, the other the bathroom next to it
    const bathNear = bathFloors.findIndex((f) => inRect(p, f.rect, 0.3));
    rockers.forEach((o, i) => {
      const space = byDoor ? (i > 0 && bathNear >= 0 ? (bathFloors.length > 1 ? 'bath' + (bathNear + 1) : 'bathroom') : 'all') : spaceAt(o.getWorldPosition(new V3()));
      addLightControl(o, { kind: 'space', space });
    });
  }
  // the clickable parts in scene order, as the tools number them (tools/interact-check.js walks the scene)
  { const order = new Map(); let k = 0; scene.traverse((o) => order.set(o, k++)); interactables.sort((a, b) => order.get(a) - order.get(b)); }
  const litOf = (L) => (L.userData.circuit ? (L.userData.circuit.on ? 1 : 0) : (state.lightsOn ? 1 : 0));
  function syncLightControls() {
    if (circuits.length) state.lightsOn = circuits.some((c) => c.on);
    for (const o of lightControls) {
      const c = o.userData.lightControl;
      o.userData.interact.on = c.kind === 'lamp' ? c.circuit.on : circuits.some((x) => (c.space === 'all' || c.space === x.space) && x.on);
    }
  }
  function setAllCircuits(on) { for (const c of circuits) c.on = on; state.lightsOn = on; syncLightControls(); }
  function toggleLightControl(control) {
    hideViewPhoto();
    if (bakeActive() || control.space === 'all') { toggleLights(); return; }
    const targets = control.kind === 'lamp' ? [control.circuit] : circuits.filter((c) => c.space === control.space);
    if (!targets.length) { toggleLights(); return; }
    const on = !targets.some((c) => c.on);
    targets.forEach((c) => { c.on = on; });
    syncLightControls();
    applyLight(nightMix); renderToggles(); refreshCard();
  }
  // parts that move stay out of the occlusion bake; switches do not move geometry.
  const movers = [...(room.beds?.ids || []).map((id) => named[id]), ...cabinetDoors, ...slideDoors, ...(sharedCover ? [sharedCover] : []), ...interactables.filter((o) => !o.userData.lightControl)];
  for (const g of movers) g.traverse((o) => { if (o.isMesh) o.userData.aoSkip = true; });
  if (sharedCover) for (const id of (room.beds?.ids || [])) named[id].traverse((o) => { if (o.isMesh && o.userData.cover) lmExclude.add(o); });
  let bakeMeshes = null, bakeInfo = null;
  if (bakeParam !== 'off') {
    mergeStaticGeometry(root);
    bakeMeshes = bakeableMeshes(root, lmExclude);
    // Lightmap UVs are only needed once the occlusion map arrives. Building
    // them here used to sit on the main thread before the first paint.
  }
  function ensureBakeInfo() {
    if (bakeMeshes && !bakeInfo) bakeInfo = generateLightmapUVs(bakeMeshes, room.bakeAtlas || {});
  }
  const baked = { ready: false, tex: {}, meta: null, mats: [], fill: [], aoSaved: new Map(), envSaved: new Map() };
  let aoBaked = false;
  // Rooms with a bake (tools/bake.sh maintains assets/bake/rooms.json). Rooms
  // not listed skip the fetch and the lightmap UVs entirely: no 404 noise.
  let bakedRooms = null;
  const bakeRoomsReady = fetch('assets/bake/rooms.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((j) => { bakedRooms = new Set(Object.keys(j)); })
    .catch(() => { bakedRooms = null; });
  const roomHasBake = async () => { await bakeRoomsReady; return !bakedRooms || bakedRooms.has(roomId); };
  // Baked light is opt-in: ?bake=on, room.useBake, or the visitor's Realista
  // toggle. The default path stays live lights (the client's clean look).
  const bakeWanted = () => bakeParam === 'on' || room.useBake || state.realista;
  const bakeActive = () => baked.ready && bakeWanted();
  const flatLM = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  flatLM.channel = 1; flatLM.needsUpdate = true;
  // The baked mode's ambient (look.realistaAmbient, default 0 = off). The live mode has a sky light and an
  // environment that cast no shadow, so a headboard panel or a door leaf behind furniture still reads lit; a pure bake
  // is fully occluded and leaves them 20-35 L too dark against the evenly lit photos. This adds light that reaches every
  // baked surface, tinted per room, shaped by the room's ambient-shadow map (assets/bake/<room>/ao.jpg) so corners
  // still read as corners: one texture read and one multiply-add where the lightmap enters the shader, nothing drawn
  // twice. look.realistaAmbient: number or [r,g,b], what a white surface gains in the open (linear, before exposure);
  // look.realistaAmbientNight (default 0) the same at night; look.realistaAmbientAO (default 1) how much the
  // ambient-shadow map shapes it (0 = flat).
  const bakeAmb = { value: new THREE.Color(0, 0, 0) }, bakeAO = { value: null }, bakeAOw = { value: 1 };
  // the baked light's brightness per state: room.bakeGain (matched to the day photos); look.realistaNightGain (default 1)
  // scales the night states on top, so a day balanced with the ambient does not dim the lamps at night
  const bakeGainOf = (key) => (baked.meta.gain ?? 1) * (room.bakeGain ?? 1) * (key.startsWith('night') ? LOOK.realistaNightGain ?? 1 : 1);
  const ambRGB = (v) => (v == null ? [0, 0, 0] : Array.isArray(v) ? v : [v, v, v]);
  const ambOn = () => [LOOK.realistaAmbient, LOOK.realistaAmbientNight].some((v) => ambRGB(v).some((x) => x > 0));
  let bakePromise = null;
  function loadBake() {
    if (!bakeMeshes || bakeParam === 'export') return Promise.resolve();
    if (!bakeWanted()) return Promise.resolve();
    if (!bakePromise) bakePromise = loadBakeOnce();
    return bakePromise;
  }
  // very thin parts (panel seams, cords, edges) get a patch too small to carry occlusion
  const aoThin = (o) => {
    o.geometry.computeBoundingBox();
    const s = o.geometry.boundingBox.getSize(new V3()).multiply(o.getWorldScale(new V3())).toArray().map(Math.abs).sort((x, y) => x - y);
    return s[1] < 0.02;
  };
  // the ambient-shadow map, loaded once for both the live mode (loadAO) and the baked mode's ambient
  let aoTexPromise = null;
  function aoTexture() {
    if (!aoTexPromise) aoTexPromise = (async () => {
      if (!(await roomHasBake())) return null;
      ensureBakeInfo();
      const dir = `assets/bake/${roomId}/`;
      let meta;
      try { const r = await fetch(dir + 'ao.json', { cache: 'no-store' }); if (!r.ok) return null; meta = await r.json(); } catch { return null; }
      const c = meta.check || {};
      if (c.meshes !== bakeInfo.meshes || c.triangles !== bakeInfo.triangles || c.charts !== bakeInfo.charts || c.layout !== bakeInfo.layout) {
        console.warn('[ao] geometry changed since the bake; no occlusion map. Re-run tools/bake.sh <room> 512 ao');
        return null;
      }
      return new Promise((res) => {
        const t = new THREE.TextureLoader().load(dir + meta.file, () => res(t), undefined, () => res(null));
        t.flipY = false; t.channel = 1; t.colorSpace = THREE.NoColorSpace;
        t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      });
    })();
    return aoTexPromise;
  }
  async function loadBakeOnce() {
    if (!(await roomHasBake())) return;
    ensureBakeInfo();
    const dir = `assets/bake/${roomId}/`;
    let meta;
    try { const r = await fetch(dir + 'meta.json', { cache: 'no-store' }); if (!r.ok) return; meta = await r.json(); } catch { return; }
    const c = meta.check || {};
    if (c.meshes !== bakeInfo.meshes || c.triangles !== bakeInfo.triangles || c.charts !== bakeInfo.charts || c.layout !== bakeInfo.layout) {
      console.warn('[bake] geometry changed since the bake; using live lights. Re-run tools/bake.sh', c, bakeInfo);
      return;
    }
    const loader = new THREE.TextureLoader();
    const load = (f) => new Promise((res, rej) => {
      const t = loader.load(dir + f, () => res(t), undefined, rej);
      t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace;
      // no mipmaps: shrunken copies of an atlas smear light across neighbouring
      // patches and flicker as the camera moves; the light is smooth anyway
      t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
      // Phones: four 4096 px light images are a quarter of a gigabyte of texture memory. There each is scaled
      // down to 2048 px as it is decoded (off the main thread; was a canvas redraw on it).
      if (coarse) t.userData.maxSize = 2048;
    });
    // Only the two lights-on states are loaded up front. Phones never load the lights-off pair (lights off shows
    // the lights-on picture). Elsewhere the pair is loaded the first time the visitor switches the lights off
    // (loadOffStates, from bakeKey), and until it arrives the lights-on picture stands in, as on a phone.
    // In Doble Superior (4096 px states) that is 4.2 MB less to download and 128 MB less texture memory for every
    // visitor who never switches the lights off.
    const keys = ['day', 'night'].filter((k) => meta[k]);
    const texs = await Promise.all(keys.map((k) => load(meta[k].file)));
    keys.forEach((k, i) => { baked.tex[k] = texs[i]; });
    const offMeta = {};
    for (const k of ['day_off', 'night_off']) if (!baked.tex[k]) {
      if (!coarse && meta[k] && meta[k].file) offMeta[k] = meta[k];
      baked.tex[k] = baked.tex[k.replace('_off', '')]; meta[k] = meta[k] && baked.tex[k] === baked.tex[k.replace('_off', '')] ? meta[k.replace('_off', '')] : meta[k];
    }
    baked.offLoad = () => {
      if (!baked.offPromise) baked.offPromise = Promise.all(Object.entries(offMeta).map(([k, st]) => load(st.file).then((t) => [k, st, t]).catch(() => null))).then((got) => {
        for (const g of got) {
          if (!g) continue;
          const [k, st, t] = g;
          baked.tex[k] = t; meta[k] = st;
          probe.cache.delete(k);   // it shared the lights-on fit until now
        }
        if (bakeActive()) { applyLight(nightMix); invalidate(); }
      });
      return baked.offPromise;
    };
    Object.assign(baked, { meta, mats: [...new Set(bakeMeshes.map((o) => o.material))] });
    // surfaces outside the bake (glass, the single-bed covers shown when the beds
    // are apart) get an even fill so they sit in the baked light
    const clones = new Map();
    root.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial || baked.mats.includes(o.material) && !lmExclude.has(o)) return;
      if (lmExclude.has(o) && baked.mats.includes(o.material)) {
        if (!clones.has(o.material)) clones.set(o.material, cloneMat(o.material));
        o.material = clones.get(o.material);
      }
      if (!baked.fill.includes(o.material)) baked.fill.push(o.material);
    });
    // lightmaps stored as sqrt (tools/bake.py, for 8-bit precision): square them back
    const sqrtLM = meta.day.encoding === 'sqrt', amb = ambOn();
    // the ambient's shaping map (no map: the ambient is flat)
    if (amb && (LOOK.realistaAmbientAO ?? 1) > 0) {
      let t = await aoTexture();
      // phones: a 1024 px copy for the ambient (the soft shadow needs no more; the live mode keeps its own map)
      if (t && coarse && t.image && t.image.width > 1024) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 1024; cv.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024);
        t = new THREE.CanvasTexture(cv); t.flipY = false; t.channel = 1; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      }
      bakeAO.value = t; bakeAOw.value = LOOK.realistaAmbientAO ?? 1;
    }
    if (sqrtLM || amb) {
      const lm = sqrtLM ? 'lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity' : 'lightMapTexel.rgb * lightMapIntensity';
      const maps = (ao) => THREE.ShaderChunk.lights_fragment_maps.replace(
        'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;',
        `vec3 lightMapIrradiance = ${lm}${!amb ? '' : ao ? ' + bakeAmb * mix( 1.0, texture2D( bakeAO, vLightMapUv ).r, bakeAOw )' : ' + bakeAmb'};`);
      // the atlas's own surfaces read the ambient-shadow map; the fill surfaces (glass, the apart beds' covers) are outside the atlas
      const patchLM = (ao) => (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', maps(ao));
        if (!amb) return;
        shader.uniforms.bakeAmb = bakeAmb;
        if (ao) { shader.uniforms.bakeAO = bakeAO; shader.uniforms.bakeAOw = bakeAOw; }
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 bakeAmb;' + (ao ? '\nuniform sampler2D bakeAO;\nuniform float bakeAOw;' : ''));
      };
      const key = (ao) => (sqrtLM ? 'lm-sqrt' : 'lm') + (!amb ? '' : ao ? '-amb-ao' : '-amb');
      // the parts the live mode keeps off the ambient-shadow map (moving parts: beds, doors, drawers; thin parts) take the
      // ambient flat: the map was baked with doors shut and is blocky on them
      const flatAmb = new Set(bakeMeshes.filter((o) => o.userData.aoSkip || o.userData.noAO || aoThin(o)).map((o) => o.material));
      // chain onto the material's own hook (the wood grain blend in materials.js, the photo atlas): replacing it dropped
      // the grain in baked mode, so the red-brown wood rendered as the raw dark scan (and stayed so after Realista was off)
      const hookLM = (m, ao) => {
        const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, patch = patchLM(ao);
        m.onBeforeCompile = function (shader, r) { if (prev) prev.call(this, shader, r); patch(shader); };
        m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|' + key(ao);
      };
      for (const m of baked.mats) hookLM(m, !!bakeAO.value && !flatAmb.has(m));
      for (const m of baked.fill) hookLM(m, false);
    }
    setupProbes();
    if (amb && bakeAO.value) probeAO(bakeAO.value.image);
    baked.ready = true;
    applyBakeState();
    applyLight(nightMix);
    // the other baked states' fits (about 0.1 s each on a desktop) are made now, one per idle moment, not in the middle
    // of the night or lights animation that first shows them
    const later = ['day', 'night', 'day_off', 'night_off'].filter((k) => baked.tex[k] && meta[k]);
    const next = () => { const k = later.shift(); if (!k) return; fitProbes(k); setTimeout(next, 50); };
    setTimeout(next, 300);
    shadowsDirty();
  }

  // Bind or unbind the lightmaps when the active state flips (Realista on/off,
  // ?bake=on). Only this touches the shader defines; applyLight then swaps the
  // day/night textures and intensities per frame without recompiling.
  let bakeApplied = false;
  function bakeKey(m) {
    const night = m >= 0.5 && !!baked.tex.night;
    let key = night ? 'night' : 'day';
    if (!state.lightsOn && baked.offLoad) baked.offLoad();   // first lights-off: fetch that pair now (loadBakeOnce)
    if (!state.lightsOn && baked.tex[key + '_off']) key += '_off';
    return key;
  }

  // ---------- smooth baked light for curved surfaces (the baked mode) ----------
  // The lightmap gives every mesh flat charts, one per facing axis (lightmap.js). On a curved surface (a duvet's
  // rolled edge, a pillow, a basin's bowl, a toilet) neighbouring triangles fall into different charts, and the
  // folds of one chart overlap in its flat projection: the baked light came out as stair steps along the bed's front
  // and sides, dark blotches on the pillows and a hard wedge in the basin. Those meshes keep their place in the
  // atlas (the bake's fingerprint is unchanged, and they still cast and bounce light in it), but in the baked mode
  // they read the bake differently: for each mesh, the baked light on all its triangles is fitted (robust least
  // squares) by an "ambient cube", one irradiance for each of the six axis directions, and the surface takes the
  // blend of those six by its own normal (normal map included). It keeps what the bake says (the brightness and
  // colour of the light on that object, lamp pools and the sun patch on the bed, brighter tops under the ceiling
  // lights) and drops the chart pattern: the light varies smoothly with the shape, as on cloth and glazed ceramic.
  // A mesh outside the atlas (the single beds' own covers) takes its group's fit. One fit per baked state, made on
  // the CPU from the light image when that state is first shown; nothing extra is drawn.
  const probe = { list: [], groups: [], cache: new Map() };
  function obliqueShare(o) {
    // share of the surface facing more than ~14 degrees away from every axis
    const p = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : p.count;
    const a = new V3(), b = new V3(), c = new V3(), e1 = new V3(), e2 = new V3();
    let tot = 0, obl = 0;
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(p, i0).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, i1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, i2).applyMatrix4(o.matrixWorld);
      e1.subVectors(b, a).cross(e2.subVectors(c, a));
      const area = e1.length();
      if (!area) continue;
      tot += area;
      if (Math.max(Math.abs(e1.x), Math.abs(e1.y), Math.abs(e1.z)) / area < 0.97) obl += area;
    }
    return tot ? obl / tot : 0;
  }
  // the ambient cube enters the shader where a lightmap would: as irradiance, before the diffuse term
  const ACUBE = /* glsl */`
    {
      vec3 nw = normalize( inverseTransformDirection( normal, viewMatrix ) ), n2 = nw * nw;
      irradiance += n2.x * ( nw.x >= 0.0 ? acube[ 0 ] : acube[ 1 ] ) + n2.y * ( nw.y >= 0.0 ? acube[ 2 ] : acube[ 3 ] ) + n2.z * ( nw.z >= 0.0 ? acube[ 4 ] : acube[ 5 ] ) + acubeAmb;
    }
    #include <lights_fragment_end>`;
  function setupProbes() {
    if (params.get('probes') === '0') return;
    root.updateMatrixWorld(true);
    const live = new Set([M.screen, M.lampGlow]);
    const top = (o) => { while (o.parent && o.parent !== root) o = o.parent; return o; };
    // the beds' soft goods; elsewhere, curved meshes
    const beds = new Set([...(room.beds?.ids || []).map((id) => named[id]), ...(sharedCover ? [sharedCover] : [])].filter(Boolean));
    const byGroup = new Map();
    // the single beds' own covers (shown when the beds are pushed apart) are outside the atlas: they join the beds
    for (const o of [...bakeMeshes, ...lmExclude]) {
      const m = o.material;
      if (!m || live.has(m) || m.metalness >= 0.5 || (m.emissiveIntensity > 0 && m.emissive && m.emissive.getHex() !== 0)) continue;
      let g = top(o);
      // in a bed: the covers (duvet, sheet band and hems, runner: their rumpled folds step the charts although they
      // are mostly level) and the pillows and cushions; the base and the mattress are boxes and keep the lightmap
      // (their fit would be dark: the duvet covers most of them in the bake)
      if (o.userData.floor || (beds.has(g) ? !o.userData.cover && obliqueShare(o) < 0.3 : obliqueShare(o) < 0.3)) continue;
      if (beds.has(g)) g = 'beds';
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g).push(o);
    }
    for (const [, meshes] of byGroup) {
      const grp = { meshes: [] };
      probe.groups.push(grp);
      for (const o of meshes) addEntry(o, grp);
    }
    function addEntry(o, grp) {
      {
        const mat = cloneMat(o.material);
        mat.lightMap = null; mat.aoMapIntensity = 0;
        const acube = { value: Array.from({ length: 6 }, () => new V3()) }, acubeAmb = { value: new V3() };
        const prev = o.material.onBeforeCompile, prevKey = o.material.customProgramCacheKey;
        mat.onBeforeCompile = function (shader, r) {
          if (prev) prev.call(this, shader, r);
          shader.uniforms.acube = acube; shader.uniforms.acubeAmb = acubeAmb;
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 acube[ 6 ];\nuniform vec3 acubeAmb;')
            .replace('#include <lights_fragment_end>', ACUBE);   // after the maps (the sqrt patch rewrites that chunk)
        };
        mat.customProgramCacheKey = () => (prevKey ? prevKey.call(mat) : '') + '|acube';
        mat.needsUpdate = true;
        const e = { o, orig: o.material, group: grp, mat, acube, acubeAmb, ao: 1, inAtlas: bakeMeshes.includes(o) && !!o.geometry.attributes.uv1 };
        probe.list.push(e); grp.meshes.push(e);
      }
    }
    // Glass and other see-through surfaces are outside the atlas and used to take one flat fill: at night the frosted
    // bathroom door read as a dark grey slab in a bright room. Each now takes the fit of the baked light on the surfaces
    // around it (within 0.4 m of its box), by the same rule.
    const listed = new Set(probe.list.map((e) => e.o));
    const near = [];
    root.traverse((o) => {
      const m = o.material;
      if (!o.isMesh || listed.has(o) || !m || Array.isArray(m) || !m.isMeshStandardMaterial || !m.transparent || live.has(m) || m.metalness >= 0.5) return;
      if (!baked.fill.includes(m)) return;
      near.push(o);
    });
    for (const o of near) {
      const grp = { meshes: [], near: new THREE.Box3().setFromObject(o).expandByScalar(0.4) };
      probe.groups.push(grp);
      byGroup.set(o, [o]);
      addEntry(o, grp);
    }
  }
  // each probe-lit mesh's mean ambient shadow (area-weighted, read at 512 px), for its share of the baked ambient
  function probeAO(img) {
    if (!img || !probe.list.length) return;
    const S = 512, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, S, S);
    const d = cx.getImageData(0, 0, S, S).data, w = bakeAOw.value;
    const a = new V3(), b = new V3(), c = new V3();
    const mean = (e) => {
      if (e.o.userData.aoSkip || e.o.userData.noAO) return 1;   // kept out of the map (beds, doors): the ambient flat
      const g = e.o.geometry, p = g.attributes.position, uv = g.attributes.uv1;
      let sw = 0, sa = 0;
      for (let t = 0; t + 2 < p.count; t += 3) {
        a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1); c.fromBufferAttribute(p, t + 2);
        const area = b.sub(a).cross(c.sub(a)).length();
        if (!area) continue;
        const u = (uv.getX(t) + uv.getX(t + 1) + uv.getX(t + 2)) / 3, v = (uv.getY(t) + uv.getY(t + 1) + uv.getY(t + 2)) / 3;
        const i = (Math.min(S - 1, Math.max(0, Math.floor(v * S))) * S + Math.min(S - 1, Math.max(0, Math.floor(u * S)))) * 4;
        sw += area; sa += area * d[i] / 255;
      }
      return sw ? 1 - w + w * (sa / sw) : null;
    };
    for (const grp of probe.groups) {
      const own = grp.meshes.map((e) => (e.inAtlas ? mean(e) : null));
      const known = own.filter((x) => x != null), gm = known.length ? known.reduce((s, x) => s + x, 0) / known.length : 1;
      grp.meshes.forEach((e, i) => { e.ao = own[i] ?? gm; });
    }
  }
  // the baked light image of one state, for reading the bake on each mesh
  function lightPixels(key) {
    const img = baked.tex[key]?.image;
    if (!img) return null;
    const S = Math.min(2048, img.width || 2048), cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, S, S);
    return { S, d: cx.getImageData(0, 0, S, S).data };
  }
  const srgbLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  // samples of one mesh: per triangle its area, the three ambient-cube weights (n.x², n.y², n.z² on the faces its
  // normal points to) and the baked irradiance at its centre
  function lightSamples(e, px, k) {
    const g = e.o.geometry, p = g.attributes.position, uv = g.attributes.uv1, n = p.count, out = [];
    const a = new V3(), b = new V3(), c = new V3(), nn = new V3(), ab = new V3();
    const sqrtEnc = baked.meta.day.encoding === 'sqrt';
    for (let t = 0; t + 2 < n; t += 3) {
      a.fromBufferAttribute(p, t).applyMatrix4(e.o.matrixWorld); b.fromBufferAttribute(p, t + 1).applyMatrix4(e.o.matrixWorld); c.fromBufferAttribute(p, t + 2).applyMatrix4(e.o.matrixWorld);
      const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
      nn.crossVectors(ab.subVectors(b, a), c.sub(a));
      const area = nn.length();
      if (!area) continue;
      nn.divideScalar(area);
      const u = (uv.getX(t) + uv.getX(t + 1) + uv.getX(t + 2)) / 3, v = (uv.getY(t) + uv.getY(t + 1) + uv.getY(t + 2)) / 3;
      const i = (Math.min(px.S - 1, Math.max(0, Math.floor(v * px.S))) * px.S + Math.min(px.S - 1, Math.max(0, Math.floor(u * px.S)))) * 4;
      const E = [0, 1, 2].map((ch) => { let l = srgbLin(px.d[i + ch] / 255); if (sqrtEnc) l *= l; return l * k; });
      out.push({ w: area, f: [nn.x >= 0 ? 0 : 1, nn.y >= 0 ? 2 : 3, nn.z >= 0 ? 4 : 5], b: [nn.x * nn.x, nn.y * nn.y, nn.z * nn.z], E, c: [cx, cy, cz] });
    }
    return out;
  }
  // robust least squares: E ≈ Σ b_i A_face(i), pulled towards `prior` (λ) where a face is barely seen; two passes,
  // the second down-weighting samples far off the first fit (chart borders, overlapping folds)
  function fitCube(samples, prior, lambda) {
    let wts = samples.map((s) => s.w);
    let A = null;
    for (let pass = 0; pass < 2; pass++) {
      const W = wts.reduce((s, x) => s + x, 0) || 1, lam = lambda * W;
      A = [0, 1, 2].map((ch) => {
        const N = Array.from({ length: 6 }, () => new Array(6).fill(0)), r = new Array(6).fill(0);
        samples.forEach((s, j) => {
          const w = wts[j];
          for (let x = 0; x < 3; x++) {
            r[s.f[x]] += w * s.b[x] * s.E[ch];
            for (let y = 0; y < 3; y++) N[s.f[x]][s.f[y]] += w * s.b[x] * s.b[y];
          }
        });
        for (let i = 0; i < 6; i++) { N[i][i] += lam; r[i] += lam * prior[i][ch]; }
        // Gaussian elimination (6 x 6, symmetric positive definite)
        for (let i = 0; i < 6; i++) {
          for (let j = i + 1; j < 6; j++) { const f = N[j][i] / N[i][i]; for (let q = i; q < 6; q++) N[j][q] -= f * N[i][q]; r[j] -= f * r[i]; }
        }
        const x = new Array(6).fill(0);
        for (let i = 5; i >= 0; i--) { let s = r[i]; for (let q = i + 1; q < 6; q++) s -= N[i][q] * x[q]; x[i] = s / N[i][i]; }
        return x.map((v) => Math.max(0, v));   // solved unclamped, then no negative light
      });
      if (pass) break;
      const res = samples.map((s) => { let d = 0; for (let ch = 0; ch < 3; ch++) { let m = 0; for (let x = 0; x < 3; x++) m += s.b[x] * A[ch][s.f[x]]; d += Math.abs(m - s.E[ch]); } return d; });
      const med = [...res].sort((x, y) => x - y)[res.length >> 1] || 0;
      wts = samples.map((s, j) => s.w * (res[j] <= 2.5 * med + 1e-6 ? 1 : (2.5 * med + 1e-6) / res[j]));
    }
    return Array.from({ length: 6 }, (_, i) => [A[0][i], A[1][i], A[2][i]]);
  }
  function fitProbes(key) {
    if (!probe.list.length || probe.cache.has(key)) return;
    // a state without its own image (phones load lights-on only) shares the fit of the one it falls back to
    const same = [...probe.cache.keys()].find((k) => baked.tex[k] === baked.tex[key] && baked.meta[k] === baked.meta[key]);
    if (same) { probe.cache.set(key, probe.cache.get(same)); return; }
    const t0 = performance.now();
    const st = baked.meta[key], k = st.scale * Math.PI * bakeGainOf(key);
    const px = lightPixels(key);
    const fits = new Map();
    let around = null;   // every baked surface's samples, for the see-through ones (made once per state)
    for (const grp of probe.groups) {
      if (grp.near) {
        if (!around) around = px ? bakeMeshes.filter((o) => o.geometry.attributes.uv1).flatMap((o) => lightSamples({ o }, px, k)) : [];
        const bb = grp.near, own = around.filter((x) => x.c[0] >= bb.min.x && x.c[0] <= bb.max.x && x.c[1] >= bb.min.y && x.c[1] <= bb.max.y && x.c[2] >= bb.min.z && x.c[2] <= bb.max.z);
        if (own.length < 20) { const fe = (st.fill ?? 0.6) * bakeGainOf(key) * Math.PI, f = Array.from({ length: 6 }, () => [fe, fe, fe]); grp.meshes.forEach((e) => fits.set(e, f)); continue; }   // nothing baked around it: the even fill, as before
        const mean = [0, 1, 2].map((ch) => own.reduce((s, x) => s + x.w * x.E[ch], 0) / Math.max(1e-9, own.reduce((s, x) => s + x.w, 0)));
        const f = fitCube(own, Array.from({ length: 6 }, () => mean), 0.05);
        grp.meshes.forEach((e) => fits.set(e, f));
        continue;
      }
      const per = grp.meshes.map((e) => (px && e.inAtlas ? lightSamples(e, px, k) : []));
      const all = per.flat();
      // the group's own fit (its prior: the group's mean light on every face)
      const mean = [0, 1, 2].map((ch) => all.reduce((s, x) => s + x.w * x.E[ch], 0) / Math.max(1e-9, all.reduce((s, x) => s + x.w, 0)));
      const gfit = all.length ? fitCube(all, Array.from({ length: 6 }, () => mean), 0.02) : Array.from({ length: 6 }, () => [0, 0, 0]);
      grp.meshes.forEach((e, i) => fits.set(e, per[i].length >= 4 ? fitCube(per[i], gfit, 0.08) : gfit));
    }
    probe.cache.set(key, fits);
    probe.ms = (probe.ms || 0) + performance.now() - t0;
  }
  // bind the fits of the current baked state
  function applyProbes(key) {
    if (!probe.list.length) return;
    fitProbes(key);
    const fits = probe.cache.get(key);
    for (const e of probe.list) {
      const f = fits.get(e);
      for (let i = 0; i < 6; i++) e.acube.value[i].set(f[i][0], f[i][1], f[i][2]).multiplyScalar(PROBE_GAIN);
    }
  }
  const PROBE_GAIN = 1;
  function applyBakeState() {
    const active = bakeActive();
    if (active === bakeApplied) return;
    bakeApplied = active;
    for (const e of probe.list) e.o.material = active ? e.mat : e.orig;   // curved surfaces: probe-lit while baked
    const mats = [...baked.mats, ...baked.fill];
    if (active) {
      const tex = baked.tex[bakeKey(nightMix)] || baked.tex.day;
      for (const m of mats) {
        // the lightmap already carries the occlusion: don't darken twice
        if (!baked.aoSaved.has(m)) baked.aoSaved.set(m, m.aoMapIntensity ?? 1);
        m.aoMapIntensity = 0;
        if (!baked.envSaved.has(m)) baked.envSaved.set(m, m.envMapIntensity ?? 1);
        m.lightMap = m.lightMap || tex;   // fill materials get flatLM in applyLight
        m.needsUpdate = true;
      }
      sun.castShadow = false;
      spotLights.forEach((L) => { L.castShadow = false; });
      downLights.forEach((L) => { L.castShadow = false; });
      pointLights.forEach((L) => { L.castShadow = false; });
    } else {
      for (const m of mats) {
        m.lightMap = null;
        if (baked.aoSaved.has(m)) m.aoMapIntensity = baked.aoSaved.get(m);
        if (baked.envSaved.has(m)) m.envMapIntensity = baked.envSaved.get(m);
        m.needsUpdate = true;
      }
      sun.castShadow = true;
      spotLights.forEach((L) => { L.castShadow = quality.spotShadows; });
      downLights.forEach((L) => { L.castShadow = quality.ceilingShadows; });
      pointLights.forEach((L) => { L.castShadow = !!L.userData.ceil && quality.ceilingShadows; });
    }
    touchShadows();
  }

  // ---------- baked ambient occlusion (tools/bake.sh <room> 512 ao) ----------
  // The soft darkening where surfaces meet: room corners, under the desk and
  // TV unit, round the bathroom fixtures. It only darkens the soft fill light
  // (sky and room bounce), never the direct light, so it stays clean with live
  // lighting. Skipped when the baked lightmaps are on (they include it).
  async function loadAO() {
    if (!bakeMeshes || bakeParam === 'export' || params.get('ao') === 'off') return;
    const tex = await aoTexture();
    if (!tex || bakeActive()) return;
    // very thin parts (panel seams, cords, edges) get a patch too small to
    // carry occlusion: they keep their plain material
    const thin = aoThin;
    // moving parts (bedding, beds, doors) stay out: soft cloth takes the baked
    // map badly (blocky patches at the corners)
    const inAO = new Set(bakeMeshes.filter((o) => !thin(o) && !o.userData.noAO && !o.userData.aoSkip));
    // a material shared with a mesh outside the map gets its own copy without it
    const users = new Map();
    root.traverse((o) => { if (o.isMesh && o.material?.isMeshStandardMaterial) { if (!users.has(o.material)) users.set(o.material, []); users.get(o.material).push(o); } });
    const intensity = room.aoIntensity ?? 1;
    // materials the viewer changes live (TV screen, lamp lenses) are left as they are
    const live = new Set([M.screen, M.lampGlow]);
    for (const [m, list] of users) {
      if (live.has(m) || m.transparent || list.some((o) => o.userData.lampSurface)) continue;
      const yes = list.filter((o) => inAO.has(o));
      if (!yes.length) continue;
      const no = list.filter((o) => !inAO.has(o));
      if (no.length) { const plain = cloneMat(m); for (const o of no) o.material = plain; }
      m.aoMap = tex; m.aoMapIntensity = intensity; m.needsUpdate = true;
    }
    aoBaked = true;     // the screen-space AO pass would only darken the same corners twice
    try { await renderer.compileAsync(scene, camera); } catch { /* the next frame compiles anything left */ }
    invalidate();
  }

  function toggleBeds() {
    hideViewPhoto();
    state.beds = state.beds === 'together' ? 'apart' : 'together';
    const zs = room.beds[state.beds];
    if (state.photos) window.__photoProjector?.setMix(photoMixNow());
    if (state.beds === 'apart') setCovers(false);
    room.beds.ids.forEach((id, i) => {
      const o = named[id], z0 = o.position.z, z1 = zs[i];
      animate(0.9, (e) => {
        o.position.z = z0 + (z1 - z0) * e;
        if (e >= 1 && i === room.beds.ids.length - 1) {
          if (state.beds === 'together') setCovers(true);
        }
      }, true);
    });
    renderToggles(); refreshCard();
  }

  // Direct sun carries the day. The HDRI (env) is for reflections first;
  // kept quiet so it does not re-flatten the shading the way the old room probe did.
  const LIGHT = {
    // A little less fill and exposure than the overnight pass, closer to the Unreal
    // grade (manual exposure, negative bias) so sun and lamps have more contrast.
    day: { hemi: 0.26, sun: 5.2, sky: 0.68, env: 0.26, spot: 3.2, down: 0.45, glow: 1.15, exp: 1.0, ...((room.light && room.light.day) || {}) },
    night: { hemi: 0.019, sun: 0.04, sky: 0.025, env: 0.03, spot: 13.5, down: 5.0, glow: 2.1, exp: 0.92, ...((room.light && room.light.night) || {}) },
  };
  const sunDay = new THREE.Color('#fff0d8'), sunNight = new THREE.Color('#8ea4ff');

  const photoAtlas = createPhotoAtlas({ THREE, renderer, scene, root, invalidate }); // photo-atlas
  let nightMix = 0;
  let baseExposure = 1;
  function applyLight(m) {
    nightMix = m;
    invalidate();
    const a = LIGHT.day, b = LIGHT.night, L = (k) => a[k] + (b[k] - a[k]) * m;
    hemi.intensity = L('hemi');
    sun.intensity = L('sun');
    skyFill.intensity = L('sky');
    sun.color.copy(sunDay).lerp(sunNight, m);
    scene.environmentIntensity = L('env');
    // look.halo / look.haloDay: the housing glow at night / by day (default 1, as before)
    const haloK = (LOOK.haloDay ?? LOOK.halo ?? 1) + ((LOOK.halo ?? 1) - (LOOK.haloDay ?? LOOK.halo ?? 1)) * m;
    // each light follows its own circuit (litOf: the lamp's or its space's switch; all of them with the page button)
    spotLights.forEach((s) => { const k = litOf(s); s.intensity = L('spot') * k; s.userData.halo.intensity = L('spot') * 0.09 * haloK * k; });
    downLights.forEach((d) => { d.intensity = L('down') * litOf(d); });
    const glare = 0.3 * (LOOK.glareDay ?? 1) + 0.55 * m;
    for (const l of [...spotLights, ...downLights]) { const g = glare * litOf(l); l.userData.glare.material.opacity = g; l.userData.glare.visible = g > 0.001; }
    pointLights.forEach((p) => { p.intensity = (p.userData.day + (p.userData.night - p.userData.day) * m) * litOf(p); });
    M.lampGlow.emissiveIntensity = L('glow') * (state.lightsOn ? 1 : 0.02);
    // a lamp's own lens and shade: lit with its circuit, dark when it is off
    for (const e of lampSurfaces) {
      const k = e.circuit.on ? 1 : 0;
      e.m.emissiveIntensity = e.kind === 'lampGlow' ? L('glow') * (k || 0.02) : e.base * (k || (e.kind === 'shade' ? 0 : 0.04));
    }
    renderer.toneMappingExposure = L('exp');
    bdNightMat.opacity = m;
    skyColor.copy(skyDay).lerp(skyNight, m);
    groundNightMat.opacity = m;
    picTint.set('#ffffff').lerp(new THREE.Color('#5a6078'), m);           // the photo in moonlight
    for (const pm of picMats) pm.color.copy(picTint);
    if (pics || !showOutside) skyColor.copy(outsideDay).lerp(outsideNight, m);
    if (bakeActive()) {
      // baked light replaces the live lights; the environment stays a little
      // for reflections on glossy surfaces (ceramics, chrome, varnished wood)
      hemi.intensity = 0; sun.intensity = 0; skyFill.intensity = 0;
      spotLights.forEach((s) => { s.intensity = 0; s.userData.halo.intensity = 0; });
      downLights.forEach((d) => { d.intensity = 0; });
      pointLights.forEach((p) => { p.intensity = 0; });
      // one baked image per state: day / night, room lights on / off
      const key = bakeKey(m);
      const st = baked.meta[key], tex = baked.tex[key];
      const gain = bakeGainOf(key); // room.bakeGain: photo-matched brightness
      const k = st.scale * Math.PI * gain;
      for (const mat of baked.mats) { mat.lightMap = tex; mat.lightMapIntensity = k; }
      for (const mat of baked.fill) { mat.lightMap = flatLM; mat.lightMapIntensity = (st.fill ?? 0.6) * gain * Math.PI; }
      scene.environmentIntensity = m >= 0.5 ? 0.03 : 0.25;
      const ad = ambRGB(LOOK.realistaAmbient), an = ambRGB(LOOK.realistaAmbientNight);
      bakeAmb.value.setRGB(...[0, 1, 2].map((i) => (ad[i] + (an[i] - ad[i]) * m) * Math.PI));
      applyProbes(key);
      for (const e of probe.list) e.acubeAmb.value.set(bakeAmb.value.r, bakeAmb.value.g, bakeAmb.value.b).multiplyScalar(e.ao);
      renderer.toneMappingExposure = baked.meta.exposure ?? 1;
    }
    // The baked mode used to be forced onto the AgX curve it was first balanced for. Measured in Doble Superior
    // (13 Nov 2026): AgX washes the warm surfaces out (maple dE 4 in the live mode, 21 baked). A room may keep the
    // neutral curve in the baked mode too: look.realistaTone: 'neutral', with look.realistaExposure to balance it.
    if (LOOK.tone === 'neutral') renderer.toneMapping = bakeActive() && LOOK.realistaTone !== 'neutral' ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    if (bakeActive() && LOOK.realistaExposure) renderer.toneMappingExposure = LOOK.realistaExposure;
    // metals (taps, rails, handles) are only their reflections: one rule in both modes, following the night mix and
    // the room lights. The level is what reaches the screen (divided by the exposure in use), so a tap reads the same
    // in the live and the baked mode, whose exposures differ.
    const metalK = (METAL_ENV.day + ((state.lightsOn ? METAL_ENV.night : METAL_ENV.dark) - METAL_ENV.day) * m) / Math.max(0.3, renderer.toneMappingExposure);
    for (const mm of metalMats) mm.envMapIntensity = metalK;
    photoAtlas.setMix(1 - m); // photo-atlas
    baseExposure = renderer.toneMappingExposure;   // drawFrame scales it for the dollhouse
  }
  function toggleNight() {
    hideViewPhoto();
    state.night = !state.night;
    const from = nightMix, to = state.night ? 1 : 0;
    animate(0.9, (e) => { applyLight(from + (to - from) * e); if (state.photos) window.__photoProjector?.setMix(photoMixNow(from + (to - from) * e)); });
    renderToggles();
  }
  function toggleBackdrop() {
    const opts = room.backdrop.options;
    state.backdrop = opts[(opts.indexOf(state.backdrop) + 1) % opts.length];
    invalidate();
    bdDayMat.map = bdTex(state.backdrop, false);
    bdNightMat.map = bdTex(state.backdrop, true);
    groundMat.map = bdTex(state.backdrop, false, true);
    groundNightMat.map = bdTex(state.backdrop, true, true);
    showPicture();
    renderToggles(); refreshCard(); renderPictureCaption();
  }
  function toggleLights() {
    // the page button and the switch by the entrance: everything off when anything is on, else everything on
    setAllCircuits(!state.lightsOn);
    applyLight(nightMix);
    renderToggles(); refreshCard();
  }
  function toggleWardrobe() {
    state.wardrobeOpen = !state.wardrobeOpen;
    for (const d of cabinetDoors) {
      const a0 = d.rotation.y, a1 = state.wardrobeOpen ? d.userData.open : 0;
      animate(0.8, (e) => { d.rotation.y = a0 + (a1 - a0) * e; }, true);
    }
    refreshCard();
  }
  function toggleSlide(o) {
    if (!o?.userData.slide) return;
    const S = o.userData.slide;
    S.shut = !S.shut;
    const p0 = o.position.clone(), p1 = S.shut ? S.b : S.a;
    animate(0.9, (e) => { o.position.lerpVectors(p0, p1, e); }, true);
  }
  function toggleTv() {
    state.tvOn = !state.tvOn;
    const from = M.screen.emissiveIntensity, to = state.tvOn ? 1.1 : 0;
    animate(0.4, (e) => { M.screen.emissiveIntensity = from + (to - from) * e; });
    refreshCard();
  }

  // ---------- culling for the dollhouse ----------
  const C = new V3(room.size.w / 2, 0, room.size.d / 2);
  const dir = new V3();
  function updateVisibility() {
    const p = camera.position;
    const outside = p.y > room.size.h + 0.1 || Math.hypot(p.x - C.x, p.z - C.z) > Math.max(room.size.w, room.size.d) / 2 + 3;
    dir.set(p.x - C.x, 0, p.z - C.z).normalize();
    let flip = false;
    for (const w of Object.values(walls)) if (w.out) {
      const v = !(outside && dir.dot(w.out) > 0.2);
      if (w.group.visible !== v) { w.group.visible = v; flip = true; }
    }
    if (ceiling.visible !== p.y < room.size.h) { ceiling.visible = p.y < room.size.h; flip = true; }
    // Wall visibility changes what casts. Per-light autoUpdate is off, so the
    // map flag alone does not rebuild those shadow maps.
    if (flip) touchShadows();
    const showBackdrop = hasBackdrop && !outside;
    bdDay.visible = bdNight.visible = ground.visible = groundNight.visible = showBackdrop && !pics && showOutside;
    if (picture) picture.visible = showBackdrop && showOutside;
    // Realista draws into a buffer that cannot keep the page gradient, so the
    // dollhouse gets the same warm paper colour the page uses behind the canvas.
    scene.background = showBackdrop ? skyColor : (state.realista ? pageBg : null);
  }

  // ---------- picture arrows + caption (follow the floating picture on screen) ----------
  const picNav = $('#picNav');
  function updatePictureNav() {
    if (!picture || !picNav) return;
    // a fixed bar (‹ name ›) while out on the terrace; inside, the "Vistas"
    // button switches views
    const onTerrace = (camera.position.x - bd.center[0]) * picOut.x + (camera.position.z - bd.center[1]) * picOut.z > 0;
    const ok = picture.visible && (state.mode === 'inside' || state.mode === 'transition') && !state.real && onTerrace;
    if (ok === !picNav.hidden) return;
    picNav.hidden = !ok;
  }
  function stepPicture(d) {
    const opts = room.backdrop.options;
    state.backdrop = opts[(opts.indexOf(state.backdrop) + d + opts.length) % opts.length];
    showPicture(false, d < 0 ? -1 : 1); renderToggles(); refreshCard(); renderPictureCaption();
  }
  function renderPictureCaption() {
    if (!pics || !picNav) return;
    const def = pics.find((p) => p.id === state.backdrop) || pics[0];
    picNav.querySelector('.cap .name').textContent = UI[state.lang].backdrop[def.id] || def.id;
    picNav.querySelector('.cap .credit').textContent = def.credit?.[state.lang] || def.credit?.es || '';
    picNav.querySelector('.cap .dots').innerHTML = pics.map((p) => `<i${p === def ? ' class="on"' : ''}></i>`).join('');
  }
  if (picNav) {
    picNav.querySelector('.prev').addEventListener('click', () => stepPicture(-1));
    picNav.querySelector('.next').addEventListener('click', () => stepPicture(1));
  }

  // ---------- hotspots ----------
  const hsLayer = $('#hotspots');
  const hotspots = room.hotspots.map((h) => {
    const b = document.createElement('button');
    b.className = 'hs';
    b.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="lbl"></span>';
    b.addEventListener('click', (e) => { e.stopPropagation(); openHotspot(h); });
    hsLayer.appendChild(b);
    return { ...h, el: b, p: new V3(...h.pos), occluded: false };
  });
  let frame = 0;
  const proj = new V3();
  function updateHotspots(forceOcclusion = false) {
    const w = el.clientWidth, h = el.clientHeight;
    const checkOcclusion = forceOcclusion || frame % 6 === 0;
    for (const hs of hotspots) {
      proj.copy(hs.p).project(camera);
      const on = proj.z < 1 && Math.abs(proj.x) < 1.02 && Math.abs(proj.y) < 1.02;
      if (checkOcclusion && on) {
        const d = camera.position.distanceTo(hs.p);
        raycaster.set(camera.position, hs.p.clone().sub(camera.position).normalize());
        raycaster.far = d - 0.12;
        hs.occluded = raycaster.intersectObjects(occluders, false).some((x) => isShown(x.object));
      }
      const show = on && !hs.occluded && state.mode !== 'transition';
      hs.el.classList.toggle('off', !show);
      hs.el.classList.toggle('active', state.card === hs.id);
      if (on) hs.el.style.transform = `translate(${((proj.x + 1) / 2) * w}px, ${((1 - proj.y) / 2) * h}px)`;
    }
  }

  // ---------- card ----------
  const card = $('#card');
  function openCard(id, title, body, action) {
    state.card = id;
    card.querySelector('h2').textContent = title;
    const bodyEl = card.querySelector('.body');
    bodyEl.replaceChildren();
    if (Array.isArray(body)) {
      const ul = document.createElement('ul');
      ul.className = 'amen';
      for (const t of body) {
        const li = document.createElement('li');
        if (typeof t === 'string') li.textContent = t;
        else {
          // amenity with icon; tapping it shows that spot in the room
          ul.classList.add('icons');
          const el = document.createElement(t.hotspot ? 'button' : 'span');
          el.className = 'am';
          el.innerHTML = AMENITY_ICONS[t.icon] || '';
          const s = document.createElement('span'); s.textContent = t.label;
          el.appendChild(s);
          if (t.hotspot) el.addEventListener('click', () => { const h = room.hotspots.find((x) => x.id === t.hotspot); if (h) openHotspot(h); });
          li.appendChild(el);
        }
        ul.appendChild(li);
      }
      bodyEl.appendChild(ul);
    } else { const p = document.createElement('p'); p.textContent = body; bodyEl.appendChild(p); }
    const btn = card.querySelector('.act');
    btn.hidden = !action;
    if (action) { btn.textContent = action.label; btn.onclick = action.run; }
    card.hidden = false;
    requestAnimationFrame(() => card.classList.add('open'));
    invalidate();
  }
  function closeCard() {
    state.card = null;
    card.classList.remove('open');
    card.hidden = true;
    invalidate();
  }
  function hotspotAction(h) {
    const ui = UI[state.lang];
    if (h.action === 'beds') return { label: state.beds === 'together' ? ui.bedsSplit : ui.bedsJoin, run: toggleBeds };
    if (h.action === 'tv') return { label: state.tvOn ? ui.tvOff : ui.tvOn, run: toggleTv };
    if (h.action === 'lights') return { label: state.lightsOn ? ui.lightsOff : ui.lightsOn, run: toggleLights };
    if (h.action === 'wardrobe' && cabinetDoors.length) return { label: state.wardrobeOpen ? ui.closeWardrobe : ui.openWardrobe, run: toggleWardrobe };
    if (h.action === 'view') {
      const opts = room.backdrop.options;
      if (!hasBackdrop || !showOutside || opts.length < 2) return null;
      const next = opts[(opts.indexOf(state.backdrop) + 1) % opts.length];
      return { label: `${ui.view}: ${ui.backdrop[next]}`, run: toggleBackdrop };
    }
    return null;
  }
  function openHotspot(h) {
    const [title, text] = room.text[state.lang].hotspots[h.id];
    openCard(h.id, title, text, hotspotAction(h));
    const v = room.views[h.view];
    if (v && (state.mode !== 'inside' || camera.position.distanceTo(new V3(...v.pos)) > 1.0)) goView(h.view);
  }
  function refreshCard() {
    if (!state.card) return;
    if (state.card === '_amen') return openAmenities();
    const h = room.hotspots.find((x) => x.id === state.card);
    if (h) { const [title, text] = room.text[state.lang].hotspots[h.id]; openCard(h.id, title, text, hotspotAction(h)); }
  }
  function openAmenities() {
    const ui = UI[state.lang];
    const custom = room.text[state.lang].amenities;
    if (custom) return openCard('_amen', ui.amenities, custom, null);
    const links = { ...AMENITY_LINKS, ...(room.amenityLinks || {}) };
    const has = (id) => room.hotspots.some((h) => h.id === id);
    openCard('_amen', ui.amenities, AMENITY_IDS.map((id, i) => ({
      icon: id, label: ui.amenityList[i], hotspot: has(links[id]) ? links[id] : null,
    })), null);
  }
  card.querySelector('.close').addEventListener('click', closeCard);

  // ---------- real photos ----------
  const photoLayer = $('#photo'), photoImg = $('#photoImg'), photoBg = $('#photoBg');
  const pFrame = $('#pframe'), pGrid = $('#pgrid'), pMsg = $('#pmsg');
  const photos = room.photos || {};
  const photoUrl = (f) => (room.photoDir || '') + f;
  const photoList = () => photos[state.view] || [];
  const isOverview = () => !state.view || room.views[state.view]?.mode === 'dollhouse';
  /** mode: '3d' | 'real' (hotel photos) */
  function setMode(mode) {
    hideViewPhoto();
    state.real = mode === 'real';
    document.body.classList.toggle('real', state.real);
    document.querySelectorAll('#modeSw button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    photoLayer.hidden = !state.real;
    invalidate();
    if (state.real) { closeCard(); hideHint(); renderPhoto(); }
    renderRoomMenu();
  }
  const setReal = (on) => setMode(on ? 'real' : '3d');
  function stepPhoto(d) {
    const n = photoList().length;
    if (n < 2 || isOverview()) return;
    state.photoIdx = (state.photoIdx + d + n) % n;
    renderPhoto();
  }
  function renderPhoto() {
    if (!state.real) return;
    const ui = UI[state.lang], names = room.text[state.lang].views;
    pFrame.hidden = pGrid.hidden = pMsg.hidden = true;
    photoLayer.classList.toggle('single', false);
    if (isOverview()) {
      photoBg.style.backgroundImage = '';
      pGrid.replaceChildren();
      const h = document.createElement('h3'); h.textContent = ui.gallery; pGrid.appendChild(h);
      const wrap = document.createElement('div'); wrap.className = 'thumbs';
      for (const id of room.viewOrder) (photos[id] || []).forEach((f, i) => {
        const b = document.createElement('button');
        const img = document.createElement('img'); img.src = photoUrl(f); img.alt = names[id]; img.loading = 'lazy';
        const s = document.createElement('span'); s.textContent = names[id];
        b.append(img, s);
        b.addEventListener('click', () => { goView(id, { instant: true }); state.photoIdx = i; renderPhoto(); });
        wrap.appendChild(b);
      });
      pGrid.appendChild(wrap);
      pGrid.hidden = false;
      return;
    }
    const list = photoList();
    if (!list.length) {
      photoBg.style.backgroundImage = '';
      pMsg.querySelector('p').textContent = ui.noPhoto;
      const b = pMsg.querySelector('button'); b.textContent = ui.see3d; b.onclick = () => setReal(false);
      pMsg.hidden = false;
      return;
    }
    state.photoIdx = clamp(state.photoIdx, 0, list.length - 1);
    const url = photoUrl(list[state.photoIdx]);
    if (photoImg.getAttribute('src') !== url) { photoImg.classList.remove('in'); photoImg.onload = () => photoImg.classList.add('in'); photoImg.src = url; }
    photoImg.alt = `${room.text[state.lang].name} · ${names[state.view]}`;
    photoBg.style.backgroundImage = `url("${url}")`;
    $('#pcap').textContent = `${names[state.view]} · ${ui.credit}`;
    $('#pcount').textContent = list.length > 1 ? `${state.photoIdx + 1} / ${list.length}` : '';
    photoLayer.classList.toggle('single', list.length < 2);
    $('#photo .prev').setAttribute('aria-label', ui.prev);
    $('#photo .next').setAttribute('aria-label', ui.next);
    pFrame.hidden = false;
  }
  $('#photo .prev').addEventListener('click', () => stepPhoto(-1));
  $('#photo .next').addEventListener('click', () => stepPhoto(1));
  let swipeX = null;
  pFrame.addEventListener('pointerdown', (e) => { swipeX = e.clientX; });
  pFrame.addEventListener('pointerup', (e) => { if (swipeX !== null && Math.abs(e.clientX - swipeX) > 40) stepPhoto(e.clientX < swipeX ? 1 : -1); swipeX = null; });
  document.querySelectorAll('#modeSw button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // ---------- chrome: chips, toggles, language ----------
  const chips = $('#views');
  function renderChips() {
    const names = room.text[state.lang].views;
    chips.replaceChildren(...room.viewOrder.map((id) => {
      const b = document.createElement('button');
      b.className = 'chip' + (state.view === id ? ' on' : '');
      b.textContent = names[id];
      b.setAttribute('aria-pressed', state.view === id);
      b.addEventListener('click', () => { goView(id); });
      return b;
    }));
  }
  function renderToggles() {
    const ui = UI[state.lang];
    $('#tBeds span').textContent = state.beds === 'together' ? ui.bedsSplit : ui.bedsJoin;
    $('#tNight span').textContent = state.night ? ui.day : ui.night;
    $('#tReal span').textContent = state.realista ? ui.standardLook : ui.realista;
    const tp = $('#tPhotos');
    if (tp) { tp.hidden = !Object.keys(room.photos || {}).length; tp.querySelector('span').textContent = state.viewPhotos ? ui.photosOff : ui.photosOn; tp.classList.toggle('on', !!state.viewPhotos); }
    const vt = $('#viewPhotoTag'); if (vt) vt.textContent = ui.photoHint;
    $('#tReal').classList.toggle('on', state.realista);
    $('#tLights span').textContent = state.lightsOn ? ui.lightsOff : ui.lightsOn;
    $('#tLights').classList.toggle('on', !state.lightsOn);
    $('#tLights').hidden = !(spotLights.length + downLights.length + pointLights.length);
    $('#tNight').classList.toggle('on', state.night);
    $('#tView span').textContent = `${ui.view}: ${ui.backdrop[state.backdrop]}`;
    $('#tAmen span').textContent = ui.amenities;
    $('#tBeds').hidden = !room.beds?.ids?.length;
    $('#tView').hidden = !(hasBackdrop && showOutside && room.backdrop.options.length > 1);
    $('#tAmen').hidden = (room.text[state.lang].amenities || ui.amenityList).length === 0;
  }
  $('#tBeds').addEventListener('click', toggleBeds);
  $('#tNight').addEventListener('click', toggleNight);
  $('#tPhotos')?.addEventListener('click', () => { state.viewPhotos = !state.viewPhotos; if (state.viewPhotos && state.view) showViewPhoto(state.view); else hideViewPhoto(); renderToggles(); });
  // offer the switch once we know the room has measured cameras; ?photos=1 turns it on at load
  // Projecting the photos onto the model: only on request (?photos=1) and for the tools. A visitor gets the real
  // photo itself at each viewpoint (showViewPhoto) and the clean model everywhere else.
  getPhotoCams().then((l) => { renderToggles(); if (l.length && params.get('photos') === '1') setPhotos(true); });
  function setRealista(on) {
    state.realista = !!on;
    if (state.realista) {
      ensureFx();
      // baked light (bounce, soft shadows) when a matching bake exists;
      // otherwise the post stack alone still lifts the live render
      // the baked pictures hold all-on or all-off: a room left half lit goes to the one it is closest to (any light on: on)
      loadBake().then(() => { applyBakeState(); if (bakeActive()) setAllCircuits(state.lightsOn); applyLight(nightMix); invalidate(); });
    } else {
      applyBakeState();
      applyLight(nightMix);
    }
    invalidate();
    renderToggles();
  }
  $('#tReal').addEventListener('click', () => setRealista(!state.realista));
  $('#tLights').addEventListener('click', toggleLights);
  $('#tView').addEventListener('click', () => {
    toggleBackdrop();
    const tv = room.backdropView || 'terrace';
    if (state.view !== tv && room.views[tv]) goView(tv);
  });
  $('#tAmen').addEventListener('click', () => (state.card === '_amen' ? closeCard() : openAmenities()));

  function setLang(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    const ui = UI[lang], t = room.text[lang];
    $('#roomName').textContent = t.name;
    $('#roomFacts').textContent = t.facts;
    $('#book .t').textContent = t.book || ui.book;
    $('#book .s').textContent = t.bookSub || ui.bookSub;
    renderRoomMenu();
    $('#note').textContent = ui.note;
    card.querySelector('.close').setAttribute('aria-label', ui.close);
    document.querySelectorAll('#langs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    hotspots.forEach((h) => { h.el.querySelector('.lbl').textContent = t.hotspots[h.id][0]; h.el.setAttribute('aria-label', t.hotspots[h.id][0]); });
    document.querySelectorAll('#modeSw button').forEach((b) => { b.textContent = b.dataset.mode === 'real' ? ui.real : ui.model; });
    renderChips(); renderToggles(); refreshCard(); updateHint(); refreshTv(); renderPhoto(); renderPictureCaption();
  }
  document.querySelectorAll('#langs button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('#book').href = room.booking;

  // ---------- room picker ----------
  const roomBtn = $('#roomBtn'), roomMenu = $('#roomMenu');
  function renderRoomMenu() {
    roomMenu.replaceChildren(...ROOMS.filter((r) => r.ready).map((r) => {
      const a = document.createElement('a');
      const q = new URLSearchParams({ room: r.id, lang: state.lang });
      if (state.real) q.set('mode', 'real');
      a.href = `?${q}`;
      a.textContent = r.name[state.lang];
      if (r.id === roomId) a.setAttribute('aria-current', 'true');
      return a;
    }));
    roomBtn.hidden = ROOMS.filter((r) => r.ready).length < 2;
  }
  roomBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = roomMenu.hidden;
    roomMenu.hidden = !open;
    roomBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', () => { roomMenu.hidden = true; roomBtn.setAttribute('aria-expanded', 'false'); });
  // inside the hotel site (?host=site, index.html): another room is opened by the site, which swaps this frame's
  // address without a history entry; the link here would add one (one dead Back step after a switch)
  if (window.__hostTell) roomMenu.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    const id = new URL(a.href, location.href).searchParams.get('room');
    if (!id || id === roomId) { e.preventDefault(); return; }
    e.preventDefault();
    window.__hostTell({ type: 'open-room', id });
  });

  // ---------- hint ----------
  const hint = $('#hint');
  let hintDismissed = false;
  function updateHint() {
    updateStick();
    if (hintDismissed) return;
    const ui = UI[state.lang];
    const doll = state.mode === 'dollhouse' || (state.mode === 'transition' && state.view === 'overview');
    hint.textContent = doll ? ui.hintDoll : (coarse ? ui.hintInside : ui.hintWalk);
  }
  function hideHint() { hintDismissed = true; hint.classList.add('gone'); }
  setTimeout(hideHint, 9000);

  // ---------- real mirrors ----------
  // A mirror re-renders the room from the mirrored camera, so it only does so
  // when you're close to it and in front of it; otherwise the plain mirror
  // behind it (environment reflection) shows.
  const mirrors = [];
  // the live plane never casts: the mirror box right behind it does, and its
  // visibility then flips without touching the shadow maps
  root.traverse((o) => { if (o.userData.mirror) { mirrors.push(o); o.castShadow = false; o.receiveShadow = false; } });
  // Each mirror's reflection pass (the builder's, scissored to the mirror) is wrapped here:
  //  - settle mode (phones, and the step-down on slow machines): while the camera moves, a mirror that already has
  //    a picture from this approach keeps it and no second render of the room is made; one frame after the motion
  //    ends redraws it (mirrorStale);
  //  - during one mirror's pass the other mirrors show their plain glass: their own pass cannot run inside it (the
  //    builder skips nested passes), so they would show an empty or an old picture there.
  //  - the mirrored camera looks only through the mirror: its view is narrowed to the part of the picture the mirror
  //    covers (the reflection texture is re-mapped to match). The builder's scissor already limited the pixels; this
  //    also limits what is drawn, since everything outside that narrow view is culled. A small or distant mirror
  //    then costs a handful of draw calls instead of a second render of the whole room, and its texture holds only
  //    the mirror's own part of the view (sharper at the same size).
  let mirrorMoving = false, mirrorStale = false;
  const _mv = new THREE.Vector4(), _sub = new THREE.Matrix4(), _uvSub = new THREE.Matrix4();
  function narrowMirror(r, c) {
    const g = r.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox, tm = r.material.uniforms.textureMatrix.value;
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      _mv.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z, 1).applyMatrix4(tm);
      if (_mv.w <= 1e-6) return false;   // a corner behind the eye: the whole view, as before
      u0 = Math.min(u0, _mv.x / _mv.w); u1 = Math.max(u1, _mv.x / _mv.w);
      v0 = Math.min(v0, _mv.y / _mv.w); v1 = Math.max(v1, _mv.y / _mv.w);
    }
    // a small margin for the texture filter; nothing outside the mirrored view itself
    const mu = (u1 - u0) * 0.02 + 0.002, mv = (v1 - v0) * 0.02 + 0.002;
    u0 = Math.max(0, u0 - mu); v0 = Math.max(0, v0 - mv); u1 = Math.min(1, u1 + mu); v1 = Math.min(1, v1 + mv);
    const du = u1 - u0, dv = v1 - v0;
    if (du < 0.01 || dv < 0.01 || du * dv > 0.81) return false;   // off the view, or most of it anyway
    // clip space: x' = (x - (2u0 - 1 + du) w) / du, same for y
    _sub.set(1 / du, 0, 0, -(2 * u0 - 1 + du) / du, 0, 1 / dv, 0, -(2 * v0 - 1 + dv) / dv, 0, 0, 1, 0, 0, 0, 0, 1);
    c.projectionMatrix.premultiply(_sub);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    // texture space: u' = (u - u0) / du
    _uvSub.set(1 / du, 0, 0, -u0 / du, 0, 1 / dv, 0, -v0 / dv, 0, 0, 1, 0, 0, 0, 0, 1);
    tm.premultiply(_uvSub);
    return true;
  }
  for (const r of mirrors) {
    const reflect = r.onBeforeRender;
    r.userData.fresh = false;
    r.onBeforeRender = function (rend, sc, cam, ...rest) {
      if (sc.overrideMaterial) return;
      // 20 Nov 2026 (owner: "it's not a reflection, it's just pictures that change in different positions"): in settle
      // mode a mirror kept ONE picture for as long as the camera moved, so walking past it showed a still image that
      // jumped to another when you stopped. It now redraws every second moving frame (every third on phones): the
      // reflection follows the camera, at half or a third of the cost of redrawing it every frame.
      if (quality.mirrorSettle && mirrorMoving && r.userData.fresh && (r.userData.held = (r.userData.held || 0) + 1) < (coarse ? 3 : 2)) { mirrorStale = true; return; }
      r.userData.held = 0;
      const others = mirrors.filter((o) => o !== r && o.visible);
      for (const o of others) o.visible = false;
      const render = rend.render;
      // the Reflector's own render call (reached through the builder's scissor wrapper): narrow its camera first
      rend.render = function (s, c) {
        rend.render = render;
        if (narrowMirror(r, c)) {
          const rt = r.getRenderTarget();
          rt.scissorTest = false; rt.scissor.set(0, 0, rt.width, rt.height);
          rend.setRenderTarget(rt);
        }
        return render.call(rend, s, c);
      };
      try { reflect.call(this, rend, sc, cam, ...rest); } finally { rend.render = render; for (const o of others) o.visible = true; }
      r.userData.fresh = true;
      r.userData.reflectionFrames = (r.userData.reflectionFrames || 0) + 1;
    };
  }
  const mPos = new V3(), mNorm = new V3();
  function updateMirrors() {
    for (const m of mirrors) {
      m.getWorldPosition(mPos);
      mNorm.set(0, 0, 1).transformDirection(m.matrixWorld);
      const toCam = camera.position.clone().sub(mPos);
      m.visible = quality.mirrors && state.mode !== 'dollhouse' && toCam.dot(mNorm) > 0.01 && isShown(m.parent);
      if (!m.visible) m.userData.fresh = false;   // shown again later: a new picture first
    }
  }

  // ---------- resize / loop ----------
  let fx = null;
  function ensureFx() {
    if (!fx) {
      // not loaded yet: this frame goes out plain, and the stack's arrival asks for the next one
      if (!realistaMod) { loadRealista().then(() => invalidate(), (e) => console.warn('[realista]', e)); return null; }
      fx = realistaMod.createRealista(renderer, scene, camera, { coarse, gtao: false });
      // The finite GTAO sampling pattern is visible on narrow faces and corners,
      // even after its spatial blur. Keep baked AO; use direct lighting when it
      // is unavailable. This also keeps moving and resting frames consistent.
      fx.gtao.enabled = false;
      fx.setSize(stage.clientWidth, stage.clientHeight);
    }
    return fx;
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = photoLens ? photoLens.fullW / photoLens.fullH : w / h;
    camera.updateProjectionMatrix();
    if (fx) fx.setSize(w, h);
    fitPictures();
    invalidate();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // textures stay sharp on floors and walls seen at a glancing angle
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const sharpen = () => scene.traverse((o) => {
    if (!o.material) return;
    for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'bumpMap', 'emissiveMap']) {
      const t = m[k];
      if (t && t.isTexture && t.channel === 0 && t.anisotropy !== maxAniso) { t.anisotropy = maxAniso; if (t.image && (t.image.width || t.image.data)) t.needsUpdate = true; }
    }
  });
  sharpen();

  applyLight(0);
  showPicture(true);
  setLang(state.lang);

  // intro: start high and far, glide into the requested view
  const startView = room.views[params.get('view')] ? params.get('view') : 'overview';
  const ov = room.views.overview;
  camera.position.set(...ov.pos).multiplyScalar(1.9);
  camera.lookAt(...ov.target);
  goView(startView, { instant: startView !== 'overview' });
  if (params.get('mode') === 'real') setMode('real');
  const hdrEnv = await hdrPromise;
  if (hdrEnv) scene.environment = hdrEnv;
  // Metals keep the studio surroundings. Against the open sky every tap, rail and handle mirrored one flat pale
  // blue and read as grey plastic; with bright panels and dark gaps to mirror they read as chrome.
  scanMetals();
  applyLight(nightMix);
  // Phones: varnish and cloth sheen are two extra lighting passes per pixel on a surface: dropped there.
  if (coarse) root.traverse((o) => {
    if (!o.isMesh) return;
    for (const mm of Array.isArray(o.material) ? o.material : [o.material]) {
      if (mm && mm.isMeshPhysicalMaterial && (mm.clearcoat > 0 || mm.sheen > 0)) { mm.clearcoat = 0; mm.sheen = 0; mm.needsUpdate = true; }
    }
  });
  // ?hud=1: a small readout (frames per second while moving, draw calls, resolution, quality step) to read off a phone
  if (params.get('hud') === '1') {
    const hud = document.createElement('div');
    hud.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top) + 70px);z-index:50;padding:6px 9px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;font:12px/1.35 monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(hud);
    setInterval(() => { const p = perf(); hud.textContent = `${p.fps} fps  ${p.cpuMs} ms\ncalls ${p.calls ?? '-'}  tris ${p.tris != null ? Math.round(p.tris / 1000) + 'k' : '-'}\npr ${p.pixelRatio}  ${p.size.join('x')}\nq${p.quality.level} mir ${+p.quality.mirrors} sh ${+p.quality.spotShadows}${+p.quality.ceilingShadows}\n${(p.gl || '').slice(0, 26)}`; }, 500);
  }
  pmrem.dispose();

  // ---------- perf counters (?stats=1 overlay, window.__viewer.perf()) ----------
  // renderer.info is reset per frame (not per render call) so a composer or a
  // mirror's extra scene renders are counted in the frame that caused them.
  renderer.info.autoReset = false;
  let shadowPasses = 0;
  {
    const sm = renderer.shadowMap, smRender = sm.render;
    sm.render = function (lights, sc, cam) {
      if (sm.enabled && (sm.autoUpdate || sm.needsUpdate)) for (const l of lights) {
        if (l.castShadow && l.shadow && (l.shadow.autoUpdate || l.shadow.needsUpdate)) shadowPasses += l.isPointLight ? 6 : 1;
      }
      return smRender.call(this, lights, sc, cam);
    };
  }
  const glInfo = (() => {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const v = String(ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR));
    return { renderer: r, vendor: v, software: /llvmpipe|swiftshader|software|softpipe|basic render/i.test(r) };
  })();
  const perfLog = { frames: [], last: null, drawn: 0 };   // frames: [t, cpuMs] of drawn frames
  function lightCounts() {
    let lights = 0, shadowed = 0;
    scene.traverse((o) => { if (o.isLight && !o.isAmbientLight && isShown(o)) { lights++; if (o.castShadow && renderer.shadowMap.enabled) shadowed++; } });
    return { lights, shadowed };
  }
  function perf() {
    const now = performance.now();
    const recent = perfLog.frames.filter(([t]) => now - t < 1000);
    const avg = recent.length ? recent.reduce((s, [, ms]) => s + ms, 0) / recent.length : 0;
    return {
      fps: recent.length, cpuMs: +avg.toFixed(2),
      ...(perfLog.last || {}), ...lightCounts(),
      pixelRatio: renderer.getPixelRatio(), size: [el.width, el.height], quality: { ...quality },
      gl: glInfo.renderer, glVendor: glInfo.vendor, software: glInfo.software, framesDrawn: perfLog.drawn, moving: perfLog.moving,
    };
  }
  // sample(n, moving): n frames finished on the GPU (readPixels). moving uses the
  // reduced pixel ratio and skips the still-only occlusion pass. bench() is that
  // moving measurement.
  function sample(n = 6, moving = false) {
    const gl = renderer.getContext(), px = new Uint8Array(4), ms = [];
    for (let i = 0; i < n; i++) {
      if (moving && state.mode === 'inside') look.yaw += (i % 2 ? -1 : 1) * 2e-4;
      const t0 = performance.now();
      drawFrame(moving ? 1 / 60 : 0, true, moving);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      ms.push(performance.now() - t0);
    }
    ms.sort((a, b) => a - b);
    return { median: +ms[n >> 1].toFixed(2), min: +ms[0].toFixed(2), pixelRatio: renderer.getPixelRatio(), moving, ...perfLog.last };
  }
  function bench(n = 20) { return sample(n, true); }
  if (params.get('stats') === '1') {
    const box = document.createElement('div');
    box.id = 'stats';
    box.style.cssText = 'position:fixed;left:8px;top:112px;z-index:50;font:11px/1.35 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre;max-width:calc(100vw - 16px);overflow:hidden';
    document.body.appendChild(box);
    setInterval(() => {
      const p = perf();
      box.textContent = `${p.fps} fps${p.fps ? '' : ' (idle: nothing to draw)'}  ${p.cpuMs} ms cpu/frame  (${p.framesDrawn} drawn)\n`
        + `last frame: calls ${p.calls ?? '-'}  tris ${p.tris ?? '-'}  shadow maps ${p.shadowPasses ?? '-'}\n`
        + `lights ${p.lights}  shadowed ${p.shadowed}  px ratio ${p.pixelRatio}  ${p.size.join('x')}\n`
        + `quality ${p.quality.mode} step ${p.quality.level}: mirrors ${+p.quality.mirrors} ao ${+p.quality.gtao} ceil-shadows ${+p.quality.ceilingShadows} spot-shadows ${+p.quality.spotShadows}\n`
        + `GPU: ${p.gl}` + (p.software ? '\n!! SOFTWARE RENDERING: the browser is not using the graphics card' : '');
      box.style.background = p.software ? 'rgba(150,20,20,.85)' : 'rgba(0,0,0,.72)';
    }, 500);
  }

  let first = true;
  // adaptive quality: the raw interval between two consecutive drawn frames
  // (GPU-bound rAF), averaged over about a second of movement
  let lastTick = 0, drewLast = false;
  const slow = { sum: 0, ms: [], until: 0 };
  // automated browsers (screenshot tests) keep the full picture
  const adaptive = quality.mode === 'auto' && (!navigator.webdriver || params.get('adapt') === '1');
  let reducedPr = false;
  function motionRatio() {
    const rest = quality.pr;
    const lower = Math.min(rest, coarse ? 0.75 : 1);
    const base = lower < rest - 1e-3 ? lower : Math.max(0.5, Math.round(rest * 0.75 * 100) / 100);
    // the adaptive step-down's own cut (quality.motionPr, null until a step sets it)
    return quality.motionPr != null ? Math.min(base, quality.motionPr) : base;
  }
  function applyPixelRatio(moving) {
    if (LEGACY) return;
    const next = moving ? motionRatio() : quality.pr;
    reducedPr = next < quality.pr - 1e-3;
    if (Math.abs(renderer.getPixelRatio() - next) < 1e-3) return;
    renderer.setPixelRatio(next);
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    if (fx) fx.setSize(w, h);
  }
  // Slow moving frames (judged in onFrame) step down in this order (perf, 17 Nov 2026):
  //  1. the moving pixel ratio, to 0.6 (phones 0.5): what was slow was motion, and only motion pays for it;
  //  2. mirrors redraw their reflection on every second moving frame only (any device; phones start at every third);
  //  3. the ceiling lights' shadows, 4. the reading spots' shadows (both also change the still picture);
  //  5. last, the resting pixel ratio, to its floor (one slow frame each time the view settles).
  // Was: the resting ratio first (1.5 -> 1.25 -> 1 on a laptop). That cost the still picture its sharpness and
  // did nothing for motion, which already drew at 1: two seconds of choppy motion before anything that helped.
  // The old third step (the screen-space occlusion fallback) was removed with that pass on 13 Nov; it was a step
  // that changed nothing.
  function stepDown() {
    const was = JSON.stringify(quality);
    const motionFloor = Math.min(quality.prFloor, coarse ? 0.5 : 0.6), mr = motionRatio();
    if (mr > motionFloor + 1e-3) {
      quality.motionPr = Math.max(motionFloor, Math.round((mr - 0.25) * 100) / 100);
    } else if (!quality.mirrorSettle && mirrors.length) quality.mirrorSettle = true;
    else if (quality.ceilingShadows && [...downLights, ...pointLights].some((L) => L.castShadow)) {
      quality.ceilingShadows = false;
      [...downLights, ...pointLights].forEach((L) => { L.castShadow = false; });
      shadowsDirty();
    } else if (quality.spotShadows && spotLights.some((L) => L.castShadow)) {
      quality.spotShadows = false;
      spotLights.forEach((L) => { L.castShadow = false; });
      shadowsDirty();
    } else if (quality.pr > quality.prFloor + 1e-3) {
      quality.pr = Math.max(quality.prFloor, Math.round((quality.pr - 0.25) * 100) / 100);
      renderer.setPixelRatio(quality.pr);
      resize();
    } else return false;
    quality.level++;
    console.info('[quality] slow frames: stepped down', was, '->', JSON.stringify(quality));
    invalidate();
    return true;
  }
  // Idle schedules nothing. A camera moved from outside still gets a frame
  // when the caller invalidates (lookFrom / goView do).
  const lastCam = { p: new V3(NaN), q: new THREE.Quaternion(), fov: 0, aspect: 0 };
  const camChanged = () => !lastCam.p.equals(camera.position) || !lastCam.q.equals(camera.quaternion) || lastCam.fov !== camera.fov || lastCam.aspect !== camera.aspect;
  let settled = false;
  function drawFrame(dt, force = false, asMoving = null) {
    if (state.real && !first && !tween && !force) return false; // the photo covers the canvas
    // orbit.update() can keep answering "moved" for ever when the camera rests on a zoom limit
    // (rounding at the clamp), which would redraw every frame. Count it only if the camera
    // really went somewhere since the last drawn frame.
    const orbitSaid = state.mode === 'dollhouse' && orbit.enabled && orbit.update();
    const orbitMoved = orbitSaid && (!(lastCam.p.distanceToSquared(camera.position) < 1e-10) || !(Math.abs(lastCam.q.dot(camera.quaternion)) > 1 - 1e-10));
    const pendingMove = asMoving != null ? asMoving : !!(tween || anims.length || held.size || drag || look.vy || look.vp || orbitMoved);
    const restore = reducedPr && !pendingMove;
    // which input is keeping the picture moving (shown by __viewer.perf().moving; for finding views that never settle)
    perfLog.moving = pendingMove ? [tween && 'tween', anims.length && 'anims', held.size && 'keys', drag && 'drag', (look.vy || look.vp) && 'inertia', orbitMoved && 'orbit'].filter(Boolean).join('+') : '';
    const busy = force || LEGACY || first || dirty > 0 || pendingMove || camChanged() || restore;
    if (!busy) {
      // idle: no GPU work. Once, bring the labels up to date (occlusion is
      // otherwise only checked every 6th frame)
      if (!settled) { settled = true; updateHotspots(true); updatePictureNav(); }
      return false;
    }
    settled = false;
    perfLog.why = force ? 'force' : LEGACY ? 'legacy' : first ? 'first' : dirty > 0 ? 'invalidate' : pendingMove ? 'motion' : restore ? 'restore' : camChanged() ? 'camera' : 'input';
    dirty = Math.max(0, dirty - 1);
    const t0 = performance.now();
    const hadTween = !!tween;
    stepTween(dt);
    const tweenEnded = hadTween && !tween;
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      a.t = Math.min(1, a.t + dt / a.dur);
      a.fn(ease(a.t));
      if (a.moves) touchShadows();
      if (a.t >= 1) anims.splice(i, 1);
    }
    if (state.mode === 'inside') {
      if (!drag) {
        look.yaw += look.vy; look.pitch = clamp(look.pitch + look.vp, -1.35, 1.35); look.vy *= 0.9; look.vp *= 0.9;
        if (Math.abs(look.vy) < 2e-5) look.vy = 0;
        if (Math.abs(look.vp) < 2e-5) look.vp = 0;
      }
      camera.rotation.set(look.pitch, look.yaw, look.roll || 0, 'YXZ');
      applyWalk(dt);
    }
    const moving = asMoving != null ? asMoving : !!(tween || walkRoute || anims.length || held.size || drag || look.vy || look.vp || orbitMoved);
    // The first painted frame stays at the resting ratio. Dropping it here
    // would resize the drawing buffer before the loader lifts.
    applyPixelRatio(moving && !first);
    updateVisibility();
    // The dollhouse looks down into a room whose ceiling and near walls are cut away: the light that was balanced for
    // the closed room then floods it, whites clip and the white pillows disappear into the sheets (owner, 18 Nov 2026:
    // "improve the quality of the 3d previews"). The exposure eases down as the camera rises above the ceiling;
    // look.dollExposure (default 0.58) is the factor at the top.
    renderer.toneMappingExposure = baseExposure * (1 - THREE.MathUtils.smoothstep(camera.position.y, room.size.h + 0.3, room.size.h + 2.5) * (1 - (LOOK.dollExposure ?? 0.58)));
    updateMirrors();
    mirrorMoving = !first && camChanged();   // the reflection depends on the camera only (moving parts redraw it)
    mirrorStale = false;
    // Projected photos already carry the real light and shade, and must reach the screen pixel for pixel:
    // while they are on, draw straight to the screen with no screen effect on top.
    // In a room with baked ambient shadows they go straight to the screen with nothing on top. In a room
    // without (the modelled parts still need the screen-space shading), they go through that pass and the
    // projector hands over the colour that comes out right after it.
    const photosOn = !!window.__photoProjector?.active();
    if (photosOn) window.__photoProjector.sync();
    if (photosOn && aoBaked) renderer.render(scene, camera);
    else if (state.realista) {
      const f = ensureFx();
      if (f) { f.gtao.enabled = false; f.composer.render(); } else renderer.render(scene, camera);
    }
    else renderer.render(scene, camera);
    lastCam.p.copy(camera.position); lastCam.q.copy(camera.quaternion); lastCam.fov = camera.fov; lastCam.aspect = camera.aspect;
    updateHotspots();
    updatePictureNav();
    frame++;
    const ri = renderer.info.render;
    perfLog.last = { calls: ri.calls, tris: ri.triangles, shadowPasses, why: perfLog.why };
    renderer.info.reset(); shadowPasses = 0;
    perfLog.drawn++;
    perfLog.frames.push([performance.now(), performance.now() - t0]);
    if (perfLog.frames.length > 240) perfLog.frames.splice(0, 120);
    if (first) { first = false; $('#loader').classList.add('gone'); performance.mark?.('room:first', { detail: renderer.info.programs.length }); }
    const keep = LEGACY || tween || walkRoute || anims.length || held.size || look.vy || look.vp || orbitMoved || (tweenEnded && state.mode === 'dollhouse');
    // a mirror kept its picture during the motion (settle mode): one more frame, at rest, redraws it
    if (mirrorStale && !keep) { mirrorStale = false; invalidate(); }
    return keep ? 'more' : true;
  }
  function onFrame(now) {
    raf = 0;
    const raw = lastTick ? now - lastTick : 16;
    lastTick = now;
    const drew = drawFrame(Math.min(raw / 1000, 0.05));
    // judged on the median, so a single long frame (a shader compile, a
    // texture upload) is not "slow"
    if (adaptive && drew && drewLast && now > slow.until) {
      slow.sum += raw; slow.ms.push(raw);
      if (slow.sum >= 1000 && slow.ms.length >= 5) {
        slow.ms.sort((a, b) => a - b);
        if (slow.ms[slow.ms.length >> 1] > 22 && stepDown()) slow.until = now + 600;   // let the new setting show before judging again
        slow.sum = 0; slow.ms.length = 0;
      }
    }
    drewLast = !!drew;
    if (drew === 'more') kick();
  }

  // handy for debugging from the console
  // export for tools/bake.sh: the room as GLB + its lights, all walls shown
  async function exportBake(full = false) {
    ensureBakeInfo();
    const vis = [...Object.values(walls).map((w) => [w.group, w.group.visible]), [ceiling, ceiling.visible]];
    for (const [o] of vis) o.visible = true;
    // the live reflection planes are a viewer effect: never export them
    const mirrorVis = mirrors.map((m) => m.visible);
    mirrors.forEach((m) => { m.visible = false; });
    // bake with the wardrobe open so its inside (and the safe) is lit when opened
    const doorRot = cabinetDoors.map((d) => d.rotation.y);
    if (!full) cabinetDoors.forEach((d) => { d.rotation.y = d.userData.open; }); // renders keep it closed
    root.updateMatrixWorld(true);
    try {
      const glb = await exportForBake(root, bakeMeshes, { full });
      const b64 = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(new Blob([glb])); });
      const v = (p) => [p.x, p.y, p.z].map((x) => +x.toFixed(4));
      const lights = {
        sun: { pos: v(sun.position), target: v(sun.target.position) },
        spots: spotLights.map((L) => ({ pos: v(L.position), target: v(L.target.position), angle: L.angle, penumbra: L.penumbra, halo: v(L.userData.halo.position) })),
        downlights: downLights.map((L) => ({ pos: v(L.position), bake: L.userData.bake ?? 1 })),
        points: pointLights.map((L) => ({ pos: v(L.position), day: L.userData.day, night: L.userData.night, bake: L.userData.bake })),
        ceiling: room.size.h,
      };
      return JSON.stringify({ glb: b64, info: bakeInfo, lights });
    } finally {
      for (const [o, vv] of vis) o.visible = vv;
      cabinetDoors.forEach((d, i) => { d.rotation.y = doorRot[i]; });
      mirrors.forEach((m, i) => { m.visible = mirrorVis[i]; });
    }
  }
  // photo-atlas: ?atlas=0 is the A/B off switch, ?atlas=bake only exposes the baker.
  const atlasParam = params.get('atlas');
  const loadPhotoAtlas = async () => {
    if (atlasParam === '0' || atlasParam === 'bake') return;
    // Only rooms listed in assets/bake/photo-rooms.json have a photo atlas. Asking every room for its photo.json
    // logged a 404 in each room without one, which fails the gate's "no console errors" rule. (lead, 13 Nov 2026)
    let listed = false;
    try { const r = await fetch('assets/bake/photo-rooms.json', { cache: 'no-store' }); listed = r.ok && !!(await r.json())[roomId]; } catch { /* no list: no atlas */ }
    if (!listed) return;
    ensureBakeInfo();
    return photoAtlas.load(roomId, bakeInfo, bakeMeshes);
  };
  performance.mark?.('room:built');
  if (state.realista) { try { await loadRealista(); } catch (e) { console.warn('[realista]', e); } }
  if (LEGACY) {
    renderer.setAnimationLoop((now) => onFrame(now));
    loadBake().then(loadAO).then(loadPhotoAtlas);
  } else {
    // Link the colour shaders in parallel, then draw once while the loader
    // still covers the canvas so the shadow programs are ready too.
    renderer.debug.checkShaderErrors = false;
    // A material drawn into an offscreen target (a mirror's reflection; every frame of the Realista stack, which
    // renders the room into the composer's buffer) is a different program from the same material drawn to the
    // screen: no tone mapping, linear output. compileAsync only linked the screen variant, so the first frame
    // linked the rest one by one on the main thread (perf, 17 Nov 2026, AMD iGPU: 19 programs and about 1 s in
    // Doble Standard, between the loader's last step and the first picture). Now every variant the first frame
    // uses is handed to the driver in one go and linked in parallel (KHR_parallel_shader_compile).
    // The mirror variant is added only where the driver links in parallel: without KHR_parallel_shader_compile
    // compileAsync links one by one anyway, and it would link that variant for every material, not only for those
    // the mirror shows (SwiftShader, phone size: 43 -> 58 programs).
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    const offscreen = (state.realista && ensureFx()?.composer.renderTarget1) || (parallel && mirrors.find((m) => m.getRenderTarget)?.getRenderTarget()) || null;
    const variants = [state.realista && offscreen ? offscreen : null];
    if (offscreen && !variants.includes(offscreen)) variants.push(offscreen);
    try {
      const jobs = variants.map((t) => { renderer.setRenderTarget(t); return renderer.compileAsync(scene, camera); });
      renderer.setRenderTarget(null);
      await Promise.all(jobs);
    } catch (e) { renderer.setRenderTarget(null); console.warn('[compile]', e); }
    performance.mark?.('room:compiled', { detail: renderer.info.programs.length });
    touchShadows();
    // drawn where the first frame will draw (the composer's buffer in Realista), so it needs no other programs
    renderer.setRenderTarget(variants[0]);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    performance.mark?.('room:prerendered', { detail: renderer.info.programs.length });
    loopOn = true;
    kick();
    requestAnimationFrame(() => { loadBake().then(loadAO).then(loadPhotoAtlas); });
  }

  window.__viewer = {
    toggleSlide: (id) => toggleSlide(named[id]), reach, navGrid: () => (autoNav ? getNav().grid() : null),
    walkTo: (x, z) => walkTo(new V3(x, 0, z)), walkingPath, walking: () => !!walkRoute,
    setLook: (yaw, pitch = look.pitch) => { if (state.mode !== 'inside') return; look.yaw = yaw; look.pitch = pitch; look.vy = look.vp = 0; invalidate(); },   // tools: steer while walking
    // base v2 (docs/INTERIORS_V2.md): project the room's real photos onto the geometry from their fitted cameras.
    // photos(): every view that has a photo; photos(['bed', 'desk']): only those; photoMix(0..1) fades them.
    photos: projectPhotos, setPhotos, showViewPhoto, hideViewPhoto,
    // interactive objects (doors...): list them, toggle one by index
    interactables: () => interactables.map((o, i) => ({ i, kind: o.userData.interact.kind, on: o.userData.interact.on, label: o.userData.interact.label?.es || '', at: o.getWorldPosition(new V3()).toArray().map((v) => +v.toFixed(2)), switches: o.userData.lightControl ? (o.userData.lightControl.kind === 'lamp' ? 'lamp' : o.userData.lightControl.space) : undefined })),
    interact: (i, instant) => toggleInteract(interactables[i], instant),
    photoCams: async () => (await getPhotoCams()).map((c) => ({ name: c.name, photo: c.photo, W: c.W, H: c.H, rmsPx: c.rmsPx })),
    photoView,
    photoMix: (v) => window.__photoProjector?.setMix(v),
    photoSolo: (on) => { photoSolo = !!on; window.__photoProjector?.setSolo(on); },   // one photo at full strength from anywhere (cross-view test)
    photoMask: (on) => window.__photoProjector?.setMask(on),                           // flat magenta where a photo covers (tools)
    // tools: put the camera anywhere (photo matching, close-ups)
    lookFrom: (p, t, fov) => { const pos = new V3(...p); const { yaw, pitch } = yawPitch(pos, new V3(...t)); flyTo({ pos, yaw, pitch, fov, dur: 0 }); }, state,
    // metals the light rule does not reach (should be 0), and the intensities in use
    metalCheck: () => { const stray = new Set(), k = new Set(); root.traverse((o) => { if (o.isMesh) for (const mm of [].concat(o.material)) if (isMetal(mm)) { if (!metalMats.has(mm)) stray.add(mm); else k.add(+mm.envMapIntensity.toFixed(3)); } }); return { metals: metalMats.size, stray: stray.size, levels: [...k] }; },
    METAL_ENV,
    // the curved surfaces lit by their fitted baked light (count, baked states fitted so far)
    probeInfo: () => ({ meshes: probe.list.length, groups: probe.groups.length, keys: [...probe.cache.keys()], fitMs: Math.round(probe.ms || 0) }),
    toggleLights, toggleWardrobe, exportBake, bakeInfo: () => bakeInfo, bakeOn: bakeActive, pick, setReal, setMode, goView, toggleBeds, toggleNight, toggleBackdrop, toggleTv, setRealista, camera, scene, renderer, setLang, perf, bench, sample, invalidate, quality,
    // photo-atlas
    photoAtlas,
    bakePhotoAtlas: (opts = {}) => photoAtlas.bake(opts, {
      ensureBakeInfo, getBakeInfo: () => bakeInfo, getBakeMeshes: () => bakeMeshes,
      projectPhotos, getPhotoCams, getProjector: () => window.__photoProjector,
    }),
  };
}
