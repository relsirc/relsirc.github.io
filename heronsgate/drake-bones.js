// Rest pose of the tide drake, shared by the sculptor (drake.js) and the rig
// (mount.js): change it and drake.pack has to be baked again.
// Spine from tail tip to nape: [y, z, radius]. Segment i runs from point i to i + 1.
export const SPINE = [[0.8, -6.3, 0.03], [0.78, -5.5, 0.075], [0.82, -4.8, 0.115], [0.94, -4.05, 0.18], [1.14, -3.3, 0.25], [1.38, -2.55, 0.33], [1.6, -1.8, 0.42], [1.74, -1.1, 0.48], [1.78, -0.35, 0.5], [1.84, 0.6, 0.52], [2.04, 1.22, 0.43], [2.36, 1.68, 0.335], [2.8, 1.9, 0.275], [3.25, 1.93, 0.24], [3.6, 2.1, 0.218], [3.78, 2.42, 0.2]];
export const ROOT = 7; // the pelvis: spine segments below it are tail, above it back and neck
const leg = (s, p, hind) => ({ s, hind, p: p.map(([x, y, z]) => [s * x, y, z]) });
const F = [[0.4, 1.62, 0.72], [0.52, 1.02, 0.48], [0.52, 0.42, 0.74], [0.52, 0.1, 0.84]], H = [[0.4, 1.6, -0.72], [0.56, 1.06, -0.26], [0.54, 0.5, -0.92], [0.54, 0.1, -0.76]];
export const LEGS = [leg(-1, F), leg(1, F), leg(-1, H, true), leg(1, H, true)]; // front left, front right, hind left, hind right
