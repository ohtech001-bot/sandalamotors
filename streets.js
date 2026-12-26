import * as T from 'three'
import decks from './assets/map/roads.json'
import homes from './assets/map/homes.json'
import {streets,sites,cx,cz} from './data'
import {buildHomes} from './homes'
import {isFieldStructure} from './greenhouses'
import {roadWear} from './roadcraft.js'
export {homes}
const {abs,hypot}=Math

export const edges=streets.flatMap(r=>r.points.slice(1).map(([X,Z],j)=>{
 const [x,z]=r.points[j],l=hypot(X-x,Z-z)
 return {x,z,dx:(X-x)/l,dz:(Z-z)/l,l,h:r.width*.5,kind:r.kind}
})).filter(e=>e.l>.05)
export function roadside(x,z,skip=null){
 let dist=Infinity,kind
 for(const e of edges){
  if(e===skip)continue
  const t=Math.max(0,Math.min(e.l,e.dx*(x-e.x)+e.dz*(z-e.z)))
  const d=hypot(x-e.x-t*e.dx,z-e.z-t*e.dz)-e.h
  if(d<dist){dist=d;kind=e.kind}
 }
 return {dist,kind}
}
export function occupied(o,x,z){
 if(abs(x-o.x)>=o.w||abs(z-o.z)>=o.d)return false
 if(!o.poly)return true
 let inside=false
 const v=o.poly
 for(let i=0,j=v.length-1;i<v.length;j=i++){
   const [a,b]=v[i],[c,d]=v[j]
   if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
 }
 return inside
}
export function village(scene,blocks,asphalt,pavement){
 roadWear(scene,edges)
 const next=buildHomes(scene,homes.filter((_,i)=>!isFieldStructure(i)),streets.map(r=>r.points))
 for(const poly of homes){
   const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
   const x=Math.min(...xs),z=Math.min(...zs),w=(Math.max(...xs)-x)/2,d=(Math.max(...zs)-z)/2
   blocks.push({x:x+w,z:z+d,w,d,poly})
 }
 for(const [kind,[positions,faces]] of Object.entries(decks)){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions.flat(),3))
   g.setIndex(faces.flat())
   const unit=kind==='pavers'?3.2:13
   g.setAttribute('uv',new T.Float32BufferAttribute(positions.flatMap(([x,,z])=>[x/unit,z/unit]),2))
   g.computeVertexNormals()
   const mat=kind==='asphalt'?asphalt:kind==='pavers'?pavement:new T.MeshStandardMaterial({map:asphalt.map,color:0xe18a4b,emissive:0x703c1c})
   const m=new T.Mesh(g.toNonIndexed(),mat)
   m.userData.patch=110
   m.geometry.computeVertexNormals();m.receiveShadow=true;scene.add(m)
 }
 return next
}
export function byRoad({box,streetLamp,sedan,palm,sign,random}){
 const walk=[]
 for(const edge of edges){
   const {x,z,dx,dz,l,h,kind}=edge
   if(kind==='track'||kind==='service')continue
   const yaw=Math.atan2(dx,dz)
   function place(t,d){return [x+dx*t+dz*d,z+dz*t-dx*d]}
   for(let s of [-1,1]){
     for(let t=1;t<l-1;t+=2){
       const [X,Z]=place(t,s*(h-.21))
       if(hypot(X-cx,Z-cz)<112)continue
       if(roadside(X,Z,edge).dist<.1)continue
       box(kind==='trunk'?0xdca038:0xe2dcd0,X,.097,Z,.096,.008,2.02,yaw)
     }
   }
   if(l>17)for(let t=6;t<l-4;t+=7){
     const [X,Z]=place(t,0)
     if(hypot(X-cx,Z-cz)<112)continue
     if(roadside(X,Z,edge).dist<2)continue
     box(0xf8f2df,X,.1,Z,.11,.01,2.54,yaw)
   }
   if(l<15||kind==='trunk')continue
   for(let t=7;t<l-6;t+=26){
     const side=random()>.5?-1:1
     const [X,Z]=place(t,side*(h+.64))
     if(roadside(X,Z).dist<.23||Object.values(sites).some(([a,b])=>hypot(a-X,b-Z)<16))continue
     streetLamp(X,Z,yaw+(side>0?Math.PI:0))
     if(random()>.46){
       const [a,b]=place(t+4,-side*(h+.91))
       if(roadside(a,b).dist>.35)palm(a,b,.65+random()*.28)
     }
     if(random()<.52)walk.push({x:X,z:Z,dx,dz,yaw})
   }
 }
 for(const [x,z,y] of [[-111,26,.04],[-102,54,.045],[23,81,0],[-96,115,.045],[14,230,-.06],[-105,-61,0]])sedan(x,z,y)
 for(const [x,z,text,en] of [[-113,-95,'مركز صندلة','Sandala'],[-101,68,'الحي الغربي','West Quarter'],[-103,-52,'طريق 60','Route 60'],[25,141,'الحي الجنوبي','South Quarter']]){
   box(0x46505b,x,1.7,z,.075,3.4,.075)
   sign(text,en,'#115f48','#f3fded',x,3.17,z+.059,2.82,1.14)
 }
 return walk
}
