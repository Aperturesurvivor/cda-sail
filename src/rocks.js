import * as THREE from 'three'
import {std} from './env.js'
import {bin} from './terrain.js'
import {LITE,ROOT} from './device.js'
// scanned boulders on the natural banks: two detail levels, instances re-sorted as the camera moves
export class Rocks{
  constructor(){this.g=new THREE.Group();this.last=new THREE.Vector3(1e9,0,0)}
  async load(tl){
    const D=this.d=new Float32Array(await bin('/data/rocks.f32'));this.n=D.length/8;this.im=[];this.M=new Float32Array(this.n*16);const m=new THREE.Matrix4(),e=new THREE.Euler(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3()
    for(let i=0;i<this.n;i++){const o=i*8,S=D[o+3];m.compose(p.set(D[o],D[o+1],D[o+2]),q.setFromEuler(e.set(D[o+5],D[o+4],D[o+5]*.7)),s.set(S,S*D[o+6],S));m.toArray(this.M,i*16)}
    for(let k=0;k<3;k++){const t=(f,c)=>{const x=tl.load(`${ROOT}/rocks/r${k}_${f}.jpg`);x.flipY=true;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=4;if(c)x.colorSpace=THREE.SRGBColorSpace;return x}
      const mat=std({map:t('d',1),normalMap:t('n'),roughness:.93,color:0x9c9a94},s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat g_=dot(diffuseColor.rgb,vec3(.333));diffuseColor.rgb=mix(vec3(g_),diffuseColor.rgb,.22)*(.55+.7*vn(vWP*.6))*mix(.38,1.,smoothstep(.05,.45,vWP.y+.15*vn(vWP*3.)));`)},'rock');mat.userData.clean=true
      for(let l=0;l<2;l++){const a=new Float32Array(await bin(`/rocks/r${k}_${l}.f32`)),b=new THREE.InterleavedBuffer(a,8),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.InterleavedBufferAttribute(b,3,0));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(b,3,3));g.setAttribute('uv',new THREE.InterleavedBufferAttribute(b,2,6))
        const im=new THREE.InstancedMesh(g,mat,l?2600:260);im.frustumCulled=false;im.renderOrder=4;im.count=0;this.g.add(im);this.im.push(im)}}
  }
  update(cam){const c=cam.position;if(this.last.distanceToSquared(c)<100)return;this.last.copy(c);const D=this.d,n=this.im.map(()=>0)
    for(let i=0;i<this.n;i++){const o=i*8,dx=D[o]-c.x,dz=D[o+2]-c.z,d=dx*dx+dz*dz+c.y*c.y;if(d>(LITE?1.6e5:1.7e6)*Math.min(1,D[o+3]*.5))continue;const k=(i%3)*2+(d<(LITE?45*45:120*120)?0:1),im=this.im[k];if(n[k]>=im.instanceMatrix.count)continue;im.instanceMatrix.array.set(this.M.subarray(i*16,i*16+16),n[k]*16);n[k]++}
    this.im.forEach((m,k)=>{m.count=n[k];m.instanceMatrix.needsUpdate=true})}
}
