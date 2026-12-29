"""Build Sandala's linked residential architecture. Run plan_houses.mjs first."""
from pathlib import Path
from math import sin, cos, pi, atan2, sqrt
from mathutils import Vector, Quaternion
from mathutils.bvhtree import BVHTree
import json, sys, bpy
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import blender_loggias, blender_entries, blender_windows, blender_roofs

assert bpy.app.background
survey=json.loads((ROOT/'.local-tools/house-survey.json').read_text(encoding='utf8'))
OUT=ROOT/'assets/masonry'
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['data']='© OpenStreetMap contributors (ODbL 1.0), Microsoft Building Footprints (CDLA Permissive 2.0), Mapzen Terrain Tiles. See assets/geodata/SOURCES.md.'
scene['directions']='One metre per unit, X east, Y north, Z up. Illustrative exteriors only.'
def layer(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def rgb(value):
    return tuple(((int(value[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))

paints={
 'stone':'f3eadb','plaster':'f5f2ec','ashlar':'deccaf','travertine':'ece4d4',
 'basalt':'6e6964','coping':'ede5d7','ivory':'e0d8ca','cement':'c1b7a5',
 'sill':'ded5c5','bronze':'665344','graphite':'333940','iron':'424043',
 'timber':'965d39','walnut':'604031','glass':'445461','smoke':'293744',
 'screen':'797870','shadow':'1c1a18','soffit':'bdb5a7','shade':'746c63',
 'brass':'b99354','light':'ffeac2','clay':'a05a3f','leaf':'45571c',
 'sage':'798046','flower':'ae2246','petal':'d95d79'}
mats={}
for name,color in paints.items():
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*rgb(color),1)
    mat.roughness=.15 if name in ('glass','smoke') else .43 if name in ('iron','bronze','graphite','brass') else .78
    mat.metallic=.6 if mat.roughness<.5 else 0
    mats[name]=mat

class Mesh:
    def __init__(self,name):
        self.name=name
        self.verts=[];self.faces=[];self.slots=[]
    def panel(self,mat,points):
        assert mat in mats,mat
        first=len(self.verts)
        self.verts.extend(tuple(p) for p in points)
        self.faces.append(tuple(range(first,len(self.verts))))
        self.slots.append(mat)
    def tube(self,mat,a,b):
        self.panel(mat,a)
        self.panel(mat,list(reversed(b)))
        for i in range(len(a)):
            self.panel(mat,[a[i],a[i-1],b[i-1],b[i]])
    def extrude(self,mat,outline,y_front,y_back):
        if sum(x*outline[i-1][1]-z*outline[i-1][0] for i,(x,z) in enumerate(outline))>0:
            outline=outline[::-1]
        self.tube(mat,[(x,y_front,z) for x,z in outline],[(x,y_back,z) for x,z in outline])
    def box(self,mat,x,y,z,w,d,h,bevel=0,tilt=0):
        assert not bevel and min(w,h,d)>0,(self.name,w,d,h)
        def side(v):
            return [(x+i*w/2,y+v*cos(tilt)-j*h/2*sin(tilt),z+v*sin(tilt)+j*h/2*cos(tilt))
                    for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        self.tube(mat,side(-d*.5),side(d*.5))
    def rod(self,mat,p1,p2,radius,sides=8):
        axis=(Vector(p1)-Vector(p2)).normalized()
        u=axis.orthogonal().normalized()*radius
        v=axis.cross(u)
        rim=[u*cos(i*2*pi/sides)+v*sin(i*2*pi/sides) for i in range(sides)]
        self.tube(mat,[Vector(p1)+p for p in rim],[Vector(p2)+p for p in rim])
    def create(self,shade=True):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts,[],self.faces)
        mesh.update()
        keys=list(dict.fromkeys(self.slots))
        for k in keys:mesh.materials.append(mats[k])
        mesh.polygons.foreach_set('material_index',[keys.index(x) for x in self.slots])
        if not shade:
            uv=mesh.uv_layers.new(name='Masonry')
            for poly in mesh.polygons:
                n=poly.normal
                for j in poly.loop_indices:
                    pos=self.verts[mesh.loops[j].vertex_index]
                    uv.data[j].uv=((pos[0] if abs(n.x)<.71 else pos[1])/2.1,
                                   (pos[2] if abs(n.z)<.71 else pos[1])/2.1)
            return mesh
        # Ambient visibility sampled inside Blender. Probe just inside each
        # face to avoid false intersections with adjacent faces at corners.
        bvh=BVHTree.FromPolygons(self.verts,self.faces)
        ao=mesh.color_attributes.new(name='Occlusion',type='FLOAT_COLOR',domain='POINT')
        mesh.color_attributes.active_color=ao
        uv=mesh.uv_layers.new(name='Masonry')
        for poly in mesh.polygons:
            n=poly.normal
            normal=n.orthogonal().normalized()
            across=n.cross(normal)
            rays=[]
            for i in range(14):
                phi=i*2.39996323
                r=sqrt((i+.5)/14)
                rays.append(n*sqrt(1-r*r)+normal*(r*cos(phi))+across*(r*sin(phi)))
            for j in poly.loop_indices:
                k=mesh.loops[j].vertex_index
                pos=Vector(self.verts[k])
                origin=pos.lerp(poly.center,.027)+n*.003
                obscured=0
                for ray in rays:
                    dist=bvh.ray_cast(origin,ray,1.44)[3]
                    if dist is not None:obscured+=1/(1+dist*2)
                lum=max(.17,1-1.26*obscured/len(rays))
                ao.data[k].color=(lum,lum,lum,1)
                uv.data[j].uv=((pos.x if abs(n.x)<.71 else pos.y)/2.1,
                               (pos.z if abs(n.z)<.71 else pos.y)/2.1)
        return mesh

library=layer('00 • Glazing, door and balcony prototypes')
kits={}
def make(name):
    kits[name]=Mesh(name)
    return kits[name]
blender_windows.build(make)
blender_entries.build(make)
blender_loggias.build(make)
meshes={k:b.create() for k,b in kits.items()}
def link(name,mesh,group):
    o=bpy.data.objects.new(name,mesh)
    group.objects.link(o)
    return o

for name,mesh in meshes.items():
    link(name,mesh,library)
print('Export templates',[(n,sum(len(f)-2 for f in b.faces)) for n,b in kits.items()],flush=True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'houses.glb'),export_format='GLB',export_yup=True,
    export_cameras=False,export_lights=False,export_animations=False,export_vertex_color='ACTIVE',
    export_normals=True,export_texcoords=True,export_materials='EXPORT',export_extras=False)
for obj in library.objects:
    obj.location=(8*(list(kits).index(obj.name)%5)-16,550+6*(list(kits).index(obj.name)//5),0)
library.hide_viewport=True
library.hide_render=True
def inside(ring,x,z):
    result=False
    for i,(a,b) in enumerate(ring):
        c,d=ring[i-1]
        if (b>z)!=(d>z) and x<(c-a)*(z-b)/(d-b)+a:result=not result
    return result

def zone(house,side,i):
    # Recesses require clear depth in the footprint, including at returns
    # of L-shaped houses. Never alter the ground-plan or public road.
    ring=house['ring']
    x,z,dx,dz,n,w=[side[k] for k in ('x','z','dx','dz','bays','size')]
    def fits(j,span,dep):
        for k in (.035,.3,.5,.7,.965):
            u=w*(j+k*span)
            if not inside(ring,x+dx*u-dz*dep,z+dz*u+dx*dep):return False
        return True
    main=house['front']==i
    v=house['variant']
    port=house['door']
    a=min(port,n-2)
    hall=house['publicHall']
    family=v%3
    loggia=main and not hall and n>1 and w>=2.35 and fits(a,2,1.35)
    for f in range(house['floors']):
        j=0
        while j<n:
            span=1
            if side['store'] and f==0:module=None
            elif w<1.96 or not fits(j,1,.24):module='Pier' if family!=1 else 'Render'
            elif main and j==port and f==0 and fits(j,1,1.12):
                module=['EntryArc','EntryModern','EntryClassic'][family]
            elif hall:module='School'
            elif f>0 and j==a and loggia:
                module=['LoggiaArc','LoggiaModern','LoggiaClassic'][family]
                span=2
            elif main and f==0 and n>2 and j==(0 if port>n/2 else n-1) and v in (1,3,4) and fits(j,1,.54):
                module='Garage'
            elif n>3 and (j==port or (j+v+i)%7==0) and not main:module='Pier' if family==0 else 'Render'
            elif v==0 and (main or side['facesStreet']):module='Fanlight'
            elif v==2 and (j+f)%3==1:module='Shutters'
            elif v==3 and f==0:module='Grille'
            elif family==1:module='Panorama' if (f+j+i)%3 else 'Venetian'
            else:module='Sunblind' if (j+2*f+i)%4==2 else 'Casement'
            yield f,j,span,module
            j+=span

def tex(mat,key):
    mat.use_nodes=True
    tree=mat.node_tree
    shader=tree.nodes.get('Principled BSDF')
    for normal in (False,True):
        path=OUT/(key+('-n' if normal else '')+'.jpg')
        image=bpy.data.images.load(str(path),check_existing=True)
        node=tree.nodes.new('ShaderNodeTexImage')
        node.image=image
        node.location=(-670,-430 if normal else 230)
        if normal:
            image.colorspace_settings.name='Non-Color'
            bump=tree.nodes.new('ShaderNodeNormalMap')
            bump.location=(-295,-250)
            bump.inputs['Strength'].default_value=.63
            tree.links.new(node.outputs['Color'],bump.inputs['Color'])
            tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
        else:tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
for name,key in [('stone','stone'),('ashlar','stone'),('travertine','stone'),('plaster','plaster'),('cement','concrete')]:
    tex(mats[name],key)
counts=Counter()
layout={'names':list(kits),'houses':{}}
blocks={}
for house in survey:
    id=house['id']
    side0=house['sides'][0]
    key=(int(side0['x']//100),int(-side0['z']//100))
    if key not in blocks:blocks[key]=layer('Block %dE %dN'%key)
    group=blocks[key]
    ring=house['ring']
    base=house['base']
    top=base+house['h']
    step=house['step']
    shell=Mesh(id)
    outline=[(x,-z,top-.03) for x,z in reversed(ring)]
    shell.panel('cement',outline)
    slots=[]
    for i,s in enumerate(house['sides']):
        x,z,dx,dz,size=[s[k] for k in ('x','z','dx','dz','size')]
        # Local outward is -Y in Blender (+Z in glTF). The ring is CCW
        # in X/south coordinates, so fly the module's X along -tangent.
        angle=atan2(dz,-dx)
        low=min(min(s['edge'])-.36,base-.12)
        def plane(mat,lo,hi,d=0):
            u=s['length']
            shell.panel(mat,[(x+dx*t+dz*d,-z-dz*t+dx*d,h) for t,h in [(0,lo),(0,hi),(u,hi),(u,lo)]])
        plane('basalt',low,base)
        plane('coping',base+house['floors']*step,top+.29)
        plane('sill',top+.29,top+.384,.042)
        codes=''
        for floor,j,span,module in zone(house,s,i):
            if module is None:
                codes+='.'
                if not j:plane('cement',base,base+step)
                continue
            codes+=chr(65+layout['names'].index(module))+'~'*(span-1)
            counts[module]+=1
            o=link(id+'.%02d.%d.%d'%(i,floor,j),meshes[module],group)
            u=(j+span*.5)*size
            o.location=(x+dx*u,-z-dz*u,base+step*floor)
            o.rotation_euler.z=angle
            o.scale=(size/3.4,1,step/3.2)
        assert len(codes)==s['bays']*house['floors']
        slots.append(codes)
    layout['houses'][id]=slots
    blender_roofs.roof(house,shell)
    o=link(id,shell.create(False),group)
    o['footprint']=id
    o['floors']=house['floors']
    o['floor_height']=step
(OUT/'layout.json').write_text(json.dumps(layout,separators=(',',':')),encoding='utf-8')
print('Houses',len(survey),'Linked bays',sum(counts.values()),counts,flush=True)
# Bring in the original terrain and road decks as separate editable
# collections. Do not import the coarse blocks on top of the new homes.
with bpy.data.libraries.load(str(ROOT/'Sandala-World.blend'),link=False) as (source,dest):
    dest.collections=[c for c in source.collections if c.startswith(('01 DEM','02 Road corridors'))]
for c in dest.collections:
    scene.collection.children.link(c)
stage=layer('Viewpoints and sunlight')
camera=link('Street camera',bpy.data.cameras.new('Street camera'),stage)
hero=next(h for h in survey if h['id']=='m43300dfa5325')
front=hero['sides'][hero['front']]
x,z=front['mx'],front['mz']
target=Vector((x,-z,hero['base']+3.38))
camera.location=target+Vector((front['dz']*11+front['dx']*7.2,front['dx']*11-front['dz']*7.2,-1.38))
camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=30
camera.data.clip_end=3500
scene.camera=camera
sun=link('Afternoon sun',bpy.data.lights.new('Sun','SUN'),stage)
sun.location=target+Vector((20,-15,25))
sun.rotation_euler=(target-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy=3.3
sun.data.angle=.022
scene.world=bpy.data.worlds.new('Daylight')
scene.world.color=(.47,.62,.83)
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1600
scene.render.resolution_y=900
scene.render.resolution_percentage=100
for image in bpy.data.images:
    if image.source=='FILE' and not image.packed_file:image.pack()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.clip_end=6000
        view.region_3d.view_distance=23
        view.region_3d.view_location=target
        view.region_3d.view_rotation=camera.rotation_euler.to_quaternion()@Quaternion((1,0,0),-.26)
        view.shading.color_type='MATERIAL'
        view.shading.show_cavity=True
        view.shading.cavity_type='BOTH'
        view.shading.show_shadows=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Sandala-Houses.blend'),compress=True)
