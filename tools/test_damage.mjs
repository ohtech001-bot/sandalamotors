import assert from 'node:assert/strict'
import test from 'node:test'
import {bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {bike} from '../bike.js'
import {applyImpact,bikeDamage,damageVisual,repairBike,repairCost,wearSpec,repairRequired,holdBike,shiftPay} from '../damage.js'

const fresh = () => ({id:0, owned:[0,2], cash:500, levels:{0:4}})
const tuned = Object.freeze(bikeSpec(bikes[0],0,fresh()))
const hit = (speed,normalSpeed=speed,kind='wall',spec=tuned) =>
  applyImpact(fresh(),spec,{speed,normalSpeed,kind}).loss

test('relative speed, normal projection, object and bike mass affect damage', () => {
  assert.equal(hit(2),0)
  assert.ok(hit(10)>0 && hit(20)>hit(10) && hit(40)>hit(20))
  assert.ok(hit(20,2)<hit(20,12) && hit(20,12)<hit(20))
  assert.equal(hit(-20),hit(20))
  assert.equal(hit(20,100),hit(20))
  assert.ok(hit(20,20,'wall',{mass:90})<hit(20,20,'wall',{mass:225}))
  const kinds = ['boundary','bin','person','stall','car','rail','tree','wall','pole']
  const loss = kinds.map(kind=>hit(28,28,kind))
  assert.equal(loss[0],0)
  for (let i=1;i<loss.length;i++) assert.ok(loss[i]>loss[i-1],kinds[i])
  assert.equal(hit(28,28,'car'),hit(28,28,'police'))
  assert.equal(hit(NaN),0)
  assert.equal(hit(28,Infinity),0)
  assert.equal(hit(28,28,'toString'),0)
})

test('damage accumulates per owned bike and preserves upgrades after repair', () => {
  const save = fresh()
  const crash = () => applyImpact(save,tuned,{speed:35,normalSpeed:33,kind:'wall'})
  assert.equal(bikeDamage(save),0)
  assert.deepEqual(wearSpec(save,tuned),tuned)
  const first = crash(), more = crash()
  assert.equal(first.damage,first.loss)
  assert.equal(more.damage,first.loss+more.loss)
  assert.equal(more.damage,100)
  assert.deepEqual(crash(),{loss:0,damage:100})
  const worn = wearSpec(save,tuned)
  for (const key of ['top','accel','brake','handling','suspension']) {
    assert.ok(worn[key]>0 && worn[key]<tuned[key],key)
  }
  assert.equal(worn.mass,tuned.mass)
  save.id = 2
  assert.equal(bikeDamage(save),0)
  assert.equal(repairBike(save),false)
  crash()
  save.id = 1
  assert.deepEqual(crash(),{loss:0,damage:0})
  save.id = 0
  assert.equal(repairCost(save),200)
  assert.equal(repairBike(save),true)
  assert.equal(save.cash,300)
  assert.equal(repairBike(save),false)
  assert.deepEqual(save.damage,{2:first.damage})
  assert.deepEqual(wearSpec(save,bikeSpec(bikes[0],0,save)),tuned)
})

test('all repairs require payment, job wages cannot exceed the missing amount', () => {
  const save = {...fresh(),damage:{0:100},cash:0}
  assert.equal(repairCost(save),200)
  assert.equal(repairRequired(save),true)
  assert.equal(shiftPay(save),50)
  assert.equal(repairBike(save),false)
  assert.equal(bikeDamage(save),100)
  assert.equal(save.cash,0)
  save.cash = 199
  assert.equal(shiftPay(save),1)
  assert.equal(repairBike(save),false)
  save.cash += shiftPay(save)
  assert.equal(shiftPay(save),0)
  assert.equal(repairBike(save),true)
  assert.equal(save.cash,0)
  assert.equal(bikeDamage(save),0)
  assert.equal(repairRequired(save),false)
})

test('30% is inclusive and the selected bike must be repaired before riding',()=>{
 const save={...fresh(),damage:{0:29,2:62},cash:60}
 assert.equal(repairRequired(save),false)
 save.damage[0]=30
 assert.equal(repairRequired(save),true)
 const p={x:42,z:15,v:9,gear:3,boost:true,distance:17}
 holdBike(p)
 assert.deepEqual([p.x,p.z,p.v,p.boost,p.gear,p.distance],[42,15,0,false,0,17])
 assert.equal(repairCost(save),60)
 assert.ok(repairBike(save))
 assert.equal(save.cash,0)
 assert.equal(repairRequired(save),false)
 save.id=2
 assert.equal(repairRequired(save),true)
 assert.equal(repairBike(save),false)
})

test('tail and smoke respond to wear, then reset and release GPU resources', () => {
  const model = bike(0,'#cc0033',0,4,{rider:false,simple:true})
  const lens = model.tail.geometry.attributes.position
  const original = lens.array.slice()
  const visual = damageVisual(model)
  visual.update(42,0)
  assert.notDeepEqual(lens.array,original)
  assert.equal(model.g.children.some(m=>m.isPoints),false)
  visual.update(55,0)
  const smoke = model.g.children.find(m=>m.isPoints)
  const opacity = smoke.material.opacity
  const sample = smoke.geometry.attributes.position.array.slice()
  visual.update(100,.2)
  assert.ok(smoke.material.opacity>opacity)
  assert.notDeepEqual(smoke.geometry.attributes.position.array,sample)
  visual.update(0,.4)
  assert.equal(smoke.visible,false)
  assert.deepEqual(lens.array,original)
  let releases = 0
  for (const obj of [smoke.geometry,smoke.material,smoke.material.map]) {
    obj.addEventListener('dispose',()=>releases++)
  }
  visual.dispose()
  assert.equal(smoke.parent,null)
  assert.equal(releases,3)
})
