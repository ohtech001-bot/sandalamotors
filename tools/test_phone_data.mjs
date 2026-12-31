import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,message,phoneRecord,recordDelivery,transfer} from '../phoneData.js'
import {readSave,saveKey,saveVersion,writeSave} from '../storage.js'
import {profileSession} from '../lifeProfiles.js'
import {loadCareer,settle} from '../career.js'
import {maintenance,marketIndex,purchase,resale,sell,sticker} from '../catalog.js'
import {repairBike,repairCost} from '../damage.js'
import {completeOrder,startOrder,tickOrder} from '../dispatch.js'

const seed={cash:500,meters:0,id:0,owned:[],lang:'ar'}
function fresh(t,cash=seed.cash){
 for(const key of ['localStorage','sessionStorage']){
   const old=Object.getOwnPropertyDescriptor(globalThis,key),db=new Map()
   Object.defineProperty(globalThis,key,{configurable:true,value:{
     getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,String(v)),removeItem:k=>db.delete(k)
   }})
   t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
 }
 return readSave({...seed,cash})
}
const rows=s=>s.phone.ledger.map(r=>[r.type,r.amount])

test('Legacy save keeps its balance, career and garage without inventing past transactions',t=>{
 fresh(t)
 const old={version:6,cash:7132,career:{xp:260,wins:2},owned:[0,13],id:13,damage:{13:30},courier:{count:3,coins:700,tips:24}}
 const raw=JSON.stringify(old)
 localStorage.setItem(saveKey(1),raw)
 const s=readSave(seed)
 assert.equal(s.version,saveVersion)
 for(const key of ['cash','career','owned','id','damage','courier'])assert.deepEqual(s[key],old[key])
 assert.deepEqual(s.phone,phoneRecord())
 transfer(s,-60,'repair')
 assert.ok(writeSave(s))
 assert.equal(localStorage.getItem(saveKey(1)+'.legacy'),raw)
 localStorage.setItem(saveKey(1),'corrupt')
 const recovered=readSave(seed)
 assert.equal(recovered.cash,old.cash-60)
 assert.deepEqual(recovered.phone,s.phone)
})

test('Migration validates channels, phone history and the next notification id',()=>{
 const input={
   prefs:{ring:2,brightness:.11,interface:0,radioVolume:1.5,silent:true,dark:1,unknown:2},
   serial:4,income:-1,expenses:9,
   ledger:[null,{}, {type:'constructor',amount:14},{type:'buy',amount:2.3},{type:'ride',amount:0},
     {type:'sell',amount:91,at:-3,detail:'Z'.repeat(120)}],
   messages:[{app:'public',title:'no'},{app:'maps',title:9},
     {app:'bank',id:19,title:'كشف',text:5,read:'true',priority:83}],
   jobs:[{status:'unknown'},{status:'expired',from:'A',paid:-5,meters:NaN}]
 }
 const phone=phoneRecord(input)
 assert.deepEqual(phone.prefs,{...defaults,ring:2,interface:0,silent:true})
 assert.equal(phone.income,0)
 assert.equal(phone.expenses,9)
 assert.deepEqual(phone.ledger,[{type:'sell',amount:91,at:0,detail:'Z'.repeat(100)}])
 assert.deepEqual(phone.messages,[{app:'bank',id:19,title:'كشف',text:'',read:false,priority:3,at:0}])
 assert.deepEqual(phone.jobs,[{status:'expired',from:'A',to:'',at:0,paid:0,meters:0}])
 assert.ok(message({phone},'messages','مرحبا'))
 assert.equal(phone.messages[0].id,20)
 assert.deepEqual(phoneRecord(phone),phone)
})

test('Only device preferences follow a new life, original account and read flags survive switching',t=>{
 const s=fresh(t)
 Object.assign(s.phone.prefs,{ring:1,dark:false,silent:true,notification:.15,brightness:.55})
 transfer(s,75,'job')
 s.phone.messages[0].read=true
 recordDelivery(s,startOrder(offer),'cancelled')
 assert.ok(writeSave(s))
 assert.ok(profileSession().change(2,true,s))
 const second=profileSession(),copy=readSave(seed,second.slot)
 assert.deepEqual(copy.phone,{...phoneRecord(),prefs:s.phone.prefs})
 assert.equal(copy.cash,3000)
 assert.equal(copy.market.active,'ebike')
 transfer(copy,-12,'gear')
 assert.ok(writeSave(copy,second.slot))
 assert.ok(second.change(1,false))
 assert.deepEqual(readSave(seed,profileSession().slot).phone,s.phone)
})

test('Mileage batches only consecutive credits within three minutes and keeps lifetime totals when old rows expire',t=>{
 const s=fresh(t)
 let now=10000
 t.mock.method(Date,'now',()=>now)
 for(const invalid of [0,NaN,1.1,Infinity,'9',Number.MAX_SAFE_INTEGER+1])transfer(s,invalid,'award')
 transfer(s,8,'constructor')
 assert.equal(s.cash,500)
 transfer(s,1,'ride')
 now+=179999
 transfer(s,1,'ride')
 now+=180000
 transfer(s,1,'ride')
 transfer(s,-24,'fine')
 transfer(s,1,'ride')
 assert.deepEqual(rows(s),[['ride',1],['fine',-24],['ride',1],['ride',2]])
 assert.equal(s.phone.messages.length,0)
 for(let i=0;i<110;i++)transfer(s,3,'award')
 assert.equal(s.phone.ledger.length,100)
 assert.equal(s.phone.income,334)
 assert.equal(s.phone.expenses,24)
 assert.equal(s.cash,seed.cash+334-24)
 assert.ok(writeSave(s))
 assert.deepEqual(readSave(seed).phone,s.phone)
})

test('A rejected purchase posts nothing, successful trade-in, maintenance, mandatory repair and sale reconcile',t=>{
 const s=fresh(t,200000),paint='#ae5420'
 s.lang='en'
 const compact=marketIndex.get('compact'),sedan=marketIndex.get('sedan')
 assert.ok(purchase(s,compact.key,paint))
 assert.deepEqual(rows(s),[['buy',-sticker(compact)]])
 assert.equal(s.phone.messages[0].app,'market')
 assert.equal(s.phone.messages[0].priority,3)
 assert.ok(s.phone.messages[0].text.includes(compact.name))
 const before=structuredClone(s),credit=resale(s,compact.key)
 assert.equal(purchase(s,'van',paint,false,true),false)
 assert.deepEqual(s,before)
 assert.ok(purchase(s,sedan.key,paint,false,true))
 assert.deepEqual(rows(s).slice(0,2),[['buy',-sticker(sedan)],['trade',credit]])
 const tyres=maintenance(s).find(op=>op.id==='tires')
 assert.ok(maintenance(s,'tires'))
 s.damage.sedan=30
 const cost=repairCost(s)
 assert.ok(repairBike(s))
 assert.equal(repairBike(s),false)
 assert.equal(s.phone.messages[0].app,'vehicles')
 const value=resale(s,sedan.key)
 assert.ok(sell(s,sedan.key))
 assert.deepEqual(rows(s).slice(0,3),[['sell',value],['repair',-cost],['service',-tyres.cost]])
 assert.equal(s.phone.income,credit+value)
 assert.equal(s.phone.expenses,sticker(compact)+sticker(sedan)+tyres.cost+cost)
 assert.equal(s.cash,200000+s.phone.income-s.phone.expenses)
})

test('A completed race pays once even if results are displayed twice',t=>{
 const s=fresh(t)
 loadCareer(s)
 const run={done:true,config:{mode:'quick',weather:'clear',laps:1},player:{distance:400,finish:61,gates:8},
   laps:[61],bestLap:61,air:0,bonus:0,track:{id:0},position:1}
 const prize=settle(run,s,new Date(2026,5,8))
 assert.ok(prize.coins>0)
 assert.equal(settle(run,s),prize)
 assert.deepEqual(rows(s),[['race',prize.coins]])
 assert.equal(s.cash,seed.cash+prize.coins)
 assert.equal(s.career.wins,1)
 assert.ok(writeSave(s))
 assert.deepEqual(readSave(seed).phone,s.phone)
})

const offer={shop:{ar:'ليوان كافيه',en:'Liwan'},meters:487.2,base:136,tip:42,limit:100,
 legs:[{site:{ar:'المحطة',en:'Station',stop:{x:10,z:0}}},{site:{ar:'بيتسا البلد',en:'Pizza',stop:{x:270,z:0}}}]}
test('Double delivery records final destination, exact payout and tip, expiry and cancellation pay nothing',t=>{
 const s=fresh(t),job=startOrder(offer)
 const rider={x:270,z:0,v:0}
 assert.equal(tickOrder(job,1,{...rider,x:10}).type,'next')
 const result=tickOrder(job,1,rider)
 assert.equal(result.type,'delivered')
 recordDelivery(s,job,result.type,result.paid)
 completeOrder(s,result)
 assert.equal(tickOrder(job,1,rider),null)
 assert.equal(s.phone.jobs[0].from,offer.shop.ar)
 assert.equal(s.phone.jobs[0].to,offer.legs.at(-1).site.ar)
 assert.equal(s.phone.jobs[0].meters,487)
 assert.equal(s.phone.jobs[0].paid,offer.base+offer.tip)
 assert.equal(s.courier.tips,offer.tip)
 assert.equal(s.phone.messages[0].app,'delivery')
 assert.equal(s.phone.messages[0].priority,2)
 s.lang='en'
 const late=startOrder(offer),expired=tickOrder(late,101,rider)
 recordDelivery(s,late,expired.type,expired.paid)
 completeOrder(s,expired)
 recordDelivery(s,startOrder(offer),'cancelled')
 assert.equal(s.phone.jobs[0].to,'Pizza')
 assert.deepEqual(s.phone.jobs.map(j=>j.status),['cancelled','expired','delivered'])
 assert.deepEqual(rows(s),[['delivery',offer.base+offer.tip]])
 assert.equal(s.cash,seed.cash+offer.base+offer.tip)
 assert.ok(writeSave(s))
 assert.deepEqual(readSave(seed).phone,s.phone)
 for(let i=0;i<30;i++)recordDelivery(s,startOrder(offer),'expired')
 assert.equal(s.phone.jobs.length,25)
})

test('Notifications debounce matching app and text for a minute, preserve unread state, and retain 36 newest items',t=>{
 const s=fresh(t),push=(app,at)=>message(s,app,'Title','Body',2,at)
 assert.equal(push('public',1000),false)
 assert.ok(push('delivery',1000))
 assert.ok(push('messages',1100))
 assert.equal(push('delivery',60999),false)
 assert.ok(push('delivery',61000))
 assert.equal(s.phone.serial,3)
 assert.equal(s.phone.messages[0].read,false)
 for(let i=0;i<40;i++)message(s,'bank','Receipt '+i)
 assert.equal(s.phone.messages.length,36)
 assert.equal(s.phone.messages[0].id,43)
 assert.equal(s.phone.messages.at(-1).id,8)
})
