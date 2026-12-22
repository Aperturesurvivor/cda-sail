import sys;sys.path.insert(0,'tools')
import numpy as np,json,os
from scipy import ndimage as nd
from PIL import Image,ImageDraw
from common import *
LK=647.1; os.makedirs('public/data',exist_ok=True)
rng=np.random.default_rng(83814)
d0=np.load('raw/g/dem0.npy')-LK; t0=np.load('raw/g/top_l0.npy')-LK; img0=np.load('raw/g/img0.npy')
d1=np.load('raw/g/dem1.npy')-LK; d2=np.load('raw/g/dem2.npy')-LK; img1=np.load('raw/g/img1.npy'); img2=np.load('raw/g/img2.npy')
def lake(d,cell):
  m=np.abs(d)<.03; m=nd.binary_opening(m,iterations=1); lab,n=nd.label(m); s=nd.sum(m,lab,range(1,n+1)); keep=np.isin(lab,1+np.where(s*cell*cell>2e5)[0]); return keep
def bed(d,w,cell):
  dist=nd.distance_transform_edt(w)*cell; out=nd.distance_transform_edt(~w,return_indices=True)[1]
  g=np.hypot(*np.gradient(np.where(w,0,d),cell)); g=nd.maximum_filter(g,int(16//cell)*2+1)
  gi=nd.distance_transform_edt(w,return_indices=True)[1]; s=nd.gaussian_filter(g[gi[0],gi[1]],30/cell) if cell<5 else g[gi[0],gi[1]]
  s=np.clip(s,.05,.7)
  dep=np.minimum(30*(1-np.exp(-dist*s/30)),30)+.05
  r=d.copy(); r[w]=-dep[w]; r[(~w)&(d<.25)&(d>-.5)]=.25; return r
w0=lake(d0,2); w1=lake(d1,16); w2=lake(d2,50000*2/2048)
h0=bed(d0,w0,2); h1=bed(d1,w1,16); h2=bed(d2,w2,48.8)
print('water',w0.mean(),w1.mean(),w2.mean())
def save(h,name,sc,off): 
  q=np.clip((h+off)*sc,0,65535).astype('<u2'); q.tofile(f'public/data/{name}.bin')
save(h0,'h0',150,40); save(h1,'h1',40,40); save(h2,'h2',30,200)
# --- buildings from OSM with LiDAR heights
osm=json.load(open('raw/osm_full.json'))['elements']; mask=Image.new('L',(4096,4096),0); dr=ImageDraw.Draw(mask); B=[];piers=[]
def loc(g): 
  e,n=ll2utm.transform([p['lon'] for p in g],[p['lat'] for p in g]); return np.stack([np.array(e)-E0,-(np.array(n)-N0)],1)
px=lambda P:[((x+4096)/2,(z+4096)/2) for x,z in P]
top=nd.maximum_filter(np.where(t0>-500,t0,-1e3),1)
for e in osm:
  t=e.get('tags',{}); rings=[e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members',[]) if m.get('role')=='outer' and 'geometry' in m]
  for g in rings:
    P=loc(g)
    if np.abs(P).max()>4090: continue
    if 'man_made' in t: piers.append(dict(p=np.round(P,2).tolist(),k=t['man_made'],closed=bool(g[0]==g[-1]),fl=t.get('floating',''))); continue
    if len(P)<4: continue
    q=px(P); dr.polygon(q,fill=255)
    x0,y0=np.floor(np.min(q,0)).astype(int); x1,y1=np.ceil(np.max(q,0)).astype(int)+1
    m=Image.new('L',(x1-x0,y1-y0),0); ImageDraw.Draw(m).polygon([(a-x0,b-y0) for a,b in q],fill=1); m=np.asarray(m)>0
    if m.sum()<4: continue
    v=top[y0:y1,x0:x1][m]; v=v[v>-500]
    if len(v)<3: continue
    gr=float(np.percentile(h0[y0:y1,x0:x1][m],10)); H=float(np.percentile(v,70))-gr
    if H<2 or H>75: H=4.
    c=img0[y0*2:y1*2,x0*2:x1*2][np.kron(m,np.ones((2,2)))>0]; c=np.median(c,0)
    B.append(dict(p=np.round(P[:-1],2).tolist(),g=round(gr,2),h=round(H,2),c=[int(x) for x in c],id=e['id'],l=t.get('building:levels','')))
print('buildings',len(B),'piers',len(piers))
json.dump(B,open('public/data/buildings.json','w'),separators=(',',':')); json.dump(piers,open('raw/piers.json','w'))
bm=nd.binary_dilation(np.asarray(mask)>0,iterations=1)
# --- trees: local maxima of canopy height
chm=np.where(t0>-500,t0-np.where(w0,0,d0),0); chm=np.clip(chm,0,60); 
holes=t0<-500; chm[holes]=nd.maximum_filter(chm,3)[holes]
sm=nd.gaussian_filter(chm,.6); mx=(sm==nd.maximum_filter(sm,3))&(chm>3.5)&(~bm)&(~w0)&(d0>.4)
I=np.asarray(Image.fromarray(img0).resize((4096,4096),Image.BOX)).astype('f4'); green=nd.uniform_filter(I[...,1]-(I[...,0]+I[...,2])*.5,3); lum=nd.uniform_filter(I.mean(-1),3)
rough=nd.generic_gradient_magnitude(chm,nd.sobel) if False else nd.maximum_filter(chm,3)-nd.minimum_filter(chm,3)
mx&=(green>2)&(rough>1.2)
j,i=np.where(mx); H=nd.maximum_filter(chm,3)[j,i]; print('trees',len(j),np.percentile(H,[5,50,95,99.9]))
x=(i+.5+rng.uniform(-.35,.35,len(i)))*2-4096; z=(j+.5+rng.uniform(-.35,.35,len(i)))*2-4096
g=green[j,i]; l=lum[j,i]
# broadleaf where the canopy is bright green and short; conifers elsewhere
town=nd.uniform_filter((np.asarray(mask)>0).astype('f4'),101)[j,i]
broad=((l>78)&(g>14)&(H<19)&(town>.04))|((l>100)&(g>18)&(H<13))
r=rng.random(len(i)); kind=np.where(broad,2,np.where(r<np.clip(.62-(d0[j,i])*.0012,.3,.62),1,0)) # 0 fir 1 ponderosa 2 broadleaf
var=rng.integers(0,3,len(i))
np.savez('raw/g/trees0.npz',x=x,z=z,y=h0[j,i],h=H,k=kind*3+var,l=l); print(np.bincount(kind))
np.save('raw/g/h0.npy',h0);np.save('raw/g/h1.npy',h1);np.save('raw/g/w0.npy',w0);np.save('raw/g/w1.npy',w1)
# surface model for shadows, 4 m cells
dsm=np.where((t0>-500)&~w0,np.maximum(t0,h0),np.maximum(h0,0)); dsm=np.where((~w0)&(chm<55),dsm,np.maximum(np.where(w0&(t0>1.5)&(t0<75),t0,0),h0*0+np.where(w0,0,dsm)))
dsm=dsm.reshape(2048,2,2048,2).max(axis=(1,3)); save(dsm,'dsm',150,40)
