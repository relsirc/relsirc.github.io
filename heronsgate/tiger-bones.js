// Rest pose of Wick, the Lamplighter's tiger, shared by the sculptor (tiger.js)
// and the rig (ghost.js). Spine from rump to nape: [y, z, radius].
export const SPINE = [[1.3, -1.26, 0.17], [1.37, -0.86, 0.29], [1.36, -0.3, 0.3], [1.37, 0.32, 0.33], [1.42, 0.78, 0.31], [1.54, 1.08, 0.265], [1.66, 1.28, 0.24]];
export const ROOT = 1; // pelvis segment
const leg = (s, p, hind) => ({ s, hind, p: p.map(([x, y, z]) => [s * x, y, z]) });
const F = [[0.2, 1.28, 0.76], [0.25, 0.82, 0.6], [0.23, 0.31, 0.74], [0.23, 0.085, 0.82]], H = [[0.18, 1.26, -0.82], [0.26, 0.82, -0.5], [0.23, 0.42, -1.04], [0.23, 0.085, -0.92]];
export const LEGS = [leg(-1, F), leg(1, F), leg(-1, H, true), leg(1, H, true)];
