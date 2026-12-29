import * as T from 'three'
import {attachRider} from './bike.js'
import {riderSkeleton,poseRider} from './armIK.js'
import {Parts,alloy,rubber,trim,ice,black,pair} from './marketParts.js'

const tau=Math.PI*2
const red=0xdb2227

// Two extra ankle transforms let the existing player kit follow the cranks.
// Keep the original bind pose and solve hips/knees against each moving pedal.
function pedals(rider,kick,offset){
 const fit=rider.userData.fit,rig=riderSkeleton(rider,fit)
 const {skeleton}=rig
 const firstPedal=skeleton.bones.length
 const feet=[new T.Bone(),new T.Bone()]
 skeleton.bones.push(...feet)
 skeleton.boneInverses.push(new T.Matrix4(),new T.Matrix4())
 skeleton.init()
 rider.traverse(mesh=>{
   if(!mesh.isSkinnedMesh)return
   const attr=mesh.geometry.attributes.skinIndex
   for(const {kind,lo,start,end} of mesh.userData.links){
     const index=firstPedal+(lo<0?0:1)
     if(kind!=='shin'&&kind!=='boot')continue
     for(let i=start;i<end;i++){
       // Skin slot X is the fixed boot anchor on boots and shins. Slot Y
       // carries the solved lower leg and must retain its original index.
       attr.setX(i,index)
     }
   }
 })
 const rest=fit.legs.map(leg=>leg.end.clone())
 return angle=>{
   for(const [i,leg] of fit.legs.entries()){
     const s=leg.side
     if(kick)leg.end.set(s*.049,.25,s*.117-offset+.076)
     else leg.end.set(s*.145,.421+s*.154*Math.cos(angle),.142-offset+s*.154*Math.sin(angle))
     feet[i].position.subVectors(leg.end,rest[i])
   }
   poseRider(fit,rig,{},0,kick?.36:0)
   for(const [i,leg] of fit.legs.entries()){
     const bone=skeleton.bones[i?12:8]
     bone.position.copy(rest[i]).applyQuaternion(bone.quaternion).negate().add(leg.end)
     bone.updateMatrixWorld()
     feet[i].updateMatrixWorld()
   }
 }
}

function cycleWheel(root,r,z,kick,electric,low){
 const p=new Parts(),thickness=kick?.034:electric?.033:.027
 const hub=kick?.083:electric&&z>0?.091:.032
 const center=[0,0,0],segments=low?20:40
 p.ring(rubber,center,r-thickness,thickness,'x',segments)
 p.ring(trim,center,r-2*thickness,.015,'x',segments)
 for(const side of pair){
   p.ring(alloy,[side*.014,0,0],r-2*thickness,.003,'x',segments)
   if(!low)p.ring(0x615a4f,[side*thickness*.952,0,0],r-thickness*.82,.003,'x',segments)
 }
 p.pipe(black,[-.042,0,0],[.042,0,0],hub,hub,segments)
 if(!kick){
   const spokes=low?12:28
   for(let i=0;i<spokes;i++){
     const a=tau*i/spokes,b=a+(i%2?.37:-.37),outer=r-2*thickness
     p.pipe(alloy,[i%2?.033:-.033,hub*.87*Math.cos(b),hub*.87*Math.sin(b)],
        [0,outer*Math.cos(a),outer*Math.sin(a)],.0016,.0016,4)
   }
   if(!low){
     p.pipe(alloy,[-.048,0,0],[-.044,0,0],.084,.084,28)
     for(let i=0;i<10;i++){
       const y=.064*Math.sin(tau*i/10),d=.064*Math.cos(tau*i/10)
       p.pipe(trim,[-.049,y,d],[-.046,y,d],.012,.012,6)
     }
     if(z>0)for(let i=0;i<5;i++)p.pipe(alloy,[.042+i*.005,0,0],[.045+i*.005,0,0],.061-i*.007,.061-i*.007,20)
   }
 }
 p.pipe(alloy,[-.073,0,0],[.073,0,0],.012,.012)
 const wheel=p.finish(root,'Spoked wheel')
 wheel.position.set(0,r,z)
 wheel.rotation.order='YXZ'
 wheel.userData.radius=r
 root.userData.wheels.push(wheel)
}

function bicycle(frame,data,group,paint,seat,bar,grip,low){
 const {radius:r,shape}=data,electric=shape==='ebike',d=electric?.526:.555
 const a=[0,.312,.068],b=[0,.72,.19],c=[0,.708,-.409]
 frame.pipe(paint,a,b,.025,.018)
 frame.pipe(alloy,b,[0,seat,.239],.015)
 frame.pipe(paint,c,[0,bar-.097,grip+.025],.029)
 frame.pipe(paint,a,c,electric?.048:.035,.029)
 if(!electric){
   frame.pipe(paint,b,[0,bar-.119,grip+.028],.02,.025)
   frame.pipe(ice,[0,.517,-.178],[0,.549,-.216],.035,.034)
 }else{
   frame.pad(trim,[0,.516,.194],.052,.196,.054,.146)
   frame.pad(black,[0,.683,.22],.061,.034,.06,.146)
   frame.pad(paint,[0,.406,-.053],.053,.046,.087,-.612)
   frame.pipe(alloy,[0,.446,-.119],[0,.478,-.153],.046,.046)
   for(const s of pair){
     frame.pipe(trim,[s*.069,r,d],[s*.092,.596,d+.11],.009)
     frame.pipe(trim,[s*.064,.641,.18],[s*.092,.596,d+.11],.009)
   }
   frame.pad(trim,[0,.606,d],.11,.016,.18)
   for(let i=0;i<5;i++)frame.pipe(alloy,[-.089,.621,d-.133+i*.065],[.089,.621,d-.133+i*.065],.003)
 }
 for(const s of pair){
   const dropout=[s*.073,r,d],fork=[s*.065,r,-d],crown=[s*.065,.71,-.436]
   frame.pipe(paint,dropout,a,.012,.018)
   frame.pipe(paint,dropout,b,.01,.014)
   frame.pipe(alloy,fork,crown,.016)
   frame.pipe(trim,fork,[s*.065,r+.218,-d+.062],.022)
   for(let k=0;k<3;k++)frame.pipe(k===1?ice:paint,[s*.065,r+.1+k*.015,-d+.029+k*.004],[s*.065,r+.115+k*.015,-d+.033+k*.004],.0226)
   frame.pipe(trim,crown,c,.02,.025)
   frame.pad(rubber,[s*.034,seat,.261],.056,.031,.084,0,.76)
   frame.pad(trim,[-.058,r+.041,s*d-.063],.021,.026,.035)
 }
 frame.pad(rubber,[0,seat-.004,.189],.034,.023,.095,-.08,.56)
 frame.pipe(trim,[-.104,.312,.068],[.104,.312,.068],.031)
 frame.ring(alloy,[.072,.312,.068],.091,.009)
 for(const s of pair)frame.pipe(trim,[.072,r+s*.038,d],[.072,.312+s*.089,.068],.004)
 if(!low){
   frame.pipe(trim,[.063,r,d+.02],[.065,r-.078,d-.044],.013)
   frame.pipe(trim,[.065,r-.078,d-.044],[.065,r-.09,d-.077],.018)
 }
 const drive=new Parts()
 for(const s of pair){
   drive.pipe(alloy,[s*.095,0,0],[s*.095,s*.154,0],.016,.011)
   drive.pipe(black,[s*.092,s*.154,0],[s*.194,s*.154,0],.015)
   drive.pipe(ice,[.073,0,0],[.073,s*.087,0],.009)
   drive.pipe(ice,[.073,0,0],[.073,0,s*.087],.009)
 }
 const cranks=drive.finish(group,'Pedal assembly')
 cranks.position.set(...a)
 return cranks
}

export function buildCycle(group,paint,low,options){
 const data=group.userData,kick=data.shape==='kick',electric=data.shape==='ebike'
 const r=data.radius=kick?.127:electric?.254:.349
 const d=kick?.452:electric?.526:.555,seat=kick?.882:.903
 const grip=kick?-.354:-.426,bar=kick?1.164:electric?1.08:1.019
 const reach=kick?.202:.263,offset=kick?.593:.721
 const frame=new Parts()
 let drive
 if(!kick)drive=bicycle(frame,data,group,paint,seat,bar,grip,low)
 else{
   frame.pad(paint,[0,.127,.032],.095,.034,.343,0,.45)
   frame.pad(black,[0,.159,.032],.086,.009,.304,0,.36)
   for(const s of pair){
     frame.pipe(trim,[s*.05,r,d],[s*.05,.127,d-.213],.021)
     frame.pipe(trim,[s*.052,r,-d],[s*.052,.34,-.412],.019)
     frame.pipe(alloy,[s*.052,.197,-d+.012],[s*.052,.269,-d+.025],.021)
     frame.pipe(paint,[s*.052,.291,-.421],[0,.336,-.412],.019)
     frame.pipe(ice,[s*.094,.133,.199],[s*.094,.133,.29],.005)
   }
   frame.pipe(paint,[0,.121,-.257],[0,.31,-.423],.043,.035)
   frame.pipe(paint,[0,.307,-.421],[0,bar,grip],.034,.021)
   frame.pipe(trim,[0,.306,-.421],[0,.481,-.406],.038,.036)
   frame.pipe(red,[0,.41,-.414],[0,.427,-.414],.039)
 }
 if(electric||kick){
   for(const s of pair){
     const guard=Array.from({length:14},(_,i)=>{
       const a=(i/13-.5)*2.46
       return [0,r+(r+.037)*Math.cos(a),s*d+(r+.037)*Math.sin(a)]
     })
     frame.line(trim,guard,.025)
   }
 }
 frame.pipe(trim,[0,bar-.119,grip+.028],[0,bar,grip],.018)
 frame.pipe(alloy,[-reach,bar,grip],[reach,bar,grip],.014)
 frame.pad(trim,[0,bar+.01,grip],.037,.021,.055,-.19)
 frame.pad(0x4f9ea7,[0,bar+.031,grip],.029,.004,.035,-.19)
 for(const s of pair){
   frame.pipe(rubber,[s*(reach-.058),bar,grip],[s*(reach+.059),bar,grip],.022)
   frame.line(alloy,[[s*(reach-.062),bar,grip],[s*(reach-.012),bar-.027,grip-.062],[s*(reach+.053),bar-.047,grip-.052]],.006)
   if(!low)frame.line(black,[[s*(reach-.064),bar,grip],[s*.102,bar-.059,grip-.087],[s*.065,bar-.212,grip-.116],[0,bar-.271,grip]],.0034)
   cycleWheel(group,r,s*d,kick,electric,low)
 }
 frame.finish(group,'Frame')
 const lamp=(ink,point)=>{
   const p=new Parts()
   p.pad(ink,point,.032,.022,.022,0,.47,10)
   return p.finish(group,'Light',{emissive:ink}).material
 }
 data.lights={front:lamp(ice,[0,bar-.041,grip-.032]),rear:lamp(red,kick?[0,.234,.574]:electric?[0,.596,.708]:[0,.799,.243])}
 data.eye.set(0,seat+.656,grip+.28)
 let advance
 function mount(){
   data.rider=attachRider(group,paint,options.helmet??0,options.suit??4,{seat,bar,gripZ:grip-offset,reach})
   data.rider.position.z=offset
   advance=pedals(data.rider,kick,offset)
 }
 let angle=0
 data.move=({speed,brake,dt,lights,rider})=>{
   data.lights.front.emissiveIntensity=lights?1.8:.1
   data.lights.rear.emissiveIntensity=brake?3:.24
   if(rider&&!data.rider)mount()
   if(!data.rider)return
   if(rider!==undefined)data.rider.visible=rider
   if(!data.rider.visible)return
   angle=(angle-Math.min(10,Math.max(-4,speed/(r*2.7)))*dt)%tau
   if(drive)drive.rotation.x=angle
   advance(angle)
 }
 data.move({speed:0,dt:0,rider:!!options.rider})
}
