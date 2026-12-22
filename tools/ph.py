# poly haven downloader: asset format res dest
import sys,json,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
a,f,r,dest=sys.argv[1:5]; H={'User-Agent':'cda-sail/0.1'}
def g(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=120).read()
d=json.loads(g(f'https://api.polyhaven.com/files/{a}'))[f][r][f]
def s(p,u):
  p=os.path.realpath(os.path.join(dest,p)); assert p.startswith(os.path.realpath(dest)); os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(g(u))
jobs=[(os.path.basename(d['url']),d['url'])]+[(k,v['url']) for k,v in d.get('include',{}).items()]
with ThreadPoolExecutor(8) as p: list(p.map(lambda j:s(*j),jobs))
print(a,'ok')
