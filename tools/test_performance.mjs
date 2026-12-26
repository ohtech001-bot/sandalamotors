// Standalone v4 measurements. Frames counted at WebGL submission once the
// race timer has started. RAF callbacks without a render do not count.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
const errors=[]
const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
page.setDefaultTimeout(45000)
page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,200))})
await page.addInitScript(()=>{
  localStorage.sandala=JSON.stringify({cash:500,owned:[0],quality:1.25,graphics:2,adaptive:true,assist:true})
  const data=window.meter={stamp:0,times:[],draws:0}
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(t=>{data.stamp=t;cb(t)})
  const gl=WebGL2RenderingContext.prototype
  for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const original=gl[key]
    gl[key]=function(...args){
      if(data.active){
        if(data.stamp!==data.times.at(-1))data.times.push(data.stamp)
        data.draws++
      }
      return original.apply(this,args)
    }
  }
})
const a=id=>page.locator('#series [data-e="'+id+'"]').click()
const shot=async name=>{
 await page.waitForTimeout(350)
 await page.screenshot({path:'tools/'+name+'.jpg',quality:91})
}
const save=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
try{
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await page.locator('body:not(.loading) [data-a=events]').click()
 await shot('events')
 await a('mode-quick')
 await shot('grid')
 await a('start')
 await page.locator('.race-hud').waitFor()
 await shot('falcon-grid')
 await page.keyboard.down('w')
 await page.waitForFunction(()=>+document.querySelector('.race-speed b').textContent>45)
 await shot('falcon')
 await page.evaluate(()=>{window.meter.active=true})
 await page.waitForTimeout(10000)
 const stats=await page.evaluate(()=>{
   const data=window.meter
   data.active=false
   const {times,draws}=data
   const deltas=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
   const canvas=document.querySelector('body > canvas'),gl=canvas.getContext('webgl2')
   const debug=gl.getExtension('WEBGL_debug_renderer_info')
   return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown',viewport:[innerWidth,innerHeight],
     buffer:[canvas.width,canvas.height],renderedFrames:times.length,ms:times.at(-1)-times[0],
     submittedFPS:1000*(times.length-1)/(times.at(-1)-times[0]),p95ms:deltas[Math.floor(.95*deltas.length)],
     callsPerFrame:draws/times.length,heapMiB:performance.memory?.usedJSHeapSize/1048576}
 })
 console.log(JSON.stringify(stats));assert.ok(stats.renderedFrames>0)
 await shot('falcon-turn')
 await page.keyboard.press('c');await page.keyboard.press('c');await page.keyboard.press('c')
 await page.waitForTimeout(2400)
 await shot('visor')
 await page.keyboard.press('c')
 await page.keyboard.down('ShiftLeft')
 await shot('nitrous')
 await page.keyboard.up('ShiftLeft')
 await page.locator('[data-e=replay]').waitFor({timeout:110000})
 await page.keyboard.up('w')
 await shot('podium')
 const record=await save()
 assert.equal(record.career.races,1)
 await a('replay');await page.waitForTimeout(2400)
 await shot('slowmotion')
 await a('results')
 assert.deepEqual(await save(),record)
 await a('menu');await a('profile');await shot('records')
 await a('menu');await a('home')
 assert.deepEqual(errors,[])
 console.log('Completed quick race, rewards and replay')
}finally{await browser.close()}
