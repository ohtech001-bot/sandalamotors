import test from 'node:test'
import assert from 'node:assert/strict'
import {integrateStreetData} from '../villageRoads.js'
import {neighborhood,contains} from '../habitatIndex.js'
import {cemetery,completeVillage,cultivation,openGround,strip} from '../villagePlan.js'
import {complete} from './complete_village.mjs'
import infill from '../assets/geodata/infill.json' with {type:'json'}
import world from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}

const fresh=()=>integrateStreetData(structuredClone(world),routing)
const middle=p=>[0,1].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length)

test('Estimated houses are current, marked, and leave every survey outline untouched',()=>{
 assert.deepEqual(complete(),infill)
 const geo=completeVillage(fresh())
 assert.equal(geo.buildings.length,world.buildings.length+infill.length)
 completeVillage(geo)
 assert.equal(geo.buildings.length,world.buildings.length+infill.length)
 const surveyed=new Set(world.buildings.map(b=>b.id))
 for(const h of infill)assert.ok(h.estimated&&surveyed.has(h.like)&&!surveyed.has(h.id))
})
test('Estimated houses keep off streets, neighbours, public land and the cemetery',()=>{
 const index=neighborhood(fresh())
 for(const h of infill){
   for(const [x,z] of [...h.points,middle(h.points)]){
     assert.ok(index.clearance(x,z)>2.2)
     assert.ok(!index.occupied(x,z,1.5)&&!index.sanctuary(x,z,5)&&!openGround(x,z))
     assert.equal(index.parcel(x,z)?.kind,'residential')
   }
   for(const q of infill)if(q!==h)assert.ok(!contains(q.points,...middle(h.points)))
 }
})
test('Nobody can ride, build or plant inside the cemetery wall',()=>{
 const geo=completeVillage(fresh()),index=neighborhood(geo)
 assert.ok(index.blocked(cemetery.x,cemetery.z)&&index.sanctuary(cemetery.x,cemetery.z))
 for(const r of geo.roads)for(const [x,z] of r.points)assert.ok(!contains(geo.village.cemetery.points,x,z))
})
test('Farm strips are long, narrow, seamless and grow one crop each',()=>{
 const kinds=new Set()
 for(let x=-900;x<700;x+=23)for(let z=-900;z<700;z+=23){
   const f=strip(x,z)
   assert.ok(f.edge>=-1e-6&&f.width>=14&&f.width<=88&&f.half*2>=95)
   assert.equal(strip(x,z).id,f.id)
   const kind=cultivation(f,()=>({spring:55,late:18}))
   kinds.add(kind);assert.equal(cultivation(f),kind)
 }
 assert.ok(kinds.has('soil')&&kinds.has('green')&&kinds.has('olive'))
})
test('The north-east ring is one continuous street',()=>{
 const link=fresh().roads.find(r=>r.id==='s4')
 assert.ok(link.estimated&&link.points.length>3)
})
