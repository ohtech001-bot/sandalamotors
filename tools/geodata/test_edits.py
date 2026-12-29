"""Exercise unsafe or stale manual changes without mutating the project."""
import json
import unittest
from copy import deepcopy
from unittest.mock import patch
from build import OUT, edits, validate_edits, custom_markers
from validate import graph, LineString, Point, navigation, sample, vegetation_coverage
from audit import road_check
from stops import verify_stops
from commerce import commerce


class GeographyEdits(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.world=json.loads((OUT/'world.json').read_text(encoding='utf-8'))

    def test_local_model_and_lod(self):
        change=deepcopy(self.world)
        m=change['landmarks'][0]
        m.update(model='assets/landmarks/site.glb',lod=[100,450])
        validate_edits(change)
        for bad in ('https://example.invalid/map.glb','assets/landmarks/../other.glb','assets/landmarks/bad.txt'):
            m.update(model=bad)
            with self.assertRaises(ValueError):validate_edits(change)
        m.update(model='',lod=[300,20])
        with self.assertRaises(ValueError):validate_edits(change)

    def test_invalid_building(self):
        change=deepcopy(self.world)
        change['buildings'][0]['height']=-2
        with self.assertRaises(ValueError):validate_edits(change)

    def test_unresolved_edit(self):
        with patch.dict(edits['buildings'],{'stale-key':{'height':6.0}}):
            with self.assertRaises(ValueError):validate_edits(self.world)

    def test_public_platforms_stay_in_village(self):
        ring=json.loads((OUT/'entries.json').read_text(encoding='utf-8'))['ring']
        data=json.loads((OUT/'stops.json').read_text(encoding='utf-8'))
        verify_stops(self.world,ring,data)
        for change in [{'x':-1100},{'extra':'omit'},{'ar':'123'},{'en':''}]:
            edited=deepcopy(data)
            edited['stops'][0].update(change)
            with self.assertRaises(AssertionError):verify_stops(self.world,ring,edited)
        data['stops'].append(data['stops'][0])
        with self.assertRaises(AssertionError):verify_stops(self.world,ring,data)

    def test_commerce_transforms_and_allowed_fields(self):
        pins=commerce(self.world)
        origin=self.world['origin']
        self.assertEqual(pins['license'],'CDLA-Permissive-2.0')
        self.assertIn('2. Conditions for Sharing Data',pins['licenseText'])
        self.assertEqual([s['kind'] for s in pins['places']],['nursery'])
        for s in pins['places']:
            self.assertEqual(set(s),{'id','x','z','lat','lon','he','ar','en','kind','confidence','sourceDate','provider'})
            self.assertAlmostEqual(s['lat'],origin['lat']-s['z']/origin['mLat'],6)
            self.assertAlmostEqual(s['lon'],origin['lon']+s['x']/origin['mLon'],6)

    def test_blocked_plant(self):
        x,z=self.world['spawn'][:2]
        with self.assertRaises(ValueError):
            validate_edits(dict(self.world,vegetation=[dict(kind='olive',x=x,z=z)]))

    def test_marker_requires_public_reference(self):
        with patch.dict(edits['landmarks'],{'custom-site':{'kind':'park'}}):
            with self.assertRaises(ValueError):list(custom_markers())

    def test_unconnected_crossing(self):
        lines=[LineString([(0,2),(2,0)]),LineString([(0,0),(2,2)])]
        ways=[{'id':str(i),'points':list(line.coords)} for i,line in enumerate(lines)]
        with self.assertRaises(ValueError):graph(ways,lines)

    def test_second_crossing_still_needs_a_junction(self):
        # The endpoints touch. Their second crossing is missing a shared vertex.
        lines=[LineString([(0,0),(2,2)]),LineString([(0,0),(0,2),(2,0)])]
        ways=[dict(id=str(i),points=list(line.coords)) for i,line in enumerate(lines)]
        with self.assertRaisesRegex(ValueError,'Unresolved crossing'):
            graph(ways,lines)

    def test_coincident_coordinates_require_same_source_node(self):
        roads=[dict(id='w1',points=[(0,0),(4,0)]),dict(id='w2',points=[(4,0),(4,3)])]
        nodes={'a':(0,0),'b':(4,0),'c':(4.001,0),'d':(4,3)}
        ways={'w1':(['a','b'],{'highway':'residential'}),'w2':(['c','d'],{'highway':'service'})}
        with self.assertRaisesRegex(ValueError,'Junction absent'):
            road_check(roads,ways,nodes)
        ways['w2'][0][0]='b'
        self.assertEqual(road_check(roads,ways,nodes)['sharedSourceNodes'],1)
        roads[1]['points'][1]=(4,2.8)
        with self.assertRaisesRegex(ValueError,'Clipped road'):
            road_check(roads,ways,nodes)

    def test_directed_routes_ignore_footpaths(self):
        roads=[dict(surface='asphalt',points=[(0,0),(5,0)],oneway=True),
               dict(surface='dirt',points=[(5,0),(5,5)]),
               dict(surface='path',points=[(5,5),(0,0)]),
               dict(surface='gravel',points=[(9,0),(9,1)])]
        metrics=navigation(roads,Point(2,0))
        self.assertEqual(metrics['vertices'],5)
        self.assertEqual(metrics['metres'],11)
        self.assertEqual(metrics['spawnComponentMetres'],10)
        self.assertEqual(metrics['verticesConnectedToSpawn'],3)
        self.assertEqual(metrics['reachableFromSpawn'],2)
        self.assertEqual(metrics['canReturnToSpawn'],1)
        self.assertEqual(metrics['roundTripVertices'],0)
        roads[2]['surface']='asphalt'
        self.assertEqual(navigation(roads,Point(2,0))['roundTripVertices'],3)

    def test_out_of_bounds_elevation(self):
        grid=dict(x0=0,z0=0,width=2,depth=2,step=1,values=[0,1,2,3])
        self.assertEqual(sample(grid,1,1),3)
        self.assertEqual(sample(grid,.5,.5),1.5)
        with self.assertRaises(ValueError):sample(grid,-.01,0)

    def test_invalid_vegetation_samples(self):
        grid=json.loads((OUT/'vegetation.json').read_text(encoding='utf-8'))
        original=grid['brightness'][0]
        grid['brightness'][0]=None if grid['late'][0] is not None else 40
        with self.assertRaises(AssertionError):vegetation_coverage(grid)
        grid['brightness'][0]=original
        grid['spring'][0]=101
        with self.assertRaises(AssertionError):vegetation_coverage(grid)


if __name__=='__main__':
    unittest.main()
