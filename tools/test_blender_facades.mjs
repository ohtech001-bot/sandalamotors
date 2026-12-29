import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Run after plan_houses.mjs and the Blender export. Match each module to
// its surveyed wall, independent of the order in which tiles are streamed.
const survey=JSON.parse(readFileSync('.local-tools/house-survey.json','utf8'))
const {houses,names}=JSON.parse(readFileSync('assets/masonry/layout.json','utf8'))
const modules=['EntryArc','EntryModern','EntryClassic','LoggiaArc','LoggiaModern','LoggiaClassic']
const targets=[]
assert.equal(Object.keys(houses).length,survey.length)
for(const house of survey){
 const layout=houses[house.id]
 assert.equal(layout?.length,house.sides.length,'Missing wall for '+house.id)
 for(const [side,slots] of layout.entries()){
   if(!slots)continue
   const {x,z,dx,dz,bays,size,clear,length}=house.sides[side]
   assert.equal(slots.length,house.floors*bays)
   for(let i=0;i<slots.length;i++){
     const name=names[slots.charCodeAt(i)-65]
     if(slots[i]==='~')assert.ok(i%bays>0&&names[slots.charCodeAt(i-1)-65]?.startsWith('Loggia'))
     else if(slots[i]==='.')assert.ok(house.sides[side].store&&i<bays)
     else assert.ok(name,'Unrecognized Blender prototype')
     if(!modules.includes(name))continue
     const floor=Math.floor(i/bays),j=i%bays
     const span=slots[i+1]==='~'?2:1
     assert.ok(floor<house.floors&&j+span<=bays,'Bad bay in '+house.id)
     const u=(j+span/2)*size
     const row=slots.slice(bays,2*bays)
     const paired=[...row].some(s=>names[s.charCodeAt(0)-65]?.startsWith('Loggia'))
     targets.push({id:house.id,name,x:x+dx*u,z:z+dz*u,nx:dz,nz:-dx,
       base:house.base+floor*house.step,step:house.step,size,clear,floor,
       main:side===house.front,paired,length,offset:length/2-u})
   }
 }
}
for(const name of modules)assert.ok(targets.some(t=>t.name===name),'Missing module '+name)

const server=await createServer({cacheDir:'.local-tools/blender-facades-vite',configFile:false,
 server:{host:'127.0.0.1',port:4369,hmr:false,watch:null},
 optimizeDeps:{entries:['shopWindows.js','earth.js','habitat.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1360,height:768}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.route('**/blender-lab',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'blender-lab')
 await page.evaluate(async candidates=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {createEarth}=await import('/earth.js')
   const {sunVector}=await import('/earthSky.js')
   const {createHabitat}=await import('/habitat.js')
   const {loadGeo,height,crop}=await import('/geo.js')
   const {createNetwork}=await import('/wayfinding.js')
   const {createShops}=await import('/shopWindows.js')
   const {itinerary}=await import('/expedition.js')
   const {streetStops}=await import('/streetStops.js')
   const {entryScenery}=await import('/entryScenery.js')
   const geo=await loadGeo(),net=createNetwork(geo)
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,innerWidth/innerHeight,.045,1300)
   const options={hour:9,season:'spring',graphics:2,weather:'clear'}
   const habitat=createHabitat(scene,geo,height,crop),earth=createEarth(scene,options)
   const shops=createShops(scene,geo,height,habitat,net)
   const route=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r))
   const local=streetStops(scene,geo,height,habitat,net,route)
   const scenery=entryScenery(scene,geo,height,habitat,net,local)
   const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
   renderer.shadowMap.enabled=true
   renderer.shadowMap.type=T.PCFShadowMap
   renderer.setSize(innerWidth,innerHeight)
   document.body.append(renderer.domElement)

   // Choose open views from the actual road. Prefer a front-lit building,
   // a modest grade, and no deep garden obscuring a ground-floor detail.
   const used=new Set()
   function choose(label){
     const wide=label==='street'||label==='corner'
     let best
     for(const t of candidates){
       if(wide?!t.name.startsWith('Entry'):t.name!==label)continue
       const hour=t.nx>0?9.1:15.1
       const sun=sunVector(hour,options.season,new T.Vector3())
       const light=t.nx*sun.x+t.nz*sun.z
       const ideal=wide?8.7:t.floor?6.8:4.7
       const slide=wide?Math.min(1.96,Math.max(-1.96,t.offset))*.8:0
       const X=t.x-t.nz*slide,Z=t.z+t.nx*slide
       const slants=label==='corner'?[.78,-.78]:wide?[0,.16,-.16]:[.18,-.18,0]
       for(const slope of slants)for(const d of [ideal,ideal-.96,ideal+.96,ideal-1.85,ideal+2.2,ideal+3.4]){
         const x=X+d*(t.nx-slope*t.nz),z=Z+d*(t.nz+slope*t.nx)
         const street=net.contact(x,z)
         if(wide&&!street)continue
         const score=light*7+(street?4:0)+(t.main?1:0)-(used.has(t.id)?4:0)+
           (wide&&t.paired?4:0)-Math.abs(d-ideal)*.5-Math.abs(t.size-3.4)*2-
           Math.abs(t.clear-.2)*.34-Math.abs(t.floor-1)*.3-Math.hypot(x,z)*.002
         if(best&&score<=best.score)continue
         if(habitat.blocked(x,z,.65)||habitat.sanctuary(x,z,.8)||local.blocked(x,z,.5)||
            scenery.blocked(x,z)||shops.blocked(x,z,.5))continue
         let hidden=false
         for(let k=.7;k<d;k+=.65){
           const a=t.x+(x-t.x)*k/d,b=t.z+(z-t.z)*k/d
           if(habitat.blocked(a,b,.18)||shops.blocked(a,b,.27)){hidden=true;break}
         }
         if(hidden)continue
         const y=height(x,z)+(wide?1.79:t.floor?2.79:1.61)
         const Y=t.base+t.step*(wide?.96:.51)
         if(Math.abs(Y-y)>d*.86)continue
         const distance=Math.hypot(X-x,Y-y,Z-z)
         const frameHeight=t.step*(wide?2.73:t.floor?1.53:1.38)
         const fov=2*Math.atan(frameHeight/(2*distance))*180/Math.PI
         best={score,t,hour,x,y,z,X,Y,Z,fov}
       }
     }
     if(!best)throw Error('No unobstructed camera for '+label)
     used.add(best.t.id)
     return best
   }

   // A mesh in another cell with the same name must not make a missing
   // facade pass. Check the instance against the requested survey bay.
   function instances(t){
     const target=new T.Vector3(t.x,t.base+t.step*.5,t.z)
     const matrix=new T.Matrix4(),box=new T.Box3()
     let count=0
     scene.traverseVisible(m=>{
       if(m.name!=='Blender '+t.name||!m.isInstancedMesh||!m.geometry.attributes.position?.count)return
       if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
       for(let i=0;i<m.count;i++){
         m.getMatrixAt(i,matrix)
         matrix.premultiply(m.matrixWorld)
         box.copy(m.geometry.boundingBox).applyMatrix4(matrix)
         if(box.distanceToPoint(target)<.42)count++
       }
     })
     return count
   }

   window.capture=async label=>{
     const {t,hour,x,y,z,X,Y,Z,fov}=choose(label)
     options.hour=hour
     const p={x,z,a:Math.atan2(x-X,z-Z)}
     cam.position.set(x,y,z);cam.lookAt(X,Y,Z)
     cam.fov=fov;cam.updateProjectionMatrix()
     const deadline=performance.now()+20000
     for(;;){
       habitat.update(x,z,p.a,options.graphics,options.season,.016,1)
       if(!habitat.stats().pending){
         scene.updateMatrixWorld(true)
         if(instances(t))break
         await new Promise(resolve=>setTimeout(resolve,70))
       }
       if(performance.now()>deadline)throw Error('Missing Blender '+t.name+' at '+t.id)
     }
     for(let frame=0;frame<3;frame++){
       earth.update(cam,p,.016,options);shops.update(p,options);scenery.update(p,options.graphics)
       renderer.render(scene,cam)
       await new Promise(resolve=>requestAnimationFrame(resolve))
     }
     return {name:t.name,id:t.id,count:instances(t),calls:renderer.info.render.calls,
       triangles:renderer.info.render.triangles,x,z,hour}
   }
   window.release=()=>{
     scenery.dispose();local.dispose();shops.dispose();habitat.dispose();earth.dispose();renderer.dispose()
     return {...renderer.info.memory}
   }
 },targets)
 for(const label of [...modules,'street','corner']){
   const result=await page.evaluate(s=>window.capture(s),label)
   assert.ok(result.count>0&&result.triangles>0,'No visible instance for '+label)
   console.log(label,result)
   await page.screenshot({path:'tools/blender-'+label+'.jpg',quality:94})
 }
 assert.deepEqual(await page.evaluate(()=>window.release()),{geometries:0,textures:0})
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 await server.close()
}
