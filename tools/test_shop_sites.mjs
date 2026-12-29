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
 assert.deepEqual(shops.filter(s=>s.corrected).map(s=>s.trade),['deli','piano'])
 assert.deepEqual(shops.slice(5,8).map(s=>s.ar),['ليوان كافيه','بيتسا البلد','بيانو كافيه'])
 assert.ok(shops.every(s=>!s.ar.includes('مخبز')))
 assert.throws(()=>businessArea('G8CF+R3',geo.origin))
 for(const s of shops){
   const {stop,decor}=s
   if(s.trade==='piano'){
     assert.equal(s.source,undefined);assert.equal(s.area,undefined)
   }else if(!s.area&&s.lat!=null){
     const loc=pin(geo.origin,s.x,s.z)
     const coords=loc.lat.toFixed(6)+','+loc.lon.toFixed(6)
     assert.equal(coords,s.trade==='liwan'?'32.520325,35.323380':'32.521061,35.325188')
     assert.equal(new URL(s.source).searchParams.get('query'),coords)
     assert.equal(gap(s,decor),0)
   }else{
     assert.match(s.source,/^https:\/\/www\.google\.com\/maps\?cid=\d+$/)
     assert.ok(gap(s.sourcePin??s,businessArea(s.area,geo.origin))<2)
   }
   assert.ok(gap(s,decor)<(s.trade==='nursery'?31:10))
   assert.ok(gap(s,stop)<37&&route.safe(stop.x,stop.z))
   assert.ok(net.route(route.start.x,route.start.z,stop))
   assert.ok(!shopObstacle(sites,stop.x,stop.z))
   if(s.standalone)assert.ok(shopObstacle(sites,s.x-2*s.nx,s.z-2*s.nz))
 }
})
test('Piano is on the right after the second junction, and the deli faces its original pin',()=>{
 const piano=shops.find(q=>q.trade==='piano'),deli=shops.find(q=>q.trade==='deli')
 const entry=geo.roads.find(r=>r.id==='w678236166')
 const turns=entry.points.slice(1).filter(([x,z])=>geo.roads.some(r=>r!==entry&&r.points.some(([a,b])=>x===a&&z===b)))
 assert.equal(turns.length,2)
 const [x,z]=turns[1],dx=piano.stop.x-x,dz=piano.stop.z-z
 assert.equal(piano.stop.edge.road.id,'w123803822')
 assert.ok(dx>0&&dz<0&&Math.hypot(dx,dz)<20)
 assert.ok(dx*(piano.z-z)-dz*(piano.x-x)>0)
 assert.ok(shopObstacle(sites,piano.x-7*piano.nx,piano.z-7*piano.nz))
 const a=net.project(deli.sourcePin.x,deli.sourcePin.z)
 assert.equal(a.edge.road.id,deli.stop.edge.road.id)
 assert.ok(gap(a,deli.stop)<1)
 assert.ok((a.x-deli.x)*(a.x-deli.sourcePin.x)+(a.z-deli.z)*(a.z-deli.sourcePin.z)<0)
 for(const site of [piano,deli]){
   assert.ok(gap(site,site.decor)<.01)
   assert.ok((site.x-site.stop.x)*Math.cos(site.stop.a)-(site.z-site.stop.z)*Math.sin(site.stop.a)>0)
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
 assert.deepEqual(marketOrder.slice(0,3),['nursery','piano','market'])
 assert.ok(Math.abs(total-1871)<2)
})
test('Apron corners meet on both axes and projecting signs stay out of the lanes',()=>{
 for(const site of sites){
   const {x,z,nx,nz,trade,width}=site
   const world=(u,d)=>[x+u*nz+d*nx,z-u*nx+d*nz]
   const floor=(u,d)=>sampleGrid(geo.grid,...world(u,d))
   const landing=site.landing??1.56
   const base=Math.max(...[-.5,0,.5].flatMap(k=>[floor(k*width,0),floor(k*width,landing)]))+.064
   const strips=shopRamp(site,net,floor,base,landing)
   if(trade==='wash'){assert.equal(strips.length,0);continue}
   assert.ok(strips.length>=8,trade)
   let last
   for(const {u,tile,ends:[a,b,left,right]} of strips){
     if(last){
       assert.ok(Math.abs(last.u-u+tile*.5)<1e-6)
       assert.equal(last.h,a);assert.equal(last.run,left)
     }
     assert.ok(!net.contact(...world(u+tile*.5,landing+right)),trade)
     last={u:u+tile*.5,h:b,run:right}
   }
   if(trade==='piano'){
     assert.ok(!net.contact(...world(4.52,3.22)))
     assert.ok(shopObstacle(sites,...world(4.51,3.01)))
     continue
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
