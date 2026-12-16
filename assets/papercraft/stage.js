// Shared three.js stage for the papercraft pages (train-nap/game, illumination-map, maos-room).
// Built on the papercraft kit in ./lib (MIT, github.com/xikhar/papercraft): the kit supplies paper, prints, soft shadows and
// the macro lens; this file adds what these pages need: a canvas that lives inside a page, phone quality tiers, instanced
// cards that fold with one matrix, moods that blend, an async build with progress, and a fixed-clock capture hook.
import * as THREE from 'three';
import * as P2 from './lib/paperkit-2d.js';
import { paperTextures, paperMaterial, makeCard, paperLights, enableSoftShadows, PaperPost, PAPER_LIGHT, setPrintScale, fitShadow } from './lib/paperkit-3d.js';
import { PaperSound } from './lib/paper-sound.js';

export { THREE, P2, makeCard, paperMaterial, PAPER_LIGHT };
export const D = P2.draw2, shade = P2.shade, mix = P2.mix, rgba = P2.rgba;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const damp = (cur, to, rate, dt) => to + (cur - to) * Math.exp(-rate * dt);
/** A card rising: 0 flat, 1 standing, ~10 % overshoot, settled at t = 1. Pure, so it can be driven by time or distance. */
export const flap = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-7 * t) * Math.cos(10 * t) * (1 - t * t * t));

export const MOBILE = innerWidth < 760 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1100);
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The fold of a pop-up as one matrix: p = 1 stands, p = 0 lies flat, folded back. A card turns about its base line; a box
 *  collapses like a real parallel fold (its lid stays level). Works for any piece, so whole streets can be instanced. */
export function foldMatrix(m, x, y, z, yaw = 0, s = 1, p = 1) {
  const phi = (1 - p) * Math.PI / 2, c = Math.max(0.004, Math.cos(phi)) * s, k = -Math.sin(phi) * s, cy = Math.cos(yaw), sy = Math.sin(yaw);
  return m.set(cy * s, k * sy, sy * s, x, 0, c, 0, y, -sy * s, k * cy, cy * s, z, 0, 0, 0, 1);
}

export function createStage(canvas, opts = {}) {
  const { ground = '#d9d2c2', stock = '#f7f0e2', fov = 26, near = 4, far = 500, light = {}, lens = {}, moods = {}, staticShadows = false, onProgress = null } = opts;
  const tier = MOBILE
    ? { dpr: 1.25, map: 1536, taps: 14, ao: 0, samples: 2, blocker: 6, filter: 9, print: 0.75 }
    : { dpr: 1.5, map: 3072, taps: 28, ao: 1.1, samples: 4, blocker: 12, filter: 16, print: 1 };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;          // the kit's soft shadows read raw depth
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ground);
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  setPrintScale(tier.print);
  const paper = paperTextures(renderer, { color: stock, seed: 4, unitsPerTile: 5, fibres: 1.4, mottle: 0.07, normalStrength: 3 });

  const L = { keyDir: [-0.8, 0.95, 0.55], key: '#ffdcb2', keyIntensity: 3, fill: '#f2dcc2', fillIntensity: 0.8, fillDir: [0.45, 0.5, 1], sky: '#fff0da', ground: '#b39a78',
    skyIntensity: 0.42, shadowExtent: 40, distance: 100, mapSize: tier.map, leak: '#a0602c', softness: 0.26, maxPenumbra: 1.3, ...light };
  const lights = paperLights(scene, L);
  PAPER_LIGHT.leak.value.set(L.leak);
  enableSoftShadows(lights.key, { softness: L.softness, maxPenumbra: L.maxPenumbra, blockerSamples: tier.blocker, filterSamples: tier.filter });
  const post = new PaperPost(renderer, scene, camera, { focusBand: 0.34, ramp: 0.34, maxBlur: MOBILE ? 10 : 14, greenDesat: 0.15, exposure: 0.84, contrast: 1.14, saturation: 1,
    vignette: 0.04, hazeAmount: 0.3, taps: tier.taps, ao: tier.ao, ...lens });
  post.rtScene.samples = tier.samples;

  const S = { THREE, P2, renderer, scene, camera, paper, lights, post, tier, time: 0, steps: [], resizers: [], glows: [], running: false, ready: false, cssW: 1, cssH: 1 };
  let seed = 1;

  // ---- pieces -----------------------------------------------------------------------------------------------------
  /** One printed card, standing on its base line, facing +z. */
  S.card = (pts, paint, o = {}) => makeCard(pts, { paint, paper, seed: seed++, thickness: 0.09, edgeWidth: 0.07, pxPerUnit: 40 * (o.res || 1), back: 'mirror', contact: { amount: 0.12, height: 0.5 }, ...o });
  /** A card lying on a surface (a rug, a lid, a stamp print): its outline is in x / -z, the print faces up. */
  S.flat = (pts, paint, o = {}) => { const m = S.card(pts, paint, { back: false, contact: null, folds: [], ...o }), g = new THREE.Group(); m.rotation.x = -Math.PI / 2; g.add(m); g.card = m; return g; };
  /** Two slotted planes of one print (trees, posts), merged to one geometry. */
  S.cross = (pts, paint, o = {}) => { const m = S.card(pts, paint, o); m.geometry = crossGeometry(m.geometry); return m; };

  /** A printed box: front (and back), sides and lid from one atlas texture, one draw call. Origin: bottom front edge, the
   *  body runs back to z = -d. gable > 0 adds a pitched roof with its ridge along x. paints: { front, side, roof }. */
  S.box = ({ w, h, d, gable = 0, paints = {}, res = 1, rim = 0.07, glowColor = '#ffc45a', center = false }) => {
    const ppu = 34 * res, R = P2.shape.rect, slope = gable ? Math.hypot(d / 2, gable) : d;
    const sidePts = gable ? [[-d / 2, 0], [d / 2, 0], [d / 2, h], [0, h + gable], [-d / 2, h]] : R(d, h);
    const print = (pts, fn, folds) => P2.printCard(pts, { pxPerUnit: ppu, scale: tier.print, sheet: paper.sheet, seed: seed++, bleed: '#8a7a68', paint: (P) => {
      if (fn) fn(P); else P.fill('#efe6d2');
      if (folds) P.draw((g) => { const gr = g.createLinearGradient(0, 0, 0, 0.7); gr.addColorStop(0, 'rgba(40,24,30,.22)'); gr.addColorStop(1, 'rgba(40,24,30,0)'); g.fillStyle = gr; g.fillRect(P.box.x0, 0, P.box.w, 0.7); });
      if (rim) P.rim({ width: rim, skip: (x0, y0, x1, y1) => folds && y0 < 1e-3 && y1 < 1e-3 });
    } });
    const f = print(R(w, h), paints.front, true), s = print(sidePts, paints.side || paints.front, true), r = print(R(w, slope), paints.roof, false);
    const prints = [f, s, r], W = prints.reduce((a, q) => a + q.canvas.width + 4, 0), H = Math.max(...prints.map((q) => q.canvas.height));
    const atlas = (pick, bg) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, W, H); let x = 0; for (const q of prints) { const im = pick(q); if (im) g.drawImage(im, x, H - q.canvas.height); q.x = x; x += q.canvas.width + 4; } return c; };
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = paper.map.anisotropy; return t; };
    const mat = paperMaterial({ map: tex(atlas((q) => q.canvas, '#8a7a68')), side: gable ? THREE.DoubleSide : THREE.FrontSide });
    if (prints.some((q) => q.glow)) { mat.emissiveMap = tex(atlas((q) => q.glow, '#000')); mat.emissive.set(glowColor); mat.emissiveIntensity = 0; }
    const pos = [], uv = [], nor = [], idx = [];
    const face = (q, verts, uvs, n) => { const b = pos.length / 3; verts.forEach((v, i) => { pos.push(...v); nor.push(...n); uv.push((q.x + uvs[i][0] * q.canvas.width) / W, uvs[i][1] * q.canvas.height / H); }); for (let i = 2; i < verts.length; i++) idx.push(b, b + i - 1, b + i); };
    const x = w / 2, q4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
    face(f, [[-x, 0, 0], [x, 0, 0], [x, h, 0], [-x, h, 0]], q4, [0, 0, 1]);
    face(f, [[x, 0, -d], [-x, 0, -d], [-x, h, -d], [x, h, -d]], q4, [0, 0, -1]);
    if (!gable) {
      face(s, [[x, 0, 0], [x, 0, -d], [x, h, -d], [x, h, 0]], q4, [1, 0, 0]);
      face(s, [[-x, 0, -d], [-x, 0, 0], [-x, h, 0], [-x, h, -d]], q4, [-1, 0, 0]);
      face(r, [[-x, h, 0], [x, h, 0], [x, h, -d], [-x, h, -d]], q4, [0, 1, 0]);
    } else {
      const k = h / (h + gable), u5 = [[0, 0], [1, 0], [1, k], [0.5, 1], [0, k]], e = 0.35, n = Math.hypot(d / 2, gable), ny = (d / 2) / n, nz = gable / n, ey = e * gable / (d / 2);
      face(s, [[x, 0, 0], [x, 0, -d], [x, h, -d], [x, h + gable, -d / 2], [x, h, 0]], u5, [1, 0, 0]);
      face(s, [[-x, 0, -d], [-x, 0, 0], [-x, h, 0], [-x, h + gable, -d / 2], [-x, h, -d]], u5, [-1, 0, 0]);
      face(r, [[-x - e, h - ey, e], [x + e, h - ey, e], [x + e, h + gable, -d / 2], [-x - e, h + gable, -d / 2]], q4, [0, ny, nz]);
      face(r, [[x + e, h - ey, -d - e], [-x - e, h - ey, -d - e], [-x - e, h + gable, -d / 2], [x + e, h + gable, -d / 2]], q4, [0, ny, -nz]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    if (center) geo.translate(0, 0, d / 2);
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
    m.userData.setGlow = (v) => { if (mat.emissiveMap) mat.emissiveIntensity = v; };
    return m;
  };

  /** Stamp one printed piece n times. set(i, x, y, z, yaw, scale, p) writes the fold of copy i. */
  S.lot = (mesh, n, { cast = true } = {}) => {
    const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, n), m4 = new THREE.Matrix4();
    im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) im.setMatrixAt(i, m4.makeScale(0, 0, 0));
    scene.add(im);
    return { mesh: im, n, set(i, x, y, z, yaw, s, p) { if (p <= 0.001) m4.makeScale(0, 0, 0); else foldMatrix(m4, x, y, z, yaw, s, p); im.setMatrixAt(i, m4); im.instanceMatrix.needsUpdate = true; },
      setGlow: mesh.userData.setGlow || (() => {}) };
  };
  /** Fold a single object (its matrix is written directly). */
  S.fold = (o, x, y, z, yaw = 0, s = 1, p = 1) => { o.visible = p > 0.001; o.matrixAutoUpdate = false; foldMatrix(o.matrix, x, y, z, yaw, s, p); o.matrixWorldNeedsUpdate = true; };
  /** Register panes that light up with the mood. */
  S.glowing = (o, k = 1) => { const add = (f) => f && S.glows.push((v) => f(v * k)); if (o.setGlow) add(o.setGlow); else o.traverse((c) => add(c.userData.setGlow)); return o; };
  /** A soft pool of light lying on the page: much cheaper than a lamp, and it blurs with the lens. */
  S.pool = (color, r) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), new THREE.MeshBasicMaterial({ map: poolTexture(), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m;
  };

  // ---- moods --------------------------------------------------------------------------------------------------------
  const DAY = { key: L.key, ki: L.keyIntensity, dir: L.keyDir, fill: L.fill, fi: L.fillIntensity, sky: L.sky, skyG: L.ground, si: L.skyIntensity, leak: L.leak, wrap: 0.3, glow: 0, bg: ground, post: {} };
  const base = { ...post.o }, A = new THREE.Color(), B = new THREE.Color(), va = new THREE.Vector3(), vb = new THREE.Vector3();
  const mc = (out, a, b, k) => out.copy(A.set(a)).lerp(B.set(b), k);
  S.mood = (a, b = a, k = 0) => {
    const MA = { ...DAY, ...(moods[a] || {}) }, MB = { ...DAY, ...(moods[b] || {}) };
    mc(lights.key.color, MA.key, MB.key, k); lights.key.intensity = lerp(MA.ki, MB.ki, k);
    mc(lights.fill.color, MA.fill, MB.fill, k); lights.fill.intensity = lerp(MA.fi, MB.fi, k);
    mc(lights.sky.color, MA.sky, MB.sky, k); mc(lights.sky.groundColor, MA.skyG, MB.skyG, k); lights.sky.intensity = lerp(MA.si, MB.si, k);
    va.set(...MA.dir).normalize().lerp(vb.set(...MB.dir).normalize(), k).normalize();
    lights.key.position.copy(lights.key.target.position).addScaledVector(va, L.distance);
    mc(PAPER_LIGHT.leak.value, MA.leak, MB.leak, k); PAPER_LIGHT.wrap.value = lerp(MA.wrap, MB.wrap, k);
    mc(scene.background, MA.bg, MB.bg, k);
    const glow = lerp(MA.glow, MB.glow, k); for (const f of S.glows) f(glow);
    for (const key of new Set([...Object.keys(MA.post), ...Object.keys(MB.post)])) {
      const x = MA.post[key] ?? base[key], y = MB.post[key] ?? base[key];
      post.o[key] = typeof x === 'number' ? lerp(x, y, k) : Array.isArray(x) ? x.map((v, i) => lerp(v, y[i], k)) : '#' + mc(new THREE.Color(), x, y, k).getHexString();
    }
    post.apply(); S.dirty();
  };

  // ---- build, size, loop ---------------------------------------------------------------------------------------------
  let done = 0; const total = opts.parts || 10;
  /** Let the page breathe between prints, and move the progress bar. */
  S.breathe = () => new Promise((r) => { done++; onProgress?.(Math.min(1, done / total)); setTimeout(r, 0); });
  let shadowFrames = 3;
  S.dirty = (n = 2) => { shadowFrames = Math.max(shadowFrames, n); };
  renderer.shadowMap.autoUpdate = !staticShadows;
  S.resize = () => {
    const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight);
    S.cssW = w; S.cssH = h; S.aspect = w / h;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.has('hq') ? 4 : tier.dpr)); renderer.setSize(w, h, false);
    camera.aspect = w / h; for (const f of S.resizers) f(w, h); camera.updateProjectionMatrix();
    post.setSize(w, h); post.bandScale = Math.min(1.5, Math.max(1, h / w)); S.dirty();
  };
  const Q = new URLSearchParams(location.search);
  S.Q = Q;
  S.onStep = (f) => S.steps.push(f);
  S.onResize = (f) => S.resizers.push(f);
  S.fitShadow = (v) => fitShadow(lights, v);
  const step = (dt) => { S.time += dt; for (const f of S.steps) f(S.time, dt); };
  const render = () => { if (staticShadows && shadowFrames > 0) { renderer.shadowMap.needsUpdate = true; shadowFrames--; } post.render(S.time); };
  let last = 0, raf = 0, manual = false, visible = true, slow = 0, seen = 0;
  const frame = (now) => {
    raf = 0; if (!S.running || manual) return;
    const ms = now - last; last = now;
    step(clamp(ms / 1000, 0, 0.05)); render();
    // a phone that cannot hold ~40 fps drops resolution first, then the number of blur taps
    if (ms < 200 && ++seen > 40) { slow = slow * 0.95 + ms * 0.05; if (slow > 25 && tier.dpr > 0.8) { tier.dpr = Math.max(0.8, tier.dpr * 0.82); post.o.ao = 0; post.o.sharpen = 0; post.apply(); S.resize(); seen = 0; slow = 0; } }
    raf = requestAnimationFrame(frame);
  };
  const gate = () => { const on = visible && !document.hidden && !manual && S.ready; if (on && !S.running) { S.running = true; last = performance.now(); raf = raf || requestAnimationFrame(frame); } else if (!on) S.running = false; };
  S.start = () => {
    S.ready = true; S.resize(); step(0); render(); onProgress?.(1);
    new ResizeObserver(() => { S.resize(); if (!S.running) render(); }).observe(canvas);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; gate(); }).observe(canvas);
    document.addEventListener('visibilitychange', gate); gate();
  };
  // review captures: __paper.step(seconds) runs a fixed clock and draws one frame
  window.__paper = { S, step(sec, fps = 60) { manual = true; S.running = false; const n = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < n; i++) step(sec / n); S.dirty(3); render(); return S.time; }, resume() { manual = false; gate(); }, calls: () => renderer.info.render.calls };
  return S;
}

function crossGeometry(geo) {
  const src = geo.index ? geo.toNonIndexed() : geo, names = ['position', 'normal', 'uv'], out = new THREE.BufferGeometry(), data = { position: [], normal: [], uv: [] };
  let at = 0;
  for (const g of geo.groups) {
    for (const turn of [0, 1]) for (const n of names) {
      const a = src.attributes[n], k = a.itemSize;
      for (let i = g.start; i < g.start + g.count; i++) { if (n === 'uv' || !turn) for (let c = 0; c < k; c++) data[n].push(a.array[i * k + c]); else data[n].push(a.array[i * 3 + 2], a.array[i * 3 + 1], -a.array[i * 3]); }
    }
    out.addGroup(at, g.count * 2, g.materialIndex); at += g.count * 2;
  }
  for (const n of names) out.setAttribute(n, new THREE.Float32BufferAttribute(data[n], n === 'uv' ? 2 : 3));
  return out;
}

let _pool = null;
function poolTexture() {
  if (_pool) return _pool;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(0.7, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return (_pool = new THREE.CanvasTexture(c));
}

// ---- sound: the kit's paper flaps plus a few small synthesised effects. Silent until a tap; mute is remembered. --------------
export class Sfx {
  constructor() { this.paper = new PaperSound({ volume: 0.9 }); this.muted = false; try { this.muted = localStorage.getItem('paper-muted') === '1'; } catch {} }
  unlock() { this.ctx = this.paper.unlock(); if (!this.bus) { this.bus = this.ctx.createGain(); this.bus.connect(this.ctx.destination); } this.setMuted(this.muted); return this.ctx; }
  setMuted(m) { this.muted = m; try { localStorage.setItem('paper-muted', m ? '1' : '0'); } catch {} this.paper.setMuted(m); if (this.bus) this.bus.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02); }
  flap(size = 0.5, up = true) { this.paper.flap({ size, up }); }
  note(f, { t = 0, dur = 0.9, vel = 0.12, type = 'sine', bright = 0.25 } = {}) {
    if (!this.bus) return; const c = this.ctx, at = c.currentTime + t, g = c.createGain(); g.connect(this.bus);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    for (const [k, v] of [[1, 1], [2.01, bright], [3.02, bright * 0.4]]) { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f * k; a.gain.value = v; o.connect(a); a.connect(g); o.start(at); o.stop(at + dur + 0.05); }
  }
  chime(fs, gap = 0.12, o = {}) { fs.forEach((f, i) => this.note(f, { t: i * gap, ...o })); }
  thunk(vel = 0.5) {
    if (!this.bus) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.12); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.25);
    this.noise(0.05, 900, vel * 0.5);
  }
  noise(dur, hz, vel, type = 'lowpass') {
    if (!this.bus) return; const c = this.ctx, n = Math.ceil(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = type; f.frequency.value = hz; g.gain.value = vel; s.connect(f); f.connect(g); g.connect(this.bus); s.start();
  }
  /** A quiet rolling bed (train wheels, wind): returns set(level 0..1, hz). */
  bed() {
    if (!this.bus) return () => {}; const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y = y * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = y * 6; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.bus); s.start();
    return (v, hz = 300) => { g.gain.setTargetAtTime(v, c.currentTime, 0.08); f.frequency.setTargetAtTime(hz, c.currentTime, 0.1); };
  }
}

// ---- language: English in the page, Japanese in data-ja. Same localStorage "lang" key as the rest of the site. ---------------
export const lang = { now: 'en' };
export function setLang(l, save = true) {
  lang.now = l; document.documentElement.lang = l; if (save) try { localStorage.setItem('lang', l); } catch {}
  for (const el of document.querySelectorAll('[data-ja]')) { if (el.dataset.en == null) el.dataset.en = el.innerHTML; el.innerHTML = l === 'ja' ? el.dataset.ja : el.dataset.en; }
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === l));
  dispatchEvent(new CustomEvent('paper:lang', { detail: l }));
}
export const T = (en, ja) => (lang.now === 'ja' ? ja : en);
export function initLang() {
  let l = new URLSearchParams(location.search).get('lang'); if (!l) try { l = localStorage.getItem('lang'); } catch {}
  if (!l) l = (navigator.languages?.[0] || navigator.language || 'en').toLowerCase().startsWith('ja') ? 'ja' : 'en';
  setLang(l === 'ja' ? 'ja' : 'en', false);
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
}
