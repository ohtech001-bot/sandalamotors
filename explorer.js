import * as T from 'three'
import {geo,height,crop} from './geo.js'
import {createNetwork,gap,onLine,pin} from './wayfinding.js'
import {itinerary,stepExplore,relocate} from './expedition.js'
import {createEarth} from './earth.js'
import {createRideLens} from './rideLens.js'
import {createCinema} from './pro/index.js'
import {createStance} from './pro/rider.js'
import {createBrakes,bumpsFrom} from './pro/wake.js'
import {createBirds} from './pro/birds.js'
import {createMissions} from './pro/missions.js'
import {createStage} from './pro/sound.js'
import survey_ from './assets/geodata/streetview.json'
import {bikeLight} from './bikeLight.js'
import {createHabitat} from './habitat.js'
import {createWayside} from './wayside.js'
import {createStreetLife} from './streetLife.js'
import {createShops} from './shopWindows.js'
import {businessStops,marketOrder} from './shopSites.js'
import {makeOffers,startOrder,tickOrder,completeOrder} from './dispatch.js'
import {openOrders,showOrder,deliveryMessage} from './orderDesk.js'
import {courierCase} from './courierCase.js'
import {streetStops} from './streetStops.js'
import {roadWake} from './roadWake.js'
import {createAtlas} from './atlas.js'
import {villageLife} from './villageLife.js'
import {beginWalk,stepWalk} from './footTravel.js'
import {guidance,inbound,islandBlocked,locationName,villageEntries} from './villageRoads.js'
import {entryScenery} from './entryScenery.js'
import {streetPlates} from './streetPlates.js'
import {streetStopsFor,villageRide} from './sandalaStreets.js'
import {liwanYard} from './liwanYard.js'
import {roadsideModels} from './roadsideModels.js'
import {recordedRide} from './recordedRide.js'
import {recordedSites} from './recordedSites.js'
import {videoHouses} from './videoHouses.js'
import {videoLandmarks} from './videoLandmarks.js'
import {createPatrol} from './villagePatrol.js'
import {createImpact} from './villageImpact.js'
import {bikeDamage,damageVisual,wearSpec,repairRequired,holdBike} from './damage.js'
import {createDeliveryGuides} from './deliveryGuides.js'
import {createHumps,humpLift,speedHumps} from './trafficCalming.js'
import {graphics,pose,resolution} from './graphics.js'
import {createRaceCamera} from './raceCamera.js'
import {bike} from './world.js'
import {helmetEye} from './bike.js'
import {bikeSpec,styleWheels} from './equipment.js'
import {bikes} from './data.js'
import './explorer.css'

const el=id=>document.getElementById(id)
export function createExplorer({save,toast,sync,meters,action,controls,sound,menu,clearKeys}){
 const t=(ar,en)=>save.lang==='en'?en:ar
 const scene=new T.Scene(),renderer=graphics(),cam=createRaceCamera()
 const wake=roadWake(scene)
 const net=createNetwork(geo)
 const habitat=createHabitat(scene,geo,height,crop)
 const busy=(x,z,r)=>habitat.sanctuary(x,z,r)||habitat.blocked(x,z,r)||islandBlocked(geo.village.circles,x,z)
 const route=itinerary(geo,net,height,busy)
 const store=createShops(scene,geo,height,habitat,net)
 const local=streetStops(scene,geo,height,habitat,net,route)
 const shops=businessStops(store.places,local.places).filter(s=>s.stop&&route.safe(s.stop.x,s.stop.z))
 const destinations=route.stops.filter(q=>['race','garage','delivery','lookout','trail'].includes(q.kind))
 const entries=villageEntries(geo,net,route)
 const scenery=entryScenery(scene,geo,height,habitat,net,local)
 const yard=liwanYard(scene,geo,height,habitat,net)
 const humps=createHumps(scene,geo,height)
 const rideHeight=(x,z)=>height(x,z)+humpLift(x,z)
 const delivery=createDeliveryGuides(scene,net,rideHeight,t)
 const fronts=[...local.places.map(s=>s.decor),...store.places]
 const life=villageLife({save,sound,toast,sync,t}),{options,profile}=life
 const clearShop=(x,z)=>fronts.every(f=>{
   const dx=x-f.x,dz=z-f.z
   const depth=dx*f.nx+dz*f.nz
   return depth< -1.1||depth>6.2||Math.abs(dx*f.nz-dz*f.nx)>f.width*.5+.5
 })
 const wayside=createWayside(scene,geo,net,habitat,rideHeight)
 const plates=streetPlates(scene,geo,height,net,(x,z,r)=>busy(x,z,r)||store.blocked(x,z,r)||
   local.blocked(x,z,r)||scenery.blocked(x,z)||wayside.obstacle(x,z)||humps.blocked(x,z,r))
 const video=recordedRide(net),sites=recordedSites(net)
 const houses=videoHouses(scene,geo,net,habitat,height,sites,fronts)
 const fixed=(x,z,r=.42)=>plates.blocked(x,z,r)||yard.blocked(x,z,r)||humps.blocked(x,z,r)||houses.blocked(x,z,r)
 const film=videoLandmarks(scene,habitat,height,sites,(x,z,r)=>fixed(x,z,r)||!clearShop(x,z)||
   store.blocked(x,z,r)||local.blocked(x,z,r)||scenery.blocked(x,z)||wayside.obstacle(x,z))
 const hardware=(x,z,r=.42)=>fixed(x,z,r)||film.blocked(x,z,r)
 const roadside=roadsideModels(scene,geo,height,habitat,(x,z,r)=>hardware(x,z,r)||!clearShop(x,z)||
   store.blocked(x,z,r)||local.blocked(x,z,r)||scenery.blocked(x,z))
 const earth=createEarth(scene,options,(x,z)=>clearShop(x,z)&&!roadside.blocked(x,z,.62)&&!hardware(x,z,.5))
 const stationary=(x,z,r=.42)=>hardware(x,z,r)||roadside.blocked(x,z,r)||local.blocked(x,z,r)||store.blocked(x,z,r)||scenery.blocked(x,z)
 scenery.streetTrees((x,z)=>clearShop(x,z)&&!stationary(x,z,1.64))
 // The cinema draws the frame from the balanced preset upwards. The plain
 // lens remains the path for the lightest preset and older graphics chips.
 const lens=createRideLens(renderer,earth.lighting.sun,earth.lighting.beam)
 const cinema=createCinema({renderer,scene,geo,height,lights:earth.lighting})
 const contactShade=bikeLight(scene,earth.lighting.sun,height)
 const pedestrians=createStreetLife(scene,geo,net,habitat,height,stationary)
 const patrol=createPatrol(scene,geo,net,habitat,rideHeight,{save,toast,t,sync})
 const kindAt=(x,z)=>{
   if(pedestrians.blocked(x,z,.42))return 'person'
   if(patrol.blocked(x,z))return 'police'
   if(wayside.obstacle(x,z))return 'car'
   const hit=roadside.at(x,z,.42)?.kind||houses.obstacle(x,z,.42)||film.kindAt(x,z,.42)
   if(hit)return hit
   if(plates.blocked(x,z,.42))return 'pole'
   if(store.blocked(x,z,.42)||local.blocked(x,z,.42))return 'stall'
   if(scenery.blocked(x,z))return 'tree'
   if(hardware(x,z)||islandBlocked(geo.village.circles,x,z))return 'rail'
   return habitat.blocked(x,z,.65)?'wall':null
 }
 const impact=createImpact({save,sync,sound,patrol,pedestrians,kindAt,clock:()=>elapsed})
 const p={x:0,z:0,a:0,v:0,distance:0,fall:0,gear:0,rpm:1200,fuel:100}
 const streets=streetStopsFor(geo,net)
 const state={geo,p,net,habitat,height:rideHeight,options,t,...route,shops,entries,streets,local:local.places,toast,
   obstacle:(x,z)=>islandBlocked(geo.village.circles,x,z)||stationary(x,z)||wayside.obstacle(x,z)||
     patrol.blocked(x,z)||pedestrians.blocked(x,z,.42),goal:null,route:null,trail:0,command,
   patrol,video,impact:(...args)=>{if(impact(...args)){lastAlert=elapsed;stamp=0}},
   seen:id=>profile.visits.includes(id),
   life}
 const atlas=createAtlas(state)
 const name=s=>t(s.ar,s.en)
 let model,signature,credit=0,rewind=route.start,stamp=0,elapsed=0,carry=0,pad=0,recheck=0,lastAlert=-1
 let closeBy,arrival=0,drift=0,drag,orbit=0,lift=0,view,tour,wear
 const survey=new T.PerspectiveCamera(49,1,.2,1500)
 const eyes=new T.PerspectiveCamera(68,1,.06,1500)
 let headPitch=0,strikes=0
 const stance=createStance(),brakes=createBrakes()
 const overlook=el('overlook')
 function overview(site){
   clearKeys()
   cam.reset();orbit=lift=0
   const show=!!site
   document.body.classList.toggle('survey',show)
   overlook.classList.toggle('shop-info',site?.kind==='shop')
   overlook.hidden=!show
   el('skip').hidden=!show
   const detail=site?.decor||(site?.kind==='shop'?site:null)
   const yaw=detail?Math.atan2(detail.nx,detail.nz):site?.kind==='entry'||site?.kind==='street'?site.a:-1.97
   view=show?{site,detail,yaw,initialYaw:yaw,tilt:0}:null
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
     overlook.querySelector('small').textContent=(site.provisional?t('موقع مؤقت · ','Provisional · '):'')+
       t('واجهة تقديرية · طلبات داخل اللعبة','Illustrative facade · In-game orders')
     el('pickup').textContent=t('طلبات التوصيل','Delivery orders')
   }else if(site.kind==='street'){
     overlook.querySelector('small').textContent=t('حرّك المشهد لاستكشاف الشارع · مبانٍ تقريبية','Drag to look around · Illustrative buildings')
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
   if(state.parked&&!view){
     p.a-=(e.clientX-drag.x)*.006
     headPitch=Math.max(-1.15,Math.min(1.15,headPitch-(e.clientY-drag.y)*.005))
     drag.x=e.clientX;drag.y=e.clientY
     return
   }
   if(view){
     view.yaw-=(e.clientX-drag.x)*.008
     if(view.detail&&view.site.kind==='shop'){
       const limit=view.site.trade==='wash'?.86:1.12
       view.yaw=Math.max(view.initialYaw-limit,Math.min(view.initialYaw+limit,view.yaw))
     }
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
 function setParked(point){
   state.parked=point
   options.walking=!!point
   document.body.classList.toggle('on-foot',!!point)
   for(const [pedal,foot,ride] of [['gas',t('تقدّم','Forward'),t('تسارع','Gas')],['brake',t('تراجع','Back'),t('فرامل','Brake')]]){
     const button=document.querySelector('#touch .'+pedal)
     button.querySelector('span').textContent=point?foot:ride
     button.setAttribute('aria-label',point?foot:pedal==='gas'?t('تسارع','Accelerate'):t('فرملة ورجوع','Brake and reverse'))
   }
   headPitch=0;drag=null;clearKeys();wake.reset();carry=stamp=0
 }
 function walk(){
   if(view)return
   if(missions.running){toast(t('أكمل المهمة أو ألغِها أولًا · J','Finish or cancel the mission first · J'));return}
   if(state.parked){
     jump({...state.parked,inLane:true})
     return
   }
   if(Math.abs(p.v)>1||p.airborne){
     toast(t('توقّف قبل النزول عن الدراجة','Stop before getting off'))
     return
   }
   const parked=beginWalk(state)
   if(!parked){toast(t('تحرّك قليلًا لتجد مكانًا للنزول','Find space to dismount'));return}
   setParked(parked)
   const storefront=shops.find(s=>gap(parked,s.stop)<4)
   if(storefront){
     const door=storefront.decor||storefront
     p.a=Math.atan2(p.x-door.x,p.z-door.z)
   }
   toast(t('اسحب للنظر حولك · عُد للدراجة من الخريطة أو اضغط F','Drag to look · Map or F to remount'))
 }
 function jump(point){
   lens.reset();cinema.cut()
   if(state.parked)setParked(null)
   wake.reset()
   // Projected stops sit on the road centre. Face the intended direction
   // and start in the right lane on two-way roads with enough room.
   const edge=point.edge
   if(edge&&!edge.road.oneway&&edge.road.surface==='asphalt'&&edge.r>=2.6&&!point.inLane){
     const shift=Math.min(1.55,edge.r*.46)
     const x=point.x+Math.cos(point.a)*shift,z=point.z-Math.sin(point.a)*shift
     if(route.safe(x,z)&&!state.obstacle(x,z)&&net.contact(x,z))point={...point,x,z,inLane:true}
   }
   clearKeys();relocate(p,point,rideHeight)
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
   tour=null
   state.job=null
   state.goal=null;state.trail=0;state.route=null;state.preview=null;ring.visible=arrow.visible=false
 }
 function reroute(){
   state.route=net.route(p.x,p.z,state.goal,p.a)
   state.preview=tour?.video?video.preview(state.route,state.goal.site):state.route
 }
 function target(dest,title,site){
   state.goal={...dest,title,site}
   reroute()
   recheck=elapsed+.25;stamp=0
 }
 function nextVisit(){
   const site=tour.stops[tour.index++]
   if(tour.video){
     target(site.stop,'\u2066'+site.time+'\u2069 · '+name(site),site)
     return
   }
   target(site.stop,'\u2066'+tour.index+'/'+tour.stops.length+'\u2069 · '+name(site),site)
 }
 function command(key,site){
   if(key==='walk')return walk()
   if(patrol.active&&!['home','clear','gps'].includes(key)){
     toast(t('الانتقال معطّل أثناء المطاردة','Travel disabled during pursuit'))
     return
   }
   if(key==='home'){action('home');return}
   if(key==='reset'){
     jump(rewind);toast(t('عدت إلى طريق آمن','Back on the road'));return
   }
   if(state.job&&key!=='clear'){
     toast(t('أكمل الطلب أو ألغِه أولًا من زر الطلبات','Finish or cancel your order first'))
     return
   }
   if(state.job)toast(t('أُلغِي الطلب','Order cancelled'))
   if(missions.running){missions.stop();toast(t('أُلغيت المهمة','Mission cancelled'))}
   clear()
   if(key==='videoride'){
     tour=video.begin(site)
     jump(tour.start)
     nextVisit()
     return
   }
   if(key==='marketride'&&shops.length){
     jump({...inbound(geo,net),inLane:true})
     tour={stops:marketOrder.map(kind=>shops.find(s=>s.trade===kind)).filter(Boolean),index:0,market:true}
     nextVisit()
     return
   }
   if(key==='streetride'){
     const {start,stops}=villageRide(streets,shops,net)
     jump(start)
     tour={stops,index:0,market:false}
     nextVisit()
     return
   }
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
 function nextLeg(){
   const leg=state.job.offer.legs[state.job.index]
   target(leg.site.stop,name(leg.site),leg.site)
 }
 function orders(shop=null){
   if(!state.job&&repairRequired(save)){
     toast(t('أصلح الدراجة قبل استلام الطلب','Repair your bike before taking an order'))
     return
   }
   if(state.parked){
     if(view)overview()
     toast(t('عُد إلى دراجتك لبدء التوصيل','Remount to start a delivery'))
     return
   }
   if(!state.job&&(state.trail||tour||missions.running)){
     toast(t('أنهِ الجولة أو ألغِ المسار من الخريطة أولًا','Complete your ride or clear the route first'))
     return
   }
   const offers=state.job?[]:makeOffers({start:p,shops:shop?[shop]:shops,destinations,
     route:(a,b)=>net.route(a.x,a.z,b,a===p?p.a:undefined),round:save.courier.count})
   if(!state.job&&!offers.length)return toast(t('عُد إلى طريق متصل','Rejoin the road network'))
   openOrders({menu,save,offers,job:state.job,liveRoute:state.job&&net.route(p.x,p.z,state.goal,p.a),roads:geo.roads,sound,
     accept(offer){
       if(view)overview()
       clear();state.job=startOrder(offer);nextLeg()
     },
     cancel(){clear();toast(t('أُلغِي الطلب','Order cancelled'))}})
 }
 function pickup(){
   if(view?.site.kind==='shop')orders(view.site)
 }
 function interact(){
   if(missions.interact())return
   const site=closeBy
   if(!site)return
   if(patrol.active){toast(t('أنهِ المطاردة أولًا','End the pursuit first'));return}
   if(state.parked&&['garage','race','delivery','trail'].includes(site.kind)){
     toast(t('عُد إلى الدراجة لبدء النشاط','Return to your bike to start'));return
   }
   if(site.kind==='garage')action('garage')
   else if(site.kind==='race'){action('home');action('events')}
   else if(site.kind==='delivery')orders(site)
   else if(site.kind==='trail'){
     clear();state.trail=1;target(route.gates[1],t('درب الحقول','Field trail'))
     toast(t('اتبع الحلقات بالترتيب دون مؤقّت','Ride through each ring at your own pace'))
   }else overview(site)
 }
 function advance(dt){
   const q=state.goal
   if(!q)return
   if(state.job){
     const result=tickOrder(state.job,dt,p,!state.parked&&!repairRequired(save))
     if(result){
       if(state.job.finished){
         completeOrder(save,result);clear();sync();arrival=elapsed+2.65
       }else nextLeg()
       toast(deliveryMessage(result,t));sound.cue()
       return
     }
   }else if(!q.mission&&gap(p,q)<9){
     if(state.trail){
       state.trail++
       if(state.trail<route.gates.length)target(route.gates[state.trail],q.title)
       else{
         clear()
         const pay=profile.completed?65:230
         profile.completed=true;reward(pay,t('اكتمل درب الحقول','Field trail complete'))
       }
     }else if(tour){
       if(tour.index<tour.stops.length){
         if(!tour.video)toast(name(q.site))
         nextVisit()
       }else{
         const message=tour.video?t('اكتملت جولة الفيديو · صندلة','Sandala film ride complete'):
           tour.market?t('اكتملت جولة المحلات','Market ride complete'):t('اكتملت جولة شوارع صندلة','Sandala street ride complete')
         clear()
         toast(message)
       }
     }else{
       identify(q.site);toast(t('وصلت إلى ','Arrived at ')+q.title)
       clear()
     }
     return
   }
   if(elapsed>=recheck){
     reroute()
     recheck=elapsed+.28
   }
 }
 function hud(){
   meters(p)
   const damage=bikeDamage(save)
   el('pursuit').textContent=patrol.hud()
   el('bike-wear').textContent=damage?t('تلف ','Damage ')+damage+'%':''
   el('bike-wear').classList.toggle('critical',repairRequired(save))
   el('model').textContent=bikes[save.id].name
   el('hud').classList.toggle('boosting',!!p.boost&&!state.parked)
   const surface=({sand:t('خارج الطريق','Off road'),gravel:t('حصى','Gravel'),dirt:t('تراب','Dirt'),wet:t('مبلّل','Wet road')})[p.surface]||t('أسفلت','Asphalt')
   const here=net.contact(p.x,p.z,p.a)
   el('road').textContent=locationName(geo,{x:p.x,z:p.z,edge:here?.edge},t)+'  /  '+surface
   const wrong=!state.parked&&here?.edge.road.oneway&&Math.cos(here.a-p.a)<-.58&&p.v>1
   const cue=guidance(state.preview,p,state),nav=el('maneuver')
   nav.hidden=!wrong&&!cue
   if(!nav.hidden){
     const [symbol,title]=wrong?['!',t('عكس السير','Wrong way')]:({
       back:['↶',t('استدر','Turn back')],left:['↰',t('يسار','Left')],right:['↱',t('يمين','Right')],ahead:['↑',t('تابع أمامك','Straight ahead')]
     })[cue.direction]
     nav.classList.toggle('warning',!!wrong)
     nav.firstElementChild.textContent=symbol
     const toward=!wrong&&cue.street?(innerWidth<850?'':title+' · ')+name(cue.street):title
     nav.lastElementChild.textContent=toward+(!wrong&&cue.direction!=='ahead'&&cue.metres>4?'  ·  '+cue.metres+t(' م',' m'):'')
   }
   const display=life.hud()
   if(el('skytime').textContent!==display)el('skytime').textContent=display
   closeBy=null
   let closest=18
   if(!state.goal)for(const s of route.stops){
     const d=gap(s.stop,p)
     if(d<closest&&s.kind!=='start'){closeBy=s;closest=d}
     if(d<13&&elapsed>arrival&&!state.seen(s.id))identify(s)
   }
   if(!state.goal)for(const s of shops){
     const d=state.parked?Math.min(gap(s.stop,p),gap(s,p)):gap(s.stop,p)
     if(d<closest&&d<11){closeBy=s;closest=d}
   }
   if(patrol.active)closeBy=null
   el('action').textContent=closeBy?
     (closeBy.kind==='trail'?t('ابدأ درب الحقول','Ride field trail'):
       (['race','delivery','garage'].includes(closeBy.kind)?'':t('شاهد ','View '))+name(closeBy))+'  E':missions.prompt()
   const goal=state.goal
   if(state.job)showOrder(el('task'),state.job,p,state.route?.meters,t)
   else el('task').textContent=goal?goal.title+(state.trail?'  \u2066'+state.trail+'/'+(route.gates.length-1)+'\u2069':'')+'  ·  '+
    (state.route?Math.round(state.route.meters)+t(' م',' m'):t('عد إلى طريق متصل','Rejoin the road network')):
    state.parked?t('مشياً · الدراجة على بُعد ','Walking · Bike ')+Math.round(gap(state.parked,p))+t(' م',' m'):
    p.stuntTime>0?t('على عجلة واحدة · ×2','One wheel · ×2'):Math.abs(p.driftAngle)>.045?t('انزلاق','Drift'):''
   atlas.mini(el('radar'))
 }
 function releaseBike(){
   if(!model)return
   brakes.release()
   wear.dispose()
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
     wear=damageVisual(model)
     signature=key;scene.add(model.g)
     model.g.traverse(o=>o.castShadow=false)
   }
   const spec=wearSpec(save,bikeSpec(bikes[save.id],save.id,save))
   p.voice=bikes[save.id].pitch;p.electric=spec.electric
   state.weather=options.weather;state.simulation=save.simulation
   options.graphics=save.graphics;options.reduceMotion=save.reduceMotion
   elapsed+=dt;carry+=view?0:dt
   if(options.clock==='live')options.hour=(options.hour+dt*.0267)%24
   const d=p.distance
   while(carry>=.01){
     if(!state.parked&&repairRequired(save)){holdBike(p);carry=0;break}
     carry-=.01
     const incoming=p.v
     const reason=state.parked?stepWalk(state,drive,.01):stepExplore(state,drive,spec,.01)
     if(!state.parked&&reason==='blocked')wake.hit(p,height(p.x,p.z)+.032,elapsed,incoming,options)
     if(reason&&elapsed>=lastAlert+2.3){
       toast(reason==='boundary'?t('وصلت إلى حدود الجولة','Exploration boundary'):
         reason==='quiet'?t('منطقة هادئة','Quiet zone'):state.parked?t('الممر مغلق','Path blocked'):
         t('ارجع للخلف أو اضغط R للاستعادة','Reverse or press R to recover'))
       lastAlert=elapsed
     }
   }
   credit+=(p.distance-d)*(p.stuntTime>0?2:1);save.meters+=p.distance-d
   if(credit>=100){credit-=100;save.cash++;sync()}
   if(!state.parked&&gap(p,rewind)>32&&elapsed>=drift&&route.safe(p.x,p.z)){
     const point=net.contact(p.x,p.z,p.a)
     if(point&&route.safe(point.x,point.z))rewind={x:point.x,z:point.z,a:p.a}
     drift=elapsed+.6
   }
   if(!view&&(!state.parked||(!tour&&!state.trail)))advance(dt)
   if(!view)patrol.update(p,dt,options,!!state.parked)
   if(!view&&elapsed>=stamp){hud();stamp=elapsed+.065}
   const y=rideHeight(p.x,p.z)+p.airHeight+.032
   const bikePose=state.parked||p
   wake.update(p,y,elapsed,options,!!view||!!state.parked)
   model.g.position.set(bikePose.x,state.parked?rideHeight(bikePose.x,bikePose.z)+.032:y,bikePose.z)
   if(!state.parked)stance.update(p,dt,save.reduceMotion)
   pose(model,bikePose)
   if(!state.parked)stance.lean(model.g)
   brakes.update(bikePose,dt,model)
   wear.update(bikeDamage(save),save.reduceMotion?0:elapsed)
   courierCase(model,state.job)
   model.tail.material.color.setScalar(p.brake?3:1)
   for(const flame of model.flames){
     flame.visible=!state.parked&&!p.electric&&(p.boost||p.shift>.01&&p.v>9)
     flame.material.color.set(p.boost?0x59cdff:0xff6a0c)
     flame.scale.y=p.boost?.8+.16*Math.sin(elapsed*54):.28
     flame.position.copy(flame.userData.origin);flame.position.z+=flame.scale.y*.46
   }
   if(!drag){orbit*=Math.exp(-dt*6);lift*=Math.exp(-dt*6)}
   const eye=helmetEye(model,save.camera===3,!!state.parked)
   cam.resize(innerWidth,innerHeight)
   let camera
   if(view?.site.kind==='entry'||view?.site.kind==='street'){
     const {x,z}=view.site,a=view.yaw,y=height(x,z)
     survey.aspect=innerWidth/innerHeight;survey.updateProjectionMatrix()
     survey.position.set(x,y+2.2+view.tilt*5,z)
     survey.lookAt(x-Math.sin(a)*25,y+1.43,z-Math.cos(a)*25)
     camera=survey
   }else if(view?.detail){
     const {x,z,width}=view.detail
     const d=Math.min(Math.max(6.8,width*.96)*Math.max(1,1.72*innerHeight/innerWidth),
       view.site.trade==='wash'?view.site.stop.distance+2.6:Infinity)
     const y=height(x,z)+(view.detail.sill||0)
     survey.aspect=innerWidth/innerHeight;survey.updateProjectionMatrix()
     survey.position.set(x+Math.sin(view.yaw)*d,y+1.97+view.tilt*3,z+Math.cos(view.yaw)*d)
     survey.lookAt(x,y+(view.site.kind==='shop'?1.73:1.58),z)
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
   }else if(state.parked){
     if(eyes.aspect!==innerWidth/innerHeight){eyes.aspect=innerWidth/innerHeight;eyes.updateProjectionMatrix()}
     const bob=save.reduceMotion?0:Math.min(p.walkSpeed,1.6)*.016*Math.sin(p.walkDistance*8.6)
     eyes.position.set(p.x,rideHeight(p.x,p.z)+1.65+bob,p.z)
     eyes.rotation.set(headPitch,p.a,0,'YXZ')
     camera=eyes
   }else camera=cam.update({...p,y,orbit,lift,eye},save,dt,{height:rideHeight,occupied:(x,z,r)=>busy(x,z,r)||stationary(x,z,r)})
   if(!view&&!state.parked){missions.update(dt,camera,drive);camera=missions.view(camera)}
   habitat.update(p.x,p.z,p.a,save.graphics,options.season,save.reduceMotion?0:dt,
     Math.max(0,Math.min(1,(options.sun?.y??Math.sin((options.hour-6)/12*Math.PI))*2.2)))
   earth.update(camera,p,dt,options)
   scenery.update(p,save.graphics)
   const streetView=!!view?.detail||view?.site.kind==='entry'||view?.site.kind==='street'
   yard.update(p.x,p.z)
   humps.update(p.x,p.z)
   roadside.update(p.x,p.z,save.graphics)
   houses.update(p.x,p.z)
   film.update(p.x,p.z)
   wayside.update(p,dt,save.reduceMotion?0:elapsed,options,streetView)
   pedestrians.update(p,dt,options,!!view)
   if(!view)sound.district(p,wayside.echo,options,!state.parked&&save.camera===3)
   birds.update(p,dt,options,save.reduceMotion)
   stage.update(p,dt,{options,wetness:cinema.puddle(p.x,p.z),flushed:birds.flushed,paused:!!view})
   store.update(p,options)
   model.g.visible=!streetView
   contactShade.update(model,bikePose,options,!streetView)
   delivery.update(view?null:state,elapsed,camera)
   ring.visible=!!state.goal&&gap(p,state.goal)<130&&!!state.trail
   arrow.visible=!state.job&&!!state.preview&&state.preview.meters>13
   if(ring.visible){
     const g=state.goal
     ring.position.set(g.x,height(g.x,g.z)+1.47,g.z);ring.rotation.y=g.a
   }
   if(arrow.visible){
     const v=onLine(state.preview.points,Math.min(state.preview.meters,13+Math.max(0,p.v*.58)))
     const e=net.contact(v.x,v.z)?.edge,s=Math.sin(v.a),c=Math.cos(v.a)
     const shift=e&&!e.road.oneway&&e.road.surface==='asphalt'&&e.r>=2.6?Math.min(1.55,e.r*.46):0
     const x=v.x+c*shift,z=v.z-s*shift
     const pitch=Math.atan((height(x-s,z-c)-height(x+s,z+c))/2)
     const bank=Math.atan((height(x+c,z-s)-height(x-c,z+s))/2)
     arrow.position.set(x,rideHeight(x,z)+.054,z)
     arrow.rotation.set(pitch,v.a,bank,'YXZ')
   }
   resolution(save,dt)
   const reflect=()=>earth.reflect(renderer,camera,p,dt,options,!!view)
   if(!cinema.render(camera,{p,options,save,dt,rider:model.g.matrixWorld,reflect,moving:!view&&!state.parked}))
     lens.draw(scene,camera,model.g.position,p.v,dt,save,options.weather,!!view||!!state.parked)
   if(cinema.strikes!==strikes){strikes=cinema.strikes;stage.thunder()}
   missions.after()
 }
 function dispose(){
   if(state.parked)setParked(null)
   missions.dispose();stage.dispose();birds.dispose();cinema.dispose()
   life.dispose()
   lens.dispose()
   contactShade.dispose()
   if(view)overview()
   pedestrians.dispose();store.dispose();local.dispose();scenery.dispose();plates.dispose();el('maneuver').hidden=true
   yard.dispose();humps.dispose();roadside.dispose()
   houses.dispose();film.dispose();patrol.dispose()
   delivery.dispose()
   el('bike-wear').textContent=el('pursuit').textContent=''
   controller.abort();releaseBike();wake.dispose();habitat.dispose();wayside.dispose();earth.dispose()
   for(const item of [ring,arrow]){item.material.dispose();item.geometry.dispose()}
   scene.clear();renderer.renderLists.dispose()
   el('action').textContent=el('task').textContent=''
 }
 const bumps=bumpsFrom(speedHumps),pro={...route,shops}
 const birds=createBirds({scene,geo,habitat,height,shops:store.places})
 const stage=createStage({save,geo,survey:survey_,route:pro,bumps})
 const missions=createMissions({state,p,save,options,t,toast,reward,target,clear,jump,menu,route:pro,geo,net,habitat,height,
   scene,renderer,sound,stage,bumps,getRider:()=>stance,hold:life.hold,held:()=>patrol.active||repairRequired(save),
   ready(){
     if(patrol.active)toast(t('أنهِ المطاردة أولًا','End the pursuit first'))
     else if(state.job)toast(t('أكمل الطلب أو ألغِه أولًا من زر الطلبات','Finish or cancel your order first'))
     else if(repairRequired(save))toast(t('أصلح الدراجة قبل بدء المهمة','Repair your bike before a mission'))
     else{if(view)overview();return true}
     return false
   }})
 jump({...inbound(geo,net),inLane:true})
 return {p,ride,dispose,walk,orders,get viewing(){return !!view},back:()=>overview(),map:()=>atlas.open(menu),zoomRadar:atlas.zoomRadar,interact,pickup,reset:()=>command('reset'),
   stats:()=>({district:habitat.stats(),terrain:earth.stats,signs:scenery.markers.length}),state,missions}
}
