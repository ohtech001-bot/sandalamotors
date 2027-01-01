import {setupLandscapeControls} from './landscapeControls.js'
import {createSmartphone} from './phone.js'
import {Smartphone,Download} from 'lucide'
import {setupInstall} from './appInstall.js'
import './appInstall.css'
import {transfer} from './phoneData.js'
import {currentVehicle,purchase,equip} from './catalog.js'
import {register,ils} from './fleet.js'
import {openMarket} from './marketPanel.js'
import './style.css'
import './cockpit.css'
import './showroom.css'
import './home.css'
import {profileSession} from './lifeProfiles.js'
import {openGuide,openPause,openProfiles} from './lifePanels.js'
import {createNotifications} from './notifications.js'
import {CircleHelp,Compass,Pause,Users,UserRoundPlus} from 'lucide'
import {Trophy,RotateCcw,Package} from 'lucide'
import {ridePads,walkPads,bindPads,applyPadScale} from './ridePads.js'
import {openPaddock} from './paddock.js'
import {readLife,startingCash,writeSave} from './storage.js'
import {detectPreset,presets} from './graphics.js'
import {bikeDamage,repairRequired,repairBike,shiftPay} from './damage.js'
import {serviceNotice,workshopShift} from './roadService.js'
import {createControls,guardRideKey} from './controls.js'
import {createInstruments} from './instruments.js'
import {loadCareer} from './career.js'
import {showSettings} from './settings.js'
import {createSharedWorld} from './worldPanel.js'
import {localize} from './localize.js'
import {createEvents} from './events.js'
import {Rotate3d,Plus,Minus,Scan,ChevronDown,Pipette,Banknote,VolumeX} from 'lucide'
import {setupVisits} from './visits'
import {createAudio} from './audio'
import {createIcons,ArrowRight,Footprints,Camera,Motorbike,ChevronLeft,ChevronRight,Volume2,MapPin,Warehouse,ShoppingBag,Play,ChevronsLeft,Gamepad2,Maximize,Settings,Map,X,Zap} from 'lucide'
import {bikes,gear,streets} from './data'
import {prepareBikes,prepareFrame,bikeCredits} from './superbike'
import {createRooms,bike} from './world'
import buildingLicense from './assets/map/CDLA-Permissive-2.0.txt?raw'
import {loadGeo} from './geo.js'
import {worldReady} from './worldLoad.js'
import {createExplorer} from './explorer.js'
import './lifeHud.css'
import './ridePads.css'
import './phone.css'
import {landscapeMode} from './landscape.js'
import {createHome} from './pro/home.js'
import transit from './assets/geodata/stops.json'
import commerce from './assets/geodata/commerce.json'
const $=s=>document.querySelector(s),dialog=$('dialog'),body=$('article'),icons={Trophy,Rotate3d,Plus,Minus,Scan,ChevronDown,Pipette,Banknote,ArrowRight,Footprints,Camera,Motorbike,ChevronLeft,ChevronRight,Volume2,MapPin,Warehouse,ShoppingBag,Play,ChevronsLeft,Gamepad2,Maximize,Settings,Map,X,Zap}
createIcons({icons:{...icons,Smartphone,Download,VolumeX,RotateCcw,Package,CircleHelp,Compass,Pause,Users,UserRoundPlus},nameAttr:'data-i'})
$('#touch').innerHTML=ridePads('k',ar=>ar)
$('#walk div').innerHTML=walkPads()
const menuButtons=[...document.querySelectorAll('#home button')]
const audioButton=$('header [data-a="audio"]')
const meters=createInstruments($('#speed'))
let phone
function setVolume(value){
 if(value>0)save.lastVolume=value
 save.volume=value
 sound.volume(value)
 phone?.master(value)
 const label=value?'كتم الصوت':'تشغيل الصوت'
 audioButton.title=label
 audioButton.setAttribute('aria-label',label)
 audioButton.classList.toggle('silent',!value)
}
let modelsReady=false,allModels
const missing=err=>{
 console.error(err)
 toast('تعذّر تحميل نماذج الدراجات الخارجية')
}
const models=()=>allModels??=prepareBikes().catch(missing).then(()=>{modelsReady=true})
const ownModel=()=>prepareFrame(save.id).catch(missing)
const graphics=detectPreset()
const session=profileSession()
const save=readLife({cash:startingCash,id:0,owned:[],items:[0,4],helmet:0,suit:4,meters:0,
 quality:presets[graphics],graphics,fov:63,best:0,volume:.64,camera:0,adaptive:true,lang:'ar',
 assist:true,autoGas:false,simulation:false,tilt:false,haptics:false,shake:.45,sensitivity:1,motionBlur:true,
 reduceMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,engineVolume:.88,effectsVolume:.9},session.slot)
applyPadScale(save.padScale)
$('#profileNumber').textContent=String(session.slot).padStart(2,'0')
loadCareer(save)
const controls=createControls(save)
function language(){
 document.documentElement.lang=save.lang
 document.documentElement.dir=save.lang==='en'?'ltr':'rtl'
 localize(save.lang)
}
language()
setupLandscapeControls()
const install=setupInstall()
createHome(save)
let active=false,page='',keys={},tryOn,rooms
let district,preview,previewAt=0,previewFailed=false,geoReady=false
const idle={v:0,rpm:1200,gear:0}
const sound=createAudio()
sound.mix(save.engineVolume,save.effectsVolume)
setVolume(save.volume)
const toast=createNotifications({save,sound,dialog})
let warning=false,level,purchased
const resetPads=bindPads(document,'[data-k]',(code,on)=>{keys[code]=on})
const clearKeys=()=>{resetPads();keys={}}
const events=createEvents({save,controls,sound,sync,toast,clearKeys,settings})
const visits=setupVisits(save,sound,{
 toast,
 purchase(i,color){
    if(!purchase(save,String(i),color))return false
    purchased=bikes[i].name;sync();return true
 },
 market(){marketplace(true)},
 heal(){district?.heal()},
 leave(home,ride){
    clearKeys()
    if(ride&&district?.state.parked){equip(save,save.id);district.takeDelivery()}
    sync()
    if(purchased){toast(purchased,{type:'purchase'});purchased=null}
    else if(ride)toast(t('دراجتك جاهزة','Ready to ride')+' · '+bikes[save.id].name)
 }
})
function sync(){
 for(const id of save.owned)if(!save.market.units[id])register(save,id)
 $('#money').textContent=save.cash.toLocaleString('en-US')
 document.body.classList.toggle('calm',!!save.reduceMotion)
 $('#showBike').textContent=currentVehicle(save)?.name||tFoot()
 const mileage=save.meters+save.career.xp*4
 const nextLevel=1+Math.floor(mileage/2000)
 if(level&&nextLevel>level)toast((save.lang==='en'?'Level ':'المستوى ')+nextLevel,{type:'level'})
 level=nextLevel
 $('#level').textContent=(save.lang==='en'?'Level ':'المستوى ')+(1+Math.floor(mileage/2000))
 $('#levelProgress').value=mileage%2000
 session.checkpoint(district?.checkpoint())
 if(!writeSave(save,session.slot)&&!warning){warning=true;toast(save.lang==='en'?'Storage unavailable. Progress is temporary.':'تعذّر الحفظ. تقدّمك مؤقت على هذا الجهاز.')}
}
function tFoot(){return save.lang==='en'?'On foot':'مشيًا'}
sync()
let dispose
function panel(id,title,html){
 dispose?.();dispose=null

 dialog.scrollTop=0
 dialog.dataset.panel=id
 phone?.close(true);page=id;clearKeys();$('dialog h2').textContent=title;body.innerHTML=html
 phone?.panel(id,dialog)

 if(!dialog.open){
   if(id==='shop')dialog.show()
   else dialog.showModal()
   dialog.scrollTop=0
 }
}
function close(){
 const fromSettings=page==='settings'
 const gearReturn=page==='shop'
 dispose?.();dispose=null;dialog.close();page='';toast.clear()
 if(fromSettings&&events.active)events.refresh()
 if(gearReturn){
   document.body.classList.remove('indoor')
   tryOn=null
   clearKeys()
 }
}
dialog.oncancel=e=>{e.preventDefault();close()}
function btn(action,title,style=''){return `<button class="${style}" data-a="${action}">${title}</button>`}
const balance=()=>'<div>الرصيد • '+ils(save.cash)+'</div>'
let marketChoice
function marketplace(atDoor=false,garageOnly=false){
 if(district?.state.trial){close();district.endDrive();return}
 if(district?.state.job||district?.state.patrol.active||district?.state.rescue.active){
   toast(t('أنهِ النشاط الحالي أولًا','Finish your current activity first'));return
 }
 panel('market',t('سوق المركبات','Vehicle market'),'')
 dispose=openMarket({body,save,t,sync,toast,sound,atDoor,garageOnly,choice:marketChoice,
   remember:value=>{marketChoice=value},
   route(){
     close()
     if(!district)explore('market')
     else district.visit('market')
   },
   showroom(r,color,price){close();visits.enter('showroom',false,false,{r,color,price})},
   take(){close();district.takeDelivery(garageOnly?'garage':'dealer')},
   test(r,color){close();district.testDrive(r,color)}
 })
}
function enterService(key){
 close();clearKeys()
 if(key==='market')marketplace(true)
 else if(key==='fleet')marketplace(false,true)
 else if(key==='garage'||key==='repair')garage()
 else if(key==='shop'){document.body.classList.add('indoor');shop()}
 else if(key==='events'||key==='training')events.open(false,key==='training')
 else if(['dealer','hospital','emergency'].includes(key)){
   visits.enter(key==='dealer'?'showroom':'hospital',false,key==='emergency')
 }
}
function garage(){
 if(save.market.active||!save.owned.length)return marketplace(false,true)
 panel('garage',save.lang==='en'?'Garage':'الكراج','')
 dispose=openPaddock({dialog,body,save,bike,close,sync,toast,dealer:()=>action('dealer'),gearShop:()=>action('shop'),
   workshop:()=>startWorkshop(garage)})
}
function startWorkshop(leave){
 if(shiftPay(save))dispose=workshopShift({save,t,panel,body,sync,sound,leave})
}
function atBike(){
 return active&&district&&!district.state.trial&&!events.active&&!visits.mode&&!page&&!district.viewing&&!district.state.parked&&!district.state.rescue.active
}
function roadsideService(){
 if(!atBike()||!repairRequired(save))return
 if(shiftPay(save))return startWorkshop(close)
 if(!repairBike(save))return
 clearKeys()
 sync()
 serviceNotice(save,false,t)
 toast(t('تمّ الإصلاح، يمكنك متابعة القيادة','Repaired. You can ride again.'))
}
function shop(previewId){
 const listPosition=page==='shop'?body.querySelector('.gearItems')?.scrollTop:0
 const focused=page==='shop'&&body.contains(document.activeElement)?document.activeElement.dataset.a:null
 const category=previewId<4?'helmet':'suit'
 tryOn=previewId==null?save:{...save,[category]:previewId}
 const list=gear.map(([name,c,cost],i)=>{
   if(i===8&&!save.items.includes(i))return ''
   const equipped=save.helmet===i||save.suit===i
   const tryButton=btn('try-'+i,'<i style="background:'+c+'"></i>'+name,'sample')
   const equip=btn('gear-'+i,equipped?'مجهّز':save.items.includes(i)?'تجهيز':'شراء '+ils(cost),equipped?'equipped':'')
   return '<div class="row'+(previewId===i?' selected':'')+'">'+tryButton+equip+'</div>'
 }).join('')
 panel('shop','متجر المعدات',balance()+'<small>'+t('المس القطعة لتجربتها واسحب لتدوير السائق.','Tap to try on. Drag to rotate the rider.')+
   '</small><div class="gearItems">'+list+'</div>')
 const rack=body.querySelector('.gearItems')
 if(listPosition)rack.scrollTop=listPosition
 if(focused)rack.querySelector('[data-a="'+focused+'"]')?.focus({preventScroll:true})
}
function settings(){
 showSettings({save,panel,controls,sync,sound,setVolume,language,toast,active})
}
function spend(cost){
 if(save.cash<cost){toast('رصيدك غير كافٍ • جرّب التوصيل');return false}
 transfer(save,-cost,'gear');return true
}
function createVillage(intro){
 return createExplorer({save,toast,sync,meters,action,enterService,controls,sound,clearKeys,intro,link:shared?.link,menu:{
   panel,close,dispose:f=>{dispose=f}
 }})
}
function releasePreview(){
 preview?.dispose()
 preview=null
 $('#home').classList.remove('live')
}
function paintMenu(now){
 if(previewFailed||document.hidden||!geoReady||document.body.classList.contains('loading'))return
 const interval=save.graphics<2?50:1000/30
 if(preview&&now-previewAt<interval-1)return
 try{
   if(!preview)preview=createVillage(true)
   preview.ride(save.reduceMotion?0:Math.min((now-previewAt)/1000,.08),{})
   previewAt=now
   $('#home').classList.add('live')
 }catch(e){
   previewFailed=true
   console.warn('Village preview unavailable',e)
   releasePreview()
 }
}
async function explore(start='entrance'){
 if(active)return
 document.body.classList.add('loading')
 try{
   await Promise.all([loadGeo(),ownModel()])
   geoReady=true
   district=preview||createVillage(true)
   preview=null
   $('#home').classList.remove('live')
   const site=start==='piano'?{x:-104,z:-112,a:Math.atan2(-19,1)}:null
   const destination=district.facility(start)
   district.start(destination?.stop||(start==='resume'||start==='services'?session.location():site))
   close();clearKeys()
   document.body.classList.add('riding','exploring')
   active=true
   shared?.enter()
   if(destination)district.approach(destination,start)
   else if(start==='services')district.map('facilities')
   else if(start==='walk'&&!district.state.parked)district.walk()
   else if(site)toast(t('بيانو كافيه · صندلة','Piano Coffee · Sandala'),{type:'discovery'})
   else if(!district.state.parked)toast(matchMedia('(pointer:coarse)').matches
     ?t('اضغط الخريطة واختر «الفيديو» لجولة صندلة','Tap the map → Video for a tour')
     :t('افتح الخريطة M واختر «الفيديو» لجولة صندلة','M · Map → Video for the recorded ride'))
 }catch(e){
   district?.dispose();district=null
   console.error(e);toast(t('تعذّر تشغيل خريطة صندلة','Could not load the map'))
 }finally{document.body.classList.remove('loading')}
}
function pause(){
 if(!active)return
 openPause({panel,t,save,model:currentVehicle(save)?.name||tFoot(),walking:district?.state.parked,damage:bikeDamage(save)})
}
function changeLife(slot,create){
 try{
   sync()
   if(!warning&&session.change(slot,create,save)){location.reload();return}
 }catch{ /* Preserve the current profile on storage failure. */ }
 toast(t('تعذّر تبديل الحفظ. بقيت حياتك الحالية مفتوحة.','Could not switch saves. Your current life is still open.'))
}
const t=(ar,en)=>save.lang==='en'?en:ar
phone=createSmartphone({save,sound,t,sync,slot:session.slot,getWorld:()=>district,action,clearKeys,toast,setVolume,
 market(choice){marketChoice=choice;action('market')}})
const shared=createSharedWorld({t,getWorld:()=>district,toast,panel,body,close})
function action(value){
 if(document.body.classList.contains('loading')||landscape.blocked)return
 const [act,n]=value.split('-'),i=Number(n)
 sound.unlock()
 // The menu answers at once. Only rooms with motorcycles wait for them.
 if(!modelsReady&&['events','multiplayer','rooms','market'].includes(act)&&!(shared&&act==='multiplayer')){
   document.body.classList.add('loading')
   models().then(()=>{document.body.classList.remove('loading');action(value)})
   return
 }
 if(act==='phone'){phone.toggle();return}
 if(phone.busy)return
 if(act==='audio'){setVolume(save.volume?0:save.lastVolume||.64);sync();if(save.volume)sound.cue(act);return}
 sound.cue(act)
 if(act==='full'){
   landscape.fullscreen().catch(()=>install.fullscreenHelp())
   return
 }
 if(act==='soundmix'){panel('soundmix',t('الصوت والهاتف','Sound & phone'),phone.settings()+btn('settings',t('عودة','Back')));return}
 if(act==='roadservice'){roadsideService();return}
 if(visits.mode){visits.command(act);return}
 if(act==='market'){
   const door=district?.facility('market')?.door
   marketplace(!!door&&district.state.parked&&Math.hypot(district.p.x-door.x,district.p.z-door.z)<1.5)
   return
 }
 if(act==='explore'){if(!district)explore();return}
 if(act==='play'){explore('services');return}
 if(['dealer','shop','garage'].includes(act)){
   if(!district)explore(act)
   else {close();district.visit(act)}
   return
 }
 if(act==='continue'){explore('resume');return}
 if(act==='piano'){explore('piano');return}
 if(act==='newlife'){openProfiles({panel,t,session,toast});return}
 if(act==='life'||act==='create'){changeLife(i,act==='create');return}
 if(act==='pause'){pause();return}
 if(act==='dismount'&&district){district.walk();return}
 if(district){
   if(act==='skip'){district.back();return}
   if(act==='map'){district.map();return}
   if(act==='zoomradar'){$('#radarZoom').textContent=district.zoomRadar();return}
   if(act==='interact'){district.interact();return}
   if(act==='pickup'){district.pickup();return}
   if(act==='orders'){district.orders();return}
   if(act==='recover'){district.reset();return}
   if(act==='home'){
     phone.close(true);shared?.leave();sync();district.dispose();district=null;active=false
     document.body.classList.remove('exploring','riding')
     close()
   }
 }
 // The village itself is the meeting place. Private race rooms stay one tap away.
 if(shared&&(act==='players'||act==='multiplayer')){
   if(district&&active)dispose=shared.open()
   else explore().then(()=>{if(active)dispose=shared.open()})
   return
 }
 if(['events','multiplayer','rooms'].includes(act)){if(!district)releasePreview();clearKeys();events.open(act!=='events');return}
 if(act==='camera'&&district?.state.parked){
   toast(district.footCamera()?t('كاميرا خلف الشخصية','Follow camera'):t('منظور الشخص الأول','First-person view'))
   return
 }
 if(act==='camera'){save.camera=(save.camera+1)%4;sync();toast(['كاميرا المطاردة','كاميرا منخفضة','كاميرا بعيدة','كاميرا الخوذة'][save.camera])}
 if(act==='close')close()
 if(act==='home'){clearKeys();close();sync()}
 if(act==='help')openGuide({panel,t})
 if(act==='credits')panel('credits','مصادر صندلة',`<p>الشوارع من <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a>. مخططات المباني من <a href="https://github.com/microsoft/GlobalMLBuildingFootprints" target="_blank" rel="noopener">Microsoft Global ML Building Footprints</a>.</p>
 <p>يعرض تبويب المحلات تسعة أماكن. المواقع المؤقتة غير مؤكدة، والواجهات ومهام التوصيل من تصميم اللعبة. المواقف من OpenStreetMap وموقع المشتل من Overture Places · Meta · CDLA-Permissive-2.0. الأشكال والمداخل تقديرية والملاحة مخصصة للعبة فقط.</p>
 <p>طقس صندلة من <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> وفق نماذج الطقس. الأذان بصوت بشري من <a href="https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg" target="_blank" rel="noopener noreferrer">Adam-synagda · CC0</a>. المواقيت فلكية تقريبية، وقد تختلف عن أذان المسجد.</p>
 ${btn('districtdata','تنزيل طبقات الاستكشاف · ODbL')}
 <p>خامات الأسفلت والتراب والبلاط من <a href="https://polyhaven.com/license" target="_blank" rel="noopener">Poly Haven · CC0</a>. استخدمنا منظر المدخل في خرائط Google مرجعًا بصريًا. اللوحات والمباني والنخيل تصاميم تقريبية.</p>
 <details><summary>ترخيص مخططات المباني</summary><pre dir="ltr" style="white-space:pre-wrap">${buildingLicense}</pre></details>
 ${btn('geo','تنزيل بيانات الشوارع · ODbL')}
 <p>تعتمد ألوان الحقول على قياسات الغطاء النباتي في ١٥ مارس و٢٤ مايو ٢٠٢٥. استُلهم شكل المسجد من <a href="https://www.palestineremembered.com/GeoPoints/Sandala_1548/Picture_117350.html" target="_blank" rel="noopener">صورة لصندلة</a>.</p>
 <small dir="ltr">Contains modified Copernicus Sentinel data 2025 · Sentinel-2 L2A via Element 84. Mapzen Terrain Tiles. SRTM and GMTED2010 data courtesy of the U.S. Geological Survey.</small>
 <p>استُخدمت ارتفاعات أرضية منقّحة. مواقع الأنشطة والحلبة والطريق الجبلي خيالية. أشكال الواجهات والبيوت البلاستيكية وتوزيع الأشجار تقريبية. يُستخدم هيكل مشترك لبعض الدراجات.</p>`+bikeCredits())
 if(act==='geo'){
   const a=document.createElement('a')
   const data={credit:'© OpenStreetMap contributors · https://www.openstreetmap.org/copyright',license:'https://opendatacommons.org/licenses/odbl/1-0/',coordinates:'x=(lon-35.3237725)*93945, z=(32.5231227-lat)*110895',streets}
   a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
   a.download='sandala-streets.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 if(act==='districtdata')loadGeo().then(({origin,roads,landuse,landmarks,buildings,village})=>{
   const a=document.createElement('a')
   const data={credit:'© OpenStreetMap contributors · https://www.openstreetmap.org/copyright',license:'https://opendatacommons.org/licenses/odbl/1-0/',other:'Microsoft Global ML Building Footprints CDLA-Permissive-2.0',buildingLicense,origin,roads,landuse,landmarks,buildings,transit,commerce,village}
   a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
   a.download='sandala-district.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }).catch(()=>toast('تعذّر تحميل الطبقات'))
 if(act==='settings')settings()
 if(act==='bike'&&save.owned.includes(i)){
 equip(save,i);sync();garage();dialog.scrollTop=0
 }
 if(act==='try')shop(i)
 if(act==='gear'){
 if(!gear[i]||i===8&&!save.items.includes(i))return
 if(!save.items.includes(i)){
 if(!spend(gear[i][2]))return
 save.items.push(i);toast(gear[i][0],{type:'item'})
 }
 save[i<4?'helmet':'suit']=i;sync();shop()
 }
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(a)action(a.dataset.a)})
window.onkeydown=e=>{
 if(landscape.blocked||install.open)return
 if(page==='shop'&&e.code==='Escape'){e.preventDefault();close();return}
 if(dialog.open)return
 if(phone.key(e))return
 if(events.active){events.key(e,keys);return}
 if(district?.viewing){
   if(['Escape','Enter','Space','KeyE','KeyM'].includes(e.code)){e.preventDefault();district.back()}
   return
 }
 if(visits.mode){
   if(e.target.matches('select,input')&&e.code!=='Escape')return
   if(e.repeat)return
   keys[e.code]=true
   const key=({Escape:'leave',KeyE:'inspect',KeyF:'walk',ArrowLeft:'next',ArrowRight:'previous'})[e.code]
   if(e.code.startsWith('Arrow')||key)e.preventDefault()
   if(key&&(!visits.state.free||['leave','inspect'].includes(key)))visits.command(key)
   return
 }
 if(!active){
   if(document.body.classList.contains('loading'))return
   const current=menuButtons.indexOf(e.target)
   if(['ArrowUp','ArrowDown'].includes(e.code)){
     e.preventDefault()
     const step=e.code==='ArrowDown'?1:-1,n=menuButtons.length
     const next=current<0?(step>0?0:n-1):(current+n+step)%n
     menuButtons[next].focus({preventScroll:true})
     if(!e.repeat){sound.unlock();sound.cue('focus')}
   }else if(e.code==='Enter'&&!e.repeat&&!e.target.closest('button,a,input,select')){
     e.preventDefault()
     action('continue')
   }
   return
 }
 guardRideKey(e)
 if(e.repeat)return
 keys[e.code]=true
 if(e.code==='KeyR'&&district)district.reset()
 if(e.code==='KeyF'&&district){e.preventDefault();district.walk();return}
 const act={KeyC:'camera',KeyM:'map',KeyB:'roadservice',KeyE:'interact',KeyQ:'orders',Escape:'pause'}[e.code]
 if(act){e.preventDefault();action(act)}
}
window.onkeyup=e=>keys[e.code]=false
function suspend(){
 phone.close(true);phone.interrupt(true)
 clearKeys();sound.mute(true)
 if(landscape.blocked)return
 if(events.active)events.pause()
 else if(active&&!dialog.open&&!visits.mode&&!district?.viewing)pause()
}
window.onblur=suspend
window.onfocus=()=>{sound.mute(landscape.blocked||document.hidden);phone.interrupt(landscape.blocked||document.hidden)}
document.addEventListener('visibilitychange',()=>{if(document.hidden){suspend();sync()}else window.onfocus()})
window.addEventListener('sandala-context',e=>{
 if(e.detail)suspend()
 else window.onfocus()
 toast(e.detail?'توقّف العرض مؤقتًا':'عاد العرض، يمكنك المتابعة')
})
let last=performance.now(),pendingLaunch=session.launch
window.addEventListener('sandala-rotate',()=>events.releaseInput())
const landscape=landscapeMode(blocked=>{
 events.releaseInput()
 if(blocked||document.hidden){phone.interrupt(true);phone.close(true);sound.mute(true)}
 else{sound.mute(false);phone.interrupt(false)}
})
function frame(now){
 let dt=Math.max(0,Math.min(.12,(now-last)/1000));last=now
 if(landscape.blocked){requestAnimationFrame(frame);return}
 if(pendingLaunch){
   if(document.hidden){requestAnimationFrame(frame);return}
   const start=pendingLaunch
   pendingLaunch=''
   explore(start).finally(()=>requestAnimationFrame(frame))
   return
 }
 const paused=dialog.open||install.open||document.hidden
 phone.tick(dt,!!(active&&district&&!paused&&!events.active&&!visits.mode&&!district.viewing&&!district.state.rescue.active&&!district.state.trial))
 serviceNotice(save,atBike(),t)
 if(events.active){
   if(!paused)events.frame(dt,keys)
   else sound.update(idle,'')
 }else if(page==='shop'&&!document.hidden){
   rooms??=createRooms()
   rooms.fitting(tryOn,now/1000)
   sound.update(idle,'showroom')
 }else if(visits.mode){
   if(!paused){
     rooms??=createRooms()
     visits.tick(dt,keys)
     if(visits.mode)rooms.inside(visits.mode,visits.state,save,now/1000,dt)
   }
   sound.update(idle,paused?'':visits.mode)
 }else if(district){
   if(!paused){district.ride(dt,keys);shared?.tick()}
   else clearKeys()
   sound.update(district.p,paused||district.viewing?'':'ride')
 }else{
   if(!paused)paintMenu(now)
   sound.update(idle,'')
 }
 requestAnimationFrame(frame)
}
// Hand control to the player while the village streams in behind the menu.
Promise.all([loadGeo(),ownModel()]).then(()=>{geoReady=true}).catch(()=>{previewFailed=true}).finally(()=>{worldReady();models()})
if(!pendingLaunch)document.body.classList.remove('loading')
requestAnimationFrame(frame)
window.addEventListener('pagehide',event=>{if(event.persisted)suspend();sync()})
window.addEventListener('pageshow',event=>{if(event.persisted)window.onfocus()})
