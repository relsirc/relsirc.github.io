// Trees made of leaf cards on real branches. Cards carry rounded normals so a
// crown shades as one soft volume instead of as flat paper.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI, sqrt, hypot, max, acos } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function leafTexture(rng, needle = false) {
  const S = 256, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), R = rng(needle ? 71 : 67); c.width = c.height = S;
  for (let i = 0; i < (needle ? 230 : 120); i++) {
    const a = R() * 2 * PI, r = sqrt(R()) * S * 0.4, x = S / 2 + cos(a) * r, y = S / 2 + sin(a) * r, l = 128 + (i / (needle ? 230 : 120)) * 96 + R() * 34, s = needle ? 17 + R() * 13 : 13 + R() * 11;
    g.save(); g.translate(x, y); g.rotate(a + (R() - 0.5) * 2.2); const q = g.createLinearGradient(-s, 0, s, 0); q.addColorStop(0, `rgb(${l * 0.6},${l * 0.64},${l * 0.5})`); q.addColorStop(1, `rgb(${l * 1.04},${l},${l * 0.82})`); g.fillStyle = q;
    g.beginPath(); if (needle) g.ellipse(0, 0, s, 2.1, 0, 0, 7); else { g.moveTo(-s, 0); g.quadraticCurveTo(-s * 0.1, -s * 0.66, s, 0); g.quadraticCurveTo(-s * 0.1, s * 0.66, -s, 0); } g.fill(); if (!needle) { g.strokeStyle = 'rgba(255,255,220,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s * 0.8, 0); g.stroke(); } g.restore();
  }
  const d = g.getImageData(0, 0, S, S).data, o = new Uint8Array(d); for (let i = 0; i < o.length; i += 4) if (o[i + 3] < 24) { o[i] = 116; o[i + 1] = 118; o[i + 2] = 94; } // no dark fringe in the mips
  const t = new THREE.DataTexture(o, S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// lobes: [x, y, z, rx, ry, cards]. Cards sit near each lobe's skin.
function crown(lobes, size, R, centre, flat = 0) {
  const P = [], N = [], U = [], C = [], I = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), o = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Euler(); let lo = 1e9, hi = -1e9;
  for (const l of lobes) { lo = Math.min(lo, l[1] - l[4]); hi = max(hi, l[1] + l[4]); }
  for (const [x, y, z, rx, ry, k] of lobes) for (let i = 0; i < k; i++) {
    const u = 1 - (2 * (i + 0.5)) / k, a = i * 2.39996 + R() * 0.5, s = sqrt(1 - u * u), r = 0.62 + 0.38 * sqrt(R()); o.set(cos(a) * s, u, sin(a) * s); const px = x + o.x * rx * r, py = y + o.y * ry * r, pz = z + o.z * rx * r;
    n.set(px - centre[0], (py - centre[1]) * 0.9 + 0.7, pz - centre[2]).normalize().lerp(o, 0.42).normalize(); q.setFromUnitVectors(v.set(0, 0, 1), n); e.set((R() - 0.5) * 1.5 - flat, (R() - 0.5) * 1.5, R() * 6.3); q.multiply(new THREE.Quaternion().setFromEuler(e));
    const w = size * (0.75 + R() * 0.5), b = P.length / 3, t = clamp((py - lo) / (hi - lo)), sh = mix(0.58, 1.16, t ** 0.8) * mix(0.66, 1.04, (r - 0.62) / 0.38) * (0.9 + R() * 0.2);
    for (const [i0, j0] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set((i0 * w) / 2, (j0 * w) / 2, 0).applyQuaternion(q); P.push(px + v.x, py + v.y, pz + v.z); const m = v.normalize(); N.push(...new THREE.Vector3(n.x + m.x * 0.42, n.y + m.y * 0.42, n.z + m.z * 0.42).normalize().toArray()); U.push((i0 + 1) / 2, (j0 + 1) / 2); C.push(sh, sh, sh); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const limb = (a, b, r0, r1, n = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.add(B).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g; };

export function treeKinds(rng, mobile) {
  const q = mobile ? 0.55 : 1, big = mobile ? 1.3 : 1, R = rng(515), n = (v) => Math.round(v * q), out = {};
  const oak = (seed, spread) => {
    const r = rng(seed), lobes = [[0, 5.5, 0, 1.95, 1.5, n(26)], [0, 4.2, 0, 1.9, 1.2, n(24)]], bark = [limb([0, -0.4, 0], [0.1, 1.5, 0.05], 0.36, 0.23, 8), limb([0.1, 1.5, 0.05], [0, 4.9, 0], 0.23, 0.07)], k = 6;
    for (let i = 0; i < k; i++) { const a = (i / k) * 2 * PI + r() * 0.6, d = spread * (0.78 + r() * 0.4), y = 3.5 + r() * 1.5, s = 1.3 + r() * 0.5; lobes.push([cos(a) * d, y, sin(a) * d, s, s * 0.84, n(19)]); bark.push(limb([0.08, 1.4 + r() * 0.9, 0.04], [cos(a) * d * 0.85, y - 0.3, sin(a) * d * 0.85], 0.12, 0.04, 5)); }
    return { leaf: crown(lobes, 1.38 * big, R, [0, 3.7, 0]), bark: mergeGeometries(bark) };
  };
  out.oakA = oak(3, 1.75); out.oakB = oak(8, 2.15);
  { const l = []; for (let i = 0; i < 7; i++) { const t = i / 6, w = 0.98 * sin(PI * (0.16 + t * 0.76)) ** 0.8; l.push([sin(i * 2.3) * 0.12, 1.5 + t * 7.6, cos(i * 1.7) * 0.12, w, 0.95, n(13)]); } out.poplar = { leaf: crown(l, 1.02 * big, R, [0, 4.4, 0], 0.5), bark: mergeGeometries([limb([0, -0.4, 0], [0, 2.6, 0], 0.24, 0.13, 7), limb([0, 2.6, 0], [0, 8.2, 0], 0.13, 0.03, 5)]) }; }
  { const r = rng(21), l = [[0, 8.1, 0, 2, 0.62, n(24)]], b = [limb([0, -0.4, 0], [0.35, 3.4, 0.1], 0.32, 0.22, 8), limb([0.35, 3.4, 0.1], [0.1, 7.6, 0], 0.22, 0.12, 7)]; for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI + r() * 0.5, d = 2.1 + r() * 0.7, y = 7.2 + r() * 0.6; l.push([cos(a) * d, y, sin(a) * d, 1.35, 0.5, n(15)]); b.push(limb([0.24, 4.9 + r() * 1.2, 0.05], [cos(a) * d, y - 0.15, sin(a) * d], 0.1, 0.035, 5)); } out.pine = { leaf: crown(l, 1.45 * big, R, [0, 6.6, 0], 0.4), bark: mergeGeometries(b) }; }
  { const r = rng(5), l = []; for (let i = 0; i < 4; i++) l.push([(r() - 0.5) * 1.3, 0.5 + r() * 0.35, (r() - 0.5) * 1.3, 0.75, 0.55, n(11)]); out.bush = { leaf: crown(l, 0.85 * big, R, [0, 0.3, 0]) }; }
  return out;
}
