// Hotel Empordà, site v3: behaviour. No dependencies.
// One passive scroll listener queues one animation frame; that frame only reads scrollY (every position it needs was
// measured beforehand, on load and resize) and writes transforms, classes and, when a frame index changes, one
// drawImage per visible canvas. Nothing reads layout while scrolling.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const root = document.documentElement;
  root.classList.add('ok');   // site.js runs: the CSS safety that shows everything after 3 s (if this file never arrives) stands down
  const BOOK = 'https://reservations.hotelemporda.com/hotelemporda.com/es/availability?1=1';
  const LANGS = ['es', 'ca', 'en'];
  const coarse = matchMedia('(pointer: coarse)').matches;
  const narrow = matchMedia('(max-width: 760px)').matches;
  // a phone, upright or on its side (the same test as the CSS that hides the dock)
  const phone = matchMedia('(max-width: 760px), (max-height: 500px)').matches;
  let lang = LANGS.includes(root.lang) ? root.lang : 'es';

  // ---------------- language ----------------
  // Spanish is the markup itself: read it once, so the three languages have the same keys.
  const ES = {};
  for (const el of $$('[data-t]')) if (!(el.dataset.t in ES)) ES[el.dataset.t] = el.textContent;
  for (const [attr, key] of [['aria-label', 'tAria'], ['alt', 'tAlt'], ['title', 'tTitle']])
    for (const el of $$(`[data-t-${key.slice(1).toLowerCase()}]`)) if (!(el.dataset[key] in ES)) ES[el.dataset[key]] = el.getAttribute(attr) || '';
  ES.title = document.title; ES.desc = $('meta[name="description"]').content;
  Object.assign(ES, window.I18N?.es || {});
  if (coarse) for (const el of $$('[data-t="turnHint"]')) el.dataset.t = 'turnHintTouch';

  function setLang(l, remember) {
    lang = LANGS.includes(l) ? l : 'es';
    const D = { ...ES, ...(lang === 'es' ? {} : window.I18N?.[lang] || {}) };
    root.lang = lang;
    // a word joiner after a hyphen inside a word: Catalan "obre-la", "dorm-hi" never break at the hyphen
    for (const el of $$('[data-t]')) if (D[el.dataset.t] != null) el.textContent = D[el.dataset.t].replace(/(\p{L})-(\p{L})/gu, '$1-⁠$2');
    for (const el of $$('[data-t-aria]')) if (D[el.dataset.tAria] != null) el.setAttribute('aria-label', D[el.dataset.tAria]);
    for (const el of $$('[data-t-alt]')) if (D[el.dataset.tAlt] != null) el.alt = D[el.dataset.tAlt];
    for (const el of $$('[data-t-title]')) if (D[el.dataset.tTitle] != null) el.title = D[el.dataset.tTitle];
    document.title = D.title; $('meta[name="description"]').content = D.desc;
    for (const b of $$('.langs button')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    if (remember) { try { localStorage.setItem('hotel-emporda-lang', lang); } catch { /* storage blocked: the choice lasts this visit */ } }
    root.classList.remove('xl');
    measureSoon();
  }
  for (const b of $$('.langs button')) b.addEventListener('click', () => setLang(b.dataset.lang, true));

  // ---------------- booking links and the room pickers ----------------
  for (const a of $$('a[data-book]')) a.href = BOOK + (a.dataset.book || '');
  const pickers = $$('[data-pick]');
  // Doble Standard and "all rooms" share the plain link, so the pickers follow each other by position, not value
  for (const s of pickers) s.addEventListener('change', () => {
    for (const o of pickers) o.selectedIndex = s.selectedIndex;
    for (const o of pickers) { const a = o.parentElement.querySelector('a[data-book]'); if (a) a.href = BOOK + s.value; }
  });

  // ---------------- frame sequences (the story on phones, the room turntables everywhere) ----------------
  // Frames load coarse to fine (every 8th, then 4th, 2nd, all), at most 6 at a time, the story first.
  // A canvas always draws the nearest frame that has arrived, so scrubbing works from the first few.
  const queue = []; let inFlight = 0;
  function pump() {
    while (inFlight < 6 && queue.length) {
      const { seq, i } = queue.shift();
      if (seq.imgs[i]) continue;
      const img = new Image(); img.decoding = 'async'; seq.imgs[i] = img; inFlight++;
      // arrived = downloaded AND decoded: drawing an undecoded picture decodes it on the spot and stalls the page
      const arrived = () => { inFlight--; seq.ok[i] = true; seq.dirty = true; ask(); pump(); };
      img.onload = () => { if (img.decode) img.decode().then(arrived, arrived); else arrived(); };
      img.onerror = () => { inFlight--; pump(); };
      img.src = seq.src(i);
    }
  }
  // skip(i): frames never fetched (nearest() draws the closest one that is)
  function makeSeq(n, src, step = 1, skip = null, win = 0) { return { n, src, step, skip, win, imgs: [], ok: [], cur: -1, dirty: true, started: false }; }
  function loadSeq(seq, front = false) {
    if (seq.started) return; seq.started = true;
    const order = [];
    for (const stride of [8, 4, 2, 1]) for (let i = 0; i < seq.n; i += stride * seq.step) if (!order.includes(i) && !seq.skip?.(i)) order.push(i);
    const tasks = order.map((i) => ({ seq, i }));
    if (front) queue.unshift(...tasks); else queue.push(...tasks);
    pump();
  }
  function nearest(seq, i) {
    for (let d = 0; d < seq.n; d++) { if (seq.ok[i - d]) return i - d; if (seq.ok[i + d]) return i + d; }
    return -1;
  }
  const DPR = Math.min(devicePixelRatio || 1, 2);
  function fitCanvas(c) {
    const w = Math.round(c.clientWidth * DPR), h = Math.round(c.clientHeight * DPR);
    if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; return true; }
    return false;
  }
  // Phones (18 Nov 2026, owner: "on phone the reconstruction still lags"). Two causes, both in how a frame reached
  // the canvas:
  //  - a phone drops the decoded pixels of pictures it has not painted for a while, so drawImage(<img>) decoded the
  //    file again inside the scroll frame (tens of ms each). Frames are now drawn from ImageBitmaps, which stay
  //    decoded: a window of them around the frame on screen is made ahead of time, off the scroll frame, and the
  //    ones far behind are closed (WINDOW of 520x650 bitmaps is ~30 MB, all of them would be ~110 MB);
  //  - the story has ~75 pictures for five screens of scroll, so it moved in steps. Between two pictures it now
  //    shows the blend of both (mix: true), so the building grows and turns continuously.
  const BITMAPS = 'createImageBitmap' in window;
  function warm(seq, k) {
    if (!BITMAPS) return;
    seq.bm ||= new Map(); seq.making ||= new Set();
    const st = seq.step || 1, WINDOW = seq.win || 11;
    for (let d = 0; d <= WINDOW; d++) for (const j of d ? [k + d * st, k - d * st] : [k]) {
      if (j < 0 || j >= seq.n || !seq.ok[j] || seq.bm.has(j) || seq.making.has(j)) continue;
      if (seq.making.size >= 3) return;   // a few at a time: decoding must not crowd the scroll either
      seq.making.add(j);
      createImageBitmap(seq.imgs[j]).then((b) => { seq.making.delete(j); seq.bm.set(j, b); seq.dirty = true; ask(); },
        () => { seq.making.delete(j); });
    }
    if (seq.bm.size > 2 * WINDOW + 6) for (const [j, b] of seq.bm) if (Math.abs(j - k) > (WINDOW + 3) * st) { b.close(); seq.bm.delete(j); }
  }
  // the picture for frame j: its bitmap, else the nearest bitmap within two steps, else the <img> itself
  function cool(seq) { if (seq.bm?.size) { for (const b of seq.bm.values()) b.close(); seq.bm.clear(); seq.dirty = true; } }
  function pic(seq, j) {
    if (seq.bm) { const st = seq.step || 1; for (const d of [0, st, -st, 2 * st, -2 * st]) { const b = seq.bm.get(j + d); if (b) return b; } }
    return seq.imgs[j];
  }
  function cover(ctx, im) {
    const c = ctx.canvas, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.max(c.width / iw, c.height / ih);
    ctx.drawImage(im, (c.width - iw * s) / 2, (c.height - ih * s) / 2, iw * s, ih * s);
  }
  // draw frame f (fractional when the sequence blends) covering the canvas; only when it differs from what is drawn
  function draw(seq, ctx, f, mix = false) {
    const i = mix ? Math.floor(f) : Math.round(f), k = nearest(seq, i);
    if (k < 0) return;
    warm(seq, k);
    let k2 = -1, a = 0;
    if (mix && k <= f) {   // the next picture that has arrived after k, and how far f is on the way to it
      for (let j = k + 1; j < seq.n && k2 < 0; j++) if (seq.ok[j]) k2 = j;
      if (k2 > 0 && k2 - k <= 4) a = Math.round(Math.min(1, (f - k) / (k2 - k)) * 16) / 16;
    }
    const key = k + a;
    if (key === seq.cur && !seq.dirty) return;
    seq.cur = key; seq.dirty = false;
    cover(ctx, pic(seq, k));
    if (a > 0 && (!seq.bm || seq.bm.has(k2))) { ctx.globalAlpha = a; cover(ctx, pic(seq, k2)); ctx.globalAlpha = 1; }
  }

  // ---------------- the film ----------------
  const film = $('#inicio'), stage = $('#stage'), caps = $$('.cap'), ticks = $$('.ticks li'), tickBox = $('.ticks');
  // scroll through the film -> story progress. Each caption is on screen while the 3D shows what it says:
  // the plan drawn (0.13), the floors up (0.42), the hotel today (0.61), the building opened (1).
  const MAP_LIVE = [[0, 0], [0.22, 0.13], [0.46, 0.42], [0.7, 0.61], [0.93, 1], [1, 1]];
  // the frames are framed for a 4:5 window, where the hotel-today view sits best a little earlier
  // and it opens on a frame where the plan is already being drawn (frame 8; p = 0 is an empty grid)
  const MAP_SEQ = [[0, 0.08], [0.22, 0.13], [0.46, 0.42], [0.7, 0.565], [0.93, 1], [1, 1]];
  const mapP = (m, s) => { for (let i = 1; i < m.length; i++) if (s <= m[i][0]) { const [s0, p0] = m[i - 1], [s1, p1] = m[i]; return p0 + (p1 - p0) * (s - s0) / (s1 - s0); } return 1; };
  let mode = root.classList.contains('seq') ? 'seq' : 'live';
  let iframe = null, ready = false, lastP = -1, story = null, storyCtx = null;

  function startSeq() {
    mode = 'seq'; root.classList.remove('live'); root.classList.add('seq');
    if (iframe) { iframe.remove(); iframe = null; }
    const c = $('#seq'); storyCtx = c.getContext('2d');
    // frames 0-7 are never drawn (MAP_SEQ starts at p = 0.08, frame 8); from 80 on the opened building barely turns
    // (a step of 2 there is smaller than a step of 1 anywhere before it), so every second one, keeping the last
    story = makeSeq(100, (i) => `media/story/portrait/${String(i).padStart(3, '0')}.webp`, 1, (i) => i < 8 || (i >= 80 && i % 2 === 1 && i !== 99));
    // the frames wait for the page's load and two painted frames: nothing of the 2 MB competes with the first paint
    // (the first frame, an <img> in the window, comes with the page)
    const go = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => loadSeq(story, true), 50)));
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
    measureSoon();
  }
  function startLive() {
    // probe WebGL once and give the context back at once
    let gl = null;
    try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { gl = null; }
    if (!gl) return startSeq();
    iframe = document.createElement('iframe');
    iframe.title = ''; iframe.tabIndex = -1; iframe.setAttribute('aria-hidden', 'true');
    iframe.src = `../building.html?b=hotel-emporda&lang=${lang}&stage=1`;
    $('.poster', stage).after(iframe);   // above the blueprint poster, under the captions
    const fallback = setTimeout(() => { if (!ready) startSeq(); }, 8000);   // no answer from the 3D: play the frames
    addEventListener('message', (e) => {
      if (e.origin !== location.origin || e.data?.type !== 'story-ready' || !iframe) return;
      clearTimeout(fallback); ready = true; lastP = -1; ask();
      setTimeout(() => stage.classList.add('ready'), 500);
    });
  }

  // ---------------- room and restaurant turntables ----------------
  // 36 frames over a 150 degree arc of each dollhouse. They turn as the card crosses the screen; on a mouse,
  // the pointer's x takes over; on the keyboard, the arrow keys. Phones load every second frame.
  const models = $$('[data-turn]').map((el) => {
    const c = $('canvas', el);
    // phones: the restaurant, the heaviest model, has its own 560 x 420 set (the even frames only)
    // a mouse on a wide screen gets the 1280 x 960 set (<id>-hd): the card is up to ~700 CSS px wide, so 640 px frames
    // were upscaled there and soft on any screen above 1x
    const dir = narrow && el.dataset.turn === 'restaurante' ? 'restaurante-phone' : !narrow && !coarse ? `${el.dataset.turn}-hd` : el.dataset.turn;
    return { el, c, ctx: c.getContext('2d'), seq: makeSeq(36, (i) => `media/rooms/${dir}/${String(i).padStart(3, '0')}.webp`, narrow || coarse ? 2 : 1, null, 4), hold: null, leftAt: null, at: null, top: 0, h: 0, drag: null, dragged: false };
  });
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const m = models.find((x) => x.el === e.target); if (m) { loadSeq(m.seq); near.unobserve(e.target); }
  }), { rootMargin: '120% 0px' });
  for (const m of models) {
    near.observe(m.el);
    m.el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return dragMove(m, e);
      const r = m.el.getBoundingClientRect();
      m.hold = Math.round(clamp((e.clientX - r.left) / r.width) * (m.seq.n - 1)); m.el.classList.add('turned'); ask();
    });
    // a finger or pen: a sideways drag turns the model from where it stood (an upright one still scrolls the page,
    // touch-action: pan-y); the tap that ends a drag does not open the viewer
    m.el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') m.drag = { x: e.clientX, y: e.clientY, from: m.at ?? m.seq.cur, on: false }; });
    const dragEnd = () => { if (m.drag?.on) { m.leftAt = scrollY; m.dragged = true; setTimeout(() => { m.dragged = false; }, 400); } m.drag = null; };
    m.el.addEventListener('pointerup', dragEnd); m.el.addEventListener('pointercancel', dragEnd);
    m.el.addEventListener('click', (e) => { if (m.dragged) { m.dragged = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    // leaving the model keeps the angle the pointer gave it (it used to jump back at once); the next scroll takes over
    m.el.addEventListener('pointerleave', () => { if (m.hold != null) m.leftAt = scrollY; });
    m.el.addEventListener('pointerenter', () => { m.leftAt = null; });
    m.el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const from = m.hold ?? m.seq.cur, d = (e.key === 'ArrowRight' ? 1 : -1) * 2 * m.seq.step;
      m.hold = clamp(from + d, 0, m.seq.n - 1); m.el.classList.add('turned'); ask();
    });
    m.el.addEventListener('blur', () => { if (m.hold != null) m.leftAt = scrollY; });
  }

  function dragMove(m, e) {
    const d = m.drag; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { m.drag = null; return; }   // upright: the page scrolls
      if (Math.abs(dx) <= 8) return;
      d.on = true; d.w = m.el.clientWidth || 1; m.leftAt = null; m.el.classList.add('turned');
    }
    // the model's width is the whole arc; the model moves with the finger
    m.hold = clamp(Math.round((d.from - dx / d.w * (m.seq.n - 1)) / m.seq.step) * m.seq.step, 0, m.seq.n - 1); ask();
  }

  // ---------------- measuring (never during scroll) ----------------
  const head = $('#top'), bar = $('#bar'), dock = $('#dock');
  const motel = $('#motel'), book = $('#reservar'), foot = $('#contacto');
  const M = {};
  function measure() {
    const top = (el) => el.getBoundingClientRect().top + scrollY;
    M.vh = innerHeight; M.stageH = stage.clientHeight || innerHeight;
    M.filmTop = top(film); M.filmH = film.offsetHeight;
    M.motelTop = top(motel); M.motelBot = M.motelTop + motel.offsetHeight;
    M.bookTop = top(book); M.footTop = top(foot);
    M.max = Math.max(1, root.scrollHeight - innerHeight);
    for (const m of models) { m.top = top(m.el); m.h = m.el.offsetHeight; if (fitCanvas(m.c)) m.seq.dirty = true; }
    if (storyCtx && fitCanvas(storyCtx.canvas) && story) story.dirty = true;
    ask();
  }
  let measureT = 0;
  function measureSoon() { clearTimeout(measureT); measureT = setTimeout(measure, 120); }

  // ---------------- the one frame per scroll ----------------
  let queued = false, lastY = scrollY, lastCap = -1;
  function ask() { if (!queued) { queued = true; requestAnimationFrame(tick); } }
  function tick() {
    queued = false;
    const y = scrollY, vh = M.vh;
    bar.style.transform = `scaleX(${clamp(y / M.max)})`;

    // film
    const sp = clamp((y - M.filmTop) / Math.max(1, M.filmH - 2 * M.stageH));
    const p = mapP(mode === 'live' ? MAP_LIVE : MAP_SEQ, sp);
    const filmOn = y < M.filmTop + M.filmH - M.stageH;
    if (filmOn) {
      const ci = sp < 0.1 ? 0 : sp < 0.34 ? 1 : sp < 0.58 ? 2 : sp < 0.82 ? 3 : 4;
      if (ci !== lastCap) { caps.forEach((c, i) => c.classList.toggle('on', i === ci)); tickBox.classList.toggle('on', ci > 0); lastCap = ci; }
      ticks.forEach((t, i) => t.style.setProperty('--k', clamp((sp - 0.1 - i * 0.24) / 0.24).toFixed(3)));
      if (mode === 'live' && iframe && ready && Math.abs(p - lastP) > 0.0004) { iframe.contentWindow.postMessage({ type: 'story', p }, location.origin); lastP = p; }
      if (mode === 'seq' && story) draw(story, storyCtx, p * (story.n - 1), true);
    }
    root.classList.toggle('on-blue', mode === 'live' && p < 0.3 && filmOn);

    // turntables on screen
    for (const m of models) {
      if (m.top - y > vh || m.top + m.h - y < 0) { cool(m.seq); continue; }   // off screen: its decoded frames go
      const t = clamp((y + vh - m.top) / (vh + m.h));
      // the scroll turns through the middle 76 % of the arc (its ends look along the walls); the pointer gets all of it
      if (m.hold != null && m.leftAt != null && Math.abs(y - m.leftAt) > 30) { m.hold = null; m.leftAt = null; }
      const want = m.hold ?? Math.round((0.12 + 0.76 * t) * (m.seq.n - 1) / m.seq.step) * m.seq.step;
      // turn towards it, at most two frames per screen refresh: a fast pointer or a released hold glides, never jumps
      const from = m.at ?? want, next = from + clamp(want - from, -2 * m.seq.step, 2 * m.seq.step);
      m.at = next; draw(m.seq, m.ctx, next);
      if (next !== want) ask();
    }

    // header: hides going down, returns going up; solid once past the film, dark over El Motel and the footer
    const mid = y + 38;
    head.classList.toggle('solid', y > M.filmTop + M.filmH - M.stageH - 10);
    head.classList.toggle('dark', (mid > M.motelTop && mid < M.motelBot) || mid > M.footTop);
    // (the frames' film keeps it; phones always do: its Reservar is their booking button, as they have no dock)
    const afterFilm = y > M.filmTop + M.filmH - M.stageH;
    if (Math.abs(y - lastY) > 4) { head.classList.toggle('hide', !phone && y > lastY && y > vh * 0.6 && (mode === 'live' || afterFilm) && !document.querySelector('dialog[open]')); lastY = y; }
    // the booking dock (not on phones): after the film, until the booking section comes up
    if (!phone) dock.classList.toggle('on', y > M.filmTop + M.filmH - M.stageH * 1.2 && y + vh < M.bookTop + vh * 0.35);
  }

  addEventListener('scroll', ask, { passive: true });
  let lastW = innerWidth;
  addEventListener('resize', () => {
    // a phone's address bar showing or hiding changes only the height: positions are in svh, nothing to refit
    if (innerWidth !== lastW) { lastW = innerWidth; measureSoon(); } else { M.vh = innerHeight; M.max = Math.max(1, root.scrollHeight - innerHeight); ask(); }
  });
  new ResizeObserver(measureSoon).observe(document.body);
  document.fonts?.ready.then(measureSoon);

  // the dock slides away while a card's own buttons are in the lower third of the screen, so it never sits on them
  const under = new Set();
  const yieldTo = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) under.add(e.target); else under.delete(e.target);
    dock.classList.toggle('yield', under.size > 0);
  }, { rootMargin: '-66% 0px 0px 0px' });
  // and while text that stands on the right, under the dock, is down there (two room cards, the place)
  if (!phone) for (const el of $$('main .act, .place .text, .room:not(.flip) .text')) yieldTo.observe(el);

  // ---------------- arrivals ----------------
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  for (const el of $$('[data-r]')) io.observe(el);

  // ---------------- the full 3D viewers and the photos, over the page ----------------
  const tour = $('#tour'), shot = $('#shot'), shotImg = $('img', shot);
  const shotNav = $$('.nav', shot), shotCount = $('.count', shot);
  const PHOTOS = {
    'doble-standard': ['bed-1', 'bed-2', 'bed-3', 'bed-4', 'entrance-1', 'desk-1', 'desk-2', 'tv-1', 'bath-1', 'bath-2', 'bath-3'],
    'doble-superior': ['terrace-1', 'bed-1', 'bed-2', 'bed-3', 'bed-4', 'bed-5', 'bed-6', 'tv-1', 'bath-1'],
    triple: ['room-1', 'beds-1', 'alcove-1', 'bath-1', 'facade-1'],
    suite: ['salon-1', 'salon-2', 'lounge-1', 'bed-1', 'bed-2', 'bed-3', 'bed-4', 'door-1', 'tv-1', 'bath1-1', 'bath2-1'],
    restaurante: ['dining-1', 'dining-2', 'salon-1', 'table-1', 'table-2', 'table-3', 'table-4', 'table-5', 'bar-1', 'bar-2', 'fireplace-1', 'rincon-1', 'rincon-2'],
  };
  let gal = null;
  // the room cards say how many photos open
  for (const b of $$('.room .photo[data-shot]')) { const n = PHOTOS[b.dataset.shot.split('/')[0]]?.length; const sp = $('span', b); if (n > 1 && sp) sp.dataset.n = n; }
  let frame = $('iframe', tour), fromBack = false;
  // Coming back to the site with Forward reloads it, and Chrome restores the closed dialog's frame to the last viewer
  // it showed: that 3D would run unseen. Empty it, without a history entry.
  // (checked now and again at load: the restored page may only start loading after this script)
  const emptyFrame = () => { try { if (!tour.open && frame.contentWindow.location.href !== 'about:blank') frame.contentWindow.location.replace('about:blank'); } catch { /* not ours */ } };
  emptyFrame(); addEventListener('load', emptyFrame, { once: true });
  // each open dialog has a history entry of its own: Back closes it (as phones expect) instead of leaving the page
  function openDialog(d) { d.showModal(); history.pushState({ dialog: d.id }, ''); }
  // The viewers run embedded (host=site): they draw their own close X and never navigate inside the frame. They post
  // { type: 'close-tour' } (their X, Escape, the building's "Volver a la historia") and { type: 'open-room', id }
  // (the room viewer's room menu, the building's "Ver en 3D"); the site swaps the frame's address with
  // location.replace, so a visit adds no history entry of its own and one Back always closes the dialog.
  addEventListener('popstate', () => { for (const d of $$('dialog[open]')) { fromBack = true; d.close(); fromBack = false; } });
  function closed() { if (!fromBack && history.state?.dialog) history.back(); }   // closed by its button or Escape: its entry goes too
  const viewerUrl = (id) => (id === 'building' ? `../building.html?b=hotel-emporda&lang=${lang}&explore=1&host=site` : `../index.html?room=${encodeURIComponent(id)}&lang=${lang}&host=site`);
  const viewerIds = new Set($$('[data-tour]').map((el) => el.dataset.tour));
  // Phones (19 Nov 2026, owner: "on phone the 3D experience goes full screen on horizontal"): with a viewer open, a
  // phone held sideways gives it the whole screen, without the browser's bars; upright again, or the viewer closed,
  // it leaves full screen. Browsers allow entering full screen on a tap and on a turn of the screen; where they do not
  // (iPhone Safari has no full screen for a page), nothing changes.
  const sideways = () => (screen.orientation ? screen.orientation.type.startsWith('landscape') : matchMedia('(orientation: landscape)').matches);
  const fullOn = () => { if (coarse && tour.open && sideways() && !document.fullscreenElement && frame.requestFullscreen) frame.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); };
  const fullOff = () => { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); };
  // Entering full screen on a turn of the screen is refused by some phones; a tap never is. So while a viewer is open
  // sideways and not full screen, a small button offers it. Where the page may not go full screen at all (an app's
  // built-in browser, iPhone Safari) there is no button.
  const fsBtn = document.createElement('button');
  fsBtn.type = 'button'; fsBtn.className = 'fs'; fsBtn.hidden = true; fsBtn.dataset.tAria = 'fullScreen'; fsBtn.textContent = '\u26F6';
  tour.append(fsBtn); fsBtn.addEventListener('click', () => fullOn());
  const fsOffer = () => { fsBtn.hidden = !(coarse && tour.open && sideways() && !document.fullscreenElement && frame.requestFullscreen && document.fullscreenEnabled !== false); };
  document.addEventListener('fullscreenchange', fsOffer); addEventListener('resize', fsOffer);
  const turned = () => { if (tour.open) sideways() ? fullOn() : fullOff(); setTimeout(fsOffer, 400); };
  if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', turned); else addEventListener('orientationchange', () => setTimeout(turned, 200));
  $('.x', tour).hidden = true;   // one close control: the viewer's own
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || !tour.open) return;
    const d = e.data;
    if (d?.type === 'close-tour') tour.close();
    else if (d?.type === 'open-room' && viewerIds.has(d.id)) frame.contentWindow.location.replace(viewerUrl(d.id));
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tour]'), s = e.target.closest('[data-shot]'), x = e.target.closest('[data-close]');
    if (x) { x.closest('dialog').close(); return; }
    const st = e.target.closest('[data-step]');
    if (st) { stepShot(+st.dataset.step); return; }
    // location.replace, not src: a frame that already holds a page (see the restore note above) would add an entry
    if (t) { frame.contentWindow.location.replace(viewerUrl(t.dataset.tour)); openDialog(tour); fullOn(); setTimeout(fsOffer, 400); head.classList.add('hide'); if (iframe) iframe.style.display = 'none'; return; }   // the film's live 3D rests while a viewer is open: one 3D scene at a time
    if (s) {
      const [room, name] = s.dataset.shot.split('/');
      // a room card or the restaurant's photos open all of theirs; the façade in "El lugar" opens on its own
      // (its file sits with the Triple's photos, but it is not a picture of that room)
      const set = s.closest('[data-room], .plates') && PHOTOS[room]?.includes(name) ? PHOTOS[room] : [name];
      gal = { room, list: set, i: 0, alt: $('img', s)?.alt || s.textContent.trim() };
      gal.i = gal.list.indexOf(name); gal.first = gal.i;
      showShot(); openDialog(shot);
    }
  });
  // Foto real: every photo the hotel has of that room (files in media/photos/<room>/<name>-640|1200.webp, made from
  // assets/photos/<room>/). The card's own photo comes first; the rest follow the room: beds, desk, TV, bath, outside.
  function showShot() {
    const { room, list, i } = gal;
    shotImg.src = `media/photos/${room}/${list[i]}-1200.webp`;
    const title = $(`[data-room="${room}"] h3`)?.textContent.trim() || 'El Motel';
    shotImg.alt = i === gal.first && gal.alt ? gal.alt : `${title} · ${i + 1} / ${list.length}`;
    shotCount.textContent = list.length > 1 ? `${i + 1} / ${list.length}` : '';
    for (const b of shotNav) b.hidden = list.length < 2;
    if (list.length > 1) for (const d of [1, -1]) new Image().src = `media/photos/${room}/${list[(i + d + list.length) % list.length]}-1200.webp`;   // the neighbours, so a step shows at once
  }
  function stepShot(d) { if (!gal || gal.list.length < 2) return; gal.i = (gal.i + d + gal.list.length) % gal.list.length; showShot(); }
  shot.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') stepShot(-1); else if (e.key === 'ArrowRight') stepShot(1); });
  // a sideways swipe steps; the click that ends it must not close the photo
  let swipe = null, swiped = false;
  shot.addEventListener('pointerdown', (e) => { swipe = e.target.closest('button') ? null : { x: e.clientX, y: e.clientY }; swiped = false; });
  shot.addEventListener('pointerup', (e) => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) { swiped = true; stepShot(dx < 0 ? 1 : -1); }
  });
  tour.addEventListener('close', () => {
    fullOff();
    // the 3D stops when it is closed. A new, empty iframe rather than about:blank: navigating the old one would add a
    // history entry, and taking it out of the page takes the viewer's own entries (its room menu) with it
    const fresh = frame.cloneNode(); fresh.removeAttribute('src'); frame.replaceWith(fresh); frame = fresh;
    head.classList.remove('hide'); if (iframe) { iframe.style.display = ''; lastP = -1; ask(); }
    closed();
  });
  shot.addEventListener('close', closed);
  shot.addEventListener('click', (e) => { if (swiped) { swiped = false; return; } if (e.target === shot || e.target === shotImg) shot.close(); });

  // ---------------- start ----------------
  setLang(lang, false);
  if (mode === 'live') startLive(); else startSeq();
  measure();
  if (document.readyState !== 'complete') addEventListener('load', measure, { once: true });
})();
