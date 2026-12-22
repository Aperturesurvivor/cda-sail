// Shared uniforms, sky, haze, sun shadow heights and material patching.
import * as THREE from 'three'
import {get} from './bin.js'
import {LITE,FLIN,ROOT} from './device.js'
export const G={
  uTime:{value:0},uSun:{value:new THREE.Vector3(0,1,0)},uSunCol:{value:new THREE.Color()},uSkyTop:{value:new THREE.Color()},uSkyHor:{value:new THREE.Color()},uGround:{value:new THREE.Color()},
  uHaze:{value:new THREE.Color()},uHazeSun:{value:new THREE.Color()},uHazeK:{value:1},uShA:{value:null},uShB:{value:null},uSky:{value:null},uSkyK:{value:1},uSkyRot:{value:0},uSkyGain:{value:1},uNight:{value:0},uH0:{value:null},uClipY:{value:-1e4}
}
export const HAZE=`
uniform vec3 uSun,uSunCol,uSkyTop,uSkyHor,uGround,uHaze,uHazeSun; uniform float uHazeK,uTime,uNight,uClipY; uniform sampler2D uShA,uShB;
float shH(vec2 p,out float soft){ vec2 a=abs(p); if(max(a.x,a.y)<4060.){soft=1.6;return texture(uShA,p/8192.+.5).r;} soft=9.; if(max(a.x,a.y)<16000.)return texture(uShB,p/32768.+.5).r; return -1e3; }
float sunVis(vec3 p){ float s; float h=shH(p.xz,s); return smoothstep(-s,s*1.4,p.y-h); }
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 aerial(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; 
  float hf=exp(-max(p.y+cameraPosition.y,0.)*.0006);
  vec3 e=exp(-d*uHazeK*hf*vec3(1.9e-5,3.1e-5,5.6e-5)); float mu=max(dot(v,uSun),0.);
  return c*e+mix(uHaze,uHazeSun,pow(mu,6.)*.8)*(1.-e); }
`
export const hazeUniforms=()=>{const o={};for(const k of ['uSun','uSunCol','uSkyTop','uSkyHor','uGround','uHaze','uHazeSun','uHazeK','uTime','uNight','uShA','uShB','uClipY'])o[k]=G[k];return o}
// uneven colour, rain streaks and fine grain; strength k, scale s (cycles per metre)
const WEATHER=(k,s)=>`#include <metalnessmap_fragment>
  {vec3 q=vLP*${s.toFixed(2)};float px=length(fwidth(q));float a=vn(q*.35)*.5+vn(q*1.3)*.3+vn(q*vec3(3.1,.35,3.1))*.2;float b=vn(q*9.)*.6+vn(q*27.)*.4;b=mix(.5,b,clamp(1.2-px*14.,0.,1.));
  diffuseColor.rgb*=1.+${k.toFixed(2)}*((a-.5)*.62+(b-.5)*.22);diffuseColor.rgb*=mix(vec3(1.),vec3(.90,.86,.78),${k.toFixed(2)}*smoothstep(.45,.75,a)*.55);roughnessFactor=clamp(roughnessFactor*(1.+${k.toFixed(2)}*((a-.5)*.7+(b-.5)*.5)),.04,1.);}`
const DL=THREE.ShaderChunk.lights_fragment_begin
// Patch a standard material: height-field sun shadows + aerial perspective. extra(shader) for more edits.
export function patch(m,extra,key=''){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,hazeUniforms())
    s.vertexShader='varying vec3 vWP;varying vec3 vLP;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 wp_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wp_=instanceMatrix*wp_;
      #endif
      vWP=(modelMatrix*wp_).xyz;vLP=transformed;`)
    let f=DL.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/g,'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=SUNVIS;')
    s.fragmentShader='varying vec3 vWP;varying vec3 vLP;\n'+HAZE+(m.userData.noHF?'#define SUNVIS 1.\n':'#define SUNVIS sunVis(vWP)\n')+s.fragmentShader.replace('#include <lights_fragment_begin>',f).replace('#include <metalnessmap_fragment>',m.userData.clean?'#include <metalnessmap_fragment>':WEATHER(m.userData.gr??1,m.userData.gs??1)).replace('#include <fog_fragment>','gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWP);').replace('#include <clipping_planes_fragment>','if(vWP.y<uClipY)discard;')
    extra&&extra(s)
  }
  m.customProgramCacheKey=()=>'p'+key+(m.userData.noHF?1:0)+'_'+(m.userData.clean?1:0)+(m.userData.gr??1)+'_'+(m.userData.gs??1)
  return m
}
export const std=(o,extra,key)=>patch(new THREE.MeshStandardMaterial(o),extra,key)

export class FS{ // fullscreen pass helper
  constructor(){this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.m=new THREE.Mesh(g);this.m.frustumCulled=false;this.s=new THREE.Scene();this.s.add(this.m)}
  render(r,mat,rt){this.m.material=mat;r.setRenderTarget(rt);r.render(this.s,this.cam)}
}
export const fs=new FS()
export const fsMat=(frag,uniforms={},o={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,uniforms,vertexShader:'out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;in vec2 vUv;\n'+frag,...o})

export const SKYFN=`
uniform sampler2D uSky; uniform float uSkyK,uSkyRot,uSkyGain;
vec3 skyTex(vec3 d,float lod){ float el=asin(clamp(d.y,0.004,1.)); float az=(atan(d.z,d.x)+uSkyRot)/6.2831853;
  float u=fract(az); vec2 uv=vec2(u,el/1.5707963); vec3 t=textureLod(uSky,uv,lod).rgb; t=pow(t,vec3(2.2)); return uSkyGain*uSkyK*t/max(1.-t,vec3(.012)); }
`
export const skyUniforms=()=>({uSky:G.uSky,uSkyK:G.uSkyK,uSkyRot:G.uSkyRot,uSkyGain:G.uSkyGain})

export const TIMES={ // targetAz: compass bearing of the sun in degrees
  day:{name:'Midday',bearing:205,sun:5.4,gain:1.0,haze:.85,warm:[1,.94,.83],exposure:1.12,night:0},
  gold:{name:'Golden evening',bearing:262,sun:5.2,gain:1.55,haze:1.0,warm:[1,.76,.50],exposure:1.0,night:.35},
  sunset:{name:'Sunset',bearing:292,sun:1.5,gain:.40,haze:1.25,warm:[1,.50,.24],exposure:1.18,night:1}
}
export class Env{
  constructor(renderer,scene,data){
    this.r=renderer;this.scene=scene;this.data=data
    this.light=new THREE.DirectionalLight(0xffffff,3);scene.add(this.light,this.light.target)
    const L=this.light;L.castShadow=true;L.shadow.mapSize.setScalar(LITE?1536:2048);L.shadow.camera.left=-13;L.shadow.camera.right=13;L.shadow.camera.top=13;L.shadow.camera.bottom=-13;L.shadow.camera.near=1;L.shadow.camera.far=90;L.shadow.bias=-.005;L.shadow.normalBias=.06;L.shadow.radius=3
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
    this.dome=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthWrite:false,depthTest:true,uniforms:{...skyUniforms(),...hazeUniforms(),uInv:{value:new THREE.Matrix4()},uZ:{value:0}},
      vertexShader:'uniform mat4 uInv;uniform float uZ;out vec3 vD;void main(){vec4 a=uInv*vec4(position.xy,.5,1.);vD=a.xyz/a.w-cameraPosition;gl_Position=vec4(position.xy,uZ,1.);}',
      fragmentShader:'precision highp float;in vec3 vD;out vec4 o;'+HAZE+SKYFN+`
      void main(){vec3 d=normalize(vD);vec3 c=skyTex(d,0.);
        float h=exp(-max(d.y,0.)*26.*(1.4-.4*uHazeK)); c=mix(c,mix(uHaze,uHazeSun,pow(max(dot(d,uSun),0.),6.)*.8),h*.62);
        o=vec4(c,1.);}`}))
    this.dome.frustumCulled=false;this.dome.renderOrder=50
    this.dome.onBeforeRender=(r,s,cam)=>{this.dome.material.uniforms.uZ.value=cam.reversedDepth?0:1;this.dome.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)}
    scene.add(this.dome)
    this.pm=new THREE.PMREMGenerator(renderer)
    const mk=(n)=>new THREE.WebGLRenderTarget(n,n,{type:FLIN&&!LITE?THREE.FloatType:THREE.HalfFloatType,format:THREE.RedFormat,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter})
    this.shA=mk(LITE?1024:2048);this.shB=mk(LITE?512:1024);G.uShA.value=this.shA.texture;G.uShB.value=this.shB.texture
    // highest shadow-caster line for each cell: the sun is visible above this height
    this.shMat=fsMat(`uniform sampler2D uH;uniform vec2 uDir;uniform float uTan,uSize,uCell,uStart;out vec4 o;
      void main(){float h=-1e3;float s=uStart;for(int i=0;i<150;i++){vec2 p=vUv+uDir*s/uSize;if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))break;h=max(h,textureLod(uH,p,0.).r-s*uTan);s+=max(uCell,s*.028);}o=vec4(h,0,0,1);}`,{uH:{value:null},uDir:{value:new THREE.Vector2()},uTan:{value:1},uSize:{value:8192},uCell:{value:4},uStart:{value:5}})
    this.cache={}
  }
  async load(k){
    if(this.cache[k])return this.cache[k]
    const j=await get(`${ROOT}/data/sky_${k}.json`)
    const im=await createImageBitmap(await get(`${ROOT}/data/sky_${k}.webp`,'blob'),{imageOrientation:'flipY',colorSpaceConversion:'none'})
    const t=new THREE.Texture(im);t.flipY=false;t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true
    const half=new Uint16Array(await get(`${ROOT}/data/env_${k}.bin`,'arrayBuffer'))
    return this.cache[k]={j,t,half}
  }
  async set(k){
    const T=TIMES[k],{j,t,half}=await this.load(k);this.key=k;this.T=T
    const b=T.bearing*Math.PI/180,el=j.sunEl;const sd=new THREE.Vector3(Math.sin(b)*Math.cos(el),Math.sin(el),-Math.cos(b)*Math.cos(el))
    G.uSun.value.copy(sd);const wAz=Math.atan2(sd.z,sd.x);const rot=j.sunAz-wAz
    G.uSky.value=t;G.uSkyK.value=j.K;G.uSkyRot.value=rot;G.uSkyGain.value=T.gain;G.uNight.value=T.night
    const sc=new THREE.Color(...T.warm).multiplyScalar(T.sun);G.uSunCol.value.copy(sc)
    this.light.color.setRGB(...T.warm);this.light.intensity=T.sun;this.dir=sd
    // environment map: photographed sky above, lake and forest tone below, rotated to match
    const W=512,H=256,src=new Float32Array(W*H*4),f=THREE.DataUtils.fromHalfFloat;const hor=[0,0,0],top=[0,0,0];let hn=0,tn=0;const sunSide=[0,0,0];let sn=0
    const gr=[.030,.042,.040]
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const wx=(x+.5)/W*2*Math.PI;const sx=(((wx+rot)/(2*Math.PI)%1)+1)%1;const i=(y*W+Math.min(W-1,Math.floor(sx*W)))*3;const o=((H-1-y)*W+x)*4
      if(y<H/2){for(let c=0;c<3;c++){const v=Math.min(f(half[i+c]),j.K*14)*T.gain;src[o+c]=v;if(y>H*.44&&y<H*.49){let da=Math.abs(wx-((wAz+2*Math.PI)%(2*Math.PI)));da=Math.min(da,2*Math.PI-da);if(da<.5){sunSide[c]+=v;if(!c)sn++}else{hor[c]+=v;if(!c)hn++}}if(y<H*.3){top[c]+=v;if(!c)tn++}}}
      else{for(let c=0;c<3;c++)src[o+c]=0}
      src[o+3]=1}
    for(let c=0;c<3;c++){hor[c]/=hn;top[c]/=tn;sunSide[c]/=sn}
    const g=gr.map((v,c)=>v*((top[c]+hor[c])*1.5+T.sun*T.warm[c]*Math.sin(el)*.5)+top[c]*.05)
    for(let y=H/2;y<H;y++)for(let x=0;x<W;x++){const o=((H-1-y)*W+x)*4;for(let c=0;c<3;c++)src[o+c]=g[c]}
    const et=new THREE.DataTexture(Uint16Array.from(src,THREE.DataUtils.toHalfFloat),W,H,THREE.RGBAFormat,THREE.HalfFloatType);et.mapping=THREE.EquirectangularReflectionMapping;et.minFilter=et.magFilter=THREE.LinearFilter;et.needsUpdate=true
    this.envRT?.dispose();this.envRT=this.pm.fromEquirectangular(et);et.dispose();this.scene.environment=this.envRT.texture
    G.uSkyTop.value.setRGB(...top);G.uSkyHor.value.setRGB(...hor);G.uGround.value.setRGB(...g)
    G.uHaze.value.setRGB(hor[0]*.80,hor[1]*.88,hor[2]*1.0);G.uHazeSun.value.setRGB(...sunSide.map((v,c)=>v*.9));G.uHazeK.value=T.haze
    const u=this.shMat.uniforms;u.uDir.value.set(sd.x,sd.z).normalize();u.uTan.value=Math.tan(el)
    u.uH.value=this.data.dsm;u.uSize.value=8192;u.uCell.value=4;u.uStart.value=6;fs.render(this.r,this.shMat,this.shA)
    u.uH.value=this.data.h1;u.uSize.value=32768;u.uCell.value=16;u.uStart.value=40;fs.render(this.r,this.shMat,this.shB)
    this.r.setRenderTarget(null)
  }
  follow(p){this.light.target.position.copy(p);this.light.position.copy(p).addScaledVector(this.dir,45)}
}
