// Runtime for the people: loads people.pack, dyes each garment per person, and
// drives a 15-bone skeleton with a procedural walk, run and idle.
import * as THREE from 'three';
import { metal } from './armour.js';
import { fetchPack } from './pack.js';
import { manner, hipsAt, leg } from './gait.js';
const { sin, cos, PI, max, min, exp } = Math, LEG = {}, Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), E0 = new THREE.Euler();
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const J = { hips: [0, 0.95, 0], chest: [0, 1.15, 0], head: [0, 1.54, 0], sh: [0.18, 1.415, -0.005], el: [0.292, 1.165, -0.02], wr: [0.378, 0.935, 0.02], hip: [0.092, 0.91, 0], kn: [0.1, 0.5, 0.012], an: [0.106, 0.085, -0.012] };
const R = (p) => [-p[0], p[1], p[2]];
// name, parent, rest position in body space; order matches the weights baked in wardrobe.js
const BONES = [[-1, J.hips], [0, J.chest], [1, J.head], [1, R(J.sh)], [3, R(J.el)], [1, J.sh], [5, J.el], [0, R(J.hip)], [7, R(J.kn)], [8, R(J.an)], [0, J.hip], [10, J.kn], [11, J.an], [1, [0, 1.4, -0.1]], [13, [0, 1.06, -0.2]], [2, [0, 1.84, -0.12]], [15, [0, 1.8, -0.28]]]; // last two: the helm's crest
const KNIGHT_JOINTS = { hips: [0, 0.95, 0], chest: [0, 1.15, 0], head: [0, 1.525, 0.018], sh: [0.232, 1.42, -0.005], el: [0.372, 1.168, -0.02], wr: [0.468, 0.93, 0.025], hip: [0.114, 0.91, 0], kn: [0.136, 0.5, 0.014], an: [0.154, 0.085, -0.012] };
const frameOf = (j) => [j.hips, j.chest, j.head, R(j.sh), R(j.el), j.sh, j.el, R(j.hip), R(j.kn), R(j.an), j.hip, j.kn, j.an];

// Give it one file or several; meshes of the same person are gathered by how close they are for.
export async function loadPeople(...urls) {
  const kit = {};
  for (const buf of await Promise.all(urls.map(fetchPack))) { const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n; for (const h of head) {
    const p = new Int16Array(buf, o + h.p, h.n * 3), pos = new Float32Array(h.n * 3); for (let i = 0; i < pos.length; i++) pos[i] = p[i] / 1e4;
    const g = new THREE.BufferGeometry(), q = new THREE.InterleavedBuffer(new (h.wide ? Int16Array : Int8Array)(buf, o + h.q, h.n * 4), 4);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(q, 3, 0, true)); g.setAttribute('aDye', new THREE.BufferAttribute(new Uint8Array(buf, o + h.a, h.n * 4), 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + h.b, h.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + h.w, h.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new (h.long ? Uint32Array : Uint16Array)(buf, o + h.x, h.i), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.4); (kit[h.name] ||= [])[h.lod] = g;
  } }
  for (const k in kit) kit[k][1] ||= kit[k][0];
  return kit;
}

// dyes: [skin, hair, main, second, linen, third, leather, metal, trim, iris]
// toon: cleaner colour, light from above, no painted human face. eye: [x, y, iris, pupil] in head space.
function cloth(dyes, mirror, { toon = 0, eye = [0.0305, 0.1055, 0.0066, 0.0032], flash = { value: 0 } } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), pal = dyes.map((c) => new THREE.Color(c)), M = !!mirror;
  m.onBeforeCompile = (s) => {
    s.uniforms.uPal = { value: pal }; s.uniforms.uToon = { value: toon }; s.uniforms.uEye = { value: new THREE.Vector4(...eye) }; s.uniforms.uFlash = flash; if (M) { s.uniforms.uCube = mirror.uCube; s.uniforms.uMip = mirror.uMip; }
    s.vertexShader = 'attribute vec4 aDye;varying vec3 vD,vR;varying float vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=vec3(aDye.x,aDye.y/255.,aDye.z/255.);vE=aDye.w/255.;vR=position;');
    s.fragmentShader = `uniform vec3 uPal[${pal.length}];varying vec3 vD,vR;varying float vE;float gDye;uniform float uToon,uFlash;uniform vec4 uEye;\n${M ? metal.pars : ''}` + 'float hP(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      { int d=int(vD.x+.5);gDye=vD.x;vec3 h=vR-vec3(0.,1.575,.012);vec3 c=d<8?uPal[d]:d==8?vec3(.86,.84,.79):vec3(${M ? '.25,.06,.01' : '1.,.72,.36'});
        float px=length(fwidth(vR))*600.,fine=1.-smoothstep(.5,2.2,px);
        if(d==0&&vR.y>1.5&&uToon<.5){ // painted face: lips, warm cheeks and nose, shaded lids
          float front=smoothstep(.055,.08,h.z);float lip=1.-smoothstep(.7,1.15,length(vec2(h.x/.0225,(h.y-.0465)/(.0098-.12*abs(h.x)))));c=mix(c,c*vec3(.86,.5,.48),lip*front*.75);
          float ck=1.-smoothstep(.006,.032,length(vec2(abs(h.x)-.04,h.y-.072)));float ns=1.-smoothstep(.004,.02,length(h.xy-vec2(0.,.083)));c=mix(c,c*vec3(1.06,.76,.7),(ck*.5+ns*.4)*front);
          float ey=1.-smoothstep(.5,1.35,length(vec2((abs(h.x)-.031)/.02,(h.y-.108)/.0135)));c*=1.-ey*.42*front;}
        if(d==0&&uToon<.5)c*=.97+.06*hP(vR*260.)*fine;
        if(d==0&&uToon>.5){ /* bold and clean: pale front, deep back, big soft spots, warm cheeks */ float up=smoothstep(.1,1.95,vR.y),fr=smoothstep(.02,.15,vR.z);c*=mix(.62,1.14,up);c=mix(c,c*.35+vec3(.62,.5,.34)*.8,fr*(vR.y>1.5?smoothstep(.085,.03,h.y)*.75:smoothstep(.3,.05,abs(vR.y-1.08))*smoothstep(.17,.06,abs(vR.x))*.7));
          vec3 q=vR*vec3(11.,12.,11.),i=floor(q),f=fract(q)-.5;float rnd=hP(i+.5);
          /* sea-slug stripes in the goblin's second colour (its unused hair dye), with a dark edge; the same colour fills the web of every fin */ float lim=max(smoothstep(.2,.27,abs(vR.x)),1.-smoothstep(.5,.95,vR.y)),st=sin(vR.y*30.+5.*abs(vR.x)+2.4*sin(vR.z*15.+vR.x*9.))-.6*smoothstep(-.6,.6,sin(vR.y*11.+vR.x*17.+vR.z*14.))*(1.-lim*.4),aw=fwidth(st)+.04,on=(1.-smoothstep(-.06,.02,vR.z)*(vR.y>1.5||abs(vR.x)<.2&&vR.y>.8?1.:.35));c=mix(c,c*.42,smoothstep(.56-aw,.56+aw,st)*on*.75);c=mix(c,uPal[1],smoothstep(.78-aw,.78+aw,st)*on*.8);
          float ear=vR.y>1.5?smoothstep(.115,.16,abs(h.x)):0.,web=max(ear,max(smoothstep(-.17,-.2,vR.z)*step(vR.y,1.5)*step(abs(vR.x),.03),smoothstep(.13,.17,vR.z)*step(vR.y,.032)));c=mix(c,uPal[1]*(.8+.35*sin(vR.y*150.)),web*.8);c*=1.-.3*(1.-fr)*step(.6,rnd)*(1.-smoothstep(.1+.14*rnd,.17+.14*rnd,length(f)));if(vR.y>1.5)c=mix(c,vec3(.75,.16,.12),.4*(1.-smoothstep(.012,.04,length(vec2(abs(h.x)-.083,h.y-.078))))*smoothstep(.02,.07,h.z)); }
        if(d==1)c*=.72+.5*smoothstep(-1.,1.,sin(atan(vR.x,-vR.z)*90.+sin(vR.y*70.)*2.))*mix(.6,1.,fine)+.1*(vR.y-1.6);
        if(d>=2&&d<=5){float w=sin(vR.x*1500.+vR.z*900.)*sin(vR.y*1700.);c*=1.+.07*w*fine;c*=.93+.14*hP(vR*vec3(19.,11.,19.))*.5+.05*sin(vR.y*31.+vR.x*9.);
          if(d!=4){float t=vD.y;float band=smoothstep(.16,.22,t)*(1.-smoothstep(.72,.78,t));float dia=step(.5,fract(t*1.6+.1+abs(fract(atan(vR.x,vR.z)*13.)-.5)));vec3 k=uPal[8];c=mix(c,mix(k,c*.6,dia*.55*fine),band);}else{float t=vD.y;c*=1.-.25*smoothstep(.1,.2,t)*(1.-smoothstep(.3,.4,t));}}
        if(d==6)c*=.8+.35*hP(vR*140.)*fine+.1*sin(vR.y*60.);
        if(d==8){vec2 e=vec2(abs(h.x)-uEye.x,h.y-uEye.y);float q=length(e),ir=uEye.z,pu=uEye.w;c=mix(c,uPal[9],1.-smoothstep(ir*.94,ir*1.08,q));c=mix(c,uPal[9]*.35,(1.-smoothstep(ir*.1,ir*.22,abs(q-ir)))*uToon*.8);c=mix(c,vec3(.015),1.-smoothstep(pu*.88,pu*1.12,q));c=mix(c,vec3(1.4),1.-smoothstep(ir*.14,ir*.26,length(e-ir*vec2(.33,.4))));c*=uToon>.5?1.:mix(.55,1.,smoothstep(.0105,.003,h.y-.104));}
        diffuseColor.rgb=c*mix(1.,.42,smoothstep(.25,1.,vD.z)*(d==8||d==9?0.:1.)); }
      ${M ? metal.colour : ''}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (M ? '\nif(gRough>0.)normal=normalize(normal+(viewMatrix*vec4(gBump,0.)).xyz);' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gDye<.5?.58:gDye<1.5?.5:gDye<5.5?.96:gDye<6.5?.55:gDye<7.5?.3:.12;' + (M ? 'if(gRough>0.)roughnessFactor=clamp(gRough+min(.3,length(fwidth(vNormal))*.4),.05,1.);' : ''))
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gDye>6.5&&gDye<7.5?.4:0.;' + (M ? 'if(gDye>9.5)metalnessFactor=gMetal;' : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(gDye>8.5&&gDye<9.5)totalEmissiveRadiance+=' + (M ? 'vR.y>1.4?vec3(3.4,.72,.07):vec3(2.2,1.,.28);' : 'vec3(2.6,1.5,.55);'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);if(gDye>1.5&&gDye<5.5)reflectedLight.indirectDiffuse+=diffuseColor.rgb*f*ambientLightColor*.0+diffuseColor.rgb*f*reflectedLight.directDiffuse*.22; // cloth fuzz
        if(gDye<.5)reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.5,.14,.08)*reflectedLight.directDiffuse*.35; }
      if(uToon>.5){float nv2=1.-saturate(dot(normal,normalize(vViewPosition)));reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.1+.5*pow(nv2,2.5));}
      ${M ? metal.light : ''}`).replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(1.9,1.75,1.5),uFlash*.8);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => (M ? 'armour' : 'cloth'); return m;
}

export function makePerson(geos, dyes, { near = true, shadow = true, mirror = null, heavy = false, ...look } = {}) {
  look.flash ||= { value: 0 };
  const g = new THREE.Group(), bones = BONES.map(() => new THREE.Bone());
  const J2 = heavy ? frameOf(KNIGHT_JOINTS) : [], at = (i) => J2[i] || BONES[i][1]; BONES.forEach(([p], i) => { const q = at(i), o = p < 0 ? [0, 0, 0] : at(p); bones[i].position.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); if (p >= 0) bones[p].add(bones[i]); });
  g.add(bones[0]); g.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones), mat = cloth(dyes, mirror, look), id = new THREE.Matrix4();
  const mk = (geo) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(sk, id); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.boundingSphere = geo.boundingSphere; g.add(m); return m; };
  const hi = near ? mk(geos[0]) : null, lo = mk(geos[1]); if (hi) lo.visible = false;
  g.userData = { flash: look.flash, heavy: heavy ? 1 : 0, b: bones, hi, lo, ph: Math.random() * 6, a: 0, run: 0, v: 0, t: Math.random() * 20, lean: 0, yaw0: 0, sway: 0, look: 0, nod: 0, talk: 0 }; return g;
}
export const lod = (g, d) => { const u = g.userData; if (u.hi) { const n = d < (u.hi.visible ? 13 : 11.5); u.hi.visible = n; u.lo.visible = !n; } };

// v: speed in m/s. look: {yaw, pitch} in body space for the head. talk: 0..1 gestures.
export function animate(g, v, dt, { look = 0, nod = 0, talk = 0, air = 0 } = {}) {
  const u = g.userData, b = u.b, k = 1 - exp(-dt * 10), slow = 1 - exp(-dt * 4), legs = b[7].scale.y, s = (g.scale.y || 1) * legs; v /= s; u.t += dt; u.v = mix(u.v, v, k);
  const m = manner(u.v, u.m ||= {}), go = smooth(u.v / 0.55), run = clamp((u.v - 2) / 2.2), sprint = clamp((u.v - 6) / 4); if (u.v > 0.08) u.ph += (dt * 2 * PI * u.v) / m.stride;
  const ph = u.ph, p = ph / (2 * PI), idle = 1 - go, br = sin(u.t * 1.7), sh = sin(u.t * 0.43), c1 = cos(ph), mid = cos(ph - PI * m.duty), c2 = cos(2 * ph - 0.75); // c1: 1 as the right foot lands, -1 as the left does; mid: the same for standing over each
  // speeding up leans him in, slowing leans him back; a turn at speed tips him into it
  const turn = ((g.rotation.y - u.yaw0 + 9 * PI) % (2 * PI)) - PI, rate = clamp(turn / max(dt, 0.004), -6, 6); u.yaw0 = g.rotation.y; u.slow = mix(u.slow ?? u.v, u.v, 1 - exp(-dt * 3.5)); u.bank = mix(u.bank || 0, clamp(rate * u.v * 0.012, -0.2, 0.2) * go, 1 - exp(-dt * 6));
  u.lean = mix(u.lean, m.lean * go + clamp((u.v - u.slow) * 0.04, -0.13, 0.13), 1 - exp(-dt * 8)); const pelvis = u.lean * 0.4;
  const heavy = u.heavy, yaw = m.hipTurn * c1 * go, tilt = -m.tilt * mid * go * (heavy ? 1.15 : 1) + idle * sh * 0.022 - u.bank * 0.4, shift = -m.shift * mid * go + idle * sh * 0.018, drop = mix(0.004, 0.917 - hipsAt(m, p), go) * (1 - air);
  b[0].position.set(shift, 0.95 - drop * legs, 0); b[0].rotation.set(pelvis, yaw, tilt); Q0.copy(b[0].quaternion).invert();
  for (const q of [0, 1]) {
    const i = q ? 10 : 7, side = q ? 1 : -1, L = leg(m, p + q * 0.5, LEG); let th = L.thigh * go, kn = L.knee * go + idle * 0.03, ft = L.foot * go;
    if (air) { th = mix(th, q ? -0.12 : 0.8, air); kn = mix(kn, q ? 0.6 : 1.15, air); ft = mix(ft, -0.45, air); }
    const out = (-side * m.narrow * (heavy ? 0.5 : 1) * go - shift) / 0.8; // feet fall near one line, and stay put while the hips turn and sway over them
    b[i].quaternion.copy(Q0).multiply(Q1.setFromEuler(E0.set(-th, 0, out))); b[i + 1].rotation.x = kn; b[i + 2].rotation.set(th - kn - ft, 0, -out);
  }
  const chest = m.chestTurn * c1 * go; b[1].rotation.set(u.lean * 0.6 + br * 0.008 + go * (0.012 + 0.022 * run) * c2 + heavy * 0.07, -yaw - chest, -tilt * 0.75 - u.bank * 0.6 - idle * sh * 0.02); b[1].scale.setScalar(1 + br * 0.004);
  // arms: each goes with the opposite leg, a little behind it; the forearm follows the upper arm
  u.talk = mix(u.talk, talk, slow); const w = u.talk;
  for (const [i, q, n] of [[3, 1, -1], [5, 0, 1]]) {
    const f = ph + q * PI - 0.2, sw = cos(f), late = cos(f - 0.45 - 0.2 * run), ge = w * (0.5 + 0.5 * sin(u.t * (1.6 + q * 0.5) + q * 2.1)) * (0.6 + 0.4 * sin(u.t * 0.37 + q)), el = mix(0.16, m.elbow + m.elbowSwing * late, go);
    b[i].rotation.set(-(m.armMid + m.arm * sw * (heavy ? 0.85 : 1)) * go - 0.04 * idle - u.lean * 0.5 - ge * 0.5, n * (0.1 * go * (1 - run) - run * (0.2 + 0.14 * sw) + ge * 0.25) /* running, the hands come in across the body */, n * (-0.2 + heavy * (0.13 - run * 0.08) + run * 0.04 + idle * 0.012 * br + ge * 0.1)); b[i + 1].rotation.set(-el - ge * 1.15, 0, n * (-0.05 - run * (0.2 + 0.12 * late) - ge * 0.2));
  }
  // the head stays level and looks where he is going, whatever the rest is doing
  u.look = mix(u.look, look, slow); u.nod = mix(u.nod, nod, slow);
  b[2].rotation.set(-(pelvis + b[1].rotation.x) * 0.85 + u.nod + w * 0.04 * sin(u.t * 2.3) + idle * 0.02 * sin(u.t * 0.6), u.look - (b[0].rotation.y + b[1].rotation.y) * 0.9 + idle * 0.1 * sin(u.t * 0.31) * (look ? 0 : 1), -(b[0].rotation.z + b[1].rotation.z) * 0.7 + w * 0.03 * sin(u.t * 1.1));
  // cape: trails with speed, swings against turns, never quite still
  u.sway = mix(u.sway, clamp(rate, -5, 5) * 0.05, 1 - exp(-dt * 5)); const fl = 0.12 * go + run * 0.34 + sprint * 0.2, wv = sin(ph * 2 - 0.9) * 0.05 * go * (1 + run * 0.6) + sin(u.t * 1.25) * 0.014;
  b[13].rotation.set(fl * 0.5 - u.lean * 0.9 + wv, 0, u.sway); b[15].rotation.set(-fl * 0.42 + sin(ph * 2 - 0.6) * 0.07 * go * (1 + run) + sin(u.t * 1.4) * 0.025, u.sway * -1.1, u.sway * 0.5); b[16].rotation.set(-fl * 0.5 + sin(ph * 2 - 1.5) * 0.12 * go * (1 + run) + sin(u.t * 1.4 - 0.9) * 0.04, u.sway * -1.5, 0); // crest streams and bobs
  b[14].rotation.set(fl * 0.75 + sin(ph * 2 - 1.9) * 0.08 * go * (1 + run) + sin(u.t * 1.25 - 0.8) * 0.02, sin(ph - 0.8) * 0.06 * go, u.sway * 1.3 + sin(ph - 1.2) * 0.05 * go);
}

// Astride a mount: knees out over the saddle, hands low on the reins, cape in the wind.
export function ride(g, dt, { speed = 0, air = 0, turn = 0, bob = 0 } = {}) {
  const u = g.userData, b = u.b, k = 1 - exp(-dt * 6); u.t += dt; const T = u.t, rush = clamp(speed / 24), low = (u.low = mix(u.low || 0, 0.1 + 0.34 * rush + 0.1 * air, k)), tn = (u.tn = mix(u.tn || 0, clamp(turn, -1.5, 1.5), k)), bb = (u.bb = mix(u.bb || 0, bob, 1 - exp(-dt * 14)));
  b[0].position.set(0, 0.95 + 0.025 * bb, 0); b[0].rotation.set(low * 0.5, 0, tn * 0.05); b[1].rotation.set(low * 0.65 - 0.03 * bb + 0.01 * sin(T * 1.7), tn * 0.1, tn * 0.06); b[1].scale.setScalar(1); b[2].rotation.set(-low * 0.95 + 0.04 * bb, tn * 0.3, 0);
  for (const [i, m] of [[7, -1], [10, 1]]) { b[i].rotation.set(-1.02 - low * 0.3, 0, m * 0.62); b[i + 1].rotation.x = 1.3 + 0.12 * rush - 0.05 * bb; b[i + 2].rotation.x = -0.22; }
  for (const [i, m] of [[3, -1], [5, 1]]) { b[i].rotation.set(-0.62 - low * 0.35 + 0.05 * bb, m * -0.12, m * -0.1); b[i + 1].rotation.set(-0.72 + low * 0.35 - 0.08 * bb, 0, m * -0.3); }
  const fl = 0.12 + 1.05 * rush, w = (f, p, a) => a * sin(T * f - p) * (0.4 + rush); b[13].rotation.set(fl * 0.75 - low * 0.5 + w(5.2, 0, 0.07), 0, tn * -0.12); b[14].rotation.set(0.2 + fl * 0.32 + w(5.2, 1.1, 0.16), 0, tn * -0.16 + w(3.1, 0, 0.05)); b[15].rotation.set(-fl * 0.35 + w(6, 0.5, 0.06), 0, 0); b[16].rotation.set(-fl * 0.4 + w(6, 1.4, 0.12), 0, 0); u.yaw0 = g.rotation.y;
}
