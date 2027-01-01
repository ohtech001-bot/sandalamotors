import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,marketIndex,sticker,listingFor,purchase,resale,equip,sell,currentVehicle,maintenance} from '../catalog.js'
import {hasRide,garageKey,ils} from '../fleet.js'
import {readSave,writeSave,saveVersion} from '../storage.js'
import {applyImpact,repairBike,repairCost} from '../damage.js'
import {makeOffers,startOrder,tickOrder,completeOrder} from '../dispatch.js'
import {travelWear,stationQuote} from '../districtServices.js'
import {resetMotion,stepRide} from '../dynamics.js'
import {bikes} from '../data.js'
const paint='#12abcd'
const storage=new Map()
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
const fresh=(cash=500)=>{storage.clear();return readSave({cash,id:0,owned:[]})}
test('Old balances migrate 1:1 exactly once, retain tuning, keys and legacy recovery; V6 handles selling the final bike',()=>{
 const data={version:5,cash:39874,owned:[0,24,138],id:24,energy:{24:31},colors:{0:paint},brakes:{24:2},damage:{24:30}}
 const old=JSON.stringify(data)
 storage.set('sandala',old)
 const s=readSave({cash:500,id:0,owned:[]})
 assert.equal(s.cash,39874)
 assert.equal(s.version,saveVersion)
 assert.deepEqual(s.brakes,data.brakes)
 assert.deepEqual(s.owned,data.owned)
 assert.equal(s.energy[24],31)
 assert.equal(repairCost(s),60)
 assert.ok(writeSave(s))
 assert.equal(storage.get('sandala.legacy'),old)
 assert.deepEqual(readSave({cash:500,id:0,owned:[]}),s)
 for(const k of data.owned)assert.ok(sell(s,k))
 assert.ok(writeSave(s))
 assert.deepEqual(readSave({owned:[0]}).owned,[])
 assert.ok(!hasRide(s))
 assert.equal(currentVehicle(s),null)
})
test('A player without a vehicle can afford a simulated used bicycle and cannot duplicate a key',()=>{
 const s=fresh(),r=marketIndex.get('bicycle'),lot=listingFor(r)
 assert.equal(hasRide(s),false)
 assert.equal(ils(12999),'12,999 ₪')
 assert.ok(lot.price<=s.cash)
 assert.equal(purchase(s,'bicycle',paint),false)
 assert.ok(purchase(s,'bicycle',paint,true))
 assert.equal(s.cash,500-lot.price)
 assert.equal(resale(s,'bicycle'),lot.resale)
 assert.equal(purchase(s,'bicycle',paint,true),false)
 assert.equal(s.market.units.bicycle.km,lot.km)
 assert.ok(writeSave(s))
 assert.deepEqual(readSave({}),s)
 assert.ok(sell(s,'bicycle'))
 assert.equal(s.cash,500-lot.price+lot.resale)
 assert.equal(sell(s,'bicycle'),false)
})
test('Retail listings require a source; unpriced, historical, trophy and reference-only vehicles never generate used ads for sale',()=>{
 assert.equal(marketIndex.size,catalog.length)
 const s=fresh(1e9)
 for(const r of catalog){
   if(r.confidence==='verified'){
     assert.match(r.url,/^https:\/\//)
     assert.match(r.checked,/^20\d\d-\d\d-\d\d$/)
     assert.ok(r.price>0)
   }
   if(!r.playable||bikes[r.key]?.unlock){
     assert.equal(purchase(s,r.key,paint),false)
     assert.equal(purchase(s,r.key,paint,true),false)
   }
   if(r.used){
     assert.equal(r.status,'listed')
     assert.equal(r.confidence,'verified')
     const a=listingFor(r)
     assert.ok(a.resale<a.price&&a.price<r.price)
   }else assert.equal(listingFor(r),null)
   if(r.playable&&r.kind==='bike')assert.equal(sticker(r),bikes[r.key].price)
 }
 for(const make of ['Yamaha','Kawasaki','Honda','Suzuki','KTM']){
   assert.ok(catalog.some(r=>r.playable&&r.make===make&&r.used))
 }
})
test('Trade-in is atomic, grants fresh registration and cannot fund multiple purchases',()=>{
 const s=fresh(200000)
 assert.ok(purchase(s,'compact',paint))
 const original=s.market.units.compact.reg,credit=resale(s,'compact')
 const before=structuredClone(s)
 assert.equal(purchase(s,'van',paint,false,true),false)
 assert.deepEqual(s,before)
 assert.ok(purchase(s,'sedan',paint,false,true))
 assert.equal(s.cash,before.cash+credit-marketIndex.get('sedan').price)
 assert.equal(s.market.units.compact,undefined)
 assert.equal(sell(s,'compact'),false)
 assert.ok(s.market.units.sedan.reg!==original)
 assert.deepEqual(s.market.history.map(h=>h.event),['buy','trade','buy'])
})
test('Fuel, battery wear, damage, repairs and optional insurance follow the active vehicle including cross-category transfers',()=>{
 const s=fresh(1e6)
 assert.ok(purchase(s,'87',paint))
 assert.ok(purchase(s,'ev',paint))
 const r=currentVehicle(s)
 assert.equal(garageKey(s),'ev')
 const price=stationQuote(r,50)
 assert.ok(price.electric&&price.units===r.specs.kwh/2)
 travelWear(s,{electric:true,vehicle:r},500)
 assert.ok(s.energy.ev<100&&s.energy[87]===100)
 applyImpact(s,r.physics,{kind:'wall',speed:17,normalSpeed:17})
 assert.ok(s.damage.ev>=30)
 const uninsured=repairCost(s)
 assert.ok(maintenance(s,'insured'))
 assert.equal(maintenance(s,'insured'),false)
 assert.equal(repairCost(s)*2,uninsured)
 assert.ok(repairBike(s))
 assert.ok(maintenance(s,'battery'))
 assert.equal(maintenance(s,'battery'),false)
 assert.ok(equip(s,'87'))
 assert.equal(garageKey(s),87)
 assert.ok(!stationQuote(currentVehicle(s),0).electric)
 assert.equal(repairCost(s),0)
 assert.ok(writeSave(s))
 assert.deepEqual(readSave({}),s)
})
test('Vehicle classes have distinct responses, wear and acceleration; configuration is finite',()=>{
 const speeds=new Set()
 for(const r of catalog.filter(v=>v.shape)){
   const p={x:0,z:0,a:0,v:0}
   resetMotion(p)
   for(let i=0;i<400;i++)stepRide(p,{gas:1,turn:.2},r.physics,.01,{surface:'asphalt'})
   assert.ok([p.x,p.z,p.v,p.a].every(Number.isFinite),r.name)
   assert.ok(p.v>0)
   if(r.kind==='car')assert.equal(p.lean,0)
   speeds.add(p.v.toFixed(3))
 }
 assert.ok(speeds.size>=6)
})
test('Economy modes affect wages, not sticker prices. Public roads reward safe completion only',()=>{
 const s=fresh(1e6),r=marketIndex.get('van'),price=sticker(r)
 const quote=(vehicle=null)=>makeOffers({account:s,vehicle,walking:!vehicle,start:{x:0,z:0},
   shops:[{id:'produce',stop:{x:0,z:0}}],destinations:[{id:'a',stop:{x:300,z:0}},{id:'b',stop:{x:600,z:0}}],
   route:(a,b)=>({meters:Math.abs(b.x-a.x)})})
 const walk=quote()[0]
 s.market.difficulty='casual'
 assert.ok(quote()[0].base>walk.base)
 assert.equal(sticker(r),price)
 s.market.company=true
 assert.equal(quote(r)[2].jobType,'contract')
 const o=quote(r)[0]
 assert.ok(o.base>walk.base)
 const payout=(seconds,v)=>{
   const job=startOrder(o)
   tickOrder(job,seconds,{x:0,z:0,v})
   return tickOrder(job,1,{...o.legs[0].site.stop,v:0})
 }
 const early=payout(1,10),later=payout(30,10)
 assert.equal(early.paid,later.paid)
 // Every order carries the tip. Speeding only costs the clean-ride streak.
 const fast=payout(1,17)
 assert.equal(fast.tip,20);assert.equal(fast.safe,false)
 completeOrder(s,early)
 assert.equal(s.market.clean,1)
 assert.equal(s.courier.count,1)
})
