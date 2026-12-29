import {bounds} from './habitatIndex.js'

// The survey identifies agricultural areas, not individual crops, rows,
// tree species or irrigation equipment. This is a visual interpretation
// inside those outlines. It never creates roads, parcels or colliders.
export const cultivated=new Set(['farmland','orchard','vineyard','allotments','plant_nursery'])
const plans=new WeakMap()

export function fieldPlan(area,playable){
 const cached=plans.get(area)
 if(cached&&cached.playable===playable)return cached
 const {points}=area
 let length=0,angle=0
 for(let i=0;i<points.length;i++){
   const [x,z]=points[i],[u,v]=points[(i+1)%points.length]
   // A long segment created by clipping at the game boundary isn't a
   // field edge. Interior holes don't determine the direction either.
   if(playable&&(x===u&&(x===playable[0]||x===playable[2])||
      z===v&&(z===playable[1]||z===playable[3])))continue
   const d=(u-x)**2+(v-z)**2
   if(d>length){length=d;angle=Math.atan2(v-z,u-x)}
 }
 // Use the same quantized, unit-length normal as the material. Even a
 // slight discrepancy between the two offsets distant rows by metres.
 const red=Math.round(127.5-127*Math.sin(angle)),green=Math.round(127.5+127*Math.cos(angle))
 const n=Math.hypot(red-127.5,green-127.5)
 const nx=(red-127.5)/n,nz=(green-127.5)/n
 const plan={nx,nz,red,green,yaw:Math.atan2(nx,nz),box:bounds(points),playable}
 plans.set(area,plan)
 return plan
}

// An infinite lattice in metres clipped to a single streaming cell and
// parcel. The same position is recovered after LOD changes and on return.
export function rows(cell,ctx,area,across,along,visit,{offset=0,stagger=false}={}){
 const {nx,nz,yaw,box}=fieldPlan(area,ctx.playable)
 const left=Math.max(cell.x,box[0]),top=Math.max(cell.z,box[1])
 const right=Math.min(cell.x+cell.size,box[2]),bottom=Math.min(cell.z+cell.size,box[3])
 const x=(left+right)/2,z=(top+bottom)/2
 const u=nx*x+nz*z-offset
 const du=(Math.abs(nx)*(right-left)+Math.abs(nz)*(bottom-top))/2
 const dv=(Math.abs(nz)*(right-left)+Math.abs(nx)*(bottom-top))/2
 for(let i=Math.ceil((u-du)/across);i*across<=u+du;i++){
   // Stagger the joins of adjacent grain strips, independently of LOD.
   const shift=stagger?along*((i*.381966)%1):0
   const v=nz*x-nx*z-shift
   for(let j=Math.ceil((v-dv)/along);j*along<=v+dv;j++){
     const a=nx*(i*across+offset)+nz*(j*along+shift),b=nz*(i*across+offset)-nx*(j*along+shift)
     if(a<left||a>=right||b<top||b>=bottom||ctx.index.parcel(a,b)!==area)continue
     visit(a,b,yaw)
   }
 }
}

// A short supply header with a valve and two separated sprinkler risers.
// Require green returns in late May next to an access road. These suggest
// active vegetation only, not evidence of a particular irrigation system.
export function irrigation(cell,ctx,area){
 const {index,height,batch,crop}=ctx
 const {nx,nz,yaw}=fieldPlan(area,ctx.playable)
 rows(cell,ctx,area,48,50,(x,z)=>{
   if(crop(x,z).late<42||index.clearance(x,z)>19)return
   const points=[]
   for(let i=-3;i<=3;i++){
     const a=x+nz*i*2.7,b=z-nx*i*2.7
     if(!index.clear(a,b,2.4)||index.parcel(a,b)!==area)return
     points.push([a,height(a,b),b])
   }
   const pipe=(color,x,y,z,r,h,angle=0,tilt=0)=>batch.put('drum',color,x,y,z,r,h,r,angle,tilt)
   for(let i=0;i<points.length;i++){
     const [a,y,b]=points[i]
     if(i){
       const [u,h,v]=points[i-1]
       pipe(0x323738,(u+a)/2,(y+h)/2+.081,(v+b)/2,.078,Math.hypot(y-h,2.7),yaw+Math.PI/2,Math.atan2(2.7,y-h))
     }
     pipe(0x6a8c96,a,y+.09,b,.1,.14,yaw+Math.PI/2,Math.PI/2)
     if(i===3){
       pipe(0x375052,a,y+.42,b,.088,.85)
       pipe(0xb7c1b4,a,y+.54,b,.146,.21)
       pipe(0x29756f,a,y+.79,b,.125,.13)
       batch.put('box',0xbd4123,a,y+.9,b,.48,.05,.068,yaw)
     }else if(i===0||i===6){
       pipe(0x889b9b,a,y+.61,b,.037,1.3)
       pipe(0x34545a,a,y+1.24,b,.078,.16)
       batch.put('box',0xc3924d,a,y+1.34,b,.34,.055,.072,yaw+.43*i)
     }
   }
 },{offset:3.2}) // Beside the 9.6 m tree rows, never through a trunk.
}
