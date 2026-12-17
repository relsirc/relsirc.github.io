// The Low Town: a quarter of Heronsgate drowned in the flood year, reached by a
// stair that comes up once the Undertow is dead. The sea is still over it. A
// lantern holds the water open round the walker; each street lamp, once lit,
// holds its own piece of street open for good. Out between lamps the flame
// burns down, and Barnacks come through the walls of water.
// "Holes" are circles cut in the sea: sky.js leaves the surface out inside
// them, and one instanced cylinder draws the standing water at their edges.
import * as THREE from 'three';
import { pool } from './fire.js';
import { U } from './sky.js';
import { QUAY } from './plan.js';
import { animate, lod } from './people.js';
import { strike } from './raid.js';
import { disc, pip } from './chart.js';
import { clamp, mix, ss, rng, WATER, groundY, clearance } from './world.js';
const { sin, cos, PI, max, min, abs, hypot, exp, sqrt, random, floor, atan2 } = Math, V = THREE.Vector3;
export const FLOOR = -20, HOLES = 13;
const NODES = [ // plaza, and what the Lamplighter painted on its post
  { x: -147, z: -287, r: 5.6, name: 'The first lamp', title: 'Stair Foot', text: 'A lantern hangs here, dry as the night it was hung. The sea leans away from its flame.', act: 'Take the lantern' },
  { x: -163, z: -283, r: 6.4, name: 'Painted on the post', title: 'Cooper’s Cross', text: '“Water at the kerb. Lit at dusk. Ysolde’s boat took nineteen.”' },
  { x: -161, z: -261, r: 5.6, name: 'Painted on the post', title: 'Eel Row', text: '“Water at the knee. Lit late. Carried the ladder on my head.”' },
  { x: -184, z: -290, r: 8, name: 'Painted on the post', title: 'The Sunk Market', text: '“The reef folk came up with the water. They are not thieves. They are cold and it is dark.”' },
  { x: -175, z: -313, r: 5.8, name: 'Painted on the post', title: 'Net Lofts', text: '“Lit from a window. Ysolde waved at the light. I did not call out.”' },
  { x: -203, z: -271, r: 7.4, name: 'Painted on the post', title: 'Cradle Dock', text: '“Lit from a boat. It is not my boat.”' },
  { x: -208, z: -302, r: 7, name: 'Painted on the post', title: 'Roof’s End', text: '“Last one, from the roof. She is still out there, so it stays lit.”' },
];
const WAYS = [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5], [3, 6], [2, 5], [4, 6]], HALF = 3.2, STAIR = { x0: -141.4, x1: -121, z: -287, w: 2.3 }, LIT = 7.4, DOOR = { x: -214.2, z: -305.5 };
const seg = (x, z, a, b) => { const ux = b.x - a.x, uz = b.z - a.z, t = clamp(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz)); return hypot(x - a.x - ux * t, z - a.z - uz * t); };
const streets = (x, z) => { let d = 1e3; for (const n of NODES) d = min(d, hypot(x - n.x, z - n.z) - n.r); for (const [a, b] of WAYS) d = min(d, seg(x, z, NODES[a], NODES[b]) - HALF); return d; };
const stair = (x, z) => max(STAIR.x0 - 2 - x, x - STAIR.x1 - 1.5, abs(z - STAIR.z) - STAIR.w);

export const HOLE_GLSL = `uniform vec3 uHole[${HOLES}];uniform float uHoles;
float lap(vec2 p){return .2*sin(p.x*1.1+uT*1.3)*sin(p.y*.9-uT*1.1)+.09*sin(p.x*3.1-uT*2.1+p.y*2.3);}
float hole(vec2 p,int skip){float d=1e3;for(int i=0;i<${HOLES};i++){vec3 h=uHole[i];if(h.z>0.&&i!=skip)d=min(d,length(p-h.xy)-h.z);}return d+lap(p);}\n`;
const N3 = 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';

export function makeLowTown(scene, W, { mobile, sound, uH, gob, solids: worldSolids }) {
  const root = new THREE.Group(), hole = U.uHole.value, R = rng(431); root.visible = false; scene.add(root);
  const S = { mode: 'shut', k: 0, flame: 1, has: false, in: false, sweep: 0, lit: new Set(), last: 0, want: false, grand: 0, t: 0, deepness: 0, hurt: 0, read: false, ambush: 3, shake: 0 };
  const solids = [{ x: -187.5, z: -287, r: 1.5 }, { x: -181, z: -294.4, r: 1.5 }, { x: -206.5, z: -268.5, r: 2.2 }, ...NODES.map((n, i) => ({ x: n.x + (i ? 1.9 : 1.6), z: n.z + (i ? 1.4 : 2.6), r: 0.34, post: i }))], posts = solids.filter((s) => s.post !== undefined);

  /* ---------- drowned materials: the city's own textures, forty years under ---------- */
  const uLow = { uT: U.uT, uDay: U.uPow, uLamp: { value: NODES.map((n, i) => new THREE.Vector3(n.x + (i ? 1.9 : 1.6), n.z + (i ? 1.4 : 2.6), 0)) } }, drown = (src, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, map: src?.map || null, normalMap: src?.normalMap || null, alphaTest: src?.alphaTest || 0, side: src?.side ?? 0, ...o });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, uLow); s.vertexShader = 'varying vec3 vWp,vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vWn=mat3(modelMatrix)*normal;');
      s.fragmentShader = 'varying vec3 vWp,vWn;uniform float uT,uDay;uniform vec3 uLamp[7];\n' + N3 + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float n=n3(vWp*.45),n2=n3(vWp*1.7+4.),n4=n3(vWp*5.5),up=clamp(vWn.y,0.,1.),h=(vWp.y+20.)/11.;vec3 c=diffuseColor.rgb*vec3(.62,.8,.8);
        c=mix(c,vec3(.035,.1,.075)*(.5+n2),smoothstep(.42,.75,n*.7+n2*.3+up*.22-.1*h)*.82);
        c=mix(c,mix(vec3(.4,.1,.14),vec3(.5,.27,.1),step(.5,n3(vWp*.21+9.)))*(.5+.7*n4),smoothstep(.7,.8,n2*.5+n*.3+n4*.2)*.75);
        float n5=n3(vWp*15.),b=smoothstep(.66,.74,n5)*smoothstep(.5,.68,n3(vWp*.8+2.));c=mix(c,vec3(.56,.56,.46)*(.5+n5*.6),b*.75);c*=mix(.55,1.,smoothstep(-.05,.3,h));diffuseColor.rgb=c; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q=vWp.xz*.55+vWp.y*.25;float a=abs(n3(vec3(q,uT*.35))-.5)+abs(n3(vec3(q*1.9+3.,uT*.5))-.5)*.6;totalEmissiveRadiance+=vec3(.05,.2,.19)*pow(1.-clamp(a*2.2,0.,1.),3.)*.55*(.25+.5*clamp(vWn.y,0.,1.))*(.25+.75*uDay);
        float g=0.;for(int i=0;i<7;i++){vec3 k=uLamp[i];if(k.z>.01){vec3 d=vec3(k.x,-15.8,k.y)-vWp;float l=length(d);g+=k.z*exp(-l*.2)*(.45+.55*max(dot(normalize(vWn),d/l),0.));}}totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.5,.74,.26)*g*.75; }`); };
    m.customProgramCacheKey = () => 'drowned' + (src?.map ? 1 : 0) + (src?.alphaTest ? 'a' : ''); return m; };
  const M = W.mats, mats = { stone: drown(M.stone), pave: drown(M.pave), plaster: drown(M.plaster), roof: drown(M.roof), wood: drown(M.wood), ivy: drown(M.ivy), cloth: drown(null, { side: 2 }), gold: drown(null, { color: 0x9b7a3c, roughness: 0.4 }), dark: drown(null, { color: 0x1c1a18 }), leaf: drown(null), winA: new THREE.MeshStandardMaterial({ color: 0x0a1416, roughness: 0.12 }), winB: new THREE.MeshStandardMaterial({ color: 0x0c1a1c, roughness: 0.16 }), glow: new THREE.MeshBasicMaterial({ color: 0x2c5a58 }) };

  /* ---------- streets and houses ---------- */
  const K = new W.Kit(), F = FLOOR, STONE = 0xb9a78c, built = [];
  for (const n of NODES) K.add('pave', new THREE.CylinderGeometry(n.r + 1, n.r + 1.3, 0.5, 26), { at: [n.x, F - 0.25, n.z], color: 0xcdbb9c });
  for (const [a, b] of WAYS) { const p = NODES[a], q = NODES[b], l = hypot(q.x - p.x, q.z - p.z); K.add('pave', new THREE.BoxGeometry(HALF * 2 + 1, 0.4, l), { at: [(p.x + q.x) / 2, F - 0.21, (p.z + q.z) / 2], ry: atan2(q.x - p.x, q.z - p.z), color: 0xc2b093 }); }
  const roomy = (x, z, ry, w, d) => { const c = cos(ry), s = sin(ry), e = []; for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) e.push([x + a * w * c + b * d * s, z - a * w * s + b * d * c]); return e.every(([u, v]) => streets(u, v) > 0.25 && stair(u, v) > 2.5 && u < -138) && built.every((q) => hypot(q.x - x, q.z - z) > (q.w + w) * 0.5 + 0.1); };
  const raise = (x, z, ry, w, d, h = 4) => { if (!roomy(x, z, ry, w, d)) return false; built.push({ x, z, ry, w, d, h: F + 6.6 }); W.house(K, R, x, F, z, ry, w, d, h, mobile || R() < 0.35); return true; };
  raise(DOOR.x - 3.9, DOOR.z - 2.2, atan2(6, 3.4), 7.4, 6.4); // the Lamplighter's own, at the end of everything
  for (const [a, b] of WAYS) { const p = NODES[a], q = NODES[b], l = hypot(q.x - p.x, q.z - p.z), ux = (q.x - p.x) / l, uz = (q.z - p.z) / l; for (const s of [-1, 1]) for (let t = 5; t < l - 3; t += 2.2) { const w = 6 + R() * 1.6, d = 5.6 + R(), o = HALF + 0.55 + d / 2; raise(p.x + ux * t - uz * o * s, p.z + uz * t + ux * o * s, atan2(uz * s, -ux * s), w, d, R() < 0.22 ? 7 : 4); } }
  for (const n of NODES) for (let i = 0; i < 22; i++) { const a = (i / 22) * 2 * PI + 0.1, w = 6 + R() * 1.4, d = 5.6 + R(), o = n.r + 0.7 + d / 2; raise(n.x + sin(a) * o, n.z + cos(a) * o, a + PI, w, d, 4); }

  /* ---------- the stair, the posts, the market, a boat that came down whole ---------- */
  const depth = (x) => mix(QUAY.y, F, clamp((STAIR.x1 - x) / (STAIR.x1 - STAIR.x0))), steps = 46; for (let i = 0; i < steps; i++) { const w = (STAIR.x1 - STAIR.x0) / steps, x = STAIR.x1 - (i + 0.5) * w, y = depth(x); K.box('stone', w + 0.02, y + 0.12 - F + 1, STAIR.w * 2 + 1, { at: [x, F - 1, STAIR.z], color: i % 2 ? STONE : 0xaa997f }); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = STAIR.x1 - 1 - i * 2.4; K.box('stone', 0.5, 1.25, 0.5, { at: [x, depth(x), STAIR.z + s * (STAIR.w + 0.35)], color: 0x9c8b72 }); }
  const lamps = posts.map((s, i) => { const x = s.x, z = s.z; K.cyl('stone', 0.36, 0.26, 0.5, 8, { at: [x, F, z], color: 0x8a7c66 }); K.cyl('wood', 0.1, 0.07, 3.3, 8, { at: [x, F + 0.4, z], color: 0x35403c }); K.box('wood', 0.9, 0.09, 0.09, { at: [x, F + 3.2, z], color: 0x35403c }); K.cyl('wood', 0.3, 0.05, 0.34, 6, { at: [x, F + 4.36, z], color: 0x2f5a50 }); K.cyl('wood', 0.16, 0.28, 0.12, 6, { at: [x, F + 3.66, z], color: 0x35403c }); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.58, 6), new THREE.MeshBasicMaterial({ color: 0x1d3b3c })); m.position.set(x, F + 4.07, z); root.add(m); return { i, m, p: new V(x, F + 4, z), heat: 0 }; });
  for (const [x, z, ry, c] of [[-187.5, -287, 0.5, 0x9c4a3c], [-181, -294.4, -0.7, 0x3c7a78]]) { const f = W.frame(x, F, z, ry), o = (a, b, d, color) => ({ at: f(a, b, d), ry, color }); K.box('wood', 2.6, 0.12, 1.2, o(0, 0.85, 0, 0x7a6248)); for (const a of [-1.2, 1.2]) for (const b of [-0.5, 0.5]) K.box('wood', 0.12, 2.3, 0.12, o(a, 0, b, 0x5d4a38)); const cl = new THREE.PlaneGeometry(2.9, 1.9, 6, 4); { const p = cl.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.18 * sin(p.getX(i) * 2.2) + (p.getY(i) < -0.6 ? -0.3 * R() : 0)); } cl.rotateX(-PI / 2 + 0.22).computeVertexNormals(); K.add('cloth', cl, { at: f(0, 2.4, 0), ry, color: c }); for (let i = 0; i < 7; i++) K.add('stone', new THREE.IcosahedronGeometry(0.13 + R() * 0.1, 1), { at: f(-1 + i * 0.33, 1.05, (R() - 0.5) * 0.7), color: [0xc9785c, 0xd8c8a0, 0x8d5bb0][i % 3] }); }
  { const ry = 0.9, f = W.frame(-206.5, F, -268.5, ry), rows = []; for (let i = 0; i <= 10; i++) { const t = i / 10, w = 1.35 * sin(PI * clamp(0.12 + t * 0.86)) ** 0.7, y = 0.3 + 0.55 * (2 * t - 1) ** 2, z = -3.6 + 7.2 * t; rows.push([[-w, 1.25 + y * 0.7, z], [-w * 0.86, 0.6 + y * 0.4, z], [-w * 0.35, 0.12 + y * 0.4, z], [w * 0.35, 0.12 + y * 0.4, z], [w * 0.86, 0.6 + y * 0.4, z], [w, 1.25 + y * 0.7, z]].map(([a, b, c]) => { const q = 0.32; return f(a * cos(q) - b * sin(q), a * sin(q) + b * cos(q) + 0.15, c); })); } const hull = W.strip(rows), back = hull.clone(); back.setIndex([...hull.index.array].reverse()); for (const g of [hull, back]) { g.computeVertexNormals(); K.add('wood', g, { color: 0x8a5a3c }); } for (const z of [-1.6, 0.2, 1.9]) K.box('wood', 2, 0.1, 0.36, { at: f(-0.25, 1.05, z), ry, color: 0xa07a52 }); }
  // coral and tube sponge wherever nobody walks
  const tones = [0xc94f56, 0xe08a3c, 0x9b5fb0, 0xd9a7a0, 0x4f9a92]; for (let i = 0; i < (mobile ? 46 : 120); i++) { const x = -226 + R() * 88, z = -330 + R() * 86, d = streets(x, z); if (d < 0.2 || d > 13 || stair(x, z) < 1 || built.some((q) => hypot(q.x - x, q.z - z) < q.w * 0.62)) continue; const c = tones[floor(R() * 5)], k = 0.7 + R() * 0.9; if (R() < 0.5) for (let j = 0; j < 6; j++) { const a = R() * 7, l = (0.8 + R() * 1.3) * k, g = new THREE.CylinderGeometry(0.06 * k, 0.15 * k, l, 5).translate(0, l / 2, 0).rotateZ((R() - 0.3) * 0.9).rotateY(a); K.add('cloth', g, { at: [x, F - 0.1, z], color: c }); K.add('cloth', new THREE.IcosahedronGeometry(0.13 * k, 0), { at: [x + sin(a) * 0.25, F + l * 0.8, z + cos(a) * 0.25], color: c }); } else for (let j = 0; j < 4; j++) K.add('cloth', new THREE.CylinderGeometry(0.28 * k, 0.16 * k, (0.5 + R() * 1.1) * k, 8), { at: [x + (R() - 0.5) * k, F + 0.35 * k, z + (R() - 0.5) * k], color: c }); }
  K.flush(root, mats); root.children.forEach((o) => { if (o.name === 'roof' || o.name === 'plaster') o.castShadow = !mobile; });
  // the seabed the houses stand in
  { const g = new THREE.PlaneGeometry(130, 120, 40, 36).rotateX(-PI / 2).translate(-186, F - 0.12, -288), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = streets(x, z); p.setY(i, F - 0.14 + 0.9 * ss(6, 22, d) * (0.5 + 0.5 * sin(x * 0.31) * cos(z * 0.27)) - (stair(x, z) < 2 ? 0.8 : 0)); c.set([0.34, 0.31, 0.22], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, drown(null)); m.receiveShadow = true; root.add(m); }

  /* ---------- kelp ---------- */
  { const n = mobile ? 260 : 800, g = new THREE.PlaneGeometry(0.3, 1, 2, mobile ? 12 : 20).translate(0, 0.5, 0), list = []; for (let i = 0; i < n * 5 && list.length < n; i++) { const x = -226 + R() * 90, z = -332 + R() * 90, d = streets(x, z); if (d < 0.35 || d > 14 || stair(x, z) < 1.2 || (R() < 0.5 && n3js(x, z) < 0.5) || built.some((q) => hypot(q.x - x, q.z - z) < q.w * 0.5)) continue; for (let k = 0; k < 4; k++) list.push([x + (R() - 0.5) * 0.9, z + (R() - 0.5) * 0.9, 2.2 + R() * 5.8, R() * 7]); }
    const m = new THREE.MeshStandardMaterial({ color: 0x6d7a2a, side: 2, roughness: 0.5 }); m.onBeforeCompile = (s) => { s.uniforms.uT = U.uT; s.fragmentShader = 'varying float vRib,vH;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.42,1.15,smoothstep(.0,.35,vRib))*mix(.45,1.2,vH);'); s.vertexShader = 'uniform float uT;varying float vRib,vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float h=position.y;vec2 o=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);transformed.x*=(.35+.65*sin(min(h*2.9+.25,3.14)))*(1.+.35*sin(h*38.+o.y*3.));transformed.z+=abs(position.x)*(.5*sin(h*31.+o.x*2.)+.35);vRib=abs(position.x)*6.6;vH=h;transformed.x+=.5*h*h*sin(uT*.8+o.x+h*3.);transformed.z+=.5*h*h*cos(uT*.65+o.y+h*2.6)+.12*sin(h*16.+o.x); }'); }; const im = new THREE.InstancedMesh(g, m, list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, z, h, a], i) => { o.position.set(x, F - 0.2, z); o.rotation.y = a; o.scale.set(0.8 + R() * 0.7, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(0.16 + R() * 0.1, 0.5, 0.3 + R() * 0.25)); }); im.frustumCulled = false; root.add(im); }
  function n3js(x, z) { return 0.5 + 0.5 * sin(x * 0.21 + 1) * cos(z * 0.19); }

  /* ---------- standing water ---------- */
  const wallM = new THREE.ShaderMaterial({ side: 2, transparent: true, uniforms: { ...U, uWarm: { value: 0.6 } },
    vertexShader: 'attribute float aI;uniform float uT;varying vec3 vW;varying float vI,vA;\n' + HOLE_GLSL + `void main(){vec3 h=uHole[int(aI+.5)];vec2 d=normalize(position.xz);vec2 c=h.xy+d*h.z;float r=h.z-lap(c);vec3 w=vec3(h.x+d.x*r,mix(${(F - 0.4).toFixed(1)},${(WATER + 0.03).toFixed(2)},position.y),h.y+d.y*r);if(h.z<=0.)w=vec3(0.,-400.,0.);vW=w;vI=aI;vA=atan(d.y,d.x)*h.z;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'uniform float uT,uPow,uDens,uWarm;uniform vec3 uDeep,uHor,uZen,uFog,uSunC,uSun;varying vec3 vW;varying float vI,vA;\n' + HOLE_GLSL + N3 + `void main(){ if(hole(vW.xz,int(vI+.5))<0.)discard;
      float h=clamp((vW.y+20.)/11.,0.,1.),day=.18+.82*clamp(uPow,0.,1.);vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;vec3 q=vec3(vW.x*.55,vW.y*.4,vW.z*.55);
      float a=n3(q+vec3(0.,uT*.55,0.)),b=n3(q*2.3+vec3(uT*.3,uT*1.1,0.)),e=.12;vec3 hc=uHole[int(vI+.5)];vec2 rn=normalize(hc.xy-vW.xz);vec3 tg=vec3(-rn.y,0.,rn.x);
      float gx=n3(q+tg*e+vec3(0.,uT*.55,0.))-a,gy=n3(q+vec3(0.,e+uT*.55,0.))-a;vec3 n=normalize(vec3(rn.x,0.,rn.y)+tg*gx*2.6+vec3(0.,gy*2.6,0.));n*=sign(dot(n,v));
      vec3 c=mix(vec3(.004,.03,.042),vec3(.032,.15,.165),pow(h,1.7))*day;c+=vec3(.12,.34,.32)*pow(h,3.)*(.35+.65*a)*day*.42;
      float ray=n3(vec3(vW.x*.5,vW.z*.5+uT*.12,vW.y*.04));c+=vec3(.06,.2,.195)*smoothstep(.52,.85,ray)*h*day*.8;
      float ca=abs(a-.5)+abs(b-.5)*.7;c+=vec3(.1,.5,.5)*pow(1.-clamp(ca*2.2,0.,1.),5.)*(.15+.5*h)*day;
      { // fish, going about their business on the far side
        for(int k=0;k<2;k++){float s=k==0?1.:-1.,sc=k==0?1.05:.62;vec2 p=vec2(vA*sc+uT*s*(.35+.1*float(k)),(vW.y+20.)*sc*1.9+float(k)*.4);vec2 id=floor(p),f=fract(p)-.5;float r=h3(vec3(id,float(k)+3.));if(r>.8){f.y+=(r-.9)*2.4+.05*sin(uT*2.+r*40.);f.x*=s;float body=length(vec2(f.x*2.6,(f.y+.02*sin(f.x*14.-uT*7.))*8.5)),tail=max(abs(f.y)*5.-(-f.x-.3)*6.,max(-f.x-.5,f.x+.33)*9.);float m=1.-smoothstep(.85,1.05,min(body,.9+tail));c=mix(c,vec3(.002,.016,.022)*day+vec3(.02,.1,.11)*h,m*(k==0?.5:.36));}}
      }
      float warm=0.;for(int i=4;i<12;i++){vec3 k=uHole[i];if(k.z>0.)warm+=exp(-length(vec3(k.x-vW.x,(-15.8-vW.y)*.8,k.y-vW.z))*.2)*(i==11?.8:1.);}c+=vec3(1.5,.56,.14)*warm*uWarm*(.45+.75*a)*(1.15-.5*day);
      vec3 r=reflect(-v,n);float fr=.03+.75*pow(1.-max(dot(n,v),0.),4.);c=mix(c,mix(uHor,uZen,clamp(r.y,0.,1.))*(r.y>0.?.8:.16)*day,clamp(fr,0.,.7)*(.35+.65*h));c+=uSunC*pow(max(dot(r,uSun),0.),60.)*.8*uPow*h;
      float lace=n3(vec3(vW.xz*2.2,vW.y*1.1+uT*2.2)),foam=smoothstep(.955,1.,h+.045*lace)*.7+smoothstep(.06,.0,h-.04*lace)*(.3+.5*lace)+smoothstep(.69,.9,lace*.6+b*.5)*.12;c=mix(c,(mix(uHor,vec3(1.),.5)*.8)*day+vec3(1.,.5,.2)*warm*.1,clamp(foam,0.,.9));
      float f=1.-exp(-uDens*uDens*dist*dist*1.2);gl_FragColor=vec4(mix(c,uFog,f),.93);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  { const b = new THREE.CylinderGeometry(1, 1, 1, mobile ? 64 : 112, 1, true).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.attributes.position = b.attributes.position; g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: HOLES }, (_, i) => i), 1)); g.instanceCount = HOLES; const m = new THREE.Mesh(g, wallM); m.frustumCulled = false; m.renderOrder = 2; root.add(m); }

  /* ---------- the lantern in his left hand, spray and motes ---------- */
  const lantern = new THREE.Group(); { const d = new THREE.MeshStandardMaterial({ color: 0x2b3a38, roughness: 0.4, metalness: 0.5 }); lantern.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.2, 6), new THREE.MeshBasicMaterial({ color: 0xffb45a })), new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.13, 0.1, 6).translate(0, 0.15, 0), d), new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 6).translate(0, -0.12, 0), d), new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.009, 5, 12).translate(0, 0.25, 0), d)); lantern.userData.noScan = true; }
  const spray = pool(scene, mobile ? 130 : 380, uH, THREE.NormalBlending, 'varying vec4 vP;uniform float uDay;void main(){vec2 c=gl_PointCoord-.5;float an=vP.z*6.28+vP.x;c=mat2(cos(an),sin(an),-sin(an),cos(an))*c;float d=length(c)*2.,n=f1(c*4.+vP.z*23.),k=smoothstep(.3,.8,n+.5*(1.-d)-.1)*smoothstep(1.,.35,d)*(1.-vP.x)*smoothstep(0.,.06,vP.x);gl_FragColor=vec4(vec3(.72,.9,.9)*(.2+.8*uDay),k*.75);\n#include <colorspace_fragment>\n}', 7);
  const splash = (x, y, z, n, up, s) => { for (let i = 0; i < (mobile ? n * 0.5 : n); i++) { const q = spray.q[spray.next]; spray.next = (spray.next + 1) % spray.n; Object.assign(q, { t: 0, x: x + (random() - 0.5), y: y + random() * 0.8, z: z + (random() - 0.5), vx: (random() - 0.5) * 4, vy: up * (0.4 + random() * 0.9), vz: (random() - 0.5) * 4, life: 0.5 + random() * 0.8, s: 0.35 * s, s1: (1.2 + random() * 1.4) * s, seed: random(), kind: 0 }); } };

  /* ---------- Barnacks at home ---------- */
  const gobs = Array.from({ length: mobile ? 4 : 7 }, (_, i) => { const g = gob(i + 3); g.userData.noScan = true; g.traverse((o) => (o.userData.noScan = true)); scene.add(g); g.visible = false; return { g, i, st: 'gone', t: 0, x: 0, y: F, z: 0, h: 0, hp: 2, cd: 0, v: 0, hit: 0, done: false, vx: 0, vy: 0, vz: 0, size: g.scale.x, squash: 0 }; });
  const sdf = (x, z) => { let d = 1e3; for (const h of hole) if (h.z > 0) d = min(d, hypot(x - h.x, z - h.y) - h.z); return d; };
  const walk = (x, z) => { let d = min(streets(x, z), stair(x, z)); for (const s of solids) d = max(d, s.r - hypot(x - s.x, z - s.z)); return d; };
  const push = (p, r, f) => { for (let i = 0; i < 5; i++) { const d = f(p.x, p.z) + r; if (d <= 0) return; const e = 0.05, gx = f(p.x + e, p.z) - f(p.x - e, p.z), gz = f(p.x, p.z + e) - f(p.x, p.z - e), l = hypot(gx, gz) || 1; p.x -= (gx / l) * (d + 0.002); p.z -= (gz / l) * (d + 0.002); } };
  const turn = (a, b) => ((a - b + 3 * PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
  const leap = (P, ahead) => { const g = gobs.find((q) => q.st === 'gone'); if (!g) return false; for (let i = 0; i < 14; i++) { const a = ahead + (random() - 0.5) * (1 + i * 0.4), r = 4 + random() * 5, x = P.x + sin(a) * r, z = P.z + cos(a) * r; if (walk(x, z) > -0.6 || sdf(x, z) < 0.2 || sdf(x, z) > 4) continue; Object.assign(g, { st: 'leap', t: 0, ax: x, az: z, hp: 2, cd: 0.5 + random() * 0.5, hit: 0, bx: P.x + sin(a) * 2, bz: P.z + cos(a) * 2 }); const q = { x: g.bx, z: g.bz }; push(q, 0.4, walk); g.bx = q.x; g.bz = q.z; g.x = x; g.z = z; g.y = F + 1; g.h = atan2(P.x - x, P.z - z); g.g.visible = true; splash(x, F + 1.2, z, 14, 3, 0.9); sound.plop?.(0.9); sound.yelp?.(0.45, 1.2); return true; } return false; };
  const flee = (g) => { g.st = 'flee'; g.t = 0; let b = 0, bd = -9; for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, d = sdf(g.x + sin(a) * 4, g.z + cos(a) * 4) - max(0, walk(g.x + sin(a) * 4, g.z + cos(a) * 4)) * 3; if (d > bd) { bd = d; b = a; } } g.way = b; };
  function tick(g, dt, T, P, hero) {
    if (g.st === 'gone') return; g.t += dt; let move = 'run', p = T + g.i, sp = 0, pitch = 0; const G = g.g;
    if (g.st === 'leap') { const k = min(1, g.t / 0.6); g.x = mix(g.ax, g.bx, k); g.z = mix(g.az, g.bz, k); g.y = F + sin(k * PI) * 1.7; move = 'flail'; if (k >= 1) { g.st = 'fight'; g.y = F; } }
    else if (g.st === 'fight') { const dx = P.x - g.x, dz = P.z - g.z, d = hypot(dx, dz); g.h += turn(atan2(dx, dz), g.h) * (1 - exp(-dt * 9)); g.cd -= dt; if (g.hit > 0) { g.hit -= dt; move = 'bash'; p = 1 - g.hit / 0.85; if (!g.done && p > 0.52) { g.done = true; if (d < 1.8 && hero?.H.hit(1, g)) { S.flame = max(0.04, S.flame - 0.14); S.hurt = 1; } } } else if (d > 1.35) { const v = d > 4 ? 4.6 : 2.6; sp = v; g.x += (dx / d) * v * dt; g.z += (dz / d) * v * dt; if (d < 4) { move = 'bash'; p = 0; } } else if (g.cd < 0) { g.hit = 0.85; g.done = false; g.cd = 0.9 + random(); } else { move = 'bash'; p = 0; }
      for (const o of gobs) if (o !== g && o.st === 'fight') { const a = g.x - o.x, b = g.z - o.z, l = hypot(a, b); if (l < 0.95 && l > 0.01) { g.x += (a / l) * (0.95 - l) * 0.2; g.z += (b / l) * (0.95 - l) * 0.2; } } push(g, 0.3, walk); if (sdf(g.x, g.z) > 0.6 || !S.in) { g.st = 'gone'; G.visible = false; splash(g.x, F + 1, g.z, 8, 2, 0.8); return; } }
    else if (g.st === 'down') { g.vy -= 13 * dt; g.x += g.vx * dt; g.z += g.vz * dt; g.y = max(F, g.y + g.vy * dt); const k = exp(-dt * (g.y > F ? 0.5 : 6)); g.vx *= k; g.vz *= k; push(g, 0.3, walk); pitch = -1.5 * ss(0, 0.28, g.t) * (1 - ss(0.9, 1.4, g.t)); move = 'flail'; if (g.t > 1.4) { g.y = F; if (g.hp <= 0) flee(g); else g.st = 'fight'; } }
    else if (g.st === 'flee') { move = 'flail'; sp = 6; g.h += turn(g.way, g.h) * (1 - exp(-dt * 9)); g.x += sin(g.h) * 6.4 * dt; g.z += cos(g.h) * 6.4 * dt; if (g.t < 1.2) push(g, 0.2, walk); if (sdf(g.x, g.z) > 0.3 || g.t > 3) { splash(g.x, F + 1, g.z, 12, 2.6, 0.9); sound.plop?.(0.8); g.st = 'gone'; G.visible = false; return; } }
    g.v = mix(g.v, sp, 1 - exp(-dt * 10)); G.position.set(g.x, g.y + (pitch ? 0.35 * abs(sin(pitch)) : 0), g.z); G.rotation.set(pitch, g.h, 0, 'YXZ'); animate(G, g.v, dt); G.userData.b[0].rotation.x += 0.16; strike(G, move, move === 'flail' ? p : clamp(p), g.st === 'fight' && move === 'run' ? 0.7 : 1); G.userData.b[0].position.y -= G.userData.drop; const f = G.userData.flash; f.value = max(0, f.value - dt * 7); g.squash = max(0, g.squash - dt * 5); G.scale.set(g.size * (1 + 0.22 * g.squash), g.size * (1 - 0.26 * g.squash), g.size * (1 + 0.22 * g.squash)); lod(G, hypot(g.x - P.x, g.z - P.z));
  }

  const set = (i, x, z, r) => hole[i].set(x, z, r), near = (P) => { let b = null, bd = 2.9; for (const l of lamps) { const d = hypot(P.x - l.p.x, P.z - l.p.z); if (d < bd) { bd = d; b = l; } } return b; };
  const cards = NODES.map((n, i) => ({ ...n, low: true, id: 'low' + i, lamp: i })), page = { low: true, id: 'page', name: 'The last page', title: 'in a tin box, on the highest shelf', text: '“If this is found, leave me out of the book. She would count me as the one she did not bring home. E. Marrin.”', act: 'Close the box' };
  const say = []; // what the page should be told: { name, args }
  return {
    plan: { name: 'The Low Town', note: () => (S.mode === 'done' ? 'Every lamp is lit. Roof’s End is in the far corner.' : `${S.lit.size} of 7 lamps lit. The pulsing ring is the nearest dark one.`), m: 38, sea: '#174a52', box: [-232, -336, -112, -238], draw(c, u) {
      const P = S.at || NODES[0]; let next = -1, bd = 1e9; if (S.mode === 'open') NODES.forEach((n, i) => { const d = hypot(n.x - P.x, n.z - P.z); if (!S.lit.has(i) && (i === 0 || S.has) && d < bd) { bd = d; next = i; } });
      c.fillStyle = '#9c8a6c'; c.fillRect(QUAY.x0, QUAY.z0, 40, QUAY.z1 - QUAY.z0); c.fillStyle = '#2f7076'; for (const b of built) { c.save(); c.translate(b.x, b.z); c.rotate(-b.ry); c.fillRect(-b.w / 2, -b.d / 2, b.w, b.d); c.restore(); }
      const ways = (w, s) => { c.strokeStyle = c.fillStyle = s; c.lineWidth = (HALF + w * 0.5) * 2; for (const [a, b] of WAYS) { c.beginPath(); c.moveTo(NODES[a].x, NODES[a].z); c.lineTo(NODES[b].x, NODES[b].z); c.stroke(); } c.lineWidth = (STAIR.w + w * 0.5) * 2; c.beginPath(); c.moveTo(STAIR.x1, STAIR.z); c.lineTo(NODES[0].x, NODES[0].z); c.stroke(); for (const n of NODES) { disc(c, n.x, n.z, n.r + w * 0.5); c.fill(); } };
      ways(1.4, '#0e2c31'); ways(0, '#5f8580'); c.save(); c.beginPath(); for (const h of hole) if (h.z > 0) { c.moveTo(h.x + h.z, h.y); c.arc(h.x, h.y, h.z, 0, 2 * PI); } c.clip(); ways(0, '#e6d6a8'); c.restore(); // pale where the sea is held back, drowned green where it is not
      c.strokeStyle = '#5d5138'; c.lineWidth = 1.4 * u; for (let x = STAIR.x1 - 1; x > STAIR.x0; x -= 2) { c.beginPath(); c.moveTo(x, STAIR.z - STAIR.w); c.lineTo(x, STAIR.z + STAIR.w); c.stroke(); }
      NODES.forEach((n, i) => pip(c, n.x, n.z, S.lit.has(i), u, S.t, i === next)); if (S.mode === 'done' && !S.read) { disc(c, DOOR.x, DOOR.z, (12 + 4 * sin(S.t * 4)) * u); c.lineWidth = 3 * u; c.strokeStyle = '#ffb04a'; c.stroke(); }
    } },
    S, root, lamps, nodes: NODES, gobs, solids, lantern, hide: [root, spray.o, lantern, ...gobs.map((g) => g.g)], say, spray, FLOOR: F, get total() { return lamps.length; },
    sdf, streets, walk,
    open() { S.want = true; if (S.mode === 'shut') S.mode = 'open'; root.visible = true; U.uHoles.value = 1; },
    close() { S.want = false; },
    reset() { Object.assign(S, { mode: 'shut', k: 0, flame: 1, has: false, in: false, sweep: 0, last: 0, want: false, grand: 0, deepness: 0, read: false, ambush: 3 }); S.lit.clear(); for (const h of hole) h.z = 0; U.uHoles.value = 0; root.visible = false; for (const g of gobs) { g.st = 'gone'; g.g.visible = false; } lantern.removeFromParent(); },
    // where he may stand, while the stair is up
    claims: (P) => S.k > 0.85 && (S.in || (P.x < -117 && abs(P.z - STAIR.z) < 4.2)),
    settle(p, r = 0.45) { push(p, r, (x, z) => { const low = max(walk(x, z), x < STAIR.x1 - 1.5 ? sdf(x, z) + 0.75 : -9); return x > STAIR.x1 - 3 ? min(low, x > QUAY.x0 ? clearance(x, z) : 9) : low; }); S.in = p.x < STAIR.x1 - 0.2; },
    ground: (x, z) => (x > STAIR.x1 ? groundY(x, z) : x > STAIR.x0 ? depth(x) + 0.14 : F + 0.02),
    blocked(x, y, z) { if (x > STAIR.x1 - 1) return y < QUAY.y + 0.4 && x > QUAY.x0 - 0.3; const g = x > STAIR.x0 && abs(z - STAIR.z) < STAIR.w + 0.6 ? depth(x) : F; if (y < g + 0.35) return true; if (y < WATER + 0.3 && sdf(x, z) > -0.45) return true; for (const b of built) if (y < b.h) { const dx = x - b.x, dz = z - b.z, c = cos(b.ry), s = sin(b.ry); if (abs(dx * c - dz * s) < b.w / 2 + 0.3 && abs(dx * s + dz * c) < b.d / 2 + 0.3) return true; } return false; },
    card(P) { if (!S.in) return null; if (S.mode === 'done' && hypot(P.x - DOOR.x, P.z - DOOR.z) < 4) return page; const l = near(P); if (l) { const c = cards[l.i]; c.act = S.lit.has(l.i) ? null : l.i ? 'Light the lamp' : 'Take the lantern'; return c; } return null; },
    use(P) { if (S.mode === 'done' && hypot(P.x - DOOR.x, P.z - DOOR.z) < 4) { if (!S.read) { S.read = true; say.push('name'); } return true; } const l = near(P); if (!l || S.lit.has(l.i) || (l.i && !S.has)) return false; S.lit.add(l.i); S.last = l.i; S.flame = 1; if (!l.i) { S.has = true; say.push('lantern'); } else say.push('lit'); if (S.lit.size === lamps.length) { S.mode = 'rising'; S.t = 0; say.push('all'); } return true; },
    done() { S.mode = 'done'; S.grand = 1; },
    strike(P, h, reach, arc, dmg, shove) { const out = []; if (!S.in) return out; for (const g of gobs) { if (g.st !== 'fight' && g.st !== 'leap') continue; const dx = g.x - P.x, dz = g.z - P.z, d = hypot(dx, dz) || 0.01; if (d > reach || (arc < PI && d > 0.9 && abs(turn(atan2(dx, dz), h)) > arc)) continue; g.hp -= dmg; g.st = 'down'; g.t = 0; g.hit = 0; g.vx = (dx / d) * shove; g.vz = (dz / d) * shove; g.vy = 2.6 + shove * 0.25; g.squash = 1; g.g.userData.flash.value = 1; sound.yelp?.(0.6, 0.9 + random() * 0.5); out.push(g); } return out; },
    glows(c) { if (!root.visible) return; for (const l of lamps) if (l.heat > 0.05) c.push([l.p, l.heat * 44]); if (S.has && S.in) c.push([glow, 16 + 26 * S.flame]); },
    update(dt, T, P, hero, me, busy) {
      S.t += dt; S.at = P; S.k = clamp(S.k + (S.want ? dt / 2.6 : -dt / 2)); S.shake *= exp(-dt * 2); S.hurt = max(0, S.hurt - dt * 2); if (S.k <= 0 && !S.want) { if (root.visible) { root.visible = false; U.uHoles.value = 0; } for (const h of hole) h.z = 0; S.deepness = 0; return; }
      root.visible = true; U.uHoles.value = 1; const e = S.k * S.k * (3 - 2 * S.k); [[-123.6, 4.7], [-129, 4.9], [-134.4, 5.1], [-139.8, 5.6]].forEach(([x, r], i) => set(i, x, STAIR.z, ss(i * 0.18, 0.5 + i * 0.16, S.k) * r));
      for (const l of lamps) { const on = S.lit.has(l.i); l.heat = mix(l.heat, on ? 1 : 0, 1 - exp(-dt * 2.2)); const base = l.i ? 0 : 6.6; set(4 + l.i, NODES[l.i].x, NODES[l.i].z, max(base, l.heat > 0.01 ? (NODES[l.i].r * 0.45 + LIT) * l.heat * 0.86 : 0) * e); uLow.uLamp.value[l.i].z = l.heat; l.m.material.color.setRGB(mix(0.03, 3.1, l.heat), mix(0.09, 1.7 + 0.1 * sin(T * 9 + l.i), l.heat), mix(0.1, 0.62, l.heat)); }
      S.grand = S.mode === 'rising' || S.mode === 'done' ? min(1, S.grand + dt / 5.5) : 0; set(12, -184, -288, S.grand > 0 ? 45 * S.grand ** 0.8 * e : 0);
      const under = S.in && P.y < -8; S.deepness = mix(S.deepness, under ? (S.mode === 'done' ? 0.45 : 1) : 0, 1 - exp(-dt * 1.8));
      // the flame
      let home = 1e3; for (const l of lamps) if (S.lit.has(l.i)) home = min(home, hypot(P.x - NODES[l.i].x, P.z - NODES[l.i].z) - hole[4 + l.i].z); const safe = home < -0.6 || P.x > -140 || S.mode !== 'open'; S.safe = safe;
      if (!busy && S.has && S.in) S.flame = clamp(S.flame + (safe ? dt * 0.9 : -dt / 10)); const b = S.has && S.in ? 3.7 + 4.1 * ss(0, 0.9, S.flame) + 0.12 * sin(T * 7) : 0; S.b = mix(S.b || 0, b, 1 - exp(-dt * 5)); set(11, P.x, P.z, S.b > 0.2 ? S.b : 0);
      if (S.sweep > 0) { const was = S.sweep; S.sweep -= dt; if (was > 0.8 && S.sweep <= 0.8) { const n = NODES[S.last]; P.x = n.x - 1; P.z = n.z; S.flame = 1; S.b = 3; for (const g of gobs) { g.st = 'gone'; g.g.visible = false; } say.push('swept'); } } else if (!busy && S.has && S.in && S.flame <= 0.001 && !safe) { S.sweep = 1.7; sound.surge?.(); sound.crash?.(0.5); }
      // they come where it is dark, and mostly where you are going
      if (!busy && S.has && under && !safe && S.sweep <= 0) { S.ambush -= dt; if (S.ambush < 0) { const n = gobs.filter((g) => g.st !== 'gone').length, most = min(gobs.length, 2 + (S.lit.size >> 1)); if (n < most && leap(P, me.rotation.y)) { S.ambush = n ? 2.2 + random() * 1.6 : 0.35; say.push('ambush'); } else S.ambush = 0.5; } } else S.ambush = min(max(S.ambush, 0.45), 0.9);
      for (const g of gobs) tick(g, dt, T, P, hero);
      // lantern: hung from the left wrist
      if (S.has && S.in) { const hand = me.userData.b[6]; if (lantern.parent !== hand) { hand.add(lantern); lantern.position.set(0.1, -0.5, 0.06); } lantern.visible = true; lantern.rotation.set(0.12 * sin(T * 2.3), 0, 0.14 * sin(T * 1.9)); lantern.children[0].material.color.setRGB(3.2, 1.75, 0.6).multiplyScalar(0.35 + 0.65 * S.flame); glow.set(P.x, P.y + 1.5, P.z); } else lantern.visible = false;
      if (under && random() < dt * (mobile ? 5 : 12)) { const a = random() * 2 * PI, r = S.b + 0.2, x = P.x + sin(a) * r, z = P.z + cos(a) * r; if (abs(sdf(x, z)) < 1) splash(x, F + 0.1 + random() * 1.5, z, 1, 1.2, 0.7); }
      spray.m.uniforms.uDay.value = clamp(U.uPow.value); spray.live = 0; for (let i = 0; i < spray.n; i++) { const q = spray.q[i], k = i * 4; if (q.t < 1) { q.t += dt / q.life; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < F) { q.y = F; q.vy = 0; q.t += dt * 2; } spray.live++; } if (q.t >= 1) { spray.a[k + 1] = 0; continue; } spray.pos[i * 3] = q.x; spray.pos[i * 3 + 1] = q.y; spray.pos[i * 3 + 2] = q.z; spray.a[k] = q.t; spray.a[k + 1] = mix(q.s, q.s1, sqrt(q.t)); spray.a[k + 2] = q.seed; } spray.flush();
    },
    // the sea lets go: beside him, then up and over the roofs
    lifting: { length: 8.4, shot(t, o, P) { o.under = true; if (t < 2.3) { o.shot = 'near'; const a = atan2(P.x + 184, P.z + 288), e = ss(0, 2.3, t); o.eye.set(P.x + sin(a + 0.5) * 3.4, P.y + mix(0.9, 1.7, e), P.z + cos(a + 0.5) * 3.4); o.aim.set(P.x - sin(a) * 2, P.y + mix(1.6, 3.4, e), P.z - cos(a) * 2); o.fov = 58; } else { o.shot = 'over'; const e = ss(2.3, 8.4, t), a = mix(0.95, 1.75, e); o.eye.set(-184 + sin(a) * mix(34, 47, e), mix(-4, 15, e), -288 + cos(a) * mix(34, 47, e)); o.aim.set(-187, mix(-17, -18, e), -289); o.fov = 56; o.named = t > 3.9; } } },
  };
}
const glow = Object.assign(new V(), { moves: true });
