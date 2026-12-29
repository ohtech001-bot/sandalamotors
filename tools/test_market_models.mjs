// WebGL model sheet. Exercise the actual skinned cyclist, geometry, lights
// and interior view, including low-detail versions used as display stock.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const server=await createServer({cacheDir:'.local-tools/market-art-vite',configFile:false,server:{host:'127.0.0.1',port:4274}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1440,height:1680}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,650))})
 page.setDefaultTimeout(65000)
 await page.route('**/fleet',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'fleet')
 const reports=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {createMarketModel,updateMarketModel}=await import('/marketModels.js')
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(innerWidth,innerHeight)
   document.body.append(renderer.domElement)
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1.5,.015,45)
   scene.background=new T.Color(0x8a929b)
   scene.environment=await new T.TextureLoader().loadAsync('/horizon.png')
   scene.environment.mapping=T.EquirectangularReflectionMapping
   scene.environment.colorSpace=T.SRGBColorSpace
   const sun=new T.DirectionalLight(0xffdec0,2.1)
   sun.position.set(5,8,-1)
   const floor=new T.Mesh(new T.PlaneGeometry(45,45),new T.MeshStandardMaterial({color:0x69737b}))
   floor.rotation.x=-Math.PI/2
   scene.add(sun,floor,new T.HemisphereLight(0xffffff,0x8290a1,.77))
   const profiles=['compact','sedan','ev','van','bicycle','ebike','kick'],reports=[]
   const colors=[0xbf3425,0xced9ef,0x17638c,0xd4d7d8,0xe67d25,0x447d95,0xa4c423]
   renderer.setScissorTest(true)
   for(const [i,shape] of profiles.entries()){
     const cycle=i>3
     for(const low of [false,true]){
       const g=createMarketModel(shape,colors[i],low,{reg:'SL-002951'})
       const info=g.userData
       scene.add(g)
       for(let frame=0;frame<12;frame++)updateMarketModel(g,{speed:6,brake:true,steer:.46,lights:true,dt:1/60,rider:cycle})
       let triangles=0,calls=0
       g.traverse(m=>{
         if(!m.isMesh)return
         for(const a of Object.values(m.geometry.attributes))if(!a.array.every(Number.isFinite))throw new Error(shape+' invalid vertex data')
         triangles+=m.geometry.index.count/3
         calls++
       })
       const slots=low?[15+i%3]:cycle?[i+8]:[i*3,i*3+1,i*3+2]
       for(const [j,index] of slots.entries()){
         const x=index%3*480,y=1400-Math.floor(index/3)*280
         renderer.setViewport(x,y,480,280)
         renderer.setScissor(x,y,480,280)
         camera.aspect=480/280
         camera.fov=j===2?84:31
         camera.updateProjectionMatrix()
         const scale=i===3?1.15:1
         if(j===2){
           camera.position.copy(info.eye)
           camera.lookAt(camera.position.x,camera.position.y-.41,-1.51)
         }else{
           if(cycle)camera.position.set(3.62,1.46,-1.27)
           else camera.position.set(3.95*scale,2*scale,(j?4.42:-4.42)*scale)
           camera.lookAt(0,cycle?.91:.74*scale,0)
         }
         renderer.render(scene,camera)
       }
       if(!low&&cycle){
         if(!info.rider.visible)throw new Error(shape+' missing rider')
         info.rider.traverse(m=>{if(m.isSkinnedMesh&&!m.skeleton.boneMatrices.every(Number.isFinite))throw new Error(shape+' invalid skeleton')})
         updateMarketModel(g,{rider:false})
         if(info.rider.visible)throw new Error(shape+' rider stays visible')
       }
       reports.push({shape,low,triangles,calls,wheels:info.wheels.length,roll:info.roll})
       scene.remove(g)
       g.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
     }
   }
   return reports
 })
 await mkdir('.local-tools/market-art',{recursive:true})
 await page.screenshot({path:'.local-tools/market-art/fleet.jpg',quality:93,clip:{x:0,y:0,width:1440,height:1400}})
 assert.deepEqual(errors,[])
 for(const {shape,low,triangles,calls,wheels,roll} of reports){
   assert.ok(roll<0,shape)
   assert.ok(triangles<90000&&calls<=12,shape)
   if(!low)assert.equal(wheels,['bicycle','ebike','kick'].includes(shape)?2:4)
 }
 console.table(reports)
}finally{
 await browser.close()
 await server.close()
}
