import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {villager} from './pro/people.js'
import {gap} from './wayfinding.js'

const ease=T.MathUtils.smoothstep
const clothes=[
 ['#3c6776','#243542','#b07a51'],['#742f2c','#354355','#c38e60'],
 ['#61785f','#403b3a','#a56940'],['#c89f67','#283542','#bd8457']
]

// A handled paper bag travels to the customer's fingers. The insulated
// courier pack stays on the rack or the rider, ready for the next stop.
function paperBag(){
 const parts=[]
 function piece(x,y,z,w,h,d,ink,az=0){
   const geometry=new T.BoxGeometry(w,h,d).toNonIndexed()
   geometry.rotateZ(az);geometry.translate(x,y,z)
   const colors=new Float32Array(geometry.attributes.position.count*3),tone=new T.Color(ink)
   for(let i=0;i<colors.length;i+=3)tone.toArray(colors,i)
   geometry.setAttribute('color',new T.BufferAttribute(colors,3))
   parts.push(geometry)
 }
 piece(0,-.234,0,.254,.264,.15,0xc88f52)
 piece(0,-.117,0,.261,.035,.156,0xebbf83)
 piece(0,-.33,0,.256,.027,.152,0xa8492b)
 for(const s of [-1,1]){
   piece(0,-.003,s*.023,.113,.011,.013,0x674932)
   piece(0,-.221,s*.076,.108,.084,.003,0xf6e7c8)
   piece(0,-.222,s*.079,.067,.015,.003,0xc45a31)
   for(const t of [-1,1])piece(t*.059,-.056,s*.023,.011,.113,.012,0x674932,t*.12)
 }
 const merged=mergeGeometries(parts)
 for(const part of parts)part.dispose()
 const mesh=new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.91}))
 mesh.name='Customer paper bag';mesh.castShadow=true
 return mesh
}

export function createCustomer(scene,height){
 const closeUp=new T.PerspectiveCamera(),target=new T.PerspectiveCamera()
 const to=new T.Vector3(),from=new T.Vector3()
 let person,address,parcel,shadow,exchange
 function remove(){
   if(!person)return
   parcel.material.dispose();shadow.material.dispose()
   person.dispose()
   person=address=exchange=parcel=shadow=null
 }
 function wait(site){
   if(!site?.receiver||site===address)return
   remove()
   address=site
   const [shirt,trousers,skin]=clothes[site.index%clothes.length]
   person=villager({skin,shirt,trousers,hair:'#271e1c',wear:'casual',
     beard:site.index%3===1?'#352522':null,sleeves:'short'})
   const {x,z}=site.receiver
   const group=person.group
   group.name='Waiting customer'
   group.position.set(x,height(x,z)+.122,z)
   parcel=paperBag();parcel.visible=false
   shadow=new T.Mesh(new T.CircleGeometry(.44,18),new T.MeshBasicMaterial({
     color:0x1b1511,transparent:true,opacity:.25,depthWrite:false
   }))
   shadow.rotation.x=-Math.PI/2;shadow.scale.y=.63
   group.add(shadow,parcel)
   scene.add(group)
 }
 function handoff(state,elapsed){
   const {job,p}=state
   const site=job.offer.legs[job.index-1]?.site
   if(!site?.receiver)return
   wait(site)
   const root=person.group
   root.rotation.y=Math.atan2(root.position.x-p.x,root.position.z-p.z)
   from.set(p.x,height(p.x,p.z)+1.14,p.z)
   root.worldToLocal(from)
   from.z=Math.min(-.67,from.z+.32)
   exchange={start:elapsed,x:p.x,z:p.z,exit:null,receiving:true,angle:person.right.pivot.rotation.clone(),
     elbow:person.right.lower.rotation.clone(),still:Math.abs(p.v)<=1.4,framed:false}
 }
 function update(state,elapsed,leg){
   if(!state){if(person)person.group.visible=false;return}
   const {p}=state
   // Keep the previous customer long enough to acknowledge the handover even
   // when the job has ended or routing has advanced to a second home.
   if(exchange&&gap(p,address.receiver)>17)remove()
   if(!exchange){
     const site=leg?.site
     if(leg?.pickup||!site?.receiver||gap(p,site.receiver)>68){remove();return}
     wait(site)
   }
   const group=person.group,reduced=state.options?.reduceMotion
   group.visible=true
   if(!exchange){
     group.rotation.y=Math.atan2(group.position.x-p.x,group.position.z-p.z)
     person.update(reduced?0:elapsed,!reduced&&gap(p,address.receiver)<28?1:0)
     return
   }
   const time=elapsed-exchange.start
   exchange.receiving=time<2.15&&gap(p,exchange)<1.5
   const reach=reduced?1:ease(time,.02,.58)
   const relax=reduced?1:ease(time,.95,1.84)
   const {pivot,lower}=person.right
   person.update(reduced?0:elapsed,0)
   pivot.rotation.set(T.MathUtils.lerp(exchange.angle.x,1.02-.99*relax,reach),0,T.MathUtils.lerp(exchange.angle.z,.11+.11*relax,reach))
   lower.rotation.set(T.MathUtils.lerp(exchange.elbow.x,.61-.43*relax,reach),0,exchange.elbow.z*(1-reach))
   // Compute the palm in the same model frame as the parcel. Keep the bag
   // upright under gravity as the elbow bends and then lowers.
   to.set(0,-.305,-.018)
   lower.localToWorld(to);group.worldToLocal(to)
   const caught=reduced?1:ease(time,.19,.79)
   parcel.visible=time>.17||reduced
   parcel.position.lerpVectors(from,to,caught)
   parcel.position.y+=Math.sin(caught*Math.PI)*.12
   parcel.rotation.z=reduced?0:Math.sin((time-.72)*6.2)*.1*(1-ease(time,1.45,2.21))
 }
 function frameShot(state,camera){
   const q=person.group.position
   const {p}=state
   const distance=Math.max(.01,Math.hypot(p.x-q.x,p.z-q.z))
   const dx=(p.x-q.x)/distance,dz=(p.z-q.z)/distance
   const side=dz*(camera.position.x-q.x)-dx*(camera.position.z-q.z)>0?1:-1
   const center=Math.min(distance*.43,1.27)
   const d=Math.max(2.42,Math.min(4.5,2.1+distance*.41))
   // Prefer the road side of the interaction and avoid walls and parked cars.
   for(const s of [side,-side]){
     const x=q.x+dx*(center+.96)+dz*d*s,z=q.z+dz*(center+.96)-dx*d*s
     if(state.habitat?.blocked(x,z,.36)||state.obstacle?.(x,z))continue
     target.position.set(x,Math.max(q.y,height(x,z))+1.46,z)
     target.lookAt(q.x+dx*center,q.y+.99,q.z+dz*center)
     return true
   }
   return false
 }
 function shot(state,elapsed,camera){
   if(!exchange?.still||state.options?.reduceMotion)return camera
   const time=elapsed-exchange.start
   if(time>=2.15||gap(state.p,exchange)>2)return camera
   if(!exchange.framed){
     if(!frameShot(state,camera)){exchange.still=false;return camera}
     exchange.framed=true
   }
   if(exchange.exit===null&&Math.abs(state.p.v)>1.5)exchange.exit=time
   const release=exchange.exit===null?1:1-ease(time-exchange.exit,0,.2)
   const amount=ease(time,0,.41)*(1-ease(time,1.62,2.15))*release
   if(!amount)return camera
   closeUp.copy(camera,false)
   closeUp.position.lerp(target.position,amount)
   closeUp.quaternion.slerp(target.quaternion,amount)
   closeUp.fov=T.MathUtils.lerp(camera.fov,46,amount)
   closeUp.updateProjectionMatrix()
   return closeUp
 }
 return {update,handoff,shot,dispose:remove,get curb(){return address?.receiver},get receiving(){return !!exchange?.receiving}}
}
