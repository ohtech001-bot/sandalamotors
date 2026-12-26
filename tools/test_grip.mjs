import assert from 'node:assert/strict'
import {test} from 'node:test'
import {resetMotion,stepRide} from '../dynamics.js'
import {bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {circuit} from '../circuits.js'
import {startRun,stepRun} from '../competition.js'

const r3=bikeSpec(bikes[0],0)
const road={simulation:true,allowReverse:false,surface:'asphalt'}
const ride=(v=25)=>{
  const p={x:0,z:0,a:0,v}
  resetMotion(p)
  return p
}
function tick(p,n,input,spec=r3,opts=road){
  for(let k=0;k<n;k++)stepRide(p,input,spec,.01,opts)
  return p
}

test('Direct steering at walking speed, opposite fork impulse and roll inertia at 90 km/h',()=>{
  const left={turn:.82,gas:1}
  const slow=tick(ride(3),1,left)
  assert.ok(slow.forkYaw>0&&slow.yawRate>0)
  const p=tick(ride(),1,left)
  assert.ok(p.forkYaw<0&&p.yawRate<0&&p.rollRate>0)
  tick(p,42,left)
  assert.ok(p.lean>.5&&p.forkYaw>0&&p.yawRate>0)
  tick(p,4,{turn:-.82})
  assert.ok(p.lean>0&&p.yawRate>0)
  tick(p,55,{turn:-.82})
  assert.ok(p.lean<0&&p.yawRate<0)
  resetMotion(p)
  assert.equal(p.frontLoad,.5)
  for(const k of ['rollRate','yawRate','forkYaw','lean','slide'])assert.equal(p[k],0)
})

test('Mass and wheelbase affect the turn-in. Suspension tuning speeds up settling',()=>{
  const turn={turn:.82,gas:.7}
  const light=tick(ride(),15,turn,{...r3,mass:150})
  const heavy=tick(ride(),15,turn,{...r3,mass:260})
  assert.ok(light.lean>heavy.lean&&light.yawRate>heavy.yawRate)
  const short=tick(ride(3),24,turn,{...r3,wheelbase:1.32})
  const long=tick(ride(3),24,turn,{...r3,wheelbase:1.65})
  assert.ok(short.a>long.a)
  const settle=spec=>tick(tick(ride(),55,turn,spec),21,{},spec)
  const tuned=bikeSpec(bikes[0],0,{suspension:{0:5}})
  assert.ok(settle(tuned).lean<settle(r3).lean)
})

test('Load transfers between axles and both springs support the banked chassis',()=>{
  const p=tick(ride(),50,{gas:1})
  assert.ok(p.frontLoad<.4&&p.frontTravel<0)
  tick(p,20,{brake:1})
  assert.ok(p.frontLoad>.8&&p.frontTravel>.02)
  const straight=tick(ride(),100,{gas:.4})
  const bend=tick(ride(),100,{gas:.4,turn:.65})
  assert.ok(bend.frontTravel>straight.frontTravel&&bend.rearTravel>straight.rearTravel)
  assert.ok(Math.abs(Math.tan(bend.lean)-bend.v*bend.yawRate/9.81)<.04)
})

test('Combined braking and turning develop more deflection on loose surfaces, then relax',()=>{
  const surfaces=['asphalt','wet','sand','ice']
  const states=surfaces.map(surface=>tick(ride(),40,{turn:.82,brake:.5},r3,{...road,surface}))
  for(let i=1;i<states.length;i++){
    assert.ok(states[i].slide>states[i-1].slide)
    assert.ok(states[i].yawRate<states[i-1].yawRate)
  }
  const p=states.at(-1),peak=p.slide
  tick(p,1,{},r3,{...road,surface:'ice'})
  assert.ok(p.slide>peak*.8)
  tick(p,100,{},r3,{...road,surface:'ice'})
  assert.ok(Math.abs(p.slide)<.001)
})

test('Airborne steering cannot bend a trajectory launched from a sliding turn',()=>{
  const p=tick(ride(),40,{turn:1,brake:.5},r3,{...road,surface:'sand'})
  const before={...p}
  tick(p,40,{turn:-1,gas:1},r3,{...road,airborne:true})
  assert.equal(p.a,before.a)
  assert.equal(p.slide,before.slide)
  assert.equal(p.v,before.v)
  const heading=p.a-p.slide
  assert.ok(Math.abs(p.x-before.x+Math.sin(heading)*p.v*.4)<1e-8)
  assert.ok(Math.abs(p.z-before.z+Math.cos(heading)*p.v*.4)<1e-8)
  assert.equal(p.frontLoad,0)
})

test('A hard stop into a slower rider registers one contact and resets axle load at rest',()=>{
  const track=circuit(0)
  const run=startRun(track,{mode:'quick',id:0,laps:1,simulation:true,assist:false,difficulty:0,weather:'clear'},{})
  const [p,rival]=run.racers
  run.wait=0
  p.v=25
  Object.assign(rival,track.at(6,1.9),{offset:1.9,s:6,v:0})
  for(let k=0;k<25&&!run.collisions;k++)stepRun(run,{turn:0,gas:0,brake:1})
  assert.equal(run.collisions,1)
  assert.ok(p.frontLoad>.8&&p.frontTravel>0&&p.v<=rival.v)
  for(let k=0;k<65;k++)stepRun(run,{turn:0,gas:0,brake:1})
  assert.equal(run.collisions,1)
  assert.ok(Math.abs(p.frontLoad-.5)<.001&&p.v===0)
})

test('Assisted Dune career lap stays aligned across the second jump on sport and dirt bikes',()=>{
  const track=circuit(2)
  for(const id of [0,139,140]){
    const run=startRun(track,{id,mode:'career',cup:0,laps:1,assist:true,simulation:true,difficulty:0,weather:'clear'},{})
    const landings=[]
    while(!run.done&&run.time<80){
      stepRun(run,{gas:1,brake:0,turn:0})
      if(run.events.includes('land'))landings.push({...run.player})
      run.events.length=0
    }
    assert.ok(run.player.finish)
    assert.equal(landings.length,3)
    const p=landings[1]
    assert.ok(p.s>240&&p.s<290&&Math.abs(p.offset)<3&&p.landingSpeed<10)
  }
})

test('Wet slalom remains consistent from 50 to 200 Hz physics steps',()=>{
  function slalom(hz){
    const p=ride()
    for(let i=0;i<2*hz;i++){
      const t=i/hz
      const input={turn:t<.6?.65:t<1.2?-.8:0,gas:t<.8?.7:0,brake:t>=.8&&t<1.4?.5:0}
      stepRide(p,input,r3,1/hz,{...road,surface:'wet'})
    }
    return p
  }
  const coarse=slalom(50),fine=slalom(200)
  assert.ok(Math.hypot(coarse.x-fine.x,coarse.z-fine.z)<.15)
  assert.ok(Math.abs(coarse.a-fine.a)<.002)
  assert.ok(Math.abs(coarse.v-fine.v)<.1)
})
