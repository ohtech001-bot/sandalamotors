import * as T from 'three'
import {geo,height,crop} from './geo.js'
import {createNetwork,gap,onLine,pin} from './wayfinding.js'
import {itinerary,stepExplore,relocate,shopOrder} from './expedition.js'
import {createEarth} from './earth.js'
import {createHabitat} from './habitat.js'
import {createWayside} from './wayside.js'
import {localPlaces} from './localPlaces.js'
import {streetStops} from './streetStops.js'
import {createAtlas} from './atlas.js'
import {graphics,pose,resolution} from './graphics.js'
import {createRaceCamera} from './raceCamera.js'
import {bike} from './world.js'
import {helmetEye} from './bike.js'
import {bikeSpec,styleWheels} from './equipment.js'
import {bikes} from './data.js'
import {createCinema} from './pro/index.js'
import {createVillage} from './pro/village.js'
import {createStreet} from './pro/street.js'
import {createBirds} from './pro/birds.js'
import {rigRider} from './pro/rider.js'
import {createMissions} from './pro/missions.js'
import {createStage} from './pro/sound.js'
import {createWake} from './pro/wake.js'
import survey_ from './assets/geodata/streetview.json'
import './explorer.css'

const el=id=>document.getElementById(id)
const timeText=h=>String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor(h*60)%60).padStart(2,'0')
function solarHour(clock,season){
 const shift=({spring:.34,summer:.94,autumn:-.34,winter:-.94})[season]||0
 return clock==='17.7'?17.6+shift:clock==='6'?6.28-shift:+clock
}
export function createExplorer({save,toast,sync,meters,action,controls,sound,menu,clearKeys}){
 const t=(ar,en)=>save.lang==='en'?en:ar
 const profile=save.district??={season:'spring',weather:'clear',clock:'9',visits:[],completed:false}
 const options={...profile,graphics:save.graphics,hour:profile.clock==='live'?8:solarHour(profile.clock,profile.season),reduceMotion:save.reduceMotion}
 const scene=new T.Scene(),renderer=graphics(),cam=createRaceCamera()
 const net=createNetwork(geo)
 const village=createVillage(renderer,save.graphics)
 const habitat=createHabitat(scene,geo,height,crop,village.build)
 const busy=(x,z,r)=>habitat.sanctuary(x,z,r)||habitat.blocked(x,z,r)
 const route=itinerary(geo,net,height,busy,habitat.shops)
 const local=localPlaces(geo,net,habitat,route)
 const earth=createEarth(scene,options,habitat.shops,local)
 const stopScene=streetStops(scene,local,height,earth.lift)
 const wayside=createWayside(scene,geo,net,habitat,height,route.entries)
 const street=createStreet({scene,geo,net,habitat,height,route,stops:local,village,quality:save.graphics})
 const birds=createBirds({scene,geo,net,habitat,height,route})
 const cinema=createCinema({renderer,scene,geo,height})
 const p={x:0,z:0,a:0,v:0,distance:0,fall:0,gear:0,rpm:1200,fuel:100}
 const state={geo,p,net,habitat,height,lift:earth.lift,options,t,...route,local,toast,obstacle:(x,z)=>wayside.obstacle(x,z)||stopScene.blocked(x,z)||street.blocked(x,z),goal:null,route:null,trail:0,command,
   seen:id=>profile.visits.includes(id),
   setClimate(){
     if(options.clock!=='live')options.hour=solarHour(options.clock,options.season)
     for(const name of ['season','clock','weather'])profile[name]=options[name]
     sync()
   }}
 const atlas=createAtlas(state)
 const destinations=[...route.stops,...route.entries,...local]
 const zoomLabel=el('mapZoom').querySelector('b')
 zoomLabel.textContent='1×'
 const zoom=()=>{zoomLabel.textContent=atlas.cycle()+'×';atlas.mini(el('radar'))}
 const name=s=>t(s.ar,s.en)
 let model,rider,signature,credit=0,rewind=route.start,stamp=0,elapsed=0,carry=0,pad=0,recheck=0,lastAlert=-1
 let closeBy,arrival=0,drift=0,drag,orbit=0,lift=0,view
 const survey=new T.PerspectiveCamera(49,1,.2,1500)
 const overlook=el('overlook')
 const pickup=el('pickup')
 let orders=0
 function overview(site){
   clearKeys()
   cam.reset();orbit=lift=0
   const show=!!site
   document.body.classList.toggle('survey',show)
   overlook.hidden=!show
   el('skip').hidden=!show
   view=show?{site,yaw:-1.97,tilt:0}:null
   const shop=site?.kind==='storefront'
   overlook.classList.toggle('shopfront',shop)
   pickup.hidden=true;pickup.onclick=null
   if(!show)return
   el('skip').textContent=t('العودة للقيادة','Back to ride')
   const coords=pin(geo.origin,site.x,site.z)
   overlook.querySelector('b').textContent=name(site)
   overlook.querySelector('bdi').textContent=coords.lat.toFixed(5)+'° N   /   '+coords.lon.toFixed(5)+'° E'
   overlook.querySelector('small').textContent=site.kind==='entry'?
      t('تقاطع الطريق مع حدّ القرية · مشهد تقريبي','Road crossing of the village boundary · Illustrative view'):
      geo.landmarks.some(s=>s.id===site.id)?
      t('موقع من الخريطة · المبنى والمحيط تقديريان','Mapped site · Illustrative exterior'):
      t('مشهد من عالم اللعبة','Game viewpoint')
   document.querySelector('output').hidden=true
   if(site.local){
     view.yaw=0
     overlook.querySelector('small').textContent=site.kind==='bus'?
       t('موقف حافلة · تصميم تقريبي','Bus stop · Illustrative shelter'):
       t('موقع تقريبي · تصميم مستوحى من المشاتل','Approximate site · Illustrative nursery')
   }
   if(shop){
     const order=shopOrder(site,route.shops,net,orders)
     view.yaw=0
     overlook.querySelector('bdi').textContent=''
     overlook.querySelector('small').textContent=t('متجر في اللعبة','In-game store')
     if(order){
       const {dest,meters,coins}=order
       overlook.querySelector('small').textContent=t('توصيل إلى ','Deliver to ')+name(dest)+' · '+meters+t(' م',' m')
       pickup.textContent=t('استلم الطلب','Collect order')+'  +'+coins+' ϟ'
       pickup.hidden=false
       pickup.onclick=()=>{
         if(!view||view.site!==site)return
         clear();overview();orders++
         target(dest.stop,name(dest),dest,coins)
         sound.cue();toast(t('سلّم الطلب في ','Deliver to ')+name(dest))
       }
     }
   }
 }
 const canvas=renderer.domElement
 canvas.style.touchAction='none'
 const controller=new AbortController()
 const listen=(type,f)=>canvas.addEventListener(type,f,{signal:controller.signal})
 listen('pointerdown',e=>{
   if(e.button!==0)return
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
 })
 listen('pointermove',e=>{
   if(drag?.id!==e.pointerId)return
   if(view){
     view.yaw-=(e.clientX-drag.x)*.008
     view.tilt=Math.max(0,Math.min(1,view.tilt+(e.clientY-drag.y)*.006))
   }
   orbit-=(e.clientX-drag.x)*.008
   lift=Math.max(-.4,Math.min(2,lift+(e.clientY-drag.y)*.009))
   drag.x=e.clientX;drag.y=e.clientY
 })
 listen('lostpointercapture',()=>{drag=null})
 const ring=new T.Mesh(new T.TorusGeometry(1.96,.065,6,44),new T.MeshBasicMaterial({color:0xffc52f}))
 const arrow=new T.Mesh(new T.ConeGeometry(.32,.92,5).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x55edfc}))
 ring.visible=arrow.visible=false;scene.add(ring,arrow)
 function jump(point){
   clearKeys();relocate(p,point,height)
   rewind=point;carry=0;cam.reset();orbit=lift=0
   recheck=stamp=0;arrival=elapsed+.6
 }
 function reward(value,msg){
   save.cash+=value;sync();sound.cue()
   toast(msg+'  +'+value+' ϟ')
 }
 function identify(s){
   if(!s||s.local||s.kind==='storefront'||s.kind==='entry'||s.id==='pin'||state.seen(s.id))return
   profile.visits.push(s.id);sync()
   if(profile.visits.length===5)reward(150,t('مستكشف صندلة','Sandala explorer'))
   else if(route.stops.every(a=>state.seen(a.id)))reward(320,t('كل المحطات','All stops'))
   else toast(name(s)+'  ·  \u2066'+profile.visits.length+'/'+route.stops.length+'\u2069')
 }
 function clear(){
   state.goal=null;state.trail=0;state.route=null;ring.visible=arrow.visible=false
 }
 function target(dest,title,site,coins=0){
   state.goal={...dest,title,site,coins}
   state.route=net.route(p.x,p.z,dest)
   recheck=elapsed+.25;stamp=0
 }
 function command(key,site){
   if(key==='home'){action('home');return}
   if(key==='reset'){
     jump(rewind);toast(t('عدت إلى طريق آمن','Back on the road'));return
   }
   clear()
   if(key==='clear')return
   if(key==='jump'||key==='view'){
     jump(site.stop)
     if(site.id!=='pin')identify(site)
     if(key==='view')overview(site)
     return
   }
   if(key==='gps'){
     target(site.stop,name(site),site)
     toast(t('اتبع المسار الذهبي','Follow the gold route'));return
   }
 }
 function interact(){
   if(missions.interact())return
   const site=closeBy
   if(!site)return
   if(site.kind==='garage')action('garage')
   else if(site.kind==='race'){action('home');action('events')}
   else if(site.kind==='delivery'){
     clear()
     const goal=route.stops.find(s=>s.kind==='lookout')||route.stops[1]
     target(goal.stop,t('توصيل الطرد','Delivery'),goal,175)
     toast(t('سلّم الطرد عند ','Deliver to ')+name(goal))
   }else if(site.kind==='trail'){
     clear();state.trail=1;target(route.gates[1],t('درب الحقول','Field trail'))
     toast(t('اتبع الحلقات بالترتيب دون مؤقّت','Ride through each ring at your own pace'))
   }else overview(site)
 }
 const stage=createStage({save,geo,survey:survey_,route,bumps:street.bumps})
 const wake=createWake({height,bumps:street.bumps})
 const missions=createMissions({state,p,save,options,t,toast,reward,target,clear,jump,menu,route,geo,net,habitat,height,scene,renderer,sound,stage,bumps:street.bumps,getRider:()=>rider})
 function advance(){
   const q=state.goal
   if(!q)return
   if(!q.mission&&gap(p,q)<9){
     if(state.trail){
       state.trail++
       if(state.trail<route.gates.length)target(route.gates[state.trail],q.title)
       else{
         clear()
         const pay=profile.completed?65:230
         profile.completed=true;reward(pay,t('اكتمل درب الحقول','Field trail complete'))
       }
     }else{
       if(q.coins)reward(q.coins,t('تمّ تسليم الطرد','Parcel delivered'))
       else{identify(q.site);toast(t('وصلت إلى ','Arrived at ')+q.title)}
       clear()
     }
   }else if(elapsed>=recheck){
     state.route=net.route(p.x,p.z,q)
     recheck=elapsed+.28
   }
 }
 function hud(){
   meters(p)
   el('model').textContent=bikes[save.id].name
   el('hud').classList.remove('boosting')
   const surface=({sand:t('خارج الطريق','Off road'),gravel:t('حصى','Gravel'),dirt:t('تراب','Dirt'),wet:t('مبلّل','Wet road')})[p.surface]||t('أسفلت','Asphalt')
   el('road').textContent=t('صندلة','Sandala')+'  /  '+surface
   el('skytime').textContent=timeText(options.hour)
   closeBy=null
   let closest=18
   if(!state.goal)for(const s of destinations){
     const d=gap(s.stop,p)
     if(d<closest&&s.kind!=='start'){closeBy=s;closest=d}
     if(d<13&&elapsed>arrival&&!state.seen(s.id))identify(s)
   }
   if(!state.goal&&Math.abs(p.v)<3.5)for(const shop of route.shops){
     const d=gap(p,shop.stop)
     if(d<Math.min(closest,7.5)){closeBy=shop;closest=d}
   }
   el('action').textContent=closeBy?
     (closeBy.kind==='trail'?t('ابدأ درب الحقول','Ride field trail'):closeBy.kind==='storefront'?
       t('طلب من ','Order at ')+name(closeBy):
       (['race','delivery','garage'].includes(closeBy.kind)?'':t('شاهد ','View '))+name(closeBy))+
       (matchMedia('(pointer:coarse)').matches?'':'  E'):missions.prompt()
   const goal=state.goal
   const turn=state.route?.turn
   if(goal&&turn){
     const label=({left:t('يسارًا','Left'),right:t('يمينًا','Right'),circle:t('دوّار','Roundabout'),exit:t('مخرج','Exit')})[turn.type]
     const arrow=({left:'↰',right:'↱',circle:'↺',exit:'↗'})[turn.type]
     el('task').dataset.turn=arrow+' '+label+' · '+Math.round(turn.meters)+t(' م',' m')
   }else delete el('task').dataset.turn
   el('task').textContent=goal?goal.title+(state.trail?'  \u2066'+state.trail+'/'+(route.gates.length-1)+'\u2069':'')+'  ·  '+
    (state.route?Math.round(state.route.meters)+t(' م',' m'):t('عد إلى طريق متصل','Rejoin the road network')):''
   atlas.mini(el('radar'))
 }
 function releaseBike(){
   if(!model)return
   const materials=new Set()
   model.g.traverse(obj=>{
     if(!obj.isMesh)return
     obj.geometry.dispose()
     materials.add(obj.material)
   })
   for(const mat of materials)mat.dispose()
   rider?.dispose();model.g.removeFromParent()
 }
 function ride(dt,keys){
   const drive=controls.read(keys)
   const next=+drive.camera+2*(+drive.reset)+4*(+drive.pause),edge=next&~pad;pad=next
   if(edge&1)action('camera')
   if(edge&2)command('reset')
   if(edge&4){action('settings');return}
   const config=[save.id,save.colors[save.id],save.helmet,save.suit]
   const key=config.join()+save.wheels[save.id]+':'+(save.graphics>=2)
   if(key!==signature){
     releaseBike();model=bike(...config);styleWheels(model,save.id,save)
     signature=key;scene.add(model.g);rider=rigRider(model)
     model.g.traverse(o=>o.castShadow=save.graphics>=2&&o.isMesh&&!o.material.transparent)
   }
   const spec=bikeSpec(bikes[save.id],save.id,save)
   p.voice=bikes[save.id].pitch;p.electric=spec.electric
   state.weather=options.weather;state.simulation=save.simulation
   p.weather=options.weather;p.hour=options.hour;p.camera=save.camera
   options.graphics=save.graphics;options.reduceMotion=save.reduceMotion
   elapsed+=dt;carry+=view?0:dt
   if(options.clock==='live')options.hour=(options.hour+dt*.0267)%24
   const d=p.distance
   while(carry>=.01){
     carry-=.01
     const speed=Math.abs(p.v)
     const reason=stepExplore(state,drive,spec,.01)
     if(reason&&elapsed>=lastAlert+2.3){
       if(reason==='blocked'&&speed>3)sound.event('hit')
       toast(reason==='boundary'?t('وصلت إلى حدود الجولة','Exploration boundary'):
         reason==='quiet'?t('منطقة هادئة','Quiet zone'):t('ارجع للخلف أو اضغط R للاستعادة','Reverse or press R to recover'))
       lastAlert=elapsed
     }
   }
   credit+=p.distance-d;save.meters+=p.distance-d
   if(credit>=100){credit-=100;save.cash++;sync()}
   if(gap(p,rewind)>32&&elapsed>=drift&&route.safe(p.x,p.z)){
     const point=net.contact(p.x,p.z)
     if(point&&route.safe(point.x,point.z))rewind={x:point.x,z:point.z,a:p.a}
     drift=elapsed+.6
   }
   if(!view)advance()
   if(!view&&elapsed>=stamp){hud();stamp=elapsed+.065}
   const y=height(p.x,p.z)+p.airHeight+p.curbHeight+.032
   model.g.position.set(p.x,y,p.z);pose(model,p);rider?.update(p,dt,{still:save.reduceMotion})
   if(rider)model.g.rotation.z+=.045*rider.resting
   wake.update(p,dt,model,{wet:options.weather==='rain'?1:cinema.puddle(p.x,p.z),light:1.02-.9*habitat.night.value,still:save.reduceMotion,quality:options.graphics})
   model.tail.material.color.setScalar(p.brake?3:1)
   for(const flame of model.flames){
     flame.visible=!p.electric&&p.shift>.01&&p.v>9
     flame.scale.y=.28;flame.position.copy(flame.userData.origin);flame.position.z+=.13
   }
   if(!drag){orbit*=Math.exp(-dt*6);lift*=Math.exp(-dt*6)}
   const eye=helmetEye(model,save.camera===3)
   cam.resize(innerWidth,innerHeight)
   let camera
   model.g.visible=view?.site.kind!=='storefront'&&!view?.site.local
   if(view?.site.local&&view.site.decor){
     const {x,z,nx,nz,width}=view.site.decor
     const offset=Math.sin(view.yaw)*2.9+1.45
     const distance=width>4?9.75:6.85
     const a=x+distance*nx+offset*nz,b=z+distance*nz-offset*nx
     survey.aspect=innerWidth/innerHeight;survey.fov=51;survey.updateProjectionMatrix()
     survey.position.set(a,height(a,b)+1.95+view.tilt*2.7,b)
     survey.lookAt(x,height(x,z)+1.46,z)
     camera=survey
   }else if(view?.site.kind==='entry'){
     const {x,z,stop}=view.site
     const a=stop.a-view.yaw-1.97,d=10+view.tilt*22
     const x0=x+Math.sin(a)*d,z0=z+Math.cos(a)*d
     survey.aspect=innerWidth/innerHeight;survey.fov=survey.aspect<.86?78:58;survey.updateProjectionMatrix()
     survey.position.set(x0,height(x0,z0)+3.5+view.tilt*18,z0)
     const side=survey.aspect<.86&&view.site.paved?4.6:0
     survey.lookAt(x-Math.sin(stop.a)*12+side*Math.cos(stop.a),height(x,z)+1.65,z-Math.cos(stop.a)*12-side*Math.sin(stop.a))
     camera=survey
   }else if(view?.site.kind==='storefront'){
     const {x,z,nx,nz,stall=0,width}=view.site
     const aspect=innerWidth/innerHeight
     const d=Math.max(6.25,Math.min(12,width*.84/aspect+1.8))
     const shift=Math.sin(view.yaw)*1.75
     const focus=stall*.87
     const X=x+nx*(d+focus)+nz*shift,Z=z+nz*(d+focus)-nx*shift
     survey.aspect=aspect;survey.fov=aspect<.85?68:50;survey.updateProjectionMatrix()
     survey.position.set(X,height(X,Z)+1.75+view.tilt*1.7,Z)
     survey.lookAt(x+nx*focus,height(x,z)+1.85,z+nz*focus)
     camera=survey
   }else if(view){
     const {x,z,kind}=view.site
     if(!drag&&!save.reduceMotion)view.yaw+=dt*.047
     const shrine=kind==='mosque',field=kind==='trail'||kind==='lookout',wide=field||kind==='start'
     const d=(shrine?44:wide?111:68)*Math.max(1,innerHeight/innerWidth*.84)
     const h=height(x,z)
     const a=view.yaw
     const elevation=(shrine?18:field?39:wide?68:38)+view.tilt*48
     survey.fov=49;survey.aspect=innerWidth/innerHeight;survey.updateProjectionMatrix()
     survey.position.set(x+Math.sin(a)*d,h+elevation,z+Math.cos(a)*d)
     survey.lookAt(x,h+(shrine?11:3),z)
     camera=survey
   }else camera=cam.update({...p,y,orbit,lift,eye},save,dt,{height,occupied:busy})
   if(!view){missions.update(dt,camera,drive);camera=missions.view(camera)}
   stage.update(p,dt,{options,wetness:cinema.puddle(p.x,p.z),flushed:birds.flushed})
   habitat.update(p.x,p.z,p.a,save.graphics,options.season,save.reduceMotion?0:dt,
     Math.max(0,Math.min(1,Math.sin((options.hour-6)/12*Math.PI)*2.2)))
   earth.update(camera,p,dt,options)
   stopScene.update(p,options.hour)
   wayside.update(p,dt,save.reduceMotion?0:elapsed,options,view?.site)
   ring.visible=!!state.goal&&gap(p,state.goal)<130&&!!state.trail
   arrow.visible=!!state.route&&state.route.meters>13
   if(ring.visible){
     const g=state.goal
     ring.position.set(g.x,height(g.x,g.z)+1.47,g.z);ring.rotation.y=g.a
   }
   if(arrow.visible){
     const v=onLine(state.route.points,Math.min(state.route.meters,12+Math.max(0,p.v*.55)))
     arrow.position.set(v.x,height(v.x,v.z)+.5,v.z);arrow.rotation.y=v.a
   }
   resolution(save,dt)
   birds.update(p,dt,options,save.reduceMotion)
   street.update(p,dt,options,habitat.night.value,save.reduceMotion)
   village.update(options.hour,options.weather,habitat.night)
   cinema.render(camera,{p,options,save,dt,rider:model.g.matrixWorld,overlay:wake.overlay})
   missions.after()
 }
 function dispose(){
   if(view)overview()
   missions.dispose();stage.dispose();wake.dispose();cinema.dispose();birds.dispose();street.dispose();village.dispose();controller.abort();releaseBike();stopScene.dispose();habitat.dispose();wayside.dispose();earth.dispose()
   for(const item of [ring,arrow]){item.material.dispose();item.geometry.dispose()}
   scene.clear();renderer.renderLists.dispose()
   el('action').textContent=el('task').textContent=''
   delete el('task').dataset.turn
 }
 jump(route.start);identify(route.stops[0])
 return {p,ride,dispose,zoom,get viewing(){return !!view},back:()=>overview(),map:()=>atlas.open(menu),interact,reset:()=>command('reset'),
   stats:()=>({district:habitat.stats(),terrain:earth.stats}),state,missions}
}
