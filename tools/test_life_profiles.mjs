import assert from 'node:assert/strict'
import {test} from 'node:test'
import {profileSession} from '../lifeProfiles.js'
import {readLife,writeSave} from '../storage.js'
import {currentVehicle,sell} from '../catalog.js'
import {stepRide} from '../dynamics.js'

function memory(){
 const values=new Map()
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}
}
function fresh(){
 Object.defineProperty(globalThis,'localStorage',{value:memory(),configurable:true})
 Object.defineProperty(globalThis,'sessionStorage',{value:memory(),configurable:true})
}
test('New life grants one active e-bike and 3000 exactly once, including mirror recovery',()=>{
 fresh()
 const defaults={cash:500,owned:[],lang:'ar'}
 const life=readLife(defaults)
 assert.equal(life.cash,3000)
 assert.equal(currentVehicle(life).key,'ebike')
 assert.deepEqual(Object.keys(life.market.units),['ebike'])
 assert.equal(life.market.units.ebike.km,0)
 assert.equal(life.energy.ebike,100)
 assert.deepEqual(life.items,[0,4])
 assert.equal(life.helmet,0)
 life.cash=70
 life.energy.ebike=47
 assert.ok(writeSave(life))
 assert.deepEqual(readLife(defaults),life)
 assert.ok(sell(life,'ebike'))
 life.cash=0
 assert.ok(writeSave(life))
 localStorage.setItem('sandala','{')
 const resumed=readLife(defaults)
 assert.equal(resumed.cash,0)
 assert.equal(currentVehicle(resumed),null)
 assert.deepEqual(resumed.market.units,{})
})
test('E-bike reaches 50 on asphalt and respects its governor even downhill with boost held',()=>{
 fresh()
 const vehicle=currentVehicle(readLife({}))
 assert.equal(vehicle.physics.top*3.6,50)
 assert.equal(vehicle.specs.topKmh,25)
 for(const simulation of [true,false]){
   const p={x:0,z:0,v:0,a:0}
   for(let i=0;i<2000;i++){
     stepRide(p,{gas:1},vehicle.physics,.01,{surface:'asphalt',simulation})
   }
   assert.ok(Math.abs(p.v*3.6-50)<.1)
   for(let i=0;i<400;i++){
     stepRide(p,{gas:1,boost:true},vehicle.physics,.01,{surface:'asphalt',simulation,grade:-.25})
     assert.ok(p.v*3.6<=50)
     assert.equal(p.boost,false)
   }
 }
})
test('Separate lives preserve existing records, preferences and road checkpoints',()=>{
 fresh()
 const original={cash:18500,owned:[0,12],damage:{12:16},id:12,graphics:0,reduceMotion:true,volume:0,lang:'en',
   district:{liveSettings:true,clock:'13',weather:'clear',adhan:false,visits:['piano'],completed:true}}
 writeSave(original)
 const raw=localStorage.getItem('sandala'),profile=profileSession()
 profile.checkpoint({x:4,z:7,a:1,foot:true})
 profile.checkpoint({x:NaN,z:1,a:1})
 assert.equal(profile.change(2,true,original),true)
 assert.equal(profile.change(2,true,original),false)
 assert.equal(profile.change(55,true,original),false)
 const second=profileSession()
 assert.equal(second.launch,'entrance')
 assert.equal(profileSession().launch,'')
 assert.equal(second.slot,2)
 assert.equal(second.location(),null)
 const data=readLife({},2)
 assert.equal(data.cash,3000)
 assert.equal(data.market.active,'ebike')
 assert.equal(second.profiles()[1].owned,1)
 assert.deepEqual(data.owned,[])
 assert.equal(data.volume,0)
 assert.equal(data.district.adhan,false)
 assert.equal(data.district.completed,false)
 assert.deepEqual(data.district.visits,[])
 assert.equal(data.lang,'en')
 second.checkpoint({x:3,z:0,a:0})
 writeSave({...data,cash:901},2)
 assert.equal(localStorage.getItem('sandala'),raw)
 assert.equal(second.change(1,false),true)
 const back=profileSession()
 assert.equal(back.slot,1)
 assert.equal(back.launch,'resume')
 assert.deepEqual(back.location(),{x:4,z:7,a:1,foot:true})
 assert.equal(back.profiles()[1].cash,901)
 assert.equal(currentVehicle(readLife({})).key,'12')
 assert.equal(readLife({}).cash,18500)
})
test('Future and corrupt saves are never treated as empty slots',()=>{
 fresh()
 localStorage.setItem('sandala.life.2','broken')
 localStorage.setItem('sandala.life.3.backup','{"version":8000}')
 const profile=profileSession()
 for(const n of [2,3])assert.equal(profile.change(n,true,{}),false)
 assert.equal(writeSave({cash:0},3),false)
 assert.equal(localStorage.getItem('sandala.life.2'),'broken')
 assert.equal(localStorage.getItem('sandala.life.3.backup'),'{"version":8000}')
 assert.equal(profile.change(4,false),false)
 localStorage.setItem('sandala.road','junk')
 assert.equal(profile.location(),null)
})
