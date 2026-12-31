import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {createNetwork} from '../wayfinding.js'
import {integrateStreetData} from '../villageRoads.js'
import {deliveryArrows} from '../deliveryGuides.js'
import {createCustomer} from '../deliveryCustomer.js'
import {courierCase,courierBackpack} from '../courierCase.js'
import * as T from 'three'

const straight=(start,end)=>({meters:Math.abs(end-start),points:[[start,0],[start,0],[end,0]]})

test('electric bike and walking insulated bags only appear after pickup, through the handoff',()=>{
 const model={g:new T.Group()}
 model.g.userData.shape='ebike'
 const job={offer:{legs:[{pickup:true},{pickup:false}]},index:0}
 courierCase(model,job)
 assert.equal(model.g.children.length,0)
 job.index++
 courierCase(model,job)
 const box=model.g.getObjectByName('Courier case')
 assert.ok(box.visible&&box.position.z>.5&&box.position.y>.62)
 courierCase(model,null,true)
 assert.ok(box.visible)
 courierCase(model,null)
 assert.ok(!box.visible)
 const pack=courierBackpack()
 assert.ok(pack.isMesh&&pack.name==='Courier backpack')
 assert.ok(new T.Box3().setFromObject(pack).getSize(new T.Vector3()).x<.42)
 for(const m of [box,pack]){m.material.dispose();m.geometry.dispose()}
})

test('a customer waves, receives the parcel and stays through the camera shot after job removal',()=>{
 const scene=new T.Scene(),customer=createCustomer(scene,()=>0)
 const view=new T.PerspectiveCamera(66,1.9,.05,1400)
 view.position.set(0,2,5)
 const leg={site:{receiver:{x:1.74,z:0},index:3}}
 const state={p:{x:0,z:0,v:0},options:{reduceMotion:false},job:{offer:{legs:[leg]},index:0}}
 customer.update(state,1,{pickup:true})
 assert.equal(scene.children.length,0)
 customer.update(state,2,leg)
 const waiter=scene.getObjectByName('Waiting customer')
 assert.equal(waiter.position.x,1.74)
 const parcel=waiter.getObjectByName('Customer paper bag')
 assert.ok(!parcel.visible&&!customer.receiving)
 state.job.index++
 customer.handoff(state,2)
 state.job=null
 customer.update(state,2.8,null)
 assert.ok(parcel.visible&&customer.receiving)
 const hand=parcel.position.clone()
 const close=customer.shot(state,2.8,view)
 assert.notEqual(close,view)
 assert.ok(Number.isFinite(close.position.x)&&close.fov<view.fov)
 state.options.reduceMotion=true
 assert.equal(customer.shot(state,2.9,view),view)
 state.options.reduceMotion=false
 state.p.v=2
 customer.shot(state,3,view)
 assert.equal(customer.shot(state,3.25,view),view)
 customer.update(state,4.25,null)
 assert.ok(parcel.position.y<hand.y&&!customer.receiving)
 assert.equal(customer.shot(state,4.25,view),view)
 customer.update(state,7.3,null)
 assert.ok(parcel.visible&&waiter.visible)
 state.p.x=25
 customer.update(state,8.3,null)
 assert.equal(scene.children.length,0)
 customer.dispose()
})

test('delivery paint stays put between route refreshes and flips sides with the direction of travel',()=>{
 const net=createNetwork({roads:[{width:7,points:[[0,0],[120,0]],surface:'asphalt'}]})
 const first=deliveryArrows(straight(0,120),net)
 const later=deliveryArrows(straight(3,120),net)
 const back=deliveryArrows(straight(120,0),net)
 assert.ok(first.length>=10&&first.length<=13)
 for(const a of first){
   assert.ok(a.z>1&&a.z<1.6)
   assert.ok(Math.abs(a.a+Math.PI/2)<1e-6)
   assert.ok(a.x<6.8||later.some(b=>Math.abs(a.x-b.x)<1e-6))
 }
 assert.ok(back.every(a=>a.z< -1))
})
test('one-way, narrow and classic roads stay centred and missing paths have no stale marks',()=>{
 for(const r of [{width:8,oneway:true},{width:4},{width:8,surface:'dirt'},null]){
   const net=r?createNetwork({roads:[{points:[[0,0],[120,0]],surface:'asphalt',...r}]}):null
   const marks=deliveryArrows(straight(0,120),net)
   assert.ok(marks.length>0&&marks.every(a=>Math.abs(a.z)<1e-6))
   assert.deepEqual(deliveryArrows(null,net),[])
   assert.deepEqual(deliveryArrows(straight(0,0),net),[])
 }
})
test('signs respect the lane after turning and avoid guidance across unpaved shortcuts',()=>{
 const geo=integrateStreetData(structuredClone(source),routes),net=createNetwork(geo)
 for(const [x,z,a,b] of [[126,218,40,30],[20,136,124,232],[-102,93,-40,-28],[38,328,-101,211]]){
   const path=net.route(x,z,net.project(a,b))
   const marks=deliveryArrows(path,net)
   assert.ok(marks.length>=5)
   for(const q of marks)assert.ok(net.contact(q.x,q.z))
 }
 const approach={meters:150,points:[[0,-50],[0,0],[100,0]]}
 const street=createNetwork({roads:[{points:[[0,0],[100,0]],surface:'asphalt',width:6.7}]})
 assert.ok(deliveryArrows(approach,street).every(m=>m.z>0))
})
