"""Build local metre layers without network access. See README.md."""
from pathlib import Path
from collections import Counter
from hashlib import sha256
from math import cos,sin,radians,atan2,dist,ceil,sqrt,isfinite
import json, gzip, sys, re, xml.etree.ElementTree as ET
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
CACHE=ROOT/'.local-tools/geodata'
OUT=ROOT/'assets/geodata'
sys.path.insert(0,str(ROOT/'.local-tools/geo'))
import numpy as np
from shapely import Polygon,LineString,Point,box,union_all,set_precision
if not __debug__:
    raise RuntimeError('Run the geographic tools without -O so validation remains enabled.')

def read(name): return json.loads((HERE/name).read_text(encoding='utf-8'))
def save(path,data):
    path.parent.mkdir(exist_ok=True,parents=True)
    text=json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)
    if not path.exists() or path.read_text(encoding='utf-8')!=text:
        temp=path.with_suffix(path.suffix+'.tmp')
        temp.write_text(text,encoding='utf-8')
        temp.replace(path)
cfg=read('region.json')
edits=read('edits.json')
lat,lon=cfg['lat'],cfg['lon']
# WGS84 local tangent-plane approximation using ellipsoidal radii at origin.
ecc2=1-(1-1/298.257223563)**2
f=1-ecc2*sin(radians(lat))**2
mLon=radians(6378137*cos(radians(lat))/sqrt(f))
mLat=radians(6378137*(1-ecc2)/f**1.5)
def local(x,y): return (round((float(x)-lon)*mLon,2),round((lat-float(y))*mLat,2))
def wgs(x,z): return [round(lon+x/mLon,8),round(lat-z/mLat,8)]
w,h=cfg['width']//2,cfg['length']//2
bounds=[-w,-h,w,h]
play=box(*cfg['playable'])
assert box(*bounds).contains(play)
for exclusion in cfg['exclusions']: play=play.difference(Polygon(exclusion))
def parts(g,kind='Polygon'):
    if g.is_empty:return
    if g.geom_type==kind: yield g
    elif hasattr(g,'geoms'):
        for p in g.geoms:yield from parts(p,kind)
def coords(g):return [[round(x,2),round(z,2)] for x,z in g.coords]
def ring(g):return coords(g.exterior)[:-1]
def key(id,i):return id if not i else id+':'+str(i)
def num(s):
    try:
        v=float(str(s).strip().removesuffix('m'))
        return v if isfinite(v) else 0
    except ValueError:return 0

def custom_markers():
    for id,m in edits['landmarks'].items():
        if not id.startswith('custom-'):continue
        if not m.get('reference','').startswith('https://') or not m.get('ar') or not m.get('name'):
            raise ValueError('Supply a public source and both labels for '+id)
        x,z=local(m['lon'],m['lat'])
        if not play.contains(Point(x,z)):raise ValueError('Marker outside play area')
        yield dict(id=id,x=x,z=z,kind=m['kind'],ar=m['ar'],name=m['name'],points=m.get('points',[]),
            rotation=m.get('rotation',0),scale=m.get('scale',1),model=m.get('model',''),
            collision=m.get('collision',False) and m['kind']!='mosque',lod=m.get('lod',[170,650]))

def elevations(w=w,h=h,stride=1):
    path=ROOT/'tools/N32E035.hgt.gz'
    raw=gzip.decompress(path.read_bytes())
    if sha256(raw).hexdigest()!='7bfa98fa6839251d96b88171853c78c583da6faffaec891b193b4aa65806685d':
        raise ValueError('Unexpected Skadi tile. Check source version and attribution.')
    dem=np.frombuffer(raw,dtype='>i2').reshape(3601,3601)
    step=cfg['step']
    assert w%step==h%step==0
    sigma=cfg['smoothMetres']/step
    n=ceil(3*sigma)
    i=np.arange(-n,n+1)
    weight=np.exp(-.5*(i/max(.001,sigma))**2)
    weight/=sum(weight)
    x,z=np.meshgrid(np.arange(-w-n*step,w+(n+1)*step,step),np.arange(-h-n*step,h+(n+1)*step,step))
    u=(lon+x/mLon-35)*3600
    v=(33-lat+z/mLat)*3600
    assert min(u.min(),v.min())>=0 and max(u.max(),v.max())<3600
    s=np.zeros_like(u)
    for a in range(2):
        for b in range(2):
            values=dem[v.astype(int)+a,u.astype(int)+b]
            if values.min()<=-32768:raise ValueError('DEM void')
            s+=values*(1-abs(v%1-a))*(1-abs(u%1-b))
    raw0=s[h//step+n,w//step+n]
    for axis in (0,1):s=np.apply_along_axis(lambda row:np.convolve(row,weight,'valid'),axis,s)
    for p in edits['terrain']:
        if p['radius']<=0:raise ValueError('Terrain adjustment needs a positive radius')
        x,z=np.meshgrid(np.arange(-w,w+1,step),np.arange(-h,h+1,step))
        s+=p['delta']*np.maximum(0,1-np.hypot(x-p['x'],z-p['z'])/p['radius'])**2
    ref=s[h//step,w//step]
    s=s[::stride,::stride]
    return dict(x0=-w,z0=-h,step=step*stride,width=s.shape[1],depth=s.shape[0],datum=round(float(ref),2),
                rawOrigin=round(float(raw0),2),values=np.round(s-ref,2).flatten().tolist())

def osm():
    source=CACHE/'overpass.osm'
    r=ET.parse(source)
    nodes={n.get('id'):local(n.get('lon'),n.get('lat')) for n in r.findall('node')}
    shapes={}
    for way in r.findall('way'):
        shapes[way.get('id')]=[nodes[p.get('ref')] for p in way.findall('nd')]
    relation=r.find("relation[@id='%s']"%cfg['villageRelation'])
    assert relation is not None
    outer=[m for m in relation.findall('member') if m.get('type')=='way' and m.get('role') in ('','outer')]
    if len(outer)!=1:raise ValueError('Village boundary changed. Review the new relation before updating.')
    shell=Polygon(shapes[outer[0].get('ref')])
    if not play.covers(shell):raise ValueError('Playable region must cover the village boundary')
    roads=[];buildings=[];land=[];marks=[]
    for w in r.findall('way'):
        d={t.get('k'):t.get('v') for t in w.findall('tag')}
        id='w'+w.get('id')
        pts=shapes[w.get('id')]
        if len(pts)<2: continue
        if d.get('landuse')=='military' or d.get('amenity') in ('police','prison') or 'military' in d:
            g=Polygon(pts).buffer(0) if pts[0]==pts[-1] and len(pts)>3 else LineString(pts)
            if play.intersects(g):
                raise ValueError('Review playable bounds. Restricted features must remain outside.')
            continue
        if any(d.get(k) in ('no','private','military','customers') for k in ('access','motorcycle','motor_vehicle','vehicle')):continue
        typ=d.get('highway')
        if typ in cfg['defaultWidths'] and d.get('service')!='driveway':
            if edits['roads'].get(id,{}).get('omit'):continue
            line=LineString(edits['roads'].get(id,{}).get('points',pts))
            surface=d.get('surface')
            mat='asphalt'
            if typ in ('path','footway'):mat='path'
            elif surface in ('gravel','fine_gravel','compacted'):mat='gravel'
            elif surface in ('earth','dirt','unpaved','sand','ground'):mat='dirt'
            elif typ=='track' and not surface:mat='gravel' if line.length>=550 else 'dirt'
            width=num(d.get('width'))
            circle=d.get('junction')=='roundabout'
            direction=d.get('oneway')
            forward=direction in ('yes','1','true','-1') or (circle and direction!='no')
            if not 1<=width<=21:
                width=cfg['defaultWidths'][typ]
                # Estimate a single approach lane separately from the combined
                # two-way envelope. Retain tagged widths when available.
                if forward:width=min(width,6.1 if circle else 4.45)
            for i,l in enumerate(parts(line.intersection(play),'LineString')):
                if l.length<.5:continue
                rd=dict(id=key(id,i),kind=typ,width=width,surface=mat,points=coords(l))
                if forward:rd['oneway']=True
                if direction=='-1':rd['points'].reverse()
                if circle:rd['roundabout']=True
                if typ=='trunk' and d.get('ref','').isdigit():rd['ref']=d['ref']
                for k in ('width','surface'):
                    if k in edits['roads'].get(id,{}):rd[k]=edits['roads'][id][k]
                roads.append(rd)
        if pts[0]!=pts[-1] or len(pts)<4:continue
        poly=Polygon(pts).buffer(0)
        if not play.intersects(poly):continue
        typ=d.get('leisure') or d.get('amenity') or d.get('landuse') or d.get('natural')
        if typ=='place_of_worship' and d.get('religion')=='muslim':typ='mosque'
        if typ in ('farmland','meadow','forest','scrub','orchard','grass','residential','industrial','park','pitch','playground','school','parking'):
            for i,p in enumerate(parts(set_precision(poly.intersection(play),.01))):
                if p.area<4:continue
                land.append(dict(id=key(id,i),kind=typ,points=ring(p),holes=[coords(s)[:-1] for s in p.interiors]))
        if not play.covers(poly):continue
        labels={'mosque':('مسجد صندلة','Sandala mosque'),'school':('المدرسة','School grounds'),
                'pitch':('ملعب','Sports pitch'),'playground':('ساحة ألعاب','Playground'),
                'park':('حديقة','Park'),'parking':('موقف سيارات','Parking')}
        if typ in labels and poly.geom_type=='Polygon':
            ar,en=labels[typ]
            if d.get('sport')=='basketball': ar,en='ملعب كرة سلة','Basketball court'
            c=poly.centroid if poly.contains(poly.centroid) else poly.representative_point()
            mark=dict(id=id,x=round(c.x,2),z=round(c.y,2),kind=typ,ar=ar,name=en,rotation=0,scale=1,
                      model='',collision=False,lod=[170,650],points=ring(poly))
            mark.update(edits['landmarks'].get(id,{}))
            if typ=='mosque':mark['collision']=False
            marks.append(mark)
        if d.get('building') and typ!='mosque':
            buildings.append((id,poly,d.get('building'),num(d.get('height')),num(d.get('building:levels'))))
    marks.extend(custom_markers())
    return dict(base=r.find('meta').get('osm_base'),bounds=list(shell.bounds),area=round(shell.area),
         checksum=sha256(source.read_bytes()).hexdigest()),roads,buildings,land,marks

def structures(roads,osm,land,marks,originals=None):
    # Keep the original setback on slip lanes for islands and sidewalks.
    def reservation(rd):
        return max(rd['width'],cfg['defaultWidths'][rd['kind']]) if rd.get('oneway') else rd['width']
    reserved=union_all([LineString(rd['points']).buffer(reservation(rd)/2+.35,quad_segs=3) for rd in roads]
               +[Polygon(m['points']).buffer(.4) for m in marks if m['points'] and m['kind'] in ('mosque','pitch','playground')])
    school=union_all([Polygon(m['points']) for m in marks if m['kind']=='school'])
    ms=[]
    with gzip.open(ROOT/'tools/footprints.gz','rt') as f:
        for line in f:
            data=json.loads(line)
            pts=data['geometry']['coordinates'][0]
            if not play.contains(Point(local(*pts[0]))):continue
            poly=Polygon([local(*p) for p in pts]).buffer(0)
            if not play.covers(poly):continue
            id='m'+sha256(json.dumps(pts).encode()).hexdigest()[:12]
            ms.append((id,poly,'yes',data['properties'].get('height',-1),0))
    accepted=[];occupied={};counts=Counter()
    def keys(g):
        a,b,c,d=g.bounds
        for i in range(int(a//50),int(c//50)+1):
            for j in range(int(b//50),int(d//50)+1):yield (i,j)
    for id,poly,kind,height,levels in osm+ms:
        if originals is not None:
            originals[id]=poly
        if poly.area<14 or edits['buildings'].get(id,{}).get('omit'):continue
        # Prefer the mapped building when both datasets describe the same roof.
        neighbours={n for k in keys(poly) for n in occupied.get(k,[]) if n.intersects(poly)}
        if id.startswith('m') and any(n.intersection(poly).area>.18*min(n.area,poly.area) for n in neighbours):continue
        clear=poly.difference(reserved)
        if neighbours:clear=clear.difference(union_all(sorted(neighbours,key=lambda p:p.bounds)).buffer(.025))
        p=max(parts(clear),key=lambda g:g.area,default=None)
        if not p or p.area<max(14,.55*poly.area):continue
        p=set_precision(p,.01)
        if p.geom_type!='Polygon':continue
        if school.covers(p.centroid):kind='school'
        elif kind=='yes' and not (-300<p.centroid.x<225 and -246<p.centroid.y<365):
            rect=p.minimum_rotated_rectangle
            a,b,c=list(rect.exterior.coords)[:3]
            short,long=sorted([dist(a,b),dist(b,c)])
            if long>=33 and long>1.65*short and p.area>.87*rect.area:kind='greenhouse'
        if height>0:counts['height']+=1
        elif levels>0:height=levels*3.2+.6;counts['levels']+=1
        else:
            height=cfg['defaultHeights'].get(kind,6.6)
            if kind=='yes':height+=(-3,0,0,0,3)[int(sha256(id.encode()).hexdigest()[:4],16)%5]
            counts['estimate']+=1
        counts['osm' if id[0]=='w' else 'microsoft']+=1
        if p.area<poly.area-.1:counts['cut']+=1
        item=dict(id=id,kind=kind,height=round(height,2),points=ring(p))
        item.update(edits['buildings'].get(id,{}))
        accepted.append(item)
        for k in keys(p):occupied.setdefault(k,[]).append(p)
    return accepted,dict(counts)

def validate_edits(world):
    structures=world['buildings']+world['landmarks']
    for feature in structures:
        if feature.get('model') and not re.fullmatch(r'assets/landmarks/[A-Za-z0-9_-]+\.gl(?:b|tf)',feature['model']):
            raise ValueError('Model must be an embedded local asset under assets/landmarks/')
        if feature.get('scale',1)<=0 or feature.get('height',1)<=0:raise ValueError('Invalid model dimensions')
        near,far=feature.get('lod',[170,650])
        if not 0<near<far:raise ValueError('Invalid model distance levels')
    for layer in ('roads','buildings','landmarks'):
        ids={r['id'] for r in world[layer]}
        missing=[k for k,d in edits[layer].items() if k not in ids and not d.get('omit')]
        if missing:raise ValueError(f'Unresolved edits in {layer} for {missing}')
    for plant in world['vegetation']:
        kind=plant['kind']
        if kind not in ('olive','cypress','grass','rock','bush') or plant.get('scale',1)<=0:raise ValueError('Invalid plant')
        p=Point(plant['x'],plant['z'])
        clearance=(2.75 if kind in ('olive','cypress') else 1.5)*max(1,plant.get('scale',1))
        if not play.contains(p) or any(p.distance(Polygon(s['points']))<clearance for s in structures if s['points']):
            raise ValueError('Plant intersects a structure or boundary')
        if any(p.distance(LineString(r['points']))<clearance+r['width']/2 for r in world['roads']):
            raise ValueError('Plant intersects a road')

def compile_world():
    """Rebuild from local caches, verifying every layer in memory before publishing."""
    from acquire import acquire
    from validate import verify
    from audit import compare_sources
    acquire(offline=True)
    info,roads,osmBuildings,land,marks=osm()
    originals={}
    buildings,counts=structures(roads,osmBuildings,land,marks,originals)
    start=next(r for r in roads if r['id']==cfg['spawnWay'])
    line=LineString(start['points'])
    d=line.project(Point(0,0))
    a,b=[line.interpolate(d+k) for k in (0,3)]
    spawn=edits['spawn'] or [round(a.x,2),round(a.y,2),round(atan2(a.x-b.x,a.y-b.y),6)]
    world=dict(version=cfg['version'],origin=dict(lat=lat,lon=lon,mLon=mLon,mLat=mLat),
        bounds=bounds,playable=cfg['playable'],exclusions=cfg['exclusions'],grid=elevations(),roads=roads,
        buildings=buildings,landuse=land,landmarks=marks,spawn=spawn,chunkSize=cfg['chunkSize'],
        vegetation=edits['vegetation'])
    validate_edits(world)
    radius=cfg['horizonRadius']
    assert cfg['horizonStep']%cfg['step']==radius%cfg['horizonStep']==0
    horizon=elevations(radius,radius,cfg['horizonStep']//cfg['step'])
    coverage=verify(world,horizon)
    report=dict(version=cfg['version'],osm=info,footprints=counts,coverage=coverage,
                comparison=compare_sources(world,originals))
    return world,horizon,report

def main():
    from validate import feature_collection
    from entries import derive, relation_ring
    from stops import derive_stops, verify_stops
    from commerce import commerce
    world,horizon,report=compile_world()
    entries=derive(world,relation_ring())
    stops=derive_stops(world,entries['ring'])
    verify_stops(world,entries['ring'],stops)
    places=commerce(world)
    save(HERE/'sandala.geojson',feature_collection(world))
    save(OUT/'horizon.json',horizon)
    save(OUT/'world.json',world)
    save(OUT/'report.json',report)
    save(OUT/'entries.json',entries)
    save(OUT/'stops.json',stops)
    save(OUT/'commerce.json',places)
    print(report['osm'],report['footprints'],len(world['roads']),world['spawn'])
    print([(m['id'],m['kind'],m['x'],m['z']) for m in world['landmarks']])
if __name__=='__main__':main()
