import sys;sys.path.insert(0,'tools')
import numpy as np,etcpak
from scipy import ndimage as nd
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
def mips(im,fn,out,bc):  # im: HxWx4 u8 or list for arrays
  f=open(out,'wb')
  layers=im if isinstance(im,list) else [im]; 
  while True:
    for k,a in enumerate(layers): f.write(fn(np.ascontiguousarray(a).tobytes(),a.shape[1],a.shape[0]))
    h,w=layers[0].shape[:2]
    if min(h,w)<=4 or (h//2)%4 or (w//2)%4: break
    layers=[a.reshape(h//2,2,w//2,2,4).astype('u2').sum((1,3)).__add__(2).__floordiv__(4).astype('u1') for a in layers]
  f.close()
def rgba(a): return np.dstack([a,np.full(a.shape[:2],255,'u1')])
w0=np.load('raw/g/w0.npy');w1=np.load('raw/g/w1.npy')
def grade(a):
  a=(a.astype('f4')/255)**2.2
  a*=np.array([1.00,1.02,.84],'f4')   # remove the blue haze cast of the aerial photos
  l=a.mean(-1,keepdims=True); a=l+(a-l)*1.12
  return a*.9
def out(a): return np.clip(np.clip(a,0,1)**(1/2.2)*255+.5,0,255).astype('u1')
def fill(a,w):  # bleed shore colour into the water area
  i=nd.distance_transform_edt(w,return_distances=False,return_indices=True); return a[i[0],i[1]]
if __name__=='__main__':
  a=np.load('raw/g/img0.npy'); W=nd.binary_dilation(np.kron(w0,np.ones((2,2),bool)),iterations=3)
  s=a[::2,::2]; s=fill(s,W[::2,::2]); b=np.kron(s,np.ones((2,2,1),'u1')); a[W]=b[W]; del b,s
  mean0=grade(a[::16,::16][~W[::16,::16]]).mean(0)
  r=np.empty(a.shape[:2]+(4,),'u1'); r[...,3]=255
  for y in range(0,8192,1024): r[y:y+1024,:,:3]=out(grade(a[y:y+1024]))
  mips(r,etcpak.compress_bc1,'public/data/img0.bc1',1); del r,a
  a=np.load('raw/g/img1.npy'); W=nd.binary_dilation(np.kron(w1,np.ones((2,2),bool)),iterations=2); a=fill(a,W); g1=grade(a); mips(rgba(out(g1)),etcpak.compress_bc1,'public/data/img1.bc1',1)
  c=np.load('raw/g/img2.npy'); g=grade(c)
  # match the Washington survey (west part) to the Idaho survey, and level 2 to level 1
  x=int(.295*2048)
  def stat(q): q=q.reshape(-1,3); return q.mean(0),q.std(0)
  m1,s1=stat(g[:,x+20:x+320]); m0,s0=stat(g[:,x-320:x-20]); f=np.clip((x+4-np.arange(2048))/8,0,1)[None,:,None]
  g=g*(1-f)+np.clip((g-m0)/s0*s1*.9+m1,0.01,1)*f
  mips(rgba(out(g)),etcpak.compress_bc1,'public/data/img2.bc1',1)
  # ---- far forest, one clump per 16 m cell
  rng=np.random.default_rng(7); h1=np.load('raw/g/h1.npy'); t=np.load('raw/g/top_l1.npy')-647.1
  im=g1.reshape(2048,2,2048,2,3).mean((1,3)); lum=im.mean(-1); gr=im[...,1]-(im[...,0]+im[...,2])/2
  ch=np.where(t>-500,np.clip(t-h1,0,45),0); 
  forest=(lum<.105)&(gr>.0)&(~w1); known=nd.uniform_filter((t>-500).astype('f4'),9)>.4
  forest&=(~known)|(nd.maximum_filter(ch,3)>8)
  yy,xx=np.mgrid[:2048,:2048]; X=(xx+.5)*16-16384; Z=(yy+.5)*16-16384
  R=np.hypot(X,Z); inner=(np.abs(X)<4096)&(np.abs(Z)<4096)
  forest&=(~inner)&(R<11500); j,i=np.where(forest); k=rng.random(len(j))<.8; j,i=j[k],i[k]
  H=np.where(ch[j,i]>8,np.clip(nd.maximum_filter(ch,3)[j,i],14,40),24+rng.normal(0,4,len(j)))
  np.savez('raw/g/trees1.npz',x=X[j,i]+rng.uniform(-8,8,len(j)),z=Z[j,i]+rng.uniform(-8,8,len(j)),y=h1[j,i],h=H,l=lum[j,i]); print('clumps',len(j))
