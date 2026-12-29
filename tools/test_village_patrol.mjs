import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import world from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData,inbound} from '../villageRoads.js'
import {createNetwork,gap} from '../wayfinding.js'
import {neighborhood} from '../habitatIndex.js'
import {createPatrol} from '../villagePatrol.js'
import {createStreetLife} from '../streetLife.js'

const straight={
 playable:[-480,-100,480,100],
 roads:[{id:'line',kind:'residential',surface:'asphalt',width:6.8,points:[[-440,0],[0,0],[440,0]]}],
 village:{circles:[],ring:[[-430,-90],[430,-90],[430,90],[-430,90]]}
}
const open={blocked:()=>false,sanctuary:()=>false}

function trial(geo=straight,habitat=open,net=createNetwork(geo)){
 const scene=new Scene(),save={cash:1000}
 const p={x:0,z:0,a:-Math.PI/2,v:0}
 const messages=[],charges=[]
 const patrol=createPatrol(scene,geo,net,habitat,()=>0,{
   save,toast:m=>messages.push(m),t:(ar,en)=>en,sync:()=>charges.push(save.cash)
 })
 function run(frames,parked=false){
   for(let i=0;i<frames;i++)patrol.update(p,.05,{reduceMotion:true},parked)
 }
 return {patrol,p,scene,run,save,messages,charges}
}
test('slow taps are ignored, duplicate reports debounce, patrol approaches on the road and charges once',()=>{
 const {run,patrol,p,save,charges,scene}=trial()
 patrol.incident('wall',1);run(2);assert.equal(patrol.active,false)
 for(let i=0;i<5;i++)patrol.incident('car',9)
 run(1)
 const car=patrol.markers()[0]
 assert.ok(car.x<=-36&&car.z===0)
 assert.ok(patrol.blocked(car.x,car.z,.35))
 assert.ok(!patrol.blocked(car.x,car.z+1.6,.35))
 assert.equal(patrol.hud().match(/★/g).length,1)
 assert.ok(p.siren>0&&Math.abs(p.sirenPan)<.01&&scene.children[0].visible===true)
 p.a=0;run(1)
 assert.ok(p.sirenPan<-.9)
 run(170)
 assert.deepEqual(charges,[940]);assert.equal(patrol.active,false)
 assert.equal(patrol.blocked(car.x,car.z),false)
 assert.equal(p.siren,0);assert.equal(patrol.hud(),'')
 assert.equal(scene.children[0].visible,false)
 patrol.incident('person',5);run(200)
 assert.equal(save.cash,940)
 assert.equal(patrol.active,false)
 patrol.dispose();assert.equal(scene.children.length,0)
})
test('pedestrian and patrol impacts escalate, second unit intercepts, fine never exceeds balance',()=>{
 const {run,patrol,p,save,charges}=trial()
 save.cash=42
 patrol.incident('person',4);run(4)
 assert.match(patrol.hud(),/^★★ /)
 patrol.incident('police',12);run(56)
 assert.match(patrol.hud(),/^★★★ /)
 const [tail,front]=patrol.markers()
 assert.ok(tail.x<p.x&&front.x>p.x)
 run(180)
 assert.deepEqual(charges,[0])
 patrol.dispose()
})
test('breaking sight behind a building permits escape without a fine or respawn',()=>{
 const {run,patrol,p,charges,messages}=trial(straight,{...open,blocked:(x,z)=>z>=2&&z<3.8})
 patrol.incident('pole',12);run(60)
 p.z=5;run(100)
 assert.match(patrol.hud(),/Slow down and stop/)
 assert.ok(patrol.markers()[0].z===0)
 run(100)
 assert.equal(patrol.active,false);assert.deepEqual(charges,[])
 assert.match(messages.at(-1),/Pursuit ended/)
 assert.equal(p.siren,0);assert.equal(p.sirenPan,0)
 patrol.dispose()
})
test('only sustained dangerous riding in the village triggers pursuit',()=>{
 const {run,patrol,p}=trial()
 p.v=30;run(50)
 assert.equal(patrol.active,false)
 p.v=8;run(30)
 p.v=30;run(50)
 assert.equal(patrol.active,false)
 run(40)
 assert.equal(patrol.active,true)
 patrol.dispose()
})
test('prolonged street drifting raises the alert, slow manoeuvres do not',()=>{
 const {p,patrol,run}=trial()
 Object.assign(p,{v:10,driftAngle:.3})
 run(90)
 assert.equal(patrol.active,false)
 p.v=23
 run(75)
 assert.equal(patrol.active,true)
 patrol.dispose()
})
test('patrol follows continuous road geometry across the Sandala approach and avoids occupied parcels',()=>{
 const geo=integrateStreetData(structuredClone(world),routes)
 const net=createNetwork(geo),habitat=neighborhood(geo)
 const {run,patrol,p,charges}=trial(geo,habitat,net)
 Object.assign(p,inbound(geo,net))
 patrol.incident('tree',14)
 let previous,steps=0
 while(patrol.active&&steps++<360){
   run(1)
   const car=patrol.markers()[0]
   if(!car)continue
   assert.ok(net.contact(car.x,car.z))
   assert.equal(habitat.blocked(car.x,car.z,.9),false)
   assert.ok(gap(car,p)>=3.19)
   if(previous)assert.ok(gap(car,previous)<1.5)
   previous=car
 }
 assert.ok(previous)
 assert.deepEqual(charges,[940])
 patrol.dispose()
})

test('only visible walkers collide, step off to safety and cannot repeatedly trigger a pursuit',()=>{
 const geo=integrateStreetData(structuredClone(world),routes)
 const net=createNetwork(geo),habitat=neighborhood(geo)
 const {scene,p,patrol}=trial(geo,habitat,net)
 const walkers=createStreetLife(scene,geo,net,habitat,()=>0,()=>false)
 const root=scene.children[0],shadow=root.children[1].instanceMatrix.array
 const options={graphics:0,hour:12,weather:'clear',reduceMotion:false}
 const update=(view=false)=>walkers.update(p,.05,options,view)
 p.z=-26;update()
 p.x=shadow[12];p.z=shadow[14]
 update()
 assert.ok(walkers.blocked(p.x,p.z,.36))
 update(true)
 assert.equal(walkers.blocked(p.x,p.z,.36),false)
 update()
 assert.ok(walkers.hit(p.x,p.z,.36))
 patrol.incident('person',7)
 assert.equal(patrol.active,true)
 for(let i=0;i<60;i++){
   update()
   assert.ok(root.visible&&root.children[1].count>0)
   assert.equal(walkers.hit(shadow[12],shadow[14],.36),false)
   assert.ok(habitat.clearance(shadow[12],shadow[14])>.4)
   assert.equal(habitat.blocked(shadow[12],shadow[14],.24),false)
 }
 const x=shadow[12],z=shadow[14]
 assert.ok(Math.hypot(x-p.x,z-p.z)>.36)
 p.x+=6;update()
 assert.equal(walkers.blocked(x,z,.36),true)
 walkers.dispose()
 assert.equal(walkers.blocked(x,z,.36),false)
 patrol.dispose()
})
