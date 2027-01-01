import {createElement,Users} from 'lucide'
import {createWorldLink,cleanName,randomName,greetings} from './worldLink.js'
import {worldAddress} from './worldConfig.js'
import {marketShape} from './marketModels.js'
import './worldPanel.css'

// The people side of the shared village: who is here, how to reach them and
// how to invite a friend. Names come from other players, so they only ever
// enter the page as text.
const store='sandala-world'
function memory(){
 try{const m=JSON.parse(localStorage.getItem(store)||'{}');return m&&typeof m==='object'?m:{}}catch{return {}}
}
// One visit keeps the same id, so an invitation still works after a reload.
function visitor(){
 try{
   const old=sessionStorage.getItem(store)
   if(/^[a-z0-9]{12}$/.test(old||''))return old
 }catch{/* Private mode. */}
 const id=[...crypto.getRandomValues(new Uint8Array(12))].map(n=>(n%36).toString(36)).join('')
 try{sessionStorage.setItem(store,id)}catch{/* Lives in memory only. */}
 return id
}
export function createSharedWorld({t,getWorld,toast,panel,body,close}){
 const address=worldAddress()
 if(!address)return null
 const pref={on:true,...memory()},id=visitor()
 pref.name=cleanName(pref.name)||randomName()
 const keep=()=>{try{localStorage.setItem(store,JSON.stringify({on:pref.on!==false,name:pref.name}))}catch{/* Temporary. */}}
 keep()
 const chip=document.createElement('button')
 chip.id='players';chip.type='button';chip.dataset.a='players'
 const total=document.createElement('bdi')
 chip.append(createElement(Users),total)
 document.getElementById('hud').append(chip)
 let wanted=new URLSearchParams(location.search).get('meet')
 if(!/^[a-z0-9]{12}$/.test(wanted||'')||wanted===id)wanted=null
 const met=new Set()
 const link=createWorldLink({address,id,name:()=>pref.name,knownShape:marketShape,pose:()=>getWorld()?.selfPose?.()||null,
   onchange(greeter){
     draw()
     if(greeter)toast(greetings[greeter.g][0]+' '+greeter.n+': '+t(greetings[greeter.g][1],greetings[greeter.g][2]))
     for(const p of link.peers.values())if(!met.has(p.i)){
       met.add(p.i)
       if(wanted===p.i)continue
       toast(p.n+' · '+t('دخل إلى القرية','is in the village'))
     }
   }})
 function draw(){
   const n=link.peers.size,live=link.state==='on'
   chip.hidden=pref.on===false
   chip.classList.toggle('live',live)
   total.textContent=live?String(n+1):'…'
   chip.setAttribute('aria-label',live?t('اللاعبون في القرية: ','Players in the village: ')+(n+1):t('جارٍ الاتصال بالقرية','Connecting to the village'))
 }
 draw()
 async function invite(button){
   const url=new URL('./',location.href)
   url.search='?meet='+id
   const text=t('أنا في صندلة الآن، ادخل نلتقي!','I am in Sandala now. Come and meet me!')
   try{
     if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({title:'Sandala Life',text,url:url.href})
     else{await navigator.clipboard.writeText(url.href);button.textContent=t('نُسخ الرابط ✓','Link copied ✓')}
   }catch(error){if(error?.name!=='AbortError')prompt(t('انسخ رابط الدعوة','Copy the invitation link'),url.href)}
 }
 const metres=d=>d<1000?Math.round(d)+t(' م',' m'):(d/1000).toFixed(1)+t(' كم',' km')
 function open(){
   panel('players',t('اللاعبون في القرية','Players in the village'),'')
   const top=document.createElement('div'),list=document.createElement('div'),say=document.createElement('div')
   top.className='world-me';list.className='world-list';say.className='world-say'
   const label=document.createElement('label'),name=document.createElement('input')
   label.textContent=t('اسمك في اللعبة','Your name in the game')
   name.value=pref.name;name.maxLength=14;name.autocomplete='off';name.dir='auto';name.id='world-name'
   name.onchange=()=>{pref.name=cleanName(name.value)||randomName();name.value=pref.name;keep()}
   label.append(name)
   const button=(text,act,style='')=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className=style;b.onclick=()=>act(b);return b}
   const toggle=button('',()=>{
     pref.on=pref.on===false;keep()
     if(pref.on)link.start();else link.stop()
     draw();render(true)
   })
   top.append(label,button(t('ادعُ صديقًا','Invite a friend'),invite,'primary'),toggle)
   const rooms=button(t('غرف السباق الخاصة','Private race rooms'),()=>{close()})
   rooms.dataset.a='rooms'
   top.append(rooms)
   greetings.forEach(([icon,ar,en],i)=>say.append(button(icon+' '+t(ar,en),()=>{link.greet(i);close()})))
   const side=document.createElement('div'),grid=document.createElement('div')
   grid.className='world-grid';side.append(list,say);grid.append(top,side)
   body.replaceChildren(grid)
   let stamp=''
   function render(force=false){
     const world=getWorld(),me=world?.p
     toggle.textContent=pref.on===false?t('ادخل العالم المشترك','Join the shared world'):t('العب وحدك','Play alone')
     const people=[...link.peers.values()].map(p=>({p,d:me?Math.hypot(p.x-me.x,p.z-me.z):0})).sort((a,b)=>a.d-b.d)
     const next=[link.state,...people.map(({p,d})=>p.i+p.n+Math.round(d/10))].join()
     if(next===stamp&&!force)return
     stamp=next
     say.hidden=link.state!=='on'||!people.length
     if(!people.length){
       const empty=document.createElement('p')
       empty.textContent=link.state==='off'?t('أنت تلعب وحدك. لا يراك أحد.','You are playing alone. Nobody can see you.'):
         link.state==='wait'?t('جارٍ الاتصال بالقرية…','Connecting to the village…'):
         t('لا يوجد لاعبون الآن. ادعُ صديقًا ليظهر عندك هنا.','Nobody else is here yet. Invite a friend to meet here.')
       list.replaceChildren(empty);return
     }
     list.replaceChildren(...people.slice(0,20).map(({p,d})=>{
       const row=document.createElement('div'),who=document.createElement('bdi'),far=document.createElement('span')
       who.textContent=p.n;far.textContent=(p.k===null||p.f?'🚶 ':typeof p.k==='string'&&!['bicycle','ebike','kick'].includes(p.k)?'🚗 ':'🏍️ ')+metres(d)
       row.append(who,far,
         button(t('المسار إليه','Route'),()=>{close();getWorld()?.follow(p.i)}),
         button(t('التقِ به الآن','Meet now'),()=>{close();getWorld()?.meet(p.i)},'primary'))
       return row
     }))
   }
   render(true)
   const timer=setInterval(render,700)
   return ()=>clearInterval(timer)
 }
 return {
   link,open,
   // Called once the player stands in the village, not behind the menu.
   enter(){if(pref.on!==false)link.start()},
   leave(){link.stop()},
   tick(){
     if(!wanted||!link.peers.has(wanted))return
     const friend=wanted
     wanted=null
     getWorld()?.meet(friend)
   }
 }
}
