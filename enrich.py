"""Add ESA WorldCover classifications and mapped stream lines to the baseline OSM export."""
import sys, gzip, json, collections, math
import numpy as np
from PIL import Image
import osmium as o
h=np.frombuffer(gzip.open('public/elevation.gz').read(),'<u2').reshape(1664,3264)
src=np.frombuffer(gzip.open('public/land.gz').read(),np.uint8).reshape(h.shape)
c=np.array(Image.open(sys.argv[1]))[::2,::2]
land=np.select([c==10,c==40,c==50,(c==60)&(h<6)],[1,2,3,4],default=0).astype('uint8')
land[src!=0]=src[src!=0]
print('cover',np.unique(land[h>0],return_counts=True),flush=True)
with gzip.open('public/cover.gz','wb') as f:f.write(land.tobytes())
lines=collections.defaultdict(list)
for w in o.FileProcessor(sys.argv[2]).with_locations().with_filter(o.filter.KeyFilter('waterway')):
 if not w.is_way() or len(w.nodes)<2:continue
 n=w.nodes[0]
 if not (126.08<n.lon<126.986 and 33.138<n.lat<33.6):continue
 width={'river':10,'stream':3,'drain':1.6,'ditch':.8,'canal':4}.get(w.tags.get('waterway'))
 if not width:continue
 v=[(round((p.lon-126.08)*93600),round((33.6-p.lat)*111600)) for p in w.nodes]
 for (x,z),(u,a) in zip(v,v[1:]):
  k=math.ceil(math.hypot(x-u,z-a)/50)
  for i in range(k):
   X,Z=round(x+(u-x)*i/k),round(z+(a-z)*i/k)
   lines[f'{X//512}_{Z//512}'].append([5,X,Z,round(x+(u-x)*(i+1)/k),round(z+(a-z)*(i+1)/k),width])
print(len(lines),sum(map(len,lines.values())))
with gzip.open('public/water.gz','wt') as f:json.dump(lines,f,separators=(',',':'))
