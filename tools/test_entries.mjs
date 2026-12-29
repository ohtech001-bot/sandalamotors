import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const phone=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true})
 const errors=[]
 phone.on('pageerror',e=>errors.push(e.message))
 phone.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 phone.setDefaultTimeout(21000)
 await phone.goto(new URL('../Sandala.html',import.meta.url).href)
 const tap=selector=>phone.locator(selector).first().tap()
 const tab=key=>tap('[data-nav="'+key+'"]')
 const photo=async name=>{
   await phone.waitForTimeout(1200)
   await phone.screenshot({path:'tools/edge-'+name+'.jpg',quality:94})
 }
 await phone.locator('body:not(.loading)').waitFor({state:'attached'})
 await tap('[data-a=explore]')
 await phone.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
 for(const [width,height] of [[320,568],[390,844],[480,320],[568,320],[844,390],[1280,720]]){
   await phone.setViewportSize({width,height})
   await phone.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
   if(width<=height){await phone.locator('#rotatePhone:modal').waitFor();continue}
   await phone.locator('#rotatePhone').waitFor({state:'hidden'})
   const overlaps=await phone.evaluate(()=>{
     const zoom=document.querySelector('#mapZoom'),a=zoom.getBoundingClientRect()
     const issues=[]
     if(a.width<44||a.height<44||!zoom.contains(document.elementFromPoint(a.x+22,a.y+22)))issues.push('zoom')
     for(const other of document.querySelectorAll('header button,.balance,#skytime,#safeRoad,#mini')){
       if(other.offsetWidth===0)continue
       const b=other.getBoundingClientRect()
       if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)issues.push(other.outerHTML.slice(0,60))
     }
     return issues
   })
   assert.deepEqual(overlaps,[],width+' '+overlaps.join(' '))
 }
 for(const scale of ['2×','0.5×','1×']){
   await tap('#mapZoom')
   assert.equal(await phone.locator('#mapZoom b').textContent(),scale)
 }
 await tap('header [data-a=settings]')
 await tap('dialog [data-a=map]')
 await tab('entries')
 assert.equal(await phone.locator('.atlas-list .crossing').count(),9)
 await photo('map')
 for(const i of [0,1,2]){
   if(i){await tap('#mini');await tab('entries')}
   await phone.locator('.atlas-list button').nth(i).tap()
   assert.equal(await phone.locator('[data-nav=gps]').isEnabled(),true)
   await tab('view')
   await phone.locator('#overlook:visible').waitFor()
   await photo('view'+i)
   await tap('#skip')
 }
 await tap('#mini');await phone.locator('.atlas-list button').first().tap();await tab('jump')
 await phone.setViewportSize({width:844,height:390})
 await tap('#mini');await tab('entries');await photo('landscape')
 await tab('gps')
 await phone.locator('#task[data-turn]').waitFor()
 await phone.waitForTimeout(1500)
 await photo('gps')
 await phone.setViewportSize({width:320,height:568})
 await photo('phone')
 await phone.locator('#rotatePhone:modal').waitFor()
 await phone.setViewportSize({width:640,height:360})
 await tap('#mini');await photo('restored')
 assert.equal(await phone.locator('[data-nav=entries]').getAttribute('aria-pressed'),'true')
 await tab('clear')
 await phone.locator('#task:empty:not([data-turn])').waitFor({state:'attached'})
 assert.deepEqual(errors,[])
 console.log('Pause map, 9 road entries, 3 radar scales, heading cues and six touch viewports verified')
}finally{await browser.close()}
