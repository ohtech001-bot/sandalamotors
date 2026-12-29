import {gap,onMap,yaw} from './wayfinding.js'
import {inbound,islandBlocked} from './villageRoads.js'
import {generator} from './habitatIndex.js'
import {advanceChassis,trafficProfile} from './trafficMotion.js'

// Directed lanes share actual junction nodes. A turn joins the two trimmed
// tangents with a quadratic curve, sampled once and measured in road metres.
function lane(edge,a,b,splitters){
 const dx=(b.x-a.x)/edge.length,dz=(b.z-a.z)/edge.length
 const offset=edge.road.oneway?0:Math.min(1.55,edge.r*.5)
 const at=(d,shift=offset)=>({x:a.x+dx*d-dz*shift,z:a.z+dz*d+dx*shift})
 const cut=Math.min(4.6,.44*edge.length)
 // Both arms of a splitter meet at one OSM point. Keep right through
 // that shared throat until the two one-way centrelines have separated.
 const arm=edge.road.oneway&&!edge.road.roundabout
 const enter=arm&&splitters.has(a),leave=arm&&splitters.has(b)
 const reach=Math.max(cut,Math.min(edge.length-cut-.2,20))
 return {edge,a,b,dx,dz,start:at(enter?reach:cut),end:at(edge.length-cut,leave?1.04:offset),
   tip:at(edge.length,leave?1.54:offset),base:at(0,enter?1.54:offset),exits:[]}
}
function connection(l,r,safe){
 if(l.a===r.b||l.dx*r.dx+l.dz*r.dz<-.42)return
 const points=[{...l.start,d:0}]
 const add=p=>{
   const last=points.at(-1),d=gap(last,p)
   if(d>.001)points.push({...p,d:last.d+d})
 }
 const a=l.end,b=r.start
 add(a)
 for(let j=1;j<=6;j++){
   const t=j/6,u=1-t
   const x=u*u*a.x+t*t*b.x+t*u*(l.tip.x+r.base.x)
   const z=u*u*a.z+t*t*b.z+t*u*(l.tip.z+r.base.z)
   if(!safe(x,z))return
   // Reject a folded curve at the few sub-car-length splitter segments.
   if(j===1&&(x-a.x)*l.dx+(z-a.z)*l.dz<0)return
   if(j===5&&(b.x-x)*r.dx+(b.z-z)*r.dz<0)return
   add({x,z})
 }
 return {lane:l,next:r,points,length:points.at(-1).d}
}
export function trafficLanes(geo,net,habitat){
 const lanes=[],starts=new Map(),circles=geo.village.circles
 const safe=(x,z)=>onMap(geo,x,z,5)&&!islandBlocked(circles,x,z)&&
   !habitat.sanctuary(x,z,5)&&!habitat.blocked(x,z,1.42)
 function insert(l){
   const n=Math.ceil(gap(l.start,l.end)/2)
   for(let j=0;j<=n;j++){
     const t=j/n
     if(!safe(l.start.x*(1-t)+t*l.end.x,l.start.z*(1-t)+t*l.end.z))return
   }
   if(!starts.has(l.a))starts.set(l.a,[])
   starts.get(l.a).push(l)
   lanes.push(l)
 }
 const splitters=new Set()
 for(const s of net.segments)if(!s.road.oneway&&s.road.surface==='asphalt'){
   for(const v of [s.a,s.b])if(v.links.length>=3)splitters.add(v)
 }
 for(const s of net.segments){
   if(s.road.surface!=='asphalt'||s.road.kind==='service'||!s.road.oneway&&s.r<2.9)continue
   insert(lane(s,s.a,s.b,splitters))
   if(!s.road.oneway)insert(lane(s,s.b,s.a,splitters))
 }
 for(const l of lanes)for(const r of starts.get(l.b)||[]){
   const turn=connection(l,r,safe)
   if(turn)l.exits.push(turn)
 }
 // Never send cars down a dead end and then teleport them to the start.
 let changed
 do{
   changed=false
   for(const l of lanes)for(let i=l.exits.length-1;i>=0;i--){
     if(!l.exits[i].next.exits.length){l.exits.splice(i,1);changed=true}
   }
 }while(changed)
 return lanes.filter(l=>l.exits.length)
}

export function lanePosition(link,d,out={}){
 const pts=link.points
 let i=1
 while(i+1<pts.length&&d>pts[i].d)i++
 const a=pts[i-1],b=pts[i],t=(d-a.d)/(b.d-a.d)
 out.x=a.x+t*(b.x-a.x);out.z=a.z+t*(b.z-a.z)
 out.a=yaw(b.x-a.x,b.z-a.z)
 return out
}
function choose(lane,car){
 const exits=lane.exits
 if(exits.length===1)return exits[0]
 // A roundabout can have several successive exits, but a car must not
 // orbit indefinitely or enter an incoming-only branch.
 const leaving=lane.edge.road.roundabout&&exits.find(e=>!e.next.edge.road.roundabout)
 if(leaving){
   const follow=exits.find(e=>e.next.edge.road.roundabout)
   if(follow&&car.skipped++<2&&car.rng()>.47)return follow
   car.skipped=0
   return leaving
 }
 return exits[Math.floor(car.rng()*exits.length)]
}
export function seedTraffic(geo,lanes,net){
 const fleet=[],gate=inbound(geo,net)
 const [x,z,a]=geo.spawn,start={x,z}
 const ahead=(p,angle,d)=>({x:p.x-Math.sin(angle)*d,z:p.z-Math.cos(angle)*d})
 const anchors=[ahead(start,a,61),ahead(gate,gate.a,91),...geo.village.entries,...geo.village.circles]
 const candidates=lanes.filter(l=>l.edge.length>=14).map(l=>{
   const d=gap(l.start,l.end)*.48
   return {lane:l,d,...lanePosition(l.exits[0],d)}
 })
 for(const target of anchors){
   let best=Infinity,pick
   for(const p of candidates){
     const d=gap(target,p)
     if(d>210||d>=best||gap(p,start)<24||gap(p,gate)<28||fleet.some(c=>gap(p,c)<64))continue
     best=d;pick=p
   }
   if(!pick)continue
   const car={id:fleet.length,rng:generator('traffic'+fleet.length),speed:4,skipped:0,
     d:pick.d,x:pick.x,z:pick.z,a:pick.a,limit:0}
   fleet.push({...car,link:choose(pick.lane,car)})
 }
 return fleet
}

export function advanceTraffic(fleet,p,dt){
 // Look at a consistent snapshot first, so a leading car never brakes for
 // its follower. Cross traffic breaks ties using the stable vehicle id.
 for(const c of fleet){
   const {lane,next,length}=c.link
   // Some approach roads have a survey vertex only a few metres before
   // the actual junction. Reserve it before the last short link is entered.
   const here=lane.b.links.length>2
   c.crossing=here?lane.b:next.b.links.length>2?next.b:null
   c.toCrossing=length-c.d+(here?-gap(next.start,lane.b):gap(next.start,next.b))
 }
 for(const c of fleet){
   const {lane,next,length}=c.link
   const bend=lane.dx*next.dx+lane.dz*next.dz<.91
   const junction=length-c.d<14&&(bend||lane.b.links.length>2)
   const road=lane.edge.road
   let limit=road.roundabout||junction?4.2:road.kind==='trunk'?10.6:6.8
   const dx=-Math.sin(c.a),dz=-Math.cos(c.a),look=6+c.speed*c.speed/12
   const front=(p.x-c.x)*dx+(p.z-c.z)*dz,side=(p.x-c.x)*dz-(p.z-c.z)*dx
   if(!c.hidden&&front>=0&&front<look+1&&Math.abs(side)<2.36)limit=0
   for(const other of fleet){
     if(c===other||c.hidden||other.hidden)continue
     // Queue behind a stopped car on the outgoing lane, even when a bend
     // puts it outside the current heading's narrow forward field.
     if(next===other.link.lane&&length-c.d+other.d<look)limit=0
     // Reserve a shared junction for the car closest to crossing it.
     // This includes oncoming traffic when turning across its lane.
     if(c.crossing&&c.crossing===other.crossing&&c.toCrossing<22){
       const left=c.toCrossing,right=other.toCrossing
       if(right<left||right===left&&other.id<c.id)limit=0
       continue
     }
     const x=other.x-c.x,z=other.z-c.z
     if(Math.abs(x)>look||Math.abs(z)>look)continue
     const along=x*dx+z*dz
     if(along<=0||along>=look)continue
     const parallel=Math.cos(other.a-c.a)
     if(parallel>.55?Math.abs(x*dz-z*dx)<2.15:parallel>-.65&&other.id<c.id)limit=0
   }
   c.limit=limit
 }
 for(const c of fleet){
   const oldSpeed=c.speed,oldYaw=c.a
   c.speed+=Math.max(-dt*8,Math.min(trafficProfile(c.id)[2]*dt,c.limit-c.speed))
   c.d+=dt*c.speed
   while(c.d>=c.link.length){
     c.d-=c.link.length
     c.link=choose(c.link.next,c)
   }
   lanePosition(c.link,c.d,c)
   advanceChassis(c,dt,oldSpeed,oldYaw)
 }
}
