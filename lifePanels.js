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
 const guide=[
   ['Motorbike',t('القيادة','Riding'),[
     ['W S',t('التسارع والفرملة ثم الرجوع','Accelerate, brake, then reverse')],
     ['A D',t('التوجيه أو استخدم أسهم الحركة','Steer or use the arrow keys')],
     ['Shift',t('نايتروس، اتركه ليشحن','Nitro, release to recharge')],
     ['Space',t('انزلق مع التوجيه فوق 18 كم/س','Steer above 18 km/h to drift')],
     ['Ctrl',t('ارفع العجلة فوق 22 كم/س.','Wheelie above 22 km/h.')]],
     t('على الهاتف استخدم دواستي التسارع والفرملة مع أسهم التوجيه. جرّب الحركات في الحلبة.','Use the pedals and steering arrows on touchscreens. Practise stunts on the track.')],
   ['Footprints',t('المشي والكاميرا','Walking & view'),[
     ['F',t('توقّف وانزل في صندلة، واضغط مجددًا للعودة','Stop to dismount in Sandala. Press again to remount.')],
     ['W A S D',t('امشِ أو استخدم عصا المشي','Walk or use the touch joystick')],
     ['Shift',t('اركض أثناء المشي','Sprint while walking')],
     ['C',t('بدّل المنظور أثناء القيادة والمشي','Change riding or walking view')],
     ['Esc',t('توقّف مؤقتًا أو أغلق القائمة','Pause or close the menu')]],
     t('المس رمز الخطوات للنزول واسحب وسط الشاشة للنظر حولك.','Tap the footsteps to dismount. Drag the centre of the screen to look around.')],
   ['Route',t('استكشاف القرية','Village'),[
     ['M',t('افتح الخريطة أو اضغط الساعة لاختيار الوقت والطقس.','Open the map or tap the clock for time and weather.')],
     ['1×',t('اضبط تكبير الخريطة المصغّرة.','Adjust the mini-map zoom.')],
     ['R',t('عُد إلى طريق آمن.','Recover to a safe road.')],
     ['E',t('اركن وامشِ إلى مدخل المرفق القريب.','Park and approach the nearby entrance.')]],
     t('اختر جولة طريق 60 من المداخل، أو افتح تبويب الفيديو واتبع المسار الذهبي.','Choose the Route 60 approach or open Video and follow the gold line.')],
   ['Package',t('التوصيل والصيانة','Deliveries & repairs'),[
     ['P',t('هاتف صندلة. توقّف لاستخدام التطبيقات، أو تحكّم بالصوت والملاحة أثناء القيادة.','Sandala OS. Stop for apps, or use audio and navigation while riding.')],
     ['Q',t('افتح الطلبات مشيًا أو على الدراجة وقارن الأجر والوقت.','Compare orders on foot or on your bike.')],
     ['↓',t('اتبع الفيروزي للاستلام ثم البرتقالي للتسليم. خفّف إلى 5 كم/س أو أقل عند العلامة.','Follow teal to collect, orange to deliver. Slow to 5 km/h or less inside the marker.')],
     ['B',t('تتوقف الدراجة عند 30٪ تلف. ادفع 2 ₪ لكل نقطة تلف.','At 30% damage the bike stops. Pay 2 ₪ per point of damage.')]],
     t('المس الطرد لفتح الطلبات. إذا نقص الرصيد، ركّب العجلات في الورشة ثم ادفع للإصلاح.','Tap the parcel for jobs. Short of funds? Fit wheels in the workshop, then pay for repairs.')],
   ['Warehouse',t('الصالة والكراج','Showroom & garage'),[
     ['↔',t('اسحب لتدوير الدراجة وتغيير زاوية النظر.','Drag to rotate and change the viewing angle.')],
     ['+ −',t('استخدم زرّي التقريب والإبعاد أو عجلة الفأرة.','Use the zoom buttons or the mouse wheel.')],
     ['E',t('تجوّل وافحص أقرب دراجة في الصالة.','Walk around and inspect the nearest bike.')]],
     t('اختر الطراز من اسمه وجرّب الألوان قبل الدفع. غيّر تجهيزات الدراجات المملوكة في الكراج.','Choose the model by name and preview paint before paying. Tune owned bikes in the garage.')]
 ]
 const nav=guide.map(([i,title],n)=>'<button data-guide="'+n+'" aria-pressed="'+(n===0)+'">'+icon(i)+title+'</button>').join('')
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
