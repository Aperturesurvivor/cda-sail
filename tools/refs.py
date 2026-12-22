import json,urllib.request,urllib.parse,re,sys
UA={'User-Agent':'cda-sail-ref/0.1 (local reference tool)'}
seen={}
for q in ["Coeur d'Alene Resort","Lake Coeur d'Alene","Tubbs Hill","Coeur d'Alene Idaho aerial","Coeur d'Alene marina boardwalk"]:
  u="https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(dict(action='query',format='json',generator='search',gsrnamespace=6,gsrlimit=25,gsrsearch=q,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=1280))
  r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA)))
  for p in r.get('query',{}).get('pages',{}).values():
    i=p['imageinfo'][0]; seen[p['title']]=(i.get('thumburl'),i['extmetadata'].get('LicenseShortName',{}).get('value'))
json.dump(seen,open('index.json','w'),indent=1)
for k,v in seen.items(): print(k,'|',v[1])
