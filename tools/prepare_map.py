"""Prepare Sandala's local metric OSM road lines and Microsoft building outlines.
Run at project root. Inputs and licenses are documented in assets/map/SOURCES.md.
"""
from pathlib import Path
import json, gzip, sys, xml.etree.ElementTree as ET
sys.path.insert(0,'.local-tools/geo')
from shapely import (LineString, Polygon, box, union_all, constrained_delaunay_triangles,
                     intersection, set_precision)
from shapely.geometry import Point
from ground import prepare, sample
from functools import lru_cache

lon0,lat0=35.3237725,32.5231227
def local(lon,lat):
    return round((float(lon)-lon0)*93945,2),round((lat0-float(lat))*110895,2)
def xy(pts):
    return [[round(x,2),round(z,2)] for x,z in pts]
def polygons(p):
    if p.geom_type=='Polygon':
        if p.area>.01: yield p
    elif hasattr(p,'geoms'):
        for q in p.geoms:yield from polygons(q)
def export(path,obj):
    target=Path(path)
    data=json.dumps(obj,separators=(',',':'))
    if not target.exists() or target.read_text(encoding='utf-8')!=data:
        target.write_text(data,encoding='utf-8')
root=ET.parse('tools/sandala.osm')
nodes={n.get('id'):local(n.get('lon'),n.get('lat')) for n in root.findall('node')}
bounds=box(-850,-548,620,568)
roads=[]
widths={'trunk':11,'tertiary':9.5,'residential':7.2,'service':4.3,'track':4.8,'unclassified':6}
for w in root.findall('way'):
    tags={t.get('k'):t.get('v') for t in w.findall('tag')}
    typ=tags.get('highway')
    if typ not in widths:continue
    l=LineString([nodes[n.get('ref')] for n in w.findall('nd')]).intersection(bounds)
    if l.is_empty:continue
    for seg in getattr(l,'geoms',[l]):
        if seg.length<.6:continue
        points=xy(seg.coords)
        roads.append(dict(kind=typ,width=widths[typ],points=points))
# The following connections and buildings are fictional gameplay locations.
mapped_count=len(roads)
# Split the through road at the short driveway so the GPS can route to the door.
for r in roads:
    if r['points']==[[-202.32,-22.99],[-107.05,8.01]]:
        r['points'].insert(1,[-144,-4.01])
roads.extend([dict(kind='link',points=[[216.73,204],[269,225],[324,225]],width=9),
              dict(kind='link',points=[[-157.5,-204.79],[-95,-310],[-96,-470],[-80,-550]],width=7),
              dict(kind='link',points=[[-144,-4.01],[-144,22]],width=4.4)])
sites={'dealer':[-124,-35],'shop':[3.5,108],'hospital':[-115,166],'garage':[107,209],
       'police':[44,-134],'delivery':[-146,34],'mosque':[40,32]}
export('assets/map/streets.json',roads)
export('assets/map/sites.json',sites)
def buffer(r,extra=0):
    return LineString(r['points']).buffer(r['width']/2+extra,quad_segs=4)
road=union_all([buffer(r) for r in roads])
paved=union_all([buffer(r) for r in roads if r['kind']!='track'])
ped=union_all([buffer(r,1.42) for r in roads if r['kind'] not in ['track','trunk']])
excluded=union_all([road.buffer(.78),*[box(x-12,z-12,x+12,z+12) for x,z in sites.values()],Point(423,225).buffer(142)])
homes=[]
with gzip.open('tools/footprints.gz','rt') as f:
    for line in f:
        data=json.loads(line)
        ring=data['geometry']['coordinates'][0]
        if not bounds.contains(Point(local(*ring[0]))):continue
        geom=Polygon([local(*v) for v in ring]).buffer(0)
        for piece in polygons(geom.difference(excluded)):
            if not 28<piece.area<1220:continue
            piece=piece.simplify(.32)
            if piece.area<.52*geom.area or piece.minimum_rotated_rectangle.area>2*piece.area:continue
            homes.append(xy(list(piece.exterior.coords)[:-1]))
export('assets/map/homes.json',homes)
# Split road surfaces at every DEM cell edge. Each 4 m boundary interval
# then lies in one bilinear patch, even on long avenues and at junctions.
grid=prepare()
step=grid['step']
tiles=[box(x,z,x+step,z+step)
       for x in range(grid['x0'], grid['x0']+(grid['width']-1)*step, step)
       for z in range(grid['z0'], grid['z0']+(grid['depth']-1)*step, step)]
@lru_cache(maxsize=None)
def elevation(x,z):
    return sample(grid,x,z)
def refine(a,b,c):
    # An edge inside a cell can still cross a long diagonal. Bisect the
    # same edges on both neighbouring faces to keep the deck watertight.
    for p,q,r in ((a,b,c),(b,c,a),(c,a,b)):
        mid=[(p[i]+q[i])/2 for i in range(2)]
        error=abs(elevation(*mid)-(elevation(*p)+elevation(*q))*.5)
        if error>.0025 or (p[0]-q[0])**2+(p[1]-q[1])**2>8**2:
            yield from refine(p,mid,r)
            yield from refine(mid,q,r)
            return
    yield [a,b,c]
def tris(g):
    out=[]
    for cell in intersection(g,tiles):
        for poly in polygons(cell):
            piece=set_precision(poly.segmentize(4), .01)
            for tri in constrained_delaunay_triangles(piece).geoms:
                out.extend(refine(*xy(list(tri.exterior.coords)[:3])))
    return out
sidewalks=ped.difference(road).difference(Point(423,225).buffer(112))
parts={'asphalt':tris(paved),'dirt':tris(road.difference(paved)),'pavers':tris(sidewalks)}
export('tools/triangles.json',parts)
print('Homes:',len(homes),'ways:',mapped_count,'meters:',int(sum(LineString(r['points']).length for r in roads[:mapped_count])))
print({k:len(v) for k,v in parts.items()})
