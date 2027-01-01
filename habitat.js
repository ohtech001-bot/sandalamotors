import * as T from 'three'
import {elevations} from './homes.js'
import {generator,neighborhood} from './habitatIndex.js'
import {districts} from './architecture.js'
import {greenery,plantCell} from './groves.js'
import {customModels} from './landmarkModels.js'
import {filmMaterial} from './fieldRoofs.js'
import {arch,ribbedCap} from './frontage.js'
import {contactMesh,fieldstone} from './courtyards.js'
import {planHomePlots,renderHomePlots} from './homePlots.js'
import {createGraveyard} from './graveyard.js'
import {houseRenderer} from './buildingKit.js'

// Stream one representation per cell. The staged group replaces the old one
// in a single frame. Collision queries use the full survey regardless of LOD.
export function createHabitat(scene,data,height,crop){
 const index=neighborhood(data),size=data.chunkSize||200
 const world=new T.Group()
 world.name='Village exteriors'
 scene.add(world)
 const {leaves,wind,cards}=greenery()
 const materials=new T.MeshStandardMaterial({roughness:.74})
 const contact=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
 contact.forceSinglePass=true
 const plastic=filmMaterial()
 const canopy=new T.MeshStandardMaterial({map:leaves.map,side:leaves.side,alphaTest:leaves.alphaTest,
   roughness:.83,envMapIntensity:.59})
 canopy.onBeforeCompile=leaves.onBeforeCompile
 canopy.customProgramCacheKey=()=>'sandala-canopy-1'
 const shopFronts=new Map(),reserve=[]
 const terrainClear=index.clear
 index.awayFromShops=(x,z,r=0)=>{
   for(const p of reserve){
     const a=x-p.x,b=z-p.z
     if(Math.abs(a)>p.bounds+r||Math.abs(b)>p.bounds+r)continue
     const d=a*p.nx+b*p.nz
     if(d<p.back-r||d>p.front+r)continue
     if(Math.abs(b*p.nx-a*p.nz)<p.side+r)return false
   }
   return true
 }
 const plots=planHomePlots(data,index)
 index.clear=(x,z,r=0)=>index.awayFromShops(x,z,r)&&terrainClear(x,z,r)&&!plots.blocked(x,z,r)
 const shapes={
   arch:arch(),
   box:new T.BoxGeometry(),drum:new T.CylinderGeometry(1,1,1,12),round:new T.CylinderGeometry(1,1,1,30),
   cap:ribbedCap(),planter:cards[4],
   hoop:new T.TorusGeometry(1,.078,5,16),
   crescent:new T.TorusGeometry(1,.162,6,18,Math.PI*1.55).rotateZ(Math.PI*.73),
   rock:new T.DodecahedronGeometry(.94),olive:cards[0],pine:cards[1],bush:cards[2],stalk:cards[3]
 }
 const cells=new Map()
 const key=(i,j)=>i*65536+j
 const [a,b,c,d]=data.playable
 for(let i=Math.floor(a/size);i<=Math.floor(c/size);i++)for(let j=Math.floor(b/size);j<=Math.floor(d/size);j++){
   const id=key(i,j)
   cells.set(id,{id,x:i*size,z:j*size,size,buildings:[],landmarks:[],plants:[],beds:[],lod:0,group:null})
 }
 const find=(x,z)=>cells.get(key(Math.floor(x/size),Math.floor(z/size)))
 for(const house of index.buildings)find(house.x,house.z)?.buildings.push(house)
 for(const l of index.landmarks)find(l.x,l.z)?.landmarks.push(l)
 for(const p of data.vegetation||[])find(p.x,p.z)?.plants.push(p)
 for(const bed of plots.beds)find(bed.x,bed.z)?.beds.push(bed)
 for(const road of data.roads){
   if(!['residential','tertiary','secondary','unclassified'].includes(road.kind))continue
   const rng=generator(road.id)
   for(let i=1;i<road.points.length;i++){
     const [x,z]=road.points[i-1],[u,v]=road.points[i]
     const length=Math.hypot(u-x,v-z)
     for(let k=4+rng()*4;k<length;k+=13+rng()*7){
       const sign=rng()<.5?-1:1
       const d=sign*(road.width/2+3.64+1.7*rng())
       const a=x+((u-x)*k+(v-z)*d)/length,b=z+((v-z)*k-(u-x)*d)/length
       const parcel=index.parcel(a,b)
       if(parcel?.kind!=='residential'&&parcel?.kind!=='school')continue
       const cell=find(a,b)
       if(!cell||!index.clear(a,b,2.85)||cell.plants.some(p=>(p.x-a)**2+(p.z-b)**2<18))continue
       cell.plants.push({x:a,z:b,kind:rng()>.71?'cypress':'olive',scale:.87+rng()*.52})
     }
   }
 }
 const night={value:0}
 const houses=houseRenderer(world,night),graveyard=createGraveyard()
 let modelChanged=false
 const models=customModels(world,index,height,b=>{
   const cell=find(b.x,b.z)
   if(cell)cell.dirty=true
   modelChanged=true
 })
 let facades
 function stone(quality){
   if(facades)return facades
   facades=elevations(generator('limestone'),quality<=1?1024:2048,fieldstone)
   facades.onBeforeCompile=s=>{
     s.uniforms.lamps=night
     s.fragmentShader='uniform float lamps;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
       '#include <emissivemap_fragment>\n'+
       'float lightOn=step(.4,fract(dot(floor(vMapUv*8.),vec2(.327,.673))));\n'+
       'totalEmissiveRadiance+=lamps*lightOn*(1.-smoothstep(.24,.47,roughnessFactor))*vec3(.8,.46,.19);')
   }
   facades.customProgramCacheKey=()=>'sandala-night-2'
   return facades
 }

 const pool=new Map(),helper=new T.Object3D(),tone=new T.Color()
 let pooled=0
 function batches(group,near,cell,quality){
   const lists=new Map()
   return {
     put(type,color,x,y,z,w,h,d,angle=0,tilt=0){
       // Phones get twelve-sided columns and tanks in place of thirty.
       if(type==='round'&&quality<2)type='drum'
       // Small metalwork and frames dominate triangle counts. Binning only
       // these boxes lets the camera cull whole streets behind the rider.
       const key=near&&type==='box'?type+((x>cell.x+size/2?1:0)+(z>cell.z+size/2?2:0)):type
       let list=lists.get(key)
       if(!list){list=[];lists.set(key,list)}
       list.push(x,y,z,w,h,d,angle,tilt,color)
     },
     finish(){
       for(const [key,items] of lists){
         const type=key.startsWith('box')?'box':key
         const count=items.length/9,capacity=2**Math.ceil(Math.log2(count))
         const bucket=type+capacity
         const vegetation=cards.includes(shapes[type])
         let m=pool.get(bucket)?.pop()
         if(m)pooled--
         else m=new T.InstancedMesh(shapes[type],vegetation?leaves:materials,capacity)
         if(vegetation)m.material=near&&type!=='stalk'?canopy:leaves
         m.name=bucket
         m.count=count
         for(let j=0;j<count;j++){
           const k=9*j
           helper.position.fromArray(items,k);helper.scale.fromArray(items,k+3)
           helper.rotation.set(items[k+7],items[k+6],0,'YXZ')
           helper.updateMatrix()
           m.setMatrixAt(j,helper.matrix)
           m.setColorAt(j,tone.setHex(items[k+8]))
         }
         m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true
         // The complete stone shell always casts in near cells. Reserve
         // shadow passes for fine railings and shutters for higher presets.
         const moulding=type==='box'||type==='planter'||type==='arch'||type==='drum'&&quality<2
         m.castShadow=near&&type!=='stalk'&&type!=='bush'&&type!=='rock'&&(!moulding||quality>1)
         m.receiveShadow=near
         m.boundingSphere=null
         group.add(m)
       }
     }
   }
 }
 let loaded=0,unloaded=0
 function drop(cell,keepPool=true){
   if(!cell.group)return
   houses?.drop(cell.group)
   cell.group.removeFromParent()
   for(const m of cell.group.children){
     if(!m.isInstancedMesh){m.geometry.dispose();continue}
     if(keepPool&&pooled<16&&m.instanceMatrix.count<=2048){
       if(!pool.has(m.name))pool.set(m.name,[])
       pool.get(m.name).push(m)
       pooled++
     }else m.dispose()
   }
   cell.group.clear()
   cell.group=null;cell.lod=0;unloaded++
 }
 function build(cell,quality,season){
   const near=cell.target===2
   const group=new T.Group()
   group.name='Cell '+cell.id
   const batch=batches(group,near,cell,quality)
   const shadows=contactMesh(height)
   const shell={xyz:[],uv:[],rgb:[],faces:[]}
   const ctx={height,crop,index,batch,facades:stone(quality),plastic,shopFronts,quality,shadows,houses,shell}
   renderHomePlots(cell.beds,near,ctx)
   const rest=data.village?.cemetery
   if(rest&&find(rest.x,rest.z)===cell)graveyard.render(rest,near,ctx,group)
   districts(group,cell.buildings.filter(b=>!models.active.has(b)),near,ctx)
   plantCell(cell,near,ctx,season,quality)
   shadows.finish(group,contact)
   batch.finish()
   drop(cell)
   cell.group=group;cell.lod=cell.target;cell.dirty=false
   world.add(group);loaded++
 }
 const queue=[]
 let lx=Infinity,lz=Infinity,lastSeason,lastQuality,heading=0
 const dist=(axis,lo)=>Math.max(0,lo-axis,axis-lo-size)
 function update(x,z,yaw=0,quality=1,season='spring',dt=.016,sunlight=1){
   wind.value+=dt
   night.value=Math.min(1,Math.max(0,1-sunlight*2.2))
   models.update(x,z)
   const jump=Math.hypot(x-lx,z-lz)
   if(jump>12||season!==lastSeason||quality!==lastQuality||Math.abs(heading-yaw)>.37||modelChanged){
     modelChanged=false
     queue.length=0
     const near=[44,52,103,144][quality],far=[312,430,534,685][quality]
     const u=x-55*Math.sin(yaw),v=z-55*Math.cos(yaw)
     for(const cell of cells.values()){
       const d=Math.hypot(dist(x,cell.x),dist(z,cell.z))
       const next=Math.hypot(dist(u,cell.x),dist(v,cell.z))
       const predicted=Math.min(d,next+18)
       const visible=predicted<far+(cell.lod?42:0)
       if(!visible){drop(cell);continue}
       cell.target=predicted<near+(cell.lod===2?25:0)?2:1
       if(season!==lastSeason||quality!==lastQuality)cell.dirty=true
       if(cell.lod!==cell.target||cell.dirty){
         cell.priority=predicted+(cell.lod>cell.target?100:0)
         queue.push(cell)
       }
     }
     queue.sort((p,q)=>q.priority-p.priority)
     lx=x;lz=z;heading=yaw;lastQuality=quality;lastSeason=season
   }
   // A teleport needs its immediate neighbours before the first rendered
   // frame. During ordinary riding, process queued tiles within a CPU budget.
   const start=performance.now()
   while(queue.length){
     build(queue.pop(),quality,season)
     if((jump<size*.47||queue.at(-1)?.priority>104)&&performance.now()-start>2.4)break
   }
   houses?.update(x,z,quality)
 }
 return {
   // Borrow these shared leaf cards for the entrance orchards.
   foliage:{leaves,olive:shapes.olive,bush:shapes.bush,stalk:shapes.stalk},
   update,buildingBlocked:index.blocked,blocked:(x,z,r=.8)=>index.blocked(x,z,r)||plots.blocked(x,z,r),
   sanctuary:index.sanctuary,clearance:index.clearance,
   reservePlanting(clear){
     const original=index.awayFromShops
     index.awayFromShops=(x,z,r=0)=>clear(x,z,r)&&original(x,z,r)
     plots.reserveShops(index.awayFromShops)
     for(const cell of cells.values())if(cell.group)cell.dirty=true
     modelChanged=true
   },
   setShops(places){
     shopFronts.clear()
     reserve.length=0
     for(const shop of places){
       if(shop.building!=null)shopFronts.set(shop.building,shop)
       const {x,z,nx,nz,width,clearance,standalone}=shop
       const front=Math.max(0,Math.min(12,clearance??index.clearance(x,z)))
       const side=width*.5+(shop.trade==='piano'?1.7:.5),back=standalone?-(shop.depth??4.1)-.4:0
       reserve.push({x,z,nx,nz,side,front,back,bounds:Math.hypot(side,Math.max(front,-back))})
     }
     plots.reserveShops(index.awayFromShops)
     for(const cell of cells.values())if(cell.group)cell.dirty=true
     modelChanged=true
   },
   stats:()=>({cells:loaded-unloaded,blender:houses?.stats(),near:[...cells.values()].filter(c=>c.lod===2).length,
      pending:queue.length,pooled,loaded,unloaded,buildings:index.buildings.length,gardens:plots.beds.filter(b=>b.active).length}),
   dispose(){
     houses?.dispose()
     graveyard.dispose()
     models.dispose()
     for(const cell of cells.values())drop(cell,false)
     for(const items of pool.values())for(const m of items)m.dispose()
     pool.clear();pooled=0;queue.length=0
     for(const geo of Object.values(shapes))geo.dispose()
     leaves.map.dispose();leaves.dispose();canopy.dispose();materials.dispose();contact.dispose()
     plastic.map.dispose();plastic.normalMap.dispose();plastic.dispose()
     if(facades){facades.map.dispose();facades.roughnessMap.dispose();facades.normalMap.dispose();facades.dispose()}
     world.removeFromParent()
   }
 }
}
