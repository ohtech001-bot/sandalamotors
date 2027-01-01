import {transfer} from './phoneData.js'
import {gap,onLine,onMap} from './wayfinding.js'
import {islandBlocked} from './villageRoads.js'
import {policeVehicle} from './policeVehicle.js'

// Fictional game rules. Only hitting a person, a car or a patrol car starts a
// pursuit. Walls, trees, rocks and street furniture never do. The alert is a
// decimal from 1 to 5, so the next star fills up while the rider flees.
// All timers use simulation seconds.
const offence={person:.9,police:.6,car:.5}
export const pursuitRules={
 units:[0,1,2,3,4,5],speed:[0,15,18.5,22,25.5,29],
 escape:[0,7,9,11,13,15],fines:[0,60,120,200,300,450]
}
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const stopSeconds=2.5
export function createPatrol(scene,geo,net,habitat,height,{save,toast,t,sync,onChange}){
 const units=[],models=[],hits=new Map()
 let alert=0,time=0,cooldown=0,dispatch=0,lost=0,stopped=0,nearest=Infinity,rider,search=0
 // Units only know where the rider was last seen.
 let trace=null,hidden=false
 const level=()=>Math.min(5,Math.floor(alert+1e-6))
 const escapeSeconds=()=>pursuitRules.escape[level()]

 function raise(amount){
   const prev=level()
   alert=prev?Math.min(5,alert+amount):1
   const now=level()
   if(now>prev){
     toast(prev?t('تصاعدت المطاردة','Pursuit escalated')+'  '+'★'.repeat(now):
       t('الشرطة تلاحقك · اهرب أو توقّف','Police pursuit · Escape or pull over'))
     onChange?.(prev?'star':'start',now)
   }
 }
 function incident(kind,speed){
   const weight=offence[kind],v=Math.abs(speed)
   if(!weight||!Number.isFinite(v)||v<(kind==='person'?.35:1.4)||cooldown>0||time<hits.get(kind))return
   hits.set(kind,time+1.2)
   raise(weight+Math.min(.35,v*.014))
   lost=0;hidden=false
   if(rider)trace={x:rider.x,z:rider.z}
 }
 function clear(){
   units.length=0
   for(const m of models)m.hide()
   if(rider)rider.siren=rider.sirenPan=rider.wanted=0
   alert=lost=stopped=dispatch=search=0
   nearest=Infinity;trace=null;hidden=false;hits.clear()
 }
 function finish(caught){
   const stars=level(),fine=Math.min(save.cash,pursuitRules.fines[stars])
   clear()
   cooldown=caught?7:4
   if(!caught){
     toast(t('أفلتّ من الشرطة · قُد بحذر','You lost the police · Ride safely'))
     onChange?.('escaped',stars);return
   }
   transfer(save,-fine,'fine')
   save.incidents??={stops:0,fines:0}
   save.incidents.stops++;save.incidents.fines+=fine
   sync()
   toast(t('أوقفتك الشرطة · الغرامة ','Stopped by patrol · Fine ')+fine+' ₪')
   onChange?.('caught',stars,fine)
 }
 function safe(x,z){
   return onMap(geo,x,z,1)&&!islandBlocked(geo.village.circles,x,z)&&
     !habitat.blocked(x,z,.94)&&!habitat.sanctuary(x,z,.98)
 }
 // Even slots join from behind, odd ones cut in from ahead. From four stars
 // one car ahead closes half the street and leaves the other half open.
 function spawn(p,target){
   const slot=units.length,ahead=slot%2===1,roadblock=ahead&&level()>=4&&!units.some(u=>u.block)
   const d=ahead?(roadblock?96:57):-78
   const x=p.x-d*Math.sin(p.a),z=p.z-d*Math.cos(p.a)
   const candidates=[]
   for(const edge of net.segments){
     if(edge.a.island!==target.edge.a.island||edge.r<(roadblock?2.9:1.25))continue
     const q=net.project(x,z,[edge]),range=gap(q,p)
     if(range<(roadblock?62:36)||range>125||units.some(u=>gap(u,q)<32))continue
     const score=q.distance+Math.abs(range-Math.abs(d))*.45+(edge.road.surface==='asphalt'?0:14)
     candidates.push({q,score})
   }
   candidates.sort((a,b)=>a.score-b.score)
   for(const {q} of candidates.slice(0,14)){
     if(!safe(q.x,q.z))continue
     const path=net.route(q.x,q.z,target)
     if(!path||path.meters<22||path.meters>225)continue
     const id=models.findIndex((m,i)=>!units.some(u=>u.id===i)),free=id<0?models.length:id
     if(scene&&!models[free])models[free]=policeVehicle(scene,height)
     else if(!scene)models[free]??={hide(){},update(){},dispose(){}}
     const a=onLine(path.points,.1).a,unit={id:free,x:q.x,z:q.z,a,v:8,d:0,path,refresh:.38,visible:false,look:0}
     if(roadblock){
       const shift=q.edge.r*.42,bx=q.x+Math.cos(a)*shift,bz=q.z-Math.sin(a)*shift
       if(safe(bx,bz))Object.assign(unit,{x:bx,z:bz,a:a+Math.PI/2-.22,v:0,block:true,near:Infinity})
     }
     units.push(unit)
     return
   }
 }
 function move(unit,dt,p){
   const path=unit.path
   if(!path||unit.block)return
   const end=path.meters-unit.d
   if(end<.01)return
   const forward=onLine(path.points,unit.d+Math.min(end,1.5))
   const bend=onLine(path.points,unit.d+Math.min(end,4+unit.v*.66))
   const paved=net.contact(unit.x,unit.z)?.edge.road.surface==='asphalt'
   const pace=pursuitRules.speed[level()]*(hidden?.62:1)
   const limit=paved?pace:Math.min(pace,13)
   const turn=1-Math.cos(forward.a-bend.a)
   const speed=Math.min(limit/(1+turn*1.55),Math.sqrt(Math.max(0,(end-2.9)*18)))
   unit.v+=clamp(speed-unit.v,-13*dt,(6+level())*dt)
   const d=Math.min(path.meters,unit.d+unit.v*dt)
   const next=onLine(path.points,d)
   const angle=next.a-unit.a
   unit.a+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-3*dt,3*dt)
   if(gap(next,p)<3.2||units.some(other=>unit!==other&&gap(next,other)<4.25)||!safe(next.x,next.z)){
     unit.v=0;return
   }
   unit.d=d;unit.x=next.x;unit.z=next.z
 }
 function visible(u,p,dist){
   if(dist>105+level()*10)return false
   for(let d=1.4;d<dist;d+=1.4){
     if(habitat.blocked(u.x+(p.x-u.x)*d/dist,u.z+(p.z-u.z)*d/dist,.17))return false
   }
   return true
 }
 // Out of sight, each car checks a different street around the last sighting.
 function searchGoal(u){
   const a=u.id*2.4+Math.floor(search/5)*1.9,r=24+12*(search/4%4)+u.id*6
   return net.project(trace.x+Math.cos(a)*r,trace.z+Math.sin(a)*r)
 }
 function update(p,dt,options,parked){
   rider=p;p.siren=p.sirenPan=0;p.wanted=level();time+=dt
   cooldown=Math.max(0,cooldown-dt)
   if(!alert)return
   const v=parked?0:Math.abs(p.v)
   const street=net.contact(p.x,p.z,p.a)
   trace??={x:p.x,z:p.z}

   const wanted=pursuitRules.units[level()]
   const send=units.length<wanted&&(dispatch-=dt)<=0
   const repath=units.some(unit=>unit.refresh<=dt&&!unit.block)
   const target=(send||repath)&&(hidden?net.project(trace.x,trace.z):street||net.project(p.x,p.z))
   if(send&&target){const before=units.length;spawn(p,target);dispatch=units.length>before?1.9:1.2}
   nearest=Infinity
   let seen=false,close=false,planned=false
   for(const [i,u] of units.entries()){
     u.refresh-=dt
     // At most one new route per frame keeps phones smooth.
     if(u.refresh<=0&&!u.block&&!planned){
       planned=true
       let goal=target||net.project(p.x,p.z)
       if(hidden&&search>2)goal=searchGoal(u)
       else if(!hidden&&i%2&&v>5&&street){
         const lead=Math.min(13,v*.64)*Math.sign(p.v)
         goal=net.contact(p.x-lead*Math.sin(p.a),p.z-lead*Math.cos(p.a),p.a)||goal
       }
       u.path=goal&&net.route(u.x,u.z,goal)
       u.d=0;u.refresh=(hidden?1.6:.42)+i*.1
     }
     // Substeps protect building and rider clearance on slow devices.
     for(let left=dt;left>0;left-=.035)move(u,Math.min(left,.035),p)
     models[u.id]?.update(u,time+i*.4,options.reduceMotion)
     const dist=gap(u,p)
     if(u.block){
       // The roadblock joins the chase once the rider has slipped past.
       u.near=Math.min(u.near,dist)
       if(u.near<34&&dist>u.near+9||dist>150){u.block=false;u.refresh=0;u.v=0}
     }
     if((u.look-=dt)<=0||dist<10){u.visible=visible(u,p,dist);u.look=.18+.02*i}
     // A car left far behind leaves the scene and another is sent closer.
     if(dist>190&&!u.visible)u.gone=true
     seen||=u.visible
     // Parked at the end of its route, the crew walks the last stretch to a
    // rider who has stopped off the street in plain sight.
    const arrived=!!u.path&&!u.block&&u.v<.5&&u.path.meters-u.d<3.3
    close||=u.visible&&(dist<7.5||arrived&&dist<34)
     nearest=Math.min(nearest,dist)
     const gain=clamp(1-dist/140,0,1)*(u.visible?1:.58)
     if(gain>p.siren){
       p.siren=gain
       p.sirenPan=clamp(((u.x-p.x)*Math.cos(p.a)-(u.z-p.z)*Math.sin(p.a))/Math.max(dist,4),-1,1)
     }
   }
   for(let i=units.length-1;i>=0;i--)if(units[i].gone){models[units[i].id]?.hide();units.splice(i,1)}
   if(seen){
     trace.x=p.x;trace.z=p.z;lost=search=0;hidden=false
     // Fleeing in plain sight fills the next star, slower at each level.
     if(v>6&&level()<5)raise(dt/(13+4*level()))
   }else{
     lost+=dt
     if(lost>1.4){hidden=true;search+=dt}
     if(street||parked){if(!hidden){trace.x=p.x;trace.z=p.z}}
   }
   stopped=close&&(parked?(p.walkSpeed||0)<.6:v<2.2)?stopped+dt:0
   if(stopped>=stopSeconds)finish(true)
   else if(units.length&&lost>=escapeSeconds())finish(false)
   else if(lost>=escapeSeconds()+12)finish(false)
 }
 function blocked(x,z,r=.42){
   for(const u of units){
     const dx=x-u.x,dz=z-u.z,c=Math.cos(u.a),s=Math.sin(u.a)
     const across=Math.max(0,Math.abs(c*dx-s*dz)-.9)
     const along=Math.max(0,Math.abs(s*dx+c*dz)-2.03)
     if(across*across+along*along<=r*r)return true
   }
   return false
 }
 // Everything the star display needs, without touching the DOM here.
 function status(){
   if(!alert)return null
   const label=stopped?t('توقيف ','Stopping ')+Math.ceil(stopSeconds-stopped)+t(' ث','s'):
     hidden?t('اختبئ ','Stay hidden ')+Math.ceil(Math.max(0,escapeSeconds()-lost))+t(' ث','s'):
     t('مطاردة','Pursuit')+(Number.isFinite(nearest)?' '+Math.round(nearest)+t(' م',' m'):'')
   return {level:level(),alert,hidden,stopping:stopped/stopSeconds,
     escape:hidden?clamp(lost/escapeSeconds(),0,1):0,units:units.length,label}
 }
 function hud(){
   const s=status()
   return s?'★'.repeat(s.level)+' · '+s.label:''
 }
 return {
   update,incident,blocked,hud,status,resolve(){if(alert)finish(true)},get active(){return alert>0},get level(){return level()},
   markers:()=>units.map(({x,z})=>({x,z})),
   dispose(){clear();for(const m of models)m.dispose();models.length=0}
 }
}
