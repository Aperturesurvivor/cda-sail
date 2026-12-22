import sys,os,io,time,urllib.request,urllib.parse,numpy as np
from concurrent.futures import ThreadPoolExecutor
from common import *
from PIL import Image; import tifffile
os.makedirs('raw/g',exist_ok=True)
def get(u,tries=5):
  for i in range(tries):
    try:
      b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'cda-sail/0.1'}),timeout=60).read()
      if b[:1]!=b'{': return b
      err=b[:200]
    except Exception as e: err=e
    time.sleep(2+3*i)
  raise RuntimeError(f'{err} {u}')
def tiles(L,N,T):
  h=HALF[L]; s=2*h/N
  for j in range(0,N,T):
    for i in range(0,N,T): yield i,j,(E0-h+i*s,N0+h-(j+T)*s,E0-h+(i+T)*s,N0+h-j*s)
def dem(L,N,T=1024):
  out=np.zeros((N,N),'f4')
  def f(t):
    i,j,b=t; q=urllib.parse.urlencode(dict(bbox=','.join(map(str,b)),bboxSR=26911,imageSR=26911,size=f'{T},{T}',format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation',f='image'))
    out[j:j+T,i:i+T]=tifffile.imread(io.BytesIO(get('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'+q)))
  with ThreadPoolExecutor(6) as p: list(p.map(f,tiles(L,N,T)))
  np.save(f'raw/g/dem{L}.npy',out); print('dem',L,out.min(),out.max(),flush=True)
def img(L,N,T=1024):
  out=np.zeros((N,N,3),'u1')
  def f(t):
    i,j,b=t; q=urllib.parse.urlencode(dict(bbox=','.join(map(str,b)),bboxSR=26911,imageSR=26911,size=f'{T},{T}',format='jpg',compressionQuality=92,interpolation='RSP_BilinearInterpolation',f='image'))
    out[j:j+T,i:i+T]=np.asarray(Image.open(io.BytesIO(get('https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?'+q))).convert('RGB'))
  with ThreadPoolExecutor(6) as p: list(p.map(f,tiles(L,N,T)))
  np.save(f'raw/g/img{L}.npy',out); Image.fromarray(out).resize((1024,1024),Image.LANCZOS).save(f'raw/g/img{L}_prev.jpg'); print('img',L,flush=True)
k,L,N=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); (dem if k=='dem' else img)(L,N)
