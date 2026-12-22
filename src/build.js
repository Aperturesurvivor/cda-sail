// Small geometry builder: many simple parts merged by material.
import * as THREE from 'three'
const V=(x,y,z)=>[x,y,z]
export class Builder{
  constructor(){this.b={};this.M=[new THREE.Matrix4()]}
  get m(){return this.M[this.M.length-1]}
  push(x=0,y=0,z=0,ry=0,s=1){const m=new THREE.Matrix4().makeRotationY(ry);m.setPosition(x,y,z);if(s!==1)m.multiply(new THREE.Matrix4().makeScale(s,s,s));this.M.push(this.m.clone().multiply(m));return this}
  pushM(m){this.M.push(this.m.clone().multiply(m));return this}
  pop(){this.M.pop();return this}
  t(k){return this.b[k]||(this.b[k]={p:[],n:[],u:[],c:[],i:[]})}
  poly(k,pts,col=[1,1,1],uvs){ // planar convex polygon, counter-clockwise from outside; uv in metres
    const t=this.t(k),o=t.p.length/3,a=new THREE.Vector3(...pts[0]),b=new THREE.Vector3(...pts[1]),c=new THREE.Vector3(...pts[2]);const e=b.clone().sub(a),n=e.clone().cross(c.clone().sub(a)).normalize()
    let ux,uy;if(Math.abs(n.y)>.95){ux=new THREE.Vector3(1,0,0);uy=new THREE.Vector3(0,0,1)}else{ux=new THREE.Vector3(0,1,0).cross(n).normalize();uy=n.clone().cross(ux)}
    const nn=n.clone().transformDirection(this.m),v=new THREE.Vector3()
    pts.forEach((p,i)=>{v.set(...p);t.u.push(uvs?uvs[i][0]:v.dot(ux),uvs?uvs[i][1]:v.dot(uy));v.applyMatrix4(this.m);t.p.push(v.x,v.y,v.z);t.n.push(nn.x,nn.y,nn.z);t.c.push(...col)});for(let i=1;i<pts.length-1;i++)t.i.push(o,o+i,o+i+1)}
  box(k,x,y,z,w,h,d,col,skip=''){ // centre x,z ; base y
    const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,g=y,t=y+h
    if(!skip.includes('f'))this.poly(k,[V(a,g,f),V(b,g,f),V(b,t,f),V(a,t,f)],col);if(!skip.includes('b'))this.poly(k,[V(b,g,e),V(a,g,e),V(a,t,e),V(b,t,e)],col)
    this.poly(k,[V(b,g,f),V(b,g,e),V(b,t,e),V(b,t,f)],col);this.poly(k,[V(a,g,e),V(a,g,f),V(a,t,f),V(a,t,e)],col)
    if(!skip.includes('t'))this.poly(k,[V(a,t,f),V(b,t,f),V(b,t,e),V(a,t,e)],col);if(!skip.includes('u'))this.poly(k,[V(a,g,e),V(b,g,e),V(b,g,f),V(a,g,f)],col);return this}
  prism(k,ring,y0,y1,col,top=k,colT=col){ // ring [[x,z]] any winding
    let A=0;const n=ring.length;for(let i=0;i<n;i++){const p=ring[i],q=ring[(i+1)%n];A+=p[0]*q[1]-q[0]*p[1]}const r=A>0?ring.slice().reverse():ring.slice();let L=0
    for(let i=0;i<n;i++){const p=r[i],q=r[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1]);this.poly(k,[V(p[0],y0,p[1]),V(q[0],y0,q[1]),V(q[0],y1,q[1]),V(p[0],y1,p[1])],col,[[L,0],[L+l,0],[L+l,y1-y0],[L,y1-y0]]);L+=l}
    const tr=THREE.ShapeUtils.triangulateShape(r.map(p=>new THREE.Vector2(p[0],p[1])),[]);for(const t of tr){const q=t.map(i=>V(r[i][0],y1,r[i][1]));const cr=(q[1][0]-q[0][0])*(q[2][2]-q[0][2])-(q[1][2]-q[0][2])*(q[2][0]-q[0][0]);this.poly(top,cr<0?q:[q[0],q[2],q[1]],colT)}return this}
  gable(kr,kw,x,y,z,w,d,h,over=.5,col=[1,1,1],cw=[1,1,1],th=.22){ // ridge along z, span w in x
    const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,o=over,s=h/(w/2);const yl=y-o*s
    if(kw){this.poly(kw,[V(a,y,f),V(b,y,f),V(x,y+h,f)],cw);this.poly(kw,[V(b,y,e),V(a,y,e),V(x,y+h,e)],cw)}
    const E=e-o,F=f+o,A=a-o,B=b+o,T=y+h+.02
    for(const q of [0,1]){const y0=yl+(q?th:0),y1=T+(q?th:0);const r=[V(B,y0,F),V(B,y0,E),V(x,y1,E),V(x,y1,F)],l=[V(A,y0,E),V(A,y0,F),V(x,y1,F),V(x,y1,E)];if(q){this.poly(kr,r,col);this.poly(kr,l,col)}else{this.poly(kr,r.reverse(),col);this.poly(kr,l.reverse(),col)}}
    for(const [zz,s2] of [[F,1],[E,-1]]){let p=[V(A,yl,zz),V(x,T,zz),V(x,T+th,zz),V(A,yl+th,zz)],r=[V(x,T,zz),V(B,yl,zz),V(B,yl+th,zz),V(x,T+th,zz)];if(s2<0){p.reverse();r.reverse()}this.poly(kr,p,col);this.poly(kr,r,col)}
    this.poly(kr,[V(B,yl,F),V(B,yl,E),V(B,yl+th,E),V(B,yl+th,F)],col);this.poly(kr,[V(A,yl,E),V(A,yl,F),V(A,yl+th,F),V(A,yl+th,E)],col);return this}
  beam(k,p,q,w,h,col){const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q),L=a.distanceTo(b);const m=new THREE.Matrix4().lookAt(a,b,Math.abs(b.clone().sub(a).normalize().y)>.98?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0));m.setPosition(a.add(b).multiplyScalar(.5));this.pushM(m);this.box(k,0,-h/2,0,w,h,L,col);this.pop();return this}
  cyl(k,x,y,z,r,h,n=10,col=[1,1,1],r2=r){const t=this.t(k),o=t.p.length/3,v=new THREE.Vector3();for(let i=0;i<=n;i++){const a=i/n*6.28318,c=Math.cos(a),s=Math.sin(a);for(const [yy,q] of [[y,r],[y+h,r2]]){v.set(x+c*q,yy,z+s*q).applyMatrix4(this.m);t.p.push(v.x,v.y,v.z);v.set(c,0,s).transformDirection(this.m);t.n.push(v.x,v.y,v.z);t.u.push(a*r,yy-y);t.c.push(...col)}}for(let i=0;i<n;i++){const q=o+i*2;t.i.push(q,q+1,q+2,q+2,q+1,q+3)}
    this.poly(k,[...Array(n).keys()].map(i=>{const a=-i/n*6.28318;return V(x+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2)}),col);return this}
  geo(k){const t=this.b[k],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(t.p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(t.n),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(t.u),2));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(t.c),3));g.setIndex(t.p.length/3>65535?new THREE.BufferAttribute(new Uint32Array(t.i),1):new THREE.BufferAttribute(new Uint16Array(t.i),1));return g}
  build(mats,group=new THREE.Group()){for(const k in this.b){if(!mats[k])throw Error('no material '+k);const m=new THREE.Mesh(this.geo(k),mats[k]);m.name=k;group.add(m)}return group}
}
