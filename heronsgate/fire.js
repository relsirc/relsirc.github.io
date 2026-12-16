// Skerry's breath: a stream of flame that meets the city. It flattens on walls,
// spreads over paving, steams on water and bends round people. One pool of
// particles for flame and sparks, one for smoke and steam, one for scorch marks.
import * as THREE from 'three';
import { groundY, clearance, clamp, mix, WATER } from './world.js';
const { sin, cos, PI, max, min, hypot, exp, random } = Math;
const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float v1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  float f1(vec2 p){return v1(p)*.55+v1(p*2.1+3.1)*.3+v1(p*4.3+7.7)*.15;}\n`;
const VERT = 'attribute vec4 aP;uniform float uH;varying vec4 vP;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vP=aP;gl_PointSize=aP.y>0.?min(aP.y*uH/max(-p.z,.1),900.):0.;gl_Position=projectionMatrix*p;}';

export function pool(scene, n, uH, blending, frag, order) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), a = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aP', new THREE.BufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); // aP: age, size, seed, kind
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { uH, uDay: { value: 1 }, uGain: { value: 1 } }, vertexShader: VERT, fragmentShader: NOISE + frag }), o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = order; scene.add(o);
  return { o, m, pos, a, n, next: 0, live: 0, q: Array.from({ length: n }, () => ({ t: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, s1: 0, seed: 0, kind: 0, hit: false })), flush() { g.attributes.position.needsUpdate = g.attributes.aP.needsUpdate = true; o.visible = this.live > 0; } };
}

export function makeFire(scene, { mobile, field, uH }) {
  const flame = pool(scene, mobile ? 130 : 320, uH, THREE.AdditiveBlending, `varying vec4 vP;uniform float uGain;void main(){
    vec2 c=gl_PointCoord-.5;float t=vP.x,an=vP.z*6.28+t*(vP.z>.5?1.6:-1.6);c=mat2(cos(an),sin(an),-sin(an),cos(an))*c;float d=length(c)*2.;vec3 col;float k;
    if(vP.w>.5){k=pow(max(1.-d,0.),1.6)*(1.-t);col=mix(vec3(3.2,.7,.08),vec3(4.,2.4,.8),(1.-t)*(1.-d));}
    else{float n=f1(c*3.4+vP.z*37.+vec2(0.,t*1.8));k=smoothstep(t*.72+.12,t*.72+.5,n+.52*(1.-d)-.12)*smoothstep(1.,.62,d);float heat=clamp((1.-t*1.12)*(.35+.9*k)*(1.1-.5*d),0.,1.);
      col=mix(vec3(.3,.018,.003),vec3(1.1,.17,.012),smoothstep(.05,.45,heat));col=mix(col,vec3(1.7,.55,.06),smoothstep(.42,.8,heat));col=mix(col,vec3(2.1,1.2,.4),smoothstep(.84,1.,heat));k*=.5*(1.-t*t);}
    gl_FragColor=vec4(col*k*uGain,1.);\n#include <colorspace_fragment>\n}`, 4);
  const smoke = pool(scene, mobile ? 40 : 110, uH, THREE.NormalBlending, `varying vec4 vP;uniform float uDay;void main(){
    vec2 c=gl_PointCoord-.5;float t=vP.x,an=vP.z*6.28+t;c=mat2(cos(an),sin(an),-sin(an),cos(an))*c;float d=length(c)*2.,n=f1(c*3.+vP.z*19.+t*.5),k=smoothstep(.2,.75,n+.45*(1.-d)-.1)*smoothstep(1.,.35,d)*smoothstep(0.,.12,t)*(1.-t);
    vec3 col=vP.w>.5?vec3(.82,.86,.88)*(.12+.88*uDay):mix(vec3(.2,.065,.02),vec3(.05,.045,.045)*(.35+.65*uDay),smoothstep(0.,.22,t));gl_FragColor=vec4(col,k*(vP.w>.5?.5:.42));\n#include <colorspace_fragment>\n}`, 3);

  /* scorch marks: soot with a glowing rim that cools and then weathers away */
  const SN = mobile ? 16 : 40, sg = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), sa = new THREE.InstancedBufferAttribute(new Float32Array(SN * 2), 2); sg.setAttribute('aS', sa);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec2 aS;varying vec2 vU,vS;varying float vI;void main(){vU=uv-.5;vS=aS;vI=float(gl_InstanceID);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + 'varying vec2 vU,vS;varying float vI;void main(){float d=length(vU)*2.,n=f1(vU*7.+vI*5.3),e=smoothstep(1.,.35,d+.5*(n-.5)),cr=1.-smoothstep(.02,.09,abs(f1(vU*9.+vI)-.5));vec3 hot=vec3(2.6,.5,.04)*vS.x*(cr*.9+.35*smoothstep(.55,.8,n))*e;float a=e*.72*vS.y;gl_FragColor=vec4(mix(vec3(.018,.014,.012),hot,clamp(dot(hot,vec3(.4)),0.,1.)),max(a,clamp(hot.r*.5,0.,1.)*vS.y));\n#include <colorspace_fragment>\n}' });
  const marks = new THREE.InstancedMesh(sg, sm, SN); marks.frustumCulled = false; marks.visible = false; marks.renderOrder = 1; scene.add(marks);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3(), S = new THREE.Vector3(), A = new THREE.Vector3(), burn = Array.from({ length: SN }, () => ({ x: 0, z: 0, t: 99, heat: 0, r: 0 })); let bi = 0;
  const scorch = (x, y, z) => { let b = burn.find((q) => q.t < 24 && hypot(q.x - x, q.z - z) < q.r * 0.55); if (b) { b.t = min(b.t, 1.5); b.heat = min(1, b.heat + 0.12); if (b.r < 1.7) { b.r += 0.02; b.set = false; } } else { b = burn[bi]; bi = (bi + 1) % SN; Object.assign(b, { x, y, z, t: 0, heat: 0.45, r: 0.7 + random() * 0.4, a: random() * 6, set: false }); } };

  // the top of whatever stands here, except under the gate's arch, where the way through is open
  const top = (x, z) => (Math.abs(x) < 4.4 && z < -181 && z > -199 ? 0 : field.raw(x, z));
  const spawn = (p) => { const q = p.q[p.next]; p.next = (p.next + 1) % p.n; q.t = 0; q.hit = q.lick = false; return q; };
  const puff = (x, y, z, steam, s = 1) => { const q = spawn(smoke); Object.assign(q, { x, y, z, vx: (random() - 0.5) * 1.6, vy: (steam ? 2.2 : 1.6) + random() * 1.4, vz: (random() - 0.5) * 1.6, life: (steam ? 1.5 : 2.1) + random() * 1.2, s: 0.7 * s, s1: (steam ? 3.6 : 3.2) * s, seed: random(), kind: steam ? 1 : 0 }); };
  let owe = 0, breath = 1, lit = 0, puffs = 0; const glow = new THREE.Vector3();

  return {
    glow, flame, smoke, marks, burn, puff, hide: [flame.o, smoke.o, marks], get power() { return lit; }, get breath() { return breath; },
    // on: asked to breathe. mouth, dir, vel: where from and how fast. people: [{x, y, z}] to go round. lamp: 0 by day, 1 by night
    update(dt, on, mouth, dir, vel, people, lamp) {
      const want = on && breath > 0 ? 1 : 0; breath = want ? breath - dt / 5 : min(1, breath + dt / 2.2); if (want && breath <= 0.001) breath = -0.35; // spent: a moment to draw breath
      lit = mix(lit, want, 1 - exp(-dt * (want ? 9 : 6))); if (lit < 0.004) lit = 0; smoke.m.uniforms.uDay.value = 1 - 0.85 * lamp; flame.m.uniforms.uGain.value = 0.42 + 0.5 * lamp; /* added light burns out to white against a sunlit wall */ const events = { water: false, wall: false };
      if (want && mouth) { owe += dt * (mobile ? 120 : 300); while (owe > 1) { owe--; const spark = random() < 0.1, q = spawn(flame), sp = (spark ? 24 : 33) + random() * 7, k = spark ? 0.16 : 0.055, lead = (random() - 1) * dt; /* this frame's step comes next */ Object.assign(q, { vx: dir.x * sp + (random() - 0.5) * sp * k * 2 + vel.x, vy: dir.y * sp + (random() - 0.5) * sp * k * 2 + vel.y, vz: dir.z * sp + (random() - 0.5) * sp * k * 2 + vel.z, life: spark ? 0.9 + random() * 0.9 : 0.74 + random() * 0.42, s: spark ? 0.09 : 0.42, s1: spark ? 0.05 : (mobile ? 3.1 : 2.5) + random() * 0.9, seed: random(), kind: spark ? 1 : 0 }); q.x = mouth.x + q.vx * lead; q.y = mouth.y + q.vy * lead; q.z = mouth.z + q.vz * lead; } } else owe = 0;
      const step = (p, fn) => { p.live = 0; for (let i = 0; i < p.n; i++) { const q = p.q[i]; if (q.t < 1) { q.t += dt / q.life; if (q.t < 1) { p.live++; fn(q); } } const k = i * 4; if (q.t >= 1) { p.a[k + 1] = 0; continue; } const e = q.kind && p === flame ? q.t : 1 - (1 - q.t) ** 2; p.pos[i * 3] = q.x; p.pos[i * 3 + 1] = q.y; p.pos[i * 3 + 2] = q.z; p.a[k] = q.t; p.a[k + 1] = mix(q.s, q.s1, e); p.a[k + 2] = q.seed; p.a[k + 3] = q.kind; } p.flush(); };
      let gx = 0, gy = 0, gz = 0, gn = 0;
      step(flame, (q) => {
        const drag = exp(-dt * (q.kind ? 0.9 : q.hit ? 3.2 : 1.7)); q.vx *= drag; q.vz *= drag; q.vy = q.vy * drag + (q.kind ? -6 : 1.2 + 5 * q.t) * dt;
        for (const f of people) { const dx = q.x - f.x, dz = q.z - f.z, d = hypot(dx, dz), r = 1.5 + 0.35 * q.t; if (d < r && q.y < f.y + 2.8) { const w = ((r - d) / (d || 0.1)) * 1.05; q.x += dx * w; q.z += dz * w; q.vx += dx * w * 5; q.vz += dz * w * 5; q.vy += 3 * dt; } } // nobody in this city gets burned
        const ox = q.x, oy = q.y, oz = q.z, was = top(ox, oz); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const h = top(q.x, q.z), g = groundY(q.x, q.z);
        if (h > was + 1.2 && q.y < h && oy >= was - 0.3) { // a wall, or the side of a roof: lose the push, climb and spread along it
          events.wall = true; q.x = ox; q.z = oz; const s = hypot(q.vx, q.vz), a = random() * 2 * PI; q.vx = -q.vx * 0.12 + cos(a) * s * 0.22; q.vz = -q.vz * 0.12 + sin(a) * s * 0.22; q.vy = q.vy * 0.4 + s * (0.1 + random() * 0.3); q.hit = true;
        } else { const floor2 = oy >= h - 0.6 || h - g < 1.2 ? h : g; // under an awning or a tree the paving still counts
          if (q.y < floor2 + 0.12) { q.y = floor2 + 0.12; if (floor2 <= WATER + 0.05) { if (!q.hit && random() < 0.4) puff(q.x, WATER + 0.2, q.z, true); events.water = true; q.t = max(q.t, 0.72); } else if (!q.hit && !q.kind && floor2 - g < 0.4 && clearance(q.x, q.z) < -0.2) scorch(q.x, g, q.z); if (!q.hit) { const s = hypot(q.vx, q.vz) * 0.5 + Math.abs(q.vy) * 0.28, a = Math.atan2(q.vz, q.vx) + (random() - 0.5) * 2.6; q.vx = cos(a) * s; q.vz = sin(a) * s; } q.vy = max(0.3, q.vy * -0.08); q.hit = true; } }
        if (!q.kind && !q.lick && q.t < 0.55) { gx += q.x; gy += q.y; gz += q.z; gn++; }
        if (!q.kind && q.t > 0.78 && random() < dt * (mobile ? 2 : 3.4)) puff(q.x, q.y + 0.3, q.z, false);
      });
      if (gn) { A.set(gx / gn, gy / gn + 0.5, gz / gn); glow.distanceTo(A) > 12 ? glow.copy(A) : glow.lerp(A, 1 - exp(-dt * 12)); }
      if (!want && mouth && breath < 0.35) { puffs += dt * 5; while (puffs > 1) { puffs--; puff(mouth.x, mouth.y + 0.12, mouth.z, false, 0.32); } } // a wisp from the jaws once she is spent
      step(smoke, (q) => { const d = exp(-dt * 1.1); q.vx = q.vx * d + 0.5 * dt; q.vz *= d; q.vy = q.vy * exp(-dt * 0.5); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; });
      let any = false; burn.forEach((b, i) => { if (b.t > 26) { if (b.gone) return; b.gone = true; M.makeScale(0, 0, 0); marks.setMatrixAt(i, M); marks.instanceMatrix.needsUpdate = true; return; } any = true; b.gone = false; b.t += dt; b.heat *= exp(-dt * 0.42); if (!b.set) { b.set = true; const e = 0.5; nv.set(groundY(b.x - e, b.z) - groundY(b.x + e, b.z), 2 * e, groundY(b.x, b.z - e) - groundY(b.x, b.z + e)).normalize(); Q.setFromUnitVectors(U, nv); M.compose(A.set(b.x, b.y + 0.06, b.z), Q, S.set(b.r * 2.6, 1, b.r * 2.6)); marks.setMatrixAt(i, M); marks.instanceMatrix.needsUpdate = true; } sa.setXY(i, b.heat, clamp(b.t * 5) * clamp((26 - b.t) / 9)); }); sa.needsUpdate = true; marks.visible = any;
      return events;
    },
    // is this spot inside live flame?
    // a tongue of flame on something that has caught; it lights nothing else
    lick(x, y, z, s = 1) { const q = spawn(flame); Object.assign(q, { x: x + (random() - 0.5) * 0.5 * s, y, z: z + (random() - 0.5) * 0.5 * s, vx: (random() - 0.5) * 0.6, vy: 1.6 + random() * 1.5, vz: (random() - 0.5) * 0.6, life: 0.35 + random() * 0.35, s: 0.75 * s, s1: 0.25 * s, seed: random(), kind: 0, hit: true, lick: true }); },
    touches(p, r) { if (!flame.live) return false; for (const q of flame.q) if (q.t < 0.8 && !q.kind && !q.lick && hypot(q.x - p.x, q.y - p.y, q.z - p.z) < r + 0.6 * q.t) return true; return false; },
  };
}
