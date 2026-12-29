import * as T from 'three'
import {geo,height} from './geo.js'
import {sampleGrid} from './data.js'
import {groundMaterials} from './earthFields.js'
import {roadMask,streetDetail,indexStreets,streetMaterials} from './earthRoads.js'
import {valleySky} from './earthSky.js'
import {wetMirror} from './wetMirror.js'

const {max,min,ceil,hypot,abs}=Math

// Keep edges on DEM grid lines so all detail levels interpolate the same
// heights between knots. Calculate normals in world space at a fixed radius.
export function terrainPatch(x,z,size,n,reuse){
 const geometry=reuse||new T.PlaneGeometry(size,size,n,n)
 const {position,normal,uv}=geometry.attributes
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const a=x+size*i/n,b=z+size*j/n,k=j*(n+1)+i
   const nx=height(a-2,b)-height(a+2,b),nz=height(a,b-2)-height(a,b+2)
   const norm=1/Math.sqrt(nx*nx+16+nz*nz)
   position.setXYZ(k,a,height(a,b),b)
   normal.setXYZ(k,nx*norm,4*norm,nz*norm)
   if(!reuse)uv.setXY(k,i/n,j/n)
 }
 position.needsUpdate=normal.needsUpdate=true
 geometry.computeBoundingSphere()
 return geometry
}

// Off-map mesh is scenic only. The outer ring is joined to every DEM knot
// on the boundary and cannot alter routes or heights in the playable area.
function hills(group,empty,material){
 const [x0,z0,x1,z1]=geo.bounds
 const step=geo.grid.step
 const points=[],uv=[],indices=[]
 const ring=geo.horizon
 const tiers=ring?18:8
 for(const [x,z,a,b] of [[x0,z0,x1,z0],[x1,z0,x1,z1],[x1,z1,x0,z1],[x0,z1,x0,z0]]){
   const n=Math.round(hypot(x-a,z-b)/step)
   for(let i=0;i<n;i++){
     const u=x+(a-x)*i/n,v=z+(b-z)*i/n
     const h=height(u,v)
     for(let j=0;j<=tiers;j++){
       const d=j*(ring?.053:.089)
       const X=u*(1+d),Z=v*(1+d)
       points.push(X,j&&ring?sampleGrid(ring,X,Z):h,Z)
       uv.push(0,0)
     }
   }
 }
 const count=points.length/3
 for(let i=0;i<count;i+=tiers+1){
   const next=(i+tiers+1)%count
   for(let k=0;k<tiers;k++)indices.push(i+k,next+k,i+k+1,i+k+1,next+k,next+k+1)
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geom.setIndex(indices);geom.computeVertexNormals()
 const cover=new T.Mesh(geom,material(empty))
 group.add(cover)
 return {update(x,z,distance){cover.visible=min(x-x0,z-z0,x1-x,z1-z)<distance},
   dispose(){geom.dispose();cover.material.dispose()}}
}

function terrainStream(group,mirror,clearFront){
 const {grid,bounds}=geo
 const [x0,z0,x1,z1]=bounds
 const size=grid.step*max(1,Math.round(geo.chunkSize/grid.step))
 const resolution=size/grid.step
 const levels=[resolution,resolution*4,resolution*8]
 const masks=[[80,256,576],[96,320,768],[112,400,960],[144,480,1152]]
 const active=new Map(),pool=[[],[],[]]
 const makeTile=indexStreets()
 const land=groundMaterials(mirror),detail=streetMaterials()
 const empty=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
 empty.needsUpdate=true
 const border=hills(group,empty,land.surface)
 const shared=land.surface(empty)
 let lastX=Infinity,lastZ=Infinity,lastLevel=-1,dirty=false
 const stats={tiles:0,near:0,roadTextureBytes:0,triangleCount:0}
 function release(t){
   const {mesh,objects,level}=t
   for(const o of objects){group.remove(o);o.geometry.dispose()}
   group.remove(mesh)
   if(pool[level].length<3)pool[level].push(mesh.geometry)
   else mesh.geometry.dispose()
   if(mesh.material!==shared){
     mesh.material.map.dispose()
     mesh.material.dispose()
   }
   active.delete(t.key)
 }
 function mount(job,preset){
   const {key,level,x,z,old}=job
   const tile=old?.tile||makeTile(x,z,size)
   const material=tile.edges.length?land.surface(roadMask(tile,masks[preset][level])):shared
   const patch=terrainPatch(x,z,size,levels[level],pool[level].pop())
   const mesh=new T.Mesh(patch,material)
   mesh.receiveShadow=true
   const objects=level>0?streetDetail(tile,detail,clearFront,level===2):[]
   if(old)release(old)
   mesh.name='Sandala tile '+key
   group.add(mesh)
   for(const o of objects)group.add(o)
   active.set(key,{key,tile,level,mesh,objects})
 }
 function refresh(player,settings){
   detail.wet(settings.weather==='rain')
   const {x,z,a=0,v=0}=player
   const preset=settings.graphics??1
   const distance=hypot(x-lastX,z-lastZ)
   const jump=distance>size||lastLevel!==preset
   if(!jump&&!dirty&&distance<10)return
   if(lastLevel!==preset)for(const tile of active.values())release(tile)
   lastLevel=preset;lastX=x;lastZ=z
   const far=[555,785,860,930][preset]
   border.update(x,z,far)
   const margin=far+40
   const ahead=min(70,max(-12,v*.95))
   const leadX=x-Math.sin(a)*ahead,leadZ=z-Math.cos(a)*ahead
   const retained=new Set(),jobs=[]
   const left=max(0,Math.floor((x-x0-margin)/size))
   const right=min(ceil((x1-x0)/size),ceil((x-x0+margin)/size))
   const top=max(0,Math.floor((z-z0-margin)/size))
   const bottom=min(ceil((z1-z0)/size),ceil((z-z0+margin)/size))
   for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
     const X=x0+i*size,Z=z0+j*size
     const dx=X+.5*size,dz=Z+.5*size,key=i+':'+j
     const range=(a,b)=>hypot(max(0,abs(dx-a)-size*.5),max(0,abs(dz-b)-size*.5))
     const d=min(range(x,z),range(leadX,leadZ))
     const old=active.get(key)
     if(d>far+(old?31:0))continue
     retained.add(key)
     const close=preset===0?49:76
     const mid=preset===0?163:236
     const level=d<close+(old?.level===2?26:0)?2:d<mid+(old?.level?25:0)?1:0
     if(old?.level===level)continue
     jobs.push({x:X,z:Z,d,key,level,old})
   }
   for(const t of active.values())if(!retained.has(t.key))release(t)
   jobs.sort((a,b)=>a.d-b.d)
   // Teleports are synchronous. While riding, process a single detailed
   // tile per tick and retain the outgoing LOD until its successor is ready.
   let budget=jump?Infinity:1
   for(const job of jobs){
      if(budget<=0)break
      mount(job,preset)
      budget-=job.level?1:.24
   }
   dirty=!jump&&budget<=0
   stats.tiles=active.size;stats.near=stats.roadTextureBytes=stats.triangleCount=0
   for(const t of active.values()){
     if(t.level===2)stats.near++
     if(t.mesh.material!==shared)stats.roadTextureBytes+=Math.round(t.mesh.material.map.image.width**2*16/3)
     stats.triangleCount+=t.mesh.geometry.index.count/3
   }
 }
 return {stats,update(player,options,lamps){
    refresh(player,options);detail.update(lamps);land.update(options)
 },dispose(){
    for(const t of active.values())release(t)
    for(const level of pool)for(const geometry of level)geometry.dispose()
    border.dispose();empty.dispose();shared.dispose();detail.dispose();land.dispose()
 }}
}

export function createEarth(scene,options={},clearFront=/** @type {(x:number,z:number)=>boolean} */(()=>true)){
 const terrain=new T.Group(),sky=new T.Group()
 scene.add(terrain,sky)
 const lighting=valleySky(scene,sky,options)
 const mirror=wetMirror(),surface=terrainStream(terrain,mirror,clearFront)
 const point=new T.Vector3(),normal=new T.Vector3()
 return {stats:surface.stats,lighting,
   update(camera,player,dt,settings=options){
     const lamps=lighting.update(player,dt,settings)
     surface.update(player,settings,lamps)
   },
   reflect(renderer,camera,{x,z},dt,settings,viewing){
     const tier=settings.weather==='rain'&&!viewing?settings.graphics:0
     if(tier){
       point.set(x,height(x,z),z)
       normal.set(height(x-2,z)-height(x+2,z),4,height(x,z-2)-height(x,z+2)).normalize()
     }
     mirror.capture(renderer,scene,camera,point,normal,[terrain],tier,dt)
   },
   dispose(){
     scene.remove(terrain,sky)
     surface.dispose();lighting.dispose();mirror.dispose()
     terrain.clear();sky.clear()
   }
 }
}
