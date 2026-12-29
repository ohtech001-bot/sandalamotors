import {marketIndex} from './catalog.js'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const server=createServer((req,res)=>{
 if(req.url!=='/'){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(readFileSync('Sandala.html'))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.setDefaultTimeout(45000)
const errors=[]
await page.addInitScript(()=>{
 if(!localStorage.sandala)localStorage.sandala=JSON.stringify({cash:50000,id:0,owned:[0],graphics:1,district:{clock:'13',weather:'clear',season:'spring',liveSettings:true,adhan:false}})
 const original=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(target,...params){
   if(target instanceof AudioDestinationNode){
     const probe=this.context.createAnalyser()
     original.call(this,probe)
     window.engineLevel=()=>{
       const samples=new Float32Array(probe.fftSize)
       probe.getFloatTimeDomainData(samples)
       return Math.max(...samples)
     }
   }
   return original.call(this,target,...params)
 }
})
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,180))})
await page.goto(process.env.URL||'http://127.0.0.1:'+server.address().port,{waitUntil:'networkidle'})
const shot=name=>page.screenshot({path:'.local-tools/smoke-'+name.replace('tools/','')+'.jpg',quality:79})
assert.ok(await page.locator('#cover').evaluate(img=>img.complete&&img.naturalWidth>1000))
await shot('menu')
await page.setViewportSize({width:390,height:844})
await shot('phone')
await page.setViewportSize({width:1280,height:720})
const click=a=>page.locator('[data-a="'+a+'"]:visible').last().click()
await click('dealer')
await page.waitForTimeout(2500);await shot('arrival')
await page.locator('#display:visible').waitFor({timeout:60000})
await page.waitForTimeout(3300);await shot('showroom')
await click('walk');await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');await shot('walk')
await click('inspect')
await page.setViewportSize({width:390,height:844});await page.waitForTimeout(800);await shot('phone-dealer')
await page.setViewportSize({width:1280,height:720})
await click('leave')
const home=async()=>{await page.keyboard.press('m');await page.locator('[data-nav=home]').click()}
await click('interact');await page.locator('[data-service=shop]').click();await click('try-6')
await page.waitForTimeout(1300);await shot('gear')
assert.equal(JSON.parse(await page.evaluate(()=>localStorage.sandala)).suit,4)
await click('gear-1');await click('close');await home()
await click('garage');await click('upgrade');await click('close');await home()
await click('dealer');await click('next');await click('purchase')
await click('pay');await click('finishpay')
await click('rev');await page.waitForTimeout(300)
await page.reload({waitUntil:'networkidle'})
console.log(await page.evaluate(()=>localStorage.sandala))
assert.equal(await page.locator('#money').textContent(),(50000-95-100-marketIndex.get('1').price).toLocaleString('en-US'))
await click('explore')
await page.waitForTimeout(2600);await shot('ride')
const nav=k=>page.locator('[data-nav="'+k+'"]').click()
const overview=async(i,season)=>{
 await click('map')
 await page.locator('.atlas-list button').nth(i).click()
 await page.selectOption('[data-opt=season]',season)
 await nav('view');await page.waitForTimeout(750)
}
await overview(0,'spring');await shot('village');await click('skip')
await overview(11,'spring');await shot('tools/mosque');await click('skip')
await overview(4,'spring');await shot('tools/spring');await click('skip')
await overview(4,'summer');await shot('tools/summer');await click('skip')
assert.equal(await page.evaluate(()=>JSON.parse(localStorage.sandala).district.season),'summer')
await page.waitForFunction(()=>window.engineLevel?.()>.001)
await click('settings')
await page.locator('#volume').fill('0')
await click('close')
await page.waitForTimeout(1100)
assert.ok(await page.evaluate(()=>window.engineLevel()<.0001))
await click('settings')
await page.locator('#volume').fill('64')
await click('close')
await page.waitForFunction(()=>window.engineLevel()>.001)
const visit=async(i,key)=>{
 await click('map');await nav('facilities')
 await page.locator('.atlas-list button').nth(i).click()
 await nav('jump');await click('interact')
 await page.locator('[data-service="'+key+'"]').click()
}
await visit(2,'dealer');await page.locator('#display:visible').waitFor();await click('leave')
await page.keyboard.press('f')
await page.keyboard.down('w')
await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>8)
await page.keyboard.up('w')
await page.keyboard.press('q');await page.locator('[data-confirm]').click()
await page.locator('.courier-run').waitFor();await shot('route')
await page.keyboard.press('q');await page.locator('[data-abandon]').click()
await visit(5,'events');await page.locator('#series [data-e=mode-quick]').waitFor()
await shot('race');await page.keyboard.press('Escape')
await visit(0,'hospital')
await page.locator('#care:visible').waitFor()
assert.equal(await page.locator('#care h2').textContent(),'قسم الطوارئ')
await shot('hospital');await click('discharge')
await page.waitForFunction(()=>document.querySelector('#action').textContent.includes('المستشفى'))
console.log('Village admission and activity return verified')
assert.equal(errors.length,0)
}finally{server.close();await browser.close()}
