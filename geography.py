"""Rebuild game data. python geography.py N33E126.hgt.gz [south-korea.osm.pbf]"""
import gzip, numpy as np,sys,json,math,collections
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
h=np.frombuffer(gzip.open(sys.argv[1]).read(),dtype=">i2").reshape(3601,3601)[1440:3104,288:3552].astype(float)
h[h<0]=0
with gzip.open('public/elevation.gz','wb') as f:f.write(h.astype('<u2').tobytes())
dy,dx=np.gradient(gaussian_filter(h,1))
shade=np.clip((dx+dy)*3,-65,70)
rgb=np.stack([np.interp(h,[0,1,80,400,900,1500,1936],v)+(h>0)*shade for v in [[21,113,91,54,73,156,205],[39,130,115,86,96,149,202],[48,108,88,71,74,115,183]]],2)
im=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
draw=ImageDraw.Draw(im,'RGBA')
im.resize((1632,832)).save('public/map.jpg',quality=94)
if len(sys.argv)==2:quit()
import osmium
from footprints import metadata, unique_buildings
cells=collections.defaultdict(list)
mask=Image.new('L',(3264,1664))
paint=ImageDraw.Draw(mask)
def add(x,z,a):cells[f'{x//512}_{z//512}'].append(a)
class Extract(osmium.SimpleHandler):
 def way(self,w):
  t=w.tags
  b=t.get('building')
  r=t.get('highway')
  land=t.get('landuse') or t.get('natural')
  pier=t.get('man_made') in ('pier','breakwater','groyne')
  if not(b or r or land or pier) or len(w.nodes)<2:return
  try:
   p=w.nodes[0]
   if not (126.08<p.lon<126.986 and 33.138<p.lat<33.6):return
   a=[(round((n.lon-126.08)*93600),round((33.6-n.lat)*111600)) for n in w.nodes]
  except osmium.InvalidLocationError:return
  if b and len(a)>3:
   a=a[:-1]
   (x,z),(u,v)=max(zip(a,a[1:]+a[:1]),key=lambda q:math.dist(*q))
   angle=math.atan2(v-z,u-x)
   c,s=math.cos(angle),math.sin(angle)
   X,Z=zip(*[(x*c+z*s,z*c-x*s) for x,z in a])
   m,n=(max(X)+min(X))/2,(max(Z)+min(Z))/2
   x,z=round(m*c-n*s),round(m*s+n*c)
   l,d=round(max(X)-min(X)),round(max(Z)-min(Z))
   if 2<min(l,d) and max(l,d)<240:
    try:f=int(t.get('building:levels','0'))
    except ValueError:f=0
    add(x,z,[0,x,z,l,d,round(angle,3),min(45,max(0,f)),metadata(t,a,x,z)])
  elif r or pier:
   size=9 if pier else {'motorway':15,'trunk':13,'primary':12,'secondary':10,'tertiary':8,'residential':5,'service':4,'unclassified':5,'living_street':4,'track':3,'path':2,'footway':2,'cycleway':2}.get(r,0)
   if not size:return
   typ=4 if pier else 3 if 'tunnel' in t else 2 if 'bridge' in t else 1
   if size>=4:draw.line([(x/26,z/31) for x,z in a],(245,225,192,135 if size>6 else 54),width=2 if size>10 else 1)
   for (x,z),(u,v) in zip(a,a[1:]):
    k=math.ceil(math.hypot(x-u,z-v)/100)
    for i in range(k):
     X,Z=round(x+(u-x)*i/k),round(z+(v-z)*i/k)
     add(X,Z,[typ,X,Z,round(x+(u-x)*(i+1)/k),round(z+(v-z)*(i+1)/k),size])
  elif land and len(a)>3:
   val={'wood':1,'forest':1,'farmland':2,'orchard':2,'residential':3,'industrial':3,'commercial':3,'retail':3,'beach':4}.get(land)
   if val:paint.polygon([(x/26,z/31) for x,z in a],val)
Extract().apply_file(sys.argv[2],locations=True,idx='flex_mem')
im.resize((1632,832)).save('public/map.jpg',quality=94)
for k in cells: cells[k]=unique_buildings(cells[k])
print(len(cells),collections.Counter(a[0] for cell in cells.values() for a in cell))
with gzip.open('public/land.gz','wb') as f:f.write(mask.tobytes())
with gzip.open('public/osm.gz','wt') as f:json.dump(cells,f,separators=(',',':'))
