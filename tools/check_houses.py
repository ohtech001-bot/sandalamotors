"""Read back Sandala-Houses.blend in Blender, after running the exporter."""
import bpy, json
from pathlib import Path
from math import cos,sin
ROOT=Path(__file__).resolve().parents[1]
scene=bpy.context.scene
layout=json.loads((ROOT/'assets/masonry/layout.json').read_text())
survey=json.loads((ROOT/'.local-tools/house-survey.json').read_text())
assert scene.camera and '01 DEM' in bpy.data.collections and '02 Road corridors' in bpy.data.collections
assert {h['id'] for h in survey}==set(layout['houses'])
assert sum(1 for image in bpy.data.images if image.packed_file)>=6
count=0
for h in survey:
    key=h['id']
    assert bpy.data.objects[key]['footprint']==key
    for n,s in enumerate(h['sides']):
        row=layout['houses'][key][n]
        assert len(row)==s['bays']*h['floors']
        for k,code in enumerate(row):
            if code in '~.':continue
            i,j=divmod(k,s['bays'])
            name='%s.%02d.%d.%d'%(key,n,i,j)
            obj=bpy.data.objects[name]
            assert obj.data.name==layout['names'][ord(code)-65],name
            assert abs(sin(obj.rotation_euler.z)-s['dz'])<.001
            assert abs(cos(obj.rotation_euler.z)+s['dx'])<.001
            span=2 if row[k+1:k+2]=='~' else 1
            u=(j+.5*span)*s['size']
            assert abs(obj.location.x-s['x']-s['dx']*u)<.001
            assert abs(obj.location.y+s['z']+s['dz']*u)<.001
            assert abs(obj.location.z-h['base']-h['step']*i)<.001
            count+=1
print('Verified Blender file:',len(survey),'buildings,',count,'linked bays, terrain, roads and packed textures.')
