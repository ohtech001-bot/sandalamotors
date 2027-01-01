import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import source from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {createNetwork} from '../wayfinding.js'
import {neighborhood} from '../habitatIndex.js'
import {createPatrol} from '../villagePatrol.js'
import {createStreetLife} from '../streetLife.js'
import {createImpact,collisionSpeed} from '../villageImpact.js'
import {bikeDamage,wearSpec} from '../damage.js'
import {bikeSpec} from '../equipment.js'
import {bikes,sampleGrid} from '../data.js'
import {planMargins} from '../streetMargins.js'
import {stepExplore,relocate} from '../expedition.js'

const geo=integrateStreetData(structuredClone(source),routes)
const net=createNetwork(geo),habitat=neighborhood(geo)
const plan=planMargins(geo,habitat)
const height=(x,z)=>sampleGrid(geo.grid,x,z)
const options={graphics:1,hour:12,weather:'clear',reduceMotion:true}
const stock=bikeSpec(bikes[0],0,{})

function ride(t){
 const scene=new Scene(),save={id:0,owned:[0],cash:500}
 const p={x:0,z:-26,distance:0},events=[],writes=[]
 const sync=()=>writes.push({wear:bikeDamage(save),cash:save.cash})
 const sound={event:what=>events.push(what)}
 const patrol=createPatrol(scene,geo,net,habitat,height,{save,toast:()=>{},t:(ar,en)=>en,sync})
 const pedestrians=createStreetLife(scene,geo,net,habitat,height,plan.blocked)
 t.after(()=>{pedestrians.dispose();patrol.dispose()})
 let time=0
 function kindAt(x,z){
   if(pedestrians.blocked(x,z,.42))return 'person'
   if(patrol.blocked(x,z))return 'police'
   return plan.at(x,z,.42)?.kind||(habitat.blocked(x,z,.65)?'wall':null)
 }
 const impact=createImpact({save,sync,sound,patrol,pedestrians,kindAt,clock:()=>time})
 const state={geo,p,net,height,habitat,obstacle:(x,z)=>!!kindAt(x,z),impact,simulation:true}
 function step(){
   time+=.01
   return stepExplore(state,{},wearSpec(save,stock),.01)
 }
 function approach({x,z},speed){
   const point=net.project(x,z)
   relocate(p,{...point,a:Math.atan2(point.x-x,point.z-z)},height)
   p.v=speed
   for(let i=0;i<160;i++){
     const before={x:p.x,z:p.z,distance:p.distance}
     const reason=step()
     if(!reason)continue
     assert.equal(reason,'blocked')
     assert.deepEqual({x:p.x,z:p.z,distance:p.distance},before)
     assert.equal(p.v,0)
     return
   }
   assert.fail('Did not reach the obstruction')
 }
 return {events,writes,save,p,patrol,scene,pedestrians,step,approach}
}
function nearest(kind){
 return plan.items.filter(item=>item.kind===kind)
   .sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0]
}

test('colliding with village street furniture transfers speed and material into damage and response', t=>{
 const strike=(kind,speed)=>{
   const {approach,events,writes,save,step,patrol,p}=ride(t)
   approach(nearest(kind),speed)
   assert.deepEqual(events,['hit'])
   assert.equal(writes.length,1)
   const damage=bikeDamage(save)
   assert.ok(damage>0&&wearSpec(save,stock).top<stock.top)
   // Only the parked car is an offence. The rest is just damage.
   assert.equal(patrol.active,kind==='car')
   patrol.update(p,.05,options,false)
   assert.equal(!!patrol.markers().length&&p.siren>0,kind==='car')
   for(let i=0;i<20;i++)step()
   assert.equal(bikeDamage(save),damage)
   assert.equal(events.length,1)
   return damage
 }
 const car=strike('car',24)
 assert.ok(car>strike('car',13))
 assert.ok(car>strike('bin',24))
 assert.ok(car<strike('pole',24))
})

test('contact with a rendered walker immediately dispatches police and lets the walker move away', t=>{
 const {approach,pedestrians,scene,writes,events,p,patrol,save}=ride(t)
 pedestrians.update(p,.05,options,false)
 const shadows=scene.getObjectByName('Village sidewalks').children[1]
 assert.ok(shadows.count>0)
 const {12:x,14:z}=shadows.instanceMatrix.array
 assert.ok(pedestrians.blocked(x,z,.42))
 approach({x,z},16)
 assert.ok(bikeDamage(save)>0)
 assert.deepEqual(events,['hit'])
 assert.equal(writes.length,1)
 assert.match(patrol.hud(),/^★ /)
 assert.equal(pedestrians.blocked(x,z,.42),false)
 for(let i=0;i<480;i++){
   pedestrians.update(p,.05,options,false)
   patrol.update(p,.05,options,false)
   if(!patrol.active)break
 }
 assert.equal(patrol.active,false)
 assert.equal(save.cash,440)
 assert.equal(writes.length,2)
 assert.equal(p.siren,0)
})

test('leaving the simulation limits is free of wear and police response', t=>{
 const {events,writes,step,p,patrol}=ride(t)
 relocate(p,{x:geo.playable[2]-1.1,z:0,a:-Math.PI/2},height)
 p.v=32
 assert.equal(step(),'boundary')
 assert.deepEqual(events,[])
 assert.deepEqual(writes,[])
 assert.equal(patrol.active,false)
})

test('contact normals distinguish a tangential slide and direct impact on the same wall',()=>{
 const wall=x=>x>=0
 assert.ok(collisionSpeed(20,1,0,.02,0,wall)>19)
 assert.ok(collisionSpeed(20,.1,1,.02,0,wall)<4)
})
