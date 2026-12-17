// How people walk and run, as plain maths. A foot on the ground stays where it
// landed: it comes down, rolls from heel to ball and pushes off, and the leg is
// solved from it. Only the foot in the air is free, and it leaves and arrives at
// the speed the planted one had. Walking, the hips ride highest over the planted
// leg; running, they are lowest there and both feet are off the ground between.
// Angles: thigh and shin forward are positive, knee bend positive, toes up positive.
const { sin, cos, PI, max, min, hypot, acos, atan2 } = Math;
const THIGH = 0.41, SHIN = 0.415, HIP = 0.91, ANKLE = 0.085, HEEL = -0.055, BALL = 0.135, FAR = (THIGH + SHIN) * 0.994, R = PI / 180;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;

// speed (m/s), stride (both steps), share of it each foot is down, where it lands ahead of the hip,
// toes up at landing, heel up at push-off, when the heel starts to lift, hips: drop and bounce, extra knee bend in the swing,
// lean, hip turn, chest turn, hip tilt, sideways shift, feet drawn in, arm swing: middle and size, elbow: bend and swing
const T = [
  [0.0, 0.75, 0.68, 0.14, 4, 20, 0.62, 0.006, 0.0, 15, 0.0, 0.03, 0.02, 0.02, 0.012, 0.0, 0.0, 0.12, 0.2, 0.05],
  [0.7, 0.98, 0.66, 0.22, 13, 38, 0.6, 0.012, 0.01, 27, 0.02, 0.07, 0.05, 0.04, 0.022, 0.02, 0.02, 0.24, 0.24, 0.1],
  [1.35, 1.4, 0.61, 0.29, 19, 50, 0.56, 0.022, 0.015, 35, 0.04, 0.1, 0.08, 0.05, 0.022, 0.03, 0.03, 0.36, 0.34, 0.18],
  [2.1, 1.74, 0.47, 0.26, 14, 52, 0.52, 0.034, -0.006, 51, 0.065, 0.1, 0.1, 0.045, 0.018, 0.035, 0.0, 0.42, 0.75, 0.2],
  [3.0, 2.2, 0.365, 0.23, 8, 52, 0.46, 0.042, -0.022, 67, 0.09, 0.1, 0.12, 0.04, 0.014, 0.04, -0.1, 0.42, 1.12, 0.14],
  [4.6, 2.85, 0.285, 0.205, 3, 54, 0.42, 0.046, -0.028, 74, 0.125, 0.11, 0.16, 0.04, 0.012, 0.045, -0.22, 0.48, 1.3, 0.16],
  [7.0, 3.6, 0.232, 0.2, 0, 58, 0.4, 0.052, -0.028, 92, 0.19, 0.13, 0.2, 0.035, 0.01, 0.05, -0.26, 0.62, 1.4, 0.2],
  [9.8, 4.25, 0.2, 0.2, 0, 62, 0.38, 0.056, -0.026, 106, 0.26, 0.15, 0.24, 0.03, 0.008, 0.055, -0.26, 0.78, 1.45, 0.26],
];
const NAMES = ['v', 'stride', 'duty', 'front', 'strike', 'push', 'lift', 'drop', 'bounce', 'fold', 'lean', 'hipTurn', 'chestTurn', 'tilt', 'shift', 'narrow', 'armMid', 'arm', 'elbow', 'elbowSwing'];
export function manner(v, o) { // everything about the way someone moves at this speed
  let i = 1; while (i < T.length - 1 && v > T[i][0]) i++; const a = T[i - 1], b = T[i], k = clamp((v - a[0]) / (b[0] - a[0]), 0, 1.25); for (let n = 0; n < NAMES.length; n++) o[NAMES[n]] = mix(a[n], b[n], k); o.strike *= R; o.push *= R; o.fold *= R; o.drive = 0.03 + 0.21 * clamp((v - 1.3) / 1.1) + 0.32 * clamp((v - 4.5) / 5); /* how far the knee is carried up in front */ return o;
}
export const hipsAt = (m, p) => HIP - m.drop + m.bounce * cos(4 * PI * (p - m.duty / 2)); // p: 0 as either foot lands

const solve = (down, ahead, o) => { let r = hypot(down, ahead); r = clamp(r, 0.3, FAR); o.knee = PI - acos(clamp((THIGH * THIGH + SHIN * SHIN - r * r) / (2 * THIGH * SHIN), -1, 1)); o.thigh = atan2(ahead, down) + acos(clamp((THIGH * THIGH + r * r - SHIN * SHIN) / (2 * THIGH * r), -1, 1)); return o; };
const ease = (k) => k * k * (3 - 2 * k);
// The planted foot. q: 0 landing, 1 leaving. hz: how far the hip joint sits ahead of the body's middle.
function planted(m, q, hip, hz, o) {
  const g = m.front - q * m.stride * m.duty; let th = q < 0.16 ? m.strike * (1 - ease(q / 0.16)) : q > m.lift ? -m.push * ((q - m.lift) / (1 - m.lift)) ** 1.7 : 0;
  for (let n = 0; ; n++) {
    const h = th > 0 ? HEEL : BALL, c = cos(th), s = sin(th), z = g + h - h * c - ANKLE * s - hz, y = -h * s + ANKLE * c, down = hip - y;
    if (n < 24 && q > 0.3 && th > -1.3 && hypot(down, z) > FAR) { th -= 0.04; continue; } // the heel comes up as far as the leg needs
    solve(down, z, o); o.foot = th; return o;
  }
}
const A = {}, B = {}, A2 = {}, B2 = {}, turnOf = (m, p) => m.hipTurn * cos(2 * PI * p), HX = 0.1;
// One leg. p: 0..1 from its own landing. out: thigh, knee, foot (its tilt against the ground), air (0 planted, 1 mid-swing).
export function leg(m, p, out) {
  p -= Math.floor(p); const D = m.duty, hz = (q) => HX * sin(turnOf(m, q)); // that hip comes forward with its foot
  if (p < D) { planted(m, p / D, hipsAt(m, p), hz(p), out); out.air = 0; return out; }
  const e = 0.012, w = 1 - D, t = (p - D) / w, h00 = (1 + 2 * t) * (1 - t) ** 2, h10 = t * (1 - t) ** 2, h01 = t * t * (3 - 2 * t), h11 = t * t * (t - 1);
  planted(m, 1, hipsAt(m, D), hz(D), A); planted(m, 1 - e / D, hipsAt(m, D - e), hz(D - e), A2); planted(m, 0, hipsAt(m, 0), hz(0), B); planted(m, e / D, hipsAt(m, e), hz(e), B2);
  const run = clamp((m.v - 2) / 3), sw = (k, lo0, hi0, lo1, hi1) => h00 * A[k] + h10 * clamp(((A[k] - A2[k]) / e) * w, lo0, hi0) + h01 * B[k] + h11 * clamp(((B2[k] - B[k]) / e) * w, lo1, hi1);
  out.thigh = sw('thigh', -2.2, 0, -3.2 - run, 0) + m.drive * 28.94 * t ** 3 * (1 - t) ** 2; // carried through, then drawn back to meet the ground
  out.knee = max(0.04, sw('knee', 0, 2.6, -0.5, 1.5) + m.fold * 16 * mix(1.81 * t * t * (1 - t) ** 3, t * t * (1 - t) ** 2, run * 0.75));
  const join = (a, k) => a.foot - (a.thigh - a.knee) * k, at = ease(clamp(t / 0.5)); // the ankle itself: pointed at push-off, squared again by mid-swing
  out.foot = out.thigh - out.knee + mix(join(A, 1), join(B, 1), at) + 0.14 * sin(PI * clamp(t * 1.25 - 0.2)); out.air = sin(PI * t); return out;
}
