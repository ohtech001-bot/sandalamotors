import records from './assets/geodata/shopfronts.json' with {type:'json'}
import {gap} from './wayfinding.js'
import {correctedShop} from './shopCorrections.js'

// A ten-character Open Location Code denotes a small rectangle, not a door.
// Work in village metres and preserve its centre independently of the 3D set.
export function businessArea(area,origin){
 const alphabet='23456789CFGHJMPQRVWX',digits=area.replace('+','')
 if(digits.length!==10||[...digits].some(c=>!alphabet.includes(c)))throw Error('Invalid location code')
 let lat=-90,lon=-180,step=20
 for(let i=0;i<10;i+=2){
   lat+=alphabet.indexOf(digits[i])*step
   lon+=alphabet.indexOf(digits[i+1])*step
   if(i<8)step/=20
 }
 return {x:(lon+step/2-origin.lon)*origin.mLon,z:(origin.lat-lat-step/2)*origin.mLat}
}

export function shopPlans(geo,habitat,net){
 const sites=[]
 for(const record of records){
   const s=correctedShop(record,geo)
   // User-confirmed names without a verified address get a game-only
   // facade. Don't attach made-up coordinates or a Maps listing to them.
   const origin=geo.origin
   const sourcePin=s.lat!=null&&s.lon!=null?
     {x:(s.lon-origin.lon)*origin.mLon,z:(origin.lat-s.lat)*origin.mLat}:s.area?businessArea(s.area,origin):null
   const anchor=s.anchor??sourcePin
   let x=anchor?.x,z=anchor?.z,nx,nz
   if(s.standalone){
     const road=net.project(x,z)
     nx=(road.x-x)/road.distance;nz=(road.z-z)/road.distance
   }else{
     const b=geo.buildings.find(b=>b.id===s.building)
     if(!b||b.kind!=='yes'||!b.points[s.side])continue
     const [a,c]=b.points[s.side],[u,v]=b.points[(s.side+1)%b.points.length]
     const len=Math.hypot(u-a,v-c)
     if(len<s.width+.15)continue
     x=(a+u)/2;z=(c+v)/2
     const facing=net.project(x,z)
     const sign=Math.sign((v-c)*(facing.x-x)-(u-a)*(facing.z-z))
     nx=sign*(v-c)/len;nz=sign*(a-u)/len
   }
   const pin=s.corrected?{x,z}:sourcePin??{x,z}
   const stop=net.project(x,z,net.segments,net.largest)
   if(!stop||gap({x,z},pin)>10||habitat.sanctuary(x,z,5))continue
   const clearance=stop.distance-stop.edge.r
   const setback=s.trade==='wash'?.11:s.corrected==='opposite'?.76:Math.min(2.44,clearance-.62)
   if(setback<0)continue
   // The nearest services are not always on the through street. Face
   // the driver along the carriageway, with the storefront on the right.
   if(!stop.edge.road.oneway&&Math.cos(stop.a)*nx-Math.sin(stop.a)*nz>0)stop.a+=Math.PI
   sites.push({...s,pin,sourcePin,stop,x,z,nx,nz,clearance,setback,sill:0,kind:'shop'})
 }
 return sites
}

// Keep the source point in the atlas, the display on its facade and the
// destination on the routable road. The nursery has a pre-existing model.
export function businessStops(sites,local){
 const shops=sites.map(s=>({...s,decor:s,...s.pin}))
 const nursery=local.find(s=>s.kind==='nursery')
 if(nursery)shops.push({...nursery,kind:'shop',trade:'nursery',
   area:'8G4QG8G9+5X',source:'https://www.google.com/maps?cid=12805995297172921238'})
 return shops
}

export const marketOrder=['nursery','piano','market','wash','bakery','deli','liwan','produce','pizza']

export function shopObstacle(sites,x,z,r=.35){
 for(const s of sites){
   if(s.trade==='wash')continue // Flush with an existing, solid building.
   const a=x-s.x,b=z-s.z
   if(Math.abs(a)>12+r||Math.abs(b)>12+r)continue
   const across=a*s.nz-b*s.nx,u=Math.abs(across),d=a*s.nx+b*s.nz
   if(s.trade==='piano'&&across>5.57-r&&across<7.29+r&&d>1.18-r&&d<3.09+r)return true
   // Keep the bike out of freestanding stalls, low shop counters and crates.
   if(u>s.width/2+r+(s.standalone?.18:0)||d<-(s.standalone?s.depth??4.1:.05)-r)continue
   const depth=s.trade==='piano'?(across>3.28-r?3.11:.39):
     u>s.width*.24?Math.min(1.4,s.setback):.3
   if(d<depth+r)return true
 }
 return false
}
