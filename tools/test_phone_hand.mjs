import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const out='.local-tools/phone-hand'
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'.local-tools/phone-hand-vite',server:{host:'127.0.0.1',hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:870,height:716}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,466))})
 await page.route('**/phone-render',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
 <body style="margin:0;background:#9caebe">
 <div id="hand" style="position:fixed;inset:0"></div>
 <div id="screen" style="position:absolute;display:none;background:linear-gradient(31deg,#152432,#286f64);border-radius:10.5% / 5.05%"></div>
 </body>`}))
 await page.goto(server.resolvedUrls.local[0]+'phone-render')
 await page.evaluate(async()=>{
   const {createPhoneHand}=await import('/phoneHand.js')
   window.device=createPhoneHand(document.getElementById('hand'))
   window.position=(width,height,left,top)=>{
     const screen=document.getElementById('screen')
     for(const [k,n] of Object.entries({width,height,left,top}))screen.style[k]=n+'px'
     window.device.setRect({width,height,left,top})
   }
   window.position(248,516,364,44)
 })
 async function pose(name,t,visible=false){
   await page.evaluate(({t,visible})=>{
     document.getElementById('screen').style.display=visible?'block':'none'
     window.device.move(t)
   },{t,visible})
   await page.screenshot({path:out+'/'+name+'.png'})
 }
 await pose('pocket',.33)
 await pose('lifting',.58)
 await pose('hand',1,true)
 await page.setViewportSize({width:658,height:360})
 await page.evaluate(()=>window.position(149,310,445,22))
 await pose('mobile',1,true)
 await pose('closing',.77)
 await pose('gone',0)
 await page.evaluate(()=>window.device.dispose())
 assert.equal(await page.locator('canvas').count(),0)

 // Verify the real skeleton, not just the foreground view. All arm links
 // keep their lengths, the left hand stays on the bar and putting the phone
 // back resets the right glove without spawning additional handset meshes.
 await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js')
   const {bike}=await import('/bike.js'),{pose}=await import('/graphics.js')
   const {walkingRider}=await import('/dismount.js')
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,innerWidth/innerHeight,.025,20)
   const renderer=new T.WebGLRenderer({antialias:true})
   renderer.setSize(innerWidth,innerHeight)
   document.body.append(renderer.domElement)
   scene.background=new T.Color(0xa3b5c2)
   const light=new T.DirectionalLight(0xfff1e8,3)
   light.position.set(2,4,-2)
   scene.add(light,new T.HemisphereLight(0xe9eeff,0x9fa2b5,1.4))
   const frames=[0,.13,.28,.52,.82,1,.64,.28,0,1]
   const check=(ok,label)=>{if(!ok)throw Error(label)}
   for(const id of [0,13,46,89]){
     const model=bike(id,null,0,4,{simple:id!==89}),{fit,pilot}=model.rig
     scene.add(model.g)
     for(const phone of frames){
       pose(model,{phone})
       for(const a of fit.arms){
         check(Math.abs(a.start.distanceTo(a.joint)-a.upper)<.00001,'upper arm stretched')
         check(Math.abs(a.end.distanceTo(a.joint)-a.lower)<.00001,'lower arm stretched')
         if(a.side<0||!phone)check(a.end.distanceTo(a.wrist)<.00001,'glove shifted off grip')
       }
       check(!!pilot.handset?.visible===(phone>=.275),'seated phone visibility')
     }
     check(scene.getObjectsByProperty('name','Handheld phone').length===1,'duplicate phone')
     if(id===89){
       camera.position.set(1.44,1.38,-1.3);camera.lookAt(0,1.3,-.9)
       renderer.render(scene,camera)
     }
     scene.remove(model.g)
     model.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
   }
   window.walk=()=>{
     const avatar=walkingRider(scene,()=>0)
     const save={id:0,helmet:0,suit:4,colors:{}}
     const player={x:0,z:0,a:0,walkSpeed:0,walkVelocity:0}
     for(const phone of frames){
       avatar.update({},save,{...player,phone},null,3,.016)
       check(!!scene.getObjectByName('Handheld phone')?.visible===(phone>=.275),'pedestrian phone visibility')
     }
     camera.position.set(1.43,1.53,-1.05);camera.lookAt(0,1.4,-.19)
     renderer.render(scene,camera)
     avatar.dispose()
   }
 })
 await page.screenshot({path:out+'/ride.png'})
 await page.evaluate(()=>window.walk())
 await page.screenshot({path:out+'/walk.png'})
 assert.deepEqual(errors,[])
 console.log('Handset projection, reverse motion, resize, WebGL, seated and walking IK and disposal passed')
}finally{await browser.close();await server.close()}

