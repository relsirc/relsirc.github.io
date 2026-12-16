// Entrances. While one plays the fight holds its breath: only the newcomer, the
// raft and the sea move. Shots are functions of time that follow the actor, so
// they stay framed wherever the raft happens to dock.
import * as THREE from 'three';
import { clamp, mix, WATER } from './world.js';
import { QUAY } from './plan.js';
const { sin, cos, max, min } = Math, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, DECK = QUAY.y;
const CAST = {
  general: { name: 'General Bilge', line: 'commands everything that floats past', hold: 2.9 },
  king: { name: 'King Wrack', line: 'lord of the low-tide line', hold: 3.7 },
};

export function makeScenes({ raid, camera, sound, root, calm }) {
  const el = document.querySelector('#cine'), nameEl = el.querySelector('b'), lineEl = el.querySelector('span'), eye = new THREE.Vector3(), aim = new THREE.Vector3(), eye2 = new THREE.Vector3(), aim2 = new THREE.Vector3();
  const C = { on: false, b: null, kind: '', t: 0, land: 0, shot: '', roared: false, wake: 0 };
  const o = { eye, aim, fov: 40, shot: '', named: false, slow: 1, say: null };
  const stop = () => { if (!C.on) return; C.on = false; C.script = null; C.slow = 1; raid.scene(null); root.classList.remove('cine', 'named', 'shout'); C.done?.(); };
  return {
    get on() { return C.on; }, C,
    play(kind, b, done) { Object.assign(C, { on: true, b, kind, t: 0, land: 0, shot: '', roared: false, done }); nameEl.textContent = CAST[kind].name; lineEl.textContent = CAST[kind].line; root.classList.add('cine'); raid.scene(b); },
    // a scripted scene: { name, line, script: { length, shot(t, out, ...) }, args, skip }
    run(s, done) { Object.assign(C, { on: true, b: null, kind: '', t: 0, shot: '', slow: 1, script: s.script, args: s.args, leap: s.skip, jolt: s.jolt, done, said: false, title: [s.name, s.line] }); nameEl.textContent = s.name; lineEl.textContent = s.line; root.classList.remove('named'); root.classList.add('cine'); raid.scene({ still: true }); },
    // drop the scene without playing out its ending
    cut() { C.done = null; stop(); },
    get slow() { return C.on ? C.slow || 1 : 1; },
    skip() { if (C.on && C.script) { if (C.t > 0.5) { C.leap?.(); stop(); } return; } if (C.on && C.t > 0.35) { raid.arrive(C.b); stop(); } },
    update(dt, T) {
      if (!C.on) return; C.t += dt;
      if (C.script) { o.named = false; o.slow = 1; o.say = null; o.under = false; C.script.shot(C.t, o, ...C.args()); /* a shot may speak a line of its own before the scene's title */ const [big, small] = o.say || C.title; if (nameEl.textContent !== big) { nameEl.textContent = big; lineEl.textContent = small; } root.classList.toggle('shout', !!o.say); if (C.said && !o.say) root.classList.remove('named'); C.said = !!o.say; if (o.say) o.named = true; C.slow = calm ? 1 : o.slow; if (o.named) root.classList.add('named'); if (o.shot !== C.shot) { C.shot = o.shot; eye2.copy(eye); aim2.copy(aim); camera.fov = o.fov; } else { eye2.lerp(eye, 1 - Math.exp(-dt * 12)); aim2.lerp(aim, 1 - Math.exp(-dt * 14)); } const j = calm ? 0 : C.jolt() * 0.28; camera.position.set(eye2.x + sin(T * 61) * j, o.under ? eye2.y : max(eye2.y + sin(T * 53 + 1) * j, WATER + 0.5), eye2.z + sin(T * 47 + 2) * j); camera.lookAt(aim2); camera.fov = mix(camera.fov, o.fov, 1 - Math.exp(-dt * 9)); camera.updateProjectionMatrix(); if (C.t > C.script.length) { C.leap?.(); stop(); } return; }
      const b = C.b, king = C.kind === 'king', s = b.scale, H = 1.95 * s, ashore = b.st === 'fight'; let fov = 40, shot;
      if (ashore && !C.land) C.land = C.t; const k = C.land ? C.t - C.land : 0;
      if (b.st === 'raft' && C.t < (king ? 2.3 : 1.9)) { // skimming the water beside the raft
        shot = 'sea'; const u = C.t / 2.3; eye.set(b.x + mix(9, 5.6, u) * (king ? 1.25 : 1), WATER + mix(0.7, 1.5, u), b.z + mix(5.4, 3.6, u)); aim.set(b.x - 0.4, b.y + H * 0.62, b.z); fov = 44;
      } else if (!C.land) { // from the quay, low, as it comes alongside and the leap goes overhead
        shot = 'quay'; eye.set(QUAY.x0 + (king ? 11 : 8.6), DECK + 2.3, b.z - (king ? 3.4 : 2.6)); aim.set(b.x, b.y + H * 0.55, b.z); fov = 46;
      } else { // boots to face, then hold while the roar lands
        shot = 'face'; const u = ss(0.15, king ? 1.9 : 1.2, k), r = mix(king ? 6.4 : 4.6, king ? 4.5 : 3.1, ss(0.2, 2.6, k)), a = b.h + mix(0.55, 0.22, ss(0, 3, k)); eye.set(b.x + sin(a) * r, DECK + mix(0.35, H * 0.6, u), b.z + cos(a) * r); aim.set(b.x + sin(b.h) * 0.2, DECK + mix(0.25, H * 0.8, u), b.z); fov = mix(44, king ? 40 : 38, u);
        if (k > (king ? 1.7 : 1.05)) root.classList.add('named'); if (!C.roared && k > (king ? 1.55 : 0.95)) { C.roared = true; b.roar = 1.5; sound.bellow?.(1, king ? 0.58 : 0.92); sound.horn?.(king ? 0.1 : 0.07); }
      }
      if (shot !== C.shot) { C.shot = shot; eye2.copy(eye); aim2.copy(aim); } else { const e = 1 - Math.exp(-dt * 7); eye2.lerp(eye, e); aim2.lerp(aim, 1 - Math.exp(-dt * 10)); }
      const jolt = calm ? 0 : (C.land ? 0.22 * Math.exp(-k * 4.5) : 0) + (C.roared ? 0.035 * max(0, b.roar || 0) : 0); camera.position.set(eye2.x + sin(T * 61) * jolt, max(eye2.y + sin(T * 53 + 1) * jolt, (eye2.x < QUAY.x0 ? WATER : DECK) + 0.3), eye2.z + sin(T * 47 + 2) * jolt); camera.lookAt(aim2); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (C.land && k > CAST[C.kind].hold) stop(); else if (C.t > 14) { raid.arrive(b); stop(); } // never hold the player hostage
    },
  };
}
