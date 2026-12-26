import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3} from 'three'
import {createRaceCamera} from '../raceCamera.js'
import {circuits,circuit} from '../circuits.js'

const rider={x:0,y:0,z:0,v:0,a:0}
const settings={camera:0,shake:0}
const projected=(cam,p,h=0)=>{
  cam.updateMatrixWorld()
  return new Vector3(p.x,p.y+h,p.z).project(cam)
}

test('Apex enters frame before turn-in, without pointing away from the rider',()=>{
  const course=circuit(0),s=90
  const p={...course.at(s),s,v:32}
  assert.ok(Math.abs(p.curvature)<.001)
  const ahead=course.at(s+24)
  const forward=createRaceCamera().update(p,settings,0)
  const view=createRaceCamera().update(p,settings,0,course)
  const initial=Math.abs(projected(forward,ahead).x)
  assert.ok(initial>.03)
  assert.ok(Math.abs(projected(view,ahead).x)<initial*.65)
  assert.ok(Math.abs(projected(view,p,.82).x)<.05)
  const calm=createRaceCamera().update(p,{...settings,reduceMotion:true},0,course)
  const calmStraight=createRaceCamera().update(p,{...settings,reduceMotion:true},0)
  assert.ok(calm.quaternion.angleTo(calmStraight.quaternion)<1e-6)
})

test('Camera movement, acceleration and boost zoom agree at 30, 60 and 120 Hz',()=>{
  function sample(hz){
    const rig=createRaceCamera(),step=1/hz
    const result=[]
    let back=rig.update(rider,settings,step).position.z
    for(let i=1;i<=hz/2;i++){
      const v=rig.update({...rider,v:40,boost:true,acceleration:12},{...settings,camera:2},step)
      assert.ok(v.position.z>=back)
      back=v.position.z
      if(i===hz/10||i===hz/2)result.push(v.position.y,v.position.z,v.fov)
    }
    return result
  }
  const base=sample(30)
  for(const hz of [60,120])sample(hz).forEach((x,i)=>assert.ok(Math.abs(x-base[i])<1e-6))
  assert.ok(base[1]<6&&base[4]>7&&base[5]>base[2])
})

test('Camera keeps rider and rear contact patch visible across six tracks, landscape and portrait',()=>{
  for(let i=0;i<circuits.length;i++){
    const course=circuit(i)
    for(const [w,h] of [[844,390],[390,844]])for(let camera=0;camera<3;camera++){
      const rig=createRaceCamera()
      rig.resize(w,h)
      for(let s=0;s<course.length;s+=1.2){
        const p={...course.at(s),s,v:36,distance:s}
        const state={...p,lean:Math.atan(p.curvature*800),steer:Math.sin(p.curvature*45),
          pitch:course.at(s+1).y-p.y}
        const v=rig.update(state,{camera,shake:.65},1/30,course)
        const point=projected(v,p,.85)
        assert.ok(Math.abs(point.x)<.5&&Math.abs(point.y)<.4)
        assert.ok(projected(v,p).y>-.7)
      }
    }
  }
})

test('Near-plane corners avoid a wall, then extend the boom smoothly and snap on teleport',()=>{
  const cam=createRaceCamera(),wall={occupied:(x,z)=>x>.06&&z>=2}
  const close=cam.update(rider,settings,1/60,wall).position.clone()
  assert.ok(close.z<2&&close.y>2)
  const clear={occupied:()=>false}
  let previous=close.z
  for(let i=0;i<48;i++){
    const z=cam.update(rider,settings,1/60,clear).position.z
    assert.ok(z>=previous&&z-previous<.19)
    previous=z
  }
  assert.ok(Math.abs(previous-4.05)<.01)
  cam.update(rider,settings,1/60,wall)
  const pos=cam.update({...rider,x:50},settings,1/60,clear).position
  assert.equal(pos.z,4.05)
})

test('Touchdown settles over several frames and the helmet stays anchored at the eyes',()=>{
  const cam=createRaceCamera(),p={...rider,v:18}
  const ride={camera:0,shake:1}
  const rest=cam.update(p,ride,0).position.y
  let last=rest,landing=rest
  for(let i=1;i<=90;i++){
    const t=i/60,y=Math.max(0,4.905*t*(1-t))
    const v=cam.update({...p,y,airborne:y>0,impact:i<60?0:Math.exp((60-i)/6)},ride,1/60)
    assert.ok(Math.abs(last-v.position.y)<.10)
    last=v.position.y
    if(i===60)landing=last
  }
  assert.ok(landing>rest+.12&&Math.abs(last-rest)<.01)
  const eye=new Vector3(.1,1.46,-.73)
  const helmet=cam.update({...p,eye,lean:.45},{camera:3,shake:0},1/60)
  assert.ok(helmet.position.equals(eye))
  assert.ok(cam.update(p,ride,1/60).position.z>4)
})

test('Manual orbit takes the short path when a drag crosses the yaw seam',()=>{
  const rig=createRaceCamera()
  const pos=rig.update({...rider,orbit:Math.PI-.02},settings,1/60).position.clone()
  const moved=rig.update({...rider,orbit:-Math.PI+.02},settings,1/60)
  assert.ok(moved.position.distanceTo(pos)<.02)
})
