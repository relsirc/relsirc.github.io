// The knight at arms: a lantern-halberd (axe, beak, top spike, langets, and the
// lamp that gives it its name), a three-blow combination, a wide spin, a roll,
// and guard that wears down and comes back. Nobody dies here either: a beaten
// knight takes a knee, then gets up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tint, rod, strike } from './raid.js';
import { pool } from './fire.js';
import { clamp, mix } from './world.js';
const { sin, cos, PI, max, min, abs, hypot, exp, atan2, random } = Math, V = THREE.Vector3, turn = (a, b) => ((a - b + 9 * PI) % (2 * PI)) - PI;

export function halberd() {
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.55 }), glow = new THREE.MeshBasicMaterial({ color: 0xffb765 });
  const plate = (pts, d, c) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); return tint(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 1 }).translate(0, 0, -d / 2).rotateY(-PI / 2), c); }; // drawn as [along the shaft, out from it]
  const axe = [[0.02, 0.03], [0.05, 0.13]]; for (let i = 0; i <= 14; i++) { const t = i / 14; axe.push([-0.1 + t * 0.5, 0.245 + 0.085 * sin(t * PI) + 0.012 * abs(sin(t * 22))]); } axe.push([0.29, 0.13], [0.24, 0.03]); // the edge is feathered like a wing
  const beak = [[0.06, -0.03], [0.1, -0.1], [0.1, -0.2], [0.04, -0.33], [0.14, -0.25], [0.2, -0.12], [0.2, -0.03]];
  const body = mergeGeometries([rod(0.019, 0.017, 1.95, -0.95, 0x3b2a1e, 9), plate(axe, 0.014, 0xb9bcb8).translate(0, 0, 0.82), plate(beak, 0.02, 0x9a9c98).translate(0, 0, 0.84), tint(new THREE.ConeGeometry(0.032, 0.36, 4).rotateX(PI / 2).translate(0, 0, 1.22), 0xc4c6c0), rod(0.032, 0.03, 0.3, 0.78, 0x8a6f3c, 8), ...[-1, 1].map((s) => tint(new THREE.BoxGeometry(0.008, 0.02, 0.42).translate(s * 0.021, 0, 0.6), 0x8d8f8b)), rod(0.024, 0.008, 0.14, -1.08, 0x8d8f8b, 6), ...[0.05, 0.24].map((z) => tint(new THREE.TorusGeometry(0.023, 0.008, 5, 12).translate(0, 0, z), 0x8a6f3c)), tint(new THREE.TorusGeometry(0.026, 0.005, 4, 12).translate(0, -0.03, 0.72), 0x8a6f3c)]);
  const m = new THREE.Mesh(body, steel), lamp = new THREE.Group(); lamp.position.set(0, -0.05, 0.72); lamp.add(new THREE.Mesh(mergeGeometries([tint(new THREE.ConeGeometry(0.055, 0.05, 6).translate(0, -0.035, 0), 0x7a6234), tint(new THREE.CylinderGeometry(0.044, 0.034, 0.018, 6).translate(0, -0.165, 0), 0x7a6234), ...[0, 1, 2, 3, 4, 5].map((i) => tint(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 4).translate(sin(i * PI / 3) * 0.04, -0.11, cos(i * PI / 3) * 0.04), 0x5b4a2a))]), steel), new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.08, 6).translate(0, -0.11, 0), glow)); m.add(lamp); m.traverse((o) => { o.castShadow = true; o.frustumCulled = false; }); return { m, lamp, glow };
}

// move, seconds, when it lands (fraction), reach, half-arc, damage, shove, lunge, when the next may start
const BLOWS = [['cut', 0.44, 0.28, 2.9, 1.3, 2, 4.8, 5.5, 0.56], ['back', 0.42, 0.27, 2.9, 1.3, 2, 4.8, 5, 0.56], ['slam', 0.66, 0.4, 3.2, 0.9, 4, 8, 6, 0.74]], SPIN = ['spin', 0.78, 0.3, 3.3, PI, 3, 8.5, 1.5, 0.8];
// Poses: time, then hip turn, hip drop, chest turn, chest lean, right arm x / z / elbow, wrist, step (1: right foot leads, -1: left).
// The wrist is what makes a swing: at 0 the shaft stands across the forearm, at 1.4 it runs out along it.
const STANCE = [0.1, 0.03, -0.3, 0.08, -0.72, 0.9, -0.9, 0.3, 0.35];
// The right hand stays across the body so the left can reach the shaft; hips and chest do the turning.
const POSES = {
  cut: [[0, ...STANCE], [0.13, -0.55, 0.05, -1.2, 0, -1.2, 0.85, -0.8, 0.75, 0.1], [0.28, 0.08, 0.13, -0.1, 0.16, -1.3, 0.8, -0.4, 1.2, 1], [0.42, 0.5, 0.14, 0.95, 0.2, -1.25, 0.8, -0.4, 1.3, 1.05], [0.6, 0.54, 0.12, 1.05, 0.16, -1.15, 0.8, -0.5, 1.2, 0.95], [1, ...STANCE]],
  back: [[0, 0.5, 0.1, 1.0, 0.14, -1.15, 0.8, -0.5, 1.15, 0.8], [0.12, 0.58, 0.06, 1.15, 0.02, -1.25, 0.85, -0.8, 0.9, 0.3], [0.27, -0.1, 0.13, -0.15, 0.14, -1.3, 0.8, -0.4, 1.2, -1], [0.41, -0.6, 0.14, -1.25, 0.16, -1.25, 0.8, -0.4, 1.3, -1.05], [0.6, -0.6, 0.12, -1.3, 0.12, -1.15, 0.8, -0.5, 1.2, -0.9], [1, ...STANCE]],
  slam: [[0, ...STANCE], [0.26, -0.15, -0.03, -0.3, -0.36, -2.75, 0.9, -0.9, 0.4, 0.2], [0.4, 0.05, 0.2, -0.1, 0.58, -1.36, 0.8, -0.3, 1.2, 1.15], [0.6, 0.05, 0.21, -0.1, 0.6, -1.3, 0.8, -0.3, 1.22, 1.15], [1, ...STANCE]],
  spin: [[0, ...STANCE], [0.18, -0.45, 0.12, -1.0, 0.05, -1.25, 0.85, -0.6, 1.0, 0.5], [0.3, 0, 0.16, -0.15, 0.14, -1.35, 0.8, -0.4, 1.3, 0.8], [0.74, 0.1, 0.15, 0.05, 0.14, -1.32, 0.8, -0.4, 1.3, 0.8], [1, ...STANCE]],
};
const EASE = { out: (k) => 1 - (1 - k) ** 2, snap: (k) => k * k * (2.6 - 1.6 * k), soft: (k) => k * k * (3 - 2 * k) };
// gather slowly, strike fast and late, drift out of it
const poseAt = (t, p) => { for (let i = 1; i < t.length; i++) if (p <= t[i][0]) { const a = t[i - 1], b = t[i], k = (p - a[0]) / (b[0] - a[0] || 1), e = (i === 1 ? EASE.out : i === 2 ? EASE.snap : i === t.length - 1 ? EASE.soft : EASE.out)(k); return a.slice(1).map((v, j) => mix(v, b[j + 1], e)); } return t[t.length - 1].slice(1); };

export function makeHero(me, { scene, sound, uH, mobile, say }) {
  const W = halberd(), hand = new THREE.Group(), slung = new THREE.Group(), b = me.userData.b; hand.position.set(-0.136, -0.336, 0.065); hand.rotation.x = 0.1; b[4].add(hand); slung.position.set(-0.03, 0.2, -0.36); slung.rotation.set(-PI / 2 - 0.1, -0.62, 0); /* blade over the right shoulder, where that hand can find it */ b[1].add(slung); slung.add(W.m);
  const spark = pool(scene, mobile ? 30 : 70, uH, THREE.AdditiveBlending, 'varying vec4 vP;void main(){float d=length(gl_PointCoord-.5)*2.;float k=pow(max(1.-d,0.),1.5)*(1.-vP.x);gl_FragColor=vec4(mix(vec3(1.8,.6,.12),vec3(2.4,1.9,1.2),(1.-vP.x))*k,1.);\n#include <colorspace_fragment>\n}', 5);
  // the light the blade leaves behind it
  const TN = mobile ? 20 : 36, tg = new THREE.BufferGeometry(), tp = new Float32Array(TN * 6), ta = new Float32Array(TN * 2), ti = []; for (let i = 0; i < TN - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('aA', new THREE.BufferAttribute(ta, 1).setUsage(THREE.DynamicDrawUsage)); tg.setIndex(ti);
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(mix(vec3(1.2,.42,.08),vec3(2.2,1.7,1.),vA*vA)*pow(vA,1.5)*.8,1.);\n#include <colorspace_fragment>\n}' })); trail.frustumCulled = false; trail.visible = false; scene.add(trail); const hist = [], tip = new V(), root = new V(), M2 = new V();
  const H = { x: 0, z: 0, y: 0, on: false, hero: true, st: 'up', grit: 12, full: 12, calm: 0, inv: 0, hit: null, g: me };
  const A = { blow: null, t: 0, n: 0, next: null, since: 9, landed: 0, cool: 0, roll: 0, rx: 0, rz: 0, rcool: 0, down: 0, drawn: 0, push: 0, dir: 0, slow: 0, kick: new V(), jolt: 0, wrist: 0.1, rush: 0, keep: null /* 'back' or 'hand' once the player has chosen; a blow always draws */, reach: 0 };
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), D = [0, 1, 2, 3, 4, 5].map(() => new V()), PALM = new V(0.136, -0.336, 0.065);
  // put the left palm on the shaft: shoulder and elbow solved as a two-bone reach
  const grip = (at, w) => { const [t, e, d, u, f, h] = D; me.updateMatrixWorld(true); const L1 = b[6].position.length(), L2 = PALM.length(), far = (L1 + L2) * 0.97; W.m.localToWorld(t.set(0, 0, 0)); b[1].worldToLocal(t).sub(b[5].position); W.m.localToWorld(u.set(0, 0, 1)); b[1].worldToLocal(u).sub(b[5].position).sub(t); // the shaft as a line seen from the left shoulder
    const nearest = -t.dot(u), gap = t.lengthSq() - nearest * nearest, half = gap < far * far ? Math.sqrt(far * far - gap) : 0; let s = clamp(at, nearest - half, nearest + half); if (Math.abs(s) < 0.16) s = s < 0 || nearest < 0 ? -0.16 : 0.16; A.slide = mix(A.slide ?? s, s, 0.45); t.addScaledVector(u, A.slide); const dist = t.length(), l = clamp(dist, 0.12, (L1 + L2) * 0.995); d.copy(t).normalize(); const a = (L1 * L1 - L2 * L2 + l * l) / (2 * l), r = Math.sqrt(max(0, L1 * L1 - a * a)); h.set(0.55, -1, -0.25); h.addScaledVector(d, -h.dot(d)).normalize(); e.copy(d).multiplyScalar(a).addScaledVector(h, r); u.copy(b[6].position).normalize(); q1.setFromUnitVectors(u, f.copy(e).normalize()); b[5].quaternion.slerp(q1, w); f.copy(d).multiplyScalar(l).sub(e).applyQuaternion(q2.copy(q1).invert()).normalize(); q2.setFromUnitVectors(u.copy(PALM).normalize(), f); b[6].quaternion.slerp(q2, w * clamp((L1 + L2 + 0.25 - dist) * 6)); };
  const hold = (k, w, hips = w) => { const l = (o, v) => mix(o, v, w); b[0].rotation.y = mix(b[0].rotation.y, k[0], hips); b[0].position.y = mix(b[0].position.y, 0.95 - k[1], hips); /* walking legs own the hips */ b[1].rotation.set(l(b[1].rotation.x, k[3]), l(b[1].rotation.y, k[2] - k[0] * 0.4), l(b[1].rotation.z, 0)); b[2].rotation.set(l(b[2].rotation.x, -k[3] * 0.7), l(b[2].rotation.y, -(k[2] + k[0] * 0.6) * 0.8), 0); b[3].rotation.set(l(b[3].rotation.x, k[4]), 0, l(b[3].rotation.z, k[5])); b[4].rotation.set(l(b[4].rotation.x, k[6]), 0, 0); A.wrist = l(0.12, k[7]); };
  // weight goes onto the leading leg; the trailing one drives
  const step = (k, w) => { const S = k[8], m = Math.abs(S), f = S > 0 ? 7 : 10, r = S > 0 ? 10 : 7, l = (o, v) => mix(o, v, w); b[f].rotation.x = l(b[f].rotation.x, -0.78 * m); b[f + 1].rotation.x = l(b[f + 1].rotation.x, 0.82 * m + 0.05); b[f + 2].rotation.x = l(b[f + 2].rotation.x, -0.05); b[r].rotation.x = l(b[r].rotation.x, 0.52 * m); b[r + 1].rotation.x = l(b[r + 1].rotation.x, 0.28 * m + 0.05); b[r + 2].rotation.x = l(b[r + 2].rotation.x, -0.5 * m); b[f].rotation.y = b[r].rotation.y = l(b[f].rotation.y, -k[0] * 0.7); };
  // Over the shoulder and back: the weapon changes place halfway through the reach. A blow or a fall does not wait for it.
  const REACH = 0.5, sling = (out, now, dt) => { const to = out ? hand : slung; if (W.m.parent === to) { A.reach = A.reach > REACH / 2 ? 0 : max(0, A.reach - dt); return; } if (now) A.reach = 0; else { if (A.reach <= 0) A.reach = REACH; A.reach -= dt; if (A.reach > REACH / 2) return; } to.add(W.m); A.slide = null; sound.clink?.(out ? 1.4 : 1.1); };
  H.hit = (d, from) => { if (H.inv > 0 || A.down > 0 || !H.on) return false; H.grit -= d; H.calm = 0; H.inv = 0.45; const dx = H.x - from.x, dz = H.z - from.z, l = hypot(dx, dz) || 1; A.kick.set((dx / l) * (2.5 + d), 0, (dz / l) * (2.5 + d)); sound.clash?.(0.9, 0.55); document.documentElement.classList.add('hurt'); clearTimeout(H.h); H.h = setTimeout(() => document.documentElement.classList.remove('hurt'), 260); if (H.grit <= 0) { H.st = 'kneel'; A.down = 2.3; A.blow = null; A.roll = 0; H.grit = 0; say('down'); } return true; };
  const sparks = (x, y, z, n = 7) => { for (let i = 0; i < n; i++) { const q = spark.q[spark.next]; spark.next = (spark.next + 1) % spark.n; Object.assign(q, { t: 0, life: 0.25 + random() * 0.3, x, y, z, vx: (random() - 0.5) * 7, vy: random() * 5, vz: (random() - 0.5) * 7, s: 0.13, s1: 0.03, seed: random(), kind: 1 }); } };

  return {
    H, A, W, hide: [trail, spark.o], get busy() { return !!A.blow || A.roll > 0 || A.down > 0; }, 
    // Slow motion is kept for the blow that fells a boss. It runs on the real clock: counted in slowed time it would hold itself open.
    pace(real) { if (A.slow <= 0) return 1; A.slow -= real; return A.slow > 0.16 ? 0.16 : mix(1, 0.16, clamp(A.slow / 0.16)); }, get armed() { return A.drawn > 0; }, get jolt() { return A.jolt; }, sparks,
    // ask for a blow; a second ask during the first carries on the combination
    attack(heavy) { if (A.down > 0 || A.roll > 0) return false; A.drawn = 7; if (A.keep === 'back') A.keep = null; if (A.blow) { A.next = heavy ? 'heavy' : 'light'; return true; } /* any press is remembered */ if (heavy) { if (A.cool > 0) return false; A.blow = SPIN; A.cool = A.temper ? 1.3 : 2.6; } else { A.n = A.since < 0.45 ? (A.n + 1) % 3 : 0; A.blow = BLOWS[A.n]; } A.t = 0; A.landed = 0; A.aim = true; sound.swing?.(A.blow === SPIN || A.n === 2 ? 1 : 0.7); return true; },
    // put the halberd away, or take it in hand, and leave it there until told otherwise
    stow() { if (A.down > 0 || A.roll > 0 || A.blow) return null; A.keep = W.m.parent === hand ? 'back' : 'hand'; A.drawn = A.keep === 'back' ? 0 : 7; return A.keep; },
    dodge(dx, dz, face) { if (A.down > 0 || A.roll > 0 || A.rcool > 0) return false; const l = hypot(dx, dz); A.rx = l > 0.1 ? dx / l : sin(face); A.rz = l > 0.1 ? dz / l : cos(face); A.roll = 0.5; A.rcool = 0.62; A.blow = null; A.next = null; H.inv = 0.5; sound.swing?.(0.5); return true; },
    // returns how the walk should change: { free: 0..1, vx, vz, face }
    update(dt, { P, face, raid, riding, aloft, mount, near, speed = 0 }) {
      A.jolt *= exp(-dt * 11);
      H.x = P.x; H.z = P.z; H.y = P.y; H.on = !aloft; H.inv = max(0, H.inv - dt); H.calm += dt; A.cool = max(0, A.cool - dt); A.rcool = max(0, A.rcool - dt); A.since += dt; A.drawn = A.blow ? max(A.drawn, 2) : A.keep === 'back' ? 0 : near || A.keep === 'hand' ? max(A.drawn, 2) : A.drawn - dt; if (H.calm > 3.5 && H.st === 'up') H.grit = min(H.full, H.grit + dt * 1.1); sling(A.drawn > 0 && !(riding && !mount), !!A.blow || A.roll > 0 || A.down > 0 || (riding && !mount), dt);
      const out = { free: 1, vx: A.kick.x, vz: A.kick.z, face: null }; A.kick.multiplyScalar(exp(-dt * 7));
      if (A.down > 0) { A.down -= dt; out.free = 0; if (A.down <= 0) { H.st = 'up'; H.grit = H.full; H.inv = 1.6; } }
      if (A.roll > 0) { A.roll -= dt; const k = 13 * clamp(A.roll * 4.5, 0.3, 1); out.free = 0; out.vx += A.rx * k; out.vz += A.rz * k; out.face = atan2(A.rx, A.rz); }
      if (A.blow) {
        const [, T, at, reach, arc, dmg, shove, lunge, chain] = A.blow, p0 = A.t / T; A.t += dt; const p = A.t / T; out.free = p < at ? 0.15 : clamp(0.3 + (p - at) * 2.6); // feet come back as soon as the blow has landed
        if (A.aim) { A.aim = false; A.dir = face; A.rush = speed > 7 ? 1.7 : 1; let best = null, bd = 5.5; for (const f of raid?.foes() || []) { const dx = f.x - P.x, dz = f.z - P.z, d = hypot(dx, dz) - (f.boss ? 0.8 : 0), off = abs(turn(atan2(dx, dz), face)); if (d < bd + (off < 0.8 ? 0.8 : 0) && (off < 1.9 || d < 2.2) && abs(f.y - P.y) < 2) { bd = d; best = f; } } A.foe = best; } // a little help with aim
        if (A.foe && p < at) A.dir = atan2(A.foe.x - P.x, A.foe.z - P.z); if (A.blow !== SPIN && !riding && p < at + 0.15) out.face = A.dir; const gap = A.foe ? hypot(A.foe.x - P.x, A.foe.z - P.z) - (A.foe.boss ? 2.2 : 1.5) : 1; if (p < at && !riding) { const k = lunge * A.rush * clamp(gap, 0, 1.4); out.vx += sin(A.dir) * k; out.vz += cos(A.dir) * k; }
        const marks = A.blow === SPIN ? [at, at + 0.26] : [at]; marks.forEach((m) => { if (p0 < m && p >= m) { const hits = raid?.strikeArea(P, A.dir, reach + (riding ? 0.9 : 0), riding ? PI : arc, dmg, shove) || []; if (A.blow[0] === 'slam') sound.thump?.(0.7); if (hits.length) { const big = A.blow[0] === 'slam' || A.blow === SPIN; if (hits.some((f) => f.boss && f.hp <= 0)) { A.slow = 0.85; A.jolt = 1.6; } A.jolt = max(A.jolt, big ? 0.7 : 0.35); A.kick.multiplyScalar(0.2); sound.clash?.(1, 0.85); sound.smack?.(big ? 1 : 0.7); hits.slice(0, 5).forEach((f) => sparks(f.x + (P.x - f.x) * 0.3, f.y + (f.boss ? 1.4 : 0.8), f.z + (P.z - f.z) * 0.3, big ? 14 : 9)); } } });
        if (p >= 1 || (A.next && p >= chain)) { A.since = 0; A.blow = null; if (A.next) { const n = A.next; A.next = null; this.attack(n === 'heavy'); } }
      }
      return out;
    },
    // laid over whatever the body is already doing
    pose(dt, T, riding) {
      A.hold = mix(A.hold || 0, A.drawn > 0 && W.m.parent === hand && A.down <= 0 && A.roll <= 0 ? 1 : 0, 1 - exp(-dt * 12)); A.wrist = 0.12;
      if (A.down > 0) strike(me, 'kneel', 0, clamp(A.down * 2.5)); else if (A.roll > 0) strike(me, 'kneel', 0, 1);
      else if (A.blow) { const p = clamp(A.t / A.blow[1]), k = poseAt(POSES[A.blow[0]], p), w = clamp(p * 14) * clamp((1 - p) * 8, 0, 1); hold(k, max(w, A.hold * 0.8), w * (1 - 0.55 * clamp(A.walk || 0))); if (!riding) step(k, w * (1 - 0.55 * clamp(A.walk || 0))); }
      else if (A.hold > 0.02) hold(STANCE, A.hold * (riding ? 0.6 : 0.8 - 0.35 * clamp(A.walk || 0)), 0);
      if (A.reach > 0 && !A.blow && A.down <= 0 && A.roll <= 0) { const w = sin(clamp(A.reach / REACH) * PI), k = min(1, w * 1.25); b[3].rotation.x = mix(b[3].rotation.x, -2.75, k); b[3].rotation.z = mix(b[3].rotation.z, 0.12, k); b[4].rotation.x = mix(b[4].rotation.x, -2.1, k); b[1].rotation.y = mix(b[1].rotation.y, 0.22, k); b[1].rotation.x = mix(b[1].rotation.x, 0.1, k); }
      hand.rotation.set(A.wrist, 0, 0); let over = 0; if (A.reach > 0 && W.m.parent === hand && !A.blow) { // still lying along the back where it changes hands, so it never jumps
        over = clamp(A.reach > REACH / 2 ? (REACH - A.reach) / (REACH / 2) : A.reach / (REACH / 2)); over = over * over * (3 - 2 * over); me.updateMatrixWorld(true); slung.getWorldQuaternion(q1); b[4].getWorldQuaternion(q2).invert(); hand.quaternion.slerp(q2.multiply(q1), over); }
      if (A.hold > 0.02 && A.down <= 0 && A.roll <= 0) grip(A.blow ? -0.46 : -0.42, (riding ? 0.85 : 1) * A.hold * (1 - over));
      const spin = A.blow === SPIN && !riding ? -2 * PI * (() => { const p = clamp((A.t / A.blow[1] - 0.16) / 0.62); return p * p * (3 - 2 * p); })() : 0; me.updateMatrixWorld(true); W.lamp.rotation.set(PI / 2 + 0.25 * sin(T * 3.1), 0, 0.2 * sin(T * 2.3)); W.m.getWorldQuaternion(W.lamp.quaternion).invert(); W.lamp.rotateZ(0.12 * sin(T * 4)); // the lamp always hangs straight down
      W.m.localToWorld(tip.set(0, 0.22, 1.36)); W.m.localToWorld(root.set(0, 0.02, 0.5)); const bp = A.blow ? A.t / A.blow[1] : 0, live = A.blow && bp > (A.blow === SPIN ? 0.2 : A.blow[2] - 0.13) && bp < A.blow[2] + (A.blow === SPIN ? 0.45 : 0.22); hist.unshift([tip.clone(), root.clone(), live ? 1 : 0]); if (hist.length > 10) hist.pop(); // few frames, drawn as a curve through them
      const cr = (k, i, f, o) => { const g = (n) => hist[clamp(n, 0, hist.length - 1)][k], p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), c = (x) => 0.5 * (2 * p1[x] + (p2[x] - p0[x]) * f + (2 * p0[x] - 5 * p1[x] + 4 * p2[x] - p3[x]) * f * f + (3 * p1[x] - p0[x] - 3 * p2[x] + p3[x]) * f * f * f); tp[o] = c('x'); tp[o + 1] = c('y'); tp[o + 2] = c('z'); }; let any = false;
      for (let i = 0; i < TN; i++) { const u = (i / (TN - 1)) * (hist.length - 1), n = min(hist.length - 2, Math.floor(u)), f = u - n; if (n < 0) break; cr(0, n, f, i * 6); cr(1, n, f, i * 6 + 3); const a = mix(hist[n][2], hist[n + 1][2], f) * (1 - i / (TN - 1)); ta[i * 2] = a; ta[i * 2 + 1] = a * 0.12; if (a > 0.01) any = true; } trail.visible = any; tg.attributes.position.needsUpdate = tg.attributes.aA.needsUpdate = true;
      spark.live = 0; for (let i = 0; i < spark.n; i++) { const q = spark.q[i], k = i * 4; if (q.t < 1) { q.t += dt / q.life; q.vy -= 12 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; spark.live++; } if (q.t >= 1) { spark.a[k + 1] = 0; continue; } spark.pos[i * 3] = q.x; spark.pos[i * 3 + 1] = q.y; spark.pos[i * 3 + 2] = q.z; spark.a[k] = q.t; spark.a[k + 1] = mix(q.s, q.s1, q.t); } spark.flush(); void M2; return spin;
    },
    // turn the whole body head over heels about its middle
    tumble(g, face) { if (A.roll <= 0) return false; const p = 1 - A.roll / 0.5, a = 2 * PI * (p * p * (3 - 2 * p)), c = 0.62; g.rotation.set(a, face, 0, 'YXZ'); g.position.y += c - c * cos(a) - 0.12 * sin(p * PI); g.position.x -= sin(face) * c * sin(a); g.position.z -= cos(face) * c * sin(a); return true; },
  };
}
