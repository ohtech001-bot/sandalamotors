import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Real home shortcuts, guided entrance, try-on, purchase and close. A fresh
// browser context keeps the fixture's purchases out of the player's save.
const server=await createServer({cacheDir:'.local-tools/rider-shop-vite',
 server:{host:'127.0.0.1',watch:null,hmr:false}})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)})
 page.setDefaultTimeout(90000)
 const base=server.resolvedUrls.local[0]
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({cash:3000,owned:[0],items:[0,4],suit:4,helmet:0,id:0,
     volume:0,graphics:0,reduceMotion:true,district:{clock:'13',season:'spring',weather:'clear',liveSettings:true,adhan:false}})
 })
 await page.goto(base,{waitUntil:'networkidle'})
 const tap=sel=>page.locator(sel).tap()
 const sizes=[[844,390,47,34],[568,320],[568,240],[480,320]]
 const fit=async(width,height,left=0,right=0)=>{
   await page.setViewportSize({width,height})
   await page.evaluate(async ([a,b])=>{
     const style=document.documentElement.style
     style.setProperty('--game-safe-left',a+'px');style.setProperty('--game-safe-right',b+'px')
     await document.fonts.ready
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   },[left,right])
   const issues=await page.evaluate(([l,r])=>{
     const dialog=document.querySelector('dialog[open]')
     const out=[],box=dialog.getBoundingClientRect()
     if(box.left<l-1||box.right>innerWidth-r+1||box.top<0||box.bottom>innerHeight+.5)out.push('unsafe bounds')
     for(const el of [dialog,...dialog.querySelectorAll('article,.gearItems,.guidePages,.guideNav,button')]){
       if(el.scrollWidth>el.clientWidth+1)out.push('overflow '+el.className)
       if(el.matches('button')&&(el.offsetWidth<44||el.offsetHeight<44))out.push('undersized '+el.outerHTML.slice(0,88))
     }
     return out
   },[left,right])
   assert.deepEqual(issues,[],width+'×'+height+': '+issues.join(', '))
 }
 await tap('body:not(.loading) #home [data-a=help]')
 assert.match(await page.locator('.guidePages section:visible').innerText(),/الدواسات/)
 for(const size of sizes){
   await fit(...size)
   for(const id of [3,4,0]){
     await tap('[data-guide="'+id+'"]')
     assert.ok(await page.locator('.guidePages section').nth(id).isVisible())
   }
 }
 await tap('dialog[open] [data-a=close]')
 await page.setViewportSize({width:844,height:390})
 await tap('#home [data-a=shop]')
 await page.locator('dialog[open][data-panel=shop] .gearItems').waitFor()
 const shelf=page.locator('.gearItems')
 for(const size of sizes)await fit(...size)
 await fit(568,320)
 const position=()=>shelf.evaluate(el=>el.scrollTop)
 await shelf.evaluate(el=>{el.scrollTop=el.scrollHeight})
 const at=await position()
 assert.ok(at>0)
 await tap('[data-a=try-7]')
 assert.equal(await position(),at)
 assert.equal(await page.locator('.gearItems .selected [data-a=try-7]').count(),1)
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
 assert.equal((await read()).suit,4)
 await tap('[data-a=gear-7]')
 assert.equal(await position(),at)
 const save=await read()
 assert.equal(save.suit,7)
 assert.equal(save.cash,2700)
 await tap('dialog[open] [data-a=close]')
 await page.locator('body.exploring:not(.indoor)').waitFor({state:'attached'})
 assert.deepEqual(errors,[])
 console.log('Mobile field guide, equipment shortcut, safe areas, touch targets, try-on, scroll, purchase and exit passed')
}finally{
 await browser?.close()
 await server.close()
}
