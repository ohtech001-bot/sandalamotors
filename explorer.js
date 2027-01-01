import {transfer,message,recordDelivery} from './phoneData.js'
import {hasRide} from './fleet.js'
import {currentVehicle} from './catalog.js'
import {createMarketModel,updateMarketModel} from './marketModels.js'
import './districtServices.css'
import {walkingRider} from './dismount.js'
import {districtRescue} from './districtRescue.js'
import {createFacilities} from './facilities.js'
import {onForecourt} from './facilityLots.js'
import {serviceDesk,travelWear} from './districtServices.js'
import * as T from 'three'
import {geo,height,crop} from './geo.js'
import {createNetwork,gap,onLine,pin} from './wayfinding.js'
import {itinerary,stepExplore,relocate} from './expedition.js'
import {createEarth} from './earth.js'
import {createRideLens} from './rideLens.js'
import {createCinema} from './pro/index.js'
import {createStance} from './pro/rider.js'
import {createRiderMotion} from './riderMotion.js'
import {createBrakes,bumpsFrom} from './pro/wake.js'
import {createBirds} from './pro/birds.js'
import {request as missionRequest} from './pro/progress.js'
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
import {delivers} from './goods.js'
import {openOrders,showOrder,deliveryMessage} from './orderDesk.js'
import {courierCase} from './courierCase.js'
import {deliveryAddresses} from './deliveryAddresses.js'
import {rideFeedback} from './rideFeedback.js'
import {streetStops} from './streetStops.js'
import {roadWake} from './roadWake.js'
import {createAtlas} from './atlas.js'
import {villageLife} from './villageLife.js'
import {beginWalk,stepWalk,doorPath} from './footTravel.js'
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
import {createWantedHud} from './wantedHud.js'
import {createPeers} from './worldPeers.js'
import {createRideIncome} from './rideIncome.js'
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
export function createExplorer({save,toast,sync,meters,action,enterService,controls,sound,menu,clearKeys,link=null,intro=false}){
 const t=(ar,en)=>save.lang==='en'?en:ar
 const touch=matchMedia('(pointer:coarse)')
 const scene=new T.Scene(),renderer=graphics(),cam=createRaceCamera()
 const wake=roadWake(scene)
 const net=createNetwork(geo)
 const habitat=createHabitat(scene,geo,height,crop)
 const busy=(x,z,r)=>habitat.sanctuary(x,z,r)||habitat.blocked(x,z,r)||islandBlocked(geo.village.circles,x,z)
 const route=itinerary(geo,net,height,busy)
 const store=createShops(scene,geo,height,habitat,net)
 const local=streetStops(scene,geo,height,habitat,net,route)
 const shops=businessStops(store.places,local.places).filter(s=>s.stop&&route.safe(s.stop.x,s.stop.z))
 const entries=villageEntries(geo,net,route)
 const scenery=entryScenery(scene,geo,height,habitat,net,local)
 const yard=liwanYard(scene,geo,height,habitat,net)
 const humps=createHumps(scene,geo,height)
 const rideHeight=(x,z)=>height(x,z)+humpLift(x,z)
 const delivery=createDeliveryGuides(scene,net,rideHeight,t)
 const fronts=[...local.places.map(s=>s.decor),...store.places]
 // A menu preview has no live clock, weather requests, audio, input or simulation.
 let life,profile
 let options={season:'spring',hour:16.85,weather:'clear',graphics:save.graphics,reduceMotion:save.reduceMotion}
 function beginLife(){
   life=villageLife({save,sound,toast,sync,t})
   profile=life.profile
   options=life.options
 }
 if(!intro)beginLife()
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
 const roadside=roadsideModels(scene,geo,height,habitat,(x,z,r)=>hardware(x,z,r)||!clearShop(x,z)||onForecourt(x,z,14)||
   store.blocked(x,z,r)||local.blocked(x,z,r)||scenery.blocked(x,z))
 const streetObstacle=(x,z,r=.42)=>hardware(x,z,r)||roadside.blocked(x,z,r)||local.blocked(x,z,r)||store.blocked(x,z,r)||scenery.blocked(x,z)
 const facilities=createFacilities(scene,geo,net,habitat,height,(x,z,r)=>streetObstacle(x,z,r)||!clearShop(x,z)||wayside.obstacle(x,z))
 const stationary=(x,z,r=.42)=>streetObstacle(x,z,r)||facilities.blocked(x,z,r)
 const earth=createEarth(scene,options,(x,z)=>clearShop(x,z)&&!roadside.blocked(x,z,.62)&&!hardware(x,z,.5)&&facilities.clear(x,z,1.2))
 const facility=key=>facilities.places.find(site=>site.services.includes(key))
 // Preserve discovery IDs and delivery endpoints, using the actual frontage.
 for(const [old,key] of [['race','events'],['garage','garage'],['parcel','delivery']]){
   const index=route.stops.findIndex(site=>site.id===old),site=facility(key)
   if(index!==-1&&site)route.stops[index]={...site,id:old}
 }
 const destinations=deliveryAddresses(geo,net,habitat,(x,z,r)=>stationary(x,z,r)||wayside.obstacle(x,z,r)||islandBlocked(geo.village.circles,x,z))
 const feedback=rideFeedback(save,sound,t)
 scenery.streetTrees((x,z)=>clearShop(x,z)&&facilities.clear(x,z,1.64)&&!stationary(x,z,1.64),facilities.clear)
 const lens=createRideLens(renderer,earth.lighting.sun,earth.lighting.beam)
 let cinema,missions,birds,stage
 const contactShade=bikeLight(scene,earth.lighting.sun,height)
 const pedestrians=createStreetLife(scene,geo,net,habitat,height,stationary)
 let chaseHud=intro?null:createWantedHud(t,()=>save.reduceMotion)
 const income=createRideIncome(save)
 let banked=0
 const patrol=createPatrol(scene,geo,net,habitat,rideHeight,{save,toast,t,sync,onChange(what,stars,fine){
   sound.chase?.(what)
   if(what==='escaped')chaseHud?.finish('escaped',t('أفلتّ منهم!','Escaped!'),'★'.repeat(stars))
   if(what==='caught')chaseHud?.finish('caught',t('أوقفتك الشرطة','Busted'),t('الغرامة ','Fine ')+fine+' ₪')
 }})
 const kindAt=(x,z)=>{
   if(pedestrians.blocked(x,z,.42))return 'person'
   if(patrol.blocked(x,z))return 'police'
   if(wayside.obstacle(x,z))return 'car'
   const hit=roadside.at(x,z,.42)?.kind||houses.obstacle(x,z,.42)||film.kindAt(x,z,.42)
   if(hit)return hit
   if(facilities.blocked(x,z))return 'wall'
   if(plates.blocked(x,z,.42))return 'pole'
   if(store.blocked(x,z,.42)||local.blocked(x,z,.42))return 'stall'
   if(scenery.blocked(x,z))return 'tree'
   if(hardware(x,z)||islandBlocked(geo.village.circles,x,z))return 'rail'
   return habitat.blocked(x,z,.65)?'wall':null
 }
 const hospital=facility('hospital')
 const rescue=districtRescue(scene,net,rideHeight,hospital,(x,z,r)=>busy(x,z,r)||stationary(x,z,r)||wayside.obstacle(x,z)||pedestrians.blocked(x,z,r),t)
 const impact=createImpact({rescue:()=>rescue.dispatch(p),save,sync,sound,patrol,pedestrians,kindAt,clock:()=>elapsed})
 const p={x:0,z:0,a:0,v:0,distance:0,fall:0,gear:0,rpm:1200,fuel:100}
 const streets=streetStopsFor(geo,net)
 const state={geo,p,net,habitat,height:rideHeight,options,t,...route,shops,entries,streets,facilities:facilities.places,local:local.places,toast,
   obstacle:(x,z)=>islandBlocked(geo.village.circles,x,z)||stationary(x,z)||wayside.obstacle(x,z)||
     patrol.blocked(x,z)||pedestrians.blocked(x,z,.42),goal:null,route:null,trail:0,command,
   patrol,video,rescue,impact:(...args)=>{if(state.trial){sound.event('hit');state.trial.left=0;return}if(impact(...args)){if(state.job)state.job.unsafe=true;lastAlert=elapsed;stamp=0}},
   seen:id=>profile.visits.includes(id),
   life,peers:()=>!intro&&link?link.peers.values():[]}
 if(import.meta.env?.DEV)globalThis.__sandala={...globalThis.__sandala,patrol,village:state}
 const atlas=createAtlas(state)
 const name=s=>t(s.ar,s.en)
 let model,signature,rewind=route.start,stamp=0,elapsed=0,carry=0,pad=0,recheck=0,lastAlert=-1
 let closeBy,arrival=0,drift=0,drag,orbit=0,lift=0,view,tour,wear
 const survey=new T.PerspectiveCamera(49,1,.2,1500)
 const eyes=new T.PerspectiveCamera(68,1,.06,1500)
 let headPitch=0,strikes=0
 const stance=createStance(),rider=createRiderMotion(),brakes=createBrakes()
 const overlook=el('overlook')
 function overview(site){
   clearKeys()
   cam.reset();orbit=lift=0
   const show=!!site
   document.body.classList.toggle('survey',show)
   overlook.classList.toggle('shop-info',site?.kind==='shop')
   overlook.hidden=!show
   el('skip').hidden=!show
   const detail=site?.decor||(['shop','facility'].includes(site?.kind)?site:null)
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
     overlook.querySelector('small').textContent=(site.filmSecond?t('المفرق الثاني · 03:26 · ','Second junction · 03:26 · '):
       site.provisional?t('موقع مؤقت · ','Provisional · '):'')+
       (delivers(site)?t('واجهة تقديرية · طلبات داخل اللعبة','Illustrative facade · In-game orders'):t('واجهة تقديرية · غسل المركبات','Illustrative facade · Vehicle wash'))
     el('pickup').textContent=delivers(site)?t('طلبات التوصيل','Delivery orders'):t('اغسل مركبتك · 8 ₪','Wash your vehicle · 8 ₪')
   }else if(site.kind==='facility'){
     overlook.querySelector('small').textContent=t('مرفق خيالي للّعب · اقترب من الباب للدخول','Fictional facility · Approach the door to enter')
   }else if(site.kind==='street'){
     overlook.querySelector('small').textContent=t('حرّك المشهد لاستكشاف الشارع · مبانٍ تقريبية','Drag to look around · Illustrative buildings')
   }else if(site.kind==='entry'){
     overlook.querySelector('small').textContent=t('تقاطع الطريق مع حدود القرية المرسومة','Road crossing the mapped village boundary')
   }else if(site.decor){
     overlook.querySelector('small').textContent=site.kind==='nursery'?
       t('الموقع والواجهة تقريبيان','Approximate pin and facade'):t('موقف حافلة · تصميم تقريبي','Mapped bus stop · Illustrative design')
   }
   toast.clear?.()
 }
 const canvas=renderer.domElement
 canvas.style.touchAction='none'
 const controller=new AbortController()
 const listen=(type,f)=>canvas.addEventListener(type,f,{signal:controller.signal})
 listen('pointerdown',e=>{
   if(state.phoneOpen&&!state.photo)return
   if(e.button!==0||document.body.matches('.indoor,.inseries')||document.querySelector('dialog[open]'))return
   approachWalk=null
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
 })
 listen('pointermove',e=>{
   if(drag?.id!==e.pointerId)return
   if(state.photo){
     state.photo.yaw-=(e.clientX-drag.x)*.005
     state.photo.pitch=T.MathUtils.clamp(state.photo.pitch-(e.clientY-drag.y)*.005,-1.2,1.2)
     drag.x=e.clientX;drag.y=e.clientY;return
   }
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
 let approachWalk,walker,stoodAt=0,footCam=true,walkingAngle
 const walkLook=new T.Vector3()
 function setParked(point){
   approachWalk=null
   state.parked=point
   stoodAt=elapsed;walkingAngle=p.a
   options.walking=!!point
   document.body.classList.toggle('on-foot',!!point)
   if(point)document.querySelector('#touch .take-seat span').textContent=hasRide(save)?'ركوب':'السوق'
   for(const [pedal,foot,ride] of [['gas',t('تقدّم','Forward'),t('تسارع','Gas')],['brake',t('تراجع','Back'),t('فرامل','Brake')]]){
     const button=document.querySelector('#touch .'+pedal)
     button.querySelector('span').textContent=point?foot:ride
     button.setAttribute('aria-label',point?foot:pedal==='gas'?t('تسارع','Accelerate'):t('فرملة ورجوع','Brake and reverse'))
   }
   headPitch=0;drag=null;clearKeys();wake.reset();carry=stamp=0
 }
 function takeDelivery(site='dealer'){
   clear()
   jump(facility(site).stop)
   sync()
 }
 function testDrive(vehicle,color){
   state.trial={vehicle,color,left:45}
   clear();jump(facility('dealer').stop)
 }
 function endDrive(){
   if(!state.trial)return
   state.trial=null
   jump(facility('dealer').stop)
   if(!state.parked)walk(true)
   approach(facility('dealer'),'market')
 }
 function walk(silent=false){
   if(state.trial)return endDrive()
   if(view||rescue.active)return
   if(missions?.running){toast(t('أكمل المهمة أو ألغِها أولًا · J','Finish or cancel the mission first · J'));return}
   if(state.parked){
     if(!hasRide(save)){if(!silent)action('market');return}
     if(state.job?.offer.walking){toast(t('سلّم الطلب مشيًا أو ألغِه من قائمة الطلبات','Finish the walking order or cancel it in Orders'));return}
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
   if(!silent&&!state.onFootOnly)toast(touch.matches
     ?t('اسحب للنظر حولك · اضغط «ركوب» للعودة','Drag to look · Tap Ride to remount')
     :t('اسحب للنظر حولك · اضغط F للعودة للدراجة','Drag to look · F to remount'))
 }
 function visit(key){
   const site=facility(key)
   if(!site)return
   if(gap(p,site.stop)<11||gap(p,site.door)<12)approach(site,key)
   else command('gps',site)
 }
 function atDoor(site,key){
   approachWalk=null
   if(!state.parked||gap(p,site.door)>1.45||patrol.active)return
   p.a=Math.atan2(site.nx,site.nz);headPitch=0
   p.walkSpeed=p.walkVelocity=0
   clearKeys()
   if(key)return enterService(key)
   serviceDesk({site,save,menu,orders,enterService,sync,t,toast,electric:p.electric,patrol})
 }
 function approach(site,key){
   if(patrol.active||state.job||tour||missions?.running||state.trail)return
   if(!state.parked)walk(true)
   if(!state.parked)return
   if(gap(p,site.door)<1.35)return atDoor(site,key)
   const path=doorPath(state,site.door)
   if(!path){toast(t('اقترب من الباب مشيًا','Walk closer to the entrance'));return}
   approachWalk={site,key,path,until:elapsed+18}
   toast.clear?.()
 }
 function stepApproach(dt){
   if(!save.reduceMotion&&elapsed-stoodAt<1.32)return
   const {site,key,path,until}=approachWalk
   if(gap(p,site.door)<1.29){atDoor(site,key);carry=0;return}
   if(elapsed>until||patrol.active){approachWalk=null;return}
   if(path.length>1&&gap(p,path[0])<.24)path.shift()
   const next=path[0],delta=Math.atan2(p.x-next.x,p.z-next.z)-p.a
   const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
   const reason=stepWalk(state,{turn:angle*4,gas:Math.abs(angle)<.33?1:0,sprint:gap(p,next)>2.3},dt)
   if(reason)approachWalk=null
   return reason
 }
 function jump(point){
   lens.reset();cinema?.cut()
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
   state.onFootOnly=!intro&&!state.trial&&!hasRide(save)
   state.car=(state.trial?.vehicle||currentVehicle(save))?.kind==='car'
   if(state.onFootOnly)walk(true)
 }
 function reward(value,msg,deliveryPayment=false){
   transfer(save,value,deliveryPayment?'delivery':'award');sync()
   if(!deliveryPayment)feedback.receipt(value,msg)
 }
 function identify(s){
   if(!s||!route.stops.includes(s)||state.seen(s.id))return
   profile.visits.push(s.id);sync()
   if(profile.visits.length===5)reward(150,t('مستكشف صندلة','Sandala explorer'))
   else if(route.stops.every(a=>state.seen(a.id)))reward(320,t('كل المحطات','All stops'))
   else toast(name(s)+'  ·  \u2066'+profile.visits.length+'/'+route.stops.length+'\u2069')
 }
 function clear(){
   if(missions?.running)missions.stop()
   if(state.job&&!state.job.finished){recordDelivery(save,state.job,'cancelled');sync()}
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
 function chasing(){
   const friend=link?.peers.get(state.goal.peer),at=friend&&net.contact(friend.x,friend.z)
   chase=elapsed+2
   if(at)target({...at,peer:friend.i},friend.n)
   else{clear();toast(t('خرج صديقك من القرية','Your friend left the village'))}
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
   if(state.trial)return endDrive()
   if(rescue.active)return
   approachWalk=null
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
   if(missions?.running){missions.stop();toast(t('أُلغيت المهمة','Mission cancelled'))}
   if(state.job){toast(t('أُلغِي الطلب','Order cancelled'))}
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
 function phoneOffers(shop=null){
   if(state.trial||rescue.active||state.job||tour||missions?.running||state.trail||patrol.active||(!state.parked&&repairRequired(save)))return []
   return makeOffers({start:p,account:save,vehicle:state.parked?null:currentVehicle(save),shops:shop?[shop]:shops,
     destinations,walking:!!state.parked,route:(a,b)=>net.route(a.x,a.z,b,a===p?p.a:undefined),round:save.courier.count,
     hour:options.hour,last:lastShop})
 }
 function acceptOffer(offer){
   if(!offer||state.job||tour||missions?.running||state.trail||patrol.active||state.trial||rescue.active||
     offer.walking!==!!state.parked||(!state.parked&&repairRequired(save)))return false
   if(view)overview()
   approachWalk=null
   clear();state.job=startOrder(offer);lastShop=offer.shop.id;nextLeg()
   feedback.order(state.job)
   message(save,'delivery',t('تم قبول الطلب','Order accepted'),name(offer.shop)+' · '+name(offer.legs.at(-1).site),2)
   sync()
   return true
 }
 let lastShop=null,peers,chase=0
 // What the shared village may know: the look and place of this rider.
 function selfPose(){
   if(intro)return null
   const foot=!!state.parked,v=foot?null:p.vehicle
   const k=v?(v.shape||Number(v.key)):null
   const color=v&&!state.trial?save.colors[v.key]:state.trial?.color
   return {x:p.x,z:p.z,a:p.a,v:foot?p.walkVelocity||0:p.v,k:Number.isNaN(k)?null:k,f:foot?1:0,
     c:color==null?null:new T.Color(color).getHex(),h:save.helmet,u:save.suit,l:foot?0:p.lean||0,t:foot?0:p.tilt||0}
 }
 function free(){
   const why=state.trial?t('أنهِ التجربة أولًا','End the test drive first'):patrol.active||rescue.active?t('أنهِ المطاردة أولًا','End the pursuit first'):
     state.job||missions?.running?t('أنهِ الطلب أو المهمة أولًا','Finish your order or mission first'):''
   if(why)toast(why)
   return !why
 }
 function follow(id){
   const friend=link?.peers.get(id),at=friend&&net.contact(friend.x,friend.z)
   if(!at||!free())return
   if(view)overview()
   clear();target({...at,peer:id},friend.n);chase=elapsed+2
 }
 function meet(id){
   const friend=link?.peers.get(id)
   if(!friend||!free())return
   if(view)overview()
   clear()
   // Arrive a few metres away on open ground, facing the friend.
   for(const d of [5,7,10,14,20])for(const turn of [2.3,-2.3,1.6,-1.6,Math.PI,0]){
     const x=friend.x-Math.sin(friend.a+turn)*d,z=friend.z-Math.cos(friend.a+turn)*d
     if(!route.safe(x,z)||state.obstacle(x,z)||!net.contact(x,z))continue
     jump({x,z,a:Math.atan2(x-friend.x,z-friend.z),inLane:true})
     toast(t('أنت الآن مع ','You are now with ')+friend.n)
     return
   }
   follow(id)
 }
 // The village car wash cleans vehicles. It has nothing to send to a house.
 function washRide(){
   const key=currentVehicle(save)?.key,price=8
   if(key==null||state.trial)return toast(t('أحضر مركبتك إلى المغسلة','Bring your vehicle to the wash'))
   if((save.grime[key]||0)<.5)return toast(t('مركبتك نظيفة وتلمع','Your vehicle is already spotless'))
   if(save.cash<price)return toast(t('رصيدك غير كافٍ','Not enough cash'))
   transfer(save,-price,'wash',t('مغسلة القرية','Village Car Wash'))
   save.grime[key]=0
   sync();sound.cue();toast(t('غُسلت المركبة','Vehicle washed')+' · '+price+' ₪')
 }
 function cancelOrder(){
   if(!state.job)return
   clear();toast(t('أُلغِي الطلب','Order cancelled'))
 }
 function orders(shop=null){
   if(state.trial)return endDrive()
   if(rescue.active)return
   if(!state.parked&&!state.job&&repairRequired(save)){
     toast(t('أصلح الدراجة قبل استلام الطلب','Repair your bike before taking an order'))
     return
   }
   if(!state.job&&(state.trail||tour||missions?.running)){
     toast(t('أنهِ الجولة أو ألغِ المسار من الخريطة أولًا','Complete your ride or clear the route first'))
     return
   }
   const offers=phoneOffers(shop)
   if(!state.job&&!offers.length)return toast(t('عُد إلى طريق متصل','Rejoin the road network'))
   openOrders({menu,save,offers,job:state.job,liveRoute:state.job&&net.route(p.x,p.z,state.goal,p.a),roads:geo.roads,sound,
     accept:acceptOffer,cancel:cancelOrder})
 }
 function pickup(){
   if(view?.site.kind!=='shop')return
   if(delivers(view.site))orders(view.site)
   else washRide()
 }
 function interact(){
   if(state.trial)return endDrive()
   if(missions?.interact())return
   if(approachWalk){approachWalk=null;return}
   const site=closeBy
   if(!site)return
   if(patrol.active){toast(t('أنهِ المطاردة أولًا','End the pursuit first'));return}
   if(site.kind==='facility'){approach(site);return}
   if(state.parked&&['garage','race','delivery','trail'].includes(site.kind)){
     toast(t('عُد إلى الدراجة لبدء النشاط','Return to your bike to start'));return
   }
   if(site.kind==='garage')action('garage')
   else if(site.kind==='race')action('events')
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
     const result=tickOrder(state.job,dt,p,!!state.parked||!repairRequired(save))
     feedback.countdown(state.job)
     if(result){
       const handed=result.type==='delivered'||result.type==='next'
       if(handed){
         delivery.handoff(state,elapsed)
         feedback.handoff(result.paid)
       }
       if(state.job.finished){
         if(result.type==='delivered'&&state.job.offer.walking)save.walkingJobs++
         if(result.type==='delivered'&&state.job.offer.jobType==='contract')save.market.contracts++
         recordDelivery(save,state.job,result.type,result.paid)
         completeOrder(save,result)
         if(handed)missions?.delivered(state.job.offer.tier===2?2:1,result.safe)
         clear();sync();arrival=elapsed+2.65
       }else{
         nextLeg()
         message(save,'delivery',t('الوجهة التالية','Next stop'),state.goal.title)
         sync()
       }
       if(!handed){toast(deliveryMessage(result,t));sound.cue()}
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
   p.tank=state.trial?100:(save.energy[p.vehicle?.key]??100)
   meters(p)
   const damage=state.trial?0:bikeDamage(save)
   chaseHud?.update(rescue.active?null:patrol.status(),rescue.active?rescue.hud():'')
   chaseHud?.pay(state.trial||state.parked?0:income.rate)
   el('bike-wear').textContent=damage?t('تلف ','Damage ')+damage+'%':''
   el('bike-wear').classList.toggle('critical',repairRequired(save))
   el('model').textContent=p.vehicle?.name||t('مشيًا','On foot')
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
   if(!state.goal)for(const site of facilities.places){
     const d=state.parked?gap(site.door,p):gap(site.stop,p)
     if(d<=(state.parked?14:10)&&d<=closest){closeBy=site;closest=d}
   }
   if(patrol.active||rescue.active)closeBy=null
   const key=touch.matches?'':'  E'
   el('action').textContent=approachWalk?t('إيقاف المشي','Stop walking')+key:
     closeBy?.kind==='facility'?(state.parked?t('دخول · ','Enter · '):t('اركن · ','Park · '))+name(closeBy)+key:closeBy?
     (closeBy.kind==='trail'?t('ابدأ درب الحقول','Ride field trail'):
       (['race','delivery','garage'].includes(closeBy.kind)?'':t('شاهد ','View '))+name(closeBy))+key:''
   if(missions?.running)el('action').textContent=missions.prompt()
   if(state.trial)el('action').textContent=t('إنهاء التجربة','End test drive')
   const goal=state.goal
   if(state.trial)el('task').textContent=(touch.matches?t('تجربة قيادة · ','Test drive · '):t('تجربة قيادة · F للعودة ','Test drive · F to return '))+Math.ceil(state.trial.left)+' s'
   else if(state.job)showOrder(el('task'),state.job,p,state.route?.meters,t)
   else el('task').textContent=approachWalk?name(approachWalk.site)+' · '+Math.ceil(gap(p,approachWalk.site.door))+t(' م',' m'):goal?goal.title+(state.trail?'  \u2066'+state.trail+'/'+(route.gates.length-1)+'\u2069':'')+'  ·  '+
    (state.route?Math.round(state.route.meters)+t(' م',' m'):t('عد إلى طريق متصل','Rejoin the road network')):
    state.onFootOnly?(touch.matches?t('مشيًا · اختر مركبة من السوق','On foot · Choose a vehicle at the market'):t('مشيًا · Q للطلبات · F للسوق','On foot · Q Jobs · F Market')):
    state.parked?t('مشياً · المركبة على بُعد ','Walking · Vehicle ')+Math.round(gap(state.parked,p))+t(' م',' m'):
    p.stuntTime>0?t('على عجلة واحدة','One wheel'):Math.abs(p.driftAngle)>.045?t('انزلاق','Drift'):''
   atlas.mini(el('radar'))
 }
 function releaseBike(){
   if(!model)return
   brakes.release()
   wear?.dispose()
   const materials=new Set()
   model.g.traverse(obj=>{
     if(!obj.isMesh)return
     obj.geometry.dispose()
     for(const m of [obj.material].flat())materials.add(m)
   })
   for(const mat of materials)mat.dispose()
   model.g.removeFromParent()
 }
 function ride(dt,keys){
   if(state.trial&&(state.trial.left-=dt)<=0){endDrive();return}
   if(!intro&&!state.trial&&!hasRide(save)&&!state.parked){state.onFootOnly=true;walk(true)}
   const drive=intro||state.phoneOpen?{}:{...controls.read(keys)}
   if(state.parked&&(drive.manualGas||drive.brake||Math.abs(drive.turn||drive.steer)>.12)){
     approachWalk=null;stoodAt=Math.min(stoodAt,elapsed-1.32)
   }
   const next=+!!drive.camera+2*(+!!drive.reset)+4*(+!!drive.pause),edge=next&~pad;pad=next
   if(edge&1)action('camera')
   if(edge&2)command('reset')
   if(edge&4){action('pause');return}
   const vehicle=state.trial?.vehicle||currentVehicle(save)
   const external=vehicle?.shape
   const id=vehicle?.key??save.id
   const color=state.trial?.color||save.colors[id]
   const key=[id,color,save.helmet,save.suit,save.wheels[id]].join()
   state.onFootOnly=!intro&&!vehicle
   state.car=vehicle?.kind==='car'
   p.vehicle=vehicle
   if(key!==signature){
     releaseBike()
     if(external){
       model={g:createMarketModel(external,color,false,{reg:state.trial?null:save.market.units[id]?.reg,helmet:save.helmet,suit:save.suit}),flames:[]}
       wear=null
     }else{
       model=bike(+id,color,save.helmet,save.suit);styleWheels(model,+id,save)
       wear=damageVisual(model)
     }
     signature=key;scene.add(model.g)
     el('touch').classList.toggle('four-wheels',!!external)
     model.g.traverse(o=>o.castShadow=false)
   }
   const sim=external?vehicle.physics:bikeSpec(bikes[id],+id,state.trial?{}:save)
   const spec=state.trial?{...sim}:wearSpec(save,sim)
   spec.damageScale=vehicle?.damage.scale||1
   const unit=save.market.units[id]
   if(unit&&!state.trial){spec.accel*=.67+unit.condition*.0033;spec.brake*=.8+unit.condition*.002}
   if(!state.trial&&(save.energy[id]??100)<=0){spec.top=Math.min(spec.top,8);spec.accel*=.4}
   if(external){drive.trick=false;drive.boost=false}
   p.voice=vehicle?.sound??1;p.electric=spec.electric
   state.spec=spec
   state.weather=options.weather;state.simulation=save.simulation
   options.graphics=save.graphics;options.reduceMotion=save.reduceMotion
   elapsed+=dt;carry+=view||intro?0:dt
   if(options.clock==='live')options.hour=(options.hour+dt*.0267)%24
   const d=p.distance
   while(carry>=.01){
     if(state.phoneOpen){approachWalk=null;holdBike(p);carry=0;break}
     if(!state.trial&&!state.parked&&repairRequired(save)){holdBike(p);carry=0;break}
     carry-=.01
     const incoming=p.v
     const reason=approachWalk?stepApproach(.01):state.parked?stepWalk(state,drive,.01):stepExplore(state,drive,spec,.01)
     if(!state.parked&&reason==='blocked')wake.hit(p,height(p.x,p.z)+.032,elapsed,incoming,options)
     if(reason&&elapsed>=lastAlert+2.3){
       toast(reason==='boundary'?t('وصلت إلى حدود الجولة','Exploration boundary'):
         reason==='quiet'?t('منطقة هادئة','Quiet zone'):state.parked?t('الممر مغلق','Path blocked'):
         t('ارجع للخلف أو اضغط R للاستعادة','Reverse or press R to recover'))
       lastAlert=elapsed
     }
   }
   if(!intro){
     if(!state.trial&&!state.parked&&travelWear(save,p,p.distance-d))toast(t('طاقة احتياطية · اتجه لمحطة الخدمة','Reserve power · Head to the service station'))
     if(!state.trial){
       save.meters+=p.distance-d
       const paid=income.update(p,dt,!view&&!state.parked&&!state.phoneOpen&&!rescue.active)
       // The balance ticks every second. Saving every few is enough.
       if(paid){
         el('money').textContent=save.cash.toLocaleString('en-US')
         if((banked+=paid)>=12){banked=0;sync()}
       }
     }
     if(!state.parked&&gap(p,rewind)>32&&elapsed>=drift&&route.safe(p.x,p.z)){
       const point=net.contact(p.x,p.z,p.a)
       if(point&&route.safe(point.x,point.z))rewind={x:point.x,z:point.z,a:p.a}
       drift=elapsed+.6
     }
     if(!view&&(!state.parked||(!tour&&!state.trail)))advance(dt)
     if(!view&&rescue.active){
       if(rescue.update(p,dt,options.reduceMotion)){
         patrol.resolve()
         clear();jump(hospital.stop)
         walk(true);sync();enterService('emergency')
       }
     }else if(!view&&!state.trial)patrol.update(p,dt,options,!!state.parked)
     if(!view&&elapsed>=stamp){hud();stamp=elapsed+.065}
   }
   const y=rideHeight(p.x,p.z)+p.airHeight+.032
   const bikePose=state.parked||p
   wake.update(p,y,elapsed,options,!!view||!!state.parked)
   model.g.position.set(bikePose.x,state.parked?rideHeight(bikePose.x,bikePose.z)+.032:y,bikePose.z)
   if(external){
     const g=model.g
     g.rotation.set(bikePose.pitch||0,bikePose.a,state.car?0:bikePose.lean||0,'YXZ')
     g.translateZ(-spec.wheelbase*.5)
     updateMarketModel(g,{speed:bikePose.v,steer:bikePose.steer,brake:p.brake,lights:options.hour>=17||options.hour<7,rider:!state.parked&&save.camera!==3,dt})
   }else{
     if(!intro&&!state.parked){stance.update(p,dt,save.reduceMotion);rider.update(p,dt,{reduced:save.reduceMotion,chased:p.siren>.1})}
     pose(model,bikePose)
     if(!intro&&!state.parked)stance.lean(model.g)
     brakes.update(bikePose,dt,model)
     wear.update(state.trial?0:bikeDamage(save),save.reduceMotion?0:elapsed,save.grime[id]||0)
     model.tail.material.color.setScalar(p.brake?3:1)
   }
   const cargo=state.job||state.missionJob
   p.carryingOrder=delivery.receiving||!!cargo&&!cargo.offer.legs[cargo.index]?.pickup
   courierCase(model,state.parked||state.car?null:cargo,!state.parked&&!state.car&&delivery.receiving)
   if(!intro&&!view)feedback.update(p,vehicle,state.parked)
   for(const flame of model.flames){
     flame.visible=!state.parked&&!p.electric&&(p.boost||p.shift>.01&&p.v>9)
     flame.material.color.set(p.boost?0x59cdff:0xff6a0c)
     flame.scale.y=p.boost?.8+.16*Math.sin(elapsed*54):.28
     flame.position.copy(flame.userData.origin);flame.position.z+=flame.scale.y*.46
   }
   if(!drag){orbit*=Math.exp(-dt*6);lift*=Math.exp(-dt*6)}
   const eye=external?model.g.localToWorld(model.g.userData.eye.clone()):helmetEye(model,!intro&&save.camera===3,!!state.parked)
   if(p.phone>.25&&model.arms)model.arms.visible=false
   cam.resize(innerWidth,innerHeight)
   let camera
   walker?.hide()
   if(intro){
     const travel=save.reduceMotion?0:Math.sin(elapsed*.115)
     const yaw=.112+travel*.08
     const aspect=innerWidth/innerHeight
     if(!vehicle){
       walker??=walkingRider(scene,rideHeight)
       walker.update(model,save,{...p,walkVelocity:0,walkSpeed:0},p,2,dt)
     }
     const distance=(state.car?6.8:4.26)+Math.max(0,1.85-aspect)*1.15+travel*.12
     survey.fov=41
     survey.position.set(p.x-distance*Math.cos(yaw),y+.82+.1*travel,p.z-distance*Math.sin(yaw))
     survey.lookAt(p.x,y+(vehicle?.766:.97),p.z)
     survey.setViewOffset(innerWidth,innerHeight,innerWidth*(aspect<1?0:.109),0,innerWidth,innerHeight)
     camera=survey
   }else if(view?.site.kind==='entry'||view?.site.kind==='street'){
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
     const time=save.reduceMotion||external||!vehicle?2:elapsed-stoodAt
     let behind=0
     if(footCam||approachWalk){
       const delta=p.a-walkingAngle
       walkingAngle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*7))
       const u=Math.sin(walkingAngle),v=Math.cos(walkingAngle)
       for(let d=.4;d<=3.5;d+=.2){
         const x=p.x+u*d,z=p.z+v*d
         if(busy(x,z,.24)||stationary(x,z,.24))break
         behind=d
       }
       if(behind>1.4){
         walker??=walkingRider(scene,rideHeight)
         const center=walker.update(model,save,p,state.parked,time,dt)
         eyes.position.set(p.x+u*behind,center.y+1.02+headPitch*-1.3,p.z+v*behind)
         walkLook.set(center.x-u*.38,center.y+.18+headPitch*1.55,center.z-v*.38)
         eyes.lookAt(walkLook)
       }
     }
     if(behind<=1.4){
       eyes.position.set(p.x,rideHeight(p.x,p.z)+1.65+bob,p.z)
       eyes.rotation.set(headPitch,p.a,0,'YXZ')
     }
     camera=eyes
   }else camera=cam.update({...p,y,orbit,lift,eye,car:state.car},save,dt,{height:rideHeight,occupied:(x,z,r)=>busy(x,z,r)||stationary(x,z,r)})
   if(state.photo){
     walker?.hide()
     eyes.aspect=innerWidth/innerHeight;eyes.fov=state.photo.fov
     eyes.updateProjectionMatrix()
     eyes.position.set(p.x,rideHeight(p.x,p.z)+(state.parked?1.64:state.car?1.35:1.52),p.z)
     eyes.rotation.set(state.photo.pitch,state.photo.yaw,0,'YXZ')
     camera=eyes
   }else if(eyes.fov!==68){eyes.fov=68;eyes.updateProjectionMatrix()}
   if(link&&!intro){
     if(state.goal?.peer&&elapsed>=chase)chasing()
     peers??=createPeers({scene,link,ground:rideHeight,english:()=>save.lang==='en'})
     peers.update(p,camera,dt)
   }
   if(missions&&!view&&!state.parked&&!state.trial){
     missions.update(dt,camera,drive)
     if(!state.photo)camera=missions.view(camera)
   }
   habitat.update(p.x,p.z,intro?-1.83:p.a,save.graphics,options.season,save.reduceMotion?0:dt,
     Math.max(0,Math.min(1,(options.sun?.y??Math.sin((options.hour-6)/12*Math.PI))*2.2)))
   earth.update(camera,p,dt,options)
   scenery.update(p,save.graphics)
   const streetView=!!view?.detail||view?.site.kind==='entry'||view?.site.kind==='street'
   yard.update(p.x,p.z)
   humps.update(p.x,p.z)
   roadside.update(p.x,p.z,save.graphics)
   houses.update(p.x,p.z)
   film.update(p.x,p.z)
   wayside.update(p,dt,save.reduceMotion?0:elapsed,options,streetView||intro)
   pedestrians.update(p,dt,options,!!view||intro,delivery.curb||cargo?.offer.legs[cargo.index]?.site?.receiver)
   birds?.update(p,dt,options,save.reduceMotion)
   stage?.update(p,dt,{options,wetness:cinema?.puddle(p.x,p.z),flushed:birds?.flushed,paused:!!view})
   p.emergency=rescue.active
   if(!view&&!intro&&!state.parked&&!p.fall)for(const car of wayside.echo.cars){
     // One rush of air for each car met at speed, heard on its own side.
     const d=car.visible?gap(p,car):99
     if(d>13)car.met=false
     else if(d<4.6&&!car.met){
       car.met=true
       const rush=Math.hypot(p.v*Math.sin(p.a)-car.speed*Math.sin(car.a),p.v*Math.cos(p.a)-car.speed*Math.cos(car.a))
       if(rush>8)sound.pass?.(((car.x-p.x)*Math.cos(p.a)-(car.z-p.z)*Math.sin(p.a))/4,rush)
     }
   }
   if(!view&&!intro)sound.district(p,wayside.echo,options,!state.parked&&save.camera===3)
   // The locked opening shot faces Piano. Avoid compiling the facility
   // interiors and glazing outside its frustum during initial loading.
   if(!intro)facilities.update(view?.site.kind==='facility'?view.site.view:p,options)
   store.update(p,options)
   model.g.visible=!streetView&&!!vehicle&&(!state.photo||!!state.parked)
   contactShade.update(model,bikePose,options,model.g.visible&&!external)
   delivery.update(view||state.photo?null:state,elapsed,camera)
   if(!view&&!state.photo&&!intro)camera=delivery.shot(state,elapsed,camera)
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
   if(!intro&&save.graphics>0&&!cinema)cinema=createCinema({renderer,scene,geo,height,lights:earth.lighting})
   if(!cinema)reflect()
   if(!cinema?.render(camera,{p,options,save,dt,rider:model.g.matrixWorld,reflect,moving:!view&&!state.parked&&!state.photo})){
     if(state.photo)renderer.render(scene,camera)
     else lens.draw(scene,camera,model.g.position,p.v,dt,save,options.weather,intro||!!view||!!state.parked,intro)
   }
   if(cinema&&cinema.strikes!==strikes){strikes=cinema.strikes;stage?.thunder()}
   if(state.photo?.shutter){const capture=state.photo.shutter;state.photo.shutter=null;capture(renderer.domElement)}
   missions?.after()
 }
 function dispose(){
   if(state.parked)setParked(null)
   peers?.dispose();missions?.dispose();stage?.dispose();birds?.dispose();cinema?.dispose()
   life?.dispose()
   lens.dispose()
   contactShade.dispose()
   if(view)overview()
   pedestrians.dispose();store.dispose();local.dispose();scenery.dispose();plates.dispose();el('maneuver').hidden=true
   facilities.dispose();yard.dispose();humps.dispose();roadside.dispose()
   houses.dispose();film.dispose();patrol.dispose();rescue.dispose()
   delivery.dispose()
   feedback.dispose()
   el('touch').classList.remove('four-wheels')
   el('bike-wear').textContent='';chaseHud?.dispose()
   walker?.dispose();controller.abort();releaseBike();wake.dispose();habitat.dispose();wayside.dispose();earth.dispose()
   for(const item of [ring,arrow]){item.material.dispose();item.geometry.dispose()}
   scene.clear();renderer.renderLists.dispose()
   el('action').textContent=el('task').textContent=''
 }
 function start(point){
   if(intro){
     intro=false
     survey.clearViewOffset();survey.fov=49
     beginLife()
     chaseHud??=createWantedHud(t,()=>save.reduceMotion)
     state.life=life;state.options=options
     elapsed=0
   }
   if(!missions){
     const bumps=bumpsFrom(speedHumps),pro={...route,shops}
     birds=createBirds({scene,geo,habitat,height,shops:store.places})
     stage=createStage({sound,geo,survey:survey_,route:pro,bumps})
     missions=createMissions({state,p,save,options,t,toast,reward,target,clear,jump,menu,route:pro,geo,net,habitat,height,sync,addresses:destinations,
       onHandoff(index,pay){
         delivery.handoff({...state,job:{...state.missionJob,index:index+1}},elapsed)
         feedback.handoff(pay)
       },
       scene,renderer,sound,stage,bumps,payRate:()=>income.rate,getRider:()=>stance,hold:life.hold,held:()=>patrol.active||repairRequired(save),
       ready(){
         if(!hasRide(save))toast(t('اشترِ مركبة من السوق أو ابدأ بالتوصيل مشيًا','Buy a vehicle or start with a walking delivery'))
         else if(rescue.active||state.trial||state.phoneOpen)return false
         else if(patrol.active)toast(t('أنهِ المطاردة أولًا','End the pursuit first'))
         else if(state.job)toast(t('أكمل الطلب أو ألغِه أولًا من زر الطلبات','Finish or cancel your order first'))
         else if(repairRequired(save))toast(t('أصلح الدراجة قبل بدء المهمة','Repair your bike before a mission'))
         else{if(view)overview();return true}
         return false
       }})
   }
   const valid=point&&[point.x,point.z,point.a].every(Number.isFinite)
     &&Math.max(Math.abs(point.x),Math.abs(point.z))<2000
     &&route.safe(point.x,point.z)&&!state.obstacle(point.x,point.z)&&net.contact(point.x,point.z)
   jump({...valid?point:inbound(geo,net),inLane:true})
   if(valid&&point.foot&&!state.parked)walk()
   if(state.parked&&missionRequest.id){const id=missionRequest.id;missionRequest.id='';missions.begin(id)}
 }
 function checkpoint(){
   if(intro||view||state.trial||p.fall||p.airborne||patrol.active)return
   const at=state.onFootOnly?p:state.parked||p
   const spot=route.safe(at.x,at.z)&&net.contact(at.x,at.z)&&!state.obstacle(at.x,at.z)?at:rewind
   return {x:spot.x,z:spot.z,a:spot.a,foot:!!state.parked}
 }
 if(intro)jump({x:-104,z:-112,a:.815,inLane:true})
 else start()
 return {p,ride,start,selfPose,follow,meet,phoneOffers,acceptOffer,cancelOrder,phoneMap:atlas.phoneMap,takeDelivery,testDrive,endDrive,facility,visit,approach,footCamera(){footCam=!footCam;walkingAngle=p.a;return footCam},heal(){p.fall=0},checkpoint,dispose,walk,orders,get missions(){return missions},get touring(){return !!tour||!!state.trail||!!missions?.running},get viewing(){return !!view},back:()=>overview(),map:layer=>atlas.open(menu,layer),zoomRadar:atlas.zoomRadar,interact,pickup,reset:()=>command('reset'),
   stats:()=>({district:habitat.stats(),terrain:earth.stats,signs:scenery.markers.length}),state}
}
