"""Extract a metric grid from the Mapzen Skadi N32E035 terrain tile.

Rebuild with 'python tools/elevation.py' (standard library only). A cached
tools/N32E035.hgt.gz avoids downloading the tile again. Source information:
https://registry.opendata.aws/terrain-tiles/
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
Mapzen Terrain Tiles. SRTM and GMTED2010 data courtesy of the U.S. Geological
Survey. This local game extract is reprojected, resampled and rounded.
"""
from gzip import decompress
from hashlib import sha256
import json
from math import floor
from pathlib import Path
from struct import unpack_from
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N32/N32E035.hgt.gz'
CHECKSUM = '7bfa98fa6839251d96b88171853c78c583da6faffaec891b193b4aa65806685d'
GRID = dict(x0=-960, z0=-1440, step=30, width=61, depth=73)


def elevation(tile, x, z):
    # HGT is point registered. Row 0, column 0 is 33 N, 35 E.
    lon = 35.3237725 + x / 93945
    lat = 32.5231227 - z / 110895
    u, v = (lon - 35) * 3600, (33 - lat) * 3600
    a, b = floor(u), floor(v)
    if not (0 <= a < 3600 and 0 <= b < 3600):
        raise ValueError('Sample outside N32E035')

    def along(row):
        left, right = unpack_from('>hh', tile, 2 * (row * 3601 + a))
        if min(left, right) == -32768:
            raise ValueError('Missing height within crop')
        return left + (u - a) * (right - left)

    north, south = along(b), along(b + 1)
    return round(north + (v - b) * (south - north), 2)


def main():
    archive = ROOT / 'tools/N32E035.hgt.gz'
    if archive.exists():
        data = archive.read_bytes()
    else:
        with urlopen(URL, timeout=60) as response:
            data = response.read()
    tile = decompress(data)
    if len(tile) != 2 * 3601**2 or sha256(tile).hexdigest() != CHECKSUM:
        raise ValueError('Source tile changed. Check its format and attribution.')
    if not archive.exists():
        archive.write_bytes(data)
    values = [
        elevation(tile, GRID['x0'] + col * GRID['step'], GRID['z0'] + row * GRID['step'])
        for row in range(GRID['depth']) for col in range(GRID['width'])
    ]
    target = ROOT / 'assets/map/elevation.json'
    target.write_text(json.dumps(dict(GRID, values=values), separators=(',', ':')), encoding='ascii')
    print(len(values), 'grid samples in metres, range', min(values), max(values))
    print('Origin elevation', elevation(tile, 0, 0))


if __name__ == '__main__':
    main()
