import {marketIndex} from './catalog.js'
import {bikes,showroomPads} from './data'
import {frameName} from './superbike'
import {cashNotes, checkoutDuration} from './checkout'
import {bikeSpec,worksBrand,works} from './equipment.js'
import {sprintTime} from './roadTest.js'
const $=s=>document.querySelector(s),clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const featured='طرازات مفصّلة'
const matchingModels=new Set(['Yamaha YZF-R3','Yamaha YZF-R1M','Yamaha YZ450F'])
const finishes=[
 ['#185bff','أزرق السباق'],['#bb1026','أحمر ياقوتي'],['#ed6a14','برتقالي نحاسي'],
 ['#0c775f','أخضر زمردي'],['#e8e9ed','أبيض لؤلؤي'],['#767e8b','فضي تيتانيوم'],['#14171c','أسود فحمي']
]
const format=n=>n.toLocaleString('en-US')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function options(el,values,current){
 el.replaceChildren(...values.map(t=>new Option(t,t,false,t===current)))
}
export function setupVisits(save,sound,handlers){
 const overlay=$('#inside'),buy=$('[data-a="purchase"]'),exit=$('[data-a="leave"]')
 const state={id:0,elapsed:0,free:null,payment:null}
 const brand=$('#brand'),category=$('#category'),models=$('#models'),mix=$('#mix')
 const worksToggle=document.createElement('button')
 worksToggle.id='worksToggle'
 worksToggle.dir='ltr'
 worksToggle.innerHTML='Works <b>'+works.length+'</b>'
 const dyno=document.createElement('dl')
 dyno.id='dyno'
 $('#filters').append(worksToggle)
 $('#display').append(dyno)
 let previousBrand='Yamaha'
 function performancePanel(id){
   const b=bikes[id],spec=bikeSpec(b,id,save)
   const t=(ar,en)=>save.lang==='en'?en:ar
   const chosen=brand.value===worksBrand
   worksToggle.setAttribute('aria-pressed',String(chosen))
   worksToggle.title=(chosen?t('عودة إلى ','Back to ')+previousBrand:t('عرض مجموعة ','Show ')+worksBrand)
   worksToggle.setAttribute('aria-label',worksToggle.title)
   dyno.dir=save.lang==='en'?'ltr':'rtl'
   dyno.title=t('تسارع من الثبات على أسفلت جاف دون نايتروس','Standing start on dry asphalt without nitrous')
   const row=(label,value,unit='')=>'<div><dt>'+label+'</dt><dd dir="ltr">'+value+(unit?' <small>'+unit+'</small>':'')+'</dd></div>'
   dyno.innerHTML=row(t('السرعة القصوى','Top speed'), Math.round(spec.top*3.6), 'km/h')+
      row(t('التسارع','Sprint')+' <bdi dir="ltr">0–100</bdi>',sprintTime(spec,save.simulation)?.toFixed(2)??'—','s')+
      row(t('مؤشر التحكم','Handling index'),Math.round(spec.handling*100))
 }
 const pointers=new Map(),drafts=new Map(),spin=$('[data-a="spin"]')
 let list=[],mode='',stopRev,home=false,treated=false,confirming=false,turn=0
 const original=i=>save.colors[i]||bikes[i].color
 const cash=()=>$('#cash').textContent=format(save.cash)
 const chips=finishes.map(([color,name])=>{
   const chip=document.createElement('button')
   chip.style.setProperty('--paint',color)
   chip.title=name
   chip.setAttribute('aria-label',name)
   chip.onclick=()=>{sound.cue();preview(color)}
   $('#chips').append(chip)
   return chip
 })
 mix.oninput=()=>preview(mix.value)
 function preview(color){
   const {id}=state,b=bikes[id],owned=save.owned.includes(id)
   state.color=color;drafts.set(id,color)
   mix.value=color
   let name=color.toUpperCase()
   chips.forEach((el,k)=>{
     const selected=finishes[k][0]===color
     el.setAttribute('aria-pressed',String(selected))
     if(selected)name=finishes[k][1]
   })
   $('.mix').classList.toggle('custom',name.startsWith('#'))
   $('.mix').style.setProperty('--custom',color)
   $('#shade').textContent=name
   const changed=color!==original(id)
   $('#ownership').textContent=owned?(changed?'تعديل الطلاء مجانًا':'في كراجك'):((marketIndex.get(String(id))?.classification==='retail'?'السعر  ':'سعر محاكاة  ')+format(b.price)+' ₪')
   buy.textContent=owned?(changed?'احفظ اللون وانطلق':'انطلق بالدراجة'):'شراء نقدًا'
   buy.disabled=!!b.unlock&&!owned
   if(buy.disabled){
     $('#ownership').textContent=save.lang==='en'?'Championship prize':'جائزة بطولة'
     buy.textContent=(save.lang==='en'?'Win cup ':'اربح كأس البطولة ')+b.unlock
   }
 }
 function stopSpin(){
   turn=0;spin.setAttribute('aria-pressed','false')
 }
 function resetView(){
   stopSpin()
   Object.assign(state,{angle:0,zoom:1,elevation:.128})
 }
 function select(i){
   $('output').hidden=true
   state.id=i
   const j=list.indexOf(i),b=bikes[i],n=list.length
   models.value=String(i)
   state.neighbors=[list[(j+n-1)%n],list[(j+1)%n]]
   $('#bikeName').textContent=b.name
   $('#position').textContent=(j+1)+' / '+n
   const frame=frameName(i)
   const info=matchingModels.has(b.name)?'مجسّم خاص':frame?'هيكل '+frame:'هيكل فئة '+b.type
   $('#specs').textContent=info+'  ·  قوة '+b.power+'/10'
   performancePanel(i)
   preview(drafts.get(i)||original(i))
   cash()
   for(const k of ['previous','next'])$('[data-a="'+k+'"]').disabled=n<2
   stopRev?.();stopRev=null
 }
 function updateList(){
   list=bikes.flatMap((b,i)=>b.brand===brand.value&&(!category.selectedIndex||b.type===category.value||category.value===featured&&matchingModels.has(b.name))?[i]:[])
   models.replaceChildren(...list.map(i=>new Option(bikes[i].name,String(i))))
   select(list.includes(state.id)?state.id:list[0])
 }
 function updateTypes(){
   if(brand.value!==worksBrand)previousBrand=brand.value
   options(category,['جميع الفئات',...(brand.value==='Yamaha'?[featured]:[]),...new Set(bikes.filter(b=>b.brand===brand.value).map(b=>b.type))])
   updateList()
 }
 worksToggle.onclick=()=>{
   sound.cue()
   brand.value=brand.value===worksBrand?previousBrand:worksBrand
   updateTypes()
 }
 brand.onchange=updateTypes;category.onchange=updateList;models.onchange=()=>select(+models.value)
 function walk(active){
   stopSpin()
   state.free=active?{x:0,z:4,yaw:0,pitch:-.15}:null
   $('#walk').hidden=!active;$('#display').hidden=active
 }
 function byStand(){
   const f=state.free
   return state.floor?.r.shape&&f.x<-1.52&&f.z>-.68
 }
 function nearest(){
   const {x,z}=state.free
   return showroomPads.map(([X,Z],j)=>({d:Math.hypot(x-X,z-Z),i:j?state.neighbors[j-1]:state.id}))
     .sort((a,b)=>a.d-b.d)[0]
 }
 function enter(type,fromHome,injured=false,floor=null){
   home=fromHome;mode=type
   const show=mode==='showroom'
   resetView();drafts.clear()
   Object.assign(state,{elapsed:show&&reduced.matches?4:0,id:floor?.r.kind==='bike'?Number(floor.r.key):save.id,payment:null,floor})
   overlay.hidden=false;document.body.classList.add('indoor')
   overlay.classList.toggle('dealer',show)
   $('#place').textContent=show?'صالة الدراجات':'المستشفى · مرفق خيالي'
   $('#care').hidden=show
   exit.hidden=!show&&injured
   walk(false)
   $('#display').hidden=!show
   cash()
   if(show){
     options(brand,[...new Set(['Yamaha',worksBrand,...bikes.map(b=>b.brand)])],bikes[state.id].brand)
     updateTypes()
     if(floor){
       if(floor.r.kind==='bike')preview(floor.color)
       walk(true)
       if(floor.r.shape)Object.assign(state.free,{x:-1.73,z:5.79,yaw:.74,pitch:-.19})
     }
   }else{
     treated=false;$('#health').value=0
     $('#diagnosis').textContent=injured?'يُعالج الفريق الطبي إصاباتك':'يجري الفريق الطبي فحصًا للاطمئنان عليك'
     $('[data-a="discharge"]').disabled=true
   }
 }
 function leave(ride=false){
   if(!mode||mode==='hospital'&&!treated&&exit.hidden)return
   stopRev?.();stopRev=null;mode='';state.free=null;pointers.clear()
   overlay.hidden=true;document.body.classList.remove('indoor')
   handlers.leave(home,ride)
 }
 function invoice(open){
   confirming=open;$('#display').hidden=open;$('#invoice').hidden=!open
   if(!open){buy.focus();return}
   stopSpin();pointers.clear()
   const b=bikes[state.id]
   $('#samplePaint').style.backgroundColor=state.color
   $('#chosenBike').textContent=b.name
   $('#remaining').textContent='الرصيد بعد الشراء  '+format(save.cash-b.price)+' ₪'
   $('[data-a="pay"] span').textContent='ادفع '+format(b.price)+' ₪'
   $('[data-a="cancelpay"]').focus()
 }
 function pay(){
   const {id,color}=state,bike=bikes[id]
   // Commit one transaction before the skippable cutscene, including the paint.
   if(!handlers.purchase(id,color)){invoice(false);return}
   stopRev?.();stopRev=null
   confirming=false;$('#invoice').hidden=true;$('#checkout').hidden=false
   overlay.classList.add('paying')
   $('#receiptModel').textContent=bike.name
   $('#counting').textContent='عدّ النقود'
   state.payment={elapsed:0,price:bike.price,bike,color,notes:cashNotes(bike.price)}
   cash();$('[data-a="finishpay"]').focus()
 }
 function finishPay(){
   state.payment=null
   overlay.classList.remove('paying')
   $('#checkout').hidden=true;$('#display').hidden=false
   select(save.id);buy.focus()
   $('#ownership').textContent='استلمت المفتاح'
 }
 function paymentTick(dt){
   const p=state.payment,t=p.elapsed
   p.elapsed+=dt
   function cue(at,text,sfx){
     if(t<at&&p.elapsed>=at){
       if(text)$('#counting').textContent=text
       if(sfx)sound.counter(sfx)
     }
   }
   let total=0
   p.notes.forEach((n,k)=>{
     total+=n
     cue(.61+k*.64,'','paper')
     cue(.84+k*.64,format(total)+' من '+format(p.price)+' ₪')
   })
   cue(3.42,'تسليم المبلغ','tap')
   cue(3.53,'','slide')
   cue(4.9,'استلام المفتاح')
   cue(5.47,'','key')
   if(p.elapsed>=checkoutDuration)finishPay()
 }
 function command(act){
   if(state.payment){
     if(act==='finishpay'||act==='leave')finishPay()
     return
   }
   if(confirming){
     if(act==='pay')pay()
     if(act==='cancelpay'||act==='leave')invoice(false)
     return
   }
   if(act==='leave'||act==='discharge'){leave();return}
   if(mode!=='showroom')return
   const j=list.indexOf(state.id),n=list.length
   if(act==='previous'||act==='next')select(list[(j+n+(act==='next'?1:-1))%n])
   if(act==='walk')walk(true)
   if(act==='inspect'&&state.free){
     if(state.floor&&(byStand()||!state.floor.r.shape&&nearest().i===+state.floor.r.key)){
       leave();handlers.market();return
     }
     select(nearest().i);walk(false)
   }
   if(act==='rev'){
     const bike=bikes[state.id]
     stopRev?.();stopRev=sound.throttle(bike.pitch,bike.electric)
   }
   if(act==='resetview')resetView()
   if(act==='spin'){
     if(turn)stopSpin()
     else{turn=Math.PI*2;spin.setAttribute('aria-pressed','true')}
   }
   if(act==='nearer'||act==='farther')zoom(act==='nearer'?1.17:1/1.17)
   if(act==='purchase'){
     if(buy.disabled)return
     if(save.owned.includes(state.id)){
       save.id=state.id;save.colors[state.id]=state.color;leave(true)
     }else if(bikes[state.id].price>save.cash){
       handlers.toast('ينقصك '+format(bikes[state.id].price-save.cash)+' ₪ • جرّب التوصيل')
     }else invoice(true)
   }
 }
 function tick(dt,keys){
   state.elapsed+=dt
   if(state.payment){paymentTick(dt);return}
   if(turn){
     const step=Math.min(dt*1.18,turn)
     state.angle+=step;turn-=step
     if(!turn)stopSpin()
   }
   if(mode==='hospital'){
     $('#health').value=state.elapsed
     if(!treated&&state.elapsed>=4){
       treated=true
       $('#diagnosis').textContent='اكتمل العلاج • حالتك مستقرة'
       $('[data-a="discharge"]').disabled=false
       handlers.heal()
     }
   }
   const f=state.free
   if(f){
     const turn=+(!!(keys.KeyA||keys.ArrowLeft))-+(!!(keys.KeyD||keys.ArrowRight))
     const step=+(!!(keys.KeyW||keys.ArrowUp))-+(!!(keys.KeyS||keys.ArrowDown))
     f.yaw+=turn*dt*1.95
     const x=f.x,z=f.z
     f.x=clamp(x-Math.sin(f.yaw)*dt*step*3,-6.9,6.9)
     f.z=clamp(z-Math.cos(f.yaw)*dt*step*3,-6.9,6.9)
     const nearCar=state.floor?.r.shape&&Math.abs(f.x+4.46)<1.55&&Math.abs(f.z-2.14)<2.89
     if(nearest().d<1.7||nearCar||Math.abs(f.x)<1.79&&f.z< -4.82){f.x=x;f.z=z}
     $('[data-a="inspect"]').textContent=(save.lang==='en'?'Inspect  ':'فحص  ')+(byStand()?state.floor.r.name:bikes[nearest().i].name)
   }
 }
 const canDrag=()=>mode==='showroom'&&!state.payment&&!confirming
 const zoom=factor=>state.zoom=clamp(state.zoom*factor,.72,2.45)
 function distance(){
   const [a,b]=pointers.values()
   return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
 }
 overlay.onpointerdown=e=>{
   if(e.target.closest('button,select,input,label,#counter,#stageTools')||!canDrag()||pointers.size>=2)return
   stopSpin();overlay.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 overlay.onpointermove=e=>{
   const p=pointers.get(e.pointerId)
   if(!p||!canDrag())return
   const dx=e.clientX-p.x,dy=e.clientY-p.y
   const d=pointers.size===2?distance():0
   p.x=e.clientX;p.y=e.clientY
   if(d){if(!state.free)zoom(distance()/d);return}
   if(state.free){
     state.free.yaw+=dx*.008
     state.free.pitch=clamp(state.free.pitch+dy*.006,-.95,.65)
   }else{
     state.angle+=dx*.012
     state.elevation=clamp(state.elevation+dy*.005,-.09,1.34)
   }
 }
 overlay.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId))
 overlay.onwheel=e=>{
   if(canDrag()&&!state.free&&!e.target.closest('select,input')){
     e.preventDefault();zoom(Math.exp(-e.deltaY*.001))
   }
 }
 return {enter,command,tick,state,get mode(){return mode}}
}
