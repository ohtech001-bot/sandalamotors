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
test('only people and cars start a pursuit, never walls, trees, rocks or street furniture',()=>{
 for(const kind of ['wall','tree','pole','stall','rail','bin','boundary','rock','reckless']){
   const {run,patrol,save}=trial()
   patrol.incident(kind,30);run(40)
   assert.equal(patrol.active,false,kind);assert.equal(save.cash,1000)
   patrol.dispose()
 }
 for(const kind of ['person','car','police']){
   const {run,patrol}=trial()
   patrol.incident(kind,9);run(1)
   assert.equal(patrol.level,1,kind)
   patrol.dispose()
 }
 // Riding fast or sliding without hitting anyone is not an offence.
 const {run,patrol,p}=trial()
 Object.assign(p,{v:38,driftAngle:.3});run(200)
 assert.equal(patrol.active,false);patrol.dispose()
})
test('fleeing in sight fills one star at a time up to five, with one more car for each',()=>{
 const {run,patrol,p,save,charges}=trial()
 save.cash=42
 patrol.incident('car',9);p.v=20
 const reached=[]
 let last=0
 for(let i=0;i<3200&&patrol.level<5;i++){
   run(1)
   if(patrol.level!==last){assert.equal(patrol.level,last+1);last=patrol.level;reached.push(i*.05)}
 }
 assert.equal(patrol.level,5)
 assert.ok(reached[1]>12&&reached.every((t,i)=>!i||t-reached[i-1]>12),String(reached))
 run(400)
 assert.equal(patrol.markers().length,5)
 const cars=patrol.markers()
 assert.ok(cars.some(c=>c.x>p.x)&&cars.some(c=>c.x<p.x))
 for(const [i,c] of cars.entries())for(const d of cars.slice(i+1))assert.ok(gap(c,d)>3.9)
 p.v=0;run(200)
 assert.deepEqual(charges,[0])
 assert.equal(patrol.active,false)
 patrol.dispose()
})
test('breaking sight hides the rider, cars search the last sighting, then the stars clear without a fine',()=>{
 const {run,patrol,p,charges,messages}=trial(straight,{...open,blocked:(x,z)=>z>=2&&z<3.8})
 patrol.incident('car',12);run(60)
 p.z=5;run(60)
 const s=patrol.status()
 assert.equal(s.hidden,true);assert.match(s.label,/Stay hidden/)
 assert.ok(s.escape>0&&s.escape<1)
 p.x=150;run(20)
 assert.ok(patrol.markers().every(c=>c.x<100),'Cars must not know the new position')
 run(140)
 assert.equal(patrol.active,false);assert.deepEqual(charges,[])
 assert.match(messages.at(-1),/lost the police/)
 assert.equal(p.siren,0);assert.equal(patrol.status(),null)
 patrol.dispose()
})
test('being spotted again cancels the escape countdown',()=>{
 const {run,patrol,p}=trial(straight,{...open,blocked:(x,z)=>z>=2&&z<3.8})
 patrol.incident('car',12);run(60)
 p.z=5;run(90);assert.equal(patrol.status().hidden,true)
 p.z=0;p.v=12;run(10)
 assert.equal(patrol.status().hidden,false);assert.equal(patrol.status().escape,0)
 patrol.dispose()
})
test('patrol follows continuous road geometry across the Sandala approach and avoids occupied parcels',()=>{
 const geo=integrateStreetData(structuredClone(world),routes)
 const net=createNetwork(geo),habitat=neighborhood(geo)
 const {run,patrol,p,charges}=trial(geo,habitat,net)
 Object.assign(p,inbound(geo,net))
 patrol.incident('car',14)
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
