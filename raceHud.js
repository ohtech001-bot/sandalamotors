import {GATES,gateDistance,lapTime} from './competition.js'
import {score} from './career.js'
import {createInstruments} from './instruments.js'
import {ridePads} from './ridePads.js'
export function courseMap(track){
 const route=Array.from({length:140},(_,i)=>track.at(i*track.length/140))
 const xs=route.map(p=>p.x),zs=route.map(p=>p.z)
 const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
 const k=132/Math.max(w,h),xy=p=>[80+(p.x-x-w/2)*k,80+(p.z-z-h/2)*k]
 const path=route.map(p=>xy(p).map(Math.round).join(',')).join(' ')
 const [u,v]=xy(route[0])
 return {xy,html:`<svg class="course" aria-hidden="true" viewBox="0 0 160 160" fill="none" stroke-linejoin="round">
 <polygon points="${path}" stroke="#081426bb" stroke-width="9"/><polygon points="${path}" stroke="currentColor" stroke-width="3.4"/>
 <rect x="${u-4}" y="${v-4}" width="8" height="8" fill="#ff7725"/>
 </svg>`}
}
export function createHUD(root,run,t,record){
 const {config,track}=run,mode=config.mode
 const map=courseMap(track)
 const chase=mode==='chase',friends=mode==='friends'
 const laps=['quick','time','career','friends'].includes(mode)
 root.innerHTML=`<div class="race-hud" dir="ltr">
 <div class="hud-panel">
 <div class="race-rank"></div>
 <div><div class="race-lap"></div><div class="race-time"></div><div class="race-best"></div></div></div>
 <div class="race-buttons"><button data-e="reset" aria-label="${t('استعادة','Reset')}" title="${t('استعادة','Reset')} R"><i data-sym="RotateCcw"></i></button><button data-e="camera" aria-label="${t('كاميرا','Camera')}" title="${t('كاميرا','Camera')} C"><i data-sym="Camera"></i></button>
 <button data-e="pause" aria-label="${t('إيقاف مؤقت','Pause')}" title="${t('إيقاف مؤقت','Pause')} Esc"><i data-sym="Pause"></i></button></div>
 <div class="race-radar">${map.html}</div>
 ${chase?'<div class="pursuit"><span></span><progress max="1" value="0" aria-label="'+t('الاقتراب','Capture')+'"></progress></div>':''}
 ${friends?'<div class="network-msg" role="status" hidden></div>':''}
 <div class="race-next"></div>
 <div class="race-count"></div>
 <div class="race-speed"></div>
 <div class="race-keys ride-pads">${ridePads('hold',t)}</div>
 </div>`
 const $=s=>root.querySelector(s)
 const dots=[...run.racers,null].map((r,i)=>{
   const el=document.createElementNS('http://www.w3.org/2000/svg','circle')
   el.setAttribute('r',i?'4':'5');el.setAttribute('stroke','#112233');el.setAttribute('fill',!r?'#ffbc22':chase&&i===2?'#448aff':i?'#ff6a66':'#35faff')
   $('.course').append(el);return el
 })
 const rank=$('.race-rank'),lap=$('.race-lap'),clock=$('.race-time'),best=$('.race-best'),count=$('.race-count')
 const meters=createInstruments($('.race-speed')),next=$('.race-next')
 const put=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
 return save=>{
   const p=run.player,s=gateDistance(run),lapNo=Math.floor(p.gates/GATES)
   $('.race-hud').classList.toggle('helmet',save.camera===3)
   put(rank,chase?Math.ceil(run.pressure*100)+'%':run.racers.length>1?'P'+run.position:mode==='time'?'TT':mode==='ride'?'FR':score(run))
   put(lap,laps?t('لفة ','Lap ')+Math.min(config.laps,lapNo+1)+' / '+config.laps:Math.floor(Math.max(p.s,0))+' m')
   put(clock,lapTime(isFinite(run.deadline)?Math.max(0,run.deadline-run.time):run.time))
   if(chase){
     put($('.pursuit span'),run.nearest<7?t('الدورية قريبة','Patrol closing'):t('مسافة آمنة','Clear'))
     $('.pursuit progress').value=run.pressure
   }
   put(best,chase?t('الدورية ','Patrol ')+Math.round(run.nearest)+' m':friends?run.alias:mode==='stunt'?'×'+Math.max(1,run.combo)+' • '+run.air.toFixed(1)+' s':mode==='endless'?'◆ '+run.bonus:
     mode==='time'&&run.sectors.length?'S'+run.sectors.length+'  '+lapTime(run.sectors.at(-1)):
     t('الأفضل ','Best ')+lapTime(Math.min(run.bestLap,record||Infinity)))
   put(count,run.wait>0?Math.ceil(run.wait):run.time<.83?t('انطلق','GO'):p.recover>0?'↻':friends&&p.finish!=null?'✓':'')
   meters(p)
   const angle=track.at(p.s+Math.max(20,p.v*1.4)).a-p.a
   put(next,(Math.cos(angle)<-.2?'↶':Math.sin(angle)>.18?'↖':Math.sin(angle)<-.18?'↗':'↑')+'  '+Math.ceil(Math.max(0,s-p.s))+' m   ·   '+(p.gates%GATES+1)+'/'+GATES)
   const gate=track.at(s)
   dots.forEach((dot,i)=>{
     const [u,v]=map.xy(run.racers[i]||gate)
     dot.setAttribute('cx',String(u));dot.setAttribute('cy',String(v))
   })
 }
}
