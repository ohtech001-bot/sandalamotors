import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {purchase,marketIndex,resale} from '../catalog.js'
import {stationQuote} from '../districtServices.js'
import {readSave} from '../storage.js'
const out='.local-tools/station'
await mkdir(out,{recursive:true})
const s=readSave({id:0,owned:[],cash:400000,graphics:1,volume:0,meters:0,best:0,quality:1,reduceMotion:true,
  district:{liveSettings:true,weather:'clear',clock:'13',season:'spring',adhan:false}})
assert.ok(purchase(s,'ev','#167d91'))
s.energy.ev=40
const cost=stationQuote(marketIndex.get('ev'),40).price
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:920,height:440},hasTouch:true})
const errors=[]
page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)})
page.setDefaultTimeout(75000)
const click=q=>page.locator(q+':visible').first().click()
const a=k=>click('[data-a="'+k+'"]'),n=k=>click('[data-nav="'+k+'"]'),m=k=>click('[data-m="'+k+'"]')
const read=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
const snap=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:94})
try{
 await page.addInitScript(profile=>{if(!localStorage.sandala)localStorage.sandala=JSON.stringify(profile)},s)
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await click('body:not(.loading) [data-a="play"]')
 const visit=async(index,service)=>{
   await page.locator('.atlas-list button').nth(index).click()
   await n('jump')
   await page.waitForFunction(()=>document.getElementById('action').textContent.includes('اركن'))
   await a('interact')
   await page.waitForSelector('[data-service="'+service+'"]:visible')
 }
 await visit(6,'charge')
 assert.equal(await page.locator('[data-service="fuel"]').count(),0)
 await click('[data-service="charge"]')
 await page.waitForTimeout(1100)
 await snap('charging')
 await page.keyboard.press('Escape')
 await page.waitForTimeout(6700)
 assert.equal((await read()).cash,s.cash)
 assert.equal((await read()).energy.ev,40)
 await a('interact')
 await click('[data-service="charge"]')
 await page.waitForFunction(()=>JSON.parse(localStorage.sandala).energy.ev===100)
 const paid=await read()
 assert.equal(paid.cash,s.cash-cost)
 console.log('Charge cancellation and exactly one debit of',cost)
 await a('map');await n('facilities');await visit(2,'market')
 await click('[data-service="market"]')
 await m('tab-used');await m('pick-compact');await m('trade');await snap('trade')
 await m('confirm');await m('take')
 const traded=await read()
 assert.equal(traded.market.active,'compact')
 assert.equal(traded.market.units.ev,undefined)
 assert.equal(traded.cash,paid.cash+resale(paid,'ev')-traded.market.units.compact.paid)
 await page.waitForFunction(()=>document.getElementById('action').textContent.includes('اركن'))
 await a('interact');await click('[data-service="market"]')
 await m('tab-garage');await m('sell');await m('confirm')
 assert.equal((await read()).cash,traded.cash+resale(traded,'compact'))
 assert.equal((await read()).market.active,'')
 assert.deepEqual((await read()).owned,[])
 await page.keyboard.press('Escape')
 await page.waitForSelector('.on-foot #task:not(:empty)',{state:'attached'})
 assert.deepEqual(errors,[])
 console.log('Trade, resale and return to walking passed')
} catch(error){await snap('failure');throw error}finally{await browser.close()}

