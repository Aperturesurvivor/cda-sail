// Binary loader. The web build ships gzip files with lossless filters (tools/webpack_data.py); local builds read raw files.
import {ROOT} from './device.js'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// phone networks drop requests: try each file up to four times
async function retry(f){for(let i=0;;i++)try{return await f(i)}catch(e){if(i>2)throw e;await wait(600*2**i)}}
const req=async(u,i)=>{const r=await fetch(u,i?{cache:'reload'}:undefined);if(!r.ok)throw Error(u+' '+r.status);return r}
export const get=(u,as='json')=>retry(async i=>(await req(u,i))[as]())
const PACK=import.meta.env.VITE_PACK?get(ROOT+'/data/pack.json'):null
export const prog={got:0,total:0}
if(PACK)PACK.then(m=>{for(const k in m)prog.total+=m[k].z})
const unshuf=(a,k)=>{const n=a.length/k,o=new Uint8Array(a.length);for(let j=0;j<k;j++){const b=j*n;for(let i=0,q=j;i<n;i++,q+=k)o[q]=a[b+i]}return o}
function undelta(a,n){const u=new Uint16Array(unshuf(a,2).buffer);for(let i=0;i<u.length;i++){const z=u[i];u[i]=(z>>>1)^-(z&1)}
  for(let j=1;j<n;j++)for(let i=0,k=j*n;i<n;i++,k++)u[k]+=u[k-n];for(let j=0;j<n;j++)for(let i=1,k=j*n+1;i<n;i++,k++)u[k]+=u[k-1];return u}
export const bin=u=>retry(i=>load(u,i))
async function load(u,i){
  const m=PACK&&(await PACK)[u.split('/').pop()];const r=await req(ROOT+u+(m?'.z':''),i);let got=0;if(!m)return r.arrayBuffer()
  const count=new TransformStream({transform(c,k){got+=c.byteLength;prog.got+=c.byteLength;k.enqueue(c)}}),out=new Uint8Array(m.n);let o=0
  try{const rd=r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip')).getReader();for(;;){const {done,value}=await rd.read();if(done)break;out.set(value,o);o+=value.length}
  if(o!==m.n)throw Error('short file '+u)}catch(e){prog.got-=got;throw e}
  return (m.t==='d'?undelta(out,m.k):m.t==='s'?unshuf(out,m.k):out).buffer}
