import test from 'node:test'
import assert from 'node:assert/strict'
import geo from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData,islandBlocked} from '../villageRoads.js'
import {neighborhood,contains} from '../habitatIndex.js'
import {planHomePlots} from '../homePlots.js'
import {deliveryAddresses} from '../deliveryAddresses.js'
import {createNetwork,lengthOf} from '../wayfinding.js'
import {itinerary} from '../expedition.js'
import {sampleGrid} from '../data.js'
import {streetStops} from '../streetStops.js'
import {businessStops,shopPlans} from '../shopSites.js'
import {makeOffers,startOrder,tickOrder,tipNow,completeOrder,clockText,currentTrip} from '../dispatch.js'
import {readSave,writeSave} from '../storage.js'

integrateStreetData(geo,meta)
const h=neighborhood(geo),net=createNetwork(geo)
const route=itinerary(geo,net,(x,z)=>sampleGrid(geo.grid,x,z),(x,z,r)=>
 h.blocked(x,z,r)||h.sanctuary(x,z,r)||islandBlocked(geo.village.circles,x,z))
const local=streetStops(null,geo,()=>0,h,net,route)
const shops=businessStops(shopPlans(geo,h,net),local.places)
const plots=planHomePlots(geo,h)
const destinations=deliveryAddresses(geo,net,h,(x,z,r)=>plots.blocked(x,z,r)||islandBlocked(geo.village.circles,x,z))
const get=(start,stores=shops,round=0)=>makeOffers({start,shops:stores,destinations,round,
  route:(a,b)=>net.route(a.x,a.z,b,a===start?a.a:undefined)})
const offers=get(route.start)

test('delivery stops face mapped homes at a reachable paved curb, never a field, lookout or trail',()=>{
 assert.ok(destinations.length>=12)
 for(const site of destinations){
   const b=geo.buildings.find(b=>b.id===site.building)
   const {stop,receiver}=site
   assert.ok(b&&contains(b.points,site.x,site.z))
   assert.ok(contains(geo.village.ring,site.x,site.z))
   assert.ok(contains(geo.village.ring,receiver.x,receiver.z))
   assert.ok(contains(geo.village.ring,stop.x,stop.z))
   for(const p of [site,receiver,stop])assert.equal(h.parcel(p.x,p.z)?.kind,'residential')
   assert.equal(net.contact(stop.x,stop.z).edge.road.surface,'asphalt')
   assert.ok(net.route(route.start.x,route.start.z,stop))
   assert.ok(h.clearance(receiver.x,receiver.z)>.45)
   assert.ok(Math.hypot(receiver.x-stop.x,receiver.z-stop.z)<2)
   assert.ok(!h.blocked(receiver.x,receiver.z,.55))
   assert.ok(!plots.blocked(receiver.x,receiver.z,.55))
   const distance=Math.hypot(site.x-receiver.x,site.z-receiver.z)
   assert.ok(Array.from({length:91},(_,i)=>i/10).some(d=>contains(b.points,
     receiver.x+d*(site.x-receiver.x)/distance,receiver.z+d*(site.z-receiver.z)/distance)))
 }
 assert.equal(makeOffers({start:route.start,shops,destinations:route.stops,route:()=>({meters:200})}).length,0)
 assert.deepEqual(deliveryAddresses(geo,net,h,()=>true),[])
})

test('a delivery detour updates the active map without changing the quote or past legs',()=>{
 const offer=offers.find(q=>q.tier===2)
 const job=startOrder(offer)
 job.index=1
 const leg=offer.legs[1],original=leg.path
 const live={meters:51,points:[[0,0],[51,0]]}
 const trip=currentTrip(job,live)
 assert.equal(trip.legs.length,offer.legs.length-1)
 assert.equal(trip.legs[0].path,live)
 assert.equal(trip.meters,51+offer.legs.slice(2).reduce((s,l)=>s+l.path.meters,0))
 assert.equal(leg.path,original)
})
const stopped=leg=>({...leg.site.stop,v:0})

test('Every shop that sells something has three distinct, connected jobs. The car wash has none',()=>{
 assert.equal(shops.length,9)
 const wash=shops.find(s=>s.trade==='wash')
 assert.deepEqual(get(wash.stop,[wash]),[])
 for(const shop of [...shops.filter(s=>s!==wash),route.stops.find(s=>s.id==='parcel')]){
   const local=get(shop.stop,[shop])
   assert.deepEqual(local.map(o=>o.tier),[0,1,2],shop.ar)
   assert.equal(new Set(local.map(o=>o.legs[0].site.id)).size,3,shop.ar)
   for(const o of local){
     assert.equal(o.shop,shop)
     assert.equal(o.legs.length,o.tier===2?2:1)
     assert.ok(o.limit>=30&&o.base>o.tip)
     assert.equal(o.tip,20)
     assert.ok(o.tier===2?o.base===90:o.base>=30&&o.base<=46)
     assert.ok(Math.abs(o.meters-o.legs.reduce((m,l)=>m+lengthOf(l.path.points),0))<1)
     for(const leg of o.legs)assert.equal(leg.pickup,false)
   }
 }
 assert.equal(offers.length,3)
 assert.equal(new Set(offers.map(o=>o.shop.id)).size,3)
 assert.notEqual(offers[1].shop,get(route.start,shops,1)[1].shop)
 assert.deepEqual(get(route.start,[]),[])
})
test('all market classes and cargo multipliers respect single and double delivery totals',()=>{
 for(const difficulty of ['casual','balanced','realistic'])for(const vehicle of [
   null,{kind:'cycle',shape:'ebike'},{kind:'moto'},{kind:'car'},{kind:'car',shape:'van'}
 ]){
   const options=makeOffers({start:route.start,account:{market:{company:true,clean:900,difficulty}},vehicle,
     walking:!vehicle,shops,destinations,route:(a,b)=>net.route(a.x,a.z,b)})
   assert.equal(options.length,3)
   for(const offer of options){
     for(const unsafe of [true,false]){
       const order=startOrder(offer)
       order.unsafe=unsafe
       let paid
       for(const leg of offer.legs)paid=tickOrder(order,1,stopped(leg))
       assert.equal(paid.type,'delivered')
       assert.equal(paid.tip,20)
       if(offer.tier===2)assert.equal(paid.paid,110)
       else assert.ok(paid.paid>=50&&paid.paid<=66)
       assert.equal(tickOrder(order,1,stopped(offer.legs.at(-1))),null)
     }
   }
 }
})
test('A double order requires pickup and both destinations, and pays just once',()=>{
 const offer=offers[2],job=startOrder(offer)
 const [pickup,first,second]=offer.legs.map(stopped)
 assert.equal(tickOrder(job,.1,second),null)
 assert.equal(tickOrder(job,.1,{...pickup,v:30}),null)
 assert.equal(tickOrder(job,.1,pickup,false),null)
 assert.equal(tickOrder(job,.1,{...pickup,airborne:true}),null)
 assert.equal(tickOrder(job,1,pickup).type,'collected')
 assert.equal(tickOrder(job,1,first).type,'next')
 assert.equal(tickOrder(job,1,first),null)
 const paid=tickOrder(job,1,second)
 assert.equal(paid.paid,offer.base+offer.tip)
 assert.equal(tickOrder(job,1,second),null)
 const items=new Map()
 globalThis.localStorage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)}
 const defaults={cash:500,id:0,owned:[0],items:[0,4],helmet:0,suit:4}
 const save=readSave(defaults)
 completeOrder(save,paid)
 assert.ok(writeSave(save))
 const copy=readSave(defaults)
 assert.deepEqual(copy.courier,{count:1,coins:paid.paid,tips:paid.tip,stars:paid.stars,rated:1})
 assert.equal(copy.cash,500+paid.paid)
 assert.ok(!Object.hasOwn(copy,'job'))
})
test('Every completed delivery earns the full tip. A missed deadline pays nothing even at the destination',()=>{
 const offer=get(shops[0].stop,[shops[0]])[1]
 const late=startOrder(offer),expired=startOrder(offer),rider=stopped(offer.legs[0])
 const result=tickOrder(late,offer.limit-3,rider)
 assert.equal(result.paid,offer.base+tipNow(late))
 assert.equal(result.tip,20)
 assert.equal(clockText(60.01),'1:01')
 const missed=tickOrder(expired,offer.limit,rider)
 assert.deepEqual(missed,{type:'expired',paid:0,tip:0})
 assert.equal(tickOrder(expired,0,rider),null)
 assert.equal(clockText(expired.remaining),'0:00')
})
