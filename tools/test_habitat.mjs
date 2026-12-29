import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {neighborhood,contains} from '../habitatIndex.js'
import {planShops} from '../market.js'
import {outdoorSites} from '../outdoorSites.js'
import data from '../assets/geodata/world.json' with {type:'json'}
const index=neighborhood(data)
const sites=outdoorSites(index,()=>0)
const courts=index.landmarks.filter(l=>['pitch','playground'].includes(l.kind)&&!l.model)
for(const l of courts){
 assert.ok(sites.occupied(l.x,l.z,.5,true),'Recreation surfaces must exclude vegetation')
 assert.ok(!sites.occupied(l.x,l.z,.5),'The surface itself must be passable')
}
for(const {points,width} of data.roads)for(let i=1;i<points.length;i++){
 const [x,z]=points[i-1],[u,v]=points[i]
 const n=Math.ceil(Math.hypot(u-x,v-z))
 for(let k=0;k<n;k++)assert.ok(!sites.occupied(x+(u-x)*k/n,z+(v-z)*k/n,width/2+.5))
}
sites.dispose()
const shops=planShops(index)
assert.deepEqual(shops,planShops(neighborhood(data)))
assert.ok(shops.length>=8)
assert.equal(new Set(shops.map(s=>s.buildingId)).size,shops.length)
assert.equal(new Set(shops.map(s=>s.trade)).size,8)
for(const s of shops){
 const b=index.buildings.find(b=>b.id===s.buildingId)
 assert.ok(b&&!b.landmark&&!b.custom)
 assert.ok(contains(b.points,s.x-s.nx*.5,s.z-s.nz*.5))
 assert.ok(!contains(b.points,s.x+s.nx*.5,s.z+s.nz*.5))
 assert.ok((s.roadX-s.x)*s.nx+(s.roadZ-s.z)*s.nz>0)
 assert.ok(!index.blocked(s.roadX,s.roadZ,1))
 assert.ok(index.clearance(s.roadX,s.roadZ)<-2.8)
 if(s.stall)assert.ok(index.clearance(s.x+s.nx*s.stall,s.z+s.nz*s.stall)>1.5)
}
const mosque=data.landmarks.find(p=>p.kind==='mosque')
if(mosque){
 assert.ok(index.sanctuary(mosque.x,mosque.z))
 assert.ok(!index.blocked(mosque.x,mosque.z))
}
assert.ok(!index.blocked(...data.spawn.slice(0,2)))
const house=index.buildings.find(b=>b.collision!==false&&contains(b.points,b.x,b.z))
assert.ok(house&&index.blocked(house.x,house.z))
assert.ok(!index.clear(house.x,house.z,.55))
const server=await createServer({configFile:false,cacheDir:'.local-tools/habitat-vite',
 server:{host:'127.0.0.1',port:4278,hmr:false,watch:null},optimizeDeps:{entries:['habitat.js','earth.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:960,height:555}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,440))})
 await p.route('**/habitat-lab',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await p.goto(server.resolvedUrls.local[0]+'habitat-lab',{waitUntil:'networkidle'})
 await p.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {customModels}=await import('/landmarkModels.js')
   const {outdoorSites}=await import('/outdoorSites.js')
   const {neighborhood}=await import('/habitatIndex.js')
   const {loadGeo}=await import('/geo.js')
   const index=neighborhood(await loadGeo())
   const site=index.landmarks.find(s=>s.kind==='playground')
   const {x,z}=site
   Object.assign(site,{model:'assets/landmarks/test.gltf',lod:[4,12],scale:1.7,rotation:.7})
   const scene=new T.Group(),fallback=outdoorSites(index,()=>0)
   const url='data:model/gltf+json,'+encodeURIComponent(JSON.stringify({
     asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'anchor'}]
   }))
   let count=0
   const models=customModels(scene,{landmarks:[site],buildings:[]},()=>2,()=>count++,{['./'+site.model]:url})
   const occupied=()=>fallback.occupied(x,z,.4,true,models.active)
   models.update(x+30,z)
   if(!occupied()||scene.children.length)throw Error('Expected a distant procedural site')
   models.update(x,z)
   for(let i=0;i<100&&!models.active.size;i++)await new Promise(resolve=>setTimeout(resolve,10))
   const model=scene.children[0]
   if(!model||occupied()||count!==1||model.scale.x!==1.7||model.position.y!==2||model.rotation.y!==.7)
     throw Error('Failed to replace public site with embedded glTF')
   models.update(x+30,z)
   if(!occupied()||count!==2||scene.children.length||models.active.size)throw Error('Lost fallback after model eviction')
   models.dispose()
   const invalid=customModels(scene,{landmarks:[site],buildings:[]},()=>0,()=>count++,{['./'+site.model]:'data:model/gltf+json,%7B%7D'})
   invalid.update(x,z)
   await new Promise(done=>setTimeout(done,100))
   if(!occupied()||scene.children.length||invalid.active.size)throw Error('An invalid glTF hid its fallback')
   invalid.dispose();fallback.dispose()
 })
 await p.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {loadGeo,crop,height}=await import('/geo.js')
   const {createEarth}=await import('/earth.js')
   const {createHabitat}=await import('/habitat.js')
   const geo=await loadGeo()
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(innerWidth,innerHeight)
   document.body.append(renderer.domElement)
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.1,2100)
   const cfg={graphics:1,season:'spring',hour:16,weather:'clear'}
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
   const layer=createHabitat(scene,geo,height,crop)
   const {islands}=await import('/streetFurniture.js')
   for(const island of islands(geo.roads)){
     if(!layer.blocked(island.x,island.z,.3))throw Error('Missing median collision')
   }
   const earth=createEarth(scene,cfg,layer.shops)
   for(const s of layer.shops){
     if(layer.blocked(s.roadX,s.roadZ,1))throw Error('Store access point is blocked')
     if(s.stall&&!layer.blocked(s.x+s.nx*s.stall,s.z+s.nz*s.stall,.3))throw Error('Missing stall collision')
   }
   window.capture=([x,z,X,Z,y,dy=3,hour=16,season='spring'])=>{
     Object.assign(cfg,{hour,season})
     camera.position.set(x,height(x,z)+y,z)
     camera.lookAt(X,height(X,Z)+dy,Z)
     const a=Math.atan2(x-X,z-Z)
     earth.update(camera,{x,z,a,v:19},.016,cfg)
     const t=performance.now()
     let frames=0
     do{
       layer.update(x,z,a,1,season,.016,hour>18?0:1)
       frames++
     }while(layer.stats().pending&&frames<100)
     const load=Math.round(performance.now()-t)
     renderer.render(scene,camera)
     const calls=renderer.info.render.calls
     const triangles=renderer.info.render.triangles
     const plants=[]
     const grounds=[]
     scene.getObjectByName('Village exteriors').traverse(m=>{
       if(m.name==='Public grounds'){
         grounds.push(...m.userData.sites)
         for(const attr of Object.values(m.geometry.attributes))if(!attr.array.every(Number.isFinite))throw Error('Invalid landmark geometry')
       }
       if(m.name==='Village shopfronts'&&!m.geometry.attributes.position.array.every(Number.isFinite))throw Error('Invalid storefront geometry')
       if(!m.isInstancedMesh||!m.name.match(/^(pine|olive|bush|stalk|rock)/))return
       const arr=m.instanceMatrix.array
       for(let k=0;k<m.count;k++){
         if(!Number.isFinite(arr[16*k+13]))throw Error('Invalid vegetation height')
         const x=arr[16*k+12],z=arr[16*k+14]
         if(layer.blocked(x,z,.4)||layer.sanctuary(x,z,.4))throw Error('Vegetation intersects a collider at '+x+','+z)
         if(!m.name.startsWith('stalk'))plants.push([x,z])
       }
     })
     return {...layer.stats(),calls,triangles,load,plants,grounds,shopVisible:!!scene.getObjectByName('Village shopfronts')}
   }
   window.cleanup=()=>{
     layer.dispose()
     earth.dispose()
     renderer.render(scene,camera)
     const cache={...renderer.info.memory}
     renderer.dispose()
     return {cache,after:{...renderer.info.memory}}
   }
 })
 for(const [name,view] of Object.entries({
   spawn:[0,-26.43,43,-26.43,2.2],mosque:[9,21,41,35,14,10],
   bakery:[2,-24.6,4,-30.2,2,1.6],produce:[13,-26.43,17,-7.4,2,1.72],coffee:[40,-18.4,44,-25.1,1.7,1.6,20],
   street:[12,33,41,35,1.78,5,20],school:[-90,190,-45,184,9,2],
   court:[-54,230,-38,230,3.3,1.7],pitch:[483,-175,530,-239,16,1],
   gate:[-42,130,-41,139,2.1,2.5],park:[661,-251,663,-238,2.3,2.3],
   playground:[650,-235,643,-224,3.5,1.5],
   fields:[-232,-941,289,-1063,21,4,15,'summer'],farm:[225,-1033,277,-1068,14,2,15,'spring'],
   return:[0,-26.43,43,-26.43,2.2]
 })){
   const {plants,...result}=await p.evaluate(v=>window.capture(v),view)
   console.log(name,result,plants.length)
   assert.equal(result.pending,0)
   if(['spawn','bakery','produce','coffee','return'].includes(name))assert.ok(result.shopVisible)
   const kind=({court:'pitch',pitch:'pitch',gate:'school',park:'park',playground:'playground'})[name]
   if(kind)assert.ok(index.landmarks.some(l=>l.kind===kind&&result.grounds.includes(l.id)))
   assert.ok(result.near<16&&result.cells<64&&result.pooled<=16)
   if(name==='return')assert.ok(result.unloaded>0)
   for(const [x,z] of plants){
     assert.ok(index.clearance(x,z)>.49)
     assert.ok(!courts.some(l=>contains(l.points,x,z)))
   }
   await p.screenshot({path:'tools/habitat-'+name+'.jpg',quality:90})
 }
 const memory=await p.evaluate(()=>window.cleanup())
 console.log('After disposal',memory)
 assert.deepEqual(errors,[])
 // WebGLRenderer may retain the environment's PMREM target until disposed.
 assert.ok(memory.cache.geometries<=1&&memory.cache.textures<=2)
 assert.equal(memory.after.geometries,0)
 assert.equal(memory.after.textures,0)
}finally{await browser.close();await server.close()}
