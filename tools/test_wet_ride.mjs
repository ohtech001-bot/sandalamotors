import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Offline smoke test for the final portable build. Observe render targets
// without changing the shader, camera or the normal scene graph.
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1100,height:560},hasTouch:true,isMobile:true,offline:true})
 p.setDefaultTimeout(35000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,850))})
 await p.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({cash:900,owned:[0,138],id:138,graphics:2,quality:1.25,adaptive:false,simulation:true})
   window.passes=0
   const gl=WebGL2RenderingContext.prototype,viewport=gl.viewport
   gl.viewport=function(x,y,w,h){
     if(w===448&&h===252)window.passes++
     return viewport.apply(this,arguments)
   }
 })
 const shot=async n=>{
   await p.waitForTimeout(650)
   await p.screenshot({path:'tools/weather-'+n+'.jpg',quality:95})
 }
 const ui=id=>p.locator('[data-a="'+id+'"]:visible').first().tap()
 const nav=id=>p.locator('[data-nav="'+id+'"]').tap()
 const opt=(k,v)=>p.locator('[data-opt="'+k+'"]').selectOption(v)
 const list=p.locator('.atlas-list button')
 const balance=()=>p.evaluate(()=>JSON.parse(localStorage.sandala).cash)
 await p.goto(new URL('../Sandala.html',import.meta.url).href)
 await p.locator('body:not(.loading) [data-a=explore]').tap()
 await p.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
 await shot('morning')
 assert.equal(await p.evaluate(()=>window.passes),0)
 await ui('map')
 await nav('local')
 assert.equal(await list.count(),12)
 for(let n=0;n<12;n++){
   await list.nth(n).tap()
   await nav('view')
   await p.locator('#overlook:visible').waitFor()
   assert.ok(await p.locator('#pickup').isHidden())
   await shot(n>1?'local-'+n:n?'shelter':'nursery')
   await ui('skip')
   await ui('map')
   await nav('local')
 }
 await opt('clock','22')
 await opt('weather','rain')
 await nav('shops')
 assert.equal(await list.count(),9)
 await list.first().tap()
 await nav('view')
 await p.locator('#pickup:visible').waitFor()
 await shot('bakery')
 const before=await balance()
 await ui('pickup')
 await p.locator('[data-confirm]').tap()
 await p.locator('#task:not(:empty)').waitFor()
 await p.waitForFunction(()=>window.passes>2)
 await shot('rain')
 await ui('map')
 await nav('clear')
 await p.locator('#task:empty').waitFor({state:'attached'})
 assert.equal(await balance(),before)
 await ui('map')
 await opt('clock','9')
 await opt('weather','rain')
 await list.first().tap()
 await nav('jump')
 await shot('wet')
 assert.deepEqual(errors,[])
 console.log('Day/rain mirror target, 12 local stops, 9 businesses, cancellation and lighting passed')
}finally{await browser.close()}
