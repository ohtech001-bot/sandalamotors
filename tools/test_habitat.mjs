import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {neighborhood,contains} from '../habitatIndex.js'
import {integrateStreetData} from '../villageRoads.js'
import data from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
// Judge the planting against the streets that the game draws.
integrateStreetData(data,routes)
const index=neighborhood(data)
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
   const earth=createEarth(scene,cfg)
   const layer=createHabitat(scene,geo,height,crop)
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
     scene.getObjectByName('Village exteriors').traverse(m=>{
       if(!m.isInstancedMesh||!m.name.match(/^(pine|olive|bush|stalk|rock)/))return
       const arr=m.instanceMatrix.array
       for(let k=0;k<m.count;k++){
         if(!Number.isFinite(arr[16*k+13]))throw Error('Invalid vegetation height')
         const x=arr[16*k+12],z=arr[16*k+14]
         // The cypress walk inside the cemetery wall is planted on purpose.
         const rest=geo.village.cemetery
         if(Math.hypot(x-rest.x,z-rest.z)<Math.hypot(rest.w,rest.d))continue
         if(layer.buildingBlocked(x,z,.4)||layer.sanctuary(x,z,.4))throw Error('Vegetation intersects a building')
         if(!m.name.startsWith('stalk'))plants.push([x,z])
       }
     })
     return {...layer.stats(),calls,triangles,load,plants}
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
   street:[12,33,41,35,1.78,5,20],school:[-90,190,-45,184,9,2],
   court:[-54,230,-38,230,3.3,1.7],pitch:[483,-175,530,-239,16,1],
   fields:[-232,-941,289,-1063,21,4,15,'summer'],farm:[225,-1033,277,-1068,14,2,15,'spring'],
   return:[0,-26.43,43,-26.43,2.2]
 })){
   const {plants,...result}=await p.evaluate(v=>window.capture(v),view)
   console.log(name,result,plants.length)
   assert.equal(result.pending,0)
   assert.ok(result.near<16&&result.cells<64&&result.pooled<=16)
   if(name==='return')assert.ok(result.unloaded>0)
   for(const [x,z] of plants)assert.ok(index.clearance(x,z)>.49)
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
