// Exercise real pointer capture, input blending, and the village simulation.
// Test hooks live only in this isolated Vite instance.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({configFile:false,cacheDir:'.local-tools/hud-vite',
 server:{host:'127.0.0.1',port:4492,hmr:false,watch:null},plugins:[{
   name:'walk-test',transform(code,id){
     if(id.endsWith('/main.js'))return code+'\nwindow.readWalk=()=>district?.p'
   }
 }]})
await server.listen()
let browser
const errors=[]
async function open(touch){
 const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.setDefaultTimeout(45000)
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({cash:2500,owned:[0],graphics:1,adaptive:false,damage:{0:12},
     district:{clock:'13',weather:'clear',season:'spring',liveSettings:true,adhan:false}})
 })
 await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle',timeout:90000})
 await page.locator('body:not(.loading) [data-a=explore]').click()
 await page.locator('.exploring #km').waitFor()
 await page.waitForFunction(()=>window.readWalk()?.rpm>0)
 return page
}

async function checkLayout(page,width,height){
 await page.setViewportSize({width,height})
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const issues=await page.evaluate(()=>{
   const issues=[]
   const buttons=document.querySelectorAll('header nav button,#hud button')
   for(const b of buttons){
     const {x,y,width,height,right,bottom}=b.getBoundingClientRect()
     if(!width||!height)continue
     const name=b.id||b.dataset.a||b.dataset.k||b.className
     if(!b.contains(document.elementFromPoint(x+width/2,y+height/2)))issues.push(name+' blocked')
     if(x<0||y<0||right>innerWidth+.5||bottom>innerHeight+.5)issues.push(name+' clipped')
     if(width<43.5||height<43.5)issues.push(name+' undersized')
   }
   return issues
 })
 assert.deepEqual(issues,[],width+'×'+height+' '+issues.join(', '))
}

try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const phone=await open(true),cdp=await phone.context().newCDPSession(phone)
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const scale=async value=>{
   await phone.locator('header [data-a=settings]').tap()
   await phone.locator('#padScale').fill(String(value))
   await phone.locator('dialog button[data-a=close]').first().tap()
   assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.sandala).padScale),value/100)
   return (await phone.locator('#touch .gas').boundingBox()).width
 }
 assert.ok(await scale(125)>await scale(85))
 await scale(125)
 const sizes=[[480,320],[568,239],[667,275],[568,320],[720,360],[932,430],[844,390]]
 for(const [w,h] of sizes)await checkLayout(phone,w,h)
 await phone.screenshot({path:'tools/life-pads.jpg',quality:94})
 const change=phone.locator('#touch [data-a=dismount]')
 assert.equal(await change.innerText(),'نزول')
 await change.tap()
 const stick=phone.locator('.walk-stick')
 await stick.waitFor()
 assert.equal(await change.innerText(),'ركوب')
 assert.ok((await change.boundingBox()).width>=(await change.locator('.take-seat').boundingBox()).width,'Remount label overflow')
 for(const [w,h] of sizes)await checkLayout(phone,w,h)
 for(const sel of ['#speed','#bike-wear','#touch .gas','#touch .nitro','#touch .brake','#touch .lift']){
   assert.equal(await phone.locator(sel).isVisible(),false,sel)
 }
 const pos=async (loc,id)=>{
   const {x,y,width,height}=await loc.boundingBox()
   return {id,x:x+width/2,y:y+height/2}
 }
 const origin=await pos(stick,1),forward={...origin,y:origin.y-60}
 await touch('touchStart',origin)
 await touch('touchMove',forward)
 await phone.waitForFunction(()=>window.readWalk().walkVelocity>1.4)
 await touch('touchStart',forward,await pos(phone.locator('#touch .sprint'),2))
 await phone.waitForFunction(()=>window.readWalk().walkVelocity>3)
 await phone.screenshot({path:'tools/life-sprint.jpg',quality:94})
 await touch('touchCancel')
 await phone.waitForFunction(()=>window.readWalk().walkVelocity===0)
 assert.equal(await phone.locator('#touch [aria-pressed=true]').count(),0)
 assert.equal(await phone.evaluate(()=>window.readWalk().fuel),100)
 await change.tap()
 await phone.locator('#speed').waitFor()
 await phone.waitForFunction(()=>window.readWalk().rpm>0)
 assert.equal(await phone.evaluate(()=>window.readWalk().v),0)
 await phone.locator('#orders').tap()
 await phone.locator('[data-confirm]').tap()
 await phone.locator('#task .courier-run').waitFor()
 for(const [w,h] of sizes){
   await checkLayout(phone,w,h)
   const objective=await phone.locator('#task').boundingBox()
   const control=await phone.locator('#touch .left').boundingBox()
   assert.ok(objective.y+objective.height<control.y,'objective covers steering')
   if(w===568||w===844)await phone.screenshot({path:'tools/life-delivery-'+w+'.jpg',quality:94})
 }
 await phone.close()
 const desktop=await open(false)
 await desktop.screenshot({path:'tools/life-desktop.jpg',quality:94})
 for(const [w,h] of [[1280,720],[844,390]]){
   await checkLayout(desktop,w,h)
   assert.equal(await desktop.locator('#touch').isVisible(),false)
 }
 await desktop.keyboard.press('f')
 await desktop.locator('.on-foot').waitFor({state:'attached'})
 assert.equal(await desktop.locator('#touch').isVisible(),false)
 await desktop.keyboard.down('Shift')
 await desktop.keyboard.down('w')
 await desktop.waitForFunction(()=>window.readWalk().walkVelocity>3)
 await desktop.keyboard.up('w')
 await desktop.keyboard.up('Shift')
 await desktop.keyboard.press('f')
 await desktop.locator('#km').waitFor()
 assert.deepEqual(errors,[])
 console.log('Touch sizes, HUD reachability, analog walking, sprint, cancellation, remount and keyboard passed')
}finally{
 await browser?.close()
 await server.close()
}
