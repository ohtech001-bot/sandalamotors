import {gap,onMap,yaw} from './wayfinding.js'
import {contains,bounds,neighborhood} from './habitatIndex.js'
import {facilityArchitecture} from './facilityArchitecture.js'

// Fictional lots in local metres. These are surveyed gaps in the GAME'S
// collision/land-use model, not new tags for any building in the village.
// The anchor is on the road, not the door. Sign chooses the approach heading.
/** @type {[string,string,string,string[],string,number,number,number,number,number][]} */
const lots=[
 ['hospital','الطوارئ والمستشفى','Emergency hospital',['hospital'],'w123803812',-264.11,109.60,1,14.8,8.2],
 ['police','مركز الشرطة','Police station',['police'],'w123803819',181.11,-24.57,1,8.6,7],
 ['dealer','معرض المركبات والتجهيزات','Vehicles & riding gear',['dealer','market','shop'],'w678236166',-235.80,-240.11,1,14.4,8.2],
 ['garage','المرآب والصيانة','Garage & repairs',['garage','repair'],'w1078517356',452.26,-112.20,-1,14,8.2],
 ['parcel','مركز التوصيل','Delivery depot',['delivery'],'w123803809',72.51,155.16,1,8.6,6.8],
 ['circuit','مركز السباق والتدريب','Race & training centre',['events','training'],'w1078517356',503.74,-100.70,-1,14.6,8],
 ['service','محطة الوقود والشحن والغسيل','Fuel, charging & wash',['wash','fuel','charge'],'w293549511',564.31,-295.00,1,14.4,8.2]
]

export function lotPoint(site,u,v){
 return {x:site.x+site.nz*u+site.nx*v,z:site.z-site.nx*u+site.nz*v}
}

// In addition to collisions with the generated scenery, explicitly check
// land use. Test every overlapping polygon (residential can mask farmland).
function suitable(site,geo,habitat,height,blocked){
 const {width,depth,stop}=site,half=width/2
 if(geo.landmarks.some(l=>gap(site,l)<50))return false
 const protectedLand=geo.landuse.filter(plot=>{
   if(['industrial','residential','scrub'].includes(plot.kind))return false
   const [a,b,c,d]=bounds(plot.points)
   return site.x+15>a&&site.z+15>b&&site.x-15<c&&site.z-15<d
 })
 let low=Infinity,high=-Infinity
 const count=Math.ceil(width),rows=Math.ceil(depth+3)
 for(let i=0;i<=count;i++)for(let j=0;j<=rows;j++){
   const {x,z}=lotPoint(site,i*width/count-half,j*(depth+3)/rows-depth)
   if(!onMap(geo,x,z,18)||habitat.clearance(x,z,2)<.85||
      habitat.blocked(x,z,.72)||habitat.sanctuary(x,z,6)||j*(depth+3)/rows-depth<.3&&blocked(x,z,.72)||
      protectedLand.some(p=>contains(p.points,x,z)&&!p.holes?.some(h=>contains(h,x,z))))return false
   const y=height(x,z)
   low=Math.min(low,y);high=Math.max(high,y)
 }
 if(!Number.isFinite(high-low)||high-low>1.6)return false
 // Keep the pedestrian approach usable even if a future street layout
 // puts a sign or parked car between the driveway and the kerb.
 for(let v=1;v<gap(site,stop);v+=.45){
   const {x,z}=lotPoint(site,0,v)
   if(blocked(x,z,.65)||habitat.blocked(x,z,.65))return false
 }
 return true
}

export function facilityPlans(geo,net,height,habitat=neighborhood(geo),blocked=()=>false){
 const plans=[]
 for(const [id,ar,en,services,road,x,z,sign,width,depth] of lots){
   const stop=net.project(x,z,net.segments.filter(s=>s.road.id===road),net.largest)
   if(!stop||stop.distance>.2||stop.edge.road.oneway||stop.edge.road.surface!=='asphalt')continue
   const {edge}=stop,offset=edge.r+4.2
   stop.a=yaw(sign*edge.dx,sign*edge.dz)
   const nx=sign*edge.dz/edge.length,nz=-sign*edge.dx/edge.length
   const site={id,ar,en,services:[...services],kind:'facility',fictional:true,confidence:'FICTIONAL_GAMEPLAY_FACILITY',
     stop,nx,nz,width,depth,x:stop.x-nx*offset,z:stop.z-nz*offset,
     view:{x:stop.x,z:stop.z,a:yaw(-nx,-nz)}}
   const door=lotPoint(site,0,1.05)
   if(!suitable(site,geo,habitat,height,blocked))continue
   plans.push({...site,door,y:height(door.x,door.z)})
 }
 return plans
}

export function createFacilities(scene,geo,net,habitat,height,blocked){
 const places=facilityPlans(geo,net,height,habitat,blocked)
 // Static oriented collision, independent of camera position and render LOD.
 // Reserve planting across the entire entrance apron, not just the walls.
 function intersects(x,z,r,planting){
   for(const site of places){
     const dx=x-site.x,dz=z-site.z
     if(Math.abs(dx)>14+r||Math.abs(dz)>14+r)continue
     const u=Math.abs(dx*site.nz-dz*site.nx),v=dx*site.nx+dz*site.nz
     const a=Math.max(0,u-site.width/2),b=Math.max(0,-site.depth-v,v-(planting?4.35:.21))
     if(a*a+b*b<=r*r)return true
   }
   return false
 }
 const clear=(x,z,r=0)=>!intersects(x,z,r+.4,true)
 habitat.reservePlanting?.(clear)
 const buildings=facilityArchitecture(scene,height)
 return {places,blocked:(x,z,r=.42)=>intersects(x,z,r,false),clear,
   update:(p,options)=>buildings.update(places,p,options),
   dispose:buildings.dispose}
}

