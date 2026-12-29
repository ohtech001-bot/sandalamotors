import test from 'node:test'
import assert from 'node:assert/strict'
import geo from '../assets/geodata/world.json' with {type:'json'}
import entries from '../assets/geodata/entries.json' with {type:'json'}
import {sampleGrid,bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {createNetwork,gap,onLine,onMap,pin,inside} from '../wayfinding.js'
import {itinerary,relocate,stepExplore,shopOrder} from '../expedition.js'
import {planShops} from '../market.js'
import {islands} from '../streetFurniture.js'
import {viewport} from '../atlas.js'
import {neighborhood} from '../habitatIndex.js'
const net=createNetwork(geo),habitat=neighborhood(geo)
const height=(x,z)=>sampleGrid(geo.grid,x,z)
const path=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r))

test('Boundary layer stays on its source roads, facing inward and accessible in both directions',()=>{
 const result=itinerary({...geo,entries},net,height,(x,z)=>!path.safe(x,z))
 assert.equal(result.entries.length,9)
 assert.equal(result.entries.filter(e=>e.paved).length,2)
 assert.equal(new Set(result.entries.map(e=>e.ar)).size,9)
 for(const {id,road,x,z,stop} of result.entries){
   assert.equal(stop.edge.road.id,road)
   assert.ok(gap(stop,{x,z})<.01&&result.safe(x,z),id)
   assert.ok(inside(entries.ring,x-Math.sin(stop.a)*.5,z-Math.cos(stop.a)*.5),id)
   assert.ok(!inside(entries.ring,x+Math.sin(stop.a)*.5,z+Math.cos(stop.a)*.5),id)
   for(const [a,b] of [[stop,path.start],[path.start,stop]]){
     const route=net.route(a.x,a.z,b)
     assert.ok(route,id)
     for(let k=0;k<route.meters;k+=2){
       const q=onLine(route.points,k)
       assert.ok(net.contact(q.x,q.z)&&!habitat.blocked(q.x,q.z,.65),id)
     }
   }
 }
})
test('Turn cues use intersections and distance along roads, ignoring bends and lateral offset',()=>{
 const road=points=>({points,width:7,surface:'asphalt'})
 const spine=road([[0,20],[0,10],[10,10]])
 const fork=createNetwork({roads:[spine,road([[10,0],[10,10],[10,20]])]})
 assert.deepEqual(fork.route(1,18,{x:10,z:1}).turn,{type:'left',meters:18})
 assert.deepEqual(fork.route(1,18,{x:10,z:19}).turn,{type:'right',meters:18})
 assert.equal(fork.route(0,18,{x:8,z:10}).turn,null)
 assert.equal(fork.route(10,1,{x:10,z:19}).turn,null)
})

test('Roundabouts and their divided approaches respect the surveyed direction',()=>{
 const circles=geo.roads.filter(r=>r.roundabout)
 assert.equal(circles.length,6)
 assert.equal(islands(geo.roads).length,4)
 for(const road of circles){
   assert.ok(road.oneway)
   const e=net.segments.find(e=>e.road===road&&e.length>1)
   const at=u=>net.project(e.a.x+u*e.dx,e.a.z+u*e.dz,[e])
   const head=at(.89),tail=at(.11)
   const reverse=net.route(head.x,head.z,tail)
   assert.ok(reverse&&reverse.meters>e.length,road.id)
   assert.ok(Math.abs(net.route(tail.x,tail.z,head).meters-e.length*.78)<1e-6)
 }
})

test('Each storefront has a reachable drop-off and at least one local order',()=>{
 const fronts=planShops(habitat)
 const {shops}=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r),fronts)
 assert.equal(shops.length,26)
 assert.equal(new Set(shops.map(s=>s.trade)).size,8)
 for(const shop of shops){
   assert.ok(path.safe(shop.stop.x,shop.stop.z))
   const order=shopOrder(shop,shops,net,0)
   assert.ok(order&&order.coins>0&&order.meters>=80)
   assert.notEqual(shop.trade,order.dest.trade)
   const leg=net.route(shop.stop.x,shop.stop.z,order.dest.stop)
   assert.equal(order.meters,Math.round(leg.meters))
   for(let m=0;m<leg.meters;m+=2){
     const {x,z}=onLine(leg.points,m)
     assert.ok(net.contact(x,z)&&!habitat.blocked(x,z,.65),shop.id)
   }
 }
})

test('Map, north heading, local origin and unprojection agree on every street vertex',()=>{
 assert.deepEqual(pin(geo.origin,0,0),{lat:32.52312,lon:35.32377})
 const {screen,point}=viewport(794,515,path.start,.886)
 for(const road of geo.roads)for(const [x,z] of road.points){
   const [u,v]=screen(x,z),[a,b]=point(u,v)
   assert.ok(Math.hypot(a-x,b-z)<1e-8)
   if(road.surface!=='path')assert.ok(net.contact(x,z))
 }
 assert.ok(screen(0,-12)[1]<screen(0,0)[1])
 assert.ok(screen(13,0)[0]>screen(0,0)[0])
})
test('Every game stop has a reachable and safe roadside approach. Paths stay on the imported network.',()=>{
 assert.equal(path.stops.length,7+geo.landmarks.length)
 for(const s of path.stops){
   assert.ok(path.safe(s.stop.x,s.stop.z),s.id)
   const route=net.route(path.start.x,path.start.z,s.stop)
   assert.ok(route,s.id)
   assert.ok(route.meters+.001>=gap(path.start,s.stop))
   for(let t=1;t<route.meters;t+=3){
     const {x,z}=onLine(route.points,t)
     assert.ok(net.contact(x,z),s.id+' route gap')
     assert.ok(!habitat.blocked(x,z,.63),s.id+' collision')
   }
 }
 assert.ok(net.component>1)
 const lone=net.segments.find(s=>s.a.island!==net.largest)
 assert.equal(net.route(lone.a.x,lone.a.z,path.start),null)
})
test('Field challenge uses ordered gates on a single mapped track. No public landmark is a gate.',()=>{
 assert.equal(path.gates.length,5)
 for(const s of path.gates){
   assert.ok(path.safe(s.x,s.z))
   assert.equal(s.edge.road.id,path.gates[0].edge.road.id)
   assert.match(s.edge.road.surface,/^(dirt|gravel)$/)
   assert.ok(geo.landmarks.every(l=>gap(l,s)>35))
 }
})
const spec=bikeSpec(bikes[0],0,{levels:{},tires:{},suspension:{},brakes:{}})
test('A wet simulated ride can brake and recover. Competitive inputs stay off.',()=>{
 const state={geo,net,height,habitat,p:{distance:0},weather:'rain',simulation:true,obstacle:()=>false}
 const {p}=state
 relocate(p,path.start,height)
 for(let i=0;i<100;i++)stepExplore(state,{gas:1,trick:true,boost:true},spec,.01)
 assert.equal(p.surface,'wet')
 assert.ok(p.v>3&&!p.boost&&p.tilt===0)
 for(let i=0;i<180&&p.v>0;i++)stepExplore(state,{brake:1},spec,.01)
 assert.equal(p.v,0)
 const north=geo.playable[1]
 relocate(p,{x:0,z:north+1,a:0},height)
 p.v=12
 assert.equal(stepExplore(state,{},spec,.01),'boundary')
 assert.ok(onMap(geo,p.x,p.z)&&p.v===0)
 relocate(p,path.gates[0],height)
 for(let i=0;i<1150;i++)stepExplore(state,{gas:1},spec,.01)
 assert.ok(gap(p,path.gates[0])>100)
 assert.ok(['dirt','gravel'].includes(p.surface))
})
