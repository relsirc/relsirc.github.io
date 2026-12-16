// The papercraft Yamanote world: a cutaway train that stands still while Tokyo unfolds, passes and folds flat again.
// Everything outside the train is a pure function of `dist` (how far the train has run), so speed-ups and captures are exact.
import { createStage, paperMaterial, THREE, P2, clamp, lerp, damp, flap, smooth, shade, rgba, MOBILE, REDUCED } from '../../assets/papercraft/stage.js';
import * as K from './pieces.js';

export const L = 64;                 // world units between stations
const PERIOD = 128, C = K.C;
export const STATIONS = [['Tokyo', '東京'], ['Kanda', '神田'], ['Akihabara', '秋葉原'], ['Okachimachi', '御徒町'], ['Ueno', '上野'], ['Uguisudani', '鶯谷'], ['Nippori', '日暮里'], ['Nishi-Nippori', '西日暮里'], ['Tabata', '田端'], ['Komagome', '駒込'],
  ['Sugamo', '巣鴨'], ['Otsuka', '大塚'], ['Ikebukuro', '池袋'], ['Mejiro', '目白'], ['Takadanobaba', '高田馬場'], ['Shin-Okubo', '新大久保'], ['Shinjuku', '新宿'], ['Yoyogi', '代々木'], ['Harajuku', '原宿'], ['Shibuya', '渋谷'],
  ['Ebisu', '恵比寿'], ['Meguro', '目黒'], ['Gotanda', '五反田'], ['Osaki', '大崎'], ['Shinagawa', '品川'], ['Takanawa Gateway', '高輪ゲートウェイ'], ['Tamachi', '田町'], ['Hamamatsucho', '浜松町'], ['Shimbashi', '新橋'], ['Yurakucho', '有楽町']];
const MARK = ['tokyo', 'shrine', 'akihabara', 'market', 'ueno', 'uguisudani', 'nippori', 'towers', 'shrine', 'komagome', 'market', 'otsuka', 'ikebukuro', 'towers', 'shrine', 'market', 'shinjuku', 'yoyogi', 'harajuku', 'shibuya', 'ebisu', 'meguro', 'market', 'towers', 'shinagawa', 'takanawa', 'towers', 'hamamatsucho', 'shimbashi', 'yurakucho'];
const JP = "'Hiragino Sans','Yu Gothic','Noto Sans JP',sans-serif";

const MOODS = {
  morning: {},
  dusk: { key: '#ffc6a0', ki: 2.7, dir: [-0.86, 0.5, 0.5], fill: '#8577b4', fi: 1.15, sky: '#b7a3d4', skyG: '#6a5580', si: 0.95, leak: '#70508f', glow: 0.95, bg: '#b79ba4', post: { exposure: 0.95, tint: [1.01, 0.98, 1.01], haze: '#d7a9a4', hazeStart: 30, hazeEnd: 100, hazeAmount: 0.5, shadowTint: '#2a2450' } },
  night: { key: '#c3d0ff', ki: 1.5, dir: [-0.7, 0.95, 0.5], fill: '#7c8fd2', fi: 0.8, sky: '#4059b4', skyG: '#272a48', si: 0.95, leak: '#26368a', wrap: 0.4, glow: 1.5, bg: '#1c2750', post: { exposure: 0.95, tint: [0.98, 0.98, 1.03], saturation: 1.1, haze: '#111c48', hazeStart: 26, hazeEnd: 90, hazeAmount: 0.85, shadowTint: '#141c48', vignette: 0.1, vignetteColor: '#0a0c24' } },
};

export async function buildWorld(canvas, onProgress) {
  const S = createStage(canvas, { ground: '#cfd0c6', stock: '#f7f5ef', onProgress, parts: 50, near: 8, far: 260, moods: MOODS,
    light: { shadowExtent: 34, key: '#ffe8cc', keyIntensity: 2.75, fill: '#dbe6f4', fillIntensity: 1.0, leak: '#7d6f92', ground: '#b4b2b0', sky: '#eaf2fb', skyIntensity: 0.7, target: new THREE.Vector3(0, 0, -8) }, lens: { tint: [1, 1, 1], exposure: 0.9, contrast: 1.04, saturation: 1.02, focusBand: 0.5, ramp: 0.5, maxBlur: MOBILE ? 8 : 10, highlightBoost: 0.2, haze: '#d6e0e4', hazeStart: 40, hazeEnd: 115, hazeAmount: 0.6, shadowTint: '#3a2c3c', aoTint: '#4a3442' } });
  const { scene, camera } = S, rnd = P2.rng(11), tick = S.breathe;

  // ---- camera: keep the train car's middle in view on any screen ----------------------------------------------------------
  const DIST = 62, YAW = 0.15, PITCH = 0.66, aim = new THREE.Vector3(0.5, 4.2, -2.5);
  let zoom = 1, shift = -1; const cam0 = new THREE.Vector3();
  const fit = () => { const a = S.aspect, wide = clamp((a - 0.9) / 0.5), half = Math.max(12.6 + wide * 2.4, 10.4 / a) / zoom; aim.set(0.5, 4.2 + wide * 1.2, -2.5 - wide * 3.4); camera.fov = 2 * Math.atan(half / DIST) * 180 / Math.PI; camera.position.set(aim.x + Math.sin(YAW) * Math.cos(PITCH) * DIST, aim.y + Math.sin(PITCH) * DIST, aim.z + Math.cos(YAW) * Math.cos(PITCH) * DIST); cam0.copy(camera.position); if (a > 1.25 && shift) camera.setViewOffset(1000 * a, 1000, -165 * a * Math.abs(shift), 0, 1000 * a, 1000); else camera.clearViewOffset(); camera.lookAt(aim); camera.updateMatrixWorld(); };
  S.onResize(fit);
  const fwd = new THREE.Vector3();
  /** [centre, half width] of what the lens sees at depth z on the page. */
  const span = (z) => { camera.getWorldDirection(fwd); const dz = z - camera.position.z, cx = camera.position.x + dz * fwd.x / fwd.z, depth = (cx - camera.position.x) * fwd.x + (2 - camera.position.y) * fwd.y + dz * fwd.z; return [cx, depth * Math.tan(camera.fov * Math.PI / 360) * S.aspect]; };
  /** How far a piece at x has risen: it unfolds as it enters on the right and folds flat as it leaves on the left. */
  const rise = (x, sp) => { const [c, w0] = sp, w = w0 * (1 + 0.33 * shift), k = Math.min(w, 34), u = (c + w + 5 - x) / (k * 0.55 + 7), v = (x - (c - w - 5)) / (k * 0.4 + 5); return u <= 0 || v <= 0 ? 0 : Math.min(flap(u), smooth(v)); };

  // ---- the printed ground, tileable along the line -------------------------------------------------------------------------
  const ppu = MOBILE ? 10 : 15, Z0 = -112, Z1 = 44, gc = document.createElement('canvas'); gc.width = PERIOD * ppu; gc.height = (Z1 - Z0) * ppu;
  { const g = gc.getContext('2d'), X = (x) => x * ppu, Z = (z) => (z - Z0) * ppu, W = gc.width;
    const wrap = (x, f) => { for (const o of [-PERIOD, 0, PERIOD]) f(x + o); };
    g.fillStyle = '#cfd0c6'; g.fillRect(0, 0, W, gc.height);
    for (let i = 0; i < 150; i++) { const x = rnd() * PERIOD, z = Z0 + rnd() * (Z1 - Z0), r = 3 + rnd() * 9, col = ['#b9c8ae', '#ddd6c0', '#c2cdd0', '#d9c6bd'][i % 4]; wrap(x, (q) => { const gr = g.createRadialGradient(X(q), Z(z), 0, X(q), Z(z), r * ppu); gr.addColorStop(0, rgba(col, 0.35)); gr.addColorStop(0.85, rgba(col, 0.4)); gr.addColorStop(0.93, rgba(shade(col, -0.12), 0.35)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(X(q - r), Z(z - r), 2 * r * ppu, 2 * r * ppu); }); }
    const strip = (z0, z1, col, fringe = 'rgba(255,250,236,.8)') => { g.beginPath(); const n = 256; for (let i = -6; i <= n + 6; i++) g.lineTo(i / n * W, Z(z0) + Math.sin(i / n * 6.283 * 9) * 0.1 * ppu + (i % 8 ? (rnd() - 0.5) * 0.12 * ppu : 0)); for (let i = n + 6; i >= -6; i--) g.lineTo(i / n * W, Z(z1) + Math.sin(i / n * 6.283 * 7) * 0.1 * ppu + (i % 8 ? (rnd() - 0.5) * 0.12 * ppu : 0)); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = fringe; g.lineWidth = 0.14 * ppu; g.stroke(); };
    const road = (z0, z1) => { strip(z0, z1, '#a4a6ae'); g.fillStyle = '#f3ecd9'; for (let x = 0; x < PERIOD; x += 4) g.fillRect(X(x), Z((z0 + z1) / 2) - 0.12 * ppu, 2.1 * ppu, 0.24 * ppu); for (const x0 of [26, 92]) for (let i = 0; i < 6; i++) g.fillRect(X(x0 + i * 1.1), Z(z0 + 0.4), 0.6 * ppu, (z1 - z0 - 0.8) * ppu); };
    road(-17.6, -13.6); road(-46, -42); strip(-35, -31.4, '#9fbf9a'); strip(-74, -67, '#8fb6c6');
    const track = (z0, z1) => { strip(z0, z1, '#a89a8e'); for (let i = 0; i < 2600; i++) { const x = rnd() * PERIOD, z = z0 + 0.3 + rnd() * (z1 - z0 - 0.6); g.fillStyle = rnd() < 0.5 ? '#8d8076' : '#c8bcae'; g.fillRect(X(x), Z(z), 0.16 * ppu, 0.12 * ppu); } const zc = (z0 + z1) / 2; for (let x = 0; x < PERIOD; x += 1.6) { g.fillStyle = '#6d5548'; g.fillRect(X(x), Z(zc - 2.3), 0.62 * ppu, 4.6 * ppu); g.fillStyle = 'rgba(255,240,215,.28)'; g.fillRect(X(x), Z(zc - 2.3), 0.1 * ppu, 4.6 * ppu); } for (const s of [-1.5, 1.5]) { g.fillStyle = '#5a5762'; g.fillRect(0, Z(zc + s - 0.16), W, 0.32 * ppu); g.fillStyle = '#e9e6dc'; g.fillRect(0, Z(zc + s - 0.13), W, 0.1 * ppu); } };
    track(-3.6, 3.6); track(5.2, 11.4);
    for (let i = 0; i < 420; i++) { const x = rnd() * PERIOD, z = 12 + rnd() * 30; g.strokeStyle = rnd() < 0.5 ? '#7f9a6a' : '#a3b487'; g.lineWidth = 0.12 * ppu; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + (rnd() - 0.5) * 0.4), Z(z - 0.7)); g.stroke(); if (i % 5 === 0) { g.fillStyle = ['#e58fa2', '#f3ecd9', '#e2b04a'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(X(x + Math.cos(k * 1.257) * 0.22), Z(z + Math.sin(k * 1.257) * 0.22), 0.17 * ppu, 0, 7); g.fill(); } } }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(S.paper.sheet, 'repeat'); g.fillRect(0, 0, W, gc.height); }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = THREE.RepeatWrapping; gt.repeat.x = 2; gt.anisotropy = S.paper.map.anisotropy;
  const gn = S.paper.normalMap.clone(); gn.repeat.set(256 / 5, (Z1 - Z0) / 5); gn.needsUpdate = true;
  const groundMat = paperMaterial({ map: gt, normalMap: gn, normalScale: 0.8 });
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(256, Z1 - Z0), groundMat); groundMesh.rotation.x = -Math.PI / 2; groundMesh.position.set(0, 0, (Z0 + Z1) / 2); groundMesh.receiveShadow = true; scene.add(groundMesh);
  await tick();

  // ---- the street: instanced, so a whole city is ~20 draw calls ----------------------------------------------------------------
  const lots = [];                                       // { lot, items: [{ o, z, yaw, s }] }
  const spread = (mesh, items, o) => { const lot = S.lot(mesh, items.length, o); lots.push({ lot, items }); return lot; };
  const B = []; for (const m of K.buildings(S)) { B.push(m); await tick(); }
  const bItems = B.map(() => []);
  const rows = [[-20.5, [0, 2, 5, 3, 4], 7.6], [-25.5, [5, 2, 0, 5, 3], 7.1], [-36.5, [1, 3, 0, 4, 2, 5], 7.2], [-50, [8, 1, 6, 3, 4, 1], 8], [-60, [6, 8, 7, 1], 9.4], [-79, [7, 6, 8], 9.6], [-94, [7, 6, 7, 8], 9]];
  for (const [z, kinds, gap] of rows) for (let x = 0, i = 0; x < PERIOD - gap * 0.6; x += gap, i++) {
    if (z > -22) { const d = ((x + 5.5 + L / 2) % L) - L / 2; if (Math.abs(d) < 9) continue; }        // room for the landmark behind each platform
    const k = kinds[(i * 2 + (i >> 2)) % kinds.length]; bItems[k].push({ o: x + (rnd() - 0.5) * 1.4, z: z + (rnd() - 0.5) * 1.6, yaw: (rnd() - 0.5) * 0.1, s: 0.9 + rnd() * 0.22 });
  }
  B.forEach((m, i) => S.glowing(spread(m, bItems[i])));
  const trees = [K.tree('#7fa35f', '#e9d9a4'), K.tree('#5d8f78', '#f0b9a6'), K.tree('#e0a0ac', '#fff1ee')], tItems = [[], [], []];
  for (let i = 0; i < 46; i++) { const o = i / 46 * PERIOD + rnd() * 2, z = [-12.4, -33, -41, -12.4, -65, -33][i % 6]; if (z > -13 && Math.abs(((o + L / 2) % L) - L / 2) < 18) continue; tItems[i % 3].push({ o, z: z + rnd(), yaw: 0.5 + rnd() * 0.5, s: 0.8 + rnd() * 0.45 }); }
  for (let i = 0; i < 12; i++) tItems[i % 3].push({ o: i * 10.6 + rnd() * 4, z: [19, 26, 23][i % 3], yaw: 0.6, s: 0.8 + rnd() * 0.3 });
  for (let i = 0; i < 3; i++) { spread(S.cross(...trees[i], { res: 0.8 }), tItems[i]); await tick(); }
  const bushes = [K.bush('#86a968', '#f3ecd9'), K.bush('#5f9a86', '#f0a08a')], uItems = [[], []];
  for (let i = 0; i < 44; i++) { const o = i / 44 * PERIOD * 1 + rnd(), z = [13.5, 17.5, -6.4, 22, 14.5, 27][i % 6]; if (z < 0 && Math.abs(((o + L / 2) % L) - L / 2) < 19) continue; uItems[i % 2].push({ o, z: z + rnd(), yaw: (rnd() - 0.5) * 0.4, s: z > 20 ? 1.5 : 0.75 + rnd() * 0.4 }); }
  for (let i = 0; i < 2; i++) { spread(S.card(...bushes[i]), uItems[i]); await tick(); }
  const post = S.cross(...K.lampPost()), pItems = []; for (let x = 6; x < PERIOD; x += 16) pItems.push({ o: x, z: -18.4, yaw: 0.6, s: 0.95 }); S.glowing(spread(post, pItems));
  const fen = []; for (let x = 0; x < PERIOD; x += 6.4) fen.push({ o: x, z: 12.3, yaw: 0, s: 1 }); spread(S.card(...K.fence()), fen); await tick();

  // ---- landmarks ---------------------------------------------------------------------------------------------------------------
  const marks = {}; for (const k of new Set(MARK)) { const m = S.card(...K.LANDMARKS[k](), { res: 0.95 }); S.glowing(m); m.visible = false; scene.add(m); marks[k] = [m]; await tick(); }

  // ---- two station rigs, used in turn ------------------------------------------------------------------------------------------------
  const deckMesh = S.box({ w: 34, h: 1.5, d: 6.2, res: 0.6, rim: 0.05, paints: { front: (P) => { P.gradient('#b9b2a4', '#d6cfbf', 0); P.marks('brick', { color: '#8d8578', alpha: 0.4, size: 0.5, units: true }); }, side: (P) => P.fill('#b9b2a4'),
    roof: (P) => { const b = P.box; P.fill('#ddd5c3'); P.marks('panel', { color: '#b7ad9a', alpha: 0.5, size: 1.1, units: true }); P.layer((g) => g.fillRect(b.x0, b.y0 + 0.75, b.w, 0.6), '#eebd45', { depth: 0.6 }); P.layer((g) => g.fillRect(b.x0, b.y0, b.w, 0.26), C.white, { depth: 0.5 }); } } });
  const standers = K.PEOPLE.map((o, i) => S.card(...K.stander(o, i))); await tick();
  const vend = S.card(...K.vending()); S.glowing(vend);
  const signFrame = [P2.shape.roundedRect(10.4, 4.3, 0.35), (P) => { P.gradient('#e9edec', '#c6cecf', 0); }];
  const rigs = [0, 1].map((r) => {
    const deck = r ? deckMesh.clone() : deckMesh; scene.add(deck);
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 300; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const sign = new THREE.Group(), back = S.card(...signFrame), face = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 3.87), new THREE.MeshLambertMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.12 }));
    back.position.y = 4.4; face.position.set(0, 6.55, 0.07); sign.add(back, face);
    for (const x of [-3.8, 3.8]) { const leg = S.card(P2.shape.rect(0.45, 4.6), (P) => P.gradient('#8d979e', '#6d7780', 0)); leg.position.set(x, 0, -0.14); sign.add(leg); }
    S.glows.push((v) => { face.material.emissiveIntensity = 0.12 + v * 0.36; });
    const crowd = [0, 1, 2, 3].map((i) => { const m = standers[(i + r * 2) % 5].clone(); m.userData.dx = [-13.4, -10.2, 9.8, 13.2][i]; m.userData.dz = [-1.8, -3.2, -2.2, -3.4][i]; return m; }), v = vend.clone(); v.userData.dx = 11.7; v.userData.dz = -4.4; crowd.push(v);
    scene.add(sign, ...crowd); return { deck, sign, crowd, cv, tx, at: null };
  });
  const paintSign = (rig, i) => {
    const g = rig.cv.getContext('2d'), n = STATIONS.length, [en, ja] = STATIONS[i], prev = STATIONS[(i + n - 1) % n], next = STATIONS[(i + 1) % n];
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 768, 300); g.fillStyle = C.lime; g.fillRect(0, 206, 768, 40); g.fillStyle = C.limeD; g.beginPath(); g.moveTo(690, 196); g.lineTo(752, 226); g.lineTo(690, 256); g.fill(); g.fillStyle = C.sodium; g.fillRect(364, 200, 40, 52);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.font = `800 ${ja.length > 5 ? 66 : 104}px ${JP}`; g.fillText(ja, 384, 78, 560); g.font = `700 44px Inter,'Helvetica Neue',sans-serif`; g.fillText(en, 384, 166, 600);
    g.strokeStyle = C.lime; g.lineWidth = 9; g.strokeRect(26, 26, 88, 104); g.font = `800 34px Inter,'Helvetica Neue',sans-serif`; g.fillText('JY', 70, 54); g.font = `800 46px Inter,'Helvetica Neue',sans-serif`; g.fillText(String(i + 1).padStart(2, '0'), 70, 98);
    g.font = `600 26px ${JP}`; g.textAlign = 'left'; g.fillText(prev[1] + '  ' + prev[0], 22, 274, 300); g.textAlign = 'right'; g.fillText(next[1] + '  ' + next[0], 746, 274, 300);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.7; g.fillStyle = g.createPattern(S.paper.sheet, 'repeat'); g.fillRect(0, 0, 768, 300); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; rig.tx.needsUpdate = true;
  };
  await tick();

  // ---- the train: our car is cut open toward the camera, its neighbours are whole ------------------------------------------------------
  const train = new THREE.Group(), car = new THREE.Group(); scene.add(train); train.add(car); car.position.y = 1.15;
  const put = (m, x, y, z, ry = 0, rx = 0, parent = car) => { m.position.set(x, y, z); m.rotation.set(rx, ry, 0); parent.add(m); return m; };
  const [fw, fp, fh] = K.farWall(); put(S.card(fw, fp, { holes: fh, thickness: 0.16, back: 'kraft', res: 0.8 }), 0, 0, -3.05); await tick();
  put(S.card(...K.nearSill(), { thickness: 0.16, res: 0.8 }), 0, -0.35, 3.1);
  const floor = S.flat(P2.shape.rect(28, 6.1), (P) => { P.fill('#b5a795'); P.marks('panel', { color: '#8f8273', alpha: 0.45, size: 1.3, units: true }); P.layer((g) => g.fillRect(-14, 2.4, 28, 0.5), '#e2b04a', { depth: 0.5 }); }, { res: 0.7 }); put(floor, 0, 0, 3.05);
  for (const s of [-1, 1]) { const end = S.card(P2.shape.rect(6.2, 7.6), (P) => { P.gradient('#efe6d2', '#d9cfba', 0); P.layer(P2.shape.roundedRect(2.3, 5.6, 0.2), C.steel); P.layer(P2.shape.roundedRect(1.5, 2.6, 0.2).map(([x, y]) => [x, y + 2.5]), '#5d6f88'); }, { thickness: 0.16 }); put(end, s * 14, 0, 0, Math.PI / 2); }
  const seat = S.box({ w: 25.4, h: 1.35, d: 1.7, res: 0.7, paints: { front: (P) => { P.gradient('#58704a', '#6f8c58', 0); }, side: (P) => P.fill('#58704a'), roof: (P) => { P.fill('#7d9c62'); P.marks('dot', { color: '#e9d9a4', alpha: 0.6, size: 0.9, units: true, density: 1.4 }); P.layer((g) => { for (let i = 1; i < 10; i++) g.fillRect(-12.7 + i * 2.54 - 0.05, 0, 0.1, 2); }, '#56713f', { depth: 0.4 }); } } }); put(seat, 0, 0, -1.2);
  put(S.card(P2.shape.roundedRect(25.4, 1.5, 0.3), (P) => { P.fill('#76955c'); P.layer((g) => { for (let i = 0; i < 10; i++) { g.beginPath(); g.roundRect(-12.55 + i * 2.54, 0.12, 2.3, 1.2, 0.25); g.fill(); } }, '#86a66a', { depth: 0.6 }); }), 0, 1.4, -2.8);
  const rail = S.card(P2.shape.rect(27.6, 0.24), (P) => P.fill('#8d979e')); put(rail, 0, 7.25, -0.35);
  const cornice = S.card(P2.shape.rect(28, 1.5), (P) => { P.gradient('#f7f0e0', '#e2d9c4', 0); P.layer((g) => g.fillRect(-14, 0.5, 28, 0.36), '#fff6dc', { depth: 0.5 }); P.glow((g) => g.fillRect(-14, 0.5, 28, 0.36)); }); put(cornice, 0, 7.55, -3, 0, 0.9); S.glowing(cornice);
  const straps = []; const st = S.card(...K.strap()); for (let i = 0; i < 12; i++) { const h = new THREE.Group(), m = i ? st.clone() : st; m.position.y = -2.2; h.add(m); put(h, -12.6 + i * 2.3, 7.3, -0.25); h.rotation.y = (i % 2 ? 1 : -1) * 0.25; straps.push(h); }
  await tick();
  const outer = K.outerSide(S); S.glowing(outer); for (const s of [-1, 1]) { const m = s > 0 ? outer.clone() : outer; m.position.set(s * 28.3, 0.8, 3.1); train.add(m); }
  const wheels = [], wh = S.card(...K.wheel()); for (const x of [-38, -35.4, -21.4, -18.8, -10.6, -8, 8, 10.6, 18.8, 21.4, 35.4, 38]) { const h = new THREE.Group(), m = wheels.length ? wh.clone() : wh; m.position.y = -0.9; h.add(m); h.position.set(x, 0.95, 3.02); train.add(h); wheels.push(h); }
  await tick();

  // ---- passengers -------------------------------------------------------------------------------------------------------------------------
  const riders = [], sit = (o, x, hero) => { const g = new THREE.Group(), b = S.card(...K.seatedBody(o)), neck = new THREE.Group(), sleep = S.card(...K.head(o, false), { res: hero ? 1.5 : 1.1 }); neck.position.set(0, 3.15, 0.14); neck.add(sleep); g.add(b, neck); put(g, x, 0.05, 0.15); const r = { g, neck, sleep, ph: x * 1.7 }; if (hero) { r.awake = S.card(...K.head(o, true), { res: 1.5 }); r.awake.visible = false; neck.add(r.awake); } riders.push(r); return r; };
  [[0, -11.2], [1, -7.6], [2, -3.9], [3, 5], [4, 8.5]].forEach(([i, x]) => sit(K.PEOPLE[i], x)); await tick();
  const hero = sit(K.HERO, 0.6, true); hero.g.position.z = 0.5; hero.g.scale.setScalar(1.12);
  const zs = [], z0 = S.card(...K.zed(), { res: 1.4 }); for (let i = 0; i < 3; i++) { zs.push(i ? z0.clone() : z0); zs[i].castShadow = false; car.add(zs[i]); }
  const bang = S.card(...K.bang(), { res: 1.4 }); bang.visible = false; car.add(bang); await tick();
  // a burst of cut paper when you wake in time
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 90), bit = []; bits.frustumCulled = false; bits.visible = false; car.add(bits);
  { const cs = [C.sodium, C.lime, C.coral, '#8ea3ff', C.white, C.mustard].map((c) => new THREE.Color(c)); for (let i = 0; i < 90; i++) { bits.setColorAt(i, cs[i % 6]); bit.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: rnd() * 6, w: 3 + rnd() * 6 }); } }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);

  const W = { S, dist: 0, speed: 0, awake: 0, party: 0, sleepy: true, zoomTo: 1, shiftTo: 1 }; shift = 1;
  W.wake = (good) => { W.awake = good ? 99 : 1.1; if (good) { W.party = 2.6; bits.visible = true; for (const b of bit) { b.p.set(0.6 + (rnd() - 0.5), 4.6, 0.8); b.v.set((rnd() - 0.5) * 11, 7 + rnd() * 8, 1 + rnd() * 6); } } };
  W.sleep = () => { W.awake = 0; };
  W.mood = (a, b, k) => S.mood(a, b, k);

  const layout = () => {
    const dist = W.dist, cache = new Map(), sp = (z) => { const k = Math.round(z); let v = cache.get(k); if (!v) cache.set(k, v = span(k)); return v; };
    gt.offset.x = (dist / PERIOD) % 1; gn.offset.x = (dist / 5) % 1;
    for (const { lot, items } of lots) for (let i = 0; i < items.length; i++) { const it = items[i], x = ((it.o - dist) % PERIOD + PERIOD * 1.5) % PERIOD - PERIOD / 2, p = rise(x, sp(it.z)); lot.set(i, x, 0.02, it.z, it.yaw, it.s, p); }
    const near = Math.round(dist / L); for (const k in marks) marks[k][0].visible = false;
    for (const n of [near, near + (dist / L >= near ? 1 : -1)]) {
      const rig = rigs[((n % 2) + 2) % 2], i = ((n % 30) + 30) % 30, x = n * L - dist; if (rig.at !== i) { rig.at = i; paintSign(rig, i); }
      rig.deck.position.set(x, 0, -3.75); S.fold(rig.sign, x + 1.6, 1.5, -8, 0.05, 1, rise(x + 4, sp(-8)));
      for (const m of rig.crowd) S.fold(m, x + m.userData.dx, 1.5, -3.75 + m.userData.dz, 0.1, 1, rise(x + m.userData.dx, sp(-7)));
      const mk = marks[MARK[i]][0], mx = x - (S.aspect < 0.8 ? 4.6 : 6.4); if (n === near || !mk.visible) S.fold(mk, mx, 0.02, -20.5, 0.06, 1.12, rise(mx, sp(-20)));
    }
  };
  let prevDist = 0, acc = 0, prevV = 0;
  S.onStep((t, dt) => {
    const v = dt > 0 ? (W.dist - prevDist) / dt : 0; prevDist = W.dist; W.speed = damp(W.speed, v, 12, dt); acc = damp(acc, clamp((v - prevV) / Math.max(dt, 0.004) / 160, -1, 1), 7, dt); prevV = v;
    const run = clamp(Math.abs(W.speed) / 50), calm = REDUCED ? 0.25 : 1;
    train.position.y = Math.sin(t * 17) * 0.035 * run * calm; car.rotation.z = Math.sin(t * 5.3) * 0.003 * run * calm;
    for (const w of wheels) w.rotation.z = -W.dist / 0.9;
    straps.forEach((s, i) => { s.rotation.z = (-acc * 0.5 + Math.sin(t * 2.2 + i * 0.7) * 0.07 * (0.3 + run)) * calm; });
    W.awake = Math.max(0, W.awake - dt); const up = W.awake > 0; hero.awake.visible = up; hero.sleep.visible = !up;
    for (const r of riders) { const me = r === hero; r.neck.rotation.z = me && up ? Math.sin(t * 9) * 0.04 : (Math.sin(t * 0.9 + r.ph) * 0.1 + (me ? 0.24 : 0)) * calm - acc * 0.14; r.g.rotation.z = -acc * 0.05; }
    hero.g.position.y = 0.05 + (W.party > 0 ? Math.abs(Math.sin(t * 8)) * 0.5 * clamp(W.party) : 0);
    zs.forEach((z, i) => { const k = (t * 0.32 + i / 3) % 1; z.visible = !up; z.position.set(1.9 + k * 3.4 + Math.sin(k * 7) * 0.25, 5.3 + k * 4.4, 1.2 + k * 0.6); z.rotation.z = -0.25 + Math.sin(k * 6) * 0.2; z.scale.setScalar(0.3 + 0.6 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2) * (k > 0.86 ? (1 - k) / 0.14 : 1)); });
    bang.visible = up; bang.position.set(2.4, 5.6 + Math.sin(t * 10) * 0.12, 1.1); bang.rotation.z = -0.2;
    if (W.party > 0) { W.party -= dt; bit.forEach((b, i) => { b.v.y -= 15 * dt; b.v.multiplyScalar(1 - dt * 0.8); b.p.addScaledVector(b.v, dt); e3.set(b.r + t * b.w, t * b.w * 0.7, b.r); bits.setMatrixAt(i, m4.compose(b.p, q4.setFromEuler(e3), one)); }); bits.instanceMatrix.needsUpdate = true; } else bits.visible = false;
    if (Math.abs(zoom - W.zoomTo) > 1e-3 || Math.abs(shift - W.shiftTo) > 1e-3) { zoom = damp(zoom, W.zoomTo, 3, dt); shift = Math.abs(shift - W.shiftTo) < 2e-3 ? W.shiftTo : damp(shift, W.shiftTo, 3.5, dt); fit(); camera.updateProjectionMatrix(); }
    camera.position.copy(cam0); if (!REDUCED) { camera.position.x += Math.sin(t * 0.31) * 0.5; camera.position.y += Math.sin(t * 0.23) * 0.3; } camera.lookAt(aim);
    S.post.focus.set(0.5, 3.4, 0.5); layout();
  });
  S.mood('morning'); S.start(); return W;
}
