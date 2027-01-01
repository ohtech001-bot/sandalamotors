// node tools/complete_village.mjs : writes assets/geodata/infill.json
// Fills gaps which are built up in reality but missing in the open footprint
// data. Each house reuses the outline of a surveyed Sandala house, turned to
// its street. Their exact position is an estimate, never a survey.
// world.json stays as imported. Nothing is traced from commercial imagery.
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import * as T from 'three'
import {integrateStreetData} from '../villageRoads.js'
import {neighborhood,contains,generator} from '../habitatIndex.js'
import {createNetwork} from '../wayfinding.js'
import {districts} from '../architecture.js'
import {shopPlans} from '../shopSites.js'
import {facilityPlans} from '../facilities.js'
import {neighborhoodStops} from '../streetStops.js'
import {itinerary} from '../expedition.js'
import {sampleGrid} from '../data.js'
import {openGround} from '../villagePlan.js'

const read=name=>JSON.parse(readFileSync(new URL('../assets/'+name,import.meta.url),'utf8'))
const round=p=>p.map(v=>Math.round(v*100)/100)
const areaOf=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-u*z},0))/2
// Length over width of the smallest turned rectangle.
const slim=p=>{
 let best=Infinity,ratio=9
 for(let i=0;i<p.length;i++){
   const [a,b]=p[i],[c,d]=p[(i+1)%p.length],l=Math.hypot(c-a,d-b)||1,u=p.map(([x,z])=>(x*(c-a)+z*(d-b))/l),v=p.map(([x,z])=>(z*(c-a)-x*(d-b))/l)
   const w=Math.max(...u)-Math.min(...u),h=Math.max(...v)-Math.min(...v)
   if(w*h<best){best=w*h;ratio=Math.max(w/h,h/w)}
 }
 return ratio
}
const middle=p=>[0,1].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length)

export function complete(){
 const geo=integrateStreetData(read('geodata/world.json'),read('geodata/routes.json')),layout=read('masonry/layout.json')
 const height=(x,z)=>sampleGrid(geo.grid,x,z),net=createNetwork(geo),index=neighborhood(geo)
 const homes=geo.landuse.filter(l=>l.kind==='residential')
 const inHomes=(x,z)=>homes.some(l=>contains(l.points,x,z)&&!l.holes?.some(h=>contains(h,x,z)))
 const plans=[]
 districts(new T.Group(),index.buildings.filter(b=>b.kind==='yes'&&!b.fieldRoof),false,{height,index,record:h=>plans.push(h)})
 const shops=shopPlans(geo,index,net),facilities=facilityPlans(geo,net,height,index)
 const route=itinerary(geo,net,height,(x,z,r)=>index.blocked(x,z,r)||index.sanctuary(x,z,r))
 const keep=[...shops.map(s=>({x:s.x,z:s.z,r:s.standalone?15:s.width/2+5})),
   ...facilities.flatMap(f=>[{x:f.x,z:f.z,r:14},{x:f.stop.x,z:f.stop.z,r:9}]),
   ...neighborhoodStops(geo,index,net,route).map(p=>p.decor).filter(Boolean).map(p=>({x:p.x,z:p.z,r:5.5}))]
 const added=[],cells=new Map(),cell=(x,z)=>Math.floor(x/40)*4096+Math.floor(z/40)
 const neighbours=(x,z)=>{const out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...cells.get(cell(x+i*40,z+j*40))||[]);return out}
 function free(points,gapTo,road){
   const line=[]
   for(let i=0;i<points.length;i++){
     const [x,z]=points[i],[u,v]=points[(i+1)%points.length],n=Math.ceil(Math.hypot(u-x,v-z)/1.5)
     for(let k=0;k<n;k++)line.push([x+(u-x)*k/n,z+(v-z)*k/n])
   }
   const [cx,cz]=middle(points)
   for(const [x,z] of [...line,[cx,cz]]){
     if(!inHomes(x,z)||index.parcel(x,z)?.kind!=='residential'||index.clearance(x,z,6)<road||index.occupied(x,z,gapTo)||index.sanctuary(x,z,7)||openGround(x,z))return false
     if(keep.some(k=>Math.hypot(k.x-x,k.z-z)<k.r))return false
     for(const h of neighbours(x,z)){
       if(contains(h.points,x,z))return false
       for(let i=0;i<h.points.length;i++){
         const [a,b]=h.points[i],[c,d]=h.points[(i+1)%h.points.length],l=(c-a)**2+(d-b)**2||1
         const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/l))
         if(Math.hypot(a+(c-a)*t-x,b+(d-b)*t-z)<gapTo)return false
       }
     }
   }
   return true
 }
 function add(house){
   added.push(house)
   const [x,z]=middle(house.points),k=cell(x,z)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(house)
 }
 // Donors: ordinary homes with a finished facade layout on every side.
 const donors=plans.filter(p=>!p.publicHall&&layout.houses[p.id]&&p.ring.length<=8&&p.sides[p.front].bays>=3)
   .map(p=>({p,area:areaOf(p.ring)})).filter(d=>d.area>95&&d.area<235&&slim(d.p.ring)<1.75)
 const roads=geo.roads.filter(r=>['residential','tertiary','unclassified'].includes(r.kind)&&r.surface==='asphalt')
 let n=0
 for(const row of [0,1,2])for(const road of roads){
   const rng=generator('infill-'+row+road.id)
   for(let i=1;i<road.points.length;i++){
     const [a,b]=road.points[i-1],[c,d]=road.points[i],len=Math.hypot(c-a,d-b)
     if(len<2)continue
     for(const side of [-1,1])for(let t=rng()*3;t<len;t+=2.5){
       const ux=(c-a)/len*side,uz=(d-b)/len*side,nx=-uz,nz=ux
       // The house looks back at the street: front direction is -n.
       for(let tries=0;tries<7;tries++){
         const {p}=donors[Math.floor(rng()*donors.length)],f=p.sides[p.front]
         const setback=road.width/2+3+rng()*2.6+row*17
         // Rotate so that the donor's front wall runs along the street.
         // Ring order keeps the interior on the same hand.
         const ca=ux*f.dx+uz*f.dz,sa=uz*f.dx-ux*f.dz
         const X=a+ux*side*t+nx*setback,Z=b+uz*side*t+nz*setback
         const points=p.ring.map(([x,z])=>{const u=x-f.mx,v=z-f.mz;return round([X+u*ca-v*sa,Z+u*sa+v*ca])})
         if(!free(points,2,2.3))continue
         const [mx,mz]=middle(points)
         if((mx-X)*nx+(mz-Z)*nz<0)continue
         const h=geo.buildings.find(q=>q.id===p.id)
         add({id:'i'+String(++n).padStart(3,'0'),kind:'yes',height:h.height,points,like:p.id,estimated:true})
         break
       }
     }
   }
 }
 return added
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const added=complete()
 writeFileSync(new URL('../assets/geodata/infill.json',import.meta.url),'['+added.map(h=>JSON.stringify(h)).join(',\n')+']\n')
 console.log(added.length+' houses added')
}
