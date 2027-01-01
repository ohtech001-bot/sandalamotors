import {createIcons,Play,Map,BookOpen,House,Settings,Footprints,Motorbike,
 Package,Route,Warehouse,Timer,Plus,UserRound,ChevronLeft} from 'lucide'
import './lifePanels.css'

const icons={Play,Map,BookOpen,House,Settings,Footprints,Motorbike,Package,Route,Warehouse,Timer,Plus,UserRound,ChevronLeft}
const icon=name=>'<i data-panel-icon="'+name+'"></i>'
function present(panel,id,title,html){
 panel(id,title,html)
 const root=document.querySelector('dialog[open] article')
 createIcons({root,icons,nameAttr:'data-panel-icon'})
 root.querySelector('button')?.focus({preventScroll:true})
 return root
}
function entry(action,symbol,title,detail=''){
 return '<button data-a="'+action+'">'+icon(symbol)+'<span>'+title+(detail?'<small>'+detail+'</small>':'')+'</span>'+icon('ChevronLeft')+'</button>'
}
export function openPause({panel,t,save,model,walking,damage}){
 const info=walking?t('سيرًا على الأقدام','On foot'):model+' · '+t('الطاقة ','Energy ')+Math.ceil(save.energy[save.market?.active||save.id]??100)+'%'
 const stats=[[(save.meters/1000).toFixed(1),t('كم قطعتها','km covered')],[save.courier.count,t('طلبات مكتملة','orders completed')]]
 if(!walking)stats.push([100-damage+'%',t('حالة المركبة','vehicle condition')])
 else stats.push([save.walkingJobs,t('توصيلات مشيًا','walking orders')])
 const actions=[
   ['close','Play',t('متابعة اللعب','Resume')],
   ['map','Map',t('الخريطة','Map')],
   ['market','Warehouse',t('سوق المركبات','Vehicle market')],
   ['help','BookOpen',t('دليل اللعب','Field guide')],
   ['settings','Settings',t('الإعدادات','Settings')],
   ['home','House',t('القائمة الرئيسية','Main menu')]
 ]
 present(panel,'pause',t('إيقاف مؤقت','Paused'),
   '<div class="pauseDetails"><bdi>'+info+'</bdi><div>'+stats.map(([v,label])=>'<span><bdi>'+v+'</bdi>'+label+'</span>').join('')+'</div></div>'+
   '<div class="lifeList">'+actions.map(([a,i,label])=>entry(a,i,label)).join('')+'</div>')
}
export function openProfiles({panel,t,session,toast}){
 let slots
 try{slots=session.profiles()}catch{
   toast(t('يلزم تفعيل التخزين في المتصفح لبدء حياة منفصلة.','Enable browser storage for separate saves.'))
   return
 }
 const free=slots.find(s=>!s.used&&s.n!==session.slot)
 const saved=slots.filter(s=>s.used&&s.n!==session.slot)
 const lead=t('الحفظ الحالي','Current save')+' '+session.slot+' · '+t('كل حياة لها رصيدها ومركباتها. لن يُستبدل حفظك.','Each life has separate funds and vehicles. Your save stays intact.')
 const newButton=free?entry('create-'+free.n,'Plus',t('ابدأ حياة مستقلة','Start a separate life'),
   t('ابدأ بـ 3,000 ₪ ودراجة كهربائية سرعتها 50 كم/س. الخوذة تُلبس تلقائيًا عند الركوب.','Start with ₪3,000 and a 50 km/h e-bike. You put on a helmet automatically.')):
   '<p>'+t('كل الخانات مستخدمة. اختر حياة محفوظة للمتابعة.','All slots in use. Select a saved life.')+'</p>'
 const other=saved.map(s=>entry('life-'+s.n,'UserRound',t('متابعة الحفظ ','Resume save ')+s.n,
   s.cash.toLocaleString('en-US')+' ₪ · '+t('عدد المركبات ','Vehicles ')+s.owned)).join('')
 present(panel,'lives',t('حياة جديدة','New life'),'<p>'+lead+'</p><div class="lifeList">'+newButton+other+'</div>')
}
export function openGuide({panel,t}){
 const touch=matchMedia('(pointer:coarse)').matches
 const control=(key,ar,en)=>touch?t(ar,en):key
 const guide=[
   ['Motorbike',t('القيادة','Riding'),[
     [control('W S','الدواسات','Pedals'),t('تسارع أو اضغط الفرامل مطوّلًا للرجوع','Accelerate or hold the brake to reverse')],
     [control('A D','‹  ›','‹  ›'),t('وجّه الدراجة يمينًا ويسارًا','Steer left and right')],
     [control('Shift','N₂O','N₂O'),t('شغّل النايتروس واتركه ليشحن','Use nitro and release to recharge')],
     [control('Space','انزلاق','Drift'),t('انزلق مع التوجيه فوق 18 كم/س','Steer above 18 km/h to drift')],
     [control('Ctrl','رفع','Lift'),t('ارفع العجلة فوق 22 كم/س.','Wheelie above 22 km/h.')]],
     t('تختلف أزرار الحركات حسب المركبة. جرّب الحركات في الحلبة.','Stunt controls depend on the vehicle. Practise on the track.')],
   ['Footprints',t('المشي والكاميرا','Walking & view'),[
     [control('F','نزول','Get off'),touch?t('توقّف للنزول. اضغط «ركوب» قرب الدراجة للعودة.','Stop to get off. Tap Ride near your bike to remount.'):t('توقّف واضغط للنزول، ثم اضغط مجددًا للعودة.','Stop to dismount. Press again to remount.')],
     [control('W A S D','العصا','Joystick'),t('امشِ في الاتجاه المطلوب بسرعة تصل إلى 10 كم/س','Walk in any direction at up to 10 km/h')],
     [control('Shift','ركض','Sprint'),t('اضغط أثناء المشي للركض حتى 20 كم/س','Hold while walking to sprint at up to 20 km/h')],
     [control('C','الكاميرا','Camera'),t('بدّل المنظور أثناء القيادة والمشي','Change riding or walking view')],
     [control('Esc','إيقاف','Pause'),t('أوقف اللعب مؤقتًا','Pause the game')]],
     t('اسحب وسط الشاشة للنظر حولك.','Drag the centre of the screen to look around.')],
   ['Route',t('استكشاف القرية','Village'),[
     [control('M','الخريطة','Map'),t('افتح الخريطة أو اضغط الساعة لاختيار الوقت والطقس.','Open the map or tap the clock for time and weather.')],
     ['1×',t('اضبط تكبير الخريطة المصغّرة.','Adjust the mini-map zoom.')],
     [control('R','↺','↺'),t('عُد إلى طريق آمن.','Recover to a safe road.')],
     [control('E','دخول','Enter'),t('اركن وامشِ إلى مدخل المرفق القريب.','Park and approach the nearby entrance.')]],
     t('اختر جولة طريق 60 من المداخل، أو افتح تبويب الفيديو واتبع المسار الذهبي.','Choose the Route 60 approach or open Video and follow the gold line.')],
   ['Package',t('التوصيل والصيانة','Deliveries & repairs'),[
     [control('P','الهاتف','Phone'),t('توقّف لاستخدام التطبيقات، أو تحكّم بالصوت والملاحة أثناء القيادة.','Stop for apps, or use audio and navigation while riding.')],
     [control('Q','الطرد','Parcel'),t('افتح الطلبات مشيًا أو على الدراجة وقارن الأجر والوقت.','Compare orders on foot or on your bike.')],
     ['↓',t('اتبع الفيروزي للاستلام ثم البرتقالي للتسليم. خفّف إلى 5 كم/س أو أقل عند العلامة.','Follow teal to collect, orange to deliver. Slow to 5 km/h or less inside the marker.')],
     [control('B','الإصلاح','Repair'),t('تتوقف الدراجة عند 30٪ تلف. ادفع 2 ₪ لكل نقطة تلف.','At 30% damage the bike stops. Pay 2 ₪ per point of damage.')]],
     t('المس الطرد لفتح الطلبات. إذا نقص الرصيد، ركّب العجلات في الورشة ثم ادفع للإصلاح.','Tap the parcel for jobs. Short of funds? Fit wheels in the workshop, then pay for repairs.')],
   ['Warehouse',t('الصالة والكراج','Showroom & garage'),[
     ['↔',t('اسحب لتدوير الدراجة وتغيير زاوية النظر.','Drag to rotate and change the viewing angle.')],
     ['+ −',t('استخدم زرّي التقريب والإبعاد.','Use the zoom buttons.')],
     [control('E','فحص','Inspect'),t('تجوّل وافحص أقرب دراجة في الصالة.','Walk around and inspect the nearest bike.')]],
     t('اختر الطراز من اسمه وجرّب الألوان قبل الدفع. غيّر تجهيزات الدراجات المملوكة في الكراج.','Choose the model by name and preview paint before paying. Tune owned bikes in the garage.')]
 ]
 const nav=guide.map(([i,title],n)=>'<button data-guide="'+n+'" aria-label="'+title+'" aria-pressed="'+(n===0)+'">'+icon(i)+'<span>'+title+'</span></button>').join('')
 const pages=guide.map(([,title,rows,note],n)=>'<section '+(n?'hidden':'')+'><h3>'+title+'</h3>'+
   rows.map(([key,label])=>'<div><kbd dir="ltr">'+key+'</kbd><span>'+label+'</span></div>').join('')+
   '<p>'+note+'</p></section>').join('')
 const root=present(panel,'help',t('دليل اللعب','Field guide'),'<div class="guideNav">'+nav+'</div><div class="guidePages">'+pages+'</div>')
 const buttons=[...root.querySelectorAll('[data-guide]')]
 const tabs=root.querySelectorAll('.guidePages section')
 buttons.forEach((button,index)=>button.addEventListener('click',()=>{
   buttons.forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===index));tabs[i].toggleAttribute('hidden',i!==index)})
   tabs[index].parentElement.scrollTop=0
 }))
}
