// Skerry, the tide drake: rig, wings, gait, flight and landing. The body comes
// from drake.pack (sculpted in drake.js); wings, plumes and tail fan are built
// here because they fold. Heights come from one scan of the finished city, so
// flight can never pass through a roof that was added later.
import * as THREE from 'three';
import { SPINE, ROOT, LEGS } from './drake-bones.js';
import { fetchPack } from './pack.js';
import { groundY, clearance, clamp, mix, WATER } from './world.js';
import { atSea, isleTop } from './plan.js';
const { sin, cos, PI, max, min, abs, hypot, exp, atan2, sqrt, acos, floor, sign } = Math;
const V = THREE.Vector3, turn = (a, b) => ((a - b + 9 * PI) % (2 * PI)) - PI, ease = (dt, k) => 1 - exp(-dt * k), N = SPINE.length - 1, PIV = 1.75;

export async function loadDrake(url) {
  const buf = await fetchPack(url), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, out = {};
  for (const h of head) {
    const g = new THREE.BufferGeometry(), p = new Int16Array(buf, o + h.p, h.n * 3), pos = new Float32Array(h.n * 3), u = new Uint16Array(buf, o + h.u, h.n * 2), uv = new Float32Array(h.n * 2); for (let i = 0; i < pos.length; i++) pos[i] = p[i] / 5000; for (let i = 0; i < uv.length; i++) uv[i] = u[i] / (i % 2 ? 60000 : 1000);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, o + h.q, h.n * 4), 4), 3, 0, true)); g.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(buf, o + h.k, h.n * 4), 4)); g.setAttribute('aU', new THREE.BufferAttribute(uv, 2));
    if (h.b >= 0) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + h.b, h.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + h.w, h.n * 4), 4, true)); }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + h.x, h.i), 1)); out[h.name] = g;
  }
  return out;
}

/* ---------- hide, horn, blanket, leather: one material ---------- */
function hide(mirror) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCube = mirror.uCube; s.uniforms.uMip = mirror.uMip;
    s.vertexShader = 'attribute vec4 aK;attribute vec2 aU;varying vec2 vK,vU;varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=vec2(aK.x,aK.y/255.);vU=aU;vB=position;');
    s.fragmentShader = `varying vec2 vK,vU;varying vec3 vB;uniform samplerCube uCube;uniform float uMip;float gH,gR,gS;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec3 scale(vec2 p){p.x+=.5*mod(floor(p.y),2.);vec2 c=floor(p),f=fract(p)-vec2(.5,.0);float d=length(f*vec2(1.15,.92));float own=step(d,.62);return vec3(own>.5?1.-d*1.1:.12+.3*f.y,fract(sin(dot(c,vec2(12.9,78.2)))*43758.5),smoothstep(.5,.62,d)*(1.-smoothstep(.62,.8,d)));}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float k=floor(vK.x+.5),cav=smoothstep(.1,.75,vK.y),big=n3(vB*2.3),mid=n3(vB*9.),fin=n3(vB*46.);bool leg=vU.x>19.&&vU.x<39.,hd=vU.x>39.;float s=vU.x-(hd?40.:leg?20.:0.),a=vU.y;vec3 c;gH=0.;gR=.5;gS=1.;
        if(k<.5){
          vec2 p=hd?vec2(a*13.,s*34.):leg?vec2(a*16.,s*19.):vec2(a*15.,s*11.5);float fw=length(fwidth(p)),on=1.-smoothstep(.35,.9,fw);vec3 q=scale(p);
          vec3 deep=vec3(.012,.026,.028),verd=vec3(.048,.112,.094),cop=vec3(.215,.082,.034),cream=vec3(.4,.29,.17);
          float e=a+.16*(big-.5)+.07*(mid-.5);c=mix(deep,verd,smoothstep(.04,.34,e));c=mix(c,cop,smoothstep(.4,.66,e)*(leg?.35:1.));
          float bar=smoothstep(.52,.7,sin(s*6.2+big*5.)*.5+.5)*(1.-smoothstep(.3,.6,e));c=mix(c,deep*.8,bar*.75);c=mix(c,vec3(.32,.46,.36),(1.-smoothstep(.02,.12,abs(e-.38)))*.3*mid);
          c*=mix(1.,.62+.62*q.y,on*.8);c*=mix(1.,.45+.65*q.x,on);gH=q.x*.016*on;gR=.36+.25*(1.-q.x)*on+.12*mid;
          float belly=leg?0.:smoothstep(.72,.8,hd?a+.06:a);if(belly>0.){float f=fract(s*6.5),pl=smoothstep(0.,.16,f)*(1.-.35*f);c=mix(c,cream*(.5+.6*pl)*(.8+.35*mid),belly);gH=mix(gH,pl*.014,belly);gR=mix(gR,.6,belly);}
          if(hd){c=mix(c,deep*.7,smoothstep(.035,.0,abs(vB.y-.066-.02*sin(vB.z*9.)))*smoothstep(.05,.12,vB.z)*(1.-smoothstep(.45,.62,vB.z))*.85);c=mix(c,cop*1.25,smoothstep(.5,.8,vB.z)*.5);}
          if(leg)c=mix(c,vec3(.1,.085,.05),smoothstep(.5,.1,vB.y)*.7);
          { float worn=smoothstep(.62,.8,mid*.6+fin*.4)*on;c=mix(c,vec3(.3,.27,.2),worn*.3);c*=.72+.5*big;c=mix(c,vec3(.05,.036,.022),smoothstep(1.1,.1,vB.y+.5*(mid-.5))*(hd?0.:.6)); } /* scuffed, salt-worn, muddy to the knee */
        } else if(k<1.5){ /* blanket: wine wool, gold border */
          float w=sin(vB.x*420.)*sin(vB.y*420.+vB.z*420.);c=vec3(.2,.028,.035)*(.85+.3*mid+.08*w);float ed=min(.56-abs(vB.z-.1),(vB.y-1.56)*.9);float b=smoothstep(.035,.045,ed)*(1.-smoothstep(.085,.095,ed));float z=step(.5,fract((abs(vB.z-.1)>.44?vB.y:vB.z)*9.));c=mix(c,mix(vec3(.62,.4,.12),vec3(.07,.2,.18),z*.8),b);gR=.95;gS=.1;
        } else if(k<2.5){ float t=.5+.5*sin(vB.y*60.+vB.z*70.);c=mix(vec3(.055,.045,.038),vec3(.5,.42,.3),smoothstep(.3,.9,mid*.5+(hd?smoothstep(.1,-.55,vB.z)*.1+.35*step(vB.y,0.)*2.:.2)));c*=.8+.25*t;gR=.45;gS=.5; }
        else { c=mix(vec3(.11,.05,.024),vec3(.2,.1,.048),mid)*(.8+.3*fin);gH=fin*.003;gR=.48;gS=.5; }
        diffuseColor.rgb=c*mix(1.,.3,cav); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);vec3 g=sign(det)*(dFdx(gH)*r1+dFdy(gH)*r2);normal=normalize(abs(det)*normal-clamp(g,-abs(det)*.9,abs(det)*.9)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 Vw=normalize(vViewPosition);float nv=saturate(dot(normal,Vw)),f=pow(1.-nv,4.);vec3 w=inverseTransformDirection(reflect(-Vw,normal),viewMatrix);vec3 e=min(textureLod(uCube,w,uMip*.5+gR*1.6).rgb,vec3(6.))*mix(1.,.35,smoothstep(.1,-.5,w.y));
        reflectedLight.indirectSpecular+=e*(.035+.4*f)*gS*(1.-.7*vK.y);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.1,.35,.32)*f*gS*reflectedLight.directDiffuse; }`);
  };
  m.customProgramCacheKey = () => 'drake'; return m;
}
/* ---------- wing skin: amber, veined, lit from behind ---------- */
function skin() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec3 aW;varying vec3 vW2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW2=aW;');
    s.fragmentShader = 'varying vec3 vW2;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float t=vW2.x,u=vW2.y,k=vW2.z,ed=min(u,1.-u)*2.;vec2 q=vec2(t*7.,u*3.+k*9.);float n=nn(q*1.7)*.6+nn(q*5.)*.4;float v1=abs(fract(t*5.+ed*.8+n*.35)-.5)*2.,vein=(1.-smoothstep(.0,.16,v1))*(.25+.75*(1.-ed))*.7;
        vec3 c=mix(vec3(.05,.075,.06),vec3(.4,.13,.032),smoothstep(.0,.55,ed*.75+t*.35+.2*(n-.5)));c=mix(c,vec3(.56,.25,.07),smoothstep(.55,1.,ed)*.6*n);c=mix(c,vec3(.09,.03,.018),vein);c=mix(c,vec3(.07,.11,.095),smoothstep(.9,.99,t)*.8);float spot=smoothstep(.6,.72,nn(q*vec2(1.3,2.2)+k*3.))*smoothstep(.45,.75,t);c=mix(c,vec3(.06,.12,.11),spot*.6);diffuseColor.rgb=c; }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float back=saturate(-dot(normal,directionalLights[0].direction)),thru=pow(saturate(dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,.85,.5)*directionalLights[0].color*(back*.24+thru*.2); }
      #endif`);
  };
  m.customProgramCacheKey = () => 'wing'; return m;
}

/* ---------- wings: joints worked out in body space, then skinned with strips ---------- */
const D = (a, b) => [new V(...a).normalize(), new V(...b).normalize()];
const ARM = { s: new V(0.36, 2.12, 0.62), h: [1.35, ...D([0.95, 0.1, -0.32], [0.4, -0.03, -0.92])], f: [1.75, ...D([0.93, 0, 0.38], [-0.06, 0.3, 0.95])], g: [[3.75, ...D([0.985, 0, -0.16], [-0.02, -0.1, -1])], [3.75, ...D([0.8, 0, -0.6], [-0.05, -0.2, -0.98])], [3.4, ...D([0.48, 0, -0.88], [-0.08, -0.3, -0.95])], [2.95, ...D([0.1, 0, -1], [-0.1, -0.41, -0.91])]] };
const TT = 11, UU = 7, PANELS = 6, RING = 6, TUBES = [5, 5, 9, 9, 9, 9, 5];
function makeWings(hideM, skinM) {
  const pn = PANELS * TT * UU * 2, pos = new Float32Array(pn * 3), w = new Float32Array(pn * 3), idx = [], tn = TUBES.reduce((a, b) => a + b, 0) * RING * 2, tp = new Float32Array(tn * 3), tu = new Float32Array(tn * 2), tk = new Uint8Array(tn * 4), ti = [];
  for (let side = 0; side < 2; side++) for (let p = 0; p < PANELS; p++) { const o = (side * PANELS + p) * TT * UU; for (let i = 0; i < TT; i++) for (let j = 0; j < UU; j++) { const a = o + i * UU + j; w.set([i / (TT - 1), j / (UU - 1), p], a * 3); if (i < TT - 1 && j < UU - 1) idx.push(a, a + 1, a + UU, a + UU, a + 1, a + UU + 1); } }
  let o = 0; for (let side = 0; side < 2; side++) TUBES.forEach((n, t) => { for (let i = 0; i < n; i++) for (let j = 0; j < RING; j++) { const a = o + i * RING + j; tu.set([20 + i * 0.17, 0.12 + 0.2 * (j / RING)], a * 2); tk[a * 4] = t === 6 ? 2 : 0; if (i < n - 1) { const b = o + i * RING + ((j + 1) % RING); ti.push(a, a + RING, b, b, a + RING, b + RING); } } o += n * RING; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pn * 3), 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 3)); g.setIndex(idx);
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); h.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tn * 3), 3)); h.setAttribute('aU', new THREE.BufferAttribute(tu, 2)); h.setAttribute('aK', new THREE.BufferAttribute(tk, 4)); h.setIndex(ti);
  const a = new THREE.Mesh(g, skinM), b = new THREE.Mesh(h, hideM); for (const q of [a, b]) { q.castShadow = q.receiveShadow = true; q.frustumCulled = false; }
  const Z = new V(0, 0, 1), v = () => new V(), J = { s: v(), e: v(), w: v(), q: v(), hip: v() }, dir = v(), n1 = v(), A = v(), B = v(), C = v(), T2 = v(), X = v(), Y = v(), F = [0, 1, 2, 3].map(() => ({ c: v(), t: v() }));
  const bez = (out, p0, c, p1, t) => { const m = 1 - t; return out.set(m * m * p0.x + 2 * m * t * c.x + t * t * p1.x, m * m * p0.y + 2 * m * t * c.y + t * t * p1.y, m * m * p0.z + 2 * m * t * c.z + t * t * p1.z); };
  const bend = (d, f, a2) => dir.copy(d[1]).lerp(d[2], f).normalize().applyAxisAngle(Z, a2);
  // fold 0 spread to 1 furled; flap and tip are angles; puff fills the skin with air
  const pose = (fold, flap, tip, puff, roll) => {
    let tb = 0; for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1, open = 1 - fold, fl = (flap + roll * s) * open, f2 = fl * 1.12, f3 = fl + tip * open;
      J.s.copy(ARM.s); J.e.copy(J.s).addScaledVector(bend(ARM.h, fold, fl * 0.8), ARM.h[0]); J.w.copy(J.e).addScaledVector(bend(ARM.f, fold, f2), ARM.f[0] * (1 - 0.04 * fold)); J.hip.set(0.36, 1.86, -1.2); n1.set(-sin(f3), cos(f3), 0);
      ARM.g.forEach((G, i) => { const L = G[0] * (1 - 0.14 * fold); bend(G, fold, f3); F[i].c.copy(J.w).addScaledVector(dir, L * 0.5).addScaledVector(n1, L * 0.085 * open); F[i].t.copy(J.w).addScaledVector(dir, L).addScaledVector(n1, (tip * 0.5 - 0.03) * L * 0.5 * open); });
      bend([0, new V(0.22, 0, -1).normalize(), new V(-0.02, -0.28, -1).normalize()], fold, fl * 0.7); J.q.copy(J.e).addScaledVector(dir, 2.3);
      const line = (p, t, out) => p < 4 ? bez(out, J.w, F[p].c, F[p].t, t) : p === 4 ? out.lerpVectors(J.e, J.q, t) : p === 5 ? out.set(0.33, 2.05, 0.5).lerp(J.hip, t) : out;
      for (let p = 0; p < PANELS; p++) { const o2 = (side * PANELS + p) * TT * UU, sag = p < 3 ? 0.2 : 0.13; for (let i = 0; i < TT; i++) for (let j = 0; j < UU; j++) {
        const u = j / (UU - 1), b4 = 4 * u * (1 - u), t = i / (TT - 1); let k = (o2 + i * UU + j) * 3;
        if (p === 5) { if (t < 0.5) A.lerpVectors(J.s, J.e, t * 2); else A.lerpVectors(J.e, J.w, t * 2 - 1); B.lerpVectors(J.s, J.w, t); C.lerpVectors(A, B, u * (0.94 - 0.1 * sin(t * PI))); C.y += 0.02 * b4; } // leading-edge web
        else { const tt = t * (1 - sag * b4); line(p, tt, A); line(p + 1, tt, B); C.lerpVectors(A, B, u).addScaledVector(n1, puff * b4 * sqrt(t) * (p < 4 ? 0.34 : 0.24) * open - 0.03 * fold * b4); }
        pos[k] = C.x * s; pos[k + 1] = C.y; pos[k + 2] = C.z; } }
      TUBES.forEach((n, t) => { for (let i = 0; i < n; i++) { const q = i / (n - 1), e = 0.02; let r;
        const at = (z, out) => t === 0 ? out.lerpVectors(J.s, J.e, z) : t === 1 ? out.lerpVectors(J.e, J.w, z) : t < 6 ? bez(out, J.w, F[t - 2].c, F[t - 2].t, z) : (out.copy(J.w).addScaledVector(bend(ARM.f, fold, f2), 0.3 * z), (out.y += 0.16 * z * z), out);
        at(q, C); at(min(1, q + e), A); at(max(0, q - e), B); T2.subVectors(A, B).normalize(); X.crossVectors(T2, abs(T2.y) < 0.9 ? V3up : Z).normalize(); Y.crossVectors(T2, X);
        r = t === 0 ? mix(0.19, 0.125, q) + 0.04 * sin(q * PI) : t === 1 ? mix(0.125, 0.105, q) + 0.025 * sin(q * PI) : t < 6 ? mix(t === 2 ? 0.085 : 0.068, 0.012, q) : mix(0.045, 0.004, q);
        for (let j = 0; j < RING; j++) { const a3 = (j / RING) * 2 * PI, c = cos(a3) * r, d = sin(a3) * r, k = (tb + i * RING + (side ? j : RING - 1 - j)) * 3; tp[k] = (C.x + X.x * c + Y.x * d) * s; tp[k + 1] = C.y + X.y * c + Y.y * d; tp[k + 2] = C.z + X.z * c + Y.z * d; } } tb += n * RING; });
    }
    g.attributes.position.needsUpdate = h.attributes.position.needsUpdate = true; g.computeVertexNormals(); h.computeVertexNormals();
  };
  return { a, b, pose };
}
const V3up = new V(0, 1, 0);

/* ---------- one look down at the whole city: the top of everything, metre by metre ---------- */
function scan(renderer, scene) {
  const X0 = -180, Z0 = -480, W = 300, H = 540, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 160); cam.layers.enable(1);
  cam.position.set(X0 + W / 2, 100, Z0 + H / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, 0, cam.position.z); cam.updateMatrixWorld();
  const m = new THREE.ShaderMaterial({ side: 2, vertexShader: 'varying float y;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;y=p.y;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(y,0.,0.,1.);}' });
  const off = []; scene.traverse((o) => { if (o.visible && (o.isPoints || o.isLine || o.isSkinnedMesh || o.userData.noScan)) { off.push(o); o.visible = false; } });
  const t = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.autoUpdate, fog = scene.fog; renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = m; scene.fog = null; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
  const px = new Uint16Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); scene.overrideMaterial = null; scene.fog = fog; renderer.setRenderTarget(t); renderer.setClearColor(cc, ca); renderer.shadowMap.autoUpdate = sh; off.forEach((o) => (o.visible = true)); rt.dispose(); m.dispose();
  const raw = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = ((H - 1 - j) * W + i) * 4; raw[j * W + i] = px[k + 3] ? max(WATER, THREE.DataUtils.fromHalfFloat(px[k])) : WATER; }
  const grow = (src, r) => { const a = new Float32Array(W * H), b = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = -99; for (let q = max(0, i - r); q <= min(W - 1, i + r); q++) v = max(v, src[j * W + q]); a[j * W + i] = v; } for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = -99; for (let q = max(0, j - r); q <= min(H - 1, j + r); q++) v = max(v, a[q * W + i]); b[j * W + i] = v; } return b; };
  const get = (f, r) => (x, z) => { if (x < X0 && atSea(x - 5, z)) return isleTop(x, z, r); const i = floor(x - X0), j = floor(z - Z0); return i < 0 || j < 0 || i >= W || j >= H ? 30 : f[j * W + i]; };
  return { raw: get(raw, 0), tight: get(grow(raw, 1), 1), wide: get(grow(raw, 4), 4) };
}

/* ---------- the drake ---------- */
export function makeDrake(scene, renderer, geo, { mirror, sound, rider, ride, solids, mobile }) {
  const field = scan(renderer, scene), hideM = hide(mirror), skinM = skin(), g = new THREE.Group(), piv = new THREE.Group(); piv.position.y = PIV; g.add(piv); g.visible = false;
  const bones = Array.from({ length: N + 12 }, () => new THREE.Bone()), put = (b, at, par, pa) => { b.position.set(at[0] - pa[0], at[1] - pa[1], at[2] - pa[2]); par.add(b); }, S = (i) => [0, SPINE[i][0], SPINE[i][1]];
  put(bones[ROOT], S(ROOT), piv, [0, PIV, 0]); for (let i = ROOT + 1; i < N; i++) put(bones[i], S(i), bones[i - 1], S(i - 1)); for (let i = ROOT - 1; i >= 0; i--) put(bones[i], S(i + 1), bones[i + 1], i + 1 === ROOT ? S(ROOT) : S(i + 2));
  const CH = ROOT + 1; LEGS.forEach((l, k) => { const b = N + k * 3; put(bones[b], l.p[0], bones[l.hind ? ROOT : CH], l.hind ? S(ROOT) : S(CH)); put(bones[b + 1], l.p[1], bones[b], l.p[0]); put(bones[b + 2], l.p[2], bones[b + 1], l.p[1]); });
  g.updateMatrixWorld(true); const body = new THREE.SkinnedMesh(geo.body, hideM); body.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); g.add(body);
  const head = new THREE.Group(), jaw = new THREE.Mesh(geo.jaw, hideM); head.position.set(0, SPINE[N][0] - SPINE[N - 1][0], SPINE[N][1] - SPINE[N - 1][1]); head.scale.setScalar(1.56); bones[N - 1].add(head); jaw.position.set(0, -0.058, 0.09); head.add(new THREE.Mesh(geo.head, hideM), jaw);
  const back = new THREE.Group(); back.position.set(0, -SPINE[CH][0], -SPINE[CH][1]); bones[CH].add(back); const wings = makeWings(hideM, skinM); back.add(new THREE.Mesh(geo.saddle, hideM), wings.a, wings.b); const seat = new THREE.Object3D(); seat.position.set(0, 2.52, 0.06); back.add(seat);
  { const em = new THREE.MeshStandardMaterial({ color: 0xe79a1c, roughness: 0.12, emissive: 0x6a3000, emissiveIntensity: 0.6 }), pm = new THREE.MeshStandardMaterial({ color: 0x080503, roughness: 0.1 }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.031, 18, 14), em), p = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10).scale(0.55, 1.25, 0.34), pm); e.position.set(s * 0.102, 0.067, 0.186); p.position.set(s * 0.117, 0.068, 0.192); head.add(e, p); } }
  // plumes: long rust-tipped blades from the nape, the one thing it shares with the city's herons
  const plumes = []; { const pm = new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: 0.85 }); for (let i = 0; i < 7; i++) { const q = (i - 3) / 3, L = 0.95 - abs(q) * 0.35, p = [], c = [], ix = []; for (let k = 0; k <= 9; k++) { const t = k / 9, w = 0.046 * sin(PI * min(1, t * 0.82 + 0.13)), y = 0.15 * sin(t * 2.4) - 0.16 * t * t, z = -L * t; for (const s of [-1, 0, 1]) { p.push(s * w, y + (s ? 0 : 0.012), z); const col = new THREE.Color(0x12353a).lerp(new THREE.Color(t < 0.72 ? 0xb4552a : 0xf0dcae), clamp(t * 1.7 - 0.2)); c.push(col.r, col.g, col.b); } if (k) { const o = k * 3; ix.push(o - 3, o - 2, o, o, o - 2, o + 1, o - 2, o - 1, o + 1, o + 1, o - 1, o + 2); } } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); e.setIndex(ix); e.computeVertexNormals(); const m = new THREE.Mesh(e, pm); m.position.set(q * 0.062, 0.15 - abs(q) * 0.03, -0.02); m.rotation.order = 'YXZ'; m.userData.q = q; head.add(m); plumes.push(m); } }
  // tail fan: three webbed rays either side
  { const P = [], W2 = [], I = []; for (const s of [-1, 1]) for (let r = 0; r < 3; r++) { const o = P.length / 3, ray = (k, t) => { const a = k * 0.27, L = 1.5 - k * 0.2; return [s * sin(a) * L * t + s * 0.02, 0.05 * k * t * t, -cos(a) * L * t]; }; for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const t = i / 8, u = j / 4, tt = t * (1 - 0.16 * 4 * u * (1 - u)), a = ray(r, tt), b = ray(r + 1, tt); P.push(...a.map((v, k) => mix(v, b[k], u))); W2.push(t, u, r); if (i < 8 && j < 4) { const q = o + i * 5 + j; I.push(q, q + 1, q + 5, q + 5, q + 1, q + 6); } } } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('aW', new THREE.Float32BufferAttribute(W2, 3)); e.setIndex(I); e.computeVertexNormals(); const f = new THREE.Mesh(e, skinM); f.position.set(0, 0, 0.35).add(new V(0, SPINE[0][0] - SPINE[1][0], SPINE[0][1] - SPINE[1][1])); bones[0].add(f); }
  const rein = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2e1a0e, roughness: 0.7 })); m.visible = false; scene.add(m); return m; });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); scene.add(g);

  /* where a drake can put down: room all round, nothing overhead */
  const spots = []; for (let x = -144; x < 92; x += 2) for (let z = -424; z < 34; z += 2) { if (clearance(x, z) > -2.7) continue; const y = groundY(x, z); if (field.tight(x, z) < y + 1.3 && field.wide(x, z) < y + 7) spots.push({ x, z, y }); }
  const nearest = (x, z, lo = 0, hi = 1e3) => { let b = null, bd = hi; for (const s of spots) { const d = hypot(s.x - x, s.z - z); if (d < bd && d >= lo) { bd = d; b = s; } } return b; };
  // it is solid when it stands, so you walk round it
  const bumps = [[-1.3, 0.75], [0, 0.85], [1.2, 0.75]].map(([o, r]) => { const s = { x: 1e4, z: 0, r: 0, o, R: r }; solids.push(s); return s; });

  const st = { mode: 'away', p: new V(0, 60, 0), v: new V(), h: 0, hv: 0, sp: 0, air: 1, fold: 0, ph: 0, amp: 0.5, roll: 0, pitch: 0, gait: 0, t: 0, goal: null, riding: false, look: 0, gape: 0, tail: 0, beat: 0, wob: 0, land: 0 };
  // two-bone reach in the side plane, with the long foot carried at its own angle
  const legs = LEGS.map((l) => { const [h, k, a, t] = l.p, A = (p, q) => atan2(q[2] - p[2], q[1] - p[1]), L = (p, q) => hypot(q[2] - p[2], q[1] - p[1]); return { h, t, r: [A(h, k), A(k, a), A(a, t)], l: [L(h, k), L(k, a), L(a, t)], m: [a[1] - t[1], a[2] - t[2]], bend: l.hind ? 1 : -1 }; });
  const reach = (k, y, z, d, lift) => { const q = legs[k], c = cos(d), s = sin(d), hy = y + q.m[0] * c - q.m[1] * s - (q.h[1] + lift), hz = z + q.m[0] * s + q.m[1] * c - q.h[2], [a, b] = q.l, L = clamp(hypot(hy, hz), abs(a - b) + 0.05, (a + b) * 0.998), base = atan2(hz, hy), in1 = acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1)), th = base - q.bend * in1, ky = cos(th) * a, kz = sin(th) * a, n = hypot(hy, hz) || 1, sh = atan2((hz / n) * L - kz, (hy / n) * L - ky); const t1 = turn(th, q.r[0]), t2 = turn(sh, q.r[1]), B = N + k * 3; bones[B].rotation.x = t1; bones[B + 1].rotation.x = turn(t2, t1); bones[B + 2].rotation.x = turn(d, t2); };
  const wp = new V(), wq = new THREE.Quaternion(), a1 = new V(), b1 = new V();

  function animateBody(dt, eye) {
    st.t += dt; const T = st.t, air = st.air, gnd = 1 - air, v = abs(st.sp), up = st.v.y;
    /* wings: hard beats to climb or hover, long glides when there is speed to spend */
    const effort = clamp(0.95 - v / 15 + up * 0.09 + (st.push || 0) * 0.5, 0.05, 1), dive = clamp(-up / 14 - 0.2); st.amp = mix(st.amp, air * (0.1 + 0.68 * effort), ease(dt, 2.6)); const rate = 4.6 + 3.6 * effort, was = sin(st.ph); st.ph += dt * rate * (st.amp > 0.14 || was < -0.1 ? 1 : 0.25); if (air > 0.5 && !st.beat && sin(st.ph) > 0.6 && cos(st.ph) < 0) { if (st.amp > 0.2) sound.whoosh?.(clamp(st.amp * 1.4) * st.near); st.beat = 1; } /* once, as the downstroke starts */ if (sin(st.ph) < 0) st.beat = 0;
    const wantFold = air > 0.02 ? clamp(dive * 0.42) : 1; st.fold = mix(st.fold, wantFold, ease(dt, wantFold > st.fold ? 2.6 : 5)); const down = -cos(st.ph), upf = max(0, cos(st.ph)) * st.amp * 0.34;
    wings.pose(clamp(st.fold + upf * air), 0.14 + st.amp * sin(st.ph) * 1.05, st.amp * 0.62 * -cos(st.ph - 0.5) + 0.03, 0.5 + down * st.amp * 1.1 + 0.07 * sin(T * 9) * clamp(v / 20), st.roll * 0.12);
    /* gait: four-beat walk, easing into a diagonal trot */
    const go = clamp(v / 0.8) * gnd, trot = clamp((v - 5) / 4), stride = 1.5 + 0.2 * v, duty = mix(0.66, 0.46, trot); if (gnd > 0.01) st.gait += (dt * st.sp) / stride; const half = (stride * duty) / 2, off = [0.25, 0.75, 0, 0.5], off2 = [0, 0.5, 0.5, 0];
    const bob = go * (0.03 + 0.05 * trot) * sin(st.gait * 4 * PI + 0.6) - 0.03 * go, breathe = 0.014 * sin(T * 1.5) * gnd, crouch = st.land * 0.34; let hit = false;
    const lift = bob + breathe - crouch; legs.forEach((l, k) => {
      const f = (((st.gait + mix(off[k], off2[k], trot)) % 1) + 1) % 1, sw = f > duty ? (f - duty) / (1 - duty) : -1; let z = sw < 0 ? half - (f / duty) * 2 * half : -half + (sw * sw * (3 - 2 * sw)) * 2 * half, y = sw < 0 ? 0 : sin(sw * PI) * (0.3 + 0.14 * trot), d = sw < 0 ? (f / duty - 0.5) * 0.34 : 0.75 * sin(sw * PI); z *= go; y *= go; d *= go;
      if (l.was > 0 && sw < 0 && go > 0.4) hit = true; l.was = sw;
      const hind = k > 1, ay = hind ? 1.2 : 1.08, az = hind ? -2.0 : 0.1, ad = hind ? 1.5 : 1.35, r = air * (1 - 0.0), dang = air * (1 - clamp(v / 9)), ty = mix(ay, hind ? 0.5 : 0.55, dang), tz = mix(az, l.t[2] - 0.25, dang), td = mix(ad, 0.55, dang); // legs trail at speed, hang when hovering
      reach(k, mix(l.t[1] + y, ty, r), mix(l.t[2] + z, tz, r) , mix(d, td, r), mix(lift, 0, r)); });
    if (hit) sound.paw?.(0.6 * st.near);
    piv.position.y = PIV + lift * gnd - air * st.amp * 0.2 * sin(st.ph - 0.35); if (st.spin > 0) st.spin = max(0, st.spin - dt / 0.95); st.rest = max(0, (st.rest || 0) - dt); { const q = 1 - (st.spin || 0), e = st.spin > 0 ? q * q * (3 - 2 * q) : 0; piv.rotation.set(st.pitch, 0, st.roll - 2 * PI * e * (st.side || 1), 'YXZ'); }
    /* neck: carried in an S, stretching forward with speed, and the head stays level and looks about */
    const stretch = air * clamp(v / 14) * 0.85 + gnd * trot * 0.4, sway = sin(st.gait * 2 * PI) * 0.05 * go, n0 = ROOT + 2, want = eye && !st.riding ? clamp(turn(atan2(eye.x - st.p.x, eye.z - st.p.z), st.h), -1.5, 1.5) : st.aim ? clamp(st.aim.yaw, -1.25, 1.25) : clamp(st.hv * 0.35, -0.6, 0.6) + 0.22 * sin(T * 0.31) * gnd * (1 - go); st.look = mix(st.look, want, ease(dt, st.aim ? 6 : 2.2)); st.burn = mix(st.burn || 0, st.aim ? 1 : 0, ease(dt, st.aim ? 8 : 4));
    const nod = eye && !st.riding ? clamp(0.32 - hypot(eye.x - st.p.x, eye.z - st.p.z) * 0.03, 0, 0.3) : 0, bx = [0.34, 0.42, 0.3, -0.16, -0.42].map((q) => q * stretch), idle = 0.03 * sin(T * 0.9); let sum = st.pitch; for (let i = 0; i < 5; i++) { const b = bones[n0 + i], x = bx[i] + nod * (i < 3 ? 0.5 : 0.2) + idle * (i - 2) * 0.4 + (i < 2 ? 1 : -1) * go * 0.03 * sin(st.gait * 4 * PI); b.rotation.set(x, st.look * 0.2 + sway * (i - 2) * 0.3, 0); sum += x; } if (st.aim) st.down = st.aim.pitch; head.rotation.set(mix(-sum * 0.82 + 0.16 + nod * 0.5 + 0.04 * sin(T * 0.63), -sum + (st.down || 0) + 0.012 * sin(T * 31), st.burn), st.look * 0.16, -st.roll * 0.55);
    st.gape = mix(st.gape, st.aim ? 0.62 + 0.03 * sin(T * 27) : st.cry > T ? 0.5 : 0.02 + 0.02 * sin(T * 1.5), ease(dt, 9)); jaw.rotation.x = st.gape; plumes.forEach((p, i) => p.rotation.set(0.12 + 0.28 * (1 - clamp(v / 10)) + 0.05 * sin(T * (2 + v * 0.35) + i) * (1 + clamp(v / 12)), p.userData.q * -0.34 + st.hv * 0.12, 0));
    /* tail follows through every turn */
    st.tail = mix(st.tail, clamp(st.hv, -1.6, 1.6), ease(dt, 3)); for (let i = ROOT - 1, k = 0; i >= 0; i--, k++) bones[i].rotation.set(mix(-0.03 + 0.015 * sin(T * 1.1 - k * 0.5), 0.035 - st.amp * 0.07 * sin(st.ph - 0.9 - k * 0.45) + (k < 2 ? -0.08 : -0.02), air), -st.tail * 0.13 + (0.035 + 0.035 * go) * sin(T * (0.8 + go * 1.4) - k * 0.62), 0);
  }

  const face = (want, dt, k) => { const d = turn(want, st.h), w = clamp(d * k, -1.9, 1.9); st.hv = mix(st.hv, w, ease(dt, 5)); st.h += st.hv * dt; };
  const stand = () => { st.mode = st.riding ? 'ground' : 'wait'; st.goal = null; st.v.set(0, 0, 0); st.sp = 0; st.land = 1; sound.thump?.(st.near); };
  // fly to a spot by itself, always above whatever stands between
  function pilot(dt) {
    if (st.leaving) { const d2 = hypot(st.goal.x - st.p.x, st.goal.z - st.p.z); st.sp = mix(st.sp, 24, ease(dt, 1.2)); st.v.y = mix(st.v.y, 11, ease(dt, 2)); face(atan2(st.goal.x - st.p.x, st.goal.z - st.p.z), dt, 1.5); st.p.x += sin(st.h) * st.sp * dt; st.p.z += cos(st.h) * st.sp * dt; st.p.y = max(st.p.y + st.v.y * dt, field.tight(st.p.x, st.p.z) + 0.6); if (d2 < 12 || st.p.y > 75) { st.leaving = false; st.mode = 'away'; st.goal = null; g.visible = false; } return; }
    const s = st.goal, dx = s.x - st.p.x, dz = s.z - st.p.z, d = hypot(dx, dz), close = d < 1.4; let top = s.y; if (!close) for (let k = 0; k <= 5; k++) { const q = min(d, k * 5) / (d || 1); top = max(top, field.wide(st.p.x + dx * q, st.p.z + dz * q)); } if (d < 12 && st.p.y > field.tight(st.p.x, st.p.z) + 1 && field.wide(st.p.x, st.p.z) < s.y + 7) top = s.y - 3 + d * 0.45;
    const wantY = close ? s.y : top + 4, vy = clamp((wantY - st.p.y) * (close ? 1.3 : 1.6), -11, 13), safe = close ? max(vy, -1.1 - (st.p.y - s.y) * 0.75) : vy; st.v.y = mix(st.v.y, safe, ease(dt, 3.2));
    const low = st.p.y < top + 0.5 && !close, sp = min(24, d * 1.15 + 0.6) * (low ? 0.25 : 1); st.sp = mix(st.sp, sp, ease(dt, 1.6)); if (d > 2.5) face(atan2(dx, dz), dt, 1.8); else st.hv *= 1 - ease(dt, 3);
    const m = min(st.sp * dt, d), ux = d > 14 ? sin(st.h) : dx / (d || 1), uz = d > 14 ? cos(st.h) : dz / (d || 1); st.p.x += ux * m; st.p.z += uz * m; st.p.y += st.v.y * dt; if (!close) st.p.y = max(st.p.y, field.tight(st.p.x, st.p.z) + 0.6);
    if (close && st.p.y <= s.y + 0.06) { st.p.set(s.x, s.y, s.z); stand(); }
  }
  // flown by hand: turn and throttle from the stick, height from the view and the climb keys
  function fly(dt, c) {
    st.gale = max(0, (st.gale || 0) - dt); const spd = st.gale > 0 ? max(st.sp * 0.97, 20) : c.z > 0 ? (c.run ? (st.kin ? 36 : 30) : 18) * c.z : c.z * 5, was = st.sp; st.sp = mix(st.sp, spd, ease(dt, spd > st.sp ? 0.9 : 1.3)); st.push = clamp((spd - was) / 14); face(c.yaw + PI, dt, 3.4);
    const slope = clamp(c.pitch + 0.1, -0.85, 0.7), want = max(0, st.sp) * sin(slope) * (abs(slope) < 0.06 ? 0 : 1) + (c.up ? 9 : 0) - (c.down ? 9 : 0); let vy = want;
    const fx = sin(st.h), fz = cos(st.h); let top = -99; if (st.sp > 2) for (let k = 1; k <= 5; k++) top = max(top, field.wide(st.p.x + fx * k * st.sp * 0.22, st.p.z + fz * k * st.sp * 0.22)); if (top + 2 > st.p.y) vy = max(vy, min(20, (top + 2.5 - st.p.y) * 2.4)); // lifts itself over roofs
    if (st.p.y > 118) vy = min(vy, (124 - st.p.y) * 0.6); st.v.y = mix(st.v.y, vy, ease(dt, 3));
    const n = max(1, Math.ceil((abs(st.sp) * dt) / 0.5)); for (let i = 0; i < n; i++) { const q = (st.sp * dt) / n, west = st.p.z > -208, x = clamp(st.p.x + fx * q, west ? -430 : -176, 116), z = clamp(st.p.z + fz * q, x < -176 ? -207 : -476, 56), ok = (a, b) => field.tight(a, b) <= st.p.y + 0.35; if (ok(x, z)) { st.p.x = x; st.p.z = z; } else if (ok(x, st.p.z)) st.p.x = x; else if (ok(st.p.x, z)) st.p.z = z; else st.sp *= 0.6; }
    st.p.y += st.v.y * dt; const room = clearance(st.p.x, st.p.z) < -1.5, flo = room && field.raw(st.p.x, st.p.z) < groundY(st.p.x, st.p.z) + 1.3 ? groundY(st.p.x, st.p.z) : max(field.tight(st.p.x, st.p.z) + 0.5, WATER + 1.6);
    if (st.p.y <= flo) { st.p.y = flo; st.v.y = max(0, st.v.y); if (room && flo === groundY(st.p.x, st.p.z) && !c.up && st.sp < 14) stand(); else if (c.down && !c.up) { const n2 = nearest(st.p.x, st.p.z, 0, 16); if (n2) { st.goal = n2; st.mode = 'pilot'; } } /* somebody in the way: step across to clear ground */ }
  }

  return {
    g, st, rein, field, spots, get riding() { return st.riding; }, get flying() { return st.mode === 'fly' || st.mode === 'pilot'; },
    // returns a word for what happened, so the page can speak to it
    act(P, yaw) {
      if (st.riding) { if (st.mode === 'ground') return 'off'; if (st.mode === 'pilot') { st.mode = 'fly'; return 'fly'; } const s = nearest(st.p.x, st.p.z); if (!s) return 'noroom'; st.goal = s; st.mode = 'pilot'; return 'landing'; }
      if (st.mode === 'wait' && hypot(P.x - st.p.x, P.z - st.p.z) < 5) { st.riding = true; st.mode = 'ground'; sound.cry?.(0.5); st.cry = st.t + 0.5; return 'on'; }
      if (st.mode === 'pilot' && !st.leaving) return 'coming'; st.leaving = false; const s = nearest(P.x, P.z, 3.6, 34); if (!s) return 'noroom';
      if (st.mode === 'away') { st.p.set(P.x + sin(yaw + 0.5) * 75, max(P.y, 0) + 48, P.z + cos(yaw + 0.5) * 75); st.h = yaw + 0.5 + PI; st.sp = 20; st.fold = 0; st.air = 1; g.visible = true; } st.goal = s; st.mode = 'pilot'; sound.cry?.(1); st.cry = st.t + 1.1; return 'call';
    },
    // where the breath leaves her jaws, and which way
    mouth(p, dir) { head.updateWorldMatrix(true, false); head.localToWorld(p.set(0, -0.07, 0.8)); dir.set(0, -0.1, 1).transformDirection(head.matrixWorld); return p; },
    off() { st.riding = false; st.mode = 'wait'; rein.forEach((r) => (r.visible = false)); return [st.p.x + cos(st.h) * 2.1, st.p.z - sin(st.h) * 2.1]; },
    dash() { if (st.mode !== 'fly' || st.spin > 0 || (st.rest || 0) > 0) return false; st.spin = 1; st.side = st.hv < 0 ? -1 : 1; st.rest = st.kin ? 1.2 : 2.2; st.sp = max(st.sp, 10) + 22; sound.whoosh?.(1.3); sound.whoosh?.(1); return true; },
    send() { if (st.mode === 'away') return; st.leaving = true; st.mode = 'pilot'; st.air = max(st.air, 0.3); const a = st.h + 0.4; st.goal = { x: st.p.x + sin(a) * 90, z: st.p.z + cos(a) * 90, y: 60 }; },
    up() { if (st.mode !== 'ground') return false; if (field.raw(st.p.x, st.p.z) > st.p.y + 2.5) return 'roof'; st.mode = 'fly'; st.v.y = 8; st.land = 0; sound.whoosh?.(1); return true; },
    // c: { x, z, run, up, down, yaw, pitch }, P: the walker, walk(p, dx, dz): ground collision
    update(dt, c, P, walk) {
      if (st.mode === 'away') return; st.near = st.riding ? 1 : clamp(1.2 - hypot(P.x - st.p.x, P.z - st.p.z) / 60); st.push = 0; st.aim = st.riding && c.fire ? { yaw: turn(c.yaw + PI, st.h), pitch: clamp((st.mode === 'ground' ? 0.32 : 0.14) - c.pitch, -0.7, 1.15) } : null;
      if (st.mode === 'pilot') pilot(dt); else if (st.mode === 'fly') fly(dt, c);
      else if (st.mode === 'ground') { const l = min(1, hypot(c.x, c.z)), sp = l * (c.run ? 14 : 6.5); st.sp = mix(st.sp, l > 0.05 ? sp * clamp(cos(turn(c.yaw + PI + atan2(-c.x, c.z), st.h)) * 1.2, 0.12, 1) : 0, ease(dt, 3.4)); if (l > 0.05) face(c.yaw + PI + atan2(-c.x, c.z), dt, 4.2); else st.hv *= 1 - ease(dt, 6); const ox = st.p.x, oz = st.p.z; walk(st.p, sin(st.h) * st.sp * dt, cos(st.h) * st.sp * dt); const did = hypot(st.p.x - ox, st.p.z - oz) / (dt || 1); if (did < st.sp * 0.5) st.sp = mix(st.sp, did, ease(dt, 8)); st.p.y = groundY(st.p.x, st.p.z); }
      else { st.sp = 0; const d = hypot(P.x - st.p.x, P.z - st.p.z), w = turn(atan2(P.x - st.p.x, P.z - st.p.z), st.h); if (d < 14 && abs(w) > 1.7) face(st.h + w, dt, 0.5); else st.hv *= 1 - ease(dt, 4); }
      const airy = st.mode === 'fly' || st.mode === 'pilot', flare = st.mode === 'pilot' && st.goal && hypot(st.goal.x - st.p.x, st.goal.z - st.p.z) < 6 ? 1 : 0; st.air = mix(st.air, airy ? (flare ? clamp((st.p.y - st.goal.y) / 2.2, 0.12, 1) : 1) : 0, ease(dt, airy ? 4 : 7)); if (!airy && st.air < 0.02) st.air = 0; st.land = max(0, st.land - dt * 2.4);
      // tilt: along the hill on foot; into the climb, the turn and the flare in the air
      const fx = sin(st.h) * 1.1, fz = cos(st.h) * 1.1, gp = airy ? 0 : -atan2(groundY(st.p.x + fx, st.p.z + fz) - groundY(st.p.x - fx, st.p.z - fz), 2.2), ap = airy ? clamp(-st.v.y * 0.045 * clamp(st.sp / 9, 0.1, 1) - (1 - clamp(abs(st.sp) / 12)) * 0.34, -0.75, 0.6) : 0; st.pitch = mix(st.pitch, mix(clamp(gp, -0.5, 0.5), ap, airy ? 1 : 0), ease(dt, 4)); st.roll = mix(st.roll, airy ? clamp(-st.hv * 0.034 * max(6, st.sp), -0.85, 0.85) : -st.hv * 0.03 * clamp(st.sp / 8), ease(dt, 3));
      g.position.copy(st.p); g.rotation.y = st.h; animateBody(dt, P); const solid = st.mode === 'wait'; for (const b of bumps) { b.r = solid ? b.R : 0; b.x = solid ? st.p.x + sin(st.h) * b.o : 1e4; b.z = st.p.z + cos(st.h) * b.o; }
      if (st.riding) { g.updateMatrixWorld(true); seat.getWorldPosition(wp); seat.getWorldQuaternion(wq); const s = rider.scale.y; ride(rider, dt, { speed: st.sp, air: st.air, turn: st.hv, bob: sin(st.gait * 4 * PI) * clamp(abs(st.sp) / 6) * (1 - st.air) + st.amp * sin(st.ph) * st.air * 0.6 }); rider.quaternion.copy(wq); rider.position.copy(wp).sub(a1.set(0, 0.93 * s, 0).applyQuaternion(wq)); rider.updateMatrixWorld(true);
        rein.forEach((m, i) => { const k = i ? 1 : -1; rider.userData.b[i ? 6 : 4].localToWorld(a1.set(k * 0.075, -0.27, 0.05)); head.localToWorld(b1.set(k * 0.09, -0.05, 0.3)); m.position.copy(a1); b1.sub(a1); m.scale.set(1, b1.length(), 1); m.quaternion.setFromUnitVectors(V3up, b1.normalize()); m.visible = true; }); }
    },
  };
}
