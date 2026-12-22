# trees -> chunks; impostor renders -> BC7 texture arrays
import numpy as np,json,glob,etcpak,sys,os
sys.path.insert(0,'tools'); from tex import mips
from scipy import ndimage as nd
from PIL import Image
rng=np.random.default_rng(3)
if 'tex' in sys.argv:
  names=['fir_tree_01_a_LOD1','fir_tree_01_b_LOD1','fir_tree_01_c_LOD1','pine_tree_01_a_LOD2','pine_tree_01_b_LOD2','pine_tree_01_c_LOD2','tree_small_02_LOD1','jacaranda_tree_LOD1','island_tree_01_LOD1']
  A=[];Nn=[];M=[]
  for k,n in enumerate(names):
    al=np.asarray(Image.open(f'raw/imp2/{n}_alb.png').convert('RGBA')).astype('f4')/255; no=np.asarray(Image.open(f'raw/imp2/{n}_nor.png').convert('RGBA')).astype('f4')/255; dp=np.asarray(Image.open(f'raw/imp2/{n}_dep.png').convert('RGBA')).astype('f4')/255
    a=al[...,3]; m=json.load(open(f'raw/imp2/{n}.json')); M.append([round(m['Fw']/m['h'],4),round(m['Fh']/m['h'],4)])
    c=al[...,:3]**2.2
    H_,W_=a.shape; tx=np.abs(((np.arange(W_)%(W_//8))+.5)/(W_//8)*2-1)[None,:]; ty=(1-((np.arange(H_)%(H_//2))+.5)/(H_//2))[:,None]
    trunk=np.clip((.10-tx)/.03,0,1)*np.clip((.42-ty)/.08,0,1)
    if k in(3,4,5): g=c.mean(-1,keepdims=True); f=g*np.array([.80,1.18,.46]); c=f*(1-trunk[...,None])+c*np.array([1.5,1.0,.75])*trunk[...,None]   # ponderosa needles, orange bark
    if k<3: c=c*np.array([.60,.88,.80])
    if k>=6:
      ch=c.max(-1)-c.min(-1); base=np.median(c[(a>.9)],0); leaf=np.exp(-((c-base)**2).sum(-1)/.004)[...,None]; r_=np.random.default_rng(k); nz=nd.gaussian_filter(r_.random(a.shape),1.3); nz=(nz-nz.mean())/nz.std(); n2=nd.gaussian_filter(r_.random(a.shape),9); n2=(n2-n2.mean())/n2.std()
      f=np.array([[.105,.185,.040],[.085,.170,.042],[.120,.180,.045]][k-6])*np.clip(1+.22*nz+.14*n2,.3,2)[...,None]; c=f*leaf+c*(1-leaf)
    lm=c[a>.5].mean(); c*= (.040 if k<3 else .050 if k<6 else .066)/lm
    n3=np.stack([no[...,0]*2-1,no[...,2]*2-1,1-no[...,1]*2],-1); fl=n3[...,2]<0; n3[fl]*=-1
    H,W=a.shape; tw=W//8; th=H//2; yy,xx=np.mgrid[:H,:W]; cx=((xx%tw)+.5)/tw*2-1; cy=1-((yy%th)+.5)/th*2
    # smooth crown normal so the lit side of the whole tree reads
    q=np.stack([cx*1.1,np.full_like(cx,.35),np.sqrt(np.clip(1-cx*cx,.05,1))],-1); q/=np.linalg.norm(q,axis=-1,keepdims=True); n3=n3*.55+q*.75; n3/=np.linalg.norm(n3,axis=-1,keepdims=True)
    # occlusion from depth inside the crown, compared with the local outer surface
    d=np.where(a>.4,dp[...,0],0); env=nd.gaussian_filter(nd.maximum_filter(d,41),12); fine=nd.maximum_filter(d,9); ao=np.clip(1-(env-d)*3.0,0,1)*np.clip(1-(fine-d)*3.2,.12,1); ao=.05+.95*ao
    bad=a<.5; i=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); c=c[i[0],i[1]]; n3=n3[i[0],i[1]]; ao=ao[i[0],i[1]]
    a[[0,-1]]=0; a[th-1:th+1]=0; a[:,::tw]=0; a[:,tw-1::tw]=0
    A.append((np.clip(np.dstack([np.clip(c*6,0,1)**(1/2.2),a]),0,1)*255+.5).astype('u1')); Nn.append((np.clip(np.dstack([n3*.5+.5,ao]),0,1)*255+.5).astype('u1')); print(n,M[-1],flush=True)
  # clump layers: 5 trees side by side
  def clump(ids,seed):
    r=np.random.default_rng(seed); oa=np.zeros_like(A[0]); on=np.zeros_like(A[0]); on[...]=(128,128,255,255); tw,th=384,768
    items=sorted([(r.uniform(0,1),r.uniform(.05,.95),r.uniform(.6,.98),int(r.choice(ids)),int(r.integers(0,8))) for _ in range(11)])
    for z,px,s,k,az in items:
      for row in (0,1):
        for t in range(8):
          sx=((px-.5)*np.cos(t*np.pi/4)+(z-.5)*np.sin(t*np.pi/4))*.82+.5
          src=(slice(row*th,row*th+th),slice(((az+t)%8)*tw,((az+t)%8)*tw+tw)); w=int(tw*s*.40*M[k][0]/.38); h=int(th*s)
          a=np.asarray(Image.fromarray(A[k][src]).resize((w,h),Image.BOX)); n=np.asarray(Image.fromarray(Nn[k][src]).resize((w,h),Image.BOX))
          x0=int(sx*tw-w/2); y0=th-h-(int((z)*th*.22) if row else 0); xa,xb=max(x0,1),min(x0+w,tw-1); ya=max(y0,1); yb=min(y0+h,th-1)
          if xb<=xa: continue
          a=a[ya-y0:yb-y0,xa-x0:xb-x0]; n=n[ya-y0:yb-y0,xa-x0:xb-x0].astype('f4').copy(); n[...,3]*=.72+.28*z
          D=oa[row*th+ya:row*th+yb,t*tw+xa:t*tw+xb]; E=on[row*th+ya:row*th+yb,t*tw+xa:t*tw+xb]; al=a[...,3:]/255.
          nz=D[...,3:]/255.; ta=al+nz*(1-al); D[...,:3]=np.where(ta>0,(a[...,:3]*al+D[...,:3]*nz*(1-al))/np.maximum(ta,1e-3),0); D[...,3]=ta[...,0]*255; E[...]=n*al+E*(1-al)
    bad=oa[...,3]<100; i=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); oa[...,:3]=oa[i[0],i[1],:3]; on=on[i[0],i[1]]
    return oa,on
  for ids,s in (((0,1,2,3),1),((3,4,5,0),2),((0,1,2),3)):
    a,n=clump(ids,s); A.append(a); Nn.append(n); M.append([.95,1.02])
  Image.fromarray(np.vstack([A[0][:768],A[3][:768],A[6][:768],A[7][:768],A[9][:768]])).resize((1536,1920)).save('raw/imp_sheet.png')
  mips(A,etcpak.compress_bc7,'public/data/tree_a.bc7',7); mips(Nn,etcpak.compress_bc7,'public/data/tree_n.bc7',7)
  json.dump(dict(m=M,n=len(A)),open('public/data/trees.json','w')); print('tex ok')
if 'geo' in sys.argv:
  a=np.load('raw/g/trees0.npz'); b=np.load('raw/g/trees1.npz')
  def pk(x,z,y,h,lay,tint,size,name):
    n=len(x); o=rng.permutation(n); cx=np.floor(x/size).astype(int); cz=np.floor(z/size).astype(int); key=(cz+500)*1000+(cx+500); o=o[np.argsort(key[o],kind='stable')]
    F=np.stack([x,y,z,h],1).astype('<f4')[o]; U=np.stack([lay,rng.integers(0,256,n),tint,rng.integers(0,256,n)],1).astype('u1')[o]
    u,s,c=np.unique(key[o],return_index=True,return_counts=True); ch=[[int(k%1000-500),int(k//1000-500),int(i),int(q),round(float(F[i:i+q,1].min()),1),round(float((F[i:i+q,1]+F[i:i+q,3]).max()),1)] for k,i,q in zip(u,s,c)]
    F.tofile(f'public/data/{name}.f32'); U.tofile(f'public/data/{name}.u8'); json.dump(dict(size=size,c=ch),open(f'public/data/{name}.json','w'),separators=(',',':')); print(name,n,len(ch))
  # shrubs along the natural shore and under the trees, boulders on steep banks
  h=np.load('raw/g/h0.npy'); w=np.load('raw/g/w0.npy'); im=np.load('raw/g/img0.npy')[::2,::2].astype('f4'); ds=nd.distance_transform_edt(~w)*2; g=np.hypot(*np.gradient(nd.gaussian_filter(h,1),2)); nat=nd.uniform_filter((g>.12).astype('f4'),15)>.4
  gr=im[...,1]-(im[...,0]+im[...,2])/2; p=np.where(nat&~w&(h>.7),np.where(ds<50,.16,np.where(ds<260,.055,.008)),0)*(im.mean(-1)<150); m=rng.random(p.shape)<p; j,i=np.where(m); n=len(j); q=lambda v:(v+rng.random(n))*2-4096; sx,sz=q(i),q(j); sh=rng.gamma(4,.42,n).clip(.6,4.2)
  bush=dict(x=sx,z=sz,y=h[j,i]-.16*sh,h=sh,k=np.full(n,8),l=rng.uniform(30,95,n)); a={k:np.concatenate([a[k],bush[k]]) for k in ('x','z','y','h','k','l')}; print('shrubs',n)
  nb=nd.gaussian_filter(rng.random((4096,4096)).astype('f4'),5); nb=(nb-nb.mean())/nb.std(); steep=nd.maximum_filter(g,5); p=np.where(~w&(ds<9)&(steep>.28),.30,np.where(~w&(ds<70)&(g>.38),.03,0))*np.clip(1+nb*.9,0,3); m=rng.random(p.shape)<p; j,i=np.where(m); n=len(j)
  s=(rng.lognormal(.25,.62,n)).clip(.4,6.5); s=np.where(ds[j,i]<9,s,s*.8); R=np.stack([(i+rng.random(n))*2-4096,np.maximum(h[j,i],-.2)-.22*s,(j+rng.random(n))*2-4096,s,rng.random(n)*6.283,rng.uniform(-.35,.35,n),rng.uniform(.6,1.1,n),rng.random(n)],1).astype('<f4'); R.tofile('public/data/rocks.f32'); print('rocks',n)
  t=np.clip((a['l']-35)/60,0,1)*255
  pk(a['x'],a['z'],a['y']-.25*(a['h']>5),a['h'],a['k'],t,256,'near')
  t=np.clip((b['l']-.02)/.08,0,1)*255
  pk(b['x'],b['z'],b['y']-1,b['h'],9+rng.integers(0,3,len(b['x'])),t,1024,'far')
