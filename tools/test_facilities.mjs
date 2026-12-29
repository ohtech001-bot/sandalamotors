import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {beginWalk,doorPath,stepWalk} from '../footTravel.js'
import {facilityPlans,createFacilities,lotPoint} from '../facilities.js'
import w from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {createNetwork,gap,onMap,yaw} from '../wayfinding.js'
import {integrateStreetData,islandBlocked} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {sampleGrid} from '../data.js'
import {trailRelief} from '../roadSurface.js'
const geo=integrateStreetData(w,meta)
const net=createNetwork(geo),index=neighborhood(geo)
const relief=trailRelief(geo)
const height=(x,z)=>sampleGrid(geo.grid,x,z)+relief(x,z)

const world=createFacilities(new Scene(),geo,net,index,height,()=>false)
const places=world.places

test('Separate gameplay layer with a two-way ride to every arrival point',()=>{
 assert.deepEqual(places.map(s=>s.id),['hospital','police','dealer','garage','parcel','circuit','service'])
 assert.deepEqual(places.flatMap(s=>s.services),['hospital','police','dealer','market','shop','garage','repair','delivery','events','training','wash','fuel','charge'])
 const start=net.project(0,0,net.segments,net.largest)
 for(const s of places){
   assert.equal(s.kind,'facility')
   assert.equal(s.fictional,true)
   assert.equal(s.confidence,'FICTIONAL_GAMEPLAY_FACILITY')
   assert.ok(s.ar&&s.en)
   assert.ok(net.route(start.x,start.z,s.stop),s.id+' is disconnected')
   assert.ok(net.route(s.stop.x,s.stop.z,start),s.id+' has no way back')
   assert.ok(net.contact(s.stop.x,s.stop.z,s.stop.a))
   assert.equal(s.view.a,yaw(-s.nx,-s.nz))
   assert.ok(Math.abs(Math.cos(s.stop.a)+s.nx)<1e-6)
   assert.equal(world.blocked(s.stop.x,s.stop.z,2.5),false)
   assert.ok(geo.landmarks.every(l=>gap(s,l)>50))
   assert.ok(places.every(o=>o===s||gap(s,o)>28))
 }
})

test('Lots and walkways stay clear of roads, buildings, sacred spaces, protected land and steep terrain',()=>{
 for(const s of places){
   let low=Infinity,high=-Infinity
   const cols=Math.ceil(s.width*2),rows=Math.ceil((s.depth+1)*2)
   for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
     const {x,z}=lotPoint(s,s.width*(i/cols-.5),(s.depth+1)*j/rows-s.depth)
     assert.ok(onMap(geo,x,z,18))
     assert.ok(index.clear(x,z,.86),s.id+' overlaps an existing footprint or road')
     assert.ok(!islandBlocked(geo.village.circles,x,z,2))
     assert.ok([undefined,'residential','industrial','scrub'].includes(index.parcel(x,z)?.kind))
     low=Math.min(low,height(x,z));high=Math.max(high,height(x,z))
   }
   assert.ok(high-low<=1.6,s.id+' needs levelling')
   const body=lotPoint(s,0,-s.depth/2)
   assert.equal(world.blocked(body.x,body.z,0),true)
   assert.equal(world.clear(s.door.x,s.door.z,.16),false,'planting reserved')
   assert.equal(world.blocked(s.door.x,s.door.z,.66),false,'entry has walking room')
 }
})

test('Player can dismount, walk the direct path and stop at every visible door',()=>{
 for(const s of places){
   const p={...s.stop,v:0}
   const state={p,geo,net,height,habitat:index,obstacle:world.blocked}
   const parked=beginWalk(state)
   assert.ok(parked,s.id+' dismount')
   assert.deepEqual(doorPath(state,s.door),[s.door],s.id+' requires a detour')
   p.a=yaw(s.door.x-p.x,s.door.z-p.z)
   for(let i=0;i<420&&gap(p,s.door)>.06;i++)assert.equal(stepWalk(state,{gas:1},1/60),null)
   assert.ok(gap(p,s.door)<=.06,s.id+' walk')
   for(let i=0;i<70;i++)stepWalk(state,{gas:1},1/60)
   assert.ok(gap(p,s)>.5,s.id+' collision still active when model is unloaded')
 }
})

test('Reject unsafe placements after a map change without erasing the original map',()=>{
 const s=places[0],{x,z}=lotPoint(s,0,-3)
 const original=geo.landuse.length
 const farmland={kind:'farmland',points:[[x-2,z-2],[x+2,z-2],[x+2,z+2],[x-2,z+2]]}
 const protectedMap={...geo,landuse:[...geo.landuse,farmland]}
 const remaining=facilityPlans(protectedMap,net,height,index)
 assert.ok(!remaining.some(q=>q.id===s.id))
 assert.equal(geo.landuse.length,original)
 assert.ok(!facilityPlans(geo,net,height,index,(x,z)=>gap({x,z},s.door)<1).some(q=>q.id===s.id))
 assert.equal(facilityPlans(geo,net,()=>NaN,index).length,0)
 world.dispose()
})

