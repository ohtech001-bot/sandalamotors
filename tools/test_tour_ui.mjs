import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 p.setDefaultTimeout(45000)
 await p.addInitScript(()=>{if(!localStorage.sandala)localStorage.sandala=JSON.stringify({owned:[0,138],id:138,cash:500,assist:true,autoGas:true,quality:1.25,graphics:2,simulation:true})})
 const btn=k=>p.locator('#series [data-e="'+k+'"]')
 const go=k=>btn(k).click()
 const shot=async n=>{await p.waitForTimeout(220);await p.screenshot({path:'tools/tour-'+n+'.jpg',quality:92})}
 async function open(){
   await p.locator('body:not(.loading) [data-a=events]').click()
   await go('mode-career')
   await go('stages')
 }
 await p.goto(new URL('../Sandala.html',import.meta.url).href)
 await open()
 assert.ok(await btn('stage-1').isDisabled())
 await shot('intro')
 await go('stage-0');await go('start')
 await p.locator('.race-hud').waitFor()
 await p.waitForFunction(()=>Number(document.querySelector('.race-speed b').textContent)>=64)
 await shot('start')
 await p.waitForTimeout(6100);await shot('ride')
 await p.locator('.stage-result').waitFor({timeout:125000})
 await shot('results')
 const progress=await p.evaluate(()=>JSON.parse(localStorage.sandala).career.stars)
 assert.ok(progress[0]>0)
 await go('stages')
 assert.ok(await btn('stage-1').isEnabled())
 await p.reload();await open()
 assert.ok(await btn('stage-1').isEnabled())
 for(const [width,height] of [[390,844],[844,390]]){
   await p.setViewportSize({width,height})
   await shot('series-'+width)
   assert.ok(await p.locator('#series').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 }
 await go('stage-1');await go('stages');await go('cups')
 assert.ok(await btn('cup-0').isEnabled())
 assert.deepEqual(errors,[])
 console.log('Tour lock, race, award and reload verified.',progress)
}finally{await browser.close()}
