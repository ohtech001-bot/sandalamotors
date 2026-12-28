import * as T from 'three'

// The video shows a fresh, dark repair with two opposing white triangles
// and an advance warning plate. Positions are chosen for the game on long
// residential straights between junctions, never claimed as a survey.
const half=1.8,peak=.08
function site(way,x,z,u,v,r){
 const len=Math.hypot(u,v)
 return {way:'w'+way,x,z,dx:u/len,dz:v/len,r}
}
export const speedHumps=[
 site(123803816,-154.46,-7.79,95.28,31,2.55),
 site(123803806,161.175,42.295,71.21,19.07,2.575),
 site(123803815,-136.54,204.370879,71.92,13.918242,3.1),
 site(123803809,79.19,157.565,118.74,42.71,3.075)
]
// Zero slope at both ends avoids a discontinuous impulse in the wheel rays.
function rise(t,u,r){
 const edge=Math.min(1,(r-.08-Math.abs(u))/.36)
 if(edge<=0||Math.abs(t)>=half)return 0
 return peak*.5*(1+Math.cos(Math.PI*t/half))*edge*edge*(3-2*edge)
}
export function humpLift(x,z){
 for(const p of speedHumps){
   const a=x-p.x,b=z-p.z
   if(Math.abs(a)>4||Math.abs(b)>4)continue
   return rise(a*p.dx+b*p.dz,b*p.dx-a*p.dz,p.r)
 }
 return 0
}

export function createHumps(scene,geo,height){
 const material=new T.MeshStandardMaterial({roughness:.88,vertexColors:true,side:T.DoubleSide})
 const meshes=[],posts=[]
 for(const p of speedHumps){
   const {x,z,dx,dz,r}=p
   const positions=[],colors=[]
   function tri(a,b,c,color){
     const tint=new T.Color(color)
     positions.push(...a,...b,...c)
     for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b)
   }
   function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
   function pt(t,u,offset=.017){
     const X=x+t*dx-u*dz,Z=z+t*dz+u*dx
     return [X,height(X,Z)+rise(t,u,r)+offset,Z]
   }
   const edge=r-.08
   const lanes=[-edge,-edge+.18,-edge+.36,-r*.5,0,r*.5,edge-.36,edge-.18,edge]
   // Drape the bands and their paint over the same cross-sections. The
   // triangles narrow towards the crown, one for each incoming lane.
   for(const k of [-1,1])for(let i=0;i<12;i++){
     const a=-k*half*(1-i/12),b=-k*half*(1-(i+1)/12)
     for(let j=1;j<lanes.length;j++){
       const lo=lanes[j-1],hi=lanes[j]
       const color=i===0?0x55504b:i===1?0x424040:0x3b3b3c
       quad(pt(a,lo),pt(a,hi),pt(b,hi),pt(b,lo),color)
     }
     if(i<1||i>10)continue
     const lane=k*r*.51,w=.072*(11-i)
     quad(pt(a,lane-w,.024),pt(a,lane+w,.024),pt(b,lane+w-.072,.024),pt(b,lane-w+.072,.024),0xece9d8)
   }
   for(const k of [-1,1]){
     const a=-k*(k===1?16:13),u=k*(r+.92)
     const [px,y,pz]=pt(a,u,0)
     posts.push({x:px,z:pz})
     // Lateral and forward offsets relative to a rider facing the sign.
     const point=(l,h,v=0)=>[px-k*(dz*l+dx*v),y+h,pz+k*(dx*l-dz*v)]
     const post=[[-.034,-.034],[.034,-.034],[.034,.034],[-.034,.034]]
     for(let i=0;i<4;i++){
       const [l,v]=post[i],[m,w]=post[(i+1)%4]
       quad(point(l,-.08,v),point(m,-.08,w),point(m,2.85,w),point(l,2.85,v),0x95999a)
     }
     const plate=(size,v,color)=>tri(point(-size,2.52-size*.58,v),point(size,2.52-size*.58,v),point(0,2.52+size*1.15,v),color)
     plate(.525,.04,0x909291)
     plate(.513,.049,0xbc3023)
     plate(.376,.059,0xfff8e9)
     const arc=i=>point((i-6)*.04,2.405+.125*Math.sin(i*Math.PI/12)**2,.072)
     for(let i=0;i<12;i++)quad(arc(i),arc(i+1),point((i-5)*.04,2.365,.072),point((i-6)*.04,2.365,.072),0x222527)
   }
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geometry.computeVertexNormals()
   const mesh=new T.Mesh(geometry,material)
   mesh.name='Speed hump '+p.way;mesh.receiveShadow=true
   scene.add(mesh);meshes.push(mesh)
 }
 return {
   update(x,z){
     for(const [i,p] of speedHumps.entries())meshes[i].visible=(x-p.x)**2+(z-p.z)**2<190**2
   },
   blocked:(x,z,r=.45)=>posts.some(p=>(x-p.x)**2+(z-p.z)**2<(r+.05)**2),
   dispose(){
     for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose()}
     material.dispose()
   }
 }
}
