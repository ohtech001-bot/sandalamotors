import {createElement,PackageOpen,Store,Landmark,MapPinned,CarFront,Radio,Camera,MessagesSquare,Settings2,LockKeyhole,Signal,BatteryFull,Bell,ChevronRight,ChevronLeft,Play,Pause,Power,Navigation,Plus,Minus,X,Sun,Volume2,Check,ArrowUp,Images,Trash2,Focus,MapPin,Maximize,View,ArrowDownLeft,ArrowUpRight} from 'lucide'
import {catalog,currentVehicle,marketIndex,listingFor,sticker,electricVehicle} from './catalog.js'
import {fleetKeys,ils} from './fleet.js'
import {categories} from './phoneData.js'
import {tipNow,clockText} from './dispatch.js'
import {station} from './radio.js'
import {VILLAGE_ZONE} from './villageTime.js'

export const glyph={PackageOpen,Store,Landmark,MapPinned,CarFront,Radio,Camera,MessagesSquare,Settings2,LockKeyhole,Signal,BatteryFull,Bell,ChevronRight,ChevronLeft,Play,Pause,Power,Navigation,Plus,Minus,X,Sun,Volume2,Check,ArrowUp,Images,Trash2,Focus,MapPin,Maximize,View,ArrowDownLeft,ArrowUpRight}
const cache={}
export const icon=id=>cache[id]??=createElement(glyph[id]).outerHTML
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:VILLAGE_ZONE,hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
export const time=()=>clock.format(Date.now())
const when=ms=>new Date(Math.min(ms,8640000000000000)).toLocaleString('en-GB',{timeZone:VILLAGE_ZONE,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
export const apps={
 delivery:['PackageOpen','توصيل','Delivery','#f77430'],market:['Store','السوق','Market','#8557e7'],bank:['Landmark','البنك','Bank','#2875e3'],
 vehicles:['CarFront','مركباتي','Vehicles','#1788a6'],messages:['MessagesSquare','الرسائل','Messages','#29b979'],settings:['Settings2','الإعدادات','Settings','#717e9a'],
 maps:['MapPinned','الخرائط','Maps','#20ac89'],radio:['Radio','إذاعة نابلس','Radio','#00736c'],camera:['Camera','الكاميرا','Camera','#3d4657'],
 notices:['Bell','الإشعارات','Notifications','#748591'],gallery:['Images','صوري','My photos','#8853c9']
}
const statuses={idle:['متوقفة','Off'],playing:['مباشر','Live'],buffering:['جارٍ التحميل','Buffering'],connecting:['جارٍ الاتصال','Connecting'],retry:['إعادة الاتصال','Reconnecting'],paused:['متوقفة مؤقتًا','Paused'],blocked:['اضغط للتشغيل','Tap to play'],unavailable:['البث غير متاح','Stream unavailable']}
export const btn=(op,html,cl='',label='')=>'<button type="button" data-os="'+esc(op)+'" class="'+cl+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+html+'</button>'
const money=v=>'<bdi>'+ils(v)+'</bdi>'
const line=(a,b)=>'<div class="os-line"><span>'+a+'</span><b>'+b+'</b></div>'
const sub=s=>'<small>'+s+'</small>'
const section=s=>'<div class="os-block">'+s+'</div>'
const channels={volume:['الصوت العام','Master'],ambience:['أصوات البيئة','Environment'],nasheed:['النشيد الصوتي','Vocal nasheed'],interface:['الواجهة','Interface'],engineVolume:['المحرك','Engine'],vehicle:['المركبات','Vehicles'],footsteps:['الخطوات','Steps'],collision:['الاصطدامات','Collisions'],police:['الشرطة','Police'],emergency:['الإسعاف','Ambulance'],ringtone:['الرنين','Ringtone'],notification:['الإشعارات','Notifications'],radioVolume:['الإذاعة','Radio'],adhan:['الأذان','Adhan']}
export const adjusting=k=>Object.hasOwn(channels,k)||k==='brightness'
const range=(k,title,value,min=0,off=false)=>'<label>'+title+'<input type="range" dir="ltr" aria-label="'+esc(title)+'" data-level="'+k+'" min="'+min+'" max="100" value="'+Math.round(value*100)+'" '+(off?'disabled':'')+'></label>'
const toggle=(k,title,value)=>'<label>'+title+'<input type="checkbox" data-pref="'+k+'" '+(value?'checked':'')+'></label>'
const select=(k,list,v,label)=>'<select aria-label="'+label+'" data-choice="'+k+'">'+list.map(([key,text])=>'<option value="'+esc(key)+'" '+(key===v?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select>'

export function phoneViews({save,sound,t,getWorld,radio,pictures}){
 const device=save.phone,prefs=device.prefs
 const view={kind:'bike',used:'new',make:'',compare:[],offers:[],places:[],zoom:.47,history:false,filter:'all',photo:-1}
 const name=s=>esc(t(s.ar||s.en,s.en||s.ar))
 const meters=m=>Math.round(m)+t(' م',' m')
 const title=k=>t(apps[k][1],apps[k][2])
 const unread=()=>device.messages.filter(n=>!n.read).length
 const badge=()=>unread()?'<em>'+unread()+'</em>':''
 const tile=k=>btn('app:'+k,`<i style="--shade:${apps[k][3]}">${icon(apps[k][0])}${k==='messages'?badge():''}</i><span>${title(k)}</span>`,'os-tile')
 const art=()=>`<div class="os-day">${new Date().toLocaleDateString(t('ar-EG-u-nu-latn','en-GB'),{timeZone:VILLAGE_ZONE,weekday:'long',day:'numeric',month:'long'})}</div><strong data-time dir="ltr">${time()}</strong>`
 function status(){
   return btn('app:notices',`<b data-time>${time()}</b><i></i><span>${unread()?icon('Bell'):''}${icon('Signal')}${icon('BatteryFull')}</span>`,'os-status',title('notices'))
 }
 function screen(app){
   if(app==='lock')return `<div class="os-lock">${icon('LockKeyhole')}${art()}<div class="os-spacer"></div>${device.messages.find(n=>!n.read)?notification(device.messages.find(n=>!n.read)):''}${btn('unlock',icon('ArrowUp')+t('فتح القفل','Unlock'),'os-unlock')}</div>`
   if(app==='home')return `<div class="os-home"><div class="os-widget"><div><b>${t('صندلة','Sandala')}</b>${sub('Sandala OS')}</div><strong data-time dir="ltr">${time()}</strong></div>
     <div class="os-grid">${Object.keys(apps).slice(0,6).map(tile).join('')}</div><div class="os-spacer"></div>
     <div class="os-dock">${['maps','radio','camera'].map(tile).join('')}</div></div>`
   return `<div class="os-head">${btn('home',icon(t('ChevronRight','ChevronLeft')),'','Sandala OS')}<b>${title(app)}</b>${btn('app:notices',icon('Bell')+badge(),'',title('notices'))}</div>
     <div class="os-content">${({delivery,bank,vehicles,market,maps,messages,notices:messages,radio:tuner,settings,gallery})[app](app)}</div>`
 }
 function notification(n){
   return btn('read:'+n.id,`<i style="--shade:${apps[n.app][3]}">${icon(apps[n.app][0])}</i><span><b>${esc(n.title)}</b>${sub(esc(n.text))}<time dir="ltr">${when(n.at)}</time></span>`,'os-note'+(n.read?' seen':''))
 }
 function messages(app){
   const list=device.messages.slice()
   if(app==='notices')list.sort((a,b)=>Number(a.read)-Number(b.read)||b.priority-a.priority||b.id-a.id)
   return (unread()?btn('allread',icon('Check')+t('قراءة الكل','Mark all read'),'os-action'):'')+list.map(notification).join('')
     ||sub(t('لا رسائل جديدة','No messages yet'))
 }
 function delivery(){
   const job=getWorld().state.job
   const switcher=`<div class="os-pair">${btn('list',job?t('طلبي','Active'):t('متاح','Available'),view.history?'':'selected')}${btn('history',t('السجل','History'),view.history?'selected':'')}</div>`
   if(view.history)return switcher+(device.jobs.map(j=>section(line(esc(j.from),money(j.paid))+esc(j.to)+sub(t({delivered:'اكتمل',cancelled:'أُلغي',expired:'انتهت المهلة'}[j.status],j.status)+' · '+meters(j.meters)+' · '+when(j.at)))).join('')||sub(t('لم تسجّل طلبات بعد','No previous jobs')))
   if(job)return switcher+section(line(t('المتبقي','Remaining'),'<span data-timer>'+clockText(job.remaining)+'</span>')+
     job.offer.legs.map((l,i)=>line(name(l.site),i<job.index?icon('Check'):i===job.index?icon('Navigation'):i+1)).join('')+
     line(t('الأجر مع الإكرامية','With tip'),money(job.offer.base+tipNow(job)))+btn('app:maps',icon('MapPinned')+title('maps'),'os-action')+btn('cancel',t('إلغاء الطلب','Cancel order'),'danger'))
   return switcher+(view.offers.map((o,i)=>section(`<div class="os-pay">${money(o.base)} ${o.tip?sub(t('إكرامية','Tip')+' +'+money(o.tip)):sub(t('أجر ثابت','Fixed fare'))}</div>`+
     (o.cargo?sub(o.cargo.icon+' '+t(o.cargo.ar,o.cargo.en)+(o.best?' · '+t('الأنسب لك','Best for you'):'')):'')+
     (!o.legs[0]?.pickup?line(t('استلام هنا','Collect here'),name(o.shop)):'')+
     o.legs.map(l=>line(l.pickup?t('استلام','Pickup'):t('تسليم','Drop-off'),name(l.site))).join('')+
     line(meters(o.meters),t('مهلة ','Limit ')+clockText(o.limit))+
     btn('accept:'+i,icon('Navigation')+t('قبول وبدء الملاحة','Accept & navigate'),'os-action'))).join('')||sub(t('لا طلبات متاحة الآن. أكمل نشاطك أو أصلح المركبة.','No offers. Finish your activity or check your vehicle.')))
 }
 function bank(){
   const stats=section(line(t('إجمالي الدخل','Income'),money(device.income))+line(t('إجمالي المصروفات','Expenses'),money(device.expenses))+line(t('الصافي','Net'),money(device.income-device.expenses)))
   return `<div class="os-balance">${t('رصيد اللعبة','Virtual balance')}<strong>${money(save.cash)}</strong>${sub(t('صندلة • حساب افتراضي','Sandala • In-game only'))}</div>`+stats+sub(t('منذ تفعيل الهاتف','Since phone activation'))+
     select('filter',[['all',t('كل المعاملات','All transactions')],['income',t('الدخل','Income')],['expenses',t('المصروفات','Expenses')]],view.filter,title('bank'))+
     device.ledger.filter(r=>view.filter==='all'||(view.filter==='income')===(r.amount>0)).map(r=>`<div class="os-entry">${icon(r.amount>0?'ArrowDownLeft':'ArrowUpRight')}<div>${t(...categories[r.type])}${sub(esc(r.detail)+' '+when(r.at))}</div><b class="${r.amount>0?'credit':''}">${money(r.amount)}</b></div>`).join('')
 }
 function vehicles(){
   const d=getWorld(),s=d.state
   return fleetKeys(save).map(k=>{
     const u=save.market.units[k],r=marketIndex.get(k),here=currentVehicle(save)?.key===k,electric=electricVehicle(r)
     const damage=save.damage[k]||0,energy=Math.floor(save.energy[k]??100)
     const where=here?(s.parked?t('مركونة','Parked')+' · '+distance(s.parked):t('معك الآن','With you')):t('المرآب','Garage')
     const due=damage>=30?t('الإصلاح إلزامي','Repair required'):damage||u.condition<85||u.battery<80?t('يُنصح بالفحص','Inspection advised'):t('جاهزة','Ready')
     return section(`<bdi>${esc(r.name)}</bdi>`+sub(esc(u.reg)+' · '+where)+
       line(t('الحالة','Condition'),Math.round(u.condition)+'%')+line(t('الضرر','Damage'),damage+'%')+
       (k==='bicycle'?'':line(electric?t('الشحن','Charge'):t('الوقود','Fuel'),energy+'%'))+
       (electric?line(t('صحة البطارية','Battery health'),Math.round(u.battery)+'%'):'')+
       line(t('الصيانة','Service'),due)+
       (here&&!s.parked?'':btn(here?'parked':'go:garage',icon('Navigation')+where,'os-action'))+
       btn('go:repair',t('إلى الورشة','Workshop'))+(energy<=15?btn('go:fuel',t('محطة الخدمة','Service station')):''))
   }).join('')||section(t('لا تملك مركبة بعد','No vehicles yet')+btn('app:market',title('market'),'os-action'))
 }
 function listing(r,tab){
   const lot=tab==='used'?listingFor(r):null,spec=r.specs
   const text=[lot?.year||r.year,spec.hp&&spec.hp+' hp',spec.cc&&spec.cc+' cc',spec.kg&&spec.kg+' kg',spec.rangeKm&&spec.rangeKm+' km',spec.topKmh&&spec.topKmh+' km/h',lot&&lot.km+' km',lot&&lot.condition+'%'].filter(Boolean).join(' · ')
   return `<bdi>${esc(r.name)}</bdi>${sub(esc(r.trim))}<strong>${money(lot?.price??sticker(r))}</strong>${sub('<bdi>'+esc(text)+'</bdi>')}`
 }
 function market(){
   const {kind,used,make,compare}=view
   const pool=catalog.filter(r=>r.playable&&r.kind===kind&&(used==='used'?r.used:r.classification==='retail'))
   const makes=Array.from(new Set(pool.map(r=>r.make))).sort()
   const compared=compare.length?section(`<div class="os-compare">`+compare.map(({key,tab},i)=>`<div>${listing(marketIndex.get(key),tab)}${btn('remove:'+i,icon('X'),'',t('حذف','Remove'))}</div>`).join('')+'</div>'):''
   return `<div class="os-pair">${select('kind',[['bike',t('دراجات نارية','Motorcycles')],['car',t('سيارات','Cars')],['cycle',t('دراجات وسكوتر','Cycles & scooters')]],kind,title('market'))}${select('used',[['new',t('جديد','New')],['used',t('مستعمل','Used')]],used,t('الحالة','Condition'))}</div>`+
     select('make',[['',t('جميع الشركات','All makes')],...makes.map(m=>[m,m])],make,t('الشركة','Brand'))+
     btn('go:dealer',icon('Navigation')+t('إلى المعرض','Dealership'),'os-action')+
     sub(used==='used'?t('عروض افتراضية بأسعار تقديرية','Simulated listings and estimates'):t('أسعار إسرائيلية مرجعية من كتالوج اللعبة','Israeli reference prices from game catalog'))+compared+
     (pool.filter(r=>!make||r.make===make).map(r=>section(listing(r,used)+`<div class="os-pair">${btn('show:'+r.key,t('المعرض','Showroom'))}${btn('compare:'+r.key,compare.some(x=>x.tab===used&&x.key===r.key)?icon('Check'):t('قارن','Compare'))}</div>`)).join('')||sub(t('لا توجد عروض لهذه الفئة','No offers in this category')))
 }
 function distance(site){
   const p=getWorld().p
   return meters(Math.hypot(p.x-site.x,p.z-site.z))
 }
 function parked(){
   const {parked:spot,onFootOnly}=getWorld().state
   if(spot&&!onFootOnly)return {...spot,id:'parked',ar:'مركبتي',en:'My vehicle',kind:'pin',stop:spot}
 }
 function maps(){
   const s=getWorld().state
   const places=[parked(),...s.facilities,...s.shops,...s.stops].filter(v=>v?.stop&&Number.isFinite(v.x)&&Number.isFinite(v.z))
   view.places=places.filter((v,i)=>places.findIndex(o=>o.id===v.id)===i)
   return `<canvas data-phone-map width="600" height="370"></canvas>
     <div class="os-pair">${btn('zin',icon('Plus'),'',t('تكبير','Zoom in'))}${btn('zout',icon('Minus'),'',t('تصغير','Zoom out'))}${btn('atlas',icon('Maximize'),'',t('الخريطة الكاملة','Full atlas'))}</div>`+
     (s.goal?line(esc(s.goal.title),meters(s.route?.meters||0))+btn('close',icon('Navigation')+t('متابعة الملاحة','Follow route'),'os-action'):'')+
     sub(t('المس الطريق لوضع دبوس • المسافات بخط مستقيم','Tap a road to pin • Direct distances'))+
     view.places.map((v,i)=>btn('site:'+i,icon('MapPin')+'<span>'+name(v)+(v.provisional?' ≈':'')+'</span>'+sub(distance(v)),'os-site')).join('')
 }
 function radioStatus(){
   const {status,playing}=radio.state
   const live=playing&&status==='playing',busy=['retry','buffering','connecting'].includes(status)
   return `<span class="os-reception ${live?'live':busy?'wait':''}">${t(...statuses[status==='playing'&&!live?'buffering':status])}</span>`
 }
 function switchButton(car=false){
   const on=['playing','buffering','connecting','retry'].includes(radio.state.status)
   return btn('power',icon(car?'Power':on?'Pause':'Play'),'os-power'+(on?' enabled':''),on?t('إيقاف مؤقت','Pause'):t('تشغيل','Play'))
 }
 function tuner(){
   return `<div class="os-tuner"><div class="os-frequency">${icon('Radio')}<bdi>96.9 FM</bdi></div>
     <b>إذاعة القرآن الكريم – نابلس</b>${sub(t('نابلس، فلسطين','Nablus, Palestine'))}
     <div data-reception role="status">${radioStatus()}</div><div data-switch>${switchButton()}</div></div>`+
     range('radioVolume',t('مستوى الإذاعة','Radio volume'),prefs.radioVolume)+'<small data-hardware></small>'+
     toggle('keepPlaying',t('استمرار البث عند النزول','Keep on after exit'),prefs.keepPlaying)+
     toggle('resumePrayer',t('استئناف بعد الأذان','Resume after Adhan'),prefs.resumePrayer)+
     `<a href="${esc(station.website)}" rel="noopener noreferrer" target="_blank">${t('استمع عبر موقع الإذاعة الرسمي','Open official station player')} ↗</a>`
 }
 function settings(){
   return `<div class="os-mix">`+section(toggle('dark',t('المظهر الداكن','Dark appearance'),prefs.dark)+
     range('brightness',t('سطوع الشاشة','Brightness'),prefs.brightness,38)+toggle('silent',t('صامت','Silent phone'),prefs.silent)+
     toggle('vibrate',t('اهتزاز الهاتف','Vibration'),prefs.vibrate)+
     select('ring',[['0',t('نبض','Pulse')],['1',t('صدى','Echo')],['2',t('نسيم','Breeze')]],String(prefs.ring),t('نغمة الرنين','Ringtone'))+btn('preview',t('تجربة الرنين','Test ringtone')))+
     section(Object.entries(channels).map(([k,label])=>range(k,t(...label),prefs[k]??save[k],0,k==='nasheed'&&!sound.hasNasheed)+(k==='nasheed'&&!sound.hasNasheed?sub(t('لم يُضف تسجيل صوتي بعد','No vocal recording installed')):'')).join(''))+
     section(toggle('keepPlaying',t('استمرار الإذاعة عند النزول','Keep radio on after exit'),prefs.keepPlaying)+toggle('resumePrayer',t('استئناف بعد الأذان','Resume after Adhan'),prefs.resumePrayer)+
     (getWorld()?toggle('prayer',t('الأذان بالتوقيت المحلي','Local Adhan'),save.district.adhan):''))+'</div>'
 }
 function dash(car,compact=false){
   return `<div class="os-unit ${car?'os-car':''}"><div data-switch>${switchButton(true)}</div><div class="os-lcd">${compact?'':`<b>${t('إذاعة القرآن الكريم – نابلس','Quran Radio • Nablus')}</b>`}<div data-reception>${radioStatus()}</div></div>
     ${btn('quieter',icon('Minus'),'',t('خفض','Volume down'))}<b data-vol>${Math.round(prefs.radioVolume*100)}</b>${btn('louder',icon('Plus'),'',t('رفع','Volume up'))}</div>`
 }
 function gallery(){
   const img=i=>`<img src="${pictures[i]}" alt="${t('لقطة','Photo')} ${i+1}">`
   if(pictures[view.photo])return `<div class="os-full">${img(view.photo)}</div>`+btn('album',title('gallery'))+btn('delete',icon('Trash2')+t('حذف','Delete'),'danger')
   return btn('app:camera',icon('Camera')+title('camera'),'os-action')+(pictures.map((p,i)=>btn('pic:'+i,img(i),'os-picture')).join('')||sub(t('لا صور بعد','No photos yet')))
 }
 return {view,icon,title,notification,status,screen,settings,unread,parked,dash,switchButton,radioStatus}
}
