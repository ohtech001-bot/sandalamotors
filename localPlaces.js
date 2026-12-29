import {onMap,gap} from './wayfinding.js'

// Preserve each source pin. The stopping point and decorative object are
// independent positions. A platform node may lie inside the road envelope.
export function localPlaces(geo,net,habitat,route){
 const listed=[]
 const pins=[...(geo.commerce?.places||[]),...(geo.transit?.stops||[]).map(s=>({...s,kind:'bus'}))]
 for(const pin of pins){
   const {x,z}=pin
   const stop=net.project(x,z,net.segments,net.largest)
   if(!stop||!onMap(geo,x,z,4)||!route.safe(stop.x,stop.z)||!net.route(route.start.x,route.start.z,stop))continue
   const {edge}=stop,dx=edge.dx/edge.length,dz=edge.dz/edge.length
   const side=(x-stop.x)*dz-(z-stop.z)*dx<0?-1:1
   const nx=-side*dz,nz=side*dx
   const nursery=pin.kind==='nursery'
   const space=(a,b,r)=>onMap(geo,a,b,r)&&habitat.clearance(a,b,r+1)>r&&
     !habitat.blocked(a,b,r)&&!habitat.sanctuary(a,b,5)&&route.shops.every(q=>gap(q,{x:a,z:b})>r+q.width/2)
   let decor
   // Look for a clear strip on the same side of the street, including both ends.
   for(const width of nursery?[6.2,4.6,3]:[3.15,1.1]){
     for(const offset of nursery?[0,2,-2,4,-4,6,-6,8,-8,10,-10,12,-12]:[0,1,-1,2,-2,3,-3,4,-4]){
       const d=edge.r+(nursery?3.55:width>2?1.38:1.16)
       const a=stop.x-nx*d+offset*dx,b=stop.z-nz*d+offset*dz
       const radius=nursery?1.8:width>2?.84:.38
       if(![-.5,-.25,0,.25,.5].every(u=>space(a+dx*u*width,b+dz*u*width,radius)))continue
       decor={x:a,z:b,nx,nz,width}
       break
     }
     if(decor)break
   }
   if(side>0&&!edge.road.oneway)stop.a+=Math.PI
   listed.push({...pin,stop,decor,local:true})
 }
 return listed
}
