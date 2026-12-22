// Bunch grass on the natural banks near the camera. World-fixed cells, all placement on the GPU.
import * as THREE from 'three'
import {hazeUniforms,HAZE} from './env.js'
import {HF} from './terrain.js'
import {LITE} from './device.js'
const SP=.72,M=16,BL=LITE?4:5,R=LITE?75:130,PS=SP*M,MAX=520
export class Grass{
  constructor(T,cr){this.T=T
    const g=new THREE.InstancedBufferGeometry(),P=[],C=[],I=[];for(let j=0;j<M;j++)for(let i=0;i<M;i++)for(let b=0;b<BL;b++){const o=P.length/3;P.push(-1,0,b,1,0,b,0,1,b);for(let k=0;k<3;k++)C.push(i,j);I.push(o,o+1,o+2)}
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aC',new THREE.Float32BufferAttribute(C,2));g.setIndex(I);this.at=new THREE.InstancedBufferAttribute(new Float32Array(MAX*2),2);this.at.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aT',this.at);g.instanceCount=0;this.g=g;this.fr=new THREE.Frustum();this.m4=new THREE.Matrix4();this.sp=new THREE.Sphere()
    const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.DoubleSide,uniforms:{...hazeUniforms(),uH0:{value:T.h0},uH1:{value:T.h1},uH2:{value:T.h2},uCr:{value:cr}},
      vertexShader:'in vec2 aC,aT;\n'+HF+HAZE+`out vec3 vP;out vec3 vC;out float vT;
      void main(){vec2 c=aT+aC;float r=h31(vec3(mod(c,4096.),1.)),r2=h31(vec3(mod(c,4096.),7.)),r3=h31(vec3(mod(c,4096.),13.));vec2 p=(c+vec2(r,r2))*${SP};
        gl_Position=vec4(0.,0.,-9.,1.);vP=vec3(0);vC=vec3(0);vT=0.;float d=distance(p,cameraPosition.xz);float lim=${R.toFixed(1)};if(d>lim*mix(.55,1.,r3)||built(p))return;
        float h=hgt(p);if(h<.55)return;vec3 n=hN(p,3.);float sl=1.-n.y;if(sl<.012&&h<9.)return;
        float m=cragM(p,n,d);vec3 k=crag(p,0.);vec2 gg=n.xz/n.y-k.yz*m;vec3 dn=normalize(vec3(gg.x,1.,gg.y));if(1.-dn.y>.24+.1*r2)return;h+=m*k.x;
        float pt=vn(vec3(p*.07,3.))*.55+vn(vec3(p*.31,9.))*.45;if(r3>smoothstep(.22,.6,pt)*1.1+.12)return;
        float b=position.z;float a=r*6.28+b*2.4;float hh=mix(.22,.62,r2)*(.65+.5*fract(b*.37+r))*(d>70.?1.15:1.);vec2 o=vec2(cos(a),sin(a));float w=max(.012,d*.00075);
        vec3 q=vec3(p.x,h-.04,p.y)+vec3(o.x,0.,o.y)*(.10+.34*position.y*(.5+fract(b*.71+r2)))+vec3(0.,hh*position.y,0.);q.xz+=vec2(-o.y,o.x)*position.x*w;q.x+=position.y*sin(uTime*2.1+p.x*.6+p.y*.3)*.05;
        vP=q;vT=position.y;vC=mix(mix(vec3(.12,.125,.045),vec3(.30,.245,.115),smoothstep(.35,.62,pt+.25*(r-.5))),vec3(.38,.32,.17),r2*r2*.5);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
      fragmentShader:'precision highp float;in vec3 vP;in vec3 vC;in float vT;out vec4 o;'+HAZE+`void main(){if(vP.y<uClipY)discard;vec3 V=normalize(cameraPosition-vP);float s=sunVis(vP+vec3(0.,.5,0.));vec3 c=vC*mix(.35,1.1,vT)*(uSunCol*.3183*s*(.55+.35*uSun.y+.9*pow(max(dot(-V,uSun),0.),3.))+mix(uSkyHor,uSkyTop,.6)*.75);o=vec4(aerial(c,vP),1.);}`})
    this.mesh=new THREE.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.renderOrder=6}
  // only patches on land, in range and in view are drawn
  update(cam){const c=cam.position,T=this.T;let n=0;if(c.y<120&&Math.abs(c.x)<3800&&Math.abs(c.z)<3800){this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem,cam.reversedDepth)
      const a=Math.floor((c.x-R)/PS),b=Math.ceil((c.x+R)/PS),e=Math.floor((c.z-R)/PS),f=Math.ceil((c.z+R)/PS);for(let j=e;j<f&&n<MAX;j++)for(let i=a;i<b&&n<MAX;i++){const x=(i+.5)*PS,z=(j+.5)*PS;if(Math.hypot(x-c.x,z-c.z)>R+8)continue;const h=T.height(x,z),q=PS*.5;const top=Math.max(h,T.height(x-q,z-q),T.height(x+q,z-q),T.height(x-q,z+q),T.height(x+q,z+q));if(top<.55)continue;this.sp.center.set(x,h,z);this.sp.radius=12;if(!this.fr.intersectsSphere(this.sp))continue;this.at.array[n*2]=i*M;this.at.array[n*2+1]=j*M;n++}}
    this.mesh.visible=n>0;this.g.instanceCount=n;if(n){this.at.needsUpdate=true;this.at.clearUpdateRanges();this.at.addUpdateRange(0,n*2)}}
}
