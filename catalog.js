import {transfer} from './phoneData.js'
import {bikes} from './data.js'
import {motoRows} from './marketMoto.js'
import {autoRows} from './marketAuto.js'
import config from './marketConfig.json' with {type:'json'}
import {carClass,classes,electricClass,garageKey,hasRide,register,logFleet,roadSpec} from './fleet.js'
import {bikeSpec} from './equipment.js'

// Review these together when adding a new model-year snapshot.
export const depreciation={cycle:.62,car:.857,bike:.807}
export const marketVersion=config.version
const category={'كروزر':'cruiser','شوارع':'naked','رياضية':'sport','مغامرات':'adventure','سكوتر':'scooter','ترابية':'motocross','كلاسيكية':'classic','سياحية':'touring'}
const profiles=['cc','configuration','hp','nm','kg','transmission','gears','drive','fuelL','liters100','kwh','rangeKm','chargeKw','topKmh','zero100','brakes','suspension','tires','seats','cargoL']
const blank=Object.fromEntries(profiles.map(k=>[k,null]))
function record(row,key,playable,kind){
 const source={...row,...config.overrides[key]},shape=source.shape
 const sim=playable?shape?roadSpec(shape):bikeSpec(bikes[key],Number(key)):null
 const name=source.make+' '+source.model
 const retail=source.confidence==='verified'&&source.status==='listed'
 const specs={...blank,...source.specs}
 if(sim&&shape){
   // Retain the retail specification in the listing. The in-game e-bike
   // uses its own 50 km/h governor, shown separately as game top speed.
   if(specs.topKmh&&!sim.governed)sim.top=specs.topKmh/3.6
   if(specs.kg)sim.mass=specs.kg
   if(specs.wheelbaseMm)sim.wheelbase=specs.wheelbaseMm/1000
 }
 const offer={...source,key,name,kind,playable,specs,currency:'ILS',
   classification:source.classification||(retail?'retail':source.confidence==='historical'?'historical':'reference'),
   asset:source.asset??(playable?shape||'motorcycle:'+key:null),
   textures:source.textures||[],physics:source.physics||sim,damage:source.damage||{scale:1},
   sound:source.sound??(sim?(shape?classes[shape][7]:bikes[key].pitch):null),
   dealer:source.dealer??(kind==='bike'?source.make:'Mobility'),
   used:!!(retail&&source.price&&source.used!==false&&!bikes[key]?.unlock)}
 offer.estimatedUsed=offer.used?listingFor(offer).value:null
 return offer
}
function slug(r){
 return ('ref-'+[r.make,r.model,r.trim,r.year].join('-')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9.-]+/gi,'-').slice(0,90)
}
const linked=new Map(motoRows.filter(r=>Number.isInteger(r.bikeId)).map(r=>[r.bikeId,r]))
export const catalog=[
 ...autoRows.map(r=>record(r,r.shape||slug(r),!!r.shape,r.shape&&!carClass(r.shape)?'cycle':'car')),
 ...bikes.map((b,i)=>{
   const fictional=b.brand.startsWith('Sandala')||['Yamaha R2','Yamaha R2M'].includes(b.name)
   const source=linked.get(i)
   // Keep the legacy workshop and the market on the same quote. Never
   // substitute an estimate into a source's Israeli retail price field.
   const row=source||{make:b.brand,model:b.name.replace(b.brand+' ',''),year:null,trim:null,category:b.electric?'electric':category[b.type],
     price:null,url:null,checked:null,status:'unknown',confidence:'unknown',classification:fictional?'fictional':'legacy'}
   const item=record(row,String(i),true,'bike')
   if(!b.unlock)b.price=item.price??(fictional?b.price:Math.round((6300+52*b.stockKph+Math.pow(b.stockKph,2)*.86)/100)*100)
   item.gamePrice=b.price
   return item
 }),
 ...motoRows.filter(r=>!Number.isInteger(r.bikeId)).map(r=>record(r,slug(r),false,'bike'))
]
export const marketIndex=new Map(catalog.map(r=>[r.key,r]))
export const currentVehicle=s=>hasRide(s)?marketIndex.get(String(garageKey(s))):null
export function sticker(r){return r.price??r.gamePrice}
export const electricVehicle=r=>!!r&&(electricClass(r.shape)||!!bikes[r.key]?.electric)
function valuation(r,paid,condition,body,damage,km){
 const health=(condition+body)/200*(1-damage/160)
 return Math.floor(Math.min(paid,sticker(r))*.84*health*Math.exp(-km/(r.kind==='cycle'?15000:160000)))
}
export function listingFor(r){
 if(!r.used)return null
 // Generated demo stock, anchored to a known local price. Never a live ad.
 const seed=[...r.key].reduce((n,c)=>(31*n+c.charCodeAt(0))%7919,17)
 const car=r.kind==='car',mini=r.kind==='cycle'
 const age=mini?2:car?6+seed%4:3+seed%4
 const km=(mini?500:car?12500:5200)*age+seed%489,crash=seed%5===0
 const condition=94-age*2-seed%11,body=92-seed%15-(crash?9:0)
 const history=['partial','full','none'][seed%3],owners=1+seed%3
 const value=Math.round(r.price*depreciation[r.kind]**age*(condition+body)/200*(crash?.89:1)*(history==='none'?.9:1))
 const price=Math.ceil(value*1.043),resale=valuation(r,price,condition,body,Math.round((100-body)/2),km)
 return {year:Math.min(2026,r.year||2026)-age,km,owners,history,crash,condition,body,battery:100-age*2,energy:35+seed%52,
   value,price,resale}
}
export function resale(s,k){
 const u=s.market.units[k],r=marketIndex.get(String(k))
 if(!u||!r?.playable||bikes[k]?.unlock)return 0
 const paid=u.paid||sticker(r)
 return valuation(r,paid,u.condition,u.body,s.damage[k]||0,u.km)
}
export function equip(s,k){
 if(!s.market.units[k])return false
 s.market.active=Object.hasOwn(classes,k)?String(k):''
 if(!s.market.active)s.id=Number(k)
 return true
}
export function sell(s,k,event='sell'){
 const cash=resale(s,k)
 if(!cash)return false
 const current=String(garageKey(s))===String(k)
 logFleet(s,k,event,cash)
 delete s.market.units[k]
 s.owned=s.owned.filter(n=>n!==Number(k))
 for(const field of ['damage','energy','grime','wheels','colors','levels','brakes','tires','suspension'])delete s[field][k]
 transfer(s,cash,event,marketIndex.get(String(k)).name)
 if(!s.owned.includes(s.id))s.id=s.owned[0]??0
 if(current){s.market.active='';equip(s,Object.keys(s.market.units)[0])}
 return true
}
export function purchase(s,key,color,used=false,trade=false){
 const r=marketIndex.get(key),k=garageKey(s)
 if(!r?.playable||bikes[key]?.unlock||s.market.units[key]||!/^#[0-9a-f]{6}$/i.test(color))return false
 const lot=used?listingFor(r):null,price=used?lot?.price:sticker(r)
 const credit=trade?resale(s,k):0
 if(!Number.isSafeInteger(price)||price<=0||s.cash+credit<price||trade&&!credit)return false
 if(trade&&!sell(s,k,'trade'))return false
 transfer(s,-price,'buy',r.name)
 if(r.kind==='bike')s.owned.push(Number(key))
 const u=register(s,key,price,lot)
 u.year??=r.year
 logFleet(s,key,'buy',price)
 s.colors[key]=color
 s.energy[key]=lot?.energy??100
 if(lot)s.damage[key]=Math.round((100-lot.body)/2)
 return equip(s,key)
}
export function maintenance(s,part){
 const r=currentVehicle(s)
 if(!r)return []
 const k=r.key,u=s.market.units[k],power=electricVehicle(r),cycle=r.kind==='cycle'
 const factor=r.kind==='car'?2:cycle?.2:1
 const rows=[['tires',190],['brakes',90]]
 if(k!=='bicycle')rows.push([power?'battery':'oil',power?130:75],['motor',250])
 if(!cycle)rows.push(['insured',480],['registered',210])
 const options=rows.filter(([id])=>!(['insured','registered'].includes(String(id))&&u[id])&&(!u.service[id]||u.km-u.service[id]>=25)).map(([id,n])=>({id,cost:Math.round(Number(n)*factor*(s.market.property?.75:1))}))
 if(!part)return options
 const op=options.find(p=>p.id===part)
 if(!op||s.cash<op.cost)return false
 transfer(s,-op.cost,'service',r.name)
 if(['insured','registered'].includes(part))u[part]=true
 else{
   u.service[part]=Math.max(.001,u.km)
   if(part==='battery')u.battery=100
   u.condition=Math.min(100,u.condition+(part==='motor'?20:7))
 }
 logFleet(s,k,'service',op.cost)
 return true
}
