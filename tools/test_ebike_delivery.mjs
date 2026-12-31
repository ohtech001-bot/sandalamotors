import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// A fresh profile in a private browser context. The fixture only changes
// display preferences and the rider's position along the game's own route.
// Gameplay still handles all pickups, handovers, wallet writes and effects.
const server=await createServer({configFile:false,cacheDir:'.local-tools/ebike-delivery-vite',
 server:{host:'127.0.0.1',hmr:false,watch:null},plugins:[{
   name:'observe-ebike-deliveries',transform(code,id){
     if(id.endsWith('/main.js'))return code.replace('applyPadScale(save.padScale)',[
       'Object.assign(save,{volume:0,graphics:2,quality:1.35,adaptive:false,reduceMotion:false,shake:0})',
       "save.district={...save.district,liveSettings:true,clock:'13',weather:'clear',season:'spring',adhan:false}",
       'window.profileForTest=()=>save','applyPadScale(save.padScale)'
     ].join('\n'))
     if(id.endsWith('/explorer.js'))return code
       .replace('function start(point){','function start(point){window.rideForTest=()=>({state,scene,model,delivery,elapsed});')
       .replace('delivery.handoff(state,elapsed)','window.exchangeAt=elapsed;delivery.handoff(state,elapsed)')
       .replace('camera=delivery.shot(state,elapsed,camera)','camera=window.shotForTest=delivery.shot(state,elapsed,camera)')
   }
 }]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
 const page=await browser.newPage({viewport:{width:932,height:430},isMobile:true,hasTouch:true,deviceScaleFactor:1.5})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 const base=server.resolvedUrls.local[0]
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
 await page.goto(base,{waitUntil:'domcontentloaded'})
 const tap=sel=>page.locator(sel+':visible').first().tap()
 await tap('body:not(.loading) #home [data-a=explore]')
 await page.waitForFunction(()=>window.rideForTest?.().state.p.vehicle&&document.body.matches('.exploring:not(.loading)'))
 assert.deepEqual(await page.evaluate(()=>{
   const {state,model}=window.rideForTest()
   return [window.profileForTest().cash,state.p.vehicle.key,model.g.userData.shape,!!state.parked]
 }),[3000,'ebike','ebike',false])
 // Observe effects at insertion. Wall-clock DOM animations can finish before
 // the next WebGL frame when using software rendering on the test machine.
 await page.evaluate(()=>{
   window.receipts=[];window.dialogue=[]
   const observer=new MutationObserver(records=>{
     for(const {target,type} of records){
       if(type==='childList'&&target.id==='ride-dialogue')window.dialogue.push(target.textContent)
       if(type==='attributes'&&target.matches('body #ride-receipt[data-paid]')&&!target.hidden){
         window.receipts.push({paid:Number(target.dataset.paid),text:target.textContent,
           animated:target.getAnimations().length>0,visible:target.getBoundingClientRect().width>0})
       }
     }
   })
   observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-paid']})
 })
 const move=async distance=>page.evaluate(async meters=>{
   const {onLine}=await import('/wayfinding.js')
   const {state:{job,p}}=window.rideForTest()
   const {site,path}=job.offer.legs[job.index]
   const {x,z,a}=meters?onLine(path.points,path.meters-meters):site.stop
   Object.assign(p,{x,z,a,v:0})
 },distance)
 const totals=()=>page.evaluate(()=>{
   const save=JSON.parse(localStorage.sandala)
   return {cash:save.cash,count:save.courier.count,coins:save.courier.coins,
     payments:save.phone.ledger.filter(q=>q.type==='delivery').map(q=>q.amount),
     history:save.phone.jobs.filter(q=>q.status==='delivered').map(q=>q.paid)}
 })
 const paid=[]
 for(const tier of [0,2]){
   await tap('#orders')
   const card='[data-offer="'+tier+'"]'
   await tap(card)
   const quote=parseInt(await page.locator(card+' .order-pay').textContent())
   if(tier===2)assert.equal(quote,90)
   else assert.ok(quote>=30&&quote<=50)
   await tap('[data-confirm]')
   await page.waitForFunction(()=>!!window.rideForTest().state.job)
   const before=await totals()
   const route=await page.evaluate(()=>{
     const {state:{job,geo}}=window.rideForTest()
     return job.offer.legs.map(({pickup,site})=>({pickup,id:site.id,
       home:site.kind==='home'&&!!site.receiver&&geo.buildings.some(b=>b.id===site.building)}))
   })
   assert.ok(route[0].pickup)
   assert.equal(route.length,tier===2?3:2)
   assert.ok(route.slice(1).every(q=>q.home))
   console.log('accepted',quote,route.map(q=>q.id))
   await move(0)
   await page.waitForFunction(()=>{
     const {state,model}=window.rideForTest()
     return state.job?.index===1&&state.p.carryingOrder&&model.g.getObjectByName('Courier case')?.visible
   })
   for(let index=1;index<route.length;index++){
     const last=index===route.length-1
     await move(12)
     await page.waitForFunction(i=>{
       const {state,scene,delivery}=window.rideForTest()
       const customer=scene.getObjectByName('Waiting customer')
       const receiver=state.job?.offer.legs[i]?.site.receiver
       return receiver&&state.job.index===i&&!delivery.receiving&&customer?.visible&&
         Math.hypot(customer.position.x-receiver.x,customer.position.z-receiver.z)<.01&&
         customer.getObjectByName('Customer paper bag')?.visible===false
     },index)
     // Skip the geographic distance above, but allow the pickup notice to
     // expire as it would during a real ride before capturing the exchange.
     if(tier===0)await page.locator('#notices').waitFor({state:'hidden'})
     assert.deepEqual((await totals()).payments,paid)
     await page.evaluate(()=>{window.dialogue=[];window.receipts=[]})
     await move(0)
     await page.waitForFunction(()=>{
       const {scene,delivery,elapsed}=window.rideForTest()
       return delivery.receiving&&elapsed-window.exchangeAt>=.8&&scene.getObjectByName('Customer paper bag')?.visible
     })
     const exchange=await page.evaluate(()=>{
       const {scene,model,state}=window.rideForTest()
       const customer=scene.getObjectByName('Waiting customer')
       const parcel=customer.getObjectByName('Customer paper bag')
       const point=parcel.getWorldPosition(customer.position.clone()).project(window.shotForTest)
       return {carrying:state.p.carryingOrder&&model.g.visible&&model.g.getObjectByName('Courier case').visible,
         fov:window.shotForTest.fov,inFrame:Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<1,
         hand:parcel.position.length()<1.75,visible:customer.visible&&parcel.visible}
     })
     assert.ok(exchange.carrying&&exchange.visible&&exchange.hand,JSON.stringify(exchange))
     if(tier===0){
       await page.screenshot({path:'tools/ebike-handoff.jpg',quality:95})
       assert.ok(exchange.inFrame&&Math.abs(exchange.fov-46)<.01,JSON.stringify(exchange))
     }
     await page.waitForFunction(()=>window.dialogue.some(line=>line.includes('الزبون')))
     const dialogue=await page.evaluate(()=>window.dialogue.join(' ').normalize('NFD').replace(/[\u064b-\u065f]/g,''))
     assert.match(dialogue,/تفضل.*شكرا/)
     if(last){
       await page.waitForFunction(n=>window.receipts.some(r=>r.paid===n),quote)
       const receipts=await page.evaluate(()=>window.receipts.filter(r=>r.text.includes('تم تسليم الطلب')))
       assert.equal(receipts.length,1)
       const [receipt]=receipts
       assert.ok(receipt.visible&&receipt.animated&&receipt.text.includes('+'+quote),JSON.stringify(receipt))
       paid.unshift(quote)
     }
     await page.waitForFunction(done=>{
       const {state,delivery,model}=window.rideForTest()
       return !delivery.receiving&&!!state.job!==done&&!!state.p.carryingOrder!==done&&model.courierCase.visible!==done
     },last)
     const after=await totals()
     assert.deepEqual(after.payments,paid)
     assert.deepEqual(after.history,paid)
     assert.equal(after.coins,paid.reduce((sum,n)=>sum+n,0))
     assert.equal(after.count,paid.length)
     if(last)assert.ok(after.cash>=before.cash+quote)
     else assert.deepEqual(await page.evaluate(()=>window.receipts.filter(r=>r.text.includes('تم تسليم الطلب'))),[])
     console.log(route[index].id,exchange,after)
   }
 }
 // Finish the first story on the same save. The two customer stops must
 // close the daily goals once, and the 90 payout is independent of medals.
 await tap('#jobs')
 assert.equal(await page.locator('.daily-goals .met').count(),2)
 await tap('.job[data-n="0"]')
 await page.waitForFunction(()=>window.rideForTest().state.missionJob)
 for(let i=0;i<3;i++){
   const home=await page.evaluate(()=>{
     const {state}=window.rideForTest()
     const {x,z,site}=state.goal
     Object.assign(state.p,{x,z,v:0})
     return site?.kind==='home'&&!!site.receiver
   })
   assert.equal(home,i>0)
   await page.waitForFunction(n=>{
     const job=window.rideForTest().state.missionJob
     return n===3?!job:job?.index===n
   },i+1)
   if(i===1)await page.waitForFunction(()=>!window.rideForTest().delivery.receiving)
 }
 const story=await page.evaluate(()=>JSON.parse(localStorage['sandala.pro']))
 assert.equal(story.done.bread.count,1)
 assert.equal(story.shift.mission,1)
 assert.deepEqual((await totals()).payments,[90,...paid])
 assert.deepEqual(errors,[])
 console.log('Touch e-bike single, double and story delivery passed')
}finally{
 await browser?.close()
 await server.close()
}
