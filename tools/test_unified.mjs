// Vite-only diagnostics in a temporary Chrome profile. No test API ships.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='.local-tools/unified'
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'.local-tools/unified-vite',
 server:{host:'127.0.0.1',hmr:false,watch:null},
 plugins:[{name:'district-test',transform(code,id){
   if(id.endsWith('/main.js'))return code+'\nwindow.readVillage=()=>district'
 }}]})
let browser,page
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 page=await browser.newPage({viewport:{width:1216,height:684},hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 page.setDefaultTimeout(60000)
 const click=selector=>page.locator(selector+':visible').first().click()
 const a=key=>click('[data-a="'+key+'"]')
 const nav=key=>click('[data-nav="'+key+'"]')
 const desk=key=>click('[data-service="'+key+'"]')
 const snap=async name=>{await page.waitForTimeout(380);await page.screenshot({path:out+'/'+name+'.jpg',quality:93})}
 const close=()=>page.keyboard.press('Escape')
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
 const parked=()=>page.evaluate(()=>{const {x,z}=window.readVillage().state.parked;return [x,z]})
 await page.addInitScript(()=>{localStorage.sandala=JSON.stringify({
   id:0,cash:2000,owned:[0,17],grime:{0:55},energy:{0:45},graphics:1,quality:1,volume:0,adaptive:false,
   district:{liveSettings:true,weather:'clear',clock:'13',season:'spring',adhan:false}
 })})
 await page.goto(server.resolvedUrls.local[0])
 await page.locator('body:not(.loading) #home main').waitFor({timeout:90000})
 await a('play')
 await page.locator('.atlas-list button').first().waitFor()
 const ids=await page.evaluate(()=>{
   window.initial=window.readVillage()
   return window.initial.state.facilities.map(q=>q.id)
 })
 console.log('Mapped facilities',ids)
 assert.equal(ids.length,7)
 assert.equal(await page.locator('.atlas-list button').count(),7)
 await snap('atlas')
 await page.setViewportSize({width:844,height:390});await snap('atlas-mobile')
 await page.setViewportSize({width:1216,height:684})
 await nav('gps')
 await page.waitForFunction(()=>window.readVillage().state.goal?.site?.kind==='facility')
 await a('map');await nav('clear')
 async function visit(id,service){
   await a('map');await nav('facilities')
   await page.locator('.atlas-list button').nth(ids.indexOf(id)).click()
   await nav('jump')
   await page.waitForFunction(()=>document.querySelector('#action').textContent.includes('اركن'))
   if(id==='dealer'||id==='hospital')await snap(id+'-street')
   await a('interact')
   if(id==='dealer'){await snap('dismount');await page.waitForTimeout(1750);await snap('walking')}
   await page.locator('dialog[open][data-panel=facility]').waitFor()
   const dist=await page.evaluate(id=>{
     const {p,facilities}=window.readVillage().state,door=facilities.find(f=>f.id===id).door
     return Math.hypot(p.x-door.x,p.z-door.z)
   },id)
   console.log(id,'door',dist)
   assert.ok(dist<1.46)
   await snap(id+'-door')
   const at=await parked()
   await desk(service)
   return at
 }
 const before=await visit('dealer','dealer')
 await page.locator('#display:visible').waitFor()
 await snap('showroom')
 await a('leave')
 assert.deepEqual(await parked(),before)
 await a('interact');await desk('shop')
 await page.locator('dialog[open][data-panel=shop]').waitFor()
 await snap('fitting')
 await close()
 assert.deepEqual(await parked(),before)
 await visit('garage','garage')
 await page.locator('dialog[open][data-panel=garage]').waitFor()
 await snap('garage')
 await close()
 await visit('service','wash')
 await page.waitForFunction(()=>JSON.parse(localStorage.sandala).grime[0]===0)
 assert.equal((await read()).grime[0],0)
 await a('interact');await desk('fuel')
 await page.waitForFunction(()=>JSON.parse(localStorage.sandala).energy[0]===100)
 assert.equal((await read()).energy[0],100)
 assert.equal((await read()).cash,2000-8-Math.ceil(14*.55*7.61))
 await visit('police','police')
 assert.match(await page.locator('.facility-desk [role=status]').textContent(),/الغرامات/)
 await close()
 await visit('parcel','delivery')
 await page.locator('[data-offer]').first().waitFor()
 await snap('walk-orders')
 await click('[data-confirm]')
 await page.waitForFunction(()=>window.readVillage().state.job?.offer.walking)
 await page.keyboard.press('f')
 assert.ok(await page.evaluate(()=>!!window.readVillage().state.parked))
 await page.keyboard.press('q');await click('[data-abandon]')
 const track=await visit('circuit','events')
 await page.locator('#series [data-e=mode-quick]').waitFor()
 await snap('events')
 await close()
 await page.locator('#series').waitFor({state:'hidden'})
 assert.deepEqual(await parked(),track)
 const care=await visit('hospital','hospital')
 await page.locator('#care:visible').waitFor()
 await snap('hospital')
 await a('discharge')
 assert.deepEqual(await parked(),care)
 assert.ok(await page.evaluate(()=>window.readVillage()===window.initial))
 await page.keyboard.press('f')
 await a('map');await nav('facilities')
 await page.locator('.atlas-list button').nth(ids.indexOf('dealer')).click()
 await nav('jump')
 // Inject a severe swept impact at a mapped frontage. Damage, patrol,
 // rescue and the admission/return sequence go through the production loop.
 await page.evaluate(()=>{
   const s=window.readVillage().state,f=s.facilities.find(q=>q.id==='dealer')
   s.impact(f.x,f.z,35,-f.nx,-f.nz,{mass:210})
 })
 await page.waitForFunction(()=>window.readVillage().state.rescue.active)
 await snap('rescue')
 await page.locator('#care:visible').waitFor({timeout:45000})
 await a('discharge')
 assert.ok((await read()).damage[0]>=30)
 // Hitting a building hurts the bike. Only people and cars bring a patrol.
 assert.equal((await read()).incidents?.stops??0,0)
 const point=await parked()
 assert.ok(Math.hypot(point[0]-care[0],point[1]-care[1])<2)
 assert.deepEqual(errors,[])
 console.log('Unified walk, services, save, medical transport, atelier and closed course return passed')
}catch(e){
 if(page){
   console.error(await page.evaluate(()=>{const {state:s}=window.readVillage?.()||{};return [document.body.className,s?.p.x,s?.p.z,document.querySelector('#action')?.textContent,document.querySelector('dialog[open]')?.dataset.panel]}))
   await page.screenshot({path:out+'/error.jpg'})
 }
 throw e
}finally{await browser?.close();await server.close()}
