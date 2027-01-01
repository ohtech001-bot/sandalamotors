import {transfer} from './phoneData.js'
import {createElement,ArrowLeftRight,Car,Heart,KeyRound,MapPin,Motorbike,Rotate3d,Search,Volume2,Wallet} from 'lucide'
import {catalog,marketIndex,sticker,purchase,equip,sell,resale,maintenance,listingFor,currentVehicle,electricVehicle} from './catalog.js'
import {ils,garageKey} from './fleet.js'
import {bikes} from './data.js'
import {bike} from './world.js'
import {studio} from './paddock.js'
import {createMarketModel} from './marketModels.js'
import {repairBike,repairCost} from './damage.js'
import './market.css'

const icon=i=>createElement(i,{'aria-hidden':'true'}).outerHTML
const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tag=v=>'<bdi dir="ltr">'+e(v)+'</bdi>'
const button=(action,label,css='',disabled=false)=>'<button type="button" data-m="'+e(action)+'" class="'+css+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const option=(value,text,chosen)=>'<option value="'+e(value)+'" '+(chosen?'selected':'')+'>'+e(text)+'</option>'
const colorSet=['#f0eee7','#232f43','#909eae','#ffb52f','#d43338','#206ae3','#258f75']
const fields={cc:'cc',hp:'hp',nm:'Nm',kw:'kW',kg:'kg',kwh:'kWh',fuelL:'L',rangeKm:'km',topKmh:'km/h',chargeKw:'kW',liters100:'L/100 km',cargoL:'L',wheelbaseMm:'mm',zero100:'s',payloadKg:'kg',chargeHours:'h'}
export function openMarket({body,save,t,sync,toast,sound,atDoor,garageOnly,choice,remember,route,showroom,take,test}){
 const m=save.market,physical=atDoor||garageOnly
 const tabs={new:t('جديد','New'),used:t('مستعمل','Used'),garage:t('مركباتي','Garage'),favorites:t('المفضلة','Saved'),archive:t('الأرشيف','Archive'),data:t('دليل السوق','Price guide'),life:t('الاقتصاد','Economy')}
 const kind={bike:t('دراجات نارية','Motorcycles'),car:t('سيارات','Cars'),cycle:t('تنقّل خفيف','Cycles')}
 const categoryNames={bicycle:'هوائية',ebike:'هوائية كهربائية',kick:'سكوتر كهربائي',compact:'مدمجة',sedan:'سيدان',van:'نقل',ev:'سيارة كهربائية',
   hatchback:'هاتشباك',crossover:'كروس أوفر',suv:'دفع رياضي',liftback:'ليفتباك',sports:'سيارة رياضية',pickup:'بيك أب',luxury:'فاخرة',supercar:'خارقة',
   sport:'دراجة رياضية',superbike:'سوبر بايك',naked:'شوارع',classic:'كلاسيكية',touring:'سياحية',adventure:'مغامرات',motocross:'موتوكروس',cruiser:'كروزر',electric:'دراجة كهربائية',
   scooter:'سكوتر','maxi-scooter':'ماكسي سكوتر',enduro:'إندورو',supermoto:'سوبر موتو'}
 const category=k=>t(categoryNames[k]||k,k)
 const dealers={Yamaha:'#6496ff',Kawasaki:'#8cdf63',Honda:'#ff655c',KTM:'#ff8739',Suzuki:'#5bc4ff'}
 const status={retail:t('سعر منشور','Listed price'),legacy:t('سعر محاكاة','Game estimate'),fictional:t('خيالية','Fictional'),historical:t('سعر سابق','Historical'),reference:t('سعر غير موثّق','Unverified price')}
 const parts={tires:t('الإطارات','Tires'),oil:t('الزيت','Oil'),brakes:t('الفرامل','Brakes'),motor:t('صيانة المحرك','Motor'),battery:t('صيانة البطارية','Battery'),insured:t('تأمين · نصف سعر الإصلاح','Insurance · ½ repairs'),registered:t('ترخيص افتراضي','Virtual registration')}
 const history={full:t('كامل','Complete'),partial:t('جزئي','Partial'),none:t('مفقود','Missing')}
 const labels={cc:t('سعة المحرك','Engine'),configuration:t('المحرك','Engine'),kg:t('الوزن','Weight'),hp:t('القوة','Power'),nm:t('العزم','Torque'),gears:t('التروس','Gears'),drive:t('الدفع','Drive'),topKmh:t('السرعة','Speed'),fuelL:t('الخزان','Tank'),kwh:t('البطارية','Battery'),rangeKm:t('المدى','Range'),seats:t('المقاعد','Seats'),chargeKw:t('الشحن','Charging'),tires:t('الإطارات','Tires'),suspension:t('التعليق','Suspension'),brakes:t('الفرامل','Brakes'),cargoL:t('الحمولة','Cargo'),liters100:t('الاستهلاك','Consumption'),zero100:'0–100',transmission:t('ناقل الحركة','Transmission')}
 let tab=garageOnly?'garage':choice?.tab||(!save.owned.length&&!m.active?'used':'new')
 let key=garageOnly?String(garageKey(save)):choice?.key,paint=choice?.paint,chosen,comparison,confirm='',stopSound,selected,drawId
 let view
 const controller=new AbortController()
 const {signal}=controller
 const find=s=>body.querySelector(s)
 const items=tab=>catalog.filter(r=>{
   switch(tab){
     case 'favorites':return m.favorites.includes(r.key)
     case 'new':return r.playable&&r.classification==='retail'
     case 'used':return r.playable&&r.used
     case 'garage':return !!m.units[r.key]
     case 'archive':return r.playable&&r.classification!=='retail'
     default:return true
   }
 })
 const trigger=(what,label)=>button(what,label,'mint')
 const go=()=>trigger('go',icon(MapPin)+t('الذهاب للمعرض','Visit showroom'))
 const funds=()=>{find('.mk-cash').textContent=ils(save.cash)}
 const price=r=>tab==='used'?listingFor(r)?.price:tab==='garage'?resale(save,r.key):sticker(r)
 const title=r=>tag(r.name)
 const money=r=>price(r)?tag(ils(price(r))):bikes[r.key]?.unlock?t('جائزة','Prize'):'—'
 body.innerHTML='<div class="mk"><div class="mk-toolbar"><div class="mk-nav">'+Object.entries(tabs).map(([k,v])=>button('tab-'+k,v)).join('')+
   '</div><div class="mk-wallet">'+icon(Wallet)+'<bdi class="mk-cash" dir="ltr"></bdi></div></div><div class="mk-main"><aside class="mk-left">'+
   '<label>'+icon(Search)+'<input type="search" placeholder="'+t('ابحث عن طراز','Find a model')+'" aria-label="'+t('البحث','Search')+'"></label>'+
   '<div class="mk-filter"><select aria-label="'+t('الشركة','Manufacturer')+'" id="mk-make"></select><select id="mk-kind" aria-label="'+t('الفئة','Category')+'">'+
   option('',t('الفئة','Type'))+Object.keys(kind).map(k=>option(k,kind[k])).join('')+'<optgroup label="'+t('النوع','Type')+'">'+Object.keys(categoryNames).map(k=>option(k,category(k))).join('')+'</optgroup></select>'+
   '<select aria-label="'+t('السعر','Price')+'" id="mk-price">'+option('',t('السعر','Price'))+option('cash',t('ضمن رصيدي','Affordable'))+
   [1000,5000,25000,60000,150000,300000].map(n=>option(n,'≤ '+ils(n))).join('')+'</select></div>'+
   '<div class="mk-branches" dir="ltr">'+Object.keys(dealers).map(k=>button('brand-'+k,k)).join('')+'</div><div class="mk-list"></div></aside><section class="mk-stage"><div class="mk-id"></div><div class="mk-screen"></div><section hidden class="mk-file"></section><div class="mk-tools"></div></section>'+
   '<section class="mk-info"></section></div><div class="mk-life" hidden></div></div>'
 const list=find('.mk-list'),stage=find('.mk-screen'),info=find('.mk-info'),tools=find('.mk-tools')
 const filter=find('input'),make=find('#mk-make'),type=find('#mk-kind'),amount=find('#mk-price')
 const revealTab=()=>find('.mk-nav [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
 const tabsResize=new ResizeObserver(revealTab)
 tabsResize.observe(find('.mk-nav'))
 const clearCompare=()=>{comparison=null;confirm=''}
 function switchTab(next,keep=false){
   tab=next;clearCompare()
   find('.mk').dataset.market=tab
   const life=tab==='life'
   find('.mk-main').hidden=life;find('.mk-life').hidden=!life
   body.querySelectorAll('.mk-nav button').forEach(b=>b.ariaPressed=String(b.dataset.m==='tab-'+tab))
   revealTab()
   funds()
   stopSound?.()
   if(life){economy();find('.mk-life').scrollTop=0;return}
   const makes=[...new Set(items(tab).map(r=>r.make))].sort()
   make.innerHTML=option('',t('الشركة','Brand'))+makes.map(v=>option(v,v)).join('')
   find('.mk-branches').hidden=!['new','used'].includes(tab)
   if(!keep){filter.value=type.value=amount.value='';key=null;paint=null}
   refresh()
 }
 function refresh(){
   const q=filter.value.trim().toLowerCase()
   const limit=amount.value==='cash'?save.cash:Number(amount.value)
   find('.mk').style.setProperty('--brand',dealers[make.value]||'#ffca65')
   find('.mk-branches').querySelectorAll('button').forEach(b=>b.ariaPressed=String(b.textContent===make.value))
   const results=items(tab).filter(r=>(!make.value||r.make===make.value)&&(!type.value||r.kind===type.value||r.category===type.value)&&
     (!amount.value||price(r)!=null&&price(r)<=limit)&&[r.name,r.trim,r.year,r.category,category(r.category)].join(' ').toLowerCase().includes(q))
   if(tab==='used')results.sort((a,b)=>price(a)-price(b))
   if(!results.some(r=>r.key===key)){key=results[0]?.key;paint=null}
   list.innerHTML=results.map(r=>{
     const meta=tab==='data'?[r.year,kind[r.kind],category(r.category)]:[tab==='used'?listingFor(r).year:r.year||kind[r.kind],r.trim]
     return button('pick-'+r.key,'<span>'+title(r)+'<small>'+e(meta.filter(Boolean).join(' · '))+'</small></span><strong>'+money(r)+'</strong>')
   }).join('')||'<p>'+t('لا توجد نتائج','No matches')+'</p>'
   confirm='';show()
   list.querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest'})
 }
 function detail(name,value){return '<div class="mk-fact"><span>'+e(name)+'</span>'+tag(value)+'</div>'}
 function specs(r){
   const s=r.specs
   const data=Object.entries(s).filter(([,v])=>v!=null).map(([k,v])=>detail(labels[k]||k,v+(fields[k]?' '+fields[k]:''))).join('')
   const link=(url,txt)=>/^https:\/\//.test(url)?'<a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+txt+' ↗</a>':''
   return (data||'<p>'+t('المواصفات غير موثقة','Specifications pending')+'</p>')+
     (r.physics?detail(t('سرعة اللعب','Game top speed'),Math.round(r.physics.top*3.6)+' km/h'):'')+
     '<p>'+link(r.url,t('مصدر السعر','Price source'))+' '+e(r.checked)+' '+link(r.specUrl,t('المواصفات','Specs'))+'</p>'+
     (r.notes?'<p>'+e(r.notes)+'</p>':'')
 }
 function show(){
   stopSound?.()
   selected=marketIndex.get(key)
   const r=selected
   for(const b of list.children)b.ariaCurrent=String(b.dataset.m==='pick-'+key)
   const screen=find('.mk-id')
   if(!r){
     stage.hidden=true;find('.mk-file').hidden=true;tools.innerHTML=''
     screen.innerHTML=t('اختر مركبة','Select a vehicle')
     info.innerHTML=filter.value||make.value||amount.value||type.value?
       '<p>'+t('جرّب فئة أو سعرًا آخر.','Try another type or price.')+'</p>'+trigger('clear',t('مسح الفلاتر','Clear filters')):
       '<p>'+t('يمكنك البدء بدراجة هوائية مستعملة.','Try a used bicycle.')+'</p>'+trigger('tab-used',tabs.used)
     return
   }
   const own=m.units[key],lot=tab==='used'?listingFor(r):null,active=String(garageKey(save))===key&&currentVehicle(save)
   const isCar=r.kind==='car',drive=r.playable
   const star=m.favorites.includes(key)
   paint??=save.colors[key]||bikes[key]?.color||(['ev','compact'].includes(key)?'#2787a9':key==='sedan'?'#efeee8':'#de633c')
   remember({tab,key,paint})
   const hint=lot?t('عرض خيالي مستعمل','Simulated used offer'):
     r.price==null&&r.gamePrice&&r.classification==='reference'?status.legacy:status[r.classification]||status.reference
   screen.innerHTML='<div><small>'+e(kind[r.kind])+'　/　'+e(category(r.category))+'</small><h3>'+title(r)+'</h3></div>'+
     button('star',icon(Heart)+'<span class="mk-sr">'+tabs.favorites+'</span>',star?'liked':'')
   // The guide contains both playable vehicles and reference records. Give
   // them the same readable specification sheet, including on short phones.
   stage.hidden=!drive||tab==='data'
   const file=find('.mk-file')
   file.hidden=drive||tab==='data'
   if(!file.hidden){
     const facts=Object.entries(r.specs).filter(([k,v])=>v!=null&&fields[k]).slice(0,4)
     file.innerHTML='<small>SANDALA　/　'+e(r.make.toUpperCase())+'</small><h3>'+e(r.model)+'</h3><p>'+e(r.trim)+'</p>'+
       '<div>'+facts.map(([k,v])=>detail(labels[k]||k,v+' '+fields[k])).join('')+'</div>'
   }
   if(tab==='data'){
     tools.innerHTML=''
     const cost=price(r)?money(r):t('السعر غير متاح','Price unavailable')
     const context=[r.year,r.trim].filter(Boolean).join(' · ')
     info.innerHTML='<div class="mk-quote"><div><small>'+e(hint)+'</small><strong>'+cost+'</strong>'+
       (context?'<bdi dir="ltr">'+e(context)+'</bdi>':'')+'</div><div>'+
       (drive?trigger('preview',icon(Rotate3d)+t('عرض المركبة','View model')):'<small>'+t('للمقارنة فقط','Reference only')+'</small>')+
       button('compare',icon(ArrowLeftRight)+t('قارن','Compare'))+'</div></div>'+
       '<div class="mk-specs">'+specs(r)+'</div>'
     info.scrollTop=0
     return
   }
   if(drive){
     view??=studio(stage,bike,save,t('اسحب للتدوير','Drag to orbit'),signal)
     if(drawId!==key+paint){
       if(chosen!==key)view.adjust('reset',1)
       if(r.shape)view.display(createMarketModel(r.shape,paint,false,{reg:own?.reg}),isCar)
       else view.show(+key,{color:paint,helmet:save.helmet,suit:save.suit},false)
       chosen=key;drawId=key+paint
     }
     tools.innerHTML='<div class="mk-color">'+colorSet.map(hex=>'<button aria-label="'+hex+'" data-m="color-'+hex+'" style="--paint:'+hex+'" aria-pressed="'+(hex===paint)+'"></button>').join('')+
       '<input type="color" value="'+e(paint)+'" aria-label="'+t('لون مخصص','Custom color')+'"></div>'+
       '<div>'+button('rotate',icon(Rotate3d)+'360°')+(isCar?button('inside',icon(Car)+t('المقصورة','Cabin')):'')+
       (key==='bicycle'?'':button('listen',icon(Volume2)+t('الصوت','Sound')))+
       button('compare',icon(ArrowLeftRight)+t('قارن','Compare'))+'</div>'
   }else tools.innerHTML='<p>'+t('للمقارنة فقط','Reference only')+'</p>'+button('compare',icon(ArrowLeftRight)+t('قارن','Compare'))
   const showPrice=tab==='garage'?t('قيمة البيع','Resale value'):hint
   const preview='<small>'+e(showPrice)+'</small><strong class="mk-price">'+money(r)+'</strong>'+
     (!drive?'<small>'+t('للمقارنة فقط','Reference only')+'</small>':'')+
     '<p>'+tag([lot?.year||own?.year||r.year,r.trim].filter(Boolean).join(' · '))+'</p>'
   const credit=resale(save,garageKey(save))
   const missing=price(r)-save.cash
   const allowed=drive&&!bikes[key]?.unlock&&price(r)>0
   const trade=credit>0&&!own&&allowed
   const detailUnit=own&&tab!=='used'?own:lot
   let actions=''
   if(atDoor&&drive)actions+=button('test',t('جرّب 45 ثانية','Test for 45s'))
   if(!physical)actions+=go()
   else if(own){
     actions+=trigger('use',icon(KeyRound)+(active?t('استلم المركبة','Collect'):t('اختر المركبة','Select')))
     if(resale(save,key))actions+=button('sell',t('بيع','Sell')+' · '+tag(ils(resale(save,key))))
   }else if(atDoor&&allowed){
     actions+=button('buy',t('شراء','Buy')+' · '+money(r),'mint',missing>0)
     if(trade)actions+=button('trade',t('استبدال','Trade in')+' · '+tag(ils(credit)),'',missing>credit)
     if(missing>0)actions+='<small>'+t('ينقصك ','Short by ')+tag(ils(missing))+'</small>'
   }else if(!atDoor)actions+=go()
   if(atDoor&&drive)actions+=button('hall',icon(Motorbike)+t('تجوّل في الصالة','Walk the showroom'))
   const state=detailUnit?'<section class="mk-condition">'+
     (own?detail(t('المفتاح','Key'),own.reg):'')+detail(t('المسافة','Odometer'),Math.floor(detailUnit.km).toLocaleString('en-US')+' km')+
     detail(t('الملاك السابقون','Previous owners'),detailUnit.owners)+detail(t('الميكانيك','Mechanics'),detailUnit.condition+'%')+
     detail(t('الهيكل','Body'),detailUnit.body+'%')+detail(t('سجل الصيانة','Service book'),history[detailUnit.history])+
     detail(t('حادث سابق','Past crash'),detailUnit.crash?t('نعم','Yes'):t('لا','No'))+
     (key==='bicycle'?'':detail(electricVehicle(r)?t('الشحن','Charge'):t('الوقود','Fuel'),Math.floor(lot?.energy??save.energy[key]??100)+'%'))+
     (electricVehicle(r)?detail(t('صحة البطارية','Battery health'),detailUnit.battery+'%'):'')+
     (own&&!lot?detail(t('السعر المدفوع','Paid'),own.paid?ils(own.paid):'—')+detail(t('التأمين','Insurance'),own.insured?'✓':'—')+detail(t('الترخيص','Registration'),own.registered?'✓':'—'):'')+
     (lot?detail(t('قيمة تقديرية','Est. value'),ils(lot.value))+detail(t('إعادة البيع','Resale'),ils(lot.resale)):'')+'</section>':''
   const service=active&&physical?'<details><summary>'+t('الصيانة التقديرية','Simulated upkeep')+'</summary>'+
     (repairCost(save)?button('repair',t('إصلاح','Repair')+' · '+ils(repairCost(save)),'',save.cash<repairCost(save)):'')+
     maintenance(save).map(p=>button('part-'+p.id,parts[p.id]+' · '+ils(p.cost),'',save.cash<p.cost)).join('')+'</details>':''
   info.innerHTML=preview+'<div class="mk-actions">'+actions+'</div>'+state+service+
     '<details '+(!detailUnit?'open':'')+'><summary>'+t('المواصفات والمصدر','Specs & source')+'</summary>'+specs(r)+'</details>'+
     '<p>'+t('شيكل افتراضي فقط. الأشكال تقريبية وقد تشترك في الهيكل.','Virtual shekels only. Approximate shapes, some shared bodies.')+'</p>'
   info.scrollTop=0
 }
 function economy(){
   const events={buy:t('شراء','Buy'),trade:t('استبدال','Trade'),sell:t('بيع','Sell'),repair:t('إصلاح','Repair'),service:t('صيانة','Service')}
   find('.mk-life').innerHTML='<section><h3>'+t('إيقاع الحياة','Progression')+'</h3><p>'+t('تتغيّر الأجور فقط. تبقى أسعار المركبات ثابتة.','Only wages change. Vehicle prices stay the same.')+'</p>'+
     [['casual',t('مريح','Casual')],['balanced',t('متوازن','Balanced')],['realistic',t('واقعي','Realistic')]].map(([k,v])=>button('rate-'+k,v,m.difficulty===k?'mint':'')).join('')+
     '<h3>'+t('سرعة خدمة المحطة','Station speed')+'</h3>'+[1,2,4].map(n=>button('speed-'+n,'×'+n,m.speed===n?'mint':'')).join('')+
     '<p>'+t('نفّذ الطلبات دون اصطدام وتحت 50 كم/س للحفاظ على مكافأة السلامة.','Stay below 50 km/h and avoid collisions for the safety bonus.')+'</p></section>'+
     '<section><h3>'+t('مرآب وأعمال','Garage & business')+'</h3><p>'+t('حقوق افتراضية في مرآب صندلة للصيانة المخفّضة وعقود النقل بالسيارة.','Virtual title at Sandala Garage for discounted upkeep and car contracts.')+'</p>'+
     (m.property?detail(t('ملكية المرآب','Garage title'),'✓'):button('property',t('شراء حصة في المرآب','Buy garage share')+' · '+ils(35000),'',!physical||save.cash<35000))+
     (m.company?detail(t('عقود مكتملة','Contracts'),m.contracts):button('company',t('تأسيس شركة نقل','Start transport business')+' · '+ils(18000),'',!physical||!m.property||save.cash<18000))+
     (!physical?go():'')+'<div class="mk-approval"></div></section>'+
     '<section><h3>'+t('سجل الملكية','Ownership log')+'</h3>'+(m.history.map(v=>detail(events[v.event]+' · '+v.reg,ils(v.amount))).join('')||'<p>—</p>')+'</section>'
 }
 function invoice(op){
   confirm=op
   const credit=op==='trade'?resale(save,garageKey(save)):0
   const delta=op==='sell'?resale(save,key):credit-price(selected)
   info.innerHTML='<h3>'+title(selected)+'</h3><p>'+t('رصيد افتراضي داخل اللعبة','Virtual in-game balance')+'</p>'+
     detail(t('الرصيد','Funds'),ils(save.cash))+
     (credit?detail(t('استبدال','Trade')+' · '+currentVehicle(save).name,ils(credit)):'')+
     detail(op==='sell'?t('البيع','Sell'):t('الشراء','Purchase'),ils(credit-delta<0?delta:credit-delta))+
     detail(t('بعد العملية','After transaction'),ils(save.cash+delta))+
     '<div class="mk-actions">'+trigger('confirm',op==='sell'?t('تأكيد البيع','Confirm sale'):t('تأكيد الشراء','Confirm purchase'))+button('cancel',t('تراجع','Cancel'))+'</div>'
   info.scrollTop=0
 }
 function compare(){
   info.scrollTop=0
   if(!comparison||comparison===selected){
     comparison=selected
     info.innerHTML='<h3>'+title(selected)+'</h3><p>'+t('اختر طرازًا ثانيًا من القائمة للمقارنة.','Select a second model from the list.')+'</p>'+button('cancel',t('إلغاء','Cancel'))
     return
   }
   const rows=[comparison,selected]
   const line=(name,values)=>'<div class="mk-pair"><small>'+e(name)+'</small>'+values.map(tag).join('')+'</div>'
   info.innerHTML=button('cancel',t('إنهاء المقارنة','End comparison'))+line('',rows.map(r=>r.name+' '+(r.trim||'')))+
    line(t('السعر','Price'),rows.map(r=>price(r)?ils(price(r)):'—'))+
    [...new Set(rows.flatMap(r=>Object.keys(r.specs)))].filter(k=>rows.some(r=>r.specs[k]!=null)).map(k=>line((labels[k]||k)+' '+(fields[k]||''),rows.map(r=>r.specs[k]??'—'))).join('')
   info.scrollTop=0
 }
 function transact(op){
   if(!physical)return
   const sold=op==='sell'
   if(sold?!sell(save,key):!atDoor||!purchase(save,key,paint,tab==='used',op==='trade'))return
   confirm=''
   sync();funds()
   if(sold){switchTab('garage');return}
   remember({key,paint,tab:'garage'})
   sound.cue('purchase')
   info.scrollTop=0
   info.innerHTML='<div class="mk-key">'+icon(KeyRound)+'<strong>'+t('استلمت المفتاح','Key received')+'</strong>'+title(selected)+tag(m.units[key].reg)+trigger('take',t('اخرج بالمركبة','Drive away'))+'</div>'
 }
 function events(event){
   const id=event.target.closest('[data-m]')?.dataset.m
   if(!id)return
   const i=id.indexOf('-'),cmd=i<0?id:id.slice(0,i),arg=id.slice(i+1)
   sound.cue('focus')
   if(cmd==='tab')return switchTab(arg)
   if(cmd==='clear')return switchTab(tab)
   if(cmd==='preview'&&selected?.playable){
     filter.value=type.value=amount.value=''
     return switchTab(selected.classification==='retail'?'new':'archive',true)
   }
   if(cmd==='brand'){
     filter.value=type.value=amount.value=''
     make.value=arg===make.value?'':arg
     refresh();return
   }
   if(cmd==='go')return route()
   if(cmd==='hall')return showroom(selected,paint,price(selected))
   if(cmd==='pick'){
     confirm='';key=arg;paint=null;show()
     if(comparison&&comparison!==selected)compare()
     return
   }
   if(cmd==='rotate'){view.adjust('rotate',Math.PI/4);return}
   if(cmd==='inside'){view.adjust('interior',1);return}
   if(cmd==='listen'){stopSound?.();stopSound=sound.throttle(selected.sound,electricVehicle(selected));return}
   if(cmd==='compare')return compare()
   if(cmd==='cancel'){clearCompare();show();return}
   if(cmd==='star'){
     m.favorites=m.favorites.includes(key)?m.favorites.filter(k=>k!==key):[...m.favorites,key]
     sync();if(tab==='favorites')refresh();else show();return
   }
   if(cmd==='color'){paint=arg;show();return}
   if(cmd==='test'&&atDoor)return test(selected,paint)
   if(['buy','trade','sell'].includes(cmd))return invoice(cmd)
   if(cmd==='confirm'&&confirm)return transact(confirm)
   if(cmd==='take'&&physical)return take()
   if(cmd==='use'&&physical&&equip(save,key)){
     save.colors[key]=paint;sync();take();return
   }
   if(cmd==='part'||cmd==='repair'){
     if(!physical||currentVehicle(save)!==selected)return
     if(cmd==='part')maintenance(save,arg)
     else repairBike(save)
     sync();funds();show();return
   }
   if(cmd==='rate'||cmd==='speed'){
     if(cmd==='rate')m.difficulty=arg
     else m.speed=+arg
     sync();economy();return
   }
   if(cmd==='property'||cmd==='company'){
     find('.mk-approval').innerHTML=trigger('title-'+cmd,t('تأكيد الدفع','Confirm payment')+' · '+ils(cmd==='property'?35000:18000))
     return
   }
   if(cmd==='title'&&physical&&!m[arg]&&(arg==='property'||m.property&&arg==='company')){
     const price=arg==='property'?35000:18000
     if(save.cash<price)return
     m[arg]=true;transfer(save,-price,arg);sync();funds();economy();toast(t('تم تسجيل الملكية','Title recorded'))
   }
 }
 body.addEventListener('click',events,{signal})
 for(const input of [filter,make,amount,type])input.addEventListener('input',refresh,{signal})
 tools.addEventListener('change',ev=>{if(ev.target.matches('input')){paint=ev.target.value;show()}},{signal})
 switchTab(tab,true)
 return ()=>{stopSound?.();tabsResize.disconnect();controller.abort();view?.dispose()}
}
