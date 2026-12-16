// Lighting pass: contact shading from the depth buffer, glow around bright
// things, and a colour grade per time of day. Desktop only by default.
import * as THREE from 'three';
import { now } from './sky.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: true });
export const GRADE = { dawn: { lo: [0.94, 0.98, 1.07], hi: [1.045, 1.005, 0.95], sat: 1.06, con: 1.04 }, noon: { lo: [0.95, 0.99, 1.06], hi: [1.02, 1.005, 0.975], sat: 1.07, con: 1.03 }, dusk: { lo: [0.97, 0.94, 1.1], hi: [1.06, 1, 0.92], sat: 1.06, con: 1.04 }, night: { lo: [0.92, 0.98, 1.12], hi: [1.07, 1.01, 0.9], sat: 1.05, con: 1.02 } };

export function makeLight(renderer, scene, camera) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, size = new THREE.Vector2();
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })), glow = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, half)), up = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, half));
  const D = { value: main.depthTexture }, NF = { value: new THREE.Vector2() }, PI2 = { value: new THREE.Matrix4() }, PM = { value: camera.projectionMatrix }, TX = { value: new THREE.Vector2() };
  const depthFn = 'uniform sampler2D tD;uniform vec2 nf;float lin(vec2 u){float z=texture2D(tD,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}\n';
  const aoM = pass(depthFn + `varying vec2 v;uniform mat4 iP,P;uniform vec2 tx;
    vec3 vp(vec2 u){u=(floor(u/tx+.01)+.5)*tx;/* exact depth texels, or flat ground shows bands */float d=lin(u);vec4 p=iP*vec4(u*2.-1.,1.,1.);vec3 r=p.xyz/p.w;return r*(d/-r.z);}
    void main(){vec3 p=vp(v);float d=-p.z;if(d>130.){gl_FragColor=vec4(1.);return;}
      vec3 r=vp(v+vec2(tx.x,0.))-p,l=p-vp(v-vec2(tx.x,0.)),t=vp(v+vec2(0.,tx.y))-p,b=p-vp(v-vec2(0.,tx.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,o=0.,w=0.;
      for(int s=0;s<2;s++){float R=s==0?.42:1.9,rs=min(R*P[1][1]*.5/d,.22);float a=0.;for(int i=0;i<7;i++){float f=(float(i)+.6)/7.,q=j+float(i)*2.39996+float(s);vec2 u=v+vec2(cos(q)*P[0][0]/P[1][1],sin(q))*rs*f;vec3 e=vp(u)-p;float m=length(e);a+=max(0.,dot(n,e)/(m+.001)-.12)*smoothstep(R*1.5,R*.2,m);}o+=a/7.*(s==0?1.15:1.35);w+=1.;}
      float k=clamp(1.-o*1.25,0.,1.);gl_FragColor=vec4(mix(k,1.,smoothstep(60.,130.,d)));}`, { tD: D, nf: NF, iP: PI2, P: PM, tx: TX });
  const blurM = pass(depthFn + 'varying vec2 v;uniform sampler2D tA;uniform vec2 dir;void main(){float d=lin(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+dir*float(i);float e=exp(-abs(lin(u)-d)/(.05+d*.012))*(1.-abs(float(i))*.2);s+=texture2D(tA,u).r*e;w+=e;}gl_FragColor=vec4(s/w);}', { tD: D, nf: NF, tA: { value: null }, dir: { value: new THREE.Vector2() } });
  const brightM = pass('varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec3 c=min(texture2D(t,v+px*vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.)).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b)),k=1./(1.+l);c*=smoothstep(th,th*1.9,l);s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1 } });
  const downM = pass('varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 s=texture2D(t,v).rgb*4.;s+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(s/8.,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() } });
  const upM = pass('varying vec2 v;uniform sampler2D t,u;uniform vec2 px;void main(){vec3 s=vec3(0.);s+=texture2D(t,v+vec2(-px.x*2.,0.)).rgb+texture2D(t,v+vec2(px.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,px.y*2.)).rgb+texture2D(t,v+vec2(0.,-px.y*2.)).rgb;s+=2.*(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb);gl_FragColor=vec4(texture2D(u,v).rgb+s/12.*.85,1.);}', { t: { value: null }, u: { value: null }, px: { value: new THREE.Vector2() } });
  // sunbeams: bright sky smeared away from the sun, so anything in front of it casts a shaft
  const ray = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half)), SUN = { value: new THREE.Vector3(0.5, 0.5, 0) }, maskM = pass('varying vec2 v;uniform sampler2D t,tD;uniform vec3 sun;uniform float as;void main(){float z=texture2D(tD,v).r;vec3 c=min(texture2D(t,v).rgb,vec3(3.));float d=length((v-sun.xy)*vec2(as,1.));gl_FragColor=vec4(c*step(.99995,z)*smoothstep(.75,.0,d),1.);}', { t: { value: null }, tD: D, sun: SUN, as: { value: 1 } }), rayM = pass('varying vec2 v;uniform sampler2D t;uniform vec3 sun;uniform float k;void main(){vec2 d=(sun.xy-v)*k/14.,u=v+d*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);float w=1.,q=0.;for(int i=0;i<14;i++){s+=texture2D(t,u).rgb*w;q+=w;w*=.94;u+=d;}gl_FragColor=vec4(s/q,1.);}', { t: { value: null }, sun: SUN, k: { value: 0.5 } }), sp = new THREE.Vector3(), cf = new THREE.Vector3();
  const G = { lo: { value: new THREE.Vector3(1, 1, 1) }, hi: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, con: { value: 1 } };
  const outM = pass(`varying vec2 v;uniform sampler2D t,tA,tB,tR;uniform float ao,gl,sat,con,as,ry;uniform vec3 lo,hi;
    void main(){vec3 c=texture2D(t,v).rgb;float a=texture2D(tA,v).r;float L=dot(c,vec3(.3,.6,.1));a=mix(a,1.,smoothstep(.9,2.2,L)*.8);c*=mix(vec3(1.),mix(vec3(.3,.25,.28),vec3(1.),a),ao);c+=texture2D(tB,v).rgb*gl;{ vec3 r=texture2D(tR,v).rgb*ry;c+=r*(1.-.55*clamp(dot(c,vec3(.3,.6,.1)),0.,1.)); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      c=gl_FragColor.rgb;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c*=mix(lo,hi,smoothstep(.12,.8,l));c=clamp(mix(vec3(.46),c,con),0.,1.);c=mix(c,c*.97+.018,1.-smoothstep(0.,.25,l));
      vec2 q=(v-.5)*vec2(as,1.);c*=1.-.24*smoothstep(.42,1.15,length(q));gl_FragColor=vec4(c,1.);
      gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`, { t: { value: main.texture }, tA: { value: ao[0].texture }, tB: { value: up[0].texture }, tR: { value: ray[1].texture }, ry: { value: 0 }, ao: { value: 0.85 }, gl: { value: 0.16 }, as: { value: 1 }, ...G });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const run = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };
  const fit = () => { renderer.getDrawingBufferSize(size); if (main.width === size.x && main.height === size.y) return; main.setSize(size.x, size.y); main.depthTexture.dispose(); D.value = main.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType); main.dispose(); /* a resized target keeps its old depth image otherwise */ const h = size.clone().multiplyScalar(0.5).ceil(); ao.forEach((r) => r.setSize(h.x, h.y)); let w = h.x, q = h.y; ray.forEach((r) => r.setSize(Math.max(2, w >> 1), Math.max(2, q >> 1))); glow.forEach((r, i) => { r.setSize(w, q); if (up[i]) up[i].setSize(w, q); w = Math.max(2, w >> 1); q = Math.max(2, q >> 1); }); };
  return {
    grade(a, b, t) { for (const k of ['lo', 'hi']) G[k].value.set(...a[k].map((x, i) => x + (b[k][i] - x) * t)); for (const k of ['sat', 'con']) G[k].value = a[k] + (b[k] - a[k]) * t; },
    beams: 0.17, options: outM.uniforms, parts: { aoM, blurM, main },
    render() {
      fit(); NF.value.set(camera.near, camera.far); PI2.value.copy(camera.projectionMatrixInverse); TX.value.set(1 / main.width, 1 / main.height);
      renderer.setRenderTarget(main); renderer.render(scene, camera); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      run(aoM, ao[0]); blurM.uniforms.tA.value = ao[0].texture; blurM.uniforms.dir.value.set(1 / ao[0].width, 0); run(blurM, ao[1]); blurM.uniforms.tA.value = ao[1].texture; blurM.uniforms.dir.value.set(0, 1 / ao[0].height); run(blurM, ao[0]);
      brightM.uniforms.t.value = main.texture; brightM.uniforms.px.value.set(1 / main.width, 1 / main.height); brightM.uniforms.th.value = 1.35 - now.lamp * 0.65; run(brightM, glow[0]);
      for (let i = 1; i < 5; i++) { downM.uniforms.t.value = glow[i - 1].texture; downM.uniforms.px.value.set(1 / glow[i - 1].width, 1 / glow[i - 1].height); run(downM, glow[i]); }
      for (let i = 3; i >= 0; i--) { const s = i === 3 ? glow[4] : up[i + 1]; upM.uniforms.t.value = s.texture; upM.uniforms.u.value = glow[i].texture; upM.uniforms.px.value.set(0.5 / s.width, 0.5 / s.height); run(upM, up[i]); }
      { camera.getWorldDirection(cf); const f = cf.dot(now.dir); let a = Math.min(1, Math.max(0, (f - 0.25) / 0.5)) * this.beams; if (a > 0.01) { sp.copy(camera.position).addScaledVector(now.dir, 500).project(camera); const off = Math.max(Math.abs(sp.x), Math.abs(sp.y)); a *= Math.min(1, Math.max(0, (1.9 - off) / 0.8)); SUN.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5, 0); } if (a > 0.01) { maskM.uniforms.t.value = main.texture; maskM.uniforms.as.value = camera.aspect; run(maskM, ray[0]); rayM.uniforms.t.value = ray[0].texture; rayM.uniforms.k.value = 0.9; run(rayM, ray[1]); rayM.uniforms.t.value = ray[1].texture; rayM.uniforms.k.value = 0.35; run(rayM, ray[0]); outM.uniforms.tR.value = ray[0].texture; } outM.uniforms.ry.value = a > 0.01 ? a : 0; }
      outM.uniforms.as.value = camera.aspect; outM.uniforms.gl.value = 0.1 + now.lamp * 0.1; run(outM, null); renderer.shadowMap.autoUpdate = auto;
    },
  };
}
