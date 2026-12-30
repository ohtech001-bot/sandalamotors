// Run after npm run build. Exercise the real touch listeners in an isolated,
// offline Chrome profile, with the same CDP events used in test_race_ui.mjs.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,offline:true})
page.setDefaultTimeout(45000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{
 // CDP's touch session can report online while Chrome is in offline mode.
 // Permit only the optional forecast to fail, never a bundled asset.
 if(m.location().url.startsWith('https://api.open-meteo.com/')&&m.text().includes('ERR_INTERNET_DISCONNECTED'))return
 if(m.type()==='error')errors.push(m.text().slice(0,160))
})
const cdp=await page.context().newCDPSession(page)
const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
const tap=k=>page.locator('[data-a="'+k+'"]:visible').first().tap()
const race=k=>page.locator('#series [data-e="'+k+'"]:visible').first().tap()

function inspect({selector,keys}){
 const visible=Array.from(document.querySelectorAll(selector)).filter(b=>b.getClientRects().length)
 const issues=[],points={}
 const utilities=selector.startsWith('#series')?'.race-buttons button':'header nav button,#mini,#skytime,#safeRoad,#orders'
 for(const b of document.querySelectorAll(utilities)){
   if(!b.getClientRects().length)continue
   const {x,y,width,height}=b.getBoundingClientRect()
   if(width<43.5||height<43.5||!b.contains(document.elementFromPoint(x+width/2,y+height/2))){
     issues.push('Unreachable or small toolbar button '+(b.id||b.dataset.a||b.dataset.e))
   }
 }
 for(const key of keys){
   const control=visible.find(b=>(b.dataset.k||b.dataset.hold)===key)
   if(!control){issues.push('Missing '+key);continue}
   const {x,y,width,height,right,bottom}=control.getBoundingClientRect()
   if(width<43.5||height<43.5)issues.push(key+' smaller than 44px')
   if(getComputedStyle(control).position==='static')issues.push(key+' face may cover other buttons')
   if(x<-.5||y<-.5||right>innerWidth+.5||bottom>innerHeight+.5)issues.push(key+' clipped')
   const center={x:x+width/2,y:y+height/2}
   if(!control.contains(document.elementFromPoint(center.x,center.y))||control.disabled)issues.push(key+' blocked')
   if(getComputedStyle(control).touchAction!=='none')issues.push(key+' permits browser gestures')
   for(const other of visible){
     if(other===control)continue
     const box=other.getBoundingClientRect()
     if(Math.min(right,box.right)-Math.max(x,box.x)>.5&&Math.min(bottom,box.bottom)-Math.max(y,box.y)>.5){
       issues.push(key+' overlaps '+(other.dataset.k||other.dataset.hold))
     }
   }
   points[key]=center
 }
 return {issues,points}
}

async function drive(mode){
 const racing=mode==='race'
 const selector=racing?'#series [data-hold]':'#touch [data-k]'
 const keys=['KeyA','KeyD','KeyS','KeyW']
 keys.push('Space','ControlLeft','ShiftLeft')
 await page.locator(selector).first().waitFor()
 for(const [width,height] of [[320,568],[390,844],[541,960],[768,1024],[480,320],[568,320],[844,390]]){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
   if(width<=height){await page.locator('#rotatePhone:modal').waitFor();continue}
   const {issues,points}=await page.evaluate(inspect,{selector,keys})
   errors.push(...issues.map(issue=>mode+' '+width+'x'+height+' '+issue))
   if([320,390,844].includes(width))await page.screenshot({path:'tools/pads-'+mode+'-'+width+'.jpg',quality:93})
   if(width!==844)continue
   const gas={id:1,...points.KeyW},left={id:2,...points.KeyA}
   await touch('touchStart',gas)
   await page.waitForFunction(s=>Number(document.querySelector(s)?.textContent)>6,racing?'.race-speed b':'#km')
   await touch('touchStart',gas,left)
   await page.waitForFunction(s=>document.querySelectorAll(s+'.on').length===2,selector)
   assert.equal(await page.locator(selector+'[aria-pressed=true]').count(),2)
   await page.screenshot({path:'tools/buttons-'+mode+'.jpg',quality:90})
   await touch('touchEnd')
   await page.waitForFunction(s=>!document.querySelector(s+'.on'),selector)
   await touch('touchStart',{id:3,...points.KeyS})
   await page.waitForSelector(selector+'.on')
   await touch('touchCancel')
   await page.waitForFunction(s=>!document.querySelector(s+'.on'),selector)
   assert.equal(await page.locator(selector+'[aria-pressed=true]').count(),0)
 }
 console.log(mode,'multitouch, release and cancellation verified')
}
try{
 await page.addInitScript(()=>{localStorage.sandala=JSON.stringify({owned:[0],id:0,graphics:1,adaptive:false})})
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await page.locator('body:not(.loading) #home').waitFor()
 await tap('explore')
 await drive('explore')
 await tap('map')
 await page.locator('[data-nav=home]').tap()
 await tap('play')
 await page.locator('[data-nav=jump]').tap()
 await drive('facilities')
 await tap('map')
 await page.locator('[data-nav=home]').tap()
 await tap('events')
 await race('mode-quick')
 await race('start')
 await drive('race')
 assert.deepEqual(errors,[])
 console.log('Mobile steering and pedals passed in all modes and viewport sizes')
}finally{await browser.close()}
