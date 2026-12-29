import * as T from 'three'
import {generator} from './habitatIndex.js'

// One opaque, mipmapped atlas for all tunnels. Painted mesh and reflected
// bands suggest shade cloth behind plastic without mobile transparency passes.
export function greenhouseFilm(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const c=canvas.getContext('2d'),rand=generator('field-film')
 function rect(x,y,w,h,color){
   c.fillStyle=color;c.fillRect(x,y,w,h)
 }
 function band(y,h,...colors){
   const g=c.createLinearGradient(0,y,0,y+h)
   colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
   rect(0,y,512,h,g)
 }
 band(0,209,'#889892','#eceddf','#fffbf3','#fafdf6','#ebeada','#879994')
 band(209,203,'#e9eee9','#e2e5d8','#acbcb4','#afc1bb','#534f3f')
 // Fine wrinkles, rain streaks and dirt where the film reaches the ground.
 for(let i=0;i<1200;i++){
   const x=rand()*512,y=rand()*390
   c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*10-5,y+rand()*40)
   c.strokeStyle=i%2?'#ffffff2a':'#44351a0a';c.lineWidth=.4+rand()*2.5;c.stroke()
 }
 for(let x=0;x<512;x+=256){
   rect(x,0,4,209,'#787f737d');rect(x+4,0,2,209,'#ffffffc9')
   rect(x,209,5,198,'#71776f87');rect(x+5,209,2,198,'#ffffff8a')
 }
 for(const y of [11,91,186]){
   band(y,4,'#4c5b58aa','#fffffff0','#c2c6bc')
 }
 // Roll-up sides, a fine ventilation screen and planting shadows.
 band(327,53,'#475551','#7d9170','#566f48','#3a4338')
 for(let i=0;i<1400;i++){
   const x=rand()*512,y=348+rand()*29
   rect(x,y,1+rand()*6,3+rand()*8,i%2?'#243e3149':'#c7cd8a4b')
 }
 for(let y=327;y<380;y+=2)rect(0,y,512,1,'#e6e9d942')
 for(let x=0;x<512;x+=3)rect(x,327,1,53,'#d3dacf36')
 for(let x=0;x<512;x+=128){
   rect(x,327,5,56,'#3a4540');rect(x+2,327,3,56,'#b7b4a9')
 }
 band(322,10,'#868c7f','#fcfff3','#b3bba9','#343c35')
 band(379,5,'#3e4640','#e3e6da','#8d8775')
 band(411,101,'#b0c0b9','#80968f','#57645e')
 for(let i=0;i<2;i++){
   const x=i*54+4
   rect(x,416,51,89,'#435049');rect(x+1,417,49,87,'#c0c7bf')
   rect(x+3,419,45,32,'#526453');rect(x+3,453,45,49,'#92a299')
   for(let j=0;j<45;j+=3)rect(x+3+j,453,1,49,'#60716a')
   for(let j=0;j<32;j+=2)rect(x+3,419+j,45,1,'#e1e5d53f')
   rect(i?x+4:x+42,455,4,9,'#3b413f')
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4
 return map
}

// Use the tightest bounding rectangle orientation, even for stepped or
// indented roofs. The rectangle only sets the axes, never the footprint.
function align(ring){
 let smallest=Infinity,xAxis,zAxis
 for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
   const length=Math.hypot(a-x,b-z)
   if(length<.001)continue
   const s=(a-x)/length,t=(b-z)/length
   const u=ring.map(([x,z])=>s*x+t*z),v=ring.map(([x,z])=>s*z-t*x)
   const w=Math.max(...u)-Math.min(...u),h=Math.max(...v)-Math.min(...v)
   if(w*h>=smallest)continue
   smallest=w*h;xAxis=w>=h?s:-t;zAxis=w>=h?t:s
 }
 return [xAxis,zAxis]
}

export function greenhouse(building,ring,near,ctx,film){
 const {pos,uv,colors,faces}=film
 const {height,crop}=ctx
 const [s,t]=align(ring),h=building.height||4
 const points=ring.map(([x,z])=>({u:s*x+t*z,v:s*z-t*x}))
 const min=Math.min(...points.map(p=>p.v)),max=Math.max(...points.map(p=>p.v))
 const rows=Math.max(1,Math.min(16,Math.round((max-min)/7.9)))
 const width=(max-min)/rows,steps=near?8:4
 const breaks=Array.from({length:rows*steps+1},(_,i)=>min+width*i/steps)
 const levels=[...breaks,...points.map(p=>p.v)].sort((a,b)=>a-b)
 const edges=points.map((p,i)=>{
   const b=points[(i+1)%points.length],du=b.u-p.u,dv=b.v-p.v
   return {p,b,du,dv,length:Math.hypot(du,dv),at:v=>p.u+(v-p.v)*du/dv}
 })
 // Two seasonal samples suggest broad changes in roof brightness and
 // underlying greenery. They cannot identify individual crops or materials.
 const sample=crop(building.x,building.z)
 const light=.66+Math.min(.33,(sample.brightness??20)*.011)
 const green=Math.min(1,(sample.spring+sample.late)/90)
 function vertex(u,v,y,U,V,tone){
   const x=u*s-v*t,z=u*t+v*s
   pos.push(x,height(x,z)+y,z);uv.push(U,1-V/512)
   colors.push(tone*light*(1-.16*green),tone*light,tone*light*(1-.1*green))
   return pos.length/3-1
 }
 const rise=f=>h*(.54+.46*Math.pow(Math.max(0,Math.sin(Math.PI*f)),.7))
 const elevation=v=>rise((v-min)/width-Math.floor((v-min)/width))
 // Split at each original vertex and arch division. Pair scanline crossings
 // within each strip so an L shape and a concave recess both stay open.
 let prior=[]
 for(let i=1;i<levels.length;i++){
   const lo=levels[i-1],hi=levels[i],mid=(lo+hi)*.5
   if(hi-lo<1e-7)continue
   const active=edges.filter(e=>(e.p.v>mid)!==(e.b.v>mid)).sort((a,b)=>a.at(mid)-b.at(mid))
   const row=Math.floor((mid-min)/width)
   const side=(v,left,right,n)=>{
     const f=(v-min)/width-row,first=pos.length/3
     const y=rise(f)
     for(let k=0;k<=n;k++){
       const u=left+(right-left)*k/n
       vertex(u,v,y,u/4.65,5+f*199,.81+.19*Math.sin(Math.PI*f))
     }
     return first
   }
   const current=[]
   for(let j=0;j<active.length;j+=2){
     const left=active[j],right=active[j+1]
     const a=left.at(lo),b=right.at(lo),x=left.at(hi),z=right.at(hi)
     const n=Math.max(1,Math.ceil(Math.max(b-a,z-x)/(near?6:14)))
     const join=prior[j/2]
     const bottom=join&&join.n===n&&join.row===row&&Math.abs(join.x-a)<1e-6&&Math.abs(join.z-b)<1e-6?
       join.top:side(lo,a,b,n)
     const top=side(hi,x,z,n)
     current.push({x,z,top,n,row})
     for(let k=0;k<n;k++){
       const l=bottom+k,r=top+k
       faces.push(l,r,l+1,l+1,r,r+1)
     }
   }
   prior=current
 }
 // Wall panels use the original perimeter, including all clipped corners.
 for(const e of edges){
   const {p,du,dv,length}=e
   if(length<.001)continue
   const cuts=[0,1]
   if(Math.abs(dv)>.00001)for(const v of breaks){
     const f=(v-p.v)/dv
     if(f>0&&f<1)cuts.push(f)
   }
   const n=Math.ceil(Math.abs(du)/(near?6:14))
   for(let j=1;j<n;j++)cuts.push(j/n)
   cuts.sort((a,b)=>a-b)
   let last
   for(const f of cuts){
     const u=p.u+du*f,v=p.v+dv*f,Y=elevation(v)
     const x=length*f/5.2
     const a=vertex(u,v,-.24,x,404,.61)
     vertex(u,v,Y,x,395-Y/h*177,.97)
     if(last!=null)faces.push(last,last+1,a,a,last+1,a+1)
     last=a
   }
   if(!near||Math.abs(dv)<length*.82||length<3.3)continue
   // Leave a strip of frame on each side and fit a sliding farm door in a
   // complete bay. Face outward without extending into a neighbouring lane.
   const bay=Math.round((p.v+dv*.5-min)/width-.5)
   const f=(min+(bay+.5)*width-p.v)/dv
   if(Math.min(f,1-f)*length<1.3||width<3.2)continue
   const u=p.u+du*f,v=p.v+dv*f
   const dx=(du*s-dv*t)/length,dz=(du*t+dv*s)/length
   const x=u*s-v*t,z=u*t+v*s
   const clearance=ctx.index.clearance(x+dz*.16,z-dx*.16)
   if(clearance<.15||ctx.index.occupied(x+dz*.3,z-dx*.3,.2,building))continue
   const y0=height(x,z),yaw=Math.atan2(-dz,dx)
   const doorH=Math.min(2.48,h*.73)
   const put=(w,H,D,L,y)=>ctx.batch.put('box',0x8c9691,x+L*dx+.08*dz,y,z+L*dz-.08*dx,w,H,D,yaw)
   put(2.79,.116,.16,0,y0+doorH)
   for(const offset of [-1.21,1.21])put(.08,doorH+.32,.12,offset,y0+doorH*.5-.12)
   const base=pos.length/3
   for(const offset of [-1.2,1.2])for(const top of [false,true]){
     pos.push(x+dx*offset+.055*dz,y0+(top?doorH:-.21),z+dz*offset-.055*dx)
     uv.push((offset<0?4:109)/512,1-(top?415:506)/512);colors.push(.9,.98,.98)
   }
   faces.push(base,base+1,base+2,base+2,base+1,base+3)
 }
}
