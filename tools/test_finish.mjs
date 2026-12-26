// Inspect local rendering from the chase camera and evaluate model costs.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const vite=await createServer({cacheDir:'.local-tools/finish-vite',configFile:false,
 server:{host:'127.0.0.1',port:4257,hmr:false,watch:null},optimizeDeps:{entries:['superbike.js']}})
await vite.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:680}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450))})
 await page.route('**/finish-lab',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(vite.resolvedUrls.local[0]+'finish-lab',{waitUntil:'networkidle'})
 await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js')
  const {bike}=await import('/bike.js'),{pose}=await import('/graphics.js')
  const {prepareBikes,realBike}=await import('/superbike.js')
  await prepareBikes()
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight)
  document.body.append(renderer.domElement)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.05,20)
  scene.background=new T.Color(0x4b5868)
  scene.environment=await new T.TextureLoader().loadAsync('/horizon.png')
  scene.environment.mapping=T.EquirectangularReflectionMapping
  scene.environment.colorSpace=T.SRGBColorSpace
  const sun=new T.DirectionalLight(0xffdec0,2.7)
  sun.position.set(2,4,3)
  scene.add(sun,new T.HemisphereLight(0xcce4ff,0x8c9ebe,1.5))
  let current
  window.release=()=>{
    if(!current)return
    scene.remove(current.g)
    current.g.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
    current=null
  }
  window.bikeShot=([id,angle,simple,helmet,suit])=>{
    window.release()
    current=realBike(id,null,helmet,suit,{simple})||bike(id,null,helmet,suit,{simple})
    const {g}=current
    const maps=[]
    current.rider.traverse(o=>{
      if(!o.isMesh||!o.material.map)return
      const {position,uv}=o.geometry.attributes
      if(!uv||uv.count!==position.count||!uv.array.every(Number.isFinite))throw Error('Invalid suit UVs')
      maps.push(o.material.map)
    })
    if(simple?maps.length:maps.length!==2||maps[0]!==maps[1])throw Error('Unexpected rider texture count')
    scene.add(g)
    pose(current,{v:17,riderLean:0,lean:0})
    const close=angle===1
    camera.position.set(...(close?[.06,1.85,1.65]:angle===0?[.04,1.42,2.77]:angle===2?[2.14,1.48,2.23]:[3.48,1.07,-.427]))
    camera.lookAt(0,close?1.02:.8,close?-.48:-.54)
    renderer.render(scene,camera)
    return [id,angle,simple,renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.textures]
  }
 })
 for(const [id,angle,simple=false,helmet=0,suit=4] of [[0,0],[0,1],[138,2],[140,0],[140,3],[139,2],[141,2,false,2,6],[0,0,true]]){
   const stats=await page.evaluate(p=>window.bikeShot(p),[id,angle,simple,helmet,suit])
   console.log(stats.join(' '))
   assert.ok(stats[3]<=(simple?8:40))
   assert.ok(stats[4]<=(simple?12000:116000))
   await page.screenshot({path:'tools/finish-'+id+'-'+angle+(simple?'-simple':'')+'.jpg',quality:91})
 }
 await page.evaluate(()=>window.release())
 assert.deepEqual(errors,[])
}finally{await browser.close();await vite.close()}
