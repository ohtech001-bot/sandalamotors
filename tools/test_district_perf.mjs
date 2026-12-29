// Run after npm run build. A simulated phone viewport still uses the computer's
// CPU/GPU. These are WebGL submissions including shadow draws, not display scans.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
const url=new URL('../Sandala.html',import.meta.url).href
const rain=process.argv.includes('--rain')

const tier=process.argv.includes('--high')?2:1
function instrument(graphics){
 localStorage.sandala=JSON.stringify({cash:900,owned:[0,138],id:138,graphics,
   quality:1,adaptive:false,simulation:true,autoGas:false,assist:true,
   district:{liveSettings:true,weather:'clear',season:'spring',clock:'9',adhan:false}})
 const probe=window.districtProbe={stamp:0,active:false,frames:[],canvas:null,speed:null}
 const raf=requestAnimationFrame.bind(window)
 window.requestAnimationFrame=callback=>raf(t=>{probe.stamp=t;callback(t)})
 const gl=WebGL2RenderingContext.prototype
 for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const original=gl[method]
   const countIndex=method.startsWith('drawElements')?1:2
   const instanced=method.endsWith('Instanced')
   gl[method]=function(...args){
     if(probe.active&&this.canvas===probe.canvas){
       let frame=probe.frames.at(-1)
       if(!frame||frame.t!==probe.stamp){
         frame={t:probe.stamp,calls:0,triangles:0,speed:Number(probe.speed.textContent)}
         probe.frames.push(frame)
       }
       frame.calls++
       if(args[0]===4)frame.triangles+=args[countIndex]*(instanced?args.at(-1):1)/3
     }
     return original.apply(this,args)
   }
 }
}

function measure(duration){
 const p=window.districtProbe
 p.canvas=document.querySelector('body > canvas')
 p.speed=document.querySelector('#km')
 p.frames.length=0;p.active=true
 return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{
     p.active=false
     reject(Error('Timed out waiting for WebGL submissions'))
   },30000)
   const poll=()=>{
     if(!p.active)return
     const frames=p.frames,n=frames.length
     const elapsed=n?frames.at(-1).t-frames[0].t:0
     if(elapsed<duration){requestAnimationFrame(poll);return}
     clearTimeout(timer)
     p.active=false
     const delta=frames.slice(1).map((f,i)=>f.t-frames[i].t).sort((a,b)=>a-b)
     const round=v=>Math.round(v*100)/100
     const quantile=q=>round(delta[Math.ceil(delta.length*q)-1])
     const mean=k=>round(frames.reduce((a,v)=>a+v[k],0)/n)
     const gl=p.canvas.getContext('webgl2')
     const debug=gl.getExtension('WEBGL_debug_renderer_info')
     resolve({
       renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown',
       viewport:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,buffer:[p.canvas.width,p.canvas.height],
       frames:n,elapsedMs:round(elapsed),submittedFPS:round(1000*(n-1)/elapsed),
       medianMs:quantile(.5),p95Ms:quantile(.95),maxMs:quantile(1),
       callsPerFrame:mean('calls'),trianglesPerFrame:Math.round(mean('triangles')),
       heapMiB:round(performance.memory.usedJSHeapSize/1048576),
       meanKph:mean('speed'),movingPct:round(frames.filter(f=>f.speed>0).length*100/n)
     })
   }
   requestAnimationFrame(poll)
 })
}

async function profile(mobile){
 const viewport=mobile?{width:844,height:390}:{width:1280,height:720}
 const page=await browser.newPage({offline:true,viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})
 try{
   const errors=[]
   page.setDefaultTimeout(45000)
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
   await page.addInitScript(instrument,tier)
   await page.goto(url)
   await page.locator('body:not(.loading) [data-a=explore]').click()
   await page.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
   if(rain){
     await page.locator('[data-a=map]:visible').first().click()
     await page.locator('[data-opt=weather]').selectOption('rain')
     await page.locator('.atlas-list button').first().click()
     await page.locator('[data-nav=jump]').click()
   }
   const cdp=mobile?await page.context().newCDPSession(page):null
   async function throttle(down){
     if(!mobile)return down?page.keyboard.down('w'):page.keyboard.up('w')
     const pad=page.locator('#touch [data-k=KeyW]')
     await pad.waitFor()
     const {x,y,width,height}=await pad.boundingBox()
     await cdp.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',
       touchPoints:down?[{x:x+width/2,y:y+height/2}]:[]})
   }
   async function ride(place,duration){
     await page.waitForTimeout(1400)
     await throttle(true)
     await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>=8)
     const report=await page.evaluate(measure,duration)
     await throttle(false)
     console.log(JSON.stringify({profile:mobile?'touch-emulation':'desktop',place,...report}))
     assert.deepEqual(report.buffer,[viewport.width,viewport.height])
     assert.ok(report.frames>2&&report.callsPerFrame>0&&report.trianglesPerFrame>1000)
     assert.ok(report.movingPct>=90&&report.meanKph>=8)
   }
   if(process.argv.includes('--streets')){
     await page.locator('[data-a=map]:visible').first().click()
     await page.locator('[data-nav=streets]').click()
     await page.locator('[data-nav=streetride]').click()
     await page.waitForFunction(()=>document.querySelector('#task').textContent.includes('1/6'))
     await ride('marj-street',2150)
     assert.deepEqual(errors,[])
     return
   }
   await ride('village',2150)
   await page.locator('[data-a=map]:visible').first().click()
   await page.locator('.atlas-list button').nth(4).click()
   await page.locator('[data-nav=jump]').click()
   await page.locator('#action:not(:empty)').waitFor()
   await page.locator('[data-a=interact]:visible').first().click()
   await page.locator('#task:not(:empty)').waitFor()
   await ride('field-trail',5100)
   assert.deepEqual(errors,[])
 }finally{
   await page.close()
 }
}

try{
 console.log('Portable Chrome '+browser.version()+' • '+(tier===2?'high':'medium')+' • 1x • adaptive off • spring 09:00 • Thunder X1 • '+(rain?'rain':'clear'))
 await profile(true)
 await profile(false)
}finally{await browser.close()}
