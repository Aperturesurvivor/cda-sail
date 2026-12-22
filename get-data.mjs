// Downloads the 3D data (about 134 MB) from the live site into public/. Run: node get-data.mjs   
// --water: only what examples/water.html needs. --phone: the phone set too (60 MB more).
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {dirname} from 'node:path'
const SITE='https://cda-sail.vercel.app'
const get=async u=>{for(let i=0;;i++)try{const r=await fetch(SITE+u);if(!r.ok)throw Error(r.status+' '+u);return Buffer.from(await r.arrayBuffer())}catch(e){if(i>3)throw e;await new Promise(r=>setTimeout(r,1000*2**i))}}
const save=async(p,b)=>{await mkdir(dirname('public'+p),{recursive:true});await writeFile('public'+p,b)}
const unshuf=(a,k)=>{const n=a.length/k,o=new Uint8Array(a.length);for(let j=0;j<k;j++)for(let i=0,q=j,b=j*n;i<n;i++,q+=k)o[q]=a[b+i];return o}
function undelta(a,n){const u=new Uint16Array(unshuf(a,2).buffer);for(let i=0;i<u.length;i++){const z=u[i];u[i]=(z>>>1)^-(z&1)}
  for(let j=1;j<n;j++)for(let i=0,k=j*n;i<n;i++,k++)u[k]+=u[k-n];for(let j=0;j<n;j++)for(let i=1,k=j*n+1;i<n;i++,k++)u[k]+=u[k-1];return new Uint8Array(u.buffer)}
const plain=[...['blue','buildings','piers','trees','near','far','sky_day','sky_gold','sky_sunset'].map(f=>`/data/${f}.json`),...['day','gold','sunset'].flatMap(k=>[`/data/sky_${k}.webp`,`/data/env_${k}.bin`]),
  ...['rock_face_03_d','rock_face_03_n','gravelly_sand_d','forest_ground_04_d','white_stucco_d','weathered_brown_planks_d','dark_wooden_planks_d','grey_roof_01_d'].map(f=>`/tex/${f}.jpg`),...[0,1,2].flatMap(k=>['0.f32','1.f32','d.jpg','n.jpg'].map(f=>`/rocks/r${k}_${f}`))]
if(process.argv.includes('--water')){for(const f of plain.filter(f=>/sky_|env_|gravelly|dark_wooden/.test(f)))await save(f,await get(f));console.log('Done. Run npx vite, then open http://127.0.0.1:5188/examples/water.html');process.exit()}
for(const root of process.argv.includes('--phone')?['','/m']:['']){
  const pack=JSON.parse(await get(root+'/data/pack.json'))
  const jobs=[...plain.map(f=>async()=>save(root+f,await get(root+f))),...Object.entries(pack).map(([f,m])=>async()=>{const p=`${root}/data/${f}`
    if((await stat('public'+p).catch(()=>null))?.size===m.n)return
    const a=gunzipSync(await get(p+'.z'));if(a.length!==m.n)throw Error('bad size '+f);await save(p,m.t==='d'?undelta(a,m.k):m.t==='s'?unshuf(a,m.k):a)})]
  let done=0;const n=jobs.length;await Promise.all([1,2,3,4].map(async()=>{for(let j;j=jobs.shift();){await j();process.stdout.write(`\r${root?'phone':'desktop'} files ${++done} of ${n}`)}}));console.log()
}
console.log('Done. Now run: npx vite')
