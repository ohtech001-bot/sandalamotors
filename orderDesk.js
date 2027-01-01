import {clockText,tipNow,handoffSpeed,handoffRadius,currentTrip,rating} from './dispatch.js'
import {traitName,traitAdvice} from './goods.js'
import './orderDesk.css'

const nameOf=(t,s)=>t(s.ar,s.en||s.ar)
const category=(t,offer)=>[t('محلي','Local'),t('مستعجل','Express'),t('تسليمان','Two drops')][offer.tier]
const distance=(m,t)=>m<1000?Math.round(m)+t('\u00a0م','\u00a0m'):(m/1000).toFixed(1)+t('\u00a0كم','\u00a0km')
const arrow='<svg class="order-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 8h13M8 2l6 6-6 6"/></svg>'
const fmt=n=>n.toLocaleString('en-US')
const payout=n=>'<bdi class="order-pay" dir="ltr">'+fmt(n)+' ₪</bdi>'

function drawRoute(canvas,roads,legs){
 if(!canvas.clientWidth||!canvas.clientHeight)return
 canvas.width=canvas.clientWidth*2
 canvas.height=canvas.clientHeight*2
 const ctx=canvas.getContext('2d')
 const points=legs.flatMap(l=>l.path.points)
 const xs=points.map(pt=>pt[0]),zs=points.map(pt=>pt[1])
 const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
 const W=canvas.width,H=canvas.height
 const k=Math.min((W-84)/Math.max(1,w),(H-58)/Math.max(1,h))
 const X=u=>W/2+(u-x-w/2)*k,Z=v=>H/2+(v-z-h/2)*k
 ctx.fillStyle='#0b1926';ctx.fillRect(0,0,W,H)
 ctx.lineJoin='round';ctx.lineCap='round'
 function trace(line){
   ctx.moveTo(X(line[0][0]),Z(line[0][1]))
   for(let i=1;i<line.length;i++)ctx.lineTo(X(line[i][0]),Z(line[i][1]))
 }
 ctx.beginPath()
 for(const road of roads)if(road.points.length>1)trace(road.points)
 ctx.lineWidth=5;ctx.strokeStyle='#253b4c';ctx.stroke()
 for(const {path,pickup} of legs){
   ctx.beginPath();trace(path.points);ctx.lineWidth=10;ctx.strokeStyle='#081119';ctx.stroke()
   ctx.strokeStyle=pickup?'#63e8dc':'#ffb054';ctx.lineWidth=6;ctx.stroke()
 }
 function pin([a,b],color,num){
   ctx.fillStyle=color
   ctx.beginPath();ctx.arc(X(a),Z(b),num?18:12,0,Math.PI*2)
   ctx.strokeStyle='#061728';ctx.lineWidth=6;ctx.stroke();ctx.fill()
   if(num){
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 24px Arial'
     ctx.fillStyle='#0a1521';ctx.fillText(num,X(a),Z(b)+1)
   }
 }
 pin(points[0],'#fff','')
 let n=0
 for(const leg of legs)pin(leg.path.points.at(-1),leg.pickup?'#63e8dc':'#ffb054',leg.pickup?'':String(++n))
}

// No global handlers. Replacing the panel releases the previous set of offers.
export function openOrders({menu,save,offers,roads,job,liveRoute,accept,cancel,sound}){
 const t=(ar,en)=>save.lang==='en'?en:ar
 const stats=save.courier
 const cards=job?[{...job.offer,...currentTrip(job,liveRoute)}]:offers
 const label=s=>nameOf(t,s)
 const roles={contract:t('عقد نقل','Contract'),farm:t('محاصيل','Produce'),freight:t('شحن','Freight'),car:t('سيارة','Car'),cycle:t('دراجة','Cycle'),scooter:t('سكوتر','Scooter'),moto:t('دراجة نارية','Motorbike'),walk:t('مشياً','On foot')}
 const offersHtml=cards.map((offer,i)=>{
   const destinations=offer.legs.filter(l=>!l.pickup).map(l=>label(l.site))
   return '<button type="button" data-offer="'+i+'" aria-pressed="'+(i===0)+'">'+
     '<span class="order-type type-'+offer.tier+'">'+[offer.best&&!job?'<mark>'+t('الأنسب لك','Best for you')+'</mark>':roles[offer.jobType],category(t,offer),offer.cargo&&offer.cargo.trait!=='dry'?traitName(offer.cargo.trait,t):''].filter(Boolean).join(' · ')+'</span>'+
     '<span class="order-range">'+distance(offer.meters,t)+' · <bdi dir="ltr">'+clockText(job?.remaining??offer.limit)+'</bdi></span>'+
     '<b>'+(offer.cargo?offer.cargo.icon+' ':'')+label(offer.shop)+'</b>'+payout(job?offer.base+tipNow(job):offer.base+offer.tip)+
     '<span class="order-to">'+arrow+destinations.join(' '+arrow+' ')+'</span></button>'
 }).join('')
 menu.panel('dispatch',job?t('الطلب الحالي','Current order'):t('طلبات التوصيل','Delivery orders'),
   '<div class="order-totals"><span>'+t('طلبات مكتملة','Delivered')+' <b>'+fmt(stats.count)+'</b></span><span>'+t('أرباح التوصيل','Courier earnings')+' '+payout(stats.coins)+'</span>'+(stats.rated?'<span>★ <b>'+rating(stats).toFixed(1)+'</b></span>':'')+'</div>'+
   '<div class="order-desk"><section class="order-list">'+offersHtml+
   (job?'<p class="order-next"></p><button type="button" data-abandon>'+t('إلغاء الطلب','Cancel order')+'</button>':'')+
   '</section><section class="order-detail"><canvas width="640" height="270" aria-label="'+t('مسار الطلب على الخريطة','Order route preview')+'"></canvas>'+
   '<div class="order-fare"></div><p></p><button type="button" class="primary" data-confirm></button></section></div>')
 const desk=document.querySelector('.order-desk')
 const buttons=desk.querySelectorAll('[data-offer]')
 const confirm=desk.querySelector('[data-confirm]')
 let current
 const canvas=desk.querySelector('canvas')
 const draw=()=>drawRoute(canvas,roads,current.legs)
 function select(index){
   current=cards[index]
   buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
   const legs=current.legs
   const pickup=legs[0].pickup
   const next=(pickup?t('استلم من ','Pick up at '):t('سلّم عند ','Deliver to '))+label(legs[0].site)
   if(job)desk.querySelector('.order-next').textContent=next
   desk.querySelector('.order-fare').innerHTML=current.tier===2?
       '<span>'+t('أجر ثابت للتسليمين معًا','Fixed total for both drops')+' '+payout(current.base)+'</span>':
       '<span>'+t('الأجر','Fare')+' '+payout(current.base)+'</span><span>'+
       t('إكرامية الزبون','Customer tip')+' '+payout(job?tipNow(job):current.tip)+'</span>'
   const cargo=current.cargo,bag=desk.querySelector('.order-detail p')
   const product=document.createElement('strong'),note=document.createElement('span')
   product.textContent=cargo?t(cargo.ar,cargo.en):t('طرد','Parcel')
   note.textContent=[cargo&&traitAdvice(cargo.trait,t),cargo&&'«'+t(cargo.note.ar,cargo.note.en)+'»'].filter(Boolean).join(' · ')||
     t('اقترب من الزبون وخفّف إلى 5 كم/س داخل العلامة.','Meet the customer at the marker and slow to 5 km/h.')
   bag.replaceChildren(product,note)
   confirm.textContent=job?t('تابع التوصيل','Resume delivery'):pickup?t('قبول الطلب','Accept order'):t('استلم وانطلق','Collect and ride')
   draw()
 }
 select(0)
 const observer=new ResizeObserver(draw)
 observer.observe(canvas)
 menu.dispose(()=>observer.disconnect())
 buttons.forEach((button,i)=>button.addEventListener('click',()=>{select(i);sound.cue('focus')}))
 confirm.addEventListener('click',()=>{
   sound.cue()
   menu.close()
   if(!job)accept(current)
 },{once:true})
 desk.querySelector('[data-abandon]')?.addEventListener('click',()=>{
   sound.cue();menu.close();cancel()
 },{once:true})
}

export function showOrder(task,job,p,meters,t){
 const leg=job.offer.legs[job.index],site=leg.site
 const near=Math.hypot(p.x-site.stop.x,p.z-site.stop.z)<handoffRadius+9
 const slow=near&&Math.abs(p.v)>handoffSpeed
 const lead=slow?t('خفّف السرعة','Slow down'):leg.pickup?t('استلام','Pickup'):t('تسليم','Drop-off')
 const ordinal=job.offer.tier===2&&!leg.pickup?' '+(job.index-job.offer.legs.length+3)+'/2':''
 if(!task.firstElementChild?.classList.contains('courier-run')){
   task.innerHTML='<div class="courier-run"><bdi dir="ltr"></bdi><span></span><bdi dir="ltr"></bdi><i></i></div>'
 }
 const panel=task.firstElementChild
 panel.classList.toggle('dropoff',!leg.pickup)
 panel.classList.toggle('urgent',job.remaining<=15||slow)
 const [timer,goal,fare,bar]=panel.children
 timer.textContent=clockText(job.remaining)
 goal.textContent=lead+ordinal+' · '+nameOf(t,site)+(meters==null?t(' · عُد للطريق',' · Rejoin road'):' · '+distance(meters,t))
 fare.textContent=fmt(job.offer.base+tipNow(job))+' ₪'
 bar.style.width=(100*job.remaining/job.offer.limit).toFixed(2)+'%'
}

export function deliveryMessage(result,t){
 if(result.type==='expired')return t('انتهى الوقت · لم يكتمل الطلب','Time out · order missed')
 if(result.type==='collected')return t('استلمت الطلب · اتبع المسار','Collected · follow the route')
 if(result.type==='next')return t('تم التسليم الأول · تابع إلى الوجهة الثانية','First drop complete · ride to the second')
 return t('تم التوصيل','Delivered')+(result.stars?' '+'★'.repeat(result.stars):'')+'  +'+fmt(result.paid)+' ₪'+(result.tip?t(' منها إكرامية ',' · Tip included ')+fmt(result.tip)+' ₪':'')
}
