"""Validate distributed layers offline. --source also compares against cached inputs."""
from collections import Counter, defaultdict
from itertools import pairwise
from math import dist, isfinite, floor
from argparse import ArgumentParser
from build import OUT, HERE, ROOT, local, wgs, cfg, lat, lon, mLon, mLat, play, bounds, validate_edits, compile_world, save
from shapely import Point, MultiPoint, LineString, Polygon, STRtree, union_all
import json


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
            props={k:item[k] for k in ('kind','width','surface','oneway','roundabout','ref','height','name','ar') if k in item}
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
    tree=STRtree(lines)
    for i,g in enumerate(lines):
        if not g.is_simple:
            raise ValueError(f'Review self-crossing on {roads[i]["id"]}')
        for j in tree.query(g,predicate='intersects'):
            if j>=i:continue
            shared=set(g.coords).intersection(lines[j].coords)
            if not shared or not g.intersection(lines[j]).equals(MultiPoint(list(shared))):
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


def navigation(roads,start):
    """Count bidirectional and one-way reachability using the playable vehicle graph."""
    forward=defaultdict(set)
    reverse=defaultdict(set)
    edges=[]
    for road in roads:
        if road['surface']=='path' or road.get('drive') is False:continue
        for a,b in pairwise(map(tuple,road['points'])):
            if a==b:continue
            one_way=bool(road.get('oneway'))
            edges.append((a,b,one_way))
            forward[a].add(b)
            reverse[b].add(a)
            if not one_way:
                forward[b].add(a)
                reverse[a].add(b)

    def reachable(roots,*graphs):
        result=set(roots)
        queue=list(roots)
        for point in queue:
            for graph in graphs:
                for candidate in graph[point]-result:
                    result.add(candidate)
                    queue.append(candidate)
        return result

    a,b,one_way=min(edges,key=lambda edge:LineString(edge[:2]).distance(start))
    segment=LineString([a,b])
    if segment.distance(start)>.1:raise ValueError('Spawn disconnected from vehicle network')
    t=segment.project(start,normalized=True)
    outward=reachable([b] if one_way and t>1e-7 else [a,b],forward)
    inward=reachable([a] if one_way and t<1-1e-7 else [a,b],reverse)
    component=reachable([a,b],forward,reverse)
    vertices=set(forward)|set(reverse)
    return dict(vertices=len(vertices),edges=len(edges),metres=round(sum(dist(a,b) for a,b,_ in edges),2),
        oneWayLines=sum(bool(r.get('oneway')) for r in roads if r['surface']!='path' and r.get('drive') is not False),
        roundaboutLines=sum(bool(r.get('roundabout')) for r in roads),
        spawnComponentMetres=round(sum(dist(a,b) for a,b,_ in edges if a in component),2),
        verticesConnectedToSpawn=len(component), reachableFromSpawn=len(outward),
        canReturnToSpawn=len(inward), roundTripVertices=len(outward&inward),
        junctions=sum(len(forward[p]|reverse[p])>=3 for p in vertices))


def sample(grid,x,z):
    u=(x-grid['x0'])/grid['step']
    v=(z-grid['z0'])/grid['step']
    if not (0<=u<=grid['width']-1 and 0<=v<=grid['depth']-1):
        raise ValueError('Elevation sample outside grid')
    a,b=min(int(u),grid['width']-2),min(int(v),grid['depth']-2)
    return sum(grid['values'][(b+j)*grid['width']+a+i]*(1-abs(u-a-i))*(1-abs(v-b-j))
               for j in (0,1) for i in (0,1))


def vegetation_coverage(grid):
    step=grid['step']
    assert grid['dates']==['20250315','20250524'] and step==10
    assert [grid['x0'],grid['z0'],grid['x0']+step*(grid['width']-1),grid['z0']+step*(grid['depth']-1)]==bounds
    cells=grid['width']*grid['depth']
    for name in ('spring','late','brightness'):
        values=grid[name]
        low=0 if name=='brightness' else -100
        assert len(values)==cells and values.count(None)<.05*cells
        assert all(v is None or type(v) is int and low<=v<=100 for v in values)
    assert all((a is None)==(b is None) for a,b in zip(grid['late'],grid['brightness']))
    return dict(source='Sentinel-2 L2A 36SYB',sampleSpacingM=step,cells=cells,
                missingByDate={d:grid[name].count(None) for d,name in zip(grid['dates'],('spring','late'))})


def check_bands(grid):
    """Independently reproduce tools/vegetation.mjs from the optional sampled bands."""
    cache=ROOT/'.local-tools/cogs'
    suffix='_'.join(str(grid[k]) for k in ('x0','z0','width','depth','step'))+'.json'
    if not any(cache.glob('*_'+suffix)):
        print('No Sentinel band cache. Checked derived vegetation grid only.')
        return
    for date,name in zip(grid['dates'],('spring','late')):
        bands=[json.loads((cache/f'{date}_{band}_{suffix}').read_text(encoding='utf-8'))
               for band in ('B04','B08','SCL')]
        for i,(red,nir,scene,actual) in enumerate(zip(*bands,grid[name],strict=True)):
            accepted=scene in (4,5,6,7) and nir+red>0
            ndvi=floor(100*(nir-red)/(nir+red)+.5) if accepted else None
            assert actual==ndvi,f'Sentinel index mismatch at {date} sample {i}'
            if name=='late':
                brightness=min(100,floor(red*.01+.5)) if accepted else None
                assert grid['brightness'][i]==brightness,f'Sentinel brightness mismatch at {date} sample {i}'
    print('Matched both Sentinel scenes against all six cached bands.')


def verify(world,horizon):
    assert world['bounds']==bounds and world['playable']==cfg['playable']
    assert world['version']==cfg['version'] and world['exclusions']==cfg['exclusions']
    assert world['chunkSize']==cfg['chunkSize']
    assert world['origin']==dict(lat=lat,lon=lon,mLon=mLon,mLat=mLat)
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
    radius=cfg['horizonRadius']
    for g,extent,step in ((grid,bounds,cfg['step']),(horizon,[-radius,-radius,radius,radius],cfg['horizonStep'])):
        assert g['step']==step and [g['x0'],g['z0'],g['x0']+step*(g['width']-1),g['z0']+step*(g['depth']-1)]==extent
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
        area=play.area, terrainAreaM2=cfg['width']*cfg['length'], playableBounds=cfg['playable'],
        terrain=dict(datum=grid['datum'],rawOrigin=grid['rawOrigin'],min=min(grid['values']),
          max=max(grid['values']),maxGradePercent=round(max_grade*100,2),sharedHorizonSamples=shared),
        roads=dict(importedWays=len({r['id'].split(':')[0] for r in roads}),segments=len(roads),
           kinds=dict(Counter(r['kind'] for r in roads)),surfaces=dict(Counter(r['surface'] for r in roads)),
           metres=round(sum(l.length for l in lines),2),farmTrackMetres=round(sum(l.length for l,r in zip(lines,roads) if r['kind']=='track'),2),
           navigation=navigation(roads,start), **graph(roads,lines)),
        buildings=dict(count=len(polys),minRoadClearance=round(min(p.distance(deck) for p in polys),2),
           minSpawnClearance=round(min(p.distance(start) for p in polys),2),
           kinds=dict(Counter(m['kind'] for m in world['buildings']))),
        landuse=dict(count=len(world['landuse']),farmlandM2=round(farmland.area,2),
           kinds=dict(Counter(m['kind'] for m in world['landuse']))),landmarks=len(world['landmarks']),
        siteKinds=dict(Counter(m['kind'] for m in world['landmarks'])),
        vegetation=vegetation_coverage(json.loads((OUT/'vegetation.json').read_text(encoding='utf-8'))))


def main():
    from entries import verify_entries
    from stops import verify_stops
    from commerce import commerce
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--source',action='store_true')
    cli.add_argument('--write-report',action='store_true',help='Update only report.json after a matching source rebuild')
    args=cli.parse_args()
    if args.write_report and not args.source:cli.error('--write-report requires --source')
    world=json.loads((OUT/'world.json').read_text(encoding='utf-8'))
    entries=json.loads((OUT/'entries.json').read_text(encoding='utf-8'))
    verify_entries(world,entries,args.source)
    verify_stops(world,entries['ring'],json.loads((OUT/'stops.json').read_text(encoding='utf-8')),args.source)
    assert commerce(world)==json.loads((OUT/'commerce.json').read_text(encoding='utf-8')),'Business pins differ from reviewed registry'
    horizon=json.loads((OUT/'horizon.json').read_text(encoding='utf-8'))
    assert feature_collection(world)==json.loads((HERE/'sandala.geojson').read_text(encoding='utf-8'))
    if args.source:
        rebuilt,sky,expected=compile_world()
        assert world==rebuilt,'world.json differs from cached inputs'
        assert horizon==sky,'horizon.json differs from cached inputs'
        check_bands(json.loads((OUT/'vegetation.json').read_text(encoding='utf-8')))
        if args.write_report:save(OUT/'report.json',expected)
        assert json.loads((OUT/'report.json').read_text(encoding='utf-8'))==expected,'report.json is stale'
    else:
        report=json.loads((OUT/'report.json').read_text(encoding='utf-8'))
        assert report['version']==world['version'] and report['coverage']==verify(world,horizon)
    print('Geographic layers validated.', 'Matched cached sources.' if args.source else 'No external inputs needed.')
if __name__=='__main__':main()
