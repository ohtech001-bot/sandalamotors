// Per-life virtual device. The bank observes each transaction at the same
// point the balance changes, including both sides of a trade-in.
export const levels={ambience:.65,interface:.5,vehicle:.8,footsteps:.65,collision:.76,police:.7,
 emergency:.76,ringtone:.64,notification:.52,nasheed:0,adhan:1,radioVolume:.64,brightness:1}
export const defaults={...levels,radioEnabled:false,ring:0,dark:true,silent:false,vibrate:true,keepPlaying:true,resumePrayer:true}
export const categories={
 delivery:['توصيل','Delivery'],service:['صيانة','Service'],buy:['شراء مركبة','Purchase'],sell:['بيع مركبة','Sale'],
 trade:['استبدال','Trade-in'],repair:['إصلاح','Repair'],job:['أجر وردية','Wages'],fine:['مخالفة','Fine'],
 ride:['مسافة','Mileage'],award:['مكافأة','Reward'],race:['حلبة','Circuit'],gear:['معدات','Gear'],
 tuning:['تطوير','Upgrade'],charge:['شحن','Charging'],fuel:['وقود','Fuel'],wash:['غسيل','Wash'],
 property:['حصّة المرآب','Garage share'],company:['شركة النقل','Business']
}
const clean=v=>typeof v==='string'?v.slice(0,100):''
const nat=v=>Number.isSafeInteger(v)&&v>=0?v:0
const apps=['messages','bank','delivery','vehicles','radio','market','maps']
const bounded=(items,size)=>Array.isArray(items)?items.slice(0,size).filter(v=>v&&typeof v==='object'):[]
export function phoneRecord(source){
 const raw=source||{},prefs={...defaults}
 for(const [k,initial] of Object.entries(defaults)){
   const v=raw.prefs?.[k]
   if(typeof initial==='boolean'){if(typeof v==='boolean')prefs[k]=v}
   else if(k==='ring'){if([0,1,2].includes(v))prefs.ring=v}
   else if(Number.isFinite(v)&&v<=1&&v>=(k==='brightness'?.38:0))prefs[k]=v
 }
 const ledger=bounded(raw.ledger,100).filter(x=>typeof x.type==='string'&&Object.hasOwn(categories,x.type)&&Number.isSafeInteger(x.amount)&&x.amount)
   .map(x=>({type:x.type,amount:x.amount,at:nat(x.at),detail:clean(x.detail)}))
 const jobs=bounded(raw.jobs,25).filter(j=>['delivered','cancelled','expired'].includes(j.status))
   .map(j=>({status:j.status,from:clean(j.from),to:clean(j.to),at:nat(j.at),paid:nat(j.paid),meters:nat(j.meters)}))
 const messages=bounded(raw.messages,36).filter(n=>apps.includes(n.app)&&clean(n.title))
   .map(n=>({app:n.app,title:clean(n.title),text:clean(n.text),id:nat(n.id),at:nat(n.at),read:n.read===true,priority:Math.min(3,nat(n.priority))}))
 return {prefs,ledger,jobs,messages,serial:Math.max(nat(raw.serial),...messages.map(n=>n.id)),
   income:nat(raw.income),expenses:nat(raw.expenses)}
}

export function message(s,app,title,text='',priority=1,now=Date.now()){
 const phone=s.phone
 if(!phone||!apps.includes(app))return false
 title=clean(title);text=clean(text)
 const recent=phone.messages.find(n=>n.app===app&&n.title===title&&n.text===text)
 if(recent&&now-recent.at<60000)return false
 phone.messages.unshift({id:++phone.serial,at:now,app,title:clean(title),text:clean(text),priority,read:false})
 phone.messages.splice(36)
 return true
}

export function transfer(s,amount,type,detail=''){
 if(!Number.isSafeInteger(amount)||!amount||typeof type!=='string'||!Object.hasOwn(categories,type))return
 s.cash+=amount
 const phone=s.phone
 if(!phone)return
 const at=Date.now(),last=phone.ledger[0]
 if(amount>0)phone.income+=amount
 else phone.expenses-=amount
 if(type==='ride'&&last?.type==='ride'&&at-last.at<180000){
   last.amount+=amount;last.at=at;return
 }
 phone.ledger.unshift({type,amount,at,detail:clean(detail)})
 phone.ledger.splice(100)
 if(['buy','repair','service','sell','trade','tuning','job','wash','charge','fuel','company','property'].includes(type)){
   const app=['buy','sell','trade'].includes(type)?'market':amount>0?'bank':'vehicles'
   message(s,app,categories[type][s.lang==='en'?1:0],(detail?detail+' · ':'')+Math.abs(amount).toLocaleString('en-US')+' ₪',type==='buy'?3:1,at)
 }
}
export function recordDelivery(s,job,status,paid=0){
 if(!job||!s.phone)return
 const label=site=>clean(s.lang==='en'?site.en||site.ar:site.ar||site.en)
 const from=label(job.offer.shop),to=label(job.offer.legs.at(-1).site)
 s.phone.jobs.unshift({from,to,at:Date.now(),paid,meters:Math.round(job.offer.meters),status})
 s.phone.jobs.splice(25)
 const title={delivered:['تم تسليم الطلب','Order delivered'],cancelled:['أُلغي الطلب','Order cancelled'],expired:['انتهت مهلة الطلب','Order expired']}[status]
 message(s,'delivery',title[s.lang==='en'?1:0],from+' · '+to+(paid?' · '+paid.toLocaleString('en-US')+' ₪':''),2)
}

