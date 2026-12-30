// Check the hosted HTML, including the stage before the module has loaded.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {createRoomServer} from '../server.mjs'

const site=createRoomServer()
await new Promise(done=>site.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+site.address().port+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(45000)
 await page.addInitScript(()=>{
   delete Navigator.prototype.serviceWorker
   Object.defineProperty(screen.orientation,'lock',{value:undefined})
   // Simulate an embedded mobile browser denying fullscreen on the play gesture.
   window.fullRequests=[]
   Object.defineProperty(document,'fullscreenEnabled',{value:true})
   Element.prototype.requestFullscreen=async options=>{
     window.fullRequests.push(options.navigationUI)
     throw new DOMException('Not allowed','NotAllowedError')
   }
   if(!localStorage.sandala)localStorage.sandala=JSON.stringify({version:7,cash:625,owned:[],graphics:0,adaptive:false,reduceMotion:true})
 })
 // Simulate opening a cached document while online. The build marker is
 // the only difference. A second navigation uses the actual server.
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8')
 const stale=html.replace(/data-release="[a-f0-9]+"/,'data-release="00000000000000000000"')
 assert.notEqual(html,stale)
 await page.route(url,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:stale}),{times:1})
 let release
 const hold=new Promise(done=>{release=done})
 await page.route('**/assets/index-*.js',async route=>{await hold;await route.continue()},{times:1})
 await page.goto(url,{waitUntil:'commit'})
 try{
   await page.locator('#turnTitle').waitFor()
   assert.ok(await page.locator('#home').isHidden())
   assert.ok(await page.locator('#turnFull').isHidden())
   assert.equal(await page.locator('html[data-landscape-ready]').count(),0)
 }finally{release()}
 await page.locator('#rotatePhone:modal').waitFor()
 assert.ok(await page.locator('#turnFull').isHidden())
 await page.locator('html[data-update=ready]').waitFor({state:'attached'})
 await page.setViewportSize({width:568,height:239})
 const settings=page.locator('body:not(.loading) #home [data-a=settings]')
 await settings.waitFor()
 await page.screenshot({path:'tools/entry-short.jpg',quality:91})
 await settings.tap()
 const check=page.locator('#checkUpdate')
 assert.equal(await check.textContent(),'فتح التحديث')
 await Promise.all([page.waitForURL('**/play.html?update=*'),check.tap()])
 await settings.tap()
 await check.tap()
 await page.locator('.release-info [role=status]').filter({hasText:'لديك أحدث إصدار'}).waitFor()
 assert.match(await page.locator('.release-info bdi').textContent(),/v\d+\.\d+\.\d+.* · [a-f0-9]{7}/)
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.sandala).cash),625)
 await page.screenshot({path:'tools/mobile-version.jpg',quality:91})
 await page.locator('dialog[open] .top [data-a=close]').tap()
 await page.setViewportSize({width:844,height:390})
 assert.deepEqual(await page.evaluate(()=>window.fullRequests),[])
 await page.locator('#home [data-a=explore]').tap()
 await page.locator('.on-foot #touch .take-seat').waitFor()
 assert.deepEqual(await page.evaluate(()=>window.fullRequests),['hide'])
 assert.ok(await page.evaluate(()=>document.querySelector('body>canvas').clientHeight===innerHeight))
 assert.equal(await page.locator('#touch .take-seat').innerText(),'السوق')
 await page.screenshot({path:'tools/mobile-market-button.jpg',quality:91})
 assert.doesNotMatch(await page.locator('#task').innerText(),/F |Q /)
 await page.locator('#touch .change-mode').tap()
 await page.locator('dialog[open][data-panel=market]').waitFor()
 await page.setViewportSize({width:390,height:844})
 await page.locator('#rotatePhone:modal').waitFor()
 await page.setViewportSize({width:844,height:390})
 await page.locator('dialog[open][data-panel=market]').waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS portrait before JS, manual update, same save, short landscape, walking market shortcut')
}finally{
 await browser.close()
 site.close()
 site.closeAllConnections()
}
