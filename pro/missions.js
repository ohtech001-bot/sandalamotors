import * as T from 'three'
import './missions.css'
import {gap} from '../wayfinding.js'
import {missions as jobs,people,portrait} from './story.js'
import {readProgress,writeProgress,packBits,unpackBits,request} from './progress.js'
import {villager} from './people.js'
import {onBump} from './wake.js'
import {sunVector} from '../earthSky.js'
import {message} from '../phoneData.js'
import {dayGoals,trackGoals} from './dayGoals.js'
import {handoffRadius,handoffSpeed} from '../dispatch.js'
import {courierTip,rideRates} from '../rideIncome.js'
import {standing} from './ranks.js'
import survey from '../assets/geodata/streetview.json' with {type:'json'}

const {max,min,abs,sin,cos,round,ceil,floor,hypot,PI,atan2}=Math
const clock=s=>{s=max(0,s);return floor(s/60)+':'+String(floor(s%60)).padStart(2,'0')}
const medals=['🥉','🥈','🥇']
const wait=.3
// Every customer order carries the courier's tip. An express order already
// has it in its price.
const fee=job=>job.pay+(job.drops&&!job.express?courierTip:0)

// A vertical shaft of light marks the next stop. It fades with height and
// softens where it meets the ground.
function beacon(scene){
 const group=new T.Group(),time={value:0}
 const shader=(body,side=T.DoubleSide)=>new T.ShaderMaterial({transparent:true,depthWrite:false,side,blending:T.AdditiveBlending,fog:false,uniforms:{time},
   vertexShader:'varying vec2 q;varying float rim,near_;void main(){q=uv;vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);rim=abs(dot(n,normalize(v.xyz)));near_=length(v.xyz);gl_Position=projectionMatrix*v;}',fragmentShader:'varying vec2 q;varying float rim,near_;uniform float time;void main(){'+body+'}'})
 const shaft=new T.Mesh(new T.CylinderGeometry(1.25,1.55,26,28,1,true),shader(`float h=q.y,a=pow(1.-h,2.4)*(.3+.1*sin(h*46.-time*3.2)*(1.-h))*pow(rim,1.7)*smoothstep(5.,17.,near_);gl_FragColor=vec4(vec3(1.,.55,.14)*a*1.35,a);`))
 const ring=new T.Mesh(new T.PlaneGeometry(7,7).rotateX(-PI/2),shader(`vec2 v=(q-.5)*2.;float r=length(v),w=fract(time*.55),a=smoothstep(.07,.0,abs(r-.52))+.75*smoothstep(.05,0.,abs(r-.52-w*.42))*(1.-w)+.05*step(r,.52);gl_FragColor=vec4(vec3(1.,.6,.18)*a,a);`))
 shaft.position.y=13;ring.position.y=.09;group.add(shaft,ring);group.visible=false;scene.add(group)
 return {group,time,dispose(){for(const o of [shaft,ring]){o.geometry.dispose();o.material.dispose()}group.removeFromParent()}}
}

export function createMissions(host){
 const {state,p,save,t,toast,reward,target,clear,jump,menu,route,geo,net,habitat,height,scene,renderer,getRider,sound,stage,bumps,ready,hold,held,options}=host
 const store=readProgress(),mark=beacon(scene),pick=o=>t(o.ar,o.en),pair=a=>t(a[0],a[1])
 const persist=()=>writeProgress(store)
 function notify(text,complete=false){
   toast(text,{type:complete?'achievement':'mission'})
   if(complete){
     message(save,'messages',t('إنجازات صندلة','Sandala achievements'),text,0)
     host.sync()
   }
 }
 function goals(stats){
   const earned=trackGoals(store,stats)
   persist()
   if(!earned.length)return
   const all=dayGoals(store).every(goal=>goal.count===goal.max)
   notify(all?t('أنجزت جميع أهداف اليوم','All daily goals complete'):earned.map(pick).join(' · '),true)
   stage.sting('spark')
 }
 const find=ref=>{
   if(ref.shop){const list=route.shops.filter(s=>s.trade===ref.shop),s=list[min(ref.n||0,list.length-1)];return s&&{...s.stop,site:s}}
   if(ref.stop){const s=route.stops.find(s=>s.id===ref.stop);return s&&{...s.stop,site:s}}
   const q=net.project(ref.at[0],ref.at[1],net.segments,net.largest);return q&&{...q,site:null}
 }
 // The filmed drive, split into four rides with a story in each.
 const filmed=survey.route.map(([x,z])=>net.project(x,z,net.segments,net.largest)).filter(Boolean)
 const tale=i=>{const n=filmed.length/4,part=filmed.slice(floor(i*n),floor((i+1)*n)),steps=[];let d=0
   for(let j=1;j<part.length;j++){d+=hypot(part[j].x-part[j-1].x,part[j].z-part[j-1].z);if(d>135&&route.safe(part[j].x,part[j].z)){steps.push(part[j]);d=0}}
   return {start:part[0],steps}}
 function plan(job){
   let start,steps
   if(job.tale!==undefined){const q=tale(job.tale);start=q.start;steps=q.steps.map((s,i)=>({...s,ar:'محطة '+(i+1),en:'Stop '+(i+1),x:s.x,z:s.z}))}
   else if(job.express)({start,steps}=job.express)
   else{start=find(job.start||{shop:job.id==='bread'?'bakery':'market'});steps=job.steps.map(([ref,ar,en,extra])=>({...find(ref),ar,en,...extra})).filter(s=>Number.isFinite(s.x))}
   // Delivery stories keep their route waypoints but end at actual doorsteps.
   const count=job.drops||0
   if(count){
     const available=host.addresses.slice()
     for(let i=steps.length-count;i<steps.length;i++){
       const origin=i?steps[i-1]:start
       const site=available.filter(h=>gap(origin,h.stop)>65).sort((a,b)=>gap(steps[i],a.stop)-gap(steps[i],b.stop))[0]
       if(!site)return {start,steps:[],meters:0,times:[0,0,0]}
       available.splice(available.indexOf(site),1)
       steps[i]={...site.stop,ar:site.ar,en:site.en,site}
     }
   }
   let meters=0,from=start
   for(const s of steps){meters+=net.route(from.x,from.z,s)?.meters??hypot(s.x-from.x,s.z-from.z)*1.3;from=s}
   const speed=save.market?.active==='ebike'?6.2:job.limit?8.6:11.2
   const par=(meters/speed+steps.length*(5+(job.hold||0))+count*7)*(job.tight||1)
   return {start,steps,meters,par,times:[par*1.75,par*1.32,par]}
 }
 const plans=new Map(),planned=job=>{if(!plans.has(job.id))plans.set(job.id,plan(job));return plans.get(job.id)}

 // Every asphalt street of the village, cut into short pieces.
 const streets=net.segments.filter(s=>s.a.island===net.largest&&s.road.surface==='asphalt'&&hypot((s.a.x+s.b.x)/2-60,(s.a.z+s.b.z)/2-10)<470),pieces=[]
 const slots=new Map()
 for(const s of streets){const n=max(1,round(s.length/14));slots.set(s,{first:pieces.length,n});for(let i=0;i<n;i++)pieces.push(s)}
 const ridden=unpackBits(store.streets,pieces.length);let covered=ridden.reduce((a,b)=>a+b,0),since=0
 const share=()=>covered/pieces.length

 const root=document.createElement('div');root.id='missions';root.className='game'
 root.innerHTML='<button id="jobs" type="button"></button><div id="objective" hidden><b></b><span></span><i></i></div><div id="talk" hidden aria-live="polite"></div>'
 document.querySelector('#hud').append(root)
 const button=root.querySelector('#jobs'),card=root.querySelector('#objective'),talk=root.querySelector('#talk'),abort=new AbortController()
 button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l1 2h3v15H5V6h3z"/><path d="m9 13 2 2 4-4"/></svg><span>'+t('المهام','Missions')+'</span><kbd>J</kbd>'
 button.setAttribute('aria-label',t('المهام','Missions'));button.onclick=()=>open()
 window.addEventListener('keydown',e=>{if(e.code==='KeyJ'&&!e.repeat&&!state.phoneOpen&&!state.trial&&!state.rescue.active&&document.body.matches('.exploring:not(.indoor,.inseries,.crossing,.loading)')&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('survey')&&!document.body.classList.contains('needs-landscape')){e.preventDefault();open()}},{signal:abort.signal})

 let run=null,intro=0,npc=null,talking=0,shutter=false,result=null,lastV=0,moment=0,tab='jobs'
 const camera=new T.PerspectiveCamera(40,1,.1,1500),look=new T.Vector3(),eye=new T.Vector3()
 function say(who,line,seconds=6){
   const c=people[who]
   talk.innerHTML='<div class="face">'+portrait(c)+'</div><p><b></b><span></span></p>';talk.querySelector('b').textContent=pick(c)+' · '+pair(c.job);talk.querySelector('span').textContent=pair(line)
   talk.hidden=false;talking=seconds
 }
 // People wait on the pavement, turned towards the rider.
 function meet(who,at){
   npc?.dispose();npc=null
   const e=net.project(at.x,at.z).edge,l=hypot(e.dx,e.dz)||1,nx=-e.dz/l,nz=e.dx/l
   const spots=[0,1.6,-1.6,3.2,-3.2,5].flatMap(d=>[1,-1].flatMap(s=>[1.8,1.25,.75].map(o=>[at.x+nx*s*(e.r+o)+e.dx/l*d,at.z+nz*s*(e.r+o)+e.dz/l*d])))
   for(const [x,z] of spots){if(habitat.blocked(x,z,.3)||state.obstacle(x,z))continue
     npc=villager(people[who]);npc.group.position.set(x,height(x,z)+.1,z);npc.x=x;npc.z=z;scene.add(npc.group);break}
 }
 // Mission hours are written for spring. In other seasons the clock moves
 // until the sun stands at a similar height, so dawn stays dawn in December.
 function lit(hour){
   const at=(h,season)=>sunVector(h,season,look).y,wanted=at(hour,'spring'),step=hour<12?.05:-.05
   if(wanted<=0)return hour
   let h=hour
   while(at(h,options.season)<min(wanted,.12)&&abs(h-12)>.1)h+=step
   if(wanted<.25)while(at(h,options.season)>wanted+.06&&h>1&&h<23)h-=step
   return h
 }
 function begin(job){
   const route_=planned(job);if(!route_.steps.length){toast(t('لا توجد وجهة توصيل متاحة','No delivery stop available'));return}
   menu.close();if(!ready())return
   clear();stop()
   if(job.hour)hold({hour:lit(job.hour),weather:job.weather})
   jump(route_.start)
   run={job,...route_,index:0,time:0,cargo:100,hold:0,falls:0,over:0,wheel:0}
   if(job.drops)state.missionJob={offer:{legs:run.steps.map(s=>({site:s.site,pickup:!s.site?.receiver}))},index:0}
   store.rides++;meet(job.who,route_.start);say(job.who,job.tale===undefined?job.say:[t('اركب معي في الذاكرة.','Ride with me through memory.'),'Ride with me through memory.'],7)
   intro=save.reduceMotion?0:4.2;stage.sting('start');getRider()?.wave();next()
 }
 function next(){
   const s=run.steps[run.index]
   if(state.missionJob)state.missionJob.index=run.index
   if(run.index)notify(t('أتممت المحطة ','Stop complete ')+run.index+'/'+run.steps.length+' · '+pick(s))
   run.near=false
   target(s,(run.job.icon||'')+' '+pick(s),s.site);state.goal.mission=true
   mark.group.position.set(s.x,height(s.x,s.z),s.z);mark.group.visible=true
 }
 function stop(){
   if(!run)return
   state.missionJob=null
   hold(null);run=null;intro=0;mark.group.visible=false;card.hidden=true;clear()
 }
 function finish(ok,why){
   const {job,time,times,cargo,falls,meters,over}=run
   let grade=-1
   if(ok){
     grade=job.free?(falls?1:2):time<=times[2]?2:time<=times[1]?1:0
     if(job.cargo&&cargo<55)grade=min(grade,0);else if(job.cargo&&cargo<82)grade=min(grade,1)
     if(job.limit&&over>3)grade=min(grade,over>9?0:1)
   }
   const pay=!ok?0:job.drops?fee(job):round(job.pay*[.6,.8,1][grade]*(store.done[job.id]?.medal>=grade?.35:1))
   if(ok){
     const old=store.done[job.id],before=standing(store).level
     if(job.express)store.express++
     else store.done[job.id]={medal:max(old?.medal??0,grade),time:min(old?.time??1e9,round(time*10)/10),count:(old?.count||0)+1}
     const delivery=!!job.drops
     goals({mission:1,orders:job.drops||0,safe:delivery&&!falls&&!run.unsafe?1:0})
     reward(pay,t('أُنجزت المهمة','Mission complete'),delivery)
     notify(t('أُنجزت المهمة · ','Mission complete · ')+pick(job),true)
     getRider()?.cheer();stage.sting('win')
     const now=standing(store)
     if(now.level>before)notify(now.rank.icon+' '+t('رتبة جديدة: ','New rank: ')+pick(now.rank),true)
     if(!delivery)say(job.who,[['تسلم إيدك! القرية كلها ستسمع عنك.','عمل نظيف. أحسنت!','وصلت، وهذا المهم. جرّب مرة ثانية أسرع.'][2-grade],['Bless your hands! The whole village will hear of this.','Clean work. Well done!','You made it, and that is what counts. Try for a faster run.'][2-grade]],5)
   }else{stage.sting('lose');toast(why)}
   const done={job,ok,grade,pay,time,cargo,falls,meters,why};stop();result=done;moment=job.drops&&ok?4:1.3
 }
 function showResult(){
   const r=result;result=null
   if(document.querySelector('dialog[open]'))return
   menu.panel('missions',r.ok?t('أُنجزت المهمة','Mission complete'):t('لم تكتمل المهمة','Mission failed'),`<div class="verdict ${r.ok?'':'lost'}"><div class="medal">${r.ok?medals[r.grade]:'↻'}</div><h3></h3><dl><div><dt>${t('الوقت','Time')}</dt><dd dir="ltr">${clock(r.time)}</dd></div><div><dt>${t('المسافة','Distance')}</dt><dd>${(r.meters/1000).toFixed(1)} ${t('كم','km')}</dd></div>${r.job.cargo?`<div><dt>${t('سلامة الحمولة','Cargo')}</dt><dd>${round(r.cargo)}%</dd></div>`:''}<div><dt>${t('المكافأة','Reward')}</dt><dd>${r.pay} ₪</dd></div></dl><div class="pair"><button data-m="again" class="primary">${r.ok?t('أعد المحاولة','Ride again'):t('حاول مجددًا','Try again')}</button><button data-m="list">${t('كل المهام','All missions')}</button><button data-m="close">${t('تابع القيادة','Keep riding')}</button></div></div>`)
   document.querySelector('.verdict h3').textContent=pick(r.job)
   wire(key=>{if(key==='again')begin(r.job);else if(key==='list')open();else menu.close()})
 }
 function wire(f){const box=document.querySelector('dialog article');box.onclick=e=>{const b=e.target.closest('[data-m]');if(b){sound.cue();f(b.dataset.m,b)}};menu.dispose(()=>{box.onclick=null})}
 function express(){
   const list=route.shops,seed=store.express*7+new Date().getDate(),a=list[seed%list.length]
   const nearby=host.addresses.filter(s=>gap(s.stop,a.stop)>120&&gap(s.stop,a.stop)<620)
   const others=nearby.length?nearby:host.addresses
   const b=others[(seed*5+3)%others.length]||a,c=others[(seed*11+1)%others.length]||b
   const steps=[b,...(store.express%3===2&&c!==b?[c]:[])].map(s=>({...s.stop,site:s,ar:s.ar,en:s.en})),job={id:'express',who:'samer',icon:'📦',ar:'طلب سريع من '+a.ar,en:'Express order from '+a.en,cargo:store.express%2===0,say:['طلب جديد جاهز. الزبون ينتظر!','A new order is ready. The customer is waiting!'],pay:0,express:{start:{...a.stop,site:a},steps}}
   job.drops=steps.length
   plans.delete('express');const q=planned(job);job.pay=(steps.length===2?90:min(50,30+floor(q.meters/45)))+courierTip;return job
 }
 function open(){
   const fast=express(),done=Object.keys(store.done).length
   const tile=(job,i)=>{const c=people[job.who],q=planned(job),d=store.done[job.id];return `<button class="job" data-m="job" data-n="${i}"><span class="face">${portrait(c)}</span><span class="body"><b></b><small></small><span class="tags"><i>${(q.meters/1000).toFixed(1)} ${t('كم','km')}</i>${job.free?'':`<i>🥇 <bdi>${clock(q.times[2])}</bdi></i>`}${job.weather==='rain'?`<i>${t('مطر','Rain')}</i>`:''}${job.hour>19||job.hour<5?`<i>${t('ليل','Night')}</i>`:''}${job.cargo?`<i>${t('حمولة حسّاسة','Fragile')}</i>`:''}${job.wheelie?`<i>${t('عجلة واحدة ','One wheel ')+job.wheelie+t(' ث',' s')}</i>`:''}${job.limit?`<i>${t('سرعة محدودة','Speed limit')}</i>`:''}</span></span><span class="pay">${d?medals[d.medal]:''}<strong>${fee(job)} ₪</strong></span></button>`}
   const list=[...jobs,fast],n=round(share()*1000)/10
   menu.panel('missions',t('مهام صندلة','Sandala missions'),`<nav class="tabs"><button data-m="tab" data-n="jobs">${t('المهام','Missions')} <bdi>${done}/${jobs.length}</bdi></button><button data-m="tab" data-n="streets">${t('كل شارع','Every street')} <bdi>${n}%</bdi></button><button data-m="tab" data-n="album">${t('الألبوم','Album')} <bdi>${store.album.length}</bdi></button></nav>
   <section data-tab="jobs">${run?`<div class="now"><b></b><button data-m="quit">${t('إلغاء المهمة','Cancel mission')}</button></div>`:''}<div class="grid">${list.map(tile).join('')}</div></section>
   <section data-tab="streets"><canvas width="900" height="760"></canvas><p>${t('كل شارع تمرّ به يضيء هنا. اكتشف القرية كاملة لتحصل على مكافآت عند ١٠ و٢٥ و٥٠ و٧٥ و١٠٠٪.','Each street you ride lights up here. Rewards wait at 10, 25, 50, 75 and 100%.')}</p></section>
   <section data-tab="album"><div class="shots">${store.album.map(a=>`<figure><img alt="" src="${a.src}"><figcaption></figcaption></figure>`).join('')||`<p>${t('صورك من مهمة «عدسة نور» تُحفظ هنا على جهازك.','Pictures from “Through Noor’s lens” are kept here, on this device.')}</p>`}</div></section>`)
   const box=document.querySelector('dialog article')
   const daily=dayGoals(store)
   const summary=document.createElement('section')
   summary.className='daily-goals'
   summary.innerHTML='<strong>'+t('أهداف اليوم','Daily goals')+'</strong>'+daily.map(g=>
     '<span class="'+(g.count===g.max?'met':'')+'">'+pick(g)+' <bdi>'+g.count+'/'+g.max+'</bdi></span>').join('')
   const place=standing(store),badge=document.createElement('div')
   badge.className='rank'
   badge.innerHTML='<b></b><i><u style="width:'+round(place.share*100)+'%"></u></i><small></small>'
   badge.querySelector('b').textContent=place.rank.icon+' '+pick(place.rank)
   badge.querySelector('small').textContent=place.next?t('التالي: ','Next: ')+pick(place.next)+' · '+place.points+'/'+place.next.from:t('أعلى رتبة في القرية','Highest rank in the village')
   summary.prepend(badge)
   box.querySelector('[data-tab=jobs]').prepend(summary)
   ;[...box.querySelectorAll('.job')].forEach((el,i)=>{el.querySelector('b').textContent=list[i].icon+' '+pick(list[i]);el.querySelector('small').textContent=pick(people[list[i].who])+' — '+pair(list[i].say)})
   ;[...box.querySelectorAll('figcaption')].forEach((el,i)=>el.textContent=store.album[i].title)
   if(run)box.querySelector('.now b').textContent=run.job.icon+' '+pick(run.job)
   const show=k=>{tab=k;for(const s of box.querySelectorAll('[data-tab]'))s.hidden=s.dataset.tab!==k;for(const b of box.querySelectorAll('.tabs button'))b.setAttribute('aria-pressed',String(b.dataset.n===k));if(k==='streets')chart(box.querySelector('canvas'))}
   show(tab);wire((key,b)=>{if(key==='tab')show(b.dataset.n);else if(key==='quit'){stop();npc?.dispose();npc=null;menu.close();toast(t('أُلغيت المهمة','Mission cancelled'))}else if(key==='job')begin(list[+b.dataset.n])})
 }
 function chart(canvas){
   const c=canvas.getContext('2d'),xs=streets.flatMap(s=>[s.a.x,s.b.x]),zs=streets.flatMap(s=>[s.a.z,s.b.z]),x0=min(...xs),z0=min(...zs),k=min(860/(max(...xs)-x0),720/(max(...zs)-z0)),X=x=>20+(x-x0)*k+(860-(max(...xs)-x0)*k)/2,Z=z=>20+(z-z0)*k
   c.fillStyle='#0b1621';c.fillRect(0,0,900,760);c.fillStyle='#1b2b3a';for(const b of geo.buildings){c.beginPath();b.points.forEach(([x,z],i)=>i?c.lineTo(X(x),Z(z)):c.moveTo(X(x),Z(z)));c.fill()}
   c.lineCap='round'
   for(const pass of [0,1])for(const s of streets){const {first,n}=slots.get(s);for(let i=0;i<n;i++){const on=ridden[first+i];if(on!==pass)continue;c.strokeStyle=on?'#ff9a3d':'#4c6276';c.lineWidth=on?6:4;c.beginPath();c.moveTo(X(s.a.x+(s.b.x-s.a.x)*i/n),Z(s.a.z+(s.b.z-s.a.z)*i/n));c.lineTo(X(s.a.x+(s.b.x-s.a.x)*(i+1)/n),Z(s.a.z+(s.b.z-s.a.z)*(i+1)/n));c.stroke()}}
   c.fillStyle='#5ce1ff';c.beginPath();c.arc(X(p.x),Z(p.z),8,0,7);c.fill()
 }
 // Subject inside the frame, in front of the lens, at a flattering distance.
 function framed(s,view){
   const [x,z,h]=s.photo,d=hypot(x-p.x,z-p.z);look.set(x,height(x,z)+h,z).project(view)
   if(!(look.z<1&&abs(look.x)<.62&&abs(look.y)<.8&&d>s.range[0]&&d<s.range[1]))return false
   // Nothing may stand between the lens and the subject.
   for(let q=2;q<d-s.photo[3];q+=1.5)if(habitat.blocked(p.x+(x-p.x)*q/d,p.z+(z-p.z)*q/d,.05))return false
   return true
 }
 let inFrame=false
 const api={
   delivered:(orders,safe)=>goals({orders,safe:safe?1:0}),
   step:()=>{intro=0;return run?.steps[run.index]},
   get running(){return run?.job.id||null},get coverage(){return share()},store,open,begin:id=>begin(jobs.find(j=>j.id===id)||express()),stop,
   // The action button doubles as a camera release during a photo job.
   prompt(){return run?.steps[run.index]?.photo&&inFrame?t('التقط الصورة','Take the picture')+(matchMedia('(pointer:coarse)').matches?'':'  E'):''},
   interact(){if(!run?.steps[run.index]?.photo||!inFrame)return false;shutter=true;return true},
   view(current){
     if(intro<=0||!run)return current
     // A two-shot of the rider and the villager, dollying slowly inwards.
     const y=height(p.x,p.z),g=npc||{x:p.x+cos(p.a)*2,z:p.z-sin(p.a)*2},mx=p.x*.55+g.x*.45,mz=p.z*.55+g.z*.45,l=hypot(g.x-p.x,g.z-p.z)||1,r=3+l*.42+intro*.22
     for(const s of [1,-1]){eye.set(mx-sin(p.a)*r*s-(g.x-p.x)/l*.9,y+1.42+intro*.05,mz-cos(p.a)*r*s-(g.z-p.z)/l*.9);if(!habitat.blocked(eye.x,eye.z,.5))break;if(s<0)return current}
     camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?58:40;camera.position.copy(eye);camera.lookAt(mx,y+1.02,mz);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return camera
   },
   update(dt,view,drive){
     mark.time.value+=dt;since+=dt
     if(request.id){const {id}=request;request.id='';api.begin(id)}
     if(since>wait&&abs(p.v)>1){
       since=0;const q=net.project(p.x,p.z),slot=q&&slots.get(q.edge)
       if(slot&&q.distance<q.edge.r+1){
         const i=slot.first+min(slot.n-1,floor(q.u*slot.n))
         if(!ridden[i]){ridden[i]=1;covered++;if(covered%6===0){store.streets=packBits(ridden);store.share=share();persist()}
           const level=[.1,.25,.5,.75,1].filter(v=>share()>=v-1e-9).length
           if(level>store.paid){store.paid=level;store.streets=packBits(ridden);store.share=share();persist();reward([0,120,250,500,800,1500][level],t('اكتشفت ','Discovered ')+[0,10,25,50,75,100][level]+t('٪ من شوارع صندلة','% of Sandala’s streets'));stage.sting('win')}
         }
       }
     }
     if(talking>0){talking-=dt;if(talking<=0)talk.hidden=true}
     if(npc){npc.group.rotation.y=atan2(npc.x-p.x,npc.z-p.z);const d=hypot(npc.x-p.x,npc.z-p.z);npc.update(mark.time.value,d<26?1:.3);if(d>140&&!run){npc.dispose();npc=null}}
     if(moment>0){moment-=dt;if(moment<=0&&result)showResult()}
     if(!run)return
     if(intro>0){intro-=dt;if(drive?.gas>.2||drive?.brake>.2)intro=min(intro,.001);else p.v=0;lastV=p.v;return}
     const s=run.steps[run.index],d=gap(p,s),v=abs(p.v),{job}=run
     if(v>50/3.6)run.unsafe=true
     if(!run.near&&d<32&&s.site?.receiver){
       run.near=true
       notify(t('الزبون ينتظرك · خفّف إلى ٥ كم/س','Customer ahead · Slow to 5 km/h'))
     }
     if(!job.free&&!run.warned&&run.times[0]-run.time<15){
       run.warned=true;toast(t('بقيت ١٥ ثانية على نهاية المهمة','15 seconds left in your mission'),{type:'warning'})
     }
     // The clock waits during a police chase or a roadside repair.
     if(!held())run.time+=dt
     const packed=run.cargo
     if(p.fall&&!run.down){run.down=true;run.falls++;run.cargo-=34}else if(!p.fall)run.down=false
     const shock=abs(v-lastV)/max(dt,.004)
     if(shock>85&&abs(v-lastV)>2)run.cargo-=min(30,abs(v-lastV)*2.4);else if(shock>8.8)run.cargo-=dt*(shock-8.8)*1.15
     if(p.airHeight>.35)run.cargo-=dt*16
     // A speed bump taken above 25 km/h rattles whatever is on the rack.
     const bump=onBump(bumps,p.x,p.z)
     if(bump&&bump!==run.bump&&v>7)run.cargo-=min(24,(v-6)*2.1)
     run.bump=bump
     run.cargo=packed-(packed-run.cargo)*(job.fragile||1)
     if(job.wheelie&&host.payRate()===rideRates.wheelie)run.wheel=min(job.wheelie,run.wheel+dt)
     lastV=v
     const school=route.stops.find(s=>s.kind==='school'),kmh=v*3.6
     const quiet=job.limit&&school&&gap(p,school)<120
     if(quiet&&kmh>job.limit+2){run.over+=dt;run.warn=1}else run.warn=max(0,(run.warn||0)-dt*2)
     inFrame=!!s.photo&&framed(s,view)
     mark.group.visible=!s.photo||!shutter&&d>14
     if(job.cargo&&run.cargo<=0){finish(false,t('تلفت الحمولة','The cargo is ruined'));return}
     if(!job.free&&run.time>run.times[0]){finish(false,t('انتهى الوقت','Out of time'));return}
     const last=run.index===run.steps.length-1
     const chips=[...job.free?[]:['⏱ '+clock(run.times[0]-run.time)],(run.index+1)+'/'+run.steps.length]
     if(job.cargo)chips.push('📦 '+max(0,round(run.cargo))+'%')
     if(job.wheelie)chips.push('🛞 '+run.wheel.toFixed(1)+'/'+job.wheelie+t(' ث',' s'))
     if(quiet)chips.push((run.warn?'⚠ ':'')+round(kmh)+'/'+job.limit)
     if(s.photo)chips.push(inFrame?t('الإطار جاهز','In frame'):d<s.range[0]?t('ابتعد قليلًا','Step back'):t('وجّه الدراجة نحو المشهد','Face the subject'))
     card.hidden=false;const text=chips.join('   ·   ');if(card.dataset.text!==text){card.dataset.text=text;card.querySelector('b').textContent=pick(job);card.querySelector('span').textContent=text}
     card.classList.toggle('alert',!!(run.warn||!job.free&&run.times[0]-run.time<12||job.cargo&&run.cargo<40))
     card.querySelector('i').style.transform='scaleX('+(job.hold&&d<8?min(1,run.hold/job.hold):(run.index)/run.steps.length)+')'
     if(s.photo)return
     if(job.hold){
       if(d<8&&v<1.2)run.hold+=dt;else run.hold=max(0,run.hold-dt)
       if(run.hold<job.hold)return
       run.hold=0;stage.sting('spark')
     }else if(d>8.5)return
     if(s.site?.receiver){
       if(d>handoffRadius||v>handoffSpeed||p.airborne||held())return
       host.onHandoff(run.index,last?fee(job):0)
     }
     if(last&&job.wheelie&&run.wheel<job.wheelie){finish(false,t('لم تكمل ثواني العجلة الواحدة','Not enough seconds on one wheel'));return}
     run.index++;stage.sting('step')
     if(job.tale!==undefined&&!last&&run.index===ceil(run.steps.length/2))say('jiddo',job.say[2]||job.say,9)
     if(last)finish(true);else{next();if(job.cargo||job.hold)getRider()?.wave()}
   },
   // Runs right after the frame is drawn, while the canvas still holds it.
   after(){
     if(!shutter)return
     shutter=false
     const s=run?.steps[run.index];if(!s?.photo)return
     const c=document.createElement('canvas'),src=renderer.domElement,k=min(src.width/16,src.height/9);c.width=640;c.height=360
     c.getContext('2d').drawImage(src,(src.width-16*k)/2,(src.height-9*k)/2,16*k,9*k,0,0,640,360)
     store.album.push({src:c.toDataURL('image/jpeg',.8),title:pick(s)});store.album=store.album.slice(-12);persist()
     stage.sting('shutter');root.classList.remove('flash');void root.offsetWidth;root.classList.add('flash');toast(t('أضيفت الصورة إلى الألبوم','Added to your album'))
     run.index++;inFrame=false
     if(run.index===run.steps.length)finish(true);else next()
   },
   dispose(){run=null;store.streets=packBits(ridden);store.share=share();persist();abort.abort();npc?.dispose();mark.dispose();root.remove()}
 }
 if(import.meta.env?.DEV)globalThis.__sandala={...globalThis.__sandala,missions:api,hold}
 return api
}
