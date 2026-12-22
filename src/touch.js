// Touch controls. Hold buttons feed the same key map as the keyboard; taps call actions.
const ic={left:'M30 13 17 24 30 35',right:'M18 13 31 24 18 35',up:'M13 30 24 17 35 30',down:'M13 18 24 31 35 18'}
const svg=d=>`<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
export function touchUI(K,act){
  document.documentElement.classList.add('touch')
  const o=document.createElement('div');o.id='tc'
  o.innerHTML=`<div id="tt"><button data-a="view">View</button><button data-a="time">Time</button><button data-a="wind">Wind</button><button data-a="sound">Sound</button></div>
    <div class="pad" id="pl"><button data-k="KeyA" aria-label="Steer left">${svg(ic.left)}</button><button data-k="KeyD" aria-label="Steer right">${svg(ic.right)}</button><span data-s="Steer" data-f="Move sideways">Steer</span></div>
    <div class="pad" id="pr"><button data-k="KeyW" aria-label="Pull the sail in">${svg(ic.down)}</button><button data-k="KeyS" aria-label="Let the sail out">${svg(ic.up)}</button><span data-s="Sail in, out" data-f="Forward, back">Sail in, out</span></div>
    <button id="mo" data-t="ShiftLeft" aria-pressed="false">Motor</button>`
  document.body.append(o)
  o.addEventListener('contextmenu',e=>e.preventDefault())
  for(const b of o.querySelectorAll('[data-k]')){const up=()=>{K[b.dataset.k]=0;b.classList.remove('on')}
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);K[b.dataset.k]=1;b.classList.add('on')});for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,up)
    b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')K[b.dataset.k]=1});b.addEventListener('keyup',up)}
  const mo=o.querySelector('#mo'),setMo=v=>{K.ShiftLeft=v?1:0;mo.classList.toggle('on',!!v);mo.setAttribute('aria-pressed',!!v)}
  mo.addEventListener('click',()=>setMo(!K.ShiftLeft));addEventListener('blur',()=>setMo(0))
  for(const b of o.querySelectorAll('[data-a]'))b.addEventListener('click',()=>act[b.dataset.a](b))
  return {mode(m){const f=m==='fly';setMo(0);for(const s of o.querySelectorAll('[data-s]'))s.textContent=f?s.dataset.f:s.dataset.s;mo.textContent=f?'Fast':'Motor'
    const [i,u]=o.querySelectorAll('#pr button');i.innerHTML=svg(f?ic.up:ic.down);u.innerHTML=svg(f?ic.down:ic.up);i.setAttribute('aria-label',f?'Move forward':'Pull the sail in');u.setAttribute('aria-label',f?'Move back':'Let the sail out')}}
}
