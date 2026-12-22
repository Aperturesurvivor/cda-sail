# HDR -> upper hemisphere 8192x2048 webp (x/(x+k) then gamma), small env EXR-like float bin, and sun fit
import sys,numpy as np,json
from PIL import Image
def rd(f):
  b=open(f,'rb'); 
  while b.readline().strip(): pass
  _,h,_,w=b.readline().split(); h,w=int(h),int(w); raw=np.frombuffer(b.read(),'u1'); out=np.zeros((h,w,4),'u1'); p=0
  for y in range(h):
    p+=4
    for c in range(4):
      x=0; row=out[y,:,c]
      while x<w:
        n=int(raw[p])
        if n>128: n-=128; row[x:x+n]=raw[p+1]; p+=2
        else: row[x:x+n]=raw[p+1:p+1+n]; p+=1+n
        x+=n
  e=np.ldexp(1.,out[...,3].astype(int)-136).astype('f4'); return out[...,:3]*e[...,None]
name,src=sys.argv[1:3]; a=rd(src); H,W=a.shape[:2]; lum=a@np.array([.2126,.7152,.0722],'f4')
up=a[:H//2]; L=lum[:H//2]
el=(.5-(np.arange(H//2)+.5)/H)*np.pi; az=((np.arange(W)+.5)/W)*2*np.pi
wgt=np.where(L>np.percentile(L,99.97),L,0)*np.cos(el)[:,None]
v=np.array([(wgt*np.cos(el)[:,None]*np.cos(az)).sum(),(wgt*np.sin(el)[:,None]).sum(),(wgt*np.cos(el)[:,None]*np.sin(az)).sum()]); v/=np.linalg.norm(v)
dw=np.cos(el)[:,None]*(np.pi/H)*(2*np.pi/W); m=L>np.percentile(L,99.9)
sunE=(up*(m*dw)[...,None]).sum((0,1)); skyE=(np.minimum(up,np.percentile(L,99.9))*(np.sin(el)[:,None]*dw)[...,None]).sum((0,1))
info=dict(sunAz=float(np.arctan2(v[2],v[0])),sunEl=float(np.arcsin(v[1])),sunE=sunE.tolist(),skyE=skyE.tolist(),p50=float(np.median(L)),p99=float(np.percentile(L,99)),mx=float(L.max()))
K=float(np.median(L))*2; info['K']=K
t=up/(up+K); t=np.clip(t,0,1)**(1/2.2); r=np.random.default_rng(1).random(t.shape)-.5
Image.fromarray(np.clip(t*255+.5+r*.9,0,255).astype('u1')).save(f'public/data/sky_{name}.webp',quality=93,method=4)
s=a[:H//16*16].reshape(H//16,16,W//16,16,3).mean((1,3)).astype('f4')
s[:H//32]=np.minimum(s[:H//32],np.percentile(L,99.8)); s.astype('f2').tofile(f'public/data/env_{name}.bin'); info['env']=[W//16,H//16]
json.dump(info,open(f'public/data/sky_{name}.json','w')); print(name,json.dumps(info))
