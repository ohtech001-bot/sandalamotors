// The map and the vehicle both use local east X, south Z, in metres.
// Only OSM vertices are junctions. A geometric crossing alone can be a bridge.
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const yaw=(dx,dz)=>Math.atan2(-dx,-dz)
export function pin(origin,x,z){
 return {lat:origin.lat-z/origin.mLat,lon:origin.lon+x/origin.mLon}
}
export function inside(points,x,z){
 let yes=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [a,b]=points[i],[c,d]=points[j]
   if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes
 }
 return yes
}
export function onMap(geo,x,z,margin=0){
 const [left,top,right,bottom]=geo.playable
 return x>=left+margin&&x<=right-margin&&z>=top+margin&&z<=bottom-margin&&
   !geo.exclusions?.some(poly=>inside(poly,x,z))
}
const key=(x,z)=>Math.floor(x/40)+4096*Math.floor(z/40)
export function createNetwork(geo){
 const nodes=[],ids=new Map(),squares=new Map(),segments=[]
 function vertex(x,z){
   const id=x+','+z
   if(!ids.has(id)){
     ids.set(id,nodes.length)
     nodes.push({x,z,links:[]})
   }
   return ids.get(id)
 }
 for(const road of geo.roads){
   if(road.surface==='path'||road.kind==='footway'||road.drive===false)continue
   let start
   for(const [x,z] of road.points){
     const end=vertex(x,z)
     if(start!=null&&start!==end){
       const a=nodes[start],b=nodes[end]
       const length=gap(a,b),r=road.width/2
       const s={a,b,start,end,length,r,road,dx:x-a.x,dz:z-a.z}
       segments.push(s)
       a.links.push([end,length,true])
       b.links.push([start,length,!road.oneway])
       for(let i=Math.floor((Math.min(x,a.x)-r-1)/40);i<=Math.floor((Math.max(x,a.x)+r+1)/40);i++){
         for(let j=Math.floor((Math.min(z,a.z)-r-1)/40);j<=Math.floor((Math.max(z,a.z)+r+1)/40);j++){
           const k=i+j*4096
           if(!squares.has(k))squares.set(k,[])
           squares.get(k).push(s)
         }
       }
     }
     start=end
   }
 }
 let component=0,largest=0,size=0
 for(const node of nodes){
   if(node.island!=null)continue
   const queue=[node]
   node.island=component
   for(const entry of queue)for(const [v] of entry.links){
     if(nodes[v].island==null){nodes[v].island=component;queue.push(nodes[v])}
   }
   if(queue.length>size){size=queue.length;largest=component}
   component++
 }
 function project(x,z,candidates=segments,island=null){
   let dist=Infinity,result
   for(const s of candidates){
     if(island!=null&&s.a.island!==island)continue
     const u=Math.min(1,Math.max(0,((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)/(s.length*s.length)))
     const px=s.a.x+s.dx*u,pz=s.a.z+s.dz*u
     const d=(px-x)**2+(pz-z)**2
     if(d>=dist)continue
     dist=d
     result={x:px,z:pz,edge:s,u,distance:0,a:0}
   }
   if(result){result.distance=Math.sqrt(dist);result.a=yaw(result.edge.dx,result.edge.dz)}
   return result
 }
 function contact(x,z){
   const group=squares.get(key(x,z))
   if(!group)return null
   const closest=project(x,z,group)
   if(closest.distance<=closest.edge.r+.25)return closest
   // Offset junctions where a narrow side street meets a wider road.
   for(const s of group){
     if(s.r<=closest.edge.r)continue
     const p=project(x,z,[s])
     if(p.distance<=s.r+.25)return p
   }
   return null
 }
 function route(x,z,end){
   const from=project(x,z),to=end.edge?end:project(end.x,end.z)
   if(!from||!to||from.edge.a.island!==to.edge.a.island)return null
   const line=[[x,z],[from.x,from.z]]
   let distance=0
   if(from.edge!==to.edge||from.edge.road.oneway&&from.u>to.u){
     // Dijkstra with split start/end edges. Use route metres, not screen distance.
     const best=new Float64Array(nodes.length).fill(Infinity)
     const back=new Int32Array(nodes.length).fill(-1)
     const queue=new Set([from.edge.end])
     if(!from.edge.road.oneway||from.u<1e-7)queue.add(from.edge.start)
     for(const n of queue)best[n]=gap(from,nodes[n])
     let goal,total=Infinity
     while(queue.size){
       let i,min=Infinity
       for(const k of queue)if(best[k]<min){min=best[k];i=k}
       if(i==null||min>=total)break
       queue.delete(i)
       if(i===to.edge.start||i===to.edge.end&&(!to.edge.road.oneway||to.u>1-1e-7)){
         const d=min+gap(nodes[i],to)
         if(d<total){goal=i;total=d}
       }
       for(const [j,len,allowed] of nodes[i].links)if(allowed&&min+len<best[j]){
         best[j]=min+len;back[j]=i;queue.add(j)
       }
     }
     if(goal==null)return null
     const path=[]
     for(let j=goal;j!==-1;j=back[j])path.push([nodes[j].x,nodes[j].z])
     line.push(...path.reverse())
   }
   line.push([to.x,to.z])
   for(let i=1;i<line.length;i++)distance+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])
   return {points:line,meters:distance,offroad:from.distance>from.edge.r+3}
 }
 return {nodes,segments,largest,component,project,contact,route}
}
export function onLine(points,distance){
 for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z,d=Math.hypot(dx,dz)
   if(distance<=d||i===points.length-1){
     const t=d?Math.min(1,distance/d):0
     return {x:x+t*dx,z:z+t*dz,a:yaw(dx,dz)}
   }
   distance-=d
 }
}
export function lengthOf(points){
 let len=0
 for(let i=1;i<points.length;i++)len+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
 return len
}
