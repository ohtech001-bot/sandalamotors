// Run after build. Simulate an iPhone or iPad Home Screen launch with rotation locked. Pass --ipad for the tablet.
// Touch physical screen coordinates to test the browser's rotated hit testing.
import {chromium,webkit,devices} from 'playwright'
import assert from 'node:assert/strict'
import {createRoomServer} from '../server.mjs'

const apple=process.argv.includes('--webkit'),pad=process.argv.includes('--ipad')
const [W,H]=pad?[820,1180]:[390,844]
const browser=apple?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const site=createRoomServer()
await new Promise(done=>site.listen(0,'127.0.0.1',done))
const base='http://127.0.0.1:'+site.address().port+'/'
const name=apple?'webkit':'chrome'
try{
 const phone=await browser.newPage({...(pad?{hasTouch:true,isMobile:!apple,userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'}:devices['iPhone 13']),viewport:{width:W,height:H},deviceScaleFactor:1,serviceWorkers:'block'})
 if(pad)await phone.addInitScript(()=>Object.defineProperties(navigator,{platform:{value:'MacIntel'},maxTouchPoints:{value:5}}))
 phone.setDefaultTimeout(45000)
 const errors=[]
 phone.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack)})
 await phone.addInitScript(()=>{
   if(location.protocol!=='http:')return
   delete Navigator.prototype.serviceWorker
   if(window!==window.top)return
   Object.defineProperty(navigator,'standalone',{value:true,configurable:true})
   if(screen.orientation)Object.defineProperty(screen.orientation,'lock',{configurable:true,value:async()=>{throw new DOMException('Locked','NotSupportedError')}})
   if(!localStorage.sandala)localStorage.sandala=JSON.stringify({version:7,owned:[0],id:0,graphics:0,adaptive:false,reduceMotion:true})
 })
 const {start_url}=await (await phone.request.get(base+'manifest.webmanifest')).json()
 await phone.goto(new URL(start_url,base).href,{waitUntil:'domcontentloaded'})
 const outer=phone.locator('#sandalaLandscape')
 const frame=await (await outer.elementHandle()).contentFrame()
 await frame.waitForSelector('html[data-iphone-game][data-installed][data-fullscreen] body:not(.loading) #home')
 assert.equal(phone.frames().length,2)
 assert.equal(await phone.locator('canvas,#rotatePhone').count(),0)
 assert.ok(await frame.locator('.install-game').isHidden())
 assert.ok(await frame.locator('header [data-a=full]').isHidden())
 const started=await frame.evaluate(()=>performance.timeOrigin)
 async function check(width,height){
   const rotated=height>width
   await frame.waitForFunction(({width,height,rotated})=>
     document.documentElement.hasAttribute('data-clockwise')===rotated&&
     innerWidth===Math.max(width,height)&&innerHeight===Math.min(width,height),
     {width,height,rotated})
   assert.equal(await frame.evaluate(()=>performance.timeOrigin),started)
   assert.ok(await frame.locator('#rotatePhone').isHidden())
   assert.equal(await frame.locator('body.needs-landscape').count(),0)
   assert.deepEqual(await outer.evaluate(el=>{
     const r=el.getBoundingClientRect()
     return [r.x,r.y,r.width,r.height].map(Math.round)
   }),[0,0,width,height])
   assert.equal(await frame.evaluate(()=>matchMedia('(orientation:landscape)').matches),true)
 }
 async function point(selector){
   await frame.locator(selector).first().waitFor()
   const [x,y]=await frame.locator(selector).first().evaluate(b=>{
     const r=b.getBoundingClientRect()
     return [r.x+r.width/2,r.y+r.height/2]
   })
   const {width,height}=phone.viewportSize()
   return height>width?[width-y,x]:[x,y]
 }
 const tap=async selector=>phone.touchscreen.tap(...await point(selector))
 await check(W,H)
 await outer.evaluate(el=>{
   el.style.setProperty('--top','47px')
   el.style.setProperty('--bottom','34px')
   dispatchEvent(new Event('resize'))
 })
 assert.deepEqual(await frame.evaluate(()=>['left','right'].map(side=>document.documentElement.style.getPropertyValue('--game-safe-'+side))),['47px','34px'])
 await phone.screenshot({path:'tools/iphone-'+name+'-launch.jpg'})
 await tap('#home [data-a=settings]')
 await frame.waitForSelector('dialog[open][data-panel=settings]')
 await tap('dialog[open] .top [data-a=close]')
 await frame.waitForSelector('dialog[open]',{state:'hidden'})
 await tap('#home [data-a=explore]')
 const gas='#touch [data-k=KeyW]'
 await frame.waitForSelector(gas)
 assert.deepEqual(await frame.evaluate(()=>{
   const c=document.querySelector('body>canvas')
   return [c.clientWidth,c.clientHeight]
 }),[H,W])
 assert.ok(await frame.evaluate(()=>{
   const pad=getComputedStyle(document.querySelector('#touch'))
   return parseFloat(pad.paddingLeft)>=47&&parseFloat(pad.paddingRight)>=34
 }),'Steering and throttle must clear the camera cutout and Home indicator')
 await phone.screenshot({path:'tools/iphone-'+name+'-ride.jpg'})
 if(!apple){
   const cdp=await phone.context().newCDPSession(phone)
   const [x,y]=await point(gas)
   const [left,top]=await point('#touch [data-k=KeyA]')
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y},{id:2,x:left,y:top}]})
   await frame.waitForFunction(()=>document.querySelectorAll('#touch [data-k].on').length===2)
   await frame.waitForFunction(()=>Number(document.querySelector('#km').textContent)>3)
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 await outer.evaluate(el=>{el.style.removeProperty('--top');el.style.removeProperty('--bottom')})
 for(const [width,height] of [[844,390],[375,812],[320,568],[932,430],[390,844]]){
   await phone.setViewportSize({width,height})
   await check(width,height)
   assert.ok(await frame.locator(gas).isVisible())
 }
 await tap('header [data-a=map]')
 await frame.waitForSelector('[data-nav=home]')
 await tap('[data-nav=home]')
 await frame.waitForSelector('body:not(.riding) #home')
 assert.deepEqual(errors,[])
 console.log('PASS',name,'installed iPhone, locked portrait, safe areas, physical taps, full canvas, continuous rotation and map')
}finally{
 await browser.close()
 site.close()
 site.closeAllConnections()
}
