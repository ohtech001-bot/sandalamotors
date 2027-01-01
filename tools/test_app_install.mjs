// Exercise the built install page and the game's controls without installing on the host.
import assert from 'node:assert/strict'
import {chromium,webkit,devices} from 'playwright'
import {createRoomServer} from '../server.mjs'

const appleEngine=process.argv.includes('--webkit')
const browser=appleEngine?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const site=createRoomServer()
await new Promise(done=>site.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+site.address().port+'/'
const errors=[]
async function fresh(options={}){
 const page=await browser.newPage({...options,deviceScaleFactor:1,serviceWorkers:'block'})
 page.setDefaultTimeout(30000)
 page.on('pageerror',error=>errors.push(error.message))
 await page.addInitScript(()=>{
   delete Navigator.prototype.serviceWorker
   if(screen.orientation)Object.defineProperty(screen.orientation,'lock',{value:undefined})
   Object.defineProperty(document,'fullscreenEnabled',{value:false})
   Object.defineProperty(document,'webkitFullscreenEnabled',{value:false,configurable:true})
   localStorage.sandala=JSON.stringify({version:7,owned:[],graphics:0,adaptive:false,reduceMotion:true})
 })
 return page
}
try{
 const phone=await fresh(devices['iPhone 13'])
 const assets=[]
 phone.on('request',r=>{if(r.url().includes('/assets/'))assets.push(r.url())})
 await phone.goto(url+'install.html')
 const guide=phone.locator('#appInstall')
 assert.match(await guide.innerText(),/Safari/)
 assert.match(await guide.innerText(),/إضافة إلى الشاشة الرئيسية/)
 assert.equal(await guide.locator('a').getAttribute('href'),'./play.html')
 assert.ok(await guide.locator('.install-now').isHidden())
 assert.deepEqual(assets,[])
 await phone.screenshot({path:'tools/apple-install.jpg'})
 const tablet=await fresh({hasTouch:true,viewport:{width:768,height:1024},userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/605.1.15 Version/17.6 Safari/605.1.15'})
 await tablet.addInitScript(()=>Object.defineProperties(navigator,{platform:{value:'MacIntel'},maxTouchPoints:{value:5}}))
 await tablet.goto(url+'install.html')
 assert.match(await tablet.locator('#appInstall').innerText(),/فتح كتطبيق ويب/)
 await tablet.close()
 const android=await fresh(devices['Pixel 5'])
 await android.goto(url+'install.html')
 assert.match(await android.locator('#appInstall').innerText(),/Chrome/)
 await android.close()
 const desktop=await fresh()
 await desktop.goto(url+'install.html')
 const now=desktop.locator('.install-now')
 assert.match(await desktop.locator('#appInstall').innerText(),/Edge/)
 const offer=outcome=>desktop.evaluate(outcome=>{
   const event=new Event('beforeinstallprompt',{cancelable:true})
   event.prompt=async()=>{window.calls=(window.calls||0)+1;return {outcome}}
   window.dispatchEvent(event)
   return event.defaultPrevented
 },outcome)
 assert.ok(await offer('dismissed'))
 await now.click()
 assert.ok(await now.isHidden())
 assert.match(await desktop.locator('[role=status]').innerText(),/لاحقًا/)
 assert.ok(await offer('accepted'))
 await now.click()
 assert.equal(await desktop.evaluate(()=>window.calls),2)
 await desktop.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
 assert.match(await desktop.locator('[role=status]').innerText(),/اكتمل التثبيت/)
 assert.ok(await now.isHidden())
 await desktop.close()
 console.log('PASS lightweight install page, iPhone, desktop-mode iPad, Android and single-use native prompt')
 if(!appleEngine||await phone.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))){
   await guide.locator('a').tap()
   // Safari opens the game sideways at once, still offering installation.
   const outer=phone.locator('#sandalaLandscape')
   await outer.waitFor()
   const game=await (await outer.elementHandle()).contentFrame()
   const steps=game.locator('#appInstall')
   await game.locator('html[data-clockwise][data-iphone-game=tab] body:not(.loading) .install-game').waitFor()
   assert.ok(await game.locator('#rotatePhone').isHidden())
   assert.equal(await game.evaluate(()=>innerWidth>innerHeight&&!document.documentElement.hasAttribute('data-installed')),true)
   await phone.screenshot({path:'tools/apple-portrait.jpg'})
   await phone.setViewportSize({width:844,height:390})
   await game.locator('html:not([data-clockwise])').waitFor({state:'attached'})
   await phone.screenshot({path:'tools/apple-menu.jpg'})
   await game.locator('header [data-a=full]').tap()
   await game.locator('#appInstall:modal').waitFor()
   assert.match(await steps.innerText(),/اللعب بملء الشاشة/)
   await phone.screenshot({path:'tools/apple-full.jpg'})
   await phone.setViewportSize({width:390,height:844})
   await game.locator('html[data-clockwise]').waitFor({state:'attached'})
   assert.equal(await game.locator('body.needs-landscape').count(),0)
   await steps.locator('.install-close').evaluate(el=>el.click())
   for(const [width,height] of [[480,320],[568,239],[741,350],[1024,768],[1280,720]]){
     await phone.setViewportSize({width,height})
     await game.locator('.install-game').tap({timeout:6000})
     assert.match(await steps.innerText(),/إضافة إلى الشاشة الرئيسية/)
     await steps.locator('.install-close').tap({timeout:6000})
   }
   await game.locator('#home [data-a=settings]').tap()
   await game.locator('.settings-install').tap()
   assert.ok(await steps.isVisible())
   await steps.locator('.install-close').tap()
   await game.locator('dialog[open] .top [data-a=close]').tap()
   // Older iPads use the WebKit-prefixed methods and signal completion via events.
   await phone.evaluate(()=>{
     Object.defineProperty(document,'webkitFullscreenEnabled',{value:true,configurable:true})
     function change(value){
       Object.defineProperty(document,'webkitIsFullScreen',{value,configurable:true})
       document.dispatchEvent(new Event('webkitfullscreenchange'))
     }
     document.documentElement.webkitRequestFullscreen=()=>change(true)
     document.webkitExitFullscreen=()=>change(false)
   })
   await game.locator('header [data-a=full]').tap()
   await game.locator('html[data-fullscreen]').waitFor({state:'attached'})
   await game.locator('header [data-a=full]').tap()
   await game.locator('html[data-fullscreen]').waitFor({state:'detached'})
   await phone.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}))
   await phone.goto(url+'install.html',{waitUntil:'commit'})
   await phone.waitForURL(url+'?source=app')
   await phone.locator('html[data-installed]').waitFor({state:'attached'})
   const installed=phone.frameLocator('#sandalaLandscape')
   await installed.locator('html[data-installed][data-iphone-game] body:not(.loading) #home').waitFor()
   assert.ok(await installed.locator('.install-game').isHidden())
   assert.ok(await installed.locator('header [data-a=full]').isHidden())
   console.log('PASS sideways Safari tab, unavailable fullscreen fallback, menu, settings and standalone icon launch')
 }else console.log('SKIP 3D game in this WebKit build without WebGL2')
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 site.close()
 site.closeAllConnections()
}
