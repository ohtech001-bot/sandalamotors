import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Scene,ShaderLib} from 'three'
import {carProfiles,parkedCar} from '../parkedCar.js'
import {acquireStreetCars,streetCar,streetFinish} from '../streetCars.js'
import {policeVehicle} from '../policeVehicle.js'

test('close traffic has four grounded profiles, each inside the existing parking bounds',()=>{
 const names=new Set()
 for(const [i,[,,tyre,front,back]] of carProfiles.entries()){
   const g=streetCar(i),far=parkedCar(i)
   names.add(g.name)
   const {min,max}=g.boundingBox
   assert.ok(Math.max(-min.x,max.x)<=1.03&&Math.max(-min.z,max.z)<=2.32)
   assert.ok(Math.abs(min.y)<.001&&max.y<2)
   assert.ok(g.index.count/3<7500&&far.index.count/3<1800)
   const {position,normal,axle,finish}=g.attributes
   for(const a of Object.values(g.attributes)){
     assert.equal(a.count,position.count)
     assert.ok(a.array.every(Number.isFinite))
   }
   const contacts=new Set(),signals=new Set()
   for(let k=0;k<position.count;k++){
     assert.ok(Math.abs(Math.hypot(normal.getX(k),normal.getY(k),normal.getZ(k))-1)<.0001)
     if(axle.getX(k)>0){
       assert.ok(Math.abs(axle.getX(k)-tyre)<1e-6)
       assert.ok([front,back].some(z=>Math.abs(z-axle.getY(k))<1e-6))
       if(position.getY(k)<.001)contacts.add(Math.sign(position.getX(k))+':'+Math.sign(axle.getY(k)))
     }
     signals.add(finish.getZ(k))
   }
   assert.equal(contacts.size,4)
   assert.deepEqual(signals,new Set([0,1,2,3]))
   g.dispose();far.dispose()
 }
 assert.equal(names.size,4)
})

test('individual brake, indicator and wheel channels can change without rebuilding a mesh',()=>{
 const a=streetFinish(0,0x774433),b=streetFinish()
 const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}}
 a.onBeforeCompile(shader)
 a.userData.drive.set(-.83,1,2.5,-3)
 assert.deepEqual(shader.uniforms.drive.value.toArray(),[-.83,1,2.5,-3])
 assert.deepEqual(b.userData.drive.toArray(),[0,0,0,0])
 assert.match(shader.vertexShader,/rotateWheel/)
 assert.match(shader.fragmentShader,/roughnessFactor=coating/)
 a.dispose();b.dispose()
})

test('shared fleet buffers live until the last car or patrol releases its lease',()=>{
 const a=acquireStreetCars(),b=acquireStreetCars()
 const scene=new Scene(),patrol=policeVehicle(scene,()=>0)
 assert.equal(a.models,b.models)
 assert.equal(a.models[0],scene.children[0].children[0].geometry)
 let freed=0
 for(const g of a.models)g.addEventListener('dispose',()=>freed++)
 a.release();b.release();a.release()
 assert.equal(freed,0)
 patrol.update({x:0,z:0,a:0,v:7},3,false)
 patrol.update({x:0,z:-.4,a:0,v:5},3.05,false)
 const motion=scene.children[0].children[0].material.userData.drive
 assert.ok(motion.x<0&&motion.z>0)
 patrol.dispose()
 assert.equal(freed,4)
 assert.equal(scene.children.length,0)
})
