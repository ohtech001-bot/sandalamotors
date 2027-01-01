import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {loadModel} from './modelPack.js'
import modulesURL from './assets/fast/houses.pack?url'
import streetsURL from './assets/masonry/layout.json?url'
import stucco from './assets/fast/plaster.webp'
import concrete from './assets/fast/concrete.webp'
import stuccoN from './assets/fast/plaster-n.webp'
import concreteN from './assets/fast/concrete-n.webp'
import glassProbe from './assets/fast/street.webp'
import {roomRays} from './roomRays.js'
import {dressBay,windowBay} from './residential.js'
import {coursedStone} from './coursedStone.js'
import {fitFloors,settle} from './filmFacades.js'

const surfaces={stone:1,travertine:1,ashlar:1,plaster:2,cement:3,soffit:3,basalt:3,
 coping:3,sill:3,timber:4,walnut:4,glass:5,smoke:5,light:6,iron:7,bronze:7,brass:7,graphite:7}
let library,loading

// Preserve Blender's real mesh normals, bevels, UVs and baked occlusion.
// Merge primitive groups once, so a whole street of identical doors is one draw.
function template(root){
 const xyz=[],normals=[],uv=[],color=[],finish=[],indices=[]
 // Half widths match the cast sill in tools/blender_windows.py. Store
 // the value in the existing finish attribute, shared by all instances.
 const sill=['Casement','Sunblind','Shutters','Grille'].includes(root.name)?1.11:
   root.name==='Fanlight'?1:['Panorama','Venetian','School'].includes(root.name)?1.425:0
 root.traverse(part=>{
   if(!part.isMesh)return
   const {geometry,material}=part,attrs=geometry.attributes,first=xyz.length/3
   const code=surfaces[material.name]||0
   const {r,g,b}=material.color
   for(let j=0;j<attrs.position.count;j++){
     const p=attrs.position,n=attrs.normal
     xyz.push(p.getX(j),p.getY(j),p.getZ(j))
     normals.push(n.getX(j),n.getY(j),n.getZ(j))
     uv.push(attrs.uv.getX(j),1-attrs.uv.getY(j))
     const ao=attrs.color?.getX(j)??1
     color.push(ao*r,ao*g,ao*b)
     finish.push(code,material.roughness,material.metalness,sill)
   }
   if(geometry.index)for(const i of geometry.index.array)indices.push(first+i)
   else for(let j=0;j<attrs.position.count;j++)indices.push(first+j)
   geometry.dispose();material.dispose()
 })
 const g=new T.BufferGeometry()
 for(const [key,values] of Object.entries({position:xyz,normal:normals,uv,color,finish})){
   g.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'?2:key==='finish'?4:3))
 }
 g.setIndex(indices);g.computeBoundingBox()
 return g
}

export function loadHouses(){
 if(loading)return loading
 const loader=new T.ImageLoader()
 loading=Promise.all([
   loadModel(new GLTFLoader(),modulesURL),
   fetch(streetsURL).then(r=>r.json()),
   Promise.all([stucco,concrete,stuccoN,concreteN,glassProbe].map(u=>loader.loadAsync(u)))
 ]).then(([gltf,layout,[wall,cast,wallN,castN,probe]])=>{
   // The limestone is drawn by coursedStone.js. Its slots start empty.
   const images=[null,wall,cast,null,wallN,castN,probe]
   const meshes=new Map(gltf.scene.children.map(o=>[o.name,template(o)]))
   if(layout.names.some(name=>!meshes.get(name)?.index?.count))throw Error('Invalid Blender house library')
   library={layout,meshes,images}
 }).catch(error=>{
   // Keep exploration accessible on an older installation with an incomplete
   // offline cache. The pre-existing facades still follow the same streets.
   console.warn('Blender facades unavailable',error)
   loading=null
 })
 return loading
}

function stonework(scans,night){
 const sawn=coursedStone(matchMedia('(pointer:coarse)').matches?512:1024)
 const images=scans.slice()
 images[0]=sawn.color;images[3]=sawn.normal
 const textures=images.map((image,i)=>{
   const tex=new T.Texture(image)
   if(i<3||i===6)tex.colorSpace=T.SRGBColorSpace
   tex.wrapS=tex.wrapT=T.RepeatWrapping
   tex.anisotropy=4;tex.needsUpdate=true
   return tex
 })
 const material=new T.MeshStandardMaterial({vertexColors:true,normalMap:textures[3],envMapIntensity:1.15})
 material.shadowSide=T.DoubleSide
 material.onBeforeCompile=shader=>{
   const uniforms=['stoneColor','stuccoColor','castColor',null,'stuccoNormal','castNormal','streetProbe']
   uniforms.forEach((name,i)=>{if(name)shader.uniforms[name]={value:textures[i]}})
   shader.uniforms.twilight=night
   shader.vertexShader='attribute vec4 finish; varying vec4 surfaceKind; varying vec3 wallPoint; varying vec4 panelOrigin; varying vec3 eyeInBay;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     surfaceKind=finish;
     wallPoint=position;
     vNormalMapUv*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
     panelOrigin=vec4(instanceMatrix[3].xyz,fract(instanceColor.g*31.71));
     // Continue masonry courses and rain streaks across window bays.
     vNormalMapUv+=vec2(dot(panelOrigin.xyz,normalize(instanceMatrix[0].xyz)),panelOrigin.y)/2.1;
     if(finish.x<.5||finish.x>3.5)vColor.rgb=color.rgb;
     vec3 offsetToEye=cameraPosition-panelOrigin.xyz;
     mat3 basis=mat3(instanceMatrix);
     eyeInBay=(offsetToEye*basis)/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    `)
   shader.fragmentShader=`
    uniform sampler2D stoneColor,stuccoColor,castColor,stuccoNormal,castNormal,streetProbe;
    uniform float twilight;
    varying vec4 surfaceKind;
    varying vec3 wallPoint;
    varying vec4 panelOrigin;
    ${roomRays}
   `+shader.fragmentShader
   .replace('#include <color_fragment>',`
     #include <color_fragment>
     float category=surfaceKind.x;
     vec2 baySill=vec2(surfaceKind.w,surfaceKind.w>1.2?.78:.93);
     float roomSeed=fract(dot(panelOrigin.xyz,vec3(.1543,.2573,.1831)));
     vec2 wallUv=vNormalMapUv;
     vec3 detailNormal=vec3(0.,0.,1.);
     float weathering=0.;
     if(category>.5&&category<3.5){
       vec3 rock;
       if(category<1.5&&panelOrigin.w>.34){
         rock=texture2D(stoneColor,wallUv).rgb;
         float luminance=dot(rock,vec3(.2126,.7152,.0722));
         rock=mix(rock,vec3(luminance),.04+panelOrigin.w*.34);
         rock*=mix(vec3(1.16,1.15,1.16),vec3(1.3,1.3,1.33),panelOrigin.w);
         detailNormal=texture2D(normalMap,wallUv).rgb*2.-1.;
         detailNormal.xy*=.8;
       }else if(category<2.5){
         rock=texture2D(stuccoColor,wallUv*1.16).rgb*mix(vec3(1.62,1.56,1.43),vec3(1.9,1.86,1.77),panelOrigin.w);
         detailNormal=texture2D(stuccoNormal,wallUv*1.16).rgb*2.-1.;
         detailNormal.xy*=.62;
       }else{
         rock=texture2D(castColor,wallUv*1.16).rgb*1.94;
         detailNormal=texture2D(castNormal,wallUv*1.16).rgb*2.-1.;
         detailNormal.xy*=.84;
       }
       float toe=.65+.35*smoothstep(0.,.32,wallPoint.y);
       float trim=1.-.28*smoothstep(2.93,3.2,wallPoint.y);
       // The same concrete scan drives the mottling and the roughness of
       // runoff below the coping. No new texture units or extra passes.
       vec3 wash=texture2D(castColor,wallUv*vec2(.78,.128)).rgb;
       float streak=1.-smoothstep(.20,.414,wash.g);
       float limestone=1.-smoothstep(.0,.83,wallPoint.y);
       // Capillary staining and rain through the course immediately under
       // the window. Use the actual Blender sill widths and drip heights.
       float drip=0.;
       if(baySill.x>0. && wallPoint.y<baySill.y){
         float side=abs(wallPoint.x);
         float ledge=1.-smoothstep(baySill.x-.04,baySill.x+.09,side);
         float under=baySill.y-wallPoint.y;
         float corner=1.-smoothstep(.025,.18,abs(side-baySill.x+.087));
         drip=ledge*((1.-smoothstep(0.,.36,under))*.23+
               corner*(1.-smoothstep(0.,.68,under))*(.17+.31*streak));
       }
       float age=.42+.58*panelOrigin.w;
       weathering=min(.71,drip*age+streak*age*(.103+.34*smoothstep(1.87,3.2,wallPoint.y)+.3*limestone));
       vec3 damp=mix(vec3(.62,.68,.71),vec3(.74,.69,.57),limestone);
       diffuseColor.rgb*=rock*toe*trim*(1.-weathering*damp);
     }else if(abs(category-4.)<.5){
       vec2 grain=wallUv*vec2(8.,.43);
       diffuseColor.rgb*=texture2D(stuccoColor,grain).rgb*2.28;
     }else if(abs(category-5.)<.5){
       float folds=cos(54.*wallPoint.x+3.*sin(wallPoint.x*13.));
       diffuseColor.rgb*=1.+.44*folds*step(.37,roomSeed);
     }
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=min(.98,surfaceKind.y+weathering*.24);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=surfaceKind.z;')
   .replace('#include <normal_fragment_maps>',`
     normal=normalize(tbn*detailNormal);
   `)
   .replace('#include <emissivemap_fragment>',`
     if(abs(category-5.)<.5){
       // A panorama rendered from the model itself. Vary the reflection
       // with the eye vector and the orientation of each wall.
       vec3 gaze=normalize(vViewPosition);
       vec3 ray=inverseTransformDirection(reflect(-gaze,normal),viewMatrix);
       vec2 st=equirectUv(ray);
       st.x+=.27*panelOrigin.w;
       vec3 street=texture2D(streetProbe,st,.68).rgb;
       float edge=pow(1.-max(0.,dot(gaze,normal)),3.);
       float blinds=.8+.2*sin(56.*wallPoint.x+2.*cos(wallPoint.x*15.));
       totalEmissiveRadiance+=(1.-.93*twilight)*(.21+.34*edge)*street*vec3(.64,.86,1.07);
       vec3 interior=twilight*step(.47,roomSeed)*blinds*vec3(.31,.184,.09);
       float proximity=1.-smoothstep(27.,58.,length(vViewPosition));
       if(proximity>0. && abs(wallPoint.x)<1.62){
         vec3 room=interiorRadiance(wallPoint,eyeInBay,roomSeed,twilight);
         // Offset the cloth behind the pane. Its folded edge slides against
         // the fixed mullions as the rider passes. Keep entry glazing clear.
         if(baySill.x>0. && roomSeed>.32 && eyeInBay.z>0.){
           float u=wallPoint.x+.106*(wallPoint.x-eyeInBay.x)/max(.12,eyeInBay.z-wallPoint.z);
           float wave=cos(u*37.+sin(2.1*wallPoint.y+u*6.));
           float halfGap=.11+.67*fract(roomSeed*19.)+.014*wave+.02*wallPoint.y;
           float cover=smoothstep(halfGap,halfGap+.035,abs(u));
           float glow=step(.47,roomSeed)*twilight;
           vec3 cloth=mix(vec3(.19,.185,.16)*(1.-twilight),vec3(.41,.24,.119),glow);
           room=mix(room,cloth*(.75+.23*wave),.71*cover);
         }
         interior=mix(interior,room*mix(1.,blinds,step(.72,roomSeed)),proximity);
       }
       totalEmissiveRadiance+=interior*(1.-.74*edge);
     }
     if(abs(category-6.)<.5)totalEmissiveRadiance+=twilight*vec3(3.5,2.18,1.32);
   `)
 }
 material.customProgramCacheKey=()=>'blender-house-sills-v5'
 return {material,dispose(){for(const t of textures)t.dispose();material.dispose()}}
}

// Active cells own the placement arrays. The GPU only needs one set of
// prototypes. Switch the whole facade at once, with hysteresis near the cut.
export function houseRenderer(parent,night){
 if(!library)return null
 const {layout,meshes,images}=library
 const {material,dispose}=stonework(images,night)
 const root=new T.Group()
 root.name='Blender houses';parent.add(root)
 const units=new Map(),active=new Map(),dummy=new T.Object3D()
 for(const [name,geometry] of meshes)units.set(name,{geometry:geometry.clone(),list:[],mesh:null})
 let dirty=true,lastX=Infinity,lastZ=Infinity,lastQ=-1,instances=0,close=0
 function register(owner,building,side,index,base,step,floors,parapet,display,facade){
   const {bays,size,dx,dz,x,z,mx,mz}=side
   const slots=fitFloors(layout.houses[building.like||building.id]?.[index],bays,floors)
   if(!slots||slots.length!==bays*floors)return false
   if(!active.has(owner))active.set(owner,[])
   const items=[]
   const paint=facade?new T.Color(facade.look.paint).multiplyScalar(1.19-.15*facade.look.age):new T.Color()
   if(facade?.look.courses!=null)settle(paint,facade.look.courses)
   const band=(y,height,name)=>{
     dummy.position.set(mx,y,mz)
     dummy.rotation.set(0,Math.atan2(dz,-dx),0)
     dummy.scale.set(side.length/3.4,height/3.2,1);dummy.updateMatrix()
     const m=dummy.matrix.clone()
     items.push({name,far:name,m,low:m,tone:paint})
   }
   band(base+step*floors,parapet,'Base')
   if(!display&&slots.includes('.'))band(base,step,'Render')
   for(let i=0;i<slots.length;i++){
     const name=windowBay(layout.names[slots.charCodeAt(i)-65],facade?.look)
     if(!name)continue
     const span=slots[i+1]==='~'?2:1,u=(i%bays+.5*span)*size
     const floor=Math.floor(i/bays)
     if(!floor&&facade){
       const above=slots[i+bays]
       facade.overhang=above==='~'||!!(above&&layout.names[above.charCodeAt(0)-65]?.startsWith('Loggia'))
     }
     const depth=dressBay(facade,name,u-side.length/2,floor)
     dummy.position.set(x+dx*u+dz*depth,base+step*floor,z+dz*u-dx*depth)
     dummy.rotation.set(0,Math.atan2(dz,-dx),0)
     dummy.scale.set(size/3.4,step/3.2,1);dummy.updateMatrix()
     const plain=name==='Pier'||name==='Render'
     const far=plain?name:name.startsWith('Entry')||name==='Garage'?'FarDoor':
       ['Shutters','Venetian','School'].includes(name)?'FarStucco':'FarStone'
     const m=dummy.matrix.clone()
     if(span===2)dummy.scale.x*=2
     dummy.updateMatrix()
     items.push({name,far,m,low:span===1?m:dummy.matrix.clone(),tone:paint})
   }
   active.get(owner).push({mx,mz,items,near:false})
   dirty=true
   return true
 }
 function update(x,z,q){
   if(!dirty&&lastQ===q&&(lastX-x)**2+(lastZ-z)**2<25)return
   lastX=x;lastZ=z;lastQ=q;dirty=false;instances=close=0
   for(const unit of units.values())unit.list.length=0
   for(const walls of active.values())for(const s of walls){
     const r=[26,41,56,73][q]+(s.near?7:0)
     s.near=(s.mx-x)**2+(s.mz-z)**2<r*r
     if(s.near)close++
     for(const v of s.items){
       units.get(s.near?v.name:v.far).list.push(s.near?v.m:v.low,v.tone)
       instances++
     }
   }
   for(const [name,unit] of units){
     const count=unit.list.length/2
     let m=unit.mesh
     if(count&&(!m||m.instanceMatrix.count<count)){
       if(m){m.removeFromParent();m.dispose()}
       m=unit.mesh=new T.InstancedMesh(unit.geometry,material,Math.max(8,2**Math.ceil(Math.log2(count))))
       m.name='Blender '+name;m.receiveShadow=true
       m.instanceMatrix.setUsage(T.DynamicDrawUsage)
       root.add(m)
     }
     if(!m)continue
     m.count=count;m.visible=!!count
     if(!count)continue
     m.castShadow=q>0&&!name.startsWith('Far')
     for(let k=0;k<count;k++){
       m.setMatrixAt(k,unit.list[k*2])
       m.setColorAt(k,unit.list[k*2+1])
     }
     m.boundingSphere=null
     m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   }
 }
 return {register,update,drop(owner){if(active.delete(owner))dirty=true},
   stats:()=>({buildings:Object.keys(layout.houses).length,instances,close}),
   dispose(){
     root.removeFromParent()
     for(const u of units.values()){u.mesh?.dispose();u.geometry.dispose()}
     dispose();active.clear()
   }}
}
