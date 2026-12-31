import {villageTime,VILLAGE_ZONE,prayerTimes} from './villageTime.js'
import {villageWeather} from './villageWeather.js'
import {createPrayerAudio} from './prayerAudio.js'

const civil=new Intl.DateTimeFormat('en-GB',{timeZone:VILLAGE_ZONE,hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
const labels={
 fajr:['الفجر','Fajr'],dhuhr:['الظهر','Dhuhr'],asr:['العصر','Asr'],maghrib:['المغرب','Maghrib'],isha:['العشاء','Isha'],
 sunrise:['الشروق','Sunrise'],sunset:['الغروب','Sunset'],
 clear:['صحو','Clear'],cloudy:['غائم','Cloudy'],rain:['مطر','Rain'],fog:['ضباب','Fog'],storm:['عواصف','Storm'],snow:['ثلوج','Snow']
}
function presetHour(clock,season){
 const shift=({spring:.34,summer:.94,autumn:-.34,winter:-.94})[season]||0
 return clock==='17.7'?17.6+shift:clock==='6'?6.28-shift:+clock
}

export function villageLife({save,sound,toast,sync,t}){
 const profile=save.district??={liveSettings:true,season:'now',weather:'now',clock:'now',adhan:true,visits:[],completed:false}
 const options={...profile,graphics:save.graphics,hour:8,reduceMotion:save.reduceMotion,sun:null,conditions:null}
 const label=id=>t(...labels[id])
 let local,reading,status,listener,attempted='',announced=0,prayerName='',paused=false,muted=false,scene=null
 const weather=villageWeather(tick)
 const audio=createPrayerAudio((playing,reason)=>{
   window.dispatchEvent(new CustomEvent('sandala-adhan',{detail:playing}))
   if(reason==='error'||reason==='blocked')toast(t('تعذّر تشغيل صوت الأذان','Adhan audio unavailable'))
   listener?.()
 },()=>sound.context)
 const detach=sound.observeVolume(level=>{
   paused=level.muted
   const volume=level.volume*(level.adhan??1)
   muted=!volume
   audio.update({volume,paused:paused||document.hidden})
 })
 function tick(){
   const now=Date.now()
   local=villageTime(now)
   options.season=profile.season==='now'?local.season:profile.season
   options.clock=profile.clock
   options.sun=profile.clock==='now'?local.sun:null
   if(options.sun)options.hour=local.engineHour
   else if(options.clock!=='live')options.hour=presetHour(options.clock,options.season)
   const sample=weather.sample(now,profile.weather==='now')
   reading=sample.reading
   status=sample.status
   options.conditions=reading
   options.weather=profile.weather==='now'?reading?.weather??'clear':profile.weather
   // A mission sets its own hour and weather without touching the profile.
   if(scene)Object.assign(options,scene,{clock:'scene',sun:null,conditions:null})

   // Only the current civil minute may start a call. No catch-up on resume,
   // no alarms from fast-forwarding or changing the scene time.
   const due=local.prayers.find(p=>now>=p.at&&now<p.at+60000)
   const enabled=profile.adhan&&!!options.sun
   audio.update({enabled,paused:paused||document.hidden})
   if(due&&announced!==due.at&&!document.hidden){
     announced=due.at
     prayerName=label(due.id)
     toast(t('الآن يحين موعد صلاة '+prayerName,'It is time for '+prayerName+' prayer')+' · '+due.time,{type:'prayer',silent:true})
   }
   if(enabled&&due&&sound.context?.state==='running'&&attempted!==due.at&&!paused&&!muted&&!document.hidden){
     attempted=due.at
     prayerName=label(due.id)
     void audio.play(local.date+':'+due.id)
   }
   listener?.()
 }

 // The Explore action already unlocked the shared context with a user gesture.
 audio.update({enabled:profile.adhan})
 audio.unlock()
 tick()
 const timer=setInterval(tick,1000)
 const events=new AbortController(),opts={signal:events.signal}
 window.addEventListener('online',weather.retry,opts)
 window.addEventListener('offline',tick,opts)
 document.addEventListener('visibilitychange',tick,opts)
 function change(key,value){
   profile[key]=value
   if(key==='adhan'&&value)audio.unlock()
   tick()
   sync()
 }
 function hud(){
   const hour=options.hour
   let time=options.sun?local.time:String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.floor(hour*60)%60).padStart(2,'0')
   if(reading&&!scene)time+='  '+(status==='saved'?'~':'')+Math.round(reading.temp)+'°'
   return time
 }

 function bind(root){
   const get=name=>root.querySelector('[data-local="'+name+'"]')
   const set=(name,text)=>{const node=get(name);if(node.textContent!==text)node.textContent=text}
   const checkbox=get('adhan')
   checkbox.onchange=()=>change('adhan',checkbox.checked)
   let stamp=''
   listener=()=>{
     const state=[local.date,local.time,reading?.at,status,profile.clock,profile.adhan,options.weather,audio.playing,muted].join('/')
     if(state===stamp)return
     stamp=state
     const next=local.prayers.find(p=>p.time>local.time)??prayerTimes(Date.now()+86400000)[0]
     set('time',local.time)
     set('next',audio.playing?t('أذان ','Adhan · ')+prayerName:label(next.id)+' '+next.time)
     set('weather',reading?label(reading.kind)+' '+Math.round(reading.temp)+'°':
       status==='loading'?t('تحديث…','Updating…'):status==='manual'?label(options.weather):t('دون اتصال','Offline'))
     set('date',local.date+'  ·  '+t('صندلة','Sandala'))
     set('sun',label('sunrise')+' '+civil.format(local.sunrise)+'   ·   '+label('sunset')+' '+civil.format(local.sunset))
     set('status',reading?(status==='saved'?t('قراءة محفوظة','Saved'):t('طقس صندلة','Local weather'))+
       ' '+civil.format(reading.at)+'  ·  '+t('رياح ','Wind ')+Math.round(reading.wind)+t(' كم/س',' km/h'):
       status==='loading'?t('جارٍ تحميل طقس صندلة','Getting the village weather'):
       status==='manual'?t('طقس يدوي','Manual weather'):t('الطقس غير متاح، نعرض جوًا صافيًا مؤقتًا','Weather unavailable. Using clear skies.'))
     const prayers=get('prayers')
     prayers.replaceChildren(...local.prayers.map(p=>{
       const col=document.createElement('span'),time=document.createElement('bdi')
       time.textContent=p.time
       if(next===p)col.className='upcoming'
       col.append(label(p.id),time)
       return col
     }))
     checkbox.checked=profile.adhan
     set('audio',!options.sun?t('يتطلب توقيت البلد','Requires local time'):muted?t('صوت اللعبة مكتوم','Game muted'):
       audio.playing?t('يُرفع الآن','Playing'):t('حسب توقيت صندلة','Village time'))
   }
   listener()
   return ()=>{listener=null}
 }

 return {profile,options,change,hud,bind,
   hold(next){scene=next;tick()},
   dispose(){
     clearInterval(timer);events.abort();detach();listener=null
     weather.dispose();audio.dispose()
   }}
}
