import './events.css'
import {createIcons,Camera,Pause,RotateCcw,Trophy,Timer,Infinity as Endless,Flag,Mountain,Route,Settings,ChevronLeft,ChartNoAxesColumn,Siren,Users,Ghost,CalendarDays} from 'lucide'
import {createRooms} from './friends.js'
import {circuits,circuit} from './circuits.js'
import {bikes} from './data.js'
import {bikeSpec} from './equipment.js'
import {cups,points,trialKey,badges,daily,settle,score,stages,stageOpen} from './career.js'
import {STEP,stepRun,startRun,lapTime,resetRider,surfaceFor} from './competition.js'
import {createRaceView} from './raceView.js'
import {courseMap,createHUD} from './raceHud.js'
import {bindPads} from './ridePads.js'
import {guardRideKey} from './controls.js'

const posters=import.meta.glob('./assets/venues/*.jpg',{eager:true,import:'default'})
const modes={
 quick:['سباق سريع','Quick race','Flag'],
 career:['البطولات','Championships','Trophy'],
 time:['ضدّ الساعة','Time trial','Timer'],
 stunt:['ساحة الحركات','Stunt arena','Mountain'],
 endless:['تحدّي المسافة','Endless ride','Endless'],
 ride:['قيادة حرّة','Free ride','Route'],
 chase:['مطاردة الشرطة','Police chase','Siren'],
 friends:['سباق الأصدقاء','Friends race','Users'],
 ghost:['سباق الشبح','Ghost race','Ghost'],
 daily:['تحدّي اليوم','Daily challenge','CalendarDays']
}
const icons={Camera,Pause,RotateCcw,Trophy,Timer,Endless,Flag,Mountain,Route,Settings,ChevronLeft,ChartNoAxesColumn,Siren,Users,Ghost,CalendarDays}
const symbol=id=>'<i data-sym="'+id+'"></i>'
const button=(id,title,cls='')=>`<button data-e="${id}" class="${cls}">${title}</button>`
const options=(id,title,list,value)=>`<label>${title}<select data-select="${id}">${list.map(([n,name])=>`<option value="${n}" ${value===n?'selected':''}>${name}</option>`).join('')}</select></label>`
const numberList=names=>names.map((name,i)=>[i,name])
const defaultWeather=id=>id===4?'rain':id===5?'snow':'clear'

export function createEvents({save,controls,sound,sync,toast,clearKeys,settings}){
 const root=document.querySelector('#series'),c=save.career
 const t=(ar,en)=>save.lang==='en'?en:ar
 let phase='',mode='quick',id=0,cup=0,difficulty=0,laps=1,weather='clear',bikeId=save.id
 let view,run,acc=0,pad=0,elapsed=0,hud,ghost,clock=0,edition=0
 let stage=0
 const selectedTrack=()=>circuit(id,mode==='endless'?edition:mode==='stage'?stages[stage].edition:0)
 let holds={},challenge='',ghostKey='',replayEnd=0
 const title=()=>mode==='stage'?t('جولة صندلة','Sandala tour'):t(...modes[challenge||mode])
 const name=i=>t(circuits[i].name,circuits[i].en)
 const config=()=>mode==='stage'?{id:bikeId,stage,mode:'quick',weather,assist:save.assist,simulation:save.simulation,
    laps:stages[stage].laps,difficulty:stages[stage].difficulty}:
   ({id:bikeId,mode,cup,weather,assist:ghostKey?ghostKey.endsWith('1'):save.assist,
   simulation:ghostKey?ghostKey.split('-')[2]==='1':save.simulation,
   laps:mode==='quick'?laps:1,difficulty:mode==='career'?cups[cup].difficulty:difficulty})
 const iconize=()=>createIcons({icons,nameAttr:'data-sym',root})
 const rooms=createRooms({t,root,page,button,options,save,name,toast,
   enter(model){
     run=model;id=run.track.id
     view=createRaceView(run,save,null)
     release();view.draw(1,0);hudScreen();sound.event('tick')
   },
   finished(html){
     if(run)modal('results',html)
     else page('rooms','<div class="grid-config">'+html+'</div>')
   }
 })
 let resetPads
 function release(){clearKeys();resetPads?.();holds={};acc=0}
 function unload(){
   rooms.close()
   view?.dispose();view=run=ghost=hud=null
   release()
 }
 function leave(){
   unload();phase='';root.hidden=true;root.replaceChildren()
   document.body.classList.remove('inseries')
   document.querySelector('[data-a=events]').focus({preventScroll:true})
   sync()
 }
 function poster(){
   const src=posters['./assets/venues/'+id+'.jpg']||document.querySelector('#cover').src
   root.style.setProperty('--course-bg','url("'+src+'")')
 }
 function page(next,html,back='menu'){
   phase=next;poster()
   root.className='series-page '+phase
   root.innerHTML=`<div class="race-bar">
     ${button(back,symbol('ChevronLeft')+t('رجوع','Back'))}
     <b dir="ltr">SANDALA <i>//</i> LIFE</b>
     <span dir="ltr">${c.xp} XP &nbsp; <i>₪ ${save.cash.toLocaleString('en-US')}</i></span>
     <button data-e="settings" aria-label="${t('الإعدادات','Settings')}">${symbol('Settings')}</button>
   </div><div class="race-pane">${html}</div>`
   root.scrollTop=0;iconize()
 }
 function menu(){
   unload()
   challenge=ghostKey=''
   const d=daily()
   page('menu',`<div class="mode-list"><h2>${t('اختر التحدّي','Choose your event')}</h2>
     ${Object.entries(modes).filter(([key])=>key!=='daily').map(([key,[ar,en,icon]])=>button('mode-'+key,symbol(icon)+t(ar,en)+symbol('ChevronLeft'),key==='quick'?'hot':'')).join('')}
     </div><div class="daily">
     ${button('mode-daily',symbol('CalendarDays')+'<span><small>'+t('تحدّي اليوم','Today’s challenge')+' &nbsp; · &nbsp; '+(c.day===d.date?'✓':'+100 ₪')+'</small><strong>'+t(d.ar,d.en)+'</strong></span>')}
     ${button('profile',symbol('ChartNoAxesColumn')+t('الإنجازات والأرقام','Rider records'))}</div>`,'home')
 }
 function profile(){
   page('profile',`<div class="profile-stats"><h2>${t('سجلّ المتسابق','Rider record')}</h2>
    <h3 dir="ltr">${(save.meters/1000).toFixed(1)} KM &nbsp; · &nbsp; ${c.xp} XP</h3>
    <p>${t('الانتصارات','Wins')} &nbsp; ${c.wins} / ${c.races} &nbsp; · &nbsp; ${t('الكؤوس','Trophies')} &nbsp; ${c.trophies.length}/4</p>
    <p>${t('أعلى نقاط الحركات','Stunt best')} &nbsp; ${c.stunt} &nbsp; · &nbsp; ${t('تحدّي المسافة','Endless best')} &nbsp; ${c.endless}</p>
    <p>${t('مطاردات ناجحة','Escapes')} &nbsp; ${c.escapes} &nbsp; · &nbsp; ${t('تحديات يومية','Daily goals')} &nbsp; ${c.days}</p>
    ${circuits.map((_,i)=>{
       const best=Math.min(...[...Object.entries(c.records),...Object.entries(c.fastest)].filter(([k])=>k.startsWith(i+'-')).map(([,v])=>v))
       return '<div>'+name(i)+'<bdi>'+lapTime(best)+'</bdi></div>'
     }).join('')}</div><div class="badge-list"><h3>${t('الإنجازات','Achievements')}</h3>
    ${badges.map(([ar,en,earned])=>'<div class="'+(earned(c)?'won':'')+'">'+symbol('Trophy')+t(ar,en)+'<span>'+(earned(c)?'✓':'+35 ₪')+'</span></div>').join('')}</div>`)
 }
 function championships(){
   mode='career'
   page('cups',`<div class="mode-list"><h2>${title()}</h2>
    ${cups.map((entry,i)=>`<button data-e="cup-${i}" ${i>c.trophies.length?'disabled':''} class="${cup===i?'hot':''}">
    ${symbol('Trophy')}${i+1} · ${entry[save.lang]} <span>${i<c.trophies.length?'✓':i>c.trophies.length?t('مغلق','Locked'):points(c,i)+' / '+entry.target}</span></button>`).join('')}
    <p>${t('أنهِ الجولتين واجمع النقاط المطلوبة. نحتسب أفضل مركز لكل جولة.','Complete both rounds. Your best place in each counts toward the cup.')}</p>
    <bdi>1 · 10 &nbsp; / &nbsp; 2 · 8 &nbsp; / &nbsp; 3 · 6 &nbsp; / &nbsp; 4 · 5</bdi>
    </div><div class="daily"><small>${t('جائزة البطولة','Cup reward')}</small>
    <h3 dir="ltr">${bikes.find(b=>b.unlock===cup+1).name}</h3>
    ${cups[cup].tracks.map((i,j)=>button('round-'+i,name(i)+' &nbsp; · &nbsp; '+c.rounds[cup*2+j]+' / 10')).join('')}
    ${button('stages',symbol('Route')+t('جولة صندلة · ٦ مراحل','Sandala tour · 6 stages'),'tour-link')}</div>`)
 }
 const stars=n=>'<span class="stage-stars" dir="ltr">'+'★'.repeat(n)+'<i>'+'★'.repeat(3-n)+'</i></span>'
 function tour(){
   mode='stage'
   const total=c.stars.reduce((a,b)=>a+b,0)
   const next=c.stars.indexOf(0)
   stage=next<0?stage:next
   id=stages[stage].track
   page('stages',`<div class="mode-list"><h2>${title()}</h2>
    ${stages.map((s,i)=>`<button data-e="stage-${i}" ${stageOpen(c,i)?'':'disabled'} class="${i===stage?'hot':''}"><bdi>0${i+1}</bdi> ${s[save.lang]} ${stageOpen(c,i)?stars(c.stars[i]):'<span>'+t('مغلق','Locked')+'</span>'}</button>`).join('')}
    </div><div class="daily stage-info"><h3 dir="ltr">★ ${total} / 18</h3>
    <p>${t('أنهِ المرحلة لفتح التالية. كل نجمة جديدة تمنحك ٦٠ ₪.','Finish a stage to unlock the next. Each new star earns 60 ₪.')}</p>
    <div>${stars(1)} ${t('أكمل السباق','Finish the race')}</div>
    <div>${stars(2)} ${t('حقّق أحد المركزين الأولين','Finish in the top two')}</div>
    <div>${stars(3)} ${t('فُز دون اصطدام أو استعادة','Win without a hit or reset')}</div>
    </div>`,'cups')
 }
 function savedGhost(index){return Object.keys(c.ghosts).find(k=>k.startsWith(index+'-'))||''}
 function pick(index){
   id=index
   ghostKey=challenge==='ghost'?savedGhost(id):''
   weather=ghostKey?ghostKey.split('-')[1]:defaultWeather(id)
   setup()
 }
 function setup(){
   const track=selectedTrack(),spec=bikeSpec(bikes[bikeId],bikeId,save)
   const d=daily()
   const headline=mode==='stage'?stages[stage][save.lang]+' · '+(stages[stage].laps===1?t('لفة واحدة','One lap'):t('لفتان','Two laps'))+' '+stars(c.stars[stage]):
    challenge==='daily'?t(d.ar,d.en)+(c.day===d.date?' ✓':' · +100 ₪'):
    challenge==='ghost'?(ghostKey?t('تسابق مع أفضل تسجيل لك بنفس الطقس وإعدادات القيادة.','Race your best recording in the same conditions.'):t('لا يوجد تسجيل هنا بعد. أكمل لفة في أقل من ٢٠٠ ثانية لصنع شبحك.','No recording yet. Finish a lap in under 200 seconds to create a ghost.')):''
   const info={quick:t('تسابق مع ثلاثة منافسين','Race three opponents'),career:cups[cup][save.lang],
     chase:t('مطاردة خيالية على حلبة مغلقة. أكمل لفة قبل امتلاء المؤشر. يزيد إذا اقتربت الدورية لمسافة ٧ أمتار. استخدم النايتروس للابتعاد.','Closed-course pursuit. Complete a lap before capture. The meter rises within 7 m of a patrol. Boost to pull away.'),
     stunt:t('اقفز من المنحدرات واهبط بتوازن لزيادة المضاعف خلال 75 ثانية.','75 seconds. Chain clean landings for multipliers.'),
     time:t('أكمل لفة. ستظهر دراجة شفافة لأفضل محاولة محفوظة بنفس الإعدادات.','One lap. Chase your saved ghost with matching settings.'),
     endless:t('اعبر البوابات قبل انتهاء الوقت. الحلقات الذهبية تزيد الوقت والنقاط.','Beat the clock. Gold rings add time and points.'),
     ride:t('تدرّب بلا مؤقّت. أنهِ جولتك من قائمة الإيقاف.','Explore at your pace. Finish in the pause menu.')}[mode]
   const weatherList=id===4?['rain','night']:id===5?['snow','clear','night']:['clear','rain','night']
   if(id!==4)weatherList.push('cycle')
   const climate={clear:t('صحو','Clear'),rain:t('مطر','Rain'),night:t('ليل','Night'),snow:t('ثلج','Snow'),cycle:t('شروق وغروب','Sunrise & sunset')}
   const record=c.records[trialKey(track,config())]
   const surface=surfaceFor(track,weather)
   const condition=t({asphalt:'أسفلت',wet:'أسفلت مبلّل',sand:'رمل',dirt:'تراب',ice:'جليد'}[surface],surface.toUpperCase())
   page('setup',`<div class="grid-config"><small>${title()}</small><h2>${name(id)}</h2>
     <p>${headline||info}</p>
     ${options('bike',t('الدراجة','Bike'),(save.owned.length?save.owned:[0]).map(n=>[n,bikes[n].name+(save.owned.length?'':t(' · إعارة الحلبة',' · Course loaner'))]),bikeId)}
     ${['quick','chase'].includes(mode)?options('level',t('المستوى','Difficulty'),numberList(t(['مبتدئ','متوسط','محترف'],['Rookie','Sport','Pro'])),difficulty):''}
     ${mode==='quick'?options('laps',t('اللفات','Laps'),[[1,1],[2,2],[3,3]],laps):''}
     ${mode==='stage'?'<p>'+climate[weather]+' · '+t(['مبتدئ','متوسط','محترف'],['Rookie','Sport','Pro'])[config().difficulty]+'</p>':
      ghostKey?'':options('weather',t('الأجواء','Conditions'),weatherList.map(k=>[k,climate[k]]),weather)}
     ${ghostKey?'<p>'+climate[weather]+' · '+(config().assist?t('توجيه مساعد','Assisted'):t('توجيه يدوي','Manual steering'))+'</p>':
     options('assist',t('مساعدة التوجيه','Steering assist'),numberList(t(['متوقفة','مفعّلة'],['Off','On'])),+save.assist)}
     <small dir="ltr">${Math.round(spec.top*3.6)} KM/H &nbsp; · &nbsp; ${spec.mass} KG &nbsp; · &nbsp; ${config().simulation?'SIM':'ARCADE'}</small>
     ${mode==='ride'?button('village',t('استكشف صندلة بدراجتك الحالية','Explore Sandala on your current bike')+symbol('Route')):''}
     ${button('start',(challenge==='ghost'&&!ghostKey?t('تسجيل أول لفة','Record lap'):t('إلى خط الانطلاق','Start event'))+symbol('Flag'),'hot')}</div>
     <div class="map-panel">${courseMap(track).html}
     <div dir="ltr">0${id+1} &nbsp; // &nbsp; ${Math.round(track.length)} M &nbsp; · &nbsp; <bdi>${condition}</bdi> ${mode==='time'&&record?' · PB '+lapTime(record):''}</div>
     ${mode==='endless'?button('variation',t('تبديل تخطيط المسار','Change layout')+' · '+edition+'/6'):''}
     ${!['career','stage','stunt'].includes(mode)?'<div class="course-rail">'+circuits.map((_,i)=>button('track-'+i,name(i)+(challenge==='ghost'&&savedGhost(i)?' ◈':''),id===i?'chosen':'')).join('')+'</div>':''}
     </div>`,mode==='stage'?'stages':mode==='career'?'cups':'menu')
 }
 function refresh(){
   if(rooms.active){rooms.refresh();return}
   if(phase==='paused'){
     // Changes to handling apply from the next start. Preserve trial identity.
     pausePanel()
   }else ({setup,menu,cups:championships,stages:tour,profile})[phase]?.()
 }
 function hudScreen(){
   phase='racing';root.className='live'
   const records=mode==='time'?c.records:c.fastest
   hud=createHUD(root,run,t,mode==='stage'?null:records[trialKey(run.track,run.config)])
   iconize();hud(save)
   resetPads=bindPads(root,'[data-hold]',(code,on)=>{
     if(on)holds[code]=true
     else delete holds[code]
   })
 }
 function start(){
   unload()
   phase='loading';root.className='series-page loading-course'
   root.innerHTML=`<div><small>${title()}</small><h2>${name(id)}</h2>
    <div class="starting"></div><p>${t('جارٍ تجهيز المسار…','Preparing circuit…')}</p>
    <p dir="ltr">WASD &nbsp; · &nbsp; SHIFT / N₂O &nbsp; · &nbsp; SPACE ↗ &nbsp; · &nbsp; R ↻</p></div>`
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(phase!=='loading')return
     try{
       const track=selectedTrack()
       run=startRun(track,config(),save)
       ghost=mode==='time'?c.ghosts[trialKey(track,run.config)]:null
       view=createRaceView(run,save,ghost)
       view.draw(0,0)
       hudScreen();sound.event('tick')
     }catch(e){
       console.error(e);unload();setup()
       toast(t('تعذّر تجهيز الحلبة. تحقّق من دعم WebGL 2.','Circuit failed to load. Check WebGL 2 support.'))
     }
   }))
 }
 function modal(next,html){
   release();phase=next;root.className='race-overlay'
   root.innerHTML='<div class="race-sheet">'+html+'</div>';root.scrollTop=0;iconize()
   sound.update(run.player,'')
 }
 function pausePanel(){
   if(mode==='friends'){
     rooms.stop()
     modal('paused',`<h3>${title()}</h3><p>${t('السباق مستمر في الغرفة أثناء فتح هذه القائمة.','The live race continues while this menu is open.')}</p>
       ${button('resume',t('العودة للسباق','Return to race'),'hot')}${button('menu',t('مغادرة الغرفة','Leave room'))}`)
     return
   }
   modal('paused',`<small>${name(id)} &nbsp; / &nbsp; ${title()}</small>
   <h2>${t('إيقاف مؤقّت','Paused')}</h2>
   <p>${t('مساعدة المقود ونمط القيادة يتغيّران مع الانطلاقة التالية.','Handling changes apply on the next start.')}</p>
   <small>${t('الأسهم للقيادة، وShift للنايتروس، وSpace للانزلاق، وCtrl لرفع العجلة، وR للعودة إلى المسار.','Arrows to ride, Shift to boost, Space to drift, Ctrl for a wheelie, R to reset.')}</small>
   ${button('resume',t('متابعة','Resume'),'hot')}
   ${button('settings',symbol('Settings')+t('الإعدادات','Settings'))}
   ${button('start',t('إعادة المحاولة','Restart'))}
   ${mode==='ride'?button('finish',t('إنهاء التدريب','Finish practice')):''}
   ${button('menu',t('مغادرة التحدّي','Leave event'))}`)
 }
 function pause(){
   if(phase==='racing')pausePanel()
   else if(phase==='replay')results()
 }
 function results(){
   const prize=settle(run,save)
   sync()
   const chase=mode==='chase',race=!chase&&run.racers.length>1
   const escape=chase&&run.player.finish!=null
   const summary=chase?run.player.gates+' / 12 '+t('بوابات','gates'):race?t('المركز ','Position ')+'<bdi>'+run.position+' / 4</bdi>':mode==='time'?lapTime(run.bestLap):
    mode==='ride'?Math.floor(run.player.distance)+' m':score(run)+' '+t('نقطة','PTS')
   const chaseTitle=escape?t('نجحت في الإفلات','Escaped'):run.caught?t('لحقت بك الدورية','Caught'):t('انتهى الوقت','Time up')
   const clipName={jump:t('القفزة','Jump'),pass:t('التجاوز','Overtake'),close:t('المطاردة','Pursuit'),trick:t('الحركة','Trick'),bend:t('المنعطف','Corner')}
   if(challenge==='ghost')ghostKey=savedGhost(id)
   modal('results',`<small>${name(id)} &nbsp; // &nbsp; ${title()}</small>
    <h2>${chase?chaseTitle:prize.newRecord?t('رقم شخصي جديد','Personal best'):race&&run.position===1?t('فزت بالسباق','Victory'):t('النتيجة','Results')}</h2>
    <h3>${summary}</h3>
    <p dir="ltr">${lapTime(run.player.finish??run.time)} &nbsp; · &nbsp; <b>+ ${prize.coins} ₪</b> &nbsp; + ${prize.xp} XP</p>
    ${run.laps.length?'<small>'+t('أفضل لفة','Best lap')+' &nbsp; '+lapTime(run.bestLap)+'</small>':''}
    ${mode==='time'?'<p dir="ltr">'+run.sectors.map((s,i)=>'S'+(i+1)+' '+lapTime(s)).join(' · ')+'</p>':''}
    ${mode==='career'?'<p>'+t('نقاط الجولة','Round points')+' +'+prize.points+' &nbsp; · &nbsp; '+points(c,cup)+' / '+cups[cup].target+'</p>':''}
    ${prize.bike?'<b>🏆 '+bikes[prize.bike].name+(cup?'':t(' + بدلة الأبطال',' + Champions suit'))+'</b>':''}
    ${prize.daily?'<p>✓ '+t('تحدّي اليوم','Daily challenge')+'</p>':''}
    ${prize.stars?'<p class="stage-result">'+stars(prize.stars)+' · '+t('مكافأة النجوم ضمن المجموع','Star bonus included')+' <bdi>+'+prize.starCoins+' ₪</bdi></p>':''}
    ${prize.achieved.map(n=>'<small>★ '+t(...badges[n])+'</small>').join('')}
    ${button(mode==='stage'?'stages':mode==='career'?'cups':'setup',t('متابعة','Continue'),'hot')}
    ${run.moment?button('highlight',t('أبرز لحظة','Highlight')+' · '+clipName[run.moment.kind]):''}
    <div class="results-row">${button('start',t('محاولة أخرى','Retry'))}
    ${run.clipCount>25?button('replay',t('إعادة بطيئة','Slow replay')):''}
    ${button('menu',t('القائمة','Events'))}</div>`)
   if(escape||race&&run.position===1){
     root.classList.add('victory')
     if(!save.reduceMotion){
       for(let i=0;i<54;i++){
         const paper=document.createElement('i')
         paper.className='victory-paper'
         paper.style.cssText='left:'+Math.random()*100+'%;animation-delay:'+Math.random()*1.1+'s'
         root.append(paper)
       }
     }
   }
 }
 function command(action){
   sound.unlock();sound.cue()
   const [key,n]=action.split('-')
   if(rooms.active&&rooms.command(key))return
   if(key==='retryNet'){unload();rooms.open();return}
   if(key==='village'){leave();document.querySelector('[data-a=explore]').click();return}
   if(key==='home')leave()
   if(key==='menu')menu()
   if(key==='settings')settings()
   if(key==='profile')profile()
   if(key==='cups'){unload();championships()}
   if(key==='stages'){unload();tour()}
   if(key==='stage'&&stageOpen(c,+n)){
     stage=+n;mode='stage';id=stages[stage].track;weather=stages[stage].weather;setup()
   }
   if(key==='mode'){
     mode=n
     challenge=['ghost','daily'].includes(n)?n:''
     if(n==='friends'){rooms.open();return}
     if(n==='daily'){mode=daily().index===2?'stunt':'time'}
     if(n==='ghost'){
       mode='time'
       const ghostTrack=circuits.findIndex((_,i)=>!!savedGhost(i))
       pick(Math.max(0,ghostTrack))
       return
     }
     if(n==='endless')edition=1+Math.floor(Math.random()*6)
     if(n==='career'){cup=Math.min(3,c.trophies.length);championships();return}
     pick(mode==='stunt'?2:n==='chase'?4:0)
   }
   if(key==='cup'){cup=+n;championships()}
   if(key==='variation'){edition=edition%6+1;setup()}
   if(key==='track'||key==='round')pick(+n)
   if(key==='setup'){unload();setup()}
   if(key==='start')start()
   if(key==='pause')pause()
   if(key==='resume'){release();hudScreen()}
   if(key==='finish'&&mode==='ride'){run.done=true;results()}
   if(key==='camera'){save.camera=(save.camera+1)%4;sync();toast(t(['مطاردة','قريبة','بعيدة','خوذة'],['Chase','Close','Wide','Helmet'])[save.camera])}
   if(key==='reset'){if(mode==='friends')rooms.reset();else resetRider(run)}
   if(key==='replay'||key==='highlight'){
     run.watchMoment=key==='highlight'
     phase='replay';elapsed=run.watchMoment?run.moment.start:Math.max(0,run.time-8)
     replayEnd=run.watchMoment?run.moment.end:run.time
     view.reset();root.className='live'
     root.innerHTML='<div class="replay-bar">REPLAY &nbsp; ×0.5'+button('results',t('النتائج','Results'))+'</div>'
   }
   if(key==='results')results()
 }
 root.onclick=e=>{
   const el=e.target.closest('[data-e]')
   if(el&&!el.disabled)command(el.dataset.e)
 }
 root.onchange=e=>{
   const el=e.target,value=el.value,key=el.dataset.select
   if(rooms.active){rooms.change(key,value);return}
   if(key==='bike')bikeId=+value
   if(key==='level')difficulty=+value
   if(key==='weather')weather=value
   if(key==='laps')laps=+value
   if(key==='assist'){save.assist=!!+value;sync()}
   setup()
   root.querySelector('[data-select="'+key+'"]')?.focus({preventScroll:true})
 }
 function key(e,keys){
   if(phase==='loading')return
   if(e.code==='Escape'){
     e.preventDefault()
     if(e.repeat)return
     if(phase==='racing'||phase==='replay')pause()
     else if(phase==='paused')command('resume')
     else if(phase==='menu')leave()
     else menu()
     return
   }
   if(phase!=='racing')return
   guardRideKey(e)
   if(e.repeat)return
   keys[e.code]=true
   if(e.code==='KeyR')command('reset')
   if(e.code==='KeyC')command('camera')
 }
 function frame(dt,keys){
   if(phase==='replay'){
     elapsed+=dt*.5
     if(elapsed>=replayEnd){results();return}
     view.draw(0,dt,elapsed)
     return
   }
   if(phase!=='racing'){
     if(phase==='paused'){
       const pressed=controls.read().pause
       if(pressed&&!(pad&4))command('resume')
       pad=pressed?4:0
     }
     return
   }
   const input=controls.read({...keys,...holds})
   const buttons=(+input.camera)+2*(+input.reset)+4*(+input.pause),edge=buttons&~pad
   pad=buttons
   if(edge&1)command('camera')
   if(edge&2)command('reset')
   if(edge&4){pause();return}
   let alpha
   if(mode==='friends')alpha=rooms.frame(input)
   else{
     acc+=dt
     while(acc>=STEP&&!run.done){stepRun(run,input);acc-=STEP}
     alpha=Math.min(acc/STEP,1)
   }
   for(const name of run.events){
     sound.event(name)
     if(save.haptics&&(name==='hit'||name==='land'))navigator.vibrate?.(name==='hit'?52:24)
   }
   run.events.length=0
   view.draw(alpha,dt)
   clock+=dt
   if(clock>=.033){hud(save);clock=0}
   sound.update(run.player,'race')
   if(run.done)results()
 }
 function open(friends=false,training=false){
   document.body.classList.add('inseries')
   bikeId=save.id;root.hidden=false;id=0;menu()
   if(friends)command('mode-friends')
   else if(training)command('mode-ride')
 }
 return {open,refresh,frame,pause,key,releaseInput(){release();if(rooms.active)rooms.stop()},get active(){return !!phase}}
}
