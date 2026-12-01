// Stylised panoramas painted on canvas for the terrace view.
// They are illustrations, not photographs: replace with real 360° photos
// shot from the terrace for the production version.
import { rng } from './textures.js';

const W = 2048, H = 768, HORIZON = Math.round(H * 0.58);

function sky(g, night, r) {
  const grd = g.createLinearGradient(0, 0, 0, HORIZON);
  if (night) { grd.addColorStop(0, '#050a1c'); grd.addColorStop(1, '#2b3150'); }
  else { grd.addColorStop(0, '#6fa6d8'); grd.addColorStop(0.7, '#bcd6ea'); grd.addColorStop(1, '#f1e4c9'); }
  g.fillStyle = grd; g.fillRect(0, 0, W, HORIZON + 2);
  if (night) {
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.7})`;
      const s = r() < 0.92 ? 1 : 2;
      g.fillRect(r() * W, r() * HORIZON * 0.85, s, s);
    }
    g.fillStyle = '#f4efd8'; g.beginPath(); g.arc(W * 0.7, 120, 16, 0, 7); g.fill();
  } else {
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 9; i++) {
      const cx = r() * W, cy = 60 + r() * 180, s = 30 + r() * 60;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(cx + k * s * 0.45, cy + Math.sin(k) * 8, s * 0.6, s * 0.28, 0, 0, 7); g.fill(); }
    }
  }
}

function ridge(g, r, y0, amp, color, step = 14) {
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, HORIZON + 4);
  let y = y0;
  for (let x = 0; x <= W; x += step) {
    y += (r() - 0.5) * amp; y = Math.max(y0 - amp * 3, Math.min(y0 + amp, y));
    g.lineTo(x, y);
  }
  g.lineTo(W, HORIZON + 4); g.closePath(); g.fill();
}

function plain(g, night) {
  const grd = g.createLinearGradient(0, HORIZON, 0, H);
  if (night) { grd.addColorStop(0, '#11151f'); grd.addColorStop(1, '#0b0d12'); }
  else { grd.addColorStop(0, '#bdb486'); grd.addColorStop(1, '#8f8a5c'); }
  g.fillStyle = grd; g.fillRect(0, HORIZON, W, H - HORIZON);
}

const WALLS = ['#efe3cf', '#e8d2ad', '#dcbf95', '#f5f0e6', '#d4ae82', '#e9e1d3'];

function town(g, r, night, { fromRow = 0, rows = 7, skip = null } = {}) {
  for (let k = fromRow; k < rows; k++) {
    const s = 0.5 + k * 0.55;
    const base = HORIZON + 6 + k * k * 7.5 + k * 8;
    let x = -r() * 40;
    while (x < W) {
      const bw = (26 + r() * 46) * s, bh = (14 + r() * 26) * s;
      if (skip && x > skip[0] && x < skip[1] && k < skip[2]) { x += bw; continue; }
      const top = base - bh;
      g.fillStyle = night ? `rgb(${30 + k * 3},${30 + k * 3},${40 + k * 3})` : WALLS[(r() * WALLS.length) | 0];
      g.fillRect(x, top, bw, bh + 60 * s);
      // roof
      g.fillStyle = night ? '#1a1a22' : (r() < 0.8 ? '#b0593b' : '#9a4d34');
      if (r() < 0.65) { g.beginPath(); g.moveTo(x - 2, top); g.lineTo(x + bw / 2, top - bh * 0.28); g.lineTo(x + bw + 2, top); g.fill(); }
      else g.fillRect(x - 1, top - 3 * s, bw + 2, 3 * s);
      // windows
      const wc = Math.max(1, Math.floor(bw / (12 * s)));
      for (let i = 0; i < wc; i++) for (let j = 0; j < 3; j++) {
        if (r() < 0.45) continue;
        const wx = x + 4 * s + i * (bw - 8 * s) / wc, wy = top + 5 * s + j * 11 * s;
        if (night) g.fillStyle = r() < 0.5 ? 'rgba(255,205,120,0.95)' : 'rgba(40,40,52,1)';
        else g.fillStyle = 'rgba(70,60,50,0.55)';
        g.fillRect(wx, wy, 4 * s, 6 * s);
      }
      if (!night && r() < 0.15) { // tree
        g.fillStyle = '#5d6b3b'; g.beginPath(); g.arc(x + bw, base - 4 * s, 10 * s, 0, 7); g.fill();
      }
      x += bw + r() * 4;
    }
  }
}

function belltower(g, x, night) {
  const base = HORIZON + 40, w = 26, h = 110;
  g.fillStyle = night ? '#2c2c38' : '#d9c19a';
  g.fillRect(x, base - h, w, h + 40);
  g.fillStyle = night ? '#1b1b24' : '#a45337';
  g.beginPath(); g.moveTo(x - 3, base - h); g.lineTo(x + w / 2, base - h - 34); g.lineTo(x + w + 3, base - h); g.fill();
  g.fillStyle = night ? 'rgba(255,205,120,0.9)' : 'rgba(60,45,35,0.7)';
  g.fillRect(x + 8, base - h + 10, 10, 16);
}

function fortressHill(g, r, night) {
  const cx = W * 0.5, top = HORIZON - 70;
  g.fillStyle = night ? '#121822' : '#7f8b55';
  g.beginPath(); g.moveTo(cx - 620, HORIZON + 30);
  g.bezierCurveTo(cx - 380, top - 10, cx + 380, top - 10, cx + 620, HORIZON + 30);
  g.fill();
  // trees on the slope
  for (let i = 0; i < 160; i++) {
    const x = cx - 520 + r() * 1040, y = top + 30 + r() * 70;
    g.fillStyle = night ? '#0c1018' : (r() < 0.5 ? '#5e6d3c' : '#6f7d46');
    g.beginPath(); g.arc(x, y, 5 + r() * 8, 0, 7); g.fill();
  }
  // star-shaped bastioned wall
  g.fillStyle = night ? '#232634' : '#cdb78e';
  g.beginPath();
  const y0 = top + 8;
  g.moveTo(cx - 420, y0 + 22);
  for (let i = 0; i <= 8; i++) {
    const x = cx - 420 + i * 105;
    g.lineTo(x + 30, y0 + (i % 2 ? 4 : 0));
    g.lineTo(x + 52, y0 - 12);
    g.lineTo(x + 74, y0 + (i % 2 ? 4 : 0));
  }
  g.lineTo(cx + 420, y0 + 22); g.closePath(); g.fill();
  g.fillStyle = night ? '#181a24' : '#b59f76';
  g.fillRect(cx - 420, y0 + 14, 840, 8);
  if (night) {
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,214,140,0.85)'; g.fillRect(cx - 400 + r() * 800, y0 + 4 + r() * 10, 3, 3); }
  }
}

// Alt Empordà plain: fields, cypress rows, the Pyrenees (Albera) on the horizon.
function empordaPlain(g, r, night) {
  // far mountains, taller and bluer than the generic ridges
  ridge(g, r, HORIZON - 95, 14, night ? '#161c30' : 'rgba(118,138,170,0.95)', 10);
  ridge(g, r, HORIZON - 45, 8, night ? '#121726' : 'rgba(132,150,160,0.95)', 9);
  // patchwork of fields getting larger towards the viewer
  const greens = ['#9aa45a', '#b6b46a', '#8a9a4e', '#c9b46e', '#a8ad62', '#7f9150'];
  for (let k = 0; k < 9; k++) {
    const y0 = HORIZON + k * k * 4 + k * 4, y1 = HORIZON + (k + 1) * (k + 1) * 4 + (k + 1) * 4;
    let x = -r() * 120;
    while (x < W) {
      const w = (80 + r() * 160) * (1 + k * 0.5);
      g.fillStyle = night ? `rgb(${14 + k},${17 + k},${20 + k})` : greens[(r() * greens.length) | 0];
      g.fillRect(x, y0, w + 1, y1 - y0 + 1);
      x += w;
    }
    // rows of cypress / poplar between fields
    for (let i = 0; i < 14 + k * 3; i++) {
      const tx = r() * W, s = 0.6 + k * 0.45;
      g.fillStyle = night ? '#0b0e14' : (r() < 0.5 ? '#3f5130' : '#4d6236');
      g.beginPath(); g.ellipse(tx, y0 - 6 * s, 3.5 * s, 9 * s, 0, 0, 7); g.fill();
    }
  }
  // a few farmhouses (masies)
  for (let i = 0; i < 10; i++) {
    const x = r() * W, y = HORIZON + 10 + r() * 60, s = 0.6 + (y - HORIZON) / 40;
    g.fillStyle = night ? '#1d1d26' : '#e2cfaa'; g.fillRect(x, y - 8 * s, 16 * s, 8 * s);
    g.fillStyle = night ? '#141419' : '#a85a3c'; g.fillRect(x - 1, y - 10 * s, 18 * s, 2.5 * s);
    if (night && r() < 0.7) { g.fillStyle = 'rgba(255,205,120,0.9)'; g.fillRect(x + 4 * s, y - 6 * s, 2.5 * s, 2.5 * s); }
  }
}

/** kind: 'figueres' | 'castell' | 'emporda'. Returns a canvas. */
export function paintBackdrop(kind, night) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const r = rng({ figueres: 11, castell: 29, emporda: 41 }[kind] || 7);
  sky(g, night, r);
  ridge(g, r, HORIZON - 55, 9, night ? '#1a2036' : 'rgba(120,145,170,0.85)', 12);
  ridge(g, r, HORIZON - 22, 6, night ? '#151a29' : 'rgba(140,150,140,0.9)', 10);
  plain(g, night);
  if (kind === 'emporda') {
    empordaPlain(g, r, night);
  } else if (kind === 'castell') {
    fortressHill(g, r, night);
    town(g, rng(5), night, { fromRow: 3, rows: 7, skip: [W * 0.5 - 600, W * 0.5 + 600, 4] });
  } else {
    town(g, r, night, { rows: 7 });
    belltower(g, W * 0.43, night);
    town(g, rng(77), night, { fromRow: 5, rows: 7 });
  }
  return c;
}
