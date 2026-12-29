import {beginRebound,stepRebound} from './rebound.js'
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
 add('centre','وسط صندلة','Sandala centre','start',start)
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
 stepRebound(state,dt)
 const {x,z,a,distance,frontSpin,rearSpin,roadDistance}=p
 const contact=net.contact(x,z,a)
 const dx=Math.sin(a),dz=Math.cos(a)
 const grade=(height(x-dx,z-dz)-height(x+dx,z+dz))*.5
 const wet=weather==='rain'
 const surface=contact?.edge.road.surface||'sand'
 // Use the same powertrain as classic rides and races. Grip, grade and
 // the selected machine determine speed, independent of road classification.
 stepRide(p,input,spec,dt,{height,grade,surface:wet&&surface==='asphalt'?'wet':surface,rain:wet,simulation,airborne:p.airborne})
 const boundary=!onMap(geo,p.x,p.z,1)
 // Boosted superbikes can travel more than a metre in one 10 ms step.
 // Sample the swept path so thin gates and planters still block the rider.
 const checks=Math.max(1,Math.ceil(Math.hypot(p.x-x,p.z-z)/.45))
 for(let i=1;i<=checks;i++){
   let u=x+(p.x-x)*i/checks,w=z+(p.z-z)*i/checks
   let quiet=habitat.sanctuary(u,w,.95)
   let hit=boundary||quiet||habitat.blocked(u,w,.65)||obstacle(u,w)
   // The bike origin is at the rear axle. Sweep the leading bumper as
   // well so a van cannot drive through a bollard before the rear hits.
   if(!hit&&spec.car&&Math.abs(p.v)>.001){
     const a0=a+(p.a-a)*i/checks,c=Math.cos(a0),s=Math.sin(a0)
     const overhang=p.v>0?spec.wheelbase+.53:-.5
     for(const side of [0,-.62,.62]){
       const frontX=u-s*overhang+c*side,frontZ=w-c*overhang-s*side
       quiet=habitat.sanctuary(frontX,frontZ,.68)
       if(!quiet&&!habitat.blocked(frontX,frontZ,.46)&&!obstacle(frontX,frontZ))continue
       hit=true;u=frontX;w=frontZ;break
     }
   }
   if(!hit)continue
   if(!boundary&&!quiet){
     beginRebound(state,spec,u,w,p.x-x,p.z-z)
     state.impact?.(u,w,Math.abs(p.v),p.x-x,p.z-z,spec)
   }
   Object.assign(p,{x,z,a,distance,frontSpin,rearSpin,roadDistance,v:0,throttle:0,
     boost:false,stuntTime:0,tilt:0,frontRateMps:0,rearRateMps:0})
   return boundary?'boundary':quiet?'quiet':'blocked'
 }
 const y=p.rearRay.ground,front=p.frontRay.ground
 followGround(p,height(x,z),y,(front-y)/spec.wheelbase,dt)
 return null
}
