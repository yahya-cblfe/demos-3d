// Photo projection: the real photographs become the surface of the 3D model.
//
// Each real photo has a camera fitted to it (a room `view`). From that camera the photo is projected
// onto whatever geometry it sees, like a slide projector standing where the photographer stood. From
// that same viewpoint the 3D then shows the photo's own pixels, so it is identical to the photo by
// construction; a few steps away it still looks photographic, because the pixels sit on real 3D
// surfaces and move with them. Surfaces no photo sees keep their modelled material.
//
// How: one depth picture of the scene is rendered from each photo's camera (what that camera can
// see, as for a shadow map). Every lit material gets a few extra shader lines that, per pixel, look
// up each photo the pixel is visible in and blend the photo colours in by a weight (inside the frame,
// not hidden behind something, soft at the frame edges, stronger when the surface faces the photo's
// camera). Photos are packed side by side into one atlas texture and their depth pictures into
// another, so the cost is two texture look-ups per photo regardless of how many materials there are.
//
// createPhotoProjector({ THREE, scene, renderer, invalidate }) -> { add, clear, setMix, count }
//   add({ url, pos, look, fov, aspect? }) : Promise  project one photo from one fitted camera
//   setMix(0..1)                                      fade between modelled look (0) and photos (1)
const MAX = 8;   // photos per room (atlas slots)

export function createPhotoProjector({ THREE, scene, renderer, invalidate }) {
  const SLOT = 1024;                                    // each photo is drawn into a SLOT x SLOT cell
  const atlasCanvas = document.createElement('canvas'); atlasCanvas.width = SLOT * MAX; atlasCanvas.height = SLOT;
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.colorSpace = THREE.NoColorSpace;                // photo pixels go to the screen untouched
  atlas.minFilter = THREE.LinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.generateMipmaps = false;
  const depthRT = new THREE.WebGLRenderTarget(SLOT * MAX, SLOT, { depthBuffer: true });
  depthRT.depthTexture = new THREE.DepthTexture(SLOT * MAX, SLOT);
  depthRT.depthTexture.type = THREE.UnsignedIntType;
  depthRT.texture.minFilter = depthRT.texture.magFilter = THREE.NearestFilter;

  const U = {
    uPhotoMap: { value: atlas }, uPhotoDepth: { value: depthRT.depthTexture },
    uPhotoVP: { value: Array.from({ length: MAX }, () => new THREE.Matrix4()) },
    uPhotoEye: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) },
    uPhotoN: { value: 0 }, uPhotoMix: { value: 1 }, uPhotoSolo: { value: 0 }, uPhotoFeather: { value: 0.12 }, uPhotoMask: { value: 0 },
    uPhotoExposure: { value: 1 }, uPhotoNeutral: { value: 0 },   // the renderer's exposure and whether its tone curve is 'neutral' (see sync)
  };
  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const cams = [];
  const patched = new Set();

  function patch(mat) {
    if (patched.has(mat) || mat.onBeforeCompile?.photoPatch || !(mat.isMeshStandardMaterial || mat.isMeshBasicMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial)) return;
    patched.add(mat);
    const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      // a moving part (a door leaf) is projected in the pose it had when the photo was taken
      sh.uniforms.uPhotoRest = { value: this.photoRest || new THREE.Matrix4() };
      sh.uniforms.uPhotoUseRest = { value: this.photoRest ? 1 : 0 };
      sh.vertexShader = sh.vertexShader
        .replace('void main() {', `uniform mat4 uPhotoVP[${MAX}];\nuniform mat4 uPhotoRest;\nuniform float uPhotoUseRest;\nvarying vec4 vPhotoClip[${MAX}];\nvarying vec3 vPhotoW;\nvarying vec3 vPhotoNrm;\nvoid main() {`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 ppw = vec4(transformed, 1.0);
            vec3 ppn = normal;
            #ifdef USE_INSTANCING
              ppw = instanceMatrix * ppw; ppn = mat3(instanceMatrix) * ppn;
            #endif
            mat4 ppm = uPhotoUseRest > 0.5 ? uPhotoRest : modelMatrix;
            ppw = ppm * ppw; vPhotoW = ppw.xyz; vPhotoNrm = normalize(mat3(ppm) * ppn);
            for (int i = 0; i < ${MAX}; i++) vPhotoClip[i] = uPhotoVP[i] * ppw; }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', `uniform sampler2D uPhotoMap; uniform sampler2D uPhotoDepth; uniform vec3 uPhotoEye[${MAX}]; uniform int uPhotoN; uniform float uPhotoMix; uniform float uPhotoSolo; uniform float uPhotoFeather; uniform float uPhotoMask; uniform float uPhotoExposure; uniform float uPhotoNeutral;
          varying vec4 vPhotoClip[${MAX}]; varying vec3 vPhotoW; varying vec3 vPhotoNrm;\nvoid main() {`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          if (uPhotoMix > 0.0 && uPhotoN > 0) {
            vec3 acc = vec3(0.0); float wsum = 0.0; float cover = 0.0;
            vec3 nrm = normalize(vPhotoNrm) * (gl_FrontFacing ? 1.0 : -1.0);
            for (int i = 0; i < ${MAX}; i++) {
              if (i >= uPhotoN) break;
              vec4 c = vPhotoClip[i];
              if (c.w <= 0.0) continue;
              vec3 p = c.xyz / c.w;
              if (abs(p.x) >= 1.0 || abs(p.y) >= 1.0) continue;
              vec2 uv = p.xy * 0.5 + 0.5;
              vec2 auv = vec2((float(i) + uv.x) / float(${MAX}), uv.y);
              float seen = texture2D(uPhotoDepth, auv).r;
              float mine = p.z * 0.5 + 0.5;
              if (mine > seen + 0.0012) continue;                                   // hidden from that photo
              float border = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
              float facing = max(0.0, dot(nrm, normalize(uPhotoEye[i] - vPhotoW)));
              // How far the visitor is from seeing this point as the photo saw it:
              // 1 - cos of the angle between the visitor's ray and the photo's ray, plus 0.1 per square metre between
              // the visitor and the place the photo was taken (a photo taken 20 cm further along the same line of
              // sight has the same angle everywhere, and ghosted at half strength without this).
              float align = max(0.0, dot(normalize(cameraPosition - vPhotoW), normalize(uPhotoEye[i] - vPhotoW)));
              vec3 apart = cameraPosition - uPhotoEye[i];
              float off = 1.0 - align + 0.1 * dot(apart, apart);
              // A photo is shown only near its own viewpoint: full within about 15 cm (or 4 degrees), gone by about
              // 55 cm (14 degrees), where the modelled room takes over. Measured on Doble Standard, 12 Nov 2026:
              // blending every photo everywhere left the other photos as ghosts at each viewpoint (88-94) and double
              // cushions in between; this gives 99-100 at every viewpoint and a clean modelled room elsewhere.
              // Standing there, the photo covers what it saw whatever the slope, almost to its frame.
              // Its frame fades into the modelled room over uPhotoFeather of the picture (wide when the visitor looks
              // around freely, so no hard rectangle shows; 0.03 when the screen is exactly the photo's frame).
              // solo (cross-view test): one photo at full strength from anywhere, grazing surfaces and borders faded.
              float near = mix(1.0 - smoothstep(0.003, 0.03, off), 1.0, uPhotoSolo);
              float q = mix(smoothstep(0.0, uPhotoFeather, border), smoothstep(0.0, 0.05, border) * (0.15 + 0.85 * facing), uPhotoSolo);
              float w = q * q * near;
              cover += w;
              off += 0.0003;
              w *= mix(1.0 / (off * off), 1.0, uPhotoSolo);   // the nearest photo wins outright
              acc += texture2D(uPhotoMap, auv).rgb * w; wsum += w;
            }
            if (wsum > 0.0) {
              vec3 pc = acc / wsum;
              // tools: paint flat magenta where a photo covers, so a test can read the covered area off the picture
              if (uPhotoMask > 0.5) pc = vec3(0.7, 0.0, 0.7);
              #if !defined( TONE_MAPPING )
                // This pass draws into a linear buffer that is exposed, tone-mapped and encoded later (a mirror,
                // or the screen-space shading pass). Hand over the colour that will come out as the photo's:
                // decode sRGB, undo the 'neutral' tone curve where that is the one in use, undo the exposure.
                pc = mix(pc / 12.92, pow((pc + 0.055) / 1.055, vec3(2.4)), step(0.04045, pc));
                if (uPhotoNeutral > 0.5) {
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
                pc /= max(uPhotoExposure, 1e-3);
              #endif
              // solo and mask (tests): a pixel is the photo or the model, never a blend of the two
              float show = clamp(cover * 4.0, 0.0, 1.0);
              if (uPhotoSolo > 0.5 || uPhotoMask > 0.5) show = step(0.5, show);
              gl_FragColor.rgb = mix(gl_FragColor.rgb, pc, uPhotoMix * show);
            }
          }`);
    };
    mat.onBeforeCompile.photoPatch = true;   // a copy that carries this hook over is already patched
    mat.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|photo-projector'; };
    mat.needsUpdate = true;
  }
  const patchAll = () => scene.traverse((o) => {
    if (!o.isMesh || o.userData.noPhoto) return;
    if (o.userData.photoRest && !o.userData.photoOwnMat && !Array.isArray(o.material)) {   // its own material, so it can carry its own rest pose
      const src = o.material; o.material = src.clone(); o.material.defines = { ...o.material.defines, ...src.defines }; o.material.onBeforeCompile = src.onBeforeCompile; o.material.customProgramCacheKey = src.customProgramCacheKey;   // clone() drops the shader hooks and custom defines (wood grain)
      o.material.photoRest = o.userData.photoRest; o.userData.photoOwnMat = true;
    }
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) patch(m);
  });

  // what each photo's camera can see: scene depth from that camera, one atlas cell per photo
  function renderDepth(opts) {
    const keepRT = renderer.getRenderTarget(), keepAuto = renderer.autoClear, keepMix = U.uPhotoMix.value, keepSM = renderer.shadowMap.autoUpdate;
    const vp = new THREE.Vector4(), sc = new THREE.Vector4(); renderer.getViewport(vp); renderer.getScissor(sc); const st = renderer.getScissorTest();
    // the materials must not read the depth atlas while it is being drawn into (feedback loop)
    const keepN = U.uPhotoN.value; U.uPhotoN.value = 0; U.uPhotoDepth.value = blank;
    U.uPhotoMix.value = 0; renderer.shadowMap.autoUpdate = false;
    // photo-atlas: the baker passes { forBake: true }. setRenderTarget copies the target's scissorTest,
    // so the renderer flag alone does not scissor the clear, and each photo would wipe the whole atlas.
    if (opts && opts.forBake) depthRT.scissorTest = true;
    renderer.setRenderTarget(depthRT); renderer.autoClear = false; renderer.setScissorTest(true);
    cams.forEach((cam, i) => {
      depthRT.viewport.set(i * SLOT, 0, SLOT, SLOT); depthRT.scissor.set(i * SLOT, 0, SLOT, SLOT);
      renderer.setRenderTarget(depthRT);
      renderer.clear(true, true, false);
      renderer.render(scene, cam);
    });
    depthRT.viewport.set(0, 0, SLOT * MAX, SLOT); depthRT.scissor.set(0, 0, SLOT * MAX, SLOT);
    renderer.setRenderTarget(keepRT); renderer.autoClear = keepAuto; renderer.setScissorTest(st); renderer.setViewport(vp); renderer.setScissor(sc);
    U.uPhotoMix.value = keepMix; renderer.shadowMap.autoUpdate = keepSM; U.uPhotoN.value = keepN; U.uPhotoDepth.value = depthRT.depthTexture;
  }

  // up: the photo camera's up vector (carries its slight roll); view: { fullW, fullH, offsetX, offsetY, W, H } for a
  // perspective-corrected photo (a level camera whose frame is shifted up or down), as three's setViewOffset
  async function add({ url, pos, look, fov, aspect, up, view }) {
    if (cams.length >= MAX) throw new Error(`photo projector: at most ${MAX} photos`);
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('cannot load ' + url)); im.src = url; });
    const i = cams.length;
    const cam = new THREE.PerspectiveCamera(fov, aspect || img.width / img.height, 0.08, 40);
    cam.position.set(...pos); if (up) cam.up.set(...up); cam.lookAt(...look);
    if (view) cam.setViewOffset(view.fullW, view.fullH, view.offsetX, view.offsetY, view.W, view.H);
    cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    cams.push(cam);
    const g = atlasCanvas.getContext('2d');
    // the canvas texture is flipped on upload, so drawing the photo upright puts its top at uv.y = 1
    g.drawImage(img, i * SLOT, 0, SLOT, SLOT);
    atlas.needsUpdate = true;
    U.uPhotoVP.value[i].multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uPhotoEye.value[i].copy(cam.position);
    U.uPhotoN.value = cams.length;
    patchAll(); renderDepth(); invalidate();
    return i;
  }
  return {
    add, count: () => cams.length, active: () => U.uPhotoN.value > 0 && U.uPhotoMix.value > 0,
    // photo-atlas: read-only sampler for the bake. Same textures and matrices the projector draws with.
    sampler: () => ({ map: U.uPhotoMap.value, depth: U.uPhotoDepth.value, vp: U.uPhotoVP.value, eye: U.uPhotoEye.value, n: U.uPhotoN.value, max: MAX, slot: SLOT, bias: 0.0012 }),
    // photo-atlas: redraw the depth atlas after hidden walls are shown. refresh() also re-patches materials.
    renderDepth,
    // call before drawing: tells the shader how the renderer will expose and tone-map a linear buffer afterwards
    sync: () => { U.uPhotoExposure.value = renderer.toneMappingExposure; U.uPhotoNeutral.value = renderer.toneMapping === THREE.NeutralToneMapping ? 1 : 0; }, refresh: () => { patchAll(); renderDepth(); invalidate(); },
    setMix: (v) => { U.uPhotoMix.value = v; invalidate(); },
    setSolo: (on) => { U.uPhotoSolo.value = on ? 1 : 0; invalidate(); },
    setFeather: (f) => { U.uPhotoFeather.value = f; invalidate(); },
    setMask: (on) => { U.uPhotoMask.value = on ? 1 : 0; invalidate(); },
    clear: () => { cams.length = 0; U.uPhotoN.value = 0; invalidate(); },
  };
}
