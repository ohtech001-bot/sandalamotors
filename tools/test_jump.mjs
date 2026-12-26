import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {bikes} from '../data.js'

const id=bikes.findIndex(bike=>bike.name==='Yamaha YZ450F')
assert.ok(id>0)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
 await page.addInitScript(id=>{
   localStorage.sandala=JSON.stringify({id,cash:500,owned:[0,id],quality:1.25,graphics:2,adaptive:true,assist:true,simulation:true})
 },id)
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await page.locator('body:not(.loading) [data-a=events]').click()
 await page.locator('[data-e=mode-stunt]').click()
 await page.locator('[data-e=start]').click()
 await page.locator('.race-hud').waitFor()
 const read=()=>page.locator('.race-hud').evaluate(h=>({
   speed:+h.querySelector('.speed-readout b').textContent,
   rpm:+h.querySelector('.engine-rpm').textContent,
   segments:h.querySelectorAll('.tach-scale .lit').length,
   gear:h.querySelector('.race-gear').textContent,
   landing:h.querySelector('.race-best').textContent
 }))
 const idle=await read()
 assert.equal(idle.speed,0)
 await page.keyboard.down('w')
 await page.waitForFunction(()=>parseInt(document.querySelector('.race-lap').textContent)>=61)
 const jump=await read()
 assert.ok(jump.speed>35&&jump.rpm>idle.rpm&&jump.segments>0&&+jump.gear>0)
 await page.screenshot({path:'tools/dune-flight.jpg',quality:93})
 await page.waitForFunction(()=>!document.querySelector('.race-best').textContent.includes('• 0.0 s'))
 const landing=await read()
 await page.keyboard.up('w')
 await page.keyboard.down('s')
 await page.waitForFunction(()=>+document.querySelector('.race-speed b').textContent===0)
 await page.keyboard.up('s')
 await page.waitForFunction(()=>document.querySelector('.race-gear').textContent==='N')
 const stopped=await read()
 assert.ok(stopped.rpm<jump.rpm&&stopped.segments<jump.segments)
 assert.deepEqual(errors,[])
 console.log({idle,jump,landing,stopped})
}finally{await browser.close()}
