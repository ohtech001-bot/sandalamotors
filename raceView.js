import * as T from 'three'
import {createRideLens} from './rideLens.js'
import {graphics,resolution,pose} from './graphics.js'
import {styleWheels} from './equipment.js'
import {opponents} from './data.js'
import {createVenue} from './venue.js'
import {visorRain} from './atmosphere.js'
import {tyreEffects,patrolKit,patrolGlow} from './raceEffects.js'
import {bike,horizon} from './world.js'
import {helmetEye} from './bike.js'
import {createRaceCamera} from './raceCamera.js'
import {frameAt,replayAt,gateDistance,bonusLane,tween} from './competition.js'

function softMap(){
 const board=document.createElement('canvas')
 board.width=board.height=96
 const c=board.getContext('2d'),g=c.createRadialGradient(48,48,1,48,48,48)
 g.addColorStop(0,'#ffffff');g.addColorStop(.46,'#ffffff89');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,96,96)
 return new T.CanvasTexture(board)
}
export function createRaceView(run,save,ghost){
 const {track,config}=run,renderer=graphics(),camera=createRaceCamera()
 resolution(save)
 const venue=createVenue(track,{quality:save.quality,env:horizon}),{scene}=venue
 const fx=new T.Group(),soft=softMap(),low=save.graphics===0
 scene.add(fx)
 const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 const sprite=(color,add=false)=>{
   const m=new T.Sprite(new T.SpriteMaterial({color,map:soft,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}))
   fx.add(m)
   return m
 }
 const patrol=config.mode==='chase'
 const reflected=patrol?patrolGlow(fx):null
 const palette=[...opponents,
   {color:'#b9da31',helmet:1,suit:4},{color:'#b569e2',helmet:0,suit:7},
   {color:'#41a1ff',helmet:3,suit:5},{color:'#ebf4fe',helmet:2,suit:7},{color:'#f459ad',helmet:1,suit:6}]
 const models=run.racers.map(({id,grid},i)=>{
   const rival=patrol?{color:'#f5f9ff',helmet:1,suit:4}:palette[((grid??i)+palette.length-1)%palette.length]
   const model=i?bike(id,rival.color,rival.helmet,rival.suit,{simple:true}):bike(id,save.colors[id],save.helmet,save.suit)
   if(!i)styleWheels(model,id,save)
   if(i&&patrol)model.beacons=patrolKit(model,sprite)
   model.g.traverse(o=>{o.castShadow=false})
   model.shade=new T.Mesh(plane,new T.MeshBasicMaterial({map:soft,color:0x090511,transparent:true,depthWrite:false}))
   model.shade.scale.set(1.94,1,3.52)
   model.brake=sprite(0xff1f00,true)
   model.state={}
   fx.add(model.g,model.shade)
   return model
 })
 let phantom
 if(ghost){
   phantom=bike(config.id,0x43e9ff,1,7,{simple:true})
   const blue=new T.MeshBasicMaterial({color:0x25dbff,transparent:true,opacity:.23,depthWrite:false})
   phantom.g.traverse(o=>{
     if(o.isMesh){o.material.dispose();o.material=blue;o.castShadow=false}
   })
   for(const f of phantom.flames)f.visible=false
   fx.add(phantom.g)
 }
 const rain=config.weather==='rain',cycle=config.weather==='cycle'
 const night=config.weather==='night'||track.id===4
 const head=new T.SpotLight(0xe2f2ff,night?268:rain?178:55,36,.49,.77,1.6)
 head.visible=!low||night||rain||cycle
 fx.add(head,head.target)
 const lens=createRideLens(renderer,venue.sunlight,head)
 const brakeGlow=new T.PointLight(0xff2506,0,2.6,1.8)
 if(!low)fx.add(brakeGlow)
 const drops=rain?visorRain(fx,low,Math.random):null
 const wake=tyreEffects(fx,plane,track,models.length,low,rain)
 function draw(alpha,dt,replay=null){
   const playback=replay!==null,time=playback?replay:run.time
   resolution(save,dt)
   camera.resize(innerWidth,innerHeight)
   const p=playback?replayAt(run,time):tween(run.player,alpha,models[0].state)
   if(!p)return
   const clock=time+3-run.wait
   const phase=save.reduceMotion?0:Math.sin(clock*7.55)
   let nearest=Infinity
   if(drops)drops(clock,p.v,save.reduceMotion?0:renderer.domElement.height)
   venue.update({time:clock,dt,player:p,reduceMotion:save.reduceMotion,countdown:run.wait,weather:config.weather,
     gate:playback||run.done?null:gateDistance(run),gateOffset:bonusLane(run)})
   wake.begin(time)
   p.clearance=0
   for(let i=0;i<models.length;i++){
     const model=models[i],r=i?(playback?replayAt(run,time,i):tween(run.racers[i],alpha,model.state)):p
     const gap=r&&r.finish==null?Math.hypot(r.x-p.x,r.z-p.z):Infinity
     if(i)nearest=Math.min(nearest,gap)
     const visible=!i||gap<(low?90:210)
     const {g,shade,brake}=model
     g.visible=brake.visible=shade.visible=visible
     if(!visible)continue
     // Keep the player in sight as another rider crosses the camera boom.
     if(i&&gap<9&&!playback&&save.camera!==3){
       const dx=r.x-p.x,dz=r.z-p.z
       const along=dx*Math.sin(p.a)+dz*Math.cos(p.a)
       const across=Math.abs(dx*Math.cos(p.a)-dz*Math.sin(p.a))
       const smooth=T.MathUtils.smoothstep
       const near=smooth(along,-.2,1.4)*(1-smooth(along,5,9))
       p.clearance=Math.max(p.clearance,near*(1-smooth(across,1.7,3.3)))
     }
     g.position.set(r.x,r.y+.023,r.z);pose(model,r)
     model.beacons?.(phase)
     wake.emit(i,r,save.reduceMotion)
     if(!i)p.eye=helmetEye(model,!playback&&save.camera===3)
     const surfacePitch=r.airHeight>.01?Math.atan(track.at(r.s+1,r.offset).y-track.at(r.s,r.offset).y):r.pitch
     shade.position.set(r.x-.56*Math.sin(r.a),r.y-r.airHeight+.04+.56*surfacePitch,r.z-.56*Math.cos(r.a))
     shade.rotation.set(surfacePitch,r.a,0,'YXZ')
     shade.material.opacity=.94/(1+r.airHeight)
     if(model.tail.position.y>0)g.localToWorld(brake.position.copy(model.tail.position))
     else{
       const lamp=model.tail.geometry
       if(!lamp.boundingSphere)lamp.computeBoundingSphere()
       g.localToWorld(brake.position.copy(lamp.boundingSphere.center))
     }
     if(!i&&!low){
       brakeGlow.position.copy(brake.position)
       brakeGlow.position.x+=Math.sin(r.a)*.24
       brakeGlow.position.z+=Math.cos(r.a)*.24
       brakeGlow.intensity=r.brake?.8:night||rain?.19:.08
     }
     brake.scale.set(r.brake?.53:.32,r.brake?.26:.15,1)
     brake.material.opacity=r.brake?.52:.25
     model.tail.material.color.setScalar(r.brake?2.8:1)
     for(const flame of model.flames){
       flame.visible=!r.electric&&(r.boost||r.shift>.01&&r.v>8)
       if(!flame.visible)continue
       flame.scale.y=(r.boost?.86:.39)*(.79+Math.sin(time*55)*.17)
       flame.material.color.set(r.boost?0x62baff:0xff630d)
       flame.position.copy(flame.userData.origin);flame.position.z+=flame.scale.y*.5
     }
   }
   if(reflected)reflected(p,phase,playback?Math.max(0,1-nearest/20):run.proximity||0)
   if(phantom){
     const q=!playback&&frameAt(ghost,time,track)
     phantom.g.visible=!!q&&Math.hypot(q.x-p.x,q.z-p.z)>1.35
     if(phantom.g.visible){phantom.g.position.set(q.x,q.y+.02,q.z);pose(phantom,q)}
   }
   if(cycle)head.intensity=55+220*(1-T.MathUtils.smoothstep(scene.environmentIntensity,.31,.68))
   models[0].g.localToWorld(head.position.set(0,1.07,-1.45))
   const heading=p.a+(p.steer||0)*.085
   head.target.position.set(p.x-11*Math.sin(heading),p.y-.4+11*(p.pitch+p.tilt),p.z-11*Math.cos(heading))
   const intro=run.wait>1.4&&!save.reduceMotion
   if(intro)p.orbit=(run.wait-1.4)*.65
   else p.orbit=0
   const activeCamera=camera.update(p,playback?{...save,camera:4}:save,dt,track)
   venue.reflect(renderer,activeCamera,p,dt,save.graphics)
   lens.draw(scene,activeCamera,models[0].g.position,p.v,dt,save,config.weather,playback||intro)
 }
 function dispose(){
   const items=new Set()
   fx.traverse(o=>{
     if(o.isInstancedMesh)items.add(o)
     if(o.geometry&&!o.isSprite)items.add(o.geometry)
     if(o.material)items.add(o.material)
   })
   items.forEach(item=>item.dispose())
   fx.removeFromParent();soft.dispose();lens.dispose();venue.dispose()
   renderer.renderLists.dispose()
 }
 return {draw,dispose,reset(){camera.reset();lens.reset()}}
}
