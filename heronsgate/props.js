// Street clutter: stocked stalls, carts, barrels, crates, planters, benches.
// Everything goes through the Kit, so it merges into the existing draw calls.
import * as THREE from 'three';
const { sin, cos, PI, max } = Math;
const OAK = 0x9a7450, DARK = 0x5e4130, IRON = 0x34322e, LINEN = 0xe6dac0;

export function dresser(K, R, { frame, solids }) {
  const pick = (a) => a[(R() * a.length) | 0];
  const at = (x, y, z, ry) => { const f = frame(x, y, z, ry); return { f, ry, box: (m, w, h, d, p, color) => K.box(m, w, h, d, { at: f(...p), ry, color, foot: y }), add: (m, g, p, color) => K.add(m, g, { at: f(...p), ry, color, foot: y }) }; };
  const solid = (x, z, r) => solids.push({ x, z, r });
  const ball = (r, a = 1, b = 1, c = 1) => new THREE.IcosahedronGeometry(r, 1).scale(a, b, c);
  const jug = (s) => new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.15, 0.1], [0.145, 0.2], [0.07, 0.31], [0.06, 0.36], [0.085, 0.4]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 12);

  const barrel = (x, y, z, s = 1) => { K.cyl('wood', 0.3 * s, 0.37 * s, 0.46 * s, 12, { at: [x, y, z], color: OAK }); K.cyl('wood', 0.37 * s, 0.3 * s, 0.46 * s, 12, { at: [x, y + 0.46 * s, z], color: OAK }); for (const h of [0.12, 0.43, 0.76]) { const r = (0.385 - Math.abs(h - 0.43) * 0.17) * s; K.cyl('wood', r, r, 0.06 * s, 12, { at: [x, y + h * s, z], color: IRON }); } };
  const crate = (q, p, s, color = OAK) => { q.box('wood', s, s * 0.72, s * 0.8, p, color); for (const i of [-1, 1]) for (const j of [-1, 1]) q.box('wood', 0.07, s * 0.76, 0.07, [p[0] + (i * s) / 2, p[1] - 0.01, p[2] + j * s * 0.4], DARK); };
  const sack = (q, p, s = 1, color = 0xc9b48c) => { q.add('cloth', ball(0.27 * s, 1, 1.1, 0.85), [p[0], p[1] + 0.25 * s, p[2]], color); q.add('cloth', new THREE.ConeGeometry(0.1 * s, 0.18 * s, 8).rotateX(PI), [p[0], p[1] + 0.57 * s, p[2]], color); };
  // A tray tilted toward the buyer, heaped with produce.
  const tray = (q, x, z, w, fruit, r, squash = 1) => {
    const y = 0.93, d = 0.62, g = new THREE.BoxGeometry(w, 0.05, d); g.rotateX(-0.28); q.add('wood', g, [x, y + 0.1, z], DARK); const lip = new THREE.BoxGeometry(w, 0.13, 0.04); q.add('wood', lip, [x, y + 0.08, z + d / 2], OAK); for (const i of [-1, 1]) { const s = new THREE.BoxGeometry(0.04, 0.13, d); s.rotateX(-0.28); q.add('wood', s, [x + (i * w) / 2, y + 0.16, z], OAK); }
    const n = Math.floor(w / (r * 2.05)), m = Math.floor(d / (r * 2.05)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (R() < 0.94) { const a = x - w / 2 + r + ((i + (j % 2) * 0.4) * (w - 2 * r)) / n, b = z + d / 2 - r - (j * (d - 2 * r)) / max(1, m - 1); q.add('leaf', ball(r * (0.9 + R() * 0.2), 1, squash, 1), [a, y + 0.13 + r * 0.7 + (z - b) * 0.29, b], pick(fruit)); }
  };
  const goods = {
    fruit(q) { tray(q, -1.08, 0.55, 1.02, [0xb8402c, 0xc65334, 0xa8382e], 0.075); tray(q, 0, 0.55, 1.02, [0xd9962e, 0xe0a63c], 0.082); tray(q, 1.08, 0.55, 1.02, [0x7f9a3e, 0x92a848, 0xa3b552], 0.07); for (let i = 0; i < 3; i++) q.add('leaf', ball(0.26, 1.05, 0.78, 1.05), [1.9 + (i % 2) * 0.4, 0.2, 0.9 - i * 0.42], pick([0xc9762e, 0xb9662a, 0xd48c3a])); },
    bread(q) { for (let i = 0; i < 17; i++) { const l = R() < 0.5; q.add('leaf', l ? ball(0.15, 1.7, 0.68, 0.8) : ball(0.16, 1, 0.66, 1), [-1.4 + (i % 6) * 0.54 + R() * 0.06, 0.99 + (i > 11 ? 0.17 : 0), 0.28 + (((i / 6) | 0) % 2) * 0.42], pick([0xb07a42, 0xc08c50, 0x9c6836])); } q.box('wood', 0.9, 0.5, 0.5, [2.1, 0, 0.6], OAK); for (let i = 0; i < 6; i++) q.add('leaf', ball(0.07, 5.5, 0.8, 0.8).rotateZ(PI / 2 - 0.2 + R() * 0.4), [1.84 + i * 0.1, 0.72, 0.6], 0xbd8a4a); },
    cloth(q) { const c = [0x7a2c35, 0x2f5d62, 0xd0913a, 0x6a5486, 0xc9b899, 0x486079, 0x8a9a5c]; for (let j = 0; j < 2; j++) for (let i = 0; i < 7 - j; i++) q.add('cloth', new THREE.CylinderGeometry(0.11, 0.11, 0.85, 12).rotateX(PI / 2), [-1.3 + i * 0.43 + j * 0.2, 1.02 + j * 0.19, 0.5], c[(i + j * 3) % 7]); for (const [i, k] of [[-1.15, 0], [-0.35, 3], [0.5, 2]]) { const g = new THREE.PlaneGeometry(0.62, 0.75); q.add('cloth', g, [i, 0.52, 0.975], c[k]); } },
    pottery(q) { for (let i = 0; i < 12; i++) q.add('leaf', jug(0.75 + R() * 0.4), [-1.35 + (i % 6) * 0.53, 0.9, 0.25 + ((i / 6) | 0) * 0.42], pick([0xa8603e, 0x8f4f36, 0x4f8d84, 0xd2c3a2, 0x3f6a78])); for (let i = 0; i < 3; i++) q.add('leaf', jug(1.7), [1.95 + (i % 2) * 0.38, 0, 0.9 - i * 0.4], pick([0xa8603e, 0x9a5638])); },
  };

  return {
    stall(x, z, ry, color, kind) {
      const q = at(x, 0, z, ry); solid(x, z, 1.95); for (const i of [-1.65, 1.65]) for (const [j, h] of [[-0.85, 2.75], [0.95, 2.35]]) q.box('wood', 0.1, h, 0.1, [i, 0, j], DARK);
      q.box('wood', 3.4, 0.08, 1.0, [0, 0.84, 0.5], OAK); for (const i of [-1.5, 0, 1.5]) q.box('wood', 0.09, 0.84, 0.8, [i, 0, 0.5], DARK); q.box('wood', 3.2, 0.5, 0.05, [0, 0.3, 0.93], OAK); q.box('wood', 3.4, 0.07, 0.07, [0, 2.3, 0.95], DARK); q.box('wood', 3.4, 0.07, 0.07, [0, 2.7, -0.85], DARK);
      for (let i = 0; i < 12; i++) { const w = 3.9 / 12, c = i % 2 ? 0xf0e6d0 : color, g = new THREE.BoxGeometry(w, 0.04, 2.35); g.rotateX(0.215); q.add('cloth', g, [-1.95 + (i + 0.5) * w, 2.6, 0.15], c); q.add('cloth', new THREE.CircleGeometry(w / 2, 8, PI, PI), [-1.95 + (i + 0.5) * w, 2.35, 1.3], c); }
      goods[kind](q);
    },
    cart(x, z, ry, load, y = 0) {
      const q = at(x, y, z, ry); solid(x, z, 1.35); const bed = new THREE.BoxGeometry(1.25, 0.08, 2.1); bed.rotateX(0.07); q.add('wood', bed, [0, 0.82, 0], OAK);
      for (const s of [-1, 1]) {
        const side = new THREE.BoxGeometry(0.06, 0.4, 2.1); side.rotateX(0.07); q.add('wood', side, [s * 0.64, 1.02, 0], OAK); const arm = new THREE.BoxGeometry(0.07, 0.07, 1.5); arm.rotateX(0.2); q.add('wood', arm, [s * 0.45, 0.6, 1.6], DARK);
        q.add('wood', new THREE.TorusGeometry(0.56, 0.05, 6, 24).rotateY(PI / 2), [s * 0.78, 0.6, -0.25], DARK); q.add('wood', new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10).rotateZ(PI / 2), [s * 0.78, 0.6, -0.25], DARK); for (let i = 0; i < 5; i++) { const sp = new THREE.BoxGeometry(0.05, 1.1, 0.06); sp.rotateX((i * PI) / 5); q.add('wood', sp, [s * 0.78, 0.6, -0.25], OAK); }
      }
      q.add('wood', new THREE.CylinderGeometry(0.045, 0.045, 1.6, 8).rotateZ(PI / 2), [0, 0.6, -0.25], IRON); q.box('wood', 1.25, 0.36, 0.06, [0, 0.9, -1.04], OAK);
      if (load === 'hay') { for (let i = 0; i < 9; i++) q.add('cloth', ball(0.46, 1.1, 0.75, 1.1), [(R() - 0.5) * 0.7, 1.15 + R() * 0.45, (R() - 0.5) * 1.4], pick([0xcdb063, 0xbfa055, 0xd8bd74])); }
      else if (load === 'sacks') { for (let i = 0; i < 6; i++) sack(q, [i % 2 ? 0.28 : -0.28, 0.86, -0.65 + ((i / 2) | 0) * 0.6], 0.95, pick([0xc9b48c, 0xb8a47e, 0xd6c5a2])); }
      else if (load === 'flowers') { for (let i = 0; i < 46; i++) { const g = new THREE.PlaneGeometry(0.5, 0.5); g.rotateZ(R() * 6); g.rotateX(-0.9 + R() * 0.8); K.add('ivy', g, { at: q.f((R() - 0.5) * 1.1, 1.12 + R() * 0.35, (R() - 0.5) * 1.9), ry: R() * 6, color: i % 3 ? pick([0xe0788a, 0xf0b44c, 0xf3e9dc, 0x9c7cc0, 0xd8533f]) : 0x7d9a4e, keepUV: true }); } }
      else { for (let i = 0; i < 4; i++) { const p = q.f(i % 2 ? 0.28 : -0.28, 0.88, i < 2 ? -0.5 : 0.35); barrel(p[0], p[1], p[2], 0.66); } }
    },
    barrels(x, z, n = 3) { for (let i = 0; i < n; i++) { const a = i * 2.1 + x, r = n > 1 ? 0.46 : 0; barrel(x + sin(a) * r, 0, z + cos(a) * r, 0.92 + R() * 0.14); } solid(x, z, n > 1 ? 0.9 : 0.45); },
    crates(x, z, ry) { const q = at(x, 0, z, ry); crate(q, [0, 0, 0], 0.85); crate(q, [0.82, 0, 0.1], 0.7, 0xa98058); crate(q, [0.2, 0.62, 0], 0.62, 0xb08a60); sack(q, [-0.72, 0, 0.16]); sack(q, [-0.6, 0, -0.4], 0.85); solid(x, z, 1.15); },
    planter(x, z, y = 0) { K.cyl('stone', 0.42, 0.56, 0.62, 8, { at: [x, y, z], color: 0xd8c3a2 }); K.cyl('stone', 0.62, 0.62, 0.1, 8, { at: [x, y + 0.6, z], color: 0xeadcc4 }); const tone = pick([0xff8fa6, 0xffc04c, 0xff6a50, 0xc79cf5, 0xffa8b8]); for (let i = 0; i < 22; i++) { const g = new THREE.PlaneGeometry(0.46, 0.46); g.rotateZ(R() * 6); g.rotateX(-0.8 + R() * 0.9); const a = R() * 6.3, r = R() * 0.45; K.add('ivy', g, { at: [x + sin(a) * r, y + 0.8 + (0.5 - r) * 0.5 + R() * 0.12, z + cos(a) * r], ry: a, color: i % 2 ? tone : 0x7d9a4e, keepUV: true }); } solid(x, z, 0.7); },
    bench(x, z, ry, y = 0) { const q = at(x, y, z, ry); for (const b of [0.1, -0.1]) q.box('wood', 1.8, 0.06, 0.18, [0, 0.45, b], OAK); for (const h of [0.68, 0.88]) q.box('wood', 1.8, 0.14, 0.05, [0, h, -0.24], OAK); for (const i of [-0.75, 0.75]) { q.box('wood', 0.08, 0.45, 0.42, [i, 0, 0], IRON); q.box('wood', 0.06, 1.0, 0.06, [i, 0, -0.24], IRON); } solid(x, z, 0.8); },
    // rope across a street; returns hanging points for life.js to peg washing on
    line(a, b, sag, n) { const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; const c = new THREE.CatmullRomCurve3([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => new THREE.Vector3(...p(t)))); K.add('wood', new THREE.TubeGeometry(c, 14, 0.016, 4), { color: 0x7a6a52 }); return Array.from({ length: n }, (_, i) => { const t = 0.12 + (0.76 * (i + 0.5)) / n; return { p: p(t), ry: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) }; }); },
  };
}
