/* orati landing page WebGL scene. Loaded by index.html after window load; decorative only. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const root = document.documentElement;
/* Text drawn by the scene follows the page language: /orati/ is English, /orati/ja/ is Japanese. */
const JA = (root.lang || '').toLowerCase().startsWith('ja');
const T = JA ? {
  report: 'レポート', tipHead: 'ブロック（例）', target: '目標', run: '今回', over: '超過', under: '目標内',
  words: ['みなさん', 'こんばんは', '今日は', '三つ', 'アイデア', 'まず', '想像して', 'なぜなら', 'つまり', '物語', '最後に', 'なぜ', '•', '•', '·', '•'],
  wordFont: '600 26px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif CJK JP", serif'
} : {
  report: 'Report', tipHead: 'Illustrative block', target: 'Target', run: 'this run', over: 'over', under: 'under',
  words: ['Good', 'evening', 'today', 'three', 'ideas', 'first', 'imagine', 'because', 'so', 'story', 'finally', 'why', '•', '•', '·', '•'],
  wordFont: 'italic 34px "Instrument Serif", Georgia, serif'
};
if (root.classList.contains('gl')) {
  try { boot(); }
  catch (err) { console.warn('[orati] stage unavailable, using the static fallback', err); window.__oFail && window.__oFail(); }
}

function boot() {
  const RM = root.classList.contains('rm');
  const canvas = document.getElementById('stage');
  const REH = window.__reh;
  const MOBILE = innerWidth < 760 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1100);
  const PR = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.25 : 1.5);
  const V3 = THREE.Vector3, TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const bell = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const rnd = (() => { let a = 0x0a7a71; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

  /* ---------- renderer + post ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = !MOBILE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const size = () => [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight];
  let [W, H] = size();
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const BG = new THREE.Color(0x070505);
  scene.background = BG;
  scene.fog = new THREE.FogExp2(0x070505, 0.03);
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 80);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(PR);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const BLOOM = MOBILE ? 0.38 : 0.45;
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), BLOOM, 0.45, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  /* ---------- textures (graceful fallback if an image fails) ---------- */
  function fallbackCanvas(w, h, label) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b1512'); g.addColorStop(1, '#0b0807');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ff684a'; x.lineWidth = w * 0.045; x.beginPath(); x.arc(w / 2, h * 0.42, w * 0.3, -Math.PI / 2, Math.PI * 1.1); x.stroke();
    x.fillStyle = '#f8f0e7'; x.font = `600 ${Math.round(w * 0.08)}px Inter, sans-serif`; x.textAlign = 'center';
    x.fillText(label, w / 2, h * 0.82);
    return c;
  }
  function loadTex(url, w, h, label) {
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { tex.image = img; tex.needsUpdate = true; poke(); };
    img.onerror = () => { tex.image = fallbackCanvas(w, h, label); tex.needsUpdate = true; poke(); };
    img.src = url;
    return tex;
  }
  const texRehearsal = loadTex('/apps/assets/orati-rehearsal.png', 416, 900, 'ORATI');
  const texReport = loadTex('/apps/assets/orati-report.png', 416, 900, T.report);
  const texWatch = loadTex('/apps/assets/orati-watch.png', 302, 360, 'ORATI');
  const texIcon = loadTex('/apps/assets/orati-icon.png', 256, 256, 'O');

  function plankTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d');
    const rows = 10, h = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const off = rnd() * 512;
      for (let k = -1; k < 2; k++) {
        const L = 300 + rnd() * 200, x0 = off + k * 512;
        const v = 34 + rnd() * 16;
        x.fillStyle = `rgb(${v + 10},${v * 0.66 | 0},${v * 0.46 | 0})`;
        x.fillRect(x0, r * h, L, h);
        x.globalAlpha = 0.1;
        for (let g = 0; g < 7; g++) { x.fillStyle = rnd() > 0.5 ? '#000' : '#6b4630'; x.fillRect(x0, r * h + rnd() * h, L, 1 + rnd() * 1.5); }
        x.globalAlpha = 1;
        x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(x0 + L - 2, r * h, 2, h);
      }
      x.fillStyle = 'rgba(0,0,0,.8)'; x.fillRect(0, r * h, 512, 1.5);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.anisotropy = 8;
    return t;
  }
  function glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,200,140,1)'); g.addColorStop(0.35, 'rgba(255,160,90,.35)'); g.addColorStop(1, 'rgba(255,140,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const glowTex = glowTexture();

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0x7a6455, 0x0b0706, 0.5);
  scene.add(hemi);
  const rim = new THREE.DirectionalLight(0x8a98c0, 0.35);
  rim.position.set(-2, 7, -7); scene.add(rim);
  const SPOT_SRC = new V3(0, 8.4, 3.4), SPOT_TGT0 = new V3(0, 0.6, 0.2), SPOT_TGT1 = new V3(0, 0, 1.25);
  const BASE_ANGLE = 0.24;
  const spot = new THREE.SpotLight(0xffd3a0, 6.5, 0, BASE_ANGLE, 0.5, 0);
  spot.position.copy(SPOT_SRC); spot.target.position.copy(SPOT_TGT0);
  if (!MOBILE) {
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.camera.near = 3; spot.shadow.camera.far = 16; spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02;
  }
  scene.add(spot, spot.target);
  const fill = new THREE.PointLight(0xff9a5c, 1.6, 16, 1);
  fill.position.set(0, 3.2, 9.5); scene.add(fill);

  /* ---------- the house: stage, floor, walls, seats ---------- */
  const STAGE_FRONT = 3;
  const stageTop = new THREE.Mesh(new THREE.PlaneGeometry(13, 7), new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.36, metalness: 0 }));
  stageTop.rotation.x = -Math.PI / 2; stageTop.position.set(0, -0.002, -0.5); stageTop.receiveShadow = true;
  scene.add(stageTop);

  let reflector = null;
  if (!MOBILE) {
    const ReflShader = {
      name: 'StageFloorReflection',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uStrength: { value: 0.3 }, uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) } },
      vertexShader: /* glsl */`
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform vec3 color; uniform sampler2D tDiffuse; uniform float uStrength; uniform vec2 uTexel;
        varying vec4 vUv; varying vec3 vW;
        void main(){
          vec2 uv = vUv.xy / vUv.w;
          vec3 c = vec3(0.0);
          for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) c += texture2D(tDiffuse, uv + vec2(float(x), float(y) * 1.6) * uTexel * 1.6).rgb;
          c /= 25.0;
          float seam = smoothstep(0.0, 0.03, abs(fract(vW.z * 1.43) - 0.5) * 2.0);
          float edge = smoothstep(3.0, 2.2, vW.z) * smoothstep(-4.0, -2.5, vW.z);
          gl_FragColor = vec4(c * color * uStrength * (0.55 + 0.45 * seam) * edge, 1.0);
        }`
    };
    reflector = new Reflector(new THREE.PlaneGeometry(13, 7), {
      shader: ReflShader, clipBias: 0.003, color: 0xffe2c4, multisample: 0,
      textureWidth: Math.round(W * PR * 0.5), textureHeight: Math.round(H * PR * 0.5)
    });
    reflector.material.transparent = true;
    reflector.material.blending = THREE.AdditiveBlending;
    reflector.material.depthWrite = false;
    reflector.rotation.x = -Math.PI / 2; reflector.position.set(0, 0, -0.5);
    scene.add(reflector);
  }

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0d0908, roughness: 0.9 });
  const front = new THREE.Mesh(new THREE.BoxGeometry(13, 1, 0.12), darkMat);
  front.position.set(0, -0.5, STAGE_FRONT + 0.06); scene.add(front);
  const audFloor = new THREE.Mesh(new THREE.PlaneGeometry(18, 20), new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 1 }));
  audFloor.rotation.x = -Math.PI / 2; audFloor.position.set(0, -1, STAGE_FRONT + 10); scene.add(audFloor);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x100b09, roughness: 1 });
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), wallMat);
    w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * 8, 4, 8); scene.add(w);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshStandardMaterial({ color: 0x0c0807, roughness: 1 }));
  back.position.set(0, 4, -4.2); scene.add(back);

  // raked seating, two banks either side of the aisle
  const ROWS = MOBILE ? 6 : 8, PER = MOBILE ? 6 : 9;
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3d1411, roughness: 0.85 });
  const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.52, 0.64, 0.09), seatMat, ROWS * PER * 2);
  const cush = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.1, 0.42), seatMat, ROWS * PER * 2);
  const aisle = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.025, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.25, 0.55) }), ROWS * 2);
  {
    const m = new THREE.Object3D(); let k = 0, a = 0;
    for (let r = 0; r < ROWS; r++) {
      const z = 5 + r * 1.2, y = -1 + r * 0.13;
      for (const sx of [-1, 1]) {
        for (let s = 0; s < PER; s++) {
          const x = sx * (0.95 + s * 0.6);
          m.position.set(x, y + 0.42, z); m.rotation.set(0, 0, 0); m.updateMatrix(); cush.setMatrixAt(k, m.matrix);
          m.position.set(x, y + 0.74, z + 0.23); m.rotation.set(-0.12, 0, 0); m.updateMatrix(); backs.setMatrixAt(k, m.matrix);
          k++;
        }
        m.position.set(sx * 0.55, y + 0.02, z - 0.35); m.rotation.set(0, 0, 0); m.updateMatrix(); aisle.setMatrixAt(a++, m.matrix);
      }
    }
  }
  scene.add(backs, cush, aisle);

  // house-light sconces on the side walls (they fade for the finale)
  const sconces = [];
  for (const sx of [-1, 1]) for (const z of [6, 11, 16]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.3, 0.7) }));
    lamp.rotation.y = sx * Math.PI / 2; lamp.position.set(sx * 7.96, 1.6, z);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    halo.rotation.y = -sx * Math.PI / 2; halo.position.set(sx * 7.94, 1.6, z);
    scene.add(lamp, halo); sconces.push(lamp, halo);
  }

  /* ---------- curtains (folded velvet, vertex-displaced) ---------- */
  const curtainMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFreq: { value: 7.5 }, uAmp: { value: 0.07 }, uColor: { value: new THREE.Color(0x5a1712) }, uSpot: { value: SPOT_SRC.clone() }, uHouse: { value: 1 } },
    vertexShader: /* glsl */`
      uniform float uTime, uFreq, uAmp; varying vec3 vN; varying vec3 vW; varying float vFold; varying float vY;
      void main(){
        vec3 p = position;
        float ph = p.x * uFreq;
        p.z += sin(ph) * uAmp + sin(uTime * 0.5 + p.x * 0.7) * 0.03 * (1.0 - uv.y);
        float dz = cos(ph) * uAmp * uFreq;
        vN = normalize(mat3(modelMatrix) * normalize(vec3(-dz, 0.0, 1.0)));
        vFold = sin(ph); vY = uv.y;
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uSpot; uniform float uHouse; varying vec3 vN; varying vec3 vW; varying float vFold; varying float vY;
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSpot - vW);
        vec3 d = vW - vec3(0.0, 1.0, 0.5);
        float near = 1.0 / (1.0 + 0.05 * dot(d, d));
        float diff = max(dot(N, L), 0.0);
        float sheen = pow(1.0 - abs(dot(N, V)), 3.0);
        vec3 c = uColor * (0.05 + diff * 0.7 * near + uHouse * 0.06) + uColor * sheen * (0.25 + near) * 0.9;
        c *= 0.7 + 0.3 * vFold;
        c *= mix(0.55, 1.0, smoothstep(0.0, 0.5, vY));
        float fogF = 1.0 - exp(-0.0009 * dot(vW - cameraPosition, vW - cameraPosition));
        gl_FragColor = vec4(mix(c, vec3(0.027, 0.02, 0.02), fogF), 1.0);
      }`
  });
  const legGeo = new THREE.PlaneGeometry(2.8, 7.6, 90, 1);
  const legs = [-1, 1].map(sx => { const m = new THREE.Mesh(legGeo, curtainMat); m.position.set(sx * 5.4, 3.4, 2.5); scene.add(m); return m; });
  const border = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.8, 160, 1), curtainMat);
  border.position.set(0, 6.9, 2.6); scene.add(border);

  /* ---------- volumetric spotlight cone + dust ---------- */
  const coneGeo = new THREE.ConeGeometry(1, 1, 64, 1, true);
  coneGeo.translate(0, -0.5, 0); // apex at origin, base at y = -1
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uI: { value: 1 }, uColor: { value: new THREE.Color(0.9, 0.68, 0.44) } },
    vertexShader: /* glsl */`
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main(){
        vL = position;
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uI; uniform vec3 uColor; varying vec3 vL; varying vec3 vW; varying vec3 vN;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float t = clamp(-vL.y, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vW);
        float facing = pow(abs(dot(normalize(vN), V)), 2.4);
        float n = n3(vW * 1.2 + vec3(0.0, -uTime * 0.18, uTime * 0.05)) * 0.6 + n3(vW * 3.3 - vec3(uTime * 0.12, 0.0, 0.0)) * 0.4;
        float fall = smoothstep(0.0, 0.06, t) * mix(1.0, 0.5, t) * smoothstep(1.0, 0.93, t);
        float near = smoothstep(1.0, 6.0, length(vW - cameraPosition));
        float a = facing * fall * near * (0.45 + 0.75 * n) * uI * 0.2;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.renderOrder = 5; scene.add(cone);
  const lampHead = new THREE.Group();
  lampHead.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0x15100e, roughness: 0.5, metalness: 0.6 })));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 2.2) }));
  lens.rotation.x = Math.PI / 2; lens.position.y = -0.255; lampHead.add(lens);
  lampHead.position.copy(SPOT_SRC); scene.add(lampHead);

  const spotDir = new V3(), spotTgt = SPOT_TGT0.clone();
  function aimCone(angle) {
    spotDir.subVectors(spotTgt, SPOT_SRC).normalize();
    const len = SPOT_SRC.y / -spotDir.y;
    const r = Math.tan(angle) * len;
    cone.position.copy(SPOT_SRC);
    cone.quaternion.setFromUnitVectors(new V3(0, -1, 0), spotDir);
    cone.scale.set(r, len, r);
    lampHead.quaternion.copy(cone.quaternion);
  }

  const DUST = MOBILE ? 700 : 2200;
  const dustGeo = new THREE.BufferGeometry();
  {
    const pos = new Float32Array(DUST * 3), seed = new Float32Array(DUST * 4);
    const dir = new V3().subVectors(SPOT_TGT0, SPOT_SRC).normalize();
    const u = new V3().crossVectors(dir, new V3(1, 0, 0)).normalize(), v = new V3().crossVectors(dir, u).normalize();
    const len = SPOT_SRC.y / -dir.y, tn = Math.tan(BASE_ANGLE), p = new V3();
    for (let i = 0; i < DUST; i++) {
      const al = len * (0.1 + 0.88 * rnd()), r = al * tn * Math.sqrt(rnd()) * 0.95, a = rnd() * TAU;
      p.copy(SPOT_SRC).addScaledVector(dir, al).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
      pos.set([p.x, p.y, p.z], i * 3); seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  }
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: PR }, uApex: { value: SPOT_SRC.clone() }, uDir: { value: new V3() }, uTan: { value: Math.tan(BASE_ANGLE) }, uAlpha: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime, uPR, uTan, uAlpha; uniform vec3 uApex, uDir; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.13 + aSeed.x * 6.28), sin(uTime * 0.07 + aSeed.y * 6.28) * 1.6, cos(uTime * 0.11 + aSeed.z * 6.28)) * 0.14;
        vec3 v = p - uApex; float al = dot(v, uDir); float rad = length(v - uDir * al);
        float inside = smoothstep(al * uTan, al * uTan * 0.5, rad) * smoothstep(0.4, 1.2, al);
        float tw = 0.5 + 0.5 * sin(uTime * (0.8 + aSeed.w * 2.4) + aSeed.x * 40.0);
        vA = inside * (0.25 + 0.75 * tw * tw) * uAlpha;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (5.0 + aSeed.w * 9.0) * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.5, 1.15, 0.8) * a * a * vA, 1.0); }`
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false; dust.renderOrder = 6; scene.add(dust);

  /* ---------- lectern + microphone, from primitives ---------- */
  const lectern = new THREE.Group();
  lectern.position.set(0, 0, 0.2);
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.42, metalness: 0.05, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: 0x120d0b, roughness: 0.3, metalness: 0.7, envMap: envTex, envMapIntensity: 0.25 });
  const addL = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; m.receiveShadow = true; lectern.add(m); return m; };
  addL(new THREE.BoxGeometry(0.96, 0.06, 0.64), trim, 0, 0.03, 0);
  const col = addL(new THREE.CylinderGeometry(0.33, 0.42, 1.0, 4, 1), wood, 0, 0.56, 0);
  col.rotation.y = Math.PI / 4; col.scale.set(1, 1, 1);
  const colWrap = new THREE.Group(); lectern.remove(col); colWrap.add(col); colWrap.scale.set(1, 1, 0.72); lectern.add(colWrap);
  addL(new THREE.BoxGeometry(0.92, 0.045, 0.6), wood, 0, 1.1, 0, -0.28);
  addL(new THREE.BoxGeometry(0.92, 0.04, 0.03), trim, 0, 1.06, -0.27, -0.28);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshStandardMaterial({ map: texIcon, roughness: 0.4 }));
  plaque.position.set(0, 0.76, 0.188); plaque.rotation.x = -0.046; lectern.add(plaque);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.006, 0.004), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.75, 0.45) }));
  stripe.position.set(0, 0.63, 0.193); lectern.add(stripe);
  const neck = new THREE.CatmullRomCurve3([new V3(-0.3, 1.14, -0.12), new V3(-0.3, 1.32, -0.13), new V3(-0.22, 1.48, -0.22), new V3(-0.1, 1.54, -0.34)]);
  addL(new THREE.TubeGeometry(neck, 40, 0.011, 6), trim, 0, 0, 0);
  const tip = neck.getPoint(1), tan = neck.getTangent(1);
  const micHead = addL(new THREE.CapsuleGeometry(0.03, 0.07, 4, 12), new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.55, metalness: 0.5, envMap: envTex, envMapIntensity: 0.4 }), 0, 0, 0);
  micHead.position.copy(tip).addScaledVector(tan, 0.05); micHead.quaternion.setFromUnitVectors(new V3(0, 1, 0), tan);
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.9, 0.55) }));
  led.position.copy(tip); led.quaternion.setFromUnitVectors(new V3(0, 0, 1), tan); lectern.add(led);
  scene.add(lectern);
  lectern.updateMatrixWorld(true);
  const MIC = micHead.getWorldPosition(new V3());

  /* ---------- ORATI's circular timeline as a flown set piece ---------- */
  const RING_C = new V3(0, 3.4, -1.4), RI = 1.36, RO = 1.72;
  const ring = new THREE.Group(); ring.position.copy(RING_C); scene.add(ring);
  const B = REH.B, TT = REH.TT;
  const SEG_COL = [new THREE.Color(1.0, 0.7, 0.3), new THREE.Color(0.85, 0.48, 0.2), new THREE.Color(1.0, 0.84, 0.6), new THREE.Color(0.8, 0.6, 0.4)];
  const CORAL = new THREE.Color(1.0, 0.24, 0.12);
  const GAP = 0.03;
  const segs = B.map((b, i) => {
    const a0 = REH.cumT[i] / TT * TAU + GAP, a1 = REH.cumT[i + 1] / TT * TAU - GAP;
    const sh = new THREE.Shape();
    sh.absarc(0, 0, RO, Math.PI / 2 - a0, Math.PI / 2 - a1, true);
    sh.absarc(0, 0, RI, Math.PI / 2 - a1, Math.PI / 2 - a0, false);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2, curveSegments: Math.max(16, Math.round((a1 - a0) * 48)) });
    g.translate(0, 0, -0.08);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a120d, emissive: SEG_COL[i].clone(), emissiveIntensity: 0.3, roughness: 0.35, metalness: 0.3 });
    const m = new THREE.Mesh(g, mat); m.userData.i = i; m.userData.mid = (a0 + a1) / 2;
    ring.add(m); return m;
  });
  const track = new THREE.Mesh(new THREE.TorusGeometry((RI + RO) / 2, 0.012, 8, 200), new THREE.MeshBasicMaterial({ color: 0x4a3326 }));
  track.position.z = -0.12; ring.add(track);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.07, 0.01), new THREE.MeshBasicMaterial({ color: 0x8a6a52 }), 60);
  { const m = new THREE.Object3D(); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r = RO + 0.14; m.position.set(Math.sin(a) * r, Math.cos(a) * r, 0); m.rotation.set(0, 0, -a); m.scale.set(1, i % 5 ? 1 : 2, 1); m.updateMatrix(); ticks.setMatrixAt(i, m.matrix); } }
  ring.add(ticks);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uProg: { value: 0 }, uOn: { value: 1 } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uProg, uOn; varying vec2 vP;
      void main(){
        float th = atan(vP.x, vP.y); if (th < 0.0) th += 6.2831853;
        float pr = uProg * 6.2831853;
        float lit = step(th, pr);
        float trail = exp(-(pr - th) * 1.5);
        float a = lit * (0.1 + 0.9 * trail);
        gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.85, 0.65), trail) * a * 0.6 * uOn, 1.0);
      }`
  });
  ring.add(new THREE.Mesh(new THREE.RingGeometry(RI - 0.16, RI - 0.1, 200, 1), haloMat));
  const playhead = new THREE.Group(); ring.add(playhead);
  const phMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.25, 1.0) });
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.02, RO - RI + 0.42, 0.02), phMat);
  needle.position.set(0, (RI + RO) / 2 + 0.02, 0.13); playhead.add(needle);
  const phTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), phMat);
  phTip.position.set(0, RO + 0.25, 0.13); playhead.add(phTip);
  for (const sx of [-1, 1]) { // fly lines
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 6, 4), new THREE.MeshBasicMaterial({ color: 0x2a201b }));
    c.position.set(sx * 1.1, RO + 3.0 - 0.4, -0.05); ring.add(c);
  }
  /* ---------- words drifting from the mic into the ring ---------- */
  const WORDS = T.words;
  const atlasC = document.createElement('canvas'); atlasC.width = atlasC.height = 512;
  const atlasTex = new THREE.CanvasTexture(atlasC);
  function drawAtlas() {
    const x = atlasC.getContext('2d'); x.clearRect(0, 0, 512, 512);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    WORDS.forEach((w, i) => { const cx = (i % 4) * 128 + 64, cy = Math.floor(i / 4) * 128 + 64; x.font = w.length < 2 ? '72px "Instrument Serif", Georgia, serif' : T.wordFont; if (JA) x.fillText(w, cx, cy, 120); else x.fillText(w, cx, cy); });
    atlasTex.needsUpdate = true;
  }
  drawAtlas();
  if (document.fonts && document.fonts.load) document.fonts.load('italic 34px "Instrument Serif"').then(drawAtlas).catch(() => {});
  const NW = MOBILE ? 70 : 150;
  const wGeo = new THREE.BufferGeometry();
  { const p = new Float32Array(NW * 3), s = new Float32Array(NW * 4), c = new Float32Array(NW);
    for (let i = 0; i < NW; i++) { s.set([rnd(), rnd(), rnd(), rnd()], i * 4); c[i] = Math.floor(rnd() * WORDS.length); }
    wGeo.setAttribute('position', new THREE.BufferAttribute(p, 3)); wGeo.setAttribute('aSeed', new THREE.BufferAttribute(s, 4)); wGeo.setAttribute('aCell', new THREE.BufferAttribute(c, 1)); }
  const wMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uPR: { value: PR }, uFrom: { value: MIC.clone() }, uRingC: { value: RING_C.clone() }, uRingR: { value: (RI + RO) / 2 }, uAtlas: { value: atlasTex }, uSize: { value: MOBILE ? 200 : 260 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute float aCell;
      uniform float uTime, uOn, uPR, uSize, uRingR; uniform vec3 uFrom, uRingC;
      varying float vA; varying float vCell;
      void main(){
        float p = fract(uTime * 0.08 * (0.7 + aSeed.z * 0.6) + aSeed.x);
        float th = aSeed.y * 6.2831853;
        vec3 to = uRingC + vec3(sin(th), cos(th), 0.0) * uRingR;
        vec3 mid = mix(uFrom, to, 0.45) + vec3((aSeed.z - 0.5) * 2.2, 0.6 + aSeed.w, 0.9 * (aSeed.w - 0.3));
        vec3 pos = mix(mix(uFrom, mid, p), mix(mid, to, p), p);
        pos += vec3(sin(uTime * 1.3 + aSeed.x * 30.0), cos(uTime * 1.1 + aSeed.y * 20.0), 0.0) * 0.03;
        vA = smoothstep(0.0, 0.12, p) * smoothstep(1.0, 0.82, p) * uOn;
        vCell = aCell;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = uSize * mix(0.45, 1.0, smoothstep(0.0, 0.35, p)) * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uAtlas; varying float vA; varying float vCell;
      void main(){
        float cx = mod(vCell, 4.0), cy = floor(vCell / 4.0);
        vec2 uv = (vec2(cx, 3.0 - cy) + vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)) / 4.0;
        float a = texture2D(uAtlas, uv).a;
        if (a * vA < 0.003) discard;
        gl_FragColor = vec4(vec3(0.85, 0.66, 0.48) * a * vA, 1.0);
      }`
  });
  const words = new THREE.Points(wGeo, wMat); words.frustumCulled = false; words.renderOrder = 7; scene.add(words);

  /* ---------- devices: screen shader with rounded corners + wipe ---------- */
  function screenMat(texA, texB, aspect, rad) {
    return new THREE.ShaderMaterial({
      uniforms: { uA: { value: texA }, uB: { value: texB || texA }, uMix: { value: 0 }, uAspect: { value: aspect }, uRad: { value: rad }, uBright: { value: 0.72 } },
      toneMapped: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uA, uB; uniform float uMix, uAspect, uRad, uBright; varying vec2 vUv;
        float sdR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        void main(){
          vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
          if (sdR(p, vec2(uAspect * 0.5, 0.5), uRad) > 0.0) discard;
          float edge = uMix * 1.08 - 0.04 - (1.0 - vUv.y);
          float m = smoothstep(-0.012, 0.012, edge);
          vec3 c = mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, m) * uBright;
          c += vec3(0.85, 0.3, 0.18) * exp(-abs(edge) * 160.0) * step(0.001, uMix) * step(uMix, 0.999);
          c += vec3(1.0, 0.92, 0.85) * 0.035 * smoothstep(0.55, 1.0, vUv.y + vUv.x * 0.35);
          gl_FragColor = vec4(c, 1.0);
        }`
    });
  }
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1817, roughness: 0.28, metalness: 0.75, envMap: envTex, envMapIntensity: 0.7 });
  const phone = new THREE.Group();
  { const b = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.92, 0.045, 4, 0.06), bodyMat); b.castShadow = true; phone.add(b);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.405, 0.877), screenMat(texRehearsal, texReport, 0.405 / 0.877, 0.05)); scr.position.z = 0.0235; phone.add(scr); phone.userData.scr = scr; }
  phone.visible = false; scene.add(phone);
  const PHONE_REST = new V3(0.08, 1.6, 0.24);

  const watch = new THREE.Group();
  { const band = new THREE.MeshStandardMaterial({ color: 0x3a1a15, roughness: 0.8 });
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.42, 0.1, 4, 0.07), bodyMat); b.castShadow = true; watch.add(b);
    for (const sy of [-1, 1]) { const s = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.42, 0.035, 2, 0.015), band); s.position.set(0, sy * 0.4, -0.02); watch.add(s); }
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 16), bodyMat); crown.rotation.z = Math.PI / 2; crown.position.set(0.19, 0.07, 0); watch.add(crown);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3 * 360 / 302), screenMat(texWatch, null, 302 / 360, 0.12)); scr.position.z = 0.051; watch.add(scr); }
  const ripples = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.55, 0.36), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.z = -0.05; watch.add(m); return m; });
  watch.visible = false; scene.add(watch);
  const WATCH_REST = new V3(0, 1.8, 1.3);

  /* ---------- camera choreography ---------- */
  // one key per [data-step]: hero, six feature cues, lectern, intermission, finale
  const KEYS = [
    { p: [0, 2.5, 16.5], l: [0, 2.35, -0.6], f: 38, ox: 0.16, oy: 0.2 },
    { p: [0, 2.15, 13.8], l: [0, 2.6, -0.8], f: 40, ox: 0.2, oy: 0.2 },
    { p: [-0.35, 1.95, 11.6], l: [0, 2.95, -1.1], f: 40, ox: 0.2, oy: 0.2 },
    { p: [0.45, 1.85, 9.6], l: [0, 3.1, -1.3], f: 40, ox: 0.2, oy: 0.2 },
    { p: [-0.9, 1.5, 7.4], l: [0, 2.25, -0.5], f: 42, ox: 0.2, oy: 0.2 },
    { p: [0.15, 1.62, 3.95], l: [0, 1.74, 1.25], f: 40, ox: 0.2, oy: 0.22 },
    { p: [0, 2.5, 9.4], l: [0, 2.6, -0.6], f: 44, ox: 0.18, oy: 0.18 },
    { p: [0.55, 1.72, 2.45], l: [0.06, 1.58, 0.24], f: 40, ox: 0.2, oy: 0.24 },
    { p: [1.8, 2.3, 5.4], l: [0, 1.7, 0], f: 42, ox: 0, oy: 0 },
    { p: [0, 5.2, 3.9], l: [0, 0, 1.25], f: 40, ox: 0, oy: -0.08, ow: -0.1 }
  ];
  const posCurve = new THREE.CatmullRomCurve3(KEYS.map(k => new V3(...k.p)), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(KEYS.map(k => new V3(...k.l)), false, 'centripetal');
  const camPos = new V3(), camLook = new V3();

  const steps = [...document.querySelectorAll('[data-step]')].sort((a, b) => a.dataset.step - b.dataset.step);
  let centers = [];
  function measure() {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    centers = steps.map(el => { const r = el.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
    centers[0] = Math.min(centers[0], innerHeight / 2);
    centers[centers.length - 1] = Math.min(centers[centers.length - 1], maxScroll + innerHeight / 2);
    for (let i = 1; i < centers.length; i++) centers[i] = Math.max(centers[i], centers[i - 1] + 1);
  }
  function scrollS() {
    const y = scrollY + innerHeight / 2;
    if (y <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++) if (y < centers[i + 1]) return i + (y - centers[i]) / (centers[i + 1] - centers[i]);
    return centers.length - 1;
  }

  /* ---------- hover: ring segments ---------- */
  const tipEl = document.getElementById('tip');
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let ptr = { x: 0, y: 0, cx: 0, cy: 0, has: false, moved: false }, hovered = -1;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1;
    ptr.has = !(e.target.closest && e.target.closest('a,button,input,summary,details,.card,.console,.hero-copy,.proof-copy,.house,.cta-inner,header'));
    ptr.moved = true; poke();
  }, { passive: true });
  function updateHover(s) {
    if (!ptr.moved && hovered < 0) return;
    ptr.moved = false;
    let hit = -1;
    if (ptr.has && s < 6.6) {
      const r = canvas.getBoundingClientRect();
      ndc.set((ptr.cx - r.left) / r.width * 2 - 1, -((ptr.cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const h = ray.intersectObjects(segs, false)[0];
      if (h) hit = h.object.userData.i;
    }
    if (hit !== hovered) {
      hovered = hit;
      if (hit >= 0) {
        const b = B[hit], d = b.a - b.t, f = REH.fmt;
        tipEl.innerHTML = `<small>${T.tipHead}</small><b>${b.n}</b><span>${T.target} ${f(b.t)} · ${T.run} ${f(b.a)}</span><em class="${d > 0 ? 'over' : ''}">${d > 0 ? '+' + f(d) + ' ' + T.over : '−' + f(-d) + ' ' + T.under}</em>`;
      }
      tipEl.classList.toggle('on', hit >= 0);
    }
    if (hit >= 0) tipEl.style.transform = `translate(${ptr.cx}px, ${ptr.cy}px) translate(-50%, calc(-100% - 18px))`;
  }

  /* ---------- per-frame scene state ---------- */
  const segGlow = [0, 0, 0, 0], segCoral = [0, 0, 0, 0], segSwell = [1, 1, 1, 1];
  let wordsOn = 0, phAngle = 0, parX = 0, parY = 0;
  function update(s, t, dt) {
    const wide = W / H > 1.05;
    // camera along the aisle
    const n = KEYS.length - 1, i0 = Math.min(Math.floor(s), n - 1), fr = clamp(s - i0, 0, 1);
    const e = fr * fr * (3 - 2 * fr), ee = lerp(fr, e, 0.8);
    posCurve.getPoint((i0 + ee) / n, camPos); lookCurve.getPoint((i0 + ee) / n, camLook);
    const k0 = KEYS[i0], k1 = KEYS[i0 + 1];
    let fov = lerp(k0.f, k1.f, ee);
    if (!wide) fov = Math.min(68, fov * (1 + (1.05 - W / H) * 0.85));
    parX = lerp(parX, RM ? 0 : ptr.x, 1 - Math.exp(-dt * 3)); parY = lerp(parY, RM ? 0 : ptr.y, 1 - Math.exp(-dt * 3));
    camera.position.copy(camPos).add(new V3(parX * 0.22, -parY * 0.1, 0));
    camera.lookAt(camLook);
    camera.fov = fov; camera.aspect = W / H;
    const ox = wide ? lerp(k0.ox, k1.ox, ee) : 0, oy = wide ? lerp(k0.ow || 0, k1.ow || 0, ee) : lerp(k0.oy, k1.oy, ee);
    camera.setViewOffset(W, H, -ox * W, oy * H, W, H);

    // rehearsal (hero) vs. scroll-built (features) ring states
    const st = REH.at(REH.rt);
    const rmode = 1 - smooth(0.35, 0.85, s);
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    let featSweep = 0;
    for (let i = 0; i < 4; i++) {
      const lit = smooth(i + 0.5, i + 0.95, s);
      featSweep += lit * B[i].t / TT;
      const fGlow = 0.18 + lit * 0.95, fCoral = i === 2 ? bell(s, 2.5, 2.95, 3.55, 4.0) : 0, fSwell = 1 + fCoral * 0.06;
      const reached = st.reached[i], cur = i === st.i && !st.ended, ov = st.overs[i];
      const rGlow = reached ? (cur ? 1.25 : 0.8) : 0.2;
      const rCoral = smooth(0, 2, ov);
      const rSwell = 1 + (cur && ov > 0 ? 0.03 + 0.05 * Math.min(ov / 18, 1) + 0.012 * pulse : (ov > 0 ? 0.025 : 0));
      let g = lerp(fGlow, rGlow, rmode) + (hovered === i ? 0.45 : 0);
      g *= lerp(0.35, 1, 1 - smooth(8.3, 9, s));
      const c = lerp(fCoral, rCoral, rmode), w = lerp(fSwell, rSwell, rmode);
      segGlow[i] = lerp(segGlow[i], g, 1 - Math.exp(-dt * 8));
      segCoral[i] = lerp(segCoral[i], c, 1 - Math.exp(-dt * 6));
      segSwell[i] = lerp(segSwell[i], w, 1 - Math.exp(-dt * 10));
      const m = segs[i];
      m.material.emissive.copy(SEG_COL[i]).lerp(CORAL, segCoral[i]);
      m.material.emissiveIntensity = segGlow[i] * (1 + segCoral[i] * (0.25 + 0.25 * pulse));
      m.scale.setScalar(segSwell[i]); m.position.z = (segSwell[i] - 1) * 2.2;
    }
    const target = lerp(featSweep, st.angle, rmode);
    phAngle = RM ? target : lerp(phAngle, target, 1 - Math.exp(-dt * 10));
    playhead.rotation.z = -phAngle * TAU;
    haloMat.uniforms.uProg.value = phAngle;
    ring.position.y = RING_C.y + (RM ? 0 : Math.sin(t * 0.6) * 0.035);
    ring.rotation.y = parX * 0.06;

    // words: feature 4, and softly while the hero rehearsal is running
    const wTarget = Math.max(bell(s, 3.35, 3.85, 4.55, 5.05), rmode * (REH.moving ? 0.45 : 0));
    wordsOn = lerp(wordsOn, wTarget, 1 - Math.exp(-dt * 3));
    wMat.uniforms.uOn.value = RM ? 0 : wordsOn;
    words.visible = wordsOn > 0.003 && !RM;

    // watch rises through the trap into the light
    const rise = smooth(4.3, 4.95, s) * (1 - smooth(5.5, 6.1, s));
    watch.visible = rise > 0.002;
    if (watch.visible) {
      const r = easeOut(rise);
      watch.position.set(WATCH_REST.x, lerp(-0.9, WATCH_REST.y, r), WATCH_REST.z);
      const ph = (t * 0.62) % 1, buzz = ph < 0.12 ? Math.sin(ph * 260) * 0.006 * (1 - ph / 0.12) : 0;
      watch.position.x += buzz;
      watch.rotation.set(0.08 + Math.sin(t * 0.7) * 0.03, -0.25 + Math.sin(t * 0.5) * 0.08, Math.sin(t * 0.4) * 0.03);
      ripples.forEach((m, k) => { const q = ((t * 0.62) + k * 0.12) % 1; m.scale.setScalar(0.28 + q * 0.9); m.material.opacity = (1 - q) * (1 - q) * 0.7 * smooth(0.7, 1, rise) * (q < 0.6 ? 1 : 1 - (q - 0.6) / 0.4); });
    }

    // the phone is flown in onto the lectern, then wipes rehearsal → report
    const pin = smooth(6.2, 6.85, s);
    phone.visible = pin > 0.002;
    if (phone.visible) {
      const r = easeOut(pin);
      phone.position.set(PHONE_REST.x, PHONE_REST.y + (1 - r) * 4.2, PHONE_REST.z);
      phone.rotation.set(-0.12, 0.2 + (1 - r) * 1.2 + (RM ? 0 : Math.sin(t * 0.5) * 0.02), 0);
      phone.userData.scr.material.uniforms.uMix.value = smooth(6.95, 7.4, s);
    }

    // privacy: the curtains draw in; finale: house lights out, spotlight narrows
    const close = bell(s, 5.4, 6.0, 6.5, 7.0) + smooth(8.4, 9, s) * 0.35;
    legs.forEach((m, k) => { m.position.x = (k ? 1 : -1) * lerp(5.4, 3.75, close); });
    curtainMat.uniforms.uFreq.value = lerp(7.5, 9.5, close);
    const house = 1 - smooth(8.3, 9.0, s), narrow = smooth(8.35, 9.0, s);
    hemi.intensity = lerp(0.07, 0.5, house);
    fill.intensity = lerp(0.15, 1.6, house);
    curtainMat.uniforms.uHouse.value = house;
    sconces.forEach((m, k) => { if (k % 2) m.material.opacity = 0.55 * house; else m.material.color.setRGB(2 * house + 0.05, 1.3 * house + 0.03, 0.7 * house + 0.02); });
    const angle = lerp(BASE_ANGLE, 0.07, narrow);
    spotTgt.lerpVectors(SPOT_TGT0, SPOT_TGT1, narrow);
    spot.target.position.copy(spotTgt); spot.angle = angle; spot.intensity = lerp(6.5, 11, narrow);
    aimCone(angle);
    { // fade the shaft when the camera stands in or beside it
      const v = camera.position.clone().sub(SPOT_SRC), al = v.dot(spotDir), rad = v.addScaledVector(spotDir, -al).length();
      const inside = 1 - smooth(1.0, 1.7, rad / Math.max(al * Math.tan(angle), 0.01));
      coneMat.uniforms.uI.value = lerp(1, 1.35, narrow) * lerp(1, 0.3, inside);
    }
    bloom.strength = BLOOM * lerp(1, 0.6, bell(s, 1, 2.5, 7.6, 8.4));
    dustMat.uniforms.uDir.value.copy(spotDir); dustMat.uniforms.uTan.value = Math.tan(angle);
    haloMat.uniforms.uOn.value = lerp(0.35, 1, house);
    coneMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t; wMat.uniforms.uTime.value = t; curtainMat.uniforms.uTime.value = RM ? 0 : t;

    updateHover(s);
  }

  /* ---------- loop, sizing, lifecycle ---------- */
  function resize() {
    [W, H] = size();
    renderer.setSize(W, H, false); composer.setSize(W, H);
    if (reflector) reflector.getRenderTarget().setSize(Math.round(W * PR * 0.5), Math.round(H * PR * 0.5));
    if (reflector) reflector.material.uniforms.uTexel.value.set(1 / (W * PR * 0.5), 1 / (H * PR * 0.5));
    measure(); poke();
  }
  let running = false, onScreen = true, last = 0, time = 0, sNow = 0, ready = false, idle = 0, skip = false;
  function render(dt) {
    update(sNow, time, dt);
    composer.render();
    if (!ready) { ready = true; window.__oReady = true; root.classList.add('gl-ready'); }
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05); last = now;
    const target = scrollS();
    const moving = Math.abs(target - sNow) > 0.0005 || REH.moving || ptr.moved;
    idle = moving ? 0 : idle + dt;
    sNow += (target - sNow) * (1 - Math.exp(-dt * 5.5));
    time += dt;
    skip = idle > 3 ? !skip : false; // halve the frame rate when nothing is happening
    if (!skip) render(dt);
    requestAnimationFrame(frame);
  }
  function start() { if (RM || running || document.hidden || !onScreen) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop() { running = false; }
  let pokeQ = false;
  function poke() { // reduced motion: draw a fresh still frame on demand
    if (!RM || pokeQ) return; pokeQ = true;
    requestAnimationFrame(() => { pokeQ = false; render(0.016); });
  }
  measure();
  sNow = RM ? 0 : scrollS();
  let rsT = 0;
  addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(resize, 140); });
  addEventListener('load', () => { measure(); poke(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => measure()).observe(document.body);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { onScreen = es[0].isIntersecting; if (onScreen) start(); else stop(); }).observe(canvas);
  REH.subscribe(() => poke());
  if (RM) { aimCone(BASE_ANGLE); render(0.016); }
  else { render(0.016); start(); }
}
