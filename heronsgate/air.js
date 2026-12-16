// The air itself. Imported before any material is made, because it rewrites
// three's fog: haze that takes the sun's colour when you look toward it, and
// lies thicker over the water. Lit materials already carry the sun's direction
// and colour, so this costs no uniforms and works on phones too.
// Also motes(): dust and seed that drift round the camera and catch the light.
import * as THREE from 'three';
import { U } from './sky.js';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  vec3 airC = fogColor;
  #if defined( STANDARD ) && NUM_DIR_LIGHTS > 0
    vec3 airV = normalize( - vViewPosition );
    float airMu = max( dot( airV, directionalLights[ 0 ].direction ), 0.0 ), airY = cameraPosition.y + dot( viewMatrix[ 1 ].xyz, - vViewPosition );
    float airLow = exp( - max( airY + 9.0, 0.0 ) * 0.1 ) * step( - 10.5, airY ) * step( - 10.5, cameraPosition.y );
    fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - airLow * 0.42 * ( 1.0 - exp( - max( vFogDepth - 14.0, 0.0 ) * 0.011 ) ) );
    airC += directionalLights[ 0 ].color * ( 0.03 * airMu * airMu + 0.11 * pow( airMu, 9.0 ) ) * fogColor;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, airC, fogFactor );
#endif`;

export function motes(scene, uH, mobile) {
  const n = mobile ? 90 : 260, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([Math.random() * 26, Math.random() * 13, Math.random() * 26], i * 3); a.set([Math.random(), Math.random()], i * 2); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uH, uSun: U.uSun, uSunC: U.uSunC, uPow: U.uPow, uA: { value: 1 } },
    vertexShader: 'attribute vec2 aS;uniform float uT,uH;uniform vec3 uSun;varying float vA;varying vec2 vS;void main(){vec3 box=vec3(26.,13.,26.),o=cameraPosition-box*.5,w=position+vec3(uT*(.35+.4*aS.x)+.6*sin(uT*.5+aS.y*40.),.5*sin(uT*.37+aS.x*50.)+uT*.05*(aS.y-.4),.5*cos(uT*.43+aS.x*31.));w=o+mod(w-o,box);vec4 q=viewMatrix*vec4(w,1.);float d=-q.z;vec3 v=normalize(w-cameraPosition);vA=smoothstep(.7,2.4,d)*smoothstep(13.,7.,d)*(.12+.88*pow(max(dot(v,uSun),0.),3.))*(.45+.55*sin(uT*(1.+aS.x*2.)+aS.y*60.));vS=aS;gl_PointSize=(aS.x>.9?.055:.026)*uH/max(d,.2);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform vec3 uSunC;uniform float uPow,uA;varying float vA;varying vec2 vS;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uSunC*smoothstep(1.,.15,d)*max(vA,0.)*(.25+.75*uPow)*uA*.85,1.);\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; o.userData.noScan = true; scene.add(o); return { o, set: (v) => { m.uniforms.uA.value = v; o.visible = v > 0.01; } };
}
