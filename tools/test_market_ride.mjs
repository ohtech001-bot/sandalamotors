import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import records from '../assets/geodata/shopfronts.json' with {type:'json'}
import commerce from '../assets/geodata/commerce.json' with {type:'json'}

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:932,height:430},hasTouch:true,isMobile:true,offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 page.setDefaultTimeout(32000)
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({id:0,cash:1100,graphics:1,adaptive:false,quality:1})
 })
 const tap=selector=>page.locator(selector).first().tap()
 const nav=key=>tap('[data-nav='+key+']')
 const button=key=>tap('[data-a='+key+']:visible')
 const list=page.locator('.atlas-list button')
 const shot=async key=>{
   await page.waitForTimeout(600)
   await page.screenshot({path:'tools/market-'+key+'.jpg',quality:94})
 }
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await tap('body:not(.loading) [data-a=explore]')
 await page.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
 for(const [i,place] of [...records,...commerce.places].entries()){
   await button('map')
   await nav('shops')
   assert.equal(await list.count(),9)
   await list.nth(i).tap()
   const ref=page.locator('.atlas-place a')
   if(place.provisional){
     assert.equal(await ref.count(),0)
     assert.match(await page.locator('.atlas-place small').textContent(),/مؤقت/)
   }else assert.match(await ref.getAttribute('href'),/^https:\/\/www\.google\.com\/maps(?:\?cid=\d+|\/search\/\?api=1&query=[\d.,]+)$/)
   if(place.source)assert.equal(await ref.getAttribute('href'),place.source)
   assert.equal(await page.locator('.atlas-place b').textContent(),place.ar)
   assert.ok(await page.locator('[data-nav=gps]').isEnabled())
   if(i===2)await shot('mobile')
   if(i===5){await nav('in');await nav('in');await shot('pin')}
   await nav('view')
   await page.locator('#pickup:visible').waitFor()
   assert.equal(await page.locator('#overlook b').textContent(),place.ar)
   await shot(place.trade||'nursery')
   await button('skip')
   await page.locator('#action:visible').waitFor()
   assert.ok((await page.locator('#action').textContent()).includes(place.ar))
 }
 await button('map')
 await nav('shops')
 await nav('marketride')
 await page.waitForFunction(()=>document.querySelector('#task').textContent.includes('1/9'))
 assert.ok((await page.locator('#task').textContent()).includes(commerce.places[0].ar))
 await shot('start')
 await button('map')
 await nav('clear')
 await page.locator('#task:empty').waitFor({state:'attached'})
 await page.setViewportSize({width:1280,height:710})
 await button('map')
 await nav('shops')
 await shot('atlas')
 await nav('jump')
 await shot('street')
 await page.keyboard.press('e')
 await page.locator('#pickup:visible').waitFor()
 await shot('window')
 await button('pickup')
 assert.equal(await page.locator('[data-offer]').count(),3)
 await page.locator('[data-confirm]').tap()
 await page.waitForFunction(()=>document.querySelector('#task').textContent.includes('توصيل'))
 assert.deepEqual(errors,[])
 console.log('Nine shop views, mapped and provisional businesses, ride, cancellation and pickup passed offline')
}finally{await browser.close()}
