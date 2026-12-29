import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({cacheDir:'.local-tools/storm-vite',configFile:false,
 optimizeDeps:{entries:['earthSky.js']},server:{host:'127.0.0.1',port:4357,hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const p=await browser.newPage({viewport:{width:920,height:420}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1500))})
 await p.route('**/sky-lab',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await p.goto(server.resolvedUrls.local[0]+'sky-lab')
 await p.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {valleySky}=await import('/earthSky.js')
   const {weatherBackdrop}=await import('/atmosphere.js')
   const {loadGeo}=await import('/geo.js')
   const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
   renderer.setSize(innerWidth,innerHeight)
   document.body.append(renderer.domElement)
   const {spawn:[x,z,a]}=await loadGeo(),player={x,z,a}
   const camera=new T.PerspectiveCamera(43,innerWidth/innerHeight,.04,1400)
   camera.position.set(x,4,z)
   camera.lookAt(x-Math.sin(a),4.315,z-Math.cos(a))
   window.skyScene=async graphics=>{
     const scene=new T.Scene(),group=new T.Group()
     scene.add(group)
     const sky=valleySky(scene,group,{graphics})
     if(!scene.environment.image)await new Promise((resolve,reject)=>{
       const start=performance.now()
       const id=setInterval(()=>{
         if(performance.now()-start>8000){clearInterval(id);reject(new Error('Sky texture failed to load'))}
         if(scene.environment.image){clearInterval(id);resolve()}
       },20)
     })
     window.renderSky=([hour,weather,dt,reduceMotion])=>{
       sky.update(player,dt,{hour,weather,reduceMotion})
       renderer.render(scene,camera)
       return group.children.find(o=>o.material?.uniforms?.strikeMask).material.uniforms.strikeMask.value.length()
     }
     window.releaseSky=()=>{
       sky.dispose()
       return renderer.info.memory
     }
   }
   window.raceSky=()=>{
     const scene=new T.Scene(),group=new T.Group(),sun=new T.DirectionalLight()
     scene.add(group)
     scene.fog=new T.FogExp2()
     const update=weatherBackdrop(group,null,new T.HemisphereLight(),sun,new T.Vector3())
     const masks=[]
     for(const [mode,t,reduce] of [['cycle',2],['rain',3.2],['rain',3.3,true],['cycle',39]]){
       update(mode,t,reduce,a)
       renderer.render(scene,camera)
       masks.push(group.children[0].material.uniforms.strikeMask.value.length())
     }
     group.children[0].material.dispose()
     group.children[0].geometry.dispose()
     return {masks,textures:renderer.info.memory.textures}
   }
 })
 const render=(hour,mode,dt=0,reduced=false)=>p.evaluate(args=>window.renderSky(args),[hour,mode,dt,reduced])
 const snap=name=>p.screenshot({path:'tools/volume-'+name+'.jpg',quality:93})
 for(const quality of [0,1,2,3]){
   await p.evaluate(g=>window.skyScene(g),quality)
   assert.equal(await render(9,'clear'),0)
   await snap('sun-'+quality)
   if(quality===2){
     await render(17.5,'cloudy')
     await snap('cloudy')
     await render(21,'clear')
     await snap('night')
   }
   assert.equal(await render(12,'rain',2),0)
   assert.equal(await render(12,'rain',1.2),1)
   await snap('strike-'+quality)
   assert.equal(await render(12,'rain',.2,true),0)
   assert.equal(await render(12,'clear'),0)
   assert.deepEqual(errors,[])
   const memory=await p.evaluate(()=>window.releaseSky())
   assert.equal(memory.textures,0)
   assert.equal(memory.geometries,0)
 }
 assert.deepEqual(await p.evaluate(()=>window.raceSky()),{masks:[0,1,0,0],textures:0})
 assert.deepEqual(errors,[])
 console.log('Volume shader, storm onset, reduced motion and disposal passed in all four presets and race sky')
}finally{await browser.close();await server.close()}
