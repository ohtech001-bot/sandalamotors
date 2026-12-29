import {transfer} from './phoneData.js'
import {gap,inside,onLine,onMap} from './wayfinding.js'
import {islandBlocked} from './villageRoads.js'
import {policeVehicle} from './policeVehicle.js'

// Fictional game rules. A sustained dangerous run or a meaningful collision
// starts a pursuit. Cooldowns and all timers use simulation seconds.
const severity={person:54,car:30,police:46,stall:24,wall:17,pole:16,tree:14,rail:13,bin:10,boundary:8,reckless:22}
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const stopSeconds=2.5
export function createPatrol(scene,geo,net,habitat,height,{save,toast,t,sync}){
 const units=[],models=[],hits=new Map()
 const level=()=>heat>=82?3:heat>=45?2:heat?1:0
 let heat=0,time=0,cooldown=0,risk=0,dispatch=0,lost=0,stopped=0,nearest=Infinity,rider
 const escapeSeconds=()=>6+level()*2

 function incident(kind,speed){
   const weight=severity[kind],v=Math.abs(speed)
   if(!weight||!Number.isFinite(v)||v<(kind==='person'?.35:1.4)||cooldown>0||time<hits.get(kind))return
   hits.set(kind,time+(kind==='reckless'?6:1.2))
   const prev=level()
   heat=Math.min(100,heat+weight+Math.min(26,v*1.24))
   lost=0
   if(!prev)toast(t('الشرطة تلاحقك · توقّف لتسليم نفسك','Police pursuit · Stop to surrender'))
   else if(level()>prev)toast(t('تصاعدت المطاردة','Pursuit escalated')+'  '+'★'.repeat(level()))
 }
 function clear(){
   units.length=0
   for(const m of models)m.hide()
   if(rider)rider.siren=rider.sirenPan=0
   heat=lost=stopped=risk=dispatch=0
   nearest=Infinity;hits.clear()
 }
 function finish(caught){
   const fine=Math.min(save.cash,[0,60,140,250][level()])
   clear()
   cooldown=caught?7:4
   if(!caught){toast(t('انتهت المطاردة · قُد بحذر','Pursuit ended · Ride safely'));return}
   transfer(save,-fine,'fine')
   save.incidents??={stops:0,fines:0}
   save.incidents.stops++;save.incidents.fines+=fine
   sync()
   toast(t('أوقفتك الشرطة · الغرامة ','Stopped by patrol · Fine ')+fine+' ₪')
 }
 function safe(x,z){
   return onMap(geo,x,z,1)&&!islandBlocked(geo.village.circles,x,z)&&
     !habitat.blocked(x,z,.94)&&!habitat.sanctuary(x,z,.98)
 }
 // Choose a reachable carriageway behind the rider. At higher risk a
 // second unit attempts to intercept from ahead. Never warp active units.
 function spawn(p,target){
   const id=units.length,d=id?-78:57
   const x=p.x+d*Math.sin(p.a),z=p.z+d*Math.cos(p.a)
   const candidates=[]
   for(const edge of net.segments){
     if(edge.a.island!==target.edge.a.island||edge.r<1.25)continue
     const q=net.project(x,z,[edge]),range=gap(q,p)
     if(range<36||range>125||units.some(u=>gap(u,q)<32))continue
     const score=q.distance+Math.abs(range-Math.abs(d))*.45+(edge.road.surface==='asphalt'?0:14)
     candidates.push({q,score})
   }
   candidates.sort((a,b)=>a.score-b.score)
   for(const {q} of candidates.slice(0,14)){
     if(!safe(q.x,q.z))continue
     const path=net.route(q.x,q.z,target)
     if(!path||path.meters<22||path.meters>225)continue
     if(scene&&!models[id])models[id]=policeVehicle(scene,height)
     units.push({x:q.x,z:q.z,a:onLine(path.points,.1).a,v:8,d:0,path,refresh:.38,visible:false,look:0})
     return
   }
 }
 function move(unit,dt,p){
   const path=unit.path
   if(!path)return
   const end=path.meters-unit.d
   if(end<.01)return
   const forward=onLine(path.points,unit.d+Math.min(end,1.5))
   const bend=onLine(path.points,unit.d+Math.min(end,4+unit.v*.66))
   const paved=net.contact(unit.x,unit.z)?.edge.road.surface==='asphalt'
   const limit=paved?14+level()*4.6:12
   const turn=1-Math.cos(forward.a-bend.a)
   const speed=Math.min(limit/(1+turn*1.55),Math.sqrt(Math.max(0,(end-2.9)*18)))
   unit.v+=clamp(speed-unit.v,-11*dt,6*dt)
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
 function update(p,dt,options,parked){
   rider=p;p.siren=p.sirenPan=0;time+=dt
   cooldown=Math.max(0,cooldown-dt)
   if(cooldown)return
   const v=parked?0:Math.abs(p.v)
   const street=net.contact(p.x,p.z,p.a)
   const wrong=street?.edge.road.oneway&&Math.cos(p.a-street.a)*p.v< -9
   const reckless=v>19&&(Math.abs(p.driftAngle)>.22||p.stuntTime>1.4)
   const danger=street&&(v>27||wrong||reckless)&&inside(geo.village.ring,p.x,p.z)
   risk=Math.max(0,risk+(danger?1:-2)*dt)
   if(risk>=3.5){incident('reckless',v);risk=0}
   if(!heat)return

   const send=units.length<(level()>1?2:1)&&(dispatch-=dt)<=0
   const repath=units.some(unit=>unit.refresh<=dt)
   const target=(send||repath)&&(street||net.project(p.x,p.z))
   if(send&&target){spawn(p,target);dispatch=units.length?2.7:1.2}
   nearest=Infinity
   let seen=false,close=false
   for(const [i,u] of units.entries()){
     u.refresh-=dt
     if(u.refresh<=0){
       let goal=target
       if(i&&v>5&&street){
         const lead=Math.min(13,v*.64)*Math.sign(p.v)
         goal=net.contact(p.x-lead*Math.sin(p.a),p.z-lead*Math.cos(p.a),p.a)||target
       }
       u.path=goal&&net.route(u.x,u.z,goal)
       u.d=0;u.refresh=.42+i*.1
     }
     // Substeps protect building and rider clearance on slow devices.
     for(let left=dt;left>0;left-=.035)move(u,Math.min(left,.035),p)
     models[i]?.update(u,time+i*.4,options.reduceMotion)
     const dist=gap(u,p)
     if((u.look-=dt)<=0||dist<10){u.visible=visible(u,p,dist);u.look=.18}
     seen||=u.visible
     close||=u.visible&&dist<7.5
     nearest=Math.min(nearest,dist)
     const gain=clamp(1-dist/140,0,1)*(u.visible?1:.58)
     if(gain>p.siren){
       p.siren=gain
       p.sirenPan=clamp(((u.x-p.x)*Math.cos(p.a)-(u.z-p.z)*Math.sin(p.a))/Math.max(dist,4),-1,1)
     }
   }
   lost=seen?0:lost+dt
   stopped=close&&(parked?(p.walkSpeed||0)<.6:v<2.2)?stopped+dt:0
   if(stopped>=stopSeconds)finish(true)
   else if(lost>=escapeSeconds())finish(false)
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
 function hud(){
   if(!heat)return ''
   const label=stopped?t('توقيف ','Stopping ')+Math.ceil(stopSeconds-stopped)+t(' ث','s'):
     lost>.6?t('خفف السرعة وتوقّف','Slow down and stop'):
     t('مطاردة','Pursuit')+(Number.isFinite(nearest)?' '+Math.round(nearest)+t(' م',' m'):'')
   return '★'.repeat(level())+' · '+label
 }
 return {
   update,incident,blocked,hud,resolve(){if(heat)finish(true)},get active(){return heat>0},
   markers:()=>units.map(({x,z})=>({x,z})),
   dispose(){clear();for(const m of models)m.dispose();models.length=0}
 }
}
