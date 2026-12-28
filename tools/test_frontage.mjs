import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

// Render the same house fronts at street height, with the normal terrain
// and storefront registration active, and compare saved collision answers.
const server=await createServer({cacheDir:'.local-tools/frontage-vite',configFile:false,
 server:{host:'127.0.0.1',port:4364,hmr:false,watch:null},optimizeDeps:{entries:['shopWindows.js','earth.js','habitat.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1120,height:584}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.route('**/housing-lab',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'housing-lab')
 await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {createEarth}=await import('/earth.js')
   const {createHabitat}=await import('/habitat.js')
   const {loadGeo,height,crop}=await import('/geo.js')
   const {createNetwork}=await import('/wayfinding.js')
   const {createShops}=await import('/shopWindows.js')
   const {itinerary}=await import('/expedition.js')
   const {streetStops}=await import('/streetStops.js')
   const {entryScenery}=await import('/entryScenery.js')
   const {inbound,islandBlocked}=await import('/villageRoads.js')
   const {onLine}=await import('/wayfinding.js')
   const geo=await loadGeo(),scene=new T.Scene(),cam=new T.PerspectiveCamera(56,innerWidth/innerHeight,.045,1300)
   const net=createNetwork(geo),options={hour:9,season:'spring',graphics:1,weather:'clear'}
   const habitat=createHabitat(scene,geo,height,crop),earth=createEarth(scene,options)
   const blocked=net.nodes.map(q=>habitat.blocked(q.x,q.z))
   const shops=createShops(scene,geo,height,habitat,net)
   const route=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r))
   const local=streetStops(scene,geo,height,habitat,net,route)
   const scenery=entryScenery(scene,geo,height,habitat,net,local)
   const start=inbound(geo,net),path=net.route(start.x,start.z,route.start)
   if(scenery.markers.length!==2||scenery.markers.some(p=>net.contact(p.x,p.z)))throw Error('Check entry signs')
   for(let d=2;d<path.meters;d+=.5){
     const v=onLine(path.points,d),{edge}=net.contact(v.x,v.z)
     const off=edge.road.oneway||edge.r<2.6?0:Math.min(1.55,edge.r*.46)
     const x=v.x+off*Math.cos(v.a),z=v.z-off*Math.sin(v.a)
     if(!net.contact(x,z)||scenery.blocked(x,z)||local.blocked(x,z,.45)||habitat.blocked(x,z,.65)||
        islandBlocked(geo.village.circles,x,z)||habitat.sanctuary(x,z,.95))throw Error('Approach blocked at '+d)
   }
   const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
   renderer.shadowMap.enabled=true
   renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement)
   window.frame=async([x,z,X,Z,h,target,hour=9,graphics=1])=>{
     options.hour=hour;options.graphics=graphics
     const p={x,z,a:Math.atan2(x-X,z-Z)}
     cam.position.set(x,height(x,z)+h,z)
     cam.lookAt(X,height(X,Z)+target,Z)
     do{
       habitat.update(x,z,p.a,graphics,'spring',.02,1)
     }while(habitat.stats().pending)
     scene.getObjectByName('Village exteriors').traverse(m=>{
       if(!m.isInstancedMesh||!/^(olive|pine|bush|stalk|rock)/.test(m.name))return
       const data=m.instanceMatrix.array
       for(let i=0;i<m.count;i++)for(const shop of shops.places){
         const dx=data[16*i+12]-shop.x,dz=data[16*i+14]-shop.z
         const depth=dx*shop.nx+dz*shop.nz
         if(depth<(shop.standalone?-4.5:0)||depth>Math.min(12,shop.clearance))continue
         if(Math.abs(dx*shop.nz-dz*shop.nx)<shop.width/2+.5)throw Error('Plant in storefront '+shop.id)
       }
     })
     for(let i=0;i<2;i++){
       earth.update(cam,p,.02,options);shops.update(p,options);scenery.update(p,graphics)
       renderer.render(scene,cam)
       await new Promise(r=>requestAnimationFrame(r))
     }
     return renderer.info.render
   }
   window.release=()=>{
     const same=net.nodes.every((q,i)=>blocked[i]===habitat.blocked(q.x,q.z))
     scenery.dispose();local.dispose();shops.dispose();habitat.dispose();earth.dispose();renderer.dispose()
     return {same,...renderer.info.memory}
   }
 })
 for(const [name,view] of Object.entries({
   circle:[-482,-296,-431,-335,19,2,10,2],
   inbound:[-428,-324,-383,-305,1.86,1.5,9,2],
   street:[0,-26.43,43,-26.43,1.9,3,9,0],
   homes:[-142,101,-142,87,2.75,4.7,12],
   gate:[-205,-42,-191,-36,2,3.2,17],
   lane:[-182,-127.4,-194,-136,1.86,2.8,15],
   court:[13.3,244.3,23,245,2.35,3,11],
   mosque:[9,21,41,35,13,9,15,2],
   school:[-90,190,-45,184,5.5,2,11,2],
   roofs:[-118,121,-151,82,22,6,8,2],
   market:[-3,-23,16,-27,2.1,2.1,9]
 })){
   const {calls,triangles}=await page.evaluate(v=>window.frame(v),view)
   console.log(name,calls,triangles)
   await page.screenshot({path:'tools/village-'+name+'.jpg',quality:91})
 }
 assert.deepEqual(await page.evaluate(()=>window.release()),{same:true,geometries:0,textures:0})
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
