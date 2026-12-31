// Verify a new save with real touch controls, speech playback and the offline bundle.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,offline:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 page.setDefaultTimeout(90000)
 await page.addInitScript(()=>{
   window.heard=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer&&!this.loop)window.heard.push(this.buffer.duration)
     return start.apply(this,args)
   }
 })
 const shot=name=>page.screenshot({path:'tools/rider-'+name+'.jpg',quality:93})
 const heard=async(name,count=1)=>{
   const file=readFileSync(new URL('../assets/voice/'+name+'.wav',import.meta.url))
   const sec=file.readUInt32LE(file.indexOf('data')+4)/file.readUInt32LE(28)
   await page.waitForFunction(([n,s])=>window.heard.filter(v=>Math.abs(v-s)<.002).length>=n,[count,sec])
 }
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await page.locator('body:not(.loading) #home').waitFor()
 await shot('home')
 await page.locator('#home [data-a=explore]').tap()
 const change=page.locator('.exploring #touch .change-mode')
 await change.waitFor()
 await shot('bike')
 const profile=await page.evaluate(()=>JSON.parse(localStorage.sandala))
 assert.equal(profile.cash,3000)
 assert.equal(profile.market.active,'ebike')
 assert.equal(profile.suit,4)
 await heard('mount')
 await change.tap()
 await page.locator('.on-foot .walk-stick').waitFor()
 await page.waitForTimeout(1900)
 await shot('walk')
 await change.tap()
 await page.locator('.exploring:not(.on-foot) #touch .change-mode').waitFor()
 await heard('mount',2)
 const gas=await page.locator('#touch .gas').boundingBox()
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]})
 await heard('depart')
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 assert.deepEqual(errors,[])
 console.log('New profile, mobile touch, mount/remount and departure WAV playback passed')
}finally{await browser.close()}
