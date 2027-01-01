// Touch the game through the physical, portrait iPhone viewport. Native
// pickers and focused search inputs would escape the rotated game frame.
import {chromium,webkit,devices} from 'playwright'
import assert from 'node:assert/strict'
import {createRoomServer} from '../server.mjs'
const apple=process.argv.includes('--webkit')
const site=createRoomServer()
const browser=apple?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
await new Promise(done=>site.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+site.address().port+'/?source=app'
const name=apple?'webkit':'chrome'
try{
 const phone=await browser.newPage({...devices['iPhone 13'],viewport:{width:390,height:844},deviceScaleFactor:1,serviceWorkers:'block'})
 phone.setDefaultTimeout(30000)
 const errors=[]
 phone.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 await phone.addInitScript(()=>{
   if(location.protocol!=='http:')return
   delete Navigator.prototype.serviceWorker
   if(window===top){
     Object.defineProperty(navigator,'standalone',{value:true})
     window.attempts=0
     if(screen.orientation)Object.defineProperty(screen.orientation,'lock',{value:async()=>{window.attempts++;throw new Error('Rotation locked')}})
     localStorage.sandala=JSON.stringify({owned:[0],id:0,cash:500,volume:0,quality:.7,graphics:0})
   }
   window.searchFocus=0
   document.addEventListener('focusin',e=>{if(e.target.matches('input[type=search]'))window.searchFocus++})
 })
 await phone.goto(url,{waitUntil:'domcontentloaded'})
 const outer=await phone.locator('#sandalaLandscape').elementHandle()
 const frame=await outer.contentFrame()
 await frame.waitForSelector('html[data-clockwise] body:not(.loading) #home')
 await outer.evaluate(el=>{
   el.style.setProperty('--top','47px');el.style.setProperty('--bottom','34px')
   dispatchEvent(new Event('resize'))
 })
 const shot=label=>phone.screenshot({path:'tools/forms-'+name+'-'+label+'.jpg',quality:92})
 const tap=async sel=>{
   const el=typeof sel==='string'?frame.locator(sel).first():sel
   await el.waitFor()
   await el.evaluate(e=>e.scrollIntoView({block:'nearest',inline:'nearest'}))
   const [x,y,ok]=await el.evaluate(e=>{
     const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
     return [x,y,e.contains(document.elementFromPoint(x,y))]
   })
   assert.ok(ok,'Blocked: '+sel)
   const {width,height}=phone.viewportSize()
   await phone.touchscreen.tap(...(width<height?[width-y,x]:[x,y]))
 }
 const picker='#landscapeTools[open]'
 const visible=async mode=>{
   await frame.waitForSelector(picker+'[data-view='+mode+']')
   const rect=await frame.locator(picker).evaluate(d=>{
     const r=d.getBoundingClientRect(),c=d.querySelector('.pickerContent')
     return {left:r.left,right:r.right,bottom:r.bottom,top:r.top,w:innerWidth,h:innerHeight,overflow:c.scrollWidth-c.clientWidth,scroll:c.scrollHeight-c.clientHeight}
   })
   assert.ok(rect.top>=0&&rect.left>=0&&rect.right<=rect.w+1&&rect.bottom<=rect.h+1&&rect.overflow<=1,JSON.stringify(rect))
   if(mode==='keyboard')assert.ok(rect.scroll<2,JSON.stringify(rect))
 }
 const option=value=>tap(picker+' [data-option="'+value+'"]')
 const key=label=>tap(frame.locator('.pickerKeys button').getByText(label,{exact:true}).first())
 await tap('#home [data-a=market]')
 await tap('[data-m=tab-data]')
 await tap('#mk-kind')
 await visible('choices')
 await shot('category')
 if(!apple){
   // Physical rightward swipe is upward inside the portrait-locked shell's
   // clockwise frame. Scroll the list itself, not the game below.
   const cdp=await phone.context().newCDPSession(phone)
   const drag=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x!=null?[{id:1,x,y:380}]:[]})
   await drag('touchStart',78)
   for(let x=90;x<281;x+=15)await drag('touchMove',x)
   await drag('touchEnd')
   await frame.waitForFunction(()=>document.querySelector('.pickerContent').scrollTop>40,null,{timeout:4500})
   await phone.waitForTimeout(360)
 }
 await option('car')
 assert.equal(await frame.locator('#mk-kind').inputValue(),'car')
 await tap('#mk-kind')
 await option('')
 await tap('#mk-price')
 await option('25000')
 assert.equal(await frame.locator('#mk-price').inputValue(),'25000')
 await tap('#mk-price')
 await option('')
 await tap('#mk-make')
 await option('Yamaha')
 assert.equal(await frame.locator('#mk-make').inputValue(),'Yamaha')
 await tap('.mk-left input[type=search]')
 await visible('keyboard')
 await key('Y');await key('A')
 await shot('search')
 await tap('.pickerApply')
 assert.equal(await frame.locator('.mk-left input').inputValue(),'YA')
 assert.ok(await frame.locator('.mk-list button').count()>0)
 await tap('.mk-left input[type=search]')
 await key('عربي')
 await key('س')
 await tap('.pickerClose')
 assert.equal(await frame.locator('.mk-left input').inputValue(),'YA')
 assert.equal(await frame.evaluate(()=>window.searchFocus),0)
 await tap('[data-m=tab-new]')
 await frame.locator('.mk-color input').waitFor()
 await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 await tap('.mk-color input')
 await visible('paint')
 await frame.locator('.paintChannels input').first().fill('17')
 await shot('paint')
 await tap('.pickerApply')
 assert.match(await frame.locator('.mk-color input').inputValue(),/^#11/)
 await tap('.mk-left input[type=search]')
 await phone.setViewportSize({width:320,height:568})
 await frame.waitForFunction(()=>innerWidth===568)
 await visible('keyboard')
 await key('عربي')
 await shot('compact')
 await phone.setViewportSize({width:844,height:390})
 await frame.waitForSelector('html:not([data-clockwise])')
 await visible('keyboard')
 await tap('.pickerClose')
 await tap('#mk-kind')
 await visible('choices')
 await shot('wide')
 await phone.keyboard.press('Escape')
 await frame.waitForSelector(picker,{state:'detached'})
 assert.ok(await frame.locator('.mk-left').isVisible())
 assert.deepEqual(errors,[])
 console.log('PASS',name,'landscape categories, brand, price, keyboard, paint and live rotation')
}finally{
 await browser.close()
 await new Promise(done=>site.close(done))
}
