"""Exercise unsafe or stale manual changes without mutating the project."""
import json
import unittest
from copy import deepcopy
from unittest.mock import patch
from build import OUT, edits, validate_edits, custom_markers
from validate import graph, LineString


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


if __name__=='__main__':
    unittest.main()
