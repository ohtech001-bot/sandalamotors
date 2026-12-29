// At a shared street node the two kerbs facing a block need to stop at
// the same tangent points as the corresponding curved cut in the asphalt.
// Always work outwards from the node, regardless of the OSM way order.
export function planCorners(nodes,frontage,lane=/** @type {(edge:any)=>boolean} */(()=>false)){
 for(const [key,edges] of nodes){
   if(edges.length<3)continue
   const fan=edges.map(e=>{
     const sign=key===e.x+':'+e.z?1:-1
     const x=e.dx*sign,z=e.dz*sign
     return {e,sign,x,z,angle:Math.atan2(z,x)}
   }).sort((a,b)=>a.angle-b.angle)
   const [x,z]=key.split(':').map(Number)
   for(let j=0;j<fan.length;j++){
     const a=fan[j],b=fan[(j+1)%fan.length]
     const walkA=frontage(a.e),walkB=frontage(b.e)
     // Narrow paved lanes meet a raised pavement with a short, tapered
     // return. Keep tracks, private yards and unconfirmed connectors clear.
     if(!walkA&&!walkB||!walkA&&!lane(a.e)||!walkB&&!lane(b.e))continue
     const cross=a.x*b.z-b.x*a.z,dot=a.x*b.x+a.z*b.z
     if(cross<.17||dot>.79)continue
     const ratio=(1+dot)/cross
     const ta=(b.e.half+dot*a.e.half)/cross,tb=(a.e.half+dot*b.e.half)/cross
     const sideA=a.e.kerbs[-a.sign],sideB=b.e.kerbs[b.sign]
     const room=(side,ray,t)=>ray.sign>0?side.end-t:ray.e.l-side.start-t
     const taper=!walkA?-1:!walkB?1:0
     const radius=Math.min(taper?1.96:2.36,(Math.min(room(sideA,a,ta),room(sideB,b,tb))-.45)/ratio)
     // Keep narrow throats open when the next junction is too close for a walk.
     if(radius<1.36||Math.min(ta,tb)<0)continue
     const cut=radius*ratio
     const trim=(side,ray,t)=>{
       if(ray.sign>0)side.start=t+cut
       else side.end=ray.e.l-t-cut
     }
     trim(sideA,a,ta);trim(sideB,b,tb)
     const px=x+ta*a.x-a.e.half*a.z,pz=z+ta*a.z+a.e.half*a.x
     const at=(f,d=0)=>{
       const u=1-f,w=(radius-d)*ratio
       return [px+d*(ratio*a.x-a.z)+w*(u*u*a.x+f*f*b.x),
               pz+d*(ratio*a.z+a.x)+w*(u*u*a.z+f*f*b.z)]
     }
     a.e.corners.push({px,pz,at,taper,steps:Math.max(taper?5:3,Math.ceil(Math.acos(-dot)*radius/.77))})
   }
 }
}

export function returnScale(taper,f){
 if(!taper)return 1
 const t=taper>0?1-f:f
 return .04+.96*t*t*(3-2*t)
}

export function paveCorner(c,{px,pz,at},tone){
 const [x,z]=at(0),[a,b]=at(1)
 c.beginPath()
 c.moveTo(x,z);c.lineTo(px,pz);c.lineTo(a,b);c.quadraticCurveTo(px,pz,x,z)
 c.closePath();c.fillStyle=tone;c.strokeStyle=tone;c.lineWidth=.26
 c.fill();c.stroke()
}
