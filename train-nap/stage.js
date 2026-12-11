/* train-nap landing page WebGL scene. Loaded by index.html after window load; decorative only. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const root = document.documentElement;
if (root.classList.contains('gl')) {
  try { await boot(); window.__tnReady = true; }
  catch (err) { console.warn('[train-nap] WebGL scene unavailable, using fallback', err); window.__tnFail && window.__tnFail(); }
}

async function boot() {
  const TN = window.TN;
  if (!TN) throw new Error('journey model missing');
  const RM = root.classList.contains('rm');
  const canvas = document.getElementById('gl');
  const MOBILE = innerWidth < 768 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1024);
  const PR = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.25 : 1.5);
  // Mobile cost: about half the city/traffic instances, sparser far lamp rows, lighter
  // fence geometry, and no bloom pass (RenderPass + OutputPass only). Desktop unchanged.
  const Q = MOBILE ? 0.5 : 1;
  const DEG = Math.PI / 180;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const band = (a, b, c, e, x) => smooth(a, b, x) * (1 - smooth(c, e, x));
  // Words drawn into textures follow the page language (<html lang>); English output is unchanged.
  const JA = (root.lang || '').slice(0, 2) === 'ja';
  const TX = JA
    ? { stop: '降車駅', approaching: 'まもなく', toStop: '降車駅まで', approx: '距離は目安', serif: '"Instrument Serif", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", Georgia, serif', sans: 'Inter, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", system-ui, sans-serif' }
    : { stop: 'Your stop', approaching: 'Approaching', toStop: 'To your stop', approx: 'approximate', serif: '"Instrument Serif", Georgia, serif', sans: 'Inter, system-ui, sans-serif' };
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const rnd = mulberry(20261205);
  const R = (a, b) => a + (b - a) * rnd();
  const C = h => new THREE.Color(h);

  /* ---------- renderer / composer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x080d20, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x141a38, 0.002);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 3000);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(PR);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const BLOOM = 0.9;
  const bloom = MOBILE ? null : new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), BLOOM, 0.55, 0.86);
  if (bloom) composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const WS = -40, WL = 1400;
  const U = {
    uTime: { value: 0 }, uOffset: { value: 0 }, uSpeed: { value: 24 }, uCars: { value: new THREE.Vector2() },
    uDawn: { value: 0 }, uLit: { value: 0.42 }, uFogCol: { value: C('#141a38') }, uFogD: { value: 0.002 },
    uWS: { value: WS }, uWL: { value: WL }, uDpr: { value: PR },
    // sunrise (final act): 0 = night/first light, 1 = sun up over the arrival platform
    uSun: { value: 0 }, uSunDir: { value: new THREE.Vector3(1, -0.05, -0.12).normalize() }, uSunCol: { value: C('#ffb46a') }
  };
  const COL = {
    sod: C('#ffa24a'), warm: C('#ffd9a8'), cool: C('#8f9fff'), indigo: C('#7188ff'), indigoHot: C('#a7b3ff'),
    fogN: C('#141a38'), fogD: C('#b8b4cc'), fogS: C('#d9a28e'), sunWarm: C('#ff9a52')
  };
  const GLC = /* glsl */`
    uniform float uTime; uniform float uOffset; uniform float uDawn; uniform float uFogD; uniform vec3 uFogCol;
    uniform float uWS; uniform float uWL; uniform float uSun; uniform vec3 uSunDir; uniform vec3 uSunCol;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float wrapX(float x){ return uWS + mod(x - uWS, uWL); }
    vec3 fogIt(vec3 c, vec3 w){
      vec3 v = w - cameraPosition; float d = length(v);
      vec3 fc = uFogCol + uSunCol * pow(max(dot(v / max(d, 1e-3), uSunDir), 0.0), 10.0) * uSun * 0.65; // morning haze glows toward the sun
      return mix(c, fc, clamp(1.0 - exp(-d * uFogD), 0.0, 1.0));
    }
  `;

  /* ---------- sky ---------- */
  const skyMat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: {
      ...U, uPI: { value: camera.projectionMatrixInverse }, uCW: { value: camera.matrixWorld },
      uNT: { value: C('#03050f') }, uNH: { value: C('#171d42') }, uHaze: { value: C('#8a4416') },
      uDT: { value: C('#2b4891') }, uDM: { value: C('#8ea7e3') }, uDH: { value: C('#f6c4a4') },
      uRT: { value: C('#5d7fcc') }, uRM: { value: C('#eea58e') }, uRH: { value: C('#ffb27a') }
    },
    vertexShader: /* glsl */`
      uniform mat4 uPI; uniform mat4 uCW; varying vec3 vDir;
      void main(){ vec4 v = uPI * vec4(position.xy, 1.0, 1.0); v /= v.w; vDir = (uCW * vec4(v.xyz, 0.0)).xyz; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: GLC + /* glsl */`
      uniform vec3 uNT; uniform vec3 uNH; uniform vec3 uHaze; uniform vec3 uDT; uniform vec3 uDM; uniform vec3 uDH;
      uniform vec3 uRT; uniform vec3 uRM; uniform vec3 uRH;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 night = mix(uNH, uNT, smoothstep(-0.02, 0.5, y));
        night += uHaze * 0.55 * exp(-max(y + 0.01, 0.0) * 16.0);
        vec3 dawn = mix(uDH, uDM, smoothstep(0.0, 0.2, y));
        dawn = mix(dawn, uDT, smoothstep(0.2, 0.75, y));
        float sd = max(dot(d, uSunDir), 0.0);
        float sun = pow(sd, 7.0);
        dawn += uDH * sun * 0.7;
        vec3 col = mix(night, dawn, uDawn);
        // sunrise: warm horizon, blue overhead, glow + disc around the rising sun
        vec3 rise = mix(uRH, uRM, smoothstep(0.0, 0.2, y));
        rise = mix(rise, uRT, smoothstep(0.2, 0.8, y));
        rise += uSunCol * (pow(sd, 6.0) * 0.42 + pow(sd, 90.0) * 0.45 + pow(sd, 900.0) * 0.6);
        col = mix(col, rise, uSun);
        float disc = smoothstep(0.99955, 0.99968, sd) * smoothstep(-0.01, 0.004, y);
        col += vec3(2.1, 1.55, 1.0) * disc * uSun;
        vec2 sp = vec2(atan(d.z, d.x), asin(clamp(y, -1.0, 1.0))) * 150.0;
        vec2 id = floor(sp); vec2 f = fract(sp) - 0.5; float r = h21(id);
        if (r > 0.986 && y > 0.04) {
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 80.0);
          col += vec3(0.8, 0.85, 1.0) * smoothstep(0.2, 0.0, length(f)) * tw * (1.0 - uDawn) * (1.0 - uSun) * (r - 0.986) * 70.0;
        }
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -100;
  scene.add(sky);

  /* ---------- procedural city: instanced towers with window shader ---------- */
  const beacons = [];
  {
    const rows = [
      { z: [-15, -24], n: 150, w: [3, 8], h: [2.2, 7], d: [3, 6], cell: 1.0 },
      { z: [-34, -68], n: 270, w: [5, 12], h: [5, 22], d: [5, 10], cell: 1.25 },
      { z: [-86, -150], n: 300, w: [8, 18], h: [10, 46], d: [8, 14], cell: 1.6 },
      { z: [-170, -320], n: 260, w: [12, 26], h: [16, 95], d: [10, 20], cell: 2.1 },
      { z: [70, 210], n: 150, w: [10, 24], h: [8, 48], d: [10, 18], cell: 1.8 }
    ];
    const total = rows.reduce((a, r) => a + Math.round(r.n * Q), 0);
    const pos = new Float32Array(total * 3), box = new Float32Array(total * 4), cell = new Float32Array(total);
    let k = 0;
    rows.forEach((r, ri) => {
      const n = Math.round(r.n * Q);
      for (let i = 0; i < n; i++, k++) {
        const x = WS + rnd() * WL, z = R(r.z[0], r.z[1]);
        let h = r.h[0] + (r.h[1] - r.h[0]) * Math.pow(rnd(), 1.8);
        if (ri >= 2 && rnd() > 0.92) h *= 1.45;
        pos.set([x, 0, z], k * 3);
        box.set([R(r.w[0], r.w[1]), h, R(r.d[0], r.d[1]), rnd()], k * 4);
        cell[k] = r.cell;
        if (ri >= 2 && h > 36) beacons.push(x, h + 0.6, z, rnd());
      }
    });
    const base = new THREE.BoxGeometry(1, 1, 1); base.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    g.setAttribute('normal', base.attributes.normal);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3));
    g.setAttribute('aBox', new THREE.InstancedBufferAttribute(box, 4));
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
    g.instanceCount = total;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uBase: { value: C('#0a0f22') }, uBaseDawn: { value: C('#2a3456') }, uBaseSun: { value: C('#3d3550') }, uSod: { value: COL.sod }, uWarm: { value: COL.warm }, uCool: { value: COL.cool } },
      vertexShader: GLC + /* glsl */`
        attribute vec3 aPos; attribute vec4 aBox; attribute float aCell;
        varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec4 vB; varying float vCell;
        void main(){
          vec3 p = position * aBox.xyz;
          vec3 w = vec3(wrapX(aPos.x - uOffset), aPos.y, aPos.z) + p;
          vL = p; vN = normal; vW = w; vB = aBox; vCell = aCell;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: GLC + /* glsl */`
        uniform float uLit; uniform vec3 uBase; uniform vec3 uBaseDawn; uniform vec3 uBaseSun; uniform vec3 uSod; uniform vec3 uWarm; uniform vec3 uCool;
        varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec4 vB; varying float vCell;
        void main(){
          vec3 n = normalize(vN);
          float side = abs(n.x) > 0.5 ? 1.0 : 0.0;
          vec2 uv = side > 0.5 ? vec2(vL.z, vL.y) : vec2(vL.x, vL.y);
          vec2 g = uv / (vec2(0.62, 0.46) * vCell) + vec2(vB.w * 13.0, 0.0);
          vec2 fw = fwidth(g);
          vec2 id = floor(g); vec2 f = fract(g);
          float fk = side * 7.31;
          float r1 = h21(id + vB.w * 91.7 + fk);
          float r2 = h21(id.yx * 1.37 + vB.w * 17.1 + fk);
          float floorOn = step(0.25, h21(vec2(id.y, vB.w * 53.0 + fk)));
          float lit = step(r1, uLit) * floorOn;
          float shape = step(0.16, f.x) * step(f.x, 0.84) * step(0.2, f.y) * step(f.y, 0.8);
          float inRange = step(0.9, uv.y) * step(uv.y, vB.y - 0.5);
          vec3 tint = r2 < 0.66 ? uSod : (r2 < 0.9 ? uWarm : uCool);
          float flick = 1.0 - 0.6 * step(0.985, r2) * step(0.5, fract(uTime * 0.7 + r1 * 9.0));
          vec3 win = tint * (0.9 + 1.5 * r2) * lit * shape * flick;
          float aa = smoothstep(0.3, 1.1, max(fw.x, fw.y));
          vec3 avg = (uSod * 0.66 + uWarm * 0.24 + uCool * 0.10) * uLit * 0.75 * 1.65 * 0.41;
          win = mix(win, avg, aa) * inRange;
          vec3 base = mix(mix(uBase, uBaseDawn, uDawn), uBaseSun, uSun);
          vec3 col = base * (0.55 + 0.45 * clamp(vL.y / vB.y, 0.0, 1.0));
          float wall = step(n.y, 0.5);
          col += wall * win * (1.0 - 0.82 * uDawn) * (1.0 - 0.7 * uSun);
          col += wall * uSod * 0.035 * exp(-vL.y * 0.5) * (1.0 - uDawn);
          col += wall * uSunCol * 0.16 * uSun * max(dot(n, uSunDir), 0.0);
          col = mix(col, base * 0.7 + uSunCol * 0.06 * uSun, 1.0 - wall);
          gl_FragColor = vec4(fogIt(col, vW), 1.0);
        }`
    });
    const city = new THREE.Mesh(g, mat); city.frustumCulled = false;
    scene.add(city);
  }

  /* ---------- tower beacons ---------- */
  {
    const n = beacons.length / 4;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(beacons), 4));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U },
      vertexShader: GLC + /* glsl */`
        attribute vec4 aB; uniform float uDpr; varying float vBl; varying float vSeed;
        void main(){
          vec3 w = vec3(wrapX(aB.x - uOffset), aB.y, aB.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          float bl = pow(0.5 + 0.5 * sin(uTime * (1.4 + fract(aB.w * 7.0)) + aB.w * 40.0), 8.0);
          vBl = bl; vSeed = aB.w; gl_PointSize = (2.0 + 5.0 * bl) * uDpr;
        }`,
      fragmentShader: GLC + /* glsl */`
        varying float vBl; varying float vSeed;
        void main(){
          float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          vec3 c = mix(vec3(2.4, 0.25, 0.15), vec3(2.0, 2.0, 2.3), step(0.85, vSeed));
          gl_FragColor = vec4(c * a * (0.25 + vBl) * (1.0 - 0.6 * uDawn) * (1.0 - 0.6 * uSun), 1.0);
        }`
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false;
    scene.add(pts);
  }

  /* ---------- streetlights + traffic as motion-blurred bloom streaks ---------- */
  {
    const P = [], Cc = [], V = [];
    const lampRow = (z, y, sp, col, I, len, hgt) => { for (let x = 0; x < WL; x += sp) { P.push(x + WS, y, z); Cc.push(col.r, col.g, col.b, I * R(0.8, 1.15)); V.push(0, len, hgt, 0); } };
    lampRow(-9, 3.4, 7, COL.sod, 3.0, 0.35, 0.24);
    lampRow(-76, 5, MOBILE ? 28 : 14, COL.sod, 2.6, 0.6, 0.4);
    lampRow(-160, 9, MOBILE ? 56 : 28, COL.warm, 2.2, 1.2, 0.7);
    const carLane = (z, n, col, I, laneSpeed, sel) => { for (let i = 0; i < n; i++) { P.push(WS + rnd() * WL, 0.7, z); Cc.push(col.r, col.g, col.b, I * R(0.7, 1.2)); V.push(laneSpeed, 0.5, 0.13, sel); } };
    carLane(-27.5, Math.round(80 * Q), new THREE.Color(1, 0.94, 0.82), 2.6, 16, 1);
    carLane(-29.2, Math.round(70 * Q), new THREE.Color(1, 0.08, 0.04), 2.4, -11, 2);
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 4));
    g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(V), 4));
    g.instanceCount = P.length / 3;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U },
      vertexShader: GLC + /* glsl */`
        attribute vec3 aP; attribute vec4 aC; attribute vec4 aV;
        uniform float uSpeed; uniform vec2 uCars;
        varying vec2 vUv; varying vec4 vC; varying vec3 vW;
        void main(){
          float x = aP.x - uOffset;
          if (aV.w > 0.5 && aV.w < 1.5) x -= uCars.x;
          if (aV.w > 1.5) x += uCars.y;
          x = wrapX(x);
          float len = aV.y + abs(uSpeed + aV.x) * 0.075;
          vec3 w = vec3(x + position.x * len, aP.y + position.y * aV.z, aP.z);
          vUv = position.xy + 0.5; vC = aC; vW = w;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: GLC + /* glsl */`
        varying vec2 vUv; varying vec4 vC; varying vec3 vW;
        void main(){
          float ax = 1.0 - smoothstep(0.55, 1.0, abs(vUv.x - 0.5) * 2.0);
          float yy = (vUv.y - 0.5) * 2.0;
          float glow = exp(-yy * yy * 5.8) * 0.55 + exp(-yy * yy * 49.0) * 1.2;
          vec3 c = vC.rgb * vC.a * glow * ax;
          c *= exp(-length(vW - cameraPosition) * uFogD * 0.8) * (1.0 - 0.7 * uDawn) * (1.0 - 0.55 * uSun);
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const streaks = new THREE.Mesh(g, m); streaks.frustumCulled = false;
    scene.add(streaks);
  }

  /* ---------- ground ---------- */
  const groundMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uPortal: { value: 1e5 }, uExit: { value: 1e5 }, uG: { value: C('#05081a') }, uGD: { value: C('#2a3150') }, uSod: { value: COL.sod } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLC + /* glsl */`
      uniform float uPortal; uniform float uExit; uniform vec3 uG; uniform vec3 uGD; uniform vec3 uSod;
      varying vec3 vW;
      void main(){
        vec3 col = mix(uG, uGD, uDawn * 0.6) + uSunCol * 0.045 * uSun;
        float lx = (fract((vW.x + uOffset) / 7.0 + 0.5) - 0.5) * 7.0;
        float pool = exp(-lx * lx * 0.18) * exp(-pow((vW.z + 9.0) * 0.42, 2.0));
        col += uSod * pool * 0.22 * (1.0 - 0.85 * uDawn);
        float road = smoothstep(1.6, 1.2, abs(vW.z + 9.0));
        col *= 1.0 - road * 0.35;
        col += vec3(0.05, 0.035, 0.04) * exp(-pow((vW.z + 28.3) * 0.45, 2.0)) * (1.0 - uDawn);
        float streaky = h21(vec2(floor((vW.x + uOffset) * 0.15), floor(vW.z * 3.0)));
        col *= 0.85 + 0.3 * streaky;
        if (vW.x > uPortal && vW.x < uExit && vW.z > -3.2) col *= 0.12;
        gl_FragColor = vec4(fogIt(col, vW), 1.0);
      }`
  });
  {
    const g = new THREE.PlaneGeometry(2600, 1500); g.rotateX(-Math.PI / 2); g.translate(1000, 0, -190);
    const ground = new THREE.Mesh(g, groundMat); ground.frustumCulled = false;
    scene.add(ground);
  }

  /* ---------- catenary poles + wires ---------- */
  {
    const post = new THREE.BoxGeometry(0.16, 6.6, 0.16); post.translate(0, 3.3, 0);
    const arm = new THREE.BoxGeometry(0.09, 0.09, 2.9); arm.translate(0, 5.9, 1.4);
    const brace = new THREE.BoxGeometry(0.05, 0.05, 1.6); brace.rotateX(0.55); brace.translate(0, 5.35, 0.7);
    const merged = mergeGeometries([post, arm, brace]);
    const g = new THREE.InstancedBufferGeometry();
    g.index = merged.index; g.setAttribute('position', merged.attributes.position); g.setAttribute('normal', merged.attributes.normal);
    const xs = []; for (let x = 0; x < WL; x += 28) xs.push(x + WS + 3);
    g.setAttribute('aX', new THREE.InstancedBufferAttribute(new Float32Array(xs), 1));
    g.instanceCount = xs.length;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uSod: { value: COL.sod } },
      vertexShader: GLC + /* glsl */`
        attribute float aX; varying vec3 vW; varying vec3 vN;
        void main(){ vec3 w = vec3(wrapX(aX - uOffset), 0.0, -2.9) + position; vW = w; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: GLC + /* glsl */`
        uniform vec3 uSod; varying vec3 vW; varying vec3 vN;
        void main(){
          vec3 n = normalize(vN);
          vec3 col = vec3(0.006, 0.007, 0.014);
          col += vec3(0.05, 0.055, 0.075) * max(n.z, 0.0) * (1.0 - 0.5 * uDawn);
          col += uSod * 0.04 * max(-n.y, 0.0);
          col += vec3(0.03, 0.04, 0.07) * uDawn * (0.6 + 0.4 * max(n.y, 0.0));
          col += uSunCol * 0.05 * uSun * (0.4 + 0.6 * max(dot(n, uSunDir), 0.0));
          gl_FragColor = vec4(fogIt(col, vW), 1.0);
        }`
    });
    const poles = new THREE.Mesh(g, m); poles.frustumCulled = false;
    scene.add(poles);
    const wm = new THREE.MeshBasicMaterial({ color: 0x0b0e1a });
    [[6.15, -2.75], [5.65, -2.95]].forEach(([y, z]) => { const w = new THREE.Mesh(new THREE.BoxGeometry(2600, 0.03, 0.03), wm); w.position.set(1000, y, z); w.frustumCulled = false; scene.add(w); });
  }

  /* ---------- tunnel (tube + portal) ---------- */
  const TCY = 1.8, TCZ = 0.6, TR = 3.4;
  const tunnelMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...U, uPortal: groundMat.uniforms.uPortal, uExit: groundMat.uniforms.uExit, uExitGlow: { value: 0 }, uDH: { value: C('#f6c4a4') } },
    vertexShader: GLC + /* glsl */`
      uniform float uPortal; uniform float uExit; varying vec3 vW;
      void main(){ vec3 w = vec3(mix(uPortal, uExit, position.x + 0.5), ${TCY.toFixed(2)} + position.y * ${TR.toFixed(2)}, ${TCZ.toFixed(2)} + position.z * ${TR.toFixed(2)}); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: GLC + /* glsl */`
      uniform float uExit; uniform float uExitGlow; uniform vec3 uDH; varying vec3 vW;
      void main(){
        float x = vW.x + uOffset;
        vec2 q = vec2(vW.y - ${TCY.toFixed(2)}, vW.z - ${TCZ.toFixed(2)});
        float ang = atan(q.x, -q.y);
        float n = h21(vec2(floor(x * 2.0), floor(ang * 18.0)));
        vec3 col = vec3(0.016, 0.017, 0.022) * (0.8 + 0.4 * n);
        float seg = abs(fract(x / 3.5) - 0.5);
        col *= 0.75 + 0.25 * smoothstep(0.0, 0.03, 0.5 - seg);
        float lx = (fract(x / 7.0 + 0.5) - 0.5) * 7.0;
        float la = ang - 0.55;
        float lamp = step(abs(lx), 0.6) * step(abs(la), 0.045);
        col += vec3(0.92, 0.9, 0.84) * lamp;
        col += vec3(0.06, 0.06, 0.07) * exp(-lx * lx * 0.25 - la * la * 9.0);
        col = min(col, vec3(0.95));
        col += vec3(0.012) * step(abs(ang + 0.22), 0.012) + vec3(0.02, 0.012, 0.006) * step(abs(ang - 0.95), 0.02);
        float d = length(vW - cameraPosition);
        col *= exp(-d * 0.012);
        col += uDH * uExitGlow * 0.35 * exp(-max(uExit - vW.x, 0.0) * 0.03);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const tubeGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); tubeGeo.rotateZ(-Math.PI / 2);
  const tube = new THREE.Mesh(tubeGeo, tunnelMat); tube.frustumCulled = false; tube.visible = false;
  scene.add(tube);
  const portalGeo = new THREE.RingGeometry(TR, 70, 48, 1); portalGeo.rotateY(-Math.PI / 2); portalGeo.translate(0, TCY, TCZ);
  const portalMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, uSod: { value: COL.sod } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLC + /* glsl */`
      uniform vec3 uSod; varying vec3 vW;
      void main(){
        float hill = 8.0 + 7.0 * exp(-pow((vW.z + 22.0) / 26.0, 2.0)) + 2.0 * sin(vW.z * 0.21);
        if (vW.y > hill) discard;
        vec2 q = vec2(vW.y - ${TCY.toFixed(2)}, vW.z - ${TCZ.toFixed(2)});
        float r = length(q);
        vec3 col = vec3(0.012, 0.014, 0.024);
        col += vec3(0.03, 0.03, 0.04) * smoothstep(${(TR + 1.2).toFixed(2)}, ${TR.toFixed(2)}, r);
        col += uSod * 0.5 * exp(-pow(r - ${(TR + 0.8).toFixed(2)}, 2.0) * 8.0) * smoothstep(0.0, 1.0, q.x) * exp(-abs(q.y) * 0.6);
        gl_FragColor = vec4(fogIt(col, vW), 1.0);
      }`
  });
  const portal = new THREE.Mesh(portalGeo, portalMat); portal.visible = false;
  scene.add(portal);

  /* ---------- destination station ---------- */
  const station = new THREE.Group();
  const stWarm = []; // [material, night colour, sunrise colour]
  {
    const dark = new THREE.MeshBasicMaterial({ color: 0x0d1226 });
    const slabMat = new THREE.MeshBasicMaterial({ color: 0x1a2038 });
    stWarm.push([dark, dark.color.clone(), C('#2c2232')], [slabMat, slabMat.color.clone(), C('#5a4548')]);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(70, 1.0, 4.6), slabMat);
    slab.position.set(0, 0.5, -3.9); station.add(slab);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(70, 0.02, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.17, 0.06) }));
    edge.position.set(0, 1.02, -1.85); station.add(edge);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(70, 0.24, 5.6), dark);
    canopy.position.set(0, 4.7, -3.9); station.add(canopy);
    const lightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1.0, 0.92) });
    [-2.4, -4.2, -5.6].forEach(z => { const l = new THREE.Mesh(new THREE.BoxGeometry(66, 0.05, 0.14), lightMat); l.position.set(0, 4.56, z); station.add(l); });
    for (let x = -32; x <= 32; x += 8) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.7, 0.26), dark); c.position.set(x, 2.85, -5.7); station.add(c); }
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128;
    const drawSign = () => {
      const x = sc.getContext('2d');
      x.fillStyle = '#0b1230'; x.fillRect(0, 0, 512, 128);
      x.fillStyle = '#7188ff'; x.fillRect(0, 0, 14, 128);
      x.fillStyle = '#eef1ff'; x.font = (JA ? '400 62px ' : '400 70px ') + TX.serif; x.textBaseline = 'middle'; x.fillText(TX.stop, 112, 66);
      x.strokeStyle = '#ffa24a'; x.lineWidth = 6; x.beginPath(); x.arc(64, 56, 20, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#ffa24a'; x.beginPath(); x.moveTo(50, 70); x.lineTo(64, 98); x.lineTo(78, 70); x.fill();
    };
    drawSign();
    const signTex = new THREE.CanvasTexture(sc); signTex.colorSpace = THREE.SRGBColorSpace;
    if (document.fonts && document.fonts.load) document.fonts.load('400 70px "Instrument Serif"').then(() => { drawSign(); signTex.needsUpdate = true; }).catch(() => {});
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(-4, 3.75, -2.4); sign.rotation.y = -0.35; station.add(sign);
  }
  station.visible = false;
  scene.add(station);

  /* ---------- destination pin + light beam ---------- */
  const pinMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uVis: { value: 0 }, uDpr: U.uDpr, uTime: U.uTime, uCol: { value: COL.indigo } },
    vertexShader: `uniform float uDpr; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(34.0, 1400.0 / max(-mv.z, 1.0)) * uDpr; }`,
    fragmentShader: /* glsl */`
      uniform float uVis; uniform float uTime; uniform vec3 uCol;
      void main(){
        vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y;
        vec2 c = q - vec2(0.0, 0.22);
        float circ = length(c) - 0.46;
        float tail = max(abs(q.x) - (q.y + 0.86) * 0.4, max(-(q.y + 0.86), q.y - 0.22));
        float dd = min(circ, tail);
        float fill = smoothstep(0.05, -0.02, dd);
        float hole = smoothstep(0.2, 0.14, length(c));
        float glow = exp(-max(dd, 0.0) * 7.0) * (0.35 + 0.15 * sin(uTime * 3.0));
        vec3 col = uCol * 1.7 * fill * (1.0 - hole) + vec3(1.6, 1.5, 1.4) * hole * fill + uCol * glow;
        gl_FragColor = vec4(col * uVis, 1.0);
      }`
  });
  const pinGeo = new THREE.BufferGeometry(); pinGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
  const pin = new THREE.Points(pinGeo, pinMat); pin.frustumCulled = false; pin.renderOrder = 3;
  scene.add(pin);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uBase: { value: new THREE.Vector3() }, uH: { value: 180 }, uPx: { value: 3 * PR }, uRes: { value: new THREE.Vector2(1, 1) }, uVis: { value: 0 }, uCol: { value: COL.indigo } },
    vertexShader: /* glsl */`
      attribute float aS; attribute float aT; uniform vec3 uBase; uniform float uH; uniform float uPx; uniform vec2 uRes;
      varying float vT; varying float vS;
      void main(){ vec4 c = projectionMatrix * viewMatrix * vec4(uBase + vec3(0.0, aT * uH, 0.0), 1.0); c.x += aS * uPx / uRes.x * 2.0 * c.w; gl_Position = c; vT = aT; vS = aS; }`,
    fragmentShader: `uniform float uVis; uniform vec3 uCol; varying float vT; varying float vS; void main(){ float k = exp(-vS * vS * 3.0) * pow(1.0 - vT, 1.6); gl_FragColor = vec4(uCol * 1.5 * k * uVis, 1.0); }`
  });
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  beamGeo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1));
  beamGeo.setAttribute('aT', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1));
  beamGeo.setIndex([0, 1, 2, 2, 1, 3]);
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.frustumCulled = false; beam.renderOrder = 2;
  scene.add(beam);

  /* ---------- geofence: translucent dome + ground ring ---------- */
  const fenceU = { uVis: { value: 0 }, uFire: { value: 0 }, uTime: U.uTime, uCol: { value: COL.indigo }, uFireCol: { value: C('#ffb36b') } };
  const domeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: fenceU,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vL; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uVis; uniform float uFire; uniform float uTime; uniform vec3 uCol; uniform vec3 uFireCol;
      varying vec3 vW; varying vec3 vN; varying vec3 vL;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float fr = pow(1.0 - abs(dot(normalize(vN), V)), 3.0);
        float lat = clamp(vL.y, 0.0, 1.0);
        float sc = fract(lat * 6.0 - uTime * 0.12);
        float scan = smoothstep(0.0, 0.03, sc) * smoothstep(0.1, 0.03, sc);
        float a16 = atan(vL.z, vL.x) / 6.2831853 * 16.0;
        float m = abs(fract(a16) - 0.5);
        float mer = smoothstep(0.5 - fwidth(a16) * 1.5, 0.5, m);
        float base = exp(-lat * 16.0);
        float pulse = uFire * (0.5 + 0.5 * sin(uTime * 4.0));
        vec3 c = mix(uCol, uFireCol, uFire) * (fr * 0.6 + scan * 0.16 + base * 0.9 + mer * 0.07 + 0.012 + pulse * 0.08);
        c *= mix(1.0, 0.55, clamp(length(vW - cameraPosition) / 900.0, 0.0, 1.0));
        gl_FragColor = vec4(c * uVis, 1.0);
      }`
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, MOBILE ? 40 : 64, MOBILE ? 16 : 24, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.renderOrder = 1; dome.frustumCulled = false;
  scene.add(dome);
  const discGeo = new THREE.CircleGeometry(1, MOBILE ? 72 : 128); discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: fenceU,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uVis; uniform float uFire; uniform float uTime; uniform vec3 uCol; uniform vec3 uFireCol; varying vec2 vP;
      void main(){
        float r = length(vP);
        float edge = smoothstep(1.0 - max(0.025, fwidth(r) * 2.5), 1.0, r);
        float w = fract(uTime * 0.22);
        float sonar = exp(-abs(r - w) * 40.0) * (1.0 - w);
        vec3 c = mix(uCol, uFireCol, uFire) * (edge * 1.5 + sonar * 0.45 + 0.03);
        gl_FragColor = vec4(c * uVis, 1.0);
      }`
  });
  const disc = new THREE.Mesh(discGeo, discMat); disc.renderOrder = 1; disc.frustumCulled = false;
  scene.add(disc);

  /* ---------- the phone in your hand ---------- */
  const SCR_W = 0.462, SCR_H = 1.0;
  function screenFallback(kind) {
    const c = document.createElement('canvas'); c.width = 416; c.height = 900;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#141c44'); g.addColorStop(1, '#05081a');
    x.fillStyle = g; x.fillRect(0, 0, 416, 900);
    x.fillStyle = '#000'; x.beginPath(); x.roundRect ? x.roundRect(107, 12, 215, 34, 17) : x.rect(107, 12, 215, 34); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#eef1ff';
    if (kind === 'wake') {
      x.font = JA ? '600 26px ' + TX.sans : '600 26px Inter, sans-serif'; x.fillText(TX.approaching, 208, 380);
      x.font = JA ? '400 64px ' + TX.serif : '400 64px Georgia, serif'; x.fillText(TX.stop, 208, 450);
      x.fillStyle = '#7188ff'; x.beginPath(); x.roundRect ? x.roundRect(60, 760, 296, 70, 35) : x.rect(60, 760, 296, 70); x.fill();
    } else {
      x.font = '300 96px Inter, sans-serif'; x.fillText('6:42', 208, 250);
      x.fillStyle = 'rgba(20,26,56,.92)'; x.beginPath(); x.roundRect ? x.roundRect(24, 640, 368, 150, 28) : x.rect(24, 640, 368, 150); x.fill();
      x.fillStyle = '#a7b3ff'; x.font = '600 22px Inter, sans-serif'; x.fillText('Train Nap', 208, 690);
      x.fillStyle = '#eef1ff'; x.font = '400 50px Georgia, serif'; x.fillText('≈ 1.2 km', 208, 750);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const screenMat = new THREE.ShaderMaterial({
    transparent: true, toneMapped: false,
    uniforms: { tA: { value: screenFallback('live') }, tB: { value: screenFallback('wake') }, uMix: { value: 0 }, uGlow: { value: 0 }, uCol: { value: COL.indigo }, uMask: { value: 0 }, uWarm: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform float uGlow; uniform vec3 uCol; uniform float uMask; uniform float uWarm; varying vec2 vUv;
      float sdRB(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main(){
        vec2 p = (vUv - 0.5) * vec2(${SCR_W.toFixed(3)}, 1.0);
        float d = sdRB(p, vec2(${(SCR_W / 2).toFixed(3)}, 0.5), 0.058);
        float a = 1.0 - smoothstep(-0.002, 0.002, d);
        if (a <= 0.0) discard;
        vec3 a0 = texture2D(tA, vUv).rgb;
        float inM = step(0.25, vUv.x) * step(vUv.x, 0.784) * step(0.944, vUv.y) * step(vUv.y, 0.991);
        a0 = mix(a0, texture2D(tA, vec2(0.04, 0.985)).rgb, inM * uMask); // hide the drawn island while the 3D pill takes over
        vec3 c = mix(a0, texture2D(tB, vUv).rgb, uMix) * 0.78;
        c *= mix(vec3(1.0), vec3(1.0, 0.92, 0.82), uWarm);
        c += smoothstep(0.32, 0.0, abs(vUv.x - vUv.y * 0.55 - 0.08)) * 0.02;
        c += uCol * uGlow * 0.04;
        gl_FragColor = vec4(min(c, vec3(0.8)), a);
      }`
  });
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const loadTex = (url, key) => loader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, maxAniso); screenMat.uniforms[key].value = t; if (RM) renderStill(); }, undefined, () => {});
  loadTex('/apps/assets/train-nap-live.png', 'tA');
  loadTex('/apps/assets/train-nap-wake.png', 'tB');

  const phone = new THREE.Group();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2e3d, metalness: 0.85, roughness: 0.3, envMap: env, envMapIntensity: 0.55, emissive: COL.indigo, emissiveIntensity: 0 });
  {
    const w = 0.5, h = 1.03, r = 0.075, sh = new THREE.Shape();
    sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2);
    sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 10 });
    bg.center();
    phone.add(new THREE.Mesh(bg, bodyMat));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H), screenMat);
    scr.position.z = 0.0295; scr.renderOrder = 6; phone.add(scr);
  }

  /* ---------- Dynamic Island: a 3D pill that lifts off the screen and expands (from "Dream Ride") ---------- */
  // Collapsed size/position match the island drawn in train-nap-live.png (x 107–322, y 12–46 of 416×900).
  const ISL = { x: (214.5 / 416 - 0.5) * SCR_W, top: 0.5 - 12 / 900, w0: 215 / 416 * SCR_W, h0: 34 / 900, w1: 0.4, h1: 0.112, z: 0.0295 };
  const PD = 0.01;
  const pill = new THREE.Group(); pill.position.set(ISL.x, ISL.top - ISL.h0 / 2, ISL.z + PD / 2 + 0.0006); phone.add(pill);
  const pillMat = new THREE.MeshStandardMaterial({ color: 0x030308, metalness: 0, roughness: 0.34, envMap: env, envMapIntensity: 0.6 }); // soft sheen, no bloom sparkle
  const capGeo = new THREE.CylinderGeometry(0.5, 0.5, PD, 40);
  const capL = new THREE.Mesh(capGeo, pillMat), capR = new THREE.Mesh(capGeo, pillMat);
  capL.rotation.x = capR.rotation.x = Math.PI / 2;
  const pillMid = new THREE.Mesh(new THREE.BoxGeometry(1, 1, PD), pillMat);
  pill.add(capL, capR, pillMid);
  const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 286;
  const pctx = pc.getContext('2d');
  const pillTex = new THREE.CanvasTexture(pc); pillTex.colorSpace = THREE.SRGBColorSpace; pillTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  let pillLabel = '';
  function drawPill(label) {
    pillLabel = label;
    const g = pctx; g.clearRect(0, 0, 1024, 286);
    g.fillStyle = '#7188ff'; g.beginPath(); g.arc(140, 143, 78, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; rrect(g, 104, 92, 72, 86, 16); g.fill();
    g.fillStyle = '#7188ff'; rrect(g, 115, 104, 50, 30, 6); g.fill();
    g.beginPath(); g.arc(122, 160, 7, 0, Math.PI * 2); g.arc(158, 160, 7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(112, 186); g.lineTo(100, 204); g.moveTo(168, 186); g.lineTo(180, 204); g.stroke();
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#e8ebff'; g.font = '600 46px ' + TX.sans; g.fillText(TX.toStop, 250, 128);
    g.fillStyle = '#a3abd0'; g.font = '500 34px ' + TX.sans; g.fillText(TX.approx, 250, 180);
    g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.font = '700 92px Inter, system-ui, sans-serif'; g.fillText(label, 984, 176);
    pillTex.needsUpdate = true;
  }
  drawPill('7.5 km');
  if (document.fonts && document.fonts.load) document.fonts.load('700 92px Inter').then(() => drawPill(pillLabel)).catch(() => {});
  const pillFaceMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { tMap: { value: pillTex }, uOp: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uOp; varying vec2 vUv; void main(){ vec4 t = texture2D(tMap, vUv); gl_FragColor = vec4(min(t.rgb * 0.85, vec3(0.8)), t.a * uOp); }` // stays under the bloom threshold
  });
  const pillFace = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38 * 286 / 1024), pillFaceMat);
  pillFace.position.z = PD / 2 + 0.0008; pillFace.renderOrder = 7; pill.add(pillFace);
  function layoutPill(e) {
    const ec = clamp(e, 0, 1.08);
    const w = lerp(ISL.w0, ISL.w1, e), h = lerp(ISL.h0, ISL.h1, ec);
    pill.position.y = ISL.top - h / 2;
    pillMid.scale.set(Math.max(0.001, w - h), h, 1);
    capL.scale.set(h, 1, h); capR.scale.set(h, 1, h);
    capL.position.x = -(w - h) / 2; capR.position.x = (w - h) / 2;
    pillFace.scale.setScalar(clamp(h / ISL.h1, 0.3, 1.05));
  }
  layoutPill(0); pill.visible = false;
  const rippleMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uQuiet: { value: 0 }, uLoud: { value: 0 }, uReady: { value: 0 }, uIndigo: { value: COL.indigoHot }, uSod: { value: COL.sod } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uQuiet; uniform float uLoud; uniform float uReady; uniform vec3 uIndigo; uniform vec3 uSod; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0;
        vec2 q = abs(p) - vec2(0.13, 0.29);
        float r = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        vec3 col = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float ph = fract(uTime * 0.42 + float(i) * 0.25); float rr = 0.03 + ph * 0.6;
          col += uIndigo * (exp(-abs(r - rr) * 70.0) * 0.9 + exp(-abs(r - rr) * 14.0) * 0.22) * (1.0 - ph) * (1.0 - ph) * uQuiet;
        }
        for (int i = 0; i < 3; i++) {
          float ph = fract(uTime * 1.05 + float(i) / 3.0); float rr = 0.03 + ph * 0.7;
          col += mix(uSod, vec3(1.0, 0.92, 0.8), 0.35) * (exp(-abs(r - rr) * 42.0) * 2.2 + exp(-abs(r - rr) * 9.0) * 0.5) * (1.0 - ph) * uLoud;
        }
        float pulse = pow(0.5 + 0.5 * sin(uTime * 9.0), 3.0);
        col += uSod * exp(-max(r, 0.0) * 7.0) * uLoud * (0.35 + 0.8 * pulse);
        col += uIndigo * exp(-abs(r - 0.035) * 30.0) * uReady * 0.9;
        col *= smoothstep(1.0, 0.72, length(p));
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const ripple = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), rippleMat);
  ripple.position.z = -0.036; ripple.renderOrder = 10; phone.add(ripple);
  const timerMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uVis: { value: 0 }, uProg: { value: 1 }, uSec: { value: 0 }, uIndigo: { value: COL.indigoHot }, uSod: { value: COL.sod } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uVis; uniform float uProg; uniform float uSec; uniform vec3 uIndigo; uniform vec3 uSod; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
        float a = atan(p.x, p.y); float u = fract(a / 6.2831853 + 1.0);
        float rd = abs(r - 0.8);
        float track = exp(-rd * 90.0) * 0.16;
        float on = 1.0 - smoothstep(uProg - 0.004, uProg + 0.004, u);
        vec3 ac = mix(uSod, uIndigo, 0.75 + 0.25 * uProg);
        float tk = smoothstep(0.97, 1.0, cos(a * 12.0)) * exp(-abs(r - 0.9) * 60.0);
        vec2 hp = 0.8 * vec2(sin(uSec * 6.2831853), cos(uSec * 6.2831853));
        float head = exp(-length(p - hp) * 24.0);
        vec3 col = uIndigo * track * 0.7 + ac * exp(-rd * 70.0) * on * 0.85 + uIndigo * tk * 0.35 + uIndigo * head * 0.8;
        gl_FragColor = vec4(min(col, vec3(0.8)) * uVis, 1.0);
      }`
  });
  const timerRing = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), timerMat);
  timerRing.position.z = -0.034; timerRing.renderOrder = 9; phone.add(timerRing);
  phone.visible = false;
  camera.add(phone);

  /* ---------- carriage window: frame + glass reflection (camera space) ---------- */
  const reflTex = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512);
    x.shadowColor = 'rgba(200,210,255,1)'; x.shadowBlur = 28;
    x.fillStyle = 'rgba(215,222,255,.95)';
    x.beginPath(); x.moveTo(0, 30); x.lineTo(1024, 58); x.lineTo(1024, 70); x.lineTo(0, 46); x.fill();
    x.globalAlpha = 0.6; x.beginPath(); x.moveTo(0, 96); x.lineTo(1024, 110); x.lineTo(1024, 116); x.lineTo(0, 104); x.fill();
    x.globalAlpha = 1; x.shadowBlur = 0;
    x.strokeStyle = 'rgba(150,160,205,.5)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, 132); x.lineTo(1024, 142); x.stroke();
    for (let i = 0; i < 9; i++) { const sx = 60 + i * 118; x.beginPath(); x.moveTo(sx, 134 + i); x.lineTo(sx, 168 + i); x.stroke(); x.beginPath(); x.arc(sx, 180 + i, 12, 0, Math.PI * 2); x.stroke(); }
    x.strokeStyle = 'rgba(110,122,170,.38)'; x.lineWidth = 4;
    for (let i = 0; i < 3; i++) { x.strokeRect(70 + i * 330, 210, 270, 140); }
    x.fillStyle = 'rgba(70,82,130,.55)';
    for (let i = 0; i < 5; i++) { x.beginPath(); x.roundRect ? x.roundRect(20 + i * 210, 392, 180, 130, 24) : x.rect(20 + i * 210, 392, 180, 130); x.fill(); }
    x.strokeStyle = 'rgba(180,190,230,.45)'; x.lineWidth = 7; x.beginPath(); x.moveTo(690, 70); x.lineTo(700, 512); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const frameMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAspect: { value: 1 }, uOver: { value: 1.04 }, uHole: { value: new THREE.Vector4(0, 0.08, 1, 0.7) }, uRad: { value: 0.09 }, uRefl: { value: 0.1 }, uTunnel: { value: 0 }, uDawn: U.uDawn, uSun: U.uSun, uSway: { value: new THREE.Vector2() }, tRefl: { value: reflTex } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uAspect; uniform float uOver; uniform vec4 uHole; uniform float uRad; uniform float uRefl; uniform float uTunnel; uniform float uDawn; uniform float uSun; uniform vec2 uSway; uniform sampler2D tRefl;
      varying vec2 vUv;
      float sdRB(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main(){
        vec2 p = (vUv - 0.5) * 2.0 * uOver * vec2(uAspect, 1.0);
        vec2 hp = p - uHole.xy;
        float d = sdRB(hp, uHole.zw, uRad);
        float aa = fwidth(d) * 1.2;
        vec2 ruv = vec2(hp.x / uHole.z, hp.y / uHole.w) * 0.5 + 0.5 + uSway * 0.03;
        vec3 refl = texture2D(tRefl, ruv).rgb * uRefl;
        float inner = smoothstep(0.0, -0.14, d);
        float ga = mix(0.4, 0.1, inner) + 0.06 * uTunnel;
        vec3 gsrc = refl / ga;
        float sillTop = uHole.y - uHole.w;
        vec3 panel = vec3(0.012, 0.015, 0.03) + vec3(0.016, 0.018, 0.03) * smoothstep(-1.0, 1.0, p.y);
        panel += vec3(0.05, 0.055, 0.085) * smoothstep(sillTop, sillTop - 0.012, p.y) * smoothstep(sillTop - 0.12, sillTop - 0.035, p.y);
        panel *= 0.9 + 0.1 * sin(p.x * 3.0 + p.y * 2.0);
        float gasket = smoothstep(0.0, 0.004, d) * (1.0 - smoothstep(0.014, 0.02, d));
        float bevel = exp(-pow((d - 0.027) / 0.006, 2.0));
        vec3 fcol = panel * (1.0 - gasket * 0.85) + vec3(0.085, 0.095, 0.15) * bevel * (0.6 + 0.4 * smoothstep(-0.5, 0.8, p.y));
        fcol += vec3(0.025, 0.035, 0.065) * uDawn;
        fcol += vec3(0.11, 0.06, 0.03) * uSun * (0.45 + 0.55 * smoothstep(-1.2, 1.2, p.x)) * (0.7 + 0.3 * smoothstep(-1.0, 1.0, p.y));
        float inside = 1.0 - smoothstep(-aa, aa, d);
        gl_FragColor = mix(vec4(fcol, 1.0), vec4(gsrc, ga), inside);
      }`
  });
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), frameMat);
  frame.renderOrder = 5; frame.frustumCulled = false;
  camera.add(frame);

  /* ---------- layout ---------- */
  const L = { vw: 1, vh: 1, pd: 0.8, yaw: 60 * DEG, pitch: 0, mob: false, a: null, b: null, c: null };
  function layout() {
    const W = innerWidth, H = innerHeight, aspect = W / H;
    L.mob = W < 768;
    let vfov = 2 * Math.atan(Math.tan(37 * DEG) / aspect);
    vfov = clamp(vfov, 42 * DEG, 68 * DEG);
    camera.fov = vfov / DEG; camera.aspect = aspect; camera.updateProjectionMatrix();
    const th = Math.tan(vfov / 2), tw = th * aspect;
    L.yaw = Math.PI / 2 - Math.atan((L.mob ? 0.34 : 0.56) * tw);
    L.pitch = -Math.atan((L.mob ? 0.2 : 0.12) * th);
    renderer.setSize(W, H, false); composer.setSize(W, H);
    beamMat.uniforms.uRes.value.set(W * PR, H * PR);
    const fd = 1.0, over = 1.04;
    frame.scale.set(2 * tw * fd * over, 2 * th * fd * over, 1); frame.position.set(0, 0, -fd);
    frameMat.uniforms.uAspect.value = aspect; frameMat.uniforms.uOver.value = over;
    if (L.mob) { frameMat.uniforms.uHole.value.set(0, 0.04, aspect - 0.05, 0.76); frameMat.uniforms.uRad.value = 0.07; }
    else { frameMat.uniforms.uHole.value.set(0, 0.08, aspect - 0.075, 0.7); frameMat.uniforms.uRad.value = 0.09; }
    L.vh = 2 * th * L.pd; L.vw = L.vh * aspect;
    const vh = L.vh;
    // Phone placement is solved in NDC: project the rotated phone's bounding box through the
    // camera frustum and shift it until it sits inside the requested margins (6% of the viewport).
    const M = 0.12; // 6% margin, expressed in NDC units (NDC spans 2)
    if (L.mob) {
      L.a = fitPose({ rx: -0.1, ry: -0.32, rz: 0.06, sc: 0.25 * vh / 1.03 }, { right: 1 - M, top: 1 - 0.42 }, th, tw);
      L.b = fitPose({ rx: -0.04, ry: -0.18, rz: 0.02, sc: 0.32 * vh / 1.03 }, { centerX: true, top: 1 - 0.42 }, th, tw);
    } else {
      L.a = fitPose({ rx: -0.14, ry: -0.4, rz: 0.06, sc: 0.4 * vh / 1.03 }, { right: 1 - M, bottom: -1 + M }, th, tw);
      L.b = fitPose({ rx: -0.05, ry: -0.26, rz: 0.02, sc: 0.54 * vh / 1.03 }, { right: 1 - M * 2.2, bottom: -1 + M }, th, tw);
    }
    // Pose C: Dynamic Island close-up for "Distance at a glance". The phone is lifted toward the eye,
    // big enough to overflow the bottom edge, with the island pinned high in the free half of the screen
    // (right of the step card on desktop, centred above the card on mobile).
    if (L.mob) {
      const wPx = 0.62 * W;
      L.c = placeAt({ rx: -0.05, ry: -0.1, rz: 0.0, sc: wPx / W * L.vw / 0.5 }, 0, 0.44, ISL.x, ISL.top - ISL.h1 / 2, th, tw);
    } else {
      const wrapL = (W - Math.min(1200, W - 40)) / 2, cardR = wrapL + Math.min(450, W - 40) + 28;
      const avail = Math.max(140, W - cardR - 0.05 * W);
      const wPx = Math.min(1.12 * H * 0.5 / 1.03, avail);
      L.c = placeAt({ rx: -0.06, ry: -0.26, rz: 0.02, sc: wPx / W * L.vw / 0.5 }, (cardR + avail / 2) / W * 2 - 1, 0.4, ISL.x, ISL.top - ISL.h1 / 2, th, tw);
    }
  }
  const _fv = new THREE.Vector3(), _fe = new THREE.Euler(), _fq = new THREE.Quaternion();
  function phoneBounds(p) {
    _fe.set(p.rx, p.ry, p.rz); _fq.setFromEuler(_fe);
    const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    for (const ix of [-1, 1]) for (const iy of [-1, 1]) for (const iz of [-1, 1]) {
      _fv.set(ix * 0.258, iy * 0.523, iz * 0.03).multiplyScalar(p.sc).applyQuaternion(_fq);
      _fv.x += p.x; _fv.y += p.y; _fv.z -= L.pd;
      _fv.applyMatrix4(camera.projectionMatrix);
      b.minX = Math.min(b.minX, _fv.x); b.maxX = Math.max(b.maxX, _fv.x);
      b.minY = Math.min(b.minY, _fv.y); b.maxY = Math.max(b.maxY, _fv.y);
    }
    return b;
  }
  function placeAt(p, nx, ny, lx, ly, th, tw) {
    // shift the pose so the local point (lx, ly) on the phone face projects to NDC (nx, ny)
    p.x = 0; p.y = 0;
    _fe.set(p.rx, p.ry, p.rz); _fq.setFromEuler(_fe);
    for (let it = 0; it < 5; it++) {
      _fv.set(lx, ly, 0.03).multiplyScalar(p.sc).applyQuaternion(_fq);
      _fv.x += p.x; _fv.y += p.y; _fv.z -= L.pd;
      _fv.applyMatrix4(camera.projectionMatrix);
      p.x += (nx - _fv.x) * L.pd * tw; p.y += (ny - _fv.y) * L.pd * th;
    }
    return p;
  }
  function fitPose(p, t, th, tw) {
    p.x = 0; p.y = 0;
    for (let it = 0; it < 4; it++) {
      let b = phoneBounds(p);
      // shrink if the phone cannot fit vertically inside the margins
      const room = (t.bottom != null ? 1 - 0.3 - t.bottom : t.top - (-1 + 0.5));
      if (b.maxY - b.minY > room) { p.sc *= room / (b.maxY - b.minY); b = phoneBounds(p); }
      const dx = t.centerX ? -(b.maxX + b.minX) / 2 : t.right - b.maxX;
      const dy = t.bottom != null ? t.bottom - b.minY : t.top - b.maxY;
      p.x += dx * L.pd * tw; p.y += dy * L.pd * th;
    }
    return p;
  }

  /* ---------- per-frame choreography ---------- */
  const portalAt = s => s < 4.3 ? 1e5 : s < 4.85 ? lerp(130, -6, (s - 4.3) / 0.55) : -6 - (s - 4.85) * 60;
  const exitAt = s => { if (s < 5.9) return 2500; if (s < 6.6) { const t = 1 - (s - 5.9) / 0.7; return -6 + 1206 * t * t; } return -6 - (s - 6.6) * 60; };
  let s = TN.s || 0, prevSx = TN.sxAt(s), speed = 24, offset = 0, carA = 0, carB = 0, time = 0;
  let rCur = TN.radius / 10, wasFired = false, fireT = 0, wasStale = false, staleT = 0;
  let pillX = 0, pillV = 0;
  const fmtD = m => m >= 995 ? (Math.round(m / 100) / 10).toFixed(1) + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m';
  const _sun = new THREE.Vector3();
  function update(dt, forceS) {
    time += dt;
    U.uTime.value = time % 2000;
    const target = forceS != null ? forceS : TN.s;
    // frame-rate-independent damping; big jumps (> ~1 section) snap most of the way so
    // intermediate states (tunnel, etc.) are not replayed on the way
    if (forceS == null && Math.abs(target - s) > 1) s = target - Math.sign(target - s) * 0.3;
    s = forceS != null ? forceS : s + (target - s) * (1 - Math.exp(-dt * 6));
    const sx = TN.sxAt(s);
    const dS = prevSx - sx; prevSx = sx;
    const arrive = smooth(7.5, 7.97, s);
    const vBase = 24 * (1 - 0.45 * smooth(6.6, 7.3, s)) * (1 - arrive);
    const sv = dt > 0 ? clamp(dS / dt * 0.6, -20, 50) : 0;
    speed += (vBase + sv - speed) * (dt > 0 ? 1 - Math.exp(-dt * 3) : 0);
    offset = ((offset + speed * dt) % WL + WL) % WL;
    carA = (carA + dt * 16) % WL; carB = (carB + dt * 11) % WL;
    U.uOffset.value = offset; U.uSpeed.value = speed; U.uCars.value.set(carA, carB);

    // Light: first light after the tunnel (proof), then the sun comes up as the train pulls in (CTA, s 7.5 → 8).
    const SR = smooth(7.5, 7.98, s);
    const D = 0.72 * smooth(6.35, 7.15, s) + 0.28 * SR;
    U.uDawn.value = D; U.uLit.value = 0.42 * (1 - 0.75 * D) * (1 - 0.6 * SR);
    U.uSun.value = smooth(7.5, 7.85, s);
    _sun.set(1, lerp(-0.05, 0.12, SR), L.mob ? 0.12 : -0.12).normalize();
    U.uSunDir.value.copy(_sun);
    U.uFogCol.value.lerpColors(COL.fogN, COL.fogD, D).lerp(COL.fogS, U.uSun.value); U.uFogD.value = lerp(lerp(0.002, 0.0016, D), 0.0019, SR);
    scene.fog.color.copy(U.uFogCol.value); scene.fog.density = U.uFogD.value;
    for (const [m, c0, c1] of stWarm) m.color.lerpColors(c0, c1, U.uSun.value);

    const pX = portalAt(s), eX = exitAt(s);
    groundMat.uniforms.uPortal.value = pX; groundMat.uniforms.uExit.value = eX;
    tunnelMat.uniforms.uExitGlow.value = smooth(6.05, 6.5, s);
    tube.visible = s >= 4.3 && s < 6.85;
    portal.visible = pX > -8 && pX < 2000; portal.position.x = pX;
    const inT = smooth(4.72, 4.9, s) * (1 - smooth(6.45, 6.65, s));

    station.position.x = sx; station.visible = sx < 900;
    const pinVis = smooth(0.55, 0.95, s) * (1 - smooth(7.55, 7.85, s));
    pin.position.set(sx, 12, -4); pinMat.uniforms.uVis.value = pinVis;
    beamMat.uniforms.uBase.value.set(sx, 0, -4); beamMat.uniforms.uVis.value = pinVis * (1 - 0.5 * D);
    rCur += (TN.radius / 10 - rCur) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 1);
    dome.position.set(sx, 0, -4); dome.scale.setScalar(rCur);
    disc.position.set(sx, 0.05, -4); disc.scale.setScalar(rCur);

    const fired = TN.fired(s);
    if (fired && !wasFired) fireT = time;
    wasFired = fired;
    const since = fired ? time - fireT : 0;
    fenceU.uVis.value = (0.3 * smooth(0.6, 1.0, s) + 0.7 * smooth(6.5, 7.0, s)) * (1 - 0.4 * arrive);
    fenceU.uFire.value = fired ? smooth(0, 0.6, since) : 0;

    const stale = TN.stale(s);
    if (stale && !wasStale) staleT = time;
    wasStale = stale;

    // phone
    const Pv = smooth(1.1, 1.42, s), Cv = smooth(7.55, 7.95, s); // phone fully in hand before 'Distance at a glance' enters
    // Dynamic Island close-up while step 2 'Distance at a glance' is on screen (card centred at s = 2)
    const I = band(1.4, 1.8, 2.25, 2.6, s);
    phone.visible = Pv > 0.002;
    const loudMode = TN.mode === 'loud';
    let quiet = Math.max(band(2.45, 2.8, 4.4, 4.65, s), fired ? smooth(0, 0.4, since) * (1 - 0.55 * Cv) : 0);
    let loud = Math.max(band(3.5, 3.85, 4.4, 4.65, s), fired && loudMode ? smooth(2.2, 2.8, since) * (1 - 0.45 * Cv) : 0);
    const ready = band(5.55, 5.9, 6.4, 6.6, s);
    rippleMat.uniforms.uQuiet.value = quiet; rippleMat.uniforms.uLoud.value = loud; rippleMat.uniforms.uReady.value = ready;
    timerMat.uniforms.uVis.value = band(4.6, 4.9, 6.45, 6.75, s);
    timerMat.uniforms.uProg.value = stale ? clamp(1 - (time - staleT) / 360, 0, 1) : 1;
    timerMat.uniforms.uSec.value = (time - staleT) % 1;
    screenMat.uniforms.uMix.value = Math.max(fired ? smooth(0.3, 1.0, since) : 0, Cv);
    screenMat.uniforms.uGlow.value = ready;
    screenMat.uniforms.uMask.value = smooth(0.0, 0.12, I);
    screenMat.uniforms.uWarm.value = 0.6 * U.uSun.value;
    bodyMat.emissive.copy(COL.indigo).lerp(COL.sunWarm, U.uSun.value);
    bodyMat.emissiveIntensity = ready * 0.14 + loud * 0.05 + U.uSun.value * 0.05;

    // island pill: springy expansion (sub-stepped so a 0.1 s frame stays stable)
    const pT = smooth(0.35, 0.85, I);
    if (RM || !(dt > 0)) { pillX = pT; pillV = 0; }
    else for (let rem = dt; rem > 1e-5; rem -= 1 / 60) { const h = Math.min(rem, 1 / 60); pillV += ((pT - pillX) * 70 - pillV * 11) * h; pillX += pillV * h; }
    const pe = clamp(pillX, 0, 1.08);
    pill.visible = I > 0.001 || pe > 0.002;
    if (pill.visible) {
      layoutPill(pe);
      const ec = clamp(pe, 0, 1);
      pill.scale.setScalar(lerp(1, L.mob ? 1.25 : 1.1, ec));
      pill.position.z = ISL.z + PD / 2 + 0.0006 + 0.05 * ec; // lifts off the glass toward you
      pillFaceMat.uniforms.uOp.value = smooth(0.62, 1.0, pe);
      const lbl = fmtD(TN.dist(sx) * 10);
      if (lbl !== pillLabel && pillFaceMat.uniforms.uOp.value > 0.01) drawPill(lbl);
    }

    const a0 = L.a, b = L.b, cc = L.c, Ie = I * I * (3 - 2 * I);
    const a = { x: lerp(a0.x, cc.x, Ie), y: lerp(a0.y, cc.y, Ie), rx: lerp(a0.rx, cc.rx, Ie), ry: lerp(a0.ry, cc.ry, Ie), rz: lerp(a0.rz, cc.rz, Ie), sc: lerp(a0.sc, cc.sc, Ie) };
    const buzz = (quiet * 0.0012 * (Math.sin(time * 7.5) > 0.2 ? 1 : 0) + loud * 0.0038) * L.vh;
    const jx = dt > 0 ? (Math.random() - 0.5) * buzz : 0, jy = dt > 0 ? (Math.random() - 0.5) * buzz : 0;
    const bob = Math.sin(time * 1.25) * 0.004 * L.vh;
    phone.position.set(lerp(a.x, b.x, Cv) + jx, lerp(a.y, b.y, Cv) - (1 - Pv) * L.vh * 0.8 + bob + jy, -L.pd);
    phone.rotation.set(lerp(a.rx, b.rx, Cv) - (1 - Pv) * 0.7 + Math.sin(time * 0.9) * 0.012, lerp(a.ry, b.ry, Cv), lerp(a.rz, b.rz, Cv));
    phone.scale.setScalar(lerp(a.sc, b.sc, Cv));

    // carriage sway, rail joints, tunnel dive
    const swayA = (0.55 + 0.45 * clamp(speed / 24, 0, 1.5)) * (1 - 0.9 * arrive);
    const k = (offset % 14) / 14;
    const joint = -Math.exp(-k * 30) * 0.012 * clamp(speed / 24, 0, 1.5);
    const sw1 = Math.sin(time * 1.3), sw2 = Math.sin(time * 2.1 + 1.2);
    camera.position.set(sw1 * 0.006 * swayA, 1.6 + sw2 * 0.005 * swayA + joint, Math.sin(time * 0.7) * 0.004 * swayA);
    const dive = -0.07 * band(4.35, 4.6, 4.75, 4.95, s) + 0.035 * band(6.2, 6.4, 6.55, 6.8, s);
    camera.rotation.set(L.pitch + dive + sw2 * 0.0015 * swayA, -L.yaw + 0.03 * smooth(6.6, 7.2, s), Math.sin(time * 0.83) * 0.006 * swayA);
    frameMat.uniforms.uSway.value.set(sw1 * swayA, sw2 * swayA);
    frameMat.uniforms.uRefl.value = (0.1 + 0.18 * inT) * (1 - 0.7 * D);
    frameMat.uniforms.uTunnel.value = inT;
    if (bloom) bloom.strength = BLOOM * (1 - 0.35 * inT) + loud * 0.2;
  }

  /* ---------- loop, visibility, events ---------- */
  let running = false, last = 0, sceneVisible = true;
  function frame_(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    update(dt);
    composer.render();
    if (sceneVisible && !document.hidden) requestAnimationFrame(frame_); else running = false;
  }
  function start() {
    if (RM || running || document.hidden || !sceneVisible) return;
    running = true; last = performance.now(); requestAnimationFrame(frame_);
  }
  function renderStill() { update(0, 0); composer.render(); }
  layout();
  let rsT = 0;
  addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { layout(); if (RM) renderStill(); else start(); }, 120); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  if ('IntersectionObserver' in window) {
    const vis = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); });
      sceneVisible = vis.size > 0;
      if (sceneVisible) start();
    });
    document.querySelectorAll('[data-scene]').forEach(el => io.observe(el));
  }
  if (RM) renderStill();
  else { update(0.016); composer.render(); start(); }
}
