// Wick, sculpted as distance fields in metres, facing +Z; baked to tiger.pack by
// bake.mjs and not loaded in the page. Tails and mist are made live in ghost.js.
import { limb, egg, smin, smax, mesh } from './sculpt.js';
import { SPINE, LEGS } from './tiger-bones.js';
const { min, max, abs, hypot, atan2, floor, sin, cos, PI } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const both = (fn) => [fn(-1), fn(1)], sum = (...l) => (x, y, z) => { let d = 1e3; for (const [f, k] of l) d = smin(d, f(x, y, z), k); return d; };
const bones = []; for (let i = 0; i + 1 < SPINE.length; i++) { const a = SPINE[i], b = SPINE[i + 1]; bones.push([limb([0, a[0], a[1]], [0, b[0], b[1]], a[2], b[2]), 0.14]); }
// deep chest, tucked waist, heavy shoulders and haunches
const torso = sum(...bones, [egg([0, 1.2, 0.58], [0.3, 0.38, 0.52]), 0.16], [egg([0, 1.2, -0.25], [0.25, 0.23, 0.5]), 0.14], ...both((s) => [egg([s * 0.19, 1.32, 0.7], [0.17, 0.34, 0.27]), 0.14]), ...both((s) => [egg([s * 0.17, 1.18, -0.8], [0.18, 0.36, 0.34]), 0.14]), [limb([0, 1.3, 1.02], [0, 1.5, 1.3], 0.24, 0.23), 0.12]);
const legs = LEGS.map(({ p, hind }) => { const [h, k, a, t] = p, r = hind ? [0.23, 0.155, 0.088, 0.095] : [0.2, 0.14, 0.098, 0.1], l = [[limb(h, k, r[0], r[1]), 0.09], [limb(k, a, r[1], r[2]), 0.06], [limb(a, t, r[2], r[3]), 0.05], [egg([t[0], 0.075, t[2] + 0.05], [0.125, 0.08, 0.15]), 0.05]]; for (const q of [-1.5, -0.5, 0.5, 1.5]) l.push([egg([t[0] + q * 0.045, 0.06, t[2] + 0.15 - abs(q) * 0.018], [0.034, 0.05, 0.055]), 0.02]); return sum(...l); });
const flesh = (x, y, z) => { let d = torso(x, y, z); for (const l of legs) d = smin(d, l(x, y, z), 0.11); return d; };
/* head, with the nape at the origin */
const skull = sum([egg([0, 0.07, 0.12], [0.165, 0.15, 0.19]), 0.01], [limb([0, -0.02, -0.1], [0, 0.03, 0.06], 0.17, 0.15), 0.1], [egg([0, 0.0, 0.29], [0.105, 0.08, 0.115]), 0.08], ...both((s) => [egg([s * 0.052, -0.018, 0.37], [0.056, 0.048, 0.062]), 0.035]), [limb([0, 0.1, 0.2], [0, 0.052, 0.41], 0.055, 0.036), 0.05], [egg([0, 0.035, 0.43], [0.036, 0.022, 0.02]), 0.012], ...both((s) => [egg([s * 0.13, -0.02, 0.09], [0.075, 0.13, 0.09]), 0.07]), ...both((s) => [limb([s * 0.06, 0.135, 0.2], [s * 0.12, 0.12, 0.16], 0.03, 0.022), 0.03]));
const ears = (x, y, z) => min(...both((s) => { const c = [s * 0.128, 0.228, 0.03]; return smax(egg(c, [0.068, 0.088, 0.036])(x, y, z), -egg([c[0] + s * 0.004, c[1] + 0.006, c[2] + 0.036], [0.045, 0.058, 0.032])(x, y, z), 0.01); }));
const eyes = (x, y, z) => min(...both((s) => egg([s * 0.083, 0.088, 0.262], [0.03, 0.021, 0.03])(x, y, z)));
// ruff: long tufts swept back from the cheeks and crown, like flame in a draught
const tuft = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = 1.32 + i * 0.32, r = 0.16; tuft.push(limb([s * sin(a) * r, 0.04 + cos(a) * r, 0.0], [s * sin(a) * (r + 0.1 + 0.03 * (i % 2)), 0.03 + cos(a) * (r + 0.09), -0.17 - 0.05 * (i % 3)], 0.048, 0.006)); }
const head = (x, y, z) => { let d = smin(skull(x, y, z), ears(x, y, z), 0.025); for (const t of tuft) d = smin(d, t(x, y, z), 0.035); return smax(d, -eyes(x, y, z), 0.008); };
const jaw = sum([limb([0, -0.0, 0.02], [0, -0.022, 0.27], 0.07, 0.045), 0.02], [egg([0, -0.03, 0.29], [0.05, 0.034, 0.045]), 0.03]);
const fangs = (x, y, z) => min(...both((s) => limb([s * 0.048, -0.035, 0.395], [s * 0.046, -0.118, 0.385], 0.0125, 0.003)(x, y, z)), ...both((s) => limb([s * 0.085, 0.0, 0.3], [s * 0.08, -0.04, 0.3], 0.008, 0.003)(x, y, z)));
// saddle: a folded blanket of sea silk with a plain girth, and a lamp hook at the pommel
const pad = (x, y, z) => { const b = torso(x, y, z); return min(smax(b - 0.04, max(abs(z + 0.06) - 0.34, 1.2 - y + 0.06 * sin(z * 9)), 0.02), max(b - 0.022, abs(z - 0.14) - 0.04), limb([0, 1.7, 0.3], [0, 1.86, 0.36], 0.05, 0.028)(x, y, z), smax(egg([0, 1.74, -0.36], [0.2, 0.1, 0.06])(x, y, z), 1.6 - y, 0.02)); };
function spineAt(x, y, z) { let best = 1e9, q = 0, up = 0, L = 0, s = 0; for (let i = 0; i + 1 < SPINE.length; i++) { const a = SPINE[i], b = SPINE[i + 1], dy = b[0] - a[0], dz = b[1] - a[1], l2 = dy * dy + dz * dz, l = Math.sqrt(l2), t = clamp(((y - a[0]) * dy + (z - a[1]) * dz) / l2), d = hypot(x, y - a[0] - dy * t, z - a[1] - dz * t) - (a[2] + (b[2] - a[2]) * t); if (d < best) { best = d; q = i + t; s = L + l * t; up = ((y - a[0] - dy * t) * dz - (z - a[1] - dz * t) * dy) / l; } L += l; } return { q, s, a: atan2(abs(x), up) / PI }; }
const N = SPINE.length - 1;
export function bakeTiger() {
  const out = [], body = mesh({ f: flesh, box: [[-0.52, -0.01, -1.55], [0.52, 1.95, 1.75]] }, 0.023), n = body.position.length / 3, bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4), u = new Float32Array(n * 2), kind = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => body.position[i * 3 + k]), m = spineAt(x, y, z), dT = torso(x, y, z), t = clamp(m.q - 0.5, 0, N - 1.0001), j = floor(t), f = ss(0.1, 0.9, t - j); let w = [[j, 1 - f], [min(j + 1, N - 1), f]]; u[i * 2] = m.s; u[i * 2 + 1] = m.a;
    let leg = 0, dl = 1e3; legs.forEach((l, k) => { const d = l(x, y, z); if (d < dl) { dl = d; leg = k; } }); const wl = ss(-0.12, 0.16, dT - dl);
    if (wl > 0.004) { const p = LEGS[leg].p; let bd = 1e9, q = 0, s = 0, L = 0; for (let k = 0; k < 3; k++) { const a = p[k], v = p[k + 1].map((c, e) => c - a[e]), l2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, tt = clamp(((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / l2), d = hypot(x - a[0] - v[0] * tt, y - a[1] - v[1] * tt, z - a[2] - v[2] * tt); if (d < bd) { bd = d; q = k + tt; s = L + Math.sqrt(l2) * tt; } L += Math.sqrt(l2); } const c = clamp(q - 0.5, 0, 1.9999), k = floor(c), g = ss(0.25, 0.75, c - k), base = N + leg * 3; w = [[w[0][0], w[0][1] * (1 - wl)], [w[1][0], w[1][1] * (1 - wl)], [base + k, (1 - g) * wl], [base + min(k + 1, 2), g * wl]]; if (wl > 0.5) { u[i * 2] = 20 + s; u[i * 2 + 1] = 0.5; } }
    const tot = w.reduce((a, b) => a + b[1], 0); let left = 255; w.sort((a, b) => b[1] - a[1]); for (let k = 3; k >= 0; k--) { const e = w[k] || [0, 0]; bi[i * 4 + k] = e[0]; bw[i * 4 + k] = k ? Math.round((e[1] / tot) * 255) : left; left -= k ? bw[i * 4 + k] : 0; }
  }
  out.push({ name: 'body', m: body, bi, bw, u, kind });
  const part = (name, f, box, cell, kindOf) => { const m = mesh({ f, box }, cell), c = m.position.length / 3, u2 = new Float32Array(c * 2), k2 = new Uint8Array(c); for (let i = 0; i < c; i++) { const [x, y, z] = [0, 1, 2].map((k) => m.position[i * 3 + k]); u2[i * 2] = 40 + z; u2[i * 2 + 1] = atan2(abs(x), y - 0.03) / PI; k2[i] = kindOf(x, y, z); } out.push({ name, m, u: u2, kind: k2 }); };
  part('head', (x, y, z) => min(head(x, y, z), fangs(x, y, z)), [[-0.34, -0.22, -0.4], [0.34, 0.36, 0.48]], 0.0125, (x, y, z) => (fangs(x, y, z) < head(x, y, z) - 0.001 ? 2 : 0));
  part('eyes', eyes, [[-0.13, 0.05, 0.21], [0.13, 0.13, 0.31]], 0.0075, () => 4); part('jaw', jaw, [[-0.1, -0.1, -0.07], [0.1, 0.09, 0.36]], 0.0125, () => 0); part('saddle', pad, [[-0.5, 0.75, -0.5], [0.5, 1.95, 0.45]], 0.019, () => 3);
  return out;
}
