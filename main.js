import './style.css'
import {createIcons,MapPin,Warehouse,ShoppingBag,Play,ChevronsLeft,Gamepad2,Maximize,Settings,Map,X,Zap} from 'lucide'
import {places,bikes,gear,trail} from './data'
import {createWorld,preview} from './world'
const $=s=>document.querySelector(s),dialog=$('dialog'),body=$('article'),icons={MapPin,Warehouse,ShoppingBag,Play,ChevronsLeft,Gamepad2,Maximize,Settings,Map,X,Zap}
createIcons({icons,nameAttr:'data-i'})
const save={cash:500,id:0,owned:[0],items:[0,4],helmet:0,suit:4,colors:{},levels:{},meters:0,quality:1,fov:63,best:0}
try{Object.assign(save,JSON.parse(localStorage.sandala||'{}'))}catch{}
let active=false,render,near,page='',timer,filter='Yamaha',category='',keys={},pending=0
const blocks=[],p={x:3,z:31,a:0,v:0,lean:0,tilt:0,boost:false,fuel:100,fall:0,distance:0,goal:null,race:null}
function sync(){
 $('#money').textContent=save.cash.toLocaleString('en-US')
 $('#level').textContent='المستوى '+(1+Math.floor(save.meters/2000))
 try{localStorage.sandala=JSON.stringify(save)}catch{}
}
sync()
function toast(msg){
 const o=$('output');(dialog.open?dialog:document.body).append(o);o.hidden=false;o.textContent=msg
 clearTimeout(timer);timer=setTimeout(()=>o.hidden=true,2600)
}
let dispose
function showBike(){
 dispose?.()
 dispose=preview($('.studio'),save)
}
function panel(id,title,html){
 dispose?.();dispose=null
 if(id==='garage'||id==='shop')html='<canvas class="studio" width="900" height="360" title="اسحب لتدوير الدراجة"></canvas>'+html
 page=id;keys={};$('h2').textContent=title;body.innerHTML=html
 if($('.studio'))showBike()
 if(!dialog.open){dialog.showModal();dialog.scrollTop=0}
}
function close(){dispose?.();dispose=null;dialog.close();page='';$('output').hidden=true}
dialog.oncancel=e=>{e.preventDefault();close()}
function btn(action,title,style=''){return `<button class="${style}" data-a="${action}">${title}</button>`}
function row(label,action,title){return '<div class="row"><span>'+label+'</span>'+btn(action,title)+'</div>'}
const balance=()=>'<div>الرصيد • '+save.cash+' عملة</div>'
const options=(list,value)=>list.map(t=>`<option ${t===value?'selected':''}>${t}</option>`).join('')
function dealer(){
 panel('dealer','صالة الدراجات',balance()+`<select aria-label="الشركة" id="brand">${options([...new Set(bikes.map(b=>b.brand))],filter)}</select>
 <select aria-label="الفئة" id="category">${options(['جميع الفئات',...new Set(bikes.filter(b=>b.brand===filter).map(b=>b.type))],category)}</select>`+
 bikes.map((b,i)=>b.brand===filter&&(!category||category===b.type)?row('<bdi>'+b.name+'</bdi><br><small>'+b.type+' • قوة '+b.power+'/10</small>','bike-'+i,save.id===i?'مستخدمة':save.owned.includes(i)?'قيادة':'شراء '+b.price):'').join(''))
 $('#brand').onchange=e=>{filter=e.target.value;category='';dealer()}
 $('#category').onchange=e=>{category=e.target.selectedIndex?e.target.value:'';dealer()}
}
function garage(){
 const id=save.id,l=save.levels[id]||0
 panel('garage','الكراج',balance()+'<div class="row"><bdi>'+bikes[id].name+'</bdi><label> اللون <input type="color" value="'+(save.colors[id]||bikes[id].color)+'"></label></div>'+row('قوة المحرك • '+l+'/5','upgrade',l===5?'الحد الأقصى':'ترقية '+(l+1)*100)+btn('dealer','صالة الدراجات','primary')+'دراجاتي'+save.owned.map(i=>row('<bdi>'+bikes[i].name+'</bdi>','bike-'+i,id===i?'مستخدمة':'قيادة')).join(''))
 $('input').oninput=e=>{save.colors[id]=e.target.value;sync();showBike()}
}
function shop(){
 panel('shop','متجر المعدات',balance()+gear.map(([name,c,cost],i)=>row('<span style="color:'+c+';text-shadow:0 0 3px white">●</span> '+name,'gear-'+i,[save.helmet,save.suit].includes(i)?'مجهّز':save.items.includes(i)?'تجهيز':'شراء '+cost)).join(''))
}
function settings(){
 panel('settings','الإعدادات',`جودة العرض<select id="quality">${options(['اقتصادية','متوسطة','عالية'],['اقتصادية','متوسطة','عالية'][[.65,1,1.5].indexOf(save.quality)])}</select>
 زاوية الرؤية <input type="range" style="width:100%" min="50" max="85" value="${save.fov}">`+btn('help','طريقة اللعب')+(active?btn('map','خريطة العالم')+btn('home','القائمة الرئيسية'):'')+btn('close',active?'متابعة القيادة':'تم','primary'))
 $('#quality').onchange=e=>{save.quality=[.65,1,1.5][e.target.selectedIndex];sync()}
 $('input').oninput=e=>{save.fov=+e.target.value;sync()}
}
function map(){
 panel('map','خريطة صندلة','<canvas width="650" height="510"></canvas>'+(p.goal?btn('cancel','إلغاء المهمة الحالية'):'انتقال سريع')+places.map(([name,x,z,key],i)=>row(name+' • '+Math.round(Math.hypot(x-p.x,z-p.z))+' م','go-'+i,p.goal?'إنهاء المهمة والانتقال':'انتقال')).join(''))
 draw($('article canvas'),true)
}
function spend(cost){
 if(save.cash<cost){toast('رصيدك غير كافٍ • جرّب التوصيل');return false}
 save.cash-=cost;return true
}
function jump(i){
 const [,x,z]=places[i]
 Object.assign(p,{x,z:z+4,v:0,a:i===7?Math.PI:0,fall:0,tilt:0,lean:0,goal:null,race:null})
 near=places[i]
}
function play(){
 if(!render){
 try{render=createWorld(blocks)}catch(e){console.error(e);toast('تعذّر تشغيل الرسوم الثلاثية. تحقق من دعم WebGL 2');return}
 }
 document.body.classList.add('riding');active=true;close()
 toast('اضغط M للخريطة أو استخدم زر الخريطة')
}
function action(value){
 const [act,n]=value.split('-'),i=Number(n)
 if(act==='full'){(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('ملء الشاشة غير متاح'));return}
 if(act==='play')play()
 if(act==='close')close()
 if(act==='home'){active=false;document.body.classList.remove('riding');close();sync()}
 if(act==='help')panel('help','طريقة اللعب',`<p>استخدم الأسهم أو WASD للقيادة والفرملة والرجوع. على الهاتف استخدم أزرار اللمس.</p>
 <p>ارفع العجلة بالمسافة بعد تجاوز 22 كم/س. اضغطها أثناء الفرملة لرفع العجلة الخلفية. أفلِتها قبل مرور 4 ثوانٍ لتجنب السقوط.</p>
 <p>كل 100 متر تكسب عملة، ويتضاعف الربح أثناء الحركات. اضغط Shift للنايتروس واتركه ليشحن.</p>
 <p>افتح الخريطة بـ M وانتقل إلى موقع، ثم اضغط E أو زر الموقع. اتبع النقطة الذهبية لإتمام التوصيل أو السباق. اضغط Esc للإيقاف.</p>`+btn('close','فهمت','primary'))
 if(act==='settings')settings()
 if(act==='map')map()
 if(act==='go'){jump(i);close()}
 if(act==='cancel'){p.goal=p.race=null;close()}
 if(act==='interact'&&near&&!p.fall)action(near[3])
 if(act==='garage')garage()
 if(act==='dealer')dealer()
 if(act==='shop')shop()
 if(act==='bike'){
 if(!save.owned.includes(i)){
 if(!spend(bikes[i].price))return
 save.owned.push(i)
 }
 save.id=i;sync();garage();dialog.scrollTop=0
 }
 if(act==='gear'){
 if(!save.items.includes(i)){
 if(!spend(gear[i][2]))return
 save.items.push(i)
 }
 save[i<4?'helmet':'suit']=i;sync();shop()
 }
 if(act==='upgrade'){
 const l=save.levels[save.id]||0
 if(l<5&&spend((l+1)*100)){save.levels[save.id]=l+1;sync();garage()}
 }
 if(act==='delivery'){
 if(p.goal)return toast('أكمل المهمة الحالية أو ألغها من الخريطة')
 const j=[1,2,4,5,6,7,9][Math.floor(Math.random()*7)], [name,x,z]=places[j]
 const reward=j===9?550:180
 panel('delivery','مكتب التوصيل','سلّم الطرد عند '+name+' مقابل '+reward+' عملة.'+btn('accept','استلام الطرد','primary'))
 pending={x,z,name,reward}
 }
 if(act==='accept'){p.goal=pending;close()}
 if(act==='race'){
 if(p.goal)return toast('لديك مهمة قيد التنفيذ')
 panel('race','حلبة صندلة','لفة واحدة عبر 16 بوابة. أكملها مقابل 150 عملة أو اسبق منافسك لتحصل على 400 عملة.'+(save.best?'<p>أفضل زمن لك '+save.best.toFixed(1)+' ث</p>':'')+btn('start','ابدأ السباق','primary'))
 }
 if(act==='start'){jump(7);p.z=0;p.race={time:0,index:1};gate();close()}
 if(act==='trail'||act==='peak'){
 if(p.goal)return toast('لديك مهمة قيد التنفيذ')
 const [name,x,z]=places[act==='trail'?9:8];p.goal={name,x,z,reward:220};toast('اتبع الطريق الترابي إلى '+name)
 }
 if(act==='hospital'){p.fuel=100;toast('أنت بخير • تمت تعبئة النايتروس')}
 if(act==='police')panel('police','مركز الشرطة','التزم بالمسار وتخفّف من السرعة عند الاقتراب من المشاة. الاصطدام بالمباني بسرعة عالية يؤدي إلى السقوط.'+btn('close','متابعة'))
 if(act==='mosque')panel('mosque','مسجد صندلة','استراحة في وسط المدينة'+btn('close','متابعة الرحلة'))
}
function gate(){
 const t=p.race.index*Math.PI/8
 p.goal={x:360-100*Math.cos(t),z:100*Math.sin(t)}
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(a)action(a.dataset.a)})
window.onkeydown=e=>{
 if(!active||dialog.open)return
 if(['Space','ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault()
 if(e.repeat)return
 keys[e.code]=true
 const act={KeyM:'map',KeyE:'interact',Escape:'settings'}[e.code]
 if(act){e.preventDefault();action(act)}
}
window.onkeyup=e=>keys[e.code]=false
window.onblur=()=>{keys={};if(active&&!dialog.open)settings()}
document.querySelectorAll('[data-k]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.k]=true;b.classList.add('on')}
 b.onlostpointercapture=()=>{keys[b.dataset.k]=false;b.classList.remove('on')}
 b.oncontextmenu=e=>e.preventDefault()
})
function draw(canvas,full=false){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,k=full?.49:.54
 c.fillStyle='#101d2c';c.fillRect(0,0,w,h)
 c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(full?-90:-p.x,full?255:-p.z)
 function line(points,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach(([x,z])=>c.lineTo(x,z));c.stroke()
 }
 for(let j=-200;j<=200;j+=100){line([[j,-200],[j,200]],'#586477',16);line([[-200,j],[j?200:260,j]],'#586477',16)}
 line(Array.from({length:111},(_,i)=>[trail(-200-5*i),-200-5*i]),'#b4815b',16)
 line(Array.from({length:81},(_,i)=>[360-100*Math.cos(i*Math.PI/40),100*Math.sin(i*Math.PI/40)]),'#8b94a6',19)
 for(const [name,x,z] of places){
 c.fillStyle='#ff832d';c.beginPath();c.arc(x,z,7,0,7);c.fill()
 if(full){c.font='bold 21px Cairo';c.textAlign='center';c.fillStyle='white';c.fillText(name,x,z-12,96)}
 }
 if(p.goal){
 const {x,z}=p.goal
 line([[p.x,p.z],[x,z]],'#ffca42',3)
 const s=full?1:Math.min(1,144/Math.hypot(x-p.x,z-p.z))
 c.fillStyle='#ffcf29';c.beginPath();c.arc(p.x+(x-p.x)*s,p.z+(z-p.z)*s,12,0,7);c.fill()
 }
 c.translate(p.x,p.z);c.rotate(-p.a);c.fillStyle='#42ecff';c.beginPath();c.moveTo(0,-18);c.lineTo(13,14);c.lineTo(0,8);c.lineTo(-13,14);c.fill();c.restore()
}
let stunt=0,credit=0
function crash(){
 p.fall=.01;p.v=0;p.tilt=0;p.boost=false;stunt=0;keys={};toast('سقطت! الإسعاف في الطريق')
}
function update(dt){
 if(p.fall){p.fall+=dt;if(p.fall>3){jump(4);p.fuel=100;toast('تم علاجك في المستشفى')}return}
 const {x,z,v,a}=p,speed=Math.abs(v),off=z<-207,rough=off&&Math.abs(x-trail(z))>11
 const gas=keys.KeyW||keys.ArrowUp,brake=keys.KeyS||keys.ArrowDown
 const level=save.levels[save.id]||0,b=bikes[save.id],dirt=['ترابية','مغامرات'].includes(b.type)
 p.boost=!!((keys.ShiftLeft||keys.ShiftRight)&&p.fuel>1&&v>1)
 p.fuel=Math.max(0,Math.min(100,p.fuel+dt*(p.boost?-26:8)))
 const max=(25+b.power*3+level*3+(p.boost?20:0))*(rough?.25:off&&!dirt?.65:1)
 p.v+=(brake?(v>0?-24:-6):gas||p.boost?10+b.power+level*1.4+(p.boost?20:0):-Math.sign(v)*Math.min(speed/dt,5))*dt
 p.v=Math.max(-7,Math.min(p.v,Math.max(max,v-25*dt)))
 const turn=Number(!!(keys.KeyA||keys.ArrowLeft))-Number(!!(keys.KeyD||keys.ArrowRight))
 p.a+=turn*dt*Math.min(1,speed/3)*Math.sign(v)*(2.15-speed*.019)*(p.tilt?.7:1)
 p.lean+=(turn*Math.min(speed/35,.55)-p.lean)*Math.min(1,dt*6)
 const trick=keys.Space&&v>6
 stunt=trick?stunt+dt:Math.max(0,stunt-dt*3)
 p.tilt+=((trick?(brake?-.39:.68+stunt*.1):0)-p.tilt)*Math.min(1,dt*7)
 if(stunt>=4)return crash()
 const nx=x-Math.sin(p.a)*p.v*dt,nz=z-Math.cos(p.a)*p.v*dt
 if(nx< -485||nx>560||nz< -795||nz>420||blocks.some(o=>Math.abs(nx-o.x)<o.w&&Math.abs(nz-o.z)<o.d)){
 if(speed>14)return crash()
 p.v=0
 }else{
 p.x=nx;p.z=nz
 const dist=Math.abs(p.v)*dt;p.distance+=dist;save.meters+=dist;credit+=dist*(trick?2:1)
 if(credit>=100){credit-=100;save.cash++;sync()}
 }
 if(p.goal){
 const {x,z,reward}=p.goal,d=Math.hypot(x-p.x,z-p.z)
 if(p.race)p.race.time+=dt
 if(d<(p.race?13:10)){
 if(p.race&&p.race.index<16){p.race.index++;gate()}
 else{
 const prize=p.race?(p.race.time<Math.PI*2/.251?400:150):reward
 if(p.race)save.best=Math.min(save.best||Infinity,p.race.time)
 toast((p.race?(prize===400?'المركز الأول':'المركز الثاني'):'اكتملت المهمة')+' • +'+prize+' عملة')
 save.cash+=prize;p.race=p.goal=null;sync()
 }
 }
 }
}
function hud(){
 $('#km').textContent=Math.round(Math.abs(p.v)*3.6);$('#fuel').value=p.fuel
 $('#model').textContent=bikes[save.id].name
 near=places.find(([,x,z])=>Math.hypot(x-p.x,z-p.z)<16)
 $('#action').textContent=near&&!p.race&&!p.fall?near[0]+'  E':''
 $('#task').textContent=p.fall?'جارٍ نقلك إلى المستشفى':stunt>0?'×2 • '+Math.max(0,4-stunt).toFixed(1)+' ث':p.race?'بوابة '+p.race.index+'/16 • '+p.race.time.toFixed(1)+' ث':p.goal?p.goal.name+' • '+Math.round(Math.hypot(p.goal.x-p.x,p.goal.z-p.z))+' م':''
 draw($('#radar'))
}
let last=performance.now()
function frame(t){
 let dt=Math.min(.12,(t-last)/1000);last=t
 if(active&&!dialog.open){
 while(dt>0){const step=Math.min(.016,dt);update(step);dt-=step}
 render(p,save,t/1000);hud()
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
window.addEventListener('pagehide',sync)
