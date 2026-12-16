// The knight's metal. Real metal has no colour of its own, only what it mirrors,
// so the surroundings are captured into a small live cube map around the walker
// and every plate looks it up by its own polish. Method after MengTo/Skills
// "3d-metal-material" (true conductor colours, varied roughness, soft edges).
import * as THREE from 'three';
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
// dyes 0-9 match people.js; 10 steel, 11 gold, 12 enamel, 13 mail, 14 plume
export const HERO = [0xdba583, 0x2a1a12, 0x2c5049, 0x6e3a1c, 0xb9ab90, 0x15171b, 0x2b1b13, 0x7d6234, 0x8a7046, 0x4b6b58].map((c) => new THREE.Color(c)).concat([lin(0.235, 0.24, 0.255), lin(0.46, 0.3, 0.125), lin(0.004, 0.05, 0.042), lin(0.17, 0.17, 0.18), lin(0.2, 0.185, 0.17)]);

export function makeMirror(renderer, scene, mobile) {
  const S = mobile ? 64 : 128, make = () => new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), rt = [make(), make()], cam = new THREE.CubeCamera(0.5, 900, rt[0]); cam.layers.enable(1);
  cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem(); scene.add(cam);
  const uCube = { value: rt[0].texture }, uMip = { value: Math.log2(S) }; let face = 0, back = 1, last = new THREE.Vector3(1e6, 0, 0), dirty = 2;
  const shootFace = (hide, i) => {
    const t = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, seen = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); renderer.shadowMap.autoUpdate = false;
    rt[back].texture.generateMipmaps = i === 5; renderer.setRenderTarget(rt[back], i); renderer.render(scene, cam.children[i]); renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = auto; hide.forEach((o, k) => (o.visible = seen[k]));
  };
  return {
    uCube, uMip, refresh() { dirty = 2; },
    // one face per frame on desktop; phones only re-shoot after real movement or a light change
    update(p, hide, calm) {
      if (face === 0) { if (mobile && dirty <= 0 && last.distanceTo(p) < 9) return; last.copy(p); cam.position.set(p.x, p.y + 1.25, p.z); cam.updateMatrixWorld(true); dirty--; }
      if (!mobile && (this.n = (this.n || 0) + 1) % (calm ? 8 : 4)) return;
      shootFace(hide, face); if (++face === 6) { face = 0; uCube.value = rt[back].texture; back = 1 - back; }
    },
    now(p, hide) { last.copy(p); cam.position.set(p.x, p.y + 1.25, p.z); cam.updateMatrixWorld(true); for (let i = 0; i < 6; i++) shootFace(hide, i); uCube.value = rt[back].texture; back = 1 - back; face = 0; },
  };
}

// Patches layered on the cloth shader from people.js for dyes 10 and up.
export const metal = {
  pars: `uniform samplerCube uCube;uniform float uMip;float gRough,gMetal;vec3 gBump;
    float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`,
  // old campaign steel: blackened plate, dents, rust in the seams, bare metal only where it rubs
  colour: `gRough=-1.;gMetal=0.;gBump=vec3(0.);
    { float fw=length(fwidth(vR)),cav=smoothstep(.12,.8,vD.z),big=n3(vR*6.5)*.65+n3(vR*15.+7.)*.35,mid=n3(vR*34.)*.6+n3(vR*71.)*.4,fin=n3(vR*210.)*(1.-smoothstep(.2,.9,fw*210.))+.5*smoothstep(.2,.9,fw*210.);
      float mud=smoothstep(.62,.05,vR.y+.34*(big-.5))*smoothstep(.3,.62,mid+.12);
      if(gDye>9.5&&gDye<13.5){
        vec3 q=vR*vec3(240.,19.,240.);float g1=1.-smoothstep(.12,.6,fw*240.),scr=smoothstep(.76,.93,n3(q+n3(vR*7.)*4.))*g1;vec3 q2=vR.yxz*vec3(190.,24.,150.);scr=max(scr,smoothstep(.8,.95,n3(q2+2.))*g1*.8);
        float gouge=smoothstep(.86,.93,n3(vR*vec3(58.,9.,58.)+n3(vR*4.)*6.))*step(gDye,10.5);
        float wear=smoothstep(.4,.74,vE+.55*(mid-.5)+.2*(fin-.5))*(1.-cav)*smoothstep(.3,.55,mid+.1);
        float rust=smoothstep(.485,.63,big*.6+mid*.32+cav*.3)*(1.-wear);float soot=clamp(cav*1.15+.35*smoothstep(.62,.3,big),0.,1.);
        vec3 e=vec3(.013,0.,0.);float d0=n3(vR*23.),dx=n3(vR*23.+vec3(.3,0,0))-d0,dy=n3(vR*23.+vec3(0,.3,0))-d0,dz=n3(vR*23.+vec3(0,0,.3))-d0;gBump=-vec3(dx,dy,dz)*.85-(vec3(n3(vR*88.+vec3(.4,0,0)),n3(vR*88.+vec3(0,.4,0)),n3(vR*88.+vec3(0,0,.4)))-n3(vR*88.))*.2*(1.-smoothstep(.2,.8,fw*88.));
        gMetal=1.;vec3 c;
        if(gDye<10.5){c=uPal[10]*(.55+.75*big);c=mix(c,vec3(.6,.59,.57),wear*.82);c=mix(c,vec3(.62,.6,.57),scr*.6);c*=1.-.7*gouge;gRough=.38+.26*mid-.14*wear-.06*scr+.2*gouge;}
        else if(gDye<11.5){c=uPal[11]*(.45+.7*mid);c=mix(c,vec3(.78,.52,.22),wear*.6);c=mix(c,vec3(.05,.065,.045),smoothstep(.45,.8,big)*.5);gRough=.4+.2*mid-.14*wear;rust*=.25;}
        else if(gDye<12.5){float r2=length(vR.xy-vec2(0.,1.2775)),ray=.5+.5*cos(atan(vR.x,vR.y-1.2775)*36.),chip=smoothstep(.6,.68,mid*.6+big*.4+.25*wear);gMetal=.1+.85*chip;c=mix(uPal[12]*(.6+.7*ray),vec3(.2,.19,.18),chip);gRough=.24+.3*chip+.2*big;gBump*=.35;rust*=.5;}
        else{float sl=step(.22,abs(vR.x)),a=mix(atan(vR.x,vR.z)*.19,atan(vR.z+.005,abs(vR.x)-.37)*.075,sl);vec2 u=vec2(a*mix(72.,80.,sl),vR.y*96.);u.x+=.5*mod(floor(u.y),2.);vec2 f=fract(u)-.5;float l=length(f*vec2(1.,1.06)),ring=smoothstep(.2,.31,l)*(1.-smoothstep(.39,.5,l)),k=1.-smoothstep(.25,.9,fw*95.);c=uPal[13]*mix(.42,mix(.06,1.2,ring),k);gRough=.5;gBump=vec3(f.x,f.y,0.)*ring*k*.9;rust*=.6;}
        vec3 rc=mix(vec3(.085,.032,.014),vec3(.21,.085,.03),fin);c=mix(c,rc,rust*.85);gMetal*=1.-rust*.85;gRough=mix(gRough,.88,rust);
        c=mix(c,vec3(.014,.012,.011),soot*.86);gMetal*=1.-soot*.6;gRough=mix(gRough,.9,soot);
        c=mix(c,vec3(.1,.073,.046)*(.6+.7*fin),mud*.8);gMetal*=1.-mud*.95;gRough=mix(gRough,.96,mud);diffuseColor.rgb=c;
      } else if(gDye>13.5){float t=clamp(vD.y,0.,1.),b=sin(vR.x*700.+vR.z*480.)*(1.-smoothstep(.2,.8,fw*200.));diffuseColor.rgb=mix(uPal[14],mix(vec3(.2,.035,.018),vec3(.03,.012,.01),smoothstep(.72,1.,t)),smoothstep(.38,.78,t+.12*(mid-.5)))*(.72+.3*b*.5+.4*(mid-.5))*mix(1.,.4,vD.z);gRough=.95;}
      else if(gDye>1.5&&gDye<6.5){ /* rain-stiff, sun-bleached, filthy at the hem */ diffuseColor.rgb*=(.62+.62*big)*(.88+.24*fin);diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.33))*vec3(1.1,1.,.88),.28*mid);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.033,.022)*(.6+.8*fin),smoothstep(.98,.36,vR.y+.3*(big-.5))*.82); }
    }\n`,
  light: `if(gDye>9.5&&gDye<13.8||abs(gDye-7.)<.4){ vec3 V=normalize(vViewPosition),N=normalize(normal);float nv=saturate(dot(N,V)),r=clamp(gDye<8.?.28:gRough+min(.35,length(fwidth(normal))*.55),.03,1.);
      vec3 F0=gDye<8.?uPal[7]*.8:mix(vec3(.04),diffuseColor.rgb,metalnessFactor),F=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.),w=inverseTransformDirection(reflect(-V,N),viewMatrix);
      vec3 e=min(textureLod(uCube,w,(1.7-.7*r)*r*uMip+1.5*smoothstep(.05,-.35,w.y)).rgb,vec3(14.));e*=mix(1.,.46,smoothstep(.12,-.55,w.y)); /* the knight shades the ground it stands on */e*=mix(.8,1.2,smoothstep(.1,.9,dot(e,vec3(.33))));
      reflectedLight.indirectSpecular+=e*F*mix(1.,.12,smoothstep(.1,.8,vD.z)); }\n`,
};
