"""Build a topographic Blender blockout and export road decks for Three.js."""
import bpy,bmesh,json,sys
from math import sin,cos,pi,ceil
from pathlib import Path

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from ground import sample
from mosque_blender import add_mosque
def read(path):return json.loads((root/path).read_text())
ground=read('assets/map/ground.json')
def level(x,z):return sample(ground,x,z)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['source']='© OpenStreetMap contributors · Microsoft Global ML Building Footprints'
scene['terrain_source']='Mapzen Terrain Tiles. SRTM and GMTED2010 data courtesy of the U.S. Geological Survey.'
scene['terrain_url']='https://registry.opendata.aws/terrain-tiles/'
scene['mods']='Reprojected to local metres, smoothed with a 45 m Gaussian. Level areas for the circuit and the northern trail connection.'
scene['origin_wgs84']='32.5231227, 35.3237725'
scene['notes']='One unit = one metre. Roof heights and venues are illustrative. North = +Y.'
def new_object(name,color):
    obj=bpy.data.objects.new(name,bpy.data.meshes.new(name))
    scene.collection.objects.link(obj)
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*color,1)
    obj.data.materials.append(mat)
    return obj

def landscape():
    # Five-metre rendering subdivisions align with each 30 m source node.
    # Bilinear interpolation is also used on the exported road decks.
    obj=new_object('Sandala | terrain',(0.40,0.49,0.24))
    stride=5
    width=((ground['width']-1)*ground['step'])//stride+1
    depth=((ground['depth']-1)*ground['step'])//stride+1
    vertices=[]
    quads=[]
    for j in range(depth):
        z=ground['z0']+stride*j
        for i in range(width):
            x=ground['x0']+stride*i
            vertices.append((x,-z,level(x,z)))
            if i and j:
                k=i+j*width
                quads.append((k-width-1,k-1,k,k-width))
    obj.data.from_pydata(vertices,[],quads,shade_flat=False)
    obj.data.update()
    obj['attribution']=scene['terrain_source']

def construct(polygons,name,color,slab,buildings=False):
    bm=bmesh.new()
    index={}
    for poly in polygons:
        # Sink each foundation below its lowest corner and measure storeys
        # from the highest one. This keeps even the steepest roof exposed.
        if buildings:
            ys=[level(x,z) for x,z in poly]
            floor=[bm.verts.new((x,-z,min(ys)-.18)) for x,z in poly]
            roof=[bm.verts.new((x,-z,max(ys)+slab)) for x,z in poly]
            bm.faces.new(floor)
            bm.faces.new(roof[::-1])
            for j in range(len(poly)):
                bm.faces.new([floor[j-1],floor[j],roof[j],roof[j-1]])
            continue
        loop=[]
        for x,z in poly:
            key=(x,z)
            if key not in index:index[key]=bm.verts.new((x,-z,level(x,z)))
            loop.append(index[key])
        try:f=bm.faces.new(loop)
        except ValueError:continue
        f.normal_update()
        if f.normal.z<0:f.normal_flip()
    if slab and not buildings:
        result=bmesh.ops.extrude_face_region(bm,geom=list(bm.faces))
        moved=[v for v in result['geom'] if isinstance(v,bmesh.types.BMVert)]
        bmesh.ops.translate(bm,verts=moved,vec=(0,0,slab))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    obj=new_object(name,color)
    bm.to_mesh(obj.data)
    bm.free()
    return obj
landscape()
parts=read('tools/triangles.json')
roads={}
for name,h,col in [('asphalt',.09,(.14,.16,.17)),('dirt',.075,(.51,.33,.18)),('pavers',.19,(.58,.52,.46))]:
    obj=construct(parts[name],name,col,h)
    m=obj.data
    m.calc_loop_triangles()
    verts=[[round(v.co.x,4),round(v.co.z,4),round(-v.co.y,4)] for v in m.vertices]
    faces=[list(t.vertices) for t in m.loop_triangles if t.normal.z>=-.001]
    roads[name]=[verts,faces]
    print(name,len(faces))
(root/'assets/map/roads.json').write_text(json.dumps(roads,separators=(',',':')))
plots=read('assets/map/plots.json')
covered={p['index'] for p in plots}
homes=[p for i,p in enumerate(read('assets/map/homes.json')) if i not in covered]
for layer,h in enumerate([3.4,6.6,9.4]):
    construct(homes[layer::3],'Houses %.1fm'%h,(.8,.71,.58),h,True)

def greenhouse_rows():
    obj=new_object('Covered crops | estimated',(.67,.78,.8))
    obj['source']='Interpretation of rectangular agricultural footprints. Not a land use survey.'
    vertices,faces=[],[]
    for p in plots:
        a,b=cos(p['angle']),sin(p['angle'])
        n=max(1,round(p['width']/7.4))
        pitch=p['width']/n
        length=p['length']*.98
        steps=ceil(length/5)
        for row in range(n):
            for j in range(steps+1):
                u=length*(j/steps-.5)
                start=len(vertices)
                for k in range(-1,10):
                    t=min(8,max(0,k))*pi/8
                    v=pitch*(row-(n-1)/2-.48*cos(t))
                    x=p['x']+u*a-v*b
                    z=p['z']+u*b+v*a
                    h=-.15 if k in (-1,9) else .72+2.31*sin(t)
                    vertices.append((x,-z,level(x,z)+h))
                    i=len(vertices)-1
                    if j and k>=0:faces.append((i-12,i-11,i,i-1))
                if j==0:faces.append(tuple(range(start,start+11)))
                if j==steps:faces.append(tuple(reversed(range(start,start+11))))
    obj.data.from_pydata(vertices,[],faces)
    obj.data.update()
greenhouse_rows()
for key,(x,z) in read('assets/map/sites.json').items():
    if key=='mosque':
        add_mosque(x,z,max(level(x+a,z+b) for a in (-10,10) for b in (-10,10)))
        continue
    construct([[[x-10,z-10],[x+10,z-10],[x+10,z+10],[x-10,z+10]]],key,(.12,.31,.6),7,True)
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_distance=660
        a.spaces.active.clip_end=8000
        a.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Sandala.blend'),compress=True)
