// Heronsgate houses. Four building types share one kit of parts (windows, roofs,
// balconies, signs, ivy), so a street varies without looking random:
//   timber   jettied upper floors, gable to the street
//   merchant plaster with stone quoins, hipped roof, balcony
//   long     eaves to the street, row of dormers
//   stepped  stone front with a stepped gable
import * as THREE from 'three';
const { max, min, abs, hypot, atan2, sin, cos, PI, floor, round } = Math;
const L = 0xf0dcc0, D = 0xc7a582, IRON = 0x34322e;
const PLASTER = [0xf3e3c4, 0xebc9a0, 0xe3ab8d, 0xf5ecdb, 0xdccda6, 0xe9d0c0, 0xd2a184, 0xc9cbb4, 0xe8c887];
const ROOF = [0x8fc9b6, 0x86bdae, 0xa5d0bc, 0xb5776a, 0xa3685f, 0x8f6470, 0xc08a6c, 0x93c6b4];
const SHUT = [0x3f6f68, 0x8b4b3c, 0x486079, 0x7a6a3a, 0x5b4a5e, 0x2f5a4a], BEAM = [0x5e4130, 0x4b372c, 0x6d4c36], BLOOM = [0xd8734f, 0xe8b04a, 0xb0577a, 0xe9e2d6, 0x8f6fb0];

export const chimneys = [];
export function houseBuilder({ frame, archPanel, archWall }) {
  const pane = (w, h) => { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); return g; };

  return function house(K, R, x, y, z, ry, w, d, h, far = false) {
    const pick = (a) => a[(R() * a.length) | 0], f = frame(x, y, z, ry), O = (a, b, c, color) => ({ at: f(a, b, c), ry, color, foot: y });
    const put = (mat, g, a, b, c, color, extra) => K.add(mat, g, { at: f(a, b, c), ry, color, foot: y, ...extra });
    const t = R(), type = t < 0.36 ? 'timber' : t < 0.6 ? 'merchant' : t < 0.82 ? 'long' : 'stepped';
    const wall = pick(PLASTER), roof = pick(ROOF), shut = pick(SHUT), beam = pick(BEAM), gh = 3.3, n = max(1, round((h - gh) / 3)), top = gh + n * 3, cols = w > 8 ? 3 : 2;

    // A window set in its wall: frame, sill, glazing bars, then shutters or a flower box.
    const win = (a, b, c, turn = 0, ww = 1.02, wh = 1.5, arched = false, dress = true) => {
      const q = frame(...f(a, b, c), ry + turn), o = (i, j, k, color) => ({ at: q(i, j, k), ry: ry + turn, color, foot: y }), lit = R() < 0.5 ? 'winA' : 'winB';
      K.add(lit, arched ? archPanel(ww / 2, wh - ww * 0.55) : pane(ww, wh), { at: q(0, 0, 0.015), ry: ry + turn, keepUV: true });
      if (far) { K.box('stone', ww + 0.36, 0.14, 0.24, o(0, -0.14, 0.04, L)); if (!arched) K.box('stone', ww + 0.3, 0.2, 0.16, o(0, wh, 0.04, L)); return; }
      K.box('stone', ww + 0.5, 0.15, 0.42, o(0, -0.15, 0.1, L));
      if (arched) K.add('stone', archWall(ww + 0.5, wh + 0.34, 0.2, ww / 2, wh - ww * 0.55), { at: q(0, 0, 0.05), ry: ry + turn, color: L, foot: y });
      else { for (const s of [-1, 1]) K.box('stone', 0.17, wh, 0.2, o(s * (ww / 2 + 0.08), 0, 0.06, L)); K.box('stone', ww + 0.5, 0.24, 0.26, o(0, wh, 0.07, L)); K.box('wood', 0.07, wh, 0.07, o(0, 0, 0.05, 0xd9cdb8)); K.box('wood', ww, 0.07, 0.07, o(0, wh * 0.62, 0.05, 0xd9cdb8)); }
      if (!dress) return;
      const open = 0.1 + R() * 0.45;
      for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(ww * 0.52, wh, 0.07); g.translate(s * ww * 0.26, wh / 2, 0); g.rotateY(-s * open); K.add('wood', g, { at: q(s * (ww / 2 + 0.17), 0, 0.16), ry: ry + turn, color: shut, foot: y }); for (const j of [0.2, 0.8]) { const b2 = new THREE.BoxGeometry(ww * 0.46, 0.07, 0.11); b2.translate(s * ww * 0.26, wh * j, 0); b2.rotateY(-s * open); K.add('wood', b2, { at: q(s * (ww / 2 + 0.17), 0, 0.16), ry: ry + turn, color: shut, foot: y }); } }
      if (R() < 0.42) { K.box('wood', ww + 0.2, 0.24, 0.3, o(0, -0.06, 0.42, 0x7a5237)); flowers(q, ry + turn, ww, 0.2, 0.43); }
    };
    const flowers = (q, r, ww, b, c) => { const tone = pick(BLOOM); for (let i = 0; i < 7; i++) leaf(q((R() - 0.5) * ww, b + R() * 0.16, c + (R() - 0.5) * 0.16), r + (R() - 0.5), 0.42 + R() * 0.16, i % 3 ? 0x7d9a4e : tone, (R() - 0.5) * 1.1); };
    const leaf = (at, r, s, color, tilt = 0) => { const g = new THREE.PlaneGeometry(s, s); g.rotateZ(R() * 6.3); g.rotateX(tilt); K.add('ivy', g, { at, ry: r, color, keepUV: true }); };

    // Roof shell with a bell-cast: steep slopes that kick out over the eaves.
    const gable = (span, run, rh, b, c, turn = 0, over = 0.55, color = roof) => {
      const half = [[span / 2 + over + 0.25, -0.34], [span / 2 * 0.86, rh * 0.2], [0, rh]], th = 0.2, s = new THREE.Shape();
      const a = [...half, ...half.slice(0, 2).reverse().map(([i, j]) => [-i, j])]; s.moveTo(a[0][0], a[0][1]); a.slice(1).forEach((p) => s.lineTo(...p)); s.lineTo(a[4][0], a[4][1] - th); s.lineTo(a[3][0], a[3][1] - th * 1.1); s.lineTo(0, rh - th * 1.5); s.lineTo(a[1][0], a[1][1] - th * 1.1); s.lineTo(a[0][0], a[0][1] - th); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: run, bevelEnabled: false }); g.translate(0, 0, -run / 2); if (turn) g.rotateY(turn); put('roof', g, 0, b, c, color);
      const cap = new THREE.CylinderGeometry(0.15, 0.15, run + 0.1, 6); cap.rotateX(PI / 2); cap.translate(0, rh + 0.02, 0); if (turn) cap.rotateY(turn); put('roof', cap, 0, b, c, color);
      if (!far) for (let i = -run / 2 + 0.3; i < run / 2; i += 0.62) { const k = new THREE.CylinderGeometry(0.185, 0.185, 0.1, 6); k.rotateX(PI / 2); k.translate(0, rh + 0.02, i); if (turn) k.rotateY(turn); put('roof', k, 0, b, c, color); }
    };
    const gableWall = (span, run, rh, b, c, mat, color, turn = 0) => { const s = new THREE.Shape(); s.moveTo(-span / 2, 0); s.lineTo(span / 2, 0); s.lineTo(span / 2 * 0.86, rh * 0.15); s.lineTo(0, rh - 0.12); s.lineTo(-span / 2 * 0.86, rh * 0.15); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: run, bevelEnabled: false }); g.translate(0, 0, -run / 2); if (turn) g.rotateY(turn); put(mat, g, 0, b, c, color); };
    const hip = (W, Q, rh, b) => {
      const o = 0.75, X = W / 2 + o, Z = Q / 2 + o, r = max(0, (Z - X) * 0.9), i = X * 0.8, j = Z * 0.8, m = rh * 0.16, e = -0.3, rx = max(0, (X - Z) * 0.9);
      const A = [[-X, e, Z], [X, e, Z], [X, e, -Z], [-X, e, -Z]], B = [[-i, m, j], [i, m, j], [i, m, -j], [-i, m, -j]], T = [[-rx, rh, r], [rx, rh, r], [rx, rh, -r], [-rx, rh, -r]], v = [];
      for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; v.push(...A[k], ...A[l], ...B[l], ...A[k], ...B[l], ...B[k], ...B[k], ...B[l], ...T[l], ...B[k], ...T[l], ...T[k]); }
      // drop collapsed triangles where the ridge ends meet
      const P = []; for (let k = 0; k < v.length; k += 9) { const q = v.slice(k, k + 9), same = (p, s) => hypot(q[p] - q[s], q[p + 1] - q[s + 1], q[p + 2] - q[s + 2]) < 1e-4; if (!same(0, 3) && !same(3, 6) && !same(0, 6)) P.push(...q); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); put('roof', g, 0, b, 0, roof);
      K.box('wood', W + 1.45, 0.16, Q + 1.45, O(0, b - 0.46, 0, 0x6d5140));
      const bar = (p, q) => { const a = new THREE.Vector3(...p), c = new THREE.Vector3(...q), l = a.distanceTo(c); if (l < 0.05) return; const u = new THREE.CylinderGeometry(0.13, 0.13, l, 5); u.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize())); const s = a.add(c).multiplyScalar(0.5); u.translate(s.x, s.y, s.z); put('roof', u, 0, b, 0, roof); };
      for (let k = 0; k < 4; k++) { bar(A[k], B[k]); bar(B[k], T[k]); } bar([-rx, rh, r], [rx, rh, -r]);
      K.add('gold', new THREE.SphereGeometry(0.17, 8, 6), { at: f(rx, b + rh + 0.2, r) });
    };
    const chimney = (a, b, c, ch) => { chimneys.push(f(a, b + ch + 0.75, c)); K.box('stone', 0.95, ch, 0.75, O(a, b, c, 0xb98f78)); K.box('stone', 1.2, 0.2, 1, O(a, b + ch, c, L)); for (const s of [-1, 1]) K.cyl('roof', 0.15, 0.12, 0.5, 8, { at: f(a + s * 0.24, b + ch + 0.2, c), color: 0xb5674c }); };
    const dormer = (a, b, c) => { K.box('plaster', 1.5, 1.6, 1.9, O(a, b, c, wall)); win(a, b + 0.2, c + 0.96, 0, 0.8, 1.1, false, false); const q = f(a, b + 1.55, c); const s = new THREE.Shape(); s.moveTo(-1.08, -0.16); s.lineTo(0, 0.86); s.lineTo(1.08, -0.16); s.lineTo(0.98, -0.28); s.lineTo(0, 0.64); s.lineTo(-0.98, -0.28); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 2.5, bevelEnabled: false }); g.translate(0, 0, -1.2); K.add('roof', g, { at: q, ry, color: roof }); const u = new THREE.Shape(); u.moveTo(-0.75, 0); u.lineTo(0.75, 0); u.lineTo(0, 0.7); const e = new THREE.ExtrudeGeometry(u, { depth: 1.9, bevelEnabled: false }); e.translate(0, -0.04, -0.95); K.add('plaster', e, { at: q, ry, color: wall }); };
    const ivy = (a0, a1, b0, b1, c, turn = 0, dens = 7) => { const q = frame(...f(0, 0, 0), ry + turn), k = round((a1 - a0) * (b1 - b0) * dens * 0.5); for (let i = 0; i < k; i++) { const v = R() ** 1.5, u = R(), taper = 1 - v * 0.6; leaf(q(a0 + (a1 - a0) * (0.5 + (u - 0.5) * taper), b0 + (b1 - b0) * v, c + 0.08 + R() * 0.16), ry + turn + (R() - 0.5) * 0.7, 0.44 + R() * 0.3, pick([0x6f8c42, 0x5f7d3c, 0x86994a, 0x7a8a3e]), (R() - 0.5) * 0.7); } };

    /* ----- ground floor, shared ----- */
    K.box('stone', w, gh + 3, d, O(0, -3, 0, D)); K.box('stone', w + 0.3, 0.55, d + 0.3, O(0, 0, 0, D));
    const zf = d / 2, side = R() < 0.5 ? -1 : 1, dx = side * w * 0.24;

    /* ----- upper floors ----- */
    let front = zf, ridge = top;
    const sp = w / (cols + 0.3), at = (i) => (i - (cols - 1) / 2) * sp;
    if (type === 'timber') {
      const jut = far ? 0.3 : 0.34, rh = w * (0.72 + R() * 0.2);
      for (let j = 0; j < n; j++) {
        const b = gh + j * 3, q = jut * (j + 1), F = zf + q; K.box('plaster', w + 0.1, 3, d + q, O(0, b, q / 2, wall)); K.box('wood', w + 0.34, 0.34, d + q + 0.16, O(0, b - 0.06, q / 2, beam));
        const bar = (a0, b0, a1, b1, t2 = 0.24) => { const l = hypot(a1 - a0, b1 - b0), g = new THREE.BoxGeometry(t2, l, 0.16); g.rotateZ(-atan2(a1 - a0, b1 - b0)); put('wood', g, (a0 + a1) / 2, b + (b0 + b1) / 2, F + 0.06, beam); };
        for (const s of [-1, 1]) { bar(s * (w / 2 - 0.08), 0, s * (w / 2 - 0.08), 3, 0.3); if (!far) { bar(s * (w / 2 - 0.2), 0.86, s * (w / 2 - 1.15), 0.18, 0.17); bar(s * 0.22, 0.86, s * 1.1, 0.18, 0.17); } }
        for (let i = 0; i <= cols; i++) if (i && i < cols) bar(at(i) - sp / 2, 0.2, at(i) - sp / 2, 3); if (!far) { bar(-w / 2, 0.92, w / 2, 0.92, 0.2); for (let i = 0; i < 5; i++) K.box('wood', 0.22, 0.34, 0.6, O(-w / 2 + 0.3 + i * (w - 0.6) / 4, b - 0.36, F - 0.2, beam)); }
        for (let i = 0; i < cols; i++) win(at(i), b + 1.02, F, 0, 0.92, 1.35, false, i % 2 === j % 2);
        front = F;
      }
      const q = jut * n; gableWall(w + 0.1, d + q, rh, top, q / 2, 'plaster', wall); gable(w, d + q + 1.3, rh, top, q / 2);
      for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.2, hypot(w / 2, rh) * 0.94, 0.16); g.rotateZ(s * atan2(w / 2, rh)); put('wood', g, s * w * 0.245, top + rh * 0.46, front + 0.07, beam); }
      put('wood', new THREE.BoxGeometry(w * 0.5, 0.24, 0.16), 0, top + rh * 0.5, front + 0.07, beam); put('wood', new THREE.BoxGeometry(0.24, rh * 0.46, 0.16), 0, top + rh * 0.73, front + 0.07, beam); K.box('wood', w + 0.3, 0.3, 0.24, O(0, top - 0.1, front + 0.04, beam)); win(0, top + 0.55, front, 0, 0.95, 1.3, false, false); ridge = top + rh; chimney(-side * w * 0.27, top + rh * 0.25, -d * 0.2, rh * 0.75 + 0.9);
    } else if (type === 'merchant') {
      const rh = min(w, d) * 0.52; K.box('plaster', w - 0.05, top - gh, d - 0.05, O(0, gh, 0, wall)); K.box('stone', w + 0.34, 0.3, d + 0.34, O(0, gh - 0.1, 0, L));
      for (const a of [-1, 1]) for (const c of far ? [1] : [-1, 1]) for (let j = 0; gh + 0.2 + j * 0.52 < top - 0.5; j++) K.box('stone', j % 2 ? 0.62 : 0.92, 0.5, j % 2 ? 0.92 : 0.62, O(a * (w / 2 - (j % 2 ? 0.24 : 0.39)), gh + 0.2 + j * 0.52, c * (d / 2 - (j % 2 ? 0.39 : 0.24)), L));
      K.box('stone', w + 0.3, 0.25, d + 0.3, O(0, top - 0.65, 0, L)); K.box('stone', w + 0.7, 0.22, d + 0.7, O(0, top - 0.4, 0, L));
      for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) { const mid = j === 0 && cols === 3 && i === 1; win(at(i), gh + (mid ? 0.22 : 0.85) + j * 3, zf, 0, mid ? 1.15 : 1, mid ? 2.2 : 1.55, mid || j === 0, !mid); }
      if (!far) { const bw = w * 0.46, b = gh + 0.06; K.box('stone', bw, 0.2, 1.15, O(0, b, zf + 0.55, L)); for (const s of [-1, 1]) K.box('stone', 0.28, 0.6, 0.75, O(s * bw * 0.36, b - 0.58, zf + 0.34, D)); for (let i = 0; i <= 14; i++) K.box('wood', 0.045, 0.85, 0.045, O(-bw / 2 + 0.05 + (i * (bw - 0.1)) / 14, b + 0.2, zf + 1.07, IRON)); K.box('wood', bw, 0.07, 0.09, O(0, b + 1.03, zf + 1.07, IRON)); for (const s of [-1, 1]) K.box('wood', 0.07, 0.07, 1.05, O(s * (bw / 2 - 0.04), b + 1.03, zf + 0.55, IRON)); flowers(frame(...f(0, b + 1.05, zf + 1.1), ry), ry, bw * 0.8, 0.02, 0); }
      hip(w, d, rh, top + 0.2); if (!far) dormer(0, top + 0.12, zf - 1.15); ridge = top + rh; chimney(side * w * 0.3, top + 0.3, -d * 0.1, rh * 0.75 + 0.6);
    } else if (type === 'long') {
      const rh = d * 0.5; K.box('plaster', w + 0.05, top - gh, d + 0.05, O(0, gh, 0, wall)); K.box('wood', w + 0.26, 0.26, d + 0.26, O(0, gh - 0.08, 0, beam));
      for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) win(at(i), gh + 0.85 + j * 3, zf + 0.03, 0, 1.02, 1.45, false, (i + j) % 2 === 0 || j === 0);
      gableWall(d, w, rh, top, 0, 'plaster', wall, PI / 2); gable(d, w + 0.9, rh, top, 0, PI / 2);
      if (!far) for (let i = -w / 2 + 0.3; i < w / 2; i += 0.62) K.box('wood', 0.16, 0.2, 0.75, O(i, top - 0.42, zf + 0.3, beam));
      for (let i = 0; i < (far ? 1 : 2); i++) dormer(far ? 0 : (i - 0.5) * w * 0.46, top + rh * 0.16, zf - 1.35); ridge = top + rh; chimney(side * w * 0.36, top + rh * 0.45, -0.4, rh * 0.55 + 1);
    } else {
      const rh = w * 0.78; K.box('plaster', w - 0.1, top - gh, d - 0.1, O(0, gh, -0.05, wall)); gable(w - 0.2, d - 0.3, rh, top, -0.3, 0, 0.3); gableWall(w - 0.3, d - 0.5, rh, top, -0.3, 'plaster', wall);
      const st = 5; K.box('stone', w + 0.1, top - gh, 0.5, O(0, gh, zf - 0.2, 0xe3c7a2)); for (let i = 0; i < st; i++) { const sw = (w + 0.3) * (1 - i / (st + 0.35)), b = top + (i * (rh + 0.9)) / st, sh = (rh + 0.9) / st; K.box('stone', sw, sh + 0.02, 0.5, O(0, b, zf - 0.2, 0xe3c7a2)); for (const s of [-1, 1]) K.box('stone', 0.86, 0.16, 0.72, O(s * (sw / 2 - 0.36), b + sh, zf - 0.2, L)); }
      K.box('stone', w + 0.3, 0.24, 0.7, O(0, top - 0.1, zf - 0.15, L)); K.box('stone', w + 0.3, 0.24, 0.7, O(0, gh - 0.1, zf - 0.15, L));
      for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) win(at(i), gh + 0.8 + j * 3, zf + 0.06, 0, 1, 1.6, true, false);
      win(0, top + 0.75, zf + 0.06, 0, 1.1, 1.7, true, false); if (!far) K.add('gold', new THREE.TorusGeometry(0.42, 0.07, 6, 20), { at: f(0, top + rh * 0.66, zf + 0.1), ry }); K.add('gold', new THREE.SphereGeometry(0.2, 8, 6), { at: f(0, top + rh + 1.2, zf - 0.2) }); ridge = top + rh; chimney(-side * w * 0.28, top + rh * 0.2, -d * 0.22, rh * 0.75);
    }
    { // backs are lived in too
      const was = far; far = true; for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) if (R() < 0.75) win(at(i), gh + 0.9 + j * 3, -zf - (type === 'stepped' ? 0 : 0.04), PI, 0.95, 1.4); if (type === 'timber') for (let j = 0; j <= n; j++) K.box('wood', w + 0.2, 0.26, 0.16, O(0, gh + j * 3 - 0.1, -zf - 0.04, beam)); if (type !== 'merchant' && type !== 'long') win(0, top + 0.7, -zf - (type === 'stepped' ? -0.2 : 0.02), PI, 0.8, 1.1); far = was;
    }
    if (far) { K.box('wood', 1.2, 2.2, 0.12, O(dx, 0, zf + 0.03, shut)); for (const s of [-1, 1]) win(s * (w / 2 + 0.03), gh + 1, R() * 2 - 1, (s * PI) / 2, 0.9, 1.3); return; }

    /* ----- street level and side walls ----- */
    for (const s of [-1, 1]) for (let j = 0; j < n; j++) if (R() < 0.7) win(s * (w / 2 + 0.06), gh + 0.95 + j * 3, (R() - 0.5) * d * 0.4, (s * PI) / 2, 0.9, 1.35, false, false);
    K.add('stone', archWall(2.3, 3.05, 0.4, 0.8, 1.75), { at: f(dx, 0, zf + 0.1), ry, color: L, foot: y }); put('wood', archPanel(0.8, 1.75), dx, 0, zf + 0.03, shut); for (const b of [0.6, 1.6]) K.box('wood', 1.35, 0.1, 0.06, O(dx, b, zf + 0.06, IRON)); K.add('gold', new THREE.SphereGeometry(0.06, 8, 6), { at: f(dx + 0.5, 1.15, zf + 0.12) });
    K.box('stone', 2.2, 0.18, 1, O(dx, 0, zf + 0.5, L));
    const sx = -dx * 1.02, shop = R() < 0.6; win(sx, 0.95, zf, 0, shop ? 2.1 : 1.1, 1.5, false, false);
    if (shop) {
      const tone = pick([0xd9983c, 0xb9553f, 0xe9dcc0, 0x4f8d84, 0x7c5a78]), aw = w * 0.5; // striped awning with a scalloped edge
      for (let i = 0; i < 8; i++) { const s = aw / 8, g = new THREE.BoxGeometry(s, 0.05, 1.5); g.rotateX(0.5); const c = i % 2 ? 0xf2e8d2 : tone, a = sx - aw / 2 + (i + 0.5) * s; put('cloth', g, a, 2.72, zf + 0.72, c); const e = new THREE.CircleGeometry(s / 2, 8, PI, PI); put('cloth', e, a, 2.37, zf + 1.38, c); }
      const s = side * (w / 2 - 0.5), b = gh + 0.75; K.box('wood', 0.07, 0.07, 1.25, O(s, b, front + 0.6, IRON)); const g = R() < 0.5 ? new THREE.CylinderGeometry(0.46, 0.46, 0.09, 18).rotateZ(PI / 2) : new THREE.BoxGeometry(0.09, 0.8, 0.95); put('wood', g, s, b - 0.56, front + 0.75, pick([0x2f5a58, 0x7a2c35, 0x3d4a66])); for (const q of [-1, 1]) K.add('gold', [new THREE.TorusGeometry(0.2, 0.05, 6, 16), new THREE.OctahedronGeometry(0.24).scale(1, 1, 0.3), new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1, 0.3)][(R() * 3) | 0].rotateY(PI / 2), { at: f(s + q * 0.07, b - 0.56, front + 0.75), ry });
    }
    if (R() < 0.6) { const b = f(sx + side * -1.6 * (shop ? 1 : 0.8), 0, zf + 0.5); K.cyl('wood', 0.3, 0.36, 0.45, 10, { at: b, color: 0x8a6242 }); K.cyl('wood', 0.36, 0.3, 0.45, 10, { at: [b[0], b[1] + 0.45, b[2]], color: 0x8a6242 }); K.cyl('wood', 0.375, 0.375, 0.07, 10, { at: [b[0], b[1] + 0.42, b[2]], color: IRON }); }
    if (R() < 0.5) ivy(side > 0 ? w / 2 - 0.85 : -w / 2 - 0.05, side > 0 ? w / 2 + 0.05 : -w / 2 + 0.85, 0.1, type === 'timber' ? gh - 0.7 : gh + 2 + R() * 1.6, zf, 0, 26); if (R() < 0.5) ivy(-d * 0.45, d * 0.05, 0, top * 0.75, w / 2, PI / 2, 11);
  };
}
