// Resort, marina, boardwalk and the city, placed from OpenStreetMap outlines and LiDAR heights.
import {BASE} from './device.js'
import * as THREE from 'three'
import {get} from './bin.js'
import {std,G} from './env.js'
import {Builder} from './build.js'
const STU=[.56,.485,.37],STU2=[.50,.43,.325],ORG=[.30,.074,.024],WHT=[.86,.86,.84],TIM=[.12,.066,.036],DARK=[.06,.06,.065],CON=[.62,.60,.56]
let seed=9;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
export function materials(tex){
  const uvw=(s)=>s
  const M={}
  const glassX=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`{float r=fract(vColor.r*7.13+vColor.b*3.7);float on=step(1.-uNight*.55,r);totalEmissiveRadiance+=vec3(1.,.62,.28)*on*(.35+.9*fract(r*31.))*(uNight*1.15);}`).replace('#include <color_fragment>','diffuseColor.rgb=vec3(.035,.05,.06);')}
  M.glass=std({vertexColors:true,roughness:.06,metalness:0,envMapIntensity:1.6,color:0xffffff},glassX,'glass')
  const texd=(t,scale,k=1)=>s=>{s.uniforms.tD={value:t};s.fragmentShader='uniform sampler2D tD;\n'+s.fragmentShader.replace('#include <map_fragment>',`{vec3 q=texture(tD,vUvD*${scale.toFixed(3)}).rgb;float l=dot(q,vec3(.33));diffuseColor.rgb*=mix(vec3(1.),q/max(textureLod(tD,vec2(.5),9.).rgb,vec3(.02)),${k.toFixed(2)});}`).replace('varying vec3 vWP;','varying vec3 vWP;varying vec2 vUvD;');s.vertexShader='varying vec2 vUvD;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvUvD=uv;')}
  M.stucco=std({vertexColors:true,roughness:.93},texd(tex.stucco,.4,.8),'stu')
  M.con=std({vertexColors:true,roughness:.9},texd(tex.stucco,.22,1),'con')
  M.wood=std({vertexColors:true,roughness:.85},texd(tex.wood,.5,.9),'wood')
  M.timber=std({vertexColors:true,roughness:.7},texd(tex.wood2,.35,.7),'timber')
  const seam=(rough,metal,k)=>std({vertexColors:true,roughness:rough,metalness:metal},s=>{texd(tex.stucco,.1,.35)(s);s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     {float w=max(fwidth(vUvD.x),.0005);float q=abs(fract(vUvD.x/.42)-.5)*.42;float e=(1.-smoothstep(.02,.02+w*1.5,q))*clamp(.12/w,0.,1.);diffuseColor.rgb*=1.-.35*e;}`)},'seam'+k)
  M.roof=seam(.88,0,1);M.blue=seam(.85,.0,2)
  M.white=std({vertexColors:true,roughness:.35},null,'wht')
  M.metal=std({vertexColors:true,roughness:.35,metalness:.8},null,'met')
  M.wall=std({vertexColors:true,roughness:.9},s=>{ // procedural facades for the city
    texd(tex.stucco,.3,.8)(s);s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     {vec2 u=vUvD;vec2 c=vec2(2.9,3.25);vec2 id=floor(u/c),f=fract(u/c)*c;vec2 w=max(fwidth(u),vec2(.002));float sh=step(id.y,.5);
      vec2 a=mix(vec2(.75,1.0),vec2(.3,.5),sh),b=mix(vec2(2.15,2.55),vec2(2.65,2.8),sh);vec2 m=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));float k=m.x*m.y;float far=clamp(1.-max(w.x,w.y)/1.6,0.,1.);k=mix(.28,k,far);
      vec2 a2=a-.1,b2=b+.1;vec2 m3=smoothstep(a2-w,a2+w,f)*(1.-smoothstep(b2-w,b2+w,f));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.5+.35,(m3.x*m3.y-k)*far);
      float r=fract(sin(dot(id,vec2(12.98,78.2))+vColor.r*91.)*4375.5);diffuseColor.rgb*=vec3(.74,.70,.63);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.06,.07)*(.6+r),k);roughnessFactor=mix(roughnessFactor,.12,k*far);
      gWin=k*step(1.-uNight*.26,r)*uNight*mix(.3,1.,far);}`).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(1.,.62,.28)*gWin*.9;').replace('void main() {','float gWin=0.;\nvoid main() {')},'wall')
  M.flat=std({vertexColors:true,roughness:.92},texd(tex.roof,.25,.8),'flat')
  M.lamp=std({color:0,emissive:0xffc27a,emissiveIntensity:0},null,'lamp')
  return M
}
// ---- resort helpers
function windowUnit(B,x,y,w=1.7,h=1.5,awn=true){ // on wall plane z=0, facing +z
  const r=[R(),R(),R()];B.box('white',x,y-.08,.05,w+.24,h+.2,.14,[.72,.68,.6],'b')
  B.poly('glass',[[x-w/2,y,.125],[x-.04,y,.125],[x-.04,y+h,.125],[x-w/2,y+h,.125]],r);B.poly('glass',[[x+.04,y,.125],[x+w/2,y,.125],[x+w/2,y+h,.125],[x+.04,y+h,.125]],r)
  if(awn){B.poly('roof',[[x-w/2-.15,y+h+.02,.55],[x+w/2+.15,y+h+.02,.55],[x+w/2+.15,y+h+.42,.0],[x-w/2-.15,y+h+.42,.0]],ORG);B.poly('roof',[[x-w/2-.15,y+h+.02,.55],[x-w/2-.15,y+h+.42,.0],[x-w/2-.15,y+h+.02,.0]],ORG);B.poly('roof',[[x+w/2+.15,y+h+.02,.55],[x+w/2+.15,y+h+.02,.0],[x+w/2+.15,y+h+.42,.0]],ORG)}
}
function balcony(B,x,y,w=2.5,d=1.45){const o=[[x-w/2,0],[x-w/2,d*.45],[x-w*.22,d],[x+w*.22,d],[x+w/2,d*.45],[x+w/2,0]];B.prism('stucco',o,y-.16,y+.02,STU);for(let i=0;i<5;i++)B.beam('stucco',[o[i][0],y+.5,o[i][1]],[o[i+1][0],y+.5,o[i+1][1]],.1,1.0,STU)
  B.poly('glass',[[x-.8,y+.05,.06],[x+.8,y+.05,.06],[x+.8,y+2.2,.06],[x-.8,y+2.2,.06]],[R(),R(),R()])}
function trussGable(B,x,y,z,w,d,h,back=true){ // open white truss under a copper roof, ridge along z
  B.gable('roof',back?'stucco':null,x,y,z-.6,w,d,h,.45,ORG,STU);const f=z+d/2+.05,s=h/(w/2);const k=(a,b,t=.34)=>B.beam('stucco',a,b,t,t,[.84,.77,.64])
  k([x-w/2,y,f],[x,y+h,f]);k([x+w/2,y,f],[x,y+h,f]);k([x-w/2,y+.1,f],[x+w/2,y+.1,f]);k([x,y,f],[x,y+h,f],.42);k([x-w*.22,y,f],[x,y+h*.5,f],.26);k([x+w*.22,y,f],[x,y+h*.5,f],.26)
  B.poly('glass',[[x-w/2+.3,y+.1,f-.12],[x+w/2-.3,y+.1,f-.12],[x,y+h-.3,f-.12]],[.1,.2,.3])}
function resort(B,rings){
  const gy=1.2,FL=3.05
  const face=(x,z,ry,fn)=>{B.push(x,0,z,ry);fn();B.pop()} // local +z faces outward
  // tower: core, south slab, shoulders, north stub (sizes from LiDAR)
  B.box('stucco',-916,gy,-1846,23,59,11,STU);B.box('stucco',-917.5,gy,-1834.6,45,53.8,13.2,STU)
  B.box('stucco',-934.5,gy+9,-1846,15,42,10,STU);B.box('stucco',-898,gy+9,-1846,14,42,10,STU);B.box('stucco',-916,gy,-1856.5,24,41,11,STU);B.box('stucco',-917.5,gy,-1838,50,11,22,STU2)
  // four south bays with trussed gables, one window pair each, balconies at the bay joints
  for(let i=0;i<4;i++){const x=-934.4+i*11.25;face(x,-1828,0,()=>{B.box('stucco',0,gy+10,.35,7.6,45,.9,STU,'b');B.push(0,0,.8);for(let f=0;f<14;f++){const y=gy+12.2+f*FL;windowUnit(B,-1.75,y);windowUnit(B,1.75,y)}B.pop()
      for(const s of [-1,1])for(let f=0;f<14;f++){B.push(0,0,.02);balcony(B,s*5.05,gy+11.2+f*FL,2.0,1.35);B.pop()}
      for(let f=0;f<3;f++)for(const q of [-3.4,0,3.4])windowUnit(B,q,gy+1.6+f*3.2,2.4,1.9,f==1)})
    trussGable(B,x,gy+53.8,-1834.6,9.6,13.4,5.4)}
  for(const [x,ry] of [[-895,Math.PI/2],[-940,-Math.PI/2]])face(x,-1834.6,ry,()=>{for(let f=0;f<14;f++){windowUnit(B,-3.6,gy+12.2+f*FL);windowUnit(B,3.4,gy+12.2+f*FL);balcony(B,0,gy+11.2+f*FL,2.4,1.4)}for(let f=0;f<3;f++)for(const q of [-4,0,4])windowUnit(B,q,gy+1.6+f*3.2,2.2,1.9,false)})
  // east and west shoulders with their own cross gables
  for(const [x,ry,cx] of [[-891,Math.PI/2,-898],[-942,-Math.PI/2,-934.5]]){face(x,-1846,ry,()=>{for(let f=0;f<13;f++){windowUnit(B,-2.4,gy+12.2+f*FL);windowUnit(B,2.4,gy+12.2+f*FL)}});B.push(cx,0,-1846,ry);trussGable(B,0,gy+51,0,10.2,15,5.8);B.pop()}
  for(const x of [-934.5,-898])face(x,-1851,Math.PI,()=>{for(let f=0;f<13;f++){windowUnit(B,2.6,gy+12.2+f*FL);balcony(B,-2.6,gy+11.2+f*FL,2.6,1.4)}})
  // crown: twin gables
  for(const x of [-921.6,-910.4])trussGable(B,x,gy+59,-1846,10.4,11.6,5.6);B.push(-916,0,-1846,Math.PI);for(const x of [-5.6,5.6])trussGable(B,x,gy+59,0,10.4,11.6,5.6);B.pop()
  face(-916,-1840.4,0,()=>{for(const q of [-7,-3.5,3.5,7])windowUnit(B,q,gy+55.4,1.6,1.4,false)})
  B.push(-916,0,-1856.5,Math.PI);trussGable(B,0,gy+41,0,22,11.4,12);for(let f=0;f<9;f++){B.push(0,0,5.5);for(const q of [-8.6,8.6])balcony(B,q,gy+13+f*FL,2.6,1.4);for(const q of [-5,-1.7,1.7,5])windowUnit(B,q,gy+14+f*FL);B.pop()}B.pop()
  for(const [x,z] of [[-943.2,-1850],[-892,-1840.5]]){B.box('stucco',x,gy,z,2,60.5,2,STU2);B.box('stucco',x,gy+60.5,z,2.6,.5,2.6,STU);B.gable('roof',null,x,gy+61.6,z,2.4,2.6,1.1,.2,ORG);for(const a of [-1,1])for(const b of [-1,1])B.box('stucco',x+a*.9,gy+61,z+b*.9,.25,.7,.25,STU)}
  // park wing, six floors with a copper roof
  B.box('stucco',-916,gy,-1880,23,24,36,STU);B.gable('roof','stucco',-916,gy+24,-1880,23,36,4.6,.6,ORG,STU)
  for(const [x,ry] of [[-904.5,Math.PI/2],[-927.5,-Math.PI/2]])face(x,-1880,ry,()=>{for(let i=0;i<9;i++){for(let f=0;f<4;f++)windowUnit(B,-15.2+i*3.8,gy+10+f*3.05,2.5,1.5);B.box('stucco',-17.1+i*3.8,gy+9,.15,.35,15,.4,STU2)}B.box('white',0,gy+21.6,.1,35,2,.06,[.10,.12,.13])})
  B.box('stucco',-922,gy,-1899,9,30,6,STU);B.box('stucco',-910,gy,-1899,9,31,6,STU);B.push(-922,0,-1899,Math.PI);trussGable(B,0,gy+30,0,8.6,6,4);B.pop();B.push(-910,0,-1899,Math.PI);trussGable(B,0,gy+31,0,8.6,6,4);B.pop()
  // podium
  B.prism('stucco',rings.pod,-1.5,9.2,STU,'flat',[.62,.58,.52]);const P=rings.pod;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];B.beam('stucco',[a[0],9.45,a[1]],[b[0],9.45,b[1]],.35,.55,[.86,.80,.69]);const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<7)continue;
    let A=0;for(let k=0;k<P.length;k++){const p=P[k],q=P[(k+1)%P.length];A+=p[0]*q[1]-q[0]*p[1]}const s=A>0?1:-1,nx=s*(b[1]-a[1])/l,nz=-s*(b[0]-a[0])/l;face((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(nx,nz),()=>{const n=Math.floor(l/4.2);for(let k=0;k<n;k++){const x=(k-(n-1)/2)*4.2;windowUnit(B,x,5.2,3.2,2.3,true);windowUnit(B,x,1.7,3.2,2,false)}})}
  for(const [x,z,w,d,h] of [[-959,-1909,14,22,6.5],[-933,-1909,14,16,6]]){B.push(x,0,z,Math.PI/2);B.box('stucco',0,9.2,0,w,2,d,STU);trussGable(B,0,11.2,0,w,d,h);B.pop()}
  // blue-awning lakeside terrace
  for(let i=0;i<4;i++){B.push(-975+0,0,-1900+i*6.2,-Math.PI/2);B.gable('blue','blue',0,12.2,0,6,9,2.2,.2,[.03,.13,.52],[.03,.13,.52],.08);for(const a of [-2.9,2.9])for(const b of [-4.3,4.3])B.cyl('white',a,9.2,b,.07,3,6,WHT);B.pop()}
  // covered lake stairs, sloping copper roofs at the south foot
  for(const x of [-938,-926])B.poly('roof',[[x-4,4,-1819],[x+4,4,-1819],[x+4,11,-1827.4],[x-4,11,-1827.4]],ORG)
  // parking garage: open decks
  const g=[[-911.2,-1964.8],[-834.8,-1946.8],[-841.6,-1908],[-924,-1926]];const gx=-878,gz=-1936;const inn=g.map(p=>[gx+(p[0]-gx)*.965,gz+(p[1]-gz)*.94])
  B.prism('con',inn,2,22.2,[.055,.055,.06]);for(let f=0;f<6;f++){B.prism('con',g,4+f*3.3,5.35+f*3.3,STU,'con',CON)};for(let i=0;i<4;i++){const a=g[i],b=g[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/8.5);for(let k=0;k<=n;k++)B.box('con',a[0]+(b[0]-a[0])*k/n,2,a[1]+(b[1]-a[1])*k/n,.9,20.5,.9,STU)}
  B.push(-920.5,0,-1930,-.23);B.box('stucco',0,2,0,12,29,8,STU);for(const s of [-3,3])trussGable(B,s,31,0,5.8,8,3);B.pop()
  // porte-cochere
  B.push(-945,0,-1939,.72);B.box('con',0,6.2,0,20,1.3,20,STU);for(const a of [-8,8])for(const b of [-8,8])B.box('stucco',a,2,b,1.2,4.3,1.2,STU);B.pop()
  // timber lake offices on pilings
  B.push(-1034.7,0,-1918.5);for(const a of [-9.3,-3.1,3.1,9.3])for(const b of [-14,-5,5,14])B.cyl('timber',a,-6,b,.42,20,10,TIM);B.box('timber',0,3.6,0,20,.7,31,TIM);B.box('glass',0,4.3,1,15,3,24,[.2,.3,.9]);B.box('timber',0,7.3,0,21,1.1,31.5,[.36,.21,.10]);B.box('glass',0,8.4,0,17.5,3.6,27,[.5,.1,.4]);for(let i=0;i<10;i++)for(const s of [-8.8,8.8])B.box('timber',s,8.4,-13+i*2.9,.25,3.6,.3,TIM)
    B.box('timber',0,12,0,22,1.8,33,[.50,.30,.12]);B.box('timber',-1,13.8,3,10,2.6,13,TIM);B.box('timber',4,13.8,-9,5,1.8,6,TIM);B.pop()
  B.push(-1036,0,-1955);B.box('wood',0,1.9,0,18,.35,42,[.62,.5,.4]);for(let i=0;i<8;i++)for(const s of [-8.6,8.6])B.cyl('timber',s,-5,-20+i*5.8,.25,8.3,8,TIM);B.pop()
}
export async function buildTown(T,tex,scene){
  const [bl,piers,blue]=await Promise.all(['buildings','piers','blue'].map(f=>get(`${BASE}/data/${f}.json`)))
  const M=materials(tex),g=new THREE.Group();const RB=new Builder(),skip=new Set([1068866013,559519089])
  const pod=bl.find(b=>b.id===559519089)
  resort(RB,{pod:pod.p});
  const inG=(x,z)=>x>-930&&x<-830&&z>-1970&&z<-1904||(x>-1046&&x<-1024&&z>-1936&&z<-1902)||(x>-960&&x<-930&&z>-1955&&z<-1925)||(x>-960&&x<-890&&z>-1870&&z<-1822)
  // --- city, split into tiles for culling
  const tiles={},tile=(x,z)=>{const k=Math.floor(x/1024)+','+Math.floor(z/1024);return tiles[k]||(tiles[k]=new Builder())}
  const pal=[[.70,.66,.58],[.55,.50,.43],[.62,.62,.60],[.42,.30,.22],[.50,.33,.25],[.76,.74,.70],[.44,.47,.46],[.36,.42,.46],[.60,.52,.40]]
  for(const b of bl){let cx=0,cz=0;for(const p of b.p){cx+=p[0];cz+=p[1]}cx/=b.p.length;cz/=b.p.length;if(skip.has(b.id)||inG(cx,cz))continue
    if(cx>-1070&&cx<-840&&cz>-1822&&cz<-1630){b.h=Math.min(b.h,4);b.g=.6}const B=tile(cx,cz);let A=0;for(let i=0;i<b.p.length;i++){const p=b.p[i],q=b.p[(i+1)%b.p.length];A+=p[0]*q[1]-q[0]*p[1]}A=Math.abs(A/2);const c=pal[Math.floor(R()*pal.length)].map(v=>v*(.85+R()*.3)),rc=b.c.map(v=>Math.pow(v/255,2.2)*1.0);const y=Math.max(b.g,.3)
    if(A<420&&b.h<11&&b.p.length<=14){ // house: hip-less gable on the oriented bounds
      let best=null;for(let i=0;i<b.p.length;i++){const p=b.p[i],q=b.p[(i+1)%b.p.length],a=Math.atan2(q[1]-p[1],q[0]-p[0]),cs=Math.cos(a),sn=Math.sin(a);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const r of b.p){const u=r[0]*cs+r[1]*sn,v=-r[0]*sn+r[1]*cs;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}const ar=(u1-u0)*(v1-v0);if(!best||ar<best.ar)best={ar,a,u0,u1,v0,v1}}
      const {a,u0,u1,v0,v1}=best,cs=Math.cos(a),sn=Math.sin(a),mu=(u0+u1)/2,mv=(v0+v1)/2;let w=u1-u0,d=v1-v0,ry=-a;if(w>d){[w,d]=[d,w];ry-=Math.PI/2}
      const rh=Math.min(w*.32,3.2),wh=Math.max(b.h-rh*.6,2.5);B.push(mu*cs-mv*sn,0,mu*sn+mv*cs,ry);B.box('wall',0,y-2,0,w,wh+2,d,c,'tu');B.gable('flat','wall',0,y+wh,0,w,d,rh,.5,rc.map(v=>Math.min(v,.32)),c);B.pop()}
    else{const tall=b.h>30,cc=tall?[.68,.62,.53]:c;B.prism('wall',b.p,y-2,y+b.h,cc,'flat',rc);for(let i=0;i<b.p.length;i++){const p=b.p[i],q=b.p[(i+1)%b.p.length];if(Math.hypot(q[0]-p[0],q[1]-p[1])>2)B.beam('con',[p[0],y+b.h+.25,p[1]],[q[0],y+b.h+.25,q[1]],.4,.6,cc)}
      if(tall){for(let f=1;f<b.h/3.25;f++)for(let i=0;i<b.p.length;i++){const p=b.p[i],q=b.p[(i+1)%b.p.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>12){const mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,dx=(q[0]-p[0])/l*l*.3,dz=(q[1]-p[1])/l*l*.3;B.beam('con',[mx-dx,y+f*3.25,mz-dz],[mx+dx,y+f*3.25,mz+dz],2.4,.22,[.78,.75,.7])}}B.box('wall',cx,y+b.h,cz,9,4,9,cc)}
      else if(A>500)for(let k=0;k<Math.min(8,A/250);k++)B.box('con',cx+(R()-.5)*Math.sqrt(A)*.5,y+b.h,cz+(R()-.5)*Math.sqrt(A)*.5,2.2,1.3,1.8,[.6,.6,.58])}
  }
  // --- docks. Floating decks sit 0.5 m above the lake
  const D=new Builder(),solids=[];const WD=[.60,.53,.45]
  const lineDeck=(B,a,b,w,y=.5)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)return;const ry=Math.atan2(b[0]-a[0],b[1]-a[1]);B.push((a[0]+b[0])/2,0,(a[1]+b[1])/2,ry);B.box('wood',0,y-.22,0,w,.22,l,WD);B.box('con',0,-.4,0,w*.86,y+.16,l*.98,[.20,.20,.19]);B.box('wood',w/2,y-.24,0,.12,.30,l,[.42,.34,.27]);B.box('wood',-w/2,y-.24,0,.12,.30,l,[.42,.34,.27]);B.pop();solids.push([a[0],a[1],b[0],b[1],w/2])}
  const pile=(B,x,z,h=2.7)=>{B.cyl('timber',x,-6,z,.17,6+h,9,[.25,.19,.14]);B.cyl('white',x,h,z,.2,.22,9,WHT,.02)}
  piers.forEach((p,i)=>{if(p.k==='breakwater'){for(let j=0;j<p.p.length-1;j++){const a=p.p[j],b=p.p[j+1],n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/3.2);for(let k=0;k<=n;k++){pile(D,a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,1.3+R()*.4)}}return}
    if(i===0||i===2){D.prism('wood',p.p,.2,.75,WD);return}
    if(p.closed){D.prism('wood',p.p,.18,.55,WD);D.prism('con',p.p,-.5,.18,[.2,.2,.19]);for(let j=0;j<p.p.length-1;j++)solids.push([...p.p[j],...p.p[j+1],.4])}else for(let j=0;j<p.p.length-1;j++)lineDeck(D,p.p[j],p.p[j+1],i<20?2.6:1.9)
    if(p.p.length<30)for(let j=0;j<p.p.length;j+=2)pile(D,p.p[j][0]+.9,p.p[j][1]+.9,2)})
  lineDeck(D,[-1057.5,-1936],[-1047,-1977],3.4,1.0);lineDeck(D,[-1066,-1886],[-1066.6,-1868.5],3.4,.6)
  // boardwalk furniture: rail posts, ropes, lamps
  const bw=piers[3].p,lamps=[];const rail=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<3)return;const n=Math.max(1,Math.round(l/2.4));for(let k=0;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;D.box('timber',x,.55,z,.14,1.05,.14,[.36,.27,.19]);if(k%7===3)pile(D,x,z,3.1);if(k%5===0){D.cyl('metal',x,1.6,z,.05,1.5,6,[.12,.14,.13]);lamps.push([x,3.2,z])}}D.beam('timber',[a[0],1.6,a[1]],[b[0],1.6,b[1]],.16,.07,[.40,.30,.21]);D.beam('timber',[a[0],1.1,a[1]],[b[0],1.1,b[1]],.05,.12,[.36,.27,.19])}
  for(let j=0;j<bw.length-1;j++)if(bw[j][0]<-1000||bw[j][1]>-1660)rail(bw[j],bw[j+1])
  // white arched footbridge at the marina mouth
  D.push(-1067.2,0,-1854.5);for(const z of [-13.5,13.5]){D.box('con',0,-3,z,5.2,5.6,5.2,[.80,.76,.66]);for(const a of [-1.9,1.9])for(const b of [-1.9,1.9])D.box('white',a,2.6,z+b,.5,4.2,.5,[.86,.82,.72]);D.box('white',0,6.7,z,5,.5,5,[.86,.82,.72]);D.gable('roof','white',0,7.2,z,4.8,4.8,2.1,.4,ORG,[.86,.82,.72]);lamps.push([-1067.2,6.3,-1854.5+z])}
  {let q=null;for(let k=0;k<=16;k++){const t=k/16*2-1,z=t*11.5,y=2.7+2.5*(1-t*t);if(q){for(const s of [-1.6,1.6]){D.beam('white',[s,q[1]-.5,q[0]],[s,y-.5,z],.34,1.1,[.88,.84,.74]);D.beam('white',[s,q[1]+1.1,q[0]],[s,y+1.1,z],.12,.12,[.88,.84,.74])}D.beam('wood',[0,q[1],q[0]],[0,y,z],3,.16,WD)}for(const s of [-1.6,1.6])D.box('white',s,y,z,.1,1.1,.1,[.88,.84,.74]);q=[z,y]}}D.pop()
  // covered slips
  const boats=[],cover=(x,z,L,W,ry)=>{D.push(x,0,z,ry);const n=Math.max(1,Math.round(L/6.6)),s=L/n;for(let k=0;k<n;k++){const u=(k-(n-1)/2)*s;D.gable('blue','blue',u,4.5,0,s*.97,W,1.15,.05,[.018,.10,.50],[.02,.11,.50],.07)}for(let k=0;k<=n;k++)for(const v of [-W/2+.2,0,W/2-.2])D.cyl('white',(k-n/2)*s,.3,v,.06,4.3,6,[.8,.8,.8]);D.pop()}
  const near=b=>Math.hypot(b[0]+950,b[1]+1780)<330
  for(const b of blue){let [x,z,L,W,a]=b;if(W>4&&L<220&&W<26&&Math.abs(x)<4000)cover(x,z,L,W,-a)}
  const row=(x0,x1,z,s,len,p)=>{for(let x=x0;x<x1;x+=len>10?5.6:4.6)if(R()<p)boats.push([x,z,s>0?-Math.PI/2:Math.PI/2,(len+R()*2-1)/10,R()])}
  row(-1026,-878,-1678,-1,13,.93);row(-1000,-878,-1663,1,9,.85);row(-1040,-878,-1711,1,11,.9);row(-1038,-900,-1794,-1,9,.85);row(-1040,-878,-1763,-1,8,.7);row(-1040,-878,-1748,1,8,.7);row(-1038,-880,-1726,-1,8,.7);row(-1036,-985,-1863,-1,7,.7);row(-1036,-985,-1850,1,7,.7)
  for(const p of [piers[11],piers[12]])for(let k=0;k<5;k++)boats.push([p.p[0][0]+(p.p[p.p.length-1][0]-p.p[0][0])*k/5+4,p.p[0][1]+(p.p[p.p.length-1][1]-p.p[0][1])*k/5,R()*6,.65,R()])
  for(const b of blue){const [x,z,L,W,a]=b;if(near(b)||L>220||W>26)continue;for(let k=0;k<L/5;k++)if(R()<.7){const u=(k+.5)*5-L/2,s=R()<.5?-1:1;boats.push([x+Math.cos(a)*u-Math.sin(a)*s*W*.3,z+Math.sin(a)*u+Math.cos(a)*s*W*.3,-a+s*Math.PI/2,.75+R()*.2,R()])}}
  const mats=M;RB.build(mats,g);D.build(mats,g);for(const k in tiles)tiles[k].build(mats,g)
  // lamps
  const lm=new THREE.InstancedMesh(new THREE.SphereGeometry(.16,10,8),M.lamp,lamps.length),m4=new THREE.Matrix4();lamps.forEach((p,i)=>lm.setMatrixAt(i,m4.makeTranslation(...p)));g.add(lm);lm.frustumCulled=false
  // moored motor cruisers
  const C=new Builder();{const hb=x=>1.55*Math.pow(Math.max(0,1-Math.pow(Math.max(0,(x+.5)/5.5),2.4)),.7)*(x<-.5?1:1);const st=[];for(let i=0;i<=16;i++){const x=-5+i*.625;st.push([x,hb(x),1.05+Math.max(0,x+1)*.09])}
    for(let i=0;i<16;i++){const [x,w,y]=st[i],[X,W,Y]=st[i+1];for(const s of [1,-1]){const q=(p)=>s>0?p:p.slice().reverse();const t=(a,b)=>[a,b];C.poly('white',q([[x,y*.62,w*s],[X,Y*.62,W*s],[X,Y,W*s*1.02],[x,y,w*s*1.02]]),WHT);C.poly('white',q([[x,-.4,w*.72*s],[X,-.4,W*.6*s],[X,Y*.62,W*s],[x,y*.62,w*s]]),[.80,.81,.82])}if(x>-3.2)C.poly('white',[[x,y,w],[X,Y,W],[X,Y,-W],[x,y,-w]],[.82,.82,.80])}
    C.poly('white',[[-5,-.4,-1.1],[-5,-.4,1.1],[-5,1.05,1.55],[-5,1.05,-1.55]],WHT);C.poly('white',[[-5,.5,1.4],[-3,.5,1.4],[-3,.5,-1.4],[-5,.5,-1.4]],[.6,.57,.5])
    const F=[[-3.2,1.2],[1.6,1.05]];C.poly('glass',[[1.9,1.3,1.0],[1.9,1.3,-1.0],[.7,2.35,-.95],[.7,2.35,.95]],[.3,.3,.3]);for(const s of [1,-1]){const p=[[-3,1.05,1.2*s],[1.9,1.3,1.0*s],[.7,2.35,.95*s],[-3,2.35,1.1*s]];C.poly('glass',s>0?p:p.reverse(),[.4,.2,.1])}C.box('white',-1.3,2.32,0,4.5,.14,2.4,WHT);C.poly('white',[[-3,1,-1.2],[-3,1,1.2],[-3,2.35,1.1],[-3,2.35,-1.1]],[.3,.3,.3]);C.box('white',-2.6,2.4,0,.15,.9,2.2,WHT)}
  for(const k in C.b){const im=new THREE.InstancedMesh(C.geo(k),M[k],boats.length);boats.forEach((b,i)=>{m4.makeRotationY(b[2]).setPosition(b[0],.02,b[1]);m4.multiply(new THREE.Matrix4().makeScale(b[3],b[3],b[3]));im.setMatrixAt(i,m4);if(k==='white')im.setColorAt(i,new THREE.Color().setHSL(.6,.3,b[4]<.12?.25:.95))});im.frustumCulled=false;g.add(im)}
  g.traverse(o=>{if(o.isMesh){o.matrixAutoUpdate=false;o.renderOrder=3;o.geometry.computeBoundingSphere()}});scene.add(g)
  return {g,M,solids}
}
