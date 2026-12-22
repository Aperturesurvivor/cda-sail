import json,urllib.request,time
d=json.load(open('index.json'));n=0
for k,v in d.items():
  if not v[0] or not any(w in k for w in ('Alene','alene','Tubbs','CDA')) or 'pdf' in k or '1910' in k or '1911' in k or 'IA ' in k: continue
  try:
    b=urllib.request.urlopen(urllib.request.Request(v[0],headers={'User-Agent':'cda-sail-ref/0.1'}),timeout=20).read(); open(f'r{n:02d}.jpg','wb').write(b); print(n,k); n+=1; time.sleep(.5)
  except Exception as e: print('x',k,e)
