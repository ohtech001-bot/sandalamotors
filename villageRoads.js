import {inside,gap,onLine,yaw} from './wayfinding.js'
import {connectVillage,streetSections,findStreet,villageProfile} from './sandalaStreets.js'

// Draw, ride and route over one road profile. Widths are estimates, not a
// survey. Keep the underlying clipped centreline and the original way ID.
export function integrateStreetData(geo,data){
 const arcs=[]
 for(const way of geo.roads){
   const extra=data.profiles[way.id]
   if(extra)Object.assign(way,extra)
   Object.assign(way,villageProfile(way))
   if(way.oneway)way.width=Math.min(way.width,way.roundabout?6.1:4.45)
   if(way.roundabout)arcs.push(way.points.slice())
 }
 const circles=[]
 while(arcs.length){
   const loop=arcs.pop()
   while(gap2(loop[0],loop.at(-1))>.01){
     const i=arcs.findIndex(a=>gap2(a[0],loop.at(-1))<.01)
     if(i<0)throw Error('Review incomplete roundabout')
     loop.push(...arcs.splice(i,1)[0].slice(1))
   }
   const xs=loop.map(a=>a[0]),zs=loop.map(a=>a[1])
   const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2
   let inner=Infinity
   for(const w of geo.roads)for(let i=1;i<w.points.length;i++){
     const [X,Z]=w.points[i-1],dx=w.points[i][0]-X,dz=w.points[i][1]-Z
     const u=Math.min(1,Math.max(0,((x-X)*dx+(z-Z)*dz)/(dx*dx+dz*dz||1)))
     inner=Math.min(inner,Math.hypot(X+dx*u-x,Z+dz*u-z)-w.width*.5)
   }
   if(inner>2)circles.push({x,z,r:inner-.4})
 }
 connectVillage(geo)
 geo.village={...data,circles,streets:streetSections(geo)}
 return geo
}
function gap2(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}

const areas=[
 ['المدخل الشمالي الغربي','Northwest entrance'],['المدخل الغربي','West entrance'],
 ['حقول الشمال','North fields'],['حقول الشمال الشرقي','Northeast fields'],
 ['درب البساتين الشرقي','East farm track'],['حقول الشرق','East fields'],
 ['حقول الجنوب الغربي','Southwest fields'],['حقول الجنوب الشرقي','Southeast fields'],
 ['حقول الجنوب','South fields']
]
export function villageEntries(geo,net,route){
 const list=[]
 for(const [i,point] of geo.village.entries.entries()){
   const stop=net.project(point.x,point.z,net.segments.filter(s=>s.road.id===point.way))
   if(!stop||!route.safe(stop.x,stop.z))continue
   stop.a=point.a
   const [ar,en]=areas[i]
   list.push({...point,stop,ar,en,id:'access-'+point.way,kind:'entry'})
 }
 return list
}

// The northwest approach runs from the Route 60 circle through the fields.
// Start after the exit on the right, facing the village, clear of crossings.
export function inbound(geo,net){
 const road=geo.roads.find(r=>r.id===geo.village.entries[0].way)
 const p=onLine(road.points,22)
 const q=net.project(p.x,p.z)
 return {...q,a:p.a,x:p.x+Math.cos(p.a)*1.54,z:p.z-Math.sin(p.a)*1.54}
}
export function locationName(geo,rider,t){
 const contact=rider.edge?.road
 if(contact?.roundabout)return t('دوّار','Roundabout')
 if(contact?.ref==='60')return t('طريق 60','Route 60')
 const street=findStreet(geo,rider)
 if(street)return t(street.ar,street.en)
 if(inside(geo.village.ring,rider.x,rider.z))return t('صندلة','Sandala')
 return t('سهل صندلة','Sandala plain')
}

// Look through minor bends and short junction segments before announcing
// a turn. Positive yaw in the three.js world is a left turn.
export function guidance(path,p,district=null){
 if(!path||path.meters<10)return null
 const pts=path.points
 let dist=0,prev=p.a
 for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],dx=pts[i][0]-x,dz=pts[i][1]-z,d=Math.hypot(dx,dz)
   if(d<.02)continue
   if(dist===0&&d<5){dist+=d;continue}
   const heading=yaw(dx,dz)
   const angle=Math.atan2(Math.sin(heading-prev),Math.cos(heading-prev))
   if(Math.abs(angle)>.66&&dist<145&&(d>2||Math.abs(angle)>1.4)){
     const turn={direction:Math.abs(angle)>2.46?'back':angle>0?'left':'right',metres:Math.round(dist)}
     if(!district||turn.direction==='back')return turn
     // Sample along the outgoing edge, away from the shared junction.
     const u=Math.min(.5,5/d)
     const exit=district.net.contact(x+u*dx,z+u*dz,heading)
     const street=exit&&findStreet(district.geo,exit)
     return street?{...turn,street}:turn
   }
   dist+=d;prev=heading
   if(dist>=145)break
 }
 return {direction:'ahead',metres:Math.min(145,Math.round(path.meters))}
}
export function islandBlocked(circles,x,z){
 return circles.some(c=>Math.abs(c.x-x)<c.r+.24&&gap(c,{x,z})<c.r+.24)
}
