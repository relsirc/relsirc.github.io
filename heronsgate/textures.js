// Surface textures, computed per pixel at load. Each one starts as a height
// field; colour, normal and roughness are all derived from the same stones, so
// light, dirt and wear agree with each other. Everything tiles.
import * as THREE from 'three';
const { floor, min, max, abs, sqrt, hypot, round } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Tileable fractal noise, normalised to 0..1.
function field(S, base, oct, seed, sx = 1, sy = 1) {
  const out = new Float32Array(S * S); let amp = 1, tot = 0;
  for (let o = 0, f = base; o < oct; o++, f *= 2, amp *= 0.5) {
    const fx = max(1, round(f * sx)), fy = max(1, round(f * sy)); tot += amp;
    for (let y = 0; y < S; y++) {
      const v = (y / S) * fy, j = floor(v), b = v - j, g = b * b * (3 - 2 * b), j1 = (j + 1) % fy;
      for (let x = 0; x < S; x++) { const u = (x / S) * fx, i = floor(u), a = u - i, h = a * a * (3 - 2 * a), i1 = (i + 1) % fx; out[y * S + x] += amp * mix(mix(hash(i, j, seed + o), hash(i1, j, seed + o), h), mix(hash(i, j1, seed + o), hash(i1, j1, seed + o), h), g); }
    }
  }
  let lo = 9, hi = -9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
const rgb = (h) => { const c = new THREE.Color(h), o = {}; c.getRGB(o, THREE.SRGBColorSpace); return [o.r, o.g, o.b]; };
const tex = (data, S, srgb) => { const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

// cell(x, y, out) fills out = [height, r, g, b, roughness]; row 0 is the bottom of the tile.
function surface(S, metres, relief, cell) {
  const H = new Float32Array(S * S), col = new Uint8Array(S * S * 4), nor = new Uint8Array(S * S * 4), o = [0, 0, 0, 0, 1];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; cell(x, y, o); H[i] = o[0]; const k = i * 4; col[k] = clamp(o[1]) * 255; col[k + 1] = clamp(o[2]) * 255; col[k + 2] = clamp(o[3]) * 255; col[k + 3] = 255; nor[k + 3] = clamp(o[4]) * 255; }
  const s = (relief * S) / metres / 2; // relief in metres for height 0..1
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, xp = y * S + ((x + 1) % S), xm = y * S + ((x + S - 1) % S), yp = ((y + 1) % S) * S + x, ym = ((y + S - 1) % S) * S + x;
    let nx = (H[xm] - H[xp]) * s, ny = (H[ym] - H[yp]) * s; const l = sqrt(nx * nx + ny * ny + 1), k = i * 4; nor[k] = (nx / l * 0.5 + 0.5) * 255; nor[k + 1] = (ny / l * 0.5 + 0.5) * 255; nor[k + 2] = (0.5 / l + 0.5) * 255;
  }
  const rough = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { rough[i * 4 + 1] = nor[i * 4 + 3]; nor[i * 4 + 3] = 255; }
  const t = { map: tex(col, S, true), normalMap: tex(nor, S), roughnessMap: tex(rough, S) };
  for (const q of Object.values(t)) q.repeat.setScalar(1 / metres);
  return t;
}
const roundedBox = (x, y, w, h, r) => { const a = abs(x) - w / 2 + r, b = abs(y) - h / 2 + r; return r - hypot(max(a, 0), max(b, 0)) - min(max(a, b), 0); }; // positive inside

// The scanned surfaces (see bake-scans.py): one file holding a JSON index and WebP
// pictures. Resolves to null if it cannot be had, and the computed ones below are used.
export async function loadScans(url) {
  try {
    const el = document.querySelector(`script[data-pack="${url.split('?')[0]}"]`); let buf; // the single-file export carries it in the page
    if (el) { const s = atob(el.textContent), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); el.remove(); buf = b.buffer; } else { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); buf = await r.arrayBuffer(); }
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {}, jobs = [];
    for (const [k, h] of Object.entries(head)) { const o = out[k] = {}; for (const [z, name] of [['c', 'map'], ['n', 'normalMap'], ['r', 'roughnessMap']]) if (h[z]) jobs.push(createImageBitmap(new Blob([new Uint8Array(buf, 4 + n + h[z][0], h[z][1])], { type: 'image/webp' }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then((im) => { const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (z === 'c') t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / h.m[0], 1 / h.m[1]); t.needsUpdate = true; o[name] = t; })); }
    await Promise.all(jobs); return out;
  } catch (e) { console.warn('scans', e); return null; }
}
const weathering = () => { const K = 256, a = field(K, 3, 5, 131), b = field(K, 6, 4, 137, 4, 0.5), c = field(K, 16, 4, 139), d = new Uint8Array(K * K * 4); for (let i = 0; i < K * K; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; } return tex(d, K); }; // shared world-space noise: R broad, G streaky, B fine

export function makeTextures(mobile, scans) {
  if (scans) return { ...scans, noise: weathering() };
  const S = mobile ? 512 : 1024, A = field(S, 4, 5, 1), B = field(S, 18, 4, 9), G = field(S, 120, 2, 23), P = field(S, 46, 2, 31);
  const pal = ['#f6f1e8', '#ece5da', '#e2ddd6', '#f4ead9', '#dcd8d4', '#efe0d0', '#d8d2c8'].map(rgb), mortar = rgb('#c2b8a6');

  // Ashlar: 5 m tile, 10 courses, hand-cut blocks with chipped edges.
  const M = 5, N = 10, rows = []; for (let r = 0; r < N; r++) { const c = []; let x = hash(r, 1, 5) * 0.6; while (x < M - 0.42) { c.push(x); x += 0.52 + hash(r, c.length, 7) * 0.72; } rows.push(c); }
  const ashlar = surface(S, M, 0.034, (x, y, o) => {
    const i = y * S + x, n = A[i], b = B[i], g = G[i], px = ((x / S) * M + (b - 0.5) * 0.03 + M) % M, py = ((y / S) * M + (B[(i * 7 + 991) % (S * S)] - 0.5) * 0.012 + (n - 0.5) * 0.03 + M) % M, ch = M / N, r = floor(py / ch) % N, c = rows[r];
    let k = 0; while (k + 1 < c.length && c[k + 1] <= px) k++; let a = c[k], e = k + 1 < c.length ? c[k + 1] : c[0] + M; if (px < c[0]) { k = c.length - 1; a = c[k] - M; e = c[0]; }
    const id = hash(r, k, 3), w = e - a, lx = px - (a + e) / 2, ly = py - (r + 0.5) * ch, d = roundedBox(lx, ly, w - 0.022, ch - 0.02, 0.045) - max(0, b - 0.56) * 0.11;
    const face = ss(0, 0.034, d), tilt = (hash(r, k, 11) - 0.5) * (lx / w) * 0.34 + (hash(r, k, 13) - 0.5) * (ly / ch) * 0.3, pit = ss(0.74, 0.9, P[i]) * 0.2 * hash(r, k, 17);
    o[0] = face * (0.62 + tilt + (b - 0.5) * 0.3 + (g - 0.5) * 0.12 - pit) + (1 - face) * (0.1 + g * 0.1);
    const q = pal[floor(id * pal.length)], l = (0.88 + hash(r, k, 19) * 0.2) * (0.83 + b * 0.22 + (g - 0.5) * 0.1) - pit * 0.5 + ss(0.06, 0.02, d) * face * 0.06, dirt = ss(0.5, 0.95, n) * 0.16;
    for (let z = 0; z < 3; z++) o[z + 1] = mix(mortar[z] * (0.66 + g * 0.22), q[z] * l, face) * (1 - dirt * (0.75 + z * 0.18));
    o[4] = mix(1, 0.8 + g * 0.14, face);
  });

  // Street setts: 3.2 m tile, worn smooth on the crown, grit and moss in the joints.
  const sp = ['#f3ebde', '#e4ddd4', '#fbf0dc', '#d6d2cd', '#f0e0c8', '#e8e1d9'].map(rgb), joint = rgb('#a89d8a'), moss = rgb('#97977a'), RW = 20, CW = 13, SM = 3.2;
  const setts = surface(S, SM, 0.03, (x, y, o) => {
    const i = y * S + x, b = B[i], g = G[i], rh = SM / RW, py = (y / S) * SM + (A[i] - 0.5) * 0.05 + SM, r = floor(py / rh) % RW, cw = SM / CW, px = (x / S) * SM + (r % 2) * cw * 0.5 + (hash(r, 0, 41) - 0.5) * 0.04 + SM, c = floor(px / cw) % CW;
    const lx = (px % cw) - cw / 2 + (hash(r, c, 43) - 0.5) * 0.02, ly = (py % rh) - rh / 2 + (hash(r, c, 47) - 0.5) * 0.012, d = roundedBox(lx, ly, cw - 0.026 - hash(r, c, 49) * 0.02, rh - 0.022 - hash(r, c, 51) * 0.012, 0.042) - max(0, b - 0.6) * 0.05;
    const f = ss(0, 0.02, d), dome = sqrt(clamp(d / 0.062)), sink = hash(r, c, 53) * 0.2; o[0] = f * (0.36 + dome * 0.5 - sink + (b - 0.5) * 0.14 + (g - 0.5) * 0.08) + (1 - f) * g * 0.14;
    const q = sp[floor(hash(r, c, 57) * sp.length)], l = (0.88 + hash(r, c, 59) * 0.22) * (0.9 + b * 0.16 + (g - 0.5) * 0.12), m = ss(0.5, 0.75, A[i]) * 0.75;
    for (let z = 0; z < 3; z++) o[z + 1] = mix(mix(joint[z], moss[z], m) * (0.62 + g * 0.45), q[z] * l, f);
    o[4] = mix(1, 0.86 - dome * 0.24 + g * 0.1, f);
  });

  // Lime plaster: 7 m tile, trowel sweep, hairline cracks, a few lost patches over brick.
  const C1 = field(S, 5, 4, 61), T1 = field(S, 9, 4, 67, 2.2, 0.7), brick = rgb('#b0785c');
  const plaster = surface(S, 7, 0.016, (x, y, o) => {
    const i = y * S + x, n = A[i], b = B[i], g = G[i], t = T1[i], crack = ss(0.0065, 0.001, abs(C1[i] - 0.5)) * ss(0.45, 0.62, n), lost = ss(0.845, 0.87, n * 0.86 + b * 0.14), ux = (x / S) * 28, uy = (y / S) * 84, r = floor(uy), bx = (ux + (r % 2) * 0.5) % 1, by = uy % 1, jb = min(ss(0, 0.05, min(bx, 1 - bx)), ss(0, 0.14, min(by, 1 - by)));
    o[0] = mix(0.72 + (t - 0.5) * 0.3 + (b - 0.5) * 0.16 + (g - 0.5) * 0.07 - crack * 0.35, jb * 0.22 + g * 0.06, lost);
    const l = 0.86 + (t - 0.5) * 0.12 + (b - 0.5) * 0.07 + (g - 0.5) * 0.05 - crack * 0.2, w = ss(0.35, 0.8, C1[i]) * 0.07, bl = (0.72 + hash(r, floor(ux + (r % 2) * 0.5) % 28, 71) * 0.4) * mix(0.62, 1, jb);
    o[1] = mix(l + w * 0.2, brick[0] * bl, lost); o[2] = mix(l - w * 0.3, brick[1] * bl, lost); o[3] = mix(l - w * 1.3, brick[2] * bl, lost); o[4] = 0.94;
  });

  // Roof: 2.4 m tile of lapped plates. Rows climb the slope, so +v is uphill.
  const TR = 10, TC = 9, TM = 2.4;
  const scales = surface(S, TM, 0.05, (x, y, o) => {
    const i = y * S + x, g = G[i], b = B[i], v = (1 - (y + 0.5) / S) * TR; let r = floor(v), f = v - r; const u0 = (x / S) * TC;
    const pick = (row) => { const q = (u0 + (((row % 2) + 2) % 2) * 0.5) % TC, c = floor(q); return [q - c, c]; };
    let [u, c] = pick(r); const jig = (hash(r, c, 81) - 0.5) * 0.12, end = 0.93 + jig - (1 - sqrt(max(0, 1 - (2 * u - 1) ** 2))) * 0.26; let depth = 0;
    if (f > end) { r++; f -= 1; depth = 1; [u, c] = pick(r); }
    r = (r + TR) % TR; const gap = ss(0, 0.045, min(u, 1 - u)), along = clamp((f + 1 - (depth ? 0 : 0)) / 2), t = depth ? 0.14 : 0.42 + f * 0.46;
    o[0] = (t + (hash(r, c, 83) - 0.5) * 0.12 + (g - 0.5) * 0.06 + (b - 0.5) * 0.1 - (1 - (abs(2 * u - 1)) ** 2) * -0.05) * mix(0.35, 1, gap);
    const l = (0.74 + hash(r, c, 87) * 0.3) * (0.86 + b * 0.22 + (g - 0.5) * 0.1) * mix(0.55, 1, gap) * (depth ? 0.5 : mix(0.72, 1.05, ss(0, 0.55, f))), run = ss(0.55, 0.8, T1[(y * S + x) % (S * S)]) * 0.12, w = hash(r, c, 89) * 0.1;
    o[1] = l * (1 - run) + w * 0.5; o[2] = l + w * 0.1; o[3] = l * (1 - run * 0.5) + w * 0.1; o[4] = 0.66 + g * 0.2 + along * 0;
  });

  // Boards: 2 m tile, four planks, grain running up the length.
  const W1 = field(S, 8, 4, 97, 6, 0.4), W2 = field(S, 40, 2, 101, 3, 0.15);
  const wood = surface(S, 2, 0.012, (x, y, o) => {
    const i = y * S + x, u = (x / S) * 4, c = floor(u), f = u - c, e = ss(0, 0.035, min(f, 1 - f)), w = W1[i], q = W2[i], l = (0.72 + hash(c, 0, 103) * 0.22) * (0.72 + w * 0.36 + (q - 0.5) * 0.26) * mix(0.25, 1, e);
    o[0] = e * (0.6 + (w - 0.5) * 0.5 + (q - 0.5) * 0.35); o[1] = l * 1.04; o[2] = l * 0.97; o[3] = l * 0.88; o[4] = 0.8 + q * 0.16;
  });

  // Meadow: 6 m tile of tufts and bare soil, for the terrain.
  const Q = field(S, 64, 3, 107, 1, 1);
  const grass = surface(S, 6, 0.06, (x, y, o) => { const i = y * S + x, n = A[i], q = Q[i], g = G[i], l = 0.6 + q * 0.42 + (g - 0.5) * 0.24 + (n - 0.5) * 0.12; o[0] = q * 0.7 + g * 0.3; o[1] = l * 1.02; o[2] = l; o[3] = l * 0.84; o[4] = 1; });

  return { ashlar, setts, plaster, scales, wood, grass, noise: weathering() };
}

// World-space ageing, so repeats disappear and every wall is dirty where it should be:
// rain streaks, damp near the water, splash-back at the foot, moss on ledges.
export const clock = { value: 0 };
export function weather(m, noise, { moss = 0, streak = 0, foot = 0, broad = 0.2, far = 0, cliff = false, rock = null, bed = null } = {}) {
  const land = cliff && rock && bed; // the terrain: turf, with scanned rock on the steeps and shingle by the water
  m.onBeforeCompile = (s) => {
    s.uniforms.uNz = { value: noise }; s.uniforms.uT = clock; if (land) { s.uniforms.uRk = { value: rock.map }; s.uniforms.uRn = { value: rock.normalMap }; s.uniforms.uBd = { value: bed.map }; s.uniforms.uBn = { value: bed.normalMap }; }
    s.vertexShader = (cliff ? '' : 'attribute float aFoot;\n') + 'varying vec3 vWp,vWn;varying float vFt;\n' + s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(modelMatrix)*objectNormal);vFt=${cliff ? '-99.' : 'aFoot'};`);
    s.fragmentShader = 'uniform float uT;uniform sampler2D uNz;varying vec3 vWp,vWn;varying float vFt;\n' + (land ? 'uniform sampler2D uRk,uRn,uBd,uBn;float gRk,gBd;vec3 gW;\n' : '') + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 wn=normalize(vWn);float n1=texture2D(uNz,vWp.xz*.013+vWp.y*.017).r,n2=texture2D(uNz,vec2(vWp.x+vWp.z,vWp.y)*.07).b,n3=texture2D(uNz,vWp.xz*.11).b;
        { float cs=texture2D(uNz,vWp.xz*.0021+uT*vec2(.0030,.0013)).r*.65+texture2D(uNz,vWp.zx*.0047+uT*vec2(.0021,-.0034)).r*.35;diffuseColor.rgb*=mix(.66,1.07,smoothstep(.4,.56,cs)); } /* clouds going over */
        ${far ? `{ vec3 q=texture2D(map,vMapUv*.31+vec2(.37,.11)).rgb;diffuseColor.rgb*=mix(1.,dot(q,vec3(.3,.6,.1))/${far.toFixed(2)},.5*smoothstep(12.,60.,length(vViewPosition))); } /* far off, a larger copy laid over hides the repeat */` : ''}
        float side=1.-smoothstep(.25,.7,abs(wn.y));
        diffuseColor.rgb*=mix(1.-${broad.toFixed(2)},1.+${(broad * 0.7).toFixed(2)},n1);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.02,.97,.91),smoothstep(.45,.8,n2)*.5);
        float st=smoothstep(.5,.86,texture2D(uNz,vec2((vWp.x+vWp.z)*.06,vWp.y*.011)).g)*side;
        diffuseColor.rgb*=1.-st*${streak.toFixed(2)};
        float fh=vWp.y-vFt,ft=step(0.,fh+3.)*smoothstep(1.5+n2,.0,fh)*side*${foot.toFixed(2)};
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.53,.46),ft);
        float wet=smoothstep(-6.2+n2*2.4,-8.4,vWp.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.1,.062)*(.6+n2),wet*.86);
        float ms=smoothstep(.56,.72,n3*.55+n1*.5)*smoothstep(.12,.75,wn.y)*${moss.toFixed(2)};
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.2,.065)*(.6+n2*.9),ms);
        ${land ? `vec3 tw=pow(abs(wn),vec3(4.));gW=tw/(tw.x+tw.y+tw.z);
        { vec3 far=texture2D(map,vMapUv*.23).rgb;diffuseColor.rgb*=mix(vec3(1.),far/vec3(.6,.6,.4),.55); } /* a second, larger weave, so the turf does not repeat */
        gRk=1.-smoothstep(.7,.84,wn.y+(n2-.5)*.16);gBd=(1.-smoothstep(-8.,-6.1,vWp.y+(n2-.5)*1.6))*(1.-gRk*.6);
        vec3 rc=texture2D(uRk,vWp.zy/4.2).rgb*gW.x+texture2D(uRk,vWp.xy/4.2).rgb*gW.z+texture2D(uRk,vWp.xz/4.2).rgb*gW.y;rc=mix(rc,texture2D(uRk,vec2(vWp.x*.83+vWp.z*.71,vWp.y*1.1+vWp.x*.2)/13.).rgb,.5);rc*=.62+.5*texture2D(uNz,vec2((vWp.x+vWp.z)*.012,vWp.y*.07+n1*.4)).g;
        diffuseColor.rgb=mix(diffuseColor.rgb,rc*vec3(.86,.84,.8),gRk);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uBd,vWp.xz/2.4).rgb*.8,gBd);diffuseColor.rgb*=mix(1.,.5,smoothstep(-8.1,-8.7,vWp.y+.12*sin(uT*.9+(vWp.x+vWp.z)*.5)));` : cliff ? `float rk=1.-smoothstep(.72,.86,wn.y);float bd=texture2D(uNz,vec2((vWp.x+vWp.z)*.012,vWp.y*.09+n1*.3)).g;
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.23,.17,.115),vec3(.5,.4,.28),bd)*(.65+n2*.6),rk);` : ''}
      }`);
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor*=mix(1.,${land ? '.55' : '.28'},smoothstep(-7.9,-8.5,vWp.y+.16*sin(uT*.9+(vWp.x+vWp.z)*.5)));`);
  };
  if (land) { const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 wn=normalize(vWn),rx=texture2D(uRn,vWp.zy/4.2).xyz*2.-1.,ry=texture2D(uRn,vWp.xz/4.2).xyz*2.-1.,rz=texture2D(uRn,vWp.xy/4.2).xyz*2.-1.,bn=texture2D(uBn,vWp.xz/2.4).xyz*2.-1.;
        vec3 rn=normalize(wn*1.1+vec3(0.,rx.y,rx.x)*gW.x+vec3(ry.x,0.,ry.y)*gW.y+vec3(rz.x,rz.y,0.)*gW.z),sn=normalize(wn+vec3(bn.x,0.,bn.y)*.9);
        normal=normalize(mix(normal,(viewMatrix*vec4(rn,0.)).xyz,gRk));normal=normalize(mix(normal,(viewMatrix*vec4(sn,0.)).xyz,gBd)); }`); }; }
  m.customProgramCacheKey = () => ['w', moss, streak, foot, broad, far, cliff, !!land].join();
  return m;
}
