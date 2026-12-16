import * as THREE from 'three';
import { buildWorld, KEEPERS, ROUNDEL, SQUARE, TOWER, WATER, groundY, settle, camBlocked, solids, onBridge, bridgeX, bridgeY, spires, wind, clamp, mix, ss, rng } from './world.js';
import { loadPeople, makePerson, animate, lod, ride } from './people.js';
import { loadDrake, makeDrake } from './mount.js';
import { makeFire } from './fire.js';
import { makeRaid, strike } from './raid.js';
import { makeHero } from './fight.js';
import { makeTiger } from './ghost.js';
import { makeScenes } from './cutscene.js';
import { makeUndertow } from './undertow.js';
import { makeLight, GRADE } from './light.js';
import { makeMirror, HERO } from './armour.js';
import { makeLife } from './life.js';
import { clock } from './textures.js';
import { fetchPack } from './pack.js';
import { PLACES, STREETS, COURTS, QUAY, along } from './plan.js';
import { makeChart } from './chart.js';
import { MOODS, now, blend, snapshot, U, makeSky, makeWater, makeClouds } from './sky.js';

const $ = (s) => document.querySelector(s), root = document.documentElement;
const { sin, cos, PI, hypot, exp, abs, max, min } = Math;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches, APP = window.HeronsgateInitOptions /* set by an app that hosts the export */, MOBILE = !!APP || innerWidth < 760 || (TOUCH && innerWidth < 1100);
const LIGHTS = !MOBILE && !/[?&]plain\b/.test(location.search); // the full lighting pass is for desktop; ?plain compares without it
const tick = () => new Promise((r) => setTimeout(r, 0));
const marks = {}, progress = (v, t) => { marks[t || 'done'] = Math.round(performance.now()); $('#bar i').style.transform = `scaleX(${v})`; if (t) $('#stage').textContent = t; };

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: !LIGHTS, powerPreference: 'high-performance' });
let dpr = min(devicePixelRatio, MOBILE ? 1.25 : 1.5);
renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, 0.002);
const camera = new THREE.PerspectiveCamera(58, 1, 0.12, 1000); camera.layers.enable(1);
const sun = new THREE.DirectionalLight(0xffffff, 3), sky = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(sun, sun.target, sky);
const SH = MOBILE ? 38 : 62; sun.castShadow = true; sun.shadow.mapSize.setScalar(MOBILE ? 1024 : 2560); Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 10, far: 420 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;

/* ---------- statues ---------- */
async function loadSculpts(url, bronzed) {
  const buf = await fetchPack(url), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, out = {};
  const bronze = new THREE.Color(0x9a6f45), dark = new THREE.Color(0x3d3024), green = new THREE.Color(0x86c4b0), pale = new THREE.Color(0xc6e6d6), c = new THREE.Color();
  for (const h of head) {
    const p = new Int16Array(buf, o + h.p, h.n * 3), q = new Int8Array(buf, o + h.q, h.n * 4), pos = new Float32Array(h.n * 3), nor = new Float32Array(h.n * 3), col = new Float32Array(h.n * 3), cv = new Float32Array(h.n);
    for (let i = 0; i < h.n; i++) {
      for (let a = 0; a < 3; a++) { pos[i * 3 + a] = p[i * 3 + a] / 1e4; nor[i * 3 + a] = q[i * 4 + a] / 127; } cv[i] = max(0, q[i * 4 + 3] / 127); if (!bronzed) continue;
      // verdigris gathers where rain lands and runs; hands and faces stay brown
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ny = nor[i * 3 + 1], cav = q[i * 4 + 3] / 127, run = 0.5 + 0.5 * sin(x * 31 + sin(z * 23 + y * 2) * 2.2);
      const g = clamp(0.2 + ny * 0.66 + run * 0.3 - cav * 0.3 + 0.2 * sin(y * 5 + x * 3));
      c.copy(bronze).lerp(green, g).lerp(pale, max(0, ny - 0.55) * 0.9 * run).lerp(dark, cav * 0.72); c.toArray(col, i * 3);
    }
    const g = new THREE.BufferGeometry(); g.userData.cav = cv; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + h.x, h.i), 1)); out[h.name] = g;
  }
  return out;
}

/* ---------- people ---------- */
const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: 2 }), BOOT = mat(0x3a2a20), BAG = mat(0x7a4f2e);
const SKIN = [0xe3b394, 0xc08a66, 0x8a5a41, 0xf0cbb0, 0x6b4532, 0xd39f7c], HAIR = [0x3a2418, 0x1d1613, 0x6e4526, 0xa8763c, 0x8c8780, 0x5a2d1c], IRIS = [0x4b6b58, 0x5a3b22, 0x3f5f7c, 0x6d5a2e];
// [main, second, linen, third, leather, metal, trim]
const DYES = [[0x8a3f3a, 0xd9a94f, 0xe6d9bf, 0x4a3b44, 0x5d3d28, 0xd9a848, 0xf0d9a0], [0x3f6a66, 0xc9b48a, 0xe9dfca, 0x6e4632, 0x4b3323, 0xb98d4a, 0xd98c3a], [0x6a5486, 0x40395a, 0xdfd5cf, 0x2f3a4c, 0x55392a, 0xcfc4b0, 0xd8b565], [0xb0703a, 0x57402f, 0xeadfc4, 0x3d4a3c, 0x6a4529, 0xd9a848, 0x7a2c35], [0x465d7c, 0xb9553f, 0xe8e0d4, 0x3a3836, 0x4a3324, 0xcaa35a, 0xe9dcc0], [0x75834a, 0xd8c8a4, 0xefe6d2, 0x5b4632, 0x63432c, 0xb98d4a, 0x8a3f3a], [0x9c5148, 0x3b4c4c, 0xe2d6c0, 0x54463a, 0x50382a, 0xd9a848, 0xd9c39a]];
const dyeSet = (i, k = i) => { const [a, b, l, t, le, m, tr] = DYES[k % DYES.length]; return [SKIN[(i * 5 + 1) % 6], HAIR[(i * 7 + 2) % 6], a, b, l, t, le, m, tr, IRIS[i % 4]]; };

/* ---------- glow sprites: lamps, flames, sky lanterns ---------- */
function sprites(n, size, color) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aP', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: size }, uH: { value: 1 }, uC: { value: new THREE.Color(color) }, uA: { value: 1 }, uT: U.uT },
    vertexShader: 'attribute vec4 aP;uniform float uS,uH,uT;varying float vA;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float fl=.9+.1*sin(uT*7.+aP.y*40.)*sin(uT*11.3+aP.y*90.);vA=aP.x*fl*smoothstep(260.,60.,-p.z);gl_PointSize=min(uS*aP.z*uH/-p.z,420.);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 uC;uniform float uA;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float k=pow(max(1.-d,0.),2.6)*.55+pow(max(1.-d*3.2,0.),2.)*.9;gl_FragColor=vec4(uC*k*vA*uA,1.);\n#include <colorspace_fragment>\n}' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

/* ---------- sound: all synthesised ---------- */
const Snd = {
  on: true,
  start() {
    if (this.c) { this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = (this.c = new A()), o = (this.o = c.createGain()); o.gain.value = this.on ? 0.8 : 0; o.connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = l * 6; }
    const loop = (f, q, g, r) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(), L = c.createOscillator(), K = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = r; F.type = 'bandpass'; F.frequency.value = f; F.Q.value = q; G.gain.value = g; L.frequency.value = 0.07 * r; K.gain.value = g * 0.5; L.connect(K).connect(G.gain); s.connect(F).connect(G).connect(o); s.start(); L.start(); return G; };
    loop(320, 0.5, 0.11, 0.8); this.water = loop(900, 0.4, 0.1, 1.3);
  },
  bell(f = 392, v = 0.14, len = 4) { const c = this.c; if (!c) return; const t = c.currentTime; for (const [m, a, d] of [[0.5, 0.5, 1.2], [1, 1, 1], [1.19, 0.5, 0.7], [1.5, 0.35, 0.6], [2, 0.4, 0.5], [2.74, 0.2, 0.3], [4.1, 0.1, 0.16]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.006); g.gain.exponentialRampToValueAtTime(1e-4, t + len * d); o.connect(g).connect(this.o); o.start(t); o.stop(t + len * d + 0.05); } },
  step() { const c = this.c; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(), b = (this.nb ||= (() => { const q = c.createBuffer(1, 4000, c.sampleRate), d = q.getChannelData(0); for (let i = 0; i < 4000; i++) d[i] = (Math.random() * 2 - 1) * exp(-i / 500); return q; })()); s.buffer = b; F.type = 'lowpass'; F.frequency.value = 700 + Math.random() * 500; g.gain.value = 0.09; s.connect(F).connect(g).connect(this.o); s.start(t); },
  flutter(n) { const c = this.c; if (!c) return; for (let i = 0; i < 9; i++) { const t = c.currentTime + i * 0.055 + Math.random() * 0.02, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); if (!this.nb) this.step(); s.buffer = this.nb; s.playbackRate.value = 1.4 + Math.random(); F.type = 'bandpass'; F.frequency.value = 900 + Math.random() * 700; g.gain.value = 0.02 * Math.sqrt(n) * (1 - i / 10); s.connect(F).connect(g).connect(this.o); s.start(t); } },
  clink(v = 1) { const c = this.c; if (!c) return; const t = c.currentTime; for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain(), f = 1900 + Math.random() * 3400; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * 0.009); g.gain.linearRampToValueAtTime(0.0065 * v, t + i * 0.009 + 0.002); g.gain.exponentialRampToValueAtTime(1e-5, t + 0.09 + Math.random() * 0.09); o.connect(g).connect(this.o); o.start(t); o.stop(t + 0.25); } },
  // filtered noise, shaped: the one breath behind wings, landings and footfalls
  puff(f0, f1, len, v, q = 0.8) { const c = this.c; if (!c || v < 0.004) return; const b = (this.lb ||= (() => { const x = c.createBuffer(1, c.sampleRate, c.sampleRate), d = x.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return x; })()), t = c.currentTime, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; F.type = 'bandpass'; F.Q.value = q; F.frequency.setValueAtTime(f0, t); F.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.3); g.gain.exponentialRampToValueAtTime(1e-4, t + len); s.connect(F).connect(g).connect(this.o); s.start(t, Math.random() * 0.5); s.stop(t + len); },
  // fire: a low roar with crackle over it, held for as long as she breathes
  roar(v) { const c = this.c; if (!c) return; if (!this.fg) { if (v < 0.01) return; this.puff(90, 60, 0.01, 0.005); const mk = (type, f, q, g) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); s.buffer = this.lb; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; G.gain.value = g; s.connect(F).connect(G); s.start(); return G; }; this.fg = c.createGain(); this.fg.gain.value = 0; const a = mk('lowpass', 240, 0.6, 0.85), b = mk('bandpass', 900, 0.5, 0.2), L = c.createOscillator(), K = c.createGain(); L.type = 'triangle'; L.frequency.value = 11; K.gain.value = 0.12; L.connect(K).connect(a.gain); L.start(); a.connect(this.fg); b.connect(this.fg); this.fg.connect(this.o); } this.fg.gain.setTargetAtTime(v * 0.5, c.currentTime, v > 0.5 ? 0.06 : 0.16); },
  // what lives under the quay, and what falls on it
  deep(v) { this.puff(45, 28, 3.4, 1.6 * v, 0.7); this.puff(140, 60, 2.8, 0.4 * v, 0.5); },
  leviathan(v = 1, dying = 0) { const c = this.c; if (!c) return; const t = c.currentTime, L = dying ? 3.4 : 2.5; for (const [m, a] of [[1, 1], [1.49, 0.6], [2.02, 0.5], [3.1, 0.25]]) { const o = c.createOscillator(), w = c.createOscillator(), wg = c.createGain(), F = c.createBiquadFilter(), g = c.createGain(), f = 46 * m; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * (dying ? 2.6 : 1.1), t); o.frequency.linearRampToValueAtTime(f * (dying ? 3.4 : 2.1), t + 0.5); o.frequency.exponentialRampToValueAtTime(f * (dying ? 0.5 : 0.8), t + L); w.frequency.value = dying ? 13 : 21; wg.gain.value = f * 0.3; w.connect(wg).connect(o.frequency); F.type = 'lowpass'; F.frequency.setValueAtTime(300, t); F.frequency.linearRampToValueAtTime(1900, t + 0.55); F.frequency.exponentialRampToValueAtTime(170, t + L); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2 * v * a, t + 0.3); g.gain.exponentialRampToValueAtTime(1e-4, t + L); o.connect(F).connect(g).connect(this.o); o.start(t); w.start(t); o.stop(t + L); w.stop(t + L); } this.puff(700, 160, L, 0.55 * v, 0.4); },
  falling(len) { const c = this.c; if (!c) return; this.puff(60, 420, len + 0.9, 1.5, 0.35); const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(120, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + len * 0.9); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(this.o); o.start(t); o.stop(t + len); },
  impact(v) { this.puff(80, 26, 4.2, 3 * v, 0.6); this.puff(900, 50, 3.6, 2 * v, 0.3); this.puff(5000, 300, 1.2, 0.7 * v, 0.4); },
  // the knight's weapon, the tiger, and bigger throats than the goblins'
  smack(v = 1) { this.puff(190, 60, 0.13, 0.75 * v, 1.1); this.puff(1400, 500, 0.06, 0.2 * v, 0.7); },
  swing(v = 1) { this.puff(500, 1900, 0.2, 0.17 * v, 1.2); }, pad(v) { this.puff(170, 70, 0.09, 0.2 * v, 1.2); }, drip(v) { this.puff(900, 2100, 0.09, 0.07 * v, 4); },
  chime(v) { this.bell(784, 0.05 * v, 1.4); this.bell(1175, 0.03 * v, 1.1); },
  bellow(v = 1, k = 1) { const c = this.c; if (!c || v < 0.03) return; const t = c.currentTime, L = 1.1 / Math.sqrt(k); for (const [m, a] of [[1, 1], [1.5, 0.5], [2.03, 0.4]]) { const o = c.createOscillator(), w = c.createOscillator(), wg = c.createGain(), F = c.createBiquadFilter(), g = c.createGain(), f = 92 * k * m; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.18); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + L); w.frequency.value = 27; wg.gain.value = f * 0.22; w.connect(wg).connect(o.frequency); F.type = 'lowpass'; F.frequency.setValueAtTime(350, t); F.frequency.linearRampToValueAtTime(1300 * k, t + 0.2); F.frequency.exponentialRampToValueAtTime(260, t + L); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * v * a, t + 0.08); g.gain.exponentialRampToValueAtTime(1e-4, t + L); o.connect(F).connect(g).connect(this.o); o.start(t); w.start(t); o.stop(t + L); w.stop(t + L); } this.puff(300, 120, 0.8, 0.22 * v, 0.6); },
  growl(v) { this.bellow(v * 0.75, 0.82); }, purr(v) { this.puff(120, 90, 1.1, 0.4 * v, 2.5); },
  // the raid: blades, goblin squeals, bowstrings, a war horn, and the sea
  clash(v = 1, f = 1) { const c = this.c; if (!c || v < 0.02) return; const t = c.currentTime; for (let i = 0; i < 4; i++) { const o = c.createOscillator(), g = c.createGain(), q = (1150 + Math.random() * 2600) * f; o.type = i % 2 ? 'square' : 'triangle'; o.frequency.setValueAtTime(q, t); o.frequency.exponentialRampToValueAtTime(q * 0.93, t + 0.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(1e-5, t + 0.14 + Math.random() * 0.3); o.connect(g).connect(this.o); o.start(t); o.stop(t + 0.5); } this.puff(2600, 900, 0.07, 0.1 * v); },
  yelp(v = 1, k = 1) { const c = this.c; if (!c || v < 0.03) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), F = c.createBiquadFilter(), f = (330 + Math.random() * 240) * k; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.26); F.type = 'bandpass'; F.frequency.value = 1100 + Math.random() * 500; F.Q.value = 2.4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.085 * v, t + 0.02); g.gain.exponentialRampToValueAtTime(1e-4, t + 0.28); o.connect(F).connect(g).connect(this.o); o.start(t); o.stop(t + 0.3); },
  twang(v) { this.puff(1500, 420, 0.12, 0.16 * v, 3); }, plop(v) { this.puff(700, 140, 0.4, 0.35 * v); },
  horn(v = 0.12) { const c = this.c; if (!c) return; const t = c.currentTime; for (const [d, f, l] of [[0, 147, 0.8], [0.85, 220, 1.7]]) for (const [m, a] of [[1, 1], [2, 0.5], [3, 0.28], [4, 0.12]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * m * 0.97, t + d); o.frequency.linearRampToValueAtTime(f * m, t + d + 0.14); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(v * a, t + d + 0.12); g.gain.setValueAtTime(v * a * 0.85, t + d + l - 0.25); g.gain.linearRampToValueAtTime(0, t + d + l); o.connect(g).connect(this.o); o.start(t + d); o.stop(t + d + l + 0.02); } },
  surge() { this.puff(38, 150, 6.2, 1.5, 0.5); this.puff(300, 1100, 5.9, 0.42, 0.4); }, crash(v) { this.puff(1500, 90, 3.4, 1.3 * v, 0.35); this.puff(85, 34, 1.8, 2.2 * v, 0.8); this.puff(3800, 900, 4.5, 0.18 * v, 0.4); },
  whoosh(v) { this.puff(420, 130, 0.42, 0.3 * v, 0.7); },
  thump(v = 1) { this.puff(130, 45, 0.34, 0.8 * v, 1.2); this.puff(1800, 500, 0.3, 0.05 * v); },
  paw(v) { this.puff(220, 80, 0.12, 0.28 * v, 1.1); },
  // a heron's croak, an octave and a half down
  cry(v = 1) { const c = this.c; if (!c) return; const t = c.currentTime; for (const [d, f, l] of [[0, 168, 0.42], [0.5, 138, 0.6]]) { const o = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(), g = c.createGain(), F = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.5, t + d); o.frequency.exponentialRampToValueAtTime(f, t + d + l); am.frequency.value = 34; ag.gain.value = f * 0.28; am.connect(ag).connect(o.frequency); F.type = 'bandpass'; F.frequency.setValueAtTime(1250, t + d); F.frequency.exponentialRampToValueAtTime(620, t + d + l); F.Q.value = 1.6; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.17 * v, t + d + 0.04); g.gain.exponentialRampToValueAtTime(1e-4, t + d + l); o.connect(F).connect(g).connect(this.o); o.start(t + d); am.start(t + d); o.stop(t + d + l); am.stop(t + d + l); } },
  toggle() { this.on = !this.on; if (this.o) this.o.gain.setTargetAtTime(this.on ? 0.8 : 0, this.c.currentTime, 0.1); return this.on; },
};

/* ---------- boot ---------- */
async function boot() {
  progress(0.08, 'Casting the bronzes'); await Promise.race([document.fonts?.load('40px Marcellus'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  const [geo, kit, crit] = await Promise.all([loadSculpts('statues.pack?v=1', true), Promise.all([loadPeople('people.pack?v=1', ...(MOBILE ? [] : ['people-near.pack?v=1'])), loadPeople('knight.pack?v=1')]).then(([a, b]) => ({ ...a, ...b })), loadSculpts('critters.pack?v=1')]); progress(0.42, 'Laying the causeway'); await tick(); await tick();
  const W = buildWorld(scene, { mobile: MOBILE }); progress(0.82, 'Filling the estuary'); await tick();
  const dome = makeSky(), water = makeWater(MOBILE); dome.userData.noScan = water.userData.noScan = true; scene.add(dome, water); const clouds = makeClouds(renderer, MOBILE);

  const bronze = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 });
  const put = (g, x, y, z, ry, s) => { const m = new THREE.Mesh(g, bronze); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  // each Keeper looks across the bridge and a little toward whoever is arriving
  for (const k of KEEPERS) put(geo[k.id], k.x, k.y + 3.5, k.zz, -k.s * 0.94, 2.35);
  const yr = bridgeY(ROUNDEL.z), lampman = put(geo.lamplighter, 0, yr + 3.5, ROUNDEL.z, 0.12, 3.3);
  put(geo.heron, 0, 3.2, SQUARE.z, 0.5, 2.1);
  const birds = new THREE.InstancedMesh(geo.heron, W.mats.gold, spires.length); { const M = new THREE.Matrix4(); spires.forEach(([x, y, z], i) => { const s = i === spires.length - 1 ? 1.5 : 0.95; M.compose(new THREE.Vector3(x, y - 0.1, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.7), new THREE.Vector3(s, s, s)); birds.setMatrixAt(i, M); birds.setColorAt(i, new THREE.Color(0xffffff)); }); } birds.material = new THREE.MeshStandardMaterial({ color: 0xe9b04d, roughness: 0.35, metalness: 0.35 }); birds.frustumCulled = false; scene.add(birds);
  // the Lamplighter's lantern hangs from the hook at (0.68, 2.36, 0.38) in figure space
  const hook = new THREE.Vector3(0.68, 2.24, 0.38).multiplyScalar(3.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12).add(lampman.position), cage = new THREE.Group(); cage.position.copy(hook); scene.add(cage);
  { const b = new THREE.MeshStandardMaterial({ color: 0x4c5f55, roughness: 0.5, metalness: 0.3 }), add = (g, y, m = b) => { const q = new THREE.Mesh(g, m); q.position.y = y; q.castShadow = m === b; cage.add(q); return q; }; add(new THREE.ConeGeometry(0.42, 0.34, 6), 0.28); add(new THREE.CylinderGeometry(0.32, 0.22, 0.12, 6), -0.5); for (let i = 0; i < 6; i++) { const q = add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), -0.17); q.position.x = sin((i * PI) / 3) * 0.28; q.position.z = cos((i * PI) / 3) * 0.28; } add(new THREE.CylinderGeometry(0.22, 0.17, 0.5, 6), -0.17, W.mats.glow); }

  // fountain splash; the streams and pool live in life.js
  const JN = MOBILE ? 60 : 150, jets = sprites(JN, 0.13, 0x9fc4c8), jr = rng(8), J = Array.from({ length: JN }, (_, i) => ({ a: ((i % 12) / 12) * 2 * PI, t: jr(), v: 0.4 + jr() * 0.9, s: jr() * 6.3, r: jr() * 0.35 })); for (let i = 0; i < JN; i++) jets.geometry.attributes.aP.setXYZW(i, 0.35, jr(), 1, 0); scene.add(jets);

  // boats on the estuary
  const boats = []; { const hull = new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, PI / 2, PI / 2).scale(1.1, 1.1, 3.4), sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 1.3, 0, 7, 0.2, 0.5, 1, -2.7, 0, 0.9, 1.5, 0.2, 1, 3.1, 0, 5.6, 0.3], 3)); sail.computeVertexNormals();
    for (const [x, z, c, v] of [[62, -74, 0xd9983c, 1], [-62, -82, 0xb9553f, -1], [104, -112, 0xf1e6cf, -1], [-112, -120, 0x5b978c, 1]]) { const g = new THREE.Group(); const h = new THREE.Mesh(hull, mat(0x6c4630)), s = new THREE.Mesh(sail, mat(c)), m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 7.6, 6).translate(0, 3.6, 0.3), BOOT), d = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-PI / 2).scale(1.08, 1, 3.3), BAG); d.position.y = 0.02; g.add(h, s, m, d); g.traverse((q) => (q.castShadow = true)); g.scale.setScalar(1.25); g.userData.noScan = true; scene.add(g); boats.push({ g, x, z, v }); } }
  // gulls
  const GN = 26, gullG = (() => { const b = new THREE.SphereGeometry(1, 8, 6).toNonIndexed(), p = b.attributes.position, v = []; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); v.push(p.getX(i) * 0.085 * (z > 0 ? 1 : 1 + z * 0.55), p.getY(i) * 0.085, z * 0.34); } const W = (s) => { const q = [[0, 0.03, 0.13], [0, 0.03, -0.13], [0.48, 0.07, 0.13], [0.48, 0.07, -0.1], [1.02, 0.04, -0.08], [0.92, 0.04, -0.18]].map((e) => [e[0] * s, e[1], e[2]]); for (const t of s > 0 ? [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5] : [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]) v.push(...q[t]); }; W(1); W(-1); v.push(-0.07, 0, -0.42, 0.07, 0, -0.42, 0, 0.02, -0.2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })(); const gm = mat(0xf4f1ea); gm.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += abs(position.x)*sin(uT*7.+instanceMatrix[3].y*3.)*.45*smoothstep(-.6,.6,sin(uT*.6+instanceMatrix[3].y));'); };
  const gulls = new THREE.InstancedMesh(gullG, gm, GN); gulls.frustumCulled = false; gulls.userData.noScan = true; scene.add(gulls); const gr = rng(21), G = Array.from({ length: GN }, (_, i) => ({ cx: i < 15 ? (gr() - 0.5) * 60 : (gr() - 0.5) * 50, cz: i < 15 ? -40 - gr() * 110 : -290, r: 10 + gr() * 26, y: i < 15 ? 6 + gr() * 20 : 50 + gr() * 26, v: (0.16 + gr() * 0.14) * (gr() < 0.5 ? -1 : 1), p: gr() * 7 }));

  // bees round the hives on Mill hill
  const BN = MOBILE ? 60 : 160, bg = new THREE.BufferGeometry(), bp = new Float32Array(BN * 3); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); const beeM = new THREE.PointsMaterial({ color: 0x4a2f12, size: 0.034, sizeAttenuation: true, transparent: true, depthWrite: false }), swarm = new THREE.Points(bg, beeM); beeM.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(.5, .3, length(gl_PointCoord - .5));'); }; /* round, not square */ swarm.frustumCulled = false; scene.add(swarm);
  const bees = (t) => { const h = W.town.moving.hives; swarm.visible = now.lamp < 0.6 && hypot(P.x - COURTS.mill.x, P.z - COURTS.mill.z) < 40; if (!swarm.visible) return; for (let i = 0; i < BN; i++) { const q = h[i % h.length], a = t * (1.1 + (i % 7) * 0.23) + i * 2.4, w = 0.5 + (i % 5) * 0.28 + 0.5 * sin(t * 0.7 + i); bp[i * 3] = q.x + sin(a) * w + sin(t * 9 + i) * 0.05; bp[i * 3 + 1] = q.y + 0.25 * sin(a * 1.7 + i) + 0.2 * w; bp[i * 3 + 2] = q.z + cos(a * 1.2) * w; } bg.attributes.position.needsUpdate = true; };

  // lamps, braziers, beacon
  const lg = sprites(W.lamps.length + 1, 4.6, 0xffb35c); [...W.lamps, cage.position.clone().add(new THREE.Vector3(0, -0.17, 0))].forEach((p, i) => { lg.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z); lg.geometry.attributes.aP.setXYZW(i, 1, i * 0.37 % 1, i === W.lamps.length ? 2 : 1, 0); }); scene.add(lg);
  const FN = 16, fl = sprites(W.fires.length * FN, 0.95, 0xff8a35); scene.add(fl); const lit = new Set(), heat = {};
  const pts = Array.from({ length: MOBILE ? 2 : 4 }, () => { const l = new THREE.PointLight(0xffa552, 0, 24, 1.6); l.userData.k = 0; scene.add(l); return l; });
  const beam = new THREE.Group(); { const g = new THREE.CylinderGeometry(1.2, 17, 190, 24, 1, true).translate(0, -95, 0).rotateX(-PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: 'varying float vL;varying vec3 vN,vV;void main(){vL=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uA;varying float vL;varying vec3 vN,vV;void main(){float e=pow(max(abs(dot(normalize(vN),normalize(vV))),1e-4),1.6);gl_FragColor=vec4(vec3(1.,.8,.5)*e*pow(clamp(vL,0.,1.),1.7)*uA*.34,1.);}' }); for (const a of [0, PI]) { const q = new THREE.Mesh(g, m); q.rotation.y = a; q.frustumCulled = false; beam.add(q); } beam.position.set(0, 60.8, TOWER.z); beam.userData.m = m; beam.visible = false; scene.add(beam); }
  const SN = MOBILE ? 110 : 260, sl = sprites(SN, 2.2, 0xffa64a), sr = rng(31), SL = Array.from({ length: SN }, () => ({ x: (sr() - 0.5) * 150, z: -20 - sr() * 410, y: sr() * 80, v: 0.7 + sr() * 0.9, p: sr() * 7 })); SL.forEach((q, i) => sl.geometry.attributes.aP.setXYZW(i, 1, sr(), 0.7 + sr() * 0.7, 0)); sl.visible = false; scene.add(sl);

  // people of the city
  let add2; const folk = []; { const r = rng(12), kinds = ['market', 'boatman', 'scholar', 'boatman', 'market', 'scholar', 'market'];
    const add = (i, o) => { const g = makePerson(kit[kinds[i % 7]], dyeSet(i, (i * 3 + (i / 7 | 0)) % 7), { near: !MOBILE, shadow: !MOBILE }); g.scale.setScalar(0.94 + r() * 0.11); scene.add(g); folk.push({ g, v: 0, a: 0, ring: 0, ...o }); };
    for (let i = 0; i < (MOBILE ? 8 : 15); i++) add(i, { z: i < 11 ? -r() * 205 : 0, d: i % 2 ? 1 : -1, off: (i % 2 ? 1 : -1) * (1.6 + r() * 2.4), v: 1.1 + r() * 0.45, ring: i < 11 ? 0 : 9.5 + r() * 7, a: r() * 7 });
    add2 = (x, z, h) => add(50, { at: [x, z, h], talk: 0, calm: true });
    // pairs in conversation, and a keeper behind each stall
    STREETS.forEach((st, n) => { if (st.len < 30) return; for (let k = 0; k < (MOBILE ? 1 : 2); k++) if (!MOBILE || n % 2) add(60 + n * 3 + k, { st, s: r() * st.len, d: k ? 1 : -1, off: (k ? 1 : -1) * (0.8 + r() * (st.w - 1.8)), v: 1 + r() * 0.4 }); });
    const still = (i, x, z, h, talk) => { add(i, { at: [x, z, h], talk }); solids.push({ x, z, r: 0.35 }); };
    [[-13, -212, 0.6], [14.5, -236, 2.2], [-6, -246.5, 1.2], [9.5, -88, 0.4], [-4.5, 9, 1.9]].slice(0, MOBILE ? 2 : 5).forEach(([x, z, a], n) => { still(20 + n * 2, x + sin(a) * 0.62, z + cos(a) * 0.62, a + PI, n * 3.1); still(21 + n * 2, x - sin(a) * 0.62, z - cos(a) * 0.62, a, n * 3.1 + PI); });
    for (const [x, z, a] of [[-66.5, -302, 0.7], [-34, -351, 2], [11.5, -410, 1.2], [53.5, -347, 2.6], [56, -283, 0.3], [-106, -299, 1.4]].slice(0, MOBILE ? 3 : 6)) { const n = folk.length; still(n, x + sin(a) * 0.62, z + cos(a) * 0.62, a + PI, n * 1.3); still(n + 3, x - sin(a) * 0.62, z - cos(a) * 0.62, a, n * 1.3 + PI); }
    for (const [i, x, z, h] of [[1, -113.9, -285.6, 1.2], [3, -120, -290, -1.6], [2, 10.2, -398, -2.2], [0, 73, -284.5, 2.2], [3, 42.5, -348.5, 2.4]]) add(90 + i + folk.length, { at: [x, z, h], talk: i, calm: true });
    [0.75, -0.8, 2.3, -2.25].slice(0, MOBILE ? 2 : 4).forEach((a, n) => { const q = 19.6; add(40 + n, { at: [sin(a) * q, SQUARE.z + cos(a) * q, a + PI], talk: n * 1.7, shop: true }); }); }
  // an angler in one of the bridge's refuges, line in the water
  { const [x, z] = onBridge(-54, 8.9), [tx, tz] = onBridge(-54, 14.5), y = bridgeY(-54), h = Math.atan2(tx - x, tz - z); add2(x, z, h); const rod = new THREE.Group(), tip = new THREE.Vector3(0.1, 2.9, 3.1), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.024, 3.5, 6).translate(0, 1.75, 0), BOOT); stick.position.set(-0.16, 1.02, 0.42); stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(stick.position).normalize()); const end = stick.position.clone().add(tip.clone().sub(stick.position).normalize().multiplyScalar(3.5)), line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([end, new THREE.Vector3(end.x + 0.3, WATER - y, end.z + 1.1)]), new THREE.LineBasicMaterial({ color: 0xd8d2c4, transparent: true, opacity: 0.5 })); rod.add(stick, line); rod.position.set(x, y, z); rod.rotation.y = h; scene.add(rod); }
  const life = makeLife(scene, crit, { chimneys: W.chimneys, pegs: W.pegs, mobile: MOBILE, sound: Snd, eye: [
    ['catSit', 'black', ...(([x, z]) => [x, bridgeY(-30) + 1.14, z])(onBridge(-30, -5.6)), 1.2], ['catLoaf', 'grey', ...(([x, z]) => [x, bridgeY(-112) + 1.14, z])(onBridge(-112, 5.6)), -1.5],
    ['catLoaf', 'cream', sin(-0.46) * 24 + 0.1, 1.08, SQUARE.z + cos(-0.46) * 24, 2.6], ['catSit', 'grey', 8, 2, -254.6, 0.2], ['catSit', 'cream', -56.6, 0, -224.7, 2.6], ['catLoaf', 'black', 45.2, 1.62, -224.9, 2.2]] });
  const mirror = makeMirror(renderer, scene, MOBILE), me = makePerson(kit.knight, HERO, { near: false, mirror, heavy: true }); me.scale.setScalar(1.09); scene.add(me);
  const light3 = LIGHTS ? makeLight(renderer, scene, camera) : null, draw = () => (light3 && !plain ? light3.render() : renderer.render(scene, camera)); let plain = false, gradeFrom = GRADE.dawn; light3?.grade(GRADE.dawn, GRADE.dawn, 1);

  /* ---------- state ---------- */
  const P = new THREE.Vector3(0, 0, 14), vel = new THREE.Vector3(); let yaw = 0, pitch = -0.06, face = PI, zoom = 6.2, dist = 6.2, hop = 0, vy = 0, playing = false, near = null, mood = 'dawn', from = null, mt = 1, finale = 0, stepAt = 0, tour = 0, slow = false;
  const keys = new Set(), joy = { x: 0, y: 0, id: null }, look = { id: null };
  const setMood = (m, quick) => { if (!MOODS[m]) return; gradeFrom = GRADE[mood]; mood = m; from = snapshot(); mt = quick || RM ? 1 : 0; if (mt === 1) { blend(from, MOODS[m], 1); clouds.now(MOODS[m].dir); light3?.grade(gradeFrom, GRADE[m], 1); } else clouds.to(MOODS[m].dir); mirror.refresh(); $('#time b').textContent = MOODS[m].label; };
  const toast = (t, s) => { const e = $('#toast'); e.innerHTML = ''; const b = document.createElement('b'), p = document.createElement('span'); b.textContent = t; p.textContent = s || ''; e.append(b, p); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 5200); };
  // seven bells, rung big to small and back
  const ring = () => { const b = W.town.moving.bells; if (T < (ring.t || 0)) return; ring.t = T + 2.2; b.forEach((q, i) => setTimeout(() => { q.v += 4.6; Snd.bell([196, 220, 247, 294, 330, 392, 440][i], 0.11, 4); }, i * 210)); };
  const light = () => {
    if (!near && frame.c?.id === 'bell') return ring();
    if (near) ignite(near);
  };
  // by hand or by dragon
  const ignite = (near) => {
    if (lit.has(near.id)) return; lit.add(near.id); $(`#tally [data-k="${near.id}"]`).classList.add('on'); $('#tally').setAttribute('aria-label', `${lit.size} of 7 braziers lit`);
    Snd.bell([262, 294, 330, 392, 440, 523, 587][lit.size - 1], 0.13, 4.5); card(near);
    if (lit.size === 7) { finale = 0.001; setTimeout(() => { setMood('night'); toast('The great lantern wakes', 'All seven Keepers are lit. Each of them left something in the city: open the map and go and find it.'); [0, 0.5, 1].forEach((d, i) => setTimeout(() => Snd.bell([196, 262, 392][i], 0.16, 7), d * 1000)); }, 900); }
    else toast(`${lit.size} of 7 lit`, lit.size === 1 ? 'Seven Keepers stand on this bridge. Light them all.' : '');
  };
  const card = (k) => { const e = $('#card'); if (!k) { e.classList.remove('on'); return; } $('#card h2').textContent = k.name; $('#card em').textContent = k.title; $('#card p').textContent = k.text; const b = $('#light'), keeper = KEEPERS.includes(k); b.hidden = keeper ? lit.has(k.id) : !k.act; $('#light span').textContent = keeper ? 'Light the brazier' : k.act || ''; $('#done').hidden = !keeper || !lit.has(k.id); e.classList.add('on'); };

  /* ---------- input ---------- */
  const cv = $('#view'), K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  const cycle = () => { const o = Object.keys(MOODS); setMood(o[(o.indexOf(mood) + 1) % o.length]); }, view = () => { zoom = zoom < 1 ? 6.2 : 0; }, mute = () => { $('#sound').setAttribute('aria-pressed', Snd.toggle()); };
  const enter = () => { if (playing) return; playing = true; Snd.start(); root.classList.add('playing'); $('#intro').inert = true; $('#hud').inert = false; cv.focus(); grab(); setTimeout(() => Snd.bell(196, 0.1, 6), 500); };
  addEventListener('keydown', (e) => {
    if (!playing || e.metaKey || e.ctrlKey || e.altKey) return; if (DEMO && !e.repeat && /^Digit[5-9]$/.test(e.code)) { e.preventDefault(); return demo(JUMPS[+e.code[5] - 5][0]); } if (cine.on) { if (!e.repeat && /^(Space|Enter|Escape)$/.test(e.code)) { e.preventDefault(); cine.skip(); } return; } if (mapOpen) { if (e.code === 'Escape' || e.code === 'KeyC') { e.preventDefault(); openMap(false); } return; } const onBtn = e.target.closest?.('button,a');
    if (K[e.code]) { keys.add(K[e.code]); e.preventDefault(); } else if (e.code === 'Space' && !onBtn) { e.preventDefault(); if (riding()) { if (!e.repeat) climb(); } else if (!hop && !hero?.busy) vy = 5; } else if (e.code === 'KeyQ') keys.add('down'); else if (e.code === 'KeyZ') keys.add('prowl'); else if (e.code === 'KeyR') { keys.add('fire'); if (!e.repeat) breathe(); } else if (e.repeat) return; else if (e.code === 'KeyF') mount(); else if (e.code === 'KeyG') callWave(); else if (e.code === 'KeyH') callStar(); else if (e.code === 'KeyJ') hit(false); else if (e.code === 'KeyK') hit(true); else if (e.code === 'KeyX') dodge(); else if (e.code === 'Digit1') choose('drake'); else if (e.code === 'Digit2') choose('tiger'); else if (e.code === 'KeyE') light(); else if (e.code === 'KeyC') openMap(!mapOpen); else if (e.code === 'KeyT') cycle(); else if (e.code === 'KeyV') view(); else if (e.code === 'KeyM') mute();
  });
  addEventListener('keyup', (e) => keys.delete(e.code === 'Space' ? 'up' : e.code === 'KeyQ' ? 'down' : e.code === 'KeyR' ? 'fire' : e.code === 'KeyZ' ? 'prowl' : K[e.code])); addEventListener('blur', () => keys.clear());
  /* ---------- the drake ---------- */
  let drake = null, fire = null, wanted = false, roared = 0, shooAt = 0; const mouth = new THREE.Vector3(), aim = new THREE.Vector3(), rush = new THREE.Vector3(), breathe = () => { if (!drake?.riding) toast('Only a dragon can do that', TOUCH ? 'Call Skerry with the Dragon button, then ride.' : 'Press F to call Skerry, then F again to ride.'); else once('fire', 'Skerry breathes fire', 'She aims where you look. Her breath lights the Keepers’ braziers.'); };
  const told = new Set(), once = (k, t, s) => { if (told.has(k)) return; told.add(k); toast(t, s); }, drakeBtn = $('#drake');
  let tiger = null, hero = null, pick = 'drake'; const steed = () => (pick === 'tiger' ? tiger : drake), swapBtn = $('#swap');
  const choose = (w) => { if (riding()) return toast('Get down first', 'Then choose who to call.'); if (w === pick) return mount(); if (w === 'tiger' && !tiger) return toast('Wick is not awake yet', 'A moment.'); steed()?.send?.(); pick = w; swapBtn.textContent = pick === 'tiger' ? 'Switch to dragon' : 'Switch to tiger'; label(); mount(); };
  swapBtn.onclick = () => { choose(pick === 'tiger' ? 'drake' : 'tiger'); cv.focus(); };
  const label = () => { const cat = pick === 'tiger', s = steed()?.st, name = cat ? 'Tiger' : 'Dragon', t = !s || s.mode === 'away' ? name : s.riding ? (cat || s.mode === 'ground' ? 'Get off' : s.mode === 'pilot' ? 'Fly on' : 'Land') : s.mode === 'pilot' ? (s.leaving ? name : 'Coming') : hypot(P.x - s.p.x, P.z - s.p.z) < (cat ? 4.2 : 5) ? 'Ride' : name; if (label.t !== t) { label.t = t; drakeBtn.firstChild.textContent = t; root.classList.toggle('riding', !!s?.riding && !cat); root.classList.toggle('tiger', !!s?.riding && cat); $('#up').textContent = s?.riding ? (cat ? 'Leap' : 'Up') : 'Jump'; $('#dodge').textContent = s?.riding && cat ? 'Dash' : 'Roll'; } };
  const dismount = () => { const m = steed(), [x, z] = m.off(); P.x = x; P.z = z; settle(P); face = m.st.h; me.rotation.set(0, face, 0); me.userData.yaw0 = face; vel.set(0, 0, 0); hop = vy = 0; for (const k of ['up', 'down', 'fire', 'prowl']) keys.delete(k); Snd.clink(1.6); };
  const climb = () => { if (pick === 'tiger') { keys.add('up'); const r = tiger.up(); if (r) once('leap', 'Wick leaps', TOUCH ? 'Tap Leap again in the air, or against a wall to spring up it. Roofs and water will hold him.' : 'Space again in the air for a second leap, or against a wall to spring up it. Roofs and water will hold him.'); return; } const r = drake.up(); if (r === 'roof') return toast('No room to open the wings', 'Ride out from under the roof first.'); keys.add('up'); if (r) once('fly', 'In the air', TOUCH ? 'Left thumb flies and turns. Hold Up or Down. Land sets you down.' : 'W flies, A and D turn, Space climbs, Q drops, F lands.'); };
  const mount = () => {
    if (hop || hero?.busy) return; if (pick === 'tiger') { const r = tiger.act(P); if (r === 'call') once('wick', 'Wick, the Lamplighter’s tiger', 'Nobody lit the lamps alone. Walk up and ride.'); else if (r === 'on') { vel.set(0, 0, 0); Snd.clink(1.2); if (zoom >= 0.6) zoom = max(zoom, 6.6); once('cat', 'Hold on', TOUCH ? 'Left thumb runs. Leap, Dash and Strike are on the right.' : 'Shift gallops, Space leaps, X dashes, Z prowls. You can fight from his back.'); } else if (r === 'off') dismount(); else if (r === 'perch') toast('Not up here', 'Bring Wick back down to the street to get off.'); else toast('No room for him here', 'Find a wider spot.'); return label(); }
    if (!drake) { wanted = true; return toast('Skerry is waking', 'A moment, then she comes.'); } const r = drake.act(P, yaw);
    if (r === 'call') { Snd.puff(2300, 3100, 0.3, 0.12, 9); once('call', 'Skerry, the tide drake', 'She comes when whistled for. Stand clear and let her land.'); } else if (r === 'noroom') toast(drake.riding ? 'Nowhere to land' : 'Too tight for wings here', 'Find a court, the square, or the bridge.');
    else if (r === 'on') { vel.set(0, 0, 0); Snd.clink(1.6); if (zoom >= 0.6) zoom = max(zoom, 7.5); once('on', 'Up you go', TOUCH ? 'Left thumb rides. Up takes off. Hold Fire to breathe.' : 'Ride with W, A, S, D. Space takes off. Hold R for fire. F gets you down.'); } else if (r === 'off') dismount(); label();
  };
  drakeBtn.onclick = () => { mount(); cv.focus(); };

  /* ---------- arms ---------- */
  const hit = (heavy) => { if (!hero || (riding() && pick !== 'tiger')) return; hero.attack(heavy); }, dodge = () => { if (!hero) return; if (riding()) { if (pick === 'tiger' ? tiger.dash() : drake.dash()) hero.H.inv = max(hero.H.inv, 0.5); return; } const x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + joy.x, z = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - joy.y; if (!hop) hero.dodge(x * cos(yaw) - z * sin(yaw), -x * sin(yaw) - z * cos(yaw), face); };
  const pips = $('#guard i'), bossEl = $('#boss'), fightUI = () => { const hot = !!raid?.hot && raid.inReach(P), b = hot ? raid.boss || deep?.foe || null : null, g = hero.H.grit / hero.H.full; if (fightUI.hot !== hot) root.classList.toggle('fighting', (fightUI.hot = hot)); if (abs((fightUI.g ?? 9) - g) > 0.004) pips.style.transform = `scaleX(${(fightUI.g = g)})`; if (fightUI.b !== b) { fightUI.b = b; root.classList.toggle('bossed', !!b); if (b) bossEl.firstElementChild.textContent = b.name; } if (b) bossEl.querySelector('i').style.transform = `scaleX(${b.hp / b.full})`; };
  /* ---------- the raid on the Slips, and the sea ---------- */
  let raid = null, cast = 0, cine = { on: false, update() {}, skip() {} };
  const entrance = (kind, b) => { if (!playing || mapOpen || !raid.inReach(P) || RM && cine.off) return false; keys.clear(); held = 0; joy.x = joy.y = 0; vel.set(0, 0, 0); card(null); root.classList.remove('hurt'); frame.c = null; $('#toast').classList.remove('on'); Snd.roar(0); cine.play(kind, b, () => { camera.fov = camera.userData.fov; camera.updateProjectionMatrix(); frame.snap = true; yaw = Math.atan2(P.x - b.x, P.z - b.z); pitch = -0.1; }); return true; }; const waveBtn = $('#wave');
  const hail = (k) => { if (k === 'deepDone') { [0, 0.35, 0.7, 1.1].forEach((d, i) => setTimeout(() => Snd.bell([262, 330, 392, 523][i], 0.12, 4), d * 1000)); return toast('The Slips are safe', 'The star is spent. It will not be needed twice.'); } if (k === 'horn') { Snd.horn(); toast('Horns from the waterfront', 'Barnacks, the reef goblins, are raiding the Slips. The Tidewardens are holding the quay: go west, then down Ferry Stair.'); } else if (k === 'general' || k === 'king') { if (entrance(k, raid.bosses[k === 'king' ? 1 : 0])) return; if (k === 'king') { Snd.horn(0.12); return toast('King Wrack', 'Watch the red ring: that is where his anchor lands.'); } Snd.horn(0.1); toast('General Bilge comes ashore', 'Looted bell, crab-claw shoulders, and a charge worth rolling away from.'); } else if (k === 'generalDown') toast('The general swims for it', 'He leaves his fluke behind. Something bigger is coming.'); else if (k === 'kingDown') toast('The king is beaten', 'Without him the rest lose their nerve.'); else if (k === 'down') once('down', 'Down, not out', 'Catch your breath. Roll with X when a blow is coming.'); else if (k === 'again') { Snd.horn(0.07); toast('The goblins are back', 'More rafts are making for the Slips.'); } else { [0, 0.3, 0.6].forEach((d, i) => setTimeout(() => Snd.bell([330, 415, 494][i], 0.1, 3), d * 1000)); toast('The Slips are safe', 'The last of the Barnacks is swimming home.'); } };
  const callWave = () => {
    if (!raid) return; const r = raid.call(P); if (r === 'far') return toast('Too far from the sea', 'Call the wave from the Slips, the stairs above them, or the air.'); if (r === 'deep') return toast('The sea is not listening', 'Something down there has its ear.'); if (r === 'wait') return toast('The tide is still gathering', 'Give the sea a moment.');
    cast = 2.6; if (!riding()) { face = -PI / 2; } toast('Stand fast', 'The sea is coming in.');
  }, riding = () => !!(drake?.riding || tiger?.riding);
  /* ---------- the Undertow, and the one star ---------- */
  let deep = null; const starBtn = $('#star'), ready = () => { keys.clear(); held = 0; joy.x = joy.y = 0; vel.set(0, 0, 0); card(null); frame.c = null; $('#toast').classList.remove('on'); root.classList.remove('hurt'); Snd.roar(0); }, resume = () => { camera.fov = camera.userData.fov; camera.updateProjectionMatrix(); frame.snap = true; yaw = Math.atan2(P.x + 142, P.z + 286); pitch = 0.2; };
  const surface = () => { ready(); deep.wake(); cine.run({ name: 'The Undertow', line: 'what King Wrack was feeding', script: deep.rising, args: () => [P], jolt: () => deep.S.shake, skip: () => deep.settle() }, () => { deep.settle(); resume(); toast('Steel will not bite it', TOUCH ? 'Dodge the red ring. Then ask for the meteor: you only get one.' : 'Roll clear of the red ring. Then press H to ask for the meteor: you only get one.'); }); };
  const callStar = () => {
    if (!deep || cine.on || !raid) return; if (deep.S.used) return toast('The sky is empty', 'There was only ever one meteor.'); if (!deep.foe) return toast('Not yet', 'Save it for something steel cannot end.'); if (!raid.inReach(P)) return toast('Too far away', 'Go back to the Slips to call it down.');
    ready(); if (!riding()) { P.x = -116.2; P.z = -290.4; settle(P); face = -PI / 2; } /* out on the open stone, where the sky can see him */ deep.doom(); Snd.bell(98, 0.2, 7); cine.run({ name: 'The Undertow is still', line: 'and the tide goes out on time', script: deep.falling, args: () => [P, riding()], jolt: () => deep.S.shake, skip: () => deep.finish() }, () => { deep.finish(); raid.deepDone(); resume(); });
  };
  starBtn.onclick = () => { callStar(); cv.focus(); };
  /* ---------- demo mode: add ?demo to the address, or ?demo=king to start there ---------- */
  const ask = new URLSearchParams(location.search), DEMO = ask.has('demo') || !!APP?.demo, JUMPS = [['raid', 'Goblin raid'], ['general', 'General Bilge'], ['king', 'King Wrack'], ['serpent', 'The Undertow'], ['star', 'Meteor pleeeeez']]; let demoNext = DEMO ? ask.get('demo') : null;
  const demo = (to) => {
    if (!JUMPS.some(([k]) => k === to)) return; if (!deep) { demoNext = to; return toast('Still loading', 'It will start in a moment.'); } demoNext = null;
    if (mapOpen) openMap(false); if (riding()) dismount(); if (cine.on) cine.cut(); ready(); camera.fov = camera.userData.fov; camera.updateProjectionMatrix();
    Object.assign(hero.A, { blow: null, next: null, down: 0, roll: 0, slow: 0, cool: 0 }); Object.assign(hero.H, { st: 'up', grit: hero.H.full, inv: 1 }); cast = hop = vy = 0; P.x = -112; P.z = -290.6; settle(P); yaw = PI / 2; face = -PI / 2; pitch = -0.04; frame.snap = true; frame.free = false;
    deep.reset(); raid.jump(to === 'serpent' || to === 'star' ? 'deep' : to); if (to === 'star') { deep.wake(); deep.settle(); callStar(); } else if (to === 'raid') hail('horn');
  };
  if (DEMO) { const box = $('#demo'); box.hidden = false; JUMPS.forEach(([k, name], i) => { const b = document.createElement('button'), n = document.createElement('kbd'); n.textContent = i + 5; n.className = 'mouse'; b.append(n, name); b.onclick = () => { demo(k); cv.focus(); grab(); }; box.append(b); }); }
  waveBtn.onclick = () => { callWave(); cv.focus(); };
  const dockUI = () => { const on = !!raid?.S.alarm && raid.inReach(P), t = raid && !raid.ready ? 'Tide gathering' : 'Call the wave'; if (dockUI.on !== on) root.classList.toggle('dockside', (dockUI.on = on)); if (dockUI.t !== t) { dockUI.t = t; waveBtn.firstChild.textContent = t; waveBtn.disabled = t !== 'Call the wave'; } };
  // the yard's own people watch from the Salt Balcony until the quay is quiet
  const clearYard = () => { const seats = [[-84.3, -224.6], [-84.8, -228.4], [-82.4, -221.2], [-79.6, -218.8], [-83.6, -226.4], [-81, -219.9]]; let n = 0; for (const f of folk) { if (f.st && /^(ferry|net)$/.test(f.st.id)) { f.st = STREETS.find((q) => q.id === 'rope'); f.s = 8 + n * 11; f.off = 1.4; } if (f.at && f.at[0] < -97 && f.at[1] < -260) { const [x, z] = seats[n++ % 6], i = solids.findIndex((s) => s.x === f.at[0] && s.z === f.at[1] && s.r === 0.35); if (i >= 0) solids.splice(i, 1); f.at = [x, z, Math.atan2(-109 - x, -287 - z)]; } } };
  for (const [id, fn] of [['#hit', () => hit(false)], ['#dodge', dodge]]) { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (cine.on) return; fn(); if (id === '#hit') { held = T + 0.22; b.setPointerCapture?.(e.pointerId); } }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => (held = 0)); b.oncontextmenu = (e) => e.preventDefault(); }
  // Mouse: captured while playing, so it looks freely and a press strikes at once. Where capture is refused, drag looks and a press still strikes.
  let locked = false, held = 0; const grab = () => { if (TOUCH || locked || mapOpen || !playing) return; try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ } };
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; root.classList.toggle('locked', locked); if (!locked) held = 0; });
  cv.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || !playing || cine.on) return; grab(); if (e.button === 2) hit(true); else if (e.button === 0) { hit(false); held = T + 0.22; } });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') held = 0; }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('mousemove', (e) => { if (!locked || cine.on) return; yaw -= clamp(e.movementX, -200, 200) * 0.0024; pitch = clamp(pitch - clamp(e.movementY, -200, 200) * 0.0022, -1.1, 1.15); });
  for (const [id, k] of [['#up', 'up'], ['#down', 'down'], ['#fire', 'fire']]) { const b = $(id), stop = () => keys.delete(k); b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!riding()) { if (k === 'up' && !hop && !hero?.busy) vy = 5; return; } b.setPointerCapture(e.pointerId); if (k === 'up') climb(); else keys.add(k); if (k === 'fire') breathe(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, stop); b.oncontextmenu = (e) => e.preventDefault(); }

  const stick = $('#stick'), nub = $('#stick i');
  $('#cine button').onclick = () => cine.skip();
  cv.addEventListener('pointerdown', (e) => {
    if (!playing || cine.on) return; cv.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && joy.id === null) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; stick.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; stick.classList.add('on'); }
    else if (look.id === null && !locked) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; cv.classList.add('drag'); }
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId === joy.id) { let x = (e.clientX - joy.ox) / 52, y = (e.clientY - joy.oy) / 52; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; }
    else if (e.pointerId === look.id) { const k = e.pointerType === 'touch' ? 0.0056 : 0.0042; yaw -= (e.clientX - look.x) * k; pitch = clamp(pitch - (e.clientY - look.y) * k, -1.1, 1.15); look.x = e.clientX; look.y = e.clientY; }
  });
  const end = (e) => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.classList.remove('on'); stick.style.cssText = ''; nub.style.transform = ''; } if (e.pointerId === look.id) { look.id = null; cv.classList.remove('drag'); } };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, end);
  cv.addEventListener('wheel', (e) => { if (!playing) return; e.preventDefault(); zoom = clamp(zoom + e.deltaY * 0.006, 0, 13); }, { passive: false });
  $('#enter').onclick = enter; $('#light').onclick = () => { light(); cv.focus(); }; $('#time').onclick = cycle; $('#cam').onclick = view; $('#sound').onclick = mute;

  /* ---------- the chart ---------- */
  const chart = makeChart(), mapEl = $('#map'), mapCv = $('#map canvas'), mini = $('#mini canvas'); let mapOpen = false, hot = null, miniAt = 0;
  { // the same plan, inlaid in the floor of the Chart Court
    const t = new THREE.CanvasTexture(chart.floor(MOBILE ? 1024 : 2048)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const c = COURTS.chart, m = new THREE.Mesh(new THREE.CircleGeometry(9, 64).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: t, color: 0xb9aa92, roughness: 0.7 })), rim = new THREE.Mesh(new THREE.TorusGeometry(9.1, 0.1, 6, 80).rotateX(PI / 2), W.mats.gold); m.position.set(c.x, c.y + 0.045, c.z); rim.position.set(c.x, c.y + 0.03, c.z); m.receiveShadow = true; scene.add(m, rim); }
  const paintMap = () => { if (!mapOpen) return; const w = mapCv.clientWidth, k = min(devicePixelRatio, 2); if (!w) return; mapCv.width = Math.round(w * k); mapCv.height = Math.round((w / chart.aspect) * k); chart.big(mapCv, P.x, P.z, yaw, hot); };
  const list = () => { const ul = $('#places'); ul.innerHTML = ''; for (const p of PLACES) { const li = document.createElement('li'), on = chart.found.has(p.id), b = document.createElement(on ? 'button' : 'span'); b.textContent = on ? p.name : 'Not yet charted'; if (on) { b.onclick = () => travel(p); b.onpointerenter = b.onfocus = () => { hot = p; paintMap(); }; } li.append(b); ul.append(li); } $('#charted').textContent = `${chart.found.size} of ${chart.total} places charted`; };
  function openMap(v) { mapOpen = v; if (v && locked) document.exitPointerLock?.(); keys.clear(); joy.x = joy.y = 0; mapEl.classList.toggle('on', v); mapEl.inert = !v; hot = null; if (v) { list(); paintMap(); $('#close').focus({ preventScroll: true }); } else { cv.focus(); grab(); } }
  const go = (x, z) => { if (riding()) dismount(); P.x = x; P.z = z; settle(P); vel.set(0, 0, 0); frame.snap = true; };
  const travel = (p) => { const a = p.id === 'gate' ? [0, -206] : p.id === 'slips' ? [-104, -276] : [p.x * 0.999 + (p.id === 'mason' ? -7 : 0), p.z + (p.id === 'mason' ? -4 : min(p.r * 0.82, 12))]; go(...a); yaw = Math.atan2(a[0] - p.x, a[1] - p.z); if (p.id === 'gate') yaw = 0; face = yaw + PI; pitch = -0.04; openMap(false); };
  $('#chart').onclick = $('#mini').onclick = () => openMap(true); $('#close').onclick = () => openMap(false); mapEl.onclick = (e) => { if (e.target === mapEl) openMap(false); };
  mapCv.onclick = (e) => { const p = chart.at(mapCv, e.offsetX, e.offsetY); if (p && chart.found.has(p.id)) travel(p); }; mapCv.onpointermove = (e) => { const p = chart.at(mapCv, e.offsetX, e.offsetY), h = p && chart.found.has(p.id) ? p : null; mapCv.style.cursor = h ? 'pointer' : ''; if (h !== hot) { hot = h; paintMap(); } };
  addEventListener('resize', () => paintMap());

  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.userData.fov = w < h ? 70 : 58; camera.updateProjectionMatrix(); life.uH.value = (h * dpr) / (2 * Math.tan((camera.fov * PI) / 360)); for (const s of [lg, fl, sl, jets]) s.material.uniforms.uH.value = (h * dpr) / (2 * Math.tan((camera.fov * PI) / 360)); }
  addEventListener('resize', size); size();

  /* ---------- frame ---------- */
  const EMBER = new THREE.Color(1, 0.36, 0.1), flashEl = $('#flash'), catGlow = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), tmp = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1); let T = 0;
  function frame(dt) {
    T += dt; U.uT.value = T; clock.value = T; clouds.tick(dt); wind.value = RM ? 0 : T;
    if (mt < 1) { mirror.refresh(); mt = min(1, mt + dt / 3.2); blend(from, MOODS[mood], mt * mt * (3 - 2 * mt)); light3?.grade(gradeFrom, GRADE[mood], mt); }
    U.uStar.value = now.star; U.uDens.value = now.dens; U.uPow.value = min(now.power / 3, 1); sun.color.copy(now.sun); sun.intensity = now.power; sky.color.copy(now.up); sky.groundColor.copy(now.down); sky.intensity = now.amb; scene.fog.color.copy(now.fog); scene.fog.density = now.dens; renderer.toneMappingExposure = now.exp; if (deep?.S.glare > 0.002 || deep?.S.dark > 0.002) { const { glare: q, dark: w } = deep.S; renderer.toneMappingExposure *= 1 - 0.6 * w; sun.intensity = mix(now.power * (1 - 0.6 * w), 7, q * 0.8); sun.color.lerp(EMBER, q * 0.9); sky.intensity *= 1 + q * 0.8; sky.color.lerp(EMBER, q * 0.6); scene.fog.color.lerp(EMBER, q * 0.22); }
    W.mats.winA.emissiveIntensity = now.lamp * 1.5; W.mats.glow.color.setHex(0xffd08a).multiplyScalar(0.55 + now.lamp * 1.3); lg.material.uniforms.uA.value = now.lamp * 0.85;

    /* walk */
    const onDrake = !!drake?.riding, onCat = !!tiger?.riding, mounted = onDrake || onCat, aloft = onDrake && drake.flying, steer = { prowl: keys.has('prowl'), x: 0, z: 0, run: false, up: keys.has('up'), down: keys.has('down'), fire: onDrake && !mapOpen && keys.has('fire') && fire.breath > 0, yaw, pitch };
    if (playing && !mapOpen && !cine.on) {
      if (keys.has('tl')) yaw += dt * 2; if (keys.has('tr')) yaw -= dt * 2;
      let mx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + joy.x, mz = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - joy.y; const l = hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      const arms = hero ? hero.update(dt, { P, face: mounted ? steed().st.h : face, raid, riding: mounted, aloft, mount: onCat, near: !!raid?.hot && hypot(P.x + 109, P.z + 287) < 26, speed: hypot(vel.x, vel.z) }) : null; if (hero) hero.A.walk = clamp(hypot(vel.x, vel.z) / 4); if (held && T > held) hit(false);
      if (mounted) { if (aloft) yaw -= mx * 1.35 * dt; steer.yaw = yaw; steer.x = mx; steer.z = mz; steer.run = keys.has('run') || (joy.id !== null && l > 0.95); }
      else {
      const sp = keys.has('run') || (joy.id !== null && l > 0.95) ? 10.5 : 5, k = 1 - exp(-dt * 15), tx = (mx * cos(yaw) - mz * sin(yaw)) * sp, tz = (-mx * sin(yaw) - mz * cos(yaw)) * sp; vel.x += (tx * (arms?.free ?? 1) - vel.x) * k; vel.z += (tz * (arms?.free ?? 1) - vel.z) * k;
      const ox = P.x, oz = P.z, n = Math.ceil((hypot(vel.x, vel.z) * dt) / 0.3) || 1; for (let i = 0; i < n; i++) { P.x += ((vel.x + (arms?.vx || 0)) * dt) / n; P.z += ((vel.z + (arms?.vz || 0)) * dt) / n; settle(P); }
      const v = hypot(P.x - ox, P.z - oz) / (dt || 1); if (arms?.face != null) face += (((arms.face - face + 3 * PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) * (1 - exp(-dt * 38)); else if (l > 0.05) { const a = Math.atan2(vel.x, vel.z); face += (((a - face + 3 * PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) * (1 - exp(-dt * 16)); }
      if (vy || hop) { vy -= 14 * dt; hop += vy * dt; if (hop <= 0) { hop = 0; vy = 0; Snd.step(); Snd.clink(1.8); } }
      animate(me, hop ? 2 : v, dt, { air: clamp(hop * 3), look: cast > 0 ? 0 : clamp((((yaw + PI - face + 3 * PI) % (2 * PI) + 2 * PI) % (2 * PI)) - PI, -0.9, 0.9) * (v < 0.3 ? 0.8 : 0.35), nod: -pitch * 0.35 });  if (cast > 0) { cast -= dt; strike(me, 'call', clamp((2.6 - cast) / 2.2), clamp(cast * 3) * clamp((2.6 - cast) * 5)); } raid?.bash(P, v); const s = Math.floor(me.userData.ph / PI); if (s !== stepAt && v > 1) { stepAt = s; if (!hop) { Snd.step(); Snd.clink(v > 7 ? 1.3 : 0.8); } }
      }
      near = null; let place = null; if (!aloft || P.y - groundY(P.x, P.z) < 5) { for (const q of KEEPERS) if (hypot(P.x - bridgeX(q.z), P.z - q.z) < 6.4) near = q; if (!near) for (const q of PLACES) if (hypot(P.x - q.x, P.z - q.z) < q.r) place = q; }
      const c = near || place; if (c !== frame.c) { frame.c = c; card(c); if (place && chart.find(place)) { const n = chart.found.size; Snd.bell(330 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12), 0.05, 2.4); if (n === chart.total) toast('The map is finished', 'You have walked the whole of Heronsgate.'); } }
      chart.walk(P.x, P.z); if (mini.offsetParent && T > miniAt) { miniAt = T + 0.1; chart.small(mini, P.x, P.z, yaw); }
      if (Snd.water) Snd.water.gain.setTargetAtTime((P.z < 0 && P.z > -180) || P.x < -94 ? 0.12 : hypot(P.x, P.z - SQUARE.z) < 22 ? 0.09 : 0.025, Snd.c.currentTime, 0.8);
    } else if (!playing) { tour += dt; animate(me, 0, dt); } else { vel.set(0, 0, 0); animate(me, 0, dt); }
    if (!mounted) { P.y = groundY(P.x, P.z); me.position.set(P.x, P.y + hop, P.z); me.rotation.set(0, face, 0); if (hero && playing) { me.rotation.y += hero.pose(dt, T, false); hero.tumble(me, face); } }
    if (drake) { drake.update(dt, steer, P, (p, dx, dz) => { const n = Math.ceil(hypot(dx, dz) / 0.3) || 1; for (let i = 0; i < n; i++) { p.x += dx / n; p.z += dz / n; settle(p, 1.05); } }); if (onDrake) P.copy(drake.st.p); label();
      const s = drake.st, hot = steer.fire && s.gape > 0.28; if (onDrake) { drake.mouth(mouth, aim); rush.set(sin(s.h) * s.sp, s.v.y, cos(s.h) * s.sp); }
      const near = fire.power > 0 || fire.flame.live ? [...folk.map((f) => f.g.position), life.tom.g.position].filter((q) => hypot(q.x - P.x, q.z - P.z) < 26) : []; fire.update(dt, hot, onDrake ? mouth : null, aim, rush, near, now.lamp);
      if (hot && !roared) Snd.puff(700, 160, 0.5, 0.5, 0.6); roared = hot; Snd.roar(fire.power > 0.05 ? fire.power : 0);
      if (fire.power > 0.2) { for (const f of W.fires) if (!lit.has(f.id) && fire.touches(f.p, 1.5)) ignite(KEEPERS.find((k) => k.id === f.id)); if (T > shooAt) { shooAt = T + 0.25; life.scare(fire.glow.x, fire.glow.z, 9); } } if (wanted && drake.st.mode === 'away' && playing) { wanted = false; mount(); } }
    if (tiger) { tiger.update(dt, steer, P); if (onCat) P.copy(tiger.st.p); } if (hero && mounted && playing) hero.pose(dt, T, true); if (hero) fightUI();

    if (demoNext && deep && playing) demo(demoNext);
    if (deep) { if (raid.S.mode === 'deep' && deep.S.mode === 'away' && !cine.on && playing && !mapOpen && raid.S.t > 1.6 && raid.inReach(P)) surface(); if (!mapOpen || cine.on) deep.update(dt, T, P, cine.on); const f = deep.S.flash > 0.01 ? deep.S.flash : 0; if (f !== frame.fl) flashEl.style.opacity = frame.fl = f; const dm = !!deep.foe && !deep.S.used; if (frame.dm !== dm) root.classList.toggle('doomed', (frame.dm = dm)); }

    /* camera */
    if (!playing && !frame.free) { const a = RM ? 0.3 : 0.3 + sin(tour * 0.07) * 0.22; eye.set(sin(a) * 13 - 1.5, 7.2 + sin(tour * 0.11) * 0.8, 9 + cos(a) * 3); camera.position.copy(eye); camera.lookAt(-0.5 + sin(tour * 0.05) * 2, 9.5, -90); }
    else if (cine.on && !frame.free) { cine.update(dt, T); me.visible = true; if (deep && deep.S.mode === 'doom' && deep.S.t < 2 && !mounted && hero) { hero.A.drawn = 3; strike(me, 'call', clamp(deep.S.t / 1.6), clamp(deep.S.t * 3)); } }
    else if (!frame.free) {
      dir.set(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch)); tmp.set(P.x, P.y + hop + (onDrake ? mix(4.15, 3.3, clamp(zoom / 4)) : onCat ? mix(2.95, 2.5, clamp(zoom / 4)) : mix(1.68, 2.05, clamp(zoom / 4))), P.z); if (mounted && zoom < 0.6) { tmp.x -= sin(yaw) * 0.25; tmp.z -= cos(yaw) * 0.25; } const over = (frame.side = mix(frame.side || 0, steer.fire && zoom >= 0.6 ? 1 : 0, 1 - exp(-dt * 4.5))); if (over > 0.01) { tmp.x += cos(yaw) * 3.4 * over; tmp.z -= sin(yaw) * 3.4 * over; tmp.y += 1.1 * over; } /* over the shoulder, to see what she is burning */ let d = 0; const want = zoom < 0.6 ? 0 : onDrake ? max(zoom, aloft ? 11 : 7.5) : onCat ? max(zoom, 6.6) : zoom, wild = onCat && (tiger.st.mode === 'air' || tiger.st.on !== 'ground'), shut = wild ? (x, y, z) => y < drake.field.raw(x, z) + 0.35 : aloft ? (x, y, z) => y < drake.field.tight(x, z) + 0.5 : camBlocked; for (; d < want; d += 0.25) { const q = d + 0.25; if (shut(tmp.x + dir.x * q, tmp.y + dir.y * q, tmp.z + dir.z * q)) break; } d = min(d, want); dist = d < dist ? mix(dist, d, 1 - exp(-dt * 26)) : mix(dist, d, 1 - exp(-dt * 5)); me.visible = dist > 1.1;
      eye.copy(tmp).addScaledVector(dir, dist); if (frame.snap || dist < 1.2) { camera.position.copy(eye); frame.snap = false; } else { camera.position.lerp(eye, 1 - exp(-dt * 22)); } camera.rotation.set(pitch, yaw, 0, 'YXZ');
      const fov = camera.userData.fov + (RM ? 0 : aloft ? clamp(drake.st.sp / 30) * 11 : onCat ? clamp((tiger.st.sp - 8) / 10) * 8 + (tiger.st.dash > 0 ? 9 : 0) : 0); if (abs(fov - camera.fov) > 0.05) { camera.fov = mix(camera.fov, fov, 1 - exp(-dt * 3)); camera.updateProjectionMatrix(); } /* the view widens with speed */
    }
    dome.position.copy(camera.position); if (water.mirror !== undefined) water.mirror = (!slow || !(U.uT.value * 30 & 1)) && (!(P.z < -198 && P.x > -60) || aloft || !!frame.free); // reflections update half as often on slow devices water.visible = true;

    /* shadow box follows the walker, snapped to texels so edges do not crawl */
    { const f = playing ? 22 : 34; const cx = P.x - sin(yaw) * f, cz = P.z - cos(yaw) * f, g = (SH * 2) / sun.shadow.mapSize.x * 8; sun.target.position.set(Math.round(cx / g) * g, 2, Math.round(cz / g) * g); sun.position.copy(sun.target.position).addScaledVector(now.dir, 200); }

    /* braziers */
    { const a = fl.geometry.attributes; W.fires.forEach((f, i) => { const h = (heat[f.id] = mix(heat[f.id] || 0, lit.has(f.id) ? 1 : 0, 1 - exp(-dt * 2))); for (let j = 0; j < FN; j++) { const t = (T * (0.8 + (j % 5) * 0.12) + j / FN) % 1, q = i * FN + j, w = (1 - t) * 0.16; a.position.setXYZ(q, f.p.x + sin(j * 2.4 + T * 3) * w, f.p.y + t * 1.15, f.p.z + cos(j * 4.1 + T * 2.6) * w); a.aP.setXYZW(q, h * (1 - t) * 0.8, j / FN, (1 - t * 0.7) * (j === 0 ? 2.8 : 1), 0); } }); a.position.needsUpdate = a.aP.needsUpdate = true; }
    /* a few real lights, handed to whatever glows nearest */
    { const c = []; for (const f of W.fires) if (heat[f.id] > 0.05) c.push([f.p, heat[f.id] * 26]); if (now.lamp > 0.02) { for (const p of W.lamps) c.push([p, now.lamp * 30]); c.push([cage.position, now.lamp * 60]); } if (fire?.power > 0.02) c.push([fire.glow, fire.power * (150 + 40 * sin(T * 23) * sin(T * 37))]); if (tiger && tiger.st.mode !== 'away') { catGlow.copy(tiger.st.p); catGlow.y += 1.4; c.push([catGlow, 12 + now.lamp * 34]); } c.forEach((q) => (q[2] = q[0] === fire?.glow ? -2 : q[0] === catGlow ? -1 : (q[0].x - P.x) ** 2 + (q[0].z - P.z) ** 2)); c.sort((a, b) => a[2] - b[2]); const sel = c.slice(0, pts.length), free = []; pts.forEach((l) => { const q = sel.find((s) => s[0] === l.userData.s); if (q) { l.userData.w = q[1]; q.used = 1; if (q[0] === fire?.glow || q[0] === catGlow) l.position.copy(q[0]); } else { l.userData.w = 0; free.push(l); } }); for (const q of sel) if (!q.used) { const l = free.find((s) => s.intensity < 0.4); if (l) { free.splice(free.indexOf(l), 1); l.userData.s = q[0]; l.userData.w = q[1]; l.position.copy(q[0]); } } pts.forEach((l) => (l.intensity = mix(l.intensity, l.userData.w, 1 - exp(-dt * 6)))); }

    /* fountain splash */
    { const a = jets.geometry.attributes.position; for (let i = 0; i < JN; i++) { const j = J[i], t = (T * 1.7 + j.t) % 1, r = 4.72 + cos(j.s) * j.r * t, q = j.a + (sin(j.s) * j.r * t) / 4.7; a.setXYZ(i, sin(q) * r, 0.95 + j.v * t * (1 - t) * 1.9, SQUARE.z + cos(q) * r); } a.needsUpdate = true; jets.visible = P.z < -150; }
    boats.forEach((b, i) => { const A = i < 2 ? 26 : 22, B = i < 2 ? 44 : 34, w = (b.v * 1.7) / 36, q = T * w + i * 1.9, x = b.x + A * cos(q), z = b.z + B * sin(q), h = Math.atan2(-A * sin(q) * b.v, B * cos(q) * b.v); // steady tacks round a long loop
      b.g.position.set(x, WATER + 0.5 + sin(T * 0.9 + i * 2) * 0.1, z); b.g.rotation.set(sin(T * 0.8 + i) * 0.03, h, 0.1 * b.v + sin(T * 0.7 + i) * 0.04, 'YXZ'); U.uBoat.value[i].set(x, z, sin(h), cos(h)); });
    G.forEach((g, i) => { const a = g.p + T * g.v, s = Math.sign(g.v); tmp.set(g.cx + cos(a) * g.r, g.y + sin(T * 0.4 + g.p) * 1.5, g.cz + sin(a) * g.r); E.set(0, s > 0 ? -a : PI - a, -s * 0.35); M.compose(tmp, Q.setFromEuler(E), one); gulls.setMatrixAt(i, M); }); gulls.instanceMatrix.needsUpdate = true;
    for (const f of folk) {
      let x, z, h; const gp = f.g.position, dx = P.x - gp.x, dz = P.z - gp.z, pd = hypot(dx, dz), v = pd < 1.5 && playing ? 0 : f.v;
      if (f.at) [x, z, h] = f.at;
      else if (f.st) { f.s += f.d * v * dt; if (f.s > f.st.len - 1) f.d = -1; if (f.s < 1) f.d = 1; const q = along(f.st, f.s, f.off); x = q.x; z = q.z; h = Math.atan2(q.tx * f.d, q.tz * f.d); }
      else if (f.ring) { f.a += ((f.d * v) / f.ring) * dt; x = sin(f.a) * f.ring; z = SQUARE.z + cos(f.a) * f.ring; h = f.a + (f.d * PI) / 2; }
      else { f.z += f.d * v * dt; if (f.z > 12) f.d = -1; if (f.z < -212) f.d = 1; z = f.z; const way = (q) => bridgeX(q) + Math.sign(f.off) * max(abs(f.off), abs(q - ROUNDEL.z) < 6.6 ? Math.sqrt(43.56 - (q - ROUNDEL.z) ** 2) : 0); x = way(z); h = Math.atan2(clamp(way(z + f.d * 0.5) - x, -0.6, 0.6), f.d * 0.5); }
      const near = pd < 5.5 && playing, to = ((Math.atan2(dx, dz) - h + 5 * PI) % (2 * PI)) - PI, see = near && abs(to) < 1.9; // they notice you
      gp.set(x, groundY(x, z), z); const cur = f.g.rotation.y, df = ((h + (f.at && see ? clamp(to, -0.5, 0.5) * 0.6 : 0) - cur + 5 * PI) % (2 * PI)) - PI; f.g.rotation.y = f.seen ? cur + df * (1 - exp(-dt * 6)) : h; f.seen = true;
      const far = hypot(x - camera.position.x, z - camera.position.z); f.g.visible = far < 110 && far > 1.5; if (!f.g.visible) continue; lod(f.g, far);
      f.sp = mix(f.sp ?? v, v, 1 - exp(-dt * 6)); animate(f.g, f.sp, dt, { look: see ? clamp(to, -1.05, 1.05) : 0, talk: f.at && !see && !f.calm ? clamp(sin(T * 0.55 + f.talk) * 1.6) * (f.shop ? 0.5 : 0.8) : 0 });
    }
    W.town.update(RM ? dt * 0.3 : dt, T, camera.position); bees(T);
    if (raid && !(mapOpen && !cine.on)) { raid.update(dt, T, P, drake, camera, now.lamp, hero); dockUI(); const jolt = hero && !cine.on && !RM ? hero.jolt : 0; if (jolt > 0.02 && !frame.free) { camera.position.x += sin(T * 83) * jolt * 0.05; camera.position.y += sin(T * 97 + 1) * jolt * 0.05; camera.rotation.z = sin(T * 71) * jolt * 0.008; } if (deep?.S.shake > 0.02 && !RM && !frame.free && !cine.on) { const k = deep.S.shake * 0.12; camera.position.x += sin(T * 47) * k; camera.position.y += sin(T * 59) * k; } if (raid.shake > 0.01 && !RM && !frame.free && !cine.on) { const k = raid.shake * 0.16 * clamp(1.3 - hypot(P.x + 109, P.z + 287) / 110); camera.position.x += sin(T * 47) * k; camera.position.y += sin(T * 61 + 1) * k; camera.rotation.z = sin(T * 39) * k * 0.05; } }
    life.update(dt, T, P, playing, hypot(vel.x, vel.z));
    if (me.visible) { const w = water.mirror; if (w !== undefined) water.mirror = false; mirror.update(me.position, [me, beam, sl, swarm, ...(drake ? [drake.g, ...drake.rein, ...fire.hide] : []), ...(raid ? raid.hide : []), ...(tiger ? [tiger.g, ...tiger.hide] : []), ...(hero ? hero.hide : []), ...(deep ? deep.hide : [])], hypot(vel.x, vel.z) < 0.2); if (w !== undefined) water.mirror = w; }
    if (finale) { finale = min(1, finale + dt / 6); beam.visible = sl.visible = true; beam.rotation.y = T * 0.22; beam.userData.m.uniforms.uA.value = finale * (0.35 + 0.65 * now.lamp); W.lantern.material.color.setRGB(mix(0.5, 3.2, finale), mix(0.45, 2.3, finale), mix(0.35, 1.2, finale)); sl.material.uniforms.uA.value = finale * now.lamp; const a = sl.geometry.attributes.position; SL.forEach((q, i) => a.setXYZ(i, q.x + sin(T * 0.2 + q.p) * 3, WATER + ((q.y + T * q.v) % 95), q.z + cos(T * 0.17 + q.p) * 3)); a.needsUpdate = true; }
  }

  /* ---------- loop, with resolution that adapts to the device ---------- */
  let last = 0, acc = 0, cnt = 0, warm = 0, drops = 0;
  const advance = (real) => frame(real * (cine.on ? cine.slow ?? 1 : hero?.pace(real) ?? 1)); // the only place time is bent
  const loop = (t) => { const dt = min((t - last) / 1000, 0.05), raw = t - last; last = t; if (document.hidden) return; advance(dt); draw(); if (raw < 200 && ++warm > 40) { acc += raw; if (++cnt === 60) { const ms = acc / 60; acc = cnt = 0; const top = min(devicePixelRatio, MOBILE ? 1.25 : 1.5), next = ms > 24 ? max(0.7, dpr * 0.85) : ms < 13 && drops < 3 ? min(top, dpr / 0.85) : dpr; if (next < dpr) drops++; if (next !== dpr) { dpr = next; renderer.setPixelRatio(dpr); size(); } slow = dpr <= 0.8; if (dpr <= 0.71 && ms > 30) plain = true; /* last resort: drop the lighting pass */ } } };
  progress(0.92, 'Waking the herons'); await tick(); blend(snapshot(), MOODS.dawn, 1); clouds.now(MOODS.dawn.dir); frame(0.016); { const w = water.mirror; if (w) water.mirror = false; mirror.now(me.position, [me]); if (w) water.mirror = w; } await (renderer.compileAsync?.(scene, camera) ?? 0); draw();
  progress(1, ''); root.classList.add('ready'); $('#enter').disabled = false; window.__ready = true; renderer.setAnimationLoop(loop);
  // she is not needed to start walking, so she loads once the city is up
  const hatch = () => loadDrake('drake.pack?v=1').then(async (g) => { const d = makeDrake(scene, renderer, g, { mirror, sound: Snd, rider: me, ride, solids, mobile: MOBILE }); fire = makeFire(scene, { mobile: MOBILE, field: d.field, uH: life.uH }); await (renderer.compileAsync?.(d.g, camera, scene) ?? 0); drake = d; window.__gate.drake = d; window.__gate.fire = fire;
    const kit2 = await loadPeople('raid.pack?v=6', ...(MOBILE ? [] : ['raid-near.pack?v=6'])), q = makeRaid(scene, kit2, { mobile: MOBILE, sound: Snd, fire, uH: life.uH, solids, hail }), hr = makeHero(me, { scene, sound: Snd, uH: life.uH, mobile: MOBILE, say: hail }), cat = makeTiger(scene, await loadDrake('tiger.pack?v=1'), { sound: Snd, rider: me, ride, solids, field: d.field, spots: d.spots, uH: life.uH, mobile: MOBILE, strikeArea: (...a) => raid?.strikeArea(...a) }); await (renderer.compileAsync?.(scene, camera) ?? 0); clearYard(); q.hero(hr.H); raid = window.__gate.raid = q; hero = window.__gate.hero = hr; tiger = window.__gate.tiger = cat; cine = window.__gate.cine = makeScenes({ raid: q, camera, sound: Snd, root, calm: RM });
    const sp = makeUndertow(scene, await loadDrake('undertow.pack?v=2'), { sound: Snd, raid: q, uH: life.uH, mobile: MOBILE }); q.S.sequel = true; q.S.extra = (p) => { const h = sp.struck(p); if (h) once('steel', 'It did not even notice', 'Steel slides off those scales.'); return h; }; await (renderer.compileAsync?.(scene, camera) ?? 0); deep = window.__gate.deep = sp; swapBtn.hidden = false; }).catch((e) => { console.error(e); drakeBtn.hidden = true; }); setTimeout(hatch, 600);

  // Console helpers for review: place the walker, set the light, light every brazier.
  window.__gate = { P, scene, camera, renderer, info: () => ({ ...renderer.info.render, dpr, marks }), enter, advance, callStar, demo, mount, keys, choose, hit, dodge, climb, look(y) { yaw = y; }, uncam() { frame.free = false; frame.snap = true; }, go(x, z, y = 0, p = -0.06, zm) { enter(); if (riding()) dismount(); P.x = x; P.z = z; yaw = y; pitch = p; face = y + PI; if (zm !== undefined) zoom = dist = zm; vel.set(0, 0, 0); frame.snap = true; frame.free = false; }, cam(x, y, z, a, b, c) { frame.free = true; camera.position.set(x, y, z); camera.lookAt(a, b, c); }, mood: (m) => setMood(m, true), all() { for (const k of KEEPERS) { near = k; light(); } }, step(s = 0.016) { for (let i = 0; i < Math.ceil(s / 0.033); i++) frame(0.033); draw(); }, draw, me, folk, life, mirror, town: W.town, chart, openMap, callWave, settle, groundY, chartAll() { chart.all(); list(); }, light: light3, set plain(v) { plain = v; } };
}
boot().catch((e) => { console.error(e); window.__fail(); });
