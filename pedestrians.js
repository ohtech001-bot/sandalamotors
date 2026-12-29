import * as T from 'three'
import {generator} from './habitatIndex.js'
import {onMap} from './wayfinding.js'

const {sin,cos,PI,max,min,hypot,sqrt}=Math
const pavement=.11

// Reserve one short, contiguous strip of pavement per shop. Plan once at
// load time, checking the whole stride corridor rather than its ends only.
export function footpaths(geo,net,habitat){
 const walks=[],corners=net.nodes.filter(n=>n.links.length>2)
 const edges=net.segments.filter(e=>e.length>9&&e.r>=2.5&&e.road.surface==='asphalt'&&
   e.road.kind!=='trunk'&&!e.road.roundabout)
 for(const shop of habitat.shops){
   let best
   for(const edge of edges){
     const {a,b,length,dx,dz,r}=edge,u=dx/length,v=dz/length
     const at=max(0,min(length,(shop.roadX-a.x)*u+(shop.roadZ-a.z)*v))
     if((shop.roadX-a.x-at*u)**2+(shop.roadZ-a.z-at*v)**2>16**2)continue
     const start=max(a.links.length>2?9.5:1.5,at-14)
     const end=min(length-(b.links.length>2?9.5:1.5),at+14)
     if(end-start<5)continue
     for(const sign of [1,-1]){
       const ox=a.x+sign*(r+1.08)*v,oz=a.z-sign*(r+1.08)*u
       let from=start
       for(let d=start;d<=end;d+=.4){
         const x=ox+u*d,z=oz+v*d
         // Leave space for service poles on the outer verge and for a
         // pedestrian turning around, as well as the width of both feet.
         if((sign<0&&length>=19&&Math.abs((d+11.5)%29-14.5)<.6)||
           !onMap(geo,x,z,2)||habitat.clearance(x,z)<1.02||
           habitat.blocked(x,z,1)||habitat.sanctuary(x,z,18)||
           corners.some(c=>(x-c.x)**2+(z-c.z)**2<7.6**2)||
           walks.some(w=>hypot(x-w.x,z-w.z)<w.span*.5+3)){
           from=d+.4;continue
         }
         const span=min(15,d-from)-1
         if(span<4.5)continue
         const cx=x-u*(span+1)*.5,cz=z-v*(span+1)*.5
         const score=span*.58-hypot(shop.x-cx,shop.z-cz)
         if(!best||score>best.score)best={x:cx,z:cz,u,v,span,score,shop:shop.id}
       }
     }
   }
   if(best)walks.push(best)
 }
 return walks
}

const shirts=[0x17626d,0xb45331,0x25344d,0xede0cc,0x795467,0x488688,0x606541,0x9c303c]
const trousers=[0x222d39,0x314b66,0x786355,0x222125,0x38485b]
const complexion=[0x995435,0xe1a479,0xba7857,0xd99065,0xce8763]
const tint=(random,list)=>list[Math.floor(random()*list.length)]

// All adults share a tapered clothing profile, rounded anatomy and an
// instanced contact shadow. No per-character mesh hierarchy or draw calls.
export function createPedestrians(root,geo,net,habitat,height,map){
 const count=9
 const cloth=new T.MeshStandardMaterial({roughness:.92})
 const profile=[[0,-.5],[.61,-.496],[.74,-.37],[.93,.03],[1,.27],[.93,.422],[.65,.49],[0,.5]]
 const forms=new T.InstancedMesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),9),cloth,count*20)
 const round=new T.InstancedMesh(new T.SphereGeometry(1,9,6),cloth,count*40)
 const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({
   map,transparent:true,depthWrite:false,color:0x120d1b,opacity:.63,polygonOffset:true,polygonOffsetFactor:-2}),count)
 const batches=[forms,round,shade]
 for(const mesh of batches){
   mesh.count=0;mesh.frustumCulled=false;mesh.name='Sidewalk pedestrians'
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.receiveShadow=true
   root.add(mesh)
 }
 const paths=footpaths(geo,net,habitat).map(walk=>{
   const random=generator(walk.shop)
   return {...walk,distance:0,phase:random(),speed:1.03+.43*random(),scale:.93+.135*random(),
     shirt:tint(random,shirts),pants:tint(random,trousers),skin:tint(random,complexion),
     hair:tint(random,[0x241915,0x101015,0x47312b,0x575153]),bag:random()<.37,coat:random()<.51,
     sunglasses:random()<.36,cap:random()<.27,beard:random()<.45,
     angle:Math.atan2(walk.u,walk.v),priority:random()}
 })
 const temp=new T.Object3D(),tintColor=new T.Color()
 let baseX,baseY,baseZ,s,c,angle,size
 function part(mesh,col,x,y,z,w,h,d,tilt=0,roll=0){
   temp.position.set(baseX+size*(c*x+s*z),baseY+size*y,baseZ+size*(c*z-s*x))
   temp.scale.set(size*w,size*h,size*d)
   temp.rotation.set(tilt,angle,roll,'YXZ')
   temp.updateMatrix()
   const i=mesh.count++
   mesh.setMatrixAt(i,temp.matrix)
   if(col!=null)mesh.setColorAt(i,tintColor.setHex(col))
 }
 function limb(color,x,y,z,Y,Z,r){
   const dy=y-Y,dz=z-Z
   part(forms,color,x,(y+Y)/2,(z+Z)/2,r,hypot(dy,dz)+.057,r*.97,Math.atan2(dz,dy))
 }
 function draw(w,t,near){
   const {skin,shirt,pants,hair}=w
   size=w.scale
   const walk=w.span/w.speed,period=walk+1.9
   const clock=t+w.phase*period*2,leg=clock%period
   const flip=Math.floor(clock/period)%2
   const turn=max(0,min(1,(leg-walk-.43)/1.08))
   const along=(min(walk,leg)*w.speed-w.span*.5)*(flip?-1:1)
   baseX=w.x+w.u*along;baseZ=w.z+w.v*along
   baseY=height(baseX,baseZ)+pavement
   w.px=baseX;w.pz=baseZ
   angle=w.angle+PI*(flip+turn*turn*(3-2*turn))
   s=sin(angle);c=cos(angle)
   const stride=w.pace*min(1,leg*3,max(0,(walk-leg)*3))
   const steps=leg*w.speed/(1.24*size)
   const bob=.024*cos((steps-.26)*4*PI)*stride
   const y=.921+bob+.039*(1-stride),sway=.018*sin(steps*PI*2)*stride
   part(shade,null,0,.012,0,.9,1,1.06)
   part(forms,shirt,sway,y+.252,.024,.221,.591,.136,.089)
   part(round,pants,0,y+.006,0,.179,.127,.113)
   part(round,skin,sway,y+.56,.05,.069,.106,.068)
   part(round,skin,sway,y+.711,.066,.102,.145,.109,.085)
   part(round,hair,sway,y+.782,.039,.11,.091,.12,.16)
   if(near){
     part(round,hair,sway,y+.722,-.003,.102,.104,.077)
     part(round,skin,sway,y+.686,.174,.018,.029,.015,.22)
     part(round,0x623328,sway,y+.649,.166,.028,.004,.004)
     part(round,shirt,sway,y+.532,.043,.099,.043,.092,.112)
     part(round,shirt,0,y+.049,0,.178,.1,.118)
     if(w.beard)part(round,hair,sway,y+.623,.096,.079,.055,.061)
     if(w.cap){
       part(round,pants,sway,y+.799,.05,.118,.087,.123)
       part(round,pants,sway,y+.777,.158,.1,.012,.091,.1)
     }
     part(round,0x262329,0,y+.003,.002,.181,.019,.114)
     if(w.coat)part(round,0x363334,sway,y+.282,.152,.007,.232,.009,.09)
     if(w.bag)part(forms,0x453831,sway,y+.288,-.122,.161,.41,.101,.055)
   }
   for(const side of [-1,1]){
     const x=.097*side
     // Plant the ankle for 55% of a stride. Solve the knee from the hip
     // and terrain-adjusted ankle, lifting the foot on its return stroke.
     const f=(steps+(side<0?.5:0))%1,air=max(0,(f-.55)/.45)
     const footZ=(f<.55?(.275-f)*1.24:.341*(air*air*(6-4*air)-1))*stride
     const ground=height(baseX+size*(x*c+footZ*s),baseZ+size*(footZ*c-x*s))+pavement
     const footY=.087+(ground-baseY)/size+.138*sin(PI*air)*stride
     const dy=y-footY,len=hypot(dy,footZ)
     const bend=sqrt(max(0,.439**2-len*len*.25))/len
     const kneeY=(y+footY)*.5+footZ*bend,kneeZ=footZ*.5+dy*bend
     limb(pants,x,y,0,kneeY,kneeZ,.094)
     limb(pants,x,kneeY,kneeZ,footY,footZ,.067)
     part(round,0x222329,x,footY-.025,footZ+.051,.066,.058,.139,.12*sin(PI*air))
     if(near)part(round,0xc8bdab,x,footY-.064,footZ+.052,.068,.021,.14)
     const armX=side*.212+sway,elbow=.018-footZ*.35,hand=.105-footZ*.79
     const handY=y-.074+.076*stride*(footZ/.34)**2
     limb(shirt,armX,y+.433,.051,y+.175,elbow,.073)
     limb(w.coat?shirt:skin,armX,y+.175,elbow,handY,hand,w.coat?.058:.044)
     part(round,skin,armX,handY-.061,hand+.014,.038,.078,.047)
     if(near){
       part(round,shirt,sway+.177*side,y+.43,.045,.088,.083,.082)
       part(round,skin,armX-side*.02,handY-.043,hand+.05,.018,.038,.019,-.46)
       part(round,skin,sway+.097*side,y+.691,.046,.021,.035,.024)
       const lens=w.sunglasses
       part(round,0x211a18,sway+.04*side,y+.718,.168,lens?.043:.012,lens?.027:.006,.007)
       if(!lens)part(round,hair,sway+.039*side,y+.739,.163,.025,.005,.008,0,.046*side)
       if(w.bag)part(round,0x463d37,sway+.119*side,y+.404,.11,.018,.153,.036,.066)
     }
   }
 }
 const nearby=[]
 let last,riderX,riderZ
 function update(p,dt,time,options){
   riderX=p.x;riderZ=p.z
   nearby.length=0
   const limit=options.graphics===0?5:count
   const night=options.hour<6||options.hour>19
   for(const w of paths){
     const d=hypot(p.x-w.x,p.z-w.z)
     if(d>(options.graphics===0?58:91)||(night&&w.priority>.31)||(options.weather==='rain'&&w.priority>.55))continue
     w.distance=d;nearby.push(w)
   }
   nearby.sort((a,b)=>a.distance-b.distance)
   nearby.length=min(nearby.length,limit)
   for(const mesh of batches)mesh.count=0
   for(const w of nearby){
     // Pedestrians yield on the sidewalk. They never enter the lane.
     const moving=last!==time&&(w.px==null||hypot(p.x-w.px,p.z-w.pz)>2.8)
     w.pace=max(0,min(1,(w.pace??1)+(moving?5:-10)*dt))
     if(moving)w.clock=(w.clock||0)+dt*w.pace
     draw(w,w.clock||0,w.distance<31)
   }
   last=time
   for(const mesh of batches){
     mesh.visible=mesh.count>0
     if(!mesh.visible)continue
     mesh.instanceMatrix.needsUpdate=true
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   }
 }
 const occupied=(x,z)=>nearby.some(w=>{
   const d=(x-w.px)**2+(z-w.pz)**2
   return d<1.15**2&&d<(riderX-w.px)**2+(riderZ-w.pz)**2
 })&&!net.contact(x,z)
 return {update,occupied}
}
