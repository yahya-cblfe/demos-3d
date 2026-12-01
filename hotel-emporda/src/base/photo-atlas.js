// Photo atlas: the hotel's real photos baked into the lightmap UV layout (uv1),
// so walls, panelling, doors, wardrobe fronts and floors keep the hotel's paint
// and wood from any viewpoint. One texture pair, two lookups, no extra draw.
//
// createPhotoAtlas({ THREE, renderer, scene, root, invalidate }) ->
//   { load(roomId, bakeInfo, meshes), setMix(0..1), active(), bake(opts, api) }
//
// Baking runs in the page (window.__viewer.bakePhotoAtlas). The runtime only
// reads assets/bake/<room>/photo.jpg + photo-mask.png when photo.json's check
// matches the page's bakeInfo.

const PROBE = 256;
const BIAS = 0.0012;
const WEIGHT_MIN = 1e-4;
const COS3 = Math.cos(3 * Math.PI / 180);

function srgbToLin(v) {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function lumOf(buf, p) {
  const o = p * 4;
  const r = srgbToLin(buf[o] / 255), g = srgbToLin(buf[o + 1] / 255), b = srgbToLin(buf[o + 2] / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function labOfByte(r, g, b) {
  const R = srgbToLin(r / 255), G = srgbToLin(g / 255), B = srgbToLin(b / 255);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const y = f((0.2126 * R + 0.7152 * G + 0.0722 * B));
  const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// Log-gains so overlapping photos share a brightness. g_i - g_j = mean(log L_j - log L_i), sum g = 0.
function solveGains(n, pairs) {
  const A = Array.from({ length: n }, () => new Float64Array(n));
  const b = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const p = pairs[i][j];
    if (!p || p.count < 1) continue;
    const w = p.count, d = p.sum / p.count;
    A[i][i] += w; A[j][j] += w; A[i][j] -= w; A[j][i] -= w;
    b[i] += w * d; b[j] -= w * d;
  }
  for (let i = 0; i < n; i++) A[i][i] += 1e-6;
  const N = n + 1;
  const M = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) M[i][j] = A[i][j];
    M[i][n] = 1; M[i][N] = b[i];
  }
  for (let j = 0; j < n; j++) M[n][j] = 1;
  for (let col = 0; col < N; col++) {
    let piv = col;
    for (let r = col + 1; r < N; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (Math.abs(M[piv][col]) < 1e-14) continue;
    if (piv !== col) { const t = M[col]; M[col] = M[piv]; M[piv] = t; }
    const div = M[col][col];
    for (let c = col; c <= N; c++) M[col][c] /= div;
    for (let r = 0; r < N; r++) if (r !== col) {
      const f = M[r][col];
      for (let c = col; c <= N; c++) M[r][c] -= f * M[col][c];
    }
  }
  const g = new Float64Array(n);
  for (let i = 0; i < n; i++) g[i] = Number.isFinite(M[i][N]) ? M[i][N] : 0;
  return Array.from(g, (v) => Math.exp(Math.max(-4, Math.min(4, v))));
}

function isScreen(m) {
  const c = m.color, e = m.emissive;
  if (!c || !e) return false;
  return (c.r + c.g + c.b) < 0.12 && (e.r + e.g + e.b) > 2.2;
}
// The plain mirror box is an opaque standard material (no userData.noPhoto on the shared builder).
function isMirrorMat(m) {
  if (m.map || (m.metalness ?? 0) >= 0.2) return false;
  if ((m.roughness ?? 1) > 0.15) return false;
  if ((m.envMapIntensity ?? 1) < 1.4) return false;
  const c = m.color;
  return !!(c && c.r > 0.75 && c.g > 0.75 && c.b > 0.75);
}

function kindOf(mesh, ny, y) {
  for (let p = mesh; p; p = p.parent) {
    const u = p.userData || {};
    if (u.floor) return 'floor';
    if (u.wallId) return 'wall';
    if (u.type) return String(u.type);
  }
  if (Math.abs(ny) > 0.7) return y > 2 ? 'ceiling' : (y < 0.25 ? 'floor' : 'horizontal');
  return 'vertical';
}

// A closed box has a mean normal near zero, so "every triangle within 3° of the mean"
// would reject every wall. A mesh is a flat panel when the area whose normal is within
// 3° of its largest triangle (either side) is at least 0.15 m² and 70% of the mesh.
function panelTest(mesh) {
  const geo = mesh.geometry;
  const pos = geo?.attributes?.position;
  if (!pos) return null;
  mesh.updateWorldMatrix(true, false);
  const M = mesh.matrixWorld.elements;
  const idx = geo.index;
  const nTri = idx ? idx.count / 3 : pos.count / 3;
  const ax = new Float64Array(3), bx = new Float64Array(3), cx = new Float64Array(3);
  const at = (out, i) => {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    out[0] = M[0] * x + M[4] * y + M[8] * z + M[12];
    out[1] = M[1] * x + M[5] * y + M[9] * z + M[13];
    out[2] = M[2] * x + M[6] * y + M[10] * z + M[14];
  };
  const vert = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  let best = 0, nx = 0, ny = 1, nz = 0, total = 0;
  const areas = new Float32Array(nTri);
  const seed = new Float32Array(nTri * 3);
  for (let t = 0; t < nTri; t++) {
    at(ax, vert(t, 0)); at(bx, vert(t, 1)); at(cx, vert(t, 2));
    const e1x = bx[0] - ax[0], e1y = bx[1] - ax[1], e1z = bx[2] - ax[2];
    const e2x = cx[0] - ax[0], e2y = cx[1] - ax[1], e2z = cx[2] - ax[2];
    let x = e1y * e2z - e1z * e2y, y = e1z * e2x - e1x * e2z, z = e1x * e2y - e1y * e2x;
    const len = Math.hypot(x, y, z);
    const area = len * 0.5;
    areas[t] = area; total += area;
    if (len > 0) { x /= len; y /= len; z /= len; }
    seed[t * 3] = x; seed[t * 3 + 1] = y; seed[t * 3 + 2] = z;
    if (area > best) { best = area; nx = x; ny = y; nz = z; }
  }
  let flat = 0;
  for (let t = 0; t < nTri; t++) {
    const d = Math.abs(seed[t * 3] * nx + seed[t * 3 + 1] * ny + seed[t * 3 + 2] * nz);
    if (d >= COS3) flat += areas[t];
  }
  if (!(flat >= 0.15 && total > 0 && flat >= 0.7 * total)) return { ok: false, flat, total, ny };
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const cy = bb ? (bb.min.y + bb.max.y) / 2 : 0;
  const y = M[1] * 0 + M[5] * cy + M[9] * 0 + M[13];
  return { ok: true, flat, total, ny, y };
}

function bakeShader(MAX) {
  const vert = `
attribute vec2 uv1;
attribute float aPhotoId;
varying vec3 vW;
varying vec3 vN;
varying float vId;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  // normalMatrix is the view-space normal. The facing test needs the world normal.
  vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  vId = aPhotoId;
  gl_Position = vec4(uv1.x * 2.0 - 1.0, uv1.y * 2.0 - 1.0, 0.0, 1.0);
}`;
  const frag = `
uniform sampler2D uPhotoMap;
uniform sampler2D uPhotoDepth;
uniform mat4 uPhotoVP[${MAX}];
uniform vec3 uPhotoEye[${MAX}];
uniform float uGain[${MAX}];
uniform float uPhotoN;
uniform float uOnly;
uniform float uMode;
varying vec3 vW;
varying vec3 vN;
varying float vId;

vec3 srgbToLin(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
vec3 linToSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
float labF(float t) { return t > 0.008856 ? pow(t, 1.0 / 3.0) : 7.787 * t + 16.0 / 116.0; }
vec3 toLab(vec3 lin) {
  float x = labF((0.4124 * lin.r + 0.3576 * lin.g + 0.1805 * lin.b) / 0.95047);
  float y = labF(0.2126 * lin.r + 0.7152 * lin.g + 0.0722 * lin.b);
  float z = labF((0.0193 * lin.r + 0.1192 * lin.g + 0.9505 * lin.b) / 1.08883);
  return vec3(116.0 * y - 16.0, 500.0 * (x - y), 200.0 * (y - z));
}

void main() {
  if (uMode > 0.5) {
    float r = mod(vId, 256.0);
    float g = floor(vId / 256.0);
    gl_FragColor = vec4(r / 255.0, g / 255.0, 0.0, 1.0);
    return;
  }
  // uv1 winding is not the geometric face, so gl_FrontFacing must not flip the normal.
  vec3 nrm = vN;
  float wgt[${MAX}];
  vec3 col[${MAX}];
  float wsum = 0.0;
  vec3 acc = vec3(0.0);
  int hits = 0;
  for (int i = 0; i < ${MAX}; i++) {
    wgt[i] = 0.0;
    col[i] = vec3(0.0);
    if (float(i) >= uPhotoN) continue;
    if (uOnly >= 0.0 && abs(float(i) - uOnly) > 0.5) continue;
    vec4 c = uPhotoVP[i] * vec4(vW, 1.0);
    if (c.w <= 0.0) continue;
    vec3 p = c.xyz / c.w;
    if (abs(p.x) >= 1.0 || abs(p.y) >= 1.0) continue;
    vec2 uv = p.xy * 0.5 + 0.5;
    vec2 auv = vec2((float(i) + uv.x) / float(${MAX}), uv.y);
    float seen = texture2D(uPhotoDepth, auv).r;
    float mine = p.z * 0.5 + 0.5;
    if (mine > seen + ${BIAS}) continue;
    vec3 toEye = uPhotoEye[i] - vW;
    float dist = length(toEye);
    float facing = dot(nrm, toEye / max(dist, 1e-4));
    if (facing < 0.25) continue;
    float rx = (12.0 / 1024.0) / float(${MAX});
    float ry = 12.0 / 1024.0;
    vec2 cell0 = vec2(float(i) / float(${MAX}), 0.0);
    vec2 cell1 = vec2(float(i + 1) / float(${MAX}), 1.0);
    vec2 inset = vec2(0.5 / (1024.0 * float(${MAX})), 0.5 / 1024.0);
    bool edge = false;
    for (int k = 0; k < 8; k++) {
      float ang = 0.78539816339 * float(k);
      vec2 s = clamp(auv + vec2(cos(ang) * rx, sin(ang) * ry), cell0 + inset, cell1 - inset);
      float nd = texture2D(uPhotoDepth, s).r;
      if (mine > nd + ${BIAS}) edge = true;
    }
    if (edge) continue;
    float border = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float w = smoothstep(0.0, 0.06, border) * facing * facing / max(dist * dist, 0.0025);
    if (w <= 0.0) continue;
    vec3 enc = textureLod(uPhotoMap, auv, 0.0).rgb;
    vec3 lin = srgbToLin(enc) * uGain[i];
    vec3 srgb = uOnly >= 0.0 ? enc : linToSrgb(max(lin, vec3(0.0)));
    wgt[i] = w;
    col[i] = srgb;
    acc += srgb * w;
    wsum += w;
    hits++;
  }
  if (wsum < ${WEIGHT_MIN} || hits == 0) { gl_FragColor = vec4(0.0); return; }
  if (uOnly < 0.0 && hits >= 2) {
    bool bad = false;
    for (int i = 0; i < ${MAX}; i++) {
      if (wgt[i] <= 0.0) continue;
      for (int j = i + 1; j < ${MAX}; j++) {
        if (wgt[j] <= 0.0) continue;
        float de = distance(toLab(srgbToLin(col[i])), toLab(srgbToLin(col[j])));
        if (de > 12.0 && wgt[i] < 4.0 * wgt[j] && wgt[j] < 4.0 * wgt[i]) bad = true;
      }
    }
    if (bad) { gl_FragColor = vec4(0.0); return; }
  }
  gl_FragColor = vec4(acc / wsum, 1.0);
}`;
  return { vert, frag };
}

function makeTarget(THREE, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false,
  });
  rt.texture.colorSpace = THREE.NoColorSpace;
  rt.texture.generateMipmaps = false;
  rt.scissorTest = false;
  rt.viewport.set(0, 0, w, h);
  return rt;
}

function readRT(renderer, rt, w, h) {
  const buf = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  return buf;
}

function pngOf(rgba) {
  const w = Math.round(Math.sqrt(rgba.length / 4));
  const c = document.createElement('canvas');
  c.width = w; c.height = w;
  const g = c.getContext('2d');
  const im = g.createImageData(w, w);
  im.data.set(rgba);
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}

const yieldNow = () => new Promise((r) => setTimeout(r, 0));

export function createPhotoAtlas({ THREE, renderer, scene, root, invalidate }) {
  const U = {
    uPhotoAtlas: { value: null },
    uPhotoAtlasMask: { value: null },
    uPhotoAtlasMix: { value: 1 },
    uPhotoAtlasExposure: { value: 1 },
    uPhotoAtlasNeutral: { value: 0 },
  };
  let loaded = false, warned = false;

  function patchMat(mat) {
    if (mat.onBeforeCompile?.photoAtlas) return;
    const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
    // Channel 1 (the ambient-shadow map) already defines USE_UV1. A second
    // `#define USE_UV1` with a trailing space is a different replacement list.
    if (!mat.aoMap && !mat.lightMap) mat.defines = { ...(mat.defines || {}), USE_UV1: '' };
    mat.onBeforeCompile = function (shader, r) {
      if (prev) prev.call(this, shader, r);
      shader.uniforms.uPhotoAtlas = U.uPhotoAtlas;
      shader.uniforms.uPhotoAtlasMask = U.uPhotoAtlasMask;
      shader.uniforms.uPhotoAtlasMix = U.uPhotoAtlasMix;
      shader.uniforms.uPhotoAtlasExposure = U.uPhotoAtlasExposure;
      shader.uniforms.uPhotoAtlasNeutral = U.uPhotoAtlasNeutral;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec2 vPhotoAtlasUv;\nvoid main() {')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvPhotoAtlasUv = uv1;');
      // Before the dither include, so a later projector hook (which appends after the include) still wins.
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform sampler2D uPhotoAtlas; uniform sampler2D uPhotoAtlasMask; uniform float uPhotoAtlasMix; uniform float uPhotoAtlasExposure; uniform float uPhotoAtlasNeutral;\nvarying vec2 vPhotoAtlasUv;\nvoid main() {`)
        .replace('#include <dithering_fragment>', `{
          if (uPhotoAtlasMix > 0.0) {
            float show = texture2D(uPhotoAtlasMask, vPhotoAtlasUv).r * uPhotoAtlasMix;
            vec3 pc = texture2D(uPhotoAtlas, vPhotoAtlasUv).rgb;
            // photo.jpg is an sRGB texture: the sample arrives linear. Re-encode, then the projector's path.
            pc = mix(pc * 12.92, 1.055 * pow(max(pc, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, pc));
            #if !defined( TONE_MAPPING )
              pc = mix(pc / 12.92, pow((pc + 0.055) / 1.055, vec3(2.4)), step(0.04045, pc));
              if (uPhotoAtlasNeutral > 0.5) {
                const float S = 0.8 - 0.04; const float D = 1.0 - S;
                float np = max(pc.r, max(pc.g, pc.b));
                if (np >= S && np < 0.999) {
                  float pk = D * D / (1.0 - np) - D + S;
                  float gg = 1.0 - 1.0 / (0.15 * (pk - np) + 1.0);
                  pc = (pc - gg * np) / max(1.0 - gg, 1e-4) * (pk / np);
                }
                float xp = min(pc.r, min(pc.g, pc.b));
                pc += xp >= 0.04 ? 0.04 : sqrt(max(xp, 0.0) / 6.25) - xp;
              }
              pc /= max(uPhotoAtlasExposure, 1e-3);
            #endif
            gl_FragColor.rgb = mix(gl_FragColor.rgb, pc, show);
          }
        }
#include <dithering_fragment>`);
    };
    mat.onBeforeCompile.photoAtlas = true;
    mat.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|photo-atlas'; };
    mat.needsUpdate = true;
  }

  function patchMeshes(meshes) {
    const seen = new Set();
    for (const mesh of meshes) {
      if (!mesh?.isMesh || !mesh.geometry?.getAttribute?.('uv1')) continue;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of list) {
        if (!mat || !mat.isMeshStandardMaterial || seen.has(mat)) continue;
        seen.add(mat);
        patchMat(mat);
      }
    }
  }

  function loadTex(url, srgb) {
    return new Promise((res, rej) => {
      const t = new THREE.TextureLoader().load(url, () => res(t), undefined, rej);
      t.flipY = false;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      t.anisotropy = 1;
    });
  }

  async function load(roomId, bakeInfo, meshes) {
    if (!bakeInfo || !meshes?.length) return false;
    const dir = `assets/bake/${roomId}/`;
    let meta;
    try {
      const r = await fetch(dir + 'photo.json', { cache: 'no-store' });
      if (!r.ok) return false;
      meta = await r.json();
    } catch { return false; }
    const c = meta.check || {};
    if (c.meshes !== bakeInfo.meshes || c.triangles !== bakeInfo.triangles || c.charts !== bakeInfo.charts || c.layout !== bakeInfo.layout) {
      if (!warned) { console.warn('[photo-atlas] geometry changed since the bake; photo atlas off'); warned = true; }
      return false;
    }
    let photo, mask;
    try {
      [photo, mask] = await Promise.all([loadTex(dir + 'photo.jpg', true), loadTex(dir + 'photo-mask.png', false)]);
    } catch { return false; }
    U.uPhotoAtlas.value = photo;
    U.uPhotoAtlasMask.value = mask;
    patchMeshes(meshes);
    loaded = true;
    invalidate?.();
    return true;
  }

  function setMix(v) {
    U.uPhotoAtlasMix.value = v;
    if (renderer) {
      U.uPhotoAtlasExposure.value = renderer.toneMappingExposure;
      U.uPhotoAtlasNeutral.value = renderer.toneMapping === THREE.NeutralToneMapping ? 1 : 0;
    }
  }

  function active() { return loaded && U.uPhotoAtlasMix.value > 0; }

  async function bake(opts = {}, api = {}) {
    const size = opts.size || 2048;
    const exclude = opts.exclude || [];
    api.ensureBakeInfo();
    const info = api.getBakeInfo();
    const meshes = api.getBakeMeshes() || [];
    if (!info) throw new Error('photo-atlas: room has no lightmap layout');
    const cams = await api.getPhotoCams();
    const names = cams.map((c) => c.name).filter((n) => !exclude.includes(n));
    if (!names.length) throw new Error('photo-atlas: no photos to bake');
    await api.projectPhotos(names);
    const projector = api.getProjector();
    const S = projector.sampler();
    const MAX = S.max;
    const skipped = { moving: 0, screen: 0, mirror: 0, curved: 0, other: 0 };
    const eligible = [];
    for (const mesh of meshes) {
      if (!mesh.isMesh || mesh.isInstancedMesh) { skipped.other++; continue; }
      const u = mesh.userData || {};
      if (u.noPhoto || u.aoSkip || u.photoRest || u.mirror) { skipped.moving++; continue; }
      const m = mesh.material;
      if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent || (m.opacity ?? 1) < 0.99) { skipped.other++; continue; }
      if (!mesh.geometry?.getAttribute?.('uv1')) { skipped.other++; continue; }
      if (isScreen(m)) { skipped.screen++; continue; }
      if (isMirrorMat(m)) { skipped.mirror++; continue; }
      const test = panelTest(mesh);
      if (!test?.ok) { skipped.curved++; continue; }
      let wallId = '';
      for (let p = mesh; p; p = p.parent) if (p.userData?.wallId) wallId = p.userData.wallId;
      eligible.push({ mesh, kind: kindOf(mesh, test.ny, test.y), area: +test.flat.toFixed(3), wallId });
    }
    console.log(`[photo-atlas] eligible ${eligible.length} skipped ${JSON.stringify(skipped)} photos ${names.join(',')}`);

    // projectPhotos drew the depth atlas from the dollhouse, which hides the ceiling and the
    // walls facing the overview camera. A cleared depth cell does not fail the "something is
    // closer" test, so those surfaces were painted with whatever the photo showed through the
    // gap. Redraw with them visible, while beds and other occluders are still in the scene.
    const depthShown = [];
    const showForDepth = (o) => {
      if (!o || o === scene || o.visible) return;
      depthShown.push(o);
      o.visible = true;
    };
    for (const e of eligible) {
      showForDepth(e.mesh);
      for (let p = e.mesh.parent; p && p !== scene; p = p.parent) showForDepth(p);
    }
    projector.renderDepth({ forBake: true });
    for (const o of depthShown) o.visible = false;

    const { vert, frag } = bakeShader(MAX);
    const uniforms = {
      uPhotoMap: { value: S.map },
      uPhotoDepth: { value: S.depth },
      uPhotoVP: { value: S.vp },
      uPhotoEye: { value: S.eye },
      uGain: { value: new Float32Array(MAX).fill(1) },
      uPhotoN: { value: S.n },
      uOnly: { value: -1 },
      uMode: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      toneMapped: false, side: THREE.DoubleSide,
    });
    const cam = scene.userData._photoAtlasCam || new THREE.Camera();
    const prev = {
      bg: scene.background, override: scene.overrideMaterial,
      rt: renderer.getRenderTarget(), auto: renderer.autoClear,
      clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(),
      smA: renderer.shadowMap.autoUpdate, smN: renderer.shadowMap.needsUpdate,
      dbg: renderer.debug.checkShaderErrors,
      vis: [], cull: [], before: [],
    };
    const vp = new THREE.Vector4(), sc = new THREE.Vector4();
    renderer.getViewport(vp); renderer.getScissor(sc);
    const scT = renderer.getScissorTest();
    renderer.debug.checkShaderErrors = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    scene.background = null;
    scene.overrideMaterial = mat;
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true;
    const idOf = new Map();
    const idAttrs = [];
    eligible.forEach((e, i) => {
      const id = i + 1;
      idOf.set(e.mesh, id);
      const geo = e.mesh.geometry;
      const n = geo.attributes.position.count;
      const a = new THREE.BufferAttribute(new Float32Array(n).fill(id), 1);
      geo.setAttribute('aPhotoId', a);
      idAttrs.push([geo, a]);
      prev.vis.push([e.mesh, e.mesh.visible]);
      prev.before.push([e.mesh, e.mesh.onBeforeRender]);
      e.mesh.visible = true;
      e.mesh.onBeforeRender = () => { e.drew = (e.drew || 0) + 1; };
    });
    const expose = () => {
      for (const e of eligible) {
        e.mesh.visible = true;
        for (let p = e.mesh.parent; p && p !== scene; p = p.parent) p.visible = true;
      }
    };
    expose();
    // A parent group outside the bake camera's frustum would drop its meshes,
    // and the dollhouse hides the ceiling and the far walls. Draw every chart.
    const hide = [];
    scene.traverse((o) => {
      if (o === scene) return;
      prev.cull.push([o, o.frustumCulled]);
      o.frustumCulled = false;
      if (!o.isMesh || idOf.has(o)) return;
      hide.push([o, o.visible]);
      o.visible = false;
    });
    for (const e of eligible) {
      for (let p = e.mesh.parent; p && p !== scene; p = p.parent) {
        if (p.visible) continue;
        hide.push([p, false]);
        p.visible = true;
      }
    }
    const probeRT = makeTarget(THREE, PROBE, PROBE);
    const fullRT = makeTarget(THREE, size, size);
    try {
      const probes = [];
      uniforms.uMode.value = 0;
      for (let i = 0; i < names.length; i++) {
        uniforms.uOnly.value = i;
        uniforms.uGain.value.fill(1);
        expose();
        renderer.setRenderTarget(probeRT);
        renderer.render(scene, cam);
        probes.push(readRT(renderer, probeRT, PROBE, PROBE));
        if ((i & 1) === 1) await yieldNow();
      }
      const pairs = Array.from({ length: names.length }, () => []);
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        let sum = 0, count = 0;
        const A = probes[i], B = probes[j];
        for (let p = 0; p < PROBE * PROBE; p++) {
          if (A[p * 4 + 3] < 128 || B[p * 4 + 3] < 128) continue;
          const Li = lumOf(A, p), Lj = lumOf(B, p);
          if (Li < 1e-3 || Lj < 1e-3) continue;
          sum += Math.log(Lj) - Math.log(Li);
          count++;
        }
        pairs[i][j] = { sum, count };
      }
      const gains = solveGains(names.length, pairs);
      console.log('[photo-atlas] gains ' + gains.map((g) => +g.toFixed(4)).join(',') + ' overlaps ' + pairs.map((row, i) => row.map((p, j) => (j > i && p?.count ? `${i}-${j}:${p.count}` : '')).filter(Boolean).join(' ')));
      const gbuf = new Float32Array(MAX).fill(1);
      gains.forEach((g, i) => { gbuf[i] = g; });
      uniforms.uGain.value = gbuf;
      uniforms.uOnly.value = -1;
      const calls0 = renderer.info.render.calls;
      expose();
      renderer.setRenderTarget(fullRT);
      renderer.render(scene, cam);
      console.log(`[photo-atlas] colour draws ${renderer.info.render.calls - calls0}`);
      const colour = readRT(renderer, fullRT, size, size);
      uniforms.uMode.value = 1;
      expose();
      renderer.setRenderTarget(fullRT);
      renderer.render(scene, cam);
      const idBuf = readRT(renderer, fullRT, size, size);
      await yieldNow();
      const out = finishAtlas(size, colour, idBuf, eligible);
      const surfaces = new Map();
      for (const e of eligible) {
        const s = surfaces.get(e.kind) || { kind: e.kind, meshes: 0, texels: 0, covered: 0 };
        s.meshes++; s.texels += e.texels; s.covered += e.covered;
        surfaces.set(e.kind, s);
      }
      const surfaceList = [...surfaces.values()].map((s) => ({
        kind: s.kind, meshes: s.meshes, texels: s.texels, covered: s.covered,
        coveredPct: s.texels ? +(100 * s.covered / s.texels).toFixed(1) : 0,
      })).sort((a, b) => b.texels - a.texels);
      const meta = {
        check: { meshes: info.meshes, triangles: info.triangles, charts: info.charts, layout: info.layout },
        size, photos: names, gains: gains.map((g) => +g.toFixed(5)),
        coveredPct: out.coveredPct, meshes: eligible.length,
        surfaces: surfaceList, skipped, fill: out.fill,
      };
      const missed = eligible.filter((e) => !e.texels).map((e) => `${e.kind}${e.wallId ? '#' + e.wallId : ''}:drew${e.drew || 0}:area${e.area}`);
      if (missed.length) console.log('[photo-atlas] no texels ' + missed.join(','));
      console.log(`[photo-atlas] covered ${out.coveredPct}% fill ${JSON.stringify(out.fill)}`);
      const rgb = pngOf(out.rgba);
      const mask = pngOf(out.maskRgba);
      return { rgb, mask, meta };
    } finally {
      probeRT.dispose(); fullRT.dispose(); mat.dispose();
      for (const [geo] of idAttrs) geo.deleteAttribute('aPhotoId');
      scene.background = prev.bg;
      scene.overrideMaterial = prev.override;
      for (const [o, v] of hide) o.visible = v;
      for (const [o, v] of prev.vis) o.visible = v;
      for (const [o, v] of prev.cull) o.frustumCulled = v;
      for (const [o, fn] of prev.before) o.onBeforeRender = fn;
      renderer.setRenderTarget(prev.rt);
      renderer.autoClear = prev.auto;
      renderer.setClearColor(prev.clear, prev.alpha);
      renderer.setViewport(vp); renderer.setScissor(sc); renderer.setScissorTest(scT);
      renderer.shadowMap.autoUpdate = prev.smA;
      renderer.shadowMap.needsUpdate = prev.smN;
      renderer.debug.checkShaderErrors = prev.dbg;
    }
  }

  return { load, setMix, active, bake };
}

function finishAtlas(size, colour, idRaw, eligible) {
  const N = size * size;
  const ids = new Uint16Array(N);
  const rgb = new Uint8Array(N * 3);
  const mask = new Uint8Array(N);
  let idPx = 0, maxId = 0;
  const idCount = new Map();
  for (let p = 0, o = 0; p < N; p++, o += 4) {
    const id = idRaw[o] + idRaw[o + 1] * 256;
    ids[p] = id;
    if (id) { idPx++; if (id > maxId) maxId = id; idCount.set(id, (idCount.get(id) || 0) + 1); }
    if (colour[o + 3] >= 128 && id) {
      rgb[p * 3] = colour[o]; rgb[p * 3 + 1] = colour[o + 1]; rgb[p * 3 + 2] = colour[o + 2];
      mask[p] = 255;
    }
  }
  console.log(`[photo-atlas] id pixels ${idPx} max ${maxId} meshes-hit ${idCount.size}`);
  // Close 1 px raster cracks before the coverage test, or a feather would eat the surface.
  const nbr = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let iter = 0; iter < 2; iter++) {
    const add = [];
    for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
      const p = y * size + x;
      if (ids[p]) continue;
      let a = 0, ca = 0, b = 0, cb = 0, cr = 0, cg = 0, cbl = 0, cn = 0;
      for (const [dx, dy] of nbr) {
        const q = p + dy * size + dx, id = ids[q];
        if (!id) continue;
        if (!a || id === a) { a = id; ca++; }
        else if (!b || id === b) { b = id; cb++; }
        if (mask[q]) { cr += rgb[q * 3]; cg += rgb[q * 3 + 1]; cbl += rgb[q * 3 + 2]; cn++; }
      }
      const id = ca >= 6 ? a : cb >= 6 ? b : 0;
      if (!id) continue;
      add.push(p, id, cn ? cr / cn : 0, cn ? cg / cn : 0, cn ? cbl / cn : 0, cn ? 255 : 0);
    }
    for (let i = 0; i < add.length; i += 6) {
      const p = add[i];
      ids[p] = add[i + 1];
      if (add[i + 5]) {
        rgb[p * 3] = add[i + 2]; rgb[p * 3 + 1] = add[i + 3]; rgb[p * 3 + 2] = add[i + 4];
        mask[p] = 255;
      }
    }
  }
  const stats = eligible.map(() => ({ n: 0, c: 0, sL: 0, sa: 0, sb: 0, sL2: 0, sa2: 0, sb2: 0, x0: size, y0: size, x1: 0, y1: 0 }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = y * size + x, id = ids[p];
    if (!id || id > stats.length) continue;
    const s = stats[id - 1];
    s.n++;
    if (x < s.x0) s.x0 = x; if (y < s.y0) s.y0 = y; if (x + 1 > s.x1) s.x1 = x + 1; if (y + 1 > s.y1) s.y1 = y + 1;
    if (mask[p] < 128) continue;
    s.c++;
    const [L, A, B] = labOfByte(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]);
    s.sL += L; s.sa += A; s.sb += B; s.sL2 += L * L; s.sa2 += A * A; s.sb2 += B * B;
  }
  const fill = { push: 0, feather: 0 };
  const feather = new Uint8Array(eligible.length);
  for (let i = 0; i < eligible.length; i++) {
    const s = stats[i];
    eligible[i].texels = s.n;
    const frac = s.n ? s.c / s.n : 0;
    let std = 99;
    if (s.c > 1) {
      const vL = Math.max(0, s.sL2 / s.c - (s.sL / s.c) ** 2);
      const va = Math.max(0, s.sa2 / s.c - (s.sa / s.c) ** 2);
      const vb = Math.max(0, s.sb2 / s.c - (s.sb / s.c) ** 2);
      std = Math.sqrt(vL + va + vb);
    }
    if (frac >= 0.35 && std < 6 && s.n) {
      // Charts of one mesh are packed apart. Fill each connected chart on its own
      // so the pyramid stays the size of that chart.
      pushPullMesh(size, ids, rgb, mask, i + 1, s);
      fill.push++;
    } else if (s.n) {
      feather[i] = 1;
      fill.feather++;
    }
  }
  if (fill.feather) featherMask(size, ids, mask, feather);
  dilateColour(size, rgb, mask);
  let texels = 0, covered = 0;
  for (let i = 0; i < eligible.length; i++) {
    const s = stats[i];
    let c = 0;
    if (s.n) {
      for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) {
        const p = y * size + x;
        if (ids[p] === i + 1 && mask[p] >= 128) c++;
      }
    }
    eligible[i].covered = c;
    texels += s.n; covered += c;
  }
  const rgba = new Uint8ClampedArray(N * 4);
  const maskRgba = new Uint8ClampedArray(N * 4);
  for (let p = 0; p < N; p++) {
    const o = p * 4, m = mask[p];
    rgba[o] = rgb[p * 3]; rgba[o + 1] = rgb[p * 3 + 1]; rgba[o + 2] = rgb[p * 3 + 2]; rgba[o + 3] = 255;
    maskRgba[o] = maskRgba[o + 1] = maskRgba[o + 2] = m; maskRgba[o + 3] = 255;
  }
  return { rgba, maskRgba, coveredPct: texels ? +(100 * covered / texels).toFixed(1) : 0, fill };
}

// One chart at a time. A mesh's charts sit on different shelves, so one pyramid
// over the mesh's bounding box would be the whole atlas.
function pushPullMesh(size, ids, rgb, mask, id, s) {
  const seen = new Uint8Array(size * size);
  const qx = new Int32Array(s.n), qy = new Int32Array(s.n);
  const nbr = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) {
    const p0 = y * size + x;
    if (seen[p0] || ids[p0] !== id) continue;
    let qh = 0, qt = 0;
    seen[p0] = 1;
    qx[qt] = x; qy[qt] = y; qt++;
    let x0 = x, y0 = y, x1 = x + 1, y1 = y + 1;
    while (qh < qt) {
      const cx = qx[qh], cy = qy[qh]; qh++;
      if (cx < x0) x0 = cx; if (cy < y0) y0 = cy;
      if (cx + 1 > x1) x1 = cx + 1; if (cy + 1 > y1) y1 = cy + 1;
      for (const [dx, dy] of nbr) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const q = ny * size + nx;
        if (seen[q] || ids[q] !== id) continue;
        seen[q] = 1;
        qx[qt] = nx; qy[qt] = ny; qt++;
      }
    }
    pushPull(size, ids, rgb, mask, id, { x0, y0, x1, y1 });
  }
}

function pushPull(size, ids, rgb, mask, id, s) {
  const w = s.x1 - s.x0, h = s.y1 - s.y0;
  if (w < 1 || h < 1) return;
  const cs = [new Float32Array(w * h * 3)];
  const as = [new Float32Array(w * h)];
  const ws = [w], hs = [h];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = (s.y0 + y) * size + (s.x0 + x);
    if (ids[si] !== id || mask[si] < 128) continue;
    const p = y * w + x;
    as[0][p] = 1;
    cs[0][p * 3] = rgb[si * 3]; cs[0][p * 3 + 1] = rgb[si * 3 + 1]; cs[0][p * 3 + 2] = rgb[si * 3 + 2];
  }
  let cw = w, ch = h;
  while (cw > 1 || ch > 1) {
    const nw = Math.max(1, cw >> 1), nh = Math.max(1, ch >> 1);
    const nc = new Float32Array(nw * nh * 3), na = new Float32Array(nw * nh);
    const pc = cs[cs.length - 1], pa = as[as.length - 1];
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = (x << 1) + dx, sy = (y << 1) + dy;
        if (sx >= cw || sy >= ch) continue;
        const sp = sy * cw + sx, aw = pa[sp];
        if (aw <= 0) continue;
        r += pc[sp * 3] * aw; g += pc[sp * 3 + 1] * aw; b += pc[sp * 3 + 2] * aw; a += aw;
      }
      const dp = y * nw + x;
      if (a > 0) { na[dp] = 1; nc[dp * 3] = r / a; nc[dp * 3 + 1] = g / a; nc[dp * 3 + 2] = b / a; }
    }
    cs.push(nc); as.push(na); ws.push(nw); hs.push(nh);
    cw = nw; ch = nh;
  }
  for (let L = cs.length - 2; L >= 0; L--) {
    const fw = ws[L], fh = hs[L], cw2 = ws[L + 1], ch2 = hs[L + 1];
    const fc = cs[L], fa = as[L], cc = cs[L + 1], ca = as[L + 1];
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const p = y * fw + x;
      if (fa[p] > 0) continue;
      const sx = Math.min(cw2 - 1, x >> 1), sy = Math.min(ch2 - 1, y >> 1);
      const sp = sy * cw2 + sx;
      if (ca[sp] <= 0) continue;
      fa[p] = 1;
      fc[p * 3] = cc[sp * 3]; fc[p * 3 + 1] = cc[sp * 3 + 1]; fc[p * 3 + 2] = cc[sp * 3 + 2];
    }
  }
  const fc = cs[0], fa = as[0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const si = (s.y0 + y) * size + (s.x0 + x);
    if (ids[si] !== id || mask[si] >= 128) continue;
    const p = y * w + x;
    if (fa[p] <= 0) continue;
    rgb[si * 3] = fc[p * 3]; rgb[si * 3 + 1] = fc[p * 3 + 1]; rgb[si * 3 + 2] = fc[p * 3 + 2];
    mask[si] = 255;
  }
}

function featherMask(size, ids, mask, feather) {
  const dist = new Int16Array(size * size);
  dist.fill(-1);
  const qx = new Int32Array(size * size), qy = new Int32Array(size * size);
  let qh = 0, qt = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = y * size + x, id = ids[p];
    if (!id || !feather[id - 1] || mask[p] >= 128) continue;
    dist[p] = 0; qx[qt] = x; qy[qt] = y; qt++;
  }
  const nbr = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (qh < qt) {
    const x = qx[qh], y = qy[qh], p = y * size + x, d = dist[p];
    qh++;
    if (d >= 12) continue;
    const id = ids[p];
    for (const [dx, dy] of nbr) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const q = ny * size + nx;
      if (dist[q] >= 0 || ids[q] !== id) continue;
      dist[q] = d + 1; qx[qt] = nx; qy[qt] = ny; qt++;
    }
  }
  for (let p = 0; p < dist.length; p++) {
    const d = dist[p];
    if (d <= 0 || d > 12 || mask[p] < 128) continue;
    const t = d / 12;
    const sm = t * t * (3 - 2 * t);
    mask[p] = Math.round(255 * sm);
  }
}

function dilateColour(size, rgb, mask) {
  const has = new Uint8Array(size * size);
  for (let p = 0; p < has.length; p++) if (mask[p] > 0) has[p] = 1;
  const nbr = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let iter = 0; iter < 4; iter++) {
    const add = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = y * size + x;
      if (has[p]) continue;
      for (const [dx, dy] of nbr) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const q = ny * size + nx;
        if (!has[q]) continue;
        add.push(p, rgb[q * 3], rgb[q * 3 + 1], rgb[q * 3 + 2]);
        break;
      }
    }
    for (let i = 0; i < add.length; i += 4) {
      const p = add[i];
      has[p] = 1;
      rgb[p * 3] = add[i + 1]; rgb[p * 3 + 1] = add[i + 2]; rgb[p * 3 + 2] = add[i + 3];
    }
  }
}
