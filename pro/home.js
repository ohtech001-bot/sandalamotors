import './home.css'
import {missions,people,portrait} from './story.js'
import {readProgress,request} from './progress.js'

// The menu already runs a live village camera and the shared ambience mixer.
// A single mission card sits between the location shortcut and the main list.
export function createHome(save){
 const home=document.querySelector('#home'),body=document.body,t=(ar,en)=>save.lang==='en'?en:ar
 const dash=document.createElement('section')
 dash.id='dash'
 dash.innerHTML='<button class="next" type="button"><span class="face"></span><span class="brief"><small></small><b></b></span><bdi></bdi></button><div class="stats"><span></span><span></span><span></span></div>'
 home.append(dash)
 const next=dash.querySelector('.next'),clock=dash.querySelector('bdi')
 const local=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Jerusalem'})
 let job
 function update(){
   if(document.hidden||body.matches('.riding,.crossing,.indoor'))return
   const store=readProgress(),done=missions.filter(m=>store.done[m.id])
   job=missions.find(m=>!store.done[m.id])||missions[new Date().getDate()%missions.length]
   const who=people[job.who],prefix=done.length===missions.length?t('مهمة اليوم','Today’s mission'):t('المهمة التالية','Next mission')
   dash.setAttribute('aria-label',t('تقدّمك في صندلة','Your progress in Sandala'))
   dash.querySelector('.face').innerHTML=portrait(who)
   dash.querySelector('small').textContent=prefix+' · '+t(who.ar,who.en)
   dash.querySelector('b').textContent=t(job.ar,job.en)
   next.title=t(...job.say)
   clock.textContent=local.format(Date.now())
   const gold=done.filter(m=>store.done[m.id].medal===2).length
   const stats=[[Math.round((store.share||0)*100)+'%',t('الشوارع','Streets')],[done.length+'/'+missions.length,t('المهام','Missions')],[gold,t('الذهبيات','Gold medals')]]
   dash.querySelectorAll('.stats span').forEach((cell,i)=>{
     const count=document.createElement('bdi')
     count.textContent=stats[i][0]
     cell.replaceChildren(count,stats[i][1])
   })
 }
 next.onclick=()=>{
   if(body.classList.contains('loading'))return
   request.id=job.id
   home.querySelector('[data-a=explore]').click()
 }
 new MutationObserver(update).observe(body,{attributeFilter:['class']})
 new MutationObserver(update).observe(document.documentElement,{attributeFilter:['lang']})
 document.addEventListener('visibilitychange',update)
 setInterval(()=>{if(!document.hidden&&!body.matches('.riding,.crossing,.indoor'))clock.textContent=local.format(Date.now())},30000)
 update()
}
