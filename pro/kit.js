import * as T from 'three'

const {sin,cos,PI,hypot}=Math

// Surface description for one face: colour, roughness, metalness, whether the
// instance colour applies, and self-illumination.
export const ink=(c,r=.7,m=0,paint=0,glow=0)=>({c,r,m,paint,glow})

// Catmull-Clark subdivision for arbitrary polygon cages. Open borders are
// treated as creases. Every new face inherits the tag of its parent.
export function subdivide({points,faces,tags},levels=1){
 for(let l=0;l<levels;l++){
   const n=points.length,edges=new Map(),centre=[],touch=Array.from({length:n},()=>({f:[],e:[]}))
   const mean=ids=>{const o=[0,0,0];for(const i of ids)for(let k=0;k<3;k++)o[k]+=points[i][k]/ids.length;return o}
   faces.forEach((f,i)=>{
     centre.push(mean(f))
     f.forEach((a,j)=>{
       const b=f[(j+1)%f.length],key=a<b?a+':'+b:b+':'+a
       let e=edges.get(key)
       if(!e){e={a,b,f:[]};edges.set(key,e);touch[a].e.push(e);touch[b].e.push(e)}
       e.f.push(i);touch[a].f.push(i)
     })
   })
   const next=[],at=(p,q,k)=>p.map((v,i)=>v+q[i]*k)
   for(let i=0;i<n;i++){
     const {f,e}=touch[i],border=e.filter(e=>e.f.length<2)
     if(border.length){
       let o=points[i].map(v=>v*.75);for(const {a,b} of border.slice(0,2))o=at(o,points[a===i?b:a],.125)
       next.push(border.length===2?o:points[i].slice());continue
     }
     const k=f.length||1;let o=points[i].map(v=>v*(k-3)/k)
     for(const j of f)o=at(o,centre[j],1/(k*k))
     for(const {a,b} of e)o=at(at(o,points[a],1/(k*k)),points[b],1/(k*k))
     next.push(o)
   }
   const first=next.length;next.push(...centre)
   for(const e of edges.values()){
     e.id=next.length
     const mid=points[e.a].map((v,k)=>(v+points[e.b][k])/2)
     next.push(e.f.length<2?mid:mid.map((v,k)=>v/2+(centre[e.f[0]][k]+centre[e.f[1]][k])/4))
   }
   const id=(a,b)=>edges.get(a<b?a+':'+b:b+':'+a).id,out=[],marks=[]
   faces.forEach((f,i)=>f.forEach((a,j)=>{
     out.push([a,id(a,f[(j+1)%f.length]),first+i,id(f[(j+f.length-1)%f.length],a)]);marks.push(tags?.[i])
   }))
   points=next;faces=out;tags=marks
 }
 return {points,faces,tags}
}

// Collects coloured faces for one prop and returns a single geometry.
export class Kit{
 constructor(){this.p=[];this.n=[];this.c=[];this.g=[]}
 tri(a,b,c,k,n){
   let N=n
   if(!N){
     const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
     const l=hypot(...N)||1;N=N.map(v=>v/l);N=[N,N,N]
   }
   tone.set(k.c)
   for(const [i,q] of [a,b,c].entries()){this.p.push(q[0],q[1],q[2]);this.n.push(...N[i]);this.c.push(tone.r,tone.g,tone.b);this.g.push(k.r,k.m,k.paint,k.glow)}
   return this
 }
 quad(a,b,c,d,k,n){this.tri(a,b,c,k,n&&[n[0],n[1],n[2]]);return this.tri(a,c,d,k,n&&[n[0],n[2],n[3]])}
 box(x,y,z,w,h,d,k,yaw=0,tilt=0){
   const a=sin(yaw),b=cos(yaw),s=sin(tilt),c=cos(tilt)
   const P=(i,j,q)=>{const u=i*w/2,v=j*h/2,r=q*d/2,Y=v*c-r*s,Z=v*s+r*c;return [x+u*b+Z*a,y+Y,z-u*a+Z*b]}
   this.quad(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),k);this.quad(P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1),k)
   this.quad(P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1),k);this.quad(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1),k)
   this.quad(P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1),k);return this.quad(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1),k)
 }
 // Tapered tube between two points with smooth normals.
 tube(a,b,r,k,n=6,q=r,caps=false){
   const d=b.map((v,i)=>v-a[i]),l=hypot(...d)||1,t=d.map(v=>v/l),up=Math.abs(t[1])>.9?[1,0,0]:[0,1,0]
   const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
   let s=cross(t,up);const m=hypot(...s);s=s.map(v=>v/m);const o=cross(s,t)
   const N=i=>{const A=i/n*2*PI;return s.map((v,j)=>v*cos(A)+o[j]*sin(A))},P=(e,R,w)=>e.map((v,j)=>v+w[j]*R)
   for(let i=0;i<n;i++){
     const u=N(i),v=N(i+1)
     this.quad(P(a,r,v),P(a,r,u),P(b,q,u),P(b,q,v),k,[v,u,u,v])
     if(caps){this.tri(b,P(b,q,v),P(b,q,u),k);this.tri(a,P(a,r,u),P(a,r,v),k)}
   }
   return this
 }
 // Surface of revolution about the y axis (or x axis for wheels).
 lathe(x,y,z,profile,n=16,axis='y'){
   const P=(r,h,a)=>axis==='y'?[x+r*cos(a),y+h,z-r*sin(a)]:[x+h,y+r*cos(a),z+r*sin(a)]
   for(let j=1;j<profile.length;j++){
     const [r,h,k]=profile[j-1],[q,g]=profile[j]
     for(let i=0;i<n;i++){
       const a=i/n*2*PI,b=(i+1)/n*2*PI
       if(r>1e-4)this.tri(P(r,h,a),P(r,h,b),P(q,g,b),k)
       if(q>1e-4)this.tri(P(r,h,a),P(q,g,b),P(q,g,a),k)
     }
   }
   return this
 }
 // A subdivided cage, shaded with area-weighted smooth normals.
 smooth(cage,levels,inks){
   const {points,faces,tags}=subdivide(cage,levels),normals=points.map(()=>[0,0,0])
   for(const f of faces){
     const [a,b,c,d]=f.map(i=>points[i]),u=c.map((v,i)=>v-a[i]),v=d.map((v,i)=>v-b[i])
     const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
     for(const i of f)for(let k=0;k<3;k++)normals[i][k]+=n[k]
   }
   for(const n of normals){const l=hypot(...n)||1;for(let k=0;k<3;k++)n[k]/=l}
   faces.forEach((f,i)=>this.quad(...f.map(i=>points[i]),inks[tags[i]],f.map(i=>normals[i])))
   return this
 }
 geometry(){
   const g=new T.BufferGeometry()
   for(const [name,list,size] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['gloss',this.g,4]])g.setAttribute(name,new T.Float32BufferAttribute(list,size))
   g.computeBoundingSphere();return g
 }
}
const tone=new T.Color()

export function kitMaterial({sway=null,glow={value:1},double=false}={}){
 const m=new T.MeshStandardMaterial({vertexColors:true,side:double?T.DoubleSide:T.FrontSide})
 m.onBeforeCompile=s=>{
   s.uniforms.glowPower=glow
   if(sway)s.uniforms.sway=sway
   s.vertexShader='attribute vec4 gloss;varying vec3 vGloss;'+(sway?'uniform float sway;':'')+'\n'+s.vertexShader
     .replace('#include <color_vertex>',`vColor=vec4(color,1.);
       #ifdef USE_INSTANCING_COLOR
       vColor.rgb*=mix(vec3(1.),instanceColor.rgb,gloss.z);
       #endif
       vGloss=gloss.xyw;`)
     .replace('#include <begin_vertex>','#include <begin_vertex>'+(sway?`
       {float k=sway*1.7;vec2 at=vec2(0.);
       #ifdef USE_INSTANCING
       at=instanceMatrix[3].xz;
       #endif
       float w=max(0.,position.y-1.5)*.012+length(position.xz)*.012;
       transformed.xz+=vec2(sin(k+at.x+position.y),cos(k*.83+at.y+position.x))*w;
       transformed.y+=sin(k*1.31+position.x*2.+at.x)*length(position.xz)*.014;}`:''))
   s.fragmentShader='varying vec3 vGloss;uniform float glowPower;\n'+s.fragmentShader
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=vGloss.x;')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=vGloss.y;')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor.rgb*vGloss.z*glowPower;')
 }
 m.customProgramCacheKey=()=>'sandala-kit-'+!!sway
 return m
}

// Instances of one prop. Only the ones within reach stay in the draw list, so
// distant streets cost nothing.
export class Field{
 constructor(root,geometry,material,items,{reach=230,shadow=true,name='Prop'}={}){
   this.items=items;this.reach=reach
   const m=this.mesh=new T.InstancedMesh(geometry,material,Math.max(1,items.length))
   m.name=name;m.count=0;m.castShadow=shadow;m.receiveShadow=true;m.frustumCulled=false
   m.setColorAt(0,tone.set(0xffffff));root.add(m)
 }
 update(x,z,scale=1){
   const m=this.mesh,r=(this.reach*scale)**2;let n=0
   for(const i of this.items){
     if(i.hidden||(i.x-x)**2+(i.z-z)**2>r)continue
     helper.position.set(i.x,i.y,i.z);helper.rotation.set(i.tilt||0,i.a||0,i.roll||0,'YXZ');helper.scale.setScalar(i.s||1);helper.updateMatrix()
     m.setMatrixAt(n,helper.matrix);m.setColorAt(n++,tone.set(i.c??0xffffff))
   }
   m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.dispose()}
}
const helper=new T.Object3D()
