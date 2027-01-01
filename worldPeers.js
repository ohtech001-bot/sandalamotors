import * as T from 'three'
import {bike} from './world.js'
import {bikes} from './data.js'
import {pose} from './graphics.js'
import {createMarketModel,updateMarketModel} from './marketModels.js'
import {walkingRider} from './dismount.js'
import {greetings} from './worldLink.js'

// Other players in the village. The nearest few get the same motorcycles,
// cars and walking rider as the local player; the rest stay on the map.
const shown=5,reach=190,tau=Math.PI*2
const turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
function label(){
 const canvas=document.createElement('canvas');canvas.width=384;canvas.height=128
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,fog:false,toneMapped:false}))
 sprite.center.set(.5,0);sprite.renderOrder=12
 let text=''
 return {sprite,write(name,greeting){
   const key=name+'|'+greeting
   if(key===text)return
   text=key
   const c=canvas.getContext('2d')
   c.clearRect(0,0,384,128);c.textAlign='center';c.textBaseline='middle'
   const plate=(copy,y,h,font,back,ink)=>{
     c.font=font
     const w=Math.min(376,c.measureText(copy).width+38)
     c.fillStyle=back;c.beginPath();c.roundRect(192-w/2,y-h/2,w,h,h*.34);c.fill()
     c.fillStyle=ink;c.fillText(copy,192,y+1,w-20)
   }
   if(greeting)plate(greeting,33,58,'900 35px Cairo,Arial','#fff6e4f2','#14202f')
   plate(name,97,46,'800 29px Cairo,Arial','#0b1a2ad9','#c9f5ee')
   texture.needsUpdate=true
 },dispose(){texture.dispose();sprite.material.dispose();sprite.removeFromParent()}}
}
function release(group){
 const materials=new Set()
 group.traverse(o=>{
   if(!o.isMesh)return
   o.geometry.dispose()
   for(const m of [o.material].flat())materials.add(m)
 })
 for(const m of materials)m.dispose()
 group.removeFromParent()
}
export function createPeers({scene,link,ground,english=()=>false}){
 const figures=new Map(),eye=new T.Vector3()
 let order=[],sortAt=0
 function dress(f,p){
   const look=[p.k,p.c,p.h,p.u].join()
   if(f.look===look)return
   f.look=look
   if(f.model)release(f.model.g)
   f.model=null
   f.save={id:typeof p.k==='number'&&bikes[p.k]?p.k:0,helmet:p.h,suit:p.u,colors:{}}
   if(p.c!=null)f.save.colors[f.save.id]=p.c
   if(typeof p.k==='string')f.model={g:createMarketModel(p.k,p.c??undefined,true,{helmet:p.h,suit:p.u}),market:true}
   else if(p.k!=null&&bikes[p.k]){
     f.model=bike(p.k,p.c??undefined,p.h,p.u,{})
     for(const flame of f.model.flames||[])flame.visible=false
   }
   if(f.model){f.model.g.traverse(o=>{o.castShadow=false});scene.add(f.model.g)}
 }
 function drop(id){
   const f=figures.get(id)
   if(!f)return
   if(f.model)release(f.model.g)
   f.walker?.dispose();f.tag.dispose();figures.delete(id)
 }
 function update(me,camera,dt){
   if(!link.peers.size&&!figures.size)return
   const now=performance.now()
   if(now>sortAt){
     sortAt=now+400
     order=[...link.peers.values()].map(p=>({i:p.i,d:Math.hypot(p.x-me.x,p.z-me.z)}))
       .filter(p=>p.d<reach).sort((a,b)=>a.d-b.d).slice(0,shown).map(p=>p.i)
     for(const id of [...figures.keys()])if(!order.includes(id)||!link.peers.has(id))drop(id)
   }
   for(const id of order){
     const p=link.peers.get(id)
     if(!p){drop(id);continue}
     let f=figures.get(id)
     if(!f){
       f={x:p.x,z:p.z,a:p.a,v:p.v,l:0,t:0,distance:0,tag:label()}
       scene.add(f.tag.sprite);figures.set(id,f)
     }
     dress(f,p)
     // Messages arrive a few times a second. Carry on along the last known
     // heading between them and blend the correction in.
     const age=Math.min(1.1,(now-p.at)/1000)
     const x=p.x-Math.sin(p.a)*p.v*age,z=p.z-Math.cos(p.a)*p.v*age
     const away=Math.hypot(x-f.x,z-f.z),k=away>22?1:1-Math.exp(-dt*7)
     f.x+=(x-f.x)*k;f.z+=(z-f.z)*k;f.a+=turn(f.a,p.a)*(away>22?1:1-Math.exp(-dt*8));f.a%=tau
     f.v+=(p.v-f.v)*(1-Math.exp(-dt*6));f.l+=(p.l-f.l)*(1-Math.exp(-dt*7));f.t+=(p.t-f.t)*(1-Math.exp(-dt*9))
     if(Math.abs(f.v)<.04&&!p.v)f.v=0
     f.distance+=f.v*dt
     const y=ground(f.x,f.z)+.032,riding=!p.f&&f.model
     if(f.model){
       const g=f.model.g
       // A parked vehicle is not transmitted, so a walker appears alone.
       g.visible=!!riding
       if(riding){
         g.position.set(f.x,y,f.z)
         if(f.model.market){
           g.rotation.set(0,f.a,0,'YXZ')
           updateMarketModel(g,{speed:f.v,steer:0,dt,rider:true})
         }else pose(f.model,{a:f.a,v:f.v,lean:f.l,tilt:f.t,distance:f.distance,steer:0})
       }
     }
     if(!riding){
       f.walker??=walkingRider(scene,ground)
       const q={x:f.x,z:f.z,a:f.a,walkVelocity:f.v,walkSpeed:Math.abs(f.v)}
       f.walker.update(f.model||{},f.save,q,q,2,dt)
     }else f.walker?.hide()
     const greeting=now-p.greeted<5200&&p.g>=0?greetings[p.g]:null
     f.tag.write(p.n,greeting?greeting[0]+' '+greeting[english()?2:1]:'')
     f.tag.sprite.position.set(f.x,y+(typeof p.k==='string'&&riding&&!f.model.g.userData.rider?1.85:2.02),f.z)
     const d=eye.copy(camera.position).distanceTo(f.tag.sprite.position)
     const size=Math.min(2.7,.62+d*.052)
     f.tag.sprite.scale.set(size*1.5,size*.5,1)
     f.tag.sprite.visible=d>1.2&&d<120
   }
 }
 return {update,dispose(){for(const id of [...figures.keys()])drop(id)},get count(){return figures.size}}
}
