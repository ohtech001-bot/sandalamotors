import test from 'node:test'
import assert from 'node:assert/strict'
import {integrateStreetData} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {cemetery,completeVillage} from '../villagePlan.js'
import {cemeteryPlan} from '../graveyard.js'
import world from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}

const plan=cemeteryPlan(cemetery)
test('The cemetery is closed on every side by wall, gate or fence',()=>{
 const {sides}=plan,length=({a,b})=>Math.hypot(b[0]-a[0],b[1]-a[1])
 const around=cemetery.points.reduce((s,p,i,all)=>{const q=all[(i+1)%all.length];return s+Math.hypot(q[0]-p[0],q[1]-p[1])},0)
 assert.ok(Math.abs(sides.reduce((s,q)=>s+length(q),0)-around)<.01)
 const walls=sides.filter(q=>q.kind==='wall').reduce((s,q)=>s+length(q),0)
 assert.ok(walls>120)
 assert.deepEqual(new Set(sides.map(q=>q.kind)),new Set(['wall','sheet','gate','fence']))
})
test('Graves lie across the qibla in rows, clear of paths, trees and each other',()=>{
 const {graves}=plan
 assert.ok(graves.length>120)
 for(const [i,g] of graves.entries()){
   assert.ok(plan.inside(g.x,g.z)>1.9&&plan.walk(g.x,g.z)>=2)
   for(const t of plan.trees)assert.ok(Math.hypot(g.x-t[1],g.z-t[2])>1.8)
   for(const h of graves.slice(i+1))assert.ok(Math.hypot(g.x-h.x,g.z-h.z)>1.2)
 }
})
test('The wall stays clear of both streets and every house',()=>{
 const geo=completeVillage(integrateStreetData(structuredClone(world),routing)),index=neighborhood(geo)
 for(const {a,b} of plan.sides)for(let t=0;t<=1;t+=.1){
   const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
   assert.ok(index.clearance(x,z,20)>1.2,`${x} ${z}`)
   assert.ok(!index.occupied(x,z,1))
 }
})
