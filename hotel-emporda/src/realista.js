// Realista mode: GTAO, a little bloom, SMAA, then AgX via OutputPass.
// Built only when the visitor turns it on (or ?realista=1), so the default
// path stays a single forward render for phones.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createRealista(renderer, scene, camera, { coarse = false, gtao: withGtao = true } = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const size = new THREE.Vector2();
  renderer.getSize(size);

  // gtao: false (the room viewer, which keeps the pass off since 13 Nov 2026): the pass is not built at all. A
  // disabled pass is skipped by the composer, so the picture is the same, but building it allocated its normal,
  // depth, occlusion and denoise targets at the full drawing size (about 38 MB at 2049x1152) and resized them
  // with the window. A stand-in keeps fx.gtao.enabled writable for the caller.
  let gtao = { enabled: false };
  if (withGtao) {
  gtao = new GTAOPass(scene, camera, size.x, size.y); 
   // Reduce GTAO intensity for phones to avoid GPU overuse, while maintaining depth feel
   gtao.blendIntensity = coarse ? 0.5 : 0.8;
  gtao.output = GTAOPass.OUTPUT.Default;
  // soft contact, not a black vignette: the hotel photos have gentle corners
  gtao.blendIntensity = coarse ? 0.5 : 0.62;
  gtao.updateGtaoMaterial({
    radius: 0.42,
    distanceExponent: 1.15,
    thickness: 0.8,
    scale: 0.85,
    samples: coarse ? 8 : 16,
    distanceFallOff: 0.45,
    screenSpaceRadius: false,
  });
  composer.addPass(gtao);
  }

  // threshold sits above sunlit white cloth so only lamps and sharp
  // highlights bloom. strength stays low: a glow, not a haze.
const bloom = new UnrealBloomPass(size.clone(), coarse ? 0.08 : 0.15, 0.4, 1.0);
composer.addPass(bloom);

  const pr = renderer.getPixelRatio();
  // Enable SMAA only on non‑coarse devices
  if (!coarse) composer.addPass(new SMAAPass(Math.max(1, size.x * pr), Math.max(1, size.y * pr)));
  composer.addPass(new OutputPass());

  function setSize(w, h) {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
  return { composer, setSize, gtao, bloom };
}

/**
 * Light GTAO for the default inside view. No bloom, 8 samples. Phones stay on the forward path.
 * Only a fallback for rooms without a baked occlusion map. scale: resolution of
 * the occlusion buffers (and their normal/depth pre-pass) relative to the frame;
 * the soft result is upsampled in the blend.
 */
export function createAO(renderer, scene, camera, { scale = 0.5 } = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const size = new THREE.Vector2();
  renderer.getSize(size);
  const gtao = new GTAOPass(scene, camera, size.x, size.y);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.42;
  gtao.updateGtaoMaterial({
    radius: 0.32,
    distanceExponent: 1.15,
    thickness: 0.75,
    scale: 0.7,
    samples: 8,
    distanceFallOff: 0.5,
    screenSpaceRadius: false,
  });
  composer.addPass(gtao);
  composer.addPass(new OutputPass());
  function setSize(w, h) {
    const pr = renderer.getPixelRatio();
    composer.setPixelRatio(pr);
    composer.setSize(w, h);           // sizes every pass to the full frame...
    gtao.setSize(Math.max(1, Math.round(w * pr * scale)), Math.max(1, Math.round(h * pr * scale)));  // ...then AO back down
  }
  return { composer, setSize, gtao };
}

