import {applyImpact} from './damage.js'

// Sample the occupied side of the contact. A brush along a wall transfers
// much less momentum than riding into the same wall head-on.
export function collisionSpeed(speed,dx,dz,x,z,occupied){
 let nx=0,nz=0
 for(let i=0;i<16;i++){
   const a=Math.PI*i/8,c=Math.cos(a),s=Math.sin(a)
   if(occupied(x+.56*c,z+.56*s)){nx+=c;nz+=s}
 }
 const n=Math.hypot(nx,nz)*Math.hypot(dx,dz)
 return n<1e-6?speed:Math.min(speed,speed*Math.abs(dx*nx+dz*nz)/n)
}

export function createImpact({save,sync,sound,patrol,pedestrians,kindAt,clock,rescue}){
 let last=-1
 return function impact(x,z,speed,dx,dz,spec){
   if(speed<.35)return false
   const kind=kindAt(x,z)
   if(clock()-last<.65&&kind!=='person')return false
   const normalSpeed=collisionSpeed(speed,dx,dz,x,z,(u,v)=>kindAt(u,v)===kind)
   if(kind==='person')pedestrians.hit(x,z,.42)
   const {loss}=applyImpact(save,spec,{speed,normalSpeed,kind})
   if(loss)sync()
   if(speed>=1.4||kind==='person'){
     sound.event('hit')
     if(save.haptics)navigator.vibrate?.(loss>=15?[60,35,40]:24)
     patrol.incident(kind,speed)
     if(loss>=35&&normalSpeed>=20)rescue?.()
     last=clock()
     return true
   }
   return false
 }
}
