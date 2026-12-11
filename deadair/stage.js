/* DeadAir landing page scene (prototype: redesign/deadair/option-c-hear-it.html). Loaded by deadair/index.html
   after load + idle; bump ?v= there when this changes. */
/* Hero river: a GPU particle field built from deadair-sample.json. Positions are computed in the vertex shader from
   each particle's source time; uC (0 → 1) slides every particle to its time in the cut version, so the voids close. */
const d=document.documentElement;
try{await boot()}catch(e){console.error(e);if(window.__fail)window.__fail()}

async function boot(){
  const THREE=await import('three');
  const data=await window.__sampleP;
  if(!data||!data.envelope||!data.cuts)throw new Error('sample data unavailable');
  const AB=window.__ab;
  const slot=document.getElementById('slot'),canvas=document.getElementById('river3d'),nowt=document.getElementById('nowt');
  const MOBILE=innerWidth<760||(matchMedia('(pointer: coarse)').matches&&innerWidth<1100);
  const N=MOBILE?12000:40000;
  const DPR=Math.min(devicePixelRatio||1,MOBILE?1.25:1.5);
  let BLOOM=!MOBILE;

  const env=data.envelope,HZ=data.hz,T=data.duration;
  const cuts=data.cuts.slice().sort((a,b)=>a.start-b.start);
  const TO=T-cuts.reduce((s,c)=>s+c.end-c.start,0);
  const toOut=AB.toOut,toSrc=AB.toSrc;
  const envAt=t=>{const f=t*HZ,i=Math.min(env.length-1,Math.floor(f)),j=Math.min(env.length-1,i+1);return env[i]+(env[j]-env[i])*(f-Math.floor(f))};
  const inCut=t=>cuts.some(c=>t>=c.start&&t<c.end);

  /* speech particles are placed in proportion to loudness, so density and height both follow the envelope */
  const w=env.map(v=>Math.pow(v,1.3)),cdf=new Float32Array(w.length);let acc=0;
  for(let i=0;i<w.length;i++){acc+=w[i];cdf[i]=acc}
  const pick=()=>{const r=Math.random()*acc;let lo=0,hi=cdf.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cdf[m]<r)lo=m+1;else hi=m}return Math.min(T-1e-3,(lo+Math.random())/HZ)};
  const cw=cuts.map(c=>c.end-c.start+.6),cws=cw.reduce((a,b)=>a+b,0);
  const pickCut=()=>{let r=Math.random()*cws;for(let i=0;i<cuts.length;i++){r-=cw[i];if(r<=0)return cuts[i]}return cuts[cuts.length-1]};

  const hs=MOBILE?.13:.09,nS=Math.round(N*(.73-hs)),nD=Math.round(N*.18),nH=Math.round(N*hs),nO=N-nS-nD-nH;
  const aT=new Float32Array(N),aTo=new Float32Array(N),aR=new Float32Array(N),aK=new Float32Array(N),aType=new Float32Array(N),aEnv=new Float32Array(N),aAux=new Float32Array(N);
  let n=0;
  for(let i=0;i<nS;i++,n++){const t=pick();aT[n]=t;aTo[n]=toOut(t);aEnv[n]=envAt(t);aR[n]=(Math.random()<.5?-1:1)*Math.pow(Math.random(),.75);aK[n]=Math.random();aType[n]=inCut(t)?2:0}
  for(let i=0;i<nD;i++,n++){const t=Math.random()*T;aT[n]=t;aTo[n]=toOut(t);aR[n]=Math.random()*2-1;aK[n]=Math.random();aType[n]=inCut(t)?3:1}
  for(let i=0;i<nH;i++,n++){const c=pickCut();aT[n]=c.start;aAux[n]=c.end-c.start;aTo[n]=toOut(c.start);aR[n]=Math.random()*2-1;aK[n]=Math.random();aType[n]=4}
  for(let i=0;i<nO;i++,n++){const c=pickCut();aT[n]=c.start;aAux[n]=c.end-c.start;aTo[n]=toOut(c.start);aType[n]=5;
    if(Math.random()<.82){aR[n]=Math.random()<.5?-1:1;aK[n]=Math.random()}else{aR[n]=Math.random()*2-1;aK[n]=Math.random()<.5?0:1}}

  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  [['aT',aT],['aTo',aTo],['aR',aR],['aK',aK],['aType',aType],['aEnv',aEnv],['aAux',aAux]].forEach(([k,v])=>geo.setAttribute(k,new THREE.BufferAttribute(v,1)));

  /* colours are display values (no colour-space transfer anywhere), matching the CSS palette exactly */
  const rgb=h=>new THREE.Vector3(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255);
  const U={uTime:{value:0},uHead:{value:0},uC:{value:AB.mode==='cut'?1:0},uP0:{value:T},uP1:{value:TO},uPPS:{value:100},uAmp:{value:100},uHalfW:{value:600},
    uDPR:{value:DPR},uHatch:{value:MOBILE?12:16},uPlay:{value:.35},uSize:{value:MOBILE?3.4:2.4},uBright:{value:MOBILE?.9:1},
    uInk:{value:rgb('#E8E6E1')},uDust:{value:rgb('#86868C')},uOr:{value:rgb('#FF5A36')}};
  const mat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthTest:false,depthWrite:false,
    blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`
attribute float aT;attribute float aTo;attribute float aR;attribute float aK;attribute float aType;attribute float aEnv;attribute float aAux;
uniform float uTime,uHead,uC,uP0,uP1,uPPS,uAmp,uHalfW,uDPR,uHatch,uPlay,uSize,uBright;
uniform vec3 uInk,uDust,uOr;
varying vec3 vCol;varying float vA;
void main(){
  float P=mix(uP0,uP1,uC);
  float isCut=step(1.5,aType);
  float hh=uAmp*.8;
  float tS=aT,y=0.,a=0.,sz=uSize;vec3 col=uInk;
  if(aType<.5){y=aR*aEnv*uAmp;a=.32;}
  else if(aType<1.5){y=aR*uAmp*.95;col=uDust;a=.22;sz=uSize*.55;}
  else if(aType<2.5){y=aR*aEnv*uAmp;col=uOr;a=.5;}
  else if(aType<3.5){y=aR*uAmp*.95;col=uDust;a=.22;sz=uSize*.55;}
  else if(aType<4.5){
    /* hatch: lines at 45 degrees in screen space, so they stay diagonal at any width */
    float span=aAux*uPPS,xo=aK*span,nk=max(1.,floor(2.*hh/uHatch));
    float k=ceil(xo/uHatch)+min(nk-1.,floor((aR*.5+.5)*nk));
    tS=aT+xo/uPPS;y=xo+hh-k*uHatch;col=uOr;sz=uSize*.8;a=.55;
  }else{tS=aT+aK*aAux;y=aR*hh;col=uOr;a=.4;sz=uSize*.75;}
  float tD=mix(tS,aTo,uC);
  float rel=mod(tD-uHead+.5*P,P)-.5*P;
  float x=rel*uPPS;
  y+=sin(aK*37.+uTime*2.6+x*.012)*1.4;
  a*=.78+.22*sin(uTime*2.3+aK*61.);
  float near=exp(-rel*rel*9.)*(1.-isCut);
  a*=1.+uPlay*1.1*near;sz*=1.+uPlay*.6*near;
  float gone=smoothstep(.02,.6,uC)*isCut;
  y=y*(1.-.5*gone)-gone*gone*uAmp*(.25+.5*aK);
  a*=1.-gone;
  a*=1.-smoothstep(uHalfW*.78,uHalfW,abs(x));
  vCol=col;vA=min(a*uBright,.85);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,0.,1.);
  gl_PointSize=max(sz*uDPR,1.);
}`,
    fragmentShader:`
varying vec3 vCol;varying float vA;
void main(){
  vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
  if(r>1.||vA<.003)discard;
  float a=vA*(1.-r);
  gl_FragColor=vec4(vCol*a,a);
}`});
  const pts=new THREE.Points(geo,mat);pts.frustumCulled=false;
  const scene=new THREE.Scene();scene.add(pts);
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10);

  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:!BLOOM,powerPreference:'high-performance'});
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  renderer.toneMapping=THREE.NoToneMapping;
  if(BLOOM)renderer.setClearColor(new THREE.Color().setRGB(10/255,10/255,11/255,THREE.LinearSRGBColorSpace),1);
  else renderer.setClearColor(0x000000,0);

  let composer=null,bloom=null;
  if(BLOOM){
    try{
      const [{EffectComposer},{RenderPass},{UnrealBloomPass},{OutputPass}]=await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),import('three/addons/postprocessing/OutputPass.js')]);
      composer=new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene,cam));
      bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.42,.35,.9);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }catch(e){console.warn('bloom unavailable',e);composer=null;BLOOM=false}
  }

  function size(){
    const r=canvas.getBoundingClientRect(),W=Math.max(1,r.width),H=Math.max(1,r.height);
    renderer.setSize(W,H,false);if(composer)composer.setSize(W,H);
    cam.left=-W/2;cam.right=W/2;cam.top=H/2;cam.bottom=-H/2;cam.updateProjectionMatrix();
    const sh=slot.getBoundingClientRect().height;
    U.uAmp.value=sh*.46;U.uHalfW.value=W/2;
    /* about 110 px per second of audio, keeping the visible window under the cut version's length so the loop seam is off-screen */
    U.uPPS.value=W/Math.min(15,Math.max(7,W/110));
  }
  size();
  new ResizeObserver(()=>{if(dead)return;size();if(!raf)draw(performance.now(),0)}).observe(canvas);

  let dead=false,head=.8,c=U.uC.value,play=.35,raf=0,last=performance.now(),lastLabel=0,vis=true,first=true;
  const render=()=>composer?composer.render():renderer.render(scene,cam);
  const wrap=(v,p)=>((v%p)+p)%p;
  function draw(now,dt){
    const tgt=AB.mode==='cut'?1:0;
    c+=(tgt-c)*(1-Math.exp(-dt*3.2));if(Math.abs(tgt-c)<.001)c=tgt;
    play+=((AB.playing?1:.35)-play)*(1-Math.exp(-dt*6));
    const v=AB.playing?1:.45;
    if(tgt===1)head=toSrc(wrap(toOut(head)+dt*v,TO));else head=wrap(head+dt*v,T);
    const at=AB.srcTime();
    if(at!=null){let diff=at-head;if(diff>T/2)diff-=T;if(diff<-T/2)diff+=T;head=Math.abs(diff)>.3?at:wrap(head+diff*.12,T)}
    U.uHead.value=(1-c)*head+c*toOut(head);U.uC.value=c;U.uPlay.value=play;U.uTime.value=now/1000;
    render();
    if(now-lastLabel>100){lastLabel=now;nowt.textContent=AB.fmt(tgt?toOut(head):head,true)}
    if(first){first=false;if(d.classList.contains('no-gl'))return stop();window.__ready=true;d.classList.add('gl-ready')}
  }
  let lastDraw=0;
  function frame(now){
    raf=0;if(dead)return;
    const settled=!AB.playing&&Math.abs((AB.mode==='cut'?1:0)-c)<.002;
    if(!(settled&&now-lastDraw<31)){const dt=Math.min((now-last)/1000,.1);last=now;lastDraw=now;draw(now,dt)}
    if(vis&&!document.hidden&&!dead)raf=requestAnimationFrame(frame);
  }
  function kick(){if(!raf&&vis&&!document.hidden&&!dead){last=performance.now();raf=requestAnimationFrame(frame)}}
  function stop(){dead=true;cancelAnimationFrame(raf);raf=0;renderer.dispose()}
  new IntersectionObserver(es=>{vis=es[0].isIntersecting;if(vis)kick()},{rootMargin:'60px 0px'}).observe(slot);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)kick()});
  draw(performance.now(),0);
  kick();
}
