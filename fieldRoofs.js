import * as T from 'three'

// The film and its dirt mask repeat in physical units. Steel ribs are in
// the colour map; a matching normal and roughness map catch grazing light.
export function filmMaterial(){
 const n=128,albedo=new Uint8Array(n*n*4),normal=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=(j*n+i)*4,a=i*Math.PI*2/n,b=j*Math.PI*2/n
   const rib=Math.min(i,n-i),seam=Math.min(j,n-j)
   const ripple=Math.sin(7*a+Math.sin(b*4))*.35+Math.sin(19*a+3*b)*.16
   const v=(rib<2?134:rib===2?205:seam<1?207:245)+ripple*11
   albedo.set([v,v,v,255],k)
   normal.set([128+Math.round(15*ripple+Math.sign(i-64)*(rib===2?42:0)),128+Math.round(5*Math.cos(12*b+a)),255,255],k)
 }
 const texture=bytes=>{
   const map=new T.DataTexture(bytes,n,n)
   map.generateMipmaps=true
   map.wrapS=map.wrapT=T.RepeatWrapping
   map.minFilter=T.LinearMipmapLinearFilter
   map.magFilter=T.LinearFilter
   map.needsUpdate=true
   return map
 }
 const map=texture(albedo)
 return new T.MeshStandardMaterial({map,normalMap:texture(normal),roughnessMap:map,
   vertexColors:true,side:T.DoubleSide,roughness:.48,envMapIntensity:.76})
}

// Split a triangle at every rib station before lifting it. Working from a
// triangulated footprint preserves notches in L-shaped and recessed sheds.
function cut(points,axis,at,sign){
 const result=[]
 let a=points.at(-1)
 for(const b of points){
   const d=(a[axis]-at)*sign,e=(b[axis]-at)*sign
   if(d*e<0){
     const t=d/(d-e)
     result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
   }
   if(e>=0)result.push(b)
   a=b
 }
 return result
}
function strips(points,axis,step,draw){
 const values=points.map(p=>p[axis])
 const last=Math.ceil(Math.max(...values)/step)
 let remainder=points
 for(let i=Math.floor(Math.min(...values)/step)+1;i<last;i++){
   draw(cut(remainder,axis,i*step,-1))
   remainder=cut(remainder,axis,i*step,1)
 }
 draw(remainder)
}

export function greenhouse(b,ring,near,ctx,film){
 let dx=1,dz=0,long=0
 for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length],length=Math.hypot(X-x,Z-z)
   if(length>long){long=length;dx=(X-x)/long;dz=(Z-z)/long}
 }
 const local=ring.map(([x,z])=>[(x-b.x)*dx+(z-b.z)*dz,(z-b.z)*dx-(x-b.x)*dz])
 const span=local.map(p=>p[1]),min=Math.min(...span),width=Math.max(...span)-min
 if(width<.01)return
 const rows=Math.max(1,Math.round(width/8.3)),bay=width/rows
 const across=bay/(near?8:4),along=near?10:24
 const h=Math.max(2.4,Math.min(5.4,b.height||3.6)),rise=Math.min(h*.58,bay*.29)
 const sample=ctx.crop(b.x,b.z)
 const light=Math.min(1.12,Math.max(.63,.62+(sample.brightness??30)*.011))
 const green=Math.min(.13,Math.max(0,(sample.spring??25)*.0019))
 const {pos,uv,colors,faces}=film
 const welded=new Map()
 function vertex(u,v,wall=false,bottom=false){
   const key=Math.round(u*1e5)*1e8+Math.round(v*1e5)
   if(!wall&&welded.has(key))return welded.get(key)
   const x=b.x+dx*u-dz*(v+min),z=b.z+dz*u+dx*(v+min)
   const arch=Math.abs(Math.sin(Math.PI*v/bay))
   const top=h-rise+rise*Math.pow(arch,.72)
   const level=bottom?-.34:top
   const shade=light*(bottom?.36:wall?.77:.84+.16*arch)
   const id=pos.length/3
   pos.push(x,ctx.height(x,z)+level,z)
   uv.push((wall?u+v:u)/3,(wall?level:v)/2)
   colors.push((.73-green)*shade,.80*shade,.81*shade)
   if(!wall)welded.set(key,id)
   return id
 }
 function panel(points){
   if(points.length<3)return
   const ids=points.map(([u,v])=>vertex(u,v))
   for(let j=2;j<ids.length;j++){
     const a=ids[0],c=ids[j-1],d=ids[j]
     if(a!==c&&a!==d&&c!==d)faces.push(a,d,c)
   }
 }
 for(const p of local)p[1]-=min
 const triangles=T.ShapeUtils.triangulateShape(local.map(([x,z])=>new T.Vector2(x,z)),[])
 for(const tri of triangles){
   strips(tri.map(i=>local[i]),1,across,s=>{if(s.length>=3)strips(s,0,along,panel)})
 }
 // Walls share the roof breakpoints. Trim is pooled with all hardware in
 // the cell, regardless of the number of individual greenhouse footprints.
 for(let j=0;j<local.length;j++){
   const [u,v]=local[j],[U,V]=local[(j+1)%local.length]
   const cuts=[0,1]
   for(const [a,c,step] of [[u,U,along],[v,V,across]]){
     for(let t=Math.floor(Math.min(a,c)/step)+1;t*step<Math.max(a,c);t++)
       cuts.push((t*step-a)/(c-a))
   }
   cuts.sort((a,b)=>a-b)
   let prev=-1,last=-1
   for(const t of cuts){
     if(Math.abs(last-t)<1e-7)continue
     const a=u+t*(U-u),c=v+t*(V-v)
     const top=vertex(a,c,true)
     vertex(a,c,true,true)
     if(prev>=0)faces.push(prev,top,prev+1,prev+1,top,top+1)
     prev=top;last=t
     if(!near||t===1)continue
     const x=pos[top*3],z=pos[top*3+2],y=pos[top*3+1],base=pos[top*3+4]
     const end=Math.abs(V-v)>Math.abs(U-u)
     if(t===0||!end||Math.abs(Math.sin(c*Math.PI*2/bay))<.001)
       ctx.batch.put('box',0x859393,x,(base+y)/2,z,.079,y-base,.079)
     if(end&&Math.abs(Math.sin(c*Math.PI/bay))>.999&&Math.min(t,1-t)*Math.abs(V-v)>1.24){
       const yaw=Math.atan2(ring[j][1]-ring[(j+1)%ring.length][1],ring[(j+1)%ring.length][0]-ring[j][0])
       ctx.batch.put('box',0x587578,x,base+1.31,z,2.07,2.61,.15,yaw)
       ctx.batch.put('box',0xc4cbc7,x,base+1.32,z,.068,2.68,.18,yaw)
       ctx.batch.put('box',0xb6c9c5,x,base+2.68,z,2.34,.11,.29,yaw)
     }
   }
 }
}
