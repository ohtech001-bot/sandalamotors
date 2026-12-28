import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {createNetwork} from '../wayfinding.js'
import {integrateStreetData} from '../villageRoads.js'
import {deliveryArrows} from '../deliveryGuides.js'

const straight=(start,end)=>({meters:Math.abs(end-start),points:[[start,0],[start,0],[end,0]]})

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
