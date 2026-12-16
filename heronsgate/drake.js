// Skerry, the tide drake: an original creature for Heronsgate. A wader's neck
// and feet, a keeled chest, a rudder tail. Sculpted as distance fields in
// metres, facing +Z, and baked to drake.pack by bake.mjs; not loaded in the page.
// Wings, plumes and tail fan are built live in mount.js.
import { limb, egg, smin, smax, block, mesh } from './sculpt.js';
import { SPINE, LEGS } from './drake-bones.js';
const { min, max, abs, hypot, atan2, floor, sin, PI } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const spineParts = []; for (let i = 0; i + 1 < SPINE.length; i++) { const [a, b] = [SPINE[i], SPINE[i + 1]]; spineParts.push(limb([0, a[0], a[1]], [0, b[0], b[1]], a[2], b[2])); }
const keel = egg([0, 1.62, 0.74], [0.5, 0.72, 0.84]), haunch = (s) => egg([s * 0.31, 1.62, -0.66], [0.34, 0.54, 0.56]), shoulder = (s) => egg([s * 0.33, 1.8, 0.68], [0.28, 0.5, 0.48]);
const bulk = [keel, haunch(-1), haunch(1), shoulder(-1), shoulder(1)];
const torso = (x, y, z) => { const ax = x * (z > -1.4 && z < 1.4 ? 1 + 0.12 * ss(1.4, 0.4, abs(z)) : 1); let d = 1e3; for (const f of spineParts) d = smin(d, f(ax, y, z), 0.16); for (const f of bulk) d = smin(d, f(x, y, z), 0.22); return d; };

// Legs: long shanks, backward hock, three forward toes and a spur.
const legParts = LEGS.map(({ p, hind }) => {
  const [h, k, a, t] = p, s = Math.sign(h[0]), r = hind ? [0.36, 0.2, 0.115, 0.095] : [0.29, 0.17, 0.112, 0.092], parts = [[limb(h, k, r[0], r[1]), 0.1], [limb(k, a, r[1], r[2]), 0.07], [limb(a, t, r[2], r[3]), 0.05]], horn = [];
  for (const q of [-0.5, 0, 0.5]) { const L = q ? 0.36 : 0.42, e = [t[0] + sin(q) * L, 0.055, t[2] + Math.cos(q) * L]; parts.push([limb([t[0], t[1] + 0.02, t[2]], [t[0] + sin(q) * L * 0.5, 0.1, t[2] + Math.cos(q) * L * 0.5], 0.085, 0.068), 0.07], [limb([t[0] + sin(q) * L * 0.5, 0.1, t[2] + Math.cos(q) * L * 0.5], e, 0.068, 0.056), 0.02]); horn.push(limb(e, [e[0] + sin(q) * 0.19, 0.015, e[2] + Math.cos(q) * 0.19], 0.05, 0.008)); }
  const b = [t[0] - s * 0.03, 0.06, t[2] - 0.22]; parts.push([limb(t, b, 0.055, 0.04), 0.04]); horn.push(limb(b, [b[0], 0.02, b[2] - 0.1], 0.03, 0.008));
  return { flesh: (x, y, z) => { let d = 1e3; for (const [f, q] of parts) d = smin(d, f(x, y, z), q); return d; }, horn: (x, y, z) => min(...horn.map((f) => f(x, y, z))) };
});
// Low spines from the nape to the tail: tall on the neck, gone under the saddle.
const ridge = []; for (let i = 0; i < SPINE.length - 1; i++) { const a = SPINE[i], b = SPINE[i + 1], n = i < 1 ? 0 : 2; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, y = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, r = a[2] + (b[2] - a[2]) * t, l = hypot(b[0] - a[0], b[1] - a[1]), ny = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (z > -1 && z < 1.15) continue; const h = 0.13 + 0.42 * r; ridge.push(limb([0, y + ny * r * 0.8, z + nz * r * 0.8], [0, y + ny * (r + h) - (b[0] - a[0]) / l * h * 0.8, z + nz * (r + h) - (b[1] - a[1]) / l * h * 0.8], 0.05 + r * 0.1, 0.01)); } }
const horns = (x, y, z) => min(1e3, ...ridge.map((f) => f(x, y, z)), ...legParts.map((l) => l.horn(x, y, z)));
// Blanket: the body itself, a finger thicker, cut to shape. Straps run under the keel.
const cloth = (x, y, z) => { const b = torso(x, y, z) - 0.032; return smax(b, max(abs(z - 0.1) - 0.56 - 0.05 * Math.cos(x * 9), 1.52 - y + 0.1 * sin((z - 0.1) * 5.6) ** 2), 0.02); };
const strap = (x, y, z) => { const b = torso(x, y, z) - 0.024; return max(b, min(abs(z - 0.42), abs(z + 0.24)) - 0.05); };
const flesh = (x, y, z) => { let d = torso(x, y, z); for (const l of legParts) d = smin(d, l.flesh(x, y, z), 0.13); return d; };
const all = (x, y, z) => min(smin(flesh(x, y, z), horns(x, y, z), 0.03), z > -0.7 && z < 0.9 ? min(cloth(x, y, z), strap(x, y, z)) : 1e3);

// Saddle: high cantle, pommel, skirts over the blanket.
const seat = (x, y, z) => { let d = egg([0, 2.4, 0.08], [0.26, 0.09, 0.42])(x, y, z); d = smin(d, limb([0, 2.36, 0.42], [0, 2.6, 0.5], 0.1, 0.06)(x, y, z), 0.1); d = smin(d, block([0, 2.52, -0.36], [0.23, 0.15, 0.035], 0.03, -0.35)(x, y, z), 0.09); const skirt = smax(torso(x, y, z) - 0.065, max(abs(z - 0.08) - 0.34, 1.86 - y), 0.03); return smin(d, skirt, 0.05); };

/* ---------- head, in its own space with the neck joint at the origin ---------- */
const both = (fn) => [fn(-1), fn(1)], sum = (...l) => (x, y, z) => { let d = 1e3; for (const [f, k] of l) d = smin(d, f(x, y, z), k); return d; };
const flat = (f, k) => (x, y, z) => f(x * k, y, z) / Math.max(1, k * 0.9);
const skull = sum([egg([0, 0.045, 0.1], [0.145, 0.135, 0.21]), 0.01], [limb([0, 0, -0.14], [0, 0.03, 0.06], 0.155, 0.13), 0.1], [flat(limb([0, 0.05, 0.22], [0, -0.005, 0.74], 0.1, 0.052), 1.12), 0.1], [egg([0, -0.022, 0.79], [0.045, 0.05, 0.062]), 0.05],
  ...both((s) => [limb([s * 0.092, 0.115, 0.04], [s * 0.066, 0.098, 0.34], 0.036, 0.018), 0.035]), ...both((s) => [egg([s * 0.1, -0.02, 0.08], [0.062, 0.085, 0.13]), 0.06]), ...both((s) => [egg([s * 0.032, 0.026, 0.72], [0.02, 0.02, 0.042]), 0.02]));
const eyeHole = (x, y, z) => min(egg([-0.118, 0.066, 0.185], [0.036, 0.03, 0.044])(x, y, z), egg([0.118, 0.066, 0.185], [0.036, 0.03, 0.044])(x, y, z));
const headFlesh = (x, y, z) => smax(skull(x, y, z), -eyeHole(x, y, z), 0.014);
const headHorn = (x, y, z) => { let d = 1e3; for (const s of [-1, 1]) { d = min(d, smin(limb([s * 0.085, 0.12, 0], [s * 0.15, 0.25, -0.3], 0.054, 0.04)(x, y, z), limb([s * 0.15, 0.25, -0.3], [s * 0.13, 0.31, -0.62], 0.04, 0.007)(x, y, z), 0.04), limb([s * 0.135, -0.03, 0.0], [s * 0.21, -0.04, -0.2], 0.026, 0.006)(x, y, z)); for (let i = 0; i < 7; i++) { const z0 = 0.3 + i * 0.07, w = 0.083 - i * 0.0062; d = min(d, limb([s * w, -0.028 - i * 0.004, z0], [s * w * 1.02, -0.078 - (i % 2) * 0.014 - i * 0.004, z0 + 0.008], 0.0135, 0.003)(x, y, z)); } } return min(d, limb([0, -0.04, 0.84], [0, -0.105, 0.835], 0.022, 0.004)(x, y, z)); };
const jaw = sum([flat(limb([0, 0, 0.0], [0, -0.035, 0.6], 0.072, 0.034), 0.95), 0.02], ...both((s) => [limb([s * 0.075, 0.015, -0.02], [s * 0.055, -0.01, 0.3], 0.036, 0.024), 0.03]), [limb([0, -0.06, 0.16], [0, -0.14, 0.06], 0.03, 0.008), 0.04]);

/* ---------- weights and scale coordinates ---------- */
// Where along the spine is this point, and how far round from the back?
function onSpine(x, y, z) { let best = 1e9, q = 0, up = 0, L = 0, s = 0; for (let i = 0; i + 1 < SPINE.length; i++) { const a = SPINE[i], b = SPINE[i + 1], dy = b[0] - a[0], dz = b[1] - a[1], l2 = dy * dy + dz * dz, l = Math.sqrt(l2), t = clamp(((y - a[0]) * dy + (z - a[1]) * dz) / l2), d = hypot(x, y - a[0] - dy * t, z - a[1] - dz * t) - (a[2] + (b[2] - a[2]) * t); if (d < best) { best = d; q = i + t; s = L + l * t; up = ((y - a[0] - dy * t) * dz - (z - a[1] - dz * t) * dy) / l; } L += l; } return { q, s, a: atan2(abs(x), up) / PI, d: best }; }
const N = SPINE.length - 1;
export function bakeDrake() {
  const out = [];
  const body = mesh({ f: all, box: [[-1.1, -0.02, -6.5], [1.1, 4.1, 2.8]] }, 0.0285), n = body.position.length / 3, bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4), u = new Float32Array(n * 2), kind = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => body.position[i * 3 + k]), m = onSpine(x, y, z), dF = flesh(x, y, z), dH = horns(x, y, z), dC = z > -0.7 && z < 0.9 ? cloth(x, y, z) : 1e3, dS = z > -0.7 && z < 0.9 ? strap(x, y, z) : 1e3, dT = torso(x, y, z);
    kind[i] = dC < min(dF, dS) + 0.004 ? 1 : dS < dF ? 3 : dH < dF - 0.004 ? 2 : 0;
    const t = clamp(m.q - 0.5, 0, N - 1.0001), j = floor(t), f = ss(0.12, 0.88, t - j); let w = [[j, 1 - f], [min(j + 1, N - 1), f]]; u[i * 2] = m.s; u[i * 2 + 1] = m.a;
    let leg = -1, dl = 1e3; legParts.forEach((l, k) => { const d = min(l.flesh(x, y, z), l.horn(x, y, z)); if (d < dl) { dl = d; leg = k; } }); const wl = kind[i] === 1 || kind[i] === 3 ? 0 : ss(-0.1, 0.22, dT - dl);
    if (wl > 0.004) {
      const p = LEGS[leg].p; let bd = 1e9, q = 0, s = 0, L = 0; for (let k = 0; k < 3; k++) { const a = p[k], b = p[k + 1], v = b.map((c, e) => c - a[e]), l2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, tt = clamp(((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / l2), d = hypot(x - a[0] - v[0] * tt, y - a[1] - v[1] * tt, z - a[2] - v[2] * tt); if (d < bd) { bd = d; q = k + tt; s = L + Math.sqrt(l2) * tt; } L += Math.sqrt(l2); }
      const c = clamp(q - 0.5, 0, 1.9999), k = floor(c), g = ss(0.3, 0.7, c - k), base = N + leg * 3; w = [[w[0][0], w[0][1] * (1 - wl)], [w[1][0], w[1][1] * (1 - wl)], [base + k, (1 - g) * wl], [base + min(k + 1, 2), g * wl]]; if (wl > 0.5) { u[i * 2] = 20 + s; const ax = p[Math.min(k, 2)]; u[i * 2 + 1] = 0.1 + 0.45 * abs(atan2(x - ax[0], z - ax[2] + 0.001)) / PI; }
    }
    const tot = w.reduce((a, b) => a + b[1], 0); let left = 255; w.sort((a, b) => b[1] - a[1]); for (let k = 3; k >= 0; k--) { const e = w[k] || [0, 0]; bi[i * 4 + k] = e[0]; bw[i * 4 + k] = k ? Math.round((e[1] / tot) * 255) : left; left -= k ? bw[i * 4 + k] : 0; }
  }
  out.push({ name: 'body', m: body, bi, bw, u, kind });
  const part = (name, f, box, cell, kindOf) => { const m = mesh({ f, box }, cell), c = m.position.length / 3, u2 = new Float32Array(c * 2), k2 = new Uint8Array(c); for (let i = 0; i < c; i++) { const [x, y, z] = [0, 1, 2].map((k) => m.position[i * 3 + k]); u2[i * 2] = 40 + z; u2[i * 2 + 1] = atan2(abs(x), y - 0.02) / PI; k2[i] = kindOf(x, y, z); } out.push({ name, m, u: u2, kind: k2 }); };
  part('head', (x, y, z) => min(headFlesh(x, y, z), headHorn(x, y, z)), [[-0.27, -0.2, -0.68], [0.27, 0.37, 0.89]], 0.0125, (x, y, z) => (headHorn(x, y, z) < headFlesh(x, y, z) - 0.001 ? 2 : 0));
  part('jaw', jaw, [[-0.15, -0.18, -0.1], [0.15, 0.09, 0.67]], 0.0135, () => 0);
  part('saddle', seat, [[-0.75, 1.8, -0.55], [0.75, 2.75, 0.66]], 0.021, () => 3);
  return out;
}
