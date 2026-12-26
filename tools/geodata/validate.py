"""Validate distributed layers offline. --source also compares against cached inputs."""
from collections import Counter, defaultdict
from math import dist, isfinite
from argparse import ArgumentParser
from build import OUT, HERE, CACHE, local, wgs, cfg, edits, play, bounds, validate_edits
from shapely import Point, LineString, Polygon, STRtree, union_all
import json
import xml.etree.ElementTree as ET


def feature_collection(world):
    """Only game-ready layers are emitted. No raw OSM metadata, contacts or addresses."""
    features=[]
    def path(points):return [wgs(x,z) for x,z in points]
    def ring(points,hole=False):
        sequence=path(points+[points[0]])
        if Polygon(sequence).exterior.is_ccw==hole:sequence.reverse()
        return sequence
    for layer in ('roads','landuse','buildings','landmarks'):
        for item in world[layer]:
            p=item['points']
            if layer=='roads': geom=dict(type='LineString',coordinates=path(p))
            elif p:geom=dict(type='Polygon',coordinates=[ring(p)]+[ring(q,True) for q in item.get('holes',[])])
            else:geom=dict(type='Point',coordinates=wgs(item['x'],item['z']))
            props={k:item[k] for k in ('kind','width','surface','height','name','ar') if k in item}
            props.update(layer=layer,source='OSM' if item['id'][0]=='w' else 'Microsoft' if item['id'][0]=='m' else 'custom')
            features.append(dict(type='Feature',id=layer+'-'+item['id'],properties=props,geometry=geom))
    return {'type':'FeatureCollection','name':'Sandala public features and anonymous exteriors',
            'attribution':'© OpenStreetMap contributors, https://www.openstreetmap.org/copyright • ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/ • Microsoft Global ML Building Footprints, CDLA Permissive 2.0, https://cdla.dev/permissive-2-0/',
            'features':features}


def graph(roads,lines):
    incidence=defaultdict(set)
    for i,r in enumerate(roads):
        for p in r['points']: incidence[tuple(p)].add(i)
    adjacent=[set() for _ in roads]
    for crossing in incidence.values():
        for i in crossing:adjacent[i].update(crossing)
    for i,g in enumerate(lines):
        for j in range(i):
            if g.intersects(lines[j]) and j not in adjacent[i]:
                raise ValueError(f'Unresolved crossing {roads[i]["id"]} and {roads[j]["id"]}. Review grade separation.')
    pending=set(range(len(lines)))
    groups=[]
    while pending:
        i=pending.pop()
        group={i}
        queue=[i]
        while queue:
            j=queue.pop()
            for k in adjacent[j]-group:
                group.add(k)
                queue.append(k)
                pending.remove(k)
        groups.append(group)
    groups.sort(key=len,reverse=True)
    main=union_all([lines[i] for i in groups[0]])
    summary=[]
    for i,g in enumerate(groups):
        item=dict(segments=len(g),length=round(sum(lines[j].length for j in g),2))
        if i:
            item.update(ids=sorted(roads[j]['id'] for j in g),gapToMain=round(min(main.distance(lines[j]) for j in g),2))
        summary.append(item)
    return dict(points=len(incidence),shared=sum(len(v)>1 for v in incidence.values()),components=summary)


def sample(grid,x,z):
    u=(x-grid['x0'])/grid['step']
    v=(z-grid['z0'])/grid['step']
    a,b=min(int(u),grid['width']-2),min(int(v),grid['depth']-2)
    return sum(grid['values'][(b+j)*grid['width']+a+i]*(1-abs(u-a-i))*(1-abs(v-b-j))
               for j in (0,1) for i in (0,1))


def verify(world,horizon):
    assert world['bounds']==bounds and world['playable']==cfg['playable']
    assert local(*wgs(0,0))==(0,0)
    assert local(*wgs(1,0))==(1,0) and local(*wgs(0,-1))==(0,-1)
    assert wgs(0,-1)[1]>wgs(0,0)[1] and wgs(1,0)[0]>wgs(0,0)[0]
    validate_edits(world)
    for layer in ('roads','landuse','buildings','landmarks'):
        assert len(world[layer])==len({v['id'] for v in world[layer]})
        for r in world[layer]:
            assert all(dist(local(*wgs(*p)),p)<.011 for p in r['points'])
            if len(r['points'])>=3 and layer!='roads':
                poly=Polygon(r['points'],r.get('holes',[]))
                assert poly.is_valid and play.buffer(.01).covers(poly),r['id']
    for m in world['landmarks']:
        p=Point(m['x'],m['z'])
        if m['points']:assert Polygon(m['points']).covers(p)
        if m['kind']=='mosque':assert not m['collision']
    roads=world['roads']
    lines=[LineString(r['points']) for r in roads]
    assert all(l.length>.45 and play.buffer(.01).covers(l) for l in lines)
    assert all(r['width']>0 and r['surface'] in ('asphalt','dirt','gravel','path') for r in roads)
    start=Point(*world['spawn'][:2])
    assert min(l.distance(start) for i,l in enumerate(lines) if roads[i]['surface']=='asphalt')<.1
    deck=union_all([l.buffer(r['width']/2,quad_segs=12) for l,r in zip(lines,roads)])
    polys=[Polygon(m['points']) for m in world['buildings']]
    tree=STRtree(polys)
    for i,p in enumerate(polys):
        assert p.disjoint(deck),world['buildings'][i]['id']
        assert all(p.intersection(polys[j]).area<.001 for j in tree.query(p) if j>i)
    assert min(p.distance(start) for p in polys)>3.35
    grid=world['grid']
    for g in (grid,horizon):
        assert len(g['values'])==g['width']*g['depth'] and all(map(isfinite,g['values']))
        assert sample(g,0,0)==0 and g['datum']==grid['datum']
    shared=0
    for j in range(0,grid['depth'],horizon['step']//grid['step']):
        for i in range(0,grid['width'],horizon['step']//grid['step']):
            x,z=grid['x0']+i*grid['step'],grid['z0']+j*grid['step']
            if x%horizon['step'] or z%horizon['step']: continue
            assert sample(grid,x,z)==sample(horizon,x,z)
            shared+=1
    max_grade=0
    for l in lines:
        pts=list(l.segmentize(5).coords)
        grade=max(abs(sample(grid,*p)-sample(grid,*q))/dist(p,q) for p,q in zip(pts,pts[1:]) if p!=q)
        max_grade=max(grade,max_grade)
    if max_grade>.24:raise ValueError('Review steep road grades before playing')
    farmland=union_all([Polygon(m['points'],m['holes']) for m in world['landuse'] if m['kind']=='farmland'])
    return dict(
        area=play.area,terrain=dict(datum=grid['datum'],rawOrigin=grid['rawOrigin'],min=min(grid['values']),
          max=max(grid['values']),maxGradePercent=round(max_grade*100,2),sharedHorizonSamples=shared),
        roads=dict(importedWays=len({r['id'].split(':')[0] for r in roads}),segments=len(roads),
           kinds=dict(Counter(r['kind'] for r in roads)),surfaces=dict(Counter(r['surface'] for r in roads)),
           metres=round(sum(l.length for l in lines),2),farmTrackMetres=round(sum(l.length for l,r in zip(lines,roads) if r['kind']=='track'),2),
           **graph(roads,lines)),
        buildings=dict(count=len(polys),minRoadClearance=round(min(p.distance(deck) for p in polys),2),
           minSpawnClearance=round(min(p.distance(start) for p in polys),2),
           kinds=dict(Counter(m['kind'] for m in world['buildings']))),
        landuse=dict(count=len(world['landuse']),farmlandM2=round(farmland.area,2),
           kinds=dict(Counter(m['kind'] for m in world['landuse']))),landmarks=len(world['landmarks']))


def source_check(world):
    from build import osm, elevations, structures
    raw=ET.parse(CACHE/'overpass.osm')
    nodes={n.get('id'):local(n.get('lon'),n.get('lat')) for n in raw.findall('node')}
    ways={'w'+n.get('id'):[nodes[p.get('ref')] for p in n.findall('nd')] for n in raw.findall('way')}
    for r in world['roads']:
        id=r['id'].split(':')[0]
        if id in edits['roads']:continue
        assert LineString(ways[id]).buffer(.01).covers(LineString(r['points'])),id
    for m in world['landmarks']:
        if m['id'].startswith('w'):assert Polygon(ways[m['id']]).contains(Point(m['x'],m['z']))
    for q in world['landuse']:
        source=Polygon(ways[q['id'].split(':')[0]]).buffer(0)
        assert source.buffer(.012).covers(Polygon(q['points'],q['holes']))
    for b in world['buildings']:
        if b['id'].startswith('w'):assert Polygon(ways[b['id']]).buffer(.012).covers(Polygon(b['points']))
    assert world['grid']==elevations()
    _,roads,osmBuildings,land,marks=osm()
    rebuilt,_=structures(roads,osmBuildings,land,marks)
    assert world['buildings']==rebuilt and world['roads']==roads and world['landuse']==land and world['landmarks']==marks


def main():
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--source',action='store_true')
    args=cli.parse_args()
    world=json.loads((OUT/'world.json').read_text(encoding='utf-8'))
    horizon=json.loads((OUT/'horizon.json').read_text(encoding='utf-8'))
    report=json.loads((OUT/'report.json').read_text(encoding='utf-8'))
    assert report['coverage']==verify(world,horizon)
    assert feature_collection(world)==json.loads((HERE/'sandala.geojson').read_text(encoding='utf-8'))
    if args.source:source_check(world)
    print('Geographic layers validated.', 'Matched cached sources.' if args.source else 'No external inputs needed.')
if __name__=='__main__':main()
