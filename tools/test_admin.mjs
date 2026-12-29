import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {catalog} from '../catalog.js'
import config from '../marketConfig.json' with {type:'json'}
import {exportDocument,validateDocument,importDocument} from './market_admin.mjs'

const mutate=f=>{
 const snapshot=exportDocument()
 f(snapshot.vehicles.find(r=>r.key==='compact'),snapshot.vehicles,snapshot)
 return snapshot
}

test('full document validates and distinguishes reference-only rows from missing runtime files',()=>{
 const snapshot=exportDocument(),report=validateDocument(snapshot)
 assert.equal(report.vehicles,catalog.length)
 assert.deepEqual(report.missingModels,catalog.filter(r=>!r.playable&&!r.asset).map(r=>r.key))
 assert.ok(snapshot.vehicles.some(r=>r.asset==='motorcycle:0'))
 assert.deepEqual(exportDocument(),JSON.parse(JSON.stringify(snapshot)))
})
test('invalid prices, sources, specs, assets, tuning and markup fail validation',()=>{
 for(const patch of [
   r=>r.price=-1,r=>r.price='3000',r=>r.url='javascript:alert(1)',r=>r.url='https://a:b@dealer.test/',
   r=>r.checked='2025-02-29',r=>r.specs.seats=.5,r=>r.specs.kg=-1038,r=>r.specs.unknown=1,
   r=>r.physics.accel=0,r=>r.physics.mass=Infinity,r=>r.damage.scale=100,r=>r.sound='missing',
   r=>r.shape='ebike',r=>r.asset='assets/test/missing.glb',r=>r.textures=['assets/../horizon.png'],
   r=>r.dealer='<img onerror=alert(1)>',r=>r.key='__proto__',r=>r.kind='bike',
   r=>r.currency='USD',r=>r.status='unknown',r=>r.price=null,r=>r.checked=null
 ])assert.throws(()=>validateDocument(mutate(patch)),undefined,String(patch))
})
test('variant duplicates, key collisions, deletions and stale exports cannot rewrite saved IDs',()=>{
 assert.throws(()=>validateDocument(mutate((r,all)=>{
   const s=all.find(v=>v.key==='sedan')
   Object.assign(s,{make:r.make.toUpperCase(),model:r.model+' ',trim:r.trim,year:r.year})
 })),/Duplicate model/)
 assert.throws(()=>validateDocument(mutate((r,all)=>r.key=all[0].key)),/duplicate vehicle/)
 assert.throws(()=>validateDocument(mutate((r,all)=>all.pop())),/Full catalog/)
 assert.throws(()=>validateDocument(mutate((r,all,doc)=>doc.version='old')),/Stale/)
})
test('a complete edit produces only sparse versioned overrides in an isolated config',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'sandala-admin-'))
 const file=path.join(temp,'marketConfig.json'),original=JSON.stringify(config)
 fs.writeFileSync(file,original)
 try{
   const read=()=>fs.readFileSync(file,'utf8')
   const unchanged=importDocument(exportDocument(),file)
   assert.equal(unchanged.changes,0)
   assert.throws(()=>importDocument(mutate(r=>r.price=0),file))
   assert.equal(read(),original)
   const result=importDocument(mutate(r=>{r.price++;r.physics.accel+=.01}),file)
   assert.equal(result.changes,2)
   const saved=JSON.parse(read())
   assert.notEqual(saved.version,config.version)
   assert.equal(saved.overrides.compact.price,catalog.find(r=>r.key==='compact').price+1)
   assert.ok(!Object.hasOwn(saved.overrides.compact,'key'))
   assert.throws(()=>importDocument(exportDocument(),file),/Config changed/)
 }finally{
   fs.unlinkSync(file)
   fs.rmdirSync(temp)
 }
})
