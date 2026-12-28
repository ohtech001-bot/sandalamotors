import * as T from 'three'
import {geo,height,crop} from './geo.js'
import {createNetwork,gap,onLine,pin} from './wayfinding.js'
import {itinerary,stepExplore,relocate} from './expedition.js'
import {createEarth} from './earth.js'
import {createHabitat} from './habitat.js'
import {createWayside} from './wayside.js'
import {createShops} from './shopWindows.js'
import {streetStops} from './streetStops.js'
import {roadWake} from './roadWake.js'
import {createAtlas} from './atlas.js'
import {guidance,inbound,islandBlocked,locationName,villageEntries} from './villageRoads.js'
import {entryScenery} from './entryScenery.js'
import {graphics,pose,resolution} from './graphics.js'
import {createRaceCamera} from './raceCamera.js'
import {bike} from './world.js'
import {helmetEye} from './bike.js'
import {bikeSpec,styleWheels} from './equipment.js'
import {bikes} from './data.js'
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
 const wake=roadWake(scene)
 const net=createNetwork(geo)
 const habitat=createHabitat(scene,geo,height,crop)
 const busy=(x,z,r)=>habitat.sanctuary(x,z,r)||habitat.blocked(x,z,r)||islandBlocked(geo.village.circles,x,z)
 const route=itinerary(geo,net,height,busy)
 const store=createShops(scene,geo,height,habitat,net)
 const shops=store.places.map((shop,i)=>{
   let stop=net.project(shop.x,shop.z,net.segments,net.largest)
   if(!stop||!route.safe(stop.x,stop.z)){
     const edge=net.segments.filter(e=>e.a.island===net.largest&&route.safe(e.a.x,e.a.z)&&route.safe(e.b.x,e.b.z))
     stop=net.project(shop.x,shop.z,edge)
     if(stop&&!route.safe(stop.x,stop.z))stop={...stop,...stop.edge.a,u:0}
   }
   if(!stop)return null
   const targets=route.stops.filter(q=>['race','garage','delivery','lookout','trail'].includes(q.kind)&&gap(q.stop,stop)>85)
   const dest=targets[i%targets.length]
   const trip=dest&&net.route(stop.x,stop.z,dest.stop)
   if(!trip)return null
   return {...shop,stop,dest,meters:Math.round(trip.meters),coins:Math.round(60+trip.meters*.24)}
 }).filter(Boolean)
 const local=streetStops(scene,geo,height,habitat,net,route)
 const entries=villageEntries(geo,net,route)
 const scenery=entryScenery(scene,geo,height,habitat,net,local)
 const fronts=[...local.places.map(s=>s.decor),...shops]
 const earth=createEarth(scene,options,(x,z)=>fronts.every(f=>{
   const dx=x-f.x,dz=z-f.z
   const depth=dx*f.nx+dz*f.nz
   return depth< -1.1||depth>6.2||Math.abs(dx*f.nz-dz*f.nx)>f.width*.5+.5
 }))
 const wayside=createWayside(scene,geo,net,habitat,height)
 const p={x:0,z:0,a:0,v:0,distance:0,fall:0,gear:0,rpm:1200,fuel:100}
 const state={geo,p,net,habitat,height,options,t,...route,shops,entries,local:local.places,toast,
   obstacle:(x,z)=>islandBlocked(geo.village.circles,x,z)||scenery.blocked(x,z)||wayside.obstacle(x,z)||local.blocked(x,z,.45),goal:null,route:null,trail:0,command,
   seen:id=>profile.visits.includes(id),
   setClimate(){
     if(options.clock!=='live')options.hour=solarHour(options.clock,options.season)
     for(const name of ['season','clock','weather'])profile[name]=options[name]
     sync()
   }}
 const atlas=createAtlas(state)
 const name=s=>t(s.ar,s.en)
 let model,signature,credit=0,rewind=route.start,stamp=0,elapsed=0,carry=0,pad=0,recheck=0,lastAlert=-1
 let closeBy,arrival=0,drift=0,drag,orbit=0,lift=0,view
 const survey=new T.PerspectiveCamera(49,1,.2,1500)
 const overlook=el('overlook')
 function overview(site){
   clearKeys()
   cam.reset();orbit=lift=0
   const show=!!site
   document.body.classList.toggle('survey',show)
   overlook.hidden=!show
   el('skip').hidden=!show
   const detail=site?.decor||(site?.kind==='shop'?site:null)
   view=show?{site,detail,yaw:detail?Math.atan2(detail.nx,detail.nz):site.kind==='entry'?site.a:-1.97,tilt:0}:null
   el('pickup').hidden=site?.kind!=='shop'
   if(!show)return
   el('skip').textContent=t('العودة للقيادة','Back to ride')
   const coords=pin(geo.origin,site.x,site.z)
   overlook.querySelector('b').textContent=name(site)
   overlook.querySelector('bdi').textContent=coords.lat.toFixed(5)+'° N   /   '+coords.lon.toFixed(5)+'° E'
   overlook.querySelector('small').textContent=geo.landmarks.some(s=>s.id===site.id)?
      t('موقع من الخريطة · المبنى والمحيط تقديريان','Mapped site · Illustrative exterior'):
      t('مشهد من عالم اللعبة','Game viewpoint')
   if(site.kind==='shop'){
     overlook.querySelector('bdi').textContent=site.meters+' m   /   +'+site.coins+' ϟ'
     overlook.querySelector('small').textContent=t('توصيل إلى ','Deliver to ')+name(site.dest)
     el('pickup').textContent=t('استلم الطلب','Collect order')
   }else if(site.kind==='entry'){
     overlook.querySelector('small').textContent=t('تقاطع الطريق مع حدود القرية المرسومة','Road crossing the mapped village boundary')
   }else if(site.decor){
     overlook.querySelector('small').textContent=site.kind==='nursery'?
       t('الموقع والواجهة تقريبيان','Approximate pin and facade'):t('موقف حافلة · تصميم تقريبي','Mapped bus stop · Illustrative design')
   }
   document.querySelector('output').hidden=true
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
 // Two painted chevrons follow the local grade, like the route in the atlas.
 const guidanceMesh=new T.BufferGeometry(),coords=[],indices=[]
 for(const z of [-.63,.34])for(const sign of [-1,1]){
   const n=coords.length/3
   coords.push(0,0,z,.58*sign,0,z+.55,.58*sign,0,z+.89,0,0,z+.34)
   indices.push(n,n+1,n+2,n,n+2,n+3)
 }
 guidanceMesh.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 guidanceMesh.setIndex(indices)
 const arrow=new T.Mesh(guidanceMesh,new T.MeshBasicMaterial({color:0xffce53,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false}))
 arrow.material.forceSinglePass=true
 ring.visible=arrow.visible=false;scene.add(ring,arrow)
 function jump(point){
   wake.reset()
   // Projected stops sit on the road centre. Face the intended direction
   // and start in the right lane on two-way roads with enough room.
   const edge=point.edge
   if(edge&&!edge.road.oneway&&edge.road.surface==='asphalt'&&edge.r>=2.6&&!point.inLane){
     const shift=Math.min(1.55,edge.r*.46)
     const x=point.x+Math.cos(point.a)*shift,z=point.z-Math.sin(point.a)*shift
     if(route.safe(x,z)&&!state.obstacle(x,z)&&net.contact(x,z))point={...point,x,z,inLane:true}
   }
   clearKeys();relocate(p,point,height)
   rewind=point;carry=0;cam.reset();orbit=lift=0
   recheck=stamp=0;arrival=elapsed+.6
 }
 function reward(value,msg){
   save.cash+=value;sync();sound.cue()
   toast(msg+'  +'+value+' ϟ')
 }
 function identify(s){
   if(!s||!route.stops.includes(s)||state.seen(s.id))return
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
   if(key==='arrival'){
     jump({...inbound(geo,net),inLane:true})
     target(route.start,t('وسط صندلة','Sandala centre'),route.stops[0])
     return
   }
   if(key==='clear')return
   if(key==='jump'||key==='view'){
     jump(site.stop)
     if(site.id!=='pin')identify(site)
     if(key==='view')overview(site)
     return
   }
   if(key==='gps'){
     target(site.stop,name(site),site)
   }
 }
 function pickup(){
   const shop=view?.site
   if(shop?.kind!=='shop')return
   overview()
   clear()
   target(shop.dest.stop,t('توصيل إلى ','Deliver to ')+name(shop.dest),shop.dest,shop.coins)
 }
 function interact(){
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
 function advance(){
   const q=state.goal
   if(!q)return
   if(gap(p,q)<9){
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
   const here=net.contact(p.x,p.z)
   el('road').textContent=locationName(geo,{x:p.x,z:p.z,edge:here?.edge},t)+'  /  '+surface
   const wrong=here?.edge.road.oneway&&Math.cos(here.a-p.a)<-.58&&p.v>1
   const cue=guidance(state.route,p),nav=el('maneuver')
   nav.hidden=!wrong&&!cue
   if(!nav.hidden){
     const [symbol,title]=wrong?['!',t('عكس السير','Wrong way')]:({
       back:['↶',t('استدر','Turn back')],left:['↰',t('يسار','Left')],right:['↱',t('يمين','Right')],ahead:['↑',t('تابع أمامك','Straight ahead')]
     })[cue.direction]
     nav.classList.toggle('warning',!!wrong)
     nav.firstElementChild.textContent=symbol
     nav.lastElementChild.textContent=title+(!wrong&&cue.direction!=='ahead'&&cue.metres>4?'  ·  '+cue.metres+t(' م',' m'):'')
   }
   el('skytime').textContent=timeText(options.hour)
   closeBy=null
   let closest=18
   if(!state.goal)for(const s of route.stops){
     const d=gap(s.stop,p)
     if(d<closest&&s.kind!=='start'){closeBy=s;closest=d}
     if(d<13&&elapsed>arrival&&!state.seen(s.id))identify(s)
   }
   el('action').textContent=closeBy?
     (closeBy.kind==='trail'?t('ابدأ درب الحقول','Ride field trail'):
       (['race','delivery','garage'].includes(closeBy.kind)?'':t('شاهد ','View '))+name(closeBy))+'  E':''
   if(!state.goal&&!closeBy){
     for(const s of shops){
       const d=gap(s,p)
       if(d<closest&&d<12){closeBy=s;closest=d}
     }
     if(closeBy)el('action').textContent=t('طلب من ','Order from ')+name(closeBy)
   }
   const goal=state.goal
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
   model.g.removeFromParent()
 }
 function ride(dt,keys){
   const drive=controls.read(keys)
   const next=+drive.camera+2*(+drive.reset)+4*(+drive.pause),edge=next&~pad;pad=next
   if(edge&1)action('camera')
   if(edge&2)command('reset')
   if(edge&4){action('settings');return}
   const config=[save.id,save.colors[save.id],save.helmet,save.suit]
   const key=config.join()+save.wheels[save.id]
   if(key!==signature){
     releaseBike();model=bike(...config);styleWheels(model,save.id,save)
     signature=key;scene.add(model.g)
     model.g.traverse(o=>o.castShadow=false)
   }
   const spec=bikeSpec(bikes[save.id],save.id,save)
   p.voice=bikes[save.id].pitch;p.electric=spec.electric
   state.weather=options.weather;state.simulation=save.simulation
   options.graphics=save.graphics;options.reduceMotion=save.reduceMotion
   elapsed+=dt;carry+=view?0:dt
   if(options.clock==='live')options.hour=(options.hour+dt*.0267)%24
   const d=p.distance
   while(carry>=.01){
     carry-=.01
     const incoming=p.v
     const reason=stepExplore(state,drive,spec,.01)
     if(reason==='blocked')wake.hit(p,height(p.x,p.z)+.032,elapsed,incoming,options)
     if(reason&&elapsed>=lastAlert+2.3){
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
   const y=height(p.x,p.z)+p.airHeight+.032
   wake.update(p,y,elapsed,options,!!view)
   model.g.position.set(p.x,y,p.z);pose(model,p)
   model.tail.material.color.setScalar(p.brake?3:1)
   for(const flame of model.flames){
     flame.visible=!p.electric&&p.shift>.01&&p.v>9
     flame.scale.y=.28;flame.position.copy(flame.userData.origin);flame.position.z+=.13
   }
   if(!drag){orbit*=Math.exp(-dt*6);lift*=Math.exp(-dt*6)}
   const eye=helmetEye(model,save.camera===3)
   cam.resize(innerWidth,innerHeight)
   let camera
   if(view?.site.kind==='entry'){
     const {x,z}=view.site,a=view.yaw,y=height(x,z)
     survey.aspect=innerWidth/innerHeight;survey.updateProjectionMatrix()
     survey.position.set(x,y+2.2+view.tilt*5,z)
     survey.lookAt(x-Math.sin(a)*25,y+1.43,z-Math.cos(a)*25)
     camera=survey
   }else if(view?.detail){
     const {x,z,width}=view.detail
     const d=Math.max(6.8,width*.96)*Math.max(1,1.72*innerHeight/innerWidth)
     const y=height(x,z)
     survey.aspect=innerWidth/innerHeight;survey.updateProjectionMatrix()
     survey.position.set(x+Math.sin(view.yaw)*d,y+1.97+view.tilt*3,z+Math.cos(view.yaw)*d)
     survey.lookAt(x,y+1.58,z)
     camera=survey
   }else if(view){
     const {x,z,kind}=view.site
     if(!drag&&!save.reduceMotion)view.yaw+=dt*.047
     const shrine=kind==='mosque',field=kind==='trail'||kind==='lookout',wide=field||kind==='start'
     const d=(shrine?44:wide?111:68)*Math.max(1,innerHeight/innerWidth*.84)
     const h=height(x,z)
     const a=view.yaw
     const elevation=(shrine?18:field?39:wide?68:38)+view.tilt*48
     survey.aspect=innerWidth/innerHeight;survey.updateProjectionMatrix()
     survey.position.set(x+Math.sin(a)*d,h+elevation,z+Math.cos(a)*d)
     survey.lookAt(x,h+(shrine?11:3),z)
     camera=survey
   }else camera=cam.update({...p,y,orbit,lift,eye},save,dt,{height,occupied:busy})
   habitat.update(p.x,p.z,p.a,save.graphics,options.season,save.reduceMotion?0:dt,
     Math.max(0,Math.min(1,Math.sin((options.hour-6)/12*Math.PI)*2.2)))
   earth.update(camera,p,dt,options)
   scenery.update(p,save.graphics)
   const streetView=!!view?.detail||view?.site.kind==='entry'
   wayside.update(p,dt,save.reduceMotion?0:elapsed,options,streetView)
   store.update(p,options)
   model.g.visible=!streetView
   ring.visible=!!state.goal&&gap(p,state.goal)<130&&!!state.trail
   arrow.visible=!!state.route&&state.route.meters>13
   if(ring.visible){
     const g=state.goal
     ring.position.set(g.x,height(g.x,g.z)+1.47,g.z);ring.rotation.y=g.a
   }
   if(arrow.visible){
     const v=onLine(state.route.points,Math.min(state.route.meters,13+Math.max(0,p.v*.58)))
     const e=net.contact(v.x,v.z)?.edge,s=Math.sin(v.a),c=Math.cos(v.a)
     const shift=e&&!e.road.oneway&&e.road.surface==='asphalt'&&e.r>=2.6?Math.min(1.55,e.r*.46):0
     const x=v.x+c*shift,z=v.z-s*shift
     const pitch=Math.atan((height(x-s,z-c)-height(x+s,z+c))/2)
     const bank=Math.atan((height(x+c,z-s)-height(x-c,z+s))/2)
     arrow.position.set(x,height(x,z)+.054,z)
     arrow.rotation.set(pitch,v.a,bank,'YXZ')
   }
   resolution(save,dt)
   earth.reflect(renderer,camera,p,dt,options,!!view)
   renderer.render(scene,camera)
 }
 function dispose(){
   if(view)overview()
   store.dispose();local.dispose();scenery.dispose();el('maneuver').hidden=true
   controller.abort();releaseBike();wake.dispose();habitat.dispose();wayside.dispose();earth.dispose()
   for(const item of [ring,arrow]){item.material.dispose();item.geometry.dispose()}
   scene.clear();renderer.renderLists.dispose()
   el('action').textContent=el('task').textContent=''
 }
 jump(route.start);identify(route.stops[0])
 return {p,ride,dispose,get viewing(){return !!view},back:()=>overview(),map:()=>atlas.open(menu),zoomRadar:atlas.zoomRadar,interact,pickup,reset:()=>command('reset'),
   stats:()=>({district:habitat.stats(),terrain:earth.stats,signs:scenery.markers.length}),state}
}
