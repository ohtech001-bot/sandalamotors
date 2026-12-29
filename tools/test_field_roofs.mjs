import test from 'node:test'
import assert from 'node:assert/strict'
import {greenhouse} from '../fieldRoofs.js'
import {neighborhood,contains} from '../habitatIndex.js'
import data from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'

const village=neighborhood(integrateStreetData(structuredClone(data),meta))
const original=new Map(neighborhood(data).buildings.map(b=>[b.id,b.points]))
const plots=village.buildings.filter(b=>b.kind==='greenhouse'||b.fieldRoof==='greenhouse')
test('Estimated farm roofs stay on unknown ML footprints outside the village in agricultural fields',()=>{
 const derived=village.buildings.filter(b=>b.fieldRoof)
 assert.ok(derived.length>0)
 for(const b of derived){
   assert.ok(b.id.startsWith('m')&&b.kind==='yes'&&!contains(meta.ring,b.x,b.z))
   assert.equal(village.parcel(b.x,b.z).kind,'farmland')
   assert.deepEqual(b.points,original.get(b.id))
 }
})
function roof(b,near,brightness=24){
 const out={pos:[],colors:[],faces:[],uv:[]}
 const ring=b.points.slice()
 const area=ring.reduce((a,[x,z],i)=>{
   const [u,v]=ring[(i+1)%ring.length]
   return a+(x*v-z*u)/2
 },0)
 if(area<0)ring.reverse()
 greenhouse(b,ring,near,{height:(x,z)=>.024*x-.035*z,crop:()=>({brightness}),batch:{put(){}}},out)
 return {...out,area:Math.abs(area)}
}
test('Both levels of greenhouse detail retain all footprint areas including recesses',()=>{
 assert.ok(plots.some(b=>b.points.length>6))
 for(const near of [false,true])for(const b of plots){
   const {pos,faces,colors,uv,area}=roof(b,near)
   for(const a of [pos,faces,colors,uv])assert.ok(a.every(Number.isFinite))
   assert.equal(pos.length,colors.length)
   assert.equal(uv.length/2,pos.length/3)
   let total=0
   for(let i=0;i<faces.length;i+=3){
     const a=3*faces[i],c=3*faces[i+1],d=3*faces[i+2]
     const cross=(pos[c]-pos[a])*(pos[d+2]-pos[a+2])-(pos[d]-pos[a])*(pos[c+2]-pos[a+2])
     if(Math.abs(cross)<1e-8)continue
     assert.ok(cross<0,b.id)
     assert.ok(contains(b.points,(pos[a]+pos[c]+pos[d])/3,(pos[a+2]+pos[c+2]+pos[d+2])/3),b.id)
     total-=cross*.5
   }
   assert.ok(Math.abs(total-area)<.0001,b.id+' '+total+' vs '+area)
 }
})
test('Local brightness changes the film finish without moving the roof',()=>{
 const light=roof(plots[0],true,60),dark=roof(plots[0],true,12)
 assert.deepEqual(light.pos,dark.pos)
 assert.ok(light.colors[0]>dark.colors[0])
})
