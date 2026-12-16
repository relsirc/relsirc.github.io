// The Undertow: an original sea serpent for Heronsgate, part oarfish, part
// abyssal eel. Only the head is sculpted (nape at the origin, facing +Z, about
// five metres long); the body, crest and gill fans are built live in undertow.js.
// Baked to undertow.pack by bake.mjs; not loaded in the page.
import { limb, egg, smin, smax, mesh } from './sculpt.js';
const { min, max, abs, hypot, atan2, sin, cos, PI } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), both = (fn) => [fn(-1), fn(1)], sum = (...l) => (x, y, z) => { let d = 1e3; for (const [f, k] of l) d = smin(d, f(x, y, z), k); return d; };
const wide = (f, k) => (x, y, z) => f(x / k, y, z) * min(1, k);
// a long flat wedge of a skull, with a keel down the snout and heavy brows
const skull = sum([limb([0, 0, -0.9], [0, 0.12, 0.5], 1.22, 1.06), 0.1], [egg([0, 0.3, 1.0], [1.12, 0.78, 1.35]), 0.4], [wide(limb([0, 0.14, 1.7], [0, -0.12, 4.15], 0.62, 0.3), 1.28), 0.5], [limb([0, 0.85, 0.5], [0, 0.3, 3.5], 0.2, 0.1), 0.35], ...both((s) => [limb([s * 0.66, 0.82, 0.75], [s * 0.36, 0.5, 2.75], 0.25, 0.1), 0.22]), ...both((s) => [egg([s * 0.2, 0.06, 3.95], [0.16, 0.13, 0.26]), 0.12]), [egg([0, -0.1, 4.2], [0.34, 0.24, 0.26]), 0.15]);
// bony armour: overlapping plates step back over the skull, as on a sturgeon
const plates = (x, y, z) => { const top = clamp((y - 0.1) / 0.35) * clamp((z + 1.1) / 0.5) * clamp((3.9 - z) / 0.8), v = (z * 0.92 + 0.34 * abs(x) + 9) % 1; return top * (0.085 * v * clamp((1 - v) / 0.12) + 0.05 * Math.exp(-((x / 0.09) ** 2))); };
// five bone spines fanned back along each cheek
const spines = (() => { const l = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = -0.75 + i * 0.42, L = [0.9, 1.25, 1.5, 1.35, 1.0][i], o = [s * 0.98, 0.1 + 0.5 * sin(a), -0.1 - 0.12 * i % 0.3], m = [s * (1.25 + 0.08 * L), o[1] + 0.42 * L * sin(a), o[2] - 0.5 * L], e = [s * 1.28, o[1] + 0.86 * L * sin(a) + 0.08, o[2] - L]; l.push(limb(o, m, 0.15, 0.1), limb(m, e, 0.1, 0.014)); } return (x, y, z) => { if (z > 0.3) return 1e3; let d = 1e3; for (const f of l) d = min(d, f(x, y, z)); return d; }; })();
const palate = egg([0, -0.62, 2.4], [0.7, 0.5, 1.98]);
const EYE = (s) => [s * 0.83, 0.46, 1.5], eyes = (x, y, z) => min(...both((s) => egg(EYE(s), [0.25, 0.3, 0.36])(x, y, z)));
const head = (x, y, z) => { let d = skull(x, y, z) - plates(x, y, z); for (const s of [-1, 1]) d = smin(d, limb([s * 0.5, 0.98, 1.15], [s * 1.02, 0.86, 1.62], 0.17, 0.12)(x, y, z), 0.14); d = smax(d, -egg([0, -0.62, 2.4], [0.62, 0.42, 1.9])(x, y, z), 0.12); for (const s of [-1, 1]) { d = smax(d, -egg([s * 0.92, 0.47, 1.52], [0.24, 0.29, 0.36])(x, y, z), 0.05); for (let i = 0; i < 4; i++) d = smax(d, -egg([s * 1.1, 0.08 - i * 0.02, 0.35 - i * 0.28], [0.16, 0.5, 0.06])(x, y, z), 0.05); d = smax(d, -egg([s * 0.23, 0.2, 4.08], [0.06, 0.06, 0.12])(x, y, z), 0.03); } return d; };
const fang = (a, b, r) => limb(a, b, r, 0.012), upper = []; for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const t = i / 9, z = 1.55 + t * 2.6, w = 0.74 - 0.42 * t, L = [0.3, 0.34, 0.3, 0.42, 0.3, 0.36, 0.62, 0.36, 0.5, 0.78][i]; upper.push(fang([s * w, -0.12 - 0.05 * t, z], [s * w * 0.96, -0.12 - L, z + 0.06], 0.055 + L * 0.06)); }
const uppers = (x, y, z) => { let d = 1e3; for (const f of upper) d = min(d, f(x, y, z)); return d; };
// The lower jaw is two separate blades that part sideways as well as down.
const jawF = (s) => sum([limb([s * 0.6, -0.02, 0], [s * 0.34, -0.14, 2.9], 0.27, 0.15), 0.05], [limb([s * 0.34, -0.14, 2.9], [s * 0.16, 0.04, 3.2], 0.15, 0.07), 0.1], [limb([s * 0.5, -0.2, 0.7], [s * 0.16, -0.32, 1.9], 0.17, 0.09), 0.2]);
const lower = (s) => { const l = []; for (let i = 0; i < 9; i++) { const t = i / 8, L = [0.26, 0.3, 0.26, 0.36, 0.28, 0.46, 0.34, 0.6, 0.44][i]; l.push(fang([s * (0.55 - 0.24 * t), 0.1 - 0.04 * t, 0.55 + t * 2.4], [s * (0.56 - 0.24 * t), 0.12 + L, 0.6 + t * 2.4], 0.05 + L * 0.06)); } return (x, y, z) => { let d = 1e3; for (const f of l) d = min(d, f(x, y, z)); return d; }; };
export function bakeUndertow() {
  const out = [], part = (name, f, box, cell, kindOf) => { const m = mesh({ f, box }, cell), c = m.position.length / 3, u = new Float32Array(c * 2), kind = new Uint8Array(c); for (let i = 0; i < c; i++) { const [x, y, z] = [0, 1, 2].map((k) => m.position[i * 3 + k]); u[i * 2] = 40 + z; u[i * 2 + 1] = atan2(abs(x), y - 0.05) / PI; kind[i] = kindOf(x, y, z); } out.push({ name, m, u, kind }); };
  const bone = (x, y, z) => min(uppers(x, y, z), spines(x, y, z)); part('head', (x, y, z) => min(head(x, y, z), bone(x, y, z)), [[-1.75, -1.5, -2.2], [1.75, 1.6, 4.7]], 0.058, (x, y, z) => (bone(x, y, z) < head(x, y, z) - 0.004 ? 2 : palate(x, y, z) < 0.03 ? 1 : 0));
  part('eyes', eyes, [[-1.2, 0.08, 1.05], [1.2, 0.84, 1.95]], 0.04, () => 4);
  for (const [n, s] of [['jawR', -1], ['jawL', 1]]) { const j = jawF(s), t = lower(s); part(n, (x, y, z) => min(j(x, y, z), t(x, y, z)), s < 0 ? [[-0.95, -0.6, -0.4], [0.05, 0.9, 3.4]] : [[-0.05, -0.6, -0.4], [0.95, 0.9, 3.4]], 0.052, (x, y, z) => (t(x, y, z) < j(x, y, z) - 0.004 ? 2 : s * x < 0.56 - 0.1 * z && y > -0.16 ? 1 : 0)); }
  return out;
}
