import * as T from 'three'
import transit from './assets/geodata/stops.json' with {type:'json'}
import commerce from './assets/geodata/commerce.json' with {type:'json'}
import {onMap,gap} from './wayfinding.js'

// Preserve the source pin. Only move the decorative mesh and the rider's
// access point, staying on the same side and off the running surface.
export function neighborhoodStops(geo,habitat,net,route){
 const places=[]
 for(const pin of [...commerce.places,...transit.stops]){
   const stop=net.project(pin.x,pin.z,net.segments,net.largest)
   if(!stop||!route.safe(stop.x,stop.z)||!net.route(route.start.x,route.start.z,stop))continue
   const {edge}=stop,dx=edge.dx/edge.length,dz=edge.dz/edge.length
   const side=(pin.x-stop.x)*dz-(pin.z-stop.z)*dx<0?-1:1
   const nx=-side*dz,nz=side*dx,nursery=pin.kind==='nursery'
   let decor
   for(const width of nursery?[6.2,4.6,3]:[3.15,1.35]){
     for(const offset of [0,1,-1,2,-2,3,-3,4,-4,6,-6,8,-8]){
       const d=edge.r+(nursery?3.55:1.52)
       const x=stop.x-nx*d+offset*dx,z=stop.z-nz*d+offset*dz
       const available=[-.5,-.25,0,.25,.5].every(t=>{
         const a=x+dx*width*t,b=z+dz*width*t
         const road=net.project(a,b)
         return onMap(geo,a,b,4)&&road.distance>road.edge.r+.93&&!habitat.blocked(a,b,.84)&&
           !habitat.sanctuary(a,b,5)&&places.every(s=>gap(s.decor,{x:a,z:b})>s.decor.width/2+.55)
       })
       if(!available)continue
       decor={x,z,nx,nz,width}
       break
     }
     if(decor)break
   }
   if(!decor)continue
   if(side>0&&!edge.road.oneway)stop.a+=Math.PI
   places.push({...pin,stop,decor,local:true})
 }
 return places
}

export function streetStops(scene,geo,height,habitat,net,route){
 const places=neighborhoodStops(geo,habitat,net,route)
 function blocked(x,z,r=.32){
   return places.some(({decor:d})=>{
     const a=x-d.x,b=z-d.z
     return Math.abs(a*d.nx+b*d.nz)<.64+r&&Math.abs(a*d.nz-b*d.nx)<d.width/2+r
   })
 }
 const dispose=()=>{for(const obj of objects){
   obj.removeFromParent();obj.geometry.dispose();obj.material.map?.dispose();obj.material.dispose();obj.dispose?.()
 }}
 const objects=[]
 if(!scene||!places.length)return {places,blocked,dispose}
 const atlas=document.createElement('canvas')
 atlas.width=768;atlas.height=128*places.length
 const ctx=atlas.getContext('2d'),signs=[],uv=[]
 const boxes=[],pots=[],leaves=[],temp=new T.Object3D(),base=new T.Object3D()
 const steel=0x233844,wood=0xae7043,slate=0x21513f,pine=0x254d39
 places.forEach(({decor,kind,ar,he,id},i)=>{
   const {x,z,nx,nz,width:w}=decor,half=w/2
   base.position.set(x,height(x,z)+.075,z)
   base.rotation.y=Math.atan2(nx,nz);base.updateMatrix()
   function add(batch,c,a,b,d,W,H,D,tilt=0,spin=0){
     temp.position.set(a,b,d);temp.scale.set(W,H,D);temp.rotation.set(0,spin,tilt,'YXZ')
     temp.updateMatrix()
     batch.push([base.matrix.clone().multiply(temp.matrix),new T.Color(c)])
   }
   const box=(...args)=>add(boxes,...args)
   const nursery=kind==='nursery',accent=nursery?pine:slate,frame=nursery?wood:0xc1c7bd
   box(0x92928a,0,.02,0,w,.15,1.32)
   for(const s of [-1,1]){
     box(frame,s*(half-.09),1.34,-.46,.107,2.66,.115)
     box(frame,s*(half-.09),2.58,.08,.1,.1,1.46)
     box(frame,s*(half-.16),.31,0,.086,.58,.53)
   }
   if(nursery){
     for(let j=0;j<13;j++)box(wood,0,2.71,-.63+j*.108,w,.105,.067)
     for(const side of [-1,1]){
       box(wood,side*(half-.11),1.34,.63,.094,2.61,.09)
       box(wood,side*(half-.37),2.32,.63,.061,.76,.084,side*-.79)
       box(0x403729,side*(half-.11),.21,.63,.131,.33,.123)
     }
     for(const a of [-.35,0,.35])box(0x72442f,w*a,.69,-.42,.08,1.29,.08)
     const count=Math.floor(w/.49)
     for(let j=0;j<3;j++){
       const y=.32+j*.51,d=.38-.34*j
       box(wood,0,y,d,w-.14,.084,.38)
       for(let k=0;k<count;k++){
         const a=(k-(count-1)/2)*.46,seed=k*7+j*17
         const pot=[0x924a32,0xc57851,0x414541,0xb29873][(Math.floor(k/3)+j)%4]
         const r=.116+(seed%5)*.014,h=r*1.38
         add(pots,pot,a,y+.04+h/2,d,r,h,r)
         add(pots,pot,a,y+.04+h,d,r+.012,.036,r+.012)
         add(pots,0x372b20,a,y+.059+h,d,r-.01,.015,r-.01)
         const flower=[0xeab657,0xb7336a,0xb78cd4,0xf3e5cf][(Math.floor(k/2)+j)%4]
         for(let l=0;l<8;l++){
           const angle=seed+2.4*l,s=Math.sin(angle),c=Math.cos(angle)
           const size=(.094+.064*(.5+.5*s))*(seed%3===0?1.37:.92)
           add(leaves,[0x265123,0x699346,0x496e34,0x597853][(seed+l)%4],
             a+c*.073,y+h+.14,d-s*.073,.04,size,.063,-.4-.13*l,angle)
           if(k%3&&l<4)add(leaves,flower,a+c*.07,y+h+.24+.033*s,d-s*.07,.048,.042,.056,-.4,angle)
         }
       }
     }
   }else{
     // The stop seen from the uphill lane at 12:32 has a pale guard,
     // closely spaced vertical bars, a green lip and a timetable case.
     if(id==='n5210707639'){
       for(let j=-half;j<=half;j+=.146)box(0xeeeeea,j,.7,.59,.036,1.15,.046)
       for(const h of [.16,1.27])box(0xf6f4ef,0,h,.59,w,.058,.05)
       box(steel,0,1.53,-.36,.79,1.32,.12)
       box(0xf2efdf,0,1.53,-.286,.72,1.25,.038)
       for(let j=0;j<9;j++)box(0x919082,0,1.88-j*.084,-.261,.52,.016,.02)
     }
     box(accent,0,2.67,.03,w+.14,.124,1.55)
     box(0x91ae8c,0,2.7,.81,w+.14,.032,.039)
     for(let j=-half+.18;j<half-.15;j+=.14)box(frame,j,.64,-.51,.032,1.12,.042)
     for(const h of [.12,1.2])box(frame,0,h,-.51,w,.047,.056)
     box(0xe4e1ce,0,1.65,-.48,w*.36,1.36,.11)
     box(0xf4b430,half-.15,2.98,.31,.27,.52,.12)
     box(steel,half-.15,2.86,.34,.066,.57,.065)
     box(0xfff1bf,0,2.55,.064,w*.5,.035,.18)
     for(let j=-half+.13;j<half;j+=.21)box(0x87a692,j,2.745,.04,.041,.034,1.48)
     for(let j=0;j<4;j++){
       box(wood,0,.59,-.13+j*.135,w-.24,.07,.115)
       box(wood,0,.78+j*.132,-.273,w-.24,.102,.048)
     }
   }
   const W=Math.min(w-.12,nursery?3.65:2.95),H=nursery?.68:.48,Y=2.23
   box(accent,0,Y,.37,W,H,.076)
   ctx.fillStyle=nursery?'#16432e':'#1c4b3e'
   ctx.fillRect(0,128*i,768,128)
   ctx.fillStyle='#f6bb37';ctx.fillRect(0,128*i+120,768,7)
   ctx.fillStyle='#fff';ctx.textAlign='center';ctx.direction='rtl'
   ctx.font='bold 54px Cairo, Arial';ctx.fillText(ar,384,128*i+57,705)
   ctx.font='bold 33px Arial';ctx.fillText(he,384,128*i+105,705)
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
     const pos=new T.Vector3((u-.5)*W,Y+(v-.5)*H,.414).applyMatrix4(base.matrix)
     signs.push(pos.x,pos.y,pos.z);uv.push(u,1-(i+.984-.968*v)/places.length)
   }
 })
 function batch(items,geometry,metalness,roughness){
   if(!items.length){geometry.dispose();return}
   const model=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({metalness,roughness}),items.length)
   items.forEach(([matrix,color],i)=>{model.setMatrixAt(i,matrix);model.setColorAt(i,color)})
   scene.add(model);objects.push(model)
 }
 batch(boxes,new T.BoxGeometry(),.23,.55)
 batch(pots,new T.CylinderGeometry(1,.72,1,10),.06,.71)
 batch(leaves,new T.IcosahedronGeometry(1),0,.82)
 const labels=new T.BufferGeometry()
 labels.setAttribute('position',new T.Float32BufferAttribute(signs,3))
 labels.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace
 const sign=new T.Mesh(labels,new T.MeshBasicMaterial({map}))
 scene.add(sign);objects.push(sign)
 return {places,blocked,dispose}
}
