// Developer-only. Keep a separate evidence ledger. No game input is ever overwritten.
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {sampleGrid} from '../../data.js'
import {createNetwork} from '../../wayfinding.js'
import {integrateStreetData} from '../../villageRoads.js'
import {findStreet} from '../../sandalaStreets.js'
import {recordedRide} from '../../recordedRide.js'
import {facilityPlans} from '../../facilities.js'

const root=fileURLToPath(new URL('../../',import.meta.url))
const read=name=>readFileSync(join(root,name),'utf8').replace(/^\uFEFF/,'')
const layer=name=>JSON.parse(read('assets/geodata/'+name+'.json'))
export const classes=['VERIFIED_GEOMETRY','VERIFIED_VISUAL_REFERENCE','ESTIMATED_GEOMETRY','PROCEDURAL_APPROXIMATION','FICTIONAL_GAMEPLAY_FACILITY','MISSING_REFERENCE']
const [survey,visual,estimate,procedural,fiction,missing]=classes
const round=n=>Math.round(n*100)/100
const sector=(x,z)=>Math.floor(x/200)+','+Math.floor(z/200)
function classify(f){
 const position=f.layer==='activities'?fiction:f.basis==='owner pin'?survey:f.position==='procedural'?procedural:estimate
 const appearance=f.visual==='visual'?visual:f.visual==='procedural'?procedural:f.visual==='missing'?missing:estimate
 return {...f,geometry:position,appearance}
}
export function audit(){
 // Reuse full geographic checks rather than counting features in an unchecked export.
 const raw=execFileSync(process.execPath,['tools/audit_geography.mjs','--features'],{cwd:root,encoding:'utf8',maxBuffer:8e6})
 const {summary,features,attribution}=JSON.parse(raw)
 const geo=integrateStreetData(layer('world'),layer('routes')),net=createNetwork(geo)
 const ground=(x,z)=>sampleGrid(geo.grid,x,z)
 const stops=recordedRide(net).stops
 const facilities=facilityPlans(geo,net,ground)
 const inventory=features.map(classify)
 for(const site of facilities)inventory.push({layer:'facilities',id:site.id,name:site.ar,basis:'facilities.js',geometry:fiction,appearance:fiction,marker:[site.x,site.z]})
 const byEdge=new Map()
 for(const e of net.segments)byEdge.set([e.road.id,e.a.x,e.a.z,e.b.x,e.b.z].join('/'),e)
 const segments=[]
 for(const road of geo.roads)for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i]
   const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
   if(!length)continue
   const x=a[0]+dx/2,z=a[1]+dz/2
   const edge=byEdge.get([road.id,...a,...b].join('/'))
   const times=stops.filter(s=>s.stop.edge===edge).map(s=>s.time)
   const houses=geo.buildings.filter(h=>h.points.some(([u,v])=>{
     const t=Math.min(1,Math.max(0,((u-a[0])*dx+(v-a[1])*dz)/length**2))
     return Math.hypot(u-a[0]-dx*t,v-a[1]-dz*t)<18
   })).map(h=>h.id)
   const y0=ground(...a),y1=ground(...b)
   const {lat,lon,mLon,mLat}=geo.origin
   const source=inventory.find(f=>f.layer==='roads'&&f.id===road.id)
   segments.push({id:road.id+':'+i,road:road.id,name:findStreet(geo,{edge,z,x})?.ar||road.kind,
     sector:sector(x,z),a,b,length:round(length),lat:+(lat-z/mLat).toFixed(6),lon:+(lon+x/mLon).toFixed(6),
     rise:round(y1-y0),grade:round(100*(y1-y0)/length),width:road.width,surface:road.surface,
     connected:edge?edge.a.island===net.largest:null,junction:!!edge&&[edge.a,edge.b].some(n=>n.links.length>=3),
     times,houses,geometry:estimate,appearance:times.length?visual:missing,
     basis:source?.basis||'sandalaStreets.js',widthStatus:estimate,heightStatus:missing})
 }
 return {summary,attribution,classes,origin:geo.origin,gridStep:geo.grid.step,segments,inventory}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const report=audit(),dir=join(root,'.local-tools','v9-geography')
 mkdirSync(dir,{recursive:true})
 const data=JSON.stringify(report)
 writeFileSync(join(dir,'inventory.json'),data)
 const page=read('tools/geodata/sector_view.html').replace('/*REPORT*/',()=>data.replaceAll('<','\\u003c'))
 writeFileSync(join(dir,'index.html'),page)
 console.log(dir,{segments:report.segments.length,sectors:new Set(report.segments.map(s=>s.sector)).size,
   references:report.segments.flatMap(s=>s.times).length,anchored:report.segments.filter(s=>s.times.length).length,
   inventory:report.inventory.length})
}
