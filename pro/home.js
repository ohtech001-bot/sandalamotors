import './home.css'
import {missions,people,portrait} from './story.js'
import {readProgress,writeProgress,request} from './progress.js'
import {createMusic} from './sound.js'
import {graphics} from '../graphics.js'
import {createPipeline} from './pipeline.js'
import {warmFinishes} from './materials.js'
import reelURL from '../assets/home/reel.webm?url'

// Everything on this layer sits beside the original menu. The key art stays in
// place underneath and remains the whole background where video is unwanted.
const shots=[
 [0,'وسط القرية عند الفجر','Village centre at dawn','06:33'],[4.6,'مسجد صندلة، ساعة الغروب','Sandala Mosque, golden hour','17:27'],
 [9.2,'مطر الليل في الحارة','Night rain in the lanes','20:54'],[13.8,'طريق مرج ابن عامر','Across the Jezreel Valley','16:42']]
const note='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'
export function createHome(save){
 const home=document.querySelector('#home'),body=document.body,t=(ar,en)=>save.lang==='en'?en:ar
 const still=matchMedia('(prefers-reduced-motion: reduce)'),music=createMusic(()=>save.volume??.6)
 let store=readProgress(),reel,job,shown=null,booted=false
 const dash=document.createElement('section');dash.id='dash'
 dash.innerHTML=`<div class="where"><span></span><bdi></bdi></div><button class="next" type="button"><span class="face"></span><div><small></small><b></b><p></p></div></button><div class="stats"><span><b></b><i></i></span><span><b></b><i></i></span><span><b></b><i></i></span><button class="tune" type="button">${note}</button></div>`
 home.append(dash)
 const arrive=document.createElement('div');arrive.id='arrive';arrive.setAttribute('aria-hidden','true');body.append(arrive)
 const $=s=>dash.querySelector(s),tune=$('.tune')
 function fill(){
   store=readProgress();dash.setAttribute('aria-label',t('تقدّمك في صندلة','Your progress in Sandala'))
   const done=Object.keys(store.done).length;job=missions.find(m=>!store.done[m.id])||missions[new Date().getDate()%missions.length]
   const who=people[job.who];$('.face').innerHTML=portrait(who)
   $('.next small').textContent=(done===missions.length?t('مهمة اليوم','Mission of the day'):done?t('مهمتك التالية','Your next mission'):t('أول مهمة لك','Your first mission'))+' · '+t(who.ar,who.en)
   $('.next b').textContent=t(job.ar,job.en);$('.next p').textContent=t(...job.say)
   const cells=[...dash.querySelectorAll('.stats span')],gold=Object.values(store.done).filter(d=>d.medal===2).length
   ;[[Math.round((store.share||0)*100)+'%',t('من الشوارع','of streets')],[done+'/'+missions.length,t('مهام منجزة','missions done')],[gold,t('ميداليات ذهبية','gold medals')]].forEach(([v,l],i)=>{cells[i].querySelector('b').textContent=v;cells[i].querySelector('i').textContent=l;cells[i].querySelector('i').style.fontStyle='normal'})
   tune.setAttribute('aria-pressed',String(store.music));tune.setAttribute('aria-label',t('موسيقى القائمة','Menu music'));tune.title=t('موسيقى القائمة','Menu music')
   arrive.innerHTML=`<h2>${t('نجهّز <em>صندلة</em>','Preparing <em>Sandala</em>')}</h2><div class="tips">${[
     ['الشوارع والبيوت مبنية من خرائط مفتوحة ومن تصوير حقيقي لشوارع القرية.','Streets and houses come from open maps and real footage of the village.'],
     ['اضغط J لفتح المهام. كل مهمة لها وقتها وطقسها وصاحبها.','Press J for missions. Each has its own time, weather and villager.'],
     ['المطر يترك بركًا على الأسفلت. خفّف قبل المنعطف.','Rain leaves puddles on the asphalt. Slow down before a bend.'],
     ['الحمولة الحسّاسة تتضرر من الفرملة القوية والمطبّات.','Fragile cargo is damaged by hard braking and bumps.']].map(p=>'<p>'+t(...p)+'</p>').join('')}</div><div class="bar"><i></i></div>`
   caption()
 }
 function caption(){
   const at=reel?.classList.contains('on')?reel.currentTime:-1,s=at<0?null:shots.findLast(s=>at>=s[0]-.05)||shots[0]
   $('.where span').textContent=s?t(s[1],s[2]):t('في صندلة الآن','Sandala local time')
   $('.where bdi').textContent=s?s[3]:new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jerusalem'})
 }
 // The village's own shaders are prepared while the menu is on screen. Equal
 // programs are shared by the renderer, so the ride finds them finished.
 const idle=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:1500}):setTimeout(f,300)
 function warmUp(){
   if(body.classList.contains('riding'))return
   try{const r=graphics();warmFinishes(r);if(save.graphics)createPipeline(r).prepare(save.graphics)}catch(e){console.warn(e)}
 }
 async function film(){
   if(reel||still.matches||save.reduceMotion||save.graphics===0||navigator.connection?.saveData)return
   reel=document.createElement('video');reel.id='reel';reel.muted=reel.loop=reel.playsInline=true;reel.setAttribute('aria-hidden','true');reel.tabIndex=-1;reel.disablePictureInPicture=true
   document.querySelector('#cover').after(reel)
   try{
     // A blob goes through the service worker, which skips range requests.
     reel.src=reelURL.startsWith('data:')?reelURL:URL.createObjectURL(await(await fetch(reelURL)).blob())
     await reel.play();if(!visible())reel.pause();reel.classList.add('on');caption()
   }catch{reel.remove();reel=null}
 }
 const series=document.querySelector('#series')
 const visible=()=>!document.hidden&&!body.matches('.riding,.crossing,.indoor')&&series.hidden&&home.checkVisibility()
 function sync(){
   const on=visible()
   if(on!==shown){shown=on;if(on)fill();if(reel?.src)on?reel.play().catch(()=>{}):reel.pause()}
   if(on)caption()
   const play=on&&booted&&store.music&&save.volume>0&&!body.classList.contains('loading')
   if(play!==music.playing)play?music.start():music.stop();else if(play)music.level()
 }
 $('.next').onclick=()=>{if(body.classList.contains('loading'))return;request.id=job.id;document.querySelector('#home .play').click()}
 tune.onclick=()=>{booted=true;store=readProgress();store.music=!store.music;writeProgress(store);tune.setAttribute('aria-pressed',String(store.music));sync()}
 for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>{booted=true},{once:true,capture:true})
 let ready=!body.classList.contains('loading')
 new MutationObserver(()=>{
   const loading=body.classList.contains('loading')
   if(!ready){if(!loading){ready=true;film();idle(warmUp)}return}
   arrive.classList.toggle('on',loading);sync()
 }).observe(body,{attributeFilter:['class']})
 new MutationObserver(fill).observe(document.documentElement,{attributeFilter:['lang']})
 document.addEventListener('visibilitychange',sync);setInterval(sync,400);if(ready){film();idle(warmUp)}fill()
}
