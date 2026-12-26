// Metric centre lines. An edge can be entered or exited at any point,
// including between junctions. Cache a shortest-path tree per destination.
export function navigation(streets,trail) {
 const nodes=[],sections=[]
 function junction(x,z){
   let point=nodes.find(n=>Math.abs(n.x-x)<.85&&Math.abs(n.z-z)<.85)
   if(!point){point={x,z,edges:[]};nodes.push(point)}
   return point
 }
 function path(points){
   let a
   for(const [x,z] of points){
     const b=junction(x,z)
     if(a&&a!==b){
       const length=Math.hypot(b.x-a.x,b.z-a.z)
       sections.push({a,b,length,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length})
       a.edges.push({node:b,length});b.edges.push({node:a,length})
     }
     a=b
   }
 }
 for(const road of streets)path(road.points)
 path(Array.from({length:105},(_,i)=>[trail(-550-i*5),-550-i*5]))
 function snap(x,z){
   let best=Infinity,hit
   for(const section of sections){
     const {a,length,dx,dz}=section
     const t=Math.min(length,Math.max(0,(x-a.x)*dx+(z-a.z)*dz))
     const X=a.x+t*dx,Z=a.z+t*dz,d=(x-X)**2+(z-Z)**2
     if(d<best){best=d;hit={section,t,point:[X,Z]}}
   }
   return hit
 }
 let destination,finish
 function plan(goal){
   destination=goal
   finish=snap(goal.x,goal.z)
   for(const n of nodes){n.cost=Infinity;n.next=null}
   const {a,b,length}=finish.section
   a.cost=finish.t;b.cost=length-finish.t
   const queue=[a,b]
   while(queue.length){
     queue.sort((a,b)=>b.cost-a.cost)
     const v=queue.pop()
     for(const {node,length} of v.edges){
       if(node.cost<=v.cost+length)continue
       node.cost=v.cost+length
       node.next=v
       queue.push(node)
     }
   }
 }
 return (x,z,goal)=>{
   if(destination!==goal)plan(goal)
   const start=snap(x,z)
   const points=[[x,z],start.point]
   if(start.section!==finish.section){
     const {a,b,length}=start.section
     let n=a.cost+start.t<b.cost+length-start.t?a:b
     if(!Number.isFinite(n.cost))return null
     while(n){points.push([n.x,n.z]);n=n.next}
   }
   points.push(finish.point,[goal.x,goal.z])
   let meters=0
   for(let i=1;i<points.length;i++)meters+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
   return {points,meters}
 }
}
