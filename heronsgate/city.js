// Everything built beyond the old spine: streets, frontages, garden walls, the
// town walls, and what the seven Keepers left. Layout comes from plan.js.
import * as THREE from 'three';
import { COURTS, QUAY, JETTIES, STREETS, along, city } from './plan.js';
const { sin, cos, PI, max, min, abs, hypot, atan2, sqrt } = Math;
const STONE = 0xe6d2b4, STONE_D = 0xcfb698, STONE_L = 0xf4e6d0, COPPER = 0x9fdcc8, OAK = 0x9a7450, DARK = 0x5e4130, IRON = 0x34322e, PAVE = 0xd8c09f;
const V = THREE.Vector3;

/* ---------- footprints: nothing is built on a street or on another house ---------- */
export const plots = []; // { x, z, ux, uz, w, d } centre, street direction, half sizes
export const plot = (x, z, ry, w, d) => { const q = { x, z, ux: cos(ry), uz: -sin(ry), w: w / 2, d: d / 2, r: hypot(w, d) / 2 }; plots.push(q); return q; };
const hits = (a, b) => {
  if (hypot(a.x - b.x, a.z - b.z) > a.r + b.r) return false;
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [p, q] of [[a, b], [b, a]]) for (const [ax, az, h] of [[p.ux, p.uz, p.w], [-p.uz, p.ux, p.d]]) { // separating axes
    const o = q.w * abs(q.ux * ax + q.uz * az) + q.d * abs(-q.uz * ax + q.ux * az); if (abs(dx * ax + dz * az) > h + o - 0.15) return false;
  }
  return true;
};
export const inPlot = (x, z, pad = 0) => plots.some((p) => { const a = x - p.x, b = z - p.z; return abs(a * p.ux + b * p.uz) < p.w + pad && abs(-a * p.uz + b * p.ux) < p.d + pad; });

const inCourt = (x, z, pad = 0) => Object.values(COURTS).some((c) => hypot(x - c.x, z - c.z) < c.r - pad) || (x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 && z < QUAY.z1) || hypot(x, z + 300) < 25 || hypot(x + 74, z + 228) < 11.5 || hypot(x - 74, z + 228) < 12.5;
export function buildCity({ zone, house, tower, lamp, frame, strip, merlons, archWall, archPanel, dresser, terrain, region, solids, spires, pegs, chimneys, rng, scene, mats, canvasTex, mobile, flag }) {
  const wards = [], moving = {}, R = rng(8086);
  const free = (p, gap) => { // corners and edges of a footprint stay clear of the walkable ground
    for (let i = -1; i <= 1; i += 0.5) for (const j of [-1, 0, 1]) { const x = p.x + p.ux * p.w * i - p.uz * p.d * j, z = p.z + p.uz * p.w * i + p.ux * p.d * j; if (region(x, z) < gap) return false; }
    return !plots.some((q) => q !== p && hits(p, q));
  };
  const WARD = {}; for (const k of ['bell', 'chart', 'star', 'mason', 'mill', 'slips']) WARD[k] = { near: [], c: k === 'slips' ? { x: -100, z: -285 } : COURTS[k] };
  const tryHouse = (ward, x, z, y, ry, w, d, h) => { const p = plot(x, z, ry, w + 0.1, d); if (!free(p, 0.25)) { plots.pop(); return false; } WARD[ward].near.push([(R() * 1e9) | 0, x, y, z, ry, w, d, h]); return true; };

  /* ----- hold ground for landmarks and towers first ----- */
  const chartHouse = { x: -56.5, z: -366.5, r: 7.6 }, observatory = { x: 0, z: -433, r: 10 }, mill = { x: 79.5, z: -300, r: 6 };
  plot(chartHouse.x, chartHouse.z, 0, 15, 15); plot(observatory.x, observatory.z, 0, 21, 20); plot(mill.x, mill.z, 0, 10, 10);
  const spikes = [[-23, -343, 3.2, 25], [25, -346, 3.4, 27], [35, -269, 2.8, 22], [-36, -270, 3, 23], [-27, -399, 3, 22]].filter(([x, z, r]) => { const p = plot(x, z, 0, r * 2.5, r * 2.5); if (free(p, 0.6)) return true; plots.pop(); return false; });

  /* ----- frontages: walk each street and set houses shoulder to shoulder ----- */
  for (const s of STREETS) for (const side of [-1, 1]) for (let at = 1; at < s.len - 2;) {
    const w = 6.6 + R() * 2.6, d = 7.6 + R() * 1.2, q = along(s, at + w / 2, side * (s.w + 0.45 + d / 2)), ry = atan2(side * q.tz, -side * q.tx);
    if (s.ward !== 'slips' && tryHouse(s.ward, q.x, q.z, q.y, ry, w, d, 8.4 + R() * 5)) at += w + 0.12; else at += 0.9;
  }
  for (const [k, c] of Object.entries(COURTS)) for (let a = 0.1; a < 2 * PI; ) {
    const w = 7 + R() * 2.2, d = 7.8, r = c.r + 0.6 + d / 2, x = c.x + sin(a) * r, z = c.z + cos(a) * r;
    if (tryHouse(k, x, z, c.y, a + PI, w, d, 8.6 + R() * 4.5)) a += (w + 0.15) / (c.r + 0.4); else a += 0.05;
  }
  // boat sheds and lodgings stand against the sea cliff above the quay
  const shed = []; for (const z of [-279, -288.4]) { const p = plot(-92.6, z, 0, 8.4, 8.8); p.keep = 1; shed.push(z); }
  /* ----- behind the streets: plainer houses fill the hill ----- */
  const back = []; for (let z = -246; z > -428; z -= 5.2) for (let x = -84; x <= 88; x += 5.2) {
    const a = x + R() * 2, b = z + R() * 2, w = 7 + R() * 1.8, d = 7.6, st = region(a, b); if (st < 4.5 || a > 86) continue;
    const e = 0.5, gx = region(a + e, b) - region(a - e, b), gz = region(a, b + e) - region(a, b - e), ry = atan2(-gx, -gz), p = plot(a, b, ry, w, d); if (!free(p, 1.2) || R() < 0.1) { plots.pop(); continue; }
    back.push([(R() * 1e9) | 0, a, min(terrain(a, b), terrain(a - 3, b), terrain(a + 3, b), terrain(a, b - 3), terrain(a, b + 3)) + 0.6, b, ry, w, d, 8 + R() * 5.5]);
  }
  const dry = (g) => { g.traverse((o) => o.layers.set(1)); return g; }; // layer 1: drawn for you, left out of the water's reflection
  for (let i = 0; i < back.length; i += 34) dry(zone((K) => back.slice(i, i + 34).forEach(([seed, ...h]) => house(K, rng(seed), ...h, true))));

  /* ----- each ward in full detail close by, and plain from far off ----- */
  for (const k in WARD) { const W = WARD[k]; if (!W.near.length) continue; const build = (far) => dry(zone((K) => W.near.forEach(([seed, ...h]) => house(K, rng(seed), ...h, far))));
    const keep = chimneys.length; W.lo = build(true); chimneys.length = keep; W.hi = build(false); W.r = max(...W.near.map((h) => hypot(h[1] - W.c.x, h[3] - W.c.z))) + 6; W.hi.visible = false; wards.push(W); }

  /* ----- paving, kerbs, steps and walls ----- */
  zone((K) => {
    const D = dresser(K, rng(515), { frame, solids }), ring = (r0, r1, c, y, color, m = 'stone', a0 = 0, al = 2 * PI) => { const g = new THREE.RingGeometry(r0, r1, 56, 1, a0, al); g.rotateX(-PI / 2); K.add(m, g, { at: [c.x, y, c.z], color }); };
    for (const s of STREETS) {
      const P = (q, off, y = 0) => [q.x - q.tz * off, q.y + y, q.z + q.tx * off], W = s.w + 0.3;
      K.add('pave', strip(s.pts.map((q) => [-W, -W / 2, 0, W / 2, W].map((o) => P(q, o, 0.012)))), { color: PAVE });
      for (const o of [-1, 1]) { const e = s.pts.map((q) => (o > 0 ? [P(q, s.w + 0.3, 0.015), P(q, s.w + 0.3, -1.6)] : [P(q, -s.w - 0.3, -1.6), P(q, -s.w - 0.3, 0.015)])); K.add('stone', strip(e), { color: STONE_D }); // skirt, so no gap shows on a slope
        const run = s.pts.filter((q) => { const e2 = along(s, q.s, o * s.w); return !inCourt(e2.x, e2.z, 0.5); }); /* kerbs stop at the edge of a court */
        if (run.length > 1) K.add('stone', strip(run.map((q) => (o > 0 ? [P(q, s.w - 0.45, 0.035), P(q, s.w + 0.3, 0.035)] : [P(q, -s.w - 0.3, 0.035), P(q, -s.w + 0.45, 0.035)]))), { color: STONE_L }); }
      // steps wherever the street climbs: one tread every 15 to 20 cm of rise
      for (let a = 0; a < s.len; ) { const q = along(s, a), n = along(s, a + 0.5), g = abs(n.y - q.y) / 0.5; if (g < (s.stairs ? 0.05 : 0.2)) { a += 0.25; continue; } const t = 0.17 / g, up = n.y > q.y, m = along(s, a + t / 2); K.box('stone', s.w * 2 - 0.3, 0.5, max(t, 0.2) + 0.04, { at: [m.x, max(q.y, along(s, a + t).y) - 0.5 + 0.02, m.z], ry: atan2(m.tx, m.tz), color: (a / t | 0) % 2 ? STONE : STONE_L }); void up; a += t; }
      for (let a = 7; a < s.len - 4; a += 15) { const o = ((a / 15) | 0) % 2 ? 1 : -1, q = along(s, a, o * (s.w - 0.35)); if (region(q.x, q.z) > -0.9) { lamp(K, q.x, q.y, q.z); } }
    }
    for (const c of Object.values(COURTS)) { const g = new THREE.CircleGeometry(c.r + 0.3, 56); g.rotateX(-PI / 2); K.add('pave', g, { at: [c.x, c.y + 0.008, c.z], color: PAVE }); K.cyl('stone', c.r + 0.3, c.r + 0.3, 2.2, 56, { at: [c.x, c.y - 2.2, c.z], color: STONE_D }); ring(c.r - 0.8, c.r - 0.25, c, c.y + 0.03, STONE_L); }
    // a garden wall closes every gap between houses, so what stops you can be seen
    const wallAt = (x, z, y, ry, l) => { K.box('stone', l, 1.45, 0.4, { at: [x, y - 0.45, z], ry, color: STONE, foot: y }); K.box('stone', l + 0.06, 0.16, 0.62, { at: [x, y + 1, z], ry, color: STONE_L }); if (R() < 0.35) for (let i = 0; i < 9; i++) { const g = new THREE.PlaneGeometry(0.6, 0.6); g.rotateZ(R() * 6); K.add('ivy', g, { at: [x + cos(ry) * (R() - 0.5) * l, y + 0.3 + R() * 0.9, z - sin(ry) * (R() - 0.5) * l], ry: ry + (R() < 0.5 ? 0 : PI) + (R() - 0.5) * 0.6, color: R() < 0.2 ? 0xd8869a : 0x7d9a4e, keepUV: true }); } };
    const need = (x, z) => region(x, z) > 0.12 && !inPlot(x, z, 0.35);
    for (const s of STREETS) for (const o of [-1, 1]) for (let a = 0.6; a < s.len; a += 1.5) { const q = along(s, a, o * (s.w + 0.28)); if (need(q.x, q.z)) wallAt(q.x, q.z, q.y, atan2(q.tx, q.tz) + PI / 2, 1.56); }
    for (const c of Object.values(COURTS)) { const n = Math.round((2 * PI * c.r) / 1.6); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, x = c.x + sin(a) * (c.r + 0.28), z = c.z + cos(a) * (c.r + 0.28); if (need(x, z)) wallAt(x, z, c.y, a, 1.72); } }

    /* ---- the Slips: quay, jetties, a boat on the stocks, one old ferry ---- */
    const q = QUAY, mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2, qw = q.x1 - q.x0, qd = q.z1 - q.z0;
    K.box('stone', qw + 0.6, 10.7, qd + 0.6, { at: [mx, -17, mz], color: STONE_D }); K.box('stone', qw + 1, 0.4, qd + 1, { at: [mx, q.y - 0.42, mz], color: STONE_L }); { const g = new THREE.PlaneGeometry(qw - 0.9, qd - 0.9); g.rotateX(-PI / 2); K.add('pave', g, { at: [mx, q.y + 0.02, mz], color: PAVE }); }
    for (let z = q.z0 + 2; z < q.z1; z += 5.4) { if (JETTIES.some((j) => z > j.z0 - 1 && z < j.z1 + 1)) continue; K.cyl('stone', 0.3, 0.22, 0.62, 10, { at: [q.x0 + 0.5, q.y, z], color: 0x8d8272 }); K.cyl('stone', 0.34, 0.34, 0.14, 10, { at: [q.x0 + 0.5, q.y + 0.6, z], color: 0x8d8272 }); K.add('cloth', new THREE.TorusGeometry(0.34, 0.06, 5, 16).rotateX(PI / 2), { at: [q.x0 + 0.5, q.y + 0.1, z], color: 0xb79a68 }); }
    for (const j of JETTIES) { for (let x = j.x0; x < q.x0; x += 0.42) K.box('wood', 0.38, 0.12, j.z1 - j.z0, { at: [x + 0.2, j.y - 0.12 + (R() - 0.5) * 0.02, (j.z0 + j.z1) / 2], color: R() < 0.5 ? OAK : 0xa98560 }); for (let x = j.x0 + 0.4; x < q.x0; x += 4.2) for (const z of [j.z0 + 0.1, j.z1 - 0.1]) K.cyl('wood', 0.2, 0.17, 12, 8, { at: [x, -17.2, z], color: DARK }); lamp(K, j.x0 + 0.7, j.y, j.z0 + 0.5); }
    // retaining wall where the town stands over the quay
    for (let z = -246; z > -344; z -= 4) { const top = max(terrain(-85, z - 2), q.y + 3) + 0.4; if (city(-94.6, z - 2).d < 1.4) continue; K.box('stone', 6, top + 17, 4.04, { at: [-92.4, -17, z - 2], color: (z / 4) % 2 ? STONE_D : 0xc8ae90 }); K.box('stone', 6.4, 0.3, 4.1, { at: [-92.4, top, z - 2], color: STONE_L }); K.box('stone', 0.5, 1.05, 4.04, { at: [-95, top + 0.3, z - 2], color: STONE }); }
    // Hull shape shared by everything afloat: pointed bow, transom stern, real sheer.
    const hull = (L, B, H, inner = 0) => { const rows = []; for (let i = 0; i <= 14; i++) { const t = i / 14, bow = 1 - max(0, (t - 0.45) / 0.55) ** 2.3, w = (B / 2 - inner) * bow * (0.74 + 0.26 * min(1, t / 0.4)), sh = H * (1 + 0.3 * (2 * t - 0.85) ** 2), r = []; for (let j = 0; j <= 8; j++) { const a = (j / 8) * 2 - 1, u = abs(a); r.push([Math.sign(a) * w * u ** 0.55, inner + sh * u ** 2.2 + (1 - bow) * H * 0.35, (t - 0.5) * L]); } rows.push(r); } return rows; };
    const boat = (x, y, z, ry, L, tone, full = true) => {
      const B = L * 0.34, H = L * 0.16, f = frame(x, y, z, ry), g = hull(L, B, H), o = { at: [x, y, z], ry }; K.add('wood', strip(g), { ...o, color: tone }); K.add('wood', strip(hull(L * 0.985, B, H, 0.06).map((r) => [...r].reverse())), { ...o, color: OAK });
      K.add('wood', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...g.map((r) => new V(...r[0])), ...[...g].reverse().map((r) => new V(...r[8]))]), 40, 0.05, 5), { ...o, color: 0xe6d6b4 });
      { const s = new THREE.Shape(); g[0].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath(); K.add('wood', new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), { at: f(0, 0, -L / 2), ry, color: tone }); }
      if (full) { for (const t of [-0.22, 0.06, 0.26]) K.box('wood', B * 0.84, 0.06, 0.3, { at: f(0, H * 0.72, t * L), ry, color: OAK }); for (const s of [-1, 1]) { const oar = new THREE.CylinderGeometry(0.03, 0.03, L * 0.55, 6).rotateX(PI / 2 - 0.05); K.add('wood', oar, { at: f(s * B * 0.16, H * 0.86, 0.02 * L), ry, color: 0xcbb184 }); } }
    };
    const W = -9.12; boat(-113, W, -309.6, PI / 2 + 0.04, 5.6, 0x3f6a66); boat(-130.5, W, -273.2, PI / 2 + 0.06, 6.2, 0x8a3f3a); boat(-133, W, -279.6, PI / 2 - 0.05, 4.8, 0xd0913a); boat(-131, W, -301.2, -PI / 2, 5.4, 0x486079); boat(-136, W, -293.4, PI / 2, 5, 0xe3d6ba);
    // on the stocks: ribs standing proud of half-planked sides
    { const x = -111, z = -281, y = q.y + 0.75, L = 12, B = 4, H = 2, ry = 0, g = hull(L, B, H); K.add('wood', strip(g.map((r) => r.slice(2, 7))), { at: [x, y, z], ry, color: 0xb88d5c }); K.add('wood', strip(g.map((r) => r.slice(2, 7).reverse())), { at: [x, y + 0.03, z], ry, color: 0xa67c4e });
      for (let i = 0; i <= 14; i++) { const c = new THREE.CatmullRomCurve3(g[i].map((p) => new V(p[0] * 0.97, p[1] + 0.06, p[2]))); K.add('wood', new THREE.TubeGeometry(c, 14, 0.07, 5), { at: [x, y, z], ry, color: 0xd0a877 }); }
      K.box('wood', 0.24, 0.3, L + 0.6, { at: [x, y - 0.18, z], color: DARK }); for (let i = -5; i <= 5; i += 2.5) K.box('wood', 1.1, 0.62, 0.36, { at: [x, q.y, z + i], color: OAK }); for (const s of [-1, 1]) for (const i of [-3.6, 0, 3.4]) { const p = new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6).rotateZ(s * 0.72); K.add('wood', p, { at: [x + s * 2.5, q.y + 0.86, z + i], color: DARK }); } solids.push({ x, z: z - 5, r: 1.9 }, { x, z: z - 3, r: 2.4 }, { x, z: z + 1, r: 2.6 }, { x, z: z + 4, r: 1.9 });
      for (let i = 0; i < 9; i++) K.box('wood', 0.34, 0.09, 5.4, { at: [x + 5.6 + (i % 3) * 0.37, q.y + ((i / 3) | 0) * 0.1, z - 4], ry: 0.04 * (i % 2), color: i % 2 ? 0xc79c68 : 0xb5895a }); solids.push({ x: x + 6, z: z - 5.4, r: 0.9 }, { x: x + 6, z: z - 3.4, r: 0.9 }); }
    // sheer-legs crane
    { const x = -115.5, z = -296; for (const s of [-1, 1]) { const p = new THREE.CylinderGeometry(0.12, 0.17, 8.6, 8).rotateZ(s * 0.22).rotateX(-0.2); K.add('wood', p, { at: [x + s * 0.95, q.y + 4.2, z], color: DARK }); } K.cyl('gold', 0.2, 0.2, 0.3, 8, { at: [x, q.y + 8.1, z - 0.9] }); K.cyl('cloth', 0.03, 0.03, 5.4, 5, { at: [x, q.y + 2.7, z - 0.9], color: 0xb79a68 }); K.cyl('wood', 0.32, 0.4, 0.9, 12, { at: [x, q.y + 1.8, z - 0.9], color: OAK }); solids.push({ x, z, r: 2.1 }); }
    // Ysolde's own boat, hung under a small roof
    { const x = -101.5, z = -285, y = q.y; for (const a of [-1.3, 1.3]) for (const b of [-2.9, 2.9]) K.box('wood', 0.22, 3.4, 0.22, { at: [x + a, y, z + b], color: DARK }); boat(x, y + 1.15, z, 0, 5.2, 0x8f7350); for (const b of [-1.9, 1.7]) K.box('stone', 1.5, 1.15, 0.5, { at: [x, y, z + b], color: STONE }); const r = new THREE.Shape([[-2.1, 0], [0, 1.25], [2.1, 0], [2, -0.16], [0, 1.02], [-2, -0.16]].map((p) => new THREE.Vector2(...p))); K.add('roof', new THREE.ExtrudeGeometry(r, { depth: 7, bevelEnabled: false }).translate(0, 0, -3.5), { at: [x, y + 3.4, z], color: COPPER }); solids.push({ x, z: z - 1.9, r: 1.5 }, { x, z: z + 0.2, r: 1.5 }, { x, z: z + 1.9, r: 1.5 }); }
    D.at = q.y; const up = (n, fn) => { const real = K.add.bind(K); K.add = (m, g, o = {}) => real(m, g, o.m ? o : { ...o, at: [o.at?.[0] ?? 0, (o.at?.[1] ?? 0) + n, o.at?.[2] ?? 0], foot: o.foot > -90 ? o.foot + n : o.foot }); fn(); delete K.add; };
    up(q.y, () => { D.barrels(-118.4, -271.4); D.crates(-100.6, -295.5, 1.2); D.crates(-118, -302.6, 0.3); D.cart(-105.2, -301.6, 1.1, 'barrels'); });
    for (const z of [-279, -288.4]) { const f = frame(-96, q.y, z, -PI / 2); K.add('stone', archWall(8, 5.6, 0.7, 2.2, 2.6), { at: f(0, 0, -0.2), ry: -PI / 2, color: STONE }); K.add('wood', archPanel(2.2, 2.6), { at: f(0, 0, 0.02), ry: -PI / 2, color: z < -280 ? 0x3f6f68 : 0x7a4a36 }); for (const b of [1, 2.6]) K.box('wood', 4, 0.14, 0.08, { at: f(0, b, 0.08), ry: -PI / 2, color: IRON }); }

    /* ---- Bell Green ---- */
    { const c = COURTS.bell, g = new THREE.CircleGeometry(10.6, 56); g.rotateX(-PI / 2); K.add('grass', g, { at: [c.x, c.y + 0.14, c.z], color: 0x7f9a4c }); ring(10.6, 11.1, c, c.y + 0.15, STONE_L); K.cyl('stone', 11.1, 11.1, 0.12, 56, { at: [c.x, c.y, c.z], color: STONE_D });
      const ry = 0.5, f = frame(c.x, c.y, c.z, ry); moving.bells = []; // an open frame, bells graded big to small
      for (let i = 0; i <= 7; i++) { const a = (i - 3.5) * 1.75, h = 4.9 - i * 0.24; K.box('stone', 0.7, 0.4, 1.5, { at: f(a, 0.1, 0), ry, color: STONE_L }); K.box('wood', 0.26, h, 0.26, { at: f(a, 0.4, 0), ry, color: DARK }); for (const s of [-1, 1]) { const p = new THREE.CylinderGeometry(0.07, 0.07, 2.2, 6).rotateX(-s * 0.5); K.add('wood', p, { at: f(a, 1.35, s * 0.52), ry, color: DARK }); } if (i < 7) solids.push({ x: f(a + 0.87, 0, 0)[0], z: f(a + 0.87, 0, 0)[2], r: 0.75 }); }
      const beam = new THREE.BoxGeometry(12.9, 0.3, 0.34).rotateZ(-0.137); K.add('wood', beam, { at: f(0, 4.5, 0), ry, color: OAK }); const rf = new THREE.Shape([[-1.15, 0], [0, 0.8], [1.15, 0], [1.06, -0.14], [0, 0.6], [-1.06, -0.14]].map((p) => new THREE.Vector2(...p))); K.add('roof', new THREE.ExtrudeGeometry(rf, { depth: 13.6, bevelEnabled: false }).translate(0, 0, -6.8).rotateY(PI / 2).rotateZ(-0.137), { at: f(0, 4.75, 0), ry, color: COPPER });
      const prof = [[0, 0], [0.12, 0.02], [0.24, -0.06], [0.31, -0.3], [0.35, -0.58], [0.47, -0.82], [0.5, -0.92], [0.44, -0.92], [0.3, -0.6], [0, -0.1]].map((p) => new THREE.Vector2(...p)), bg = new THREE.LatheGeometry(prof, 28), bm = new THREE.MeshStandardMaterial({ color: 0xb0813e, roughness: 0.42, metalness: 0.5, side: 2 });
      for (let i = 0; i < 7; i++) { const b = new THREE.Group(), m = new THREE.Mesh(bg, bm), t = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8).translate(0, -0.92, 0), bm), s = 1.42 - i * 0.125; b.add(m, t); b.scale.setScalar(s); b.position.set(...f((i - 3) * 1.75, 4.28 - i * 0.24, 0)); b.rotation.order = 'YXZ'; b.rotation.y = ry; m.castShadow = true; scene.add(b); moving.bells.push({ b, v: 0, a: 0 }); }
      for (const a of [0.2, 1.9, 2.8, 4.1, 5.2]) { const x = c.x + sin(a) * 14.4, z = c.z + cos(a) * 14.4; up(c.y, () => (a > 4 || a < 1 ? D.bench(x, z, a + PI) : D.planter(x, z))); lamp(K, c.x + sin(a + 0.35) * 16, c.y, c.z + cos(a + 0.35) * 16); } }

    /* ---- Chart Court: the rotunda and its unfinished globe (the floor map is laid later) ---- */
    { const c = chartHouse, y = 14, O = (q, color = STONE) => ({ at: [c.x, y + q, c.z], ry: PI / 10, color }); K.cyl('stone', 7.6, 7.3, 3.6, 10, O(-2.6, STONE_D)); K.cyl('stone', 6.4, 6.4, 8.6, 10, O(1)); K.cyl('stone', 6.9, 6.9, 0.4, 10, O(5.2, STONE_L)); K.cyl('stone', 7, 7, 0.6, 10, O(9.4, STONE_L));
      for (let i = 0; i < 10; i++) { const a = PI / 10 + ((i + 0.5) / 10) * 2 * PI, ap = 6.4 * cos(PI / 10) + 0.05, b = PI / 10 + (i / 10) * 2 * PI; for (const [h, w, s] of [[1.5, 0.75, 1.7], [6.3, 0.6, 1.2]]) { K.add(i % 3 ? 'winA' : 'winB', archPanel(w, s), { at: [c.x + sin(a) * ap, y + h, c.z + cos(a) * ap], ry: a, keepUV: true }); K.add('stone', archWall(w * 2 + 0.5, s + w + 0.7, 0.24, w, s), { at: [c.x + sin(a) * (ap + 0.04), y + h, c.z + cos(a) * (ap + 0.04)], ry: a, color: STONE_L }); } K.cyl('stone', 0.5, 0.42, 9.6, 8, { at: [c.x + sin(b) * 6.6, y, c.z + cos(b) * 6.6], color: STONE_L }); }
      const dome = new THREE.LatheGeometry([[6.8, 0], [6.9, 0.6], [6.4, 2], [5.2, 3.5], [3.3, 4.7], [1.5, 5.2], [1.4, 5.6], [0, 5.7]].map((p) => new THREE.Vector2(...p)), 30); K.add('roof', dome, { at: [c.x, y + 10, c.z], color: COPPER });
      const gy = y + 18.4; for (let i = 0; i < 6; i++) K.add('gold', new THREE.TorusGeometry(2.4, 0.07, 6, 40).rotateY((i * PI) / 6), { at: [c.x, gy, c.z] }); for (const q of [-1.5, -0.8, 0, 0.8, 1.5]) K.add('gold', new THREE.TorusGeometry(sqrt(5.76 - q * q), q ? 0.05 : 0.1, 6, 40).rotateX(PI / 2), { at: [c.x, gy + q, c.z] }); K.cyl('gold', 0.12, 0.12, 6, 8, { at: [c.x, y + 15.4, c.z] });
      // copper continents on two thirds of it; the rest she never saw, and left open
      for (let i = 0; i < 26; i++) { const a = R() * 4.1, b = (R() - 0.5) * 2, g = new THREE.SphereGeometry(2.42, 6, 5, a, 0.35 + R() * 0.35, PI / 2 - b, 0.25 + R() * 0.3); K.add('roof', g, { at: [c.x, gy, c.z], color: R() < 0.5 ? COPPER : 0xc08a5c }); } spires.push([c.x, y + 21.4, c.z]); up(14, () => { D.bench(-30.5, -352.5, -2.3); D.planter(-33.2, -370.6); D.crates(-49.6, -351.8, 0.8); }); for (const a of [0.2, 2.2, 3.3, 5.1]) lamp(K, COURTS.chart.x + sin(a) * 12.2, 14, COURTS.chart.z + cos(a) * 12.2); }

    /* ---- Masons' yard: the arch, its timber centring, cut stone ---- */
    { const c = COURTS.mason, y = c.y, ry = -0.75, f = frame(c.x, y, c.z, ry), Rr = 4.4, o = (p, color) => ({ at: f(...p), ry, color }); for (const s of [-1, 1]) { K.box('stone', 2.4, 0.6, 2.6, o([s * 5.4, 0, 0], STONE_D)); K.box('stone', 1.9, 3.4, 2.1, o([s * 5.4, 0.6, 0], STONE)); K.box('stone', 2.3, 0.35, 2.5, o([s * 5.4, 4, 0], STONE_L)); const p = f(s * 5.4, 0, 0); solids.push({ x: p[0], z: p[2], r: 1.75 }); }
      const n = 17; for (let i = 0; i < n; i++) { if (i > 5 && i < 12) continue; const a = ((i + 0.5) / n) * PI, w = (PI * (Rr + 0.5)) / n - 0.05, g = new THREE.BoxGeometry(1.15, w, 1.9); g.rotateZ(a); g.translate(cos(a) * (Rr + 0.75), sin(a) * (Rr + 0.75), 0); K.add('stone', g, { at: f(0, 4.35, 0), ry, color: i % 2 ? STONE_L : STONE }); }
      for (const z of [-0.7, 0.7]) { const t = new THREE.TorusGeometry(Rr, 0.11, 5, 30, PI); K.add('wood', t, { at: f(0, 4.35, z), ry, color: OAK }); for (let i = 1; i < 8; i++) { const a = (i / 8) * PI, l = sin(a) * Rr + 4.3; K.box('wood', 0.14, l, 0.14, { at: f(cos(a) * Rr * 0.98, 0.05, z), ry, color: DARK }); } K.box('wood', Rr * 2, 0.14, 0.14, o([0, 4.3, z], DARK)); for (const s of [-1, 1]) { const b = new THREE.CylinderGeometry(0.06, 0.06, 5.2, 6).rotateZ(s * 0.75); K.add('wood', b, { at: f(s * 1.8, 2.2, z), ry, color: OAK }); } }
      for (const a of [-3, -1, 1, 3]) { const p = f(a, 0, 0); solids.push({ x: p[0], z: p[2], r: 1.15 }); } K.box('stone', 1.15, 0.75, 1.9, o([0.2, 2.1, 3.1], STONE_L)); K.cyl('cloth', 0.03, 0.03, 7.4, 5, { at: f(0.2, 2.85, 3.1), color: 0xb79a68 }); for (const s of [-1, 1]) { const b = new THREE.CylinderGeometry(0.11, 0.16, 10.8, 8).rotateZ(s * 0.18); K.add('wood', b, { at: f(0.2 + s * 0.95, 5.2, 3.1), ry, color: DARK }); const p = f(0.2 + s * 1.9, 0, 3.1); solids.push({ x: p[0], z: p[2], r: 0.4 }); } { const p = f(0.2, 0, 3.1); solids.push({ x: p[0], z: p[2], r: 0.9 }); }
      for (const [a, r, k] of [[1.1, 11.6, 5], [2.3, 11.8, 4], [3.5, 11.9, 6], [5.3, 11.4, 3]]) { const x = c.x + sin(a) * r, z = c.z + cos(a) * r; for (let i = 0; i < k; i++) K.box('stone', 1.2, 0.62, 0.8, { at: [x + ((i % 3) - 1) * 0.1 + (i < 3 ? (i - 1) * 1.28 * cos(a) : (i - 3.5) * 1.28 * cos(a)), y + (i < 3 ? 0 : 0.63), z - (i < 3 ? (i - 1) : i - 3.5) * 1.28 * sin(a)], ry: a + (R() - 0.5) * 0.1, color: R() < 0.5 ? STONE_L : STONE }); solids.push({ x, z, r: 1.5 }); } up(y, () => { D.cart(c.x - 10.6, c.z + 3.4, 0.6, 'sacks'); D.barrels(c.x + 4, c.z - 12.4, 2); }); for (const a of [0.5, 1.8, 4.5]) lamp(K, c.x + sin(a) * 13.4, y, c.z + cos(a) * 13.4); }

    /* ---- Honey Mill: hives and beds here, the sails turn in main.js ---- */
    { const c = COURTS.mill, y = c.y, M = mill, O = (q, color) => ({ at: [M.x, y + q, M.z], ry: PI / 8, color }); K.cyl('stone', 4.6, 4.2, 5, 8, O(-2.4, STONE_D)); K.cyl('stone', 4.5, 4.5, 0.3, 8, O(2.6, STONE_L)); K.cyl('plaster', 3.9, 2.8, 9.4, 8, O(2.8, 0xf3e3c4)); K.cyl('wood', 3.2, 3.2, 0.3, 8, O(12.2, DARK)); K.add('roof', new THREE.LatheGeometry([[3.25, 0], [3.1, 1.1], [2.3, 2.3], [1, 3.1], [0, 3.3]].map((p) => new THREE.Vector2(...p)), 20), { at: [M.x, y + 12.4, M.z], color: COPPER });
      const a = atan2(c.x - M.x, c.z - M.z), f = frame(M.x, y, M.z, a); for (const [h, r] of [[5, 3.45], [8.6, 3.05]]) for (const s of [-PI / 4, 0, PI / 4]) K.add('winA', archPanel(0.4, 1), { at: [M.x + sin(a + s) * r, y + h, M.z + cos(a + s) * r], ry: a + s, keepUV: true }); K.add('stone', archWall(2.4, 3, 0.8, 0.8, 1.6), { at: f(0, 0, 4.1), ry: a, color: STONE_L }); K.add('wood', archPanel(0.8, 1.6), { at: f(0, 0, 4.2), ry: a, color: 0x8b4b3c });
      const hub = f(0, 12.6, 3.5), sails = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x6a4a34, roughness: 0.9 }), cloth = new THREE.MeshStandardMaterial({ color: 0xf1e6cf, roughness: 1, side: 2 }); sails.position.set(...hub); sails.rotation.order = 'YXZ'; sails.rotation.y = a; for (let i = 0; i < 5; i++) { const s = new THREE.Group(), spar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8.4, 0.2).translate(0, 4.2, 0), wood), sh = new THREE.Shape([[0.1, 1.3], [1.7, 1.9], [1.9, 7.4], [0.1, 8.2]].map((p) => new THREE.Vector2(...p))), m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateY(0.22), cloth); spar.castShadow = m.castShadow = true; s.add(spar, m); for (let k = 0; k < 5; k++) s.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.07).translate(0.9, 2.2 + k * 1.2, 0.02).rotateY(0.22), wood)); s.rotation.z = (i * 2 * PI) / 5; sails.add(s); } { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.8, 10).rotateX(PI / 2), wood); sails.add(h); } scene.add(sails); moving.sails = sails;
      moving.hives = []; const coil = []; for (let i = 0; i <= 22; i++) { const t = i / 22, r = 0.43 * sqrt(max(0, 1 - (t * 0.97) ** 2.6)) + 0.02 * abs(sin(t * 26)); coil.push(new THREE.Vector2(r, t * 0.72)); } coil.push(new THREE.Vector2(0.001, 0.735));
      for (let i = 0; i < 13; i++) { const b = -2.5 + i * 0.24 + (i > 6 ? 1.7 : 0), r = 12.6 + (i % 2) * 1.3, x = c.x + sin(b) * r, z = c.z + cos(b) * r; if (region(x, z) > -1) continue; K.box('wood', 1, 0.5, 0.8, { at: [x, y, z], ry: b, color: DARK }); const skep = new THREE.LatheGeometry(coil, 18), uv = skep.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getY(j) * 0.8, uv.getX(j) * 2.6); /* straw runs round the hive */ K.add('wood', skep, { at: [x, y + 0.5, z], color: i % 3 ? 0xe0bd7a : 0xcfa864, keepUV: true }); K.box('dark', 0.16, 0.09, 0.06, { at: [x - sin(b) * 0.42, y + 0.53, z - cos(b) * 0.42], ry: b, color: 0xffffff }); solids.push({ x, z, r: 0.6 }); moving.hives.push(new V(x, y + 0.9, z)); }
      ring(4.2, 4.6, c, y + 0.14, STONE_L); K.cyl('stone', 4.6, 4.6, 0.14, 40, { at: [c.x, y, c.z], color: STONE_D }); { const g = new THREE.CircleGeometry(4.2, 40); g.rotateX(-PI / 2); K.add('grass', g, { at: [c.x, y + 0.15, c.z], color: 0x6f8a44 }); } const tone = [0xff8fa6, 0xffc04c, 0xc79cf5, 0xf6efe0, 0xff7a5a]; for (let i = 0; i < 240; i++) { const a2 = R() * 6.3, r = sqrt(R()) * 4, g = new THREE.PlaneGeometry(0.55, 0.55); g.rotateZ(R() * 6); g.rotateX(-0.8 + R() * 0.9); K.add('ivy', g, { at: [c.x + sin(a2) * r, y + 0.3 + R() * 0.3, c.z + cos(a2) * r], ry: R() * 6, color: i % 2 ? tone[(r * 1.25) | 0] : 0x7d9a4e, keepUV: true }); } solids.push({ x: c.x, z: c.z, r: 4.6 }); moving.hives.push(new V(c.x, y + 0.9, c.z), new V(c.x + 2, y + 0.8, c.z - 1)); up(y, () => { D.cart(c.x - 8.5, c.z + 11, 2.1, 'hay'); D.bench(c.x - 6.4, c.z - 6, 0.8); }); for (const a2 of [0.6, 3.6, 5.4]) lamp(K, c.x + sin(a2) * 15.4, y, c.z + cos(a2) * 15.4); }

    /* ---- Star Court: observatory and tide-driven orrery ---- */
    { const c = COURTS.star, y = c.y, T = observatory, O = (q, color = STONE, ry = PI / 8) => ({ at: [T.x, y + q, T.z], ry, color }); K.cyl('stone', 10, 9.7, 4, 16, O(-2.8, STONE_D)); K.cyl('stone', 8.2, 8, 9, 16, O(1.2)); K.cyl('stone', 8.8, 8.8, 0.7, 32, O(10.2, STONE_L)); K.cyl('stone', 8.3, 8.3, 0.9, 32, O(10.8, STONE_D));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; K.box('stone', 0.8, 9.2, 0.7, { at: [T.x + sin(a) * 8.3, y + 1.1, T.z + cos(a) * 8.3], ry: a, color: STONE_L }); const b = a + PI / 16; if (abs(Math.sin(b)) > 0.25 || cos(b) < 0) { K.add(i % 3 ? 'winA' : 'winB', archPanel(0.7, 3.2), { at: [T.x + sin(b) * 8.07, y + 3.4, T.z + cos(b) * 8.07], ry: b, keepUV: true }); } }
      K.add('stone', archWall(5, 6, 1.4, 1.5, 3), { at: [T.x, y, T.z + 8.6], color: STONE_L }); K.add('wood', archPanel(1.5, 3), { at: [T.x, y, T.z + 8.9], color: 0x2f5a58 });
      const g = new THREE.SphereGeometry(8, 40, 16, PI / 2 + 0.16, 2 * PI - 0.32, 0, PI / 2); K.add('roof', g, { at: [T.x, y + 11.6, T.z], color: COPPER }); K.add('dark', new THREE.SphereGeometry(7.7, 24, 12, 0, 2 * PI, 0, PI / 2), { at: [T.x, y + 11.6, T.z] }); for (const s of [-1, 1]) K.add('gold', new THREE.TorusGeometry(8.06, 0.14, 6, 40, PI).rotateY(-PI / 2 + s * 0.16), { at: [T.x, y + 11.6, T.z] });
      { const t = new THREE.CylinderGeometry(0.5, 0.72, 7.5, 20).rotateX(0.85); K.add('gold', t, { at: [T.x, y + 16.4, T.z + 6.6] }); K.add('gold', new THREE.CylinderGeometry(0.62, 0.62, 0.5, 20).rotateX(0.85), { at: [T.x, y + 18.85, T.z + 9.4] }); } spires.push([T.x, y + 19.7, T.z - 1]);
      ring(5.6, 6, c, y + 0.035, STONE_L); ring(8.6, 8.9, c, y + 0.035, 0x6f958b); ring(12.4, 12.7, c, y + 0.035, STONE_L); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, p = new THREE.PlaneGeometry(i % 6 ? 0.14 : 0.36, i % 6 ? 1.6 : 3.2); p.rotateX(-PI / 2); K.add('gold', p, { at: [c.x + sin(a) * 14.6, y + 0.04, c.z + cos(a) * 14.6], ry: a }); }
      K.cyl('stone', 2.4, 2.2, 0.5, 12, { at: [c.x, y, c.z], color: STONE_D }); K.cyl('stone', 1.3, 0.9, 1.5, 12, { at: [c.x, y + 0.5, c.z], color: STONE }); solids.push({ x: c.x, z: c.z, r: 2.5 });
      const or = new THREE.Group(), gold = mats.gold, ball = (r, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 })); m.castShadow = true; return m; }; or.position.set(c.x, y + 4.6, c.z); or.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 10).translate(0, -1.4, 0), gold)); { const s = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16), mats.glow); or.add(s); }
      moving.orrery = []; for (const [r, b, color, sp, tilt] of [[1.7, 0.2, 0x8d8272, 0.5, 0.05], [2.7, 0.32, 0x5b978c, 0.31, -0.08], [3.8, 0.26, 0xb9553f, 0.2, 0.1], [5.1, 0.55, 0xd9a94f, 0.11, -0.05], [6.4, 0.42, 0x6a7fa5, 0.07, 0.07]]) { const g2 = new THREE.Group(), hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 6, 72).rotateX(PI / 2), gold), p = ball(b, color); hoop.castShadow = true; p.position.x = r; g2.add(hoop, p); if (b > 0.5) { const q2 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 4, 36).rotateX(PI / 2 - 0.4), gold); q2.position.x = r; g2.add(q2); } if (b > 0.3 && b < 0.4) { const m = ball(0.09, 0xf1e6cf); m.position.set(r + 0.55, 0.1, 0); g2.add(m); } g2.rotation.x = tilt; g2.rotation.y = r * 2; or.add(g2); moving.orrery.push({ g: g2, sp }); } for (const a of [0.3, 1.9]) or.add(new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.05, 0.05).rotateY(a), gold)); scene.add(or);
      for (const a of [1.1, 1.95, 4.35, 5.2]) { up(y, () => D.bench(c.x + sin(a) * 16.6, c.z + cos(a) * 16.6, a + PI)); lamp(K, c.x + sin(a + 0.4) * 17.6, y, c.z + cos(a + 0.4) * 17.6); } }

    /* ---- slim towers on the hill, and washing across the steeper lanes ---- */
    for (const [x, z, r, h] of spikes) tower(K, x, z, r, h, { y: terrain(x, z), base: 6, cap: r * 4.2 });
    for (const [id, at] of [['fog', 24], ['blank', 17], ['chisel', 22], ['honey', 20], ['rope', 34], ['orchard', 24]]) { const s = STREETS.find((q) => q.id === id), a = along(s, at, -s.w - 0.5), b = along(s, at + 1.4, s.w + 0.5); if (inPlot(a.x, a.z, 0.9) && inPlot(b.x, b.z, 0.9)) pegs.push(...D.line([a.x, a.y + 7, a.z], [b.x, b.y + 7.5, b.z], 0.5, 5)); }
  });

  /* ----- town walls: up the east side, across the top, and a sea wall to the west ----- */
  zone((K) => {
    const run = (x0, z0, x1, z1, inner) => { const l = hypot(x1 - x0, z1 - z0), n = Math.round(l / 12), a = atan2(x1 - x0, z1 - z0) + PI / 2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, w = l / n, y = max(terrain(x + inner[0] * 4, z + inner[1] * 4), 0), h = inner[2]; K.box('stone', w + 0.1, h + 22, 3.6, { at: [x, y - 22, z], ry: a, color: STONE }); K.box('stone', w + 0.1, 0.45, 4.2, { at: [x, y + h, z], ry: a, color: STONE_L }); const f = frame(x - inner[0] * 1.6, 0, z - inner[1] * 1.6, a); f.ry = a; merlons(K, f, w, y + h + 0.45, 0.6); } };
    run(93, -309, 93, -446, [-1, 0, 9]); run(93, -446, -86, -446, [0, 1, 9]); run(-87, -446, -87, -346, [1, 0, 3.2]);
    for (const [x, z, r, h] of [[93, -356, 4.6, 19], [93, -402, 4.6, 19], [93, -446, 5.4, 22], [46, -446, 4.6, 19], [-40, -446, 4.6, 19], [-87, -446, 5.4, 22], [-88, -392, 3.8, 13], [-89, -345, 3.8, 14]]) tower(K, x, z, r, h, { y: max(0, terrain(x > 90 ? 88 : x, max(z, -441))), base: 24, cap: r * 2.4 });
    for (const s of [-1, 1]) flag(s * 2.4, 31, -423.9, 0, 1.6, 5);
  });

  return { wards, moving, plots, update(dt, T, cam) { // swap each ward between its two versions
    const near = mobile ? 26 : 62; for (const w of wards) { const d = hypot(cam.x - w.c.x, cam.z - w.c.z) - w.r, hi = w.hi.visible ? d < near + 8 : d < near; w.hi.visible = hi; w.lo.visible = !hi; }
    moving.sails.rotation.z -= dt * 0.42; for (const o of moving.orrery) o.g.rotation.y += dt * o.sp; moving.bells.forEach((b) => { b.v += (-b.a * 26 - b.v * 0.55) * dt; b.a += b.v * dt; b.b.rotation.x = b.a; });
  } };
}
