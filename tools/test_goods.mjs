import test from 'node:test'
import assert from 'node:assert/strict'
import {goods,delivers,isOpen,demand,packOrder,service,capacity} from '../goods.js'
import {makeOffers,startOrder,tickOrder,completeOrder,rating} from '../dispatch.js'

const trades=['bakery','market','produce','deli','pizza','liwan','piano','nursery','wash']
const shops=trades.map((trade,i)=>({id:trade+'-1',trade,ar:trade,en:trade,stop:{x:i*60,z:0}}))
const homes=Array.from({length:12},(_,i)=>({id:'h'+i,stop:{x:i*70,z:140}}))
const offers=(options={})=>makeOffers({start:{x:0,z:0},shops,destinations:homes,
  route:(a,b)=>({meters:Math.hypot(a.x-b.x,a.z-b.z)+5,points:[]}),...options})

test('a car wash never sends a delivery at any hour, round or vehicle',()=>{
 assert.equal(delivers(shops.at(-1)),false)
 for(let hour=0;hour<24;hour++)for(let round=0;round<12;round++)for(const vehicle of [null,{kind:'car'},{kind:'moto'}]){
   const list=offers({hour,round,vehicle,walking:!vehicle})
   assert.equal(list.length,3,hour+':00')
   assert.ok(list.every(o=>o.shop.trade!=='wash'&&o.cargo&&o.cargo.load<=capacity(vehicle,!vehicle)))
   assert.equal(new Set(list.map(o=>o.shop.id)).size,3)
   assert.equal(list.filter(o=>o.best).length,1)
 }
})
test('orders follow the clock: no pizza for breakfast, no bread from a closed shop at night',()=>{
 const seen=hour=>new Set(Array.from({length:30},(_,round)=>offers({hour,round})).flat().map(o=>o.shop.trade))
 assert.ok(!seen(8).has('pizza'));assert.ok(seen(8).has('bakery'))
 assert.ok(seen(21).has('pizza'));assert.ok(!seen(21).has('nursery'));assert.ok(!seen(21).has('deli'))
 const pizza=shops.find(s=>s.trade==='pizza')
 assert.ok(isOpen(pizza,.5)&&!isOpen(pizza,3))
 assert.ok(demand(pizza,20)>demand(pizza,16.5))
})
test('the same list reopens with the same bags, and heavy goods wait for a car',()=>{
 assert.deepEqual(offers({hour:13,round:4}),offers({hour:13,round:4}))
 for(const shop of shops.slice(0,-1))for(let seed=0;seed<40;seed++){
   assert.ok(packOrder(shop,{hour:12,walking:true,seed}).load===1)
   assert.ok(packOrder(shop,{hour:12,vehicle:{kind:'moto'},seed}).load<=2)
 }
 assert.ok(Array.from({length:9},(_,seed)=>packOrder(shops[1],{hour:12,vehicle:{kind:'car'},seed})).some(c=>c.load===3))
 for(const g of Object.values(goods))assert.ok(g.lines.every(l=>l.ar&&l.en)&&g.lines.some(l=>l.load===1))
})
test('stars reward care and time without touching the fixed pay',()=>{
 const offer={...offers({hour:20})[0],cargo:{trait:'fragile'}}
 const ride=(seconds,v)=>{
   const job=startOrder(offer);let result
   tickOrder(job,seconds,{x:-900,z:0,v})
   for(const leg of offer.legs)result=tickOrder(job,.1,{...leg.site.stop,v:0})
   return result
 }
 const good=ride(1,5),rough=ride(1,20),late=ride(offer.limit*.92,5)
 assert.equal(good.stars,5);assert.equal(rough.stars,3);assert.equal(late.stars,4)
 assert.ok(good.paid===rough.paid&&rough.paid===late.paid&&good.tip===20)
 assert.equal(service({remaining:1,offer:{limit:60,cargo:{trait:'hot'}},unsafe:true}),2)
 const save={cash:0,courier:{count:0,coins:0,tips:0}}
 completeOrder(save,good);completeOrder(save,rough)
 assert.equal(rating(save.courier),4)
})
