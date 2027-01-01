import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

// Test-only handle on the running scene. No state setter in the release.
const server=await createServer({configFile:false,cacheDir:'.local-tools/film-vite',
 server:{host:'127.0.0.1',port:4464,hmr:false,watch:null},plugins:[{
   name:'read-district',transform(code,id){
     if(id.endsWith('/main.js'))return code+'\nwindow.readDistrict=()=>district'
   }
 }]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1180,height:664}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.setDefaultTimeout(40000)
 await page.addInitScript(()=>{localStorage.sandala=JSON.stringify({
   cash:500,owned:[0],id:0,graphics:2,quality:1.1,adaptive:false,simulation:true,
   district:{clock:'13',weather:'cloudy',season:'winter',liveSettings:true,adhan:false}
 })})
 await page.goto(server.resolvedUrls.local[0])
 await page.locator('body:not(.loading) [data-a=explore]').first().click()
 await page.waitForFunction(()=>window.readDistrict?.()?.state)
 const sample=await page.evaluate(async()=>{
   const s=window.readDistrict().state
   const {onLine}=await import('/wayfinding.js')
   const issues=[]
   let count=0
   for(const leg of s.video.sections){
     for(let j=0;j<leg.meters;j+=.5){
       const {x,z}=onLine(leg.points,j)
       count++
       if(s.habitat.blocked(x,z,.65)||s.habitat.sanctuary(x,z,.95)||s.obstacle(x,z))issues.push([x,z])
     }
   }
   return {issues:issues.slice(0,3),count}
 })
 console.log('World checks',sample)
 assert.deepEqual(sample.issues,[])
 await page.evaluate(()=>{
   const d=window.readDistrict(),s=d.state
   s.command('videoride',s.video.chapters[0])
   for(const site of s.video.stops.slice(1)){
     if(s.goal?.site!==site)throw Error('Missing gate '+site.time)
     Object.assign(s.p,{x:site.x,z:site.z,a:site.stop.a,v:0})
     d.ride(.01,{})
   }
   if(s.goal!==null)throw Error('Did not finish the route')
 })
 console.log('Passed all checkpoints')
 async function shot(name){
   await page.waitForTimeout(550)
   await page.screenshot({path:'tools/film-'+name+'.jpg',quality:94})
 }
 async function frame(sec,dist,name){
   await page.evaluate(async([sec,dist])=>{
     const s=window.readDistrict().state
     const gate=s.video.stops.find(q=>q.second===sec)
     const {onLine}=await import('/wayfinding.js')
     const leg=s.video.sections[gate.index-1]
     const start=onLine(leg.points,leg.meters-dist)
     s.command('jump',{id:'pin',stop:start})
   },[sec,dist])
   if(name==='arches')await page.waitForTimeout(2800)
   await shot(name)
 }
 await frame(990,24,'arches')
 await frame(413,22,'pizza')
 await frame(800,18,'canopy')
 await frame(268,24,'boards')
 await frame(815,22,'skip')
 await frame(851,23,'mirror')
 // Ride into a detected solid to verify integration, rather than directly
 // invoking the incident or damage handlers.
 const kind=await page.evaluate(()=>{
   const d=window.readDistrict(),s=d.state
   const q=s.net.project(125,212)
   for(let j=1;j<28;j+=.06){
     const x=q.x+j,z=q.z
     if(!s.obstacle(x,z)&&!s.habitat.blocked(x,z,.65))continue
     s.command('jump',{id:'pin',stop:{x:x-.26,z,a:-Math.PI/2}})
     s.p.v=27
     d.ride(.035,{})
     const wall=s.patrol.active
     s.patrol.incident('car',12);d.ride(.035,{})
     return [s.p.v,wall,s.patrol.active]
   }
 })
 console.log('Solid contact',kind)
 assert.deepEqual(kind.slice(1),[false,true])
 await page.locator('#pursuit:not(:empty)').waitFor()
 await page.locator('#bike-wear:not(:empty)').waitFor()
 const blocked=await page.evaluate(()=>{
   const s=window.readDistrict().state
   const before=s.p.x
   s.command('videoride',s.video.chapters[1])
   return s.p.x===before
 })
 assert.ok(blocked)
 await shot('contact')
 await page.evaluate(()=>{
   const d=window.readDistrict(),s=d.state
   for(let i=0;i<900&&s.patrol.active;i++)s.patrol.update(s.p,.05,s.options,false)
 })
 await page.waitForFunction(()=>!window.readDistrict().state.patrol.active)
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.sandala).damage[0]>0))
 assert.deepEqual(errors,[])
 console.log('Impact, police, recovery lock and persistent damage passed')
}finally{await browser?.close();await server.close()}
