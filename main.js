import './style.css'
import './cockpit.css'
import './showroom.css'
import './home.css'
import './pwa.js'
import {Trophy,RotateCcw,Package} from 'lucide'
import {makeOffers,startOrder,tickOrder,completeOrder} from './dispatch.js'
import {openOrders,showOrder,deliveryMessage} from './orderDesk.js'
import {deliveryPin,legColor} from './deliveryMap.js'
import {ridePads,walkPads,bindPads} from './ridePads.js'
import {openPaddock} from './paddock.js'
import {readSave,writeSave} from './storage.js'
import {detectPreset,presets} from './graphics.js'
import {bikeSpec} from './equipment.js'
import {applyImpact,bikeDamage,wearSpec,repairRequired,repairBike,holdBike,shiftPay} from './damage.js'
import {serviceNotice,workshopShift} from './roadService.js'
import {createControls,guardRideKey} from './controls.js'
import {stepRide,resetMotion,followGround} from './dynamics.js'
import {createInstruments} from './instruments.js'
import {startRun,stepRun,resetRider,gateDistance,STEP,GATES} from './competition.js'
import {loadCareer,settle} from './career.js'
import {showSettings} from './settings.js'
import {localize} from './localize.js'
import {createEvents} from './events.js'
import {Rotate3d,Plus,Minus,Scan,ChevronDown,Pipette,Banknote,VolumeX} from 'lucide'
import {setupVisits} from './visits'
import {createAudio} from './audio'
import {createIcons,ArrowRight,Footprints,Camera,Motorbike,ChevronLeft,ChevronRight,Volume2,MapPin,Warehouse,ShoppingBag,Play,ChevronsLeft,Gamepad2,Maximize,Settings,Map,X,Zap} from 'lucide'
import {places,bikes,gear,trail,height,villageCircuit,cx,cz,streets,sites} from './data'
import {duration} from './dismount'
import {roadside,homes} from './streets'
import {prepareBikes,bikeCredits} from './superbike'
import {createWorld,bike} from './world'
import buildingLicense from './assets/map/CDLA-Permissive-2.0.txt?raw'
import {navigation} from './navigation'
import {loadGeo} from './geo.js'
import {createExplorer} from './explorer.js'
import './ridePads.css'
import {landscapeMode} from './landscape.js'
import {createHome} from './pro/home.js'
import transit from './assets/geodata/stops.json'
import commerce from './assets/geodata/commerce.json'
const routeTo=navigation(streets,trail)
const $=s=>document.querySelector(s),dialog=$('dialog'),body=$('article'),icons={Trophy,Rotate3d,Plus,Minus,Scan,ChevronDown,Pipette,Banknote,ArrowRight,Footprints,Camera,Motorbike,ChevronLeft,ChevronRight,Volume2,MapPin,Warehouse,ShoppingBag,Play,ChevronsLeft,Gamepad2,Maximize,Settings,Map,X,Zap}
createIcons({icons:{...icons,VolumeX,RotateCcw,Package},nameAttr:'data-i'})
$('#touch').innerHTML=ridePads('k',ar=>ar)
$('#walk div').innerHTML=walkPads()
const menuButtons=[...document.querySelectorAll('#home .launch button')]
const audioButton=$('header [data-a="audio"]')
const meters=createInstruments($('#speed'))
function setVolume(value){
 if(value>0)save.lastVolume=value
 save.volume=value
 sound.volume(value)
 const label=value?'كتم الصوت':'تشغيل الصوت'
 audioButton.title=label
 audioButton.setAttribute('aria-label',label)
 audioButton.classList.toggle('silent',!value)
}
const models=prepareBikes().catch(err=>{
 console.error(err)
 toast('تعذّر تحميل نماذج الدراجات الخارجية')
})
const graphics=detectPreset()
const save=readSave({cash:500,id:0,owned:[0],items:[0,4],helmet:0,suit:4,meters:0,
 quality:presets[graphics],graphics,fov:63,best:0,volume:.64,camera:0,adaptive:true,lang:'ar',
 assist:true,autoGas:false,simulation:false,tilt:false,haptics:false,shake:.45,sensitivity:1,motionBlur:true,
 reduceMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,engineVolume:.88,effectsVolume:.9})
loadCareer(save)
const controls=createControls(save)
function language(){
 document.documentElement.lang=save.lang
 document.documentElement.dir=save.lang==='en'?'ltr':'rtl'
 localize(save.lang)
}
language()
createHome(save)
let active=false,render,near,page='',timer,keys={}
let district
const blocks=[],p={x:-104.9,z:11,a:.046,v:0,lean:0,tilt:0,boost:false,fuel:100,fall:0,distance:0,steer:0,gear:0,rpm:1200,traffic:[],goal:null,race:null}
resetMotion(p)
let returnToGarage=false,shopRoute=null,showRoute=null,tryOn=null
const sound=createAudio()
sound.mix(save.engineVolume,save.effectsVolume)
setVolume(save.volume)
let warning=false,accumulator=0
const resetPads=bindPads(document,'[data-k]',(code,on)=>{keys[code]=on})
const clearKeys=()=>{resetPads();keys={};accumulator=0}
const events=createEvents({save,controls,sound,sync,toast,clearKeys,settings})
const visits=setupVisits(save,sound,{
 toast,
 purchase(i,color){
    if(!bikes[i]||bikes[i].unlock||save.owned.includes(i)||!spend(bikes[i].price))return false
    save.owned.push(i);save.id=i;save.colors[i]=color;sync();return true
 },
 heal(){p.fuel=100},
 leave(home,ride){
    keys={};sync()
    if(showRoute){
      const back=showRoute;showRoute=null
      back.ride=ride
      crossing(back,true)
      return
    }
    if(ride&&home){jump(0);play()}
    else if(home&&returnToGarage)garage()
    else if(ride)toast('دراجتك جاهزة • '+bikes[save.id].name)
 }
})
function sync(){
 $('#money').textContent=save.cash.toLocaleString('en-US')
 const mileage=save.meters+save.career.xp*4
 $('#level').textContent=(save.lang==='en'?'Level ':'المستوى ')+(1+Math.floor(mileage/2000))
 $('#levelProgress').value=mileage%2000
 if(!writeSave(save)&&!warning){warning=true;toast(save.lang==='en'?'Storage unavailable. Progress is temporary.':'تعذّر الحفظ. تقدّمك مؤقت على هذا الجهاز.')}
}
sync()
function toast(msg){
 const o=$('output');(dialog.open?dialog:document.body).append(o);o.hidden=false;o.textContent=msg
 clearTimeout(timer);timer=setTimeout(()=>o.hidden=true,2600)
}
let dispose
function panel(id,title,html){
 dispose?.();dispose=null

 dialog.dataset.panel=id
 page=id;clearKeys();$('dialog h2').textContent=title;body.innerHTML=html

 if(!dialog.open){
   if(id==='shop')dialog.show()
   else dialog.showModal()
   dialog.scrollTop=0
 }
}
function close(){
 const fromSettings=page==='settings'
 const gearReturn=shopRoute&&page==='shop'
 dispose?.();dispose=null;dialog.close();page='';$('output').hidden=true
 if(fromSettings&&events.active)events.refresh()
 if(gearReturn){
   const back=shopRoute
   document.body.classList.remove('indoor')
   tryOn=shopRoute=null
   crossing(back,true)
 }
}
dialog.oncancel=e=>{e.preventDefault();close()}
function btn(action,title,style=''){return `<button class="${style}" data-a="${action}">${title}</button>`}
function row(label,action,title){return '<div class="row"><span>'+label+'</span>'+btn(action,title)+'</div>'}
const balance=()=>'<div>الرصيد • '+save.cash+' عملة</div>'
function crossing(route,reverse=false){
 if(!ready())return
 resetMotion(p)
 keys={};stunt=0
 const {key}=route,[x,z]=sites[key]
 const arrive=!reverse&&!route.home
 if(!arrive)Object.assign(p,{x:x+16.2,z:z+.7,a:0})
 const park={x:x+16.2,z:z+.7}
 p.entry={key,route,door:{x:x+9.87,z},elapsed:0,reverse,park,start:{x:p.x,z:p.z,a:p.a},
          approach:arrive?Math.min(1.45,Math.hypot(p.x-park.x,p.z-park.z)/7):0}
 Object.assign(p,{v:0,gear:0,steer:0,lean:0,tilt:0,boost:false,brake:false,traffic:[]})
 document.body.classList.add('crossing')
 $('#skip').textContent=reverse?'تخطّي العودة':'تخطّي الدخول'
 $('#skip').hidden=false
}
function finishCrossing(){
 const {route,reverse,park}=p.entry
 document.body.classList.remove('crossing');$('#skip').hidden=true
 Object.assign(p,{...park,a:0,entry:null})
 if(reverse){
   if(route.home&&route.ride)play()
   else if(route.home&&route.garage)garage()
   else if(route.ride)toast('دراجتك جاهزة • '+bikes[save.id].name)
 }else if(route.key==='dealer'){
   showRoute=route
   visit('showroom')
 }else{
   shopRoute=route
   document.body.classList.add('indoor')
   shop()
 }
}
function visit(type,injured=false){
 if(!ready())return
 resetMotion(p)
 returnToGarage=page==='garage'
 close();keys={};stunt=0
 Object.assign(p,{v:0,tilt:0,lean:0,boost:false,steer:0,gear:0,rpm:1200})
 visits.enter(type,!active,injured)
}
function garage(){
 panel('garage',save.lang==='en'?'Garage':'الكراج','')
 dispose=openPaddock({dialog,body,save,bike,close,sync,toast,dealer:()=>action('dealer'),gearShop:()=>action('shop'),
   workshop:()=>startWorkshop(garage)})
}
function startWorkshop(leave){
 if(shiftPay(save))dispose=workshopShift({save,t,panel,body,sync,sound,leave})
}
function atBike(){
 return active&&!events.active&&!visits.mode&&!page&&(district?
   !district.viewing&&!district.state.parked:!p.race&&!p.entry&&!p.tour&&!p.fall)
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
 const category=previewId<4?'helmet':'suit'
 tryOn=previewId==null?save:{...save,[category]:previewId}
 const list=gear.map(([name,c,cost],i)=>{
   if(i===8&&!save.items.includes(i))return ''
   const equipped=save.helmet===i||save.suit===i
   const tryButton=btn('try-'+i,'<i style="background:'+c+'"></i>'+name,'sample')
   const equip=btn('gear-'+i,equipped?'مجهّز':save.items.includes(i)?'تجهيز':'شراء '+cost,equipped?'equipped':'')
   return '<div class="row'+(previewId===i?' selected':'')+'">'+tryButton+equip+'</div>'
 }).join('')
 panel('shop','متجر المعدات',balance()+'<small>اضغط على الاسم للتجربة واسحب لتدوير السائق</small>'+list)
}
function settings(){
 showSettings({save,panel,controls,sync,sound,setVolume,language,toast,active})
}
function map(all=false){
 panel('map','خريطة صندلة','<canvas width="810" height="640" title="اختر موقعًا لتحديده في القائمة"></canvas><small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · مواقع الأنشطة تخيّلية · <a href="https://www.google.com/maps/search/?api=1&amp;query=32.5231227%2C35.3237725" target="_blank" rel="noopener">صندلة على Google Maps</a></small><div class="pair">'+btn(all?'map':'region',all?'شوارع القرية':'كامل المنطقة')+btn('drone','جولة جوية')+'</div>'+(p.goal?btn('cancel','إلغاء المهمة الحالية'):'انتقال سريع')+places.map(([name,x,z],i)=>row(name+' • '+Math.round(Math.hypot(x-p.x,z-p.z))+' م','go-'+i,p.goal?'إنهاء المهمة والانتقال':'انتقال')).join(''))
 draw($('article canvas'),true,all)
}
function spend(cost){
 if(save.cash<cost){toast('رصيدك غير كافٍ • جرّب التوصيل');return false}
 save.cash-=cost;return true
}
function jump(i){
 const [,x,z]=places[i]
 stunt=0;keys={};contact=null
 resetMotion(p)
 Object.assign(p,{slide:0,stuntTime:0,airHeight:0,x,z:z+4,v:0,a:i===7?Math.PI:i===8?Math.atan(85/65):0,fall:0,tilt:0,lean:0,steer:0,gear:0,traffic:[],rpm:1250,boost:false,goal:null,race:null})
 if(i===1)Object.assign(p,{x:125.3,a:-.14})
 if(i===5)Object.assign(p,{z:-151.5,a:Math.PI/2})
 p.route=null
 near=places[i]
}
function ready(){
 if(!render){
 try{render=createWorld(blocks,save)}catch(e){console.error(e);toast('تعذّر تشغيل الرسوم الثلاثية. تحقق من دعم WebGL 2');return}
 }
 return true
}
function play(){
 if(!ready())return
 document.body.classList.add('riding');active=true;close()
 toast('اضغط M للخريطة أو استخدم زر الخريطة')
}
async function explore(){
 if(active)return
 document.body.classList.add('loading')
 try{
   await loadGeo()
   district=createExplorer({save,toast,sync,meters,action,controls,sound,clearKeys,menu:{
     panel,close,dispose:f=>{dispose=f}
   }})
   close();clearKeys()
   document.body.classList.add('riding','exploring')
   active=true
   toast(save.lang==='en'?'M · Map → Video for the recorded ride':'افتح الخريطة M واختر «الفيديو» لجولة صندلة')
 }catch(e){console.error(e);toast(save.lang==='en'?'Could not load the map':'تعذّر تشغيل خريطة صندلة')}
 finally{document.body.classList.remove('loading')}
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
function tourButtons(){
 for(const button of document.querySelectorAll('#tour button')){
   const [act,index]=button.dataset.a.split('-')
   const on=act==='scene'?p.viewpoint===+index:(save.season==='late')===!!+index
   button.setAttribute('aria-pressed',String(on))
 }
}
const t=(ar,en)=>save.lang==='en'?en:ar
function classicLeg(job){
 const site=job.offer.legs[job.index].site
 p.goal={...site.stop,name:t(site.ar,site.en),job}
 p.route=null
}
function classicOrders(){
 if(!p.goal?.job&&repairRequired(save))return toast(t('أصلح الدراجة قبل استلام الطلب','Repair your bike before taking an order'))
 if(p.race||p.fall||p.goal&&!p.goal.job)return toast(t('أكمل المهمة الحالية أو ألغها من الخريطة','Finish or cancel the current mission first'))
 const labels=['Showroom','Garage','Rider gear','Delivery office','Hospital','Police station','Mosque','Circuit','Mountain road','Summit']
 const sites=places.map(([ar,x,z],id)=>({id,ar,en:labels[id],stop:{x,z}}))
 const job=p.goal?.job
 const offers=job?[]:makeOffers({start:p,shops:[sites[3]],destinations:[1,2,4,5,7,9].map(i=>sites[i]),
   route:(a,b)=>routeTo(a.x,a.z,b),round:save.courier.count})
 if(!job&&!offers.length)return toast(t('عُد إلى طريق متصل','Rejoin the road network'))
 openOrders({menu:{panel,close,dispose:f=>{dispose=f}},save,offers,job,liveRoute:job&&routeTo(p.x,p.z,p.goal),roads:streets,sound,
   accept:offer=>classicLeg(startOrder(offer)),
   cancel:()=>{p.goal=p.route=null;toast(t('أُلغِي الطلب','Order cancelled'))}})
}
function action(value){
 if(document.body.classList.contains('loading'))return
 if(p.entry){if(value==='skip')finishCrossing();return}
 const [act,n]=value.split('-'),i=Number(n)
 sound.unlock()
 if(act==='audio'){setVolume(save.volume?0:save.lastVolume||.64);sync();if(save.volume)sound.cue(act);return}
 sound.cue(act)
 if(act==='roadservice'){roadsideService();return}
 if(visits.mode){visits.command(act);return}
 if(act==='explore'){explore();return}
 if(district){
   if(act==='skip'){district.back();return}
   if(act==='map'){district.map();return}
   if(act==='zoomradar'){$('#radarZoom').textContent=district.zoomRadar();return}
   if(act==='interact'){district.interact();return}
   if(act==='pickup'){district.pickup();return}
   if(act==='orders'){district.orders();return}
   if(act==='recover'){district.reset();return}
   if(['home','dealer','shop'].includes(act)){
     district.dispose();district=null;active=false
     document.body.classList.remove('exploring','riding')
     if(act!=='home')close()
   }
 }
 if(act==='events'){events.open();return}
 if(act==='camera'){save.camera=(save.camera+1)%4;sync();toast(['كاميرا المطاردة','كاميرا منخفضة','كاميرا بعيدة','كاميرا الخوذة'][save.camera])}
 if(act==='region')map(true)
 if(act==='drone'){
   close();p.tour=.01;p.viewpoint=0;p.fixed=false;keys={}
   $('#tour').hidden=$('#skip').hidden=false
   $('#skip').textContent='العودة للقيادة'
   document.body.classList.add('crossing');tourButtons()
 }
 if(act==='scene'&&p.tour){p.viewpoint=i;p.tour=.01;p.fixed=i!==0;tourButtons()}
 if(act==='month'&&p.tour){save.season=i?'late':'spring';p.fixed=true;sync();tourButtons()}
 if(act==='skip'&&p.tour){p.tour=0;$('#skip').hidden=$('#tour').hidden=true;document.body.classList.remove('crossing')}
 if(act==='full'){landscape.fullscreen().catch(()=>toast('ملء الشاشة غير متاح'));return}
 if(act==='play')play()
 if(act==='close')close()
 if(act==='home'){active=false;p.race=p.goal=p.route=null;clearKeys();document.body.classList.remove('riding');close();sync()}
 if(act==='help')panel('help','طريقة اللعب',`<p>في «استكشف صندلة» افتح الخريطة بزر M أو الساعة لاختيار الفصل والطقس. اضغط على طريق أو اختر محطة، ثم اختر «ارسم المسار» أو «انتقال» أو «مشاهدة». اسحب لتدوير المنظر. اضغط R للعودة إلى طريق آمن.</p>
 <p>اضغط «جولة من طريق 60» لتبدأ من المدخل الشمالي الغربي واتبع المسار الذهبي نحو وسط القرية. اضغط 1× لتغيير مقياس الخريطة المصغّرة. يعرض تبويب «المداخل» الطرق المعبّدة والمسارات الزراعية.</p>
 <p>افتح الطلبات بزر Q أو زر الطرد. اتبع الأسهم الفيروزية إلى نقطة الاستلام ثم البرتقالية إلى مكان التسليم. خفّف السرعة إلى 25 كم/س أو أقل داخل العلامة.</p>
 <p>عند تلف 30٪ تتوقف الدراجة. اضغط B أو زر الإصلاح وادفع عملتين عن كل نقطة تلف. إذا نقص الرصيد، ركّب عجلات في الورشة ثم عُد للدفع.</p>
 <p>استخدم الأسهم أو WASD للقيادة والفرملة والرجوع. على الهاتف استخدم أزرار اللمس.</p>
 <p>غيّر الكاميرا بزر C. في الصالة اسحب أفقيًا لتدوير الدراجة وعموديًا لتغيير زاوية النظر. قرّب بإصبعين أو بعجلة الفأرة. اضغط اسم الدراجة لاختيار طراز، وجرّب الألوان قبل الدفع. للتجول تحرك بالأسهم واضغط E لفحص أقرب دراجة.</p>
 <p>اضغط المسافة مع التوجيه فوق 18 كم/س للانزلاق. اضغط Ctrl فوق 22 كم/س لرفع العجلة، وأفلته لإنزالها. في المغامرة الكلاسيكية أفلته قبل مرور 4 ثوانٍ لتجنّب السقوط.</p>
 <p>كل 100 متر تكسب عملة، ويتضاعف الربح أثناء الحركات. اضغط Shift للنايتروس واتركه ليشحن.</p>
 <p>افتح الخريطة بـ M وانتقل إلى موقع، ثم اضغط E أو زر الموقع. اضغط Esc للإيقاف.</p>`+btn('close','فهمت','primary'))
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
 if(act==='map')map()
 if(act==='go'){jump(i);close()}
 if(act==='cancel'){p.goal=p.race=null;close()}
 if(act==='interact'&&near&&!p.fall)action(near[3])
 if(act==='garage')garage()
 if(act==='dealer'||act==='shop'){
   const route={key:act,home:!active,garage:page==='garage'}
   close();crossing(route)
 }
 if(act==='bike'&&save.owned.includes(i)){
 save.id=i;sync();garage();dialog.scrollTop=0
 }
 if(act==='try')shop(i)
 if(act==='gear'){
 if(!gear[i]||i===8&&!save.items.includes(i))return
 if(!save.items.includes(i)){
 if(!spend(gear[i][2]))return
 save.items.push(i)
 }
 save[i<4?'helmet':'suit']=i;sync();shop()
 }
 if((act==='delivery'||act==='orders')&&active)classicOrders()
 if(act==='race'){
 if(p.goal)return toast('لديك مهمة قيد التنفيذ')
 panel('race','حلبة صندلة','تسابق مع ثلاثة درّاجين عبر 12 بوابة. أكمل اللفة لتربح من 150 إلى 400 عملة حسب مركزك.'+(save.best?'<p>أفضل زمن لك '+save.best.toFixed(1)+' ث</p>':'')+btn('start','ابدأ السباق','primary'))
 }
 if(act==='start'){
   jump(7)
   p.race=startRun(villageCircuit,{id:save.id,mode:'quick',laps:1,difficulty:1,assist:save.assist,simulation:save.simulation,weather:'clear'},save)
   racePose();close()
 }
 if(act==='trail'||act==='peak'){
 if(p.goal)return toast('لديك مهمة قيد التنفيذ')
 const [name,x,z]=places[act==='trail'?9:8];p.goal={name,x,z,reward:220};toast('اتبع الطريق الترابي إلى '+name)
 }
 if(act==='hospital')visit('hospital')
 if(act==='police')panel('police','مركز الشرطة','التزم بالمسار وتخفّف من السرعة عند الاقتراب من المشاة. الاصطدام بالمباني بسرعة عالية يؤدي إلى السقوط.'+btn('close','متابعة'))
 if(act==='mosque')panel('mosque','مسجد صندلة','استراحة في وسط المدينة'+btn('close','متابعة الرحلة'))
}
function racePose(){
 const run=p.race
 const rider=run.player
 for(const k of [...blendKeys,'v','shift','fuel','steer','rpm','gear','gas','brake','boost','voice','electric',
    'throttle','brakeForce','slip','slide','surface','dirt','acceleration','frontRate','rearRate',
    'frontRateMps','rearRateMps','roadDistance','airborne','vertical'])p[k]=rider[k]
 p.goal=villageCircuit.at(gateDistance(run))
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(a)action(a.dataset.a)})
window.onkeydown=e=>{
 if(landscape.blocked)return
 if(page==='shop'&&e.code==='Escape'){e.preventDefault();close();return}
 if(dialog.open)return
 if(events.active){events.key(e,keys);return}
 if(district?.viewing){
   if(['Escape','Enter','Space','KeyE','KeyM'].includes(e.code)){e.preventDefault();district.back()}
   return
 }
 if(p.tour){
   if(e.code==='Escape'||e.code==='KeyM'){action('skip');e.preventDefault()}
   return
 }
 if(p.entry){if(['Escape','Space','Enter'].includes(e.code)){e.preventDefault();finishCrossing()}return}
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
     action('explore')
   }
   return
 }
 guardRideKey(e)
 if(e.repeat)return
 keys[e.code]=true
 if(e.code==='KeyR'&&p.race)resetRider(p.race)
 if(e.code==='KeyR'&&district)district.reset()
 if(e.code==='KeyF'&&district){e.preventDefault();district.walk();return}
 const act={KeyC:'camera',KeyM:'map',KeyB:'roadservice',KeyE:'interact',KeyQ:'orders',Escape:'settings'}[e.code]
 if(act){e.preventDefault();action(act)}
}
window.onkeyup=e=>keys[e.code]=false
function suspend(){
 clearKeys();sound.mute(true)
 if(landscape.blocked)return
 if(events.active)events.pause()
 else if(active&&!dialog.open&&!visits.mode&&!p.entry&&!p.tour&&!district?.viewing)settings()
}
window.onblur=suspend
window.onfocus=()=>sound.mute(landscape.blocked)
document.addEventListener('visibilitychange',()=>{if(document.hidden){suspend();sync()}else sound.mute(landscape.blocked)})
window.addEventListener('sandala-context',e=>{
 if(e.detail)suspend()
 else sound.mute(landscape.blocked)
 toast(e.detail?'توقّف العرض مؤقتًا':'عاد العرض، يمكنك المتابعة')
})
let streetMap
function baseMap(c,full){
 const line=(points,color,width)=>{
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach(([x,z])=>c.lineTo(x,z));c.stroke()
 }
 c.fillStyle='#2a3b42'
 for(const poly of homes){
   c.beginPath();poly.forEach(([x,z])=>c.lineTo(x,z));c.fill()
 }
 c.lineCap='round';c.lineJoin='round'
 for(const road of streets)line(road.points,road.kind==='track'?'#9d7954':road.kind==='trunk'?'#a99d7b':'#91a5ba',road.width*(full?1.54:1))
 line(Array.from({length:110},(_,i)=>[trail(-550-5*i),-550-5*i]),'#ba8156',12)
 line(Array.from({length:81},(_,i)=>[cx-100*Math.cos(i*Math.PI/40),cz+100*Math.sin(i*Math.PI/40)]),'#93a7ba',20)
}
function draw(canvas,full=false,all=false){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,k=full?(all?.36:.92):.665
 c.fillStyle='#101d2c';c.fillRect(0,0,w,h)
 c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(full?(all?94:0):-p.x,full?(all?304:-30):-p.z)
 function line(points,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach(([x,z])=>c.lineTo(x,z));c.stroke()
 }
 if(full)baseMap(c,true)
 else{
   if(!streetMap){
     streetMap=document.createElement('canvas')
     streetMap.width=1040;streetMap.height=1180
     const pen=streetMap.getContext('2d')
     pen.scale(k,k);pen.translate(885,1160);baseMap(pen,false)
   }
   c.drawImage(streetMap,-885,-1160,streetMap.width/k,streetMap.height/k)
   c.lineCap='round';c.lineJoin='round'
 }
 if(!full)for(const [,x,z] of places){
   c.fillStyle='#ff832d';c.beginPath();c.arc(x,z,7,0,7);c.fill()
 }
 if(p.goal){
 const {x,z}=p.goal
 if(p.route)line(p.route.points,p.goal.job?legColor(p.goal.job):'#ffca42',full?5/k:6)
 else if(p.race)line([[p.x,p.z],[x,z]],'#ffca42',3)
 const s=full?1:Math.min(1,115/Math.hypot(x-p.x,z-p.z))
 if(p.goal.job){
   const m=Math.min(1,100/Math.hypot(x-p.x,z-p.z))
   if(!full)deliveryPin(c,p.goal.job,p.x+(x-p.x)*m,p.z+(z-p.z)*m,1.3)
 }else{
   c.fillStyle='#ffcf29';c.beginPath();c.arc(p.x+(x-p.x)*s,p.z+(z-p.z)*s,12,0,7);c.fill()
 }
 }
 if(full){
   // Keep the labels apart at both zoom levels. Stems end at the exact pins.
   const labels=all?[[240,365],[425,569],[570,467],[216,432],[245,515],[531,321],[554,401],[672,543],[261,213],[422,97]]:
     [[193,225],[535,553],[523,397],[144,310],[192,464],[440,95],[515,299],[677,440]]
   const matrix=c.getTransform()
   c.resetTransform()
   c.font='900 23px Cairo';c.textAlign='center';c.lineJoin='round'
   labels.forEach(([u,v],i)=>{
     const [name,x,z]=places[i],dot=matrix.transformPoint({x,y:z})
     line([[u,v],[dot.x,dot.y]],'#ffb071',2)
     const active=p.goal?.job&&x===p.goal.x&&z===p.goal.z
     const accent=active?legColor(p.goal.job):'#ff832d'
     c.fillStyle=accent;c.strokeStyle='#141d2b';c.lineWidth=3
     c.beginPath();c.arc(dot.x,dot.y,8,0,7);c.fill();c.stroke()
     c.fillStyle='#071323f5';c.beginPath();c.roundRect(u-82,v-21,164,42,9);c.fill()
     c.fillStyle=active?accent:'#fff';c.fillText(name,u,v+7,152)
   })
   if(p.goal?.job){
     const pos=matrix.transformPoint({x:p.goal.x,y:p.goal.z})
     deliveryPin(c,p.goal.job,pos.x,pos.y,1.48)
   }
   canvas.onclick=e=>{
     const r=canvas.getBoundingClientRect(),s=Math.min(r.width/w,r.height/h)
     const X=(e.clientX-r.left-r.width/2)/s+w/2,Y=(e.clientY-r.top-r.height/2)/s+h/2
     const i=labels.findIndex(([u,v],j)=>{
       const [,x,z]=places[j],dot=matrix.transformPoint({x,y:z})
       return Math.abs(u-X)<83&&Math.abs(v-Y)<23||Math.hypot(dot.x-X,dot.y-Y)<16
     })
     if(i>=0){
       const b=$('[data-a="go-'+i+'"]')
       b.focus({preventScroll:true});b.scrollIntoView({block:'center',behavior:'smooth'})
       b.parentNode.animate([{borderColor:'#ff802b',background:'#854517'},{borderColor:'#dae7ff40'}],1700)
     }
   }
   c.setTransform(matrix)
 }
 c.translate(p.x,p.z);c.rotate(-p.a)
 if(full)c.scale(1/k,1/k)
 c.fillStyle='#42ecff';c.beginPath();c.moveTo(0,-18);c.lineTo(13,14);c.lineTo(0,8);c.lineTo(-13,14);c.fill()
 c.strokeStyle='#041833';c.lineWidth=2;c.stroke();c.restore()
}
let stunt=0,credit=0,contact
// Use the closest footprint edge for a glancing strike, including the
// rotated houses. Traffic uses the same box as the collision test.
function normalSpeed(obj,x,z,vx,vz){
 if(!obj.poly)return Math.abs(x-obj.x)-obj.w>Math.abs(z-obj.z)-obj.d?Math.abs(vx):Math.abs(vz)
 let best=Infinity,normal=0
 for(let i=0,j=obj.poly.length-1;i<obj.poly.length;j=i++){
   const [a,b]=obj.poly[j],[c,d]=obj.poly[i],dx=c-a,dz=d-b,len=dx*dx+dz*dz
   if(!len)continue
   const u=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/len))
   const dist=(x-a-u*dx)**2+(z-b-u*dz)**2
   if(dist<best){best=dist;normal=Math.abs(vx*dz-vz*dx)/Math.sqrt(len)}
 }
 return normal
}
function impact(spec,kind,speed,normal){
 const {loss,damage}=applyImpact(save,spec,{kind,speed,normalSpeed:normal})
 if(!loss)return
 sync()
 sound.event('hit')
 toast(t('تلف الدراجة ','Bike damage ')+damage+'% · '+t('الإصلاح في الكراج','Visit the garage for repairs'))
}
function crash(){
 if(save.haptics)navigator.vibrate?.([52,35,32])
 resetMotion(p)
 p.fall=.01;p.v=0;p.tilt=0;p.boost=false;p.gear=0;p.rpm=0;stunt=0;keys={}
 toast(t('الإسعاف في الطريق','Ambulance on the way')+' · '+t('التلف ','Damage ')+bikeDamage(save)+'%')
}
function update(dt,input,spec){
 if(p.fall){p.fall+=dt;if(p.fall>3.4){jump(4);visit('hospital',true)}return}
 if(p.race){
   const run=p.race
   stepRun(run,input)
   for(const name of run.events){
     sound.event(name)
     if(save.haptics&&name==='hit')navigator.vibrate?.(52)
   }
   run.events.length=0
   racePose()
   if(run.done){
     save.best=Math.min(save.best||Infinity,run.player.finish)
     const prize=settle(run,save)
     toast('المركز '+run.position+' من 4 • '+run.time.toFixed(1)+' ث • +'+prize.coins+' عملة')
     p.race=p.goal=null;sync()
   }
   return
 }
 if(repairRequired(save)){
   holdBike(p)
   if(p.goal?.job)updateDelivery(dt)
   return
 }
 const {x,z,v,a,distance,frontSpin,rearSpin,roadDistance}=p,speed=Math.abs(v),off=z<-550,rough=off&&Math.abs(x-trail(z))>11
 const dx=Math.sin(a),dz=Math.cos(a)
 const grade=(height(x-dx,z-dz)-height(x+dx,z+dz))*.5
 p.voice=bikes[save.id].pitch;p.electric=spec.electric
 stepRide(p,input,spec,dt,{height,grade,surface:off||p.unpaved?'dirt':'asphalt',simulation:save.simulation,airborne:p.airborne})
 if(rough&&!p.airborne&&p.v>12)p.v=Math.max(12,p.v-dt*25)
 stunt=p.stuntTime
 if(stunt>=4){
   impact(spec,'ground',speed,speed*.42+3.5)
   return crash()
 }
 const nx=p.x,nz=p.z
 const car=p.traffic.find(o=>Math.abs(nx-o.x)<o.w&&Math.abs(nz-o.z)<o.d)
 const boundary=nx< -845||nx>610||nz< -1130||nz>550
 const obj=car||render.obstacle(nx,nz)
 if(obj||boundary){
   Object.assign(p,{x,z,distance,frontSpin,rearSpin,roadDistance})
   const key=car?.id??obj
   if(obj&&key!==contact){
     contact=key
     const vx=(nx-x)/dt-(car?.vx||0),vz=(nz-z)/dt-(car?.vz||0)
     const closing=normalSpeed(obj,x,z,vx,vz)
     const kind=car?'car':!obj.poly&&Math.min(obj.w,obj.d)<1.5?'rail':'wall'
     impact(spec,kind,Math.hypot(vx,vz),closing)
     if(speed>14||closing>14)return crash()
     if(save.haptics&&closing>4)navigator.vibrate?.(38)
   }
   p.v=0
 }else{
   contact=null
   const dist=p.distance-distance
   save.meters+=dist;credit+=dist*(stunt?2:1)
   if(credit>=100){credit-=100;save.cash++;sync()}
 }
 const roadY=height(p.x,p.z)
 const frontY=height(p.x-Math.sin(p.a)*spec.wheelbase,p.z-Math.cos(p.a)*spec.wheelbase)
 const flight=followGround(p,height(x,z),roadY,(frontY-roadY)/spec.wheelbase,dt)
 if(flight>.16){
   sound.event('land')
   if(save.haptics)navigator.vibrate?.(Math.round(12+24*p.impact))
 }
 if(p.goal?.job)updateDelivery(dt)
 else if(p.goal&&Math.hypot(p.goal.x-p.x,p.goal.z-p.z)<10){
   toast('اكتملت المهمة • +'+p.goal.reward+' عملة')
   save.cash+=p.goal.reward;p.goal=null;sync()
 }
}
function updateDelivery(dt){
 const job=p.goal.job,result=tickOrder(job,dt,p,!repairRequired(save))
 if(!result)return
 if(job.finished){
   p.goal=p.route=null
   completeOrder(save,result);sync()
 }else classicLeg(job)
 sound.cue();toast(deliveryMessage(result,t))
}
function hud(){
 meters(p)
 const damage=p.race?0:bikeDamage(save)
 $('#model').textContent=(damage?t('تلف ','Damage ')+damage+'% · ':'')+bikes[save.id].name
 $('#hud').classList.toggle('boosting',p.boost)
 $('#road').textContent=p.z<-544?'مرتفعات صندلة':Math.hypot(p.x-cx,p.z-cz)<150?'حلبة صندلة':p.x<-415?'طريق 60':p.x<-75?'صندلة • الحي الغربي':p.z<-110?'صندلة • الحي الشمالي':p.z>138?'صندلة • الحي الجنوبي':'وسط صندلة'
 near=places.find(([,x,z,key])=>Math.hypot(x-p.x,z-p.z)<(['dealer','shop'].includes(key)?12:18))
 $('#action').textContent=near&&!p.race&&!p.fall?(['hospital','dealer','shop'].includes(near[3])?'دخول ':'')+near[0]+'  E':''
 if(p.goal?.job&&!p.fall)showOrder($('#task'),p.goal.job,p,p.route?.meters,t)
 else $('#task').textContent=p.fall?'جارٍ نقلك إلى المستشفى':p.race?.wait?'الانطلاق خلال '+Math.ceil(p.race.wait):stunt>0?'×2 • '+Math.max(0,4-stunt).toFixed(1)+' ث':p.race?'المركز '+p.race.position+'/4 • بوابة '+(p.race.player.gates+1)+'/'+GATES+' • '+p.race.time.toFixed(1)+' ث':p.goal?p.goal.name+' • '+Math.round(p.route?.meters??Math.hypot(p.goal.x-p.x,p.goal.z-p.z))+' م':''
 draw($('#radar'))
}
let last=performance.now(),gameTime=0,pad=0
const blendKeys=['x','z','a','lean','tilt','distance','riderLean','frontTravel','rearTravel','airHeight','impact','frontSpin','rearSpin','pitch','forkYaw','rollRate','yawRate','frontLoad'],previous={}
let nextHud=0,lastGoal
function villageStep(dt){
 const input=controls.read(keys)
 const buttons=(+input.camera)+2*(+input.reset)+4*(+input.pause)
 const edge=buttons&~pad;pad=buttons
 if(edge&1)action('camera')
 if(edge&2&&p.race)resetRider(p.race)
 if(edge&4){settings();return}
 const tuned=bikeSpec(bikes[save.id],save.id,save)
 const spec=p.race?tuned:wearSpec(save,tuned)
 accumulator+=dt
 while(accumulator>=STEP&&!visits.mode){
   for(const k of blendKeys)previous[k]=p[k]
   accumulator-=STEP;update(STEP,input,spec)
 }
 if(visits.mode)return
 if(!p.goal||p.race)p.route=null
 else if(!p.route||p.goal!==lastGoal||Math.hypot(p.x-p.route.points[0][0],p.z-p.route.points[0][1])>1.25){
   p.route=routeTo(p.x,p.z,p.goal)
 }
 gameTime+=dt
 const displayed={...p}
 if(Math.hypot(previous.x-p.x,previous.z-p.z)<1.5){
   for(const k of blendKeys)displayed[k]=previous[k]+(p[k]-previous[k])*accumulator/STEP
 }
 render(displayed,save,gameTime,dt)
 p.traffic=displayed.traffic
 if(gameTime>=nextHud||lastGoal!==p.goal||p.fall||dt===0){
   hud()
   nextHud=gameTime+.03;lastGoal=p.goal
 }
}
const landscape=landscapeMode(blocked=>{
 events.releaseInput()
 sound.mute(blocked||document.hidden)
})
function frame(now){
 let dt=Math.min(.12,(now-last)/1000);last=now
 if(landscape.blocked){requestAnimationFrame(frame);return}
 const paused=dialog.open||document.hidden
 serviceNotice(save,atBike(),t)
 if(events.active){
   if(!paused)events.frame(dt,keys)
   else sound.update(p,'')
   requestAnimationFrame(frame);return
 }
 if(district){
   if(!paused)district.ride(dt,keys)
   else clearKeys()
   sound.update(district.p,paused||district.viewing?'':'ride')
   requestAnimationFrame(frame);return
 }
 if(page==='shop'&&!document.hidden){
   render.fitting(tryOn,now/1000)
 }else if(!paused&&p.tour){
   if(!p.fixed&&!reducedMotion.matches)p.tour+=save.reduceMotion?0:dt
   render(p,save,gameTime,dt)
 }else if(!paused&&p.entry){
   const e=p.entry
   if(e.approach>0){
     e.approach=Math.max(0,e.approach-dt)
     const t=1-Math.pow(e.approach/Math.max(.01,Math.min(1.45,Math.hypot(e.start.x-e.park.x,e.start.z-e.park.z)/7)),2)
     p.x=e.start.x+(e.park.x-e.start.x)*t;p.z=e.start.z+(e.park.z-e.start.z)*t
     p.a=Math.atan2(Math.sin(e.start.a),Math.cos(e.start.a))*(1-t)
   }else e.elapsed+=dt
   gameTime+=dt
   render(p,save,gameTime,dt)
   if(e.elapsed>=duration)finishCrossing()
 }else if(!paused&&visits.mode){
   visits.tick(dt,keys)
   render.inside(visits.mode,visits.state,save,now/1000,dt)
 }else if(active&&!paused){
   const surface=roadside(p.x,p.z)
   p.unpaved=(surface.dist>1||surface.kind==='track')&&Math.abs(Math.hypot(p.x-cx,p.z-cz)-100)>12
   villageStep(dt)
 }
 sound.update(p,document.hidden?'':page==='shop'?'showroom':paused?'':p.entry||p.tour?'showroom':visits.mode||(active?'ride':''))
 requestAnimationFrame(frame)
}
Promise.race([models,new Promise(resolve=>setTimeout(resolve,15000))]).then(()=>{
 document.body.classList.remove('loading')
 requestAnimationFrame(frame)
})
window.addEventListener('pagehide',sync)
