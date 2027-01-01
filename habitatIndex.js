// Small collision index independent of the visible cell set. Geometry can be
// discarded mid-ride without disabling a wall, blocking an open road, or
// changing the surface available on the next frame.
export function generator(n){
 let s=2166136261
 for(const c of String(n))s=Math.imul(s^c.charCodeAt(0),16777619)
 return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
}
export function contains(points,x,z){
 let inside=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
   const start=points[j],end=points[i]
   if((start[1]>z)===(end[1]>z))continue
   if(x<start[0]+(z-start[1])*(end[0]-start[0])/(end[1]-start[1]))inside=!inside
 }
 return inside
}
export function bounds(points){
 let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
 for(const [x,z] of points){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}
 return [a,b,c,d]
}
function sideDistance(x,z,a,b,c,d){
 const dx=c-a,dz=d-b
 const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
 return (x-a-t*dx)**2+(z-b-t*dz)**2
}
export function overlaps({points,box},x,z,r){
 if(x+r<box[0]||z+r<box[1]||x-r>box[2]||z-r>box[3])return false
 if(contains(points,x,z))return true
 for(let i=0,j=points.length-1;i<points.length;j=i++){
   const a=points[i],b=points[j]
   if(sideDistance(x,z,a[0],a[1],b[0],b[1])<r*r)return true
 }
 return false
}
const key=(x,z)=>x*65536+z
function spatial(span){
 const cells=new Map(),coord=x=>Math.floor(x/span)
 return {
   add(box,entry,margin){
     const [a,b,c,d]=box
     for(let i=coord(a-margin);i<=coord(c+margin);i++)for(let j=coord(b-margin);j<=coord(d+margin);j++){
       const id=key(i,j)
       if(!cells.has(id))cells.set(id,[])
       cells.get(id).push(entry)
     }
   },
   near:(x,z)=>cells.get(key(coord(x),coord(z)))||[]
 }
}
function center(points){
 const sum=points.reduce(([a,b],[x,z])=>[a+x,b+z],[0,0])
 return sum.map(n=>n/points.length)
}

export function neighborhood(data){
 const roads=spatial(48),houses=spatial(32),plots=spatial(128)
 const buildings=[],sacred=[],landmarks=[],extras=[]
 const legal=([x,z])=>data.playable[0]<=x&&x<=data.playable[2]&&data.playable[1]<=z&&z<=data.playable[3]&&
   !data.exclusions.some(r=>contains(r,x,z))
 for(const road of data.roads)for(let i=1;i<road.points.length;i++){
   const [a,b]=road.points[i-1],[c,d]=road.points[i],half=road.width/2
   roads.add(bounds([road.points[i-1],road.points[i]]),{a,b,c,d,half},half+28)
 }
 function clearance(x,z,limit=27){
   let best=limit
   for(const {a,b,c,d,half} of roads.near(x,z)){
     const sq=sideDistance(x,z,a,b,c,d)
     if(sq<(best+half)**2)best=Math.sqrt(sq)-half
   }
   return best
 }
 for(const p of data.landuse){
   const box=bounds(p.points)
   plots.add(box,p,0)
 }
 function parcel(x,z){
   let match
   for(const p of plots.near(x,z)){
     if(!contains(p.points,x,z)||p.holes?.some(r=>contains(r,x,z)))continue
     if(!match||match.kind==='farmland'||match.kind==='residential')match=p
   }
   return match
 }
 function add(b){
   const points=b.points.filter(([x,z],i,p)=>!i||Math.hypot(x-p[i-1][0],z-p[i-1][1])>.01)
   if(points.length<3)return
   const box=bounds(points),[x,z]=center(points)
   if(!legal([x,z]))return
   const h={...b,points,x,z,box,fieldRoof:null}
   // ML footprints don't describe use or storeys. In open farm parcels,
   // broad rectangular roofs read as tunnels or sheds. This is a rendering
   // estimate only. Preserve the source tags, footprint and collisions.
   if(data.village&&b.id.startsWith('m')&&b.kind==='yes'&&!b.levels&&
      !contains(data.village.ring,x,z)&&parcel(x,z)?.kind==='farmland'){
     let area=0,perimeter=0
     for(let i=0;i<points.length;i++){
       const [a,c]=points[i],[u,v]=points[(i+1)%points.length]
       area+=a*v-u*c;perimeter+=Math.hypot(u-a,v-c)
     }
     area=Math.abs(area)*.5
     if(area>340&&16*area>perimeter**2*.61)h.fieldRoof='greenhouse'
     // At the Route 60 end of Al-Quds the small roof sits in an open
     // agricultural yard in the map views. Its use and height are inferred.
     else if(b.id==='m825f8e771dda'||area<115||area>280||clearance(x,z)>48)h.fieldRoof='shed'
   }
   buildings.push(h)
   houses.add(box,h,12)
   return h
 }
 for(const b of data.buildings)add(b)
 for(const l of data.landmarks){
   const {x,z}=l
   if(!legal([x,z]))continue
   let house=houses.near(x,z).find(b=>overlaps(b,x,z,.25))
   if(!house&&l.kind==='mosque'&&l.points?.length>=3)house=add({...l,height:l.height||9.9})
   if(!house&&(l.kind==='mosque'||l.kind==='school'))house=houses.near(x,z).find(b=>overlaps(b,x,z,3))
   if(!house&&l.kind==='mosque'){
     // Only build around an actual public point where an outline is absent.
     // Its schematic extent is capped by the nearest road edge.
     const r=Math.min(9.85,clearance(x,z)/Math.SQRT2-.4)
     if(r>2)house=add({id:l.id,kind:l.kind,height:9.9,points:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]]})
   }
   if(l.kind==='mosque'){
     sacred.push(house||{points:[[x,z]],box:[x,z,x,z]})
   }
   if(house&&['mosque','school','community_centre','public_building','kindergarten'].includes(l.kind))house.landmark=l
   if(house&&l.model)house.custom=l
   if(!house&&l.collision&&l.model){
     const r=l.radius||2
     const points=l.points?.length>=3?l.points:[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]]
     extras.push({points,box:bounds(points)})
   }
   landmarks.push({...l,house})
 }
 // The walled cemetery: nothing is built, planted or staged inside it.
 const rest=data.village?.cemetery
 if(rest){
   const ground={points:rest.points,box:bounds(rest.points)}
   sacred.push(ground);extras.push(ground)
 }
 const occupied=(x,z,r=1,except)=>houses.near(x,z).some(b=>b!==except&&overlaps(b,x,z,r))
 const blocked=(x,z,r=.8)=>houses.near(x,z).some(b=>b.collision!==false&&b.custom?.collision!==false&&overlaps(b,x,z,r))||extras.some(b=>overlaps(b,x,z,r))
 const sanctuary=(x,z,r=1)=>sacred.some(b=>overlaps(b,x,z,r))
 const clear=(x,z,r)=>legal([x,z])&&clearance(x,z,r+.5)>r&&!occupied(x,z,r)&&!sanctuary(x,z,r+1)
 return {buildings,landmarks,occupied,clearance,roads,parcel,blocked,sanctuary,clear,legal}
}
