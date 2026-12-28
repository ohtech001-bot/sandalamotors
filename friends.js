import {bikes} from './data.js'
import {circuits,circuit} from './circuits.js'
import {startFriends,lapTime,tween} from './competition.js'

// Deliberately same origin. Room credentials are transient, and only the
// server advances the clock, moves the riders and decides the standings.
async function send(body){
 const abort=new AbortController()
 const timer=setTimeout(()=>abort.abort(),4200)
 try{
   const res=await fetch('/api/rooms',{method:'POST',cache:'no-store',credentials:'omit',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:abort.signal,redirect:'error',keepalive:body.op==='leave'})
   const data=await res.json()
   if(!res.ok)throw new Error(data.error)
   return data
 }finally{clearTimeout(timer)}
}
const neutral=()=>({turn:0,gas:0,brake:0,boost:false,trick:false,drift:false,reset:false})
function order(racers){
 return racers.map((_,i)=>i).sort((a,b)=>{
   const p=racers[a],q=racers[b]
   if(p.finish!=null||q.finish!=null)return (p.finish??Infinity)-(q.finish??Infinity)
   return q.gates-p.gates||q.s-p.s
 })
}
function alias(m){return /^[A-Za-z]{1,15} [0-9]{2}$/.test(m.name)?m.name:'Rider'}
export function createRooms({t,root,page,button,options,save,name,enter,finished,toast}){
 let generation=0,timer,auth,serial,lastTick,model,lastAt,interval,roster,stamp,track,bike
 let active=false,launch=false,busy=false,input=neutral(),lastInput=0
 const $=s=>root.querySelector(s)
 const msg=text=>{
   const el=$('.network-msg')||$('[data-status]')
   if(el){el.hidden=!text;el.textContent=text}
 }
 const leaveRoom=session=>send({...session,op:'leave'}).catch(()=>{})
 function close(){
   clearTimeout(timer)
   generation++
   if(auth)leaveRoom(auth)
   auth=model=roster=null
   input=neutral()
   busy=active=launch=false
 }
 const reconnect=t=>t('انقطع الاتصال. نحاول العودة إلى الغرفة…','Connection lost. Rejoining…')
 const issue=code=>({
   invalid:t('أدخل رمزًا من ستة أرقام.','Enter a six-digit code.'),
   full:t('اكتمل عدد اللاعبين في الغرفة.','Room is full.'),
   busy:t('الغرفة غير متاحة الآن. جرّب غرفة أخرى.','Room unavailable. Try another one.'),
   missing:t('لم نجد الغرفة. تحقّق من الرمز.','Room not found. Check the code.'),
   few:t('نحتاج إلى لاعبين متصلين على الأقل.','At least two connected riders required.'),
   rate:t('انتظر قليلًا ثم أعد المحاولة.','Please wait before retrying.'),
   expired:t('انتهت صلاحية الغرفة.','Room expired.'),
   unauthorized:t('انتهت جلسة اللعب. انضم مجددًا.','Session ended. Join again.')
 }[code]||t('تعذّر الاتصال بخادم السباق.','Unable to reach the race server.'))
 function setup(){
   page('rooms',`<div class="grid-config">
    <small>${t('غرف خاصة · ٢ إلى ٨ لاعبين','Private rooms · 2–8 riders')}</small>
    <h2>${t('سباق الأصدقاء','Friends race')}</h2>
    <p>${t('اختر دراجتك قبل إنشاء غرفة أو الانضمام. سباق من لفة واحدة بالدراجات الأساسية دون ترقيات، مع مساعدة التوجيه للجميع.','Choose a bike before hosting or joining. One lap on stock bikes, with steering assist for all riders.')}</p>
    ${options('netbike',t('الدراجة','Bike'),save.owned.map(n=>[n,bikes[n].name]),bike)}
    ${options('nettrack',t('حلبة المضيف','Host track'),circuits.map((_,i)=>[i,name(i)]),track)}
    ${button('create',t('إنشاء غرفة','Create room'),'hot')}
    </div><div class="join-room"><h3>${t('لديك رمز؟','Got an invite?')}</h3>
     <p>${t('أدخل الرمز الذي أرسله المضيف.','Enter the code from your host.')}</p>
     <input id="room-code" dir="ltr" autocomplete="off" aria-label="${t('رمز الغرفة','Room code')}" placeholder="000000" inputmode="numeric" maxlength="6">
     ${button('join',t('انضمام','Join room'))}
     <p role="status" data-status hidden></p></div>`)
   $('#room-code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();command('join')}}
 }
 async function open(){
   close()
   active=true
   const ticket=generation
   track=0;bike=save.id;serial=0;lastTick=0;stamp=''
   page('rooms','<h3>'+t('نتحقّق من اتصال الغرف…','Connecting to rooms…')+'</h3>')
   const file=location.protocol==='file:'
   const info=file?null:await send({op:'info'}).catch(()=>null)
   if(ticket!==generation)return
   if(info?.version===1){setup();return}
   page('rooms',`<div class="grid-config"><h2>${t('سباق الأصدقاء','Friends race')}</h2>
    <p>${file?t('افتح رابط خادم اللعبة من المضيف للعب مع الأصدقاء. الملف المستقل مخصص للعب الفردي.','Open the host’s game address to race friends. This file supports solo play.'):t('خادم الغرف غير متاح على هذا العنوان. افتح رابط المضيف أو أعد المحاولة عند عودة الاتصال.','Room server unavailable here. Open the host’s address or retry when connected.')}</p>
    ${file?'':button('retryNet',t('إعادة المحاولة','Retry'))}
    ${button('menu',t('السباقات الفردية','Solo events'),'hot')}</div>`)
 }
 function lobby(data){
   const {members,me,host}=data
   const next=JSON.stringify([me,members])
   if(next===stamp)return
   stamp=next
   const ready=members.length>=2&&members.every(m=>m.online)
   page('lobby',`<div class="grid-config"><small>${name(data.track)}</small>
     <h2>${t('رمز الغرفة','Room code')}</h2>
     <output id="invite" dir="ltr">${auth.code}</output>
     <p>${t('شارك الرمز مع أصدقائك فقط. عند الانطلاق لا يمكن إضافة لاعبين.','Share only with friends. The grid locks at the start.')}</p>
     ${navigator.clipboard?button('copy',t('نسخ الرمز','Copy code')):''}
     ${me===host?'<button data-e="launch" class="hot" '+(ready?'':'disabled')+'>'+t('بدء السباق','Start race')+'</button>':''}
     <p>${me!==host?t('بانتظار إشارة المضيف','Waiting for the host'):ready?'':t('بانتظار اتصال الأصدقاء','Waiting for friends')}</p>
     <p role="status" data-status hidden></p></div>
     <div class="lineup"><h3>${t('المتسابقون','Riders')} · ${members.length}/8</h3>
     ${members.map((m,i)=>'<div class="'+(i===me?'mine':'')+'"><strong dir="ltr">'+alias(m)+'</strong><small>'+(i===me?t('أنت','You')+' ':'')+(i===host?'★ ':'')+(m.online?'●':'○')+'</small><bdi>'+bikes[m.bike].name+'</bdi></div>').join('')}</div>`)
 }
 function results(data){
   const list=order(data.racers),place=list.indexOf(data.me)+1
   const mine=data.racers[data.me]
   const heading=mine.finish==null?t('انتهى الوقت','Time up'):t('ترتيبك ','Position ')+'<bdi dir="ltr">'+place+' / '+list.length+'</bdi>'
   finished(`<small>${name(data.track)} · ${t('سباق الأصدقاء','Friends race')}</small><h2>${heading}</h2>
    <div class="lineup">${list.map((idx,i)=>'<div class="'+(idx===data.me?'mine':'')+'"><strong dir="ltr">'+(i+1)+' · '+alias(data.members[idx])+'</strong><bdi>'+lapTime(data.racers[idx].finish??Infinity)+'</bdi></div>').join('')}</div>
    ${button('retryNet',t('غرفة جديدة','New room'),'hot')}${button('menu',t('السباقات','Events'))}`)
 }
 const alpha=()=>Math.min(1,(performance.now()-lastAt)/interval)
 function accept(data){
   if(data.tick<=lastTick)return
   lastTick=data.tick
   roster=data
   if(data.phase==='lobby'){lobby(data);return}
   const first=!model,now=performance.now()
   const slots=[data.me,...data.racers.map((_,i)=>i).filter(i=>i!==data.me)]
   if(first){
     model=startFriends(circuit(data.track),slots.map(i=>data.members[i].bike))
     model.alias=alias(data.members[data.me])
     model.config.id=data.members[data.me].bike
   }
   const f=first?1:alpha()
   const prevWait=model.wait
   model.wait=data.wait;model.time=data.time;model.deadline=data.time+data.remaining
   model.position=order(data.racers).indexOf(data.me)+1
   for(let i=0;i<slots.length;i++){
     const p=model.racers[i],q=data.racers[slots[i]]
     const snap=first||now-lastAt>350||Math.abs(q.s-p.s)>18
     if(!first&&!i){
       if(p.faults<q.faults)model.events.push('hit')
       if(p.airborne&&!q.airborne&&q.landingSpeed>1)model.events.push('land')
       if(p.gates<q.gates)model.events.push('gate')
     }
     if(!snap){
       const state=tween(p,f,{})
       for(const k in p.previous)p.previous[k]=state[k]
     }
     Object.assign(p,q)
     if(snap)for(const k in p.previous)p.previous[k]=p[k]
   }
   if(Math.ceil(data.wait)!==Math.ceil(prevWait))model.events.push(data.wait?'tick':'go')
   interval=first?50:Math.min(120,Math.max(33,interval*.6+(now-lastAt)*.4))
   lastAt=now
   if(first)enter(model)
   if(data.phase==='results'){model.done=true;results(data)}
 }
 function notice(){
   if(model?.player.finish!=null)msg(t('أنهيت اللفة. بانتظار البقية…','Finished. Waiting for other riders…'))
   else msg('')
 }
 async function sync(ticket){
   if(ticket!==generation||!auth)return
   const start=performance.now(),op=launch?'start':'sync'
   launch=false
   const payload={op,...auth}
   if(op==='sync'){
     payload.seq=++serial
     if(model){
       payload.input=document.hidden||start-lastInput>300?neutral():{...input}
       input.reset=false
     }
   }
   let data,retry=0
   try{data=await send(payload)}catch(e){
     if(ticket!==generation)return
     if(['unauthorized','missing','expired','origin','invalid'].includes(e.message)){
       close()
       finished('<h3>'+issue(e.message)+'</h3>'+button('menu',t('السباقات','Events'),'hot'))
       return
     }
     msg(e.message==='few'?issue('few'):reconnect(t))
     retry=650
   }
   if(ticket!==generation)return
   if(data){accept(data);notice()}
   if(data?.phase!=='results'&&ticket===generation){
     timer=setTimeout(()=>sync(ticket),retry||(launch?0:Math.max(1,(model?50:390)-(performance.now()-start))))
   }
 }
 async function connect(op){
   if(busy||auth)return
   const code=$('#room-code').value.trim().replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
   if(op==='join'&&!/^[0-9]{6}$/.test(code)){msg(issue('invalid'));return}
   const ticket=generation
   busy=true
   msg(t('جارٍ الاتصال…','Connecting…'))
   try{
     const data=await send(op==='join'?{op,bike,code}:{op,bike,track})
     const session={code:data.code,token:data.token}
     if(ticket!==generation){leaveRoom(session);return}
     auth=session;accept(data)
     timer=setTimeout(()=>sync(ticket),350)
   }catch(e){if(ticket===generation)msg(issue(e.message))}
   finally{if(ticket===generation)busy=false}
 }
 function command(key){
   if(key==='create'||key==='join'){connect(key);return true}
   if(key==='launch'){launch=true;return true}
   if(key==='copy'){
     navigator.clipboard.writeText(auth.code).then(()=>toast(t('نُسخ الرمز','Code copied')),()=>toast(auth.code))
     return true
   }
   return false
 }
 function refresh(){
   if(roster?.phase==='lobby'){stamp='';lobby(roster)}
   else if(!roster&&$('#room-code'))setup()
 }
 function change(k,v){if(k==='netbike')bike=+v;else if(k==='nettrack')track=+v}
 function frame({turn,gas,brake,boost,trick,drift}){
   Object.assign(input,{turn,gas,brake,boost,trick,drift})
   lastInput=performance.now()
   return alpha()
 }
 return {open,close,command,change,refresh,frame,stop(){input=neutral()},reset(){input.reset=true},get active(){return active}}
}
