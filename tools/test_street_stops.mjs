import assert from 'node:assert/strict'
import test from 'node:test'
import {streetStops} from '../streetStops.js'
import {neighborhood} from '../habitatIndex.js'
import {createNetwork,pin} from '../wayfinding.js'
import {itinerary} from '../expedition.js'
import geo from '../assets/geodata/world.json' with {type:'json'}

test('Mapped bus platforms and nursery retain source pins and have accessible road stops',()=>{
 const h=neighborhood(geo),net=createNetwork(geo),height=()=>0
 const route=itinerary(geo,net,height,(x,z,r)=>h.blocked(x,z,r)||h.sanctuary(x,z,r))
 const local=streetStops(null,geo,height,h,net,route)
 assert.equal(local.places.filter(s=>s.kind==='bus').length,11)
 assert.equal(local.places.filter(s=>s.kind==='nursery').length,1)
 assert.equal(new Set(local.places.map(s=>s.id)).size,12)
 for(const place of local.places){
   const {stop,decor}=place
   const coords=pin(geo.origin,place.x,place.z)
   assert.ok(Math.abs(coords.lat-place.lat)<1e-7&&Math.abs(coords.lon-place.lon)<1e-7)
   assert.ok(net.route(route.start.x,route.start.z,stop))
   assert.ok(route.safe(stop.x,stop.z))
   assert.ok(Math.abs(Math.hypot(decor.nx,decor.nz)-1)<1e-6)
   assert.ok(local.blocked(decor.x,decor.z))
 }
 for(const s of net.segments){
   for(let i=0;i<=Math.ceil(s.length);i++){
     const t=Math.min(1,i/s.length)
     for(const k of [-1,0,1]){
       const x=s.a.x+s.dx*t+k*s.r*s.dz/s.length
       const z=s.a.z+s.dz*t-k*s.r*s.dx/s.length
       assert.ok(!local.blocked(x,z),'road obstruction')
     }
   }
 }
 local.dispose()
})
