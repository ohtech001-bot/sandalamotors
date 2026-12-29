import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const baseline=process.argv.includes('--baseline')
const target=baseline?'../.local-tools/v5.0-standalone.html':'../Sandala.html'
const prefix=baseline?'before':'after'
try{
 const page=await browser.newPage({offline:true,viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({owned:[0],cash:500,quality:1,graphics:1,adaptive:false,assist:true})
   const raf=requestAnimationFrame
   let now=0
   window.requestAnimationFrame=cb=>raf(t=>{now=t;cb(t)})
   const proto=WebGL2RenderingContext.prototype
   const stats=window.stats=[]
   for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
     const f=proto[method]
     proto[method]=function(...args){
       if(window.track&&this.canvas===document.querySelector('body > canvas')){
         if(stats.at(-1)?.t!==now)stats.push({t:now,calls:0,tri:0,batches:[]})
         const item=stats.at(-1)
         item.calls++
         const count=method.startsWith('drawElements')?args[1]:args[2]
         const n=method.endsWith('Instanced')?args.at(-1):1
         if(args[0]===4){item.tri+=count/3*n;if(item===stats[4])item.batches.push([count/3,n])}
       }
       return f.apply(this,args)
     }
   }
 })
 page.setDefaultTimeout(55000)
 await page.goto(new URL(target,import.meta.url).href)
 await page.locator('body:not(.loading) [data-a=explore]').tap()
 const shot=async place=>{
   await page.waitForTimeout(1200)
   await page.evaluate(()=>{window.stats.length=0;window.track=true})
   await page.waitForFunction(()=>window.stats.length>=80,null,{timeout:50000})
   const report=await page.evaluate(()=>{
     window.track=false
     const stats=window.stats
     const canvas=document.querySelector('body > canvas')
     const mean=k=>Math.round(stats.reduce((s,f)=>s+f[k],0)/stats.length)
     return {resolution:[canvas.width,canvas.height],calls:mean('calls'),triangles:mean('tri'),
       biggest:stats[4].batches.sort(([c,n],[d,m])=>d*m-c*n).slice(0,8),
       fps:Math.round((stats.length-1)*1000/(stats.at(-1).t-stats[0].t))}
   })
   console.log(prefix,place,JSON.stringify(report))
   assert.ok(report.triangles>2000)
   if(!baseline){
     assert.deepEqual(report.resolution,[844,390])
     // Leave some headroom for different placements of traffic and pedestrians.
     const [triangles,calls]=place==='fields'?[480000,135]:[650000,255]
     assert.ok(report.triangles<triangles,place+' triangle budget exceeded')
     assert.ok(report.calls<calls,place+' draw call budget exceeded')
   }
   await page.screenshot({path:'tools/'+prefix+'-'+place+'.jpg',quality:89,scale:'css'})
 }
 await shot('village')
 const tap=a=>page.locator('[data-a="'+a+'"]:visible').first().tap()
 for(const [index,place] of [[3,'shops'],[4,'fields']]){
   await tap('map');await page.locator('.atlas-list button').nth(index).tap();await page.locator('[data-nav=jump]').tap();await shot(place)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
