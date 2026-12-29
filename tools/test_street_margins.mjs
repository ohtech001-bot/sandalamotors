import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import geo from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {streetStopsFor,villageRide} from '../sandalaStreets.js'
import {neighborhood} from '../habitatIndex.js'
import {planHomePlots} from '../homePlots.js'
import {createNetwork,onLine} from '../wayfinding.js'
import {shopPlans,shopObstacle} from '../shopSites.js'
import {parkedCar} from '../parkedCar.js'
import {planMargins} from '../streetMargins.js'
import {liwanYard} from '../liwanYard.js'
import {createHumps} from '../trafficCalming.js'

const g=integrateStreetData(structuredClone(geo),meta)
const h=neighborhood(g),net=createNetwork(g)
const streets=streetStopsFor(g,net),shops=shopPlans(g,h,net)
const plots=planHomePlots(g,h)
const scene=new T.Scene(),height=(x,z)=>x*.02+z*.017
const habitat={...h,blocked:(x,z,r)=>h.blocked(x,z,r)||plots.blocked(x,z,r),reservePlanting:plots.reserveShops,foliage:{}}
const signs=createHumps(scene,g,height)
const margins=planMargins(g,habitat,(x,z,r)=>shopObstacle(shops,x,z,r)||signs.blocked(x,z,r))
test('Furnishings stay off mapped streets and away from shops, across bends and intersections',()=>{
 assert.equal(margins.items.filter(q=>q.second===206&&q.kind==='car').length,1)
 for(const k of ['bin','pole','car'])assert.ok(margins.items.filter(t=>t.kind===k).length>60)
 assert.ok(margins.wires.length>60)
 for(const item of margins.items){
   const {x,z,l,s,c,w}=item
   assert.ok(margins.blocked(x,z))
   assert.ok(!shopObstacle(shops,x,z,w))
   for(const side of [-1,1])for(const t of [-1,-.5,0,.5,1]){
     const a=x+c*side*w+s*l*t,b=z-s*side*w+c*l*t
     assert.ok(h.clearance(a,b)>.06,item.way+' '+item.kind+' at '+a+','+b)
     assert.ok(!h.blocked(a,b,.08))
   }
 }
 for(const {a,dx,dz,length,r,road} of net.segments){
   if(road.surface!=='asphalt')continue
   for(let t=0;t<length;t+=.5){
     const x=a.x+dx*t/length,z=a.z+dz*t/length
     assert.ok(!margins.blocked(x,z,r-.17)&&!signs.blocked(x,z,r-.17),road.id)
   }
 }
})
test('Street tour follows six linked stops, through the central junction to Liwan',()=>{
 const ride=villageRide(streets,shops,net)
 assert.equal(ride.start.edge.road.id,'w123803816')
 const first=net.route(ride.start.x,ride.start.z,ride.stops[0].stop)
 assert.ok(Math.cos(ride.start.a-onLine(first.points,4).a)>.99)
 assert.equal(ride.stops.length,6)
 assert.equal(ride.stops.at(-1).trade,'liwan')
 let p=ride.start,total=0
 for(const site of ride.stops){
   const path=net.route(p.x,p.z,site.stop,p.a)
   assert.ok(path&&path.meters>35)
   for(let d=0;d<path.meters;d+=.5){
     const {x,z}=onLine(path.points,d)
     assert.ok(!margins.blocked(x,z,1)&&!habitat.blocked(x,z,.7)&&net.contact(x,z))
   }
   total+=path.meters;p=site.stop
 }
 assert.equal(ride.stops[0].trade,'piano')
 assert.ok(Math.abs(total-963)<2)
 console.log('guided ride',total.toFixed(1),'m')
})
test('All four parked car silhouettes fit the common collision rectangle',()=>{
 for(let i=0;i<4;i++){
   const mesh=parkedCar(i)
   mesh.computeBoundingBox()
   const {max,min}=mesh.boundingBox
   assert.ok(Math.max(max.x,-min.x)<=1.03&&Math.max(max.z,-min.z)<=2.32&&min.y>=-.025)
   assert.ok((mesh.index?.count??mesh.attributes.position.count)/3<=1800)
   mesh.dispose()
 }
})
test('Liwan forecourt keeps its mapped routes open and releases streamed scenery',()=>{
 const olive=new T.IcosahedronGeometry(1,0)
 const yard=liwanYard(scene,g,height,{...habitat,foliage:{olive}},net)
 assert.ok(yard.blocked(-51.5,276))
 for(const e of net.segments.filter(s=>s.road.section==='yard')){
   for(let t=0;t<e.length;t+=.25)assert.ok(!yard.blocked(e.a.x+t*e.dx/e.length,e.a.z+t*e.dz/e.length,e.r+.5))
 }
 yard.update(-50,275);yard.update(500,700);yard.dispose();signs.dispose();olive.dispose()
 assert.equal(scene.children.length,0)
})
