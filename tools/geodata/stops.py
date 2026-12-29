"""Only named public bus platforms inside Sandala. No route or operator data."""
import json
import re
from xml.etree import ElementTree as ET

from build import CACHE, OUT, cfg, local, play, save
from shapely import LineString, Point, Polygon


def derive_stops(world, ring):
    village=Polygon(ring)
    stops=[]
    for node in ET.parse(CACHE/'overpass.osm').findall('node'):
        tags={t.get('k'):t.get('v') for t in node.findall('tag')}
        if tags.get('highway')!='bus_stop' or tags.get('public_transport')!='platform':continue
        if tags.get('access','yes') not in ('yes','permissive','public'):continue
        x,z=local(node.get('lon'),node.get('lat'))
        if not village.covers(Point(x,z)) or not play.contains(Point(x,z)):continue
        labels={lang:tags.get('name:'+lang,'').strip() for lang in ('ar','he','en')}
        if not all(labels.values()):continue
        stops.append(dict(id='n'+node.get('id'),x=x,z=z,**labels))
    return dict(version=world['version'],relation=cfg['villageRelation'],
                stops=sorted(stops,key=lambda s:s['id']))


def verify_stops(world, ring, data, source=False):
    assert set(data)=={'version','relation','stops'}
    assert data['version']==world['version'] and data['relation']==cfg['villageRelation']
    assert data['stops'] and len({s['id'] for s in data['stops']})==len(data['stops'])
    village=Polygon(ring)
    roads=[LineString(r['points']) for r in world['roads'] if r['surface']=='asphalt']
    for s in data['stops']:
        assert set(s)=={'id','x','z','ar','he','en'} and re.fullmatch('n[0-9]+',s['id'])
        for lang in ('ar','he','en'):
            label=s[lang]
            assert 0<len(label)<=64 and all(c.isalpha() or c in " /-'" for c in label),s['id']
        point=Point(s['x'],s['z'])
        assert village.covers(point) and play.contains(point),s['id']
        assert min(road.distance(point) for road in roads)<=15,s['id']
    if source:assert data==derive_stops(world,ring),'Bus stop layer differs from cached OSM'


if __name__=='__main__':
    from argparse import ArgumentParser
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--write',action='store_true')
    args=cli.parse_args()
    world=json.loads((OUT/'world.json').read_text(encoding='utf-8'))
    ring=json.loads((OUT/'entries.json').read_text(encoding='utf-8'))['ring']
    path=OUT/'stops.json'
    data=derive_stops(world,ring) if args.write else json.loads(path.read_text(encoding='utf-8'))
    verify_stops(world,ring,data,source=not args.write)
    if args.write:save(path,data)
    print('Verified',len(data['stops']),'local public platforms.')
