// Smallest working use of the water: open lake, sky, boat and wake. No terrain, trees or town.
// Files it needs: src/{water,env,boat,build,bin,device}.js, public/data/{sky,env}_*, two textures. Get them with: node get-data.mjs --water
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {G,Env,fs,fsMat,TIMES} from '../src/env.js'
import {Waves,Wake,Water} from '../src/water.js'
import {Boat} from '../src/boat.js'

const Q=new URLSearchParams(location.search),canvas=document.querySelector('#c')
const r=new THREE.WebGLRenderer({canvas,antialias:false,reversedDepthBuffer:true});r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=THREE.NoToneMapping
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,1,.12,90000),ctl=new OrbitControls(cam,canvas);ctl.maxPolarAngle=1.52;ctl.minDistance=6;ctl.maxDistance=120

// Stand-in for the terrain: a flat lake bed 30 m down, everywhere. Swap in your own height map here
// (red channel = metres above water, covering 8192 x 8192 m centred on the origin) to get shores, shallows and shadows.
const flat=new THREE.DataTexture(new Float32Array([-30]),1,1,THREE.RedFormat,THREE.FloatType);flat.needsUpdate=true
G.uH0.value=flat
const T={dsm:flat,h1:flat,height:()=>-30}

const tl=new THREE.TextureLoader(),tx=f=>{const t=tl.load(`/tex/${f}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t}
const tex={sand:tx('gravelly_sand_d'),wood2:tx('dark_wooden_planks_d')}
const key=TIMES[Q.get('t')]?Q.get('t'):'gold',env=new Env(r,scene,T);await env.set(key)   // day, gold or sunset
const boat=new Boat(tex);boat.pos.set(0,0,0);scene.add(boat.o)
const waves=new Waves(r),wake=new Wake(r),water=new Water(r,waves,wake,T,tex);scene.add(water.mesh)
const wind={dir:-.6,U:+(Q.get('wind')||6.6)}                    // direction the wind blows toward (radians), speed in m/s
waves.setWind(wind.U*.92,wind.dir+Math.PI,5200)                 // the last number is the fetch in metres: larger = longer waves

// The scene is linear HDR, so it needs a tone curve at the end. main.js has the full version with bloom and ambient occlusion.
let hdr;const tone=fsMat('uniform sampler2D uT;uniform float uE;out vec4 o;void main(){vec3 c=texture(uT,vUv).rgb*uE;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}',{uT:{value:null},uE:{value:1.1*TIMES[key].exposure}})
function resize(){const w=innerWidth,h=innerHeight,k=Math.min(devicePixelRatio,Math.sqrt(2.3e6/(w*h))),W=Math.round(w*k),H=Math.round(h*k);r.setPixelRatio(1);r.setSize(W,H,false);cam.aspect=w/h;cam.updateProjectionMatrix();hdr?.dispose();hdr=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});water.size(W,H)}
addEventListener('resize',resize);resize()

const K={};addEventListener('keydown',e=>K[e.code]=1);addEventListener('keyup',e=>K[e.code]=0)
const at=new THREE.Vector3(),old=new THREE.Vector3();cam.position.set(-13,5,11);ctl.target.set(0,2.5,0)
let last=performance.now()
function step(now){const dt=Math.min(Math.max((now-last)/1000,0),.05);last=now;G.uTime.value+=dt
  boat.update(dt,{left:K.KeyA,right:K.KeyD,up:K.KeyW,down:K.KeyS,motor:K.ShiftLeft},wind,waves,T,[])
  at.set(boat.pos.x,2.5,boat.pos.z);cam.position.add(at).sub(old.lengthSq()?old:at);ctl.target.copy(at);old.copy(at);ctl.update();cam.updateMatrixWorld()
  env.follow(at)                                                // keeps the shadow map around the boat
  waves.update(G.uTime.value)                                   // GPU wave FFT
  wake.update(dt,boat.pos.x,boat.pos.z,Math.cos(boat.psi),Math.sin(boat.psi),boat.u,boat.motor)
  water.u.uWk.value=wake.out.texture;water.u.uFm.value=wake.fa.texture;water.u.uBoat.value.copy(boat.body.matrixWorld).invert()
  water.reflect(scene,cam,[water.mesh,env.dome])                // mirror pass: hide what must not reflect
  r.setRenderTarget(hdr);r.setClearColor(0,1);r.clear();r.render(scene,cam)
  tone.uniforms.uT.value=hdr.texture;fs.render(r,tone,null)}
window.__S={r,step,boat,info:{},set pause(v){paused=v}};let paused=false
r.setAnimationLoop(t=>{if(!paused)step(t)})
