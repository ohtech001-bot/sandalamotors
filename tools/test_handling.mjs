import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {stepRide,resetMotion,followGround,maxYaw} from '../dynamics.js'
import {startRun,stepRun,replayAt} from '../competition.js'
import {circuit} from '../circuits.js'
import {createRaceCamera} from '../raceCamera.js'

const spec=bikeSpec(bikes[0],0,{})
const sim={surface:'asphalt',simulation:true,allowReverse:false}
const fresh=v=>{const p={x:0,z:0,a:0,v};resetMotion(p);return p}
function advance(p,input,n=1,opts=sim){
  for(let i=0;i<n;i++)stepRide(p,input,spec,.01,opts)
  return p
}

test('Gradual throttle and brake transfer the load between axles',()=>{
  const p=fresh(14)
  advance(p,{gas:1})
  assert.ok(p.throttle>0&&p.throttle<.1)
  const first=p.acceleration
  advance(p,{gas:1},45)
  assert.ok(p.acceleration>first&&p.rearTravel>0&&p.frontTravel<0)
  advance(p,{gas:1,brake:1})
  assert.ok(p.brakeForce>0&&p.brakeForce<.2&&!p.gas)
  const onset=p.acceleration
  advance(p,{brake:1},24)
  assert.ok(p.acceleration<onset&&p.frontTravel>0&&p.rearTravel<0)
  resetMotion(p)
  assert.equal(p.frontTravel+p.throttle+p.brakeForce+p.impact,0)
})

test('Flat R3 braking from 90 km/h and cornering vary with contact grip',()=>{
  const stops=[]
  let previous=Infinity
  for(const surface of ['asphalt','wet','dirt','sand','ice']){
    const opts={...sim,surface}
    const p=advance(fresh(25),{brake:1},650,opts)
    assert.equal(p.v,0)
    const yaw=maxYaw(25,spec,opts)
    assert.ok(yaw<previous)
    previous=yaw
    stops.push(p.distance)
  }
  assert.ok(stops.every((s,i)=>!i||s>stops[i-1]+1))
  assert.ok(stops[0]>24&&stops[0]<27&&stops[3]>35&&stops[3]<39)
  const corner=advance(fresh(25),{turn:1,brake:1},33)
  const straight=advance(fresh(25),{brake:1},33)
  assert.ok(corner.v>straight.v&&corner.lean>corner.riderLean&&corner.riderLean>0)
})

test('Wheel travel follows direction and the lifted front tyre coasts',()=>{
  const p=advance(fresh(17),{},50)
  assert.equal(p.frontSpin,p.distance)
  assert.equal(p.rearSpin,p.distance)
  advance(p,{trick:true,gas:1},65)
  assert.ok(p.tilt>.35&&p.frontRateMps<p.rearRateMps)
  const reverse=advance(fresh(-3),{},15)
  assert.ok(reverse.frontSpin<0&&reverse.rearSpin<0)
})

test('Ballistic flight, independent wheel speeds and impact relative to the slope',()=>{
  function flight(grade){
    const p=fresh(18)
    Object.assign(p,{airborne:true,airHeight:1,vertical:2,frontRateMps:18,rearRateMps:18})
    let y=0,duration=0
    for(let i=0;i<120&&!duration;i++){
      advance(p,{turn:1,gas:1,boost:true},1,{...sim,airborne:true})
      const next=y+grade*p.v*.01
      duration=followGround(p,y,next,grade,.01)
      y=next
      if(i===19){
        assert.ok(Math.abs(p.airHeight-(1+.4-9.81*.02-y))<1e-8)
        assert.ok(p.frontRateMps<p.rearRateMps&&p.frontTravel<0&&p.rearTravel<0)
      }
    }
    assert.equal(p.v,18)
    assert.equal(p.a,0)
    assert.ok(duration>.3&&p.impact>0&&!p.airborne&&p.airHeight===0)
    advance(p,{},5)
    assert.ok(p.frontTravel>0&&p.rearTravel>0)
    return duration
  }
  assert.ok(flight(-.08)>flight(0))
})

test('All three Dune jumps land cleanly and the rolling replay retains both suspensions',()=>{
  const run=startRun(circuit(2),{mode:'time',id:0,difficulty:0,simulation:true,assist:true,laps:1},{})
  const p=run.player
  let landings=0
  while(!run.done&&run.time<75){
    stepRun(run,{turn:0,gas:1,brake:0})
    if(run.events.includes('land')){
      landings++
      const jump=replayAt(run,run.time-.35)
      assert.ok(jump.airHeight>.1&&jump.frontTravel<0&&jump.rearTravel<0)
    }
    run.events.length=0
  }
  assert.ok(run.done&&run.air>2.5&&run.collisions===0)
  assert.equal(landings,3)
  assert.equal(run.clip.length,450)
  assert.equal(replayAt(run,0),null)
  const last=replayAt(run,run.time)
  assert.ok(Math.abs(last.frontSpin-p.frontSpin)<1.3)
  assert.ok(replayAt(run,run.time-8).rearSpin<last.rearSpin)
  assert.ok(run.history.every(frame=>frame.length===7))
})

test('Wind builds with speed, stops on pause and honours both motion switches',()=>{
  function sample(v,shake,reduceMotion=false){
    const cam=createRaceCamera()
    const p={x:0,z:0,a:0,v,distance:32,airborne:true}
    return cam.update(p,{camera:0,shake,reduceMotion},1/60).position.x
  }
  assert.equal(sample(14,1),0)
  assert.ok(Math.abs(sample(50,1))>Math.abs(sample(25,1)))
  assert.equal(sample(50,1),sample(50,1))
  assert.equal(sample(50,0),0)
  assert.equal(sample(50,1,true),0)
})
