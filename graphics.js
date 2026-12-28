import * as T from 'three'
import {reachBars} from './armIK.js'
export const presets=[.65,1,1.25,1.65]
export function detectPreset(){
 const mobile=matchMedia('(pointer:coarse)').matches
 const cores=navigator.hardwareConcurrency||4,ram=navigator.deviceMemory||4
 return cores<=3||ram<3?0:mobile||cores<8||ram<6?1:2
}
// Ignore single stalls during scene compilation. Reduce pixel cost promptly
// on sustained overload, restore detail conservatively and do not chase
// 60 fps on a display delivering a stable 30 Hz cadence.
export function frameBudget(){
 let level,scale=1,elapsed=0,frames=0,late=0,cooldown=.6,steady=0
 return (quality,adaptive,dt)=>{
   if(level!==quality||!adaptive){
     level=quality;scale=1;elapsed=frames=late=steady=0;cooldown=.6
   }
   if(!adaptive||dt<=0)return scale
   if(cooldown>0){cooldown-=dt;return scale}
   elapsed+=dt;frames++
   if(dt>.038)late++
   if(Math.abs(dt-1/30)<.0018)steady++
   if(elapsed<(scale===1||late>frames*.14?.88:1.8))return scale
   const fps=frames/elapsed
   let next=scale
   if(fps<27||late>frames*.19)next=Math.max(.56,scale-.15)
   else if(fps<44&&steady<frames*.82&&scale>.68)next=Math.max(.68,scale-.075)
   else if(fps>56&&late===0)next=Math.min(1,scale+.05)
   if(next!==scale){cooldown=next<scale?.45:1.9;scale=next}
   elapsed=frames=late=steady=0
   return scale
 }
}
const budget=frameBudget()
let renderer
export function graphics(){
 if(renderer)return renderer
 renderer=new T.WebGLRenderer({antialias:true,stencil:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const canvas=renderer.domElement
 document.body.prepend(canvas)
 const resize=()=>renderer.setSize(innerWidth,innerHeight)
 window.addEventListener('resize',resize)
 resize()
 for(const name of ['webglcontextlost','webglcontextrestored'])canvas.addEventListener(name,e=>{
   e.preventDefault()
   window.dispatchEvent(new CustomEvent('sandala-context',{detail:name==='webglcontextlost'}))
 })
 return renderer
}
export function resolution(save,dt=0){
 if(!renderer)return
 const scale=budget(save.quality,save.adaptive,dt)
 const maxPixels=[1.1,1.9,3.1,5.5][save.graphics]*1e6
 const limit=Math.sqrt(maxPixels/(innerWidth*innerHeight))
 const ratio=Math.max(.4,Math.min(limit,devicePixelRatio||1,save.quality)*scale)
 if(Math.abs(renderer.getPixelRatio()-ratio)>.005)renderer.setPixelRatio(ratio)
}
// Record the moving part of each batched finish while building the bike.
// Positions remain shared with the shadow mesh. Two relative morph targets
// let the GPU move the working ends without rebuilding a mesh on every tick.
export function markLink(...layers){
 const size=part=>(part.vertices||part.xyz).length/3
 const starts=layers.map(size)
 return (kind,lo=0,hi=1)=>layers.forEach((part,i)=>{
   const end=size(part)
   if(end>starts[i]){
     part.links??=[]
     part.links.push({start:starts[i],end,kind,lo,hi})
     starts[i]=end
   }
 })
}
const saturate=v=>Math.min(1,Math.max(0,v))
const stroke=.08
function morph(mesh,channels){
 const geometry=mesh.geometry
 geometry.morphAttributes.position=channels.map(array=>new T.BufferAttribute(array,3))
 geometry.morphTargetsRelative=true
 mesh.updateMorphTargets()
}

// Imported bikes have merged body finishes. Use small local envelopes around
// the wheel hubs so the steering head, seat and upper fairing stay rigid.
function fitLinks(mesh,rig,imported){
 const pos=mesh.geometry.attributes.position
 let fork,arm,sine,turn
 const {gripZ,bar,reach}=rig.fit
 function grip(i,t){
   sine??=new Float32Array(pos.count*3)
   turn??=new Float32Array(pos.count*3)
   const k=i*3,x=pos.getX(i)*t,z=(pos.getZ(i)-gripZ)*t
   sine[k]=z;sine[k+2]=-x
   turn[k]=x;turn[k+2]=z
 }
 function weight(i,front,t){
   if(t<=0)return
   const channel=front?(fork??=new Float32Array(pos.count*3)):(arm??=new Float32Array(pos.count*3))
   channel[3*i+1]=stroke*t
   channel[3*i+2]=stroke*t*(front?rig.rake:rig.rearSlope)
 }
 if(imported){
   for(let i=0;i<pos.count;i++){
     const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i)
     if(x>.18){
       const distance=Math.hypot(x-reach,y-bar,z-gripZ)
       if(distance<.145)grip(i,saturate((.145-distance)/.061))
       continue
     }
     const f=y-rig.front,d=z+rig.base
     if(Math.abs(d)<.317&&f<.412){
       const leg=Math.abs(d-f*rig.rake)<.068&&x>.035
       const guard=Math.hypot(f,d)<rig.front+.098&&x<.115
       const hub=Math.hypot(f,d)<.173
       if(leg||guard||hub)weight(i,true,leg?saturate((.36-f)/.18):1)
     }else if(z>-.61&&z<.22&&y<.64){
       const mount=rig.rear-z*rig.rearSlope
       const offset=Math.abs(y-mount)
       if(offset<.16)weight(i,false,saturate(1+z/rig.arm)*saturate((.16-offset)/.035))
     }
   }
 }else for(const {start,end,kind,lo,hi} of mesh.userData.links||[]){
   for(let i=start;i<end;i++){
     const y=pos.getY(i),z=pos.getZ(i)
     if(kind==='axle')weight(i,true,1)
     if(kind==='fork')weight(i,true,saturate((hi-y)/(hi-lo)))
     if(kind==='arm')weight(i,false,saturate(1+z/rig.arm))
     if(kind==='shock')weight(i,false,saturate((hi-y)/(hi-lo))*saturate(1+z/rig.arm))
     if(kind==='grip')grip(i,1)
   }
 }
 if(!fork&&!arm&&!sine)return
 const channels=[fork,arm,sine,turn].filter(Boolean)
 morph(mesh,channels)
 rig.links.push({weights:mesh.morphTargetInfluences,front:!!fork,rear:!!arm,grip:sine?channels.length-2:-1})
}

function fitPilot(mesh,fit){
 const pos=mesh.geometry.attributes.position
 const lateral=new Float32Array(pos.count*3),vertical=new Float32Array(pos.count*3),tuck=new Float32Array(pos.count*3)
 // The core rotates around the hips. Blend down the thighs to the pegs.
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
   const grip=Math.hypot(Math.abs(x)-fit.reach,y-fit.bar,z-fit.gripZ)
   const amount=saturate((grip-.11)/.17)*saturate((y-fit.seat+.025)/.19)
   const dy=y-fit.seat-.075
   lateral[i*3]=-amount*dy; lateral[i*3+1]=amount*x
   vertical[i*3]=amount*x; vertical[i*3+1]=amount*dy
   tuck[i*3+1]=-amount*(z+.47)
   tuck[i*3+2]=amount*dy
 }
 // Bake linear skinning weights once into the existing GPU morph stream.
 // Each elbow needs three translation channels, both grips share a yaw.
 const elbows=Array.from({length:6},()=>new Float32Array(pos.count*3))
 const sine=new Float32Array(pos.count*3),turn=new Float32Array(pos.count*3)
 for(const {start,end,kind,lo} of mesh.userData.links||[]){
   const side=lo<0?0:1
   const {shoulder,elbow,wrist,upper,lower}=fit.arms[side]
   const top=kind==='upper'
   const origin=top?shoulder:wrist,length=top?upper:lower
   const direction=elbow.clone().sub(origin).normalize()
   for(let i=start;i<end;i++){
     const k=i*3,x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
     const along=(x-origin.x)*direction.x+(y-origin.y)*direction.y+(z-origin.z)*direction.z
     const moving=kind==='glove'?0:saturate(top?along/length:(along-.104)/(length-.104))
     for(let d=0;d<3;d++){
       elbows[side*3+d][k+d]=moving
       const blend=top?1-moving:0
       lateral[k+d]*=blend;vertical[k+d]*=blend;tuck[k+d]*=blend
     }
     if(!top){
       const w=1-moving
       sine[k]=(z-fit.gripZ)*w;sine[k+2]=-x*w
       turn[k]=x*w;turn[k+2]=(z-fit.gripZ)*w
     }
   }
 }
 morph(mesh,[lateral,vertical,tuck,...elbows,sine,turn])
 return mesh.morphTargetInfluences
}
export function rigBike(model,rake,arm,imported=false){
 if(!model.rider)return model
 const [rear,front]=model.wheels
 const rig=model.rig={rake,arm,base:-front.position.z,rear:rear.userData.radius,front:front.userData.radius,
   rearSlope:(.447-rear.userData.radius)/arm,fit:model.rider.userData.fit,links:[],pilot:[]}
 for(const child of model.g.children){
   if(child.isMesh&&!model.wheels.includes(child)&&!child.material.isMeshBasicMaterial)fitLinks(child,rig,imported)
 }
 model.rider.traverse(child=>{
   if(child.isMesh)rig.pilot.push(fitPilot(child,model.rider.userData.fit))
 })
 return model
}

// p.frontSpin and p.rearSpin are signed tread travel in metres. Each wheel
// has its own radius, so the same road speed may imply different RPM.
export function pose(model,p){
 const {g,wheels,rig}=model,back=p.rearTravel||0,front=p.frontTravel||0
 const [r,f]=wheels,lean=p.lean||0,bank=Math.cos(lean),grade=p.pitch||0
 const steer=p.forkYaw??(p.steer||0)*Math.min(.29,1.5/(5+Math.abs(p.v||0)))
 if(rig){
   const yaw=Math.max(-.19,Math.min(.19,steer)),sine=Math.sin(yaw),turn=Math.cos(yaw)-1
   if(model.arms){
     model.arms.rotation.y=yaw
     model.arms.position.set(-sine*rig.fit.gripZ,0,-turn*rig.fit.gripZ)
   }
   f.position.z=-rig.base+rig.rake*front
   r.position.z=rig.rearSlope*back
   for(const link of rig.links){
     if(link.front)link.weights[0]=front/stroke
     if(link.rear)link.weights[link.front?1:0]=back/stroke
     if(link.grip>=0){link.weights[link.grip]=sine;link.weights[link.grip+1]=turn}
   }
   const angle=p.riderLean??lean*.23
   const tuck=Math.min(.1,Math.max(-.14,-.004*(p.acceleration||0)-.0014*Math.abs(p.v||0)-.5*Math.max(0,front+back)))
   const roll=Math.sin(angle),cosine=Math.cos(angle)-1
   const blend=reachBars(rig.fit,roll,cosine,tuck,yaw,sine,turn)
   for(const weights of rig.pilot){
     weights[0]=roll*blend;weights[1]=cosine*blend;weights[2]=tuck*blend
     for(let i=0;i<2;i++){
       const {elbow,joint}=rig.fit.arms[i],k=3+i*3
       weights[k]=joint.x-elbow.x;weights[k+1]=joint.y-elbow.y;weights[k+2]=joint.z-elbow.z
     }
     weights[9]=sine;weights[10]=turn
   }
 }
 r.position.y=r.userData.radius+back
 f.position.y=f.userData.radius+front
 const delta=(p.tilt||0)+Math.atan2((back-front)*bank,r.position.z-f.position.z)
 g.rotation.set(grade+delta,p.a||0,lean,'YXZ')
 // Rotate around the tyre still touching the surface during either a
 // wheelie or a stoppie. The tyre shoulders add clearance at high camber.
 const c=Math.cos(delta),s=Math.sin(delta)
 const rearLift=(r.userData.radius-r.position.y*c)*bank+r.position.z*s
 const frontLift=(f.userData.radius-f.position.y*c)*bank+f.position.z*s
 g.position.y+=(Math.max(rearLift,frontLift)+.052*(1-bank))/Math.max(.5,Math.cos(grade))
 r.rotation.x=-(p.rearSpin??p.distance??0)/r.userData.radius
 f.rotation.set(-(p.frontSpin??p.distance??0)/f.userData.radius,steer,0,'YXZ')
}
