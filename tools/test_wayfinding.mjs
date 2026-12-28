import test from 'node:test'
import assert from 'node:assert/strict'
import geo from '../assets/geodata/world.json' with {type:'json'}
import {sampleGrid,bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {createNetwork,gap,onLine,onMap,pin} from '../wayfinding.js'
import {itinerary,relocate,stepExplore} from '../expedition.js'
import {createControls} from '../controls.js'
import {viewport} from '../atlas.js'
import {neighborhood} from '../habitatIndex.js'
const net=createNetwork(geo),habitat=neighborhood(geo)
const height=(x,z)=>sampleGrid(geo.grid,x,z)
const path=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r))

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
test('A wet village ride can use nitrous and lift, then brake and recover',()=>{
 const state={geo,net,height,habitat,p:{distance:0},weather:'rain',simulation:true,obstacle:()=>false}
 const {p}=state
 relocate(p,path.start,height)
 for(let i=0;i<100;i++)stepExplore(state,{gas:1,trick:true,boost:true},spec,.01)
 assert.equal(p.surface,'wet')
 assert.ok(p.v>6&&p.boost&&p.fuel<100&&p.tilt>.1)
 for(let i=0;i<180&&p.v>0;i++)stepExplore(state,{brake:1},spec,.01)
 assert.equal(p.v,0)
 assert.ok(!p.boost&&p.tilt<.01)
 const north=geo.playable[1]
 relocate(p,{x:0,z:north+1,a:0},height)
 p.v=12
 assert.equal(stepExplore(state,{},spec,.01),'boundary')
 assert.ok(onMap(geo,p.x,p.z)&&p.v===0)
 relocate(p,path.gates[0],height)
 // Sample the same section, even when the rider reaches it sooner.
 for(let i=0;i<1150&&gap(p,path.gates[0])<=100;i++)stepExplore(state,{gas:1},spec,.01)
 assert.ok(gap(p,path.gates[0])>100)
 assert.ok(['dirt','gravel'].includes(p.surface))
})

// A level, obstacle-free test strip removes the real map's turns, hills
// and intersections without bypassing the village physics or controls.
function strip(kind){
 const road={surface:'asphalt',kind},clear=()=>false
 const state={geo:{playable:[-100,-6000,100,100]},p:{distance:0},simulation:true,
   net:{contact:()=>({edge:{road}})},height:()=>0,
   habitat:{blocked:clear,sanctuary:clear},obstacle:clear}
 relocate(state.p,{x:0,z:0},state.height)
 return state
}
test('Stock village speed follows each model on local and trunk roads. Both Shift keys boost it.',()=>{
 const controls=createControls({})
 for(const [id,kind,target] of [[0,'residential',181],[11,'trunk',307],[80,'residential',79],[105,'trunk',380]]){
   const bike=bikes[id],spec=bikeSpec(bike,id),state=strip(kind),{p}=state
   const roll=controls.read({KeyW:true})
   for(let i=0;i<4000;i++)stepExplore(state,roll,spec,.01)
   assert.ok(Math.abs(p.v*3.6-target)<.1,bike.name)
   const stock=p.v
   for(const key of ['ShiftLeft','ShiftRight']){
     const start=p.v,fuel=p.fuel
     const boost=controls.read({KeyW:true,[key]:true})
     for(let i=0;i<100;i++)stepExplore(state,boost,spec,.01)
     assert.ok(p.boost&&p.v>start&&p.fuel<fuel,bike.name)
   }
   const lift=controls.read({KeyW:true,ControlLeft:true})
   for(let i=0;i<50;i++)stepExplore(state,lift,spec,.01)
   assert.ok(!p.boost&&p.tilt>.4&&p.v>stock)
   const ride=controls.read({KeyW:true})
   for(let i=0;i<800;i++)stepExplore(state,ride,spec,.01)
   assert.ok(Math.abs(p.v-stock)<.05&&p.fuel===100&&p.tilt<.01)
 }
 controls.dispose()
})

test('Space drifts on a village road and right Ctrl lifts after recovery',()=>{
 const state=strip('residential'),controls=createControls({}),spec=bikeSpec(bikes[0],0)
 state.p.v=19
 for(let i=0;i<45;i++)stepExplore(state,controls.read({Space:true,KeyD:true}),spec,.01)
 assert.ok(state.p.slide<-.25&&state.p.slip>.8&&state.p.tilt===0)
 for(let i=0;i<70;i++)stepExplore(state,controls.read({KeyW:true,ControlRight:true}),spec,.01)
 assert.ok(Math.abs(state.p.slide)<.025&&state.p.tilt>.5)
 controls.dispose()
})

test('A fast boosted rider cannot skip a thin obstacle between physics steps',()=>{
 const state=strip('trunk'),{p}=state
 state.obstacle=(_,z)=>z<-.25&&z>-.7
 p.v=110
 assert.equal(stepExplore(state,{gas:1,boost:true,trick:true},bikeSpec(bikes[105],105),.01),'blocked')
 assert.equal(p.z,0)
 assert.equal(p.v,0)
 assert.equal(p.distance,0)
 assert.ok(!p.boost&&!p.tilt)
})
