import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import geo from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData,villageEntries,inbound} from '../villageRoads.js'
import {streetStopsFor} from '../sandalaStreets.js'
import {neighborhood} from '../habitatIndex.js'
import {planHomePlots} from '../homePlots.js'
import {createNetwork,gap,inside} from '../wayfinding.js'
import {itinerary} from '../expedition.js'
import {shopPlans} from '../shopSites.js'
import {neighborhoodStops} from '../streetStops.js'
import {speedHumps,humpLift,createHumps} from '../trafficCalming.js'

const g=integrateStreetData(structuredClone(geo),meta)
const h=neighborhood(g),net=createNetwork(g)
const height=(x,z)=>x*.035-z*.09
const route=itinerary(g,net,height,(x,z,r)=>h.blocked(x,z,r)||h.sanctuary(x,z,r))
const stops=[...shopPlans(g,h,net),...neighborhoodStops(g,h,net,route),...streetStopsFor(g,net),
 ...villageEntries(g,net,route),...route.stops,...route.gates,inbound(g,net)]
const beds=planHomePlots(g,h)
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)

test('Speed humps stay inside straight paved sections away from arrivals, crossings and junctions',()=>{
 assert.equal(speedHumps.length,4)
 for(const p of speedHumps){
   const q=net.project(p.x,p.z)
   near(q.distance,0)
   assert.equal(q.edge.road.surface,'asphalt')
   assert.equal(q.edge.road.id,p.way)
   near(q.edge.r,p.r)
   assert.ok(inside(g.village.ring,p.x,p.z))
   // Even the closest crossing 8.4 m before a segment end stays clear.
   assert.ok(Math.min(q.u,1-q.u)*q.edge.length>30)
   assert.ok(net.nodes.every(n=>n.links.length<3||gap(n,p)>29))
   assert.ok(stops.every(s=>gap(s,p)>29&&gap(s.stop||s,p)>29))
   for(const k of [-1,1]){
     const a=-k*(k===1?16:13),u=k*(p.r+.92)
     const x=p.x+p.dx*a-p.dz*u,z=p.z+p.dz*a+p.dx*u
     assert.ok(!net.contact(x,z)&&!beds.blocked(x,z,.65)&&!h.blocked(x,z,.8)&&!h.sanctuary(x,z,1))
   }
 }
})

test('Both lanes have a continuous rounded profile with no rise outside the edge',()=>{
 for(const {x,z,r,dx,dz} of speedHumps){
   const lift=(t,u)=>humpLift(x+t*dx-u*dz,z+t*dz+u*dx)
   near(lift(0,0),.08)
   for(const k of [-1,1]){
     near(lift(0,r*k),0)
     near(lift(0,r*.5*k),.08)
     near(lift(1.8*k,0),0)
     near(lift(1.799*k,0),0,1e-7)
     for(let j=0;j<18;j++)assert.ok(lift(k*j*.1,0)>lift(k*(j+1)*.1,0))
   }
 }
})

test('Visible profiles follow both the sloping terrain and the tyre height on both approaches',()=>{
 const scene=new T.Scene(),humps=createHumps(scene,g,height)
 assert.equal(scene.children.length,speedHumps.length)
 for(const [j,mesh] of scene.children.entries()){
   const p=speedHumps[j],v=mesh.geometry.attributes.position
   humps.update(p.x,p.z);assert.ok(mesh.visible)
   assert.ok(!humps.blocked(p.x,p.z,p.r))
   let tops=0
   for(let i=0;i<v.count;i++){
     const x=v.getX(i),z=v.getZ(i),y=v.getY(i)
     if(Math.hypot(x-p.x,z-p.z)>4)continue
     const offset=y-height(x,z)-humpLift(x,z)
     assert.ok(offset>.0169&&offset<.0241)
     if(humpLift(x,z)>.079)tops++
   }
   assert.ok(tops>0)
 }
 humps.update(950,900)
 assert.ok(scene.children.every(m=>!m.visible))
 humps.dispose();assert.equal(scene.children.length,0)
})
