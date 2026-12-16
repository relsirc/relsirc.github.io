// Sky dome, estuary water and the four times of day.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WATER, ROUNDEL, terrain, onBridge } from './world.js';

const C = (h) => new THREE.Color(h), D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const MOODS = {
  dawn: { label: 'Morning', dir: D(0.72, 0.5, 0.52), sun: C(0xffdcae), power: 3.3, up: C(0xb9d3e6), down: C(0xb89a78), amb: 2.05, hor: C(0xf6dcc0), zen: C(0x3f8cc4), glow: C(0xffc98a), cloud: C(0xfff3e2), fog: C(0xe3d3c2), dens: 0.0021, deep: C(0x1f5054), lamp: 0, star: 0, exp: 1.22 },
  noon: { label: 'Midday', dir: D(0.35, 0.95, 0.3), sun: C(0xfff3de), power: 3.5, up: C(0xbcdcf2), down: C(0xb0a084), amb: 2.05, hor: C(0xcfe3ea), zen: C(0x3a7fb8), glow: C(0xfff0cf), cloud: C(0xffffff), fog: C(0xc9dbe2), dens: 0.0016, deep: C(0x1b4f5a), lamp: 0, star: 0, exp: 1.08 },
  dusk: { label: 'Sunset', dir: D(-0.8, 0.27, -0.2), sun: C(0xff9a55), power: 3.2, up: C(0x9d8fb5), down: C(0x9c6a58), amb: 1.7, hor: C(0xffa869), zen: C(0x4a4f87), glow: C(0xff7b3a), cloud: C(0xffb48c), fog: C(0xd79a7c), dens: 0.0026, deep: C(0x2c3f58), lamp: 0.75, star: 0.12, exp: 1.2 },
  night: { label: 'Lamplight', dir: D(0.5, 0.62, 0.35), sun: C(0x8fb0e6), power: 1.05, up: C(0x4a64a0), down: C(0x35334a), amb: 1.5, hor: C(0x2c3f63), zen: C(0x0a1330), glow: C(0x6f8fc8), cloud: C(0x43567f), fog: C(0x24344f), dens: 0.0024, deep: C(0x07182a), lamp: 1, star: 1, exp: 1.35 },
};
export const now = {}; // live, blended values
for (const k in MOODS.dawn) { const v = MOODS.dawn[k]; now[k] = v.clone ? v.clone() : v; }
export function blend(from, to, t) {
  for (const k in to) { const a = from[k], b = to[k]; if (b.isColor) now[k].lerpColors(a, b, t); else if (b.isVector3) now[k].lerpVectors(a, b, t).normalize(); else if (typeof b === 'number') now[k] = a + (b - a) * t; }
}
export const snapshot = () => { const o = {}; for (const k in now) o[k] = now[k].clone ? now[k].clone() : now[k]; return o; };

export const U = { uT: { value: 0 }, uSun: { value: now.dir }, uHor: { value: now.hor }, uZen: { value: now.zen }, uGlow: { value: now.glow }, uCloud: { value: now.cloud }, uStar: { value: 0 }, uDeep: { value: now.deep }, uSunC: { value: now.sun }, uFog: { value: now.fog }, uDens: { value: 0 }, uPow: { value: 1 }, uCA: { value: null }, uCB: { value: null }, uCM: { value: 0 }, uShore: { value: null }, uHoles: { value: 0 }, uHole: { value: Array.from({ length: 13 }, () => new THREE.Vector3(0, 0, 0)) }, uBoat: { value: Array.from({ length: 4 }, () => new THREE.Vector4(999, 999, 0, 1)) } };
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
uniform float uT,uStar,uPow;uniform vec3 uSun,uHor,uZen,uGlow,uCloud;
vec3 skyBase(vec3 d){float h=max(d.y,0.);float s=max(dot(d,uSun),0.);
 vec3 c=mix(uHor,uZen,1.-exp(-h*3.4));c+=uGlow*(pow(s,6.)*.22+pow(s,48.)*.35)*(1.-.5*h);return c;}`;

export function makeSky() {
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: NOISE + `varying vec3 vD;uniform sampler2D uCA,uCB;uniform float uCM;
    float hill(float a,float f,float s){vec2 q=vec2(cos(a),sin(a))*f;return fb(q+s)*.8+.2*abs(vn(q*3.+s)-.5);}
    void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float s=max(dot(d,uSun),0.);
     c+=uGlow*smoothstep(.99955,.9998,s)*mix(7.,2.4,uStar);
     if(d.y>.0){vec2 g=floor(d.xz/(d.y+.35)*150.),f=fract(d.xz/(d.y+.35)*150.)-.5;float r=h21(g);c+=uStar*step(.988,r)*smoothstep(.32,.0,length(f))*(.5+.5*sin(uT*2.+r*900.))*vec3(.9,.95,1.2)*smoothstep(.04,.3,d.y);}
     if(d.y>.02){vec2 p=d.xz/(d.y+.2);p=mat2(.8,.6,-.6,.8)*p+uT*.0012;float w=fb(p*vec2(.5,1.1)+3.),q=fb(p*vec2(1.1,5.)+w*2.4);float k=smoothstep(.5,.95,q)*smoothstep(.42,.7,w)*smoothstep(.05,.4,d.y);c=mix(c,mix(uHor,uCloud,.7)*1.04,k*.5);} // high cirrus
     if(d.y>.001){float az=atan(d.z,d.x)/6.2831853+uT*.00022;vec2 uv=vec2(az,sqrt(d.y));vec4 k=mix(texture2D(uCA,uv),texture2D(uCB,uv),uCM);
      vec3 shade=mix(uHor,uZen,.46)*.92;vec3 cc=shade*k.g+uCloud*k.r+uGlow*k.r*pow(s,5.)*.35;float hz=smoothstep(.0,.2,d.y);c=c*(1.-k.a*mix(.5,1.,hz))+mix(mix(uHor,cc/max(k.a,.001),.45)*k.a*.5,cc,hz);}
     float a=atan(d.z,d.x);float m1=.045+.12*hill(a,2.1,3.),m2=.012+.085*hill(a,3.7,9.);
     vec3 far=mix(uHor,uZen,.42)*.93,near=mix(uHor,mix(uZen,vec3(.2,.3,.26),.45),.55)*.82;
     c=mix(c,mix(far,uHor,smoothstep(m1,-.01,d.y)*.7),smoothstep(m1+.002,m1-.002,d.y));c=mix(c,mix(near,uHor,smoothstep(m2,-.02,d.y)*.75),smoothstep(m2+.002,m2-.002,d.y));
     c=mix(c,uHor,smoothstep(.0,-.03,d.y));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// Distance from every point of the estuary to the nearest stone or bank (red, 0-12 m)
// and how deep it lies in the slack behind a pier (green). Foam is drawn from this.
const MAP = { x: -160, z: -290, s: 320 };
function shoreMap(S) {
  const d = new Float32Array(S * S), wake = new Float32Array(S * S), px = MAP.s / S, piers = [];
  for (let k = 1; k < 10; k++) { if (k === 5) continue; const z = -k * 18, c = onBridge(z, 0), e = onBridge(z, 1), n = [e[0] - c[0], e[1] - c[1]]; piers.push({ c, n }); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = MAP.x + (i + 0.5) * px, z = MAP.z + (j + 0.5) * px; let m = terrain(x, z) > WATER ? 0 : 1e3, w = 0;
    if (m) for (const { c, n } of piers) { const a = x - c[0], b = z - c[1]; if (Math.abs(b) > 14 || Math.abs(a) > 40) continue; const u = a * n[0] + b * n[1], v = -a * n[1] + b * n[0], q = Math.hypot(Math.max(Math.abs(u) - 5.9, 0), Math.max(Math.abs(v) - 2.05, 0)), h = Math.hypot(Math.abs(u) - 8.1, v) - 2.95; m = Math.min(m, Math.max(0, Math.min(q, h))); const l = -u - 10.5; if (l > 0) w = Math.max(w, Math.exp(-l * 0.085) * Math.max(0, 1 - Math.abs(Math.abs(v) - 1.6 - l * 0.1) / (0.8 + l * 0.07))); }
    if (m) { const q = Math.hypot(x - ROUNDEL.x, z - ROUNDEL.z) - 13.9; m = Math.min(m, Math.max(0, q)); const l = -x - 13.5, v = z - ROUNDEL.z; if (l > 0) w = Math.max(w, Math.exp(-l * 0.06) * Math.max(0, 1 - Math.abs(Math.abs(v) - 7 - l * 0.1) / (1.6 + l * 0.08))); }
    d[j * S + i] = m; wake[j * S + i] = w;
  }
  const D1 = px, D2 = px * 1.414, at = (i, j) => (i < 0 || j < 0 || i >= S || j >= S ? 1e3 : d[j * S + i]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) d[j * S + i] = Math.min(d[j * S + i], at(i - 1, j) + D1, at(i, j - 1) + D1, at(i - 1, j - 1) + D2, at(i + 1, j - 1) + D2);
  for (let j = S - 1; j >= 0; j--) for (let i = S - 1; i >= 0; i--) d[j * S + i] = Math.min(d[j * S + i], at(i + 1, j) + D1, at(i, j + 1) + D1, at(i + 1, j + 1) + D2, at(i - 1, j + 1) + D2);
  const o = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { o[i * 4] = Math.min(255, (d[i] / 12) * 255); o[i * 4 + 1] = wake[i] * 255; o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, S, S); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function makeWater(mobile) {
  U.uShore.value = shoreMap(mobile ? 320 : 512);
  const geo = new THREE.PlaneGeometry(1500, 1500), shader = {
    name: 'Estuary',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vW;void main(){vR=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: (mobile ? '' : '#define MIRROR\n') + NOISE + `
    uniform sampler2D tDiffuse,uShore;uniform vec4 uBoat[4];uniform vec3 uDeep,uSunC,uFog;uniform float uDens;varying vec4 vR;varying vec3 vW;
    vec2 slope(vec2 p,float fade){float e=.14;vec2 g=vec2(0.);vec2 q=p*.42+uT*vec2(.22,.34);float a=vn(q);g+=vec2(vn(q+vec2(e,0.))-a,vn(q+vec2(0.,e))-a)*.9;
      q=p*.13-uT*vec2(.1,-.13);a=vn(q);g+=vec2(vn(q+vec2(e,0.))-a,vn(q+vec2(0.,e))-a)*.9;
      q=mat2(.8,.6,-.6,.8)*p*1.5+uT*vec2(-.5,.6);a=vn(q);g+=fade*vec2(vn(q+vec2(e,0.))-a,vn(q+vec2(0.,e))-a)*.6;return g;}
    uniform vec3 uHole[13];uniform float uHoles; /* circles held open in the sea: see lowtown.js */
    void main(){float hd=99.;if(uHoles>.5){for(int i=0;i<13;i++){vec3 h=uHole[i];if(h.z>0.)hd=min(hd,length(vW.xz-h.xy)-h.z);}hd+=.2*sin(vW.x*1.1+uT*1.3)*sin(vW.z*.9-uT*1.1)+.09*sin(vW.x*3.1-uT*2.1+vW.z*2.3);if(hd<0.)discard;}
     vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;float fade=exp(-dist*.016);vec2 g=slope(vW.xz,fade)*mix(.35,1.,exp(-dist*.006));
     vec3 n=normalize(vec3(-g.x*1.6,1.,-g.y*1.6)),r=reflect(-v,n);r.y=abs(r.y);
     float fr=.03+.97*pow(1.-max(dot(n,v),0.),5.);fr=clamp(fr*1.15+.05,0.,.94);
     vec3 sk=skyBase(r);
     #ifdef MIRROR
     vec2 uv=vR.xy/vR.w+g*vec2(.16,.3)*mix(1.,.35,smoothstep(0.,220.,dist));sk=texture2D(tDiffuse,uv).rgb;
     #endif
     vec3 deep=mix(uDeep,uDeep*1.7+vec3(.0,.02,.015),vn(vW.xz*.02+uT*.02))*(.35+.65*clamp(uPow,0.,1.));
     vec3 c=mix(deep,sk,fr);
     c+=uSunC*pow(max(dot(r,uSun),0.),220.)*2.6*uPow;
     { vec2 su=(vW.xz-vec2(-160.,-290.))/320.;float inn=step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.);vec4 sm=texture2D(uShore,su);float sd=mix(12.,sm.r*12.,inn);vec2 p=vW.xz;
       float n1=vn(p*.9+vec2(uT*.25,uT*.1)),n2=vn(p*2.7-vec2(uT*.4,-uT*.3)),n3=vn(p*7.+uT*.5);float lace=smoothstep(.34,.62,n2*.6+n3*.4);
       vec3 shal=mix(uDeep*1.7+vec3(.05,.075,.055),vec3(.36,.36,.24),exp(-sd*1.1)*.6)*(.3+.7*clamp(uPow,0.,1.));c=mix(c,shal,exp(-sd*.42)*.5*(1.-fr)*inn);
       float f=smoothstep(.75+n1*.55,.05,sd)*(.55+.45*lace);float ph=sd*2.1+uT*.9+n1*4.;f+=smoothstep(.55,1.,sin(ph))*smoothstep(4.2,.5,sd)*lace*.6;
       float wk=sm.g*inn;f+=wk*smoothstep(.42,.72,vn(vec2(p.x*.55+uT*1.15,p.y*1.5)+n1)*.65+n3*.35)*.85;
       for(int i=0;i<4;i++){vec2 q=p-uBoat[i].xy,dr=uBoat[i].zw;float al=-dot(q,dr),ac=abs(q.x*dr.y-q.y*dr.x);if(abs(al)<34.&&ac<16.){float hull=length(vec2(ac/1.75,al/4.7));f+=smoothstep(1.3,1.,hull)*step(.8,hull)*(.5+.5*lace)*.9;float b=al-1.;if(b>0.){float fd=exp(-b*.085);f+=fd*(smoothstep(.5,.0,abs(ac-1.2-b*.3)-.1-b*.02)*.75+smoothstep(1.3,.2,ac)*.45)*lace;}}}
       f+=smoothstep(.75+n1*.5,.0,hd)*(.2+.7*lace);f*=exp(-dist*.0075);c=mix(c,(mix(uHor,vec3(1.),.45)*.72+uSunC*.1*uPow)*(.2+.8*clamp(uPow,0.,1.)),clamp(f,0.,.92)); }
     float f=1.-exp(-uDens*uDens*dist*dist*1.2);c=mix(c,uFog,f);c=mix(c,uHor,smoothstep(330.,690.,dist));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` };
  let w;
  if (mobile) w = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...shader, uniforms: { ...U, textureMatrix: { value: new THREE.Matrix4() }, tDiffuse: { value: null } } }));
  else {
    w = new Reflector(geo, { textureWidth: 960, textureHeight: 540, multisample: 0, clipBias: 0.02, shader });
    Object.assign(w.material.uniforms, U); // share live values (Reflector clones its uniforms)
    const base = w.onBeforeRender; w.mirror = true; w.onBeforeRender = (...a) => { if (w.mirror) base.apply(w, a); };
  }
  w.rotation.x = -Math.PI / 2; w.position.set(0, WATER, -150); w.frustumCulled = false; return w;
}

/* ---------- clouds: raymarched once into a panorama, then just looked up ---------- */
function cloudNoise(S) { // R: soft billows, G: cauliflower detail. Tiles in 3D.
  const d = new Uint8Array(S * S * S * 2), H = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const worley = (n, s) => { const P = new Float32Array(n * n * n * 3); for (let i = 0; i < P.length; i++) P[i] = H(i, 7, 3, s); return (x, y, z) => { const a = x * n, b = y * n, c = z * n, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); let m = 9; for (let w = -1; w < 2; w++) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const q = (((k + w + n) % n) * n * n + ((j + v + n) % n) * n + ((i + u + n) % n)) * 3, e = i + u + P[q] - a, f = j + v + P[q + 1] - b, g = k + w + P[q + 2] - c, t = e * e + f * f + g * g; if (t < m) m = t; } return 1 - Math.min(Math.sqrt(m), 1); }; };
  const value = (n, s) => (x, y, z) => { const a = x * n, b = y * n, c = z * n, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c), q = (t) => t * t * (3 - 2 * t), u = q(a - i), v = q(b - j), w = q(c - k), l = (p, r, t) => p + (r - p) * t, h = (o, p, r) => H((i + o) % n, (j + p) % n, (k + r) % n, s); return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w); };
  const v1 = value(4, 1), v2 = value(8, 2), w1 = worley(4, 3), w2 = worley(8, 4), w3 = worley(14, 5);
  for (let k = 0, o = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S, y = j / S, z = k / S, b = w2(x, y, z); d[o++] = 255 * Math.min(1, (v1(x, y, z) * 0.6 + v2(x, y, z) * 0.22) * 0.55 + w1(x, y, z) * 0.62); d[o++] = 255 * (b * 0.6 + w3(x, y, z) * 0.4); }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function makeClouds(renderer, mobile) {
  const W = mobile ? 1024 : 2048, H = mobile ? 384 : 768, TX = 8, TY = 4, rt = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), maps = [rt(), rt()];
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uN: { value: cloudNoise(mobile ? 40 : 56) }, uL: { value: new THREE.Vector3() } },
    vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp sampler3D;uniform sampler3D uN;uniform vec3 uL;in vec2 v;out vec4 o;
    const float RR=900.,H0=1.25,H1=3.3;
    float shell(float y,float h){return -RR*y+sqrt(RR*RR*y*y+2.*RR*h+h*h);}
    float den(vec3 p,bool fine){float h=(length(vec3(p.x,p.y+RR,p.z))-RR-H0)/(H1-H0);if(h<0.||h>1.)return 0.;
      float cov=texture(uN,vec3(p.xz*.021,.37)).r*.62+texture(uN,vec3(p.zx*.047+.3,.71)).r*.38;cov=smoothstep(.36,.66,cov);
      float prof=smoothstep(0.,.09,h)*(1.-smoothstep(.12+.8*cov,.3+.8*cov,h));
      float b=texture(uN,vec3(p.x,p.y*1.2,p.z)*.19).r;float d=b*prof-(1.-cov*.56);d=b*prof*(.4+.6*cov)-.36;if(d<=0.)return 0.;
      if(fine){float e=texture(uN,p*.52+vec3(.1,.4,.2)).g*.6+texture(uN,p*1.37).g*.4;d-=(1.-e)*.27*(1.-smoothstep(0.,.4,d)*.55);}
      return max(d,0.)*12.;}
    void main(){float az=v.x*6.2831853,y=max(v.y*v.y,.0005),c=sqrt(1.-y*y);vec3 d=vec3(cos(az)*c,y,sin(az)*c);float t0=shell(y,H0),t1=min(shell(y,H1),t0+16.);const int N=${mobile ? 36 : 72};float st=(t1-t0)/float(N);
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float T=1.,L=0.,A=0.,mu=dot(d,uL);float ph=mix(.72,1.,.5+.5*mu)+.9*pow(max(mu,0.),14.);
      for(int i=0;i<N;i++){vec3 p=d*(t0+(float(i)+j)*st);float q=den(p,true);if(q>.001){float s=0.,l=.07;vec3 r=p;for(int k=0;k<6;k++){r+=uL*l;s+=den(r,k<3)*l;l*=1.55;}
        float lit=exp(-s*1.1)*.86+exp(-s*.22)*.34;float pw=1.-.55*exp(-q*2.2);float h=clamp((length(vec3(p.x,p.y+RR,p.z))-RR-H0)/(H1-H0),0.,1.);float a=1.-exp(-q*st*3.4);L+=T*a*lit*pw*ph;A+=T*a*(.5+.6*h);T*=1.-a;if(T<.01)break;}}
      o=vec4(L*1.3,A*.8,0.,1.-T);}` });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  let cur = 0, job = null, fade = 1; U.uCA.value = maps[0].texture; U.uCB.value = maps[1].texture;
  const tile = (m, i) => { const t = renderer.getRenderTarget(), a = renderer.autoClear; m.scissorTest = true; m.scissor.set(((i % TX) * W) / TX, (Math.floor(i / TX) * H) / TY, W / TX, H / TY); renderer.autoClear = false; renderer.setRenderTarget(m); renderer.render(scene, cam); renderer.setRenderTarget(t); renderer.autoClear = a; };
  return {
    now(dir) { mat.uniforms.uL.value.copy(dir); for (let i = 0; i < TX * TY; i++) tile(maps[cur], i); U.uCM.value = cur; fade = 1; job = null; },
    // relight for a new sun: a few tiles a frame, then cross-fade
    to(dir) { mat.uniforms.uL.value.copy(dir); job = { i: 0 }; },
    tick(dt) { if (job) { if (fade < 1) { U.uCM.value = cur; fade = 1; } for (let k = 0; k < 2 && job.i < TX * TY; k++) tile(maps[1 - cur], job.i++); if (job.i === TX * TY) { job = null; cur = 1 - cur; fade = 0; } } else if (fade < 1) { fade = Math.min(1, fade + dt / 1.6); U.uCM.value = cur ? fade : 1 - fade; } },
  };
}
