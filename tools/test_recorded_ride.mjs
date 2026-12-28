import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import source from '../assets/geodata/world.json' with {type:'json'}
import routes from '../assets/geodata/routes.json' with {type:'json'}
import {createNetwork,gap,onLine,pin} from '../wayfinding.js'
import {integrateStreetData} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {recordedRide} from '../recordedRide.js'
import {recordedSites} from '../recordedSites.js'
import {videoLandmarks} from '../videoLandmarks.js'
import {sampleGrid} from '../data.js'
const geo=integrateStreetData(structuredClone(source),routes)
const net=createNetwork(geo),h=neighborhood(geo)
const video=recordedRide(net)
const at=second=>video.stops.find(s=>s.second===second)

test('the film includes the second loop, the mosque approach and the return to the opening scene',()=>{
 assert.equal(video.chapters.length,18)
 assert.equal(video.sections.length,65)
 assert.equal(video.stops.at(-1).time,'18:04')
 assert.ok(video.meters>5450&&video.meters<5520)
 for(const [a,b] of [[0,1084],[800,872],[815,884],[828,990],[44,476]]){
   assert.ok(gap(at(a),at(b))<.02)
 }
 const pizza=at(413)
 const q=pin(geo.origin,pizza.x,pizza.z)
 assert.ok(Math.abs(q.lon-35.325188)<.00018&&Math.abs(q.lat-32.521061)<.0001)
 for(const start of video.chapters){
   const tour=video.begin(start)
   assert.equal(tour.stops[tour.index-1],start)
   assert.equal(video.chapterFor(start),start)
   assert.ok(!h.blocked(tour.start.x,tour.start.z,.65))
 }
})
test('all video legs are forward, connected, passable and offer turn guidance before the junction',()=>{
 const scene=new Scene()
 const props=videoLandmarks(scene,h,(x,z)=>sampleGrid(geo.grid,x,z),recordedSites(net),()=>false)
 const kinds=new Set(props.places.map(p=>p.kind))
 for(const type of ['boards','solar','mirror','skip','loops','tin','truck'])assert.ok(kinds.has(type))
 for(const [i,leg] of video.sections.entries()){
   const start=video.stops[i],end=video.stops[i+1]
   assert.ok(leg.meters>10&&end.second>start.second)
   const forward=onLine(leg.points,4)
   assert.ok(Math.cos(forward.a-start.stop.a)>.8)
   const preview=video.preview(leg,end)
   assert.ok(preview.meters>=leg.meters)
   if(leg.meters<110&&end!==video.stops.at(-1))assert.ok(preview.meters>leg.meters)
   for(let d=0;d<leg.meters;d+=.5){
     const {x,z}=onLine(leg.points,d)
     assert.ok(net.contact(x,z)&&!h.blocked(x,z,.65)&&!h.sanctuary(x,z,.95)&&!props.blocked(x,z),start.time)
   }
 }
 props.dispose()
 assert.equal(scene.children.length,0)
})
test('directions of the larger turns match the changes of view in the recording',()=>{
 for(const [second,turn] of [[83,'L'],[110,'R'],[181,'R'],[205,'L'],[336,'R'],[368,'R'],[382,'R'],[413,'L'],[428,'L'],[452,'L'],[476,'R'],[526,'L'],[548,'L'],[565,'L'],[575,'L'],[594,'R'],[608,'L'],[625,'L'],[650,'R'],[660,'R'],[736,'L'],[752,'R'],[778,'R'],[791,'R'],[800,'L'],[815,'L'],[828,'L'],[851,'L'],[910,'R'],[936,'R'],[951,'R'],[973,'L'],[990,'R'],[997,'R'],[1016,'L'],[1028,'L'],[1068,'R']]){
   const gate=at(second),leg=video.sections[gate.index-1]
   const a=onLine(leg.points,leg.meters-5).a
   assert.equal(Math.sin(gate.stop.a-a)>0?'L':'R',turn,'turn near '+gate.time)
 }
})
