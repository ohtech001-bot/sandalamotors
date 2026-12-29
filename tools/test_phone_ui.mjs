import {chromium} from 'playwright'
import {villageTime} from '../villageTime.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createServer} from 'vite'
const out='.local-tools/os-test'
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'.local-tools/os-vite',server:{host:'127.0.0.1',hmr:false,watch:null},
 plugins:[{name:'os-test',transform(code,id){if(id.endsWith('/main.js'))return code+'\nwindow.lab=()=>({sound,district,save,phone,sync})'}}]})
await server.listen()
const mobile=process.argv.includes('--mobile'),live=process.argv.includes('--live')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
async function trial(){
 const page=await browser.newPage({viewport:mobile?{width:812,height:375}:{width:1180,height:670},hasTouch:mobile,isMobile:mobile})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 page.setDefaultTimeout(90000)
 const snap=async name=>{
   await page.waitForTimeout(230)
   await page.screenshot({path:out+'/'+(mobile?'touch-':'')+name+'.jpg',quality:92,timeout:45000})
   console.log(name)
 }
 const click=s=>page.locator(s+':visible').first()[mobile?'tap':'click']()
 const a=k=>click('[data-a="'+k+'"]'),os=k=>click('[data-os="'+k+'"]')
 const app=k=>os('app:'+k)
 const ready=()=>page.waitForSelector('#os-scene.up:not([hidden]) .os-gesture')
 const closed=()=>page.waitForSelector('body:not(.using-phone) #km')
 const seed={id:0,version:6,owned:[0],cash:500,graphics:0,volume:.4,quality:.6,district:{liveSettings:true,weather:'clear',clock:'13',season:'spring',adhan:false}}
 if(mobile)seed.market={active:'sedan',units:{sedan:{reg:'SL-000002',paid:159990}},property:true}
 if(live){
   // Install before the game creates its animation clocks.
   const due=villageTime(Date.parse('2026-12-28T09:00:00Z')).prayers[1]
   await page.clock.setFixedTime(new Date(due.at+1000))
 }
 await page.addInitScript(data=>{if(!localStorage.sandala)localStorage.sandala=JSON.stringify(data)},seed)
 try{
   await page.goto(server.resolvedUrls.local[0],{timeout:90000})
   await page.waitForSelector('body:not(.loading) #home main',{timeout:90000})
   await a('continue')
   await page.waitForSelector('body.exploring:not(.loading) #km',{timeout:90000})
   await page.waitForTimeout(1100)
   await snap('game')
   if(mobile){
     await page.waitForSelector('#os-dash .os-car')
     await os('louder')
     assert.equal(await page.locator('#os-dash [data-vol]').textContent(),'69')
     await a('phone')
   }
   else await page.keyboard.press('p')
   await ready()
   await snap('lock')
   await os('unlock')
   await snap('home')
   await app('delivery')
   await snap('offers')
   await os('accept:0')
   await closed()
   assert.ok(await page.evaluate(()=>!!window.lab().district.state.job&&!!window.lab().district.state.goal))
   await a('phone');await ready();await os('unlock')
   await app('delivery');await snap('order')
   await os('cancel');await os('history');await snap('history')
   assert.equal(await page.evaluate(()=>window.lab().save.phone.jobs[0].status),'cancelled')
   await os('home');await app('market');await snap('market')
   await click('[data-os^="compare:"]')
   await page.locator('[data-choice=kind]').selectOption('car')
   await click('[data-os^="compare:"]');await snap('compare')
   assert.equal(await page.locator('.os-compare>div').count(),2)
   await os('home');await app('vehicles');await snap('fleet')
   await os('home');await app('maps');await os('zin');await snap('map')
   await os('site:0');await closed()
   assert.ok(await page.evaluate(()=>!!window.lab().district.state.goal))
   await a('phone');await ready();await os('unlock')
   await app('bank');await snap('bank')
   await os('home');await app('messages');await snap('messages')
   await os('allread')
   await os('home');await app('settings');await snap('settings')
   await click('[data-pref=dark]')
   await page.locator('[data-choice=ring]').selectOption('2')
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.sandala).phone.prefs.ring),2)
   await os('home');await app('radio')
   if(mobile)assert.equal(await page.locator('#os-display [data-level=radioVolume]').inputValue(),'69')
   if(live){
     await os('power')
     await page.waitForSelector('#os-display .live',{timeout:40000})
     await snap('live')
     await page.evaluate(()=>{
       const life=window.lab().district.state.life
       life.change('clock','now');life.change('adhan',true)
     })
     await page.waitForFunction(()=>document.querySelector('#os-display [data-reception]').textContent==='الأذان')
     assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sandala.adhan.played.v1'))),['2026-12-28:dhuhr'])
     assert.equal(await page.locator('#os-display .live').count(),0)
     await page.evaluate(()=>window.lab().district.state.life.change('adhan',false))
     await page.waitForSelector('#os-display .live',{timeout:35000})
     await os('power')
   }
   await snap('radio')
   await os('home');await app('camera');await snap('camera')
   await os('snap');await page.waitForTimeout(1200);await os('album')
   await ready();await page.waitForSelector('.os-picture img');await snap('album')
   await os('pic:0');await os('delete');await os('close');await closed()
   await page.evaluate(()=>{const d=window.lab().district;d.p.v=16;window.lab().phone.toggle()})
   await page.waitForSelector('#os-dash:not([hidden])')
   await snap('quick')
   assert.equal(await page.locator('body.using-phone').count(),0)
   await os('shrink')
   await page.waitForTimeout(450)
   await a('pause')
   await click('dialog [data-a=settings]');await a('soundmix');await snap('mixer')
   assert.equal(await page.locator('.os-mix [data-level]').count(),15)
   if(mobile){
     await click('dialog .top [data-a=close]')
     await page.evaluate(()=>{
       const lab=window.lab()
       lab.district.p.v=0
       lab.phone.tick(161,true)
     })
     await page.waitForSelector('#os-banner:not([hidden])')
     await snap('banner')
     await click('#os-banner [data-os^="read:"]')
     await ready()
     await page.waitForSelector('[data-os="accept:0"]')
     await os('close');await closed()
     await a('pause');await click('dialog [data-a=market]')
     await page.waitForSelector('dialog .os-unit')
     await click('dialog [data-os=quieter]')
     assert.equal(await page.locator('dialog [data-vol]').textContent(),'64')
     await snap('garage')
     assert.ok(await page.evaluate(()=>{
       const {left,right}=document.querySelector('.mk-main').getBoundingClientRect()
       return left>=-1&&right<=innerWidth+1
     }))
   }
   assert.deepEqual(errors,[])
 }catch(e){await snap('failure');throw e}
}
try{await trial()}finally{await browser.close();await server.close()}
