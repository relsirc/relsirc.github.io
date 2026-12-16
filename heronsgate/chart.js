// The city chart. Ilvane Corr left empty places empty, so the map starts as
// bare parchment and is inked in as you walk. Drawn from the same plan the
// city is built from, so it can never disagree with the streets.
import { COURTS, QUAY, JETTIES, STREETS, PLACES } from './plan.js';
import { plots } from './city.js';
import { terrain, bridgeX, ROUNDEL, SQUARE, TERRACE, TOWER, WATER } from './world.js';

const { PI, hypot, max, min, round } = Math;
const X0 = -152, Z0 = -462, W = 264, H = 506, S = 3; // metres covered, pixels per metre
const INK = '#4a2f26', WASH = '#8fb5ab', LAND = '#e9d3a4', WAY = '#fbf1d8', ROOFS = ['#b96a52', '#c98a5c', '#7fa795', '#a9564c'];
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export const disc = (c, x, z, r) => { c.beginPath(); c.arc(x, z, r, 0, 7); }, pip = (c, x, z, on, u, T, next) => { if (on) { const g = c.createRadialGradient(x, z, 0, x, z, 24 * u); g.addColorStop(0, 'rgba(255,190,80,.95)'); g.addColorStop(1, 'rgba(255,150,40,0)'); c.fillStyle = g; disc(c, x, z, 24 * u); c.fill(); } disc(c, x, z, 8 * u); c.fillStyle = on ? '#ffd27a' : '#1b2f33'; c.fill(); c.lineWidth = 3.4 * u; c.strokeStyle = on ? '#8a3c12' : '#f3dca6'; c.stroke(); if (next) { disc(c, x, z, (13 + 4 * Math.sin(T * 4)) * u); c.lineWidth = 2.6 * u; c.strokeStyle = '#ffb04a'; c.stroke(); } };

export function makeChart() {
  const ink = make(W * S, H * S), g = ink.getContext('2d');
  { // sea and land, sampled from the real terrain
    const q = 2, w = round(W / q), h = round(H / q), c = make(w, h), k = c.getContext('2d'), im = k.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const y = terrain(X0 + i * q + 1, Z0 + j * q + 1), sea = y < WATER, o = (j * w + i) * 4, t = sea ? [143, 181, 171] : [233 - max(0, y) * 0.9, 211 - max(0, y) * 0.5, 164 - max(0, y) * 0.9]; im.data.set([...t, 255], o); }
    k.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W * S, H * S);
  }
  g.scale(S, S); g.translate(-X0, -Z0); g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.5; for (let i = 0; i < 60; i++) { const x = X0 + ((i * 61) % W), z = Z0 + ((i * 137) % H); if (terrain(x, z) > WATER - 2) continue; g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + 2, z - 1.6, x + 4, z); g.quadraticCurveTo(x + 6, z + 1.6, x + 8, z); g.stroke(); }
  const ways = (pad, style) => { // every walkable shape, once as outline and once as paving
    g.strokeStyle = g.fillStyle = style; const disc = (c, r = c.r) => { g.beginPath(); g.arc(c.x, c.z, r + pad, 0, 7); g.fill(); }, box = (x0, z0, x1, z1) => g.fillRect(x0 - pad, z0 - pad, x1 - x0 + pad * 2, z1 - z0 + pad * 2);
    g.lineWidth = 11.2 + pad * 2; g.beginPath(); for (let z = 2; z >= -181; z -= 3) g.lineTo(bridgeX(z), z); g.stroke(); disc(ROUNDEL); disc(SQUARE); disc(TERRACE, 26); box(-4, -212, 4, -178); box(-76, -232, 76, -224); box(-7, -284, 7, -246); disc({ x: -74, z: -228, r: 12 }); disc({ x: 74, z: -228, r: 13 });
    for (const s of STREETS) { g.lineWidth = (s.w + pad) * 2; g.beginPath(); s.pts.forEach((p) => g.lineTo(p.x, p.z)); g.stroke(); } for (const c of Object.values(COURTS)) disc(c); for (const b of [QUAY, ...JETTIES]) box(b.x0, b.z0, b.x1, b.z1);
  };
  for (const p of plots) { g.save(); g.translate(p.x, p.z); g.rotate(Math.atan2(p.uz, p.ux)); g.fillStyle = ROOFS[(Math.abs(p.x * 7 + p.z * 3) | 0) % 4]; g.strokeStyle = INK; g.lineWidth = 0.45; g.beginPath(); g.rect(-p.w, -p.d, p.w * 2, p.d * 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-p.w, 0); g.lineTo(p.w, 0); g.stroke(); g.restore(); }
  ways(0.7, INK); ways(0, WAY);
  g.strokeStyle = INK; g.lineWidth = 0.4; for (const s of STREETS) if (s.stairs) for (let i = 1; i < s.pts.length; i++) { const a = s.pts[i - 1], b = s.pts[i]; if (Math.abs(a.y - b.y) < 0.1) continue; g.beginPath(); g.moveTo(b.x - b.tz * s.w, b.z + b.tx * s.w); g.lineTo(b.x + b.tz * s.w, b.z - b.tx * s.w); g.stroke(); }
  for (let z = -253; z > -277; z -= 2) { g.beginPath(); g.moveTo(-7, z); g.lineTo(7, z); g.stroke(); }
  // town walls and the two things every street leads to
  g.lineWidth = 3.4; g.beginPath(); g.moveTo(-88, -190); g.lineTo(-12, -190); g.moveTo(12, -190); g.lineTo(93, -190); g.lineTo(93, -446); g.lineTo(-87, -446); g.lineTo(-87, -346); g.stroke(); g.fillStyle = INK; for (const [x, z] of [[-88, -190], [-12, -190], [12, -190], [93, -190], [93, -300], [93, -356], [93, -402], [93, -446], [46, -446], [-40, -446], [-87, -446]]) { g.beginPath(); g.arc(x, z, 4.4, 0, 7); g.fill(); }
  g.fillStyle = '#e0a63c'; for (const [x, z, r] of [[TOWER.x, TOWER.z, 8.5], [SQUARE.x, SQUARE.z, 5], [ROUNDEL.x, ROUNDEL.z, 3.4], [0, -404, 2.4]]) { g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); g.lineWidth = 0.8; g.stroke(); }
  g.setTransform(1, 0, 0, 1, 0, 0);

  const paper = make(W * S, H * S); { const p = paper.getContext('2d'); p.fillStyle = '#efdcb2'; p.fillRect(0, 0, W * S, H * S); for (let i = 0; i < 900; i++) { p.fillStyle = `rgba(${i % 2 ? '120,80,40' : '255,245,215'},.05)`; const x = (i * 7919) % (W * S), y = (i * 6101) % (H * S), r = 8 + (i % 37); p.beginPath(); p.arc(x, y, r, 0, 7); p.fill(); } }
  // what has been walked: a soft mask, and the ink seen through it
  const M = 4, mask = make(round((W * S) / M), round((H * S) / M)), mk = mask.getContext('2d'), seen = make(W * S, H * S), sk = seen.getContext('2d'); let last = null, dirty = true;
  const dab = (x, z, r) => { const a = ((x - X0) * S) / M, b = ((z - Z0) * S) / M, q = (r * S) / M, l = mk.createRadialGradient(a, b, q * 0.55, a, b, q); l.addColorStop(0, '#000'); l.addColorStop(1, 'rgba(0,0,0,0)'); mk.fillStyle = l; mk.fillRect(a - q, b - q, q * 2, q * 2); dirty = true; };
  const refresh = () => { if (!dirty) return; dirty = false; sk.globalCompositeOperation = 'copy'; sk.drawImage(mask, 0, 0, W * S, H * S); sk.globalCompositeOperation = 'source-in'; sk.drawImage(ink, 0, 0); sk.globalCompositeOperation = 'source-over'; };
  const found = new Set();

  const arrow = (c, r) => { c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.72, r * 0.8); c.lineTo(0, r * 0.4); c.lineTo(-r * 0.72, r * 0.8); c.closePath(); c.fillStyle = '#a3242c'; c.strokeStyle = '#fff6e0'; c.lineWidth = r * 0.22; c.stroke(); c.fill(); };
  return {
    found, total: PLACES.length, ink, aspect: W / H,
    // a round cut-out of the city for the floor of the Chart Court
    floor(n) { const c = make(n, n), k = c.getContext('2d'), m = 252; k.drawImage(ink, (-20 - m / 2 - X0) * S, (-318 - m / 2 - Z0) * S, m * S, m * S, 0, 0, n, n);
      // cut into small stone tiles, each a slightly different shade
      const t = n / 170; for (let j = 0; j < 170; j++) for (let i = 0; i < 170; i++) { const v = (i * 73 + j * 151 + ((i * j) % 29) * 17) % 23; k.fillStyle = v % 2 ? `rgba(60,40,25,${v / 130})` : `rgba(255,240,210,${v / 190})`; k.fillRect(i * t, j * t, t, t); } k.strokeStyle = 'rgba(58,40,28,.34)'; k.lineWidth = t * 0.13; k.beginPath(); for (let i = 0; i <= 170; i++) { k.moveTo(i * t, 0); k.lineTo(i * t, n); k.moveTo(0, i * t); k.lineTo(n, i * t); } k.stroke(); return c; },
    walk(x, z) { if (last && hypot(x - last[0], z - last[1]) < 4) return; last = [x, z]; dab(x, z, 25); },
    find(p) { if (found.has(p.id)) return false; found.add(p.id); dab(p.x, p.z, 40); return true; },
    all() { for (const p of PLACES) found.add(p.id); mk.fillStyle = '#000'; mk.fillRect(0, 0, mask.width, mask.height); dirty = true; },
    // places the city chart does not reach draw their own plan, in metres:
    // { m: metres from middle to rim, sea: ground colour, box: [x0, z0, x1, z1], draw(c, u) } where u is one screen pixel in metres
    local(cv, x, z, yaw, plan, big) { const w = cv.width, h = cv.height, c = cv.getContext('2d'), [x0, z0, x1, z1] = plan.box, k = big ? min(w / (x1 - x0), h / (z1 - z0)) : w / (plan.m * 2); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = plan.sea; c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); if (!big) c.rotate(yaw); c.scale(k, k); if (big) c.translate(-(x0 + x1) / 2, -(z0 + z1) / 2); else c.translate(-x, -z); c.lineJoin = c.lineCap = 'round'; plan.draw(c, (big ? 1.15 : 1.7) / k, big); c.restore(); c.save(); if (big) { c.translate(w / 2 + (x - (x0 + x1) / 2) * k, h / 2 + (z - (z0 + z1) / 2) * k); c.rotate(-yaw); } else c.translate(w / 2, h / 2); arrow(c, big ? w * 0.022 : w * 0.06); c.restore(); },
    small(cv, x, z, yaw) { refresh(); const n = cv.width, c = cv.getContext('2d'), m = 104, k = n / (m * S); c.setTransform(1, 0, 0, 1, 0, 0); c.save(); c.translate(n / 2, n / 2); c.rotate(yaw); c.scale(k, k); c.translate(-(x - X0) * S, -(z - Z0) * S); c.fillStyle = '#efdcb2'; c.fillRect((x - X0 - m) * S, (z - Z0 - m) * S, m * 2 * S, m * 2 * S); c.drawImage(seen, 0, 0); c.restore(); c.save(); c.translate(n / 2, n / 2); arrow(c, n * 0.06); c.restore(); },
    big(cv, x, z, yaw, hot) {
      refresh(); const c = cv.getContext('2d'), w = cv.width, h = cv.height, k = w / W; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(paper, 0, 0, w, h); c.drawImage(seen, 0, 0, w, h);
      const f = max(13 * (w / cv.clientWidth || 1), w * 0.026); c.textAlign = 'center'; c.lineJoin = 'round';
      for (const p of PLACES) { const on = found.has(p.id), a = (p.x - X0) * k, b = (p.z - Z0) * k; c.beginPath(); c.arc(a, b, f * (p === hot ? 0.75 : 0.5), 0, 7); c.fillStyle = on ? '#a3242c' : 'rgba(74,47,38,.0)'; c.strokeStyle = on ? '#fff6e0' : 'rgba(74,47,38,.55)'; c.lineWidth = f * 0.14; c.fill(); c.stroke(); if (!on) continue; c.font = `${f}px Marcellus,Georgia,serif`; const t = p.name.replace(/^The /, ''), tw = c.measureText(t).width / 2 + 4; c.lineWidth = f * 0.34; c.strokeStyle = 'rgba(255,246,224,.92)'; c.fillStyle = '#3a211b'; const q = min(w - tw, max(tw, a)); const v = b + f * (p.under ? 1.6 : -0.85); c.strokeText(t, q, v); c.fillText(t, q, v); }
      c.save(); c.translate((x - X0) * k, (z - Z0) * k); c.rotate(-yaw); arrow(c, f * 0.95); c.restore();
    },
    at(cv, px, py) { const k = cv.clientWidth / W; let best = null, d = 26; for (const p of PLACES) { const q = hypot((p.x - X0) * k - px, (p.z - Z0) * k - py); if (q < d) { d = q; best = p; } } return best; },
  };
}
