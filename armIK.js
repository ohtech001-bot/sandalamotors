import {Vector3} from 'three'

// Two intersecting spheres (upper arm and forearm) give the elbow circle.
// The bend pole keeps each elbow outside the tank and behind its wrist.
// Work in bike space, so bank, wheelies and fork dive affect the entire rig.
function solve(arm,steer){
 const {start,end,axis,pole,joint,upper,lower,side}=arm
 axis.subVectors(end,start)
 const span=Math.max(.0001,axis.length())
 axis.multiplyScalar(1/span)
 pole.set(.65*side-.55*steer,-.78,1.02)
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 const along=(upper*upper-lower*lower+span*span)/(2*span)
 const radius=Math.sqrt(Math.max(0,upper*upper-along*along))
 joint.copy(start).addScaledVector(axis,along).addScaledVector(pole,radius)
}

export function armChain(side,shoulder,wrist){
 const start=new Vector3(...shoulder),end=new Vector3(...wrist)
 // Fit the reference limb lengths once. Long cruisers need more reach
 // than compact sport bikes. Leave slack for low-speed bar movement.
 const half=start.distanceTo(end)*.5
 const arm={side,start,end,shoulder:start.clone(),wrist:end.clone(),
   joint:new Vector3(),axis:new Vector3(),pole:new Vector3(),
   upper:Math.max(.286,half+.051),lower:Math.max(.273,half+.038)}
 solve(arm,0)
 return {...arm,elbow:arm.joint.clone()}
}

export function reachBars(fit,lean,cosine,tuck,steer,sine,turn){
 let blend=1
 for(const arm of fit.arms){
   const {shoulder:p,wrist:w,start,end}=arm,dy=p.y-fit.seat-.075
   start.set(p.x*(1+cosine)-dy*lean,p.y+p.x*lean+dy*cosine-tuck*(p.z+.47),p.z+dy*tuck)
   end.set(w.x*(1+turn),w.y,w.z-w.x*sine)
   const span=start.distanceTo(end),limit=arm.upper+arm.lower-.002
   if(span>limit){
     // Keep both shoulders attached to the same chest when a long reach
     // and full lock coincide. Ease out of the tuck before stretching a limb.
     const neutral=p.distanceTo(end)
     blend=Math.min(blend,(limit-neutral)/(span-neutral))
   }
 }
 for(const arm of fit.arms){
   if(blend<1)arm.start.lerp(arm.shoulder,1-blend)
   solve(arm,steer)
 }
 return blend
}
