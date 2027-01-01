// Exercise the real vehicle market with touch gestures, insets and short
// landscape screens. Use --webkit to verify Safari's rendering engine.
import {chromium,webkit} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {catalog} from '../catalog.js'

const out='.local-tools/market-mobile'
await mkdir(out,{recursive:true})
const apple=process.argv.includes('--webkit')
const server=await createServer({cacheDir:'.local-tools/market-mobile-vite',server:{host:'127.0.0.1',hmr:false,watch:null}})
let browser,page
const errors=[]
try{
 await server.listen()
 browser=apple?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 page.setDefaultTimeout(60000)
 const tap=s=>page.locator(s+':visible').first().tap()
 const mk=k=>tap('[data-m="'+k+'"]')
 const snap=async name=>{await page.screenshot({path:out+'/'+(apple?'webkit-':'')+name+'.jpg',quality:95});console.log(name)}
 const layout=async(width,height,left=0,right=0)=>{
   await page.setViewportSize({width,height})
   const issues=await page.evaluate(async([l,r])=>{
     document.documentElement.style.setProperty('--game-safe-left',l+'px')
     document.documentElement.style.setProperty('--game-safe-right',r+'px')
     await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
     const problems=[]
     const area=el=>el.getBoundingClientRect()
     for(const el of document.querySelectorAll('.mk-filter select')){
       if(getComputedStyle(el).appearance!=='none')problems.push(el.id+' uses the native theme')
     }
     for(const el of document.querySelectorAll('dialog .top button,.mk-filter select,.mk-nav [aria-pressed=true],.mk-wallet,.mk .mk-info,.mk-list,.mk-id')){
       const {x,y,width,height,bottom,right}=area(el)
       if(!width||!height){problems.push(el.className+' hidden');continue}
       if(x<l-1||y<0||right>innerWidth-r+1||bottom>innerHeight+1)problems.push((el.id||el.dataset.m||el.dataset.a||el.className)+' touches unsafe area at '+[x,y,right,bottom])
       if(!el.contains(document.elementFromPoint(x+width/2,y+height/2)))problems.push((el.id||el.dataset.m||el.className)+' blocked')
       if(!el.matches('.mk-nav button')&&el.scrollWidth>el.clientWidth+2&&!el.matches('select'))problems.push((el.id||el.className)+' overflows')
     }
     if(area(document.querySelector('.mk-list')).height<70)problems.push('list collapsed')
     return problems
   },[left,right])
   assert.deepEqual(issues,[],width+'×'+height+' '+issues.join(', '))
 }
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({id:0,cash:150000,owned:[0],graphics:0,volume:0,
     district:{liveSettings:true,weather:'clear',clock:'13',season:'spring',adhan:false}})
 })
 await page.goto(server.resolvedUrls.local[0])
 await tap('body:not(.loading) #home [data-a=market]')
 await layout(844,390,47,21)
 await snap('new')
 await mk('tab-data')
 await layout(844,390,47,21)
 assert.equal(await page.locator('.mk-list button').count(),catalog.length)
 assert.ok(await page.locator('.mk-specs').isVisible())
 await snap('guide')
 await layout(568,320)
 await snap('short')
 const reference=catalog.find(r=>!r.playable)
 await mk('pick-'+reference.key)
 assert.equal(await page.locator('.mk-id h3').textContent(),reference.name)
 assert.equal(await page.locator('[data-m=preview]').count(),0)
 await snap('reference')
 await mk('compare')
 await mk('pick-bicycle')
 assert.ok(await page.locator('.mk-pair').count()>1)
 await snap('compare')
 await mk('cancel')
 await mk('preview')
 assert.equal(await page.locator('.mk-nav [aria-pressed=true]').getAttribute('data-m'),'tab-new')
 await layout(568,320)
 await snap('compact')
 await mk('tab-life')
 await snap('life')
 await mk('tab-used')
 await mk('pick-bicycle')
 await mk('go')
 await mk('buy')
 await snap('invoice')
 await mk('confirm')
 await snap('key')
 assert.ok(await page.locator('.mk-key').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight))
 await mk('tab-life')
 assert.match(await page.locator('.mk-life section:last-child').innerText(),/شراء/)
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.sandala).market.active),'bicycle')
 assert.deepEqual(errors,[])
 console.log('Mobile vehicle market, reference prices, comparison, checkout and history passed')
}catch(err){await page?.screenshot({path:out+'/'+(apple?'webkit-':'')+'failure.jpg'});throw err}
finally{await browser?.close();await server.close()}
