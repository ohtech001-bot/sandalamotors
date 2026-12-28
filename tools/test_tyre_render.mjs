import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Exercise production wake shaders against real WebGL and confirm each
// particle family reaches the framebuffer before retiring both GPU buffers.
const server=await createServer({configFile:false,cacheDir:'.local-tools/wake-vite',
 optimizeDeps:{entries:['roadWake.js']},server:{host:'127.0.0.1',port:4268,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,2000))})
 await page.route('**/wake-lab',r=>r.fulfill({contentType:'text/html',
   body:'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'wake-lab')
 await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {roadWake}=await import('/roadWake.js')
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   renderer.setSize(844,390)
   document.body.append(renderer.domElement)
   const gl=renderer.getContext()
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(49,844/390,.05,50)
   cam.position.set(1,1.36,4.5)
   cam.lookAt(0,.48,0)
   const wake=roadWake(scene)
   const p={x:0,z:0,a:0,v:13,surface:'dirt'}
   const options={hour:9,graphics:1}
   const pixels=new Uint8Array(844*390*4)
   function draw(){
     renderer.render(scene,cam)
     gl.readPixels(0,0,844,390,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
     let lit=0
     for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>15)lit++
     return {calls:renderer.info.render.calls,buffers:renderer.info.memory.geometries,lit}
   }
   window.sample=mode=>{
     wake.reset()
     if(mode==='dust'||mode==='spray'){
       options.weather=mode==='spray'?'rain':'clear'
       p.v=12
       for(let i=0;i<=48;i++){
         p.z=(48-i)*.2-2.3;wake.update(p,0,i/60,options)
       }
     }else if(mode==='hit'){
       p.z=0;p.v=0
       wake.hit(p,0,0,20,options);wake.update(p,0,.16,options)
     }else if(mode==='dispose')wake.dispose()
     return draw()
   }
 })
 for(const mode of ['dust','spray','hit','dispose']){
   const sample=await page.evaluate(m=>window.sample(m),mode)
   console.log(mode,sample)
   assert.deepEqual(errors,[])
   if(mode==='dispose')assert.deepEqual(sample,{calls:0,buffers:0,lit:0})
   else{
     assert.equal(sample.calls,mode==='hit'?2:1)
     assert.ok(sample.lit>30)
     await page.screenshot({path:'tools/wake-'+mode+'.jpg',quality:94})
   }
 }
}finally{await browser?.close();await server.close()}
