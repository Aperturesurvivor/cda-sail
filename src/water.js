// Lake surface: FFT waves (3 cascades), planar reflection, wake simulation.
import * as THREE from 'three'
import {HULL} from './boat.js'
import {G,HAZE,hazeUniforms,SKYFN,skyUniforms,fs,fsMat} from './env.js'
import {LITE} from './device.js'
const N=LITE?128:256,LEN=[127,31,7.3],ROT=[0,.62,-1.05],g9=9.81
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export class Waves{
  constructor(r){
    this.r=r
    const f=(w,h,n,o={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.FloatType,format:THREE.RGBAFormat,count:n,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,...o})
    this.a=f(N*3,N,2);this.b=f(N*3,N,2)
    this.out=LEN.map(()=>new THREE.WebGLRenderTarget(N,N,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,count:2,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:8}))
    this.h0=new THREE.DataTexture(new Float32Array(N*3*N*4),N*3,N,THREE.RGBAFormat,THREE.FloatType)
    this.evo=fsMat(`uniform sampler2D uH;uniform float uT;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
      const float L[3]=float[3](${LEN.map(x=>x.toFixed(2)).join(',')});
      vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);} vec2 im(vec2 a){return vec2(-a.y,a.x);}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/${N};vec2 n=vec2(p.x-c*${N},p.y);n-=step(${N/2}.,n)*${N}.;vec2 k=6.2831853*n/L[c];float kl=length(k);
        if(kl<1e-6){o0=o1=vec4(0);return;} float w=sqrt(${g9}*kl+7.4e-5*kl*kl*kl);vec4 h=texelFetch(uH,p,0);float cs=cos(w*uT),sn=sin(w*uT);
        vec2 H=cm(h.xy,vec2(cs,sn))+cm(h.zw,vec2(cs,-sn)); vec2 d=k/kl;
        vec2 dx=-im(H)*d.x,dz=-im(H)*d.y,sx=im(H)*k.x,sz=im(H)*k.y,jx=H*d.x*k.x,jz=H*d.y*k.y;
        o0=vec4(dx+im(dz),H);o1=vec4(sx+im(sz),jx+im(jz));}`,{uH:{value:this.h0},uT:{value:0}})
    this.fft=fsMat(`uniform sampler2D uA,uB;uniform int uS,uV;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
      vec4 cm(vec4 a,vec2 w){return vec4(a.x*w.x-a.y*w.y,a.x*w.y+a.y*w.x,a.z*w.x-a.w*w.y,a.z*w.y+a.w*w.x);}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/${N};int x=uV==1?p.y:p.x-c*${N};
        int k=x%(uS*2);int base=(x/(uS*2))*uS; int kk=k%uS; int i0=base+kk; int i1=i0+${N/2};
        float an=6.2831853*float(k)/float(uS*2);vec2 w=vec2(cos(an),sin(an));
        ivec2 a=uV==1?ivec2(p.x,i0):ivec2(c*${N}+i0,p.y),b=uV==1?ivec2(p.x,i1):ivec2(c*${N}+i1,p.y);
        o0=texelFetch(uA,a,0)+cm(texelFetch(uA,b,0),w);o1=texelFetch(uB,a,0)+cm(texelFetch(uB,b,0),w);}`,{uA:{value:null},uB:{value:null},uS:{value:1},uV:{value:0}})
    this.fin=fsMat(`uniform sampler2D uA,uB;uniform int uC;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
      void main(){ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(uC*${N},0);vec4 a=texelFetch(uA,p,0),b=texelFetch(uB,p,0);
        float J=(1.-1.1*b.z)*(1.-1.1*b.w); o0=vec4(a.x,a.z,a.y,J); o1=vec4(b.xy,b.xy*b.xy);}`,{uA:{value:null},uB:{value:null},uC:{value:0}})
    this.top=[]
  }
  // short-fetch JONSWAP spectrum: wind speed U (m/s), direction the wind blows toward, fetch in m
  setWind(U,dir,fetch=5200){
    const R=rng(4242),gs=()=>{let u=0;while(u<1e-9)u=R();return Math.sqrt(-2*Math.log(u))*Math.cos(6.2831853*R())}
    const wp=22*Math.pow(g9*g9/(U*fetch),1/3),al=.076*Math.pow(U*U/(fetch*g9),.22),D=this.h0.image.data;D.fill(0)
    const kc=[0,6.2831853/LEN[1]*5,6.2831853/LEN[2]*5,1e9],S=LEN.map(()=>[]);let m0=0;const top=[]
    for(let c=0;c<3;c++){const dk=6.2831853/LEN[c],wx=Math.cos(dir-ROT[c]),wz=Math.sin(dir-ROT[c]),H=new Float32Array(N*N*2)
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){const nx=i<N/2?i:i-N,ny=j<N/2?j:j-N,kx=nx*dk,kz=ny*dk,k=Math.hypot(kx,kz),g1=gs(),g2=gs();if(k<kc[c]||k>=kc[c+1]||k<1e-6)continue
        const w=Math.sqrt(g9*k),s=w<wp?.07:.09,r=Math.exp(-((w-wp)**2)/(2*s*s*wp*wp));let E=al*g9*g9/w**5*Math.exp(-1.25*(wp/w)**4)*3.3**r*Math.exp(-((k*.004)**2))
        const ct=(kx*wx+kz*wz)/k,sp=w<wp*1.25?3.2:1.3;let Dd=ct>0?Math.pow(ct,sp)*(sp>3?.80:.53):.0;Dd=Dd*.86+.022
        const P=E*Dd*(g9/(2*w))/k*dk*dk;const A=Math.sqrt(P/2);const q=(j*N+i)*2;H[q]=g1*A;H[q+1]=g2*A;m0+=P;if(c==0)top.push([g1*A,g2*A,kx,kz,w])}
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){const q=(j*N+i)*2,m=(((N-j)%N)*N+(N-i)%N)*2,o=(j*N*3+c*N+i)*4;D[o]=H[q];D[o+1]=H[q+1];D[o+2]=H[m];D[o+3]=-H[m+1]}}
    this.h0.needsUpdate=true;this.Hs=4*Math.sqrt(m0);this.lp=6.2831853*g9/(wp*wp)
    top.sort((a,b)=>Math.hypot(b[0],b[1])-Math.hypot(a[0],a[1]));this.top=top.slice(0,60)
  }
  height(x,z,t){let h=0;for(const[a,b,kx,kz,w]of this.top){const p=kx*x+kz*z+w*t;h+=2*(a*Math.cos(p)-b*Math.sin(p))}return h}
  update(t){const r=this.r;let a=this.a,b=this.b;this.evo.uniforms.uT.value=t;fs.render(r,this.evo,a);const u=this.fft.uniforms
    for(let v=0;v<2;v++)for(let s=1;s<N;s*=2){u.uA.value=a.textures[0];u.uB.value=a.textures[1];u.uS.value=s;u.uV.value=v;fs.render(r,this.fft,b);[a,b]=[b,a]}
    this.fin.uniforms.uA.value=a.textures[0];this.fin.uniforms.uB.value=a.textures[1];for(let c=0;c<3;c++){this.fin.uniforms.uC.value=c;fs.render(r,this.fin,this.out[c])}r.setRenderTarget(null)}
}
// Boat waves: linear deep-water theory in a window that follows the boat. Surface height h and potential f obey
// h_t=|k|f, f_t=-g h-p/rho, where p is the pressure of the hull. The spectral step is exact for any dt, so it runs
// once per frame (no fixed-step loop is needed). The Kelvin wedge and transverse waves come out of the dispersion.
const WN=LITE?128:256,WS=80
export class Wake{
  constructor(r){this.r=r;this.size=WS;this.o=new THREE.Vector2();this.t=0
    const f=(n,type,filter)=>new THREE.WebGLRenderTarget(n,n,{type,format:THREE.RGBAFormat,depthBuffer:false,minFilter:filter,magFilter:filter});this.a=f(WN,THREE.FloatType,THREE.NearestFilter);this.b=f(WN,THREE.FloatType,THREE.NearestFilter)
    this.out=f(WN,THREE.HalfFloatType,THREE.LinearFilter);this.cpy=fsMat('uniform sampler2D uT;out vec4 o;void main(){o=texelFetch(uT,ivec2(gl_FragCoord.xy),0);}',{uT:{value:null}})
    this.fa=f(512,THREE.HalfFloatType,THREE.LinearFilter);this.fb=f(512,THREE.HalfFloatType,THREE.LinearFilter)
    const boat={uSh:{value:new THREE.Vector2()},uO:{value:this.o},uBoat:{value:new THREE.Vector4()},uSp:{value:0},uDt:{value:.016},uMotor:{value:0},uTime:G.uTime,uH0:G.uH0};this.u=boat
    const LOC=`uniform sampler2D uT,uW,uH0;uniform vec2 uSh,uO;uniform vec4 uBoat;uniform float uSp,uDt,uMotor,uTime,uGain;out vec4 o;const float S=${WS.toFixed(1)};
      vec2 loc(){vec2 w=(vUv-.5)*S+uO-uBoat.xy,f=uBoat.zw;return vec2(dot(w,f),dot(w,vec2(-f.y,f.x)));}`
    this.prep=fsMat(LOC+`void main(){vec2 u=vUv+uSh;vec4 c=texture(uT,u);if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))c=vec4(0);
        vec2 q=loc();float D=.40*max(0.,1.-pow(abs(q.x+.1)/4.25,2.2))*pow(max(0.,1.-pow(abs(q.y)/1.32,2.)),.75);
        c.g-=9.81*D*uGain*uDt; vec2 e=abs(vUv-.5)*2.;float m=max(e.x,e.y);c.rg*=exp(-uDt*(.05+7.*smoothstep(.80,1.,m)));
        float bed=textureLod(uH0,((vUv-.5)*S+uO)/8192.+.5,0.).r;c.rg*=1.-smoothstep(-.35,.05,bed);o=vec4(c.rg,0.,0.);}`,{...boat,uT:{value:null},uGain:{value:1}})
    this.fft=fsMat(`uniform sampler2D uA;uniform int uS,uV;uniform float uDir;out vec4 o;
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);int x=uV==1?p.y:p.x;int k=x%(uS*2),i0=(x/(uS*2))*uS+k%uS,i1=i0+${WN/2};float an=uDir*6.2831853*float(k)/float(uS*2);vec2 w=vec2(cos(an),sin(an));
        vec4 a=texelFetch(uA,uV==1?ivec2(p.x,i0):ivec2(i0,p.y),0),b=texelFetch(uA,uV==1?ivec2(p.x,i1):ivec2(i1,p.y),0);o=a+vec4(b.x*w.x-b.y*w.y,b.x*w.y+b.y*w.x,b.z*w.x-b.w*w.y,b.z*w.y+b.w*w.x);}`,{uA:{value:null},uS:{value:1},uV:{value:0},uDir:{value:1}})
    this.evo=fsMat(`uniform sampler2D uA;uniform float uDt;out vec4 o;vec2 im(vec2 a){return vec2(-a.y,a.x);}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 n=vec2(p);n-=step(${WN/2}.,n)*${WN}.;vec2 k=6.2831853*n/${WS.toFixed(1)};float kl=length(k);if(kl<1e-6){o=vec4(0);return;}
        vec2 z=texelFetch(uA,p,0).xy,y=texelFetch(uA,(${WN}-p)%${WN},0).xy*vec2(1.,-1.);vec2 H=(z+y)*.5,P=-im(z-y)*.5;
        float w=sqrt(9.81*kl+7.4e-5*kl*kl*kl),c=cos(w*uDt),q=sin(w*uDt),d=exp(-uDt*.004*kl*kl)/${WN*WN}.;vec2 h=(H*c+P*(kl/w)*q)*d,f=(P*c-H*(w/kl)*q)*d;
        o=vec4(h+im(f),im(h)*k.x-h*k.y);}`,{uA:{value:null},uDt:boat.uDt})
    this.foam=fsMat(LOC+`uniform sampler2D uFo;
      void main(){vec2 e=vec2(1./512.,0.),u=vUv+uSh;vec4 c=texture(uT,u);if(any(lessThan(u,vec2(.002)))||any(greaterThan(u,vec2(.998))))c=vec4(0);vec2 q=loc();float k=uDt*60.,sp=clamp(uSp/3.,0.,2.);sp*=sp;
        float bl=(texture(uT,u-e.xy).r+texture(uT,u+e.xy).r+texture(uT,u-e.yx).r+texture(uT,u+e.yx).r)*.25;vec2 w=(vUv-.5)*S+uO;float n=texture(uFo,w/3.7+uTime*.13).g;
        float fm=mix(c.r,bl,.05*k)*pow(.9935,k),tu=mix(c.g,(texture(uT,u-e.xy*2.).g+texture(uT,u+e.xy*2.).g+texture(uT,u-e.yx*2.).g+texture(uT,u+e.yx*2.).g)*.25,.10*k)*pow(.9988,k);
        vec4 W=texture(uW,vUv);float st=length(W.ba);float out_=smoothstep(.98,1.06,length(q/vec2(4.4,1.4)));
        fm+=k*.05*smoothstep(.34,.62,st+.12*(n-.5))*out_*step(st,3.);
        fm+=k*.12*sp*smoothstep(.40,.8,n)*exp(-(pow((q.x-3.1)/1.2,2.)+pow((abs(q.y)-.70-(3.7-q.x)*.22)/.15,2.)));
        fm+=k*(.035*sp+.10*uMotor)*smoothstep(.35,.8,n)*exp(-(pow((q.x+4.5)/.55,2.)+pow(q.y/.55,2.)));
        tu+=k*.06*min(sp+uMotor,1.5)*exp(-(pow((q.x+4.2)/.8,2.)+pow(q.y/.8,2.)));
        float ed=smoothstep(.5,.45,max(abs(vUv.x-.5),abs(vUv.y-.5)));o=vec4(min(fm,1.)*ed,min(tu,1.)*ed,0.,1.);}`,{...boat,uT:{value:null},uW:{value:null},uFo:{value:null}})
    // tileable foam: r = bubble lace, g = soft cloud
    const lace=new THREE.WebGLRenderTarget(1024,1024,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,anisotropy:8})
    fs.render(r,fsMat(`out vec4 o;vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
      float cel(vec2 u,float n,float sd){vec2 p=u*n,i=floor(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 c=i+vec2(x,y);float d=length(p-c-.1-.8*h2(mod(c,n)+sd));if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
      float vl(vec2 u,float n,float sd){vec2 p=u*n,i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        #define H(a) h2(mod(i+a,n)+sd).x
        return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1)),f.x),f.y);}
      void main(){vec2 u=vUv;vec2 w=.03*(vec2(vl(u,8.,1.),vl(u,8.,5.))-.5)+.010*(vec2(vl(u,32.,2.),vl(u,32.,7.))-.5);float c=vl(u,6.,11.)*.45+vl(u,14.,13.)*.27+vl(u,34.,17.)*.17+vl(u,80.,19.)*.11;
        float l=max((1.-smoothstep(.0,.20,cel(u+w,14.,3.)))*.85,max((1.-smoothstep(0.,.26,cel(u+w,37.,23.)))*.7,(1.-smoothstep(0.,.35,cel(u+w,96.,41.)))*.5));o=vec4(l,c,0.,1.);}`),lace);r.setRenderTarget(null);this.lace=lace.texture;this.foam.uniforms.uFo.value=lace.texture}
  xf(dir){const r=this.r,u=this.fft.uniforms;u.uDir.value=dir;for(let v=0;v<2;v++)for(let s=1;s<WN;s*=2){u.uA.value=this.a.texture;u.uS.value=s;u.uV.value=v;fs.render(r,this.fft,this.b);[this.a,this.b]=[this.b,this.a]}}
  update(dt,x,z,fx,fz,sp,motor){if(dt<=0)return;this.t+=dt;const u=this.u,c=WS/WN,r=this.r,nx=Math.round((x-fx*20)/c)*c,nz=Math.round((z-fz*20)/c)*c
    u.uSh.value.set((nx-this.o.x)/WS,(nz-this.o.y)/WS);if(Math.abs(u.uSh.value.x)>.4||Math.abs(u.uSh.value.y)>.4)u.uSh.value.set(9,9);this.o.set(nx,nz);u.uBoat.value.set(x,z,fx,fz);u.uSp.value=sp;u.uMotor.value=motor;u.uDt.value=dt
    this.prep.uniforms.uGain.value=Math.min(1,this.t/4);this.prep.uniforms.uT.value=this.a.texture;fs.render(r,this.prep,this.b);[this.a,this.b]=[this.b,this.a]
    this.xf(-1);this.evo.uniforms.uA.value=this.a.texture;fs.render(r,this.evo,this.b);[this.a,this.b]=[this.b,this.a];this.xf(1)
    this.cpy.uniforms.uT.value=this.a.texture;fs.render(r,this.cpy,this.out);this.foam.uniforms.uT.value=this.fa.texture;this.foam.uniforms.uW.value=this.out.texture;fs.render(r,this.foam,this.fb);[this.fa,this.fb]=[this.fb,this.fa];r.setRenderTarget(null)}
}
export class Water{
  constructor(r,waves,wake,T,tex){
    this.r=r;this.w=waves;this.wake=wake
    this.rt=new THREE.WebGLRenderTarget(64,64,{type:THREE.HalfFloatType,samples:0,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});this.cam=new THREE.PerspectiveCamera();this.cam.matrixAutoUpdate=false
    const P=[0,0,0],I=[],A=LITE?180:320,Rn=LITE?150:230;let rad=[];for(let i=0;i<Rn;i++)rad.push(.25*Math.pow(70000/.25,Math.pow(i/(Rn-1),1.0)))
    for(const q of rad)for(let a=0;a<A;a++){const t=a/A*6.2831853;P.push(Math.cos(t)*q,q,Math.sin(t)*q)}
    for(let a=0;a<A;a++)I.push(0,1+(a+1)%A,1+a);for(let i=0;i<Rn-1;i++)for(let a=0;a<A;a++){const p=1+i*A+a,q=1+i*A+(a+1)%A;I.push(p,q,p+A,q,q+A,p+A)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setIndex(I)
    this.u={...hazeUniforms(),...skyUniforms(),uH0:G.uH0,uR:{value:this.rt.texture},uRM:{value:new THREE.Matrix4()},uWk:{value:null},uFm:{value:null},uFo:{value:wake.lace},uWkO:{value:wake.o},uWkS:{value:wake.size},uBoat:{value:new THREE.Matrix4()},uBC:{value:new THREE.Vector3()},tSand:{value:tex.sand},uChop:{value:1.1},uPx:{value:.001}}
    for(let i=0;i<3;i++){this.u['uD'+i]={value:waves.out[i].textures[0]};this.u['uS'+i]={value:waves.out[i].textures[1]}}
    const L=LEN.map(x=>x.toFixed(2)),R=['0.','0.7','-0.5']
    const rot=(i,p)=>`${p}`
    this.mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:this.u,vertexShader:`
      uniform sampler2D uD0,uD1,uD2,uWk;uniform vec2 uWkO;uniform float uWkS;out vec3 vP;out vec2 vQ;
      void main(){float r=position.y;vec2 q=cameraPosition.xz+position.xz;float s=r*.045;mat2 R1=mat2(cos(.62),-sin(.62),sin(.62),cos(.62)),R2=mat2(cos(-1.05),-sin(-1.05),sin(-1.05),cos(-1.05));vec3 d=vec3(0);
        d+=textureLod(uD0,q/${L[0]},max(0.,log2(s/${(LEN[0]/N).toFixed(4)}))).xyz*(1.-smoothstep(300.,900.,r));
        {vec3 e=textureLod(uD1,(R1*q)/${L[1]},max(0.,log2(s/${(LEN[1]/N).toFixed(4)}))).xyz;e.xz=e.xz*R1;d+=e*(1.-smoothstep(60.,200.,r));}
        if(r<40.){vec3 e=textureLod(uD2,(R2*q)/${L[2]},max(0.,log2(s/${(LEN[2]/N).toFixed(4)}))).xyz;e.xz=e.xz*R2;d+=e*(1.-smoothstep(12.,40.,r));}
        vec2 k=(q-uWkO)/uWkS+.5; if(all(greaterThan(k,vec2(0.)))&&all(lessThan(k,vec2(1.))))d.y+=textureLod(uWk,k,0.).r;
        vQ=q;vP=vec3(q.x+d.x*1.1,d.y,q.y+d.z*1.1);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader:`precision highp float;in vec3 vP;in vec2 vQ;out vec4 o;
      uniform sampler2D uS0,uS1,uS2,uD0,uD1,uR,uWk,uFm,uFo,tSand,uH0;uniform mat4 uRM,uBoat;uniform vec2 uWkO;uniform float uWkS;uniform vec3 uBC;`+HAZE+SKYFN+HULL+`
      float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
      void main(){
        vec3 b=(uBoat*vec4(vP,1.)).xyz; // boat space: x forward
        if(abs(b.x)<4.75&&b.y>-.6&&abs(b.z)<hullW(b)-.05)discard;
        vec3 v=cameraPosition-vP;float d=length(v);v/=d;
        // gusts and slicks: large soft patches change local wave energy
        float gust=ns(vQ*.0042+uTime*vec2(.010,.006))*.6+ns(vQ*.017-uTime*vec2(.021,.012))*.4; gust=mix(.55,1.25,smoothstep(.22,.78,gust));
        mat2 R1=mat2(cos(.62),-sin(.62),sin(.62),cos(.62)),R2=mat2(cos(-1.05),-sin(-1.05),sin(-1.05),cos(-1.05));vec4 s0=texture(uS0,vQ/${L[0]}),s1=texture(uS1,(R1*vQ)/${L[1]}),s2=texture(uS2,(R2*vQ)/${L[2]}); vec2 v1=max(s1.zw-s1.xy*s1.xy,0.),v2=max(s2.zw-s2.xy*s2.xy,0.); s1.xy=s1.xy*R1; s2.xy=s2.xy*R2;
        float shore=1.; vec2 hu=vP.xz/8192.+.5; float bed=-30.; if(all(greaterThan(hu,vec2(0.)))&&all(lessThan(hu,vec2(1.))))bed=textureLod(uH0,hu,0.).r; float dep=max(vP.y-bed,0.); shore=smoothstep(0.,2.5,dep)*.75+.25;
        float g1=gust*shore; vec2 s=s0.xy*shore+(s1.xy+s2.xy)*g1; 
        vec2 m2=(s0.zw-s0.xy*s0.xy)*shore*shore+(v1+v2)*g1*g1; float var=max(m2.x+m2.y,0.)*.5+.00035;
        float foam=0.,turb=0.; vec2 k=(vQ-uWkO)/uWkS+.5; if(all(greaterThan(k,vec2(.01)))&&all(lessThan(k,vec2(.99)))){vec2 fm=texture(uFm,k).rg;foam=fm.x;turb=fm.y;float cut=1.-.6*smoothstep(.05,.6,turb);s=s0.xy*shore+(s-s0.xy*shore)*cut;s+=textureLod(uWk,k,0.).ba;}
        if(d<26.){vec4 c3=texture(uS2,(R1*vQ)/2.31+uTime*.021);s+=(c3.xy*R1)*g1*.55*(1.-smoothstep(9.,26.,d));}
        vec3 n=normalize(vec3(-s.x,1.,-s.y)); 
        float nv=dot(n,v); if(nv<.02){n=normalize(n+v*(.02-nv+.01));nv=max(dot(n,v),.02);}
        float rough=sqrt(var); float F=.02+.98*pow(1.-nv,5.*exp(-2.69*rough))/(1.+22.7*pow(rough,1.5));
        
        // reflection averaged over the slopes that one pixel covers: four facets, stretched along the view
        float sg=max(sqrt(var),.030); vec3 refl=vec3(0.); float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853*(1.-smoothstep(40.,140.,d)); vec2 rot=vec2(cos(jt),sin(jt));
        float T=clamp(d*.9,2.5,420.); float lodS=clamp(log2(sg*${LITE?4096:8192}./6.28*.55)+.6,0.,8.);
        for(int i=0;i<${LITE?2:4};i++){vec2 g=(i==0?vec2(.45,.35):i==1?vec2(-1.05,.3):i==2?vec2(.2,-.75):vec2(.4,1.15));g=mat2(rot.x,rot.y,-rot.y,rot.x)*g*sg*.8;vec3 ni=normalize(n+vec3(g.x,0.,g.y));vec3 ri=reflect(-v,ni);ri.y=abs(ri.y)+sg*.18;ri=normalize(ri);
          vec3 sk=skyTex(ri,lodS);sk=mix(sk,mix(uHaze,uHazeSun,pow(max(dot(ri,uSun),0.),6.)*.8),exp(-ri.y*26.)*.62);
          vec4 q=uRM*vec4(vP+ri*T,1.);vec2 ru=q.xy/q.w*.5+.5;vec4 rc=textureLod(uR,ru,clamp(log2(sg*200.),.6,4.));rc*=smoothstep(0.,.03,ru.x)*smoothstep(1.,.97,ru.x)*step(ru.y,1.);refl+=sk*(1.-rc.a)+rc.rgb;}
        refl*=${LITE?.5:.25};
        float vis=sunVis(vP+vec3(0.,.4,0.));
        // sun glitter, GGX on the unresolved slopes
        vec3 h=normalize(v+uSun);float nh=max(dot(n,h),0.),al=clamp(rough*1.25,.018,.5),a2=al*al;float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));float nl=max(dot(n,uSun),0.);float Fs=.02+.98*pow(1.-max(dot(v,h),0.),5.);float vs=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-3);
        vec3 spec=min(uSunCol*D*Fs*vs*nl,vec3(60.))*vis*smoothstep(0.,.05,uSun.y);
        // body colour: clear, deep green-blue water over a sandy shelf
        vec3 irr=uSkyTop*2.6+uSunCol*max(uSun.y,0.)*vis*.9; vec3 deep=vec3(.0019,.0066,.0088); vec3 sct=deep*irr;
        float pl=dep*(1.+1./max(.35,v.y*.7+.6)); vec3 tr=exp(-pl*vec3(.46,.17,.19)); vec2 pu=vP.xz-v.xz/max(v.y,.3)*dep*.6;
        vec3 bot=texture(tSand,pu/3.1).rgb*vec3(.40,.44,.38)*irr*.26; if(dep<7.){float ca=min(texture(uFo,pu/9.1+uTime*vec2(.011,.017)).r,texture(uFo,pu/7.3-uTime*vec2(.015,.009)).r);bot*=mix(1.,.72+2.6*ca,vis*exp(-dep*.32)*smoothstep(.1,.6,dep));} vec3 body=mix(sct,bot,tr);
        body+=vec3(.002,.010,.009)*uSunCol*vis*pow(max(dot(-v,uSun)*.5+.5,0.),3.)*clamp(vP.y*2.2+.25,0.,1.)*(1.-nv)*1.2;
        vec3 c=mix(body,refl,F)+spec;
        float J=texture(uD0,vQ/${L[0]}).a*texture(uD1,(R1*vQ)/${L[1]}).a; float cap=smoothstep(.36,.05,J)*smoothstep(.95,1.2,gust)*.6;
        vec2 lc=texture(uFo,vQ/2.9).rg*.62+texture(uFo,vQ.yx/1.13+.3).rg*.38; float cl=texture(uFo,vQ/11.).g;
        float cov=clamp(foam*(.55+.9*cl),0.,1.); float f=smoothstep(1.02-cov*1.05,1.22-cov*.70,lc.x*.62+lc.y*.75)*smoothstep(.02,.14,foam)+cap*lc.x*.8;
        float wash=(1.-smoothstep(.0,.20,dep+.06*sin(uTime*1.1+vP.x*.4+vP.z*.3)))*step(.0,dep); f+=wash*smoothstep(.40,.75,lc.x*.6+lc.y*.6)*.55; f=clamp(f,0.,1.);
        c+=vec3(.010,.030,.030)*irr*turb*.5*(1.-F); // entrained air under the wake
        c=mix(c,vec3(.82,.86,.87)*(irr*.36),f*.85);
        o=vec4(aerial(c,vP),1.);}`})
    this.mesh=new THREE.Mesh(g,this.mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=20
  }
  size(w,h){this.rt.setSize(Math.round(w*(LITE?.4:.42)),Math.round(h*(LITE?.4:.42)))}
  // mirror pass; scene content that should not reflect is hidden by the caller
  reflect(scene,cam,hide){
    if(cam.position.y>900)return
    const c=this.cam;c.fov=2*Math.atan(Math.tan(cam.fov*Math.PI/360)*1.22)*180/Math.PI;c.aspect=cam.aspect;c.near=.3;c.far=cam.far
    const e=cam.position.clone();e.y*=-1;const f=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion),t=e.clone();f.y*=-1;t.add(f);const up=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion);up.y*=-1
    c.position.copy(e);c.up.copy(up);c.lookAt(t);c.updateMatrix();c.matrixWorld.copy(c.matrix);c.matrixWorldInverse.copy(c.matrixWorld).invert();c._reversedDepth=cam.reversedDepth;c.coordinateSystem=cam.coordinateSystem;c.updateProjectionMatrix()
    this.u.uRM.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    const v=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);G.uClipY.value=-.05
    const r=this.r,sa=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;r.setRenderTarget(this.rt);r.setClearColor(0,0);r.clear();r.render(scene,c);r.setRenderTarget(null);r.shadowMap.autoUpdate=sa
    G.uClipY.value=-1e4;hide.forEach((o,i)=>o.visible=v[i])
  }
}
