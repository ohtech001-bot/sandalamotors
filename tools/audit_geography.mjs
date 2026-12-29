// Read-only audit. The normal checkout includes all inputs except the optional
// original street extract. The GeoJSON and game layers have a shared origin:
// agreement checks for conversion errors, not for accuracy on the ground.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {zstdDecompressSync} from 'node:zlib'
import {Scene} from 'three'
import {bikes,sampleGrid} from '../data.js'
import {circuits} from '../circuits.js'
import {cups,stages} from '../career.js'
import {createNetwork,inside,onMap,lengthOf,gap} from '../wayfinding.js'
import {integrateStreetData,islandBlocked} from '../villageRoads.js'
import {neighborhood} from '../habitatIndex.js'
import {planHomePlots} from '../homePlots.js'
import {itinerary} from '../expedition.js'
import {shopPlans,businessStops,businessArea} from '../shopSites.js'
import {neighborhoodStops} from '../streetStops.js'
import {recordedRide} from '../recordedRide.js'
import {recordedSites} from '../recordedSites.js'
import {videoHouses} from '../videoHouses.js'
import {qudsHouse} from '../qudsHomes.js'
import {speedHumps} from '../trafficCalming.js'
import {trafficLanes,seedTraffic} from '../traffic.js'
import {trailRelief} from '../roadSurface.js'

const path=file=>new URL('../'+file,import.meta.url)
const load=file=>JSON.parse(readFileSync(path(file),'utf8').replace(/^\uFEFF/,''))
const layer=name=>load('assets/geodata/'+name+'.json')
const base=layer('world'),routes=layer('routes'),report=layer('report')
const region=load('tools/geodata/region.json'),layout=load('assets/masonry/layout.json').houses
const source=load('tools/geodata/sandala.geojson')
const exported=new Map(source.features.map(f=>[f.id,f]))
assert.equal(exported.size,source.features.length)
const local=([lon,lat])=>[(lon-base.origin.lon)*base.origin.mLon,(base.origin.lat-lat)*base.origin.mLat]
const round=n=>Math.round(n*100)/100
const rect=([x,z,u,v])=>(u-x)*(v-z)
function area(ring){
 return Math.abs(ring.reduce((value,[x,z],i)=>{
   const [u,v]=ring[(i+1)%ring.length]
   return value+x*v-u*z
 },0))/2
}
const features=[]
function record(layer,id,position,visual,basis,info={}){
 features.push({layer,id,position,visual,basis,...info})
}
// Optional inventory of the linked objects in the three checked-in Blender
// 4.5 files. Read only the object names, never execute embedded scripts.
// This tests the IDs, not the geometry, UVs or quality of any export.
function objectNames(file){
 const source=readFileSync(path(file)),chunks=[]
 for(let i=0;source.readUInt32LE(i)===0xfd2fb528;){
   const frame=zstdDecompressSync(source.subarray(i),{info:true})
   chunks.push(frame.buffer)
   assert.ok(frame.engine.bytesWritten>0)
   i+=frame.engine.bytesWritten
 }
 const bytes=Buffer.concat(chunks),names=new Set()
 assert.equal(bytes.toString('ascii',0,12),'BLENDER-v405','Update the .blend reader for this ABI')
 // Little-endian BHead with 64-bit pointers. ID.name follows 5 pointers.
 for(let p=12;p+24<=bytes.length;p+=24+bytes.readUInt32LE(p+4)){
   const tag=bytes.toString('ascii',p,p+4)
   if(tag==='ENDB')return names
   if(tag!=='OB\0\0')continue
   const start=p+24+40
   assert.equal(bytes.toString('ascii',start,start+2),'OB',file)
   names.add(bytes.toString('utf8',start+2,bytes.indexOf(0,start)))
 }
 throw Error('Incomplete Blender data in '+file)
}
assert.deepEqual(base.playable,region.playable)
assert.equal(rect(base.bounds),region.width*region.length)
assert.equal(rect(base.playable),report.coverage.area)
assert.equal(routes.relation,region.villageRelation)
assert.deepEqual(routes.ring[0],routes.ring.at(-1))
assert.ok(routes.ring.every(([x,z])=>onMap(base,x,z)))
assert.equal(Math.round(area(routes.ring)),report.osm.area)
record('boundary',routes.relation,'geographic','missing','OSM place polygon')

// Match each full line and each closed ring. WGS84 export may reverse
// winding to keep exteriors counterclockwise, but never reorder a road.
for(const key of ['roads','landuse','buildings','landmarks']){
 for(const item of base[key]){
   const id=key+'-'+item.id,feature=exported.get(id)
   assert.ok(feature,id)
   exported.delete(id)
   const {coordinates,type}=feature.geometry
   const poly=type==='Polygon'
   const rings=poly?[item.points,...(item.holes||[])]:[item.points.length?item.points:[[item.x,item.z]]]
   const raw=poly?coordinates:[type==='Point'?[coordinates]:coordinates]
   assert.equal(rings.length,raw.length,id)
   for(const [i,points] of rings.entries()){
     assert.ok(points.every(([x,z])=>onMap(base,x,z,-.01)),id)
     const actual=raw[i].map(local)
     const wanted=poly?[...points,points[0]]:points
     const matches=()=>actual.every(([x,z],j)=>Math.hypot(x-wanted[j][0],z-wanted[j][1])<.001)
     assert.equal(actual.length,wanted.length,id)
     if(poly&&!matches())actual.reverse()
     assert.ok(matches(),id)
   }
   if(key==='landmarks'&&poly)assert.ok(inside(item.points,item.x,item.z),id)
   const generated=key==='landuse'||key==='buildings'
   record(key,item.id,feature.properties.source==='custom'?'approximate':'geographic',
     generated?'procedural':'approximate',feature.properties.source,{kind:item.kind,
       ...(key==='buildings'?{heightReference:'missing'}:{}),
       ...(key==='landmarks'?{entranceReference:'missing'}:{})})
 }
}
assert.equal(exported.size,0)
const buildings=new Map(features.filter(r=>r.layer==='buildings').map(r=>[r.id,r]))
for(const id of Object.keys(layout)){
 assert.ok(buildings.has(id),id)
 buildings.get(id).linkedFacade=true
}
const farmland=base.landuse.filter(p=>p.kind==='farmland')
const farmlandM2=round(farmland.reduce((sum,p)=>sum+area(p.points)-p.holes.reduce((a,h)=>a+area(h),0),0))
assert.equal(farmlandM2,report.coverage.landuse.farmlandM2)
const length=list=>round(list.reduce((sum,r)=>sum+lengthOf(r.points),0))
const roadsM=length(base.roads),farmM=length(base.roads.filter(r=>r.kind==='track'))
assert.equal(roadsM,report.coverage.roads.metres)
assert.equal(farmM,report.coverage.roads.farmTrackMetres)
for(const [id,g,bands] of [['terrain',base.grid,['values']],['horizon',layer('horizon'),['values']],
 ['vegetation',layer('vegetation'),['spring','late','brightness']]]){
 for(const key of bands){
   assert.equal(g[key].length,g.width*g.depth,id)
   assert.ok(g[key].every(Number.isFinite),id)
 }
 record('grid',id,'geographic',id==='vegetation'?'procedural':'approximate',
   id==='vegetation'?'Sentinel-2':'Mapzen',{step:g.step,width:g.width,depth:g.depth})
}

// The owner's local OSM cache is optional. Never copy it into the report.
const cache='.local-tools/geodata/streets-raw.json'
let streetSamples=0
if(existsSync(path(cache))){
 const extract=load(cache)
 assert.equal(extract.osm3s.timestamp_osm_base,routes.timestamp,'Street cache version')
 const ways=new Map(extract.elements.map(e=>[e.type+e.id,e]))
 const xy=p=>local([p.lon,p.lat]).map(round)
 assert.deepEqual(ways.get('relation'+routes.relation).members[0].geometry.map(xy),routes.ring)
 for(const road of base.roads){
   const raw=ways.get('way'+road.id.slice(1).split(':')[0])
   assert.equal(raw.tags.highway,road.kind,road.id)
   const trace=createNetwork({roads:[{points:raw.geometry.map(xy),width:road.width}]})
   for(const [x,z] of road.points){
     assert.ok(trace.project(x,z).distance<.05,road.id)
     streetSamples++
   }
 }
 assert.equal(streetSamples,routes.samples)
}

const geo=integrateStreetData(structuredClone(base),routes),net=createNetwork(geo)
const links=geo.roads.filter(r=>r.estimated)
for(const r of links)record('links',r.id,'approximate','approximate','sandalaStreets.js')
for(const s of geo.village.streets)record('names',s.id,'approximate','procedural',s.way,{name:s.ar})
for(const [i,c] of geo.village.circles.entries())record('islands',i,'approximate','procedural','OSM arcs',{x:c.x,z:c.z})
for(const [i,h] of speedHumps.entries())record('humps',i,'approximate','visual',h.way)
for(const s of routes.entries)record('crossings',s.way,'approximate','procedural','OSM boundary intersection')
const index=neighborhood(geo),plots=planHomePlots(geo,index)
for(const b of index.buildings){
 if(b.fieldRoof)buildings.get(b.id).inferredRoof=b.fieldRoof
}
let blender
if(process.argv.includes('--blender')){
 const district=objectNames('Sandala-World.blend')
 for(const f of [...base.roads,...base.buildings])assert.ok(district.has(f.kind+' - '+f.id),f.id)
 for(const f of base.landmarks)assert.ok(district.has(f.name+' - '+f.id),f.id)
 for(const f of base.landuse)assert.ok(district.has(f.kind+' - '+f.id+' - 0'),f.id)
 const houses=objectNames('Sandala-Houses.blend')
 for(const id of Object.keys(layout))assert.ok(houses.has(id),id)
 const roots=[...buildings.keys()].filter(id=>houses.has(id))
 blender={districtObjects:district.size,houseRoots:roots.length,outsideLayout:roots.filter(id=>!layout[id]),
   classicObjects:objectNames('Sandala.blend').size}
}
const habitat={...index,blocked:(x,z,r)=>index.blocked(x,z,r)||plots.blocked(x,z,r),reservePlanting:plots.reserveShops}
const relief=trailRelief(geo)
const height=(x,z)=>sampleGrid(geo.grid,x,z)+relief(x,z)
const route=itinerary(geo,net,height,(x,z,r)=>habitat.blocked(x,z,r)||habitat.sanctuary(x,z,r)||islandBlocked(geo.village.circles,x,z))
const stops=neighborhoodStops(geo,habitat,net,route),displays=shopPlans(geo,habitat,net)
const shops=businessStops(displays,stops)
const buses=stops.filter(s=>s.kind==='bus')
assert.equal(shops.length,layer('shopfronts').length+layer('commerce').places.length)
assert.equal(buses.length,layer('stops').stops.length)
// Keep the original cell and turn as independent references. The signed
// cross-track offsets use a fixed segment, even after the display moves.
const video=recordedRide(net),sites=recordedSites(net)
const turn=video.stops.find(s=>s.second===205)
const piano=shops.find(s=>s.trade==='piano'),deli=shops.find(s=>s.trade==='deli')
const original=businessArea('8G4QG8CC+GG',geo.origin),centre=net.project(original.x,original.z)
const {dx,dz,length:span}=centre.edge
const offset=p=>round(((p.x-centre.x)*dz-(p.z-centre.z)*dx)/span)
const corrections={
 pianoToTurnM:round(gap(piano.decor,turn)),pianoStopToTurnM:round(gap(piano.stop,turn)),
 deliOriginalOffsetM:offset(original),deliDisplayOffsetM:offset(deli.decor),
 deliOpposite:offset(original)*offset(deli.decor)<0,deliHandoffShiftM:round(gap(centre,deli.stop))
}
for(const stop of [...buses,...shops]){
 const {x,z,trade,decor,id}=stop
 const position=trade==='piano'||trade==='deli'?'approximate':'geographic'
 let basis=!trade?'OSM':trade==='nursery'?'Overture':stop.lat!=null?'owner pin':'location code cell'
 if(trade==='piano')basis=stop.filmSecond?'owner direction and film 03:26':'V6 provisional display'
 if(trade==='deli'&&corrections.deliOpposite)basis='owner direction'
 if(stop.lat!=null){
   const [a,b]=local([stop.lon,stop.lat])
   assert.ok(Math.hypot(x-a,z-b)<.01,id)
 }
 assert.ok(route.safe(stop.stop.x,stop.stop.z)&&net.route(route.start.x,route.start.z,stop.stop),id)
 record(trade?'shops':'bus',id,position,stop.filmSecond?'visual':'approximate',basis,{name:stop.ar,road:stop.stop.edge.road.id,
   ...(stop.filmSecond?{second:stop.filmSecond}:{}),
   ...(trade?{entranceReference:'missing'}:{}),
   marker:[round(x),round(z)],display:[round(decor.x),round(decor.z)],handoff:[round(stop.stop.x),round(stop.stop.z)]})
}
for(const s of video.stops)record('video',s.id,'approximate','visual',s.time,{road:s.stop.edge.road.id})
for(const s of sites)record('details',s.second,'approximate','visual',s.kind)
const scene=new Scene(),houses=videoHouses(scene,geo,net,habitat,height,sites,[...stops.map(s=>s.decor),...displays])
scene.traverse(({userData:{building,second}})=>{
 if(buildings.has(building)){
   const row=buildings.get(building)
   row.visual='visual'
   row.second=second
 }
})
houses.dispose()
for(const [id,row] of buildings){
 const house=qudsHouse(id)
 if(!house)continue
 row.visual='visual'
 row.filmWindow=[177,204]
 row.elevations=house.walls
}
for(const s of route.stops)if(!base.landmarks.some(m=>m.id===s.id))record('activities',s.id,'procedural','procedural','game only')
const cars=seedTraffic(geo,trafficLanes(geo,net,index),net)
const summary={
 terrainKm2:rect(base.bounds)/1e6,playableKm2:rect(base.playable)/1e6,boundaryM2:report.osm.area,
 exported:source.features.length,roadsM,farmM,farmlandM2,streetSamples,linksM:length(links),
 linkedFacades:Object.keys(layout).length,blender,corrections,cars:cars.length,videoM:round(video.meters),chapters:video.chapters.length,
 bikes:bikes.length,brands:new Set(bikes.map(b=>b.brand)).size,circuits:circuits.length,cups:cups.length,stages:stages.length,
 layers:Object.fromEntries(Object.entries(Object.groupBy(features,f=>f.layer)).map(([k,v])=>[k,v.length]))
}
const detail=process.argv.includes('--features')
console.log(JSON.stringify(detail?{summary,attribution:source.attribution,features}:summary,null,2))
