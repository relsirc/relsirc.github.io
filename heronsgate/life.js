// Moving street life: pigeons, cats, chimney smoke, washing, fountain streams.
import * as THREE from 'three';
import { U } from './sky.js';
import { RIPPLES } from './water.js';
import { SQUARE, groundY, settle, wind, rng, clamp, mix } from './world.js';
const { sin, cos, PI, hypot, exp, abs, max, min, atan2 } = Math;
const near = (a, b) => ((a - b + 9 * PI) % (2 * PI)) - PI; // shortest turn

/* ---------- coats and feathers, painted per vertex ---------- */
const C = (h) => new THREE.Color(h);
const COATS = {
  ginger: (x, y, z, n, part) => { const s = sin(z * 190 + sin(y * 60) * 1.5) > 0.25 && y > (part === 'catHead' ? 0.03 : 0.05); return (part === 'catHead' ? z > 0.035 && y < 0.032 : z > 0.06 && y < 0.15 && abs(x) < 0.04) ? C(0xf3e6d2) : s ? C(0xb4642a) : C(0xd98d46); },
  black: (x, y, z, n, part) => ((part === 'catHead' ? z > 0.038 && y < 0.026 : z > 0.055 && y < 0.17 && abs(x) < 0.028) || (y < 0.02 && part !== 'catHead' && part !== 'catTail') ? C(0xe9e4da) : C(0x2b2826)),
  grey: (x, y, z) => (sin(z * 170 + sin(y * 70) * 1.8 + x * 30) > 0.45 ? C(0x57534e) : C(0x928c82)),
  cream: (x, y, z, n, part) => (part === 'catHead' ? (y > 0.07 || (abs(x) < 0.025 && z > 0.045 && y < 0.035) ? C(0x6e5544) : C(0xe8dac2)) : part === 'catTail' ? C(0x6e5544) : y < 0.03 ? C(0x7d6350) : C(0xe8dac2)),
};
function paint(raw, part, coat) {
  const g = new THREE.BufferGeometry(), p = raw.attributes.position, n = raw.attributes.normal, cav = raw.userData.cav, c = new Float32Array(p.count * 3); g.setAttribute('position', p); g.setAttribute('normal', n); g.setIndex(raw.index);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let k;
    if (part === 'pigeon') { k = C(0x8b929c); if (y > 0.112 && y < 0.146) k = C(n.getX(i) > 0.1 || n.getX(i) < -0.6 ? 0x4f7a62 : 0x6f5878); else if (y >= 0.146) k = z > 0.087 ? C(0x4a4440) : C(0x5f6874); else if (y < 0.05 && abs(x) < 0.03 && z > -0.05) k = C(0xc46a58); else if (z < -0.125) k = C(0x3c4148); else if (abs(x) > 0.03 && (abs(z + 0.045) < 0.008 || abs(z + 0.072) < 0.007)) k = C(0x34383e); else if (abs(x) > 0.03) k = C(0xa3aab2); if (abs(hypot(y - 0.161, z - 0.074)) < 0.0052) k = C(0xe08a3a); }
    else { k = COATS[coat](x, y, z, n, part); if (part === 'catHead') { const e = hypot((abs(x) - 0.0185) * 1.1, (y - 0.04) * 1.25); if (z > 0.03 && e < 0.0092) k = abs(abs(x) - 0.0185) < 0.0024 ? C(0x0c0b0a) : C(0xb9c24e); if (z > 0.0595 && abs(x) < 0.0055 && y > 0.02 && y < 0.029) k = C(0xb8706a); if (y > 0.058 && n.getZ(i) > 0.55) k = C(0xc99a8c); } }
    k.multiplyScalar(1 - 0.45 * cav[i]).toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

/* ---------- washing on the line ---------- */
function washing(pegs) {
  const shape = (draw) => { const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#fff'; draw(g); g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, 0, 128, 0); for (let i = 0; i <= 8; i++) l.addColorStop(i / 8, i % 2 ? 'rgba(90,80,90,.2)' : 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 160); g.strokeStyle = 'rgba(120,90,70,.45)'; g.lineWidth = 2; g.strokeRect(5, 4, 118, 152); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const cut = [shape((g) => g.fillRect(4, 3, 120, 152)), shape((g) => poly(g, [[38, 4], [54, 12], [74, 12], [90, 4], [126, 40], [106, 60], [94, 48], [94, 154], [34, 154], [34, 48], [22, 60], [2, 40]])), shape((g) => poly(g, [[30, 4], [98, 4], [106, 156], [72, 156], [64, 50], [56, 156], [22, 156]]))];
  const size = [[1.15, 1.35], [1.0, 1.15], [0.8, 1.2]], tones = [0xf4eee0, 0xe6d4b8, 0xb9553f, 0x5f8a8c, 0xe9e3d8, 0xd9a24a, 0x7d7096, 0xf1ece2], r = rng(44), g = new THREE.Group(), M = new THREE.Matrix4();
  cut.forEach((t, k) => {
    const mine = pegs.filter((_, i) => (i * 7 + 3) % 3 === k), geo = new THREE.PlaneGeometry(1, 1, 7, 8).translate(0, -0.5, 0), m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: 2, roughness: 1 });
    m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float q=instanceMatrix[3].x*1.7+instanceMatrix[3].z*.9,h=-position.y,gu=.55+.45*sin(uT*.5+instanceMatrix[3].x*.2);
      transformed.z+=h*(.1+gu*.34+.16*sin(uT*2.3+q-h*2.6+position.x*2.4)*gu);transformed.x+=h*.05*sin(uT*1.6+q);transformed.y+=h*h*gu*.1;`); };
    const I = new THREE.InstancedMesh(geo, m, mine.length), S = new THREE.Vector3(), Q = new THREE.Quaternion(), V = new THREE.Vector3();
    mine.forEach((p, i) => { const s = 0.85 + r() * 0.3; M.compose(V.set(...p.p), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), S.set(size[k][0] * s, size[k][1] * s, 1)); I.setMatrixAt(i, M); I.setColorAt(i, C(tones[(r() * 8) | 0])); }); I.castShadow = true; I.frustumCulled = false; g.add(I);
  });
  return g;
}

/* ---------- chimney smoke: positions live entirely in the vertex shader ---------- */
function smoke(tops, per) {
  const n = tops.length * per, p = new Float32Array(n * 3), a = new Float32Array(n * 2), r = rng(5); tops.forEach((t, i) => { for (let j = 0; j < per; j++) { const k = i * per + j; p.set(t, k * 3); a[k * 2] = j / per + r() * 0.04; a[k * 2 + 1] = i + r(); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH: { value: 1 } }, vertexShader: 'attribute vec2 aS;uniform float uT,uH;varying float vA,vR;void main(){float t=fract(uT*.055+aS.x),s=aS.y*6.3;vec3 q=position;q.y+=t*6.5+.1;float d=t*t;q.x+=d*4.2+sin(t*7.+s+uT*.2)*t*.55;q.z+=d*1.3+cos(t*6.+s)*t*.5;vec4 p=modelViewMatrix*vec4(q,1.);vA=smoothstep(0.,.06,t)*pow(1.-t,1.25)*smoothstep(240.,120.,-p.z)*smoothstep(1.5,6.,-p.z);vR=s+t*2.;gl_PointSize=min((.6+t*3.1)*uH/-p.z,380.);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 uHor,uZen,uSunC;uniform float uPow;varying float vA,vR;void main(){vec2 c=gl_PointCoord-.5;float a=atan(c.y,c.x),d=length(c)*2.*(1.+.14*sin(a*3.+vR)+.09*sin(a*5.-vR*1.7));float k=pow(max(1.-d,0.),1.35);vec3 col=dot(uHor,vec3(.3,.6,.1))*vec3(.235,.225,.22)+uSunC*uPow*.07*(.5-c.y)+vec3(.02);gl_FragColor=vec4(col,k*vA*.8);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}

/* ---------- fountain: twelve falling ribbons and a rippling pool ---------- */
function fountain() {
  const g = new THREE.Group(), P = [], A = [], I = [], S = 18; // start radius, arc and fall match the basin
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI, o = P.length / 3; for (let i = 0; i <= S; i++) { const t = (i / S) * 1.16, r = 2.45 + t * 2.1, y = 2.1 + t * 1.6 - t * t * 2.35, w = 0.05 + t * 0.085; for (const s of [-1, 1]) { P.push(sin(a) * r + cos(a) * w * s, y, SQUARE.z + cos(a) * r - sin(a) * w * s); A.push(i / S, s, k); } if (i < S) { const b = o + i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aU', new THREE.Float32BufferAttribute(A, 3)); geo.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U }, vertexShader: 'attribute vec3 aU;varying vec3 u;void main(){u=aU;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 u;uniform float uT,uPow;uniform vec3 uHor,uZen,uSunC;float h(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(p),h(p+vec2(1.,0.)),f.x),mix(h(p+vec2(0.,1.)),h(p+vec2(1.,1.)),f.x),f.y);}void main(){float v=u.x*7.-uT*(3.1+u.x*1.4);float k=n(vec2(u.y*2.+u.z*9.,v))*.6+n(vec2(u.y*5.+u.z*4.,v*2.3))*.4;float e=1.-u.y*u.y;float a=e*mix(.75,smoothstep(.3,.75,k)*1.05,smoothstep(.1,.9,u.x));vec3 c=mix(uZen,uHor,.55)*.75+uSunC*uPow*.22*k+vec3(.1)*k;gl_FragColor=vec4(c,a*.7);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const jets = new THREE.Mesh(geo, m), pool = new THREE.Mesh(new THREE.RingGeometry(1.2, 5.1, 64, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `varying vec3 w;uniform float uT,uPow;uniform vec3 uHor,uZen,uSunC,uSun,uDeep;\n` + RIPPLES + (U.uBed.value ? '#define BED\nuniform sampler2D uBed;\n' : '') + `
    void main(){vec2 p=w.xz-vec2(0.,${SQUARE.z}.);vec2 g=vec2(0.);float f=0.;for(int i=0;i<12;i++){float a=float(i)*.5235988;vec2 d=p-vec2(sin(a),cos(a))*4.72;float l=length(d);g+=d/(l+.02)*cos(l*15.-uT*9.+float(i)*1.7)*exp(-l*2.1)*.3;f+=smoothstep(.34,.03,l)*(.65+.35*sin(uT*13.+float(i)*2.));}
     g+=wv(p/2.3+uT*vec2(.06,.04)).xy*.07+wv(p.yx/.9-uT*vec2(.09,.05)).xy*.045;vec3 v=normalize(cameraPosition-w),n=normalize(vec3(-g.x,1.,-g.y)),r=reflect(-v,n);float nv=max(dot(n,v),0.),fr=.03+.9*pow(1.-nv,5.);
     vec3 lit=uSunC*uPow*.26+mix(uHor,uZen,.4)*.55,body=mix(vec3(.10,.24,.22),uDeep,.4)*lit;
     #ifdef BED
     {vec3 q=refract(-v,n,.75);vec2 b=p+q.xz*(.55/max(-q.y,.3));vec3 s=texture2D(uBed,b/2.4).rgb*1.15;s*=mix(1.,.45,smoothstep(1.9,1.1,length(b))+smoothstep(4.6,5.2,length(b)));body=mix(body,s*lit*(1.+caustic(b*2.2+9.)*1.7*uPow*.5)*vec3(.72,.95,.9),.78);}
     #endif
     vec3 c=mix(body,mix(uHor,uZen,1.-exp(-max(r.y,0.)*2.5)),fr);c+=uSunC*pow(max(dot(r,uSun),0.),420.)*3.*uPow;
     float b=texture2D(uWave,p*.7+g*.4+uT*.03).a;f=clamp(f,0.,1.);f=smoothstep(1.-f,1.3-f,b+f*.15)*step(.01,f);c=mix(c,(mix(uHor,vec3(1.),.4)*.6+uSunC*.1*uPow)*(.3+.7*clamp(dot(uHor,vec3(.45)),0.,1.)),f*.85);gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }` })); pool.position.set(0, 0.92, SQUARE.z); g.add(pool, jets); return g;
}

/* ---------- everything together ---------- */
export function makeLife(scene, geo, { chimneys, pegs, mobile, sound, eye }) {
  const r = rng(2031), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  scene.add(washing(pegs)); const water = fountain(); scene.add(water);
  const tops = chimneys.filter((p) => hypot(p[0], p[2] + 228) < 60).filter((_, i) => i % 3 === 0).slice(0, mobile ? 6 : 16).concat(chimneys.filter((p) => p[2] < -262).filter((_, i) => i % 7 === 0).slice(0, mobile ? 6 : 26)), puff = smoke(tops, mobile ? 9 : 14); scene.add(puff);

  /* pigeons: peck and stroll, burst into the air when you get close, land elsewhere */
  const PN = mobile ? 14 : 34, body = new THREE.InstancedMesh(paint(geo.pigeon, 'pigeon'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), PN); body.castShadow = !mobile; body.frustumCulled = false; scene.add(body);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.055, 0, 0, -0.07, 0.15, 0.004, 0.05, 0.15, 0.004, -0.085, 0.3, 0, -0.01, 0.27, 0, -0.1], 3)); wg.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]); wg.computeVertexNormals(); const wings = new THREE.InstancedMesh(wg, new THREE.MeshStandardMaterial({ color: 0x9aa1ab, side: 2, roughness: 0.8 }), PN * 2); wings.frustumCulled = false; scene.add(wings);
  const spots = [[-10.5, 10], [11, -9.5], [3, 17.5], [-16.5, -6]], land = (b) => { if (b.rim) { const a = r() * 6.3; return [sin(a) * 5.6, 1.2, SQUARE.z + cos(a) * 5.6]; } const s = spots[b.flock], p = { x: s[0] + (r() - 0.5) * 5.5, z: SQUARE.z + s[1] + (r() - 0.5) * 5.5 }; settle(p, 0.2); return [p.x, 0, p.z]; };
  const birds = Array.from({ length: PN }, (_, i) => { const b = { flock: i % 3, rim: i % 7 === 3, st: 'g', t: r() * 4, h: r() * 6.3, peck: 0, goal: 0, ph: r() * 6 }; b.p = land(b); return b; }); let flutter = 0;
  const fly = (b, from) => { b.st = 'f'; b.t = -r() * 0.28; b.a = b.p.slice(); if (!b.rim && from) b.flock = (b.flock + 1 + ((r() * 2) | 0)) % 4; b.b = land(b); b.up = 4.5 + r() * 4; b.T = 3 + r() * 1.5; const dx = b.b[0] - b.a[0], dz = b.b[2] - b.a[2]; b.side = [-dz * 0.35, dx * 0.35]; };

  /* cats */
  const part = (p, coat) => { const m = new THREE.Mesh(paint(geo[p], p, coat), fur); m.castShadow = true; m.receiveShadow = true; return m; };
  const still = (kind, coat, x, y, z, ry, s = 1.12) => { const g = new THREE.Group(), b = part(kind, coat), h = part('catHead', coat); h.position.set(...(kind === 'catSit' ? [0, 0.215, 0.05] : [0, 0.108, 0.108])); g.add(b, h); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g); return { g, b, h, ry, kind, ph: r() * 9, yaw: 0, pit: 0 }; };
  const cats = eye.map(([k, c, x, y, z, a]) => still(k, c, x, y, z, a));
  const tom = (() => { const g = new THREE.Group(), walk = new THREE.Group(), b = part('catBody', 'ginger'), h = part('catHead', 'ginger'), t = part('catTail', 'ginger'), legs = [[-0.028, 0.16, 0.08], [0.028, 0.16, 0.08], [-0.03, 0.16, -0.11], [0.03, 0.16, -0.11]].map((p) => { const l = part('catLeg', 'ginger'); l.position.set(...p); walk.add(l); return l; }); h.position.set(0, 0.21, 0.145); t.position.set(0, 0.19, -0.155); walk.add(b, h, t); const sit = part('catSit', 'ginger'), sh = part('catHead', 'ginger'); sh.position.set(0, 0.215, 0.05); const sg = new THREE.Group(); sg.add(sit, sh); g.add(walk, sg); g.scale.setScalar(1.15); g.position.set(-2.9, 0, -205); scene.add(g); return { g, walk, sg, h, sh, t, b, legs, v: 0, ph: 0, met: false, yaw: 0.4, idle: 9 }; })();

  return {
    uH: puff.material.uniforms.uH, scare(x, z, r) { let n = 0; for (const b of birds) if (b.st === 'g' && hypot(b.p[0] - x, b.p[2] - z) < r) { fly(b, true); n++; } if (n > 1) sound.flutter?.(min(n, 12)); }, birds, tom, cats,
    update(dt, T, P, playing, speed) {
      const town = P.z < -150; water.visible = P.z < -140; body.visible = wings.visible = town; puff.visible = P.z < -60;
      if (town) { let scared = 0;
        birds.forEach((b, i) => { const p = b.p, d = playing ? hypot(p[0] - P.x, p[2] - P.z) : 99; let flap = 0, pit = 0, roll = 0; b.t += dt;
          if (b.st === 'g') {
            if (d < 2.3 + speed * 0.28 || (d < 4 && speed > 6)) { fly(b, true); scared++; }
            else { if (b.t > b.goal) { b.t = 0; b.goal = 0.6 + r() * 2.2; b.mode = r(); if (b.mode < 0.45) b.h += (r() - 0.5) * 2.4; }
              if (b.mode < 0.45 && !b.rim) { const q = { x: p[0] + sin(b.h) * dt * 0.28, z: p[2] + cos(b.h) * dt * 0.28 }, ox = q.x, oz = q.z; settle(q, 0.15); if (hypot(q.x - ox, q.z - oz) > 1e-3) b.h += 2; p[0] = q.x; p[2] = q.z; pit = 0.1 * sin(T * 15 + b.ph); } else if (b.mode < 0.85) pit = 0.5 + 0.42 * sin(T * 9 + b.ph) * (sin(T * 2.1 + b.ph) > 0 ? 1 : 0.1); if (r() < dt * 0.004) fly(b, false); }
          } else if (b.t > 0) { const t = min(b.t / b.T, 1), e = t * t * (3 - 2 * t), w = sin(PI * t), ox = p[0], oy = p[1], oz = p[2]; p[0] = mix(b.a[0], b.b[0], e) + b.side[0] * w; p[1] = mix(b.a[1], b.b[1], e) + b.up * sin(PI * min(1, t ** 0.72)); p[2] = mix(b.a[2], b.b[2], e) + b.side[1] * w; b.h += near(atan2(p[0] - ox, p[2] - oz), b.h) * (1 - exp(-dt * 9)); pit = -clamp((p[1] - oy) / (dt || 1) * 0.1, -0.5, 0.8); flap = t > 0.97 ? 0.6 : 1; if (t >= 1) { b.st = 'g'; b.t = 0; b.goal = 1; b.mode = 1; p[1] = b.b[1]; } }
          E.set(pit, b.h, roll, 'YXZ'); Q.setFromEuler(E); const s = 1.2; M.compose(V.set(...p), Q, S.setScalar(s)); body.setMatrixAt(i, M);
          for (const k of [0, 1]) { const f = sin(T * 34 + b.ph) * 0.95 + 0.25; E.set(pit, b.h, 0, 'YXZ'); Q.setFromEuler(E); const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (k ? -1 : 1) * f); V.set(0, 0.11 * s, 0).applyQuaternion(Q); V.x += p[0]; V.y += p[1]; V.z += p[2]; M.compose(V, Q.multiply(q2), S.set((k ? -1 : 1) * s * flap || 1e-5, s * (flap || 1e-5), s * (flap || 1e-5))); wings.setMatrixAt(i * 2 + k, M); } });
        body.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true; if (scared > 1 && T - flutter > 0.5) { flutter = T; sound.flutter?.(min(scared, 12)); } }
      for (const c of cats) { const dx = P.x - c.g.position.x, dz = P.z - c.g.position.z, d = hypot(dx, dz); if (d > 45) continue; const to = near(atan2(dx, dz), c.ry), see = d < 7 && abs(to) < 1.7 && playing; c.yaw = mix(c.yaw, see ? clamp(to, -1.15, 1.15) : 0.5 * sin(T * 0.23 + c.ph), 1 - exp(-dt * 3)); c.pit = mix(c.pit, see ? -clamp((1.5 + P.y - c.g.position.y) / max(d, 1.2) * 0.5, -0.2, 0.55) : c.kind === 'catLoaf' ? 0.22 : 0, 1 - exp(-dt * 3)); c.h.rotation.set(c.pit, c.yaw, 0.06 * sin(T * 0.4 + c.ph), 'YXZ'); c.b.scale.set(1 + 0.012 * sin(T * 1.9 + c.ph), 1 + 0.01 * sin(T * 1.9 + c.ph), 1); }
      { // the ginger one takes a liking to you
        const c = tom, g = c.g.position, dx = P.x - g.x, dz = P.z - g.z, d = hypot(dx, dz); if (playing && d < 3.2) c.met = true; if (d > 26) c.met = false; const go = c.met && playing && (c.v > 0.05 ? d > 1.35 : d > 2.3), want = go ? clamp((d - 1.1) * 1.8, 0.5, 9.5) : 0; c.v = mix(c.v, want, 1 - exp(-dt * 4)); const aim = atan2(dx, dz);
        if (c.v > 0.05) { c.yaw += near(aim, c.yaw) * (1 - exp(-dt * 5)); const q = { x: g.x + sin(c.yaw) * c.v * dt, z: g.z + cos(c.yaw) * c.v * dt }; settle(q, 0.16); g.x = q.x; g.z = q.z; c.idle = 0; } else c.idle += dt; g.y = groundY(g.x, g.z); c.g.rotation.y = c.yaw; c.ph += dt * (3.5 + c.v * 5.2) * (c.v > 0.05 ? 1 : 0); const a = min(c.v * 0.55, 0.85), sitting = c.idle > 1.1; c.walk.visible = !sitting; c.sg.visible = sitting;
        const run = clamp((c.v - 2.2) / 1.5); c.legs.forEach((l, i) => (l.rotation.x = sin(c.ph + mix([0, PI, PI * 1.25, PI * 0.25][i], [0, 0.5, PI, PI + 0.5][i], run)) * a)); c.walk.position.y = abs(sin(c.ph)) * 0.012 * a; c.b.rotation.x = sin(c.ph * 2) * 0.05 * run; c.t.rotation.set(-0.2 + run * -0.5 + 0.1 * sin(T * 1.7), 0, 0.22 * sin(T * 2.1)); const to = clamp(near(aim, c.yaw), -1.1, 1.1) * (d < 9 ? 1 : 0); c.h.rotation.set(-0.1 - clamp(0.6 / max(d, 1), 0, 0.35), to * 0.6, 0, 'YXZ'); c.sh.rotation.set(-clamp(0.8 / max(d, 1), 0, 0.4), mix(c.sh.rotation.y, to, 1 - exp(-dt * 4)), 0.08 * sin(T * 0.5), 'YXZ');
      }
    },
  };
}
