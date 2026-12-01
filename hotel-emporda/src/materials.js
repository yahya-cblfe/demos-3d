// Material library.
//
// Textures are CC0 scans from ambientCG in assets/tex/<AssetId>/{color,normal,rough}.jpg
// (fetch new ones with tools/fetch-texture.py). Geometry built with worldBox() has
// UVs in metres, so `size` is the real-world size of one texture tile in metres.
//
// Rooms can add materials: in rooms/<id>.js
//   import { pbr, std } from '../src/materials.js';
//   export default { materials: { velvetTeal: () => pbr('Fabric026', { size: 0.4, color: '#4a8a8a' }) }, ... }
// and use them by name in their builders (M.velvetTeal).
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();
let anisotropy = 16;
export function setAnisotropy(n) { anisotropy = n; }

/** One texture file, cached per (file, tiling, rotation). */
export function tex(path, { size = [1, 1], rotate = false, srgb = false } = {}) {
  const key = `${path}|${size}|${rotate}`;
  if (cache.has(key)) return cache.get(key);
  const t = loader.load(path);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  t.repeat.set(1 / size[0], 1 / size[1]);
  if (rotate) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; }
  cache.set(key, t);
  return t;
}

/**
 * PBR material from an ambientCG asset.
 * size: metres per tile (number or [u, v]); rotate: turn the texture 90°.
 * maps: which maps to use ('color', 'normal', 'rough'); colorFile overrides color.jpg.
 * color multiplies the colour map (use it to tint).
 */
export function pbr(id, {
  size = 1, rotate = false, color = '#ffffff', roughness = 1, metalness = 0, normalScale = 1,
  maps = ['color', 'normal', 'rough'], colorFile = 'color.jpg', grain = 1, ...rest
} = {}) {
  const s = Array.isArray(size) ? size : [size, size];
  const dir = `assets/tex/${id}/`;
  // sheen (fabric) or clearcoat (varnish) needs the physical material
  const physical = ['sheen', 'clearcoat'].some((k) => k in rest);
  const m = new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color, roughness, metalness, ...rest });
  if (maps.includes('color')) m.map = tex(dir + colorFile, { size: s, rotate, srgb: true });
  if (maps.includes('normal')) { m.normalMap = tex(dir + 'normal.jpg', { size: s, rotate }); m.normalScale.set(normalScale, normalScale); }
  if (maps.includes('rough')) m.roughnessMap = tex(dir + 'rough.jpg', { size: s, rotate });
  // grain < 1: blend the colour scan towards white before it multiplies the
  // tint. Dark scans (Wood026 averages 104/57/23) otherwise crush any tint to
  // near-black; this keeps the grain streaks but lets `color` carry the hue.
  // Opt-in per material; grain 1 (default) is the plain multiply, as before.
  if (grain !== 1 && m.map) {
    m.defines = { ...(m.defines || {}), GRAIN_K: grain.toFixed(3) };
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', /* glsl */`
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          sampledDiffuseColor.rgb = mix( vec3( 1.0 ), sampledDiffuseColor.rgb, GRAIN_K );
          diffuseColor *= sampledDiffuseColor;
        #endif`);
    };
    m.customProgramCacheKey = () => `grain-${grain}`;
  }
  return m;
}

/** Plain material. */
export function std(color, roughness = 0.8, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
}

/** Lazily-built named materials: lib.name builds the material on first use. */
export function createLibrary(...defSets) {
  const defs = Object.assign({}, ...defSets);
  const made = {};
  return new Proxy(made, {
    get(target, key) {
      if (typeof key !== 'string') return undefined;
      if (!(key in target)) {
        const def = defs[key];
        if (!def) {
          console.warn(`[materials] unknown material "${key}"`);
          target[key] = std('#ff00ff', 0.5);
        } else target[key] = def(target);
      }
      return target[key];
    },
    has(target, key) { return key in defs || key in target; },
  });
}
