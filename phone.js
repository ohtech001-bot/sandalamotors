import {createPhoneHand} from './phoneHand.js'
import {phonePhotos} from './phonePhotos.js'
import {phoneViews,btn,icon,time,adjusting} from './phoneApps.js'
import {message} from './phoneData.js'
import {createRadio} from './radio.js'
import {clockText} from './dispatch.js'
import {ils} from './fleet.js'


export function createSmartphone({save,sound,t,sync,slot,getWorld,action,clearKeys,toast,setVolume,market}){
 const device=save.phone,prefs=device.prefs
 const mount=document.createElement('div')
 mount.id='os'
 mount.innerHTML=`<div id="os-scene" hidden><div id="os-hand"></div>
   <div id="os-display" role="dialog" aria-label="Sandala OS"></div>
   ${btn('close',icon('X'),'os-exit',t('إرجاع الهاتف','Put away phone'))}</div>
   <div id="os-visor" hidden></div><div id="os-dash" hidden></div><div id="os-banner" hidden></div>`
 document.body.append(mount)
 const find=k=>document.getElementById('os-'+k)
 const scene=find('scene'),display=find('display'),visor=find('visor'),dash=find('dash'),banner=find('banner')
 const shortcut=document.querySelector('[data-a=phone]')
 const exit=scene.querySelector('button')
 const photos=phonePhotos(slot)
 let hand,world,progress=0,app='',allowed=false,atMenu,adhan=false,carMode='',quick=false
 let lastDamage=0,quote,nextOffer=14,lastOffer='',wasParked=false,timer=0,seen=device.serial,timeout=0,snooze=0,pending=[],map,captured=false,jobKey='',swipe
 const hearing=s=>['connecting','buffering','playing','retry'].includes(s.status)
 const radio=createRadio({preferences:{...prefs,master:save.volume},context:()=>sound.context,onChange(state){
   if(state.enabled!==prefs.radioEnabled){prefs.radioEnabled=state.enabled;sync()}
   sound.priority({radio:hearing(state),adhan})
   refreshAudio()
 }})
 const ui=phoneViews({save,sound,t,getWorld,radio,pictures:photos.pictures}),v=ui.view
 const events=new AbortController(),opts={signal:events.signal}
 function refreshAudio(){
   for(const el of document.querySelectorAll('[data-reception]'))el.innerHTML=adhan?t('الأذان','Adhan'):ui.radioStatus()
   for(const el of document.querySelectorAll('[data-switch]'))el.innerHTML=ui.switchButton(!!el.closest('.os-unit'))
   for(const el of document.querySelectorAll('[data-vol]'))el.textContent=String(Math.round(100*prefs.radioVolume))
   for(const el of document.querySelectorAll('[data-level=radioVolume]'))if(el instanceof HTMLInputElement)el.value=String(Math.round(100*prefs.radioVolume))
   for(const node of document.querySelectorAll('[data-hardware]')){
     node.toggleAttribute('hidden',!radio.state.physicalVolume)
     node.textContent=t('استخدم أزرار صوت الجهاز','Use device volume controls')
   }
   shortcut.classList.toggle('tuned',radio.state.playing)
 }
 sound.channels(prefs)
 window.addEventListener('sandala-adhan',e=>{
   if(!(e instanceof CustomEvent))return
   adhan=!!e.detail
   radio.interrupt('adhan',adhan,prefs.resumePrayer)
   sound.priority({radio:hearing(radio.state),adhan})
   refreshAudio()
 },opts)
 function welcome(e){
   if(e.isTrusted&&!document.hidden&&sound.context?.state!=='running')sound.unlock()
 }
 document.addEventListener('pointerdown',welcome,opts)
 document.addEventListener('pointerup',welcome,opts)
 document.addEventListener('keydown',welcome,opts)
 function chime(kind){
   if(prefs.silent||adhan||hearing(radio.state)||document.hidden)return
   sound.phone(kind,prefs.ring)
   if(prefs.vibrate&&['delivery','message','call','confirm'].includes(kind))navigator.vibrate?.(kind==='delivery'?[40,45,40]:25)
 }
 function fit(){
   if(!world)return
   const h=Math.min(745,Math.round(innerHeight*.863)),w=Math.round(.48*h)
   const top=(innerHeight-h)/2,left=innerWidth-w-Math.max(w*.39,innerWidth*.074)
   const large=h<483||matchMedia('(pointer:coarse)').matches&&h<560
   const width=large?Math.min(370,Math.max(innerWidth*.395,Math.min(innerWidth*.54,278))):w,height=large?innerHeight*.93:h
   const pos=large?innerWidth-width-Math.max(31,innerWidth*.072):left
   scene.classList.toggle('expanded',large)
   Object.assign(display.style,{left:pos+'px',top:(innerHeight-height)/2+'px',width:width+'px',height:height+'px'})
   Object.assign(exit.style,{left:pos-57+'px',top:Math.max(8,top)+'px'})
   hand?.setRect({left,top,width:w,height:h})
 }
 window.addEventListener('resize',fit,opts)
 function light(){
   display.classList.toggle('day',!prefs.dark)
   display.style.filter=`brightness(${prefs.brightness})`
 }
 function drawMap(){
   const s=getWorld().state,c=display.querySelector('[data-phone-map]')
   if(!c)return
   map=getWorld().phoneMap(c,s.p,v.zoom,v.places)
 }
 function render(next,keep=false){
   const scroll=keep?display.querySelector('.os-content')?.scrollTop:0
   app=next
   display.dataset.app=app
   display.classList.toggle('wall',app==='home'||app==='lock')
   light()
   display.innerHTML=ui.status()+`<div class="os-page">${ui.screen(app)}</div>`+
     btn(app==='lock'?'unlock':app==='home'?'close':'home','<i></i>','os-gesture',app==='home'?t('إغلاق','Close'):'Sandala OS')
   if(scroll)display.querySelector('.os-content').scrollTop=scroll
   if(app==='maps')drawMap()
   if(app==='radio')refreshAudio()
   jobKey=jobState()
 }
 function jobState(){
   const job=getWorld()?.state.job
   return job?[job.index,job.unsafe].join('.'):''
 }
 function launch(next){
   if(next==='delivery'){v.history=false;v.offers=getWorld().phoneOffers()}
   if(next==='camera'){
     const s=getWorld().state
     s.photo={yaw:s.p.a,pitch:-.08,fov:65,shutter:null}
     app='camera';world.p.phone=0;progress=0;hand?.move(0);scene.classList.remove('up');scene.hidden=true
     visor.innerHTML=`<div>${btn('album',icon('Images'),'',ui.title('gallery'))}
       ${btn('hide',icon('View'),'',t('إخفاء الأدوات','Hide controls'))}
       ${btn('snap',icon('Focus'),'',t('التقاط','Capture'))}
       ${btn('lens','1×','',t('تقريب','Zoom'))}
       ${btn('home',icon('X'),'',t('العودة','Back'))}</div>`
     visor.hidden=false
     photos.open()
     return
   }
   if(app==='camera'){
     world.state.photo=null;visor.hidden=true;visor.className='';scene.hidden=false
     display.style.opacity='0'
   }
   render(next)
 }
 function open(next='lock'){
   const d=getWorld()
   if(!allowed||!d||!document.body.matches('.exploring')||document.querySelector('dialog[open]'))return
   sound.unlock()
   banner.hidden=true
   if(!d.state.parked&&(Math.abs(d.p.v)>.45||d.p.airborne||d.p.fall>0)||d.state.trial){
     quick=!quick;carMode=''
     if(quick)toast(t('توقّف لفتح التطبيقات • الملاحة والصوت متاحان','Stop for apps • Audio and navigation available'))
     return
   }
   if(app||world)return
   quick=false;dash.hidden=true;world=d;clearKeys()
   world.state.phoneOpen=true;world.p.walkVelocity=world.p.walkSpeed=0
   document.body.classList.add('using-phone')
   scene.hidden=false;scene.style.pointerEvents='none'
   if(!hand)try{hand=createPhoneHand(find('hand'),{reduced:save.reduceMotion})}catch{scene.classList.add('fallback')}
   fit();display.style.opacity='0';launch(next)
   if(!save.phone.messages.length){
     message(save,'messages',t('مرحبًا بك في صندلة','Welcome to Sandala'),t('اختر طلبًا من تطبيق التوصيل أو حدّد وجهة على الخريطة.','Choose a delivery or mark your next stop on the map.'))
     seen=device.serial;sync();render(next)
   }
 }
 function finish(){
   if(world){world.state.phoneOpen=false;world.state.photo=null;world.p.phone=0}
   scene.classList.remove('up');world=null;progress=0;hand?.move(0);display.replaceChildren()
   scene.hidden=true;document.body.classList.remove('using-phone')
   clearKeys()
 }
 function close(instant=false){
   quick=false
   if(!world)return
   visor.hidden=true;visor.className=''
   app='';world.state.photo=null;swipe=null
   scene.style.pointerEvents='none'
   if(instant||!progress)finish()
 }
 function animate(dt){
   if(!world)return
   if(!allowed||world!==getWorld()||world.p.fall>0)return close(true)
   if(app==='camera')return
   const n=save.reduceMotion?1:dt/(app?.57:.42)
   const p=app?Math.min(1,progress+n):Math.max(0,progress-n)
   if(progress===p)return
   progress=p;world.p.phone=p
   if(!progress)return finish()
   hand?.move(p)
   display.style.opacity=String(Math.max(0,(p-.90)*10))
   scene.style.pointerEvents=p===1?'auto':'none'
   scene.classList.toggle('up',p===1)
 }
 function toggle(){if(app)close();else open()}
 function navigate(site){
   const d=getWorld()
   if(!site?.stop||d.state.job||d.touring){
     toast(t('أكمل الطلب أو الجولة أولًا','Finish your order or tour first'));return
   }
   d.state.command('gps',site)
   close()
 }
 function pin(e,canvas){
   const r=canvas.getBoundingClientRect(),s=getWorld().state
   const [x,z]=map.point((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height)
   const closest=v.places.find(a=>Math.hypot(x-a.x,z-a.z)*v.zoom<14)
   if(closest)return navigate(closest)
   const stop=s.net.project(x,z)
   if(!stop||!s.safe(stop.x,stop.z)||Math.hypot(x-stop.x,z-stop.z)>70)return toast(t('اختر نقطة قريبة من طريق','Choose a point near a road'))
   navigate({id:'pin',kind:'pin',ar:'وجهتي',en:'My pin',stop,x:stop.x,z:stop.z})
 }
 function shoot(){
   const photo=world?.state.photo
   if(!photo||photo.shutter||captured)return
   photo.shutter=async canvas=>{
     captured=true
     try{
       const saved=await photos.capture(canvas)
       chime('confirm')
       toast(saved?t('حُفظت الصورة','Photo saved'):t('الصورة متاحة لهذه الجلسة فقط','Photo kept this session only'))
     }catch{toast(t('تعذّر التقاط الصورة','Capture failed'))}
     finally{captured=false}
   }
 }
 function level(k,val){
   if(!adjusting(k))return
   const value=Math.min(1,Math.max(k==='brightness'?.38:0,val))
   if(k==='volume')setVolume(value)
   else if(['engineVolume','effectsVolume'].includes(k)){save[k]=value;sound.mix(save.engineVolume,save.effectsVolume)}
   else{
     prefs[k]=value
     if(k==='brightness')light()
     else if(k==='radioVolume'){radio.setVolume(value);refreshAudio()}
     else sound.channels(prefs)
   }
 }
 document.addEventListener('input',e=>{
   if(!(e.target instanceof HTMLInputElement))return
   const k=e.target.dataset.level
   if(k){sound.unlock();level(k,Number(e.target.value)/100)}
 },opts)
 document.addEventListener('change',e=>{
   if(!(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement))return
   const {pref,choice,level}=e.target.dataset
   if(pref==='prayer'&&e.target instanceof HTMLInputElement)getWorld()?.state.life.change('adhan',e.target.checked)
   else if(pref&&e.target instanceof HTMLInputElement&&typeof prefs[pref]==='boolean'){prefs[pref]=e.target.checked;light()}
   else if(choice==='ring'){prefs.ring=Number(e.target.value);chime('call')}
   else if(app&&['kind','make','used','filter'].includes(choice)){
     v[choice]=e.target.value
     if(choice==='kind'||choice==='used')v.make=''
     render(app);return
   }else if(!level)return
   sync()
 },opts)
 async function run(op,arg,el){
   const d=getWorld()
   if(op==='power'){
     if(hearing(radio.state))radio.pause()
     else if(!adhan)radio.play()
     return
   }
   if(op==='louder'||op==='quieter'){level('radioVolume',prefs.radioVolume+(op==='louder'?.05:-.05));sync();return}
   if(op==='preview'){chime('call');return}
   if(op==='shrink'){quick=false;return}
   if(op==='route'){if(d&&!d.state.job&&!d.touring)d.state.command('gps',d.facility(arg));quick=false;return}
   if(op==='read'){
     const n=device.messages.find(n=>n.id===Number(arg))
     if(!n)return
     const dest=n.app==='messages'?'messages':n.app
     if(!app)open(dest)
     else launch(dest)
     if(app){
       if(dest==='delivery'&&quote?.id===n.id&&!d.state.job){
         if(Date.now()-n.at<120000&&quote.world===d&&quote.offer.walking===!!d.state.parked&&
           quote.vehicle===d.p.vehicle?.key&&Math.hypot(d.p.x-quote.x,d.p.z-quote.z)<15){
           v.offers=[quote.offer,...v.offers.filter(o=>o.shop.id!==quote.offer.shop.id)]
         }else toast(t('تغيّر موقعك أو انتهى العرض. عُدّثت الطلبات.','Quote expired or position changed. Showing current offers.'))
       }
       n.read=true;sync();render(dest)
     }
     return
   }
   if(!app||!world)return
   chime(op==='unlock'?'unlock':op==='app'?'app':['accept','snap'].includes(op)?'confirm':'tap')
   switch(op){
     case 'close':return close()
     case 'home':case 'unlock':return launch('home')
     case 'app':return launch(arg)
     case 'allread':for(const n of device.messages)n.read=true;sync();return render(app)
     case 'history':case 'list':v.history=op==='history';return render(app)
     case 'accept':
       if(d.acceptOffer(v.offers[Number(arg)])){nextOffer=120;return close()}
       return launch('delivery')
     case 'cancel':d.cancelOrder();return launch('delivery')
     case 'compare':{
       const tab=v.used,key=arg,match=v.compare.findIndex(q=>q.tab===tab&&q.key===key)
       if(match!==-1)v.compare.splice(match,1)
       else{if(v.compare.length>=2)v.compare.shift();v.compare.push({key,tab})}
       return render(app)
     }
     case 'remove':v.compare.splice(Number(arg),1);return render(app)
     case 'show':close(true);return market({tab:v.used,key:arg})
     case 'go':return navigate(d.facility(arg))
     case 'parked':return navigate(ui.parked())
     case 'site':return navigate(v.places[Number(arg)])
     case 'zin':case 'zout':v.zoom=Math.max(.12,Math.min(4,v.zoom*(op==='zin'?1.65:1/1.65)));return drawMap()
     case 'atlas':close(true);return action('map')
     case 'album':await photos.open();if(app==='camera'||app==='gallery'){v.photo=-1;launch('gallery')}return
     case 'pic':v.photo=Number(arg);return render('gallery')
     case 'delete':
       if(!await photos.remove(v.photo))toast(t('لم يتم حفظ الحذف','Could not persist deletion'))
       v.photo=-1;if(app==='gallery')render(app);return
     case 'snap':return shoot()
     case 'hide':visor.classList.toggle('clean');return
     case 'lens':{
       const shot=d.state.photo
       shot.fov=shot.fov===65?35:65
       el.textContent=shot.fov===35?'2×':'1×'
     }
   }
 }
 document.addEventListener('click',e=>{
   if(!(e.target instanceof Element))return
   if(app==='camera'&&visor.classList.contains('clean')&&e.target instanceof HTMLCanvasElement){visor.classList.remove('clean');return}
   const el=e.target.closest('[data-os]')
   if(el instanceof HTMLElement){sound.unlock();const [op,arg]=el.dataset.os.split(':');void run(op,arg,el)}
   else if(e.target===scene)close()
   else if(e.target.hasAttribute('data-phone-map')&&app==='maps')pin(e,e.target)
 },opts)
 display.addEventListener('pointerdown',e=>{swipe=app==='lock'?e.clientY:null},opts)
 display.addEventListener('pointerup',e=>{
   if(swipe!=null&&swipe-e.clientY>36&&app==='lock'){chime('unlock');render('home')}
   swipe=null
 },opts)
 function key(e){
   if(e.code==='KeyP'&&(app||allowed)){
     if(!e.repeat)toggle()
     e.preventDefault();return true
   }
   if(!app)return false
   if(e.code==='Escape'||e.code==='Space'&&app==='camera'){
     e.preventDefault()
     if(!e.repeat){if(e.code==='Escape')close();else shoot()}
   }
   return true
 }
 function panel(id,dialog){
   const top=dialog.querySelector('.top')
   top.querySelector('.os-unit')?.remove()
   if(['garage','market'].includes(id)){
     top.querySelector('h2').insertAdjacentHTML('afterend',ui.dash(false,true))
     refreshAudio()
   }
 }
 function orders(d,dt){
   // Good couriers stay busy: the next request follows soon after a drop.
   if(d.state.job){nextOffer=Math.min(nextOffer,14);return}
   if(d.touring||d.state.patrol.active||app)return
   nextOffer-=dt
   if(nextOffer>0)return
   nextOffer=140
   const offer=d.phoneOffers()[0]
   if(!offer)return
   const key=[offer.shop.id,offer.legs.at(-1).site.id,save.courier.count,offer.walking].join()
   if(lastOffer===key)return
   lastOffer=key
   if(!message(save,'delivery',t('طلب توصيل متاح','Delivery request'),(offer.cargo?offer.cargo.icon+' '+t(offer.cargo.ar,offer.cargo.en)+' · ':'')+t(offer.shop.ar,offer.shop.en)+' · '+ils(offer.base+offer.tip),2))return
   quote={id:device.serial,world:d,vehicle:d.p.vehicle?.key,x:d.p.x,z:d.p.z,offer}
   sync()
 }
 function alerts(dt){
   if(device.serial!==seen){
     // Priority zero is stored in the inbox. Its foreground alert was
     // already presented by the game (e.g. a daily objective).
     pending.push(...device.messages.filter(n=>n.id>seen&&!n.read&&n.priority!==0))
     seen=device.serial
     pending.sort((a,b)=>b.priority-a.priority||b.id-a.id)
   }
   if(shortcut.classList.contains('unread')!==device.messages.some(n=>!n.read))shortcut.classList.toggle('unread')
   if(!allowed||app||quick){banner.hidden=true;return}
   if((timeout-=dt)<=0)banner.hidden=true
   snooze-=dt
   if(!pending.length||snooze>0)return
   const n=pending.shift()
   if(n.read||Date.now()-n.at>90000||n.app==='delivery'&&getWorld()?.state.job)return
   banner.innerHTML=ui.notification(n);banner.hidden=false;timeout=5;snooze=12
   chime(n.app==='delivery'?'delivery':n.app==='vehicles'&&n.priority===3?'call':'message')
 }
 function dashboard(d){
   const car=d?.state.car&&!d?.state.parked
   if(!allowed||app||world||(!quick&&!car)){dash.hidden=true;return}
   const routes=quick&&!d.state.job&&!d.touring
   const mode=[car,quick,routes,save.lang].join()
   if(mode!==carMode){
     carMode=mode
     dash.innerHTML=ui.dash(car)+ (quick?`<div class="os-fast">${routes?btn('route:fuel',t('محطة الخدمة','Fuel'))+btn('route:garage',t('المرآب','Garage'))+btn('route:dealer',t('المعرض','Dealer')):''}${btn('shrink',icon('X'),'',t('إغلاق','Close'))}</div>`:'')
     refreshAudio()
   }
   dash.hidden=false
 }
 function tick(dt,ok){
   const d=getWorld(),menu=!d&&!document.body.matches('.inseries,.indoor,.riding')
   if(atMenu!==menu){atMenu=menu;sound.menu(menu)}
   allowed=ok
   if(!ok)quick=false
   animate(dt)
   if(d){
     if(!wasParked&&d.state.parked&&!prefs.keepPlaying&&radio.state.enabled)radio.pause()
     wasParked=!!d.state.parked
     if(ok){
       const damage=save.damage[d.p.vehicle?.key]||0
       if(damage>=30&&lastDamage<30&&!d.state.onFootOnly){
         message(save,'vehicles',t('اتصال من الورشة','Workshop call'),t('ضرر المركبة ','Vehicle damage ')+damage+'% · '+t('يلزم الإصلاح قبل القيادة','Repair before driving'),3)
         sync()
       }
       lastDamage=damage
       orders(d,dt)
     }
   }else{wasParked=false;quote=null}
   alerts(dt);dashboard(d)
   if(!app||app==='camera'||(timer-=dt)>0)return
   timer=.5
   for(const el of display.querySelectorAll('[data-time]'))el.textContent=time()
   if(app==='maps'&&jobKey!==jobState())render('maps',true)
   if(app==='delivery'){
     if(jobKey!==jobState())launch(app)
     const count=display.querySelector('[data-timer]')
     if(count&&d?.state.job)count.textContent=clockText(d.state.job.remaining)
   }
 }
 window.addEventListener('pagehide',e=>{
   close(true)
   if(!e.persisted){events.abort();radio.dispose();hand?.dispose();photos.dispose();sound.dispose()}
 },opts)
 return {toggle,close,tick,panel,key,settings:ui.settings,master:radio.setMaster,interrupt:on=>radio.interrupt('game',on),get busy(){return !!world}}
}
