// Walking from the geometry itself (docs/INTERIORS_V2.md, part 5).
//
// The walkable floor is not drawn by hand. The room is photographed once from straight above with a
// tiny shader that writes the height of the highest thing under each 5 cm square (ceiling, doors and
// other moving parts hidden; walls forced visible). A square is free when there is floor under it and
// nothing higher than a step stands on it; free squares closer than `clearance` to anything else are
// dropped, so a person keeps a body's width from walls and furniture. What can be reached from the
// start point by stepping square to square is the walkable floor. One draw, no ray tests, so it is
// instant even for a restaurant full of chairs, and it can be redone whenever furniture moves.
//
// createNav({ THREE, renderer, scene, root }) -> nav
//   nav.build({ start: [[x, z], ...], hide: [objects], show: [objects] })   start: where a visitor stands first
//   nav.has(x, z)            can a person stand here?
//   nav.nearest(x, z, r=3)   nearest standable point, or null
//   nav.clear(ax, az, bx, bz) is the straight line between two points walkable all the way?
//   nav.path(ax, az, bx, bz)  a walkable polyline between two points ([[x, z], ...]) or null
//   nav.area()               reachable floor in square metres
export function createNav({ THREE, renderer, scene, root, px = 0.05, clearance = 0.12, maxStep = 0.12, headroom = 1.75 }) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vY;
      void main() {
        #include <begin_vertex>
        #include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vY = (modelMatrix * wp).y;
      }`,
    fragmentShader: `varying float vY;
      void main() { gl_FragColor = vec4(clamp(vY / 4.0, 0.0, 1.0), 1.0, 0.0, 1.0); }`,   // r: height / 4 m, g: something is here
  });
  let G = null;   // { x0, z1, w, h, reach: Uint8Array, free: Uint8Array }
  const idx = (x, z) => {
    if (!G) return -1;
    const i = Math.floor((x - G.x0) / px), j = Math.floor((G.z1 - z) / px);
    return i < 0 || j < 0 || i >= G.w || j >= G.h ? -1 : j * G.w + i;
  };
  const at = (k) => [G.x0 + ((k % G.w) + 0.5) * px, G.z1 - (Math.floor(k / G.w) + 0.5) * px];

  function build({ start = [], hide = [], show = [] } = {}) {
    root.updateMatrixWorld(true);
    // extent: the floors
    const box = new THREE.Box3();
    root.traverse((o) => { if (o.isMesh && o.userData.floor) box.expandByObject(o); });
    if (box.isEmpty()) { G = null; return null; }
    const x0 = box.min.x - 0.2, x1 = box.max.x + 0.2, z0 = box.min.z - 0.2, z1 = box.max.z + 0.2;
    const w = Math.min(2048, Math.ceil((x1 - x0) / px)), h = Math.min(2048, Math.ceil((z1 - z0) / px));
    const cam = new THREE.OrthographicCamera(-(w * px) / 2, (w * px) / 2, (h * px) / 2, -(h * px) / 2, 0.01, 30);
    cam.position.set(x0 + (w * px) / 2, headroom + 20, z1 - (h * px) / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, 0, cam.position.z);
    cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    // only what a person would bump into: hide what is above head height (it would otherwise read as an obstacle)
    // and what moves out of the way
    const saved = [];
    const set = (o, v) => { if (o && o.visible !== v) { saved.push([o, o.visible]); o.visible = v; } };
    for (const c of scene.children) if (c !== root) set(c, false);
    for (const o of hide) set(o, false);
    for (const o of show) set(o, true);
    root.traverse((o) => {
      if (o.isSprite || o.isLine || o.isPoints || o.userData.noWalkBlock) set(o, false);
      else if (o.isMesh && !o.userData.floor) {
        // things wholly above head height (wall cabinets are not: they start lower) do not block
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const minY = o.isInstancedMesh ? -1 : o.geometry.boundingBox.min.clone().applyMatrix4(o.matrixWorld).y;
        const b = new THREE.Box3().setFromObject(o);
        if (b.min.y > headroom && minY > headroom) set(o, false);
      }
    });
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true });
    const keep = { rt: renderer.getRenderTarget(), ov: scene.overrideMaterial, bg: scene.background, auto: renderer.shadowMap.autoUpdate, need: renderer.shadowMap.needsUpdate, clr: new THREE.Color(), a: renderer.getClearAlpha() };
    renderer.getClearColor(keep.clr);
    scene.overrideMaterial = mat; scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    renderer.render(scene, cam);
    const buf = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    renderer.setRenderTarget(keep.rt); renderer.setClearColor(keep.clr, keep.a);
    scene.overrideMaterial = keep.ov; scene.background = keep.bg; renderer.shadowMap.autoUpdate = keep.auto; renderer.shadowMap.needsUpdate = keep.need;
    for (const [o, v] of saved) o.visible = v;
    rt.dispose();
    // readPixels rows run bottom to top: row 0 is the +z edge, which is what idx() assumes (j from z1 downwards)
    const blocked = new Uint8Array(w * h);
    for (let k = 0; k < w * h; k++) blocked[k] = buf[k * 4 + 1] < 128 || (buf[k * 4] / 255) * 4.0 > maxStep ? 1 : 0;
    // keep a body's width from everything: grow the blocked squares by `clearance`
    const r = Math.max(1, Math.round(clearance / px)), tmp = new Uint8Array(w * h), free = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let b = 0; for (let d = -r; d <= r && !b; d++) { const ii = i + d; b = ii < 0 || ii >= w ? 1 : blocked[j * w + ii]; } tmp[j * w + i] = b; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let b = 0; for (let d = -r; d <= r && !b; d++) { const jj = j + d; b = jj < 0 || jj >= h ? 1 : tmp[jj * w + i]; } free[j * w + i] = b ? 0 : 1; }
    G = { x0, z1, w, h, free, reach: new Uint8Array(w * h) };
    // what can be reached from where the visitor starts
    const queue = [];
    for (const [sx, sz] of start) {
      let k = idx(sx, sz);
      if (k < 0 || !free[k]) { const n = nearestIn(free, sx, sz, 1.5); k = n ? idx(n[0], n[1]) : -1; }
      if (k >= 0 && !G.reach[k]) { G.reach[k] = 1; queue.push(k); }
      if (queue.length) break;   // one start: everything else must be reachable from it
    }
    for (let q = 0; q < queue.length; q++) {
      const k = queue[q], i = k % w, j = (k - i) / w;
      if (i > 0 && free[k - 1] && !G.reach[k - 1]) { G.reach[k - 1] = 1; queue.push(k - 1); }
      if (i < w - 1 && free[k + 1] && !G.reach[k + 1]) { G.reach[k + 1] = 1; queue.push(k + 1); }
      if (j > 0 && free[k - w] && !G.reach[k - w]) { G.reach[k - w] = 1; queue.push(k - w); }
      if (j < h - 1 && free[k + w] && !G.reach[k + w]) { G.reach[k + w] = 1; queue.push(k + w); }
    }
    G.count = queue.length;
    return G;
  }
  function nearestIn(mask, x, z, radius) {
    if (!G) return null;
    const i0 = Math.floor((x - G.x0) / px), j0 = Math.floor((G.z1 - z) / px), R = Math.ceil(radius / px);
    let best = -1, bestD = Infinity;
    for (let rr = 0; rr <= R && best < 0; rr += 1) {
      for (let j = j0 - rr; j <= j0 + rr; j++) for (let i = i0 - rr; i <= i0 + rr; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== rr || i < 0 || j < 0 || i >= G.w || j >= G.h) continue;
        const k = j * G.w + i;
        if (mask[k]) { const d = (i - i0) ** 2 + (j - j0) ** 2; if (d < bestD) { bestD = d; best = k; } }
      }
    }
    return best < 0 ? null : at(best);
  }
  const has = (x, z) => { const k = idx(x, z); return k >= 0 && G.reach[k] === 1; };
  const nearest = (x, z, radius = 3) => (has(x, z) ? [x, z] : nearestIn(G ? G.reach : null, x, z, radius));
  function clear(ax, az, bx, bz) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (px * 0.8)));
    for (let s = 0; s <= n; s++) if (!has(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n)) return false;
    return true;
  }
  // breadth-first on the reachable squares, then pulled straight wherever the line of sight is walkable
  function path(ax, az, bx, bz) {
    if (!G) return null;
    const A = nearest(ax, az), B = nearest(bx, bz);
    if (!A || !B) return null;
    const s = idx(A[0], A[1]), t = idx(B[0], B[1]);
    const prev = new Int32Array(G.w * G.h).fill(-1); prev[s] = s;
    const queue = [s];
    for (let q = 0; q < queue.length && prev[t] < 0; q++) {
      const k = queue[q], i = k % G.w, j = (k - i) / G.w;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= G.w || jj >= G.h) continue;
        const n = jj * G.w + ii;
        if (G.reach[n] && prev[n] < 0) { prev[n] = k; queue.push(n); }
      }
    }
    if (prev[t] < 0) return null;
    const pts = [];
    for (let k = t; k !== s; k = prev[k]) pts.push(at(k));
    pts.push(at(s)); pts.reverse();
    const out = [pts[0]];
    for (let a = 0; a < pts.length - 1;) {
      let b = pts.length - 1;
      while (b > a + 1 && !clear(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b = a + Math.max(1, Math.floor((b - a) / 2));
      out.push(pts[b]); a = b;
    }
    return out;
  }
  return { build, has, nearest, clear, path, ready: () => !!G, area: () => (G ? G.count * px * px : 0), grid: () => G };
}
