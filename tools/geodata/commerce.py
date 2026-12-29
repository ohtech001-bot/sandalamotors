"""Verify the reviewed Sandala nursery pin without shipping the raw tile."""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from math import atan, degrees, pi, sinh
from urllib.request import Request, urlopen
import gzip
import json
import struct

from build import ROOT, OUT, local, play, save
from shapely import Point

RELEASE='2026-12-16.0'
LICENSE='CDLA-Permissive-2.0'
DATE='2026-12-07'
TILE_URL=f'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/{RELEASE}/places.pmtiles'
# z/x/y = 14/9799/6625, MVT extent 4096. The range belongs only to this release.
OFFSET,SIZE=16121761943,2572
DIGEST='b04d3806ab39ddc57afeeed55865255a7f82ee1ecc65162751cac8438de6b012'
# GERS ID, tile pixel, existence confidence, source taxonomy and reviewed labels.
PINS={
    '1d63736d-61ea-4450-8730-a0adffd662b1':(
        1843,633,.938214,'nursery_and_gardening_store','nursery',
        'משתלת פרחי העמק','مشتل أزهار المرج','Valley Flowers Nursery')
}


def commerce(world):
    places=[]
    for id,(u,v,confidence,_,kind,he,ar,en) in PINS.items():
        lon=round((9799+u/4096)/16384*360-180,7)
        lat=round(degrees(atan(sinh(pi*(1-2*(6625+v/4096)/16384)))),7)
        x,z=local(lon,lat)
        if not play.contains(Point(x,z)):raise ValueError('Review out-of-bounds place '+id)
        places.append(dict(id=id,x=x,z=z,lat=lat,lon=lon,he=he,ar=ar,en=en,kind=kind,
            confidence=confidence,sourceDate=DATE,provider='Meta'))
    return dict(version=world['version'],release=RELEASE,license=LICENSE,
                credit='Overture Maps Foundation · Meta · CDLA-Permissive-2.0',
                licenseText=(ROOT/'assets/map/CDLA-Permissive-2.0.txt').read_text(encoding='utf-8'),
                places=places)


# Read only the wire types present in the pinned, digest-checked point tile.
def varint(stream):
    value=0
    for shift in range(0,70,7):
        b=stream.read(1)[0]
        value|=(b&127)<<shift
        if b<128:return value
    raise ValueError('Unexpected varint')


def fields(blob):
    stream=BytesIO(blob)
    result={}
    while stream.tell()<len(blob):
        tag=varint(stream)
        wire=tag&7
        if wire==0:value=varint(stream)
        elif wire==2:value=stream.read(varint(stream))
        elif wire==5:value=struct.unpack('<f',stream.read(4))[0]
        elif wire==1:value=struct.unpack('<d',stream.read(8))[0]
        else:raise ValueError('Unexpected field type')
        result.setdefault(tag>>3,[]).append(value)
    return result


def verify_tile():
    req=Request(TILE_URL,headers={'Range':f'bytes={OFFSET}-{OFFSET+SIZE-1}'})
    with urlopen(req,timeout=30) as response:
        if response.status!=206:raise ValueError('Server did not honour the byte range')
        tile=response.read(SIZE+1)
    if sha256(tile).hexdigest()!=DIGEST:raise ValueError('Review the changed source tile')
    layer=fields(fields(gzip.decompress(tile))[3][0])
    assert layer[1]==[b'place'] and layer[5]==[4096]
    keys=[k.decode() for k in layer[3]]
    found=set()
    for blob in layer[2]:
        feature=fields(blob)
        stream=BytesIO(feature[2][0])
        attrs={}
        while stream.tell()<len(feature[2][0]):
            key=keys[varint(stream)]
            idx=varint(stream)
            if key not in ('id','@name','confidence','taxonomy','sources'):continue
            value=next(iter(fields(layer[4][idx]).values()))[0]
            attrs[key]=value.decode() if isinstance(value,bytes) else value
        id=attrs['id']
        if id not in PINS:continue
        u,v,score,category,_,he,_,_=PINS[id]
        assert id not in found and feature[3]==[1]
        coords=BytesIO(feature[4][0])
        assert [varint(coords) for _ in range(3)]==[9,2*u,2*v]
        assert attrs['@name']==he
        assert round(attrs['confidence'],6)==score
        assert json.loads(attrs['taxonomy'])['primary']==category
        sources=json.loads(attrs['sources'])
        assert all(s['license']==LICENSE for s in sources)
        assert any(s['provider']=='meta' and s['version']==DATE for s in sources)
        found.add(id)
    assert found==set(PINS),'Reviewed place no longer present'


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--write',action='store_true')
    cli.add_argument('--source',action='store_true',help='Read and verify one small pinned Overture tile online')
    args=cli.parse_args()
    world=json.loads((OUT/'world.json').read_text(encoding='utf-8'))
    data=commerce(world)
    path=OUT/'commerce.json'
    if args.source:verify_tile()
    if args.write:save(path,data)
    assert data==json.loads(path.read_text(encoding='utf-8'))
    print('Verified',len(PINS),'reviewed public place records.', 'Matched pinned tile.' if args.source else 'Offline.')
