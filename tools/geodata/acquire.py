"""Cache licensed geographic sources once per reviewed Sandala extent.

Use --refresh-osm intentionally to fetch a newer snapshot. No API calls at game time.
"""
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from pathlib import Path
from hashlib import sha256
from argparse import ArgumentParser
from math import floor, ceil
from time import time
from xml.etree import ElementTree as ET
import json
from build import CACHE, ROOT, cfg, wgs, bounds

OVERPASS='https://overpass-api.de/api/interpreter'
SKADI='https://s3.amazonaws.com/elevation-tiles-prod/skadi/N32/N32E035.hgt.gz'
MS=('https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/'
    'global-buildings.geojsonl/RegionName=Israel/quadkey=122112232/'
    'part-00088-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz')
SOURCES={
    'N32E035.hgt.gz':(SKADI,'e03ca2a801ff7aa8058da999fe8a52aa935fec33c7754e363e7c4a3b19927d7c'),
    'footprints.gz':(MS,'bf62440a07662752ab52821d91fa0d99a6c8f4d8cdad85f8ac87fad1b45a4dab')
}
def bbox():
    x0,z0,x1,z1=bounds
    west,south=wgs(x0,z1)
    east,north=wgs(x1,z0)
    return [f'{op(c*1e4)/1e4:.4f}' for c,op in [(south,floor),(west,floor),(north,ceil),(east,ceil)]]
def query():
    labels='highway building landuse amenity natural leisure place parking public_transport religion barrier access waterway'
    body=''.join('nwr['+tag+'];' for tag in labels.split())
    return '[out:xml][timeout:45][bbox:'+','.join(bbox())+'];('+body+');(._;>;);out meta qt;'
def download(url):
    req=Request(url,headers={'User-Agent':'Sandala-Moto-Open-World/1.0 (one-off offline map compilation)'})
    with urlopen(req,timeout=90) as response:
        if response.status!=200:raise RuntimeError('Unexpected upstream status')
        data=response.read(40_000_001)
        if len(data)>40_000_000:raise ValueError('Download too large. Review source extent.')
        return data
def stage(path,data):
    pending=path.with_suffix('.part')
    pending.write_bytes(data)
    pending.replace(path)
def acquire(offline=False,refresh=False):
    if cfg['width']>6000 or cfg['length']>6000:raise ValueError('Review first. Limit each extract to the local area.')
    CACHE.mkdir(exist_ok=True,parents=True)
    for file,(url,digest) in SOURCES.items():
        path=ROOT/'tools'/file
        if offline or path.exists():data=path.read_bytes()
        else:data=download(url)
        if sha256(data).hexdigest()!=digest:raise ValueError('Unexpected source '+file)
        if not path.exists():stage(path,data)
    path=CACHE/'overpass.osm'
    meta=CACHE/'request.json'
    if offline or (not refresh and path.exists()):
        data=path.read_bytes()
        if meta.exists() and json.loads(meta.read_text())['bbox']!=bbox():
            raise ValueError('Extent changed. Refresh the geographic cache after reviewing boundaries.')
        if not meta.exists() and sha256(data).hexdigest()!='045b6c3615c04a2e53e88930ec2ccb0b379a7c0f0bb62bba356f1fe69bafbbf3':
            raise ValueError('Unknown previous region. Verify the cache or explicitly refresh OSM.')
    else:
        if path.exists() and time()-path.stat().st_mtime<60:
            raise RuntimeError('Wait one minute between OSM updates.')
        data=download(OVERPASS+'?'+urlencode({'data':query()}))
    root=ET.fromstring(data)
    if root.tag!='osm' or root.find('remark') is not None or root.find('meta') is None:
        raise ValueError('Rejected incomplete Overpass response')
    if not root.findall('way') or root.find("relation[@id='%s']"%cfg['villageRelation']) is None:
        raise ValueError('Village coverage missing')
    digest=sha256(data).hexdigest()
    info={'query':query(),'bbox':bbox(),'sha256':digest,'base':root.find('meta').get('osm_base')}
    if meta.exists() and not refresh and json.loads(meta.read_text())!=info:
        raise ValueError('Overpass request or data changed. Review the local cache before refreshing.')
    if not path.exists() or refresh:stage(path,data)
    if not offline and (not meta.exists() or refresh):stage(meta,json.dumps(info).encode())
    print('Cached',info['base'],info['bbox'],digest)
if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument('--offline',action='store_true')
    mode.add_argument('--refresh-osm',action='store_true')
    args=cli.parse_args()
    acquire(args.offline,args.refresh_osm)
