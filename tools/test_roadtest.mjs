import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bikes} from '../data.js'
import {bikeSpec} from '../equipment.js'
import {roadTest,sprintTime} from '../roadTest.js'

const stock=Object.freeze(bikeSpec(bikes[0],0))
const tuned=(key,level=1)=>bikeSpec(bikes[0],0,{[key]:{0:level}})
test('Garage uses the showroom sprint and the current brake model for each surface',()=>{
  const [dry,wet,sand]=['asphalt','wet','sand'].map(surface=>roadTest(stock,true,surface))
  assert.equal(sprintTime(stock,true),dry.sprint)
  assert.ok(dry.sprint<wet.sprint&&wet.sprint<sand.sprint)
  assert.ok(dry.stop<wet.stop&&wet.stop<sand.stop)
  assert.ok(dry.stop>24&&dry.stop<27)
  assert.deepEqual(roadTest(stock,true,'asphalt'),dry)
  assert.ok(roadTest(stock,false,'asphalt').stop<dry.stop)
  assert.equal(sprintTime({...stock,top:22},true,'sand'),null)
})

test('Selected engine, brakes, tyres and suspension affect only their simulated performance',()=>{
  for(const surface of ['asphalt','wet','sand']){
    const base=roadTest(stock,true,surface)
    const engine=roadTest(tuned('levels'),true,surface)
    const brakes=roadTest(tuned('brakes'),true,surface)
    const tires=roadTest(tuned('tires'),true,surface)
    const shock=roadTest(tuned('suspension'),true,surface)
    assert.ok(engine.sprint<base.sprint)
    assert.equal(engine.stop,base.stop)
    assert.equal(brakes.sprint,base.sprint)
    assert.ok(brakes.stop<base.stop)
    assert.ok(tires.stop<base.stop)
    assert.ok(shock.dive<base.dive)
  }
})
