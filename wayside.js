import * as T from 'three'
import {vehicle} from './effects.js'
import {gap,yaw,onMap,inside} from './wayfinding.js'
import {trafficLanes,seedTraffic,advanceTraffic} from './traffic.js'

// A small fictional fleet. Each vehicle follows its mapped lane, slows
// before junctions and yields to riders already in front of it.
export function createWayside(scene,geo,net,habitat,height){
 const root=new T.Group()
 scene.add(root)
 const fleet=seedTraffic(geo,trafficLanes(geo,net,habitat),net)
 for(const car of fleet){
   car.body=vehicle([0x4f6b7c,0x943626,0xd9d1c6,0x1a303b,0xadaeba][car.id%5])
   car.body.visible=false;root.add(car.body)
 }
 // Only use marked parking areas. Keep stalls outside the driveable
 // corridor and never infer an owner from a nearby house.
 const stalls=[]
 for(const lot of geo.landuse.filter(l=>l.kind==='parking')){
   const xs=lot.points.map(v=>v[0]),zs=lot.points.map(v=>v[1])
   const x0=Math.min(...xs),z0=Math.min(...zs)
   for(let x=x0+5;x<Math.max(...xs)-3;x+=15){
     for(let z=z0+5;z<Math.max(...zs)-3;z+=6.3){
       if((Math.floor(z)+Math.floor(x))%3===0||!inside(lot.points,x,z)||!onMap(geo,x,z,3))continue
       const point=net.project(x,z)
       if(point.distance<point.edge.r+3||habitat.blocked(x,z,3)||!fleet.length)continue
       const body=fleet[stalls.length%fleet.length].body.clone()
       body.position.set(x,height(x,z)+.035,z)
       body.rotation.set(Math.atan((height(x-2,z)-height(x+2,z))/4),Math.PI/2,0,'YXZ')
       root.add(body);stalls.push({body})
     }
   }
 }
 const cars=[...fleet,...stalls]
 const obstacle=(x,z)=>cars.some(c=>{
   if(!c.body.visible)return false
   const {position:q,rotation:r}=c.body,s=Math.sin(r.y),u=Math.cos(r.y),a=x-q.x,b=z-q.z
   return Math.abs(a*s+b*u)<2.85&&Math.abs(a*u-b*s)<1.21
 })
 const feather=new T.BufferGeometry()
 feather.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(18*7),3))
 const flock=new T.Mesh(feather,new T.MeshBasicMaterial({color:0x323540,side:T.DoubleSide}))
 flock.frustumCulled=false;root.add(flock)
 // A feathered tyre profile with two channels across the contact patch.
 const rubber=[0,38,136,218,247,122,218,255,255,218,122,247,218,136,38,0]
 const tread=new T.DataTexture(new Uint8Array(rubber.flatMap(a=>[255,255,255,a])),rubber.length,1)
 tread.magFilter=tread.minFilter=T.LinearFilter;tread.needsUpdate=true
 const mark=new T.InstancedMesh(new T.PlaneGeometry(.159,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
   color:0x34281e,map:tread,opacity:.28,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}),150)
 mark.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mark.frustumCulled=false;mark.count=0;root.add(mark)
 const temp=new T.Object3D()
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#ffffffed');gradient.addColorStop(.5,'#ffffff87');gradient.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(c)
 const shadow=new T.Mesh(new T.PlaneGeometry(1.85,3.54).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map,color:0x030610,depthWrite:false,transparent:true,opacity:.83}))
 root.add(shadow)
 let wheel=0,marking=false,lastX=0,lastY=0,lastZ=0
 let bikeX=Infinity,bikeZ=Infinity
 function update(p,dt,time,options,viewing=false){
   root.visible=!viewing
   if(viewing){marking=false;return}
   const q=options.graphics
   const {x,z,a}=p,s=Math.sin(a),u=Math.cos(a)
   const y=height(x,z)
   const across=(height(x+u,z-s)-height(x-u,z+s))*.5
   shadow.position.set(x-.62*s,y+.043+.62*p.pitch,z-.62*u)
   shadow.rotation.set(p.pitch,a,Math.atan(across),'YXZ')
   shadow.visible=p.airHeight<.35
   for(const {body} of stalls)body.visible=gap(p,body.position)<175
   const relocated=Math.hypot(x-bikeX,z-bikeZ)>8
   bikeX=x;bikeZ=z
   advanceTraffic(fleet,p,dt)
   for(const car of fleet){
     const {body,x:X,z:Z,a}=car
     const range=gap(p,car),limit=q===0?108:205
     // Do not materialise underneath a rider who jumped via the map.
     if((!body.visible||relocated)&&range<4)car.hidden=true
     if(range>limit)car.hidden=false
     body.visible=!car.hidden&&!(q===0&&car.id>1&&car.id%2)&&range<limit+(body.visible?12:0)
     if(body.visible){
       const angle=car.facing??a,delta=a-angle
       const turn=car.facing=angle+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*16))
       const dx=Math.sin(turn)*1.5,dz=Math.cos(turn)*1.5
       body.position.set(X,height(X,Z)+.038,Z)
       body.rotation.set(Math.atan((height(X-dx,Z-dz)-height(X+dx,Z+dz))/3),turn,0,'YXZ')
     }
     else car.facing=a
   }
   const attr=feather.attributes.position
   for(let i=0;i<7;i++){
     const v=i*6,dx=(i%2?1:-1)*i*1.46,dz=1.7*i,flap=.46*Math.sin(6*time-i)
     attr.setXYZ(v,dx,0,dz);attr.setXYZ(v+1,dx+.87,flap,dz+.24);attr.setXYZ(v+2,dx,0,dz+.24)
     attr.setXYZ(v+3,dx,0,dz);attr.setXYZ(v+4,dx-.87,flap,dz+.24);attr.setXYZ(v+5,dx,0,dz+.24)
   }
   attr.needsUpdate=true;flock.visible=options.hour>5&&options.hour<19
   flock.position.set(x+70*Math.cos(time*.094),y+30,z+70*Math.sin(time*.094))
   flock.rotation.y=-time*.094+Math.PI
   // Bridge consecutive contacts at their actual length. Do not connect
   // the two ends of a jump or a move between map points.
   const dx=x-lastX,dy=y-lastY,dz=z-lastZ,span=Math.hypot(dx,dz)
   if(span>7){mark.count=0;wheel=0;marking=false}
   const active=(p.dirt||p.slip>.15)&&Math.abs(p.v)>2&&!p.airborne
   if(active&&marking){
     if(span<.34)return
     temp.position.set(x-dx*.5,y-dy*.5+.026,z-dz*.5)
     temp.rotation.set(Math.atan2(dy,span),yaw(dx,dz),Math.atan(across),'YXZ')
     temp.scale.z=Math.hypot(span,dy)+.002
     temp.updateMatrix();mark.setMatrixAt(wheel,temp.matrix)
     wheel=(wheel+1)%mark.instanceMatrix.count
     mark.count=Math.min(mark.instanceMatrix.count,mark.count+1)
     mark.instanceMatrix.needsUpdate=true
   }
   marking=active
   lastX=x;lastY=y;lastZ=z
 }
 function dispose(){
   const geometries=new Set(),materials=new Set()
   root.traverse(o=>{
     if(o.geometry)geometries.add(o.geometry)
     if(o.material)materials.add(o.material)
     if(o.isInstancedMesh)o.dispose()
   })
   for(const item of [...geometries,...materials])item.dispose()
   map.dispose();tread.dispose();root.removeFromParent()
 }
 return {update,dispose,obstacle}
}
