import {createElement, Info, PackageCheck, PackagePlus, KeyRound, MapPinned, TrendingUp, MoonStar, ListChecks,
  Medal, Wrench, BatteryLow, Fuel, Siren, ReceiptText, Flag, ShoppingBag, Camera,
  Motorbike, TriangleAlert, Navigation, Ambulance} from 'lucide'
import './notifications.css'

// The title tells the player which system is speaking. The message gives the
// outcome or action, including actual amounts and locations from the game.
// Priority 0 is a transient hint, 1 a result, 2 a warning and 3 immediate action.
const channels={
  info:[Info,'إرشاد','Tip',0],
  prayer:[MoonStar,'توقيت صندلة','Sandala time',3,'positive'],
  mission:[ListChecks,'المهام','Missions',1,'positive'],
  camera:[Camera,'الكاميرا','Camera',0],
  navigation:[Navigation,'المسار','Route',0],
  vehicle:[Motorbike,'الدراجة','Motorcycle',0],
  job:[PackagePlus,'طلبات التوصيل','Delivery jobs',1],
  delivery:[PackageCheck,'التوصيل','Delivery',1,'positive'],
  purchase:[KeyRound,'مركبة جديدة','Vehicle purchased',1,'positive'],
  discovery:[MapPinned,'محطة جديدة','New location',1,'positive'],
  level:[TrendingUp,'ترقية المستوى','Level up',1,'positive'],
  achievement:[Medal,'إنجاز جديد','Achievement unlocked',1,'positive'],
  race:[Flag,'نتيجة السباق','Race result',1,'positive'],
  item:[ShoppingBag,'المعدات','Equipment',1,'positive'],
  repair:[Wrench,'الورشة','Workshop',1,'positive'],
  damage:[Wrench,'حالة المركبة','Vehicle condition',2,'warning'],
  fuel:[Fuel,'الوقود','Fuel',2,'warning'],
  battery:[BatteryLow,'شحن البطارية','Battery',2,'warning'],
  warning:[TriangleAlert,'تنبيه','Warning',2,'warning'],
  police:[Siren,'الشرطة','Police',3,'critical'],
  medical:[Ambulance,'الطوارئ','Emergency',3,'critical'],
  fine:[ReceiptText,'المخالفة','Fine',2,'warning']
}

// Keep the original toast(text) API for existing callers. New events should
// pass {type} so classification is independent of the wording or language.
/** @type {Array<[keyof typeof channels, RegExp]>} */
const legacy=[
  ['camera',/^(كاميرا|مطاردة$|قريبة$|بعيدة$|خوذة$|Camera|Chase$|Close$|Wide$|Helmet$)/i],
  ['medical',/الإسعاف|ambulance/i],
  ['fine',/الغرامة|المخالفة|\bfine\b/i],
  ['police',/الشرطة تلاحقك|تصاعدت المطاردة|تحذير الشرطة|police (pursuit|warning)|pursuit escalated/i],
  ['damage',/تلف (الدراجة|المركبة)|أصلح الدراجة|(bike|vehicle) damage|repair your bike/i],
  ['fuel',/الوقود منخفض|نفد الوقود|low fuel|fuel low/i],
  ['battery',/البطارية منخفض|نفدت البطارية|low battery|battery low/i],
  ['warning',/تعذّر|رصيدك غير كاف|ينقصك|انتهى الوقت|توقّف قبل|unavailable|failed to load|could not|time out|stop before/i],
  ['achievement',/مستكشف صندلة|كل المحطات|اكتمل درب الحقول|إنجاز جديد|sandala explorer|all stops|field trail complete|achievement unlocked/i],
  ['discovery',/\u2066\d+\/\d+\u2069|اكتشفت|area discovered/i],
  ['delivery',/تم التوصيل|تم التسليم|استلمت الطلب|delivered|delivery complete|drop complete|collected/i],
  ['job',/الطلب|التوصيل|طلب جديد|\border\b|delivery|new job/i],
  ['purchase',/اشتريت (دراجة|مركبة)|vehicle purchased/i],
  ['level',/ارتفع مستواك|level (up|increased)/i],
  ['race',/^المركز |^position |أنهيت السباق|race complete/i],
  ['item',/معدات جديدة|item acquired/i],
  ['repair',/تمّ? الإصلاح|تم إصلاح|تم تركيب|تم تثبيت|repaired|upgrade fitted|changes applied/i],
  ['vehicle',/دراجتك جاهزة|ready to ride/i],
  ['navigation',/الخريطة|الطريق|المسار|وصلت إلى|\bmap\b|\broad\b|route|arrived at/i]
]

const classify=text=>legacy.find(([,pattern])=>pattern.test(text))?.[0]??'info'

export function createNotifications({save,sound,dialog}){
  const output=document.getElementById('notices')
  const pending=[]
  let current,timer
  const host=()=>dialog.open?dialog:document.body

  function clear(){
    clearTimeout(timer)
    current=null
    pending.length=0
    output.hidden=true
  }

  function advance(){
    const now=performance.now()
    while(pending.length){
      const next=pending.shift()
      if(next.expires>now){show(next);return}
    }
    clear()
  }

  function show(entry){
    clearTimeout(timer)
    current=entry
    const {type,text,priority,silent}=entry
    const [icon,ar,en,,tone='normal']=channels[type]
    const heading=document.createElement('b'),message=document.createElement('span')
    heading.textContent=save.lang==='en'?en:ar
    message.textContent=text
    const badge=createElement(icon,{'aria-hidden':'true'})
    if(output.parentElement!==host())host().append(output)
    output.dataset.type=type
    output.dataset.tone=tone
    output.dataset.phase='enter'
    output.classList.toggle('still',!!save.reduceMotion)
    output.setAttribute('aria-live',priority===3?'assertive':'polite')
    output.hidden=false
    output.replaceChildren(badge,heading,message)
    if(!silent&&save.volume&&save.effectsVolume&&(priority>1||type==='level'||type==='purchase')){
      sound.cue('focus')
    }
    timer=setTimeout(()=>{
      output.dataset.phase='exit'
      timer=setTimeout(advance,save.reduceMotion?0:170)
    },Math.max(2400+priority*320,Math.min(5100,text.length*60)))
  }

  function toast(message,options={}){
    const text=String(message??'').trim()
    if(!text)return
    const type=Object.hasOwn(channels,options.type)?options.type:classify(text)
    const priority=channels[type][3]
    const entry={type,text,priority,silent:options.silent,expires:performance.now()+10000}
    if(current&&(output.hidden||output.parentElement!==host()))clear()
    const duplicate=other=>other.type===type&&other.text===text
    if(!current)return show(entry)
    if(duplicate(current)||pending.some(duplicate))return

    // Supersede obsolete state and never replay old advice after an incident.
    const updates=['damage','police','camera','navigation'].includes(type)
    if(updates||type==='fine'||type==='repair'){
      const old=type==='fine'?'police':type==='repair'?'damage':type
      const index=pending.findIndex(item=>item.type===old)
      if(index!==-1)pending.splice(index,1)
      if(current.type===old)return show(entry)
    }
    if(priority>current.priority){
      if(current.priority===1)pending.unshift({...current,silent:true})
      show(entry)
    }else if(priority===0){
      if(current.priority===0)show(entry)
      return
    }else pending.push(entry)

    // Stable sort preserves arrival order among equally important results.
    pending.sort((a,b)=>b.priority-a.priority)
    if(pending.length>4)pending.length=4
  }

  // Some scene transitions explicitly hide the old output element, while
  // modal dialogs must own their announcements to stay in the top layer.
  const changes=new MutationObserver(()=>{
    if(current&&(output.hidden||output.parentElement!==host()))clear()
  })
  changes.observe(output,{attributeFilter:['hidden']})
  changes.observe(dialog,{attributeFilter:['open']})
  toast.clear=clear
  return toast
}
