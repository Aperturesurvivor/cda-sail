// 31 ft sloop: lofted hull, deck gear, live sails, sailing model.
import * as THREE from 'three'
import {std,G} from './env.js'
import {Builder} from './build.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const L=9.5,X0=-4.75,sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
export const halfBeam=x=>{const t=(x-X0)/L;return 1.47*Math.pow(Math.max(1-Math.pow(Math.abs(t-.4)/.6,2.3),0),.62)*(t<.4?.8+.2*sm(0,.4,t):1)}
const sheer=x=>{const t=(x-X0)/L;return .93+.10*(1-t)*(1-t)+.27*t*t}
// keel line and section shape; water.js uses the same shape to keep the lake out of the hull
const keel=t=>t<.45?-.46+.62*Math.pow(1-t/.45,2.2):-.46+1.66*Math.pow((t-.45)/.55,9.2)
export const HULL=`float hullW(vec3 b){float t=(b.x+4.75)/9.5;if(t<=0.||t>=1.)return -1.;float hb=1.47*pow(max(1.-pow(abs(t-.40)/.60,2.3),0.),.62)*(t<.4?mix(.80,1.,smoothstep(0.,.4,t)):1.);float yd=.93+.10*(1.-t)*(1.-t)+.27*t*t;float yb=t<.45?-.46+.62*pow(1.-t/.45,2.2):-.46+1.66*pow((t-.45)/.55,9.2);float q=clamp((b.y-yb)/(yd-yb),0.,1.);float V=smoothstep(.5,1.,t);return hb*pow(1.-pow(1.-q,mix(3.4,1.35,V)),mix(.52,.9,V));}`
function grid(nu,nv,f){const p=[],u=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){p.push(...f(i/nu,j/nv));u.push(i/nu,j/nv)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;I.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(I);g.computeVertexNormals();return g}
const tube=(pts,r,mat,n=24,k=6)=>new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),false,'centripetal'),n,r,k),mat)
export class Boat{
  constructor(tex){
    const o=this.o=new THREE.Group(),b=this.body=new THREE.Group();o.add(b);this.pos=new THREE.Vector3(-890,0,-1290);this.psi=-1.85;this.u=2.2;this.heel=0;this.pitch=0;this.rud=0;this.boom=.4;this.side=1;this.power=1;this.flap=0;this.yawRate=0
    const m=(x,e,k)=>{const q=std({side:THREE.DoubleSide,...x},e,k);q.userData.gs=5;q.userData.gr=.2;q.userData.clean=['gel','sm','cloth'].includes(k);return q}
    const gel=m({color:0xf0efe9,roughness:.16,envMapIntensity:1},s=>{s.vertexShader='varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');s.fragmentShader='varying vec3 vL;\n'+s.fragmentShader.replace('#include <map_fragment>',`{float t=(vL.x+4.75)/9.5;float sh=.93+.10*(1.-t)*(1.-t)+.27*t*t;vec3 navy=vec3(.012,.03,.085);float w=fwidth(vL.y);float a=smoothstep(sh-.20-w,sh-.20,vL.y)*(1.-smoothstep(sh-.11,sh-.11+w,vL.y));float c=smoothstep(.05-w,.05,vL.y)*(1.-smoothstep(.14,.14+w,vL.y));diffuseColor.rgb=mix(diffuseColor.rgb,navy,max(a,c));diffuseColor.rgb=mix(vec3(.10,.018,.016),diffuseColor.rgb,smoothstep(.0,w,vL.y));}`)},'gel')
    const deck=m({color:0xe4e1d6,roughness:.62},s=>{s.vertexShader='varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');s.fragmentShader='varying vec3 vL;\n'+s.fragmentShader.replace('#include <map_fragment>',`{vec2 q=vL.xz/.012;float w=fwidth(q.x)+fwidth(q.y);float d=sin(q.x*3.14)*sin(q.y*3.14);diffuseColor.rgb*=1.-.10*smoothstep(0.,.8,d)*clamp(1.5-w,0.,1.);}`)},'deck')
    const smooth=m({color:0xefede6,roughness:.22},null,'sm')
    const teak=m({color:0xffffff,roughness:.72},s=>{s.uniforms.tW={value:tex.wood2};s.vertexShader='varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');s.fragmentShader='varying vec3 vL;uniform sampler2D tW;\n'+s.fragmentShader.replace('#include <map_fragment>',`{float z=vL.z/.055;float id=floor(z);vec3 a=texture(tW,vec2(vL.x*.9+id*.37,fract(id*.173)+fract(z)*.05)).rgb;float g=dot(a,vec3(.33));diffuseColor.rgb=mix(vec3(.30,.165,.075),vec3(.50,.31,.165),clamp(g*4.,0.,1.));float w=fwidth(z);float e=1.-smoothstep(.06,.06+w,abs(fract(z)-.5)*-1.+.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),e*clamp(1.2-w,0.,1.));}`)},'teak')
    const wood=m({color:0xffffff,roughness:.42},s=>{s.uniforms.tW={value:tex.wood2};s.fragmentShader='uniform sampler2D tW;\n'+s.fragmentShader.replace('#include <map_fragment>',`{vec3 a=texture(tW,vec2(vLP.x*.8+vLP.y*.9,vLP.z*.8+vLP.y*.07+vLP.x*.05)*1.6).rgb;diffuseColor.rgb=mix(vec3(.13,.052,.02),vec3(.36,.18,.08),clamp(dot(a,vec3(.33))*4.5,0.,1.));}`)},'wd'),steel=m({color:0xe2e4e6,roughness:.13,metalness:1},s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',`{vec3 Rw=(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz;float k=vn(Rw*vec3(3.5,7.,3.5)+vWP*vec3(.4,.2,.4));diffuseColor.rgb*=mix(.16,1.12,smoothstep(.30,.62,k))*mix(.55,1.,smoothstep(-.25,.1,Rw.y));}\n#include <lights_physical_fragment>`)},'st'),alu=m({color:0xc9ccd0,roughness:.36,metalness:.85},null,'al'),black=m({color:0x101112,roughness:.5},null,'bk'),win=m({color:0x07090b,roughness:.05,envMapIntensity:1.5},null,'wn'),rope=m({color:0xe9e6dc,roughness:.9},null,'rp'),ropeB=m({color:0x1a2f58,roughness:.9},null,'rb'),canvas=m({color:0x101d38,roughness:.97},null,'cv')
    const wireM=m({color:0x8d9296,roughness:.55,metalness:.4},null,'wi');const add=(g,mt,p)=>{const q=g.isMesh?g:new THREE.Mesh(g,mt);(p||b).add(q);return q}
    // hull
    const sec=(s,a,v)=>{const t=a,x=X0+a*L,yd=sheer(x),yb=Math.min(keel(t),yd-.002),q=(1-v)**2.1,V=sm(.5,1,t),w=halfBeam(x)*Math.pow(Math.max(0,1-Math.pow(1-q,3.4-2.05*V)),.52+.38*V);return [x-Math.pow(1-t,14)*.24*(1-q),yb+(yd-yb)*q,s*w]},den=a=>.5-.5*Math.cos(Math.PI*a),hull=s=>grid(110,30,(a,v)=>sec(s,den(a),v))
    add(hull(1),gel);add(hull(-1),gel)
    add(grid(20,30,(a,v)=>{const p=sec(1,0,v);return [p[0],p[1],(a*2-1)*p[2]]}),gel)
    // deck and cockpit
    const ck0=-4.25,ck1=-1.45,inner=x=>x>ck0&&x<ck1?Math.min(.99,halfBeam(x)-.2):0,dy=(x,z)=>{const hb=halfBeam(x)||.01;return sheer(x)+.07*(1-Math.min(1,(z/hb)**2))}
    for(const s of [1,-1]){for(const [a0,a1,n] of [[X0,ck0,4],[ck0+.001,ck1-.001,18],[ck1,4.75,50]])add(grid(n,8,(a,v)=>{const x=a0+(a1-a0)*a,z0=inner(x),z=z0+(halfBeam(x)-z0)*v;return [x,dy(x,z),s*z]}),deck)
      add(grid(60,1,(a,v)=>{const x=X0+a*L*.997;return [x,sheer(x)+v*.045+.005,s*(halfBeam(x)-.025)]}),wood);add(grid(60,1,(a,v)=>{const x=X0+a*L*.997;return [x,sheer(x)+.05,s*(halfBeam(x)-.045*v+.01)]}),wood)
      // coaming, seat, seat front
      add(grid(18,6,(a,v)=>{const x=ck0+(ck1-ck0)*a,z=inner(x),q=v*6;const P=[[.12,0],[.09,.26],[.03,.31],[-.05,.30],[-.09,.2],[-.13,-.1],[-.15,-.22]][Math.round(q)];return [x,dy(x,z)+P[1],s*(z+P[0])]}),smooth)
      add(grid(1,1,(a,v)=>[ck0+(ck1-ck0)*a,.80,s*(.42+.55*v)]),teak);add(grid(1,1,(a,v)=>[ck0+(ck1-ck0)*a,.80-.46*v,s*(.42-.03*v)]),smooth);add(grid(1,1,(a,v)=>[ck0+(ck1-ck0)*a,.80+.2*v,s*.86]),smooth)}
    add(grid(1,1,(a,v)=>[ck0+(ck1-ck0)*a,.34,-.42+.84*v]),teak);add(grid(1,1,(a,v)=>[ck0,.34+.7*v,-1+2*a]),smooth)
    // cabin trunk
    const cx0=-1.45,cx1=2.75,cw=x=>Math.min(.98,halfBeam(x)-.44)*(1-.25*sm(1.6,2.75,x)),ch=x=>.46*(1-.72*sm(.2,2.75,x))+.02
    const ctop=(x,z)=>sheer(x)+.05+ch(x)+.09*(1-(z/cw(x))**2)
    add(grid(40,20,(a,v)=>{const x=cx0+(cx1-cx0)*a,k=v*2-1,w=cw(x),z=w*k*.93;return [x,ctop(x,z),z]}),deck)
    for(const s of [1,-1]){add(grid(40,5,(a,v)=>{const x=cx0+(cx1-cx0)*a,w=cw(x);return [x,ctop(x,w*.93)*(1-v)+(sheer(x)+.03)*v+.0,s*(w*(.93+.09*v)+Math.sin(v*3.1416)*.012)]}),smooth)
      for(const [a,c] of [[-1.0,-.1],[.3,1.15]]){add(grid(14,4,(u,v)=>{const x=a+(c-a)*u,e=Math.pow(Math.abs(u*2-1),5),vv=.5+(v-.5)*(1-e*.6),w=cw(x),k=.2+vv*.52;return [x,ctop(x,w*.93)*(1-k)+(sheer(x)+.03)*k,s*(w*(.93+.09*k)+Math.sin(k*3.14)*.012+.012)]}),win)}
      add(tube([[-.42,0,0],[-.3,.06,0],[.3,.06,0],[1.2,.06,0],[1.4,0,0]].map(([x,y])=>[x,ctop(x,cw(x)*.7)+y,s*cw(x)*.7]),.017,wood,40))}
    add(grid(8,4,(a,v)=>{const z=(a*2-1)*cw(cx0)*.93;return [cx0-.02,ctop(cx0,z)*(1-v)+.34*v,z]}),wood);
    const B=new Builder();B.box('wd',cx0-.05,.62,0,.05,.60,.62);B.box('wd',cx0-.05,1.22,0,.05,.30,.62);for(let i=0;i<5;i++){B.box('bk',cx0-.078,1.27+i*.045,0,.008,.014,.40)}B.box('st',cx0-.085,1.19,.0,.02,.035,.09);B.box('wd',cx0-.05,.55,0,.07,.07,.76);for(const z of [-.36,.36])B.box('wd',cx0-.05,.6,z,.07,1.0,.06)
    for(let i=0;i<7;i++)B.box('wd',cx0-.075,.63+i*.13,0,.02,.012,.62);for(const z of [-.60,.60]){B.pushM(new THREE.Matrix4().makeRotationZ(Math.PI/2).setPosition(cx0-.03,1.16,z));B.cyl('st',0,0,0,.078,.03,28);B.cyl('win',0,.004,0,.066,.03,28);B.pop()}for(const z of [-.82,.82])B.box('wd',cx0-.05,.62,z*.96,.035,.55,.05)
    // cockpit cushions, coiled sheet tails, main hatch rails
    for(const s of [1,-1]){for(const [a,c] of [[-4.1,-2.85],[-2.8,-1.62]])add(grid(16,10,(u,v)=>{const e=Math.min(1,Math.sin(Math.PI*Math.min(1,Math.max(0,u)))*5)**.4,k=Math.min(1,Math.sin(Math.PI*v)*2.6)**.45;return [a+(c-a)*u,.80+.075*e*k+.006*Math.sin(u*19)*Math.sin(v*9),s*(.435+.43*v)]}),canvas)
      add(tube([...Array(90).keys()].map(i=>{const q=i*.42,r=.13+.012*Math.sin(i*2.1);return [-3.75+Math.cos(q)*r*1.25,.895+i*.0006+.006*Math.sin(i*1.3),s*.64+Math.sin(q)*r]}),.0075,s>0?rope:ropeB,360,6))}
    for(const z of [-.40,.40])B.box('st',-.9,ctop(-.9,0)+.035,z,1.3,.02,.02)
    B.box('sm',-.95,ctop(-.95,0)-.02,0,1.1,.07,.74);B.box('win',1.55,ctop(1.55,0)-.01,0,.52,.04,.52);B.box('sm',1.55,ctop(1.55,0)-.02,0,.6,.04,.6);B.box('sm',3.35,dy(3.35,0)-.01,0,.5,.05,.5)
    // spray hood
    add(grid(10,14,(a,v)=>{const t=a,an=v*Math.PI,x=-1.55+t*.95,w=.92*(1-.1*t);return [x,1.42+(Math.sin(an)**.6)*(.56-.50*t*t),-Math.cos(an)*w]}),canvas)
    // pedestal and wheel
    B.box('sm',-3.05,.34,0,.24,.72,.22);B.cyl('bk',-3.05,1.06,0,.13,.10,20);B.box('bk',-2.93,1.0,0,.02,.12,.18)
    const wheel=this.wheel=new THREE.Group();wheel.position.set(-3.24,1.0,0);wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.43,.016,10,48),steel));for(let i=0;i<6;i++){const s=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.42,6),steel);s.position.set(Math.cos(i*1.0472)*.21,Math.sin(i*1.0472)*.21,0);s.rotation.z=i*1.0472-Math.PI/2;wheel.add(s)}wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.08,14).rotateX(Math.PI/2),steel));const wg=new THREE.Group();wg.rotation.y=Math.PI/2;wg.position.copy(wheel.position);wheel.position.set(0,0,0);wg.add(wheel);b.add(wg)
    // winches, cleats, stanchions, rails, wires
    for(const s of [1,-1]){for(const [x,r] of [[-2.35,.075],[-3.35,.06]]){const y=dy(x,inner(x))+.31,z=s*(inner(x)-.0);B.cyl('st',x,y,z,r*1.06,.018,30);B.cyl('st',x,y+.018,z,r,.03,30,[1,1,1],r*.76);B.cyl('st',x,y+.048,z,r*.70,.075,30);B.cyl('st',x,y+.123,z,r*.72,.018,30,[1,1,1],r);B.cyl('bk',x,y+.141,z,r*.78,.010,30);B.cyl('st',x,y+.151,z,r,.014,30,[1,1,1],r*.86);B.cyl('st',x,y+.165,z,r*.5,.012,24);B.cyl('bk',x,y+.1765,z,r*.2,.002,12);add(tube([0,1,2,3,4,5,6,7,8,9,10,11,12].map(i=>[x+Math.cos(i*1.3)*r*.8,y+.055+i*.006,z+Math.sin(i*1.3)*r*.8]),.007,ropeB,60))}
      for(const x of [-4.4,.1,3.9]){const z=s*(halfBeam(x)-.14),y=dy(x,z);B.box('st',x,y,z,.05,.035,.03);B.box('st',x,y+.03,z,.2,.022,.028)}
      const st=[-3.6,-2.2,-.8,.6,1.9,3.0],P=st.map(x=>[x,sheer(x),s*(halfBeam(x)-.09)]);for(const p of P)B.cyl('st',p[0],p[1],p[2],.012,.62,8)
      for(const h of [.31,.61])add(tube([[-4.3,sheer(-4.3)+h,s*(halfBeam(-4.3)-.09)],...P.map(p=>[p[0],p[1]+h,p[2]]),[3.7,sheer(3.7)+h,s*(halfBeam(3.7)-.07)]],.0035,wireM,40,5))
      const bx=[3.7,4.55];add(tube([[3.7,sheer(3.7),s*(halfBeam(3.7)-.07)],[3.72,sheer(3.7)+.58,s*(halfBeam(3.7)-.07)],[4.3,sheer(4.3)+.62,s*.36],[4.78,sheer(4.7)+.62,0]],.014,steel,30));add(tube([[4.35,sheer(4.35),s*(halfBeam(4.35)-.05)],[4.42,sheer(4.35)+.6,s*.28]],.012,steel,4))
      add(tube([[-4.3,sheer(-4.3),s*(halfBeam(-4.3)-.09)],[-4.3,sheer(-4.3)+.62,s*(halfBeam(-4.3)-.09)],[-4.66,sheer(-4.6)+.62,s*.62],[-4.68,sheer(-4.6)+.62,s*.25],[-4.68,sheer(-4.6),s*.25]],.013,steel,40))
      // genoa track and jib sheet
      B.box('bk',-.2,dy(-.2,1.18),s*1.18,1.7,.018,.03)}
    // mast, spreaders, rigging
    const mx=.95,top=13.3,base=ctop(.95,0);this.mx=mx;this.top=top
    {const g=new THREE.CylinderGeometry(.062,.075,top-base,16);g.scale(1.35,1,.9);const q=add(g,alu);q.position.set(mx,(top+base)/2,0)}
    for(const [y,w] of [[5.3,.98],[9.2,.72]])for(const s of [1,-1]){const q=add(new THREE.CylinderGeometry(.018,.03,w,8),alu);q.scale.set(1.7,1,.7);q.rotation.x=s*Math.PI/2;q.position.set(mx-.06,y,s*w/2)}
    const wire=(p,q,r=.007)=>add(tube([p,[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],q],r,wireM,1,5))
    wire([4.5,1.22,0],[mx+.08,12.3,0]);wire([-4.6,1.05,0],[mx-.1,top,0]);for(const s of [1,-1]){const c=[mx-.08,sheer(mx)+.03,s*(halfBeam(mx)-.1)];wire(c,[mx-.06,5.3,s*.98]);wire([mx-.06,5.3,s*.98],[mx-.06,9.2,s*.72]);wire([mx-.06,9.2,s*.72],[mx,12.5,0]);wire([c[0]-.3,c[1],c[2]],[mx,5.2,0]);wire([mx-.06,5.3,s*.98],[mx,9.1,0]);B.cyl('st',c[0],c[1],c[2],.012,.25,8)}
    B.cyl('bk',mx,top,0,.012,.55,6);B.box('bk',mx+.1,top,0,.3,.02,.02)
    const vane=this.vane=new THREE.Group();vane.position.set(mx+.25,top+.12,0);const vb=new Builder();vb.box('bk',.0,0,0,.36,.012,.012);vb.poly('rb',[[-.18,0,0],[-.05,0,0],[-.05,.09,0],[-.2,.09,0]]);vb.build({bk:black,rb:ropeB},vane);b.add(vane)
    B.build({win,wd:wood,sm:smooth,bk:black,st:steel},b)
    // boom, vang, mainsheet
    const bm=this.bm=new THREE.Group();bm.position.set(mx-.1,2.42,0);b.add(bm);{const q=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,3.95,14),alu);q.rotation.z=Math.PI/2;q.scale.set(1.35,1,.85);q.position.x=-1.98;bm.add(q);bm.add(tube([[-1.05,-.05,0],[-.1,-.85,0]],.012,rope,2));for(const x of [-.6,-1.6,-2.6,-3.5]){const c=new THREE.Mesh(new THREE.TorusGeometry(.07,.008,6,18),black);c.rotation.y=Math.PI/2;c.position.x=x;bm.add(c)}}
    this.sheet=add(tube([[0,0,0],[0,1,0]],.009,rope,1,5));this.js=[1,-1].map(()=>add(tube([[0,0,0],[0,1,0]],.0085,ropeB,8,5)))
    // sails: cloth mesh is rebuilt every frame from an aerofoil shape
    const cloth=m({color:0xe9e8e2,roughness:.8},s=>{s.fragmentShader=s.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;varying vec2 vUvS;').replace('#include <map_fragment>',`{float v=vUvS.y*13.+vUvS.x*.35;float w=fwidth(v);float e=(1.-smoothstep(.018,.018+w,abs(fract(v)-.5)))*clamp(1.3-w*2.,0.,1.);diffuseColor.rgb*=1.-.07*e;float b=0.;for(int i=1;i<5;i++){float y=float(i)*.2;b=max(b,(1.-smoothstep(.0035,.0035+fwidth(vUvS.y),abs(vUvS.y-y)))*step(.35,vUvS.x));}diffuseColor.rgb*=1.-.16*b;}`).replace('#include <normal_fragment_maps>',`{vec2 q=vUvS*vec2(4.,12.);float e=.02;float r=length(vUvS-vec2(1.,0.));float an=atan(vUvS.y*3.,1.-vUvS.x);
      vec3 w0=vec3(q*1.6,1.);float n0=vn(w0)+.7*vn(vec3(an*22.,r*2.,3.))*exp(-r*2.2)+.35*vn(vec3(q*vec2(1.,7.),9.));float nx=vn(w0+vec3(e,0,0))+.35*vn(vec3((q+vec2(e,0))*vec2(1.,7.),9.)),ny=vn(w0+vec3(0,e,0))+.35*vn(vec3((q+vec2(0,e))*vec2(1.,7.),9.));float nb=vn(w0)+.35*vn(vec3(q*vec2(1.,7.),9.));
      vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);vec3 R1=cross(dpy,normal),R2=cross(normal,dpx);float det=dot(dpx,R1);float hh=(nb+.7*vn(vec3(an*22.,r*2.,3.))*exp(-r*2.2))*.016;vec3 gg=sign(det)*(dFdx(hh)*R1+dFdy(hh)*R2);normal=normalize(abs(det)*normal-gg);}`).replace('#include <opaque_fragment>',`{vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float bl=max(-dot(wn,uSun),0.);outgoingLight+=diffuseColor.rgb*uSunCol*sunVis(vWP)*bl*vec3(.36,.335,.28)*.34;}\n#include <opaque_fragment>`);s.vertexShader='varying vec2 vUvS;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvUvS=uv;')},'cloth')
    this.main=add(grid(18,30,()=>[0,0,0]),cloth);this.jib=add(grid(18,30,()=>[0,0,0]),cloth);this.main.frustumCulled=this.jib.frustumCulled=false
    // flag halyard pennant and coiled lines
    for(const z of [-.18,.18])add(tube([...Array(26).keys()].map(i=>[mx-.16+Math.cos(i*1.1)*.07*(1+.1*Math.sin(i)),base+.75-i*.004,z+Math.sin(i*1.1)*.018]).map((p,i)=>[p[0],p[1]+Math.sin(i*1.1)*.17,p[2]]),.006,z>0?ropeB:rope,140,5))
    b.traverse(q=>{if(q.isMesh){q.castShadow=q.receiveShadow=true;q.renderOrder=1}})
    this.cloth=cloth;this.t=0
    const dyn=new Set([this.main,this.jib,this.sheet,...this.js]),by=new Map();for(const q of [...b.children]){if(!q.isMesh||dyn.has(q))continue;q.updateMatrix();let g=q.geometry.index?q.geometry.toNonIndexed():q.geometry.clone();for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);g.applyMatrix4(q.matrix);if(!by.has(q.material))by.set(q.material,[]);by.get(q.material).push(g);b.remove(q)}
    for(const [mt,gs] of by){const q=new THREE.Mesh(mergeGeometries(gs),mt);q.castShadow=q.receiveShadow=true;q.renderOrder=1;b.add(q)}
  }
  sails(dt){ // boom: sheet angle (rad), side: +1 sail to starboard
    const s=this.side,A=this.boomS,f=this.flap,t=this.t,mx=this.mx;this.bm.rotation.y=A
    const set=(mesh,fn)=>{const p=mesh.geometry.attributes.position,N=18,M=30;let k=0;for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){const q=fn(i/N,j/M);p.array[k++]=q[0];p.array[k++]=q[1];p.array[k++]=q[2]}p.needsUpdate=true;mesh.geometry.computeVertexNormals()}
    const fl=(u,v)=>f*.16*Math.sin(t*15+u*7-v*4)*u*(1-.3*v)+f*.05*Math.sin(t*27+u*13+v*9)*u
    const full=Math.min(1,Math.abs(A)*4+.25)
    set(this.main,(u,v)=>{const c=3.78*Math.pow(1-v,.82)*(1)+.10+.55*Math.sin(Math.PI*Math.pow(v,.8))*(1-v*.5)*.9;const a=A*(1+.32*v)+s*.05*v;const d=s*full*(1-f*.8)*c*.115*4*u*(1-u)*(1.25-u*.5)*Math.min(1,v*8+.12)+fl(u,v)*c*.4;const x=-c*u,z=d;const ca=Math.cos(a),sa=Math.sin(a);return [mx-.1+x*ca+z*sa,2.5+v*10.65+(-.02*c*u),-x*sa+z*ca]})
    // jib: luff on the forestay, clew sheeted to leeward
    const T=[4.42,1.42],H=[mx+.20,12.0];const ja=s*(.20+Math.min(.62,Math.abs(A)*.62));const clew=[]
    set(this.jib,(u,v)=>{const lx=T[0]+(H[0]-T[0])*v,ly=T[1]+(H[1]-T[1])*v;const c=4.05*(1-v)*(1-.10*Math.sin(Math.PI*v))+.05;const a=ja*(1+.35*v);const d=s*(1-f*.8)*c*.135*4*u*(1-u)*(1.3-u*.6)+fl(u,v)*c*.5;const x=-c*u,ca=Math.cos(a),sa=Math.sin(a);const r=[lx+x*ca+d*sa,ly+u*.42*(1-v),-x*sa+d*ca];if(u===1&&v===0)clew.push(...r);return r})
    const ln=(m,pts,r,n)=>{m.geometry.dispose();m.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),n,r,5)}
    const be=[mx-.1-3.3*Math.cos(A),2.36,3.3*Math.sin(A)];ln(this.sheet,[be,[-1.75,1.98,0]].map(p=>p),.009,1)
    this.js.forEach((m,i)=>{const q=i?-1:1;ln(m,q===s?[clew,[-.35,1.12,q*1.18],[-2.3,1.42,q*(.99)]]:[clew,[1.3,1.75,q*.3+s*.2],[.6,1.35,q*1.05],[-.35,1.12,q*1.18],[-2.3,1.42,q*.99]],.0085,14)})
  }
  update(dt,inp,W,waves,T,solids){
    this.t+=dt;const tg=(inp.right?1:0)-(inp.left?1:0);this.rud+=(tg-this.rud)*(1-Math.exp(-dt*3));this.power=Math.min(1,Math.max(0,this.power+((inp.up?1:0)-(inp.down?1:0))*dt*.5))
    const mot=inp.motor?1:0;this.motor=(this.motor||0)+(mot-(this.motor||0))*(1-Math.exp(-dt*1.5))
    // wind blows toward W.dir (angle in the xz plane)
    const fx=Math.cos(this.psi),fz=Math.sin(this.psi);const wx=Math.cos(W.dir)*W.U-fx*this.u,wz=Math.sin(W.dir)*W.U-fz*this.u,aw=Math.hypot(wx,wz)
    const ax=wx*fx+wz*fz,az=-wx*fz+wz*fx;const awa=Math.atan2(az,-ax) // 0 = wind on the nose, sign = side it pushes to
    let twa=Math.abs(Math.atan2(Math.sin(W.dir+Math.PI-this.psi),Math.cos(W.dir+Math.PI-this.psi)));const lift=sm(.55,.95,twa);const pol=lift*(.62+.38*Math.sin(Math.min(twa,2.2)))*(twa>2.4?.82:1)
    this.side=awa>=0?1:-1;const ideal=Math.min(1.35,Math.max(.10,Math.abs(awa)*.62-.22)),ang=this.side*(ideal+(1-this.power)*.5);this.boomS=(this.boomS??ang)+(ang-(this.boomS??ang))*(1-Math.exp(-dt*2.4))
    const luff=1-Math.min(lift,.25+.75*this.power);this.flap+=(Math.max(0,luff-.12)*1.1-this.flap)*(1-Math.exp(-dt*3))
    const drive=pol*this.power,ts=3.7*Math.min(1,W.U/6.5)*drive+this.motor*4.8*(1-.5*drive);this.u+=(ts-this.u)*(1-Math.exp(-dt/(ts>this.u?4.5:7)))
    const yr=this.rud*(.10+.13*Math.min(1,this.u/2))*(.4+.6*Math.min(1,this.u));this.yawRate+=(yr-this.yawRate)*(1-Math.exp(-dt*2));this.psi+=this.yawRate*dt
    const lee=.05*drive*this.side;let nx=this.pos.x+(fx*this.u-fz*lee*this.u)*dt,nz=this.pos.z+(fz*this.u+fx*lee*this.u)*dt;let hit=0,px=0,pz=0
    for(const k of [4.4,0,-4.2]){const qx=nx+fx*k,qz=nz+fz*k;if(T.height(qx,qz)>-1.0){hit=1;const e=6,gx=T.height(qx+e,qz)-T.height(qx-e,qz),gz=T.height(qx,qz+e)-T.height(qx,qz-e),l=Math.hypot(gx,gz)||1;px-=gx/l;pz-=gz/l}
      if(qx>-1300&&qx<-700&&qz>-2100&&qz<-1450||true)for(const s of solids){if(Math.abs(s[0]-qx)>260||Math.abs(s[1]-qz)>260)continue;const dx=s[2]-s[0],dz=s[3]-s[1],L2=dx*dx+dz*dz||1,t=Math.min(1,Math.max(0,((qx-s[0])*dx+(qz-s[1])*dz)/L2)),ex=qx-s[0]-dx*t,ez=qz-s[1]-dz*t,d=Math.hypot(ex,ez),r=s[4]+1.5;if(d<r){hit=1;px+=ex/(d||1)*(r-d)*3;pz+=ez/(d||1)*(r-d)*3}}}
    if(hit){this.u*=Math.exp(-dt*3);nx+=px*dt*.9;nz+=pz*dt*.9}
    const lim=3950;this.pos.x=Math.min(lim,Math.max(-lim,nx));this.pos.z=Math.min(lim,Math.max(-lim,nz))
    // rigid body: heave, pitch and roll are damped springs driven by the wave surface averaged over the waterplane (120 Hz)
    const he=this.side*Math.min(.36,.30*drive*Math.sin(Math.min(Math.abs(awa),1.7))*Math.min(1.3,(aw/8)**2+.15))
    let hm=0,sx=0,sz=0;for(const k of [-3.2,-1.6,0,1.6,3.2])for(const j of [-.9,0,.9]){const y=waves.height(this.pos.x+fx*k-fz*j,this.pos.z+fz*k+fx*j,G.uTime.value);hm+=y/15;sx+=y*k/76.8;sz+=y*j/8.1}
    this.vy??=0;this.vp??=0;this.vr??=0;const squat=-.018*this.u*this.u/3.6,trim=.0022*this.u*this.u;this.pa=(this.pa||0)+dt;
    while(this.pa>=1/120){this.pa-=1/120;const q=1/120
      this.vy+=((hm+squat-this.pos.y)*14.4-this.vy*2.7)*q;this.pos.y+=this.vy*q
      this.vp+=((Math.atan(sx)+trim-this.pitch)*10.9-this.vp*2.2)*q;this.pitch+=this.vp*q
      this.vr+=((he-Math.atan(sz)*.75-this.heel)*5.8-this.vr*1.5)*q;this.heel+=this.vr*q}
    this.u=Math.max(0,this.u-9.81*sx*dt*.35) // surge: the boat slows as it climbs a wave
    this.o.position.copy(this.pos);this.o.rotation.set(0,-this.psi,0);this.body.rotation.set(this.heel,0,this.pitch,'YZX')
    this.wheel.rotation.z+=(-this.rud*1.6-this.wheel.rotation.z)*(1-Math.exp(-dt*5));this.vane.rotation.y=-Math.atan2(az,ax)+Math.PI;this.aw=aw;this.awa=awa;this.sails(dt);this.o.updateMatrixWorld(true)
  }
}
