import assert from 'node:assert/strict'
import test from 'node:test'
import {Group} from 'three'
import {districts} from '../architecture.js'
import {neighborhood,contains} from '../habitatIndex.js'
import {integrateStreetData} from '../villageRoads.js'
import {createNetwork} from '../wayfinding.js'
import {shopPlans} from '../shopSites.js'
import {residence,roofPlan,roofLife,dressBay,windowBay} from '../residential.js'
import {porchPlan} from '../streetPorch.js'
import geo from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}
import layout from '../assets/masonry/layout.json' with {type:'json'}

integrateStreetData(geo,routing)
const index=neighborhood(geo)
const shopFronts=new Map(shopPlans(geo,index,createNetwork(geo)).map(s=>[s.building,s]))
const houses=[]
districts(new Group(),index.buildings.filter(b=>!b.fieldRoof&&!b.kind.includes('greenhouse')),true,
 {index,height:()=>0,shopFronts,record:h=>{
   if(!h.publicHall&&!shopFronts.has(h.id))houses.push(h)
 }})
const buildings=new Map(index.buildings.map(b=>[b.id,b]))
const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{
 const [a,b]=ring[(i+1)%ring.length]
 return sum+x*b-z*a
},0)/2)

test('Roof rooms persist between detail levels and their supports fit the original building',()=>{
 const counts={}
 for(const h of houses){
   const a=area(h.ring),b=buildings.get(h.id),front=h.sides[h.front]
   if(a<=65||!contains(h.ring,b.x,b.z))continue
   const near=roofPlan(b,front,a,true)
   const far=roofPlan(b,front,a,false)
   assert.deepEqual(near.slice(0,far.length),far)
   for(const [i,p] of near.entries()){
     counts[p.kind]=(counts[p.kind]||0)+1
     for(const q of near.slice(0,i)){
       assert.ok(Math.abs(q.u-p.u)>=(p.w+q.w)/2||Math.abs(q.v-p.v)>=(p.d+q.d)/2)
     }
     for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
       const x=p.x+front.dx*u*p.w-front.dz*v*p.d
       const z=p.z+front.dz*u*p.w+front.dx*v*p.d
       assert.ok(contains(h.ring,x,z),h.id+' '+p.kind)
     }
   }
   roofLife(b,front,a,h.h,residence(b.id,b.x,b.z),true,2,(type,color,x,y,z,w,h,d)=>{
     assert.ok(['box','drum'].includes(type)&&[color,x,y,z,w,h,d].every(Number.isFinite))
     assert.ok(w>0&&h>0&&d>0)
   })
 }
 for(const key of ['room','stairs','pergola','tank','solar','dish'])assert.ok(counts[key]>8,key)
 console.log('Roof details',counts)
})

test('Three-dimensional balconies never shift a ground-floor entrance or overlap the road',()=>{
 let total=0
 for(const h of houses){
   const b=buildings.get(h.id),s=h.sides[h.front],slots=layout.houses[h.id]?.[h.front]
   if(!slots)continue
   const look=residence(h.id,b.x,b.z)
   const px=(u,d)=>s.mx+s.dx*u+s.dz*d,pz=(u,d)=>s.mz+s.dz*u-s.dx*d
   const room=(u,d)=>index.clearance(px(u,d),pz(u,d))>.48&&!index.occupied(px(u,d),pz(u,d),.45,b)
   const facade={...s,step:h.step,floors:h.floors,look,px,pz,room,detailed:true,quality:2,base:0,
     angle:0,wood:0x704633,hasAir:false,solid(){},add(){}}
   for(let i=0;i<slots.length;i++){
     const name=windowBay(layout.names[slots.charCodeAt(i)-65],look)
     if(!name)continue
     const floor=Math.floor(i/s.bays)
     const u=(i%s.bays+(name.startsWith('Loggia')?1:.5))*s.size-s.length/2
     const depth=dressBay(facade,name,u,floor)
     if(!depth)continue
     assert.ok(name.startsWith('Loggia')&&floor>0&&depth<=1.14)
     for(let k=-s.size;k<=s.size;k+=.1)assert.ok(index.clearance(px(u+k,depth),pz(u+k,depth))>0,h.id)
     total++
   }
 }
 assert.ok(total>45)
 console.log('Projected balconies',total)
})

test('Street canopies project above doors and garages without obstructing a mapped approach',()=>{
 let clay=0,metal=0
 for(const h of houses){
   const b=buildings.get(h.id),s=h.sides[h.front],slots=layout.houses[h.id]?.[h.front]
   if(!slots)continue
   const look=residence(h.id,b.x,b.z)
   const px=(u,d)=>s.mx+s.dx*u+s.dz*d,pz=(u,d)=>s.mz+s.dz*u-s.dx*d
   const room=(u,d)=>index.clearance(px(u,d),pz(u,d))>.48&&!index.occupied(px(u,d),pz(u,d),.45,b)
   for(let j=0;j<s.bays;j++){
     const name=layout.names[slots.charCodeAt(j)-65]
     if(name!=='EntryModern'&&name!=='Garage')continue
     const overhead=slots[j+s.bays]
     const overhang=overhead==='~'||!!(overhead&&layout.names[overhead.charCodeAt(0)-65]?.startsWith('Loggia'))
     const facade={...s,step:h.step,look,quality:2,room,overhang}
     const u=(j+.5)*s.size-s.length/2
     const plan=porchPlan(facade,name,u)
     assert.equal(porchPlan({...facade,quality:0},name,u),undefined)
     assert.equal(porchPlan({...facade,overhang:true},name,u),undefined)
     assert.equal(porchPlan({...facade,room:()=>false},name,u),undefined)
     if(!plan)continue
     assert.ok(!overhang&&plan.width<s.size&&plan.crest-plan.drop-.12>2.1)
     for(let x=-plan.width/2;x<plan.width/2;x+=.16){
       for(let d=.06;d<=plan.depth+.05;d+=.17)assert.ok(index.clearance(px(u+x,d),pz(u+x,d))>0,h.id)
     }
     if(plan.clay)clay++
     else metal++
   }
 }
 assert.ok(clay>8&&metal>8)
 console.log('Entry and garage awnings',{clay,metal})
})
