# Pack public/ for the web: lossless filters + gzip. Usage: webpack_data.py OUTDIR
import sys,os,json,gzip,shutil,numpy as np
from concurrent.futures import ProcessPoolExecutor
S='public/data/'
MOB=len(sys.argv)>2   # second argument: pack the phone set from public/m
if MOB: S='public/m/data/'
def delta(b,n):
    a=np.frombuffer(b,'<u2').reshape(n,n).copy(); d=a.copy(); d[:,1:]-=a[:,:-1]; e=d.copy(); e[1:]-=d[:-1]
    z=e.view('<i2'); z=((z.astype('i4')<<1)^(z.astype('i4')>>15)).astype('<u2'); return shuf(z.tobytes(),2)
def shuf(b,k): return np.frombuffer(b,'u1').reshape(-1,k).T.tobytes()
J={'h0.bin':('d',4096),'h1.bin':('d',2048),'h2.bin':('d',2048),'dsm.bin':('d',2048),'img0.bc1':('s',8),'img1.bc1':('s',8),'img2.bc1':('s',8),'tree_a.bc7':('n',0),'tree_n.bc7':('n',0),'far.f32':('s',16),'near.f32':('s',16),'rocks.f32':('s',32),'far.u8':('s',4),'near.u8':('s',4)}
if MOB: J={'h0.bin':('d',4096),'h1.bin':('d',1024),'h2.bin':('d',1024),'dsm.bin':('d',1024),**{f'img{i}.etc':('s',8) for i in range(3)},'tree_a.etc':('s',16),'tree_n.etc':('s',16),**{k:v for k,v in J.items() if k[-3:] in('f32','.u8')}}
def job(a):
    f,(t,k),out=a; b=open(S+f,'rb').read(); n=len(b)
    if f=='tree_n.bc7': b=b[3072*1536*12:]   # web build: normals start at the second mip
    n=len(b); r=delta(b,k) if t=='d' else shuf(b,k) if t=='s' else b
    z=gzip.compress(r,9,mtime=0); os.makedirs(out+'/data',exist_ok=True); open(out+'/data/'+f+'.z','wb').write(z); return f,dict(t=t,k=k,n=n,z=len(z))
if __name__=='__main__':
    out=sys.argv[1]
    with ProcessPoolExecutor(4) as p: m=dict(p.map(job,[(f,v,out) for f,v in J.items()]))
    for f in os.listdir(S):
        if f not in J: shutil.copy(S+f,out+'/data/'+f)
    A='public/m' if MOB else 'public'
    os.makedirs(out+'/tex',exist_ok=True)
    for t in ['rock_face_03_d','rock_face_03_n','gravelly_sand_d','forest_ground_04_d','white_stucco_d','weathered_brown_planks_d','dark_wooden_planks_d','grey_roof_01_d']: shutil.copy(f'{A}/tex/{t}.jpg',out+'/tex/')
    shutil.copytree(A+'/rocks',out+'/rocks',dirs_exist_ok=True)
    json.dump(m,open(out+'/data/pack.json','w')); [print(f,v['n'],v['z']) for f,v in m.items()]
