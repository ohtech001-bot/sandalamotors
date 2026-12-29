import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({cacheDir:'.local-tools/flight-vite',configFile:false,
 server:{host:'127.0.0.1',port:4359,hmr:false,watch:null},optimizeDeps:{entries:['flock.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1040,height:530}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))})
 await page.route('**/flight-lab',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'flight-lab',{waitUntil:'networkidle'})
 const frames=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {createFlock}=await import('/flock.js')
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,innerWidth/innerHeight,.02,300)
   scene.background=new T.Color(0x8cc7f1)
   const sun=new T.DirectionalLight(0xffeedc,2.9)
   sun.position.set(40,70,-8)
   const root=new T.Group(),update=createFlock(root,()=>0)
   scene.add(sun,root,new T.HemisphereLight(0xf3f8ff,0xb19c89,1.3))
   const renderer=new T.WebGLRenderer({antialias:true})
   renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping
   document.body.append(renderer.domElement)
   const rider={x:0,z:0,a:0},options={graphics:1,hour:10}
   const frame=(t,q,close=false)=>{
     options.graphics=q
     update(rider,t,options)
     const mesh=root.children[+!!q]
     if(close){
       const m=new T.Matrix4(),pt=new T.Vector3()
       mesh.getMatrixAt(0,m);pt.setFromMatrixPosition(m).add(mesh.position)
       cam.position.copy(pt).add(new T.Vector3(2.19,1.87,.93));cam.lookAt(pt)
     }else{cam.position.set(0,1.7,0);cam.lookAt(0,18,-56)}
     renderer.render(scene,cam)
     return [renderer.info.render.calls,renderer.info.render.triangles]
   }
   window.flyby=frame
   window.clearSky=()=>{
     root.traverse(o=>{if(o.isInstancedMesh){o.dispose();o.geometry.dispose();o.material.dispose()}})
     renderer.dispose()
     return [renderer.info.memory.geometries,renderer.info.memory.textures]
   }
   return [frame(0,0),frame(.09,2)]
 })
 assert.deepEqual(errors,[])
 for(const [calls,triangles] of frames)assert.ok(calls===1&&triangles>0)
 assert.ok(frames[0][1]<1000&&frames[1][1]<6500)
 for(const close of [false,true]){
   await page.evaluate(close=>window.flyby(close?.08:1.7,2,close),close)
   await page.screenshot({path:'tools/flock-'+(close?'plumage':'sky')+'.jpg',quality:95})
 }
 assert.deepEqual(await page.evaluate(()=>window.clearSky()),[0,0])
 assert.deepEqual(errors,[])
 console.log('PASS two tiers, [draws, triangles]',frames,'and resource disposal')
}finally{await browser.close();await server.close()}
