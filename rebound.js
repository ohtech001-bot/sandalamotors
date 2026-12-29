import {onMap} from './wayfinding.js'

// A collision rolls the drive step back immediately (zero speed and no
// distance credit). Elastic recovery then acts on the stopped chassis for
// 150 ms. Key it to the current suspension probe: resetting the bike,
// remounting and relocating all create a new probe in dynamics.js.
const recoil=new WeakMap()
const spokes=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
const duration=.15

function occupied(state,x,z){
 return state.habitat.blocked(x,z,.65)||state.obstacle(x,z)
}

export function beginRebound(state,spec,x,z,dx,dz){
 const {p}=state,travel=Math.hypot(dx,dz),speed=Math.abs(p.v)
 if(!p.frontRay||speed<1.4||travel<1e-6)return
 // Integrate the free side of the contact patch. Use the incoming vector
 // for a thin post or an ambiguous corner with no resolvable normal.
 let nx=0,nz=0
 for(const [a,b] of spokes){
   if(occupied(state,x+.42*a,z+.42*b)){nx-=a;nz-=b}
 }
 const length=Math.hypot(nx,nz)
 if(length<1e-5||nx*dx+nz*dz>=0){nx=-dx/travel;nz=-dz/travel}
 else{nx/=length;nz/=length}
 const normalSpeed=-speed*(nx*dx+nz*dz)/travel
 if(normalSpeed<.8)return
 const mass=Math.max(60,spec.mass||205)+75
 // The fork absorbs most of the normal impulse. A small fraction returns
 // as a slide away from the wall, limited by the tyre and fork travel.
 const impulse=mass*normalSpeed
 const load=impulse/(impulse+3300)
 const excursion=Math.min(.21,.5*duration*.105*normalSpeed*Math.sqrt(280/mass))
 const lateral=-nx*Math.cos(p.a)+nz*Math.sin(p.a)
 const kick=load*lateral*(state.options?.reduceMotion?.22:1)
 const compression=load/Math.sqrt(Math.max(.5,spec.suspension||1))
 const front=p.v>=0?1:.32,rear=p.v>=0?.32:1
 p.frontTravel=Math.min(.082,p.frontTravel+.049*compression*front)
 p.rearTravel=Math.min(.082,p.rearTravel+.049*compression*rear)
 p.frontRate=.87*compression*front
 p.rearRate=.87*compression*rear
 p.lean=Math.max(-.7,Math.min(.7,p.lean+.18*kick))
 p.rollRate=kick*1.9
 p.riderLean+=kick*.065
 p.yawRate=0
 recoil.set(p.frontRay,{nx,nz,excursion,yaw:kick*(p.v>=0?.14:-.14),remaining:duration})
}

export function stepRebound(state,dt){
 const {p}=state,motion=recoil.get(p.frontRay)
 if(!motion||!(dt>0))return
 // holdBike sets the drivetrain to zero rpm at the 30% repair threshold.
 // Never defer a collision kick until a repair is complete.
 if(p.rpm===0||p.airborne){recoil.delete(p.frontRay);return}
 const before=motion.remaining,after=Math.max(0,before-dt)
 const fraction=(before*before-after*after)/(duration*duration)
 const distance=motion.excursion*fraction
 const checks=Math.max(1,Math.ceil(distance/.025))
 for(let i=1;i<=checks;i++){
   const x=p.x+motion.nx*distance*i/checks,z=p.z+motion.nz*distance*i/checks
   if(!onMap(state.geo,x,z,1)||state.habitat.sanctuary(x,z,.95)||occupied(state,x,z)){
     recoil.delete(p.frontRay)
     return
   }
 }
 p.x+=motion.nx*distance;p.z+=motion.nz*distance
 p.a+=motion.yaw*fraction
 motion.remaining=after
 if(!after)recoil.delete(p.frontRay)
}
