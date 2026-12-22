import * as THREE from 'three'
import {G,Env,fs,fsMat,TIMES} from './env.js'
import {loadTerrain,Terrain,cragMap} from './terrain.js'
import {Grass} from './grass.js'
import {Forest} from './forest.js'
import {Waves,Wake,Water} from './water.js'
import {buildTown} from './town.js'
import {Boat} from './boat.js'
import {Rocks} from './rocks.js'
import {prog} from './bin.js'
import {LITE,OK,TOUCH,ROOT,REV} from './device.js'
import {touchUI} from './touch.js'
const $=s=>document.querySelector(s),cv=$('#c'),say=t=>$('#lp').textContent=t,Q=new URLSearchParams(location.search)
const r=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',reversedDepthBuffer:REV});r.autoClear=true;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=THREE.NoToneMapping;r.info.autoReset=false
if(!OK){say('This scene needs a newer browser or graphics chip. On iPhone, use iOS 16.4 or later.');throw Error('unsupported device')}
cv.addEventListener('webglcontextlost',()=>{const d=document.createElement('button');d.id='lost';d.textContent='The graphics stopped. Tap to reload.';d.onclick=()=>location.reload();document.body.append(d)})
const tick=setInterval(()=>{const t=prog.total,g=prog.got;$('#pc').textContent=t&&g<t?`${(g/1e6).toFixed(0)} of ${(t/1e6).toFixed(0)} MB`:''},200)
addEventListener('unhandledrejection',e=>say('Loading failed. Check your connection and reload the page. ('+(e.reason?.message||e.reason)+')'))
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(52,1,.12,90000)
const tl=new THREE.TextureLoader(),tx=(f,srgb=true)=>{const t=tl.load(ROOT+'/tex/'+f+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=LITE?4:8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
const tex={rock:tx('rock_face_03_d'),rockN:tx('rock_face_03_n',false),sand:tx('gravelly_sand_d'),dirt:tx('forest_ground_04_d'),stucco:tx('white_stucco_d'),wood:tx('weathered_brown_planks_d'),wood2:tx('dark_wooden_planks_d'),roof:tx('grey_roof_01_d')}
const T=await loadTerrain();const env=new Env(r,scene,T);const times=Object.keys(TIMES);let ti=Math.max(0,times.indexOf(Q.get('t')||'gold'))
say('Loading sky');await env.set(times[ti])
const cr=cragMap(r),terr=new Terrain(T,tex,cr);scene.add(terr.mesh);const grass=new Grass(T,cr);scene.add(grass.mesh)
say('Planting trees from LiDAR');const forest=new Forest();await forest.load();scene.add(forest.group)
const rocks=new Rocks();await rocks.load(tl);scene.add(rocks.g);say('Building the resort');const town=await buildTown(T,tex,scene)
const boat=new Boat(tex);scene.add(boat.o)
const waves=new Waves(r),wake=new Wake(r),water=new Water(r,waves,wake,T,tex);scene.add(water.mesh)
const WINDS=[{n:'Light air',U:4.2},{n:'Fresh breeze',U:6.6},{n:'Strong breeze',U:9.5}];let wi=+(Q.get('w')??1);const W={dir:-.60,U:0}
const wind=()=>{W.U=WINDS[wi].U;waves.setWind(W.U*.92,W.dir+Math.PI,5200)};wind()
const applyTime=()=>{const N=TIMES[times[ti]];town.M.lamp.emissiveIntensity=N.night*9;post.uniforms.uEx.value=N.exposure}
// post: bloom, filmic curve, dither
let hdr;const bl=[];const RV=`const bool RV=${r.capabilities.reversedDepthBuffer};`;const post=fsMat(RV+`uniform sampler2D uT,uB0,uB1,uB2,uAO;uniform highp sampler2D uD;uniform mat4 uPI;uniform float uEx,uTime;uniform vec2 uR;out vec4 o;
  vec3 agx(vec3 c){const mat3 a=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 b=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
    c=a*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
    float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.52));c=l*0.+mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.22);return clamp(b*c,0.,1.);}
  void main(){vec3 c=texture(uT,vUv).rgb;vec2 px=1./uR; {vec3 l=max(c,0.)/(1.+max(c,0.)),m=vec3(0);for(int i=0;i<4;i++){vec3 q=texture(uT,vUv+px*(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))).rgb;m+=q/(1.+q);}l=clamp(l+(l-m*.25)*.32,0.,.985);c=l/(1.-l);}
    {float dz=textureLod(uD,vUv,0.).r;vec4 q=uPI*vec4(vUv*2.-1.,RV?dz:dz*2.-1.,1.);float z=-q.z/q.w;float s=0.,w=0.;vec2 e=2./uR;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 a=textureLod(uAO,vUv+(vec2(i,j)-.5)*e,0.).rg;float k=exp(-abs(a.y-z)/(z*.02+.02));s+=a.x*k;w+=k;}float ao=w>.01?s/w:1.;ao=mix(ao,1.,smoothstep(500.,1500.,z));c*=mix(vec3(ao),vec3(1.),vec3(.10,.07,.05));}
    vec3 b=texture(uB0,vUv).rgb*.4+texture(uB1,vUv).rgb*.35+texture(uB2,vUv).rgb*.25;c=mix(c,b,.055);
    vec2 q=vUv-.5;c*=1.-dot(q,q)*.38;c=agx(c*uEx*2.35);
    float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))))-.5;o=vec4(c+n/200.,1.);}`,{uAO:{value:null},uD:{value:null},uPI:{value:new THREE.Matrix4()},uT:{value:null},uB0:{value:null},uB1:{value:null},uB2:{value:null},uEx:{value:1},uTime:G.uTime,uR:{value:new THREE.Vector2()}})
const aoM=fsMat(RV+`uniform highp sampler2D uD;uniform mat4 uPI,uP;uniform vec2 uS;out vec4 o;
  vec3 vp(vec2 u){float d=textureLod(uD,u,0.).r;vec4 q=uPI*vec4(u*2.-1.,RV?d:d*2.-1.,1.);return q.xyz/q.w;}
  void main(){float dc=textureLod(uD,vUv,0.).r;if(RV?dc<=1e-7:dc>=1.){o=vec4(1.,1e5,0,1);return;}vec3 p=vp(vUv);float z=-p.z;vec2 e=1./uS;vec3 a=vp(vUv+vec2(e.x,0))-p,a2=p-vp(vUv-vec2(e.x,0)),b=vp(vUv+vec2(0,e.y))-p,b2=p-vp(vUv-vec2(0,e.y));if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;vec3 n=normalize(cross(a,b));
    float R=clamp(z*.035,.32,7.);float s=0.;float rnd=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;vec2 rs=R*vec2(uP[0][0],uP[1][1])*.5/z;
    for(int i=0;i<${LITE?8:14};i++){float t=(float(i)+.5)/${LITE?8:14}.;float an=rnd+float(i)*2.3999632;vec3 q=vp(vUv+vec2(cos(an),sin(an))*rs*t)-p;float l=length(q)+1e-4;s+=max(dot(q,n)/l-.09,0.)*smoothstep(R*1.6,R*.35,l);}
    o=vec4(clamp(1.-s*2.35/${LITE?8:14}.,0.,1.),z,0.,1.);}`,{uD:{value:null},uPI:{value:new THREE.Matrix4()},uP:{value:new THREE.Matrix4()},uS:{value:new THREE.Vector2()}})
let aoT;
const down=fsMat(`uniform sampler2D uT;uniform vec2 uP;out vec4 o;void main(){vec3 s=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=min(texture(uT,vUv+vec2(i,j)*uP).rgb,vec3(24.));o=vec4(s/9.,1.);}`,{uT:{value:null},uP:{value:new THREE.Vector2()}})
let first=true;let scale=+(Q.get('s')||0),auto=!scale,W0=0,H0=0;const MP=LITE?1.05e6:2.3e6,SMIN=LITE?.6:.7,SLOW=LITE?36:27,FAST=LITE?24:19;if(auto)scale=1
function resize(){const w=innerWidth,h=innerHeight,p=devicePixelRatio;const base=Math.min(p,Math.sqrt(MP/(w*h))*1.0);const k=base*scale;W0=Math.round(w*k);H0=Math.round(h*k);r.setPixelRatio(1);r.setSize(W0,H0,false);cam.aspect=w/h;if(first)cam.fov=w<h?62:52;cam.updateProjectionMatrix()
  hdr?.dispose();hdr=new THREE.WebGLRenderTarget(W0,H0,{type:THREE.HalfFloatType,samples:4,depthTexture:null});hdr.depthTexture=new THREE.DepthTexture(W0,H0,THREE.FloatType);bl.splice(0).forEach(b=>b.dispose());for(const d of [4,12,36])bl.push(new THREE.WebGLRenderTarget(Math.ceil(W0/d),Math.ceil(H0/d),{type:THREE.HalfFloatType,depthBuffer:false}));water.size(W0,H0);aoT?.dispose();aoT=new THREE.WebGLRenderTarget(W0>>1,H0>>1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});post.uniforms.uR.value.set(W0,H0)}
addEventListener('resize',resize);resize();applyTime()
// input
const K={},inp={};let mode=Q.get('v')||'chase',yaw=0,pit=0,zoom=innerWidth<innerHeight?21:15,hide=false,snd=null;const fly={p:new THREE.Vector3(),y:0,x:0}
const setMode=m=>{if(m==='fly'){fly.p.copy(cam.position);const e=new THREE.Euler().setFromQuaternion(cam.quaternion,'YXZ');fly.y=e.y;fly.x=e.x}mode=m;yaw=0;pit=0;ui?.mode(m)}
let ui=null;const nextTime=()=>{ti=(ti+1)%times.length;env.set(times[ti]).then(applyTime)},nextWind=()=>{wi=(wi+1)%3;wind()}
const act={view:()=>{const m=['chase','helm','bow','fly'];setMode(m[(m.indexOf(mode)+1)%4])},time:nextTime,wind:nextWind,sound:b=>{sound();b.classList.toggle('on',!!snd)}}
if(TOUCH)ui=touchUI(K,act);else addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!ui)ui=touchUI(K,act)})
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;K[e.code]=1;const c=e.code;if(e.repeat)return
  if(c==='Digit1')setMode('helm');if(c==='Digit2')setMode('bow');if(c==='Digit3')setMode('chase');if(c==='Digit4')setMode('fly')
  if(c==='KeyT')nextTime();if(c==='KeyV')nextWind();if(c==='KeyM')sound();if(c==='KeyF')$('#fps').style.display=$('#fps').style.display==='block'?'none':'block'
  if(c==='KeyH'){hide=!hide;$('#hud').classList.toggle('off',hide);$('#help').classList.toggle('off',hide)}if(c.startsWith('Arrow')||c==='Space')e.preventDefault()})
addEventListener('keyup',e=>K[e.code]=0);addEventListener('blur',()=>{for(const k in K)K[k]=0})
const pts=new Map();const zoomBy=k=>{if(mode==='chase')zoom=Math.max(7,Math.min(90,zoom*k));else cam.fov=Math.max(18,Math.min(75,cam.fov*Math.pow(k,.6)));cam.updateProjectionMatrix()}
cv.addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId)});for(const n of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(n,e=>pts.delete(e.pointerId))
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1]
  if(pts.size>1){const q=[...pts].find(([i])=>i!==e.pointerId)[1],a=Math.hypot(p[0]-q[0],p[1]-q[1]),b=Math.hypot(e.clientX-q[0],e.clientY-q[1]);p[0]=e.clientX;p[1]=e.clientY;if(a>10&&b>10)zoomBy(a/b);return}
  p[0]=e.clientX;p[1]=e.clientY;const k=e.pointerType==='touch'?1.5:1;if(mode==='fly'){fly.y-=dx*.0028*k;fly.x=Math.max(-1.5,Math.min(1.5,fly.x-dy*.0028*k))}else{yaw-=dx*.004*k;pit=Math.max(-1.1,Math.min(1.2,pit-dy*.003*k))}})
cv.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(e.deltaY*.001))},{passive:false})
function sound(){if(snd){snd.close();snd=null;return}const c=snd=new AudioContext(),n=c.createBuffer(2,c.sampleRate*6,c.sampleRate);for(let ch=0;ch<2;ch++){const d=n.getChannelData(ch);let b=0;for(let i=0;i<d.length;i++){b=.985*b+(Math.random()*2-1)*.12;d[i]=b}}
  const v=(f,q,g,lf,ld)=>{const s=c.createBufferSource();s.buffer=n;s.loop=true;s.playbackRate.value=.8+Math.random()*.4;const F=c.createBiquadFilter();F.type='bandpass';F.frequency.value=f;F.Q.value=q;const a=c.createGain();a.gain.value=g;const o=c.createOscillator(),og=c.createGain();o.frequency.value=lf;og.gain.value=g*ld;o.connect(og).connect(a.gain);o.start();s.connect(F).connect(a).connect(c.destination);s.start()};v(420,.5,.55,.13,.4);v(1100,.9,.55,.41,.75);v(1900,1.2,.35,.67,.8);v(210,.7,.7,.07,.5)}
const cp=new THREE.Vector3(),ct=new THREE.Vector3(),tmp=new THREE.Vector3(),qd=new THREE.Quaternion(),eu=new THREE.Euler(0,0,0,'YXZ')
function camera(dt){const b=boat;
  if(mode==='fly'){const s=(K.ShiftLeft||K.ShiftRight?120:28)*dt,f=tmp.set(-Math.sin(fly.y)*Math.cos(fly.x),Math.sin(fly.x),-Math.cos(fly.y)*Math.cos(fly.x));if(K.KeyW||K.ArrowUp)fly.p.addScaledVector(f,s);if(K.KeyS||K.ArrowDown)fly.p.addScaledVector(f,-s);const rx=Math.cos(fly.y),rz=-Math.sin(fly.y);if(K.KeyD||K.ArrowRight){fly.p.x+=rx*s;fly.p.z+=rz*s}if(K.KeyA||K.ArrowLeft){fly.p.x-=rx*s;fly.p.z-=rz*s}if(K.KeyE||K.Space)fly.p.y+=s;if(K.KeyQ)fly.p.y-=s
    fly.p.y=Math.max(fly.p.y,Math.max(.8,Math.abs(fly.p.x)<4000&&Math.abs(fly.p.z)<4000?T.height(fly.p.x,fly.p.z)+1.7:0));cam.position.copy(fly.p);cam.quaternion.setFromEuler(eu.set(fly.x,fly.y,0));return}
  if(mode==='chase'){const a=b.psi+Math.PI+yaw+.42,e=.13+pit;ct.copy(b.pos);ct.y=2.6+zoom*.10;cp.set(ct.x+Math.cos(a)*Math.cos(e)*zoom,Math.max(.7,ct.y+Math.sin(e)*zoom-.3),ct.z+Math.sin(a)*Math.cos(e)*zoom);cam.position.lerp(cp,first?1:1-Math.exp(-dt*5));cam.up.set(0,1,0);cam.lookAt(ct)}
  else{const L=mode==='helm'?[-3.85,2.12,.42]:[2.35,2.15,-(b.sideS=(b.sideS??b.side)+(b.side-(b.sideS??b.side))*(1-Math.exp(-dt*1.5)))*.78];cam.position.copy(b.body.localToWorld(tmp.set(...L)));eu.set(pit-.03,-b.psi-Math.PI/2+yaw,0);cam.quaternion.setFromEuler(eu);qd.setFromAxisAngle(tmp.set(Math.cos(b.psi),0,Math.sin(b.psi)),b.heel*.30);cam.quaternion.premultiply(qd)}
  first=false}
let last=performance.now(),ft=16,acc=0,fr=0,hudT=0,frame=0;const S=window.__S={r,scene,cam,boat,env,water,wake,forest,terr,grass,rocks,times,setTime:async k=>{ti=times.indexOf(k);await env.set(k);applyTime()},town,waves,W,T,G,THREE,fly,setMode,get info(){return {W0,H0,scale,ft,calls:S.calls,tris:S.tris}},pause:false,set zoom(v){zoom=v},set yaw(v){yaw=v},set pit(v){pit=v},freeze:0}
const inv=new THREE.Matrix4()
function step(now){const raw=(now-last)/1000;last=now;const dt=Math.min(raw,.05);G.uTime.value+=dt;r.info.reset()
  const fl=mode==='fly';inp.left=!fl&&(K.KeyA||K.ArrowLeft);inp.right=!fl&&(K.KeyD||K.ArrowRight);inp.up=!fl&&K.KeyW;inp.down=!fl&&K.KeyS;inp.motor=!fl&&(K.ShiftLeft||K.ShiftRight)
  boat.update(dt,inp,W,waves,T,town.solids);camera(dt);cam.updateMatrixWorld()
  env.follow(tmp.set(boat.pos.x,4.5,boat.pos.z));waves.update(G.uTime.value);wake.update(dt,boat.pos.x,boat.pos.z,Math.cos(boat.psi),Math.sin(boat.psi),boat.u,boat.motor);water.u.uWk.value=wake.out.texture;water.u.uFm.value=wake.fa.texture;water.u.uBoat.value.copy(inv.copy(boat.body.matrixWorld).invert())
  terr.update(cam);rocks.update(cam);grass.update(cam);forest.update(cam);const half=LITE&&frame>4&&frame&1;r.shadowMap.autoUpdate=!half // phones refresh the mirror and the boat shadow every second frame
  if(!half){forest.forReflection(true);water.reflect(scene,cam,[water.mesh,env.dome,grass.mesh,rocks.g]);forest.forReflection(false)}
  r.setRenderTarget(hdr);r.setClearColor(0,1);r.clear();r.render(scene,cam)
  let s=hdr.texture,sw=W0,sh=H0;for(const b of bl){down.uniforms.uT.value=s;down.uniforms.uP.value.set(1.4/sw,1.4/sh);fs.render(r,down,b);s=b.texture;sw=b.width;sh=b.height}
  {const u=aoM.uniforms;u.uD.value=hdr.depthTexture;u.uP.value.copy(cam.projectionMatrix);u.uPI.value.copy(cam.projectionMatrixInverse);u.uS.value.set(W0,H0);fs.render(r,aoM,aoT);const p=post.uniforms;p.uAO.value=aoT.texture;p.uD.value=hdr.depthTexture;p.uPI.value.copy(cam.projectionMatrixInverse)}
  post.uniforms.uT.value=hdr.texture;bl.forEach((b,i)=>post.uniforms['uB'+i].value=b.texture);fs.render(r,post,null)
  S.calls=r.info.render.calls;S.tris=r.info.render.triangles
  if(raw<.25&&frame>20)ft+=(raw*1000-ft)*.05;fr++;frame++
  // resolution follows the measured frame time, with a wide dead band so it does not hunt
  if(auto&&frame>90&&fr>75&&!document.hidden){fr=0;const o=scale;if(ft>SLOW&&scale>SMIN)scale=Math.max(SMIN,scale*.9);else if(ft<FAST&&scale<1)scale=Math.min(1,scale*1.07);if(o!==scale)resize()}
  hudT+=dt;if(hudT>.25){hudT=0;const brg=((boat.psi*180/Math.PI+90)%360+360)%360;$('#hud').innerHTML=`<b>${(boat.u*1.944).toFixed(1)}</b> knots<br>Heading ${String(Math.round(brg)).padStart(3,'0')}° &nbsp; Wind ${Math.round(W.U*1.944)} kn &nbsp; ${TIMES[times[ti]].name}${boat.flap>.25&&boat.power>.4?'<br>Too close to the wind. Turn away.':''}`;$('#fps').textContent=`${Math.round(1000/ft)} fps  ${W0} x ${H0}  ${(S.tris/1e6).toFixed(1)} M triangles  ${S.calls} draws`}
}
S.step=step
function loop(now){requestAnimationFrame(loop);if(!S.pause)step(now)}
clearInterval(tick);$('#pc').textContent='';say('Setting sail');step(performance.now());requestAnimationFrame(loop);$('#load').style.opacity=0;setTimeout(()=>$('#load').remove(),1500);setTimeout(()=>{if(!hide)$('#help').style.opacity=.0},20000);document.title="Lake Coeur d'Alene"
