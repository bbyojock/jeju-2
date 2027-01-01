import osmium as o,numpy as np,sys,gzip
from PIL import ImageDraw,Image
from collections import defaultdict
from scipy.ndimage import distance_transform_edt, gaussian_filter
edges={}
for w in o.FileProcessor(sys.argv[1]).with_locations().with_filter(o.filter.TagFilter(('natural','coastline'))):
 if w.is_way() and 126.08<w.nodes[0].lon<126.985 and 33.138<w.nodes[0].lat<33.60:
  edges[w.nodes[0].ref]=(w.nodes[-1].ref,[((n.lon-126.08)*3600,(33.60-n.lat)*3600) for n in w.nodes])
im=Image.new('L',(3264,1664));d=ImageDraw.Draw(im)
while edges:
 a,(b,points)=edges.popitem()
 while b!=a and b in edges:
  b,p=edges.pop(b)
  points+=p
 if b==a:d.polygon(points,1)
 else:print('open',len(points))
im.resize((816,416)).save('../scratch/land.png')
h=np.frombuffer(gzip.open(sys.argv[2]).read(),dtype=">i2").reshape(3601,3601)[1440:3104,288:3552].astype(float)
mask=np.array(im)
print(mask.sum())
if mask.sum()>2000000:
 dist=distance_transform_edt(mask)
 h=np.maximum(1,h)*mask
 h=np.where(h>10,h,np.minimum(h,dist*3+1))
 h=np.maximum(h,np.minimum(dist*.9,5))*mask
 h=gaussian_filter(h,.52)
 with gzip.open('public/elevation.gz','wb') as f:f.write(np.round(h).astype('<u2').tobytes())
 im=Image.open('public/map.jpg').resize(mask.shape[::-1])
 im.paste((21,39,48),(0,0,*im.size),Image.fromarray((1-mask)*255))
 im.resize((1632,832)).save('public/map.jpg',quality=95)
