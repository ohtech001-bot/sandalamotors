import {onMap} from './wayfinding.js'
import {resetMotion} from './dynamics.js'

// The riding origin is the rear wheel contact patch. Keep a capsule along
// the parked wheelbase so the walker can circle either end of the bike.
const walking=new WeakMap()
const radius=.31
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))

function barrier(state,x,z,bike){
 if(!onMap(state.geo,x,z,radius))return 'boundary'
 if(state.habitat.sanctuary(x,z,radius))return 'quiet'
 if(bike){
   const u=x-bike.x,v=z-bike.z
   const along=clamp(u*bike.dx+v*bike.dz,0,bike.base)
   if((u-along*bike.dx)**2+(v-along*bike.dz)**2<(radius+.36)**2)return 'blocked'
 }
 if(state.habitat.blocked(x,z,radius)||state.obstacle(x,z))return 'blocked'
 return null
}

function ground(state){
 const {p}=state
 const s=state.net.contact(p.x,p.z,p.a)?.edge.road.surface||'sand'
 p.surface=s==='asphalt'&&state.weather==='rain'?'wet':s
 p.dirt=s!=='asphalt'
}

// Return the stationary bike pose for drawing and remounting. A failed
// dismount leaves every field of the rider and motorcycle untouched.
export function beginWalk(state){
 const {p,height}=state
 if(p.airborne)return null
 const {x,z,a}=p,dx=-Math.sin(a),dz=-Math.cos(a)
 const span=p.frontRay&&p.rearRay?
   Math.hypot(p.frontRay.x-p.rearRay.x,p.frontRay.z-p.rearRay.z):0
 const base=span||state.spec?.wheelbase||1.43
 // Prefer the kerb side of right-hand traffic, trying both sides before
 // moving closer to the rear wheel. Check the entire step out of the seat.
 for(const lead of [.54,.1,-.46])for(const side of [1,-1]){
   const u=lead*dx-side*dz*1.06,v=lead*dz+side*dx*1.06
   let clear=true
   for(let i=1;i<=20;i++)if(barrier(state,x+u*i/20,z+v*i/20,null)){
     clear=false;break
   }
   if(!clear)continue
   const spins={frontSpin:p.frontSpin,rearSpin:p.rearSpin,roadDistance:p.roadDistance}
   resetMotion(p)
   Object.assign(p,spins,{v:0,gear:0,rpm:0,walkDistance:0,walkVelocity:0,walkSpeed:0})
   const pitch=Math.atan2(height(x+dx*base,z+dz*base)-height(x,z),base)
   const parked={...p,pitch}
   walking.set(p,{x,z,dx,dz,base})
   p.x=x+u;p.z=z+v
   ground(state)
   return parked
 }
 return null
}

// Estimate the local wall tangent using only the game's collision predicates.
// This also handles diagonal walls, rounded kerbs and the ends of the bike.
const spokes=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)])
function slide(state,bike,dx,dz){
 const {p}=state
 let nx=0,nz=0
 for(const [x,z] of spokes){
   if(!barrier(state,p.x+x*.075,p.z+z*.075,bike))continue
   nx+=x;nz+=z
 }
 const norm=nx*nx+nz*nz
 if(norm<.01)return false
 const along=(dx*nz-dz*nx)/norm
 const u=nz*along,v=-nx*along
 if(u*u+v*v<(dx*dx+dz*dz)*.04||barrier(state,p.x+u,p.z+v,bike))return false
 p.x+=u;p.z+=v
 return true
}

export function stepWalk(state,drive,dt){
 const {p}=state,bike=walking.get(p)
 if(!bike||!Number.isFinite(dt)||dt<=0)return null
 const turn=clamp(+(drive.turn??drive.steer)||0,-1,1)
 const gas=clamp(+(drive.manualGas??drive.gas)||0,0,1)
 const back=clamp(+drive.brake||0,0,1)
 const target=back?-1.08*back:1.62*gas
 // Bound individual strides to 3.3 cm, including after a slow frame.
 const n=Math.ceil(dt/.02),step=dt/n
 let distance=0,reason=null
 for(let i=0;i<n;i++){
   const before=p.walkVelocity,rate=target?6:9
   p.walkVelocity+=clamp(target-before,-rate*step,rate*step)
   const delta=turn*2.08*step,heading=p.a+delta*.5
   p.a+=delta
   const stride=(before+p.walkVelocity)*.5*step
   if(!stride)continue
   const x=p.x,z=p.z,dx=-Math.sin(heading)*stride,dz=-Math.cos(heading)*stride
   const hit=barrier(state,x+dx,z+dz,bike)
   if(!hit){p.x+=dx;p.z+=dz}
   else if(!slide(state,bike,dx,dz)){
     reason=hit
     p.walkVelocity=0
   }
   distance+=Math.hypot(p.x-x,p.z-z)
 }
 p.v=0
 p.walkDistance+=distance
 p.walkSpeed=distance/dt
 ground(state)
 return reason
}
