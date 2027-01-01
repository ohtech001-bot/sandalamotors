// Run after build. Two players meet in the same village through a local relay.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createRoomServer} from '../server.mjs'
import {createRelay} from './world_relay.mjs'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const site=createRoomServer(),relay=createRelay(),errors=[]
await new Promise(done=>site.listen(0,'127.0.0.1',done))
const base='http://127.0.0.1:'+site.address().port+'/?world=test'
async function player(save,options,extra=''){
 const context=await browser.newContext({...options,deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage()
 page.setDefaultTimeout(45000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errors.push(m.text())})
 await page.routeWebSocket(/world\.test/,ws=>{
   const end=relay.attach(data=>{try{ws.send(data)}catch{/* Closed page. */}})
   ws.onMessage(text=>end.receive(text));ws.onClose(()=>end.close())
 })
 await page.addInitScript(s=>{if(!localStorage.sandala)localStorage.sandala=JSON.stringify(s)},
   {version:7,cash:500,graphics:0,quality:1,adaptive:false,reduceMotion:true,volume:0,district:{clock:'12',weather:'clear',season:'spring',liveSettings:true,adhan:false},...save})
 await page.goto(base+extra)
 await page.locator('body:not(.loading) #home').waitFor()
 return page
}
const enter=async page=>{await page.locator('#home [data-a=explore]').click();await page.locator('.exploring #players.live').waitFor()}
const press=(page,selector)=>page.locator(selector).first().evaluate(el=>el.click())
try{
 const [sami,phone]=await Promise.all([
   player({owned:[0],id:0},{viewport:{width:1280,height:720}}),
   player({owned:[],id:0},{...devices['Pixel 7 landscape'],viewport:{width:844,height:390}})])
 await sami.evaluate(()=>localStorage.setItem('sandala-world',JSON.stringify({on:true,name:'سامي'})));await sami.reload()
 await sami.locator('body:not(.loading) #home').waitFor()
 await Promise.all([enter(sami),enter(phone)])
 await sami.waitForFunction(()=>document.querySelector('#players').textContent.includes('2'))
 await phone.waitForFunction(()=>document.querySelector('#players').textContent.includes('2'))
 await press(phone,'#players')
 const row=phone.locator('.world-list>div')
 await row.waitFor()
 assert.match(await row.innerText(),/سامي/)
 await phone.screenshot({path:'tools/world-panel.jpg'})
 const box=await phone.locator('dialog[open]').evaluate(d=>[d.scrollWidth-d.clientWidth])
 assert.ok(box[0]<=1)
 await row.locator('.primary').tap()
 await phone.locator('dialog[open]').waitFor({state:'detached'})
 await phone.waitForTimeout(1500)
 const distance=()=>{const last=i=>relay.log.filter(m=>m.event==='pose'&&m.payload.n===i).at(-1).payload
   const a=last('سامي'),b=relay.log.filter(m=>m.event==='pose'&&m.payload.n!=='سامي').at(-1).payload
   return Math.hypot(a.x-b.x,a.z-b.z)}
 assert.ok(distance()<25,'Met at '+distance())
 await phone.screenshot({path:'tools/world-phone.jpg'})
 // Say hello. The greeting reaches the other screen as a notice and a bubble.
 await press(sami,'#players')
 await sami.locator('.world-say button').first().click()
 await phone.waitForFunction(()=>/سامي/.test(document.body.textContent)&&/مرحبا/.test(document.body.textContent))
 await sami.screenshot({path:'tools/world-desktop.jpg'})
 const meet=relay.log.find(m=>m.payload?.n==='سامي').payload
 assert.deepEqual(Object.keys(meet).sort(),['a','c','f','g','h','i','k','l','n','s','t','u','v','x','z'],'Nothing personal is sent')
 // An invitation link brings a friend straight to the host.
 const guest=await player({owned:[0],id:0},{viewport:{width:900,height:500}},'&meet='+meet.i)
 await guest.locator('#home [data-a=explore]').click()
 await guest.waitForFunction(()=>/أنت الآن مع سامي/.test(document.body.textContent))
 await guest.close()
 await sami.waitForFunction(()=>document.querySelector('#players').textContent.includes('2'),null,{timeout:20000})
 // Playing alone closes the line and removes the figure elsewhere.
 await press(sami,'#players')
 await sami.locator('.world-me button',{hasText:'العب وحدك'}).click()
 await phone.waitForFunction(()=>!document.querySelector('#players').textContent.includes('2'))
 assert.ok(await sami.locator('#players').isHidden())
 assert.deepEqual(errors,[])
 console.log('PASS two players meet, greet, invite a friend and leave')
}finally{await browser.close();site.close();site.closeAllConnections()}
