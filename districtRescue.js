import {gap,lengthOf,onLine} from './wayfinding.js'
import {policeVehicle} from './policeVehicle.js'

// Simulate the last visible portion of a hospital dispatch. Vehicles follow
// the road graph. An isolated crash or obstructed arrival uses assisted
// recovery instead of drawing a vehicle moving through buildings.
export function districtRescue(scene,net,height,hospital,blocked,t){
 let response,model
 function dispatch(p){
   if(response||!hospital)return
   const h=hospital.stop
   const to=net.project(p.x,p.z)
   const path=to&&net.route(h.x,h.z,to)
   const line=path?.points||[],length=lengthOf(line)
   response={time:0,line,length,d:Math.max(0,length-72),remaining:0}
   if(length>8&&to.distance<16)model??=policeVehicle(scene,height,true)
   else response.line=[]
 }
 function update(p,dt,reduced){
   if(!response)return false
   const r=response
   r.time+=dt
   if(r.line.length){
     const end=r.length-5
     const v=Math.min(14,Math.max(2,(end-r.d)*1.55))
     for(let left=dt;left>0&&r.d<end;left-=.02){
       const d=Math.min(end,r.d+v*Math.min(left,.02)),point=onLine(r.line,d)
       if(gap(point,p)<4.6||blocked(point.x,point.z,1.1))break
       r.d=d
     }
     const unit=onLine(r.line,r.d)
     if(!blocked(unit.x,unit.z,1.1)){
       r.remaining=Math.round(gap(unit,p))
       model.update({...unit,v:r.d>=end?0:v},r.time,reduced)
       p.siren=.9*Math.max(0,1-r.remaining/92)
       p.sirenPan=Math.max(-1,Math.min(1,((unit.x-p.x)*Math.cos(p.a)-(unit.z-p.z)*Math.sin(p.a))/Math.max(4,r.remaining)))
     }else model.hide()
     if(r.time<10&&(r.d<end||r.time<2.4))return false
   }else if(r.time<3)return false
   response=null;model?.hide();p.siren=p.sirenPan=0
   return true
 }
 return {dispatch,update,get active(){return !!response},
   hud:()=>response?.remaining?t('إسعاف ','Ambulance ')+response.remaining+t(' م',' m'):t('نقل إلى الطوارئ','Emergency transfer'),
   dispose(){model?.dispose()}}
}
