// node tools/match_film.mjs : ties what the owner's drive shows (IMG_6218) to
// the surveyed footprints and writes assets/geodata/filmFacades.json.
// Each note is [film second, side (-1 left, 1 right), metres ahead, finish,
// floors, 1 for a red tiled roof]. Position along the street is approximate;
// the footprints themselves are never moved.
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {integrateStreetData} from '../villageRoads.js'
import {createNetwork,onLine} from '../wayfinding.js'
import {recordedRide} from '../recordedRide.js'
import {neighborhood} from '../habitatIndex.js'
const notes=[
 [2,1,30,'honey',2],[10,-1,25,'cream',3],[18,1,35,'sand',2],[26,-1,22,'sand',3],[34,-1,24,'sand',2],[34,-1,42,'pale',3],
 [42,1,35,'honey',3],[50,-1,35,'sand',2],[50,1,12,'honey',2],[58,-1,14,'honey',3],[82,-1,14,'cream',3],[90,1,22,'grey',2],
 [98,1,14,'sand',2],[106,1,35,'grey',2],[114,1,12,'honey',3],[130,-1,25,'sand',2],[130,1,12,'grey',3],[138,-1,25,'honey',2],
 [138,1,25,'grey',2],[146,-1,25,'honey',2],[146,1,10,'cream',3],[154,-1,35,'cream',2],[154,1,30,'honey',3],[162,-1,22,'honey',4],
 [162,1,20,'cream',2],[170,-1,12,'cream',3],[170,-1,30,'honey',2],[170,1,30,'cream',2,1],[178,1,45,'cream',1,1],[186,-1,20,'cream',3],
 [194,-1,25,'cream',2],[194,1,10,'honey',3],[202,-1,20,'honey',2],[202,1,25,'cream',2],[210,-1,20,'white',2],[210,1,12,'cream',3],
 [218,-1,18,'white',1],[218,1,18,'white',2],[222,1,30,'pale',3],[222,1,10,'cream',3],[230,-1,20,'white',1,1],[230,-1,40,'white',2],
 [238,-1,20,'cream',3],[238,1,20,'cream',2],[246,-1,12,'white',3],[254,1,40,'honey',2],[262,1,15,'honey',2],[278,-1,40,'grey',2],
 [286,-1,15,'cream',2],[286,1,35,'cream',3],[294,-1,25,'grey',3],[294,1,12,'sand',4],[302,1,45,'honey',2],[310,1,22,'honey',3],
 [318,-1,12,'grey',3],[318,1,35,'cream',2,1],[326,-1,22,'cream',3],[326,1,12,'honey',2,1],[334,-1,12,'white',1],[342,-1,10,'honey',2],
 [342,-1,30,'honey',2],[342,1,10,'white',2],[350,-1,14,'cream',2,1],[358,-1,12,'sand',2],[358,1,25,'cream',2],[366,-1,25,'yellow',1],
 [366,1,14,'cream',3],[374,1,14,'grey',2],[390,-1,10,'sand',2],[398,-1,12,'pale',3],[398,1,30,'cream',2],[406,1,35,'grey',3],
 [422,1,20,'grey',2],[430,1,25,'sand',1],[438,-1,18,'honey',3],[438,1,30,'grey',2],[442,-1,8,'honey',3],[450,-1,25,'white',1],
 [450,1,30,'cream',2],[458,-1,18,'pale',2],[466,-1,18,'honey',2],[466,1,14,'honey',3],[474,1,12,'honey',1],[482,-1,30,'white',2],
 [490,-1,12,'honey',3],[506,-1,20,'white',3],[514,-1,12,'grey',2],[514,1,25,'grey',2],[522,1,8,'white',4],[522,1,25,'honey',2],
 [522,-1,25,'white',2],[530,1,30,'honey',2],[538,-1,20,'cream',2],[538,1,25,'white',2],[546,1,35,'peach',2],[554,-1,15,'white',1],
 [554,1,25,'sand',2],[562,-1,30,'yellow',2],[562,1,20,'cream',2],[570,-1,15,'white',3],[570,1,14,'white',1],[578,-1,15,'cream',2],
 [578,1,25,'grey',3],[586,-1,20,'cream',1],[586,1,14,'grey',3],[594,1,25,'pale',2],[602,-1,10,'white',2],[602,1,14,'cream',3],
 [602,1,50,'cream',2,1],[610,-1,25,'peach',3],[618,1,18,'sand',1],[634,-1,10,'sand',2],[634,1,18,'honey',2],[642,-1,14,'honey',2],
 [642,1,14,'peach',2],[650,-1,20,'grey',2],[650,1,20,'cream',3],[662,1,18,'honey',2,1],[670,-1,14,'cream',3],[670,1,10,'white',2],
 [678,-1,25,'honey',2],[686,-1,22,'honey',2],[694,-1,14,'white',1],[694,1,14,'peach',3],[702,1,14,'honey',3],[710,-1,22,'cream',2],
 [718,-1,18,'cream',2],[726,1,8,'honey',3],[734,1,40,'white',2],[766,1,14,'cream',3],[782,-1,16,'sand',4],[790,-1,20,'honey',1],
 [798,-1,25,'sand',2],[806,-1,10,'sand',4],[814,-1,18,'white',1],[822,-1,25,'cream',2],[830,-1,16,'honey',3],[830,1,10,'cream',3],
 [838,-1,16,'yellow',2],[838,1,25,'grey',2],[846,1,35,'honey',3],[846,-1,12,'honey',1],[854,-1,14,'grey',1],[862,-1,14,'honey',1],
 [882,1,10,'honey',2],[890,-1,15,'cream',3],[890,1,14,'white',2],[914,1,20,'yellow',3],[930,-1,16,'cream',2],[938,-1,10,'yellow',2],
 [946,-1,10,'sand',1],[946,1,10,'white',2],[954,-1,8,'peach',2],[978,1,18,'white',1],[994,1,25,'honey',2],[1002,-1,20,'white',2],
 [1010,-1,18,'honey',2,1],[1018,1,20,'white',3],[1026,-1,30,'honey',2],[1042,-1,12,'white',2,1],[1050,1,25,'cream',3],[1058,1,20,'cream',2],
 [1058,1,8,'grey',2],[1066,-1,30,'cream',3],[1074,1,15,'sand',2]
]
export function matchFilm(source,meta){
 const geo=integrateStreetData(structuredClone(source),meta),net=createNetwork(geo),ride=recordedRide(net)
 const index=neighborhood(geo),houses=geo.buildings.filter(b=>b.kind==='yes'&&!b.custom&&!b.landmark)
 const result={},claims=new Map(),missed=[]
 const place=(second,ahead)=>{
   let i=ride.stops.findLastIndex(s=>s.second<=second)
   i=Math.min(i,ride.sections.length-1)
   const a=ride.stops[i],b=ride.stops[i+1]
   let d=ride.sections[i].meters*(second-a.second)/(b.second-a.second)+ahead
   while(d>ride.sections[i].meters&&i<ride.sections.length-1)d-=ride.sections[i++].meters
   return onLine(ride.sections[i].points,Math.min(d,ride.sections[i].meters))
 }
 for(const [second,side,ahead,finish,floors,tile=0] of notes){
   const p=place(second,ahead),fx=-Math.sin(p.a),fz=-Math.cos(p.a),rx=-fz*side,rz=fx*side
   let best
   for(const b of houses){
     if(Math.hypot(b.points[0][0]-p.x,b.points[0][1]-p.z)>70)continue
     // Distance from the lane to the closest wall on the observed side.
     let cost=Infinity
     for(let i=0;i<b.points.length;i++){
       const [ax,az]=b.points[i],[bx,bz]=b.points[(i+1)%b.points.length]
       for(const t of [0,.25,.5,.75]){
         const dx=ax+(bx-ax)*t-p.x,dz=az+(bz-az)*t-p.z
         const out=dx*rx+dz*rz,along=dx*fx+dz*fz
         if(out>1.5&&out<30)cost=Math.min(cost,out*.8+Math.abs(along)*.75)
       }
     }
     if(cost<24&&index.clearance&&(!best||cost<best.cost))best={b,cost}
   }
   if(!best){missed.push(second+(side<0?'L':'R'));continue}
   const old=claims.get(best.b.id)
   if(old&&old<=best.cost)continue
   claims.set(best.b.id,best.cost)
   result[best.b.id]=tile?[finish,floors,1]:[finish,floors]
 }
 return {result:Object.fromEntries(Object.entries(result).sort(([a],[b])=>a<b?-1:1)),missed,notes:notes.length}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=name=>JSON.parse(readFileSync(new URL('../assets/geodata/'+name,import.meta.url),'utf8'))
 const {result,missed,notes:count}=matchFilm(read('world.json'),read('routes.json'))
 writeFileSync(new URL('../assets/geodata/filmFacades.json',import.meta.url),JSON.stringify(result)+'\n')
 console.log(count+' notes → '+Object.keys(result).length+' houses. Unmatched: '+missed.join(' '))
}
