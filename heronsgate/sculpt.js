// Statues for Heronsgate, sculpted from signed distance fields and meshed with
// naive surface nets at load time. No model files: every figure is code.
// Figures face +Z, stand on y = 0, and are about 1.8 units tall.

const { min, max, abs, sqrt, sin, cos, atan2, hypot, PI } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
export const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

/* ---------- primitives: each returns (x, y, z) => distance ---------- */
export const limb = (a, b, r1, r2 = r1) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L = dx * dx + dy * dy + dz * dz || 1e-6;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp((px * dx + py * dy + pz * dz) / L);
    return hypot(px - dx * t, py - dy * t, pz - dz * t) - mix(r1, r2, t);
  };
};
export const egg = (c, r) => (x, y, z) => {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-6 ? -min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
};
export const block = (c, h, r = 0.01, rx = 0, rz = 0) => {
  const cx = cos(rx), sx = sin(rx), cz = cos(rz), sz = sin(rz);
  return (x, y, z) => {
    let px = x - c[0], py = y - c[1], pz = z - c[2];
    let t = py * cx + pz * sx; pz = -py * sx + pz * cx; py = t;
    t = px * cz + py * sz; py = -px * sz + py * cz; px = t;
    const qx = abs(px) - h[0] + r, qy = abs(py) - h[1] + r, qz = abs(pz) - h[2] + r;
    return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
  };
};
// Torus around an arbitrary axis.
export const hoop = (c, axis, R, r) => {
  const l = hypot(...axis), a = axis.map((v) => v / l);
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const h = px * a[0] + py * a[1] + pz * a[2];
    const q = sqrt(max(px * px + py * py + pz * pz - h * h, 0));
    return hypot(q - R, h) - r;
  };
};
// Draped cloth: an elliptical cone with folds that deepen toward the hem.
export const drape = (o) => (x, y, z) => {
  const t = clamp((o.top - y) / (o.top - o.hem));
  const e = o.ease ? Math.pow(t, o.ease) : t;
  const rx = mix(o.r0[0], o.r1[0], e), rz = mix(o.r0[1], o.r1[1], e);
  const px = x - (o.cx || 0) - (o.sway?.[0] || 0) * t * t;
  const pz = z - (o.cz || 0) - (o.sway?.[1] || 0) * t * t;
  const a = atan2(pz / rz, px / rx), n = o.folds || 9;
  const wob = 1.1 * sin(2 * a + t * 2.6 + (o.seed || 0));
  const f = (o.amp ?? 0.03) * (0.15 + 0.85 * t) *
    (0.7 * sin(n * a + wob) + 0.35 * sin((2 * n + 1) * a - wob * 1.7 + 1.3));
  const d = (hypot(px / rx, pz / rz) - 1) * min(rx, rz) - f;
  if (o.shell) {
    let s = abs(d) - o.shell * 1.4;
    s = smax(s, z - (o.front ?? 0) - (o.open || 0) * abs(x), 0.03);
    return smax(s, max(o.hem - y, y - o.top), 0.02) * 0.72;
  }
  return smax(d, max(o.hem - y, y - o.top), 0.03) * 0.75;
};
const bell = (c, dir, len, r) => {
  const l = hypot(...dir), a = dir.map((v) => v / l);
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const h = px * a[0] + py * a[1] + pz * a[2];
    const q = sqrt(max(px * px + py * py + pz * pz - h * h, 0));
    const t = clamp(h / len), R = r * (0.42 + 0.22 * t + 0.36 * t ** 4);
    const body = smax(q - R, max(-h, h - len), 0.03);
    const hollow = max(q - R + 0.042, 0.06 - h);
    return max(body, -hollow) * 0.8;
  };
};

// Two-bone IK: elbow or knee position for a limb from a to b.
const joint = (a, b, l1, l2, hint) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = min(hypot(...d), (l1 + l2) * 0.995), n = d.map((v) => v / (hypot(...d) || 1));
  const m = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrt(max(l1 * l1 - m * m, 0));
  const k = hint[0] * n[0] + hint[1] * n[1] + hint[2] * n[2];
  const p = hint.map((v, i) => v - n[i] * k), pl = hypot(...p) || 1;
  return a.map((v, i) => v + n[i] * m + (p[i] / pl) * h);
};

/* ---------- the human figure ---------- */
function figure(o) {
  const parts = [];
  const add = (f, k = 0.03) => parts.push({ f, k });
  const cut = (f, k = 0.02) => parts.push({ f, k, cut: true });
  const w = o.build || 1;

  // legs
  (o.feet || [[-0.12, 0, 0.06], [0.13, 0, -0.04]]).forEach((ft, i) => {
    const hip = [i ? 0.095 : -0.095, 0.92, 0], ank = [ft[0], 0.09, ft[2]];
    const kn = joint(hip, ank, 0.44, 0.43, [ft[0] * 0.6, 0, 1]);
    add(limb(hip, kn, 0.1 * w, 0.066 * w), 0.05);
    add(limb(kn, ank, 0.066 * w, 0.045 * w), 0.03);
    if (o.boots) add(limb([ank[0], 0.36, ank[2]], ank, 0.075, 0.06), 0.02);
    add(limb([ft[0], 0.05, ft[2] - 0.02], [ft[0] * 1.25, 0.035, ft[2] + 0.16], 0.052, 0.04), 0.04);
  });

  // torso
  add(egg([0, 0.98, 0], [0.165 * w, 0.15, 0.125 * w]), 0.06);
  add(egg([0, 1.14, 0.005], [0.145 * w, 0.18, 0.11 * w]), 0.08);
  add(egg([0, 1.33, 0.005], [0.19 * w, 0.17, 0.125 * w]), 0.08);
  add(limb([-0.17 * w, 1.445, -0.01], [0.17 * w, 1.445, -0.01], 0.062 * w), 0.08);
  add(limb([0, 1.45, -0.01], [0, 1.6, 0.012], 0.056 * w, 0.05 * w), 0.05);

  // arms
  const arm = (side, hand, hint, sleeve) => {
    const s = [side * 0.205 * w, 1.43, -0.005];
    const e = joint(s, hand, 0.3, 0.28, hint || [side, -0.6, -0.4]);
    add(limb(s, e, 0.066 * w, 0.05 * w), 0.05);
    add(limb(e, hand, 0.05 * w, 0.034 * w), 0.025);
    if (sleeve) add(limb(e, mixv(e, hand, 0.82), 0.058, sleeve), 0.03);
    const d = [hand[0] - e[0], hand[1] - e[1], hand[2] - e[2]], l = hypot(...d);
    const tip = hand.map((v, i) => v + (d[i] / l) * 0.045);
    add(limb(hand, tip, 0.037 * w, 0.034 * w), 0.02);
    add(limb(hand, [tip[0] - side * 0.03, tip[1] + 0.012, tip[2] + 0.02], 0.014), 0.015);
  };
  arm(-1, o.handR, o.hintR, o.sleeve);
  arm(1, o.handL, o.hintL, o.sleeve);

  // head, modelled in its own frame then turned
  const hy = o.headYaw || 0, hp = o.headPitch || 0;
  const cy = cos(-hy), sy = sin(-hy), cp = cos(hp), sp = sin(hp);
  const turn = (f) => (x, y, z) => {
    y -= 1.58; z -= 0.01;
    let a = x * cy + z * sy, b = -x * sy + z * cy;
    const c = y * cp + b * sp; b = -y * sp + b * cp;
    return f(a, c, b);
  };
  const H = (f, k) => add(turn(f), k);
  H(egg([0, 0.112, -0.004], [0.079, 0.1, 0.096]), 0.04);
  H(egg([0, 0.048, 0.026], [0.056, 0.062, 0.064]), 0.04);
  H(limb([-0.036, 0.125, 0.077], [0.036, 0.125, 0.077], 0.0135), 0.018);
  H(limb([0, 0.118, 0.086], [0, 0.078, 0.11], 0.009, 0.0145), 0.012);
  cut(turn(egg([-0.032, 0.103, 0.099], [0.018, 0.012, 0.016])), 0.012);
  cut(turn(egg([0.032, 0.103, 0.099], [0.018, 0.012, 0.016])), 0.012);
  H(egg([-0.031, 0.102, 0.076], [0.014, 0.011, 0.013]), 0.004);
  H(egg([0.031, 0.102, 0.076], [0.014, 0.011, 0.013]), 0.004);
  H(limb([-0.018, 0.05, 0.083], [0.018, 0.05, 0.083], 0.0075), 0.007);
  H(limb([-0.015, 0.036, 0.08], [0.015, 0.036, 0.08], 0.0085), 0.007);
  H(egg([0, 0.008, 0.073], [0.022, 0.018, 0.018]), 0.02);
  H(egg([-0.079, 0.095, 0], [0.01, 0.026, 0.016]), 0.01);
  H(egg([0.079, 0.095, 0], [0.01, 0.026, 0.016]), 0.01);

  if (o.robe) add(drape({ top: 1.12, hem: 0.05, r0: [0.16 * w, 0.125 * w], r1: [0.3, 0.27], folds: 9, amp: 0.026, ...o.robe }), 0.05);
  if (o.belt !== false) add(hoopEllipse([0, 1.06, 0], 0.16 * w, 0.125 * w, 0.022), 0.012);
  if (o.cloak) add(drape({ top: 1.5, hem: 0.06, r0: [0.21 * w, 0.14 * w], r1: [0.42, 0.36], folds: 8, amp: 0.045, shell: 0.016, front: 0.02, open: -0.12, ease: 0.8, ...o.cloak }), 0.04);
  o.extra?.({ add, cut, H, turn });

  const f = (x, y, z) => {
    let d = 1e3;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], v = p.f(x, y, z);
      d = p.cut ? smax(d, -v, p.k) : smin(d, v, p.k);
    }
    return d;
  };
  return { f, box: o.box || [[-0.75, -0.02, -0.65], [0.75, 2.0, 0.65]] };
}
const mixv = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const hoopEllipse = (c, rx, rz, r) => (x, y, z) => {
  const px = x - c[0], pz = z - c[2], q = (hypot(px / rx, pz / rz) - 1) * min(rx, rz);
  return hypot(q, y - c[1]) - r;
};
const beard = (H, len, wide = 0.05) => {
  H((x, y, z) => {
    const t = clamp((0.05 - y) / len);
    const r = wide * (1 - 0.65 * t) + 0.005 * sin(x * 190 + 3 * sin(y * 24));
    return (hypot(x, (z - 0.062 - 0.02 * t) * 1.25) - r + max(0, y - 0.05) * 0.8 + max(0, 0.05 - len - y)) * 0.8;
  }, 0.02);
};
const hairCap = (H, back = 0.03, drop = 0) => {
  H((x, y, z) => {
    const e = egg([0, 0.118, -0.014], [0.089, 0.104, 0.102])(x, y, z);
    return smax(e + 0.004 * sin(x * 150 + z * 60), z - 0.055 + (0.16 - y) * 0.75, 0.015);
  }, 0.008);
  if (drop) H(limb([0, 0.08, -0.07], [0, -drop, -0.1], 0.065, 0.03), 0.04);
  else H(egg([0, 0.1, -0.105 - back * 0.4], [0.048, 0.046, 0.042]), 0.02);
};

/* ---------- the Keepers ---------- */
export const FIGURES = {
  ferrywoman: () => figure({
    feet: [[-0.15, 0, 0.12], [0.14, 0, -0.06]],
    handR: [-0.37, 1.3, 0.22], handL: [0.235, 1.03, 0.07], hintL: [1, 0, -0.35],
    headYaw: 0.28, robe: { hem: 0.04, sway: [0.1, -0.06], amp: 0.034 },
    cloak: { hem: 0.55, r1: [0.36, 0.36], sway: [0.14, -0.1] },
    box: [[-0.7, -0.02, -0.65], [0.7, 2.75, 0.6]],
    extra({ add, H }) {
      hairCap(H, 0.04);
      add(limb([-0.39, 0, 0.25], [-0.39, 2.1, 0.25], 0.021), 0.012);
      add(egg([-0.39, 2.36, 0.25], [0.095, 0.34, 0.024]), 0.03);
      add(limb([-0.46, 2.0, 0.25], [-0.32, 2.0, 0.25], 0.018), 0.02);
    },
  }),
  bellringer: () => figure({
    build: 1.06, boots: true, feet: [[-0.17, 0, 0.1], [0.17, 0, -0.06]],
    handL: [0.36, 1.93, 0.16], hintL: [1, -0.2, 0.2], handR: [-0.27, 1.0, 0.16], hintR: [-1, 0, -0.5],
    headYaw: 0.35, headPitch: 0.28, robe: { hem: 0.5, r1: [0.24, 0.2], folds: 10, amp: 0.02 },
    cloak: { hem: 0.35, r1: [0.38, 0.34], sway: [-0.12, -0.08] },
    box: [[-0.65, -0.02, -0.6], [0.8, 2.5, 0.6]],
    extra({ add, H }) {
      beard(H, 0.11); hairCap(H);
      const d = [0.42, 0.9, 0.12];
      add(limb([0.35, 1.9, 0.16], [0.42, 2.05, 0.18], 0.02), 0.012);
      add(bell([0.41, 2.03, 0.18], d, 0.27, 0.19), 0.012);
      add(egg([0.53, 2.29, 0.214], [0.035, 0.035, 0.035]), 0.01);
      for (const r of [0.09, 0.115, 0.14]) add(hoop([-0.29, 0.88, 0.17], [1, 0.1, 0.3], r, 0.016), 0.006);
    },
  }),
  cartographer: () => figure({
    feet: [[-0.1, 0, 0], [0.16, 0, 0.14]],
    handL: [0.27, 1.17, 0.31], handR: [-0.27, 1.17, 0.31], hintL: [1, -0.7, -0.3], hintR: [-1, -0.7, -0.3],
    headPitch: -0.34, headYaw: -0.1, robe: { hem: 0.22, r1: [0.31, 0.25], folds: 8, amp: 0.03, sway: [-0.05, -0.05] },
    sleeve: 0.06, box: [[-0.6, -0.02, -0.6], [0.6, 2.0, 0.65]],
    extra({ add, H }) {
      hairCap(H, 0, 0.2);
      add((x, y, z) => {
        const u = y - 1.2, v = z - 0.37 - u * 0.55 + 0.35 * x * x;
        return max(abs(v) * 0.86 - 0.014, abs(x) - 0.27, abs(u) - 0.17 - 0.012 * sin(x * 14));
      }, 0.006);
      add(limb([-0.285, 1.02, 0.25], [-0.285, 1.4, 0.45], 0.028), 0.01);
      add(limb([0.285, 1.02, 0.25], [0.285, 1.4, 0.45], 0.028), 0.01);
      add(limb([-0.18, 1.42, 0.09], [0.2, 0.99, 0.1], 0.017), 0.01);
      add(block([0.25, 0.88, 0.03], [0.06, 0.1, 0.1], 0.02), 0.015);
    },
  }),
  stonewright: () => figure({
    build: 1.2, boots: true, feet: [[-0.21, 0, 0.02], [0.21, 0, 0.02]],
    handR: [-0.04, 1.1, 0.31], handL: [0.035, 1.03, 0.31], hintL: [1, -0.3, -0.1], hintR: [-1, -0.3, -0.1],
    headPitch: -0.1, robe: { hem: 0.46, r1: [0.26, 0.2], folds: 6, amp: 0.016 },
    box: [[-0.62, -0.02, -0.5], [0.62, 2.0, 0.62]],
    extra({ add, H }) {
      beard(H, 0.2, 0.066);
      add(limb([0, 0.15, 0.34], [0, 1.17, 0.31], 0.024), 0.012);
      add(block([0, 0.13, 0.35], [0.2, 0.12, 0.115], 0.025), 0.012);
      add(hoop([0, 0.13, 0.35], [1, 0, 0], 0.145, 0.012), 0.02);
      // leather apron with a chest bib
      add((x, y, z) => max(abs(z - 0.15 - 0.05 * clamp(1.1 - y)) - 0.012, abs(x) - 0.15 - 0.06 * clamp(1.2 - y), 0.56 - y, y - 1.36) * 0.8, 0.03);
    },
  }),
  beekeeper: () => figure({
    feet: [[-0.12, 0, 0.08], [0.12, 0, -0.02]],
    handL: [0.22, 0.96, 0.33], hintL: [1, -0.3, -0.2], handR: [-0.4, 1.36, 0.33], hintR: [-0.8, -1, -0.1],
    headYaw: -0.3, robe: { hem: 0.04, folds: 10, amp: 0.03 }, sleeve: 0.055,
    box: [[-0.65, -0.02, -0.6], [0.68, 2.05, 0.65]],
    extra({ add, H }) {
      H(egg([0, 0.17, -0.01], [0.32, 0.026, 0.31]), 0.02);
      H(egg([0, 0.2, -0.012], [0.11, 0.085, 0.11]), 0.03);
      H(drape({ top: 0.17, hem: -0.18, r0: [0.2, 0.2], r1: [0.23, 0.2], folds: 9, amp: 0.018, shell: 0.009, front: 0.03 }), 0.01);
      add((x, y, z) => {
        const e = egg([0.31, 1.06, 0.2], [0.185, 0.25, 0.185])(x, y, z);
        return smax(e - 0.011 * abs(sin(y * 62)), 0.93 - y, 0.03) * 0.75;
      }, 0.015);
      add(egg([-0.43, 1.45, 0.4], [0.02, 0.02, 0.036]), 0.01);
      add(egg([-0.43, 1.475, 0.39], [0.055, 0.007, 0.02]), 0.006);
    },
  }),
  stargazer: () => figure({
    feet: [[-0.11, 0, 0.04], [0.13, 0, 0]],
    handR: [-0.33, 1.94, 0.18], hintR: [-1, -0.2, 0.3], handL: [0.1, 1.2, 0.24], hintL: [1, -0.7, 0],
    headYaw: -0.4, headPitch: 0.42, robe: { hem: 0.03, r1: [0.34, 0.31], folds: 11, amp: 0.032 }, sleeve: 0.085,
    cloak: { hem: 0.05, r1: [0.46, 0.42], sway: [0.06, -0.1] },
    box: [[-0.75, -0.02, -0.75], [0.72, 2.72, 0.6]],
    extra({ add, H }) {
      beard(H, 0.16, 0.048);
      for (let i = 0; i < 4; i++) H(hoop([0, 0.15 + i * 0.024, -0.008], [0.12 * (i % 2 ? 1 : -1), 1, 0.1], 0.078 - i * 0.012, 0.028), 0.01);
      H(egg([0, 0.22, -0.008], [0.05, 0.035, 0.05]), 0.02);
      const c = [-0.35, 2.36, 0.2];
      add(limb([-0.335, 1.9, 0.18], [-0.345, 2.16, 0.2], 0.019), 0.01);
      add(hoop(c, [0, 0, 1], 0.2, 0.014), 0.004);
      add(hoop(c, [1, 0.25, 0.2], 0.185, 0.012), 0.004);
      add(hoop(c, [0.3, 1, 0.35], 0.19, 0.016), 0.004);
      add(egg(c, [0.052, 0.052, 0.052]), 0.005);
      add(limb([-0.43, 2.18, 0.2], [-0.27, 2.54, 0.2], 0.008), 0.004);
      add(block([0.07, 1.22, 0.2], [0.095, 0.13, 0.03], 0.01, 0, 0.12), 0.01);
    },
  }),
  gatekeeper: () => figure({
    build: 1.1, boots: true, feet: [[-0.18, 0, 0.1], [0.16, 0, -0.04]],
    handR: [-0.41, 1.27, 0.2], handL: [0.37, 1.13, 0.22], hintL: [1, -0.4, -0.3],
    robe: { hem: 0.3, r1: [0.28, 0.23], folds: 7, amp: 0.024 },
    cloak: { hem: 0.06, r1: [0.44, 0.42], sway: [-0.05, -0.08] },
    box: [[-0.75, -0.02, -0.7], [0.78, 2.45, 0.6]],
    extra({ add, H, turn, cut }) {
      // cap helm with cheek guards
      H((x, y, z) => smax(egg([0, 0.115, -0.006], [0.099, 0.118, 0.114])(x, y, z), min(z - 0.05, 0.135 - y), 0.01), 0.004);
      H(limb([0, 0.235, 0.06], [0, 0.2, -0.11], 0.016, 0.02), 0.015);
      for (const s of [-1, 1]) {
        add(egg([s * 0.25, 1.46, 0], [0.105, 0.085, 0.11]), 0.01);
        add(egg([s * 0.29, 1.39, 0], [0.085, 0.07, 0.095]), 0.008);
      }
      // round-topped door shield
      add((x, y, z) => {
        const px = x - 0.4, v = z - 0.31 + 0.5 * px * px;
        const o = y > 0.78 ? hypot(px, y - 0.78) - 0.29 : abs(px) - 0.29;
        return max(abs(v) - 0.02 - 0.014 * (o > -0.045 ? 1 : 0), o, 0.02 - y) * 0.85;
      }, 0.008);
      add(hoop([0.4, 0.74, 0.335], [0, 0, 1], 0.11, 0.016), 0.01);
      add(egg([0.4, 0.74, 0.335], [0.045, 0.045, 0.03]), 0.01);
      // the great key, carried like a staff
      add(limb([-0.43, 0.02, 0.22], [-0.43, 1.98, 0.22], 0.025), 0.01);
      add(hoop([-0.43, 2.13, 0.22], [0, 0, 1], 0.13, 0.026), 0.015);
      add(hoop([-0.43, 1.93, 0.22], [0, 1, 0], 0.03, 0.018), 0.01);
      for (const y of [0.1, 0.24]) add(block([-0.52, y, 0.22], [0.09, 0.04, 0.02], 0.006), 0.008);
    },
  }),
  lamplighter: () => figure({
    feet: [[-0.15, 0, 0.2], [0.13, 0, -0.16]],
    handR: [-0.16, 1.1, 0.3], hintR: [-1, -0.5, -0.3], handL: [0.2, 1.62, 0.33], hintL: [1, -0.9, 0.1],
    headPitch: 0.2, headYaw: 0.25, robe: { hem: 0.16, r1: [0.3, 0.33], folds: 8, amp: 0.034, sway: [0, -0.1] },
    cloak: { hem: 0.04, r1: [0.5, 0.5], sway: [-0.1, -0.2], amp: 0.06 },
    box: [[-0.8, -0.02, -0.95], [1.0, 2.75, 0.65]],
    extra({ add, H }) {
      H((x, y, z) => {
        const e = egg([0, 0.105, -0.02], [0.122, 0.15, 0.145])(x, y, z);
        return smax(abs(e) - 0.016, z - 0.085 + 0.2 * abs(y - 0.1), 0.02);
      }, 0.01);
      H(limb([0, 0.2, -0.11], [0, 0.12, -0.22], 0.05, 0.015), 0.05);
      add(drape({ top: 1.53, hem: 1.26, r0: [0.15, 0.13], r1: [0.29, 0.22], folds: 7, amp: 0.016 }), 0.03);
      // pole and hook; the lantern itself is a separate glowing mesh
      add(limb([-0.42, 0.75, 0.28], [0.46, 2.45, 0.36], 0.02), 0.01);
      add(limb([0.46, 2.45, 0.36], [0.62, 2.5, 0.375], 0.016), 0.02);
      add(limb([0.62, 2.5, 0.375], [0.68, 2.4, 0.38], 0.014), 0.02);
    },
  }),
  // The city's emblem bird, for the fountain and the spires.
  heron: () => {
    const p = [], add = (f, k = 0.04) => p.push({ f, k });
    add(egg([0, 1.02, -0.04], [0.14, 0.15, 0.3]), 0.05);
    add(limb([0, 1.06, -0.2], [0, 0.88, -0.5], 0.09, 0.02), 0.06);
    add(limb([0, 1.08, 0.18], [0, 1.3, 0.3], 0.075, 0.048), 0.07);
    add(limb([0, 1.3, 0.3], [0, 1.5, 0.17], 0.048, 0.036), 0.05);
    add(limb([0, 1.5, 0.17], [0, 1.7, 0.24], 0.036, 0.034), 0.05);
    add(egg([0, 1.73, 0.28], [0.042, 0.042, 0.075]), 0.03);
    add(limb([0, 1.73, 0.33], [0, 1.69, 0.6], 0.02, 0.004), 0.015);
    add(limb([0, 1.76, 0.24], [0, 1.7, 0.02], 0.014, 0.004), 0.012);
    for (const s of [-1, 1]) add((x, y, z) => egg([s * 0.115, 1.05, -0.1], [0.05, 0.12, 0.3])(x, y, z) - 0.006 * sin(z * 60 + y * 30), 0.02);
    add(limb([0.05, 0.92, 0], [0.05, 0.48, 0.05], 0.028, 0.014), 0.03);
    add(limb([0.05, 0.48, 0.05], [0.05, 0, 0], 0.016, 0.014), 0.01);
    add(limb([-0.05, 0.92, 0.02], [-0.06, 0.62, 0.2], 0.028, 0.015), 0.03);
    add(limb([-0.06, 0.62, 0.2], [-0.05, 0.42, 0.05], 0.015, 0.012), 0.01);
    add(egg([0.05, 0, 0.02], [0.12, 0.02, 0.12]), 0.02);
    return {
      f: (x, y, z) => { let d = 1e3; for (const q of p) d = smin(d, q.f(x, y, z), q.k); return d; },
      box: [[-0.25, -0.03, -0.6], [0.25, 1.85, 0.68]],
    };
  },
};

/* ---------- naive surface nets ---------- */
export function mesh({ f, box }, cell = 0.018) {
  const [lo, hi] = box, B = 6;
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell / B) * B + 1);
  const [nx, ny, nz] = n, sx = 1, sy = nx, sz = nx * ny;
  const v = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i * sx + j * sy + k * sz;
  const R = cell * B * 0.87 * 1.6, near = [];
  // Far blocks only need a sign; blocks near the surface are sampled in full.
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const d = f(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell);
    if (abs(d) < R) { near.push(i, j, k); continue; }
    const s = d < 0 ? -1 : 1;
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) v[at(a, b, c)] = s;
  }
  for (let q = 0; q < near.length; q += 3) {
    const [i, j, k] = [near[q], near[q + 1], near[q + 2]];
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++)
      v[at(a, b, c)] = f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
  }
  const id = new Int32Array(v.length).fill(-1), pos = [], idx = [];
  const C = []; for (let c = 0; c < 8; c++) C.push([c & 1, (c >> 1) & 1, c >> 2]);
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let q = 0; q < near.length; q += 3)
    for (let k = near[q + 2]; k < near[q + 2] + B; k++) for (let j = near[q + 1]; j < near[q + 1] + B; j++) for (let i = near[q]; i < near[q] + B; i++) {
      const o = at(i, j, k); let m = 0; const g = [];
      for (let c = 0; c < 8; c++) { g[c] = v[o + C[c][0] + C[c][1] * sy + C[c][2] * sz]; if (g[c] < 0) m++; }
      if (!m || m === 8) continue;
      let x = 0, y = 0, z = 0, e = 0;
      for (const [a, b] of E) {
        if (g[a] < 0 === g[b] < 0) continue;
        const t = g[a] / (g[a] - g[b]);
        x += mix(C[a][0], C[b][0], t); y += mix(C[a][1], C[b][1], t); z += mix(C[a][2], C[b][2], t); e++;
      }
      id[o] = pos.length / 3;
      pos.push(lo[0] + (i + x / e) * cell, lo[1] + (j + y / e) * cell, lo[2] + (k + z / e) * cell);
    }
  const S = [sx, sy, sz];
  for (let q = 0; q < near.length; q += 3)
    for (let k = near[q + 2]; k < near[q + 2] + B; k++) for (let j = near[q + 1]; j < near[q + 1] + B; j++) for (let i = near[q]; i < near[q] + B; i++) {
      const o = at(i, j, k), a = v[o] < 0, p = [i, j, k];
      for (let ax = 0; ax < 3; ax++) {
        if (a === v[o + S[ax]] < 0) continue;
        const u = (ax + 1) % 3, w = (ax + 2) % 3;
        if (!p[u] || !p[w]) continue;
        const A = id[o], Bq = id[o - S[u]], Cq = id[o - S[u] - S[w]], D = id[o - S[w]];
        if (A < 0 || Bq < 0 || Cq < 0 || D < 0) continue;
        if (a) idx.push(A, Bq, Cq, A, Cq, D); else idx.push(A, Cq, Bq, A, D, Cq);
      }
    }
  const N = pos.length / 3, nor = new Float32Array(N * 3), cav = new Float32Array(N), h = cell * 0.45;
  for (let i = 0; i < N; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h);
    const l = hypot(gx, gy, gz) || 1;
    nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l;
    // How enclosed this point is: 0 open, 1 deep in a fold. Drives patina and shade.
    cav[i] = clamp(1 - f(x + (gx / l) * 0.06, y + (gy / l) * 0.06, z + (gz / l) * 0.06) / 0.055);
  }
  return { position: new Float32Array(pos), normal: nor, cavity: cav, index: new Uint32Array(idx) };
}
