import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

// Test-only access for sampling the live route near a known shop.
const server=await createServer({configFile:false,cacheDir:'.local-tools/courier-vite',
 server:{host:'127.0.0.1',port:4473,hmr:false,watch:null},plugins:[{
   name:'courier-scene',transform(code,id){
     if(id.endsWith('/main.js'))return code+'\nwindow.readDistrict=()=>district'
     if(id.endsWith('/explorer.js'))return code.replace('scene=new T.Scene()','scene=window.rideScene=new T.Scene()')
   }
 }]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1180,height:664}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,100));errors.push(m.text())}})
 page.setDefaultTimeout(45000)
 await page.addInitScript(()=>{localStorage.sandala=JSON.stringify({
   cash:500,owned:[0],id:0,graphics:2,quality:1.1,adaptive:false,simulation:true,
   district:{clock:'13',weather:'cloudy',season:'winter',liveSettings:true,adhan:false}
 })})
 await page.goto(server.resolvedUrls.local[0])
 await page.locator('body:not(.loading) [data-a=explore]').first().click()
 await page.waitForFunction(()=>window.readDistrict?.()?.state)
 const turnOrder=await page.evaluate(async()=>{
   const d=window.readDistrict(),s=d.state
   window.guide=window.rideScene.getObjectByName('Courier navigation')
   const {onLine}=await import('/wayfinding.js')
   const gate=s.video.stops.find(q=>q.second===413)
   const leg=s.video.sections[gate.index-1]
   const start=onLine(leg.points,leg.meters-37)
   s.command('jump',{id:'pin',stop:start})
   const shop=s.shops.find(q=>q.trade==='pizza')
   // The nearest house may be on this same street. Choose a customer
   // whose route actually contains a sharp turn after pickup.
   const index=d.phoneOffers(shop).findIndex(({legs})=>{
     const path=legs[1]?.path
     if(!path)return false
     for(let m=35;m<path.meters-55;m++){
       if(Math.cos(onLine(path.points,m-2).a-onLine(path.points,m+2).a)<=.6)return true
     }
     return false
   })
   d.orders(shop)
   return index
 })
 assert.ok(turnOrder>=0,'No offered customer route with a sharp turn')
 await page.locator('[data-offer="'+turnOrder+'"]').click()
 await page.locator('[data-confirm]').click()
 await page.waitForFunction(()=>window.guide?.visible)
 const shot=async label=>{
   await page.waitForTimeout(1400)
   await page.screenshot({path:'tools/courier-'+label+'.jpg',quality:95})
   console.log(label,await page.evaluate(()=>[window.guide.children.map(m=>m.visible),document.getElementById('task').textContent]))
 }
 await shot('arrival')
 await page.locator('#mini').click()
 await page.locator('.atlas canvas').waitFor()
 await shot('atlas')
 assert.match(await page.locator('.atlas-legend span').textContent(),/الطرد/)
 await page.keyboard.press('Escape')
 await page.setViewportSize({width:640,height:360})
 await shot('mobile')
 await page.evaluate(()=>{
   const s=window.readDistrict().state
   Object.assign(s.p,{x:s.goal.x,z:s.goal.z,v:0})
 })
 await page.waitForFunction(()=>window.readDistrict().state.job.index===1)
 await page.evaluate(async()=>{
   const {onLine}=await import('/wayfinding.js')
   const s=window.readDistrict().state
   for(let d=35;d<s.route.meters-55;d++){
     const p=onLine(s.route.points,d-2)
     const q=onLine(s.route.points,d+2)
     if(Math.cos(p.a-q.a)>.6)continue
     Object.assign(s.p,onLine(s.route.points,d-29),{v:0})
     return
   }
   throw Error('Missing sharp intersection')
 })
 await page.waitForTimeout(1750)
 await shot('route')
 assert.ok(await page.evaluate(()=>window.guide.children[3].visible))
 await page.setViewportSize({width:1180,height:664})
 await page.evaluate(async()=>{
   const {onLine}=await import('/wayfinding.js')
   const s=window.readDistrict().state
   Object.assign(s.p,onLine(s.route.points,s.route.meters-24),{v:0})
 })
 await shot('destination')
 assert.ok(await page.evaluate(()=>window.guide.children[2].visible))
 await page.evaluate(()=>window.readDistrict().state.command('clear'))
 await page.waitForFunction(()=>window.guide.visible===false)
 assert.deepEqual(errors,[])
 console.log('Pickup and drop-off cues, mobile layout and removal passed')
}finally{await browser?.close();await server.close()}
