import {contains,generator} from './habitatIndex.js'
import {lengthOf,onLine} from './wayfinding.js'
import {pianoFrontage} from './shopCorrections.js'

// Road edge furnishings are illustrative and anonymous. Place objects against
// the actual road/footprint index, keeping the entire driveable width open.
// Keep this plan independent of render distance, so collisions never pop in.
export function planMargins(geo,habitat,keepOut=/** @type {(x:number,z:number,r:number)=>boolean} */(()=>false)){
 const items=[],wires=[],cells=new Map(),key=(x,z)=>Math.floor(x/22)*4096+Math.floor(z/22)
 const neighbours=(x,z)=>cells.get(key(x,z))||[]
 function at(x,z,r=.38){
   for(const q of neighbours(x,z)){
     const u=Math.abs((x-q.x)*q.c-(z-q.z)*q.s)-q.w
     const v=Math.abs((x-q.x)*q.s+(z-q.z)*q.c)-q.l
     if(u<r&&v<r&&(u<0||v<0||u*u+v*v<r*r))return q
   }
   return null
 }
 const blocked=(x,z,r=.38)=>!!at(x,z,r)
 function add(q){
   items.push(q)
   const k=key(q.x,q.z)
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const cell=k+i*4096+j
     if(!cells.has(cell))cells.set(cell,[])
     cells.get(cell).push(q)
   }
   return q
 }
 // White car parked nose-in by the cafe in the 03:26 frame. Use an
 // anonymous fleet body and the same slope, contact and culling as traffic.
 if(geo.roads.some(r=>r.id==='w678236166')&&geo.roads.some(r=>r.id==='w123803822')){
   const {anchor,nx,nz}=pianoFrontage(geo)
   const x=anchor.x+9.25*nz-.68*nx,z=anchor.z-9.25*nx-.68*nz
   const a=Math.atan2(nx,nz)-.18,c=Math.cos(a),s=Math.sin(a)
   const clear=[-1,0,1].every(i=>[-1,-.5,0,.5,1].every(j=>{
     const px=x+c*i*1.03+s*j*2.32,pz=z-s*i*1.03+c*j*2.32
     return habitat.clearance(px,pz)>.38&&!keepOut(px,pz,.22)&&!habitat.blocked(px,pz,.22)
   }))
   if(clear)add({kind:'car',x,z,a,c,s,w:1.03,l:2.32,lane:false,side:1,variation:.25,way:'w123803822',second:206})
 }
 const roads=geo.roads.filter(road=>['residential','tertiary'].includes(road.kind)&&road.surface==='asphalt'&&
   !road.oneway&&!road.roundabout&&road.section!=='yard'&&road.points.some(([x,z])=>contains(geo.village.ring,x,z)))
 for(const kind of ['pole','car','bin']){
   const isCar=kind==='car',pole=kind==='pole'
   for(const road of roads){
     const rand=generator(kind+road.id)
     const len=lengthOf(road.points),lane=road.section==='lane'
     const w=isCar?1.03:pole?.15:.325,l=isCar?2.32:pole?.15:.365
     const spacing=pole?30:isCar?15:21
     let side=rand()<.5?-1:1,previous
     for(let d=5+rand()*spacing*.53;d<len-4;d+=spacing*(.77+rand()*.43)){
       if(!pole||rand()<.27)side=rand()<.5?-1:1
       const spin=(!pole&&rand()<.5?Math.PI:0)+(pole?0:isCar?(rand()-.5)*.062:(rand()-.5)*.63)
       const variation=rand()
       const offsets=pole?[0,2,-3,4]:[0,-2,2.9]
       for(const dt of offsets){
         const point=onLine(road.points,d+dt)
         if(!contains(geo.village.ring,point.x,point.z))continue
         const margin=lane?.24:1.29
         const distance=side*(road.width*.5+margin+w+(pole?0:.14))
         const a=point.a+spin
         const c=Math.cos(a),s=Math.sin(a)
         const x=point.x+Math.cos(point.a)*distance,z=point.z-Math.sin(point.a)*distance
         if(habitat.sanctuary(x,z,4+l)||keepOut(x,z,l+1.1)||blocked(x,z,l+1.3)||
           Math.hypot(x+51.5,z-276)<18||habitat.blocked(x,z,w+.28))continue
         // Check along the body, especially where two roads meet at an angle.
         if([-1,-.5,0,.5,1].some(t=>{
           const u=x+s*l*t,v=z+c*l*t
           return habitat.clearance(u,v,5)<w+margin-.07||habitat.blocked(u,v,w+.24)||keepOut(u,v,w+.6)
         }))continue
         const obj=add({kind,x,z,a,c,s,l,w,lane,side,variation,way:road.id})
         if(pole){
           const span=previous?Math.hypot(previous.x-x,previous.z-z):Infinity
           // Avoid hanging cables through houses when following sharp bends.
           if(span<46&&span>8&&Array.from({length:12},(_,j)=>(j+1)/13).every(f=>{
             const u=x+(previous.x-x)*f,v=z+(previous.z-z)*f
             return !habitat.blocked(u,v,.55)&&!habitat.sanctuary(u,v,1)
           }))wires.push([previous,obj])
           previous=obj
         }
         break
       }
     }
   }
 }
 return {items,wires,blocked,at}
}
