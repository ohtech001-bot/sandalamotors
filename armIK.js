import {Bone,BufferAttribute,DetachedBindMode,Euler,Matrix4,Quaternion,Skeleton,Vector3} from 'three'
import {carryPhone,checkScreen,reachPocket} from './handsetProp.js'

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const identity=new Matrix4(),up=new Vector3(0,1,0)

// Two intersecting spheres give a circle of possible elbow or knee positions.
// Project the bend pole onto that circle to choose the outward-facing joint.
function solve(limb){
 const {start,end,axis,pole,joint,upper,lower}=limb
 axis.subVectors(end,start)
 const span=Math.max(.0001,axis.length())
 axis.multiplyScalar(1/span)
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 const along=(upper*upper-lower*lower+span*span)/(2*span)
 const radius=Math.sqrt(Math.max(0,upper*upper-along*along))
 joint.copy(start).addScaledVector(axis,along).addScaledVector(pole,radius)
}

export function armChain(side,shoulder,wrist){
 const start=new Vector3(...shoulder),end=new Vector3(...wrist)
 const half=start.distanceTo(end)*.5
 const arm={side,start,end,shoulder:start.clone(),wrist:end.clone(),
   joint:new Vector3(),axis:new Vector3(),pole:new Vector3(.65*side,-.78,1.02),
   upper:Math.max(.286,half+.051),lower:Math.max(.273,half+.038)}
 solve(arm)
 return {...arm,elbow:arm.joint.clone(),
   humerus:arm.joint.clone().sub(start).normalize(),forearm:arm.joint.clone().sub(end).normalize()}
}

export function legChain(side,hip,knee,heel){
 const start=new Vector3(...hip),joint=new Vector3(...knee),end=new Vector3(...heel)
 return {side,start,joint,end,hip:start.clone(),knee:joint.clone(),axis:new Vector3(),pole:new Vector3(),
   upper:start.distanceTo(joint),lower:end.distanceTo(joint),restPole:joint.clone().sub(start),
   femur:joint.clone().sub(start).normalize(),shin:joint.clone().sub(end).normalize()}
}

// All the joints operate in bike space. Both batched finishes share one
// detached palette, also used for the projected shadow in the classic mode.
const fixed=0,pelvis=1,chest=2,head=3,grips=4,left=5,right=9,rightGrip=13
const upper=0,forearm=1,thigh=2,shin=3
function skin(mesh,fit,skeleton){
 const geometry=mesh.geometry,pos=geometry.attributes.position
 const indices=new Uint8Array(pos.count*4),weights=new Uint8Array(pos.count*4)
 function bind(i,a,b=fixed,t=0){
   const k=i*4,w=Math.round(255*clamp(t,0,1))
   indices[k]=a;indices[k+1]=b
   weights[k]=255-w;weights[k+1]=w
 }
 for(let i=0;i<pos.count;i++)bind(i,pelvis,chest,(pos.getY(i)-fit.seat-.06)/.145)
 const q=new Vector3()
 for(const {start,end,kind,lo} of mesh.userData.links){
   const side=lo<0?0:1,base=side?right:left
   const arm=fit.arms[side],leg=fit.legs[side]
   for(let i=start;i<end;i++){
     q.fromBufferAttribute(pos,i)
     // Blend across sleeves and cuffs. Keep shell, gloves, boots and pegs rigid.
     switch(kind){
       case 'helmet':bind(i,head);break
       case 'glove':bind(i,side?rightGrip:grips);break
       case 'boot':bind(i,fixed);break
       case 'upper':bind(i,base+upper,chest,1-q.distanceTo(arm.shoulder)/.116);break
       case 'forearm':bind(i,side?rightGrip:grips,base+forearm,(q.distanceTo(arm.wrist)-.105)/.105);break
       case 'thigh':bind(i,base+thigh,pelvis,1-q.distanceTo(leg.hip)/.119);break
       case 'shin':bind(i,fixed,base+shin,(q.distanceTo(leg.end)-.068)/.118);break
     }
   }
 }
 geometry.setAttribute('skinIndex',new BufferAttribute(indices,4))
 geometry.setAttribute('skinWeight',new BufferAttribute(weights,4,true))
 mesh.bindMode=DetachedBindMode
 mesh.bind(skeleton,identity)
 geometry.computeBoundingSphere()
 mesh.boundingSphere=geometry.boundingSphere.clone()
 mesh.boundingSphere.radius+=.38
}

export function riderSkeleton(rider,fit){
 const skeleton=new Skeleton(Array.from({length:rightGrip+1},()=>new Bone()))
 const hips=fit.legs[0].hip.clone().lerp(fit.legs[1].hip,.5)
 const bars=new Vector3(0,fit.bar,fit.gripZ)
 let remaining=0
 rider.traverse(mesh=>{
   if(!mesh.isSkinnedMesh)return
   skin(mesh,fit,skeleton)
   remaining++
   function release(){
     mesh.geometry.removeEventListener('dispose',release)
     if(!--remaining)skeleton.dispose()
   }
   mesh.geometry.addEventListener('dispose',release)
 })
 return {skeleton,hips,bars,body:rider.children[0],angles:new Euler(),target:new Quaternion(),delta:new Vector3(),
   scratch:new Vector3(),pivot:new Vector3()}
}

// A single rigid quaternion maps the rest segment onto the solved one.
// Normals follow the garment rotation along with the vertices.
function aim(bone,axis,rest,start,joint,scratch){
 bone.quaternion.setFromUnitVectors(axis,scratch.subVectors(joint,start).normalize())
 bone.position.copy(rest).applyQuaternion(bone.quaternion).negate().add(start)
}

function reach(fit,rig,fraction){
 const {skeleton,hips,target,delta}=rig
 const torso=skeleton.bones[chest]
 torso.quaternion.identity().slerp(target,fraction)
 torso.position.copy(hips).applyQuaternion(torso.quaternion).negate().add(hips).addScaledVector(delta,fraction)
 for(const a of fit.arms){
   a.start.copy(a.shoulder).applyQuaternion(torso.quaternion).add(torso.position)
   if(a.start.distanceTo(a.end)>a.upper+a.lower-.002)return false
 }
 return true
}

// Forward controls on cruisers leave little reserve knee flexion. Clip
// pelvis travel to the first ankle-centred reach sphere it would exit.
function limitHips(legs,delta,scratch){
 const a=delta.lengthSq()
 if(a<1e-10)return
 let scale=1
 for(const leg of legs){
   const limit=leg.upper+leg.lower-.005
   scratch.subVectors(leg.hip,leg.end)
   const b=scratch.dot(delta),c=scratch.lengthSq()-limit*limit
   if(a+2*b+c>0)scale=Math.min(scale,(Math.sqrt(Math.max(0,b*b-a*c))-b)/a)
 }
 delta.multiplyScalar(Math.max(0,scale))
}

export function poseRider(fit,rig,p,yaw,tuck){
 const {skeleton,angles,target,delta,bars,pivot,scratch}=rig
 const bones=skeleton.bones,handle=bones[grips]
 handle.quaternion.setFromAxisAngle(up,yaw)
 handle.position.copy(bars).applyQuaternion(handle.quaternion).negate().add(bars)
 for(const a of fit.arms)a.end.copy(a.wrist).applyQuaternion(handle.quaternion).add(handle.position)
 // The right cuff follows the bars until the hand reaches the pocket.
 // Solve to the new target before testing torso reach, just like steering.
 const phone=clamp(p.phone||0,0,1),lift=checkScreen(phone)
 const arm=fit.arms[1],hand=bones[rightGrip]
 if(phone){
   pivot.set(.277,.081,-.098).add(rig.hips)
   scratch.set(.019,-.032,-.385).add(arm.shoulder)
   arm.end.lerp(pivot.lerp(scratch,lift),reachPocket(phone))
 }
 carryPhone(rig,rig.body,arm.end,phone,0,true)

 const lean=clamp(p.lean||0,-1.35,1.35)
 const roll=clamp(p.riderLean??lean*.23,-.32,.32)
 const load=clamp((p.acceleration||0)/14,-1,1)
 const suspension=clamp((p.frontTravel||0)+(p.rearTravel||0),-.08,.13)
 target.setFromEuler(angles.set(tuck,0,roll,'ZXY'))
 delta.set(-roll*.19,Math.max(0,suspension)*.23+Math.abs(roll)*.025,load*.013)
 limitHips(fit.legs,delta,scratch)
 // Limit the entire torso along the shortest rotation arc at extreme reach.
 // Neither arm may stretch or pull just one shoulder away from the jacket.
 let blend=1
 if(!reach(fit,rig,1)){
   let lo=0,hi=1
   for(let i=0;i<9;i++){
     const mid=(lo+hi)*.5
     if(reach(fit,rig,mid))lo=mid
     else hi=mid
   }
   blend=lo;reach(fit,rig,blend)
 }
 const shift=bones[pelvis].position.copy(delta).multiplyScalar(blend)
 const torso=bones[chest],helmet=bones[head]
 const gaze=clamp(lean*.37+(p.yawRate||0)*.15+yaw*.57,-.53,.53)
 // Counter-roll the helmet and look through the turn. Keep the neck socket
 // attached to the moving jacket even while braking or lifting the front.
 pivot.copy(fit.head).applyQuaternion(torso.quaternion).add(torso.position)
 helmet.quaternion.setFromEuler(angles.set(.45*tuck*blend-.44*clamp(p.tilt||0,-.46,.86)-.18*lift,gaze-.29*lift,-lean*.39,'YXZ'))
 helmet.position.copy(fit.head).applyQuaternion(helmet.quaternion).negate().add(pivot)
 for(let i=0;i<2;i++){
   const a=fit.arms[i],leg=fit.legs[i],base=i?right:left
   a.pole.set(.65*a.side-.55*yaw,-.78,1.02)
   solve(a)
   aim(bones[base+upper],a.humerus,a.shoulder,a.start,a.joint,scratch)
   aim(bones[base+forearm],a.forearm,a.wrist,a.end,a.joint,scratch)
   if(i){
     hand.quaternion.copy(handle.quaternion)
     if(phone)hand.quaternion.slerp(bones[base+forearm].quaternion,reachPocket(phone))
     hand.position.copy(a.wrist).applyQuaternion(hand.quaternion).negate().add(a.end)
   }

   // The ankle stays planted on its own footrest as the hips move. Open
   // only the inside knee, using the bike's tailored rest bend as the pole.
   leg.start.copy(leg.hip).add(shift)
   leg.pole.copy(leg.restPole)
   leg.pole.x+=leg.side*.138*clamp(-lean*leg.side,0,1)
   solve(leg)
   aim(bones[base+thigh],leg.femur,leg.hip,leg.start,leg.joint,scratch)
   aim(bones[base+shin],leg.shin,leg.end,leg.end,leg.joint,scratch)
 }
 for(let i=1;i<bones.length;i++)bones[i].updateMatrixWorld()
}
