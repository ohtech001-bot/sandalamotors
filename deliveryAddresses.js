import {contains} from './habitatIndex.js'
import {findStreet} from './sandalaStreets.js'

// Fictional residents, never a claim about who lives in a particular house.
const residents=[
 ['سامر','Samer'],['أحمد','Ahmad'],['خالد','Khaled'],['أمير','Amir'],
 ['باسل','Basel'],['عمر','Omar'],['وسيم','Waseem'],['يوسف','Yousef'],
 ['سليم','Salim'],['إياد','Iyad'],['فارس','Fares'],['حسن','Hasan'],
 ['أنس','Anas'],['سمير','Samir'],['زياد','Ziad'],['سامي','Sami'],
 ['ماهر','Maher'],['علي','Ali'],['يحيى','Yahya'],['أدهم','Adham'],
 ['آدم','Adam'],['سعيد','Saeed'],['مروان','Marwan'],['بلال','Bilal'],
 ['عادل','Adel'],['موسى','Musa'],['خليل','Khalil'],['هيثم','Haitham'],
 ['كريم','Karim'],['نبيل','Nabil'],['عمار','Ammar'],['رائد','Raed']
]

// Select actual occupied footprints before offering any jobs. The stop is on
// the near edge of the carriageway; the person waits on the same-side curb.
export function deliveryAddresses(geo,net,habitat,blocked){
 const ring=geo.village.ring
 const lots=geo.landuse.filter(l=>l.kind==='residential'||l.kind==='farmland')
 const residential=(x,z)=>{
   let house=false
   for(const lot of lots){
     if(!contains(lot.points,x,z)||lot.holes?.some(h=>contains(h,x,z)))continue
     if(lot.kind==='farmland')return false
     house=true
   }
   return house
 }
 const streets=net.segments.filter(({a,road,length})=>a.island===net.largest&&length>=10&&
   road.surface==='asphalt'&&road.kind==='residential'&&!road.oneway&&!road.roundabout&&road.access!=='private')
 const addresses=[]
 const buildings=geo.buildings
 const occupied=habitat.buildingBlocked||habitat.blocked
 const sensitive=geo.landmarks.filter(l=>['mosque','school','kindergarten'].includes(l.kind))
 const usable=(x,z,r)=>!habitat.blocked(x,z,r)&&!blocked?.(x,z,r)
 for(const building of buildings){
   if(!['yes','house','residential','apartments'].includes(building.kind)||building.collision===false)continue
   const points=building.points
   const x=points.reduce((total,v)=>total+v[0],0)/points.length
   const z=points.reduce((total,v)=>total+v[1],0)/points.length
   if(!contains(ring,x,z)||!contains(points,x,z)||!occupied(x,z,.1)||!residential(x,z))continue
   const road=net.project(x,z,streets)
   if(!road||!contains(ring,road.x,road.z))continue
   const {r,length}=road.edge
   if(Math.min(road.u,1-road.u)*length<4||road.distance<r+2||road.distance>r+23)continue
   if(sensitive.some(l=>Math.hypot(road.x-l.x,road.z-l.z)<27))continue
   const dx=(x-road.x)/road.distance,dz=(z-road.z)/road.distance
   const at=d=>({x:road.x+d*dx,z:road.z+d*dz})
   const receiver=at(r+.62)
   if(!contains(ring,receiver.x,receiver.z)||habitat.clearance(receiver.x,receiver.z)<.48)continue
   // The curb must face a facade within 9 m, not a field beside a distant pin.
   let facade=false
   for(let d=r+1;d<=r+9.62;d+=.4){
     const q=at(d)
     if(contains(points,q.x,q.z)){facade=true;break}
   }
   if(!facade||!usable(receiver.x,receiver.z,.56)||!residential(receiver.x,receiver.z))continue
   const stop={...road,...at(r-1.12)}
   if(!usable(stop.x,stop.z,1.02)||!usable(road.x,road.z,1.05)||!net.contact(stop.x,stop.z)||!residential(stop.x,stop.z))continue
   if(addresses.some(a=>Math.hypot(a.stop.x-stop.x,a.stop.z-stop.z)<35))continue
   const street=findStreet(geo,road)
   const index=addresses.length%residents.length
   const [ar,en]=residents[index]
   addresses.push({id:'home-'+building.id,kind:'home',building:building.id,x,z,stop,receiver,index,
     ar:ar+' · '+(street?.ar||'منزل في صندلة'),en:en+' · '+(street?.en||'Sandala home')})
   // Bound the number of shortest-path queries when opening the phone.
   if(addresses.length>=residents.length)break
 }
 return addresses
}
