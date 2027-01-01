import {test} from 'node:test'
import assert from 'node:assert/strict'
import geo from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {planHomePlots,renderHomePlots} from '../homePlots.js'
import {completeVillage} from '../villagePlan.js'

completeVillage(integrateStreetData(geo,routes))
const index=neighborhood(geo)

test('residential beds are solid, clear of streets, buildings and the mosque',()=>{
 const {beds,blocked}=planHomePlots(geo,index)
 assert.ok(beds.filter(b=>!b.wall).length>30)
 assert.ok(beds.filter(b=>b.wall).length>150)
 assert.ok(!blocked(...geo.spawn.slice(0,2)))
 for(const {x,z,dx,dz,w,d,wall} of beds){
   assert.ok(blocked(x,z))
   for(const u of [-w,0,w])for(const v of [-d,0,d]){
     const a=x+dx*u-dz*v,b=z+dz*u+dx*v
     assert.equal(index.parcel(a,b)?.kind,'residential')
     // A front wall stands close to its own house, a planted bed does not.
     assert.ok(!index.blocked(a,b,wall?.8:4.3)&&!index.sanctuary(a,b,9))
     assert.ok(index.clearance(a,b)>2.6)
     assert.ok(blocked(a,b,.05))
   }
 }
 for(const {points,width} of geo.roads){
   for(const [x,z] of points)assert.ok(!blocked(x,z,width/2+1.4))
 }
})

test('reserved shop approaches remove both the bed and its collision at all distances',()=>{
 const {beds,blocked,reserveShops}=planHomePlots(geo,index)
 const [sample]=beds,{x,z}=sample
 const draw=near=>{
   let count=0
   renderHomePlots([sample],near,{height:()=>0,quality:1,batch:{put(){count++}},shadows:{shade(){},strip(){}}})
   return count
 }
 assert.ok(draw(true)>draw(false)&&draw(false)>0)
 reserveShops((a,b,r)=>Math.hypot(x-a,z-b)>r)
 assert.ok(!blocked(x,z))
 assert.equal(draw(true)+draw(false),0)
 reserveShops(()=>true)
 assert.ok(blocked(x,z)&&draw(false)>0)
})
