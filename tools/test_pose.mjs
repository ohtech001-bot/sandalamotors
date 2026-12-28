// Browser geometry check against the GLB imports and each procedural frame.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({cacheDir:'.local-tools/pose-vite',configFile:false,server:{host:'127.0.0.1',port:4232}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:960,height:540}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 page.setDefaultTimeout(65000)
 await page.route('**/pose-lab',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'pose-lab',{waitUntil:'networkidle'})
 const reports=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {bike}=await import('/bike.js'),{pose}=await import('/graphics.js')
   const {bikes}=await import('/data.js')
   const {prepareBikes,realBike}=await import('/superbike.js')
   await prepareBikes()
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(innerWidth,innerHeight)
   document.body.append(renderer.domElement)
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,innerWidth/innerHeight,.05,20)
   scene.background=new T.Color(0x354456)
   scene.environment=await new T.TextureLoader().loadAsync('/horizon.png')
   scene.environment.mapping=T.EquirectangularReflectionMapping
   scene.environment.colorSpace=T.SRGBColorSpace
   const sun=new T.DirectionalLight(0xffdec0,2.7)
   sun.position.set(2,4,3)
   scene.add(sun,new T.HemisphereLight(0xcce4ff,0x8c9ebe,1.5))
   camera.position.set(3.6,1.21,.33);camera.lookAt(0,.84,-.72)
   const frames=[0,11,54,13,31,37,46,73,89]
   const reports=[]
   for(const id of frames)for(const simple of [false,true]){
     const model=realBike(id,null,0,4,{simple})||bike(id,null,0,4,{simple})
     const {g,wheels:[rear,front],rig,rider}=model
     function expect(check,label){
       if(!check)throw Error(bikes[id].name+' simple='+simple+' '+label)
     }
     expect(rig.links.some(l=>l.front)&&rig.links.some(l=>l.rear),'missing suspension link')
     const p={frontTravel:.05,rearTravel:-.03,frontSpin:-1.2,rearSpin:2.1,v:24,tilt:0,lean:0,riderLean:.2,acceleration:-11}
     function position(tilt){
       g.position.set(0,0,0)
       pose(model,{...p,tilt})
       g.updateMatrixWorld(true)
     }
     position(0)
     const vec=rear.position.clone()
     const clearance=wheel=>wheel.getWorldPosition(vec).y-wheel.userData.radius
     expect(Math.abs(clearance(rear))<.001&&Math.abs(clearance(front))<.001,'wheel floating on brake dive')
     expect(Math.abs(front.rotation.x*front.userData.radius-1.2)<1e-6&&Math.abs(rear.rotation.x*rear.userData.radius+2.1)<1e-6,'rotation')
     const {seat,bar,reach,gripZ}=rider.userData.fit
     let hands=0,helmet=0
     const rest=vec.clone()
     rider.traverse(mesh=>{
       if(!mesh.isMesh)return
       const pos=mesh.geometry.attributes.position
       for(let i=0;i<pos.count;i++){
         rest.fromBufferAttribute(pos,i)
         mesh.getVertexPosition(i,vec)
         if(Math.hypot(Math.abs(rest.x)-reach,rest.y-bar,rest.z-gripZ)<.1){
           expect(rest.distanceTo(vec)<.001,'hand off bar')
           hands++
         }
         if(rest.y>seat+.55&&vec.x<rest.x-.07)helmet++
       }
     })
     expect(hands>0&&helmet>0,'independent body lean')
     position(.64)
     expect(Math.abs(clearance(rear))<.001&&clearance(front)>.5,'wheelie pivot')
     position(-.32)
     expect(Math.abs(clearance(front))<.001&&clearance(rear)>.24,'stoppie pivot')
     position(0)
     scene.add(g);renderer.render(scene,camera);scene.remove(g)
     expect(rig.pilot.skeleton.boneTexture?.isDataTexture,'GPU skeleton was not uploaded')
     reports.push([bikes[id].name,simple,rig.links.length])
     g.traverse(mesh=>{if(mesh.isMesh){mesh.material.dispose();mesh.geometry.dispose()}})
     expect(!rig.pilot.skeleton.boneTexture,'GPU skeleton was not released')
   }
   const test=realBike(0)
   pose(test,{frontTravel:.055,rearTravel:-.022,riderLean:.1,acceleration:-13})
   scene.add(test.g);renderer.render(scene,camera)
   window.bankShot=()=>{
     camera.position.set(-2.22,1.36,-4.7);camera.lookAt(-.45,.7,-.73)
     test.g.position.set(0,0,0)
     pose(test,{frontTravel:.038,rearTravel:.015,riderLean:.19,lean:.68,yawRate:.28,v:36,forkYaw:-.037,acceleration:-7})
     renderer.render(scene,camera)
   }
   return reports
 })
 console.log('Pose checks passed',reports)
 await page.screenshot({path:'tools/pose-brake.jpg',quality:89})
 await page.evaluate(()=>window.bankShot())
 await page.screenshot({path:'tools/pose-bank.jpg',quality:94})
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 await server.close()
}
