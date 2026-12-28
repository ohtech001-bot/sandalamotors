import {generator} from './habitatIndex.js'
import {stoneStrip} from './courtyards.js'

// The map has home outlines, not property lines. These small raised garden
// beds fit only the gaps within residential parcels. All distances in metres.
export function planHomePlots(data,index){
 const beds=[],bins=new Map(),key=(x,z)=>Math.floor(x/24)*4096+Math.floor(z/24)
 const near=(x,z)=>bins.get(key(x,z))
 const blocked=(x,z,r=.8)=>near(x,z)?.some(b=>{
   if(!b.active)return false
   const u=Math.abs((x-b.x)*b.dx+(z-b.z)*b.dz)-b.w
   const v=Math.abs((z-b.z)*b.dx-(x-b.x)*b.dz)-b.d
   return u<=r&&v<=r&&(u<=0||v<=0||u*u+v*v<=r*r)
 })||false
 function fits(x,z,dx,dz,w,d,r){
   if(index.parcel(x,z)?.kind!=='residential'||index.occupied(x,z,4.35))return false
   if(near(x,z)?.some(b=>Math.hypot(x-b.x,z-b.z)<r+b.r+1.9))return false
   // Test the rectangle and leave the pavement, driveways, mosque and steps
   // clear. Checking only the centre misses short roads at T-junctions.
   for(const u of [-w,-w/2,0,w/2,w])for(const v of [-d,0,d]){
     const a=x+dx*u-dz*v,b=z+dz*u+dx*v
     if(!index.legal([a,b])||index.clearance(a,b,3)<2.65||index.occupied(a,b,4.36)||
       index.sanctuary(a,b,9)||index.parcel(a,b)?.kind!=='residential')return false
   }
   return true
 }
 for(const road of data.roads){
   if(!['residential','tertiary','unclassified','secondary'].includes(road.kind))continue
   const rand=generator('court-'+road.id)
   for(let j=1;j<road.points.length;j++){
     const [a,b]=road.points[j-1],[c,f]=road.points[j]
     const len=Math.hypot(c-a,f-b)
     for(const side of [-1,1])for(let t=3+rand()*3;t<len;t+=8.5+rand()*3.9){
       const dx=side*(c-a)/len,dz=side*(f-b)/len
       const w=2.47+rand()*1.46,d=1.22+rand()*.59,r=Math.hypot(w,d)
       const offset=road.width*.5+d+2.97+rand()*1.78
       const x=a+(c-a)*t/len-dz*offset,z=b+(f-b)*t/len+dx*offset
       if(!fits(x,z,dx,dz,w,d,r))continue
       const bed={x,z,dx,dz,w,d,r,style:Math.floor(rand()*6),active:true}
       beds.push(bed)
       // Include a whole neighbour bin for walk, drive and camera radii.
       const k=key(x,z)
       for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
         const id=k+i*4096+j
         if(!bins.has(id))bins.set(id,[])
         bins.get(id).push(bed)
       }
     }
   }
 }
 function reserveShops(clear){
   for(const b of beds)b.active=clear(b.x,b.z,b.r+.66)
 }
 return {beds,blocked,reserveShops}
}

// No extra textures or draw batches. The footprint and low wall persist at
// both distances. Small capstones, flowering ground cover and shadows stream.
export function renderHomePlots(beds,near,{height,batch,quality,shadows,shell}){
 for(const {x,z,dx,dz,w,d,style,active} of beds){
   if(!active)continue
   const yaw=Math.atan2(-dz,dx),base=height(x,z)
   const X=(u,v)=>x+dx*u-dz*v,Z=(u,v)=>z+dz*u+dx*v
   const stone=[0xc0b49e,0xd8d3c5,0xc6beae][style%3],top=[1.21,.51,1.44,.78,.68,.47][style]
   const box=(u,v,y,width,h,depth,color)=>batch.put('box',color,X(u,v),base+y,Z(u,v),width,h,depth,yaw)
   const slope=Math.max(...[-w,w].flatMap(u=>[-d,d].map(v=>Math.abs(height(X(u,v),Z(u,v))-base))))
   const foot=-slope-.08,lip=top+slope*.48
   box(0,0,(lip+foot)/2,w*2,lip-foot,d*2,stone)
   box(0,0,lip+.015,w*2-.39,.04,d*2-.39,0x72553d)
   const side=style%2?1:-1
   const tall=style===1
   const u=side*(w-1.72),h=tall?5.9:3.98+.22*style
   const span=tall?2.36:Math.min(h*1.12,5.25)
   const a=X(u,.08),b=Z(u,.08)
   batch.put(tall?'pine':'olive',tall?0x889f76:0xb3c19a,a,base+lip,b,span,h,span,yaw+style*.39)
   if(!near)continue
   shadows.shade(a,b,Math.max(2,span*.78))
   shadows.strip(X,Z,-w,w,-d,-.48,.54)
   for(const side of [-1,1])shadows.strip((v,u)=>X(u,v),(v,u)=>Z(u,v),-d,d,side*w,side*.39,.49)
   batch.put('drum',0x655039,a,base+lip+h*.15,b,.12,h*.31,.125)
   const inset=-side*(w-1.26)
   batch.put('bush',0x748455,X(inset,0),base+lip-.08,Z(inset,0),2.2,1.02+.17*style,1.64,yaw)
   const rough=style===0||style===2||style===3
   if(rough&&shell){
     stoneStrip(shell,X,Z,base,-d-.009,0,2*w,foot,lip,6)
     for(const s of [-1,1]){
       stoneStrip(shell,(v,u)=>X(u,s*v),(v,u)=>Z(u,s*v),base,s*(w+.009),0,2*d,foot,lip,6)
     }
   }
   if(quality===0)continue
   for(const s of [-1,1]){
     box(0,s*(d-.078),lip+.034,2*w+.068,.091,.23,0xeee1cb)
     box(s*(w-.08),0,lip+.034,.22,.089,d*2-.388,0xe8d5b8)
   }
   if(style%3===0)batch.put('planter',0xffbbdc,X(inset,-d+.21),base+lip-.08,Z(inset,-d+.21),2.15,.77,.85,yaw)
   if(rough&&shell)continue
   // Jointed front course and returns. Keep the plain backing as the
   // distant version, also filling any variation in soil level at the foot.
   const tones=[0xd8c3a7,0xc8b59e,0xe1cfb5,0xcdb99f,0xd3c4ad]
   const n=Math.ceil(2*w/1.12),width=2*w/n
   for(let i=0;i<n;i++)box((i+.5)*width-w,-d-.01,lip*.51,width-.018,lip*.94,.032,tones[(i+style)%5])
   for(const s of [-1,1])for(let i=0;i<3;i++){
     box(s*(w+.01),(i-1)*2*d/3,lip*.51,.032,lip*.94,d*2/3-.018,tones[(i+style)%5])
   }
 }
}
