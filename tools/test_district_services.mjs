import test from 'node:test'
import assert from 'node:assert/strict'
import {beginWalk,doorPath} from '../footTravel.js'
import {travelWear} from '../districtServices.js'
import {makeOffers} from '../dispatch.js'
import {readSave,writeSave} from '../storage.js'
import {districtRescue} from '../districtRescue.js'

test('V8 saves start full, reject invalid counters, and isolate upkeep by vehicle',()=>{
 const storage=new Map()
 globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
 storage.set('sandala',JSON.stringify({id:0,cash:503,owned:[0,1],grime:{1:33,2:55},damage:{0:38},energy:{1:-1}}))
 const s=readSave({id:0,cash:500,owned:[0]})
 assert.deepEqual(s.energy,{})
 assert.deepEqual(s.grime,{1:33})
 assert.equal(s.cash,503)
 assert.equal(s.damage[0],38)
 assert.equal(travelWear(s,{dirt:true},240),false)
 assert.equal(s.energy[0],99)
 assert.equal(travelWear(s,{boost:true},24000),true)
 assert.equal(travelWear(s,{},10),false)
 assert.equal(s.energy[0],0)
 s.id=1
 travelWear(s,{electric:true},150)
 assert.equal(s.energy[1],99)
 assert.ok(writeSave(s))
 const restored=readSave({id:0,cash:500,owned:[0]})
 assert.deepEqual(restored.energy,{0:0,1:99})
 assert.equal(restored.damage[0],38)
})
test('approach routes around street furniture, never through a sealed wall',()=>{
 const state={p:{x:0,z:0,a:0},geo:{playable:[-30,-30,30,30]},height:()=>0,net:{contact:()=>null},
   habitat:{blocked:()=>false,sanctuary:()=>false},obstacle:()=>false}
 assert.ok(beginWalk(state))
 state.obstacle=(x,z)=>Math.abs(x-3)<.32&&Math.abs(z)<1
 const door={x:5.8,z:-.54}
 const path=doorPath(state,door)
 assert.ok(path?.length>1)
 assert.ok(path.some(q=>Math.abs(q.z)>=1))
 state.obstacle=x=>Math.abs(x-3)<.32
 assert.equal(doorPath(state,door),null)
})
test('walking orders have adjusted deadlines and unchanged payouts',()=>{
 const options={start:{x:0,z:0},shops:[{id:'shop',stop:{x:0,z:0}}],
   destinations:[{id:'dest',stop:{x:420,z:0}}],route:(a,b)=>({meters:Math.abs(a.x-b.x)})}
 const [ride]=makeOffers(options),[walk]=makeOffers({...options,walking:true})
 assert.ok(walk.limit>ride.limit*2)
 assert.equal(walk.base,ride.base)
})
test('unconnected crash uses assisted transfer and cannot strand the player',()=>{
 const p={x:10,z:0}
 const rescue=districtRescue(null,{project:()=>null},()=>0,{stop:{x:0,z:0}},()=>true,ar=>ar)
 rescue.dispatch(p)
 assert.equal(rescue.active,true)
 assert.equal(rescue.update(p,2),false)
 assert.equal(rescue.update(p,1),true)
 assert.equal(rescue.active,false)
 assert.equal(p.siren,0)
})
