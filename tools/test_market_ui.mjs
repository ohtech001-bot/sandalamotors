import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='.local-tools/market-test'
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'.local-tools/market-vite',server:{host:'127.0.0.1',hmr:false,watch:null},
 plugins:[{name:'market-test',transform(code,id){if(id.endsWith('/main.js'))return code+'\nwindow.vehicleState=()=>district?.state'}}]})
let browser,page
const errors=[]
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 page.setDefaultTimeout(60000)
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
 const click=s=>page.locator(s+':visible').first().click()
 const a=k=>click('[data-a="'+k+'"]'),m=k=>click('[data-m="'+k+'"]')
 const snap=async name=>{await page.waitForTimeout(450);await page.screenshot({path:out+'/'+name+'.jpg',quality:92});console.log(name)}
 await page.addInitScript(()=>{
   if(sessionStorage.seed){const s=JSON.parse(localStorage.sandala);s.cash=200000;localStorage.sandala=JSON.stringify(s);sessionStorage.removeItem('seed')}
   if(!localStorage.sandala)localStorage.sandala=JSON.stringify({version:6,id:0,cash:500,owned:[],graphics:1,volume:0,
     district:{liveSettings:true,weather:'clear',clock:'13',season:'spring',adhan:false}})
 })
 await page.goto(server.resolvedUrls.local[0])
 await page.waitForSelector('body:not(.loading) #home main',{timeout:90000})
 await snap('home')
 await a('market');await snap('used')
 await m('brand-Yamaha');await page.waitForSelector('[data-m="pick-87"]')
 await snap('yamaha');await m('brand-Yamaha');await m('pick-bicycle')
 await m('go')
 await page.waitForSelector('[data-m="buy"]:visible')
 await snap('door')
 await m('buy');await m('confirm')
 await snap('key')
 const first=await saved()
 assert.equal(first.market.active,'bicycle')
 assert.equal(first.owned.length,0)
 assert.ok(first.cash>=0&&first.cash<500)
 await m('take')
 await page.waitForFunction(()=>window.vehicleState()?.p.vehicle?.key==='bicycle'&&!window.vehicleState()?.parked)
 await page.keyboard.down('w');await page.waitForFunction(()=>window.vehicleState().p.v>1);await page.keyboard.up('w')
 await snap('cycle')
 await a('pause');await a('home')
 await page.evaluate(()=>{sessionStorage.seed='1'})
 await page.reload()
 await page.waitForSelector('body:not(.loading) #home main',{timeout:90000})
 await a('market');await m('tab-new');await m('pick-compact')
 await m('color-#d43338');await snap('picanto')
 await m('inside');await snap('interior');await m('inside')
 await m('compare');await m('pick-sedan');await snap('compare');await m('cancel')
 await m('star');await m('tab-favorites')
 assert.equal(await page.locator('.mk-list button').count(),1)
 await page.setViewportSize({width:844,height:390})
 await snap('phone')
 await m('go');await page.waitForSelector('[data-m="test"]:visible')
 await m('hall');await page.waitForSelector('#walk:visible')
 await snap('showroom')
 await a('inspect')
 await page.waitForSelector('[data-m="test"]:visible')
 const snapshot=await saved()
 await m('test')
 await page.waitForFunction(()=>window.vehicleState()?.trial?.vehicle.key==='sedan')
 await page.keyboard.down('w');await page.waitForFunction(()=>window.vehicleState().p.v>1);await page.keyboard.up('w')
 await snap('drive')
 await page.keyboard.press('f')
 await page.waitForSelector('[data-m="test"]:visible')
 assert.deepEqual((await saved()).market.units,snapshot.market.units)
 assert.equal((await saved()).cash,snapshot.cash)
 await m('buy');await m('confirm');await m('take')
 await page.waitForFunction(()=>window.vehicleState()?.p.vehicle?.key==='sedan'&&!window.vehicleState().parked)
 await snap('owned')
 const final=await saved()
 assert.equal(final.cash,40010);assert.ok(final.market.units.sedan.reg)
 assert.notEqual(final.market.units.sedan.reg,first.market.units.bicycle.reg)
 await page.reload()
 await page.waitForSelector('body:not(.loading) #home main',{timeout:90000})
 await a('continue')
 await page.waitForFunction(()=>window.vehicleState()?.p.vehicle?.key==='sedan')
 assert.equal((await saved()).market.units.sedan.reg,final.market.units.sedan.reg)
 await page.keyboard.down('w')
 const stats=await page.evaluate(()=>new Promise(resolve=>{
   const frame=[],start=performance.now()
   function tick(time){
     frame.push(time)
     if(time-start>4500)resolve({fps:(frame.length-1)*1000/(time-frame[0]),frames:frame.length})
     else requestAnimationFrame(tick)
   }
   requestAnimationFrame(tick)
 }))
 await page.keyboard.up('w')
 console.log('844x390 Chrome',stats)
 assert.deepEqual(errors,[])
} catch(err){
 console.log(await page?.evaluate(()=>[document.body.className,document.querySelector('dialog[open]')?.dataset.panel,document.querySelector('#task')?.textContent]))
 await page?.screenshot({path:out+'/failure.jpg'})
 throw err
}finally{await browser?.close();await server.close()}

