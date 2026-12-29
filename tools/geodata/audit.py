"""Compare compiled geometry against local source data. No network or file writes."""
from collections import defaultdict
import gzip
from itertools import pairwise
from math import cos, dist, radians, sin, sqrt
from xml.etree import ElementTree

from build import CACHE, ROOT, cfg, ecc2, edits, lat, lon, mLat, mLon, num, parts, play, wgs
from acquire import SOURCES, bbox
import numpy as np
from shapely import LineString, Point, Polygon, union_all


def earth_xyz(longitude, latitude):
    """Independent WGS84 chord lengths on the reference ellipsoid at zero altitude."""
    angle = radians(longitude)
    phi = radians(latitude)
    radius = 6378137 / sqrt(1 - ecc2 * sin(phi)**2)
    return (radius * cos(phi) * cos(angle), radius * cos(phi) * sin(angle),
            radius * (1 - ecc2) * sin(phi))


def scale_check(world):
    test_segments = []
    for road in world['roads']:
        test_segments.extend(pairwise(road['points']))
    errors = []
    for a, b in test_segments:
        if dist(a, b) < 1:
            continue
        chord = dist(earth_xyz(*wgs(*a)), earth_xyz(*wgs(*b)))
        errors.append(abs(dist(a, b) / chord - 1))
    if max(errors) > .003:
        raise ValueError('Local road scale differs by more than 0.3% from WGS84')
    return dict(axes={'east': '+x', 'south': '+z'}, unitsPerMetre=1,
                horizontalReference='WGS84 zero-height chords between exported vertices >= 1 m apart',
                checkedEdges=len(errors), maxRelativeDifferencePercent=round(100 * max(errors), 5))


def terrain_check(grid):
    """Measure the effect of smoothing by sampling the raw tile at the core nodes."""
    tile = gzip.decompress((ROOT / 'tools/N32E035.hgt.gz').read_bytes())
    heights = np.frombuffer(tile, dtype='>i2').reshape(3601, 3601)
    u = (lon - 35 + (grid['x0'] + np.arange(grid['width']) * grid['step']) / mLon) * 3600
    v = (33 - lat + (grid['z0'] + np.arange(grid['depth']) * grid['step']) / mLat) * 3600
    left, top = u.astype(int), v.astype(int)
    dx, dz = u - left, (v - top)[:, None]
    rows = []
    for y in (top, top + 1):
        row = heights[y[:, None], left] * (1 - dx) + heights[y[:, None], left + 1] * dx
        rows.append(row)
    raw = rows[0] * (1 - dz) + rows[1] * dz
    assert abs(raw[grid['depth']//2, grid['width']//2] - grid['rawOrigin']) <= .0051
    delta = np.array(grid['values']).reshape(raw.shape) + grid['datum'] - raw
    return dict(tile='Skadi N32E035', acquisitionDate=None, stepArcseconds=1,
                sourceSpacingM=[round(mLon / 3600, 2), round(mLat / 3600, 2)],
                outputSpacingM=grid['step'], horizonSpacingM=cfg['horizonStep'],
                smoothingSigmaM=cfg['smoothMetres'], editedAreas=len(edits['terrain']),
                differenceFromRawBilinearM=dict(samples=raw.size, meanAbsolute=round(float(abs(delta).mean()), 3),
                    rms=round(float(np.sqrt(np.mean(delta**2))), 3), maxAbsolute=round(float(abs(delta).max()), 3)))


def road_check(roads, ways, nodes):
    """Check both missing and displaced roads. A coincident coordinate alone cannot establish a junction."""
    imports = defaultdict(list)
    for r in roads:
        imports[r['id'].split(':')[0]].append(r)
    available = set()
    for key, (refs, tags) in ways.items():
        if 'highway' in tags and len(refs) > 1:
            line = LineString([nodes[ref] for ref in refs])
            if line.intersection(play).length >= .5:
                available.add(key)
    widths = surfaces = overrides = 0
    shared = defaultdict(set)
    errors = []
    source_length = 0
    for key, lines in imports.items():
        refs, tags = ways[key]
        widths += int(1 <= num(tags.get('width')) <= 21)
        surfaces += int(bool(tags.get('surface')))
        for line in lines:
            for p in line['points']:
                shared[tuple(p)].add(key)
        if 'points' in edits['roads'].get(key, {}):
            overrides += 1
            continue
        reference = LineString([nodes[ref] for ref in refs]).intersection(play)
        source_length += reference.length
        output = union_all([LineString(item['points']) for item in lines])
        # Exclude tiny fragments rejected during clipping, including point tangencies.
        retained = union_all([l for l in parts(reference, 'LineString') if l.length >= .5])
        deviation = output.hausdorff_distance(retained)
        # Centimetre rounding occurs before clipping. Shallow crossings can
        # amplify that rounding at the boundary, so flag larger changes for review.
        tolerance = .02 if output.intersects(play.boundary) else .01
        if not deviation <= tolerance or not retained.buffer(tolerance).covers(output):
            raise ValueError('Clipped road disagrees with source ' + key)
        errors.append(deviation)
    checked = manual = 0
    for point, ids in shared.items():
        if len(ids) < 2:
            continue
        if any('points' in edits['roads'].get(key, {}) for key in ids):
            manual += 1
            continue
        refs = set.intersection(*(set(ways[key][0]) for key in ids))
        if not any(tuple(round(v, 2) for v in nodes[ref]) == point for ref in refs):
            raise ValueError(f'Junction absent from source nodes at {point}')
        checked += 1
    return dict(sourceHighwayWaysInPlay=len(available), omittedSourceWays=len(available - imports.keys()),
                waysWithTaggedWidth=widths, waysWithoutTaggedWidth=len(imports) - widths,
                waysWithTaggedSurface=surfaces, waysWithoutTaggedSurface=len(imports) - surfaces,
                editedWays=len(edits['roads']), manuallyReshapedWays=overrides,
                comparedWays=len(errors), comparedSourceLengthM=round(source_length, 2),
                maxClippedHausdorffM=round(max(errors), 4) if errors else None,
                sharedSourceNodes=checked, manualJunctions=manual)


def building_check(buildings, originals):
    results = {}
    for prefix, source in [('w', 'osm'), ('m', 'microsoft')]:
        matched = [b for b in buildings if b['id'].startswith(prefix)]
        candidates = sum(key.startswith(prefix) for key in originals)
        source_area = imported_area = 0
        for item in matched:
            original = originals[item['id']]
            imported = Polygon(item['points'])
            if not original.buffer(.012).covers(imported):
                raise ValueError('Footprint outside source roof ' + item['id'])
            source_area += original.area
            imported_area += original.intersection(imported).area
        results[source] = dict(candidates=candidates, accepted=len(matched), discarded=candidates - len(matched),
            matchedSourceAreaM2=round(source_area, 2), retainedOverlapM2=round(imported_area, 2),
            retainedPercent=round(100 * imported_area / source_area, 2) if source_area else None)
    return results


def compare_sources(world, originals):
    raw = ElementTree.parse(CACHE / 'overpass.osm')
    nodes = {n.get('id'): ((float(n.get('lon')) - lon) * mLon,
                           (lat - float(n.get('lat'))) * mLat) for n in raw.findall('node')}
    ways = {'w' + w.get('id'): ([r.get('ref') for r in w.findall('nd')],
                              {t.get('k'): t.get('v') for t in w.findall('tag')}) for w in raw.findall('way')}

    def polygon(key):
        return Polygon([nodes[r] for r in ways[key][0]]).buffer(0)

    relation = raw.find(f"relation[@id='{cfg['villageRelation']}']")
    outer = next(m for m in relation.findall('member') if m.get('type') == 'way' and m.get('role') in ('', 'outer'))
    village = polygon('w' + outer.get('ref'))
    if not play.covers(village):
        raise ValueError('Playable region clips raw village boundary')

    areas = defaultdict(list)
    for item in world['landuse']:
        areas[item['id'].split(':')[0]].append(Polygon(item['points'], item['holes']))
    boundary_differences = []
    for key, pieces in areas.items():
        source = polygon(key).intersection(play)
        exported = union_all(pieces)
        if not source.buffer(.02).covers(exported):
            raise ValueError('Land use displaced from source ' + key)
        boundary_differences.append(source.symmetric_difference(exported).area)
    mapped = [m for m in world['landmarks'] if m['id'].startswith('w')]
    for item in mapped:
        site = polygon(item['id'])
        if not site.contains(Point(item['x'], item['z'])) or not site.buffer(.012).covers(Polygon(item['points'])):
            raise ValueError('Public site outside source ' + item['id'])
    return dict(
        scope='Consistency with local source files. Independent field accuracy unknown.',
        osmQuerySouthWestNorthEast=list(map(float, bbox())), microsoftTileDate='2026-02-03',
        sha256={name: digest for name, (_, digest) in SOURCES.items()},
        village=dict(osmRelation=cfg['villageRelation'], coveredM2=round(village.area, 2),
            fullyCovered=True, roadMetres=round(sum(LineString(r['points']).intersection(village).length for r in world['roads']), 2),
            buildingCentroids=sum(village.covers(Polygon(b['points']).centroid) for b in world['buildings'])),
        scale=scale_check(world), terrain=terrain_check(world['grid']),
        roads=road_check(world['roads'], ways, nodes), footprints=building_check(world['buildings'], originals),
        landUse=dict(ways=len(areas), summedSymmetricDifferenceM2=round(sum(boundary_differences), 2)),
        sites=dict(mappedPolygons=len(mapped), manuallyAdded=len(world['landmarks']) - len(mapped),
                   verifiedEntrances=None),
        unverified=['actual street widths and untagged surfaces', 'building heights and facades',
                    'individual trees and crops', 'public entrances', 'ground-level elevation accuracy'])
