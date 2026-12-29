// Exercise the complete purchase path using an isolated local test save.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {bikes} from '../data.js'
import {works,worksBrand} from '../equipment.js'

const server=await createServer({configFile:false,cacheDir:'.local-tools/works-vite',server:{host:'127.0.0.1',port:4248,hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
 const errors=[]
 page.setDefaultTimeout(35000)
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,180));console.log(errors.at(-1))}})
 await page.addInitScript(()=>{
   if(!localStorage.sandala)localStorage.sandala=JSON.stringify({district:{clock:'13',weather:'clear',season:'spring',liveSettings:true,adhan:false},cash:20000,owned:[0,137],items:[0,1,4,7],quality:1.25,graphics:2})
 })
 await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
 const sel=selector=>page.locator(selector)
 const click=a=>sel('[data-a="'+a+'"]:visible').last().click()
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
 const shot=async name=>{
   await page.waitForTimeout(320)
   await page.screenshot({path:'tools/works-'+name+'.jpg',quality:91})
 }
 await sel('body:not(.loading) [data-a=dealer]').click()
 await page.locator('#display:visible').waitFor()
 await sel('#worksToggle').click()
 assert.equal(await sel('#brand').inputValue(),worksBrand)
 assert.equal(await sel('#models option').count(),12)
 let cash=20000
 for(const [index,bike] of works.entries()){
   const id=bikes.indexOf(bike)
   await page.selectOption('#models',String(id))
   assert.equal(await sel('#bikeName').textContent(),bike.name)
   const stats=await sel('#dyno dd').allTextContents()
   assert.ok(stats.every(s=>parseFloat(s)>0))
   await shot(bike.build)
   if(!index)for(const [width,height] of [[390,844],[844,390],[1280,720]]){
     await page.setViewportSize({width,height})
     await shot(width)
     const overlaps=await page.evaluate(()=>{
       const buttons=Array.from(document.querySelectorAll('#inside :is(button,#brand,#category,#dyno,.balance)')).filter(el=>el.offsetWidth)
       return buttons.flatMap((b,i)=>{
         const a=b.getBoundingClientRect()
         return buttons.slice(i+1).filter(c=>{
           const rect=c.getBoundingClientRect()
           return a.left+1<rect.right&&a.right-1>rect.left&&a.top+1<rect.bottom&&a.bottom-1>rect.top
         }).map(c=>[b.id||b.dataset.a,c.id||c.dataset.a])
       })
     })
     assert.deepEqual(overlaps,[])
   }
   await sel('#mix').fill('#da312b')
   await click('purchase')
   if(!index){
     await click('cancelpay')
     assert.equal((await save()).cash,cash)
     await click('purchase')
   }
   await click('pay')
   await click('finishpay')
   const result=await save()
   cash-=bike.price
   assert.equal(result.cash,cash)
   assert.equal(result.id,id)
   assert.equal(result.colors[id],'#da312b')
   assert.ok(result.owned.includes(id)&&result.owned.includes(137))
   console.log(bike.name,stats)
 }
 await click('leave');await page.keyboard.press('m');await page.locator('[data-nav=home]').click()
 await click('garage')
 for(const key of ['levels','brakes','tires','suspension']){
   await click(key)
   await click('upgrade')
 }
 await click('paint');await sel('#pit-wheel').fill('#895af2');await click('apply')
 await click('gear');await sel('.pit [data-a=helmet][data-v="1"]').click();await sel('.pit [data-a=suit][data-v="7"]').click();await click('apply')
 await click('compare')
 await page.selectOption('[data-pick=compare]',String(bikes.indexOf(works[1])))
 await shot('compare')
 await page.reload({waitUntil:'networkidle'})
 const bought=await save()
 assert.equal(bought.owned.length,14)
 assert.equal(bought.id,bikes.indexOf(works.at(-1)))
 assert.equal(bought.helmet,1)
 assert.equal(bought.suit,7)
 assert.equal(bought.wheels[bought.id],'#895af2')
 assert.equal(bought.cash,cash-310)
 for(const part of ['levels','brakes','tires','suspension'])assert.equal(bought[part][bought.id],1)
 assert.deepEqual(errors,[])
 console.log('Works purchases, upgrades and rider kit survived a reload')
}finally{await browser.close();await server.close()}
