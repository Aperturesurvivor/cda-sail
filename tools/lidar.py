# Streams EPT nodes, grids highest vegetation/first-return and building surface. args: level maxdepth cells
import sys,io,json,time,threading,urllib.request,numpy as np,laspy
from concurrent.futures import ThreadPoolExecutor
from common import *
L,D,N=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); name=sys.argv[4]; h=float(sys.argv[5]) if len(sys.argv)>5 else HALF[L]
cx,cy=(E0,N0) if len(sys.argv)<8 else (E0+float(sys.argv[6]),N0+float(sys.argv[7]))
B='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/ID_NorthernID_2_2019/'
def get(u):
  for i in range(5):
    try: return urllib.request.urlopen(u,timeout=60).read()
    except Exception as e: err=e; time.sleep(1+2*i)
  raise err
ept=json.loads(get(B+'ept.json')); b=ept['bounds']; S=b[3]-b[0]
xs,ys=utm2merc.transform([cx-h,cx+h,cx-h,cx+h],[cy-h,cy-h,cy+h,cy+h]); box=(min(xs),min(ys),max(xs),max(ys))
def hit(k):
  d,x,y,z=map(int,k.split('-')); s=S/2**d; x0=b[0]+x*s; y0=b[1]+y*s
  return d<=D and x0<box[2] and x0+s>box[0] and y0<box[3] and y0+s>box[1]
nodes=[];todo=['0-0-0-0'];seen=set()
with ThreadPoolExecutor(24) as p:
  while todo:
    nxt=[]
    for H in p.map(lambda k:json.loads(get(B+f'ept-hierarchy/{k}.json')),todo):
      for k,c in H.items():
        if not hit(k) or k in seen: continue
        if c==-1: nxt.append(k)
        elif c>0: seen.add(k); nodes.append(k)
    todo=nxt
print(name,'nodes',len(nodes),flush=True)
top=np.full(N*N,-1e4,'f4'); bld=np.full(N*N,-1e4,'f4'); lock=threading.Lock(); done=[0]; cls={}
def work(k):
  las=laspy.read(io.BytesIO(get(B+f'ept-data/{k}.laz')))
  E,Nn=merc2utm.transform(np.asarray(las.x),np.asarray(las.y)); z=np.asarray(las.z,'f4'); c=np.asarray(las.classification)
  i=((E-(cx-h))/(2*h)*N).astype(int); j=(((cy+h)-Nn)/(2*h)*N).astype(int)
  ok=(i>=0)&(i<N)&(j>=0)&(j<N)&(c!=7)&(c!=18)&(z<2500); idx=(j*N+i)[ok]; z=z[ok]; c=c[ok]
  with lock:
    np.maximum.at(top,idx,z); m=c==6; np.maximum.at(bld,idx[m],z[m])
    for a,n in zip(*np.unique(c,return_counts=True)): cls[int(a)]=cls.get(int(a),0)+int(n)
    done[0]+=1
    if done[0]%400==0: print(name,done[0],flush=True)
with ThreadPoolExecutor(12) as p: list(p.map(work,nodes))
np.save(f'raw/g/top_{name}.npy',top.reshape(N,N)); np.save(f'raw/g/bld_{name}.npy',bld.reshape(N,N)); print(name,'done',cls,(top>-1e3).mean())
