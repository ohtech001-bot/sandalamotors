import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {shutterWeight} from '../rideLens.js'

assert.equal(shutterWeight(42,.016,true,true),0)
assert.equal(shutterWeight(42,.016,false,false),0)
assert.equal(shutterWeight(42,.2,true,false),0)
assert.equal(shutterWeight(0,.016,true,false),0)
assert.ok(shutterWeight(42,.016,true,false)>shutterWeight(12,.016,true,false))

const server=await createServer({cacheDir:'.local-tools/lens-vite',configFile:false,
 server:{host:'127.0.0.1',port:4378,hmr:false,watch:null},optimizeDeps:{entries:['rideLens.js','graphics.js','bikeLight.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:720,height:392}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1050))})
 await page.route('**/lens-lab',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'}))
 await page.goto(server.resolvedUrls.local[0]+'lens-lab')
 const results=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {graphics}=await import('/graphics.js'),{createRideLens}=await import('/rideLens.js')
   const {bikeLight}=await import('/bikeLight.js')
   const renderer=graphics(),gl=renderer.getContext(),s=new T.Scene()
   const cam=new T.PerspectiveCamera(56,720/392,.08,400)
   cam.position.set(0,1.48,3)
   const lamp=new T.SpotLight(0xffeccc,0,26,.41)
   lamp.position.set(0,1,-1);lamp.target.position.set(0,.27,-12)
   const sun=new T.DirectionalLight(0xffcf93,2)
   sun.position.set(-3,6,-7)
   sun.castShadow=true;sun.shadow.mapSize.set(256,256)
   s.add(sun,sun.target,lamp,lamp.target,new T.HemisphereLight(0xdbeef7,0xcebdab,.56))
   s.background=new T.Color(0x496895)
   const lens=createRideLens(renderer,sun,lamp),shade=bikeLight(s,sun,()=>0)
   const geometry=new T.BoxGeometry()
   const material=new T.MeshStandardMaterial({color:0x969899,roughness:.83})
   const curb=new T.InstancedMesh(geometry,material,41)
   curb.setMatrixAt(0,new T.Matrix4().makeScale(56,.05,86).setPosition(0,-.025,-24))
   for(let i=0;i<40;i++)curb.setMatrixAt(i+1,new T.Matrix4().makeScale(.47,3,.27).setPosition(i%2?2.7:-2.7,1.5,1-1.6*Math.floor(i/2)))
   curb.receiveShadow=curb.castShadow=true
   s.add(curb)
   const g=new T.Group(),wheels=[0,-1.43].map(z=>({position:new T.Vector3(0,.33,z),userData:{radius:.33}}))
   const model={g,wheels}
   const buf=new Uint8Array(720*392*4)
   function draw(tier=2,reduced=false,speed=30,snapshot=true,motionBlur=true,opening=false){
     const settings={graphics:tier,reduceMotion:reduced,hour:11,motionBlur}
     shade.update(model,{x:0,z:0,a:0},settings,true)
     lens.draw(s,cam,g.position,speed,.016,settings,'fog',opening,opening)
     if(!renderer.info.autoReset||renderer.getRenderTarget())throw Error('Leaked frame state')
     if(snapshot)gl.readPixels(0,0,720,392,gl.RGBA,gl.UNSIGNED_BYTE,buf)
     return {calls:renderer.info.render.calls,weight:lens.shutter,pixels:snapshot?buf.slice():null}
   }
   const diff=(a,b)=>a.pixels.reduce((n,v,i)=>n+(Math.abs(v-b.pixels[i])>2?1:0),0)
   const intro=draw(2,false,0,true,false,true)
   lens.reset()
   const first=draw()
   assertPortrait(intro,first)
   function assertPortrait(a,b){
     if(a.weight!==0||a.calls!==b.calls||diff(a,b)<1000)throw Error('Opening lens failed '+[a.weight,a.calls,b.calls,diff(a,b)])
   }
   cam.position.z-=.46
   const moving=draw()
   cam.position.z-=.46
   const disabled=draw(2,false,30,false,false)
   cam.position.z+=.46
   const paused=draw(2,true)
   const idle=draw(2,false,0)
   lamp.intensity=155
   const lit=draw(2,true)
   cam.position.z-=14
   const cut=draw(2,false,30,false)
   renderer.setSize(820,410)
   const resized=draw(2,false,30,false)
   const ultra=draw(3,false,30,false)
   const cheap=draw(1,false,30,false)
   draw(2,true,0,false)
   lens.dispose();shade.dispose();curb.dispose();geometry.dispose();material.dispose();sun.shadow.dispose()
   const result={aces:renderer.toneMapping===T.ACESFilmicToneMapping,first:first.weight,blur:moving.weight,
     maxReset:Math.max(paused.weight,idle.weight,cut.weight,resized.weight,ultra.weight,disabled.weight),
     moving:diff(moving,paused),stable:diff(paused,idle),lit:diff(idle,lit),calls:[ultra.calls,cheap.calls],
     memory:renderer.info.memory,glError:gl.getError()}
   renderer.dispose()
   return result
 })
 console.log(results)
 assert.deepEqual(errors,[])
 assert.ok(results.aces&&results.blur>0)
 assert.equal(results.first,0)
 assert.equal(results.maxReset,0)
 assert.equal(results.glError,0)
 assert.ok(results.moving>180&&results.stable===0&&results.lit>500)
 assert.equal(results.calls[0],results.calls[1]+2)
 assert.deepEqual(results.memory,{geometries:0,textures:0})
}finally{await browser.close();await server.close()}
