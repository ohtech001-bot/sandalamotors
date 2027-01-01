import {lengthOf,onLine} from './wayfinding.js'

// Approximate clear carriageways within the original road corridors. The
// source treats all residential ways as 6.8 m. Retain mapped coordinates,
// but separate single-lane alleys, older residential streets and collectors.
// Repeated motifs from the resident's drive are visual types, not GPS fixes.
const profiles=new Map([
 [804,[4.45,'lane']],[805,[4.9,'lane']],[806,[5.15,'lane']],
 [807,[5.7,'local']],[808,[4.85,'lane']],[809,[6.15,'local']],
 [810,[6.45,'centre']],[811,[5.1,'yard']],[813,[5.7,'local']],[814,[5.45,'local']],
 [815,[6.2,'local']],[816,[5.1,'lane']],[818,[6.6,'centre']],
 [819,[5.65,'local']],[820,[4.95,'lane']],[821,[5.55,'local']],
 [822,[6.3,'local']]
])
export function villageProfile(road){
 if(!road.id.startsWith('w123803'))return
 const profile=profiles.get(Number(road.id.slice(7)))
 if(!profile||road.oneway||road.surface!=='asphalt'||road.kind!=='residential')return
 const [width,section]=profile
 return {width:Math.min(road.width,Number(width)),section}
}

// Short, hand-built gameplay links across gaps in the original network.
// Endpoints snap to original local-metre ways. Middle control points follow
// available space between existing building polygons, not survey readings.
// The distributed world.json and upstream way IDs stay intact.
export function connectVillage(geo){
 const roads=geo.roads
 if(roads.some(r=>r.id==='s1'))return
 const points=id=>roads.find(s=>s.id==='w'+id).points
 function join(id,i,x){
   const list=points(id)
   const [a,b]=list[i-1],[u,v]=list[i]
   const node=[x,b+(x-a)*(v-b)/(u-a)]
   list.splice(i,0,node)
   return node
 }
 const link=(id,width,points)=>roads.push({id,kind:'residential',surface:'asphalt',width,points,estimated:true,section:'lane'})
 const north=join(123803812,5,-166.7)
 const south=join(123803815,14,-172.5)
 link('s1',4.55,[north,[-165.6,108],[-167.1,121],[-170.3,141],[-170.6,159],[-170.9,181],south])
 link('s2',4.2,[points(123803816).at(-1),[-87,7.7],[-74,6.5],[-65,4.3],[-61.1,1.2],[-59.5,-3.6],[-56.9,-8.2],[-53,-9.3],[-48.2,-7.9],points(123803810)[4]])
 link('s3',4.6,[points(785800621).at(-1),[-161.1,-222],[-159.8,-213],points(123803815)[0]])
 // The upper ring of the north-east quarter is one continuous street.
 link('s4',6.4,[points(1078517353)[0],[299,-370.5],[317,-364],[333,-356],points(1078517361).at(-1)])
}

// Public street names read on Apple Maps, placed along the corresponding
// axes in the local network. One OSM way can turn into a different street.
const names=[
 ['القدس','Al-Quds','w678236166',.52],
 ['الشهداء','Al-Shuhada','w123803812',.61],
 ['السلطاني','Al-Sultani','w123803815',.52],
 ['مرج ابن عامر','Marj Ibn Amer','w123803816',.48],
 ['جابر بن حيان','Jabir ibn Hayyan','s1',.49],
 ['المعتصم','Al-Mu’tasim','w123803815',.51],
 ['محمد الفاتح','Muhammad al-Fatih','w123803818',.47],
 ['ابن الهيثم','Ibn al-Haytham','w123803820',.53],
 ['ابن سينا','Ibn Sina','w123803807',.55],
 ['صلاح الدين','Salah al-Din','w123803819',.51],
 ['المجاهدين','Al-Mujahidin','w785800621',.72]
]
export function streetSections(geo){
 const ways=new Map(geo.roads.map(w=>[w.id,w.points]))
 return names.map(([name,en,way,fraction],index)=>{
   let points=ways.get(way)
   if(index===2||index===5){
     const corner=points.findIndex(([x,z])=>x< -245&&z>180)
     points=index===2?points.slice(0,corner+1):points.slice(corner)
   }
   if(index===3)points=[...points,...ways.get('s2').slice(1)]
   if(index===6)points=points.slice(10)
   if(index===9)points=points.slice(1,6)
   if(index===10)points=[...points.slice(-2),...ways.get('s3').slice(1)]
   const meters=lengthOf(points)
   const at=onLine(points,meters*Number(fraction))
   return {id:'street-'+index,kind:'street',way,ar:'شارع '+name,en:en+' St',points,meters,...at}
 })
}
export function streetStopsFor(geo,net){
 return geo.village.streets.map(s=>{
   const stop=net.project(s.x,s.z)
   stop.a=s.a
   return {...s,stop}
 })
}
// A continuous, playable route showcasing the contrasting street profiles.
// The recording is a visual reference, not a turn-by-turn GPS track.
export function villageRide(streets,shops,net){
 const entry=onLine(streets[3].points,13)
 // Piano moved to the second entrance junction. Head west to the first
 // left-to-right connection instead of spawning with the route behind us.
 const start={...net.project(entry.x,entry.z),a:entry.a+Math.PI}
 const fromShop=trade=>shops.find(q=>q.trade===trade)
 // Pass the checkpoint before the eastbound turn onto Ibn al-Haytham.
 // Stopping at the atlas midpoint would send riders back up the same road.
 const fatih=streets[6],at=onLine(fatih.points,32)
 const checkpoint={...fatih,...at,stop:net.project(at.x,at.z)}
 const stops=[fromShop('piano'),checkpoint,streets[7],fromShop('pizza'),fromShop('produce'),fromShop('liwan')].filter(Boolean)
 return {start,stops}
}
export function findStreet(geo,point){
 const way=point.edge?.road?.id
 if(!way)return null
 const streets=geo.village?.streets
 if(!streets)return null
 if(way==='s2')return streets[3]
 if(way==='s3')return streets[10]
 if(way==='w123803815')return streets[point.z>=183.24?5:2]
 if(way==='w123803818'&&point.z<136.21)return null
 if(way==='w123803819'&&(point.x>130||point.z< -14))return null
 if(way==='w785800621'&&point.z< -350.38)return null
 return streets.find(s=>s.way===way)
}
