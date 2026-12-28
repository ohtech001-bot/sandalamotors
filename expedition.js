import {onMap,gap,lengthOf,onLine} from './wayfinding.js'
import {resetMotion,stepRide,followGround} from './dynamics.js'

// Fictional services are road-side access points. They never replace a
// footprint, identify an actual business, or enter a public building.
export function itinerary(geo,net,height,blocked){
 const roads=geo.roads.filter(r=>['gravel','dirt'].includes(r.surface))
   .sort((a,b)=>lengthOf(b.points)-lengthOf(a.points))
 const rest=geo.landmarks.filter(l=>l.kind==='mosque'||l.kind==='school')
 const safe=(x,z)=>onMap(geo,x,z,6)&&!blocked(x,z,1.2)&&rest.every(l=>gap({x,z},l)>35)
 function access(x,z,main=true){
   const hit=net.project(x,z,net.segments,main?net.largest:null)
   if(hit&&safe(hit.x,hit.z))return hit
   const candidates=net.segments.filter(s=>(!main||s.a.island===net.largest)&&safe(s.a.x,s.a.z))
   const pick=net.project(x,z,candidates)
   if(!pick)return null
   return safe(pick.x,pick.z)?pick:{...pick,...pick.edge.a,u:0}
 }
 const start=access(...geo.spawn.slice(0,2))
 if(!start)throw Error('No safe entrance')
 start.a=geo.spawn[2]??start.a
 const stops=[]
 function add(id,ar,en,kind,stop,at){
   if(stop)stops.push({id,ar,en,kind,stop,x:at?.x??stop.x,z:at?.z??stop.z})
 }
 add('centre','بداية الجولة','Start ride','start',start)
 add('garage','الكراج','Garage','garage',access(122,210))
 add('race','الحلبات المغلقة','Closed circuits','race',access(-360,105))
 add('parcel','توصيل الطرود','Deliveries','delivery',access(-148,-88))
 const track=roads.find(r=>lengthOf(r.points)>115&&Array.from({length:11},(_,i)=>{
   const {x,z}=onLine(r.points,lengthOf(r.points)*(.1+i*.08))
   return safe(x,z)
 }).every(Boolean))
 const gates=[]
 if(track){
   const n=lengthOf(track.points)
   for(const f of [.1,.3,.5,.7,.9]){
     const {x,z,a}=onLine(track.points,n*f)
     const point=net.project(x,z,net.segments.filter(s=>s.road===track))
     gates.push({...point,a})
   }
   add('fields','درب الحقول','Field trail','trail',gates[0])
 }
 const viewpoints=net.segments.filter(s=>s.a.island===net.largest&&safe(s.a.x,s.a.z)&&Math.hypot(s.a.x,s.a.z)>380)
 viewpoints.sort((a,b)=>height(b.a.x,b.a.z)-height(a.a.x,a.a.z))
 if(viewpoints.length)add('view','إطلالة السهل','Valley lookout','lookout',access(viewpoints[0].a.x,viewpoints[0].a.z))
 for(const site of geo.landmarks){
   const stop=access(site.x,site.z)
   add(site.id,site.ar,site.name||site.ar,site.kind,stop,site)
 }
 const northern=access(-35,-1320)
 if(northern&&northern.z< -900)add('north','السهل الشمالي','Northern plain','lookout',northern)
 return {start,stops,gates,safe}
}

export function relocate(p,point,height){
 resetMotion(p)
 Object.assign(p,{x:point.x,z:point.z,a:point.a||0,v:0,rpm:1200,gear:0,fuel:100})
 p.pitch=Math.atan((height(p.x-Math.sin(p.a),p.z-Math.cos(p.a))-height(p.x+Math.sin(p.a),p.z+Math.cos(p.a)))/2)
}

export function stepExplore(state,input,spec,dt){
 const {p,net,height,geo,habitat,weather,simulation,obstacle}=state
 const {x,z,a,distance,frontSpin,rearSpin,roadDistance}=p
 const contact=net.contact(x,z,a)
 const dx=Math.sin(a),dz=Math.cos(a)
 const grade=(height(x-dx,z-dz)-height(x+dx,z+dz))*.5
 const wet=weather==='rain'
 const surface=contact?.edge.road.surface||'sand'
 const quiet=habitat.sanctuary(x,z,14)
 const living=surface==='asphalt'&&contact.edge.road.kind!=='trunk'
 const vmax=quiet?5:!contact?8:living?13.88:18
 // Taper torque over the last metre/second. A binary cutoff repeatedly
 // opened and closed the throttle on long, constant-speed approaches.
 const gas=Math.min(+input.gas||0,Math.max(0,vmax-p.v))
 const cmd={...input,boost:false,trick:false,gas}
 if(p.v>vmax+.8)cmd.brake=Math.max(.44,input.brake||0)
 stepRide(p,cmd,spec,dt,{height,grade,surface:wet&&surface==='asphalt'?'wet':surface,rain:wet,simulation,airborne:p.airborne})
 const boundary=!onMap(geo,p.x,p.z,1)
 const solid=habitat.blocked(p.x,p.z,.65)||habitat.sanctuary(p.x,p.z,.95)||obstacle(p.x,p.z)
 if(boundary||solid){
   Object.assign(p,{x,z,distance,frontSpin,rearSpin,roadDistance,v:0,throttle:0})
   return boundary?'boundary':quiet?'quiet':'blocked'
 }
 const y=p.rearRay.ground,front=p.frontRay.ground
 followGround(p,height(x,z),y,(front-y)/spec.wheelbase,dt)
 return null
}
