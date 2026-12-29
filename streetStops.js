import * as T from 'three'
import {gap} from './wayfinding.js'

// Original, illustrative furniture. Pin coordinates stay in the source layer.
// Draw one instanced batch per repeated shape, plus one bilingual fascia.
function board(site){
 const c=document.createElement('canvas')
 c.width=768;c.height=192
 const ctx=c.getContext('2d'),bus=site.kind==='bus'
 ctx.fillStyle=bus?'#0c3b62':'#113e33';ctx.fillRect(0,0,c.width,c.height)
 ctx.fillStyle=bus?'#ffba38':'#f3c57a'
 ctx.fillRect(0,184,768,8)
 ctx.fillRect(0,0,163,184)
 ctx.fillStyle=bus?'#102e48':'#1f533c'
 if(bus){
   ctx.beginPath();ctx.roundRect(31,33,101,110,15);ctx.fill()
   ctx.fillRect(42,139,17,13);ctx.fillRect(105,139,17,13)
   ctx.fillStyle='#ffba38'
   ctx.fillRect(40,61,83,43);ctx.fillRect(54,43,55,7)
   for(const x of [52,111]){ctx.beginPath();ctx.arc(x,122,8,0,6.29);ctx.fill()}
 }else{
   ctx.translate(82,89)
   for(let i=0;i<7;i++){ctx.rotate(2*Math.PI/7);ctx.beginPath();ctx.ellipse(0,40,12,24,0,0,6.3);ctx.fill()}
   ctx.beginPath();ctx.arc(0,0,13,0,6.3);ctx.fill();ctx.resetTransform()
 }
 ctx.textAlign='center';ctx.direction='rtl'
 ctx.fillStyle='#fffaf0';ctx.font='900 73px Cairo,Arial';ctx.fillText(site.ar,463,83,556)
 ctx.font='bold 49px Arial';ctx.fillStyle='#cae2e0';ctx.fillText(site.he,463,155,556)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

function build(site,shapes,body){
 const g=new T.Group(),dummy=new T.Object3D(),lists=[[],[],[]]
 const put=(type,color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>lists[type].push([color,x,y,z,w,h,d,rx,ry,rz])
 const box=(...args)=>put(0,...args)
 const steel=0x263943,light=0xadb6b7,wood=0x996641
 const w=site.decor.width,bus=site.kind==='bus',small=w<2
 let signY,signZ,signWidth=2.02
 if(bus){
   if(small){
     signY=2.2;signZ=.05;signWidth=1.18
     box(steel,0,1.12,0,.11,2.42,.11)
   }else{
     const blue=0x146391
     box(0x969594,0,-.12,0,w,.32,1.47)
     for(const i of [-1,1]){
       box(steel,i*1.4,1.23,-.49,.12,2.57,.13)
       box(light,i*1.4,.12,-.49,.23,.23,.24)
       box(steel,i*1.4,2.37,.01,.12,.09,1.33)
       box(steel,i*1.4,2.1,-.15,.08,.86,.08,.96)
       for(const q of [-.1,.21])box(steel,i*.94,.29,q,.07,.58,.07)
     }
     for(let j=0;j<4;j++)box(wood,0,.57,-.16+j*.14,2.16,.064,.119)
     for(let j=0;j<3;j++)box(wood,0,.77+j*.138,-.29-j*.014,2.16,.106,.054,-.1)
     for(let j=0;j<21;j++)box(j%3?0x38515d:blue,-1.28+j*.128,1.21,-.54,.085,1.95,.052,0,.34)
     box(steel,0,.27,-.54,2.79,.08,.066)
     box(blue,0,2.53,0,w,.13,1.49,-.042)
     for(let i=0;i<11;i++)box(0x5e859d,-1.46+i*.293,2.594,0,.04,.045,1.46,-.042)
     box(steel,0,2.27,.775,2.12,.565,.082)
     box(0xffe3ab,0,2.419,.18,1.97,.032,.086)
     signZ=.822;signY=2.27
   }
 }else{
   const green=0x204b38,roof=0xb79569
   signY=2.67;signZ=1.345;signWidth=Math.min(3.32,w-.22)
   box(0xb1a288,0,-.15,0,w,.37,3.27)
   for(const i of [-1,1])for(const k of [-1,1]){
     box(green,i*(w*.5-.17),1.47,k*1.23,.114,3.23,.114)
     box(0xc1b4a3,i*(w*.5-.17),.14,k*1.23,.25,.29,.25)
   }
   for(let j=0;j<21;j++)box(roof,w*(j/21-.476),3.142,0,w/25,.1,3.52)
   for(const i of [-1,1])box(green,0,3.02,1.26*i,w+.12,.17,.13)
   box(green,0,2.64,1.28,signWidth+.09,signWidth/4+.13,.12)
   for(let i=0;i<3;i++){
     const y=.28+i*.49,z=.86-i*.85
     box(wood,0,y,z,w-.38,.084,.77)
     for(const k of [-1,1])box(steel,k*(w*.5-.49),y/2,z,.12,y,.49)
     const n=Math.floor(w/.52)-1
     for(let j=0;j<n;j++){
       const x=(j-(n-1)/2)*.52,h=.29+((i*19+j*11)%13)*.023
       put(1,j%2?0xa85431:0xc27a4f,x,y+.2,z,.354,.32,.354)
       put(1,0xe09864,x,y+.32,z,.391,.072,.391)
       for(let k=0;k<9;k++){
         const a=k*2.4+j*.6,s=Math.sin(a),c=Math.cos(a)
         const r=k>4?.07:.13
         put(2,[0x355b29,0x577633,0x608832,0x447131][k%4],x+r*s,y+.35+h*(.23+k*.037),z+r*c,.134,h*.78,.085,k>4?.49:1.03,a,0)
         if(k>=3||i===2&&j%3!==0)continue
         const X=x+s*.122,Z=z+c*.122,Y=y+.4+h*(.66+.097*k)
         put(1,0x427539,X,Y-h*.36,Z,.018,h*.72,.018)
         const bloom=[0xf9cc3e,0xde4668,0xffead1,0xca6897][(i+j)%4]
         for(let m=0;m<5;m++)put(2,bloom,X+.045*Math.cos(m*1.257),Y,Z+.045*Math.sin(m*1.257),.088,.105,.067,.57,m*1.257,.5)
         put(2,0xf2b442,X,Y+.039,Z,.067,.064,.067)
       }
     }
   }
 }
 for(const [i,items] of lists.entries()){
   if(!items.length)continue
   const mesh=new T.InstancedMesh(shapes[i],body,items.length)
   items.forEach(([color,x,y,z,w,h,d,rx,ry,rz],k)=>{
     dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz)
     dummy.updateMatrix();mesh.setMatrixAt(k,dummy.matrix);mesh.setColorAt(k,new T.Color(color))
   })
   mesh.castShadow=mesh.receiveShadow=true;g.add(mesh)
 }
 const map=board(site)
 const material=new T.MeshStandardMaterial({map,roughness:.56,emissive:0xffffff,emissiveMap:map})
 const panel=new T.Mesh(shapes[3],material)
 panel.scale.set(signWidth,signWidth/4,1);panel.position.set(0,signY,signZ)
 g.add(panel)
 const {x,z,nx,nz}=site.decor
 g.position.set(x,0,z);g.rotation.y=Math.atan2(nx,nz);g.name=site.id
 return {g,material,dispose(){
   g.removeFromParent();map.dispose();material.dispose()
   for(const obj of g.children)if(obj.isInstancedMesh)obj.dispose()
 }}
}

export function streetStops(scene,local,height,lift){
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.36,1,10),new T.IcosahedronGeometry(.5,0),new T.PlaneGeometry()]
 const body=new T.MeshLambertMaterial()
 const active=new Map(),items=local.filter(s=>s.decor)
 function update(p,hour){
   for(const site of items){
     const {x,z}=site.decor,d=gap(p,site.decor)
     let item=active.get(site)
     if(!item&&d<135){
       item=build(site,shapes,body);active.set(site,item);scene.add(item.g)
     }
     if(!item)continue
     if(d>175){item.dispose();active.delete(site);continue}
     item.g.position.y=height(x,z)+lift(x,z)
     item.material.emissiveIntensity=hour<6.8||hour>17.7?.73:.12
   }
 }
 const blocked=(x,z)=>items.some(({decor:d,kind})=>{
   const u=x-d.x,v=z-d.z
   return Math.abs(u*d.nz-v*d.nx)<d.width/2+.21&&Math.abs(u*d.nx+v*d.nz)<(kind==='bus'?.91:1.91)
 })
 function dispose(){
   for(const item of active.values())item.dispose()
   active.clear();body.dispose();shapes.forEach(s=>s.dispose())
 }
 return {update,blocked,dispose}
}
