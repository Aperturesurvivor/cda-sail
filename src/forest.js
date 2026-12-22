import * as THREE from 'three'
import {G,HAZE,hazeUniforms} from './env.js'
import {bin,bcTex} from './terrain.js'
import {get} from './bin.js'
import {LITE,ROOT} from './device.js'
export class Forest{
  constructor(){this.group=new THREE.Group();this.u={uSharp:{value:1},uMax:{value:1e9}}}
  async load(){
    const X=LITE?'etc':'bc7',TW=LITE?1536:3072,TH=TW/2
    const [ja,ba,bn]=await Promise.all([get(ROOT+'/data/trees.json'),bin('/data/tree_a.'+X),bin('/data/tree_n.'+X)])
    const F=LITE?THREE.RGBA_ETC2_EAC_Format:THREE.RGBA_BPTC_Format,ta=bcTex(ba,0,F,ja.n,TW,TH,16,true),hn=bn.byteLength<ba.byteLength/2?2:1,tn=bcTex(bn,0,F,ja.n,TW/hn,TH/hn,16,false);ta.anisotropy=tn.anisotropy=LITE?2:4
    const dims=ja.m.map(m=>new THREE.Vector2(...m))
    this.mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.DoubleSide,alphaToCoverage:true,uniforms:{...hazeUniforms(),...this.u,tA:{value:ta},tN:{value:tn},uDim:{value:dims}},
      vertexShader:`in vec4 aP;in vec4 aU;uniform vec2 uDim[${ja.n}];uniform float uTime;out vec3 vP;out vec4 vT;flat out vec4 vL;out vec3 vR;out vec3 vUp;out vec3 vF;
      void main(){int l=int(aU.x*255.+.5);vec2 dm=uDim[l]*aP.w;if(l==8&&aP.w<4.5)dm*=1.35;vec3 c=aP.xyz;vec3 v=cameraPosition-(c+vec3(0.,aP.w*.5,0.));float hd=length(v.xz);float el=atan(v.y,hd)*57.29578;
        float row=step(17.5+(aU.w-.5)*8.,el);float az=atan(-v.z,v.x)-aU.y*6.2831853;float f=fract(az/6.2831853+1.)*8.;float f0=floor(f);float w=smoothstep(.30,.70,f-f0);
        vec3 fh=vec3(v.x,0.,v.z)/max(hd,.01);vec3 r=vec3(fh.z,0.,-fh.x);float e=row*.6108652;vec3 up=vec3(0.,cos(e),0.)-fh*sin(e);
        vec2 q=position.xy;float sway=sin(uTime*1.3+aU.w*40.+c.x*.03)*.0035*aP.w*q.y*q.y;
        vec3 mid=c+vec3(0.,dm.y*.5,0.);vec3 p=mid+r*(q.x*dm.x+sway)+up*((q.y-.5)*dm.y);
        vP=p;vR=r;vUp=up;vF=fh*cos(e)+vec3(0.,sin(e),0.);vec2 t=vec2(q.x+.5,q.y);t=mix(vec2(.003,.002),vec2(.997,.998),t);
        vT=vec4((mod(f0,8.)+t.x)/8.,(row+1.-t.y)/2.,(mod(f0+1.,8.)+t.x)/8.,q.y);vL=vec4(float(l),w,aU.z,aU.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`precision highp float;precision highp sampler2DArray;in vec3 vP;in vec4 vT;flat in vec4 vL;in vec3 vR;in vec3 vUp;in vec3 vF;out vec4 o;uniform sampler2DArray tA,tN;uniform float uSharp;`+HAZE+`
      void main(){ if(vP.y<uClipY)discard;
        float d=distance(cameraPosition,vP);vec3 u0=vec3(vT.xy,vL.x),u1=vec3(vT.zy,vL.x);vec4 a=texture(tA,u0),n=texture(tN,u0);
        if(vL.y>.01&&d<900.){a=mix(a,texture(tA,u1),vL.y);n=mix(n,texture(tN,u1),vL.y);}
        vec2 g=fwidth(vT.xy)*vec2(${TW}.,${TH}.);float lod=max(0.,log2(max(g.x,g.y)));float al=a.a*(1.+lod*.17);
        if(uSharp>.5)al=clamp((al-.42)/max(fwidth(al),.08)+.5,0.,1.);if(al<(uSharp>.5?.02:.45))discard;
        vec3 q=n.xyz*2.-1.;vec3 N=normalize(vR*q.x+vUp*q.y+vF*q.z);vec3 c=a.rgb/6.;float tint=vL.z;float lu=dot(c,vec3(.3,.5,.2));if(vL.x>7.5&&vL.x<8.5)c=lu*mix(vec3(1.35,1.75,.62),vec3(1.9,1.55,.72),tint)*1.5;else c=mix(vec3(lu)*vec3(1.08,1.02,.80),c,.66);
        c*=mix(vec3(.80,.88,.92),vec3(1.14,1.10,.92),tint)*(.82+.36*vL.w);
        float ao=n.a;float hf=vT.w;ao*=mix(.45,1.,smoothstep(0.,.55,hf));
        float vis=sunVis(vP+vec3(0.,1.5,0.));vec3 V=normalize(cameraPosition-vP);
        float nl=dot(N,uSun);float df=clamp((nl+.25)/1.25,0.,1.);float tr=pow(max(dot(-V,uSun),0.),4.)*.9+max(-nl,0.)*.22;
        vec3 sun=uSunCol*.3183*vis*(df*mix(.12,1.,ao)+tr*vec3(.9,1.05,.45)*ao);
        vec3 amb=mix(uGround*1.4,mix(uSkyHor,uSkyTop,.6),N.y*.5+.5)*.9*ao;
        vec3 col=c*(sun+amb);
        o=vec4(aerial(col,vP),uSharp>.5?al:1.);}`})
    this.quad=new THREE.BufferAttribute(new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0]),3)
    this.chunks=[];await Promise.all([this.set('near',[1e9]),this.set('far',[1e9])])
  }
  async set(name){
    const [j,f,u]=await Promise.all([get(`${ROOT}/data/${name}.json`),bin(`/data/${name}.f32`),bin(`/data/${name}.u8`)])
    for(const [cx,cz,i,n,y0,y1] of j.c){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',this.quad);g.setIndex([0,1,2,0,2,3])
      g.setAttribute('aP',new THREE.InstancedBufferAttribute(new Float32Array(f,i*16,n*4),4));g.setAttribute('aU',new THREE.InstancedBufferAttribute(new Uint8Array(u,i*4,n*4),4,true))
      const s=j.size,x=(cx+.5)*s,z=(cz+.5)*s;const m=new THREE.Mesh(g,this.mat);m.position.set(0,0,0);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(x,(y0+y1)/2,z),Math.hypot(s*.71,(y1-y0)/2)+12)
      g.instanceCount=n;m.matrixAutoUpdate=false;this.group.add(m);this.chunks.push({m,g,x,z,s,n,near:name==='near'})}
  }
  // front-to-back order and distance thinning (trees inside a chunk are stored in random order)
  update(cam,q=1){for(const c of this.chunks){const dx=Math.max(Math.abs(cam.position.x-c.x)-c.s/2,0),dz=Math.max(Math.abs(cam.position.z-c.z)-c.s/2,0),d=Math.hypot(dx,dz);c.d=d;c.m.renderOrder=8+Math.min(d/4000,3)
      const f=LITE?(c.near?Math.min(1,Math.max(.4,1.3-d/2200)):Math.min(1,Math.max(.3,1.2-d/6000))):c.near?1:Math.min(1,Math.max(.25,1.35-d/7000));c.full=Math.ceil(c.n*Math.min(1,f*q));c.g.instanceCount=c.full}}
  forReflection(on){this.u.uSharp.value=on?0:1;for(const c of this.chunks){c.g.instanceCount=on?Math.ceil(c.full*(LITE?(c.d<300?.7:.3):c.d<500?1:c.d<1500?.7:.4)):c.full}}
}
