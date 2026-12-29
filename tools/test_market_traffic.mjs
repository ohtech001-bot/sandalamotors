import test from 'node:test'
import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {streetFinish} from '../streetCars.js'
import {carProfiles} from '../parkedCar.js'
import {trafficProfile,indicatorSide,addTrafficMotion,advanceChassis} from '../trafficMotion.js'

function approach(){
 return {id:0,d:9,speed:6,a:0,limit:6,link:{length:20,
   lane:{dx:0,dz:-1,b:{links:[1,2,3]},edge:{road:{}}},
   next:{dx:1,dz:0,edge:{road:{}}}}}
}

test('Road mix includes four bodies with a slower departure for vans',()=>{
 const sample=Array.from({length:8},(_,id)=>trafficProfile(id))
 assert.deepEqual(new Set(sample.map(([type])=>type)),new Set([0,1,2,3]))
 const acceleration=body=>sample.find(([t])=>body===t)[2]
 assert.ok(acceleration(3)<acceleration(0))
})

test('Indicators follow signed junctions, not route samples and roundabout arcs',()=>{
 const c=approach()
 assert.equal(indicatorSide(c),1)
 c.link.next.dx=-1
 assert.equal(indicatorSide(c),-1)
 c.d=0
 assert.equal(indicatorSide(c),0)
 c.d=13
 c.link.lane.b.links.pop()
 assert.equal(indicatorSide(c),0)
 c.link.lane.edge.road.roundabout=true
 c.link.next.edge.road.roundabout=true
 assert.equal(indicatorSide(c),0)
 c.link.next.edge.road.roundabout=false
 assert.equal(indicatorSide(c),1)
})

test('Rolling, steering, damping and lamp channels survive LOD transitions',()=>{
 const finish=streetFinish(0),c=approach()
 const parked=finish.customProgramCacheKey()
 const update=addTrafficMotion(finish,carProfiles[0])
 assert.notEqual(finish.customProgramCacheKey(),parked)
 const shader={...ShaderLib.standard,uniforms:{}}
 finish.onBeforeCompile(shader)
 const {chassis,drive}=shader.uniforms
 assert.match(shader.vertexShader,/hub\+steerAxle/)
 assert.match(shader.vertexShader,/objectNormal\.xz=steerAxle/)
 assert.match(shader.vertexShader,/transformed\.y\+=dot/)
 c.a=Math.PI-.01
 advanceChassis(c,.05,6.4,-Math.PI+.01)
 assert.ok(c.turnRate>0&&c.turnRate<.4)
 update(c,0,.5)
 assert.ok(chassis.value.x>0&&chassis.value.z>0&&chassis.value.w>0)
 assert.equal(drive.value.w,3)
 assert.ok(drive.value.z>0)
 update({...c,id:2},0,.5)
 assert.equal(drive.value.w,3)
 for(let i=0;i<7;i++)advanceChassis(c,.05,c.speed,c.a)
 update(c,.41,.5)
 assert.equal(drive.value.w,0)
 assert.equal(drive.value.z,0)
 assert.ok(Math.abs(drive.value.x+2.4/carProfiles[0][2]%(2*Math.PI))<1e-6)
 c.speed=c.limit=0
 advanceChassis(c,.05,0,c.a)
 update(c,.7,2.6)
 assert.ok(drive.value.z>0)
 assert.equal(drive.value.y,2.6)
 finish.dispose()
})
