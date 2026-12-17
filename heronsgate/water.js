// The sea. One flat sheet, so it can mirror the town; everything else is in how it
// is shaded: ripples from a wave map at four sizes, wind patches that roughen it,
// a bottom you can see in the shallows, light playing on that bottom, and foam.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WATER, ROUNDEL, terrain, onBridge } from './world.js';
import { U, NOISE } from './sky.js';

// Distance from every point of the estuary to the nearest stone or bank (red, 0-12 m)
// and how deep it lies in the slack behind a pier (green); foam is drawn from these.
// Blue is the depth to the bottom (0-8 m), which shelves up to the banks and to the
// rubble heaped round every pier.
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
  const hard = d.slice(), D1 = px, D2 = px * 1.414, at = (i, j) => (i < 0 || j < 0 || i >= S || j >= S ? 1e3 : d[j * S + i]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) d[j * S + i] = Math.min(d[j * S + i], at(i - 1, j) + D1, at(i, j - 1) + D1, at(i - 1, j - 1) + D2, at(i + 1, j - 1) + D2);
  for (let j = S - 1; j >= 0; j--) for (let i = S - 1; i >= 0; i--) d[j * S + i] = Math.min(d[j * S + i], at(i + 1, j) + D1, at(i, j + 1) + D1, at(i + 1, j + 1) + D2, at(i - 1, j + 1) + D2);
  const o = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { o[i * 4] = Math.min(255, (d[i] / 12) * 255); o[i * 4 + 1] = wake[i] * 255; o[i * 4 + 3] = 255;
    const x = MAP.x + ((i % S) + 0.5) * px, z = MAP.z + ((i / S | 0) + 0.5) * px, stone = hard[i] < 900 && hard[i] > 0 && hard[i] <= d[i] + 0.05; o[i * 4 + 2] = Math.min(255, (Math.max(0, Math.min(WATER - terrain(x, z), (stone ? 0.7 : 0.04) + d[i] * (stone ? 0.5 : 0.36))) / 8) * 255); }
  const t = new THREE.DataTexture(o, S, S); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// A tile of wind-driven water. Red and green are its slopes, blue its height, alpha
// a froth of bubbles. Many waves that each fit the tile a whole number of times, with
// peaked crests and broad troughs, so it repeats without a seam.
function waveMap(S) {
  let q = 20261217; const rnd = () => ((q = Math.imul(q ^ (q >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const W = []; for (let i = 0; i < 64; i++) { const k = 2 + 30 * ((i + rnd()) / 64) ** 1.7, a = (rnd() + rnd() + rnd() - 1.5) * 1.15, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k), l = Math.hypot(x, y); if (l > 1) W.push({ x, y, p: rnd() * 6.283, a: l ** -1.5 }); }
  const N = S * S, h = new Float32Array(N), gx = new Float32Array(N), gy = new Float32Array(N), w = (2 * Math.PI) / S;
  for (const { x, y, p, a } of W) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const t = (((x * i + y * j) % S) * w) + p, e = Math.exp(1.35 * (Math.sin(t) - 1)) * a, o = j * S + i, d = e * Math.cos(t); h[o] += e; gx[o] += d * x; gy[o] += d * y; }
  let s = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) { s += gx[i] * gx[i] + gy[i] * gy[i]; lo = Math.min(lo, h[i]); hi = Math.max(hi, h[i]); } s = Math.sqrt(s / N / 2) * 3.2; // slopes are stored in units of 3.2 times their spread
  const froth = new Float32Array(N).fill(1), cells = (n, amp, seed) => { q = seed; const P = new Float32Array(n * n * 2); for (let i = 0; i < P.length; i++) P[i] = rnd(); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = (i / S) * n, v = (j / S) * n, a = Math.floor(u), b = Math.floor(v); let m = 9, m2 = 9; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = (((b + y + n) % n) * n + ((a + x + n) % n)) * 2, e = (a + x + P[k] - u) ** 2 + (b + y + P[k + 1] - v) ** 2; if (e < m) { m2 = m; m = e; } else if (e < m2) m2 = e; } froth[j * S + i] -= amp * Math.min(1, (Math.sqrt(m2) - Math.sqrt(m)) * 1.9); } }; // thin walls between bubbles
  cells(7, 0.46, 11); cells(17, 0.3, 12); cells(38, 0.2, 13);
  const o = new Uint8Array(N * 4), c = (v) => Math.max(0, Math.min(255, Math.round(v))); for (let i = 0; i < N; i++) { o[i * 4] = c(127.5 + (gx[i] / s) * 127.5); o[i * 4 + 1] = c(127.5 + (gy[i] / s) * 127.5); o[i * 4 + 2] = c(((h[i] - lo) / (hi - lo)) * 255); o[i * 4 + 3] = c(froth[i] * 255); }
  const t = new THREE.DataTexture(o, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// Shared by anything wet: slope of the surface at p (metres), and dancing light.
export const RIPPLES = `uniform sampler2D uWave;
vec3 wv(vec2 p){vec4 t=texture2D(uWave,p);return vec3((t.rg-.5)*2.,t.b);}
float caustic(vec2 p){float a=texture2D(uWave,p*.21+uT*vec2(.021,.013)).b,b=texture2D(uWave,mat2(.6,.8,-.8,.6)*p*.27-uT*vec2(.017,-.022)).b;return pow(1.-clamp(abs(a+b-.86)*2.3,0.,1.),5.);}
`;

export function makeWater(mobile, scans) {
  U.uShore.value = shoreMap(mobile ? 320 : 512); U.uWave.value = waveMap(256); U.uBed.value = scans?.pebbles?.map || null;
  const geo = new THREE.PlaneGeometry(1500, 1500), shader = {
    name: 'Estuary',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vW;void main(){vR=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: (mobile ? '' : '#define MIRROR\n') + (U.uBed.value ? '#define BED\n' : '') + NOISE + RIPPLES + `
    uniform sampler2D tDiffuse,uShore,uBed,uCA,uCB;uniform float uCM,uDens,uHoles;uniform vec4 uBoat[4];uniform vec3 uDeep,uSunC,uFog,uHole[13];varying vec4 vR;varying vec3 vW;
    vec4 shore(vec2 p){vec2 u=(p-vec2(-160.,-290.))/320.;vec4 s=texture2D(uShore,u);float k=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);return vec4(mix(12.,s.r*12.,k),s.g*k,mix(8.,s.b*8.,k),k);}
    vec3 sky(vec3 d,float m){vec3 c=skyBase(d);float y=max(d.y,.002);vec2 uv=vec2(atan(d.z,d.x)/6.2831853+uT*.00022,sqrt(y));vec4 k=mix(textureLod(uCA,uv,0.),textureLod(uCB,uv,0.),uCM);k*=m;return c*(1.-k.a*.9)+(mix(uHor,uZen,.46)*.92*k.g+uCloud*k.r)*.9;}
    void main(){
     float hd=99.; /* circles held open in the sea: see lowtown.js */
     if(uHoles>.5){for(int i=0;i<13;i++){vec3 h=uHole[i];if(h.z>0.)hd=min(hd,length(vW.xz-h.xy)-h.z);}hd+=.2*sin(vW.x*1.1+uT*1.3)*sin(vW.z*.9-uT*1.1)+.09*sin(vW.x*3.1-uT*2.1+vW.z*2.3);if(hd<0.)discard;}
     vec2 p=vW.xz;vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;vec4 sh=shore(p);float sd=sh.x,day=clamp(dot(uHor,vec3(.4))*1.25-.12,.08,1.); /* how light it is, by the horizon */

     /* surface: long swell down to fingertip ripples, each drifting its own way; gusts wander over it */
     float gust=smoothstep(.28,.72,vn(p*.014+uT*vec2(.03,.016))*.65+vn(p*.047-uT*vec2(.05,.02))*.35),lee=mix(.55,1.,smoothstep(.3,7.,sd));
     vec3 a=wv(p/31.+uT*vec2(.021,.012)),b=wv(mat2(.8,.6,-.6,.8)*p/11.3-uT*vec2(.034,-.02)),c3=wv(mat2(.34,-.94,.94,.34)*p/4.1+uT*vec2(.05,.041));
     vec2 sb=b.xy*mat2(.8,.6,-.6,.8),sc=c3.xy*mat2(.34,-.94,.94,.34),g=a.xy*.055+sb*(.045+.05*gust)+sc*(.018+.085*gust);
     float near=smoothstep(30.,3.,dist);if(near>0.){vec3 e=wv(mat2(-.5,.87,-.87,-.5)*p/1.37-uT*vec2(.09,.06));g+=near*(e.xy*mat2(-.5,.87,-.87,-.5))*(.02+.06*gust);}
     g*=lee;float far=1.-exp(-dist*.012),rough=(.035+.07*gust)*lee*mix(.55,1.,far); /* what the eye can no longer resolve becomes blur */
     vec3 n=normalize(vec3(-g.x*1.5,1.,-g.y*1.5));
     float nv=max(dot(n,v),.02),fr=.02+.98*pow(1.-nv,5.*exp(-2.2*rough))/(1.+14.*pow(rough,1.5));fr=clamp(fr*1.1+.015,0.,.96);
     vec3 r=reflect(-v,n);r.y=abs(r.y)+rough*.35*far;r=normalize(r);

     /* what it mirrors: ripples smear it up and down far more than sideways */
     vec3 sk;
     #ifdef MIRROR
     { vec2 fw=normalize(v.xz+1e-4),rt=vec2(-fw.y,fw.x),uv=vR.xy/vR.w;vec2 o=vec2(dot(g,rt)*.16,dot(g,fw)*.5)*mix(1.,.42,smoothstep(0.,200.,dist));uv+=o;float s=rough*mix(.16,.42,far),l=clamp(log2(1.+rough*70.*mix(.3,1.,far)),0.,3.5);
       sk=textureLod(tDiffuse,uv,l).rgb*.34+textureLod(tDiffuse,uv+vec2(0.,s*.33),l).rgb*.24+textureLod(tDiffuse,uv-vec2(0.,s*.33),l).rgb*.24+textureLod(tDiffuse,uv+vec2(0.,s*.8),l+.6).rgb*.18; }
     #else
     { float k=mix(1.1,.18,smoothstep(8.,90.,dist));vec3 q=reflect(-v,normalize(vec3(-g.x*k,1.,-g.y*k)));q.y=abs(q.y)+rough*.5;sk=sky(normalize(q),.75-.35*far); } /* no mirror on phones: the sky alone, and calmer with distance, or it glitters */
     #endif

     /* what lies under it: bend the view down to the bottom, and let the water take its colour with depth */
     vec3 lit=uSunC*uPow*.27+mix(uHor,uZen,.45)*(.12+.5*day),deep=mix(uDeep,vec3(dot(uDeep,vec3(.3,.5,.2))),.38),murk=mix(deep,deep*1.45,vn(p*.02+uT*.015))*(.26+.4*day); /* harbour water: green-grey, not tropical */
     vec3 body=murk;
     #ifdef BED
     if(sh.z<5.5&&dist<150.){vec3 q=refract(-v,n,.75);float d0=sh.z,t=d0/max(-q.y,.3);vec2 bp=p+q.xz*t;d0=mix(d0,shore(bp).z,.5)-.55*smoothstep(.5,.85,vn(bp*.33))*smoothstep(.2,1.2,sh.z);d0=max(d0,0.);t=d0/max(-q.y,.3);bp=p+q.xz*t;
       vec3 bed=texture2D(uBed,bp/2.4).rgb;bed=mix(bed,texture2D(uBed,bp.yx/7.1+.3).rgb*1.1,.4);float big=vn(bp*.6+7.);bed*=.55+.75*big;bed=mix(bed,bed*vec3(.5,.6,.36),smoothstep(.45,.8,vn(bp*.9))*smoothstep(.1,.9,d0)); /* weed */
       bed*=lit*(1.+caustic(bp)*1.9*day*smoothstep(.05,.5,d0)*exp(-d0*.5));
       vec3 ab=exp(-(t+d0*.6)*vec3(.5,.33,.38));body=mix(murk,bed,ab*smoothstep(150.,90.,dist)); }
     #endif
     float crest=clamp((a.z+b.z+c3.z)*.42-.28,0.,1.);body+=uDeep*vec3(.7,1.15,1.)*crest*crest*(.08+.7*pow(max(dot(-v,uSun),0.),3.))*day*.6; /* light through the backs of the waves */

     vec3 c=mix(body,sk,fr);
     { vec3 gn=normalize(vec3(-g.x*2.1,1.,-g.y*2.1));float e=mix(900.,90.,clamp(far+gust*.4,0.,1.)),k=pow(max(dot(reflect(-v,gn),uSun),0.),e);c+=uSunC*k*mix(7.,1.8,far)*uPow*smoothstep(.0,.03,fr)*${mobile ? '.6*(1.-.75*far)' : '.6'}; }

     /* foam: bubbles, eaten away from their middles as it thins */
     float n1=vn(p*.9+vec2(uT*.25,uT*.1)),fz=texture2D(uWave,p*.29+uT*vec2(.012,.007)+g*.35).a*.6+texture2D(uWave,p.yx*.83-uT*vec2(.02,.011)).a*.4;
     float f=smoothstep(.5+n1*.9,.0,sd)*(.5+.28*n1);f+=smoothstep(.45,1.,sin(sd*2.1+uT*.9+n1*4.))*smoothstep(4.4,.4,sd)*.46;
     f+=sh.y*(.35+.6*vn(vec2(p.x*.55+uT*1.15,p.y*1.5)+n1));
     for(int i=0;i<4;i++){vec2 q=p-uBoat[i].xy,dr=uBoat[i].zw;float al=-dot(q,dr),ac=abs(q.x*dr.y-q.y*dr.x);if(abs(al)<34.&&ac<16.){float hull=length(vec2(ac/1.75,al/4.7));f+=smoothstep(1.3,1.,hull)*step(.8,hull)*.9;float b1=al-1.;if(b1>0.){float fd=exp(-b1*.085);f+=fd*(smoothstep(.5,.0,abs(ac-1.2-b1*.3)-.1-b1*.02)*.8+smoothstep(1.3,.2,ac)*.5);}}}
     f+=smoothstep(.75+n1*.5,.0,hd)*.95;f=clamp(f,0.,1.);
     float th=1.-f;f=smoothstep(th,th+.34,fz+f*.12)*smoothstep(0.,.12,f);f*=exp(-dist*.0065);
     c=mix(c,(mix(uHor,vec3(1.),.5*day)*(.22+.38*day)+uSunC*uPow*.12)*(.72+.28*fz),f*.9);

     float lo=.3*(1.-exp(-max(dist-14.,0.)*.011)),k=1.-exp(-uDens*uDens*dist*dist*1.2);k=1.-(1.-k)*(1.-lo);c=mix(c,uFog,k);c=mix(c,uHor,smoothstep(330.,690.,dist));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` };
  let w;
  if (mobile) w = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...shader, uniforms: { ...U, textureMatrix: { value: new THREE.Matrix4() }, tDiffuse: { value: null } } }));
  else {
    w = new Reflector(geo, { textureWidth: 1024, textureHeight: 576, multisample: 0, clipBias: 0.02, shader });
    Object.assign(w.material.uniforms, U); // share live values (Reflector clones its uniforms)
    { const t = w.getRenderTarget().texture; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } // smaller copies, for blur
    const base = w.onBeforeRender; w.mirror = true; w.onBeforeRender = (...a) => { if (w.mirror) base.apply(w, a); };
  }
  w.rotation.x = -Math.PI / 2; w.position.set(0, WATER, -150); w.frustumCulled = false; return w;
}
