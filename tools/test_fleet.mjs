import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bikes} from '../data.js'
import {bikeSpec,works,worksBrand,modelName} from '../equipment.js'
import {stepRide} from '../dynamics.js'
import {bike} from '../bike.js'
import {pose} from '../graphics.js'
import {cashNotes} from '../checkout.js'

const specOf=b=>bikeSpec(b,bikes.indexOf(b))
const dry={surface:'asphalt',simulation:true,allowReverse:false}
function run(b,input,n,surface='asphalt',v=0){
  const p={x:0,z:0,v,a:0},spec=specOf(b)
  for(let i=0;i<n;i++)stepRide(p,input,spec,.01,{...dry,surface})
  return p
}

test('Works extends the permanent collection while preserving trophy and ownership IDs',()=>{
  assert.equal(bikes[137].name,'Sandala Eclipse 1000')
  assert.deepEqual(bikes.filter(b=>b.unlock).map(b=>b.unlock),[1,2,3,4])
  assert.equal(works.length,12)
  assert.deepEqual(bikes.slice(138,150),works)
  assert.equal(new Set(works.map(b=>b.build)).size,12)
  assert.equal(new Set(works.map(b=>b.type)).size,8)
  assert.deepEqual(works.slice(0,3).map(modelName),['Thunder X1','Desert Beast','Phantom R'])
  for(const b of works){
    assert.equal(b.brand,worksBrand)
    assert.ok(b.price>0&&!b.unlock)
    assert.equal(cashNotes(b.price).reduce((total,amount)=>total+amount,0),b.price)
  }
})

test('Works chassis, compounds and powertrains produce distinct responses in motion',()=>{
  const [sport,dirt,pro,electric]=works
  const speed=b=>run(b,{gas:1},260).v
  const turn=b=>run(b,{turn:.8},75,'asphalt',22).a
  const stop=(b,surface)=>run(b,{brake:1},650,surface,25).distance
  for(const measure of [speed,turn,b=>stop(b,'sand')]){
    assert.equal(new Set(works.map(measure).map(n=>n.toFixed(5))).size,12)
  }
  assert.ok(speed(pro)>speed(sport)&&speed(sport)>speed(dirt))
  assert.ok(stop(pro,'asphalt')<stop(dirt,'asphalt'))
  assert.ok(stop(dirt,'sand')+5<stop(pro,'sand'))
  assert.equal(run(electric,{gas:1},500).gear,1)
  for(const b of works){
    assert.ok(run(b,{gas:1},1300).v>=specOf(b).top*.96,b.name)
    assert.ok(stop(b,'wet')>stop(b,'asphalt'),b.name)
  }
})

test('Remote rider models match the physical wheelbase and animate both axles',()=>{
  for(const b of works){
    const model=bike(bikes.indexOf(b),b.color,0,4,{simple:true})
    assert.ok(Math.abs(model.rig.base-specOf(b).wheelbase)<.0001,b.name)
    assert.equal(model.flames.length===0,b.electric,b.name)
    assert.ok(model.rig.links.some(l=>l.front)&&model.rig.links.some(l=>l.rear),b.name)
    const steering=run(b,{turn:.7,gas:.75},35,'sand',18)
    pose(model,steering)
    for(const wheel of model.wheels)assert.ok(wheel.rotation.x<0&&Number.isFinite(wheel.position.y))
    model.g.traverse(mesh=>{
      if(!mesh.isMesh)return
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
  }
})
