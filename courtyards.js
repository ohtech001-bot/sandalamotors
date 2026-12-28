import * as T from 'three'

// Ground contact for walls, also visible on devices without shadow maps.
// A single transparent mesh per near cell fades out across the pavement.
export function contactMesh(height){
 const xyz=[],rgba=[],faces=[]
 function strip(px,pz,u,v,d=0,width=.94,strength=.45){
   const segments=Math.ceil((v-u)/2.25)
   for(let j=0;j<=segments;j++){
     const n=xyz.length/3,a=u+(v-u)*j/segments
     for(const k of [0,.29,1]){
       const x=px(a,d+k*width),z=pz(a,d+k*width)
       xyz.push(x,height(x,z)+.116,z)
       rgba.push(.021,.015,.012,k===0?strength:k===1?strength*.47:0)
     }
     if(j)for(let i=n;i<n+2;i++)faces.push(i-3,i-2,i,i,i-2,i+1)
   }
 }
 function shade(x,z,r){
   const n=xyz.length/3,count=10
   xyz.push(x,height(x,z)+.124,z)
   rgba.push(.028,.022,.014,.46)
   for(let j=0;j<count;j++){
     const a=j*Math.PI*2/count,u=x+r*Math.sin(a),v=z+r*Math.cos(a)
     xyz.push(u,height(u,v)+.124,v)
     rgba.push(.028,.022,.014,0)
     faces.push(n,n+j+1,n+1+(j+1)%count)
   }
 }
 function finish(group,material){
   if(!xyz.length)return
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
   geometry.setIndex(faces)
   const m=new T.Mesh(geometry,material)
   m.name='Street contact'
   m.renderOrder=-2
   group.add(m)
 }
 return {strip,shade,finish}
}

// Work back from the pavement until both ends and the full run fit. Keep
// the gate aligned to the door even on uncentred entrances. The return
// walls run to the building so gardens read as enclosed private space.
export function garden({shell,length,entry,room,at,px,pz,solid,trim,wood,rail,variant,add,index,base,angle,contact,quality}){
 const end=Math.min(length*.45,Math.max(6.5,Math.abs(entry)+2.48))
 if(end-Math.abs(entry)<1.93)return
 const count=Math.ceil(end*2/.85)
 let d=4.35
 for(let j=0;j<=count;j++){
   const u=(2*j/count-1)*end
   d=Math.min(d,index.clearance(px(u,0),pz(u,0))-.96)
   if(d<1.62)return
 }
 for(let j=0;j<=count;j++){
   const u=(2*j/count-1)*end
   if(!room(u,d)||!room(u,d*.53))return
 }
 const cream=0xf2e8d4
 const stone=[0xd8c4a8,0xe4decf,0xc0b19b,0xc2aea0,0xe7e1d9,0xd1c2b1][variant]
 const grade=at(entry,d),doorWidth=variant===4?1.26:1.02
 const cap=grade+.96+(variant%3)*.16
 const high=grade+1.67+(variant%2)*.18
 contact.strip(px,pz,-end,end,d,.62,.5)
 for(const k of [-1,1]){
   const post=entry+doorWidth*k,u=(post+k*end)*.5,width=Math.abs(end*k-post)
   const floor=Math.min(at(k*end,d),at(post,d))-.33
   const lip=Math.max(cap,at(k*end,d)+.68)
   const foot=Math.min(at(k*end,0)-.29,floor)
   solid(stone,u,(lip+floor)/2,d,width,lip-floor,.23)
   solid(cream,u,lip,d,width+.06,.086,.32)
   // Masonry returns use the same limestone courses as the house. Fade
   // near the soil and below the projecting cap without extra draw calls.
   const {xyz,rgb,faces,uv}=shell
   const panels=Math.ceil(width/3.35)
   const kind=[0,1,7,2,0,1][variant]
   for(let i=0;i<panels;i++){
     const edge=u-width/2+width*i/panels
     const ys=[floor,lip-.245,lip-.037]
     const n=xyz.length/3
     for(let j=0;j<3;j++){
       const light=[.33,.88,.52][j]
       for(const k of [0,1]){
         const a=edge+k*width/panels
         xyz.push(px(a,d+.122),base+ys[j],pz(a,d+.122))
         rgb.push(light,light,light)
         uv.push((7.012+k*width/panels*.273)/8,1-(kind+.032+Math.min(.93,(lip-ys[j])*.281))/8)
       }
       if(j<2){
         const a=n+2*j
         faces.push(a,a+2,a+3,a,a+3,a+1)
       }
     }
   }
   solid(stone,k*end,(lip+foot)/2,d/2,.216,lip-foot,d)
   solid(cream,k*end,lip,d/2,.29,.086,d)
   solid(trim,post,(high+floor)/2,d,.33,high-floor,.386)
   solid(trim,k*end,(floor+lip)/2,d,.33,lip-floor+.43,.365)
   solid(cream,post,high,d,.422,.092,.461)
   solid(rail,post,high+.08,d,.21,.086,.218)
   solid(0xe2d1aa,post,high+.19,d,.168,.153,.168)
   solid(rail,post,high+.303,d,.226,.064,.226)
   if(variant%2){
     solid(rail,u,lip+.335,d,width,.05,.059)
     const n=Math.ceil(width/1.42)
     for(let i=1;i<n;i++)solid(rail,post+width*k*i/n,lip+.174,d,.04,.34,.04)
     solid(rail,u,lip+.162,d,width,.045,.048)
   }else if(width>3.55){
     const n=Math.ceil(width/3.29)
     for(let j=1;j<n;j++)solid(trim,post+width*k*j/n,(lip+floor)/2,d,.201,lip-floor,.29)
   }
   // Lower hedge and occasional columnar evergreen sheltered by the wall.
   const v=d-.65
   if(width<1.7||!index.clear(px(u,v),pz(u,v),.72))continue
   const tall=k===(variant%2?1:-1)&&width>2.27&&d>2.11
   const x=px(u,v),z=pz(u,v),y=base+at(u,v)
   if(tall)add('pine',0x829966,x,y-.055,z,2.32,4.8+.24*variant,2.1,angle+.32)
   if(!tall||quality>0)add('bush',0x86a14f,x,y-.135,z,Math.min(width*.91,3.8),1.72+.16*(variant%3),1.48,angle)
   if(!tall&&quality>0&&variant%2===0){
     add('planter',0xfacbe2,px(u,v+.51),y+.67,pz(u,v+.51),Math.min(3,width),1.145,.95,angle)
   }
 }
 const h=high-grade-.16
 solid(rail,entry,grade+h*.5,d,doorWidth*2-.23,h,.065)
 if(variant%2)for(let j=-4;j<=4;j++)solid(wood,entry+j*.19,grade+h*.5,d+.048,.157,h-.136,.058)
 else for(let j=0;j<8;j++)solid(variant===0?wood:0x70675e,entry,grade+h*(j+.5)/8,d+.042,doorWidth*2-.34,h*.098,.051)
 solid(rail,entry,grade+h*.5,d+.095,.074,h,.052)
 solid(0xc8a46c,entry+.116,grade+.96,d+.12,.036,.305,.065)
 // Intercom and metal letter slot.
 solid(rail,entry+doorWidth,grade+1.21,d+.201,.173,.236,.044)
 solid(0xc2beb6,entry+doorWidth,grade+1.245,d+.226,.129,.085,.018)
}
