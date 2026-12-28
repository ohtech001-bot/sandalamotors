import assert from 'node:assert/strict'
import {stepRide,maxYaw,resetMotion} from '../dynamics.js'
import {createControls,guardRideKey} from '../controls.js'
import {createRaceCamera} from '../raceCamera.js'
import {circuits,circuit} from '../circuits.js'

const bike={top:72,accel:11.1,brake:14,grip:1,handling:1,mass:205,suspension:1}
const rider=(v=0)=>({x:0,z:0,a:0,v})
function ride(p,input,duration,opts={},spec=bike,hz=120){
  for(let i=0;i<Math.round(duration*hz);i++)stepRide(p,input,spec,1/hz,opts)
  for(const [key,v] of Object.entries(p))if(typeof v==='number')assert.ok(Number.isFinite(v),key)
  return p
}
const gas={gas:1}
const normal=ride(rider(),gas,5)
assert.deepEqual(normal,ride(rider(),gas,5))
assert.ok(Math.abs(normal.distance-ride(rider(),gas,5,{},bike,60).distance)<.4)
assert.equal(normal.distance,-normal.z)
assert.ok(normal.v>40&&normal.gear>=3&&normal.rpm>5000)
const fast=ride(rider(),gas,35)
assert.ok(fast.v<=bike.top&&fast.v>bike.top-.1&&fast.gear===6)
assert.equal(ride(rider(),gas,10,{},{...bike,electric:true}).gear,1)
assert.ok(ride(rider(),gas,5,{grade:.12}).v<normal.v)
assert.ok(ride(rider(),gas,5,{},{...bike,mass:280}).v<normal.v)
assert.ok(ride(rider(),gas,5,{surface:'dirt'}).v<normal.v)
const nitro=ride(rider(),{...gas,boost:true},5)
assert.ok(nitro.v>normal.v&&nitro.fuel<10&&nitro.fuel>=0)
assert.equal(ride(nitro,{...gas,boost:true},3).fuel,0)
assert.equal(nitro.boost,false)
assert.equal(ride(nitro,gas,13).fuel,100)
assert.equal(ride(rider(),{boost:true},.5).fuel,100)
assert.equal(ride(rider(12),{boost:true,brake:1},.5).fuel,100)
assert.ok(ride(rider(bike.top),{...gas,boost:true},2).v>bike.top+5)
const stoppage=surface=>ride(rider(25),{brake:1},5,{surface,simulation:true,allowReverse:false})
const dry=stoppage('asphalt'),wet=stoppage('wet'),ice=stoppage('ice')
assert.ok(dry.distance<wet.distance&&wet.distance<ice.distance)
assert.equal(dry.v,0)
const reverse=ride(rider(),{brake:1},.3)
assert.equal(reverse.v,0)
ride(reverse,{brake:1},3)
assert.equal(reverse.gear,-1)
assert.equal(reverse.v,-6.5)
assert.equal(ride(rider(),{brake:1,reverse:false},3).v,0)
assert.ok(ride(reverse,gas,1).v>0)

// At 22 m/s, a 35 m dry bend must be reachable by AI and player alike.
for(const simulation of [false,true]){
  const opts={simulation}
  const turn=22/35/maxYaw(22,bike,opts)
  assert.ok(turn>0&&turn<1)
  const p=ride({...rider(22),steer:turn},{turn,gas:.2},1/120,opts)
  assert.ok(Math.abs(35-p.distance/p.a)<.05)
  const left=ride(rider(12),{...gas,turn:1},1,opts)
  const right=ride(rider(12),{...gas,turn:-1},1,opts)
  assert.ok(left.a>0&&left.x<0&&left.lean>0&&left.x===-right.x)
  assert.ok(Math.abs(ride(left,gas,1,opts).lean)<.02)
}
const skid=ride(rider(28),{brake:1,turn:1},.5,{simulation:true,surface:'ice'})
assert.ok(skid.slip>.3&&skid.frontTravel>0&&skid.rearTravel<0)
const wheelie=ride(rider(10),{...gas,trick:true},1)
assert.ok(wheelie.tilt>.5&&wheelie.rearTravel>0)
for(const simulation of [false,true]){
  const opts={simulation}
  const input={gas:1,turn:1,drift:true}
  const left=ride(rider(24),input,.55,opts)
  const right=ride(rider(24),{...input,turn:-1},.55,opts)
  const usual=ride(rider(24),{...input,drift:false},.55,opts)
  const wetDrift=ride(rider(24),input,.55,{...opts,surface:'wet'})
  assert.ok(left.v<usual.v&&left.slip>.8&&left.slide>.3)
  assert.ok(left.rearSpin<left.frontSpin*.65&&left.forkYaw<0)
  assert.ok(left.x<0&&left.a>0&&right.x===-left.x&&right.slide===-left.slide)
  assert.ok(wetDrift.slide>left.slide&&left.tilt===0)
  const straight=ride(rider(24),{drift:true,boost:true,trick:true},.5,opts)
  assert.ok(straight.v<22&&!straight.boost&&!straight.stuntTime&&straight.x===0)
  assert.equal(ride(rider(4),{drift:true},.2,opts).rearLock,0)
  assert.equal(ride(rider(-6),{drift:true},.2,opts).rearLock,0)
  assert.equal(ride(rider(18),input,.35,{...opts,airborne:true}).slide,0)
  ride(left,gas,1,opts)
  assert.ok(Math.abs(left.slide)<.01&&left.rearLock===0)
  resetMotion(right)
  assert.ok(!right.rearLock&&!right.driftAngle&&!right.slide)
}
const jump=ride(rider(20),{brake:1,turn:1},.5,{airborne:true})
assert.equal(jump.v,20)
assert.equal(jump.a,0)
assert.ok(jump.frontTravel<0&&jump.rearTravel<0)
jump.landingSpeed=7
ride(jump,{},.075)
assert.ok(jump.frontTravel>0&&jump.rearTravel>0)

const rig=createRaceCamera()
for(const [id,info] of circuits.entries()){
  const track=circuit(id)
  for(let camera=0;camera<5;camera++){
    rig.resize(camera%2?390:1280,camera%2?844:720)
    rig.reset()
    for(let s=0;s<track.length;s+=6){
      const loc=track.at(s,(info.halfWidth-.8)*Math.sin(s/30))
      const p={...loc,s,distance:s,lean:.27,v:22,steer:.25,boost:s<12}
      const view=rig.update(p,{camera,shake:.8,fov:63},1/60,track)
      const pos=view.position
      const q=track.project(pos.x,pos.z,s)
      assert.ok(Math.abs(q.offset)<track.halfWidth)
      assert.ok(pos.y>track.at(q.s,q.offset).y+.5)
      assert.ok(Number.isFinite(view.quaternion.w)&&view.fov>40&&view.fov<100)
    }
  }
}
const village={height:()=>.5,occupied:(x,z)=>z>2}
const calm={camera:0,reduceMotion:true,fov:64}
const obstruction=rig.update(rider(22),calm,.016,village)
assert.ok(obstruction.position.z<2)
assert.equal(obstruction.fov,64)

const save={sensitivity:1}
const win=globalThis.window=new EventTarget()
win.screen={orientation:{angle:0}}
let auth='denied'
win.DeviceOrientationEvent={requestPermission:async()=>auth}
const inputs=createControls(save)
assert.equal(inputs.read({KeyA:true}).turn,1)
assert.equal(inputs.read({ArrowRight:true}).turn,-1)
assert.equal(inputs.read({KeyW:true}).gas,1)
assert.equal(inputs.read({Space:true}).drift,true)
assert.equal(inputs.read({Space:true}).trick,false)
assert.equal(inputs.read({ControlLeft:true}).trick,true)
assert.equal(inputs.read({ControlRight:true}).trick,true)
assert.equal(inputs.read({ControlLeft:true}).drift,false)
for(const [code,ctrlKey,expected] of [['Space',false,true],['KeyA',true,true],['KeyA',false,false],['KeyP',true,false]]){
  let prevented=false
  guardRideKey({code,ctrlKey,preventDefault(){prevented=true}})
  assert.equal(prevented,expected)
}
assert.equal(inputs.read({ShiftLeft:true}).boost,true)
assert.equal(inputs.read({ShiftRight:true}).boost,true)
save.autoGas=true
assert.equal(inputs.read().gas,1)
assert.equal(inputs.read({KeyS:true}).gas,0)
save.autoGas=false
globalThis.navigator.getGamepads=()=>[null,{connected:true,mapping:'standard',
  axes:[-.55],buttons:Array.from({length:16},(_,i)=>({value:i===7?.8:0}))}]
const pad=inputs.read()
assert.ok(pad.turn>.4&&pad.turn<.6&&pad.gas>.7)
save.sensitivity=.5
assert.ok(inputs.read().turn<.3)
assert.equal(inputs.read({KeyA:true}).turn,1)
save.sensitivity=1
globalThis.navigator.getGamepads=()=>[]
assert.equal(await inputs.requestTilt(),false)
auth='granted'
const ready=inputs.requestTilt()
await Promise.resolve()
const tilt=(gamma,beta=0)=>win.dispatchEvent(Object.assign(new Event('deviceorientation'),{gamma,beta}))
tilt(10)
save.tilt=await ready
assert.equal(save.tilt,true)
tilt(-20)
assert.equal(inputs.read().turn,1)
assert.equal(inputs.calibrate(),true)
assert.equal(inputs.read().turn,0)
win.screen.orientation.angle=90
tilt(3,0)
tilt(3,30)
assert.equal(inputs.read().turn,-1)
inputs.dispose()
assert.equal(inputs.read().turn,0)
console.log('PASS dynamics, controls, camera on',circuits.length,'tracks. 90 km/h stopping distances (m)',
  {dry:dry.distance,wet:wet.distance,ice:ice.distance})
