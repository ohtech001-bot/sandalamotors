import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {villageTime} from '../villageTime.js'
import {weatherURL,readWeather} from '../villageWeather.js'

const noon=villageTime(Date.parse('2026-12-28T09:00:00Z')).prayers[1]
let at=noon.at-60000
const report=code=>({time:at/1000,temperature_2m:14.2,weather_code:code,cloud_cover:95,precipitation:0,wind_speed_10m:12})
for(const [code,weather] of [[2,'cloudy'],[45,'fog'],[63,'rain'],[95,'rain'],[80,'rain']]){
 assert.equal(readWeather(report(code),at).weather,weather)
}
assert.equal(readWeather({...report(0),cloud_cover:7},at).weather,'clear')
assert.equal(readWeather({...report(1),temperature_2m:null},at),null)
assert.equal(readWeather(report(3),at+7200001),null)
assert.equal(readWeather(report(3),at-300001),null)

const real=process.argv.includes('--online')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:932,height:430},hasTouch:true,isMobile:true,timezoneId:'America/Los_Angeles'})
 const errors=[]
 if(real){
   page.on('requestfailed',r=>console.log('Network error',r.url().slice(0,184),r.failure()))
   page.on('response',async r=>{if(r.url().startsWith('https://api.open-meteo.com/'))console.log('Weather',r.status(),(await r.text()).slice(-200))})
   page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,330))})
 }
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!m.location().url.startsWith('https://api.open-meteo.com/'))errors.push(m.text().slice(0,220))})
 page.setDefaultTimeout(40000)
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({id:0,cash:800,graphics:1,adaptive:false,district:{clock:'9',weather:'clear',season:'spring',visits:['garage']}})
 })
 let calls=0
 if(!real){
   await page.clock.setFixedTime(new Date(at))
   await page.route(weatherURL,route=>{
     calls++
     return route.fulfill({json:{current:calls===1?report(63):null},headers:{'access-control-allow-origin':'*'}})
   })
 }
 const tap=selector=>page.locator(selector).first().tap()
 const map=()=>tap('[data-a="map"]:visible')
 const field=name=>page.locator('[data-local="'+name+'"]')
 const nav=key=>tap('[data-nav="'+key+'"]')
 const shot=async name=>page.screenshot({path:'tools/live-'+name+'.jpg',quality:93})
 const advance=async moment=>{at=moment;await page.clock.setFixedTime(new Date(at))}
 const until=async(name,part)=>page.waitForFunction(([k,s])=>document.querySelector('[data-local="'+k+'"]')?.textContent.includes(s),[name,part])
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await tap('body:not(.loading) [data-a=explore]')
 await page.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
 if(!real){
   await page.waitForFunction(()=>document.querySelector('#skytime').textContent.includes('14°'))
   assert.match(await page.locator('#road').textContent(),/مبلّل/)
 }
 await map()
 await tap('.village-now summary')
 await until('status','طقس صندلة')
 assert.equal(await field('time').textContent(),villageTime(real?Date.now():at).time)
 assert.equal(await field('prayers').locator('bdi').count(),5)
 assert.equal(await page.locator('[data-opt=clock]').inputValue(),'now')
 await shot(real?'online':'clock')
 console.log(await page.locator('.village-now').innerText())
 if(!real){
   assert.equal(calls,1)
   assert.ok(await field('adhan').isChecked())
   await advance(noon.at+1000)
   await until('audio','الآن')
   assert.match(await page.locator('#notices[data-type=prayer] span').textContent(),/الآن يحين موعد صلاة الظهر/)
   assert.equal(await field('time').textContent(),noon.time)
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['sandala.adhan.played.v1'])),['2026-12-28:dhuhr'])
   await field('adhan').uncheck()
   await until('audio','حسب')
   await field('adhan').check()
   await advance(at+16*60000)
   await until('status','محفوظة')
   assert.equal(calls,2)
   await advance(at+7200000)
   await until('status','غير متاح')
   await page.locator('[data-opt=weather]').selectOption('clear')
   await page.locator('[data-opt=clock]').selectOption('22')
   await until('audio','يتطلب')
   await until('status','يدوي')
   await tap('.village-now summary')
   await nav('walk')
   await page.locator('body.on-foot #task:not(:empty)').waitFor({state:'attached'})
   await page.waitForFunction(()=>document.querySelector('#skytime').textContent==='22:00')
   await shot('walk-night')
   await page.keyboard.down('w')
   await page.waitForFunction(()=>/\d+/.test(document.querySelector('#task').textContent)&&Number(document.querySelector('#task').textContent.match(/\d+/)?.[0])>2)
   await page.keyboard.up('w')
   await page.keyboard.press('f')
   await page.locator('body:not(.on-foot) #km:visible').waitFor()
   await map()
   await page.locator('[data-opt=clock]').selectOption('now')
   await nav('shops')
   await page.locator('.atlas-list button').nth(6).tap()
   await nav('jump')
   await page.keyboard.press('f')
   await page.locator('body.on-foot #task:not(:empty)').waitFor({state:'attached'})
   await page.waitForFunction(()=>document.querySelector('output').hidden||!document.querySelector('output').textContent)
   await shot('walk')
   await map()
   await nav('walk')
   await page.locator('body:not(.on-foot) #km:visible').waitFor()
   const settings=await page.evaluate(()=>JSON.parse(localStorage.sandala).district)
   assert.ok(settings.adhan&&settings.visits.includes('garage')&&settings.clock==='now')
 }
 assert.deepEqual(errors,[])
 console.log(real?'Live Open-Meteo on the portable build passed':'Village time, weather, cache, adhan, manual modes, walking and remount passed')
}finally{await browser.close()}
