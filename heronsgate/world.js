// Heronsgate: layout, walkable ground and all static geometry. Units are metres.
// The walker starts at z = +14 and heads toward -Z: meadow, bridge, gate,
// Tide Square, stairs, lantern tower.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeTextures, weather } from './textures.js';
import { houseBuilder, chimneys } from './houses.js';
const houseChimneys = chimneys;
import { dresser } from './props.js';
import { leafTexture, treeKinds } from './trees.js';
import { city, ISLES, atSea, isleTop } from './plan.js';
import { buildCity, plot, inPlot } from './city.js';

const { sin, cos, PI, max, min, abs, hypot, sqrt, floor, atan2 } = Math;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const h2 = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
export const noise = (x, y) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v);
};
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.15;

/* ---------------- layout ---------------- */
export const WATER = -9;
const LEN = 180, HALF = 5.6, SPAN = 18;
export const ROUNDEL = { x: 0, z: -90, r: 13 };
export const SQUARE = { x: 0, z: -228, r: 27 };
export const TERRACE = { x: 0, z: -300, r: 26, y: 9 };
export const TOWER = { x: 0, z: -307 };
export const bridgeX = (z) => { const u = clamp(-z / LEN); return 13 * sin(2 * PI * u) * sin(PI * u); };
export const bridgeY = (z) => 3 * sin(PI * clamp(-z / LEN)) ** 2;
const side = (z) => { const m = (bridgeX(z - 0.05) - bridgeX(z + 0.05)) / -0.1, l = hypot(1, m); return [1 / l, -m / l]; };
export const onBridge = (z, off) => { const n = side(z); return [bridgeX(z) + n[0] * off, z + n[1] * off]; };

export const KEEPERS = [
  { id: 'ferrywoman', z: -18, s: -1, name: 'Ysolde Marrin', title: 'the Ferrywoman', text: 'Before the bridge there was one boat. In the flood year she crossed four hundred times and would not name a price.' },
  { id: 'bellringer', z: -36, s: 1, name: 'Tobren Ash', title: 'the Bell-Ringer', text: 'He rang through three days of fog so the fishing fleet could steer by ear. Every boat came home.' },
  { id: 'cartographer', z: -54, s: -1, name: 'Ilvane Corr', title: 'the Cartographer', text: 'Her charts left the empty places empty. “Better a blank,” she wrote, “than a brave lie.”' },
  { id: 'stonewright', z: -72, s: 1, name: 'Pell Harrow', title: 'the Stonewright', text: 'Set the first pier and the last. The bridge bends because he asked the river where it wanted to be crossed.' },
  { id: 'beekeeper', z: -108, s: -1, name: 'Wenna Brake', title: 'the Beekeeper', text: 'When the orchards failed she carried forty hives over the causeway by night, humming so they would not wake.' },
  { id: 'stargazer', z: -126, s: 1, name: 'Cassim Vael', title: 'the Stargazer', text: 'He proved the tides keep faith with the moon, and gave the city a clock that has never once been wound.' },
  { id: 'gatekeeper', z: -144, s: -1, name: 'Orrin Locke', title: 'the Gatekeeper', text: 'Carried the only key for thirty winters, and is remembered for the nights the gate was left open.' },
].map((k) => { const [x, z] = onBridge(k.z, k.s * 8.1); return { ...k, x, zz: z, y: bridgeY(k.z) }; });

/* ---------------- walkable ground ---------------- */
const box = (x, z, x0, x1, z0, z1) => {
  const dx = max(x0 - x, x - x1), dz = max(z0 - z, z - z1);
  return hypot(max(dx, 0), max(dz, 0)) + min(max(dx, dz), 0);
};
const disc = (x, z, c, r = c.r) => hypot(x - c.x, z - c.z) - r;
const LAND = { x: 0, z: 16, r: 21 }, WEST = { x: -74, z: -228, r: 12 }, EAST = { x: 74, z: -228, r: 13 };
export const solids = [
  { x: 0, z: ROUNDEL.z, r: 4.2, tall: true }, { x: 0, z: SQUARE.z, r: 6.1 }, { x: 0, z: TOWER.z, r: 9.6, tall: true },
];
const spine = (x, z) => {
  let d = disc(x, z, LAND);
  if (z < 6 && z > -190) d = min(d, max(abs(x - bridgeX(z)) * side(z)[0] - mix(HALF - 0.35, 3.9, ss(-164, -179, z)), z - 4, -181.5 - z));
  d = min(d, disc(x, z, ROUNDEL, 12.2), box(x, z, -4, 4, -212, -172), disc(x, z, SQUARE));
  d = min(d, box(x, z, -76, 76, -232.2, -223.8), disc(x, z, WEST), disc(x, z, EAST));
  return min(d, box(x, z, -7, 7, -284, -246), disc(x, z, TERRACE, 25));
};
const isle = (x, z) => { let b = null, d = 1e3; for (const s of ISLES) { const q = hypot(x - s.x, z - s.z) - s.r + 0.6; if (q < d) { d = q; b = s; } } return [d, b]; };
const region = (x, z) => (atSea(x, z) ? isle(x, z)[0] : min(spine(x, z), city(x, z).d));
const blocked = (x, z, r) => {
  let d = region(x, z) + r;
  for (const s of solids) { const q = r + s.r - hypot(x - s.x, z - s.z); if (q > d) d = q; }
  return d;
};
// How far inside open ground a point is: negative is clear, by that many metres.
export const clearance = (x, z) => blocked(x, z, 0);
// Push a point back inside the walkable area; sliding along walls falls out of it.
export function settle(p, r = 0.45) {
  for (let i = 0; i < 5; i++) {
    const d = blocked(p.x, p.z, r);
    if (d <= 0) return;
    const e = 0.04, gx = blocked(p.x + e, p.z, r) - blocked(p.x - e, p.z, r), gz = blocked(p.x, p.z + e, r) - blocked(p.x, p.z - e, r);
    const l = hypot(gx, gz) || 1;
    p.x -= (gx / l) * (d + 0.002); p.z -= (gz / l) * (d + 0.002);
  }
}
// Is a camera at this spot inside something tall?
export function camBlocked(x, y, z) {
  if (atSea(x, z)) return y < isleTop(x, z) + 0.3;
  if (x > -104.2 && x < -98.8 && z > -289 && z < -281 && y < -1) return true; // the little roof over the old ferry
  if (y < groundY(x, z) + 0.3) return true;
  for (const s of solids) if (s.tall && hypot(x - s.x, z - s.z) < s.r + 0.2) return true;
  for (const k of KEEPERS) if (hypot(x - k.x, z - k.zz) < 1.9 && y < k.y + 9) return true;
  if (z < 2 && z > -181 && region(x, z) > -0.1 && y < groundY(x, z) + 1.6) return true; // parapets
  if (z < -176) { if (z > -206 && abs(x) < 20 && y > 7.5) return true; if (x < -97 && z < -250) { const c = city(x, z); if (c.pier && c.d < 9) return false; } if (z < -240) { const g = groundY(x, z); if (y < g + 2.3) for (const s of solids) if (s.r > 1.1 && s.r < 4 && hypot(x - s.x, z - s.z) < s.r + 0.35) return true; const e = region(x, z); return e > 0.1 || (e > -1.6 && y > g + 2.3 && y < g + 3.4); /* shop awnings */ } return region(x, z) > (z > -206 ? -0.3 : 1.2); } // open water beside the quay is fair game for the camera
  return false;
}
export function groundY(x, z) {
  if (atSea(x, z)) return isle(x, z)[1].y;
  if (z > 0) return 0;
  if (z > -LEN) return bridgeY(z);
  const c = city(x, z); if (c.d < 60 && c.d <= spine(x, z)) return c.y;
  if (z > -252) return 0;
  return 9 * clamp((-252 - z) / 24);
}

/* ---------------- terrain ---------------- */
export function terrain(x, z) {
  const n = fbm(x * 0.035, z * 0.035) - 0.5;
  const sEdge = -3 + n * 10 + ss(20, 120, abs(x)) * 14;
  const r0 = hypot(x, z - 16);
  let s = mix(-17, 0, ss(sEdge - 13, sEdge + 3, z));
  s += ss(sEdge, sEdge + 10, z) * (ss(22, 90, r0) * (5 + 22 * fbm(x * 0.013 + 3, z * 0.013)) + (fbm(x * 0.12, z * 0.12) - 0.5) * 1.2 * ss(19, 30, r0));
  if (r0 < 23) s = min(s, mix(s, -0.06, 1 - ss(19, 23, r0)));
  const wild = ss(104, 135, x);
  const west = ss(-103, -90, x - n * 5), edge = -178 + n * 4 * (1 + wild * 5);
  let c = mix(-17, -0.35, ss(edge + 11, edge - 4, z) * west);
  const inn = ss(edge, edge - 10, z) * west;
  c += inn * (9.2 * ss(-250, -277, z) + 17 * ss(-328, -440, z) + ss(-452, -530, z) * (8 + 26 * fbm(x * 0.014, z * 0.014)) + wild * (4 + 26 * fbm(x * 0.012, z * 0.012)));
  if (z < -228) { const q = city(x, z, true); if (q.d < 9) c = mix(q.y - 0.45, c, ss(0.8, 9, q.d)); } // the hill is cut and filled for its streets
  if (x < -89.8 && z < -271 && z > -301) c = min(c, -8.6); // the retaining wall over the quay stands clear of the cliff
  if (hypot(x - TERRACE.x, z - TERRACE.z) < 29) c = min(c, 8.6);
  return max(s, c) - 4.6 * ss(-124, -131, x) * ss(-226, -238, z) * ss(-352, -340, z); // the seabed drops away where the Low Town went down
}

/* ---------------- small drawn textures (signs, dial, glass) ---------------- */
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------------- geometry kit ---------------- */
const V = THREE.Vector3, up = new V(0, 1, 0), col = new THREE.Color();
class Kit {
  constructor() { this.b = new Map(); }
  // UVs are in metres on each face's own plane, so stone courses stay level and to scale.
  add(mat, geo, { at = [0, 0, 0], ry = 0, color = 0xffffff, keepUV = false, foot = -99, m } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    const p = g.attributes.position, n = p.count;
    if (!keepUV) {
      const uv = new Float32Array(n * 2), a = new V(), b = new V(), c = new V(), e = new V(), f = new V(), t = new V(), k = new V();
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        e.subVectors(b, a); f.subVectors(c, a); k.crossVectors(e, f).normalize();
        if (abs(k.y) > 0.92) { for (const [j, q] of [[i, a], [i + 1, b], [i + 2, c]]) { uv[j * 2] = q.x; uv[j * 2 + 1] = q.z; } continue; }
        t.crossVectors(up, k).normalize(); f.crossVectors(k, t);
        for (const [j, q] of [[i, a], [i + 1, b], [i + 2, c]]) { uv[j * 2] = q.dot(t); uv[j * 2 + 1] = q.dot(f); }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    const cc = new Float32Array(n * 3); col.set(color);
    for (let i = 0; i < n; i++) { cc[i * 3] = col.r; cc[i * 3 + 1] = col.g; cc[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setAttribute('aFoot', new THREE.BufferAttribute(new Float32Array(n).fill(foot), 1));
    if (m) g.applyMatrix4(m); else { if (ry) g.rotateY(ry); g.translate(...at); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aFoot'].includes(k)) g.deleteAttribute(k);
    if (!this.b.has(mat)) this.b.set(mat, []);
    this.b.get(mat).push(g);
  }
  box(mat, w, h, d, o) { this.add(mat, new THREE.BoxGeometry(w, h, d), { ...o, at: [o.at[0], o.at[1] + h / 2, o.at[2]] }); }
  cyl(mat, r0, r1, h, n, o) { this.add(mat, new THREE.CylinderGeometry(r1, r0, h, n), { ...o, at: [o.at[0], o.at[1] + h / 2, o.at[2]] }); }
  flush(group, mats) {
    for (const [k, list] of this.b) {
      const m = new THREE.Mesh(mergeGeometries(list), mats[k]);
      m.castShadow = !/win|glow|pave|grass/.test(k); m.receiveShadow = !/glow/.test(k); m.name = k;
      m.matrixAutoUpdate = false; group.add(m); list.forEach((g) => g.dispose());
    }
    this.b.clear();
  }
}
// Place a piece given in a parent frame: parent at (x, y, z) turned by ry.
const frame = (x, y, z, ry) => { const c = cos(ry), s = sin(ry); return (a, b, d) => [x + a * c + d * s, y + b, z - a * s + d * c]; };
const strip = (rows) => { // rows of points -> smooth quad grid
  const pos = [], idx = [], w = rows[0].length;
  rows.forEach((r) => r.forEach((p) => pos.push(...p)));
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < w; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const gothic = (w, spring, n = 10) => { // half-width w, pointed arch
  const pts = [], R = w * 1.25, cx = R - w, a1 = Math.acos(cx / R);
  for (let i = 0; i <= n; i++) { const a = (i / n) * a1; pts.push([cx * -1 + R * cos(a), spring + R * sin(a)]); }
  const left = pts.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  return [...pts, ...left];
};
function archWall(w, h, t, aw, spring) { // wall with a pointed opening, centred, base at y = 0
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-aw, 0); s.lineTo(-aw, spring);
  gothic(aw, spring).reverse().forEach(([x, y]) => s.lineTo(x, y));
  s.lineTo(aw, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -t / 2); return g;
}
function archPanel(w, spring) { const s = new THREE.Shape(); s.moveTo(-w, 0); gothic(w, spring, 5).reverse().forEach(([x, y]) => s.lineTo(x, y)); s.lineTo(w, 0); s.closePath();
  const g = new THREE.ShapeGeometry(s), p = g.attributes.position, uv = g.attributes.uv, H = spring + w * 1.1; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * w) + 0.5, p.getY(i) / H); return g; }

const STONE = 0xe6d2b4, STONE_D = 0xcfb698, STONE_L = 0xf4e6d0, COPPER = 0x9fdcc8, GOLD = 0xffffff;

/* ---------------- builders ---------------- */
function merlons(K, f, w, y, d = 0.7) {
  const n = max(2, Math.round(w / 2.1)), p = w / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * p; K.box('stone', p * 0.58, 1.15, d, { at: f(x, y, 0), ry: f.ry, color: STONE }); K.box('stone', p * 0.66, 0.16, d + 0.14, { at: f(x, y + 1.15, 0), ry: f.ry, color: STONE_L }); }
}
export const spires = [];
function tower(K, x, z, r, h, { y = 0, n = 8, cap = r * 2.6, base = 0, slits = true, rot = PI / 8 } = {}) {
  const at = (q) => [x, y + q, z], o = (q, color = STONE) => ({ at: at(q), ry: rot, color });
  K.cyl('stone', r * 1.16, r, h + base, n, o(-base));
  K.cyl('stone', r * 1.26, r * 1.2, 1.5 + base, n, o(-base, STONE_D));
  for (const q of [0.36, 0.68]) K.cyl('stone', r * 1.11, r * 1.11, 0.4, n, o(h * q, STONE_L));
  // corbelled gallery
  const g = h - 1.2, R = r * 1.2;
  for (let i = 0; i < n * 3; i++) {
    const a = (i / (n * 3)) * 2 * PI + rot, k = cos(PI / n) / cos(((a - rot) % (2 * PI / n)) - PI / n), q = r * k;
    K.box('stone', 0.42, 1.5, r * 0.3, { at: [x + sin(a) * q * 1.06, y + g - 1.3, z + cos(a) * q * 1.06], ry: a, color: STONE_D });
  }
  K.cyl('stone', R, R, 0.5, n, o(g + 0.1, STONE_L)); K.cyl('stone', R, R, 1.5, n, o(g + 0.5));
  for (let i = 0; i < n; i++) {
    const a = rot + ((i + 0.5) / n) * 2 * PI, ap = R * cos(PI / n) - 0.3, w = 2 * R * sin(PI / n), f = frame(x + sin(a) * ap, y, z + cos(a) * ap, a); f.ry = a; merlons(K, f, w, g + 2, 0.6);
  }
  const t = g + 2;
  K.cyl('stone', r * 0.8, r * 0.8, 2.6, n, o(t));
  for (let i = 0; i < n; i++) { const a = rot + ((i + 0.5) / n) * 2 * PI, ap = r * 0.8 * cos(PI / n) + 0.03; K.add('winA', archPanel(r * 0.13, 1), { at: [x + sin(a) * ap, y + t + 0.6, z + cos(a) * ap], ry: a, keepUV: true }); }
  K.cyl('roof', r * 1.05, r * 0.5, cap * 0.36, n, o(t + 2.5, COPPER)); K.cyl('roof', r * 0.5, 0.06, cap * 0.64, n, o(t + 2.5 + cap * 0.36, COPPER));
  K.cyl('stone', r * 1.07, r * 1.05, 0.18, n, o(t + 2.4, STONE_L));
  const top = t + 2.5 + cap; K.add('gold', new THREE.SphereGeometry(0.34, 12, 8), { at: at(top) }); K.cyl('gold', 0.05, 0.04, 1.5, 5, { at: at(top), color: GOLD });
  spires.push([x, y + top + 1.5, z]);
  if (slits) for (let q = 4; q < h - 5; q += 5.2) for (let i = 0; i < n; i += 1) { const a = rot + ((i + 0.5) / n) * 2 * PI, rr0 = mix(r * 1.16, r, (q + 1) / h) * cos(PI / n) + 0.03; K.add((i * 7 + q | 0) % 3 ? 'winB' : 'winA', archPanel(0.28, 1.5), { at: [x + sin(a) * rr0, y + q, z + cos(a) * rr0], ry: a, keepUV: true }); }
}
const build = houseBuilder({ frame, archPanel, archWall });
const house = (K, R, x, y, z, ry, w, d, h, far) => { plot(x, z, ry, w, d); build(K, R, x, y, z, ry, w, d, h, far); };

/* ---------------- everything ---------------- */
export function buildWorld(scene, { mobile = false, scans = null } = {}) {
  const T = makeTextures(mobile, scans), leafT = leafTexture(rng), groups = [], lamps = [], fires = [], flags = [], pegs = [];
  const std = (t, age, o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...t, ...o }); return age ? weather(m, T.noise, age) : m; };
  const glass = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#ffdf9e'; g.fillRect(0, 0, w, h); const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(190,90,30,.55)'); l.addColorStop(0.6, 'rgba(255,220,150,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2b211b'; g.lineWidth = 3; g.beginPath(); for (let i = -3; i < 7; i++) { g.moveTo(i * 16, 0); g.lineTo(i * 16 + 64, h); g.moveTo(i * 16 + 32, 0); g.lineTo(i * 16 - 32, h); } g.stroke(); g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  });
  const mats = {
    stone: std(T.ashlar, { moss: 0.5, streak: 0.36, foot: 0.75, broad: 0.22, far: scans ? 0.52 : 0 }), pave: std(T.setts, { moss: 0.16, broad: 0.24, far: scans ? 0.46 : 0 }), plaster: std(T.plaster, { streak: 0.26, foot: 0.8, broad: 0.13, far: scans ? 0.68 : 0 }),
    roof: std(T.scales, { moss: 0.42, streak: 0.22, broad: 0.3, far: scans ? 0.53 : 0 }), wood: std(T.wood, { broad: 0.12 }), leaf: std(null, null), ivy: new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.42, side: 2, vertexColors: true, roughness: 0.9 }),
    grass: std(T.grass, { broad: 0.22 }), cloth: std(null, null, { side: 2 }), gold: std(null, null, { color: 0xe9b04d, roughness: 0.34, metalness: 0.35, emissive: 0x3a2204 }), dark: std(null, null, { color: 0x2a221d }),
    winA: new THREE.MeshStandardMaterial({ map: glass, color: 0x59605c, emissiveMap: glass, emissive: 0xffa649, emissiveIntensity: 0, roughness: 0.25 }),
    winB: new THREE.MeshStandardMaterial({ map: glass, color: 0x474e4e, roughness: 0.22 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffd08a }),
  };
  const zone = (fn) => { const K = new Kit(), g = new THREE.Group(); fn(K); K.flush(g, mats); scene.add(g); groups.push(g); return g; };
  const lamp = (K, x, y, z, big) => {
    K.cyl('wood', 0.3, 0.2, 0.5, 8, { at: [x, y, z], color: 0x3b3a36 }); K.cyl('wood', 0.09, 0.065, 3.7, 8, { at: [x, y + 0.4, z], color: 0x3b3a36 });
    K.cyl('wood', 0.16, 0.3, 0.16, 6, { at: [x, y + 4.05, z], color: 0x3b3a36 }); K.cyl('glow', 0.17, 0.27, 0.62, 6, { at: [x, y + 4.2, z] }); K.cyl('roof', 0.4, 0.05, 0.42, 6, { at: [x, y + 4.82, z], color: COPPER });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; K.box('wood', 0.035, 0.66, 0.035, { at: [x + sin(a) * 0.25, y + 4.18, z + cos(a) * 0.25], color: 0x2c2b28 }); }
    lamps.push(new V(x, y + 4.5, z));
  };
  const flag = (x, y, z, ry, w, h) => flags.push({ x, y, z, ry, w, h });

  /* bridge */
  zone((K) => {
    const samples = []; for (let i = 0; i <= 180; i++) samples.push(2 - (i * (LEN + 6)) / 180);
    const line = (off, y) => samples.map((z) => { const [a, b] = onBridge(z, off); return [a, bridgeY(z) + y, b]; });
    const pairs = (a, b) => a.map((p, i) => [p, b[i]]);
    const uvz = (g, s = 1) => g; // UVs come from the kit
    K.add('pave', uvz(strip(line(HALF, 0.0).map((p, i) => { const q = line(-HALF, 0)[i]; return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => p.map((v, k) => mix(q[k], v, t))); }))), { color: 0xe6d3b8 });
    for (const s of [-1, 1]) { // flagstone kerbs
      K.add('stone', strip(s < 0 ? pairs(line(-HALF + 0.1, 0.03), line(-HALF + 1.1, 0.03)) : pairs(line(HALF - 1.1, 0.03), line(HALF - 0.1, 0.03))), { color: STONE_L });
    }
    const inRoundel = (z, off) => { const [a, b] = onBridge(z, off); return hypot(a, b - ROUNDEL.z) < ROUNDEL.r - 0.3; };
    for (const s of [-1, 1]) {
      for (const half of [samples.filter((z) => z <= 0 && z > ROUNDEL.z && !inRoundel(z, s * HALF)), samples.filter((z) => z >= -LEN && z < ROUNDEL.z && !inRoundel(z, s * HALF))]) {
        const ring = half.map((z) => [[-0.2, 0], [-0.2, 0.95], [-0.3, 0.95], [-0.3, 1.13], [0.3, 1.13], [0.3, 0.95], [0.2, 0.95], [0.2, 0]].map(([o, y]) => { const [a, b] = onBridge(z, s * HALF + o * 1.1); return [a, bridgeY(z) + y, b]; }));
        let g = strip(ring).toNonIndexed(); g.computeVertexNormals(); K.add('stone', g, { color: STONE });
      }
      for (let z = -4; z > -178; z -= 2.8) if (!inRoundel(z, s * HALF)) { const [a, b] = onBridge(z, s * HALF), n = side(z); K.box('stone', 0.62, 1.2, 0.4, { at: [a, bridgeY(z), b], ry: atan2(-n[1], n[0]), color: STONE_L }); }
    }
    // arcade: ten pointed spans between piers
    for (let k = 0; k < 10; k++) {
      const z0 = -k * SPAN, arch = gothic(6.9, 0, 9).reverse().map(([x, y]) => [z0 - SPAN / 2 - x, -7.4 + y * 0.72]);
      const prof = [[arch[0][0], -17], ...arch, [arch[arch.length - 1][0], -17]];
      const rise = (z) => bridgeY(z) * 0.82;
      const P = (z, off, y) => { const [a, b] = onBridge(z, off); return [a, y, b]; };
      K.add('stone', strip(prof.map(([z, y]) => [P(z, -HALF - 0.3, y + rise(z)), P(z, HALF + 0.3, y + rise(z))])), { color: STONE_D });
      K.add('stone', strip([...prof].reverse().map(([z, y]) => [P(z, -HALF - 0.3, y + rise(z)), P(z, HALF + 0.3, y + rise(z))])), { color: STONE_D });
      for (const s of [-1, 1]) {
        const o = s * (HALF + 0.3), top = (z) => P(z, o, bridgeY(z) + 0.05), rows = [[top(z0), P(z0, o, -17)], [top(prof[0][0]), P(prof[0][0], o, -17)], ...arch.map(([z, y]) => [top(z), P(z, o, y + rise(z))]), [top(prof[prof.length - 1][0]), P(prof[prof.length - 1][0], o, -17)], [top(z0 - SPAN), P(z0 - SPAN, o, -17)]];
        K.add('stone', strip(s > 0 ? rows : rows.map((r) => [r[1], r[0]])), { color: STONE });
        const vs = arch.map(([z, y]) => [P(z, o + s * 0.14, y + rise(z) + 0.85), P(z, o + s * 0.14, y + rise(z))]);
        K.add('stone', strip(s > 0 ? vs : vs.map((r) => [r[1], r[0]])), { color: STONE_L });
        const cornice = []; for (let i = 0; i <= 8; i++) { const z = z0 - (i / 8) * SPAN; cornice.push([P(z, o + s * 0.3, bridgeY(z) - 0.02), P(z, o + s * 0.3, bridgeY(z) - 0.4), P(z, o, bridgeY(z) - 0.75)]); }
        K.add('stone', strip(s > 0 ? cornice : cornice.map((r) => [...r].reverse())), { color: STONE_L });
      }
    }
    // piers carry refuges: a Keeper on one side, a lamp and bench on the other
    for (let k = 1; k < 10; k++) {
      const z = -k * SPAN; if (k === 5) continue;
      const n = side(z), ry = atan2(-n[1], n[0]), y = bridgeY(z), who = KEEPERS.find((q) => q.z === z);
      for (const s of [-1, 1]) {
        const c = onBridge(z, s * 8.1), statue = who && who.s === s;
        K.cyl('stone', 3.7, 2.7, 11.5 + y, 6, { at: [c[0], -17, c[1]], ry, color: STONE_D }); K.cyl('stone', 2.75, 2.75, 0.35, 6, { at: [c[0], y - 5.6, c[1]], ry, color: STONE_L });
        K.cyl('stone', 2.55, 2.55, 4.9, 6, { at: [c[0], y - 5.2, c[1]], ry, color: STONE }); K.cyl('stone', 2.6, 2.95, 0.6, 6, { at: [c[0], y - 0.55, c[1]], ry, color: STONE_L });
        if (statue) {
          K.box('stone', 3.5, 0.9, 3.5, { at: [c[0], y, c[1]], ry, color: STONE_D }); K.box('stone', 3.0, 0.35, 3.0, { at: [c[0], y + 0.9, c[1]], ry, color: STONE_L });
          K.box('stone', 2.6, 2.0, 2.6, { at: [c[0], y + 1.2, c[1]], ry, color: STONE }); K.box('stone', 2.95, 0.22, 2.95, { at: [c[0], y + 3.1, c[1]], ry, color: STONE_L }); K.box('stone', 3.15, 0.22, 3.15, { at: [c[0], y + 3.3, c[1]], ry, color: STONE });
          const pl = canvasTex(512, 320, (g, w, h) => { g.fillStyle = '#3c3124'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a262'; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52); g.fillStyle = '#ecd09a'; g.textAlign = 'center'; g.font = '58px Marcellus, Georgia, serif'; g.fillText(who.name, w / 2, 148, w - 80); g.font = '36px Marcellus, Georgia, serif'; g.fillText(who.title, w / 2, 212); });
          const p = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.19), new THREE.MeshStandardMaterial({ map: pl, roughness: 0.45, metalness: 0.2 })), q = onBridge(z, s * (8.1 - 1.32));
          p.position.set(q[0], y + 2.16, q[1]); p.rotation.y = ry - (s * PI) / 2; scene.add(p);
          const b = onBridge(z, s * (HALF - 0.02)); K.cyl('gold', 0.14, 0.2, 0.3, 8, { at: [b[0], y + 1.13, b[1]] }); K.cyl('gold', 0.2, 0.46, 0.34, 12, { at: [b[0], y + 1.42, b[1]] }); fires.push({ id: who.id, p: new V(b[0], y + 1.8, b[1]) });
        } else {
          const b = onBridge(z, s * 7.3); lamp(K, b[0], y, b[1]);
          const t = onBridge(z, s * 9.4); K.box('stone', 1, 0.5, 3, { at: [t[0], y, t[1]], ry, color: STONE_L }); K.box('stone', 0.35, 1.25, 3.6, { at: [...onBridge(z, s * 10.1)].toSpliced(1, 0, y), ry, color: STONE });
        }
      }
      if (who) for (const s of [-1, 1]) { const b = onBridge(z - 9, s * HALF); K.cyl('wood', 0.07, 0.05, 6.4, 6, { at: [b[0], bridgeY(z - 9) + 1.1, b[1]], color: 0x4a3626 }); K.add('gold', new THREE.SphereGeometry(0.13, 8, 6), { at: [b[0], bridgeY(z - 9) + 7.5, b[1]] }); flag(b[0] + s * 0.86, bridgeY(z - 9) + 7.1, b[1], 0, 1.5, 3.4); K.box('wood', 1.7, 0.09, 0.09, { at: [b[0] + s * 0.86, bridgeY(z - 9) + 7.08, b[1]], color: 0x4a3626 }); }
    }
    // roundel
    const yr = bridgeY(-90), O = (y, color) => ({ at: [0, y, ROUNDEL.z], color });
    K.cyl('stone', 15, 13.4, 11, 32, O(-17, STONE_D)); K.cyl('stone', 13.4, 13.4, 6 + yr, 32, O(-6, STONE)); K.cyl('stone', 13.2, 14.1, 0.8, 32, O(yr - 0.82, STONE_L));
    for (let i = 0; i < 32; i++) { const a = (i / 32) * 2 * PI; K.box('stone', 0.55, 1.3, 0.7, { at: [sin(a) * 13.6, yr - 2, ROUNDEL.z + cos(a) * 13.6], ry: a, color: STONE_D }); }
    for (const [r0, r1, c, m] of [[0, 14, 0xdcc5a6, 'pave'], [4.6, 5.2, STONE_L, 'stone'], [9.6, 10.2, STONE_L, 'stone'], [5.2, 6.1, 0x6f958b, 'stone']]) { const g = new THREE.RingGeometry(r0, r1, 48); g.rotateX(-PI / 2); K.add(m, g, { at: [0, yr + (r0 ? 0.035 : 0.02), ROUNDEL.z], color: c }); }
    for (let i = 0; i < 44; i++) { const a = ((i + 0.5) / 44) * 2 * PI, x = sin(a) * 13, z = ROUNDEL.z + cos(a) * 13; if (abs(x - bridgeX(z)) < HALF + 0.6) continue; K.box('stone', 1.9, 0.95, 0.44, { at: [x, yr, z], ry: a, color: STONE }); K.box('stone', 1.95, 0.18, 0.66, { at: [x, yr + 0.95, z], ry: a, color: STONE_L }); if (i % 4 === 0) lamp(K, x * 0.95, yr, ROUNDEL.z + (z - ROUNDEL.z) * 0.95); }
    for (const [r, y, h, c] of [[4.1, 0, 0.4, STONE_D], [3.6, 0.4, 0.4, STONE_L], [2.75, 0.8, 2.5, STONE], [3.05, 3.2, 0.3, STONE_L]]) K.cyl('stone', r, r, h, 8, { at: [0, yr + y, ROUNDEL.z], ry: PI / 8, color: c });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; K.add('gold', new THREE.TorusGeometry(0.5, 0.05, 6, 24), { at: [sin(a) * 2.57, yr + 2.1, ROUNDEL.z + cos(a) * 2.57], ry: a }); }
  });

  /* gate and walls */
  zone((K) => {
    const D = 15, zc = -190;
    K.add('stone', archWall(16, 19, D, 4.3, 5.4), { at: [0, 0, zc], color: STONE });
    for (const [q, t] of [[zc + D / 2 + 0.25, 0.7], [zc - D / 2 - 0.25, 0.7]]) K.add('stone', archWall(10.4, 12.2, t, 4.3, 5.4), { at: [0, 0, q], color: STONE_L });
    K.box('stone', 22, 3, D, { at: [0, -3.02, zc], color: STONE_D });
    const p = new THREE.PlaneGeometry(9, D + 14); p.rotateX(-PI / 2); K.add('pave', p, { at: [0, 0.02, -191], color: 0xdcc5a6 });
    const f = frame(0, 0, zc + D / 2 + 0.5, 0); f.ry = 0;
    for (let i = 0; i < 9; i++) K.box('stone', 0.5, 1.4, 1.2, { at: [-6.4 + i * 1.6, 16.8, zc + D / 2 + 0.4], color: STONE_D });
    K.box('stone', 14.6, 1.7, 1.5, { at: [0, 18.2, zc + D / 2 + 0.5], color: STONE_L }); merlons(K, frame1(0, 0, zc + D / 2 + 0.9), 14, 19.9, 0.7);
    for (let i = -3; i <= 3; i++) K.box('dark', 0.2, 3.4, 0.2, { at: [i * 1.15, 7.4, zc + 5], color: 0xffffff }); for (const y of [7.8, 9]) K.box('dark', 8, 0.18, 0.18, { at: [0, y, zc + 5] });
    for (const s of [-1, 1]) {
      tower(K, s * 12, -188, 6, 27, { base: 17, cap: 15 });
      tower(K, s * 88, -189, 5.5, 20, { base: 17, cap: 12 }); tower(K, s * 50, -189, 4.6, 18, { base: 17, cap: 11 });
      K.box('stone', 72, 29, 4, { at: [s * 52, -17, -190], color: STONE }); K.box('stone', 72, 0.5, 4.6, { at: [s * 52, 11.2, -190], color: STONE_L }); merlons(K, frame1(s * 52, 0, -188.1), 72, 12, 0.7);
      for (let i = 0; i < 8; i++) K.box('stone', 1.8, 24, 1.5, { at: [s * (22 + i * 8.6), -17, -187.6], color: STONE_D });
      flag(s * 5.9, 16.4, zc + D / 2 + 0.95, 0, 2.1, 7);
      for (const q of [0, 1]) { const x = s * (9.8 + q * 4.4); flag(x, 19, -188 + 6.75, 0, 1.6, 6); }
    }
    K.box('stone', 4, 26, 120, { at: [93, -14, -249], color: STONE }); const fe = frame(94.6, 0, -249, PI / 2); fe.ry = PI / 2; merlons(K, fe, 118, 12, 0.7); tower(K, 93, -300, 5, 20, { base: 10, cap: 11 });
    // moon dial
    const dial = canvasTex(512, 512, (g, w) => {
      const c = w / 2; g.fillStyle = '#173b45'; g.fillRect(0, 0, w, w); g.translate(c, c);
      const R = rng(4); g.fillStyle = '#e9d7a5'; for (let i = 0; i < 70; i++) { const a = R() * 7, r = R() * 150; g.beginPath(); g.arc(cos(a) * r, sin(a) * r, 0.8 + R() * 2, 0, 7); g.fill(); }
      g.strokeStyle = '#e2b65c'; g.lineWidth = 8; for (const r of [246, 170]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, x = sin(a) * 208, y = -cos(a) * 208, ph = i / 12; g.fillStyle = '#0d252c'; g.beginPath(); g.arc(x, y, 25, 0, 7); g.fill(); g.fillStyle = '#f6e6b8'; g.beginPath(); const k = cos(ph * 2 * PI); g.arc(x, y, 24, -PI / 2, PI / 2, ph > 0.5); g.ellipse(x, y, abs(k) * 24, 24, 0, PI / 2, -PI / 2, ph < 0.5 ? k > 0 : k < 0); g.fill(); }
      g.fillStyle = '#f6e6b8'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); g.fillStyle = '#173b45'; g.beginPath(); g.arc(26, -10, 52, 0, 7); g.fill();
      g.rotate(0.7); g.fillStyle = '#e2b65c'; g.beginPath(); g.moveTo(-7, 40); g.lineTo(0, -166); g.lineTo(7, 40); g.fill();
    });
    const m = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.MeshStandardMaterial({ map: dial, emissiveMap: dial, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.5 })); m.position.set(0, 14.4, zc + D / 2 + 0.36); scene.add(m);
    K.add('gold', new THREE.TorusGeometry(2.4, 0.2, 10, 48), { at: [0, 14.4, zc + D / 2 + 0.36] }); K.add('stone', new THREE.TorusGeometry(2.85, 0.34, 8, 48), { at: [0, 14.4, zc + D / 2 + 0.15], color: STONE_L });
    for (const s of [-1, 1]) { lamp(K, s * 6.6, 0, -178.6); lamp(K, s * 5.6, 0, -201); }
  });
  function frame1(x, y, z) { const f = frame(x, y, z, 0); f.ry = 0; return f; }

  /* Tide Square and streets */
  zone((K) => {
    const R = rng(77), ring = (r0, r1, y, c, m = 'stone', C = SQUARE) => { const g = new THREE.RingGeometry(r0, r1, 72); g.rotateX(-PI / 2); K.add(m, g, { at: [C.x, y, C.z], color: c }); };
    ring(0, 29, 0.0, 0xdcc5a6, 'pave'); ring(7.4, 8.3, 0.03, STONE_L); ring(8.3, 9, 0.03, 0x6f958b); ring(16, 16.6, 0.03, STONE_L); ring(24, 24.8, 0.03, STONE_L);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, g = new THREE.PlaneGeometry(0.5, 7); g.rotateX(-PI / 2); K.add('stone', g, { at: [sin(a) * 12.5, 0.03, SQUARE.z + cos(a) * 12.5], ry: a, color: STONE_L }); }
    const st = new THREE.PlaneGeometry(130, 9); st.rotateX(-PI / 2); K.add('pave', st, { at: [0, -0.02, -228], color: 0xd3bb9b });
    ring(0, 13, -0.01, 0xdcc5a6, 'pave', WEST); ring(0, 14, -0.01, 0xdcc5a6, 'pave', EAST);
    // fountain
    for (const [r, r2, y, h, c] of [[6, 6, 0, 0.3, STONE_D], [5.4, 5.6, 0.3, 0.75, STONE], [5.75, 5.75, 1.02, 0.16, STONE_L]]) { const g = new THREE.LatheGeometry([[r - 0.6, 0], [r, 0], [r2, h], [r2 - 0.55, h], [r - 0.6, 0]].map((p) => new THREE.Vector2(...p)), 40); K.add('stone', g, { at: [0, y, SQUARE.z], color: c }); }
    K.cyl('stone', 1.6, 1.1, 1.7, 8, { at: [0, 0, SQUARE.z], color: STONE }); K.cyl('stone', 0.9, 2.5, 0.5, 24, { at: [0, 1.7, SQUARE.z], color: STONE_L }); K.cyl('stone', 0.8, 0.6, 1.1, 8, { at: [0, 2.1, SQUARE.z], color: STONE });
    // houses round the square, leaving the four ways open
    for (let a = 0; a < 2 * PI - 0.1;) {
      const w = 7.2 + R() * 2.4, r = 32.4, da = (w + 0.2) / (r - 4.4), m = a + da / 2, gap = (c, g) => abs(((m - c + 3 * PI) % (2 * PI)) - PI) < g + da / 2;
      if (gap(0, 0.17) || gap(PI, 0.24) || gap(PI / 2, 0.15) || gap(-PI / 2, 0.15)) { a += 0.04; continue; }
      house(K, R, sin(m) * r, 0, SQUARE.z + cos(m) * r, m + PI, w, 8.6, 9.5 + R() * 5.5); a += da;
    }
    for (const s of [-1, 1]) for (const q of [-1, 1]) for (let i = 0; i < 3; i++) house(K, R, s * (44.5 + i * 8.8), 0, -228 + q * 9.4, q > 0 ? PI : 0, 8.3, 9, 8.5 + R() * 5);
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * 2 * PI; if (abs(sin(a)) > 0.94 || i === 5 || i === 6 || i === 0 || i === 11) continue; lamp(K, sin(a) * 22, 0, SQUARE.z + cos(a) * 22); }
    for (const s of [-1, 1]) { lamp(K, s * 36, 0, -223.9 - (s > 0 ? 8.2 : 0)); lamp(K, s * 60, 0, -223.9); }
    // market stalls
    const D = dresser(K, rng(4242), { frame, solids });
    for (const [a, c, kind] of [[0.75, 0xd9983c, 'fruit'], [-0.8, 0x4f8d84, 'cloth'], [2.3, 0xb9553f, 'bread'], [-2.25, 0x7c5a78, 'pottery']]) D.stall(sin(a) * 18.5, SQUARE.z + cos(a) * 18.5, a + PI, c, kind);
    const rim = (a, r = 24) => [sin(a) * r, SQUARE.z + cos(a) * r];
    D.cart(...rim(0.42, 23), 1.9, 'sacks'); D.cart(...rim(-1.98, 22.6), -0.6, 'flowers'); D.cart(...rim(1.08, 23.2), 2.7, 'barrels'); D.crates(...rim(-0.46), 0.5); D.crates(...rim(1.96, 23.8), -1.1); D.barrels(...rim(2.72, 23.6)); D.barrels(...rim(-1.12, 24)); D.barrels(...rim(-2.7, 24), 2);
    for (const a of [0.33, -0.33, 2.8, -2.82]) D.planter(...rim(a, 25)); D.bench(...rim(-0.98, 20.5), -0.98 + PI); D.bench(...rim(1.3, 19.6), 1.3 + PI); D.bench(...rim(2.02, 19.4), 2.02 + PI); D.bench(...rim(-1.36, 20), -1.36 + PI);
    D.cart(45, -224.9, 1.35, 'hay'); D.crates(-43, -231.2, 0.1); D.barrels(57, -231.4); D.planter(-52, -224.6); D.barrels(-60.5, -231.3, 1); D.cart(-64, -225.2, -1.7, 'sacks'); D.bench(-74, -218.6, PI); D.bench(-85, -226.6, 1.5); D.bench(74, -217.8, PI); D.planter(66, -231.2);
    D.cart(-9.5, 5.2, 0.7, 'hay'); D.crates(9.4, 4.6, 2.5); D.barrels(3.2, -205.8, 2);
    for (const a of [2.4, -2.4, 1.2, -1.2]) D.planter(sin(a) * 23.6, TERRACE.z + cos(a) * 23.6, 9); for (const a of [1.44, -1.44]) D.bench(sin(a) * 22, TERRACE.z + cos(a) * 22, a + PI, 9);
    for (const [x, y, n] of [[40.5, 7.4, 6], [-41, 7.9, 6], [49.6, 8.6, 7], [-50.2, 7.1, 6], [58.4, 7.6, 6], [-59, 8.4, 7]]) pegs.push(...D.line([x, y, -223.1], [x + 1.4, y + 0.5, -232.9], 0.6, n));
    // west overlook balustrade, east orchard wall
    for (const [C, s] of [[WEST, -1], [EAST, 1]]) for (let i = 0; i < 30; i++) { const a = ((i + 0.5) / 30) * 2 * PI, r = C.r + 0.3; if (s * sin(a) < -0.86 || city(C.x + sin(a) * r, C.z + cos(a) * r).d < 0.9) continue; K.box('stone', 2.6, 1, 0.45, { at: [C.x + sin(a) * r, -0.05, C.z + cos(a) * r], ry: a, color: STONE }); K.box('stone', 2.7, 0.18, 0.7, { at: [C.x + sin(a) * r, 0.95, C.z + cos(a) * r], ry: a, color: STONE_L }); }
    K.cyl('stone', 14, 13.2, 10, 28, { at: [WEST.x, -10.1, WEST.z], color: STONE_D });
    K.cyl('wood', 0.5, 0.12, 1.3, 3, { at: [WEST.x - 7, 0, WEST.z], color: 0x5a4330 }); const sc = new THREE.CylinderGeometry(0.12, 0.17, 1.7, 12); sc.rotateZ(PI / 2 - 0.12); K.add('gold', sc, { at: [WEST.x - 7.2, 1.5, WEST.z] }); solids.push({ x: WEST.x - 7, z: WEST.z, r: 0.6 });
    lamp(K, WEST.x, 0, WEST.z + 10.4); lamp(K, WEST.x + 6.6, 0, WEST.z - 8.6); lamp(K, EAST.x, 0, EAST.z + 11);
  });

  /* stairs, terrace, lantern tower */
  let lantern;
  zone((K) => {
    for (let i = 0; i < 36; i++) K.box('stone', 14.4, 0.25 + 1.5, 0.67, { at: [0, i * 0.25 - 1.5, -252.33 - i * 0.6667], color: i % 2 ? STONE : STONE_L });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) { const z = -253.4 - i * 2.667, y = i; K.box('stone', 1.5, y + 2.2, 2.72, { at: [s * 7.95, -0.4, z], color: STONE }); K.box('stone', 1.8, 0.2, 2.76, { at: [s * 7.95, y + 1.8, z], color: STONE_L }); }
      for (const z of [-250.6, -277.6]) { const y = z < -260 ? 9 : 0; K.box('stone', 2.3, 2.6, 2.3, { at: [s * 8, y - 0.6, z], color: STONE_D }); lamp(K, s * 8, y + 2, z); }
    }
    const C = TERRACE; K.cyl('stone', 27.5, 26.4, 11.4, 40, { at: [0, -2.5, C.z], color: STONE_D }); K.cyl('stone', 26.6, 27, 0.5, 40, { at: [0, 8.45, C.z], color: STONE_L });
    const ring = (r0, r1, y, c, m = 'stone', z = C.z) => { const g = new THREE.RingGeometry(r0, r1, 64); g.rotateX(-PI / 2); K.add(m, g, { at: [0, y, z], color: c }); };
    ring(0, 26.8, 9.0, 0xdcc5a6, 'pave'); ring(10.4, 11.2, 9.03, STONE_L, 'stone', TOWER.z); ring(11.2, 12, 9.03, 0x6f958b, 'stone', TOWER.z); ring(22.6, 23.3, 9.03, STONE_L);
    for (let i = 0; i < 56; i++) { const a = ((i + 0.5) / 56) * 2 * PI; if ((abs(sin(a)) * 26 < 8.6 && cos(a) > 0) || city(sin(a) * 26, C.z + cos(a) * 26).d < 1.1) continue; K.box('stone', 2.96, 1, 0.45, { at: [sin(a) * 26, 9, C.z + cos(a) * 26], ry: a, color: STONE }); K.box('stone', 3.02, 0.18, 0.7, { at: [sin(a) * 26, 10, C.z + cos(a) * 26], ry: a, color: STONE_L }); if (i % 7 === 3) lamp(K, sin(a) * 24.6, 9, C.z + cos(a) * 24.6); }
    // tower: arcaded drum, tapering shaft, gallery, lantern room, copper dome
    const z = TOWER.z, O = (y, color = STONE) => ({ at: [0, 9 + y, z], ry: PI / 8, color }), n = 8;
    K.cyl('stone', 9.6, 9.3, 1, n, O(0, STONE_L)); K.cyl('stone', 6.4, 6.4, 11, n, O(1, STONE_D));
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + PI / n + PI / 8, ap = 8.7 * cos(PI / n), w = 2 * 8.7 * sin(PI / n); K.add('stone', archWall(w, 9.4, 0.9, 1.9, 4.2), { at: [sin(a) * ap, 10, z + cos(a) * ap], ry: a, color: STONE }); K.add('winA', archPanel(1.2, 4), { at: [sin(a) * 5.95, 11.2, z + cos(a) * 5.95], ry: a, keepUV: true }); const b = a - PI / n; K.cyl('stone', 0.75, 0.6, 10.6, 8, { at: [sin(b) * 8.9, 9.6, z + cos(b) * 8.9], color: STONE_L }); K.add('gold', new THREE.SphereGeometry(0.42, 10, 8), { at: [sin(b) * 8.9, 20.6, z + cos(b) * 8.9] }); }
    K.cyl('stone', 9.6, 9.6, 0.6, n, O(10.3, STONE_L)); K.cyl('roof', 9.3, 6.2, 2.6, n, O(10.9, COPPER));
    K.cyl('stone', 6.1, 4.5, 34, n, O(13)); for (const q of [20, 29, 38]) K.cyl('stone', mix(6.4, 4.8, (q - 13) / 34), mix(6.4, 4.8, (q - 13) / 34), 0.6, n, O(q, STONE_L));
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const q = 15.5 + j * 8.4, a = (i / n) * 2 * PI + PI / n + PI / 8, r = mix(6.1, 4.5, (q + 1.5 - 13) / 34) * cos(PI / n) + 0.04; K.add((i + j) % 3 ? 'winA' : 'winB', archPanel(0.55, 2.6), { at: [sin(a) * r, 9 + q, z + cos(a) * r], ry: a, keepUV: true }); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; K.box('stone', 0.5, 1.8, 1.8, { at: [sin(a) * 4.9, 54.2, z + cos(a) * 4.9], ry: a, color: STONE_D }); }
    K.cyl('stone', 6.1, 6.3, 0.7, 24, { at: [0, 56, z], color: STONE_L }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; K.box('stone', 0.22, 1.1, 0.22, { at: [sin(a) * 5.9, 56.7, z + cos(a) * 5.9], ry: a, color: STONE }); } K.add('stone', new THREE.TorusGeometry(5.9, 0.16, 6, 32).rotateX(PI / 2), { at: [0, 57.9, z], color: STONE_L });
    K.cyl('stone', 3.8, 3.8, 1.2, n, O(47.7, STONE)); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; K.cyl('gold', 0.22, 0.2, 5.6, 8, { at: [sin(a) * 3.5, 57.9, z + cos(a) * 3.5] }); }
    K.cyl('stone', 4.2, 4.4, 0.6, 24, { at: [0, 63.4, z], color: STONE_L });
    const dome = new THREE.LatheGeometry([[4.2, 0], [4.35, 0.9], [4.1, 2.2], [3.3, 3.7], [2, 5], [0.8, 5.9], [0.5, 6.6], [0.75, 7.1], [0.5, 7.7], [0.1, 9.8], [0, 9.9]].map((p) => new THREE.Vector2(...p)), 24); K.add('roof', dome, { at: [0, 64, z], color: COPPER });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; const c = new THREE.CatmullRomCurve3([[4.42, 0.9], [4.16, 2.2], [3.36, 3.7], [2.05, 5.02], [0.85, 5.95]].map(([r, y]) => new V(sin(a) * r, y, cos(a) * r))); K.add('gold', new THREE.TubeGeometry(c, 12, 0.09, 5), { at: [0, 64, z] }); }
    spires.push([0, 73.6, z]);
    lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 5, 8), new THREE.MeshBasicMaterial({ color: 0x8a7a5c })); lantern.position.set(0, 60.8, z); scene.add(lantern);
  });

  /* a first row behind the gate wall, then the rest of the city */
  zone((K) => { const R = rng(2026); for (let i = 0; i < 13; i++) for (const s of [-1, 1]) if (i % 5 !== 4) { const x = s * (22.5 + i * 5.2); if (i % 2 === 0) house(K, R, x, 0, -203 - R() * 3, R() < 0.5 ? 0 : PI, 8.6, 8, 12 + R() * 4.5, true); } });
  const town = buildCity({ zone, house: build, tower, lamp, frame, strip, merlons, archWall, archPanel, dresser, terrain, region, solids, spires, pegs, chimneys, rng, scene, mats, canvasTex, mobile, flag });
  spires.push(spires.splice(spires.findIndex((q) => q[1] > 73), 1)[0]); // the lantern's heron stays last: it is the big one

  /* terrain */
  {
    const S = mobile ? 150 : 230, g = new THREE.PlaneGeometry(760, 760, S, S); g.rotateX(-PI / 2); g.translate(0, 0, -170);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(), b = new THREE.Color();
    for (let i = 0; i < p.count; i++) p.setY(i, terrain(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = g.attributes.normal.getY(i), q = fbm(x * 0.06, z * 0.06);
      a.set(0x7f9a4c).lerp(b.set(0xb5a957), clamp(q * 1.6 - 0.4)); a.lerp(b.set(0x55703c), ss(0.55, 0.8, fbm(x * 0.02 + 9, z * 0.02)));
      a.lerp(b.set(0xa98e70), ss(0.86, 0.62, n)); a.lerp(b.set(0xcdb68b), ss(WATER + 3.2, WATER + 0.8, y)); a.lerp(b.set(0x5d5a48), ss(WATER + 0.6, WATER - 0.6, y));
      if (z < -184 && z > -446 && abs(x) < 91 && y > -2) a.lerp(b.set(0x9a8c74), z > -246 ? 0.9 : 0.35 + 0.3 * fbm(x * 0.1, z * 0.1));
      a.toArray(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
    const m = new THREE.Mesh(g, std(T.grass, { broad: 0.22, cliff: true, rock: T.rock, bed: T.pebbles })); m.receiveShadow = true; scene.add(m);
    // sandy path from the meadow to the bridge
    zone((K) => {
      const r = []; for (let i = 0; i <= 16; i++) { const z = 34 - i * 2.1, w = 2.6 + 2.7 * ss(12, 0, z) + noise(i, 2) * 0.5, x = sin(z * 0.12) * 2.4 * ss(2, 20, z); r.push([[x - w, 0.02, z], [x, 0.035, z], [x + w, 0.02, z]]); }
      K.add('pave', strip(r), { color: 0xd9c19c });
      for (const s of [-1, 1]) { K.box('stone', 2, 4.6, 2, { at: [s * 6.9, -0.5, 1.2], color: STONE }); K.box('stone', 2.4, 0.35, 2.4, { at: [s * 6.9, 4.1, 1.2], color: STONE_L }); K.cyl('roof', 1.3, 0.05, 1.5, 4, { at: [s * 6.9, 4.4, 1.2], ry: PI / 4, color: COPPER }); K.box('stone', 11, 1.1, 0.8, { at: [s * 13, -0.4, 1.2], color: STONE_D }); flag(s * 6.9, 3.8, 2.28, 0, 1.2, 2.8); }
      const R = rng(5); for (let i = 0; i < 46; i++) { const a = R() * 2 * PI, q = 22 + R() * 26, x = sin(a) * q, z = 16 + cos(a) * q; if (z < 2) continue; K.add('plaster', new THREE.IcosahedronGeometry(0.4 + R() * 1.1, 1).scale(1.3, 0.7, 1), { at: [x, terrain(x, z), z], ry: R() * 6, color: 0xb7a58f }); }
    });
  }
  scatter(scene, mobile, mats, leafT);
  scene.add(makeFlags(flags));
  return { mats, rock: T.rock || null, lamps, fires, lantern, groups, pegs, chimneys, town, Kit, frame, strip, house: (...a) => { const n = houseChimneys.length; build(...a); houseChimneys.length = n; } }; // houses built later have nobody in to light a fire
}

/* ---------------- plants ---------------- */
export const wind = { value: 0 };
const sway = (m, k) => { m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float sw = sin(uT * 1.3 + instanceMatrix[3].x * .35 + instanceMatrix[3].z * .22) + .5 * sin(uT * 2.9 + instanceMatrix[3].x);
  transformed.x += sw * ${k} * position.y; transformed.z += sw * ${k} * .5 * position.y;
  #endif`); if (k > 0.1) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; return m; };
function scatter(scene, mobile, mats, leafT) {
  const R = rng(99), kinds = treeKinds(rng, mobile), lists = { oakA: [], oakB: [], poplar: [], pine: [], bush: [] }, blossom = [];
  const leafM = (t) => { const m = sway(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: 2, vertexColors: true, roughness: 0.92 }), 0.007), base = m.onBeforeCompile;
    // cards are lit by their rounded normal on both faces, with a little light leaking through
    m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.15, .5) * directionalLights[0].color * .1 * pow(saturate(dot(-normalize(vViewPosition), directionalLights[0].direction)), 2.);
      #endif`); }; return m; };
  const broad = leafM(leafT), needle = leafM(leafTexture(rng, true)), bark = new THREE.MeshStandardMaterial({ color: 0x75675a, roughness: 1 });
  const grove = (x, z, s) => { const g = fbm(x * 0.016 + 4, z * 0.016 + 8); (g > 0.56 ? lists.pine : g < 0.4 ? lists.poplar : R() < 0.5 ? lists.oakA : lists.oakB).push([x, z, s]); };
  const ok = (x, z) => terrain(x, z) > -1.5 && hypot(x, z - 16) > 22.5 && !(abs(x) < 9 && z > 0);
  for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * 360, z = 4 + R() * 170; if (ok(x, z)) { grove(x, z, 0.8 + R() * 0.6); if (R() < 0.5) lists.bush.push([x + R() * 6 - 3, z + R() * 6 - 3, 0.7 + R() * 0.8]); } }
  for (let i = 0; i < 300; i++) { const x = 104 + R() * 220, z = -190 - R() * 260; if (terrain(x, z) > 0) { grove(x, z, 0.8 + R() * 0.7); if (R() < 0.5) lists.bush.push([x + R() * 6 - 3, z + R() * 6 - 3, 0.7 + R() * 0.8]); } }
  for (let i = 0; i < 120; i++) { const x = (R() - 0.5) * 160, z = -255 - R() * 150; if (abs(x) > 12 && region(x, z) > 1.6 && !inPlot(x, z, 0.9)) lists.poplar.push([x, z, 0.6 + R() * 0.35]); }
  for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * 172, z = -246 - R() * 190; if (region(x, z) > 1 && !inPlot(x, z, 1.4)) (R() < 0.45 ? lists.oakB : lists.bush).push([x, z, 0.5 + R() * 0.4]); } // back gardens
  for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * 300, z = -456 - R() * 70; if (terrain(x, z) > 0) grove(x, z, 0.9 + R() * 0.6); } // woods above the top wall
  for (const [c, a, r] of [[[62, -292], 2.5, 14], [[62, -292], 3.3, 14.4], [[62, -292], -0.5, 13.6]]) { const x = c[0] + sin(a) * r, z = c[1] + cos(a) * r; blossom.push([x, z, 0.7]); solids.push({ x, z, r: 0.5 }); }
  for (let i = 0; i < 90; i++) { const a = R() * 2 * PI, r = 21.5 + R() * 5, x = sin(a) * r, z = 16 + cos(a) * r; if (z > 4 && ok(x, z)) lists.bush.push([x, z, 0.6 + R() * 0.7]); }
  for (let i = 0; i < 70; i++) { const s = R() < 0.5 ? -1 : 1, x = s * (19 + R() * 66); lists.bush.push([x, -184.6 + R() * 1.6, 0.7 + R() * 0.8]); }
  for (const [x, z] of [[-12, 25], [13, 22], [-17, 12]]) { lists.oakB.push([x, z, 1.15]); solids.push({ x, z, r: 0.6 }); }
  for (let i = 0; i < 9; i++) { const a = -2.1 + i * 0.53, x = EAST.x + sin(a + PI / 2) * 8.8, z = EAST.z + cos(a + PI / 2) * 8.8; blossom.push([x, z, 0.72]); solids.push({ x, z, r: 0.5 }); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), inst = (g, m, list, put, tints) => {
    const I = new THREE.InstancedMesh(g, m, list.length); I.castShadow = true; I.receiveShadow = true;
    list.forEach((t, i) => { put(t, M, i); I.setMatrixAt(i, M); if (tints) I.setColorAt(i, col.set(tints[i % tints.length]).multiplyScalar(0.85 + R() * 0.35)); });
    I.computeBoundingSphere(); I.frustumCulled = list.length < 60; scene.add(I); return I;
  };
  const put = (h) => ([x, z, s], m) => m.compose(new V(x, (z < -228 && region(x, z) < 0 ? groundY(x, z) : terrain(x, z)) + h * s, z), Q.setFromAxisAngle(up, x * 7 + z), new V(s, s * (0.9 + h2(x, z) * 0.3), s));
  const tint = { oakA: [0xa9c36a, 0xbccb74, 0x93b35c, 0xd0bf66], oakB: [0x9dba60, 0xb3c56c, 0x8aa957, 0xd9b45c], poplar: [0x86a35c, 0x7a9a58, 0x93ab64], pine: [0x7d9a60, 0x6f8f5a, 0x8ba267], bush: [0x9cb862, 0x86a657, 0xb4bd6a] };
  for (const k in lists) { inst(kinds[k].leaf, k === 'pine' ? needle : broad, lists[k], put(0), tint[k]); if (kinds[k].bark) inst(kinds[k].bark, bark, lists[k], put(0)); }
  inst(kinds.oakA.leaf, broad, blossom, put(0), [0xffc9c9, 0xffe3da, 0xf7b4bd]); inst(kinds.oakA.bark, bark, blossom, put(0));
  // meadow grass: three crossed blades per tuft
  const bl = []; for (let i = 0; i < 5; i++) { const a = i * 1.26, x = sin(a * 3) * 0.12, z = cos(a * 2) * 0.12, h = 0.34 + (i % 3) * 0.1, w = 0.017, c = cos(a), s = sin(a); bl.push(x - c * w, 0, z - s * w, x + c * w, 0, z + s * w, x + s * 0.11, h, z + c * 0.11); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(bl.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(bl.map((_, i) => (i % 9 < 6 ? 0.72 : 1.3)), 3));
  const tufts = [], want = mobile ? 4000 : 16000; for (let i = 0; i < want * 1.5 && tufts.length < want; i++) { const a = R() * 2 * PI, r = sqrt(R()) * 40, x = sin(a) * r, z = 16 + cos(a) * r, px = sin(z * 0.12) * 2.4 * ss(2, 20, z); if (z < 1.8 || abs(x - px) < 3 + 2.6 * ss(12, 0, z) + R() || terrain(x, z) < -0.6) continue; tufts.push([x, z, 0.6 + R() * 0.9]); }
  const I = inst(g, sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: 1 }), 0.12), tufts, put(0), [0x8da54f, 0xa8ac58, 0x718f45, 0xc4b467]); I.castShadow = false;
  const fl = tufts.filter((_, i) => i % 14 === 0).map(([x, z, s]) => [x + 0.2, z, s]); const F = inst(new THREE.IcosahedronGeometry(0.05, 0).translate(0, 0.42, 0), sway(new THREE.MeshStandardMaterial({ roughness: 1 }), 0.12), fl, put(0), [0xffffff, 0xf2c14e, 0xe0787a, 0xb6a2e0]); F.castShadow = false;
}

/* ---------------- banners ---------------- */
function makeFlags(list) {
  const t = canvasTex(256, 640, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#e8a436'); l.addColorStop(1, '#cf7f28'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a2f35'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h); g.fillStyle = '#f7e3b4'; g.fillRect(28, 0, 5, h); g.fillRect(w - 33, 0, 5, h);
    // emblem: a wading heron before a rising lantern-moon
    g.translate(w / 2, 250); g.fillStyle = '#f9e8bf'; g.beginPath(); g.arc(8, -10, 78, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#6f2630'; g.lineCap = 'round';
    g.beginPath(); g.ellipse(-12, 34, 46, 22, -0.35, 0, 7); g.fill(); g.lineWidth = 13; g.beginPath(); g.moveTo(22, 22); g.bezierCurveTo(52, -6, 2, -24, 24, -56); g.stroke(); g.beginPath(); g.arc(27, -60, 11, 0, 7); g.fill(); g.beginPath(); g.moveTo(34, -67); g.lineTo(82, -52); g.lineTo(33, -53); g.fill();
    g.lineWidth = 6; g.beginPath(); g.moveTo(-6, 52); g.lineTo(-4, 122); g.moveTo(-18, 50); g.lineTo(-34, 84); g.lineTo(-18, 108); g.stroke(); g.lineWidth = 5; for (const y of [126, 140]) { g.beginPath(); g.moveTo(-58 + (y % 9), y); g.quadraticCurveTo(0, y - 10, 58, y); g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h - 90); g.lineTo(w, h); g.fill();
  });
  const geo = new THREE.PlaneGeometry(1, 1, 6, 12).translate(0, -0.5, 0), m = new THREE.MeshStandardMaterial({ map: t, side: 2, roughness: 0.95, alphaTest: 0.5 });
  m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float fp = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .3, fy = -position.y;
    transformed.z += (sin(fy * 5. - uT * 2.6 + fp + position.x * 2.) * .5 + .5) * fy * .32;`); };
  const I = new THREE.InstancedMesh(geo, m, list.length), M = new THREE.Matrix4();
  list.forEach((f, i) => { M.compose(new V(f.x + (abs(f.w) < 1.6 && f.ry ? 0 : 0), f.y, f.z), new THREE.Quaternion().setFromAxisAngle(up, f.ry), new V(abs(f.w), f.h, 1)); I.setMatrixAt(i, M); });
  I.castShadow = true; I.frustumCulled = false; return I;
}
