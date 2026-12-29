import test from 'node:test'
import assert from 'node:assert/strict'
import {beginWalk,stepWalk} from '../footTravel.js'
import {createControls} from '../controls.js'
import {createNetwork,gap} from '../wayfinding.js'
import {integrateStreetData,inbound,villageEntries,islandBlocked} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {itinerary,relocate} from '../expedition.js'
import {sampleGrid} from '../data.js'
import world from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}

function make(){
 const p={x:0,z:0,a:0,v:0,gear:1,rpm:1420,distance:143,roadDistance:140,
   frontSpin:143,rearSpin:145,fuel:54,throttle:.13,lean:.08,brake:true}
 return {p,geo:{playable:[-20,-20,20,20]},height:(x,z)=>-.1*z,
   habitat:{blocked:()=>false,sanctuary:()=>false},obstacle:()=>false,
   net:createNetwork({roads:[{width:6.8,surface:'asphalt',points:[[0,20],[0,-20]]}]})}
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)

test('Dismount leaves an independent stationary bike on grade and preserves mileage',()=>{
 const state=make(),{p}=state
 const parked=beginWalk(state)
 assert.ok(parked&&parked!==p)
 assert.ok(gap(parked,p)>.8&&gap(parked,p)<1.4)
 near(parked.pitch,Math.atan(.1))
 assert.equal(parked.lean,0)
 assert.equal(p.throttle,0)
 assert.equal(p.surface,'asphalt')
 const start=p.z
 // Automatic acceleration is a bike setting. Walking requires a manual input.
 stepWalk(state,{gas:1,manualGas:0},1)
 near(p.z,start)
 stepWalk(state,{gas:1,manualGas:1,boost:true,trick:true},3)
 assert.ok(p.walkDistance>4.5&&p.walkDistance<4.9)
 near(p.walkDistance,start-p.z)
 near(p.walkVelocity,1.62)
 stepWalk(state,{brake:1},2)
 near(p.walkVelocity,-1.08)
 stepWalk(state,{},.3)
 stepWalk(state,{turn:1},.5)
 near(p.walkSpeed,0);near(p.a,1.04)
 near(parked.a,0);near(parked.x,0);near(parked.z,0)
 for(const s of [p,parked]){
   assert.equal(s.distance,143);assert.equal(s.roadDistance,140)
   assert.equal(s.frontSpin,143);assert.equal(s.rearSpin,145)
   assert.equal(s.v,0);assert.equal(s.fuel,54);assert.equal(s.rpm,0)
 }
})

test('Analog walking and sprint respect obstacles without spending nitro or changing mileage',()=>{
 const state=make(),{p}=state
 beginWalk(state)
 const controls=createControls({autoGas:true})
 const half=controls.read({walkPad:true,walkForward:.5,walkTurn:.25})
 near(half.turn,.25)
 stepWalk(state,half,1)
 near(p.walkVelocity,.81)
 near(p.a,.52)
 p.a=0
 const sprint=controls.read({walkPad:true,walkForward:1,Sprint:true})
 assert.equal(sprint.boost,false)
 stepWalk(state,sprint,1)
 near(p.walkVelocity,3.84)
 state.obstacle=(x,z)=>z< -5&&z> -5.05
 assert.equal(stepWalk(state,controls.read({KeyW:true,ShiftLeft:true}),1),'blocked')
 assert.ok(p.z>=-5)
 stepWalk(state,controls.read({walkBack:1,Sprint:true}),1)
 near(p.walkVelocity,-1.08)
 stepWalk(state,controls.read({}),1)
 near(p.walkVelocity,0)
 near(p.fuel,54);near(p.distance,143)
 controls.dispose()
})

test('Try the opposite side when necessary, never dismount through a fence or in midair',()=>{
 const state=make()
 state.obstacle=x=>x>.42&&x<.59
 assert.ok(beginWalk(state))
 assert.ok(state.p.x<0)
 for(const flying of [false,true]){
   const blocked=make()
   blocked.p.airborne=flying
   blocked.obstacle=x=>!flying&&Math.abs(x)>.42&&Math.abs(x)<.59
   const before=structuredClone(blocked.p)
   assert.equal(beginWalk(blocked),null)
   assert.deepEqual(blocked.p,before)
 }
})

test('The motorcycle blocks a crossing at the wheels and saddle but can be walked around',()=>{
 for(const a of [0,.73,-2.1]){
   const state=make(),{p}=state
   p.a=a
   const bike=beginWalk(state)
   p.a=a+Math.PI/2
   assert.equal(stepWalk(state,{gas:1},2),'blocked')
   const across=()=>Math.cos(a)*(p.x-bike.x)-Math.sin(a)*(p.z-bike.z)
   assert.ok(across()>=.66)
   p.a=a
   stepWalk(state,{gas:1},2)
   p.a=a+Math.PI/2
   stepWalk(state,{gas:1},1.5)
   assert.ok(across()<-.75)
 }
})

test('Slide along angled facades, stop at map limits, sanctuary perimeters and obstacles',()=>{
 const state=make(),{p}=state
 beginWalk(state)
 state.habitat.blocked=(x,z,r)=>z+x< -1+r*Math.SQRT2
 const start=p.x
 for(let i=0;i<300;i++)stepWalk(state,{gas:1},.01)
 assert.ok(p.x>start+1&&!state.habitat.blocked(p.x,p.z,.31))
 for(const why of ['boundary','quiet','blocked']){
   const edge=make()
   beginWalk(edge)
   if(why==='boundary')edge.geo.playable[1]=-2
   if(why==='quiet')edge.habitat.sanctuary=(x,z,r)=>z< -2+r
   if(why==='blocked')edge.obstacle=(x,z)=>z< -2&&z> -2.1
   assert.equal(stepWalk(edge,{gas:1},3),why)
   assert.ok(edge.p.z>=-2)
 }
})

test('Dismount at every village entrance and itinerary stop without spawning in buildings',()=>{
 const geo=integrateStreetData(structuredClone(world),routing)
 const habitat=neighborhood(geo),net=createNetwork(geo)
 const height=(x,z)=>sampleGrid(geo.grid,x,z)
 const obstacle=(x,z)=>islandBlocked(geo.village.circles,x,z)
 const path=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r)||obstacle(x,z))
 const stops=[...villageEntries(geo,net,path),...path.stops,{stop:inbound(geo,net)}]
 for(const {stop} of stops){
   const p={distance:0}
   relocate(p,stop,height)
   const bike=beginWalk({geo,p,habitat,net,height,obstacle})
   assert.ok(bike&&gap(p,bike)<1.4)
   assert.ok(!habitat.blocked(p.x,p.z,.31)&&!habitat.sanctuary(p.x,p.z,.31)&&!obstacle(p.x,p.z))
 }
})
