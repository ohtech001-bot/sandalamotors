import {generator} from './habitatIndex.js'
import {stoneStrip} from './courtyards.js'
import {onForecourt} from './facilityLots.js'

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
   if(index.parcel(x,z)?.kind!=='residential'||index.occupied(x,z,4.35)||onForecourt(x,z))return false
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
 // Low front walls, seen along nearly every street of the filmed ride.
 // They stand behind the pavement and stay open at the door and the drive.
 if(data.village)for(const house of index.buildings){
   if(house.kind!=='yes'||house.fieldRoof||house.custom||house.landmark)continue
   const rand=generator('wall-'+house.id),p=house.points
   if(rand()<.13)continue
   let front
   for(let i=0;i<p.length;i++){
     const [a,b]=p[i],[c,f]=p[(i+1)%p.length],len=Math.hypot(c-a,f-b)
     if(len<4.5)continue
     const mx=(a+c)/2,mz=(b+f)/2
     let nx=(f-b)/len,nz=(a-c)/len
     if((mx-house.x)*nx+(mz-house.z)*nz<0){nx=-nx;nz=-nz}
     const clear=index.clearance(mx,mz)
     if(clear>9.8||clear<4.3||index.clearance(mx+nx,mz+nz)>clear-.72)continue
     if(!front||clear<front.clear)front={mx,mz,nx,nz,len,clear}
   }
   if(!front)continue
   const {mx,mz,nx,nz,len,clear}=front,out=clear-3.02,dx=-nz,dz=nx
   const tall=[.72,.95,1.25,1.5][Math.floor(rand()*4)],skin=Math.floor(rand()*4)
   const from=-len/2-1.7,to=len/2+1.7,drive=rand()<.5?-1:1
   const gaps=[[-1.15,1.15],drive<0?[from,from+3.3]:[to-3.3,to]]
   let run=null
   const close=()=>{
     if(run&&run.b-run.a>1.4){
       const u=(run.a+run.b)/2,w=(run.b-run.a)/2
       const room=(a,b,r)=>!index.occupied(a,b,r)&&!index.sanctuary(a,b,r+1)
       const plant=rand()<.62?(rand()-.5)*w:null,bx=mx+nx*(out-.75)+dx*u,bz=mz+nz*(out-.75)+dz*u
       const fits=plant!=null&&room(bx+dx*plant,bz+dz*plant,.9)&&room(bx+dx*(plant+1.5),bz+dz*(plant+1.5),.8)
       const bed={x:mx+nx*out+dx*u,z:mz+nz*out+dz*u,dx,dz,w,d:.15,r:w,wall:true,tall,skin,active:true,
         tree:fits?plant:null,nx,nz}
       beds.push(bed)
       const k=key(bed.x,bed.z)
       for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
         const id=k+i*4096+j
         if(!bins.has(id))bins.set(id,[])
         bins.get(id).push(bed)
       }
     }
     run=null
   }
   for(let u=from+.25;u<to;u+=.5){
     const x=mx+nx*out+dx*u,z=mz+nz*out+dz*u
     const good=!gaps.some(([a,b])=>u>a&&u<b)&&!onForecourt(x,z)&&index.legal([x,z])&&index.parcel(x,z)?.kind==='residential'&&
       index.clearance(x,z,4)>2.85&&!index.occupied(x,z,1.15)&&!index.sanctuary(x,z,9.4)&&!blocked(x,z,.9)
     if(!good)close()
     else if(run)run.b=u+.25
     else run={a:u-.25,b:u+.25}
   }
   close()
 }
 function reserveShops(clear){
   for(const b of beds)b.active=clear(b.x,b.z,b.wall?.9:b.r+.66)&&
     (!b.wall||clear(b.x+b.dx*b.w,b.z+b.dz*b.w,.9)&&clear(b.x-b.dx*b.w,b.z-b.dz*b.w,.9))
 }
 return {beds,blocked,reserveShops}
}

function frontWall({x,z,dx,dz,w,nx,nz,tall,skin,tree},near,{height,batch,quality,shadows,shell}){
 const yaw=Math.atan2(-dz,dx),parts=Math.max(1,Math.round(w/(near?quality>1?1.6:2.4:6)))
 const tone=[0xd9c7a6,0xeee9dd,0xc9bba3,0xe2d6bf][skin],step=2*w/parts
 for(let i=0;i<parts;i++){
   const u=(i+.5)*step-w,a=x+dx*u,b=z+dz*u
   const g=[-.5,0,.5].map(k=>height(a+dx*step*k,b+dz*step*k)),low=Math.min(...g)-.1,top=Math.max(...g)+tall
   batch.put('box',tone,a,(low+top)/2,b,step+.01,top-low,.24,yaw)
   if(near)batch.put('box',0xf1e9d9,a,top+.035,b,step+.05,.09,.34,yaw)
   if(near&&quality>0&&skin%2===0&&shell){
     // Fieldstone facing on the street side, like the terraces in the film.
     const X=(s,t)=>a+dx*s+nx*t,Z=(s,t)=>b+dz*s+nz*t
     const flip=dx*nz-dz*nx>0
     stoneStrip(shell,(s,t)=>X(flip?s:-s,-t),(s,t)=>Z(flip?s:-s,-t),0,-.128,0,step,low,top,6)
   }
   // Railing above the lowest walls.
   if(near&&quality>0&&tall<.9){
     batch.put('box',0x3d4442,a,top+.52,b,step,.045,.045,yaw)
     const n=quality>1?Math.round(step/.42):2
     for(let k=0;k<n;k++)batch.put('box',0x3d4442,a+dx*((k+.5)/n-.5)*step,top+.28,b+dz*((k+.5)/n-.5)*step,.032,.48,.032,yaw)
   }
 }
 if(near)shadows.strip((u,v)=>x+dx*u+nx*v,(u,v)=>z+dz*u+nz*v,-w,w,.12,.7,.46)
 if(tree==null)return
 const a=x+dx*tree-nx*.75,b=z+dz*tree-nz*.75,y=height(a,b),h=2.5+tall*.9
 batch.put('olive',skin%2?0xa9c98a:0xbfc79c,a,y-.05,b,h*.78,h,h*.78,tree*2)
 if(near)batch.put('bush',0x7f9a5c,a+dx*1.5,y-.05,b+dz*1.5,1.5,tall+.55,1.1,yaw)
}

// No extra textures or draw batches. The footprint and low wall persist at
// both distances. Small capstones, flowering ground cover and shadows stream.
export function renderHomePlots(beds,near,{height,batch,quality,shadows,shell}){
 for(const bed of beds){
   const {x,z,dx,dz,w,d,style,active}=bed
   if(!active)continue
   if(bed.wall){frontWall(bed,near,{height,batch,quality,shadows,shell});continue}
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
