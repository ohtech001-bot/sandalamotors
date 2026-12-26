import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startRun,stepRun} from '../competition.js'
import {circuit} from '../circuits.js'
import {loadCareer,settle} from '../career.js'

// Produce an actual trial with the simulation, then import it in a clean browser.
const profile={id:0,cash:980,owned:[0],meters:0,quality:1.25,graphics:2,assist:true,simulation:false}
loadCareer(profile)
const sim=startRun(circuit(2),{id:0,mode:'time',assist:true,simulation:true,weather:'cycle',laps:1},profile)
while(!sim.done&&sim.time<80)stepRun(sim,{gas:1,turn:0,brake:0})
settle(sim,profile)
assert.equal(Object.keys(profile.career.ghosts).length,1)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 page.setDefaultTimeout(30000)
 await page.addInitScript(data=>{localStorage.sandala=JSON.stringify(data)},profile)
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 const btn=k=>page.locator('#series [data-e="'+k+'"]')
 const go=k=>btn(k).first().click()
 const shot=async k=>{await page.waitForTimeout(180);await page.screenshot({path:'tools/'+k+'.jpg',quality:91})}
 await page.locator('body:not(.loading) [data-a=events]').click()
 for(const [width,height] of [[1280,720],[390,844],[844,390],[320,568]]){
   await page.setViewportSize({width,height})
   await shot('modes-'+width)
   assert.ok(await page.locator('#series').evaluate(r=>r.scrollWidth<=r.clientWidth+1),'wide at '+width)
 }
 await page.setViewportSize({width:1280,height:720})
 await go('mode-friends')
 await page.getByText(/الملف المستقل/).waitFor()
 await go('menu');await go('mode-daily')
 assert.match(await page.locator('.grid-config small').first().innerText(),/اليوم/)
 await go('menu');await go('mode-ghost')
 assert.match(await page.locator('.grid-config').innerText(),/SIM/)
 assert.match(await page.locator('.map-panel').innerText(),/PB/)
 await go('start');await page.locator('.race-hud').waitFor()
 await page.keyboard.down('w')
 await page.waitForFunction(()=>+document.querySelector('.race-speed b').textContent>50)
 await page.keyboard.up('w');await page.waitForTimeout(750);await shot('ghost-challenge')
 await go('pause');await go('menu')
 await go('mode-chase')
 await shot('pursuit-setup')
 await go('start');await page.locator('.pursuit').waitFor()
 await page.waitForFunction(()=>document.querySelector('.pursuit progress').value>.32)
 await shot('patrol')
 await btn('highlight').waitFor()
 assert.match(await page.locator('.race-sheet h2').innerText(),/الدورية/)
 await go('highlight')
 await page.locator('.replay-bar').waitFor()
 await page.waitForTimeout(3500)
 await shot('patrol-replay')
 await go('results');await go('menu')
 await go('mode-ride');await go('village')
 await page.locator('.exploring #hud:visible').waitFor()
 assert.deepEqual(errors,[])
 console.log('Passed 4 menus, standalone room fallback, daily, restored ghost, patrol capture, highlight, village')
}finally{await browser.close()}
