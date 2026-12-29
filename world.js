import * as T from 'three'
import {courierCase} from './courierCase.js'
import {createDeliveryGuides} from './deliveryGuides.js'
import {bikeDamage,damageVisual} from './damage.js'
import {ShadowMesh} from 'three/addons/objects/ShadowMesh.js'
import {places,height,opponents,trackY,sites} from './data'
import {buildTrack} from './track'
import {terrain} from './terrain'
import {bike as standardBike,helmetEye} from './bike'
import {realBike} from './superbike'
import {createDismount} from './dismount'
import {fitting} from './fitting'
import {countryside} from './countryside'
import {occupied} from './streets'
import {graphics,resolution,pose} from './graphics.js'
import {styleWheels} from './equipment.js'
import {createRaceCamera} from './raceCamera.js'
export function bike(...args){return realBike(...args)||standardBike(...args)}
import {buildCity} from './city'
import {createInteriors} from './interiors'
import {effects} from './effects'
import {villageVisibility} from './visibility.js'
import panorama from './horizon.png'
export const horizon=new T.TextureLoader().load(panorama)
horizon.mapping=T.EquirectangularReflectionMapping
horizon.colorSpace=T.SRGBColorSpace
const {sin,cos,PI}=Math
export function createWorld(blocks,settings){
 const renderer=graphics(),scene=new T.Scene(),cam=new T.PerspectiveCamera(63,1,.065,1350)
 const chase=createRaceCamera()
 const roadHeight=(x,z)=>height(x,z)+(z<-550?.169:x>285?.13:.105)
 const delivery=createDeliveryGuides(scene,null,roadHeight,(ar,en)=>settings.lang==='en'?en:ar)
 const canvas=renderer.domElement
 canvas.style.touchAction='none'
 let orbit=0,drag=null,lift=0,fittingRoom,rotation=0
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||document.body.classList.contains('inseries'))return
   drag={x:e.clientX,y:e.clientY}
   canvas.setPointerCapture(e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{
   if(!drag)return
   if(document.querySelector('dialog[open][data-panel="shop"]')){
     rotation+=(e.clientX-drag.x)*.014
     drag.x=e.clientX
     return
   }
   orbit-=(e.clientX-drag.x)*.009
   lift=Math.min(2.5,Math.max(-.5,lift+(e.clientY-drag.y)*.008))
   drag.x=e.clientX;drag.y=e.clientY
 })
 canvas.addEventListener('lostpointercapture',()=>{drag=null;orbit=Math.atan2(sin(orbit),cos(orbit))})
 function resize(){chase.resize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
 window.addEventListener('resize',resize);resize()
 scene.background=horizon;scene.environment=horizon;scene.environmentIntensity=.78
 scene.backgroundRotation.y=-.42;scene.environmentRotation.y=-.42
 scene.fog=new T.FogExp2(0xf1c6a6,.00225)
 scene.add(new T.HemisphereLight(0xfff7ff,0xb1bad2,.94))
 const interiors=createInteriors(renderer,bike)
 const sun=new T.DirectionalLight(0xffdeb3,3.25);sun.position.set(-250,255,218);scene.add(sun)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(settings.graphics===0?1024:settings.graphics===1?2048:3072)
 Object.assign(sun.shadow.camera,{left:-310,right:310,top:310,bottom:-310,near:1,far:880})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.12
 sun.shadow.autoUpdate=false
 sun.shadow.needsUpdate=true
 const labels=[]
 let seed=531
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const dismount=createDismount(scene)
 const sunRay=new T.Vector4(...sun.position.toArray(),0)
 const ground=new T.Plane()
 const silhouette=new T.Group()
 scene.add(silhouette)
 function projectBike(bike){
   silhouette.children.forEach(o=>o.material.dispose())
   silhouette.clear()
   bike.traverse(m=>{
     m.castShadow=false
     if(!m.isMesh||m.material.transparent||m.material.isMeshBasicMaterial)return
     const shade=new ShadowMesh(m)
     // Share the rider's bike-space pose with the stencil projection.
     if(m.isSkinnedMesh)Object.assign(shade,{isSkinnedMesh:true,skeleton:m.skeleton,
       bindMatrix:m.bindMatrix,bindMatrixInverse:m.bindMatrixInverse})
     if(m.morphTargetInfluences)shade.morphTargetInfluences=m.morphTargetInfluences
     shade.material.color.set(0x161326)
     shade.material.opacity=.31
     silhouette.add(shade)
   })
 }
 const setSeason=countryside(scene,blocks)
 const animateCity=buildCity(scene,blocks,bike)
 const updateEffects=effects(scene)
 const updateTrail=terrain(scene,rand)
 const animateTrack=buildTrack(scene,blocks)
 const prepare=villageVisibility(scene)
 function drawVillage(camera,save,tour=false){
   updateTrail(camera.position.x,camera.position.z,save.graphics)
   prepare(camera,save.graphics,tour)
   renderer.render(scene,camera)
 }
 function label(text,x,y,z){
 const el=document.createElement('canvas');el.width=512;el.height=112
 const ctx=el.getContext('2d');ctx.fillStyle='#101c30';ctx.fillRect(0,0,512,112);ctx.fillStyle='#ff7721';ctx.fillRect(0,102,512,10);ctx.font='900 52px Cairo';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(text,256,70)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
 const sprite=new T.Sprite(new T.SpriteMaterial({map}));sprite.position.set(x,y,z);sprite.scale.set(12,2.63,1);scene.add(sprite);labels.push(sprite)
 }
 for(const [name,x,z,key] of places)if(['trail','peak'].includes(key))label(name,x+7,height(x,z)+6,z+6)
 const element=document.createElement('canvas')
 element.width=element.height=128
 const brush=element.getContext('2d')
 const shade=brush.createRadialGradient(64,64,6,64,64,64)
 shade.addColorStop(0,'#090511c9');shade.addColorStop(.55,'#09061292');shade.addColorStop(1,'#06041200')
 brush.fillStyle=shade;brush.fillRect(0,0,128,128)
 const shadow=new T.Mesh(new T.PlaneGeometry(1.63,3.2).rotateX(-PI/2),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(element),depthWrite:false}))
 const target=new T.Mesh(new T.TorusGeometry(4,.16,8,36),new T.MeshBasicMaterial({color:0xffb316}))
 target.rotation.x=PI/2
 scene.add(shadow,target)
 const arch=new T.Group()
 const gold=new T.MeshBasicMaterial({color:0xffb316})
 const arrow=new T.Shape()
 arrow.moveTo(-.78,-.34);arrow.lineTo(0,.5);arrow.lineTo(.78,-.34)
 arrow.lineTo(.78,-.66);arrow.lineTo(0,.05);arrow.lineTo(-.78,-.66)
 const guides=new T.InstancedMesh(new T.ShapeGeometry(arrow).rotateX(-PI/2),gold,10)
 guides.frustumCulled=false
 scene.add(guides)
 const marker=new T.Object3D()
 function guidance(path){
   guides.count=0
   if(!path)return
   let d=6
   for(let i=1;i<path.length&&guides.count<10;i++){
     const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,l=Math.hypot(dx,dz)
     if(l<.01)continue
     const yaw=Math.atan2(-dx,-dz)
     while(d<l&&guides.count<10){
       const X=x+dx*d/l,Z=z+dz*d/l
       marker.position.set(X,height(X,Z)+.25,Z)
       marker.rotation.set(Math.atan(height(X+dx/l,Z+dz/l)-height(X,Z)),yaw,0,'YXZ')
       marker.updateMatrix()
       guides.setMatrixAt(guides.count++,marker.matrix)
       d+=7
     }
     d-=l
   }
   guides.instanceMatrix.needsUpdate=true
 }
 for(const s of [-1,1]){
   const post=new T.Mesh(new T.BoxGeometry(.2,4,.2),gold)
   post.position.set(s*10,2,0);arch.add(post)
 }
 scene.add(arch)
 const rivals=opponents.map(r=>{
   const model=bike(r.bike,r.color,r.helmet,r.suit,{simple:true})
   scene.add(model.g)
   return model
 })
 let current,signature,viewpoint,wear
 // Index static building and barrier bounds once for camera and rider queries.
 const cells=new Map()
 for(const obj of blocks){
   for(let u=Math.floor((obj.x-obj.w)/24);u<=Math.floor((obj.x+obj.w)/24);u++)
   for(let v=Math.floor((obj.z-obj.d)/24);v<=Math.floor((obj.z+obj.d)/24);v++){
     const key=u*1024+v
     if(!cells.has(key))cells.set(key,[])
     cells.get(key).push(obj)
   }
 }
 function obstacle(x,z){return cells.get(Math.floor(x/24)*1024+Math.floor(z/24))?.find(o=>occupied(o,x,z))}
 function blocked(x,z){return !!obstacle(x,z)}
 const bounds={height,occupied:blocked}
 function render(p,save,time,dt){
 resolution(save,dt)
 setSeason(save.season,save.reduceMotion?0:time)
 const tourView=p.tour?p.viewpoint:-1
 if(viewpoint!==tourView){orbit=lift=0;viewpoint=tourView}
 const {x,z,a,v,boost,fall,goal,race}=p,groundY=height(x,z)+(z<-550?.169:x>285?.13:.105),y=groundY+p.airHeight,config=[save.id,save.colors[save.id],save.helmet,save.suit]
 const walking=p.entry&&p.entry.approach<=0
 const next=config.join()+!!walking+save.wheels[save.id]
 if(signature!==next){
 wear?.dispose()
 if(current){scene.remove(current.g);current.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
 current=bike(...config,{rider:!walking});styleWheels(current,save.id,save);signature=next;scene.add(current.g)
 wear=damageVisual(current)
 // Only static objects belong in the village shadow map. Moving wheels
 // and rider project onto the local grade with a single stencil layer.
 projectBike(current.g)
 }
 const {g,flames}=current
 g.position.set(x,y,z)
 const grade=Math.atan((height(x-sin(a),z-cos(a))-height(x+sin(a),z+cos(a)))/2)
 const pitch=p.entry||p.fall?grade:p.pitch
 pose(current,{...p,pitch})
 wear.update(race?0:bikeDamage(save),save.reduceMotion?0:time)
 courierCase(current,goal?.job)
 if(fall){g.rotation.z=1.42;g.position.y+=.21}
 const eye=helmetEye(current,save.camera===3&&!p.entry&&!p.tour&&!fall)
 shadow.position.set(x-.48*sin(a),groundY-.01+.48*grade,z-.48*cos(a));shadow.rotation.set(grade,a,0,'YXZ')
 shadow.material.opacity=1/(1+p.airHeight)

 flames.forEach(o=>{
   o.visible=!p.electric&&!fall&&(boost||p.shift>.01&&v>8||Math.abs(v)>20&&p.gas)
   o.scale.y=(boost?.88:p.shift?.42:.15)*(.67+Math.random()*.65)
   o.material.color.set(boost?0x59cdff:0xff6a0c)
   o.position.copy(o.userData.origin);o.position.z+=o.scale.y*.48;o.position.y+=o.scale.y*.15
 })
 animateCity(time,p.tour?{x:sites.mosque[0],z:sites.mosque[1]}:p,save.graphics)
 updateEffects(p,time,dt,current,save)
 silhouette.visible=save.quality>=1&&!p.tour&&!fall
 if(silhouette.visible){
   g.updateMatrixWorld(true)
   const normal=ground.normal.set(height(x-.5,z)-height(x+.5,z),1,height(x,z-.5)-height(x,z+.5)).normalize()
   ground.constant=-(normal.x*x+normal.y*(groundY-.002)+normal.z*z)
   for(const shade of silhouette.children)shade.update(ground,sunRay)
 }
 if(!goal?.job||p.entry||p.fall||p.tour)delivery.update(null,time,cam)
 guidance(!goal?.job&&!p.entry&&!p.fall&&p.route?.points)
 scene.fog.density=p.tour?.00122:.00225
 cam.near=p.tour?(viewpoint===1?.6:6):.065
 if(p.tour){
   if(viewpoint===1){
     const [X,Z]=sites.mosque,Y=height(X,Z),t=orbit-1.27
     const r=cam.aspect<1?Math.max(35,18.6/cam.aspect):30
     cam.position.set(X+sin(t)*r,Y+12+lift*7,Z+cos(t)*r)
     cam.lookAt(X,Y+11,Z)
     cam.fov=cam.aspect<1?82:61
   }else if(viewpoint===2){
     cam.position.set(-367+sin(orbit)*235,104+lift*31,15+cos(orbit)*235)
     cam.lookAt(-367,height(-367,15),15)
     cam.fov=60
   }else{
     const t=p.tour*.072+orbit,rad=258+58*cos(t*1.6)
     cam.position.set(20+sin(t)*rad,151+62*cos(t*1.32)+lift*35,30+cos(t)*rad)
     cam.lookAt(18,4,30)
     cam.fov=57
   }
   cam.updateProjectionMatrix()
   drawVillage(cam,save,true)
   return
 }
 rivals.forEach((model,i)=>{
   model.g.visible=!!race
   if(!race)return
   const r=race.racers[i+1]
   model.g.visible=r.finish==null
   model.g.position.set(r.x,r.y+.115,r.z)
   pose(model,r)
 })
 target.visible=!!goal&&!race&&!goal.job
 arch.visible=!!race
 if(race){arch.position.set(goal.x,trackY+.1,goal.z);arch.rotation.y=goal.a}
 if(goal)target.position.set(goal.x,height(goal.x,goal.z)+.38,goal.z)
 animateTrack(time,p)
 labels.forEach(o=>{
 const dist=o.position.distanceTo(g.position)
 o.visible=dist<105&&!race
 const scale=Math.min(1,dist/29)
 o.scale.set(12*scale,2.63*scale,1)
 })
 const transition=dismount(current,save,p,p.entry?.door,walking?p.entry.elapsed:-1,p.entry?.reverse)
 if(transition){
   cam.position.copy(transition.eye)
   cam.lookAt(transition.look);cam.fov=cam.aspect<.95?61:44
   cam.updateProjectionMatrix();drawVillage(cam,save)
   return
 }
 if(!drag){orbit*=Math.exp(-dt*6);lift*=Math.exp(-dt*6)}
 if(!fall){
   const camera=chase.update({...p,y,pitch,orbit,lift,eye},save,dt,bounds)
   if(goal?.job)delivery.update({p,job:goal.job,goal,route:p.route,options:save},time,camera)
   drawVillage(camera,save)
   return
 }
 chase.reset()
 let best=0,yaw=a
 for(const angle of [-.46,0,.55,-1.3,1.2,Math.PI]){
   let d=.3
   for(;d<7.6;d+=.4)if(blocked(x+sin(a+angle)*d,z+cos(a+angle)*d))break
   if(d>best){best=d;yaw=a+angle}
 }
 const back=Math.max(2,best-.45)
 cam.position.set(x+sin(yaw)*back,y+3.8-pitch*back,z+cos(yaw)*back)
 cam.position.y=Math.max(cam.position.y,height(cam.position.x,cam.position.z)+.62)
 cam.lookAt(x,y+.48,z)
 cam.fov=save.fov;cam.updateProjectionMatrix()
 drawVillage(cam,save)
 }
 render.blocked=blocked
 render.obstacle=obstacle
 render.inside=(mode,state,save,time,dt)=>{
   resolution(save)
   interiors.render(mode,state,save,time,dt)
 }
 render.fitting=(save,time)=>{
   resolution(save)
   fittingRoom??=fitting(horizon)
   fittingRoom.render(renderer,save,time,rotation)
 }
 return render
}
