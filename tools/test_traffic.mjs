import test from 'node:test'
import assert from 'node:assert/strict'
import world from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {createNetwork,gap} from '../wayfinding.js'
import {integrateStreetData,inbound,islandBlocked} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {trafficLanes,seedTraffic,advanceTraffic,lanePosition} from '../traffic.js'

const geo=integrateStreetData(structuredClone(world),routes)
const net=createNetwork(geo),habitat=neighborhood(geo)
const lanes=trafficLanes(geo,net,habitat)
const seed=()=>seedTraffic(geo,lanes,net)

test('Every exit joins a mapped legal lane with continuous positions at both ends',()=>{
 for(const l of lanes){
   const {edge,start,a,b,dx,dz}=l
   assert.ok(l.exits.length)
   assert.equal(edge.road.surface,'asphalt')
   const right=(start.z-a.z)*dx-(start.x-a.x)*dz
   if(edge.road.oneway){
     assert.equal(edge.a,a)
     assert.ok(Math.abs(right)<1e-6)
   }else assert.ok(right>1&&right<edge.r-1)
   for(const {next,points} of l.exits){
     assert.equal(next.a,b)
     assert.notEqual(next.b,a)
     assert.equal(gap(points[0],start),0)
     assert.ok(gap(points.at(-1),next.start)<1e-6)
     for(const p of points){
       assert.ok(net.contact(p.x,p.z))
       assert.ok(!islandBlocked(geo.village.circles,p.x,p.z))
       assert.ok(!habitat.blocked(p.x,p.z,1)&&!habitat.sanctuary(p.x,p.z,4))
     }
   }
 }
})

test('Vehicles clear both starts, visit all roundabouts and never wrap to a road origin',()=>{
 for(const p of [inbound(geo,net),{x:0,z:-26.43}]){
   const fleet=seed(),circles=new Set()
   assert.ok(fleet.length>=8&&fleet.length<=15)
   for(const c of fleet)assert.ok(gap(c,p)>20)
   const last=fleet.map(c=>({x:c.x,z:c.z}))
   for(let i=0;i<1500;i++){
     advanceTraffic(fleet,p,.1)
     for(const c of fleet){
       const q=last[c.id],{road}=c.link.lane.edge
       assert.ok(gap(c,q)<1.07)
       q.x=c.x;q.z=c.z
       if(road.roundabout)circles.add(road.id)
       assert.ok(gap(c,p)>2.86)
       for(const b of fleet)if(b.id<c.id)assert.ok(gap(b,c)>2.1)
     }
   }
   assert.equal(circles.size,geo.roads.filter(s=>s.roundabout).length)
 }
})

test('A driver yields behind a stopped rider and accelerates when clear',()=>{
 const car=seed().find(c=>c.link.length-c.d>60)
 const p={x:car.x-14*Math.sin(car.a),z:car.z-14*Math.cos(car.a)}
 for(let i=0;i<120;i++)advanceTraffic([car],p,.05)
 assert.equal(car.speed,0)
 assert.ok(gap(car,p)>3&&gap(car,p)<10)
 p.x+=50
 for(let i=0;i<30;i++)advanceTraffic([car],p,.05)
 assert.ok(car.speed>2)
})

test('Every curved lane connection stays on asphalt and clear of walls and islands',()=>{
 for(const lane of lanes)for(const link of lane.exits){
   const n=Math.ceil(link.length/.25)
   for(let i=0;i<n;i++){
     const {x,z,a}=lanePosition(link,i*link.length/n)
     const point=net.contact(x,z,a)
     assert.equal(point?.edge.road.surface,'asphalt')
     assert.ok(!point.edge.road.oneway||Math.cos(a-point.a)>=-.58)
     assert.ok(!islandBlocked(geo.village.circles,x,z)&&!habitat.blocked(x,z,.65))
   }
 }
})

test('Traffic clears shared splitters and short approaches over 20 simulated minutes',()=>{
 const fleet=seed(),away={x:9999,z:9999},idle=new Map()
 for(let i=0;i<24000;i++){
   advanceTraffic(fleet,away,.05)
   for(const car of fleet){
     const stopped=car.speed<.01?(idle.get(car)||0)+.05:0
     assert.ok(stopped<20,'Queue stopped moving')
     idle.set(car,stopped)
     for(const other of fleet)if(other.id<car.id)assert.ok(gap(car,other)>2.1)
   }
 }
})
