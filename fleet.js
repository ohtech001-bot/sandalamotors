// Stable garage keys. Numeric strings belong to the original bike catalog.
// The active car/cycle does not replace the rider's racing bike or tuning.
export const ils=n=>Number(n).toLocaleString('en-US')+' ₪'
export const classes={
 // gameplay tuning (km/h, acceleration, braking, steering, grip, axle span, mass, pitch)
 bicycle:[31,2.3,7,.99,.82,1.08,16,0],
 ebike:[50,3.6,8,.93,.86,1.13,26,1.2],
 kick:[25,3.1,6,.86,.74,.94,20,1.45],
 compact:[161,5.1,11,.77,1,2.4,985,.88],
 sedan:[180,6.3,12,.73,1.04,2.7,1400,.72],
 van:[154,4.6,10,.62,.92,3.27,1880,.59],
 ev:[183,8,12.5,.72,1.02,2.72,1760,1.05]
}
export const carClass=k=>['compact','sedan','van','ev'].includes(k)
export const electricClass=k=>['ebike','kick','ev'].includes(k)
export const garageKey=s=>s.market?.active||s.id
export const hasRide=s=>!!s.market?.active||s.owned.includes(s.id)
export const fleetKeys=s=>[...s.owned.map(String),...Object.keys(classes).filter(k=>s.market?.units[k])]
export const modes={casual:4,balanced:2,realistic:.55}
export const wage=s=>modes[s.market?.difficulty]||1
export function roadSpec(k){
 const [top,accel,brake,handling,grip,wheelbase,mass]=classes[k]
 return {top:top/3.6,accel,brake,handling,grip,looseGrip:k==='bicycle'?1.12:.88,
   wheelbase,mass,suspension:carClass(k)?1.06:.87,electric:electricClass(k),car:carClass(k),
   governed:k==='ebike'}
}
const bounded=(v,limit,fallback=0)=>Number.isFinite(v)&&v>=0&&v<=limit?v:fallback
const int=(v,max=Number.MAX_SAFE_INTEGER,f=0)=>Number.isSafeInteger(v)?bounded(v,max,f):f
const plate=n=>'SL-'+String(n).padStart(6,'0')
export function register(save,key,price=0,listing=null){
 const m=save.market
 if(m.units[key])return m.units[key]
 const u={reg:plate(++m.serial),paid:price,km:listing?.km||0,year:listing?.year||null,owners:listing?.owners||0,
   crash:!!listing?.crash,history:listing?.history||'full',condition:listing?.condition??100,body:listing?.body??100,
   battery:listing?.battery??100,service:{oil:0,tires:0,brakes:0,motor:0,battery:0,wash:0},insured:false,registered:false}
 m.units[key]=u
 return u
}
export function restoreFleet(save,source){
 const raw=source.market||{}
 const m=save.market={currency:'ILS',serial:int(raw.serial,1e9),active:'',units:{},favorites:[],history:[],
   difficulty:Object.hasOwn(modes,raw.difficulty)?raw.difficulty:'balanced',speed:[1,2,4].includes(raw.speed)?raw.speed:1,
   property:raw.property===true,company:raw.property===true&&raw.company===true,contracts:int(raw.contracts),clean:int(raw.clean)}
 const saved=raw.units||{},plates=new Set()
 // Reserve numbers before filling in missing registrations on migrated saves.
 const all=[...save.owned,...Object.keys(classes).filter(k=>/^SL-\d{6,10}$/.test(saved[k]?.reg))]
 for(const key of all){
   const u=saved[key]
   if(/^SL-\d{6,10}$/.test(u?.reg))m.serial=Math.max(m.serial,int(+u.reg.slice(3),1e9))
 }
 for(const k of all){
   const u=saved[k]
   if(!u||!/^SL-\d{6,10}$/.test(u.reg)||plates.has(u.reg)){register(save,k);continue}
   plates.add(u.reg)
   const service={}
   for(const part of ['oil','tires','brakes','motor','battery','wash'])service[part]=bounded(u.service?.[part],1e8)
   m.units[k]={reg:u.reg,km:bounded(u.km,1e8),year:int(u.year,2100)>=1900?u.year:null,
     owners:int(u.owners,99),paid:int(u.paid,1e8),history:['full','partial','none'].includes(u.history)?u.history:'none',
     crash:u.crash===true,condition:int(u.condition,100,100),body:int(u.body,100,100),battery:int(u.battery,100,100),
     insured:u.insured===true,registered:u.registered===true,service}
 }
 if(Object.hasOwn(classes,raw.active)&&m.units[raw.active])m.active=raw.active
 if(!save.owned.length&&!m.active)m.active=Object.keys(m.units)[0]||''
 if(Array.isArray(raw.favorites))m.favorites=[...new Set(raw.favorites.filter(k=>typeof k==='string'&&/^[\w.-]{1,90}$/.test(k)))].slice(0,500)
 if(Array.isArray(raw.history))m.history=raw.history.filter(v=>v&&['buy','sell','trade','repair','service'].includes(v.event)&&
    /^SL-\d{6,10}$/.test(v.reg)&&int(v.amount,1e8,-1)>=0&&allKeys(v.key)).slice(0,35)
 function allKeys(k){return typeof k==='string'&&(/^\d{1,4}$/.test(k)||Object.hasOwn(classes,k))}
 return all
}
export function logFleet(save,key,event,amount){
 const m=save.market
 m.history.unshift({key:String(key),reg:m.units[key].reg,event,amount})
 m.history.length=Math.min(m.history.length,35)
}
