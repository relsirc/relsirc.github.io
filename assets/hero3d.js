// Glacier hero: floating ice crystals, orbit rings and drifting ice dust (three.js).
// Loaded lazily by index.html only on wide screens without reduced motion / save-data.
// Purely decorative: the hero is complete without it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function start(hero) {
  const host = hero && hero.querySelector('.hero-bg');
  if (!host) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-3d';
  canvas.setAttribute('aria-hidden', 'true');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return; // no WebGL: CSS hero stays as is
  }
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const FOV = 32;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  // Coloured key lights give the facets cobalt / aqua / lilac highlights.
  const lights = [
    [0x4f7bff, 3.2, [-6, 6, 8]],
    [0x2fd3df, 2.0, [8, -5, 6]],
    [0xc5b4ff, 1.6, [2, 4, -8]],
  ];
  lights.forEach(([c, i, p]) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); scene.add(l); });
  scene.add(new THREE.AmbientLight(0xdfe9ff, 0.5));

  const world = new THREE.Group();
  scene.add(world);

  // ---- crystals -----------------------------------------------------------
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfd4ff,
    emissive: 0x1b3fd1,
    emissiveIntensity: 0.14,
    metalness: 0.05,
    roughness: 0.08,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    flatShading: true,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    iridescence: 1,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [140, 560],
    envMapIntensity: 1.35,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });

  const geos = [
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.OctahedronGeometry(1, 0),
    new THREE.DodecahedronGeometry(1, 0),
  ];
  const edges = geos.map((g) => new THREE.EdgesGeometry(g, 1));

  // fx/fy are fractions of the visible half-width/height at z = 0, so the layout
  // follows the hero's aspect ratio. Most mass sits on the right, behind the cards,
  // keeping the headline area clear.
  const specs = [
    // fx,    fy,    z,    sx,   sy,   sz,  geo, spin
    [0.62, 0.30, -1.5, 1.25, 2.05, 1.15, 1, 0.12],
    [0.36, -0.52, 0.6, 0.75, 1.30, 0.75, 0, 0.18],
    [0.92, -0.18, -3.2, 1.00, 1.65, 1.00, 2, 0.10],
    [0.26, 0.78, -2.6, 0.55, 0.90, 0.55, 1, 0.22],
    [0.80, 0.82, -1.0, 0.42, 0.72, 0.42, 0, 0.26],
    [-0.88, -0.70, -2.8, 0.60, 1.00, 0.60, 1, 0.16],
    [-0.96, 0.92, -4.5, 0.38, 0.62, 0.38, 0, 0.24],
    [0.06, -0.92, -1.8, 0.34, 0.58, 0.34, 2, 0.28],
  ];
  const shards = specs.map(([fx, fy, z, sx, sy, sz, gi, spin], i) => {
    const mesh = new THREE.Mesh(geos[gi], iceMat);
    mesh.add(new THREE.LineSegments(edges[gi], edgeMat));
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    world.add(mesh);
    return { mesh, fx, fy, z, spin, phase: i * 1.37, bob: 0.12 + (i % 3) * 0.05 };
  });

  // ---- orbit rings around the main crystal --------------------------------
  const ringGroup = new THREE.Group();
  world.add(ringGroup);
  const ringMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.012, 8, 220), ringMat(0x2457ff, 0.45));
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.008, 8, 220), ringMat(0x14b8c4, 0.35));
  ringA.rotation.set(1.18, 0.22, 0);
  ringB.rotation.set(1.32, -0.38, 0.4);
  ringGroup.add(ringA, ringB);

  // Five nodes riding ring A: People, Code, Delivery, Product, Data & Risk.
  const nodeGeo = new THREE.SphereGeometry(0.075, 16, 16);
  const nodeColors = [0x2457ff, 0x14b8c4, 0x7a5cf0, 0x2457ff, 0x14b8c4];
  const nodes = nodeColors.map((c) => {
    const n = new THREE.Mesh(nodeGeo, new THREE.MeshBasicMaterial({ color: c }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: c, transparent: true, opacity: 0.8, depthWrite: false }));
    halo.scale.setScalar(0.7);
    n.add(halo);
    ringA.add(n);
    return n;
  });

  // ---- ice dust -----------------------------------------------------------
  const DUST = 320;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.35) * 20;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    dustPos[i * 3 + 2] = -7 + Math.random() * 9;
    dustSeed[i] = Math.random() * 10;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0x5f86ff, size: 0.06, map: glowTexture(), transparent: true, opacity: 0.75, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(dust);

  // ---- layout / resize ----------------------------------------------------
  let halfW = 1, halfH = 1, width = 1, height = 1;
  const layout = () => {
    const r = hero.getBoundingClientRect();
    width = Math.max(1, Math.round(r.width));
    height = Math.max(1, Math.round(r.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
    shards.forEach((s) => s.mesh.position.set(s.fx * halfW, s.fy * halfH, s.z));
    ringGroup.position.set(0.62 * halfW, 0.30 * halfH, -1.5);
  };
  layout();
  const ro = new ResizeObserver(layout);
  ro.observe(hero);

  // ---- input --------------------------------------------------------------
  let tx = 0, ty = 0, px = 0, py = 0;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; });

  // ---- loop (paused when the hero is off screen or the tab is hidden) ------
  let visible = true, running = false, last = performance.now(), t = 0, shown = false;
  const clock = () => {
    if (!running) return;
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;

    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const scroll = Math.min(Math.max(window.scrollY / Math.max(height, 1), 0), 1.2);

    world.rotation.y = px * 0.32 + Math.sin(t * 0.12) * 0.04;
    world.rotation.x = py * 0.18;
    world.position.y = scroll * 2.4;
    camera.position.z = 14 + scroll * 3;

    shards.forEach((s, i) => {
      const m = s.mesh;
      m.rotation.x += s.spin * dt * 0.6;
      m.rotation.y += s.spin * dt;
      m.position.y = s.fy * halfH + Math.sin(t * 0.7 + s.phase) * s.bob;
      m.position.x = s.fx * halfW * (1 + scroll * 0.35);
      m.position.z = s.z + scroll * (i % 2 ? 2 : -2);
    });

    ringA.rotation.z = t * 0.18;
    ringB.rotation.z = -t * 0.11;
    nodes.forEach((n, i) => {
      const a = t * 0.35 + (i / nodes.length) * Math.PI * 2;
      n.position.set(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0);
    });

    const p = dustGeo.attributes.position;
    for (let i = 0; i < DUST; i++) {
      let y = p.array[i * 3 + 1] + dt * (0.08 + (dustSeed[i] % 1) * 0.12);
      if (y > 5.8) y = -5.8;
      p.array[i * 3 + 1] = y;
      p.array[i * 3] += Math.sin(t * 0.5 + dustSeed[i]) * dt * 0.05;
    }
    p.needsUpdate = true;
    dust.rotation.y = px * 0.15;

    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('is-ready'); }
    requestAnimationFrame(clock);
  };
  const sync = () => {
    const should = visible && !document.hidden;
    if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(clock); }
    else if (!should) running = false;
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { rootMargin: '80px' }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  sync();
}

let _glow;
function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c);
  _glow.colorSpace = THREE.SRGBColorSpace;
  return _glow;
}
