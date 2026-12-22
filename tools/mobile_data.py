# Phone data set in public/m: ETC2 textures at half size, fewer far trees, smaller photos.
import os,json,shutil,numpy as np,etcpak
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
S='public/data/';O='public/m/data/'
for d in ['data','tex','rocks']: os.makedirs('public/m/'+d,exist_ok=True)
def half(a): h,w=a.shape[:2]; return a.reshape(h//2,2,w//2,2,-1).astype('f4').mean((1,3))
def px(raw,w,h): return np.frombuffer(raw,'u1').reshape(h,w,4)[...,[2,1,0,3]]   # decoder gives BGRA
def dds(raw,w,h,bc):   # decode BC1/BC7 through a DDS header
    import struct,io
    fmt={1:71,7:98}[bc]; hd=b'DDS '+struct.pack('<7I',124,0x1007|0x80000,h,w,len(raw),0,1)+b'\0'*44+struct.pack('<2I4s5I',32,4,b'DX10',0,0,0,0,0)+struct.pack('<5I',0x1000,0,0,0,0)+struct.pack('<5I',fmt,3,0,1,0)
    return np.asarray(Image.open(io.BytesIO(hd+raw)).convert('RGBA'))
def enc(a,alpha):
    a=np.clip(a+.5,0,255).astype('u1')
    if not alpha: a=a.copy(); a[...,3]=255
    else: a=a[...,[2,1,0,3]].copy()   # this encoder wants BGRA
    h,w=a.shape[:2]; f=etcpak.compress_etc2_rgba if alpha else etcpak.compress_etc2_rgb
    return f(a.tobytes(),w,h)
def psnr(a,b): return 10*np.log10(255**2/np.mean((a.astype('f4')-b.astype('f4'))**2))
# aerial photos
for f,n in [('img0',8192),('img1',4096),('img2',2048)]:
    a=dds(open(S+f+'.bc1','rb').read()[:n*n//2],n,n,1); out=b''
    while a.shape[0]>4:
        a=half(a); e=enc(a,False)
        out+=e
    open(O+f+'.etc','wb').write(out)
# tree impostors: drop the first mip, recompress the others
n=json.load(open(S+'trees.json'))['n']
for f in ['tree_a','tree_n']:
    b=open(S+f+'.bc7','rb').read(); w,h,o=3072,1536,0; out=b''; k=0
    while o<len(b):
        s=max(1,w>>2)*max(1,h>>2)*16
        for l in range(n):
            if k and min(w,h)>=4:
                a=dds(b[o+l*s:o+l*s+s],w,h,7); e=enc(a,True); out+=e
        o+=s*n; w>>=1; h>>=1; k+=1
    open(O+f+'.etc','wb').write(out); print(f,len(out))
# heights: full detail near the resort, half elsewhere
shutil.copy(S+'h0.bin',O)
for f in ['h1','h2','dsm']:
    a=np.frombuffer(open(S+f+'.bin','rb').read(),'<u2').reshape(2048,2048)
    r=a.reshape(1024,2,1024,2); r=r.max((1,3)) if f=='dsm' else r.astype('f4').mean((1,3))+.5
    r.astype('<u2').tofile(O+f+'.bin')
# far trees: 40 percent, a little larger
j=json.load(open(S+'far.json')); F=np.fromfile(S+'far.f32','f4').reshape(-1,4); U=np.fromfile(S+'far.u8','u1').reshape(-1,4); A=[];B=[];c=[];i0=0
for r in j['c']:
    i,m=r[2],r[3]; q=max(1,int(np.ceil(m*.4))); a=F[i:i+q].copy(); a[:,3]*=1.18; A.append(a); B.append(U[i:i+q]); c.append([r[0],r[1],i0,q]+r[4:]); i0+=q
j['c']=c; json.dump(j,open(O+'far.json','w'),separators=(',',':')); np.concatenate(A).tofile(O+'far.f32'); np.concatenate(B).tofile(O+'far.u8'); print('far trees',i0)
for f in ['near.json','near.f32','near.u8','rocks.f32','trees.json','buildings.json','piers.json','blue.json']+[f'{a}_{k}.{e}' for k in ['day','gold','sunset'] for a,e in [('sky','json'),('env','bin')]]: shutil.copy(S+f,O)
for k in ['day','gold','sunset']: Image.open(S+f'sky_{k}.webp').convert('RGB').resize((4096,1024),Image.BOX).save(O+f'sky_{k}.webp',quality=93,method=5)
for d,z in [('tex',1024),('rocks',512)]:
    for f in os.listdir('public/'+d):
        if f.endswith('.jpg'): im=Image.open(f'public/{d}/{f}').convert('RGB'); s=z/max(im.size); im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS).save(f'public/m/{d}/{f}',quality=88)
        else: shutil.copy(f'public/{d}/{f}',f'public/m/{d}/{f}')
