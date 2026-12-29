import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audit,classes} from './geodata/sector_audit.mjs'
const data=audit()
test('Inventory retains provenance, separates fictional sites and does not verify building heights',()=>{
 for(const f of data.inventory){
   assert.ok(classes.includes(f.geometry)&&classes.includes(f.appearance),f.id)
   assert.ok(f.basis!=null,f.id)
   if(f.layer==='buildings')assert.equal(f.heightReference,'missing')
 }
 assert.equal(data.inventory.filter(f=>f.layer==='facilities'&&f.geometry===classes[4]).length,7)
})
test('Every film stop maps to one unique sector segment, no visual status extrapolation',()=>{
 const ids=new Set()
 for(const s of data.segments){
   assert.ok(!ids.has(s.id),s.id)
   ids.add(s.id)
   assert.ok(s.length>0&&s.width>0&&Number.isFinite(s.grade))
   assert.equal(s.appearance,s.times.length?classes[1]:classes[5])
   assert.ok(Math.abs(s.lon-data.origin.lon)<.03&&Math.abs(s.lat-data.origin.lat)<.03)
 }
 assert.equal(data.segments.flatMap(s=>s.times).length,66)
 assert.ok(data.segments.some(s=>s.times.includes('03:25')))
})
