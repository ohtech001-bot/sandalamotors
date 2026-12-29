import {transfer} from './phoneData.js'
import {currentVehicle,electricVehicle} from './catalog.js'
import {garageKey,wage,ils} from './fleet.js'

// Self-service 95 reference as checked 2026-12-29, other tariffs simulated.
// https://www.gov.il/he/pages/fuel-december-2026
export function stationQuote(r,energy){
 const electric=electricVehicle(r),diesel=r?.shape==='van'
 const capacity=electric?r.specs.kwh||5:r?.specs.fuelL||(diesel?65:14)
 const rate=electric?1.65:diesel?7.3:7.61
 const units=(100-energy)*capacity/100
 return {capacity,rate,units,price:Math.ceil(units*rate),electric,diesel}
}
function shift({station,save,info,result,sync,t}){
 const tasks=station?[t('اشطف بالماء','Rinse'),t('ضع الرغوة','Apply foam'),t('افرك الهيكل','Scrub'),t('جفّف الزجاج','Dry glass')]:
   [t('افحص الفرامل','Inspect brakes'),t('بدّل البطانة','Fit pads'),t('ثبّت العجلة','Secure wheel'),t('اختبر الفرامل','Test brakes')]
 const pay=Math.round((station?55:85)*wage(save))
 const task=document.createElement('button')
 info.append(task)
 let index=0
 const next=()=>{
   task.textContent=(index+1)+'/4   ·   '+tasks[index]+'   ·   +'+ils(pay)
   task.disabled=false
 }
 next()
 task.onclick=()=>{
   task.disabled=true
   setTimeout(()=>{
     if(!info.isConnected||!info.closest('dialog[open]'))return
     if(++index<tasks.length)return next()
     transfer(save,pay,'job');sync();result.textContent=t('تم العمل','Job complete')+'   +'+ils(pay)
     info.querySelector('b').textContent=ils(save.cash)
     task.remove()
   },900)

 }
}
import {bikeDamage,repairBike,repairCost} from './damage.js'

// Compressed game distances. Keep nitrous (p.fuel) independent of the tank.
// A depleted vehicle retains a slow reserve to reach a station.
export function travelWear(save,p,meters){
 if(!(meters>0))return false
 const id=garageKey(save),previous=save.energy[id]??100
 const u=save.market?.units[id]
 if(u){
   const before=u.km
   u.km+=meters*.001
   if(Math.floor(u.km/30)>Math.floor(before/30)){
     u.condition=Math.max(45,u.condition-1)
     if(p.electric)u.battery=Math.max(60,u.battery-1)
   }
 }
 const r=p.vehicle
 const range=r?.specs.rangeKm||(r?.specs.liters100&&r.specs.fuelL?r.specs.fuelL*100/r.specs.liters100:0)
 const interval=range?range*(u?.battery??100)/100:(p.electric?150:240)
 if(id!=='bicycle')save.energy[id]=Math.max(0,previous-meters*(p.boost?1.7:1)/interval)
 save.grime[id]=Math.min(100,(save.grime[id]||0)+meters*(p.dirt?.037:p.surface==='wet'?.009:.0015))
 return previous>0&&!save.energy[id]
}

export function serviceDesk({site,save,menu,orders,enterService,sync,t,toast,electric}){
 const r=currentVehicle(save),quote=stationQuote(r,save.energy[garageKey(save)]??100)
 electric=quote.electric
 const id=garageKey(save),energy=save.energy[id]??100,dirt=save.grime[id]||0,damage=bikeDamage(save)
 const station=site.services.includes('wash'),police=site.services.includes('police')
 const labels={
   hospital:t('الدخول للفحص والعلاج','Examination and treatment'),
   garage:t('الكراج وتعديل الدراجة','Garage and tuning'),
   repair:t('إصلاح الضرر','Repair damage')+' · '+damage+'%',
   fleet:t('إدارة كل المركبات','All vehicles'),
   market:t('سوق المركبات · جديد ومستعمل','Vehicle market · New and used'),
   work:t('وردية بأجر','Paid shift'),
   dealer:t('دخول صالة الدراجات','Motorcycle showroom'),
   shop:t('الملابس والخوذ','Clothing and helmets'),
   delivery:t('طلبات التوصيل','Delivery orders'),
   events:t('السباقات والبطولات','Races and championships'),
   training:t('تدريب على حلبة مغلقة','Closed-course practice'),
   fuel:t('تعبئة الوقود','Refuel'),charge:t('شحن البطارية','Recharge'),wash:t('غسل المركبة','Wash vehicle'),
   police:t('مراجعة سجل المخالفات','View patrol record')
 }
 const costs={fuel:quote.price,charge:quote.price,repair:repairCost(save),wash:dirt>.05?8:0}
 menu.panel('facility',t(site.ar,site.en),'')
 const root=document.querySelector('dialog article')
 const info=document.createElement('section')
 info.className='facility-desk'
 const line=(tag,text)=>{
   const node=document.createElement(tag)
   node.textContent=text;info.append(node);return node
 }
 line('small',t('صندلة لايف  /  مرفق خيالي','SANDALA LIFE  /  FICTIONAL FACILITY'))
 line('b',(r?.name||t('مشيًا','On foot'))+'  ·  '+ils(save.cash))
 if(station&&r&&id!=='bicycle')line('p',(electric?t('الشحن ','Battery '):t('الوقود ','Fuel '))+Math.floor(energy)+'%  ·  '+t('النظافة ','Cleanliness ')+Math.floor(100-dirt)+'%')
 if(station&&r&&id!=='bicycle')line('small',(electric?t('شحن تقديري','Simulated charge'):quote.diesel?t('ديزل تقديري','Simulated diesel'):t('بنزين 95','Petrol 95'))+' · \u2066'+quote.units.toFixed(2)+(electric?' kWh':' L')+' × '+ils(quote.rate)+'\u2069')
 const result=line('p','')
 result.setAttribute('role','status')
 const actions=[...site.services]
 if(station||site.services.includes('garage'))actions.push('work')
 if(site.services.includes('garage'))actions.unshift('fleet')
 for(const key of actions){
   if(!r&&['wash','fuel','charge','repair'].includes(key)||id==='bicycle'&&['fuel','charge'].includes(key))continue
   if((key==='fuel'&&electric)||(key==='charge'&&!electric)||!labels[key])continue
   const price=costs[key]
   const button=line('button',labels[key])
   button.dataset.service=key
   const tag=document.createElement('bdi')
   tag.textContent=price==null?(t('←','→')):price?price+' ₪':'✓'
   button.append(tag)
   button.disabled=price===0
   button.onclick=()=>{
     if(key==='work'){
       button.disabled=true
       shift({station,save,info,result,sync,t})
       return
     }
     if(police){
       result.textContent=t('مرات التوقيف ','Stops ')+save.incidents.stops+'  ·  '+t('الغرامات المدفوعة ','Fines paid ')+save.incidents.fines+' ₪'
       return
     }
     if(price!=null){
       if(save.cash<price){result.textContent=t('الرصيد غير كافٍ','Insufficient balance');return}
       if(key==='repair'){if(!repairBike(save))return}
       else {
         // Closing the dialog aborts the operation before the debit.
         for(const b of info.querySelectorAll('button'))b.remove()
         const art=line('div','')
         art.className='pump-meter '+key
         const symbol=key==='charge'?'M45 7 32 23h10l-4 12 14-18H42Z':key==='fuel'?
           'M41 7Q19 35 41 35Q62 35 41 7Z':'M32 7l-6 10m15-10-6 10M50 7l-6 10M29 26l4 6h13l6-6'
         art.innerHTML='<svg aria-hidden="true" viewBox="0 0 224 84" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+
           '<rect x="14" y="4" width="54" height="72" rx="8"/><path d="M7 77h69M68 19h9v12M22 42h37M22 50h17M22 57h17"/>'+
           '<path d="'+symbol+'"/><path d="M78 32C76 95 119 95 116 44V25H142" opacity=".3" stroke-width="6"/>'+
           '<path class="pump-flow" d="M78 32C76 95 119 95 116 44V25H142"/><rect x="141" y="11" width="72" height="53" rx="8"/>'+
           '<rect class="pump-fill" x="148" y="18" height="39" width="0" rx="3" fill="currentColor" stroke="none"/></svg>'
         const bar=line('progress','')
         const receipt=line('bdi','')
         const cancel=line('button',t('إلغاء بلا خصم','Cancel without paying'))
         cancel.onclick=menu.close
         bar.max=100
         const start=performance.now(),period=(key==='charge'?6500:key==='fuel'?2400:1700)/save.market.speed
         const step=now=>{
           if(!info.isConnected||!info.closest('dialog[open]'))return
           const f=Math.min(1,(now-start)/period)
           bar.value=100*f
           art.querySelector('.pump-fill').setAttribute('width',String(58*f))
           receipt.textContent=(key==='wash'?'':(f*quote.units).toFixed(2)+(electric?' kWh':' L')+' · ')+ils(Math.ceil(f*price))+' / '+ils(price)
           result.textContent=labels[key]+' · '+Math.round((key==='wash'?100-dirt+dirt*f:energy+(100-energy)*f))+'%'
           if(f<1){requestAnimationFrame(step);return}
           if(save.cash<price||garageKey(save)!==id)return
           transfer(save,-price,key,r.name)
           if(key==='wash')save.grime[id]=0
           else save.energy[id]=100
           sync();menu.close();toast(labels[key]+'  ✓')
         }
         requestAnimationFrame(step)
         return
       }
       sync();menu.close();toast(labels[key]+'  ✓');return
     }
     menu.close()
     if(key==='delivery')orders(site)
     else enterService(key)
   }
 }
 root.append(info)
}
