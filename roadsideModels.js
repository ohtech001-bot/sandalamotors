import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {parkedCar} from './parkedCar.js'
import {acquireStreetCars,carDetailDistance,streetFinish} from './streetCars.js'
import {planMargins} from './streetMargins.js'

// Geometry is manufactured once per prop type. Per-instance transforms are
// compacted around the rider, keeping static props out of the JS scene graph.
function kit(){
 const parts=[],temp=new T.Object3D()
 function add(shape,col,x,y,z,rx=0,ry=0,rz=0){
   const mesh=shape.index?shape.toNonIndexed():shape
   temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.updateMatrix()
   mesh.applyMatrix4(temp.matrix)
   mesh.deleteAttribute('uv')
   const values=new Float32Array(mesh.attributes.position.count*3),tint=new T.Color(col)
   for(let i=0;i<values.length;i+=3)tint.toArray(values,i)
   mesh.setAttribute('color',new T.BufferAttribute(values,3))
   parts.push(mesh)
 }
 return {add,box:(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz),
   end:()=>mergeGeometries(parts)}
}
function wheelBin(){
 const {box,add,end}=kit(),green=0x58805b,cap=0x3c6043,black=0x272b2c
 add(new T.CylinderGeometry(.434,.35,.88,4,1,false,Math.PI/4),green,0,.55,0)
 box(cap,0,1,0,.652,.07,.668)
 box(0x597b59,0,1.044,0,.6,.04,.61)
 box(cap,0,1.038,-.33,.62,.046,.058)
 box(0x30523c,0,1.007,.339,.32,.056,.047)
 for(const s of [-1,1]){
   add(new T.CylinderGeometry(.102,.102,.074,10),black,s*.272,.103,-.222,0,0,Math.PI/2)
   box(cap,s*.221,1.068,0,.026,.02,.459)
   box(cap,s*.254,.892,.295,.052,.153,.036)
 }
 return end()
}
function linePole(lattice){
 const {box,add,end}=kit(),iron=0x676961,grey=0xaeaaa0,black=0x383634
 if(lattice){
   for(const side of [-1,1]){
     box(iron,side*.165,4.07,0,.069,8.36,.19)
     for(let j=0;j<10;j++)box(0x8c9086,0,.23+j*.81+(side+1)*.2025,0,.047,.48,.086,0,0,side*.656)
   }
 }else add(new T.CylinderGeometry(.083,.149,8.41,8),grey,0,4.04,0)
 for(const y of [3.2,5.81,6.26,7.77,8.05])add(new T.CylinderGeometry(.154,.154,.049,7),iron,0,y,0)
 box(0x767872,0,7.82,0,1.61,.075,.092)
 for(const j of [-1,0,1]){
   add(new T.CylinderGeometry(.055,.05,.25,6),black,j*.63,7.97,0)
   for(const h of [7.98,8.05])add(new T.CylinderGeometry(.08,.08,.032,6),0xb3b1a4,j*.63,h,0)
 }
 box(0x62625d,0,3.39,.17,.362,.63,.24)
 box(0xc4beb2,0,3.39,.288,.325,.57,.048)
 box(0xd4b34e,0,3.46,.316,.105,.085,.01)
 add(new T.TorusGeometry(.235,.025,4,12),black,.066,5.62,.182)
 box(black,.094,4.59,.112,.023,1.79,.021)
 return end()
}
function cable(){
 // Unit span (positive Z), with a parabolic drop and radial cross section.
 const p=[],faces=[]
 for(let j=0;j<=7;j++){
   const t=j/7
   for(let i=0;i<4;i++){
     const a=Math.PI*2*i/4
     p.push(.022*Math.sin(a),.022*Math.cos(a)-4*t*(1-t),t)
     const n=j*4+i,m=j*4+(i+1)%4
     if(j)faces.push(n-4,m-4,n,n,m-4,m)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(faces);g.computeVertexNormals()
 return g
}
function contactMap(){
 const c=document.createElement('canvas')
 c.width=c.height=64
 const ctx=c.getContext('2d'),v=ctx.createImageData(64,64)
 for(let i=0;i<4096;i++){
   const x=(i%64-31.5)/32,y=(Math.floor(i/64)-31.5)/32
   const d=(x**4+y**4)**.25
   v.data[i*4+3]=Math.max(0,1-d*d)*215
 }
 ctx.putImageData(v,0,0)
 return new T.CanvasTexture(c)
}

export function roadsideModels(scene,geo,height,habitat,keepOut){
 const plan=planMargins(geo,habitat,keepOut)
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.76})
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.29})
 const fleet=acquireStreetCars(),finish=streetFinish()
 const wire=new T.MeshBasicMaterial({color:0x302e2b,side:T.DoubleSide})
 const shadow=new T.MeshBasicMaterial({map:contactMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
 const batches=[],temp=new T.Object3D()
 function bucket(g,m,cast=true){
   const pool=[]
   batches.push({g,m,cast,pool,mesh:null})
   return (x,z,color=0xffffff)=>pool.push({x,z,matrix:temp.matrix.clone(),color:new T.Color(color)})
 }
 // Both levels use precisely the same placement and tint data.
 const cars=fleet.models.map((near,i)=>{
   const add=bucket(parkedCar(i),paint)
   batches.push({g:near,m:finish,cast:true,pool:batches.at(-1).pool,mesh:null})
   return add
 })
 const bin=bucket(wheelBin(),material),concrete=bucket(linePole(false),material),steel=bucket(linePole(true),material)
 const span=bucket(cable(),wire,false)
 const shade=bucket(new T.PlaneGeometry().rotateX(-Math.PI/2),shadow,false)
 for(const {x,z,a,s,c,variation:f,kind,w,l} of plan.items){
   const car=kind==='car',pole=kind==='pole'
   const pitch=-Math.atan((height(x+s*l,z+c*l)-height(x-s*l,z-c*l))/(2*l))
   const roll=Math.atan((height(x+c*w,z-s*w)-height(x-c*w,z+s*w))/(2*w))
   temp.position.set(x,height(x,z)+.018,z)
   temp.rotation.set(pole?0:pitch,a,pole?0:roll,'YXZ')
   temp.scale.setScalar(1);temp.updateMatrix()
   if(pole)(f>.85?steel:concrete)(x,z)
   else if(car){
     const model=f<.5?0:f<.74?1:f<.92?2:3
     cars[model](x,z,f<.13?0xbac3ca:0xffffff)
   }else bin(x,z,f>.75?0xa1cda1:0xffffff)
   if(!pole){
     temp.position.y+=.023;temp.scale.set(2.65*w,1,2.58*l);temp.updateMatrix()
     shade(x,z)
   }
 }
 for(const [from,to] of plan.wires)for(const [side,h,drop] of [[0,6.22,1.14],[-.63,8.1,.72],[.63,8.1,.67]]){
   const x=from.x+side*from.c,z=from.z-side*from.s
   const dx=to.x+side*to.c-x,dz=to.z-side*to.s-z
   const y=height(from.x,from.z)+h,dy=height(to.x,to.z)+h-y
   const length=Math.hypot(dx,dz)
   temp.matrix.set(dz/length,0,dx,x, 0,drop,dy,y, -dx/length,0,dz,z, 0,0,0,1)
   span(x+dx/2,z+dz/2)
 }
 for(const batch of batches){
   const {g,m,cast,pool}=batch
   const mesh=batch.mesh=new T.InstancedMesh(g,m,Math.max(1,pool.length))
   mesh.name='Sandala roadside'
   mesh.frustumCulled=false;mesh.receiveShadow=cast;mesh.castShadow=cast
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.count=0;scene.add(mesh)
 }
 habitat.reservePlanting((x,z,r)=>!plan.blocked(x,z,r))
 let lastX=Infinity,lastZ=Infinity,quality=-1
 function update(x,z,q){
   if((x-lastX)**2+(z-lastZ)**2<16&&q===quality)return
   lastX=x;lastZ=z;quality=q
   const cut=carDetailDistance[q]
   for(const {mesh,m,pool} of batches){
     const radius=m===finish?cut:(m===wire?29:0)+[49,72,96,124][q]
     let count=0
     for(const it of pool){
       const d=(it.x-x)**2+(it.z-z)**2
       if(d>radius*radius||m===paint&&d<=cut*cut)continue
       mesh.setMatrixAt(count,it.matrix)
       if(m===paint||m===finish||m===material)mesh.setColorAt(count,it.color)
       count++
     }
     mesh.visible=count>0;mesh.count=count
     mesh.instanceMatrix.needsUpdate=true
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   }
 }
 function dispose(){
   for(const {g,mesh,m} of batches){mesh.removeFromParent();mesh.dispose();if(m!==finish)g.dispose()}
   fleet.release()
   shadow.map.dispose()
   for(const m of [material,paint,finish,wire,shadow])m.dispose()
 }
 return {update,blocked:plan.blocked,at:plan.at,dispose}
}
