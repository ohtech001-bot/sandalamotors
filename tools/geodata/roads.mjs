// Local, reproducible enrichment for the existing clipped network. No runtime API.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import world from '../../assets/geodata/world.json' with {type:'json'}
import {inside} from '../../wayfinding.js'
const source=JSON.parse(readFileSync('.local-tools/geodata/streets-raw.json','utf8').replace(/^\uFEFF/,''))
const ways=new Map(source.elements.map(e=>[e.type+e.id,e]))
const origin=world.origin
const snap=n=>Math.round(n*100)/100
const local=p=>[snap((p.lon-origin.lon)*origin.mLon),snap((origin.lat-p.lat)*origin.mLat)]
const boundary=ways.get('relation21236810')
assert.equal(boundary.tags.place,'village')
assert.equal(boundary.members.length,1)
const ring=boundary.members[0].geometry.map(local)
assert.deepEqual(ring[0],ring.at(-1))
const profiles={},entries=[]
const cross=(x,y,X,Y)=>x*Y-y*X
let samples=0,delta=0
for(const road of world.roads){
 const osm=ways.get('way'+road.id.slice(1).split(':')[0])
 assert.equal(osm.tags.highway,road.kind,road.id)
 const tags=osm.tags,coords=osm.geometry.map(local)
 const matched=[]
 for(const [x,z] of road.points){
   let nearest=Infinity,at
   for(let i=1;i<coords.length;i++){
     const [a,b]=coords[i-1],dx=coords[i][0]-a,dz=coords[i][1]-b
     const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
     const error=Math.hypot(x-a-t*dx,z-b-t*dz)
     if(error<nearest){nearest=error;at=i-1+t}
   }
   matched.push(at)
   delta=Math.max(delta,nearest);samples++
 }
 assert.ok(delta<.05,'Road geometry changed. Review '+road.id)
 const round=tags.junction==='roundabout'
 const oneway=tags.oneway==='yes'||tags.oneway==='1'||tags.oneway==='-1'||(round&&tags.oneway!=='no')
 if(oneway)assert.ok(matched[1]>matched[0]&&tags.oneway!=='-1','Review way order')
 const profile={}
 if(oneway)profile.oneway=true
 if(round)profile.roundabout=true
 if(tags.ref)profile.ref=tags.ref
 if(tags['name:ar'])profile.name=tags['name:ar']
 if(Object.keys(profile).length)profiles[road.id]=profile
 if(road.surface==='path'||road.drive===false)continue
 for(let i=1;i<road.points.length;i++){
   const [x,z]=road.points[i-1],dx=road.points[i][0]-x,dz=road.points[i][1]-z
   for(let j=1;j<ring.length;j++){
     const [a,b]=ring[j-1],vx=ring[j][0]-a,vz=ring[j][1]-b
     const den=cross(dx,dz,vx,vz)
     if(!den)continue
     const t=cross(a-x,b-z,vx,vz)/den,u=cross(a-x,b-z,dx,dz)/den
     if(t<0||t>=1||u<0||u>=1)continue
     const X=x+t*dx,Z=z+t*dz,len=Math.hypot(dx,dz)
     const inward=step=>inside(ring,X+step*dx/len,Z+step*dz/len)
     if(inward(-.1)===inward(.1))continue
     const sign=inward(.1)?1:-1
     if(sign<0&&oneway)continue
     entries.push({way:road.id,x:snap(X),z:snap(Z),a:+Math.atan2(-sign*dx,-sign*dz).toFixed(6),surface:road.surface})
   }
 }
}
entries.sort((a,b)=>Number(b.surface==='asphalt')-Number(a.surface==='asphalt')||a.z-b.z)
const data={source:'© OpenStreetMap contributors',license:'https://www.openstreetmap.org/copyright',
 timestamp:source.osm3s.timestamp_osm_base,relation:boundary.id,samples,maxErrorMetres:+delta.toFixed(5),ring,profiles,entries}
writeFileSync('assets/geodata/routes.json',JSON.stringify(data,null,2)+'\n')
console.log(samples,delta,entries)
