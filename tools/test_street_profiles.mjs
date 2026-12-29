import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {planCorners,returnScale} from '../streetCorners.js'
import {kerbPaint,streetFinish} from '../streetProfiles.js'

const geo=integrateStreetData(structuredClone(source),routes)
const byId=number=>geo.roads.find(r=>r.id==='w123803'+number)
const channels=colour=>colour.match(/\d+/g).map(Number)

test('new and weathered surfaces remain asphalt with a repeatable finish',()=>{
 const fresh=streetFinish(byId(818),20,168,212)
 const dusty=streetFinish(byId(820),90,221,219)
 assert.deepEqual(dusty,streetFinish(byId(820),90,221,219))
 assert.ok(channels(fresh.tone)[0]<channels(dusty.tone)[0])
 for(const road of geo.roads.filter(r=>r.surface==='asphalt')){
   const [x,z]=road.points[0]
   const result=streetFinish(road,x,z,218)
   for(const field of Object.values(result)){
     const [r,g,b]=channels(field)
     assert.ok(r>255*.56&&r<=255,'road stays paved')
     assert.ok(g<255*.57,'yard channel stays reserved')
     assert.ok(b>=0&&b<=255)
   }
   assert.ok(channels(result.wear)[2]>channels(result.tone)[2])
 }
})
test('observed kerb colours on the approach to the mosque, stands and skip',()=>{
 const entry=geo.roads.find(r=>r.id==='w678236166')
 assert.equal(kerbPaint(entry,-120,-161,-1),'stop')
 assert.equal(kerbPaint(entry,-120,-161,1),'red')
 assert.equal(kerbPaint(entry,-110,-125,-1),'black')
 assert.equal(kerbPaint(byId(822),-94,-116,1),'black')
 for(const s of [-1,1])assert.equal(kerbPaint(byId(810),0,33,s),'red')
 assert.equal(kerbPaint(byId(821),41,-20,-1),'red')
 assert.equal(kerbPaint(byId(821),41,-20,1),'plain')
 assert.equal(kerbPaint(byId(822),157,143,1),'stop')
 assert.equal(kerbPaint(byId(822),157,143,-1),'plain')
 assert.equal(kerbPaint(byId(822),1,-145,1),'stop')
 assert.equal(kerbPaint(byId(822),-68,289,-1),'stop')
})
test('the Pizza Al Balad lane tapers into two corners and leaves the full traffic width clear',()=>{
 const lane=byId(820),ring=byId(822)
 const [x,z]=lane.points.at(-1),key=x+':'+z
 const branches=[]
 for(const road of [lane,ring]){
   for(let i=1;i<road.points.length;i++){
     const [u,v]=road.points[i-1],[a,b]=road.points[i]
     if((u!==x||v!==z)&&(a!==x||b!==z))continue
     const l=Math.hypot(a-u,b-v)
     branches.push({road,x:u,z:v,a,b,l,dx:(a-u)/l,dz:(b-v)/l,half:road.width*.5,
        kerbs:{[-1]:{start:0,end:l},1:{start:0,end:l}},corners:[]})
   }
 }
 assert.equal(branches.length,3)
 planCorners(new Map([[key,branches]]),e=>e.road===ring,e=>e.road===lane)
 // There is also a standard bend opposite the lane on the ring road.
 const corners=branches.flatMap(e=>e.corners).filter(c=>c.taper)
 assert.equal(corners.length,2)
 for(const c of corners){
   assert.ok(Math.abs(c.taper)===1)
   assert.equal(returnScale(c.taper,c.taper<0?1:0),1)
   assert.ok(returnScale(c.taper,c.taper<0?0:1)<.1)
   for(let i=0;i<=40;i++){
     const f=i/40
     for(const d of [0,1.22*returnScale(c.taper,f)]){
       const [px,pz]=c.at(f,d)
       for(const e of branches){
         const t=Math.max(0,Math.min(e.l,(px-e.x)*e.dx+(pz-e.z)*e.dz))
         assert.ok(Math.hypot(px-e.x-e.dx*t,pz-e.z-e.dz*t)>e.half-.001)
       }
     }
   }
 }
})
