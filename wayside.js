import * as T from 'three'
import {vehicle} from './effects.js'
import {gap,yaw,onLine,lengthOf,onMap,inside} from './wayfinding.js'
import {createPedestrians} from './pedestrians.js'

// A small fictional fleet. Each vehicle follows its mapped lane, slows
// before junctions and yields to riders already in front of it.
export function createWayside(scene,geo,net,habitat,height,entries=[]){
 const root=new T.Group()
 scene.add(root)
 const signs=villageSigns(root,entries,geo,net,habitat,height)
 const paths=geo.roads.filter(s=>s.width>=6&&s.surface==='asphalt'&&lengthOf(s.points)>104)
 const fleet=paths.filter((_,i)=>i%Math.max(1,Math.ceil(paths.length/15))===0)
   .map((road,i)=>{
     const body=vehicle([0x4f6b7c,0x943626,0xd9d1c6,0x1a303b,0xadaeba][i%5])
     body.visible=false;root.add(body)
     const length=lengthOf(road.points)
     return {body,road,length,d:(.13+i*.389%1)*length,speed:4}
   })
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
 const obstacle=(x,z)=>pedestrians.occupied(x,z)||cars.some(c=>{
   if(!c.body.visible)return false
   const {position:q,rotation:r}=c.body,s=Math.sin(r.y),u=Math.cos(r.y),a=x-q.x,b=z-q.z
   return Math.abs(a*s+b*u)<2.85&&Math.abs(a*u-b*s)<1.21
 })
 const feather=new T.BufferGeometry()
 feather.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(18*7),3))
 const flock=new T.Mesh(feather,new T.MeshBasicMaterial({color:0x323540,side:T.DoubleSide}))
 flock.frustumCulled=false;root.add(flock)
 const mark=new T.InstancedMesh(new T.PlaneGeometry(.135,.49).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
   color:0x21170e,opacity:.36,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}),150)
 mark.frustumCulled=false;mark.count=0;root.add(mark)
 const temp=new T.Object3D()
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#ffffffed');gradient.addColorStop(.5,'#ffffff87');gradient.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(c)
 const pedestrians=createPedestrians(root,geo,net,habitat,height,map)
 const shadow=new T.Mesh(new T.PlaneGeometry(1.85,3.54).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map,color:0x030610,depthWrite:false,transparent:true,opacity:.83}))
 root.add(shadow)
 const dust=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({map,size:.88,color:0xd5ae73,transparent:true,opacity:.24,depthWrite:false}))
 dust.frustumCulled=false
 const position=new T.Float32BufferAttribute(new Float32Array(24*3),3)
 dust.geometry.setAttribute('position',position)
 root.add(dust)
 const life=new Float32Array(24)
 let wheel=0,particle=0,dist=0,lastX=0,lastZ=0
 // The sound stage follows the nearest moving car, never an empty parking
 // stall. Probe mapped walls sparingly, independently of graphics LOD.
 const audible={x:0,z:0,a:0,v:0}
 let probeIn=0,probeYaw=0
 function update(p,dt,time,options,viewSite=null){
   pedestrians.update(p,dt,time,options)
   const q=options.graphics
   const {x,z,a}=p,s=Math.sin(a),u=Math.cos(a)
   const y=height(x,z)
   for(const sign of signs.groups)sign.visible=gap(p,sign.position)<185
   probeIn-=dt
   if(probeIn<=0||Math.abs(probeYaw-a)>.4||Math.hypot(x-lastX,z-lastZ)>10){
     probeIn=.19;probeYaw=a
     const wall=side=>{
       for(const d of [4.5,8,13,19])if(habitat.blocked(x+u*d*side,z-s*d*side,1.3))return 5/(d+1)
       return 0
     }
     p.wallLeft=wall(-1);p.wallRight=wall(1)
   }
   let nearest=48
   p.audibleCar=null
   const across=(height(x+u,z-s)-height(x-u,z+s))*.5
   shadow.position.set(x-.62*s,y+.043+(p.curbHeight||0)+.62*p.pitch,z-.62*u)
   shadow.rotation.set(p.pitch,a,Math.atan(across),'YXZ')
   shadow.visible=p.airHeight<.35&&viewSite?.kind!=='storefront'
   for(const {body} of stalls)body.visible=gap(p,body.position)<175
   for(let i=0;i<fleet.length;i++){
     const car=fleet[i],{body,road,length}=car
     if(q===0&&i%2){body.visible=false;continue}
     const point=onLine(road.points,car.d%length)
     if(!onMap(geo,point.x,point.z,5)){car.d+=dt*6;body.visible=false;continue}
     const ahead=onLine(road.points,Math.min(car.d%length+3,length))
     const turn=yaw(ahead.x-point.x,ahead.z-point.z)
     const pos={x:point.x+Math.cos(turn)*1.46,z:point.z-Math.sin(turn)*1.46}
     const range=gap(pos,p)
     const front=(pos.x-x)*Math.sin(turn)+(pos.z-z)*Math.cos(turn)
     const lateral=Math.abs((pos.x-x)*Math.cos(turn)-(pos.z-z)*Math.sin(turn))
     const yieldToBike=front>0&&front<10&&lateral<2.3
     const waiting=fleet.some((other,j)=>j<i&&other.body.visible&&gap(other.body.position,pos)<6)
     const nearEnd=Math.min(length-car.d%length,car.d%length)
     const limit=yieldToBike||waiting?0:nearEnd<12||net.contact(pos.x,pos.z)?.edge.a.links.length>2?3:6.7
     car.speed+=Math.max(-dt*8,Math.min(2*dt,limit-car.speed))
     car.d+=car.speed*dt
     body.visible=range<(q===0?108:205)&&nearEnd>6&&!habitat.blocked(pos.x,pos.z,1)&&!habitat.sanctuary(pos.x,pos.z,4)
       &&!((viewSite?.kind==='storefront'||viewSite?.local)&&range<18)
     body.castShadow=q>=2
     if(body.visible){
       body.position.set(pos.x,height(pos.x,pos.z)+.038,pos.z)
       body.rotation.set(Math.atan((height(ahead.x,ahead.z)-height(pos.x,pos.z))/3),turn,0,'YXZ')
       if(range<nearest){
         nearest=range
         audible.x=pos.x;audible.z=pos.z;audible.a=turn;audible.v=car.speed
         p.audibleCar=audible
       }
     }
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
   const delta=Math.hypot(lastX-x,lastZ-z)
   if(delta>10){mark.count=0;wheel=0;life.fill(0)}
   lastX=x;lastZ=z
   const tracks=p.dirt||p.slip>.15
   if(tracks&&p.distance-dist>.36&&Math.abs(p.v)>2&&!p.airborne){
     dist=p.distance
     temp.position.set(x,y+.026,z);temp.rotation.set(p.pitch,a,Math.atan(across),'YXZ');temp.updateMatrix()
     mark.setMatrixAt(wheel,temp.matrix);wheel=(wheel+1)%150;mark.count=Math.min(150,mark.count+1);mark.instanceMatrix.needsUpdate=true
     if(p.dirt&&options.weather!=='rain'){
       life[particle]=.68
       position.setXYZ(particle,x+.28*s,y+.15,z+.28*u)
       particle=(particle+1)%24
     }
   }
   let active=false
   for(let i=0;i<life.length;i++){
     if(life[i]>dt){life[i]-=dt;active=true;position.setX(i,position.getX(i)+dt*.43);position.setY(i,position.getY(i)+dt*.82)}
     else{life[i]=0;position.setY(i,-9999)}
   }
   dust.visible=active;position.needsUpdate=active
 }
 function dispose(){
   const geometries=new Set(),materials=new Set()
   root.traverse(o=>{
     if(o.geometry)geometries.add(o.geometry)
     if(o.material)materials.add(o.material)
     if(o.isInstancedMesh)o.dispose()
   })
   for(const item of [...geometries,...materials])item.dispose()
   signs.texture?.dispose();map.dispose();root.removeFromParent()
 }
 return {update,dispose,obstacle}
}

// Decorative boards set back on the right of the two inbound paved roads.
// These are art placements, not claims about real signs or physical gates.
function villageSigns(root,entries,geo,net,habitat,height){
 const groups=[]
 let texture,board
 for(const {paved,stop} of entries){
   if(!paved)continue
   const {a,x,z}=stop,s=Math.sin(a),c=Math.cos(a)
   const offset=stop.edge.r+3.15
   const X=x-4*s+offset*c,Z=z-4*c-offset*s
   const near=net.project(X,Z)
   if(!onMap(geo,X,Z,2)||habitat.blocked(X,Z,1.95)||habitat.sanctuary(X,Z,8)||near.distance<near.edge.r+2)continue
   if(!board){
     const canvas=document.createElement('canvas')
     canvas.width=768;canvas.height=448
     const ctx=canvas.getContext('2d')
     ctx.fillStyle='#09473b';ctx.fillRect(0,0,768,448)
     ctx.strokeStyle=ctx.fillStyle='#fafbea';ctx.lineWidth=9
     ctx.beginPath();ctx.roundRect(14,14,740,420,22);ctx.stroke()
     ctx.textAlign='center';ctx.direction='rtl'
     ctx.font='900 146px Cairo,Arial';ctx.fillText('صندلة',384,152)
     ctx.font='bold 100px Arial';ctx.fillText('סנדלה',384,272)
     ctx.direction='ltr';ctx.font='bold 94px Arial';ctx.fillText('SANDALA',384,388)
     texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
     board=new T.Group()
     const steel=new T.MeshStandardMaterial({color:0x99a09c,roughness:.56,metalness:.36})
     const post=new T.CylinderGeometry(.061,.072,3.61,8)
     for(const side of [-1,1]){
       const leg=new T.Mesh(post,steel);leg.position.set(side*.99,1.53,-.11);board.add(leg)
     }
     const back=new T.Mesh(new T.BoxGeometry(3.41,2,.11),steel)
     const face=new T.Mesh(new T.PlaneGeometry(3.37,1.96),new T.MeshStandardMaterial({
       map:texture,roughness:.64,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.19}))
     back.position.y=face.position.y=2.6;face.position.z=.059
     back.castShadow=true;board.add(back,face)
   }
   const sign=board.clone()
   sign.position.set(X,height(X,Z),Z);sign.rotation.y=a-.29
   root.add(sign);groups.push(sign)
 }
 return {groups,texture}
}
