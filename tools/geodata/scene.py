"""Generate a metric developer scene from the published exploration dataset."""
import bpy
import json
import sys
import math
from hashlib import sha256
from pathlib import Path
from mathutils import Vector, Quaternion

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from ground import sample

assert bpy.app.background, "Run with Blender --background --factory-startup"
data=json.loads((ROOT/'assets/geodata/world.json').read_text(encoding='utf-8'))
access=json.loads((ROOT/'assets/geodata/entries.json').read_text(encoding='utf-8'))
assert access['version']==data['version']
grid=data['grid']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['attribution']='© OpenStreetMap contributors (ODbL 1.0) • Microsoft Building Footprints (CDLA Permissive 2.0) • Mapzen Terrain Tiles, SRTM and GMTED2010 courtesy USGS'
scene['origin_wgs84']=str(data['origin']['lat'])+', '+str(data['origin']['lon'])
scene['reference']='Developer blockout. One metre per unit. North +Y. Estimated building heights. See assets/geodata/SOURCES.md.'
scene['dataset']=data['version']
scene['corrections']='tools/geodata/edits.json'
scene['world_sha256']=sha256((ROOT/'assets/geodata/world.json').read_bytes()).hexdigest()
scene['edits_sha256']=sha256((ROOT/scene['corrections']).read_bytes()).hexdigest()
def collection(name):
    result=bpy.data.collections.new(name)
    scene.collection.children.link(result)
    return result

def material(name,color):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    return m

def build(layer,name,v,faces,m,edges=()):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v,list(edges),faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    obj.data.materials.append(m)
    layer.objects.link(obj)
    return obj

def coord(x,z,h=0):
    return (x,-z,sample(grid,x,z)+h)

terrain,roads,homes,land,sites=[collection(s) for s in ('01 DEM','02 Road corridors','03 Building outlines','04 Land use boundaries','05 Public sites')]
approaches=collection('06 Village approaches')
mats={k:material(k,c) for k,c in {
    'earth':(.31,.39,.17),'asphalt':(.115,.13,.14),'gravel':(.55,.48,.36),
    'dirt':(.47,.29,.14),'path':(.64,.58,.42),'farm':(.07,.15,.04),'house':(.83,.74,.56),
    'greenhouse':(.79,.93,.92),'school':(.81,.45,.18),'site':(.03,.33,.42),'line':(.89,.55,.13)}.items()}
w,d,step=grid['width'],grid['depth'],grid['step']
v=[(grid['x0']+i%w*step,-grid['z0']-i//w*step,y) for i,y in enumerate(grid['values'])]
faces=[(i-w-1,i-1,i,i-w) for i in range(w+1,w*d) if i%w]
base=build(terrain,'Smoothed DEM',v,faces,mats['earth'])
base.data.polygons.foreach_set('use_smooth',[True]*len(faces))

def boundary(layer,name,ring,m):
    v=[]
    for (x,z),(u,b) in zip(ring,ring[1:]+ring[:1]):
        n=max(1,math.ceil(math.hypot(u-x,b-z)/9))
        v.extend(coord(x+(u-x)*j/n,z+(b-z)*j/n,.2) for j in range(n))
    o=build(layer,name,v,[],m,[(i,(i+1)%len(v)) for i in range(len(v))])
    o.show_in_front=True
    return o

for feature in data['landuse']:
    for i,ring in enumerate([feature['points'],*feature.get('holes',[])]):
        obj=boundary(land,feature['kind']+' - '+feature['id']+' - '+str(i),ring,mats['farm'])
        obj['id']=feature['id']
l,t,r,b=data['playable']
boundary(land,'Riding boundary',[[l,t],[r,t],[r,b],[l,b]],mats['line'])
for i,ring in enumerate(data.get('exclusions',[])):
    boundary(land,'Excluded '+str(i),ring,mats['line'])
edge=boundary(approaches,'Village outline',access['ring'][:-1],mats['site'])
edge['relation']=access['relation']
for p in access['crossings']:
    x,z=p['x'],p['z']
    ring=[[x+3*math.cos(i*math.pi/12),z+3*math.sin(i*math.pi/12)] for i in range(24)]
    marker=boundary(approaches,p['id'],ring,mats['line'])
    marker['source_road']=p['road']
    marker['reference']='Derived intersection, not a surveyed sign.'
x,z,yaw=data['spawn']
start=bpy.data.objects.new('Ride start',None)
start.empty_display_type='ARROWS'
start.empty_display_size=7
start.location=coord(x,z,.25)
start.rotation_euler.z=yaw
start['overlay']='spawn'
approaches.objects.link(start)

for road in data['roads']:
    pts=road['points']
    strip=[]
    for (x,z),(u,b) in zip(pts,pts[1:]):
        n=max(1,math.ceil(math.hypot(u-x,b-z)/4))
        strip.extend((x+(u-x)*j/n,z+(b-z)*j/n) for j in range(n))
    strip.append(pts[-1])
    v=[]
    for j,(x,z) in enumerate(strip):
        prev=strip[max(0,j-1)]
        following=strip[min(len(strip)-1,j+1)]
        a=math.atan2(following[1]-prev[1],following[0]-prev[0])
        for s in (-.5,.5):
            v.append(coord(x-math.sin(a)*s*road['width'],z+math.cos(a)*s*road['width'],.17))
    obj=build(roads,road['kind']+' - '+road['id'],v,[(i,i+1,i+3,i+2) for i in range(0,len(v)-2,2)],mats[road['surface']])
    for field in ['id','width','surface','kind','oneway','roundabout','ref']:
        if field in road:obj[field]=road[field]
    obj['overlay']='roads'

def house(feature):
    points=feature['points']
    ground=[sample(grid,x,z) for x,z in points]
    low=min(ground)-.24
    high=max(ground)+feature.get('height',9.9)
    x0=sum(x for x,z in points)/len(points)
    z0=sum(z for x,z in points)/len(points)
    n=len(points)
    v=[(x-x0,z0-z,h-low) for h in (low,high) for x,z in points]
    area=sum(v[i][0]*v[(i+1)%n][1]-v[i][1]*v[(i+1)%n][0] for i in range(n))
    faces=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    faces.extend([list(reversed(range(n))),list(range(n,2*n))])
    if area<0:
        faces=[list(reversed(f)) for f in faces]
    kind=feature['kind']
    obj=build(homes,kind+' - '+feature['id'],v,faces,mats.get(kind,mats['site'] if kind=='mosque' else mats['house']))
    obj.location=(x0,-z0,low)
    obj['id']=feature['id']
    obj['height_estimate']=feature.get('height',9.9)
    if kind!='mosque':
        obj['overlay']='buildings'
        obj['model']=feature.get('model','')
for feature in data['buildings']:
    house(feature)
for site in data['landmarks']:
    if site['kind']=='mosque':
        house(site)
    obj=bpy.data.objects.new(site['name']+' - '+site['id'],None)
    obj.empty_display_type='CIRCLE'
    obj.empty_display_size=4
    obj.location=coord(site['x'],site['z'],.6)
    obj['id']=site['id']
    obj['arabic']=site['ar']
    obj['overlay']='landmarks'
    for key in ('model','rotation','scale'):
        obj[key]=site[key]
    sites.objects.link(obj)

for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.clip_end=12000
        view.clip_start=.25
        view.shading.color_type='MATERIAL'
        view.overlay.show_floor=False
        view.overlay.show_extras=True
        view.region_3d.view_distance=720
        view.region_3d.view_location=Vector((0,0,0))
        view.region_3d.view_rotation=Quaternion((1,0,0),.62)
        view.region_3d.view_perspective='ORTHO'
assert len(roads.objects)==len(data['roads'])
assert len(homes.objects)==len(data['buildings'])+sum(s['kind']=='mosque' for s in data['landmarks'])
assert all(math.isfinite(v) for o in scene.objects for v in o.location)
out=str(ROOT/'Sandala-World.blend')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=out,compress=True)
bpy.ops.wm.open_mainfile(filepath=out,load_ui=False)
print('Verified scene',[(c.name,len(c.objects)) for c in bpy.data.collections])
