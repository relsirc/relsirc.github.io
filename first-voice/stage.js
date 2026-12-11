/* First Voice — three scenes, each rendering only while on screen.
 * 1. Hero: a lamp-lit walnut turntable. "Drop the needle" (window.__hb, a WebAudio music box) spins it and drives the LED meter.
 * 2. Features: one particle cloud inside the pinned feature card, morphing mic → albums → EQ → transcript → padlock → heart
 *    as window.__tour (set by index.html from scroll) moves through the six tracks.
 * 3. Finale: night turns to dawn and an instanced waveform ribbon carries the camera through the years.
 * Loaded after `load` + idle. Each scene adds its own ready class (h-ready / a-ready / c-ready); until then its CSS fallback shows.
 */
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const d=document.documentElement;
/* Localized scene text. A translated page (e.g. /first-voice/ja/) puts it in <script type="application/json" id="fv-l10n">
 * ({vinyl, covers:[[title,sub]×3], labels:[13 html strings]}); the English page has none, so the English defaults below stand. */
const L10N=(()=>{try{const s=document.getElementById('fv-l10n');return s?JSON.parse(s.textContent):{}}catch(e){return {}}})();
const L10N_SERIF='"Instrument Serif","Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",Georgia,serif';
/* shrink a localized string's font until it fits `max` px (only used for translated text) */
const fitFont=(g,t,px,max,weight)=>{let s=px;do{g.font=`${weight} ${s}px ${L10N_SERIF}`}while(g.measureText(t).width>max&&(s-=2)>12)};
const idle=f=>('requestIdleCallback' in window)?requestIdleCallback(f,{timeout:1500}):setTimeout(f,250);
/* index.html loads this module after `load` + idle, only when WebGL is available and reduced motion is off. */
bootHero().catch(e=>console.error(e));
try{bootMorph()}catch(e){console.error(e)}
{ /* the lifetime ribbon is built only when the finale gets close */
  const life=document.getElementById('life');let lifeOn=false;
  const io=new IntersectionObserver(es=>{if(!lifeOn&&es.some(e=>e.isIntersecting)){lifeOn=true;io.disconnect();idle(()=>{try{bootLife()}catch(e){console.error(e)}})}},{rootMargin:'150% 0px'});
  io.observe(life);
}

/* =================== B · lamp-lit turntable in the hero =================== */
async function bootHero(){
  await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]);
  const canvas=document.getElementById('hero3d'),hero=canvas.closest('.hero');
  let mob=innerWidth<=860;
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:!mob,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,mob?1.25:1.5));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=!mob;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(34,1,.1,80);
  const maxAniso=renderer.capabilities.getMaxAnisotropy();
  const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,maxAniso);return t};
  const wood=tex(1024,512,(g,w,h)=>{g.fillStyle='#6e3f27';g.fillRect(0,0,w,h);
    for(let i=0;i<260;i++){const y=Math.random()*h,a=Math.random()*.16,l=Math.random()<.5;g.strokeStyle=l?`rgba(255,200,150,${a*.6})`:`rgba(40,16,6,${a})`;g.lineWidth=.6+Math.random()*2.4;g.beginPath();
      for(let x=0;x<=w;x+=16){g.lineTo(x,y+Math.sin(x*.006+i)*6+Math.sin(x*.021+i*3)*2)}g.stroke()}});
  const vinylTex=tex(1024,1024,(g,w)=>{const c=w/2;g.fillStyle='#0a090b';g.fillRect(0,0,w,w);
    for(let r=c*.36;r<c*.985;r+=1.6){const gap=[.5,.62,.74,.86].some(v=>Math.abs(r/c-v)<.006);g.strokeStyle=gap?'#26222a':(Math.random()<.5?'#141217':'#070608');g.lineWidth=gap?3:1.1;g.beginPath();g.arc(c,c,r,0,7);g.stroke()}
    const lg=g.createRadialGradient(c,c,0,c,c,c*.33);lg.addColorStop(0,'#f2a8b1');lg.addColorStop(1,'#d97b89');g.fillStyle=lg;g.beginPath();g.arc(c,c,c*.33,0,7);g.fill();
    g.strokeStyle='rgba(42,15,23,.35)';g.lineWidth=2;g.beginPath();g.arc(c,c,c*.29,0,7);g.stroke();
    g.fillStyle='#2a0f17';g.textAlign='center';g.font='600 34px Inter, sans-serif';g.fillText('FIRST VOICE',c,c-78);
    g.font='italic 400 58px "Instrument Serif", Georgia, serif';if(L10N.vinyl)fitFont(g,L10N.vinyl,58,c*.54,400);g.fillText(L10N.vinyl||"Luna's Firsts",c,c+82);
    g.font='500 22px Inter, sans-serif';g.fillText('SIDE A · 33⅓',c,c+124);
    g.fillStyle='#d9d1c6';g.beginPath();g.arc(c,c,9,0,7);g.fill()});
  let ci=0;
  const cover=(bg,title,sub,deco)=>{const lc=L10N.covers&&L10N.covers[ci++];if(lc){title=lc[0];sub=lc[1]}return tex(512,512,(g,w)=>{bg(g,w);deco&&deco(g,w);g.fillStyle='rgba(255,255,255,.96)';g.textAlign='left';
    g.font='italic 400 66px "Instrument Serif", Georgia, serif';if(lc)fitFont(g,title.split('\n').reduce((a,b)=>a.length>b.length?a:b),66,w-76,400);title.split('\n').forEach((l,i)=>g.fillText(l,38,380+i*62-((title.split('\n').length-1)*62)));
    g.font='600 18px Inter, sans-serif';g.fillStyle='rgba(255,255,255,.78)';g.fillText(sub,40,462)})};
  const covers=[
    cover((g,w)=>{const l=g.createLinearGradient(0,0,w,w);l.addColorStop(0,'#f2a3ad');l.addColorStop(1,'#e9c48a');g.fillStyle=l;g.fillRect(0,0,w,w)},"Luna's\nFirsts",'12 RECORDINGS'),
    cover((g,w)=>{g.fillStyle='#8f84c9';g.fillRect(0,0,w,w)},"Grandpa's\nStories",'8 RECORDINGS',(g)=>{g.fillStyle='rgba(255,255,255,.18)';for(let y=24;y<512;y+=34)for(let x=24+((y/34)%2)*17;x<512;x+=34){g.beginPath();g.arc(x,y,5,0,7);g.fill()}}),
    cover((g,w)=>{const l=g.createLinearGradient(0,0,0,w);l.addColorStop(0,'#1b2547');l.addColorStop(1,'#0c1222');g.fillStyle=l;g.fillRect(0,0,w,w)},'Bedtime\nSongs','5 RECORDINGS',(g)=>{g.fillStyle='#ead1a0';g.beginPath();g.arc(380,120,58,0,7);g.fill();g.fillStyle='#16203f';g.beginPath();g.arc(404,104,52,0,7);g.fill()})];
  const glowTex=tex(128,128,(g,w)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w)});

  const rig=new THREE.Group();scene.add(rig);
  const plinth=new THREE.Mesh(new RoundedBoxGeometry(4.8,.52,3.7,5,.14),new THREE.MeshStandardMaterial({map:wood,roughness:.48,metalness:.04}));
  plinth.position.y=-.26;plinth.castShadow=plinth.receiveShadow=true;rig.add(plinth);
  const plate=new THREE.Mesh(new THREE.BoxGeometry(4.5,.02,3.4),new THREE.MeshStandardMaterial({color:'#231a18',roughness:.7,metalness:.2}));plate.position.y=.01;plate.receiveShadow=true;rig.add(plate);
  const deck=new THREE.Group();deck.position.set(-.55,.02,0);rig.add(deck);
  const platter=new THREE.Mesh(new THREE.CylinderGeometry(1.52,1.52,.1,mob?64:120),new THREE.MeshStandardMaterial({color:'#bdb5ab',metalness:.92,roughness:.3}));platter.position.y=.06;platter.castShadow=true;deck.add(platter);
  const black=new THREE.MeshStandardMaterial({color:'#0b0a0c',roughness:.4,metalness:.2});
  const vinyl=new THREE.Mesh(new THREE.CylinderGeometry(1.46,1.46,.03,mob?96:160),[black,new THREE.MeshStandardMaterial({map:vinylTex,roughness:.3,metalness:.35}),black]);vinyl.position.y=.125;vinyl.castShadow=true;deck.add(vinyl);
  const spindle=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.12,16),new THREE.MeshStandardMaterial({color:'#e6ded3',metalness:.9,roughness:.2}));spindle.position.y=.18;deck.add(spindle);
  const ringMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:{value:0},uE:{value:0}},
    vertexShader:`varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vP;uniform float uT,uE;void main(){float r=length(vP);float w=pow(.5+.5*sin(r*34.-uT*4.),10.);float band=smoothstep(.5,.62,r)*(1.-smoothstep(1.36,1.46,r));
      vec3 c=mix(vec3(.95,.58,.62),vec3(.95,.78,.5),.5+.5*sin(r*6.+uT));gl_FragColor=vec4(c*w*band*uE*.9,1.);}`});
  const rings=new THREE.Mesh(new THREE.RingGeometry(.5,1.46,mob?96:160,1),ringMat);rings.rotation.x=-Math.PI/2;rings.position.y=.145;deck.add(rings);
  const steel=new THREE.MeshStandardMaterial({color:'#d8d0c5',metalness:.95,roughness:.22});
  const armPivot=new THREE.Group();armPivot.position.set(1.62,.02,-1.2);rig.add(armPivot);
  const armBase=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.2,40),steel);armBase.position.y=.1;armBase.castShadow=true;armPivot.add(armBase);
  const arm=new THREE.Group();arm.position.y=.3;armPivot.add(arm);
  const tube=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,2.25,12),steel);tube.rotation.x=Math.PI/2;tube.position.z=.95;tube.castShadow=true;arm.add(tube);
  const head=new THREE.Mesh(new THREE.BoxGeometry(.2,.06,.36),new THREE.MeshStandardMaterial({color:'#2b2427',metalness:.5,roughness:.4}));head.position.set(0,-.06,2.06);head.castShadow=true;arm.add(head);
  const weight=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.26,24),steel);weight.rotation.x=Math.PI/2;weight.position.z=-.34;arm.add(weight);
  const leds=[];for(let i=0;i<14;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(.09,.13,.02),new THREE.MeshBasicMaterial({color:'#3a2d2a'}));m.position.set(.7+i*.115,-.28,1.86);rig.add(m);leds.push(m)}
  const knob=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.12,32),steel);knob.position.set(1.85,.07,1.15);rig.add(knob);
  const lidPivot=new THREE.Group();lidPivot.position.set(0,.02,-1.85);lidPivot.rotation.x=-1.18;rig.add(lidPivot);
  const lidGeo=new THREE.BoxGeometry(4.78,.95,3.68);lidGeo.translate(0,.475,1.84);
  lidPivot.add(new THREE.Mesh(lidGeo,new THREE.MeshStandardMaterial({color:'#efe6ff',transparent:true,opacity:.06,roughness:.05,metalness:.3,depthWrite:false})));
  lidPivot.add(new THREE.LineSegments(new THREE.EdgesGeometry(lidGeo),new THREE.LineBasicMaterial({color:'#f6e6cf',transparent:true,opacity:.35})));
  const card=new THREE.MeshStandardMaterial({color:'#e9dfd2',roughness:.9});
  const REST=[[V(.9,.62,-2.75),V(-.14,-.08,0)],[V(1.15,.62,-2.6),V(-.14,-.16,0)],[V(1.4,.62,-2.45),V(-.14,-.24,0)]];
  covers.forEach((t,i)=>{const back=new THREE.MeshStandardMaterial({color:['#d98d98','#7d72b6','#141c38'][i],roughness:.8});
    const m=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.8,.035),[card,card,card,card,new THREE.MeshStandardMaterial({map:t,roughness:.62}),back]);m.castShadow=true;m.position.copy(REST[i][0]);m.rotation.setFromVector3(REST[i][1]);rig.add(m)});
  const DN=mob?160:480,dp=new Float32Array(DN*3),dr=new Float32Array(DN);for(let i=0;i<DN;i++){dp[i*3]=(Math.random()-.5)*9;dp[i*3+1]=Math.random()*6;dp[i*3+2]=(Math.random()-.5)*6;dr[i]=Math.random()}
  const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));dg.setAttribute('r',new THREE.BufferAttribute(dr,1));
  const dustMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:{value:0},uPix:{value:1}},
    vertexShader:`attribute float r;uniform float uT,uPix;varying float vA;void main(){vec3 p=position;p.y=mod(p.y+uT*(.05+r*.08),6.);p.x+=sin(uT*.3+r*20.)*.3;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(.035+r*.06)*uPix/(-mv.z);
      float beam=1.-smoothstep(1.,4.2,length(p.xz-vec2(-1.2+p.y*.35,.6-p.y*.2)));vA=(.15+.85*beam)*(.35+.65*sin(uT*(.6+r)+r*30.)*.5+.5)*smoothstep(0.,.6,p.y)*(1.-smoothstep(5.,6.,p.y));}`,
    fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vec3(1.,.8,.55)*a*vA*.55,1.);}`});
  rig.add(new THREE.Points(dg,dustMat));
  if(!mob){const f=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.ShadowMaterial({opacity:.5}));f.rotation.x=-Math.PI/2;f.position.y=-.52;f.receiveShadow=true;rig.add(f)}
  else{const f=new THREE.Mesh(new THREE.PlaneGeometry(8,6.4),new THREE.MeshBasicMaterial({map:glowTex,color:'#000',transparent:true,opacity:.7,depthWrite:false}));f.rotation.x=-Math.PI/2;f.position.y=-.53;rig.add(f)}
  scene.add(new THREE.HemisphereLight('#76709a','#24140d',1.6));
  const lamp=new THREE.SpotLight('#ffc78e',950,0,.5,.65,2);lamp.position.set(-4.5,8.5,4.5);lamp.target.position.set(-.3,0,.2);scene.add(lamp,lamp.target);
  if(!mob){lamp.castShadow=true;lamp.shadow.mapSize.set(1024,1024);lamp.shadow.bias=-.0004;lamp.shadow.radius=6}
  const rim=new THREE.DirectionalLight('#a69ad8',1.8);rim.position.set(4,3,-6);scene.add(rim);
  const fill=new THREE.DirectionalLight('#ffd9b0',.4);fill.position.set(6,2,6);scene.add(fill);

  const P=V(6.3,5.0,8.6),LK=V(0,.3,0),camP=V(0,0,0);
  let W=1,H=1;
  function resize(){W=Math.max(1,canvas.clientWidth);H=Math.max(1,canvas.clientHeight);mob=innerWidth<=860;renderer.setSize(W,H,false);cam.aspect=W/H;cam.fov=mob?44:34;
    if(mob)cam.setViewOffset(W,H,0,H*.2,W,H);else cam.setViewOffset(W,H,-W*.22,0,W,H);
    cam.updateProjectionMatrix();dustMat.uniforms.uPix.value=renderer.getPixelRatio()*H*.5;
    camP.copy(P).sub(LK).multiplyScalar(mob?1.6:1).add(LK)}
  addEventListener('resize',resize);resize();
  let px=0,tpx=0;addEventListener('pointermove',e=>{tpx=e.clientX/innerWidth*2-1},{passive:true});

  const HB=window.__hb,cur={spin:.5,arm:0,enh:0,meter:.15};
  const onScreen=()=>hero.getBoundingClientRect().bottom>0;
  let t=0,last=performance.now(),raf=0,first=true,ang=0;
  function frame(now){raf=0;const dt=Math.min(.1,(now-last)/1000);last=now;t+=dt;const k=r=>1-Math.exp(-dt*r);
    const play=HB.playing,lvl=HB.read();
    const tgt={spin:play?3.5:.5,arm:play?1:0,enh:play?lvl*.8:0,meter:play?lvl:.15};
    for(const key in tgt)cur[key]+=(tgt[key]-cur[key])*k(key==='spin'?1.6:3);
    px+=(tpx-px)*k(2);
    cam.position.copy(camP);cam.position.x+=Math.sin(t*.25)*.12+px*.35;cam.position.y+=Math.sin(t*.31)*.06;cam.lookAt(LK);
    ang+=cur.spin*dt;vinyl.rotation.y=-ang;platter.rotation.y=-ang;
    armPivot.rotation.y=.06-cur.arm*.56;arm.rotation.x=-.09*(1-Math.min(1,cur.arm*1.4))+(cur.arm>.9?.012:0);
    ringMat.uniforms.uT.value=t;ringMat.uniforms.uE.value=cur.enh;rings.rotation.z=-ang;
    const m=cur.meter*(.55+.45*Math.abs(Math.sin(t*7.3)*Math.sin(t*3.1)));
    leds.forEach((l,i)=>l.material.color.setStyle(i/14<m?(i<9?'#f2b36a':i<12?'#ead1a0':'#e8939e'):'#3a2d2a'));
    dustMat.uniforms.uT.value=t;
    renderer.render(scene,cam);
    if(first){first=false;d.classList.add('h-ready')}
    if((onScreen()||play)&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  const kick=()=>{if(!raf&&!document.hidden){last=performance.now();raf=requestAnimationFrame(frame)}};
  addEventListener('scroll',()=>{if(onScreen())kick()},{passive:true});
  document.getElementById('needle').addEventListener('click',kick);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&onScreen())kick()});
  raf=requestAnimationFrame(frame);
  window.__h={cam,renderer};
}
function V(x,y,z){return new THREE.Vector3(x,y,z)}

/* =================== A · particle morph inside the feature card =================== */
/* One cloud morphs vinyl → mic → albums → EQ → transcript → padlock → heart (same shapes as /first-voice/stage.js). */
function bootMorph(){
  const media=document.getElementById('deck-media'),canvas=document.getElementById('morph');
  const mob=innerWidth<=860;
  const ADD={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,premultipliedAlpha:true};
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,mob?1.25:1.5));renderer.setClearColor(0,0);
  const scene=new THREE.Scene();const FOV=35,CAMZ=8;const camera=new THREE.PerspectiveCamera(FOV,1,.1,60);camera.position.z=CAMZ;
  const TAN=Math.tan(THREE.MathUtils.degToRad(FOV/2));
  const N=mob?3600:6400,rnd=Math.random,gauss=()=>(rnd()+rnd()+rnd()-1.5)/1.5;
  function vinyl(i){const u=i/N;
    if(u<.1){const a=rnd()*6.283,r=1.5+gauss()*.015;return [Math.cos(a)*r,0,Math.sin(a)*r,.95]}
    if(u<.26){const a=rnd()*6.283,r=Math.sqrt(rnd())*.44;return [Math.cos(a)*r,0,Math.sin(a)*r,r<.05?.2:.52]}
    const k=Math.floor(rnd()*19),r=.52+k*.048+gauss()*.0035,a=rnd()*6.283;return [Math.cos(a)*r,0,Math.sin(a)*r,Math.abs(Math.sin(a+.6))>.93?.55:.12]}
  function mic(){const u=rnd();
    if(u<.3){const a=rnd()*6.283,r=1.52+gauss()*.02;return [Math.cos(a)*r,Math.sin(a)*r,gauss()*.03,.95]}
    if(u<.72){for(;;){const x=(rnd()-.5)*.72,y=.02+rnd()*1.08,cy=Math.min(Math.max(y,.38),.74),dy=y-cy;if(x*x+dy*dy<=.36*.36)return [x,y-.05,gauss()*.06,Math.abs(Math.sin(y*26))<.25?.75:.5]}}
    if(u<.9){const a=Math.PI*(1.05+rnd()*.9),r=.62+gauss()*.015;return [Math.cos(a)*r,.28+Math.sin(a)*r*.95,gauss()*.03,.9]}
    if(u<.96)return [gauss()*.02,-.32-rnd()*.38,gauss()*.02,.9];
    return [(rnd()-.5)*.62,-.72+gauss()*.015,gauss()*.02,.9]}
  function albums(i){const c=i%3,x=(rnd()-.5)*1.25,y=(rnd()-.5)*1.25,edge=Math.max(Math.abs(x),Math.abs(y))>.58;
    const o=[[-.62,.34,-.35,.18],[0,0,0,.55],[.62,-.34,.35,.95]][c],ang=[-.12,.02,.14][c],ca=Math.cos(ang),sa=Math.sin(ang);
    const wave=c===0&&Math.abs(Math.sin(x*9+Math.sin(y*4)*1.4))<.2;return [o[0]+x*ca-y*sa,o[1]+x*sa+y*ca,o[2]+gauss()*.02,edge?.95:(wave?.55:o[3])]}
  function eq(i){const n=15,b=i%n,x=-1.5+b*(3/(n-1));const env=.25+.95*Math.exp(-Math.pow((b-7)/4.2,2))*(.6+.4*Math.abs(Math.sin(b*1.7)));return [x+gauss()*.035,(rnd()*2-1)*env,gauss()*.05,b/(n-1)]}
  function transcript(){const u=rnd();
    if(u<.34){if(rnd()<.1){const t=rnd();return [-.9+t*.35-.1,-1.02-t*.42+t*.42*(1-t),gauss()*.02,.95]}
      const hw=1.55,hh=1,p=rnd()*(2*(hw+hh))*2;let x,y;
      if(p<hw*2){x=-hw+p;y=hh}else if(p<hw*2+hh*2){x=hw;y=hh-(p-hw*2)}else if(p<hw*4+hh*2){x=hw-(p-hw*2-hh*2);y=-hh}else{x=-hw;y=-hh+(p-hw*4-hh*2)}
      return [x+gauss()*.015,y+gauss()*.015,gauss()*.02,.95]}
    const lines=[[-1.2,1.2],[-1.2,.75],[-1.2,1.05],[-1.2,.2]],L=Math.floor(rnd()*4),[x0,x1]=lines[L],x=x0+rnd()*(x1-x0),y=.52-L*.34;
    return [Math.abs(Math.sin(x*4.3+L))<.12?x+.06:x,y+gauss()*.03,gauss()*.03,L===0?.55:.4]}
  function lock(){if(rnd()<.26){const a=rnd()*Math.PI,r=.62+gauss()*.03;if(rnd()<.3){const s=rnd()<.5?-1:1;return [s*r,.2+rnd()*.3,gauss()*.03,.95]}return [Math.cos(a)*r,.5+Math.sin(a)*r,gauss()*.03,.95]}
    for(;;){const x=(rnd()-.5)*2,y=-1.05+rnd()*1.25,ky=y+.35;if(x*x+ky*ky<.03||(Math.abs(x)<.06&&ky<0&&ky>-.34))continue;
      return [x,y,gauss()*.05,(Math.abs(x)>.93||y<-.99||y>.14)?.95:.5]}}
  function heart(){const edge=rnd()<.25;for(;;){const x=(rnd()*2-1)*1.2,y=-1.05+rnd()*2.35,q=x*x+y*y-1,f=q*q*q-x*x*y*y*y;if(f>0||(edge&&f<-.035))continue;
      return [x*1.25,(y-.1)*1.25,gauss()*.2*Math.max(0,1-(x*x+y*y)*.5),edge?.92:.45+rnd()*.12]}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  [vinyl,mic,albums,eq,transcript,lock,heart].forEach((gen,s)=>{const arr=new Float32Array(N*4);for(let i=0;i<N;i++)arr.set(gen(i),i*4);geo.setAttribute('p'+s,new THREE.BufferAttribute(arr,4))});
  const rr=new Float32Array(N*4);for(let i=0;i<rr.length;i++)rr[i]=rnd();geo.setAttribute('rnd',new THREE.BufferAttribute(rr,4));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),10);
  const uni={uShape:{value:0},uTime:{value:0},uSpin:{value:0},uPix:{value:1},uSize:{value:mob?58:48},uBurst:{value:0},uScale:{value:1}};
  const cloud=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:uni,...ADD,depthTest:false,
    vertexShader:`uniform float uShape,uTime,uSpin,uPix,uSize,uBurst,uScale;attribute vec4 p0,p1,p2,p3,p4,p5,p6;attribute vec4 rnd;varying vec3 vCol;varying float vA;
      vec4 S(float i){
        if(i<.5){vec3 q=p0.xyz;float c=cos(uSpin),s=sin(uSpin);q.xz=mat2(c,-s,s,c)*q.xz;float tc=cos(.86),ts=sin(.86);q=vec3(q.x,q.y*tc-q.z*ts,q.y*ts+q.z*tc);return vec4(q,p0.w);}
        if(i<1.5)return p1;if(i<2.5)return p2;
        if(i<3.5){vec4 q=p3;q.y*=.72+.32*sin(uTime*2.4+q.x*2.7)+.18*sin(uTime*3.7-q.x*5.1);return q;}
        if(i<4.5)return p4;if(i<5.5)return p5;
        vec4 q=p6;q.xyz*=1.+.045*pow(max(sin(uTime*2.2),0.),6.);return q;}
      void main(){float i0=floor(uShape),f=uShape-i0;float st=clamp(f*1.7-rnd.y*.7,0.,1.);st=st*st*(3.-2.*st);
        vec4 A=S(i0),B=S(min(i0+1.,6.));vec3 pos=mix(A.xyz,B.xyz,st);float tone=mix(A.w,B.w,st);
        pos+=(vec3(rnd.x,rnd.z,rnd.w)-.5)*sin(st*3.14159)*1.3;
        pos+=vec3(sin(uTime*.7+rnd.x*30.),cos(uTime*.6+rnd.z*30.),sin(uTime*.5+rnd.w*20.))*.014;
        pos+=normalize(pos+vec3(1e-4))*uBurst*(.15+rnd.y*.55);
        vec4 mv=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=uSize*uScale*(.5+rnd.w*.9)*uPix/(-mv.z);
        vec3 lav=vec3(.6,.56,.86),rose=vec3(.93,.5,.58),gold=vec3(.96,.8,.54);
        vCol=(tone<.5?mix(lav,rose,tone*2.):mix(rose,gold,tone*2.-1.))*(.78+.3*rnd.x);vA=.5+.4*rnd.z;}`,
    fragmentShader:`varying vec3 vCol;varying float vA;void main(){float r=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,r);a*=a*vA;gl_FragColor=vec4(vCol*a,a*.6);}`}));
  cloud.frustumCulled=false;const group=new THREE.Group();group.add(cloud);scene.add(group);
  /* a few stars inside the card, so it reads as a small window onto A's night sky */
  const NS=mob?110:220,sp=new Float32Array(NS*3),sr=new Float32Array(NS);
  for(let i=0;i<NS;i++){const z=-4-rnd()*10,hh=(CAMZ-z)*TAN;sp[i*3]=(rnd()*2-1)*hh*1.9;sp[i*3+1]=(rnd()*2-1)*hh;sp[i*3+2]=z;sr[i]=rnd()}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));sg.setAttribute('r',new THREE.BufferAttribute(sr,1));
  const starU={uTime:{value:0},uPix:{value:1}};
  const stars=new THREE.Points(sg,new THREE.ShaderMaterial({uniforms:starU,...ADD,
    vertexShader:`attribute float r;uniform float uTime,uPix;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(1.6+r*r*3.)*uPix*(12./-mv.z+.4);vA=(.3+.45*r)*(.55+.45*sin(uTime*(.4+r*1.6)+r*60.));}`,
    fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);a=a*a*vA;gl_FragColor=vec4(vec3(.9,.88,1.)*a,a);}`}));
  stars.frustumCulled=false;scene.add(stars);

  let W=1,H=1,scl=1;
  function resize(){W=Math.max(1,media.clientWidth);H=Math.max(1,media.clientHeight);renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();
    const halfH=CAMZ*TAN,size=Math.min(W*.74,H*.7);scl=(size/H*halfH*2)/2/1.55;
    uni.uPix.value=renderer.getPixelRatio()*H/900*1.35;starU.uPix.value=renderer.getPixelRatio()}
  new ResizeObserver(resize).observe(media);resize();
  let ptx=0,pty=0,px=0,py=0;media.closest('.tour-card').addEventListener('pointermove',e=>{const r=media.getBoundingClientRect();ptx=(e.clientX-r.left)/r.width*2-1;pty=(e.clientY-r.top)/r.height*2-1},{passive:true});

  const TOUR=window.__tour;let shape=0,spin=0,burst=0,lastTarget=0,t=0,last=performance.now(),raf=0,first=true;
  function frame(now){raf=0;const dt=Math.min(.1,(now-last)/1000);last=now;t+=dt;const k=1-Math.exp(-dt*4.2);
    const target=TOUR.pre?0:TOUR.i+1;
    if(target!==lastTarget){burst=.55;lastTarget=target}
    if(Math.abs(target-shape)>1.2)shape=target-Math.sign(target-shape)*.6; /* tab jumps skip ahead */
    shape+=(target-shape)*k;if(Math.abs(target-shape)<.001)shape=target;
    burst*=Math.exp(-dt*3.2);spin+=.35*dt;
    px+=(ptx-px)*(1-Math.exp(-dt*3));py+=(pty-py)*(1-Math.exp(-dt*3));
    uni.uShape.value=shape;uni.uTime.value=t;uni.uSpin.value=spin;uni.uBurst.value=burst;uni.uScale.value=scl;
    group.scale.setScalar(scl);
    const sway=shape<.5?0:Math.min(shape,1);group.rotation.set(py*.14,px*.26+Math.sin(t*.35)*.22*sway,0);
    starU.uTime.value=t;stars.position.set(-px*.2,py*.12,0);
    renderer.render(scene,camera);
    if(first){first=false;d.classList.add('a-ready')}
    if(TOUR.run&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  const kick=()=>{if(!raf&&!document.hidden){last=performance.now();raf=requestAnimationFrame(frame)}};
  addEventListener('scroll',()=>{if(TOUR.run)kick()},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&TOUR.run)kick()});
  raf=requestAnimationFrame(frame);
  window.__a={uni,group};
}

/* =================== C · a lifetime of voice =================== */
function bootLife(){
  const canvas=document.getElementById('lifegl');
  const section=document.querySelector('section.life');
  let mob=innerWidth<=860;
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:!mob,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,mob?1.25:1.5));
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(46,1,.1,120);
  const L=140,N=mob?1200:2700;
  const path=(t,o)=>{(o||(o=new THREE.Vector3())).set(Math.sin(t*9)*1.6+Math.sin(t*3.1)*1.2,0,-t*L);return o};
  const FOG=new THREE.Color('#f6e2dd');
  const box=new THREE.BoxGeometry(1,1,1);const g=new THREE.InstancedBufferGeometry();
  g.index=box.index;g.setAttribute('position',box.getAttribute('position'));g.setAttribute('normal',box.getAttribute('normal'));
  const aT=new Float32Array(N),aS=new Float32Array(N),aL=new Float32Array(N);
  for(let i=0;i<N;i++){aT[i]=i/N;aS[i]=Math.random();aL[i]=(i%3)-1}
  g.setAttribute('aT',new THREE.InstancedBufferAttribute(aT,1));g.setAttribute('aSeed',new THREE.InstancedBufferAttribute(aS,1));g.setAttribute('aLane',new THREE.InstancedBufferAttribute(aL,1));
  g.instanceCount=N;
  const mat=new THREE.ShaderMaterial({uniforms:{uL:{value:L},uLive:{value:0},uTime:{value:0},uFog:{value:FOG},uFar:{value:mob?34:46},uW:{value:mob?.1:.075}},
    vertexShader:`attribute float aT,aSeed,aLane;uniform float uL,uLive,uTime,uFar,uW;varying vec3 vCol;varying float vFog,vY,vN;
    void main(){float t=aT;float px=sin(t*9.)*1.6+sin(t*3.1)*1.2;float pz=-t*uL;
      float split=smoothstep(.255,.31,t)*(1.-smoothstep(.375,.425,t));
      float fan=smoothstep(.84,.99,t);
      float x=px+aLane*1.2*split+(aLane*2.2+(aSeed-.5)*3.)*fan*fan*7.;
      float y=fan*fan*(1.+aSeed*6.);
      float word=smoothstep(.15,.55,sin(t*250.+sin(t*37.)*3.)*.5+.5);
      float a=(.25+.75*abs(sin(aSeed*91.+t*1700.)))*mix(.12,1.,word);
      a*=mix(.4,1.,smoothstep(.02,.12,t));
      float live=1.-smoothstep(.006,.016,t);
      a=mix(a,.08+uLive*(.5+.7*abs(sin(aSeed*40.+uTime*17.+t*900.))),live);
      float enh=smoothstep(.40,.43,t)*(1.-smoothstep(.55,.58,t));float after=smoothstep(.47,.48,t);
      a*=mix(1.,mix(.25+1.5*fract(aSeed*13.7+t*3000.),.85,after),enh);
      a=max(a,.05)*mix(1.,.55,fan);
      float vis=aLane==0.?1.:max(split,fan);
      vec3 p=position;p.x*=uW*vis;p.z*=uW*vis;p.y*=a*1.35*vis;
      p+=vec3(x,y,pz);
      vec3 rose=vec3(.84,.40,.48),gold=vec3(.82,.6,.27),lav=vec3(.52,.47,.80);
      vec3 c=mix(rose,gold,smoothstep(.12,.45,t));c=mix(c,lav,smoothstep(.5,.85,t));
      vec3 lc=aLane<-.5?rose:(aLane>.5?lav:gold);c=mix(c,lc,split);
      c=mix(c,mix(rose,gold,aSeed),fan);
      vCol=c;vY=position.y+.5;vN=normal.x*.5+normal.z*.3+normal.y*.6;
      vec4 mv=modelViewMatrix*vec4(p,1.);vFog=smoothstep(3.,uFar,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 uFog;varying vec3 vCol;varying float vFog,vY,vN;void main(){vec3 c=vCol*(.82+.25*vN)+.12*smoothstep(.6,1.,abs(vY-.5)*2.);gl_FragColor=vec4(mix(c,uFog,vFog),1.);}`});
  const bars=new THREE.Mesh(g,mat);bars.frustumCulled=false;scene.add(bars);
  const gc=document.createElement('canvas');gc.width=gc.height=128;const gx=gc.getContext('2d');const rg=gx.createRadialGradient(64,64,0,64,64,64);rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(.3,'rgba(255,255,255,.5)');rg.addColorStop(1,'rgba(255,255,255,0)');gx.fillStyle=rg;gx.fillRect(0,0,128,128);
  const glow=new THREE.CanvasTexture(gc);
  const bead=(c,s)=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:c,transparent:true,depthWrite:false}));sp.scale.setScalar(s);scene.add(sp);return sp};
  const archMat=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75});
  for(let i=0;i<7;i++){const t=.70+i*.018;const p=path(t);const a=new THREE.Mesh(new THREE.TorusGeometry(2.4,.022,6,72,Math.PI),archMat);a.position.set(p.x,-.2,p.z);scene.add(a)}
  for(let i=0;i<14;i++){const p=path(.97);bead(i%2?'#f0b9c0':'#f3d39a',1.4+Math.random()).position.set(p.x+(Math.random()-.5)*26,4+Math.random()*7,p.z-4-Math.random()*8)}

  /* milestone messages along the line: bead in 3D + HTML label */
  const LBL=document.getElementById('labels');
  const MS=[[.14,0,'Age 1 · <i>first giggle</i>','#c95f70'],[.205,0,'Age 2 · <i>“Itadakimasu”</i>','#c95f70'],
    [.30,-1,"Luna's Firsts",'#c95f70'],[.315,0,"Grandpa's Stories",'#c99846'],[.33,1,'Bedtime Songs','#7d72bf'],
    [.445,0,'Before · noisy party','#8a8aa0'],[.495,0,'After · <i>Clarity</i> preset','#c99846'],
    [.585,0,'<i>“Again! Again!”</i>','#7d72bf'],[.625,0,'<i lang="ja">「おやすみなさい」</i>','#7d72bf'],
    [.74,0,'Locked · Face ID','#7d72bf'],[.9,-1,'Shared with Grandma ♡','#c95f70'],[.93,1,'Grandma added a lullaby','#c99846']];
  const LT=L10N.labels||[];MS.forEach((m,i)=>{if(LT[i])m[2]=LT[i]});
  const tmp=new THREE.Vector3();
  const mk=(t,lane,html,c,cls)=>{const el=document.createElement('div');el.className='lb'+(cls?' '+cls:'');el.style.setProperty('--c',c);el.innerHTML=html;LBL.appendChild(el);
    const p=path(t).clone();const split=THREE.MathUtils.smoothstep(t,.255,.31)*(1-THREE.MathUtils.smoothstep(t,.375,.425));p.x+=lane*1.2*split;p.y=1.15;
    if(t>.84){const f=THREE.MathUtils.smoothstep(t,.84,.99);p.x+=lane*2.2*f*f*7;p.y+=f*f*3.5}
    const b=bead(c,.55);b.position.copy(p).y-=.25;return {el,p,b}};
  const marks=MS.map(m=>mk(...m));
  /* the start of the line is tonight */
  marks.push(mk(.009,0,LT[MS.length]||'Tonight · <i>your first recording</i>','#c95f70','now'));

  let W=0,H=0;
  function resize(){W=innerWidth;H=innerHeight;mob=innerWidth<=860;renderer.setSize(W,H,false);cam.aspect=W/H;cam.fov=mob?60:46;
    if(mob)cam.setViewOffset(W,H,0,H*.16,W,H);else cam.setViewOffset(W,H,-W*.16,0,W,H);cam.updateProjectionMatrix()}
  addEventListener('resize',resize);resize();
  const chs=[...section.querySelectorAll('.moment')];const REG=[-.006,.155,.275,.445,.575,.705,.85,.875];
  const progress=()=>{const m=H*.5;const c=chs.map(e=>{const r=e.getBoundingClientRect();return r.top+r.height*.5});const sp=c[1]-c[0];
    const nodes=[c[0]-sp,...c,c[c.length-1]+sp];for(let i=0;i<nodes.length-1;i++){if(m<nodes[i+1]){const f=THREE.MathUtils.clamp((m-nodes[i])/(nodes[i+1]-nodes[i]),0,1);return REG[i]+(REG[i+1]-REG[i])*f}}return REG[REG.length-1]};
  const onScreen=()=>{const r=section.getBoundingClientRect();return r.top<H&&r.bottom>0};

  let camT=-.02,live=0,t=0,last=performance.now(),raf=0,first=true;
  const cp=new THREE.Vector3(),look=new THREE.Vector3(),camPos=new THREE.Vector3(),camLook=new THREE.Vector3();
  path(0,camPos);camPos.add(new THREE.Vector3(3.4,1.5,3.4));camLook.copy(path(.035));
  function frame(now){raf=0;const dt=Math.min(.1,(now-last)/1000);last=now;t+=dt;const k=r=>1-Math.exp(-dt*r);
    const target=progress();camT+=(target-camT)*k(3);
    const fan=THREE.MathUtils.smoothstep(camT,.8,.95);
    const est=1-THREE.MathUtils.smoothstep(camT,0,.12); /* wide establishing shot at the start of the line */
    path(camT,cp);cp.y=1.5+fan*1.8+est*1.6;cp.z+=(mob?4.2:3.4)+est*(mob?6:4.5);cp.x+=(mob?2.6-est*1.8:3.4)*(1-fan*.6)+Math.sin(t*.3)*.15;
    path(Math.max(camT+.035,0),look);look.y=.1+fan*4.2;
    camPos.lerp(cp,k(4));camLook.lerp(look,k(4));cam.position.copy(camPos);cam.lookAt(camLook);
    const tl=.42+.2*Math.abs(Math.sin(t*2.3));live+=(tl-live)*k(3);mat.uniforms.uLive.value=live;mat.uniforms.uTime.value=t;
    const ctaFade=1-THREE.MathUtils.smoothstep(camT,.857,.872); /* labels step aside for the CTA */
    for(const m of marks){tmp.copy(m.p).project(cam);const dist=cam.position.distanceTo(m.p);
      const o=(tmp.z<1&&m.p.z<cam.position.z-.5)?(1-THREE.MathUtils.smoothstep(dist,mob?14:18,mob?22:30))*ctaFade:0;
      m.b.material.opacity=o;
      if(o<.01){m.el.style.opacity=0;continue}
      const x=(tmp.x*.5+.5)*W,y=(-tmp.y*.5+.5)*H;m.el.style.opacity=o.toFixed(3);m.el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-130%)`}
    renderer.render(scene,cam);
    if(first){first=false;d.classList.add('c-ready')}
    if(onScreen()&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  const kick=()=>{if(!raf&&!document.hidden){last=performance.now();raf=requestAnimationFrame(frame)}};
  addEventListener('scroll',()=>{if(onScreen())kick()},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&onScreen())kick()});
  raf=requestAnimationFrame(frame);
  window.__c={cam,mat};
}
