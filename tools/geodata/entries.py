"""Intersect reviewed village edge with the final motorable road layer."""
from build import CACHE, OUT, cfg, local, json, save, ET, Polygon, LineString, Point, parts
from math import atan2, pi, floor

def relation_ring():
    root=ET.parse(CACHE/'overpass.osm')
    relation=root.find("relation[@id='%s']"%cfg['villageRelation'])
    outer=[m for m in relation.findall('member') if m.get('type')=='way' and m.get('role') in ('','outer')]
    if len(outer)!=1 or relation.find("member[@role='inner']") is not None:
        raise ValueError('Review the new village multipolygon.')
    way=root.find("way[@id='%s']"%outer[0].get('ref'))
    points={n.get('id'):local(n.get('lon'),n.get('lat')) for n in root.findall('node')}
    ring=[list(points[n.get('ref')]) for n in way.findall('nd')]
    assert ring[0]==ring[-1] and Polygon(ring).is_valid
    return ring

def derive(world, ring):
    poly=Polygon(ring)
    crossings=[]
    for r in world['roads']:
        if r.get('drive') is False or r['surface']=='path':continue
        road=LineString(r['points'])
        hits=road.intersection(poly.boundary)
        if not hits.is_empty and hits.length>.01:
            raise ValueError('Review road coincident with the boundary '+r['id'])
        for i,pt in enumerate(sorted(parts(hits,'Point'),key=road.project)):
            d=road.project(pt)
            offset=min(.5,d,road.length-d)
            if offset<.01:raise ValueError('Review boundary vertex on '+r['id'])
            before,after=[poly.contains(road.interpolate(d+v)) for v in [-offset,offset]]
            if before==after or r.get('oneway') and before:continue
            # Compass sector relative to the configured origin. These are not official names.
            sector=floor(atan2(pt.x,-pt.y)*4/pi+.5)%8
            crossings.append(dict(id='edge-'+r['id']+'-'+str(i),road=r['id'],sector=sector,
                x=round(pt.x,2),z=round(pt.y,2),inward=1 if after else -1))
    return dict(version=world['version'],relation=cfg['villageRelation'],ring=ring,crossings=crossings)

def verify_entries(world, data, source=False):
    assert data==derive(world, data['ring'])
    if source:assert data['ring']==relation_ring()
    edge=Polygon(data['ring'])
    assert edge.is_valid and edge.contains(Point(0,0))
    for mark in data['crossings']:
        pt=Point(mark['x'],mark['z'])
        assert pt.distance(edge.boundary)<.01

if __name__=='__main__':
    import sys
    world=json.loads((OUT/'world.json').read_text(encoding='utf-8'))
    path=OUT/'entries.json'
    if '--write' in sys.argv:save(path,derive(world,relation_ring()))
    data=json.loads(path.read_text(encoding='utf-8'))
    verify_entries(world,data,'--source' in sys.argv)
    print('Verified village boundary and',len(data['crossings']),'inbound crossings.')
