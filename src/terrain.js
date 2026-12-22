import * as THREE from 'three'
import {G,std,fs,fsMat} from './env.js'
import {bin} from './bin.js'
export {bin}
import {LITE,FLIN} from './device.js'
// Phones filter only 16-bit floats: heights go through a 65536-entry table there. The CPU keeps the compact source.
function hTex(q,sc,off){const n=Math.sqrt(q.length),hf=LITE||!FLIN;let f;if(hf){const lut=new Uint16Array(65536);for(let i=0;i<65536;i++)lut[i]=THREE.DataUtils.toHalfFloat(i/sc-off);f=new Uint16Array(q.length);for(let i=0;i<f.length;i++)f[i]=lut[q[i]]}else{f=new Float32Array(q.length);for(let i=0;i<f.length;i++)f[i]=q[i]/sc-off}
  const t=new THREE.DataTexture(f,n,n,THREE.RedFormat,hf?THREE.HalfFloatType:THREE.FloatType);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;t.q=q;return t}
export function bcTex(buf,n,fmt,layers=1,w=n,h=n,block=8,srgb=true){const m=[];let o=0,a=w,b=h;while(true){const s=Math.max(1,a>>2)*Math.max(1,b>>2)*block*layers;m.push({data:new Uint8Array(buf,o,s),width:a,height:b});o+=s;if(Math.min(a,b)<=4||o>=buf.byteLength)break;a>>=1;b>>=1}
  const t=layers>1?new THREE.CompressedArrayTexture(m,w,h,layers,fmt):new THREE.CompressedTexture(m,w,h,fmt);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=LITE?4:8;t.needsUpdate=true;return t}
export async function loadTerrain(say){
  const [h0,h1,h2,d,i0,i1,i2]=await Promise.all(['h0.bin','h1.bin','h2.bin','dsm.bin',...[0,1,2].map(i=>`img${i}.${LITE?'etc':'bc1'}`)].map(f=>bin('/data/'+f)))
  const T={h0:hTex(new Uint16Array(h0),150,40),h1:hTex(new Uint16Array(h1),40,40),h2:hTex(new Uint16Array(h2),30,200),dsm:hTex(new Uint16Array(d),150,40)}
  const F=LITE?THREE.RGB_ETC2_Format:THREE.RGB_S3TC_DXT1_Format,D=LITE?2:1;T.i0=bcTex(i0,8192/D,F);T.i1=bcTex(i1,4096/D,F);T.i2=bcTex(i2,2048/D,F);G.uH0.value=T.h0
  T.height=(x,z)=>{const u=(x+4096)/2-.5,v=(z+4096)/2-.5,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>4094||j>4094)return 50;const f=T.h0.q,a=u-i,b=v-j,k=j*4096+i;return ((f[k]*(1-a)+f[k+1]*a)*(1-b)+(f[k+4096]*(1-a)+f[k+4097]*a)*b)/150-40}
  return T
}
export const HF=`
uniform sampler2D uH0,uH1,uH2,uCr;
float hgt(vec2 p){ vec2 a=abs(p); float m=max(a.x,a.y); 
  if(m<4000.)return textureLod(uH0,p/8192.+.5,0.).r;
  float b1=textureLod(uH1,p/32768.+.5,0.).r; if(m<4090.)return mix(textureLod(uH0,p/8192.+.5,0.).r,b1,(m-4000.)/90.);
  if(m<15000.)return b1; float b2=textureLod(uH2,p/100000.+.5,0.).r; if(m<16300.)return mix(b1,b2,(m-15000.)/1300.); return b2; }
vec3 hN(vec2 p,float e){return normalize(vec3(hgt(p-vec2(e,0.))-hgt(p+vec2(e,0.)),2.*e,hgt(p-vec2(0.,e))-hgt(p+vec2(0.,e))));}
bool built(vec2 p){return p.x>-1120.&&p.x<-560.&&p.y>-2100.&&p.y<-1640.;}
// fractured bedrock: x = relief in metres, yz = its slope
float cragM(vec2 p,vec3 n,float d){return built(p)?0.:smoothstep(.035,.17,1.-n.y)*(1.-smoothstep(380.,700.,d));}
vec3 crag(vec2 p,float l){vec4 a=l<0.?texture(uCr,p/61.):textureLod(uCr,p/61.,l),b=l<0.?texture(uCr,p.yx/17.3+.37):textureLod(uCr,p.yx/17.3+.37,l+1.8);return vec3(2.1*(a.r-.42)+.55*(b.r-.45),2.1*a.gb/61.+.55*b.bg/17.3);}
`
// one tileable relief map: tilted, cracked blocks at four sizes
export function cragMap(r){
  const n=1024,rt=new THREE.WebGLRenderTarget(n,n,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:8})
  fs.render(r,fsMat(`out vec4 o;vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
    float blk(vec2 u,float n,float sd){vec2 p=u*n,i=floor(p);float w=0.,s=0.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 c=i+vec2(a,b);vec3 h=h3(mod(c,n)+sd),t=h3(mod(c,n)+sd+71.);vec2 q=p-c-h.xy;float k=exp(-dot(q,q)*13.);s+=k*(h.z+dot(q,t.xy-.5)*1.3);w+=k;}return s/w;}
    float H(vec2 u){vec2 w=u+.012*vec2(sin(u.y*37.699),sin(u.x*50.265));return blk(w,9.,3.)*.55+blk(w,21.,17.)*.27+blk(w,53.,41.)*.13+blk(w,127.,5.)*.05;}
    void main(){float e=1./${n}.;float h=H(vUv);o=vec4(h,(H(vUv+vec2(e,0))-H(vUv-vec2(e,0)))/(2.*e),(H(vUv+vec2(0,e))-H(vUv-vec2(0,e)))/(2.*e),1.);}`),rt);r.setRenderTarget(null);return rt.texture}
export class Terrain{
  constructor(T,tex,cr){
    this.T=T;const N=32,g=new THREE.InstancedBufferGeometry(),P=[],I=[]
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)P.push(i/N,0,j/N)
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i;I.push(a,a+N+1,a+1,a+1,a+N+1,a+N+2)}
    const edge=(ids)=>{const b=P.length/3;for(const k of ids)P.push(P[k*3],1,P[k*3+2]);for(let i=0;i<N;i++){const a=ids[i],c=ids[i+1];I.push(a,b+i,c,c,b+i,b+i+1,a,c,b+i,c,b+i+1,b+i)}}
    const R=[...Array(N+1).keys()];edge(R);edge(R.map(i=>N*(N+1)+i));edge(R.map(i=>i*(N+1)));edge(R.map(i=>i*(N+1)+N))
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setIndex(I)
    this.max=2600;this.inst=new THREE.InstancedBufferAttribute(new Float32Array(this.max*3),3);this.inst.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aN',this.inst);g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(P.length).map((_,i)=>i%3==1?1:0),3))
    // min/max pyramid
    this.pyr=(()=>{const lv=[];const n=128,mx=new Float32Array(n*n).fill(-1e3),f=T.h0.q;for(let j=0;j<4096;j++)for(let i=0;i<4096;i++){const k=(j>>5)*n+(i>>5);const v=f[j*4096+i]/150-40;if(v>mx[k])mx[k]=v}lv.push(mx);return mx})()
    const t=(n)=>tex[n]
    const mat=std({roughness:.94,metalness:0},s=>{
      Object.assign(s.uniforms,{uCr:{value:cr},uH0:{value:T.h0},uH1:{value:T.h1},uH2:{value:T.h2},uI0:{value:T.i0},uI1:{value:T.i1},uI2:{value:T.i2},tRock:{value:t('rock')},tRockN:{value:t('rockN')},tSand:{value:t('sand')},tDirt:{value:t('dirt')}})
      s.vertexShader='attribute vec3 aN;\n'+HF+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed;{vec2 p=aN.xy+position.xz*aN.z;float h=hgt(p);float d=distance(p,cameraPosition.xz);if(d<700.&&aN.z<200.){float m=cragM(p,hN(p,3.),d);if(m>0.)h+=m*crag(p,log2(max(aN.z/32./.06,1.))).x;}transformed=vec3(p.x,h-position.y*(aN.z*.12+1.),p.y);}`)
      s.fragmentShader=HF+`uniform sampler2D uI0,uI1,uI2,tRock,tRockN,tSand,tDirt; vec3 gN; float gRock;
        vec3 albedoAt(vec2 p){float m=max(abs(p.x),abs(p.y));vec3 a=texture(uI2,p/100000.+.5).rgb;vec3 b=texture(uI1,p/32768.+.5).rgb;vec3 c=texture(uI0,p/8192.+.5).rgb;
          b=mix(b,a,smoothstep(14500.,16300.,m));return mix(c,b,smoothstep(3800.,4080.,m));}
        vec3 tri(sampler2D t,vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture(t,p.zy).rgb*w.x+texture(t,p.xz).rgb*w.y+texture(t,p.xy).rgb*w.z;}
        `+s.fragmentShader.replace('#include <map_fragment>',`
        { vec2 p=vWP.xz; float d=length(vWP-cameraPosition); float e=max(max(abs(p.x),abs(p.y))<4000.?3.:16.,d*.0012);
          gN=hN(p,e); vec3 bN=gN; vec3 al=albedoAt(p); float near=1.-smoothstep(500.,1500.,d);
          float cm=cragM(p,bN,distance(p,cameraPosition.xz)); vec3 cr=vec3(0.,0.,0.); if(cm>0.){cr=crag(p,-1.);vec2 g=bN.xz/bN.y-cr.yz*cm;gN=normalize(vec3(g.x,1.,g.y));}
          float slope=1.-bN.y,steep=1.-gN.y; float l=dot(al,vec3(.333)); float gr=al.g-(al.r+al.b)*.5; bool rz=built(p);
          float shore=1.-smoothstep(.15,1.5,vWP.y+(texture(tDirt,p/37.).r-.5)*1.2);
          float patchy=vn(vec3(p*.07,3.))*.55+vn(vec3(p*.31,9.))*.45;
          gRock=clamp(smoothstep(.17,.34,steep+(patchy-.5)*.16)+shore*smoothstep(.04,.10,slope),0.,1.); if(rz)gRock=0.;
          if(near>0.){
            float px=clamp(1.-d/700.,0.,1.);
            vec3 dr=tri(tRock,vWP/5.5,gN); float rl=dot(dr,vec3(.333)); vec3 dd=texture(tDirt,p/3.3).rgb; vec3 ds=texture(tSand,p/2.6).rgb;ds=mix(vec3(dot(ds,vec3(.333))),ds,.35)*vec3(1.02,1.,.95);
            float nat=rz?0.:max(smoothstep(.02,.06,slope),smoothstep(9.,16.,vWP.y)); 
            // litter, bunch grass and moss, tinted by patches
            vec3 duff=mix(vec3(.070,.052,.032),vec3(.175,.140,.066),smoothstep(.38,.62,patchy)); duff=mix(duff,vec3(.050,.066,.022),smoothstep(.50,.72,vn(vec3(p*.13,21.))*.6+vn(vec3(p*.6,5.))*.4)*.8);
            duff*=mix(1.,clamp(dot(dd,vec3(.333))/.11,.35,2.2),px)*(.72+.56*vn(vec3(p*1.7,1.)));
            al=mix(al,duff*clamp(l/.10,.75,1.3),nat*near);
            // grey metamorphic rock with lichen, iron stains and dark joints
            vec3 rock=mix(vec3(.118,.113,.104),vec3(.150,.122,.090),smoothstep(.45,.75,vn(vWP*vec3(.23,.5,.23)+3.)))*mix(1.,clamp(rl/.17,.4,2.1),max(px,.35))*(.62+.76*vn(vWP*.55));
            rock=mix(rock,vec3(.155,.165,.115),smoothstep(.56,.74,vn(vWP*1.9+7.)*.7+vn(vWP*7.)*.3)*.45*smoothstep(1.,3.,vWP.y));
            vec3 det=mix(vec3(1.),clamp(dd/vec3(.16,.13,.09),.45,1.9),px);
            vec3 q=mix(al*mix(det,vec3(1.),nat),rock,gRock);
            if(rz){float cl=1.-smoothstep(.0,.06,gr);q=mix(q,vec3(.20,.19,.18)*(dd.g*1.5+.75),cl*.8);shore=0.;}
            q=mix(q,ds*.62,shore*(1.-gRock)*.85); q*=mix(1.,clamp(.42+cr.x*.42+.45,.32,1.25),cm*.9); al=mix(al,q,near); }
          al*=mix(.40,1.,smoothstep(.10,.55,vWP.y+.18*(patchy-.5))); if(vWP.y<0.)al*=.6;
          diffuseColor.rgb=al; }`)
        .replace('#include <normal_fragment_maps>',`{ vec3 n=gN; float d=length(vWP-cameraPosition); if(d<700.){ vec3 a=texture(tRockN,vWP.xz/5.5).xyz*2.-1.; vec3 b=texture(tRockN,vWP.zy/5.5).xyz*2.-1.; vec3 q=mix(vec3(a.x,0.,a.y),vec3(0.,b.y,b.x),step(.4,abs(gN.x))); n=normalize(n+q*(.25+gRock)*(1.-d/700.)); } normal=normalize((viewMatrix*vec4(n,0.)).xyz); }`)
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.96,.35,1.-smoothstep(.1,.5,vWP.y)); ')
    },'terrain')
    mat.userData.clean=true;mat.side=THREE.DoubleSide
    this.mesh=new THREE.Mesh(g,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=5;this.g=g;this.fr=new THREE.Frustum();this.box=new THREE.Box3();this.m4=new THREE.Matrix4()
  }
  maxH(x,z,s){if(Math.abs(x+s/2)>4096||Math.abs(z+s/2)>4096||s>1024)return 900;const n=128,a=Math.max(0,Math.floor((x+4096)/64)),b=Math.max(0,Math.floor((z+4096)/64)),e=Math.max(1,s/64);let m=-1e3;for(let j=b;j<Math.min(n,b+e);j++)for(let i=a;i<Math.min(n,a+e);i++)m=Math.max(m,this.pyr[j*n+i]);return m}
  update(cam,k=LITE?1.15:1.7){const lo=LITE?32:16;
    this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem,cam.reversedDepth)
    const a=this.inst.array,c=cam.position;let n=0
    const rec=(x,z,s)=>{const mh=this.maxH(x,z,s);if(mh<-1.2)return;this.box.min.set(x,-35,z);this.box.max.set(x+s,Math.max(mh,2)+4+(s>1024?900:0),z+s);if(!this.fr.intersectsBox(this.box))return
      const dx=Math.max(x-c.x,0,c.x-x-s),dz=Math.max(z-c.z,0,c.z-z-s),d=Math.hypot(dx,dz,c.y*.5)
      if(s>lo&&(s>64?d<s*k:d<s*3&&Math.abs(x)<4000&&Math.abs(z)<4000)){const h=s/2;rec(x,z,h);rec(x+h,z,h);rec(x,z+h,h);rec(x+h,z+h,h)}else if(n<this.max){a[n*3]=x;a[n*3+1]=z;a[n*3+2]=s;n++}}
    const S=32768;for(let j=-2;j<2;j++)for(let i=-2;i<2;i++)rec(i*S,j*S,S)
    this.g.instanceCount=n;this.inst.needsUpdate=true;this.inst.clearUpdateRanges();this.inst.addUpdateRange(0,n*3);this.n=n
  }
}
