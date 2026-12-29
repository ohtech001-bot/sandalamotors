import test from 'node:test'
import assert from 'node:assert/strict'
import {stepExplore,relocate} from '../expedition.js'
import {bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {holdBike} from '../damage.js'

function strike({a=-Math.PI/2,speed=20,mass=205,stop=x=>x>=0,quiet=()=>false}={}){
 const spec={...bikeSpec(bikes[0],0,{}),mass}
 const p={distance:14}
 let impacts=0
 const state={
   geo:{playable:[-50,-50,50,50]},height:()=>0,
   net:{contact:()=>({edge:{road:{surface:'asphalt'}}})},
   p,simulation:true,habitat:{sanctuary:quiet,blocked:stop},
   obstacle:()=>false,impact(){impacts++}
 }
 relocate(p,{x:-.02,z:0,a},state.height)
 p.v=speed
 const step=(dt=.01)=>stepExplore(state,{},spec,dt)
 const reason=step()
 assert.equal(p.x,-.02)
 assert.equal(p.z,0)
 assert.equal(p.v,0)
 assert.equal(p.distance,14)
 const settle=(dt=.01)=>{
   for(let i=0;i<Math.round(.5/dt);i++)step(dt)
   assert.equal(p.v,0)
   assert.equal(p.distance,14)
   assert.equal(p.roadDistance,0)
 }
 return {p,reason,step,settle,incidents:()=>impacts}
}

test('Normal recoil is bounded, speed dependent and uses the suspension without propelling the drivetrain',()=>{
 const direct=strike(),slow=strike({speed:6}),heavy=strike({mass:315})
 assert.equal(direct.reason,'blocked')
 assert.ok(heavy.p.frontTravel>direct.p.frontTravel)
 assert.ok(direct.p.frontTravel>slow.p.frontTravel&&direct.p.frontTravel>direct.p.rearTravel)
 direct.settle();slow.settle();heavy.settle()
 assert.equal(direct.incidents(),1)
 assert.ok(direct.p.x<slow.p.x&&direct.p.x<heavy.p.x)
 assert.ok(direct.p.x>=-.23&&Math.abs(direct.p.frontTravel)<.001)
 assert.ok(Math.abs(direct.p.z)<1e-6)
})

test('Opposite glancing contacts deflect the fork in opposite directions and leave less spring energy',()=>{
 const a=-Math.PI/6,b=-Math.PI-a
 const left=strike({a}),right=strike({a:b})
 assert.ok(left.p.frontTravel<strike().p.frontTravel)
 assert.ok(left.p.lean>0&&right.p.lean<0)
 left.settle();right.settle(.025)
 assert.ok(left.p.a>a&&right.p.a<b)
 assert.ok(Math.abs(left.p.x-right.p.x)<1e-6)
})

test('Recovery sweep stops short of a second obstacle and causes no recursive impact',()=>{
 const trapped=strike({stop:x=>x>=0||x<-.065})
 trapped.settle(.05)
 assert.ok(trapped.p.x>=-.065)
 assert.equal(trapped.incidents(),1)
 const quiet=strike({quiet:x=>x>=0})
 quiet.settle()
 assert.equal(quiet.reason,'quiet')
 assert.equal(quiet.incidents(),0)
 assert.equal(quiet.p.x,-.02)
})

test('Repair lock and relocation discard pending recoil',()=>{
 const bike=strike()
 holdBike(bike.p)
 bike.settle()
 assert.equal(bike.p.x,-.02)
 const reset=strike()
 relocate(reset.p,{x:-4,z:3,a:0},()=>0)
 reset.settle()
 assert.equal(reset.p.x,-4)
 assert.equal(reset.p.z,3)
})
