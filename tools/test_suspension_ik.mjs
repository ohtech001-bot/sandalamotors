import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {stepRide,resetMotion} from '../dynamics.js'
import {bike,helmetEye} from '../bike.js'
import {pose} from '../graphics.js'

const spec={top:70,accel:11,brake:14,grip:1,mass:205,wheelbase:1.4}
const near=(x,y,tolerance=1e-6)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y)

function release(model){
 model.g.traverse(o=>{
   if(o.isMesh){o.geometry.dispose();o.material.dispose()}
 })
}

test('Motorcycle families keep rigid arm and leg lengths even with full lock and compressed suspension',()=>{
 for(const id of [0,13,30,37,45,52,72,80]){
   const model=bike(id,null,0,4,{simple:true})
   const {fit,pilot}=model.rig
   const chains=[...fit.arms,...fit.legs]
   for(const sign of [-1,1])for(const steer of [-1,1])for(const accel of [-21,24]){
     for(const suspension of [-.05,.07]){
       pose(model,{v:50,lean:sign*1.08,riderLean:sign*.31,forkYaw:steer*.54,
         frontTravel:suspension,rearTravel:suspension,acceleration:accel,tilt:sign*.31})
       for(const chain of chains){
         near(chain.start.distanceTo(chain.joint),chain.upper)
         near(chain.end.distanceTo(chain.joint),chain.lower)
       }
       for(const bone of pilot.skeleton.bones)near(bone.quaternion.length(),1)
     }
   }
   release(model)
 }
})

test('Boots stay on the pegs, the helmet is rigid and looks into bends, shared palette releases exactly once',()=>{
 const model=bike(0,null,0,4,{simple:true})
 const {rider,rig:{pilot:{skeleton},fit}}=model
 const parts=[]
 rider.traverse(o=>{if(o.isMesh)parts.push(o)})
 assert.equal(parts.length,2)
 const q=new Vector3(),original=new Vector3(),point=new Vector3()
 for(const part of parts){
   assert.ok(part.isSkinnedMesh&&part.skeleton===skeleton)
   assert.equal(part.geometry.attributes.skinIndex.array.BYTES_PER_ELEMENT,1)
   assert.equal(part.geometry.attributes.skinWeight.array.BYTES_PER_ELEMENT,1)
 }
 pose(model,{})
 for(const part of parts){
   const pos=part.geometry.attributes.position
   for(let i=0;i<pos.count;i++)near(part.getVertexPosition(i,q).distanceTo(original.fromBufferAttribute(pos,i)),0)
 }
 pose(model,{v:28,lean:1,riderLean:.23,forkYaw:.15,acceleration:-9})
 assert.ok(fit.legs[0].joint.x<fit.legs[0].knee.x-.06)
 let boots=0,helmet=0
 for(const part of parts)for(const {start,end,kind} of part.userData.links){
   const pos=part.geometry.attributes.position
   if(kind==='boot'){
     boots++
     for(let i=start;i<end;i++)near(part.getVertexPosition(i,q).distanceTo(original.fromBufferAttribute(pos,i)),0)
   }else if(kind==='helmet'){
     helmet++
     const top=part.getVertexPosition(start,point).clone()
     const rest=original.fromBufferAttribute(pos,start).clone()
     for(let i=start+1;i<end;i++){
       near(part.getVertexPosition(i,q).distanceTo(top),original.fromBufferAttribute(pos,i).distanceTo(rest))
     }
     const index=part.geometry.attributes.skinIndex.getX(start)
     const rotation=skeleton.bones[index].quaternion
     assert.ok(point.set(0,0,-1).applyQuaternion(rotation).x<-.24)
     assert.ok(point.set(0,1,0).applyQuaternion(rotation).x>.2)
   }
 }
 assert.ok(boots>=2&&helmet>=1)
 skeleton.computeBoneTexture()
 let calls=0
 skeleton.boneTexture.addEventListener('dispose',()=>calls++)
 release(model)
 assert.equal(calls,1)
 assert.equal(skeleton.boneTexture,null)
})

test('Returning from a helmet camera to a parked bike hides both full rider and first-person gloves',()=>{
 const model=bike(0,null,0,4,{simple:true})
 helmetEye(model,true)
 assert.ok(!model.rider.visible&&model.arms.visible)
 helmetEye(model,true,true)
 assert.ok(!model.rider.visible&&!model.arms.visible)
 helmetEye(model,false)
 assert.ok(model.rider.visible&&!model.arms.visible)
 release(model)
})

test('A single bump reaches the front spring, then the rear, then both settle',()=>{
 const p={x:0,z:0,a:0,v:10}
 resetMotion(p)
 const options={height:(x,z)=>-z>2&&-z<2.35?.036:0}
 let front,rear
 for(let i=0;i<110;i++){
   stepRide(p,{},spec,.01,options)
   near(p.frontRay.z,p.z-spec.wheelbase)
   near(p.rearRay.z,p.z)
   if(!front&&p.frontRay.ground>0){
     front=-p.z
     near(p.frontRay.stroke,.036)
     near(p.rearRay.stroke,0)
     assert.ok(p.frontTravel>.03&&p.rearTravel<.003)
   }
   if(!rear&&p.rearRay.ground>0){
     rear=-p.z
     near(p.rearRay.stroke,.036)
     assert.ok(p.rearTravel>.026&&Math.abs(p.frontRay.stroke)<.005)
   }
 }
 near(rear-front,spec.wheelbase,.1)
 for(const ray of [p.frontRay,p.rearRay]){
   near(ray.stroke,0)
   assert.equal(ray.contact,true)
 }
 resetMotion(p)
 assert.equal(p.frontRay,null)
 assert.equal(p.rearRay,null)
})

test('A missing front contact unloads the tyre and jumps let both wheels coast',()=>{
 const p={x:4,z:1,a:Math.PI/2,v:8}
 const height=x=>x<2.42?-.16:0
 for(let i=0;i<3;i++)stepRide(p,{},spec,.01,{height})
 near(p.frontRay.x,p.x-spec.wheelbase)
 assert.equal(p.frontRay.contact,false)
 assert.equal(p.rearRay.contact,true)
 assert.equal(p.frontLoad,0)
 for(let i=0;i<25;i++)stepRide(p,{},spec,.01,{height,airborne:true})
 assert.ok(!p.frontRay.contact&&!p.rearRay.contact)
 assert.ok(p.frontTravel<-.03&&p.rearTravel<-.03)
})

test('Two-bone elbows keep their lengths and glove vertices follow steering at full lean',()=>{
 const actual=new Vector3(),source=new Vector3()
 for(const id of [0,13,46,73,89]){
   const model=bike(id,null,0,4,{simple:true})
   const {rig,rider}=model
   for(const sign of [-1,1])for(const lean of [-.26,0,.26]){
     const yaw=.19*sign
     pose(model,{forkYaw:.51*sign,riderLean:lean,acceleration:-20,v:15})
     for(const arm of rig.fit.arms){
       near(arm.joint.distanceTo(arm.start),arm.upper)
       near(arm.joint.distanceTo(arm.end),arm.lower)
       near(arm.end.z,arm.wrist.z-arm.wrist.x*Math.sin(yaw))
       assert.ok(arm.joint.x*arm.side>.16)
     }
     let gloves=0
     rider.traverse(mesh=>{
       if(!mesh.isMesh)return
       for(const link of mesh.userData.links||[]){
         if(link.kind!=='glove')continue
         for(let i=link.start;i<link.end;i++){
           source.fromBufferAttribute(mesh.geometry.attributes.position,i)
           mesh.getVertexPosition(i,actual)
           const dz=source.z-rig.fit.gripZ
           near(actual.x,source.x*Math.cos(yaw)+dz*Math.sin(yaw))
           near(actual.z,rig.fit.gripZ+dz*Math.cos(yaw)-source.x*Math.sin(yaw))
           near(actual.y,source.y)
         }
         gloves++
       }
     })
     assert.equal(gloves,2)
   }
   model.g.traverse(mesh=>{
     if(mesh.isMesh){mesh.geometry.dispose();mesh.material.dispose()}
   })
 }
})
