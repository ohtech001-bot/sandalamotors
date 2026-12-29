import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import source from '../assets/geodata/world.json' with {type:'json'}
import commerce from '../assets/geodata/commerce.json' with {type:'json'}
import transit from '../assets/geodata/stops.json' with {type:'json'}
import {neighborhood} from '../habitatIndex.js'
import {itinerary} from '../expedition.js'
import {localPlaces} from '../localPlaces.js'
import {planShops} from '../market.js'
import {createNetwork,gap} from '../wayfinding.js'
import {streetStops} from '../streetStops.js'
const geo={...source,commerce,transit}
const h=neighborhood(geo),net=createNetwork(geo)
const route=itinerary(geo,net,()=>0,(x,z,r)=>h.blocked(x,z,r)||h.sanctuary(x,z,r),planShops(h))
const local=localPlaces(geo,net,h,route)
assert.equal(local.length,12)
const street=streetStops(null,local,()=>0,()=>0)
for(const entry of local){
 const pin=[...transit.stops,...commerce.places].find(p=>p.id===entry.id)
 assert.ok(pin&&gap(pin,entry)===0&&entry.decor)
 assert.ok(route.safe(entry.stop.x,entry.stop.z)&&net.route(route.start.x,route.start.z,entry.stop))
 assert.ok(!h.blocked(entry.decor.x,entry.decor.z,1))
}
for(const e of net.segments){
 for(let i=0;i<=Math.ceil(e.length);i++){
   const t=Math.min(1,i/e.length)
   for(const lane of [-1,0,1]){
     const x=e.a.x+t*e.dx+lane*e.dz*e.r/e.length,z=e.a.z+t*e.dz-lane*e.dx*e.r/e.length
     assert.ok(!street.blocked(x,z),'A local fixture blocked the road')
   }
 }
}
street.dispose()
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:960,height:540},hasTouch:true,isMobile:true,offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(21000)
 const shot=async name=>{await p.waitForTimeout(800);await p.screenshot({path:'tools/local-'+name+'.jpg',quality:94})}
 await p.goto(new URL('../Sandala.html',import.meta.url).href)
 await p.locator('body:not(.loading) [data-a=explore]').tap()
 await p.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
 for(const [i,s] of local.entries()){
   await p.locator('#mini').tap()
   await p.locator('[data-nav=local]').tap()
   assert.equal(await p.locator('.atlas-list .local-pin').count(),12)
   if(!i)await shot('atlas')
   await p.locator('.atlas-list button').nth(i).tap()
   assert.ok(await p.locator('[data-nav=gps]').isEnabled())
   if(i===10)await p.locator('[data-opt=clock]').selectOption('22')
   await p.locator('[data-nav=view]').tap()
   await p.locator('#overlook:visible').waitFor()
   assert.equal(await p.locator('#overlook b').textContent(),s.ar)
   assert.ok(await p.locator('#pickup').isHidden())
   await shot(i)
   await p.locator('#skip').tap()
 }
 await p.locator('#mini').tap()
 await p.locator('[data-nav=local]').tap()
 await p.locator('[data-nav=gps]').tap()
 await p.waitForSelector('#task:not(:empty)')
 await p.locator('#mini').tap()
 assert.equal(await p.locator('[data-nav=local]').getAttribute('aria-pressed'),'true')
 await p.locator('[data-nav=home]').tap()
 assert.deepEqual(errors,[])
 console.log('12 local views, clearance, no sales, GPS and layer return verified')
}finally{await b.close()}
