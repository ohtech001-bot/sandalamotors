import assert from 'node:assert/strict'
import test from 'node:test'
import geo from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {inbound,integrateStreetData,islandBlocked} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {createNetwork,gap,onLine,pin} from '../wayfinding.js'
import {itinerary} from '../expedition.js'
import {streetStops} from '../streetStops.js'
import {businessArea,businessStops,marketOrder,shopPlans,shopObstacle} from '../shopSites.js'
import {projectingBlade,shopRamp} from '../shopStreetDetails.js'
import {sampleGrid} from '../data.js'

integrateStreetData(geo,meta)
const h=neighborhood(geo),net=createNetwork(geo)
const route=itinerary(geo,net,()=>0,(x,z,r)=>h.blocked(x,z,r)||h.sanctuary(x,z,r)||islandBlocked(geo.village.circles,x,z))
const sites=shopPlans(geo,h,net)
const local=streetStops(null,geo,()=>0,h,net,route)
const shops=businessStops(sites,local.places)

test('Market displays preserve separate business, entrance and legal road points',()=>{
 assert.equal(sites.length,8)
 assert.equal(shops.length,9)
 assert.equal(new Set(shops.filter(s=>s.source).map(s=>s.source)).size,8)
 assert.equal(new Set(shops.map(s=>s.id)).size,9)
 assert.deepEqual(shops.filter(s=>s.provisional).map(s=>s.trade),['piano'])
 assert.deepEqual(shops.slice(5,8).map(s=>s.ar),['ليوان كافيه','بيتسا البلد','بيانو كافيه'])
 assert.ok(shops.every(s=>!s.ar.includes('مخبز')))
 assert.throws(()=>businessArea('G8CF+R3',geo.origin))
 for(const s of shops){
   const {stop,decor}=s
   if(s.provisional){
     assert.equal(s.source,undefined);assert.equal(s.area,undefined)
   }else if(!s.area&&s.lat!=null){
     const loc=pin(geo.origin,s.x,s.z)
     const coords=loc.lat.toFixed(6)+','+loc.lon.toFixed(6)
     assert.equal(coords,s.trade==='liwan'?'32.520325,35.323380':'32.521061,35.325188')
     assert.equal(new URL(s.source).searchParams.get('query'),coords)
     assert.equal(gap(s,decor),0)
   }else{
     assert.match(s.source,/^https:\/\/www\.google\.com\/maps\?cid=\d+$/)
     assert.ok(gap(s,businessArea(s.area,geo.origin))<2)
   }
   assert.ok(gap(s,decor)<(s.trade==='nursery'?31:10))
   assert.ok(gap(s,stop)<37&&route.safe(stop.x,stop.z))
   assert.ok(net.route(route.start.x,route.start.z,stop))
   assert.ok(!shopObstacle(sites,stop.x,stop.z))
   if(s.standalone)assert.ok(shopObstacle(sites,s.x-2*s.nx,s.z-2*s.nz))
 }
})
test('The market ride connects all nine distinct stops from the northwest',()=>{
 let position=inbound(geo,net),total=0
 assert.equal(marketOrder.length,shops.length)
 for(const trade of marketOrder){
   const next=shops.find(s=>s.trade===trade).stop
   const step=net.route(position.x,position.z,next)
   assert.ok(step&&step.meters>20)
   for(let m=0;m<step.meters;m+=.5){
     const {x,z}=onLine(step.points,m)
     assert.ok(!h.blocked(x,z,.65)&&!h.sanctuary(x,z,.95)&&!shopObstacle(sites,x,z)&&
       !local.blocked(x,z,.45)&&!islandBlocked(geo.village.circles,x,z),trade+' at '+m+' m')
   }
   total+=step.meters
   position=next
 }
 assert.ok(total>1900&&total<2050)
})
test('Apron corners meet on both axes and projecting signs stay out of the lanes',()=>{
 for(const site of sites){
   const {x,z,nx,nz,trade,width}=site
   const world=(u,d)=>[x+u*nz+d*nx,z-u*nx+d*nz]
   const floor=(u,d)=>sampleGrid(geo.grid,...world(u,d))
   const base=Math.max(...[-.5,0,.5].flatMap(k=>[floor(k*width,0),floor(k*width,1.56)]))+.064
   const strips=shopRamp(site,net,floor,base,1.56)
   if(trade==='wash'){assert.equal(strips.length,0);continue}
   assert.ok(strips.length>=8,trade)
   let last
   for(const {u,tile,ends:[a,b,left,right]} of strips){
     if(last){
       assert.ok(Math.abs(last.u-u+tile*.5)<1e-6)
       assert.equal(last.h,a);assert.equal(last.run,left)
     }
     assert.ok(!net.contact(...world(u+tile*.5,1.56+right)),trade)
     last={u:u+tile*.5,h:b,run:right}
   }
   const depth=Math.min(trade==='bakery'?2.14:trade==='pizza'?1.15:1.83,site.setback)
   const faces=[]
   projectingBlade(site,()=>{},(u,y,d,size,side)=>{
     assert.ok(!net.contact(...world(u,d+size*.5))&&y-size*.5>2.4,trade)
     faces.push(side)
   },depth,3.23)
   assert.deepEqual(faces,[-1,1])
 }
})
test('Business props leave road centres and both lane edges clear',()=>{
 for(const e of net.segments)for(let i=0;i<=Math.ceil(e.length);i++){
   const f=Math.min(1,i/e.length)
   for(const k of [-1,0,1]){
     const x=e.a.x+e.dx*f+k*e.r*e.dz/e.length
     const z=e.a.z+e.dz*f-k*e.r*e.dx/e.length
     assert.ok(!shopObstacle(sites,x,z),'road blocked near '+x+','+z)
   }
 }
})
