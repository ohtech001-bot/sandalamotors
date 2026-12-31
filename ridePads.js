// The race HUD is rebuilt on resume. The village and showroom share a
// persistent set of controls. Keep the same physical directions in RTL.
const svg=content=>'<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">'+content+'</svg>'
const turn=svg('<path d="M34 8 22 20l12 12" stroke-width="3.5" opacity=".42"/><path d="M22 7 9 20l13 13" stroke-width="5"/>')
const symbols={
 KeyA:turn,KeyD:turn,
 KeyW:svg('<path fill="currentColor" stroke="none" d="M4 17 20 3l16 14v7L20 11 4 24zm0 12 16-13 16 13v7L20 24 4 36Z"/>'),
 KeyS:svg('<circle cx="20" cy="20" r="12"/><path d="M6 9a18 18 0 0 0 0 22M34 9a18 18 0 0 1 0 22M20 14v7M20 26v.25"/>'),
 ShiftLeft:svg('<path fill="currentColor" stroke-width="1.5" d="M22 3h9l-9 13h10L14 38l4-16H8z"/>'),
 Sprint:svg('<circle cx="26" cy="6" r="3"/><path d="M10 16l6-5 7 2 4 6 7 1M23 13l-7 10 9 4-1 9M4 29l8 1 4-7M4 21h5"/>'),
 Space:svg('<g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 36c-7-12 17-7 11-17M16 37c-5-9 15-6 11-15"/><g transform="rotate(22 24 12)"><rect x="16" y="3" width="16" height="17" rx="4"/><path d="M18 9h12M18 14h12M12 7v9M36 7v9"/></g></g>'),
 ControlLeft:svg('<g stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="30" r="6"/><circle cx="32" cy="17" r="6"/><path d="m9 30 6-12 7-5 1-6 9 10M19 8l5-2m-20 15 11-3 4 7-10 5m10-5 7-11-4-1"/></g><path fill="currentColor" d="m11 19 7-6 6-1-1 8-5 6z"/>')
}
export function ridePads(attribute,t){
 const key=(code,style,aria,text='')=>
   '<button type="button" data-'+attribute+'="'+code+'" class="pad '+style+'" aria-label="'+aria+'" aria-pressed="false">'+
   symbols[code]+(text?'<span aria-hidden="true">'+text+'</span>':'')+'</button>'
 const left=key('KeyA','turn left',t('اتجه يسارًا','Steer left'))
 const right=key('KeyD','turn right',t('اتجه يمينًا','Steer right'))
 const lift=key('ControlLeft','aux lift',t('ارفع العجلة','Wheelie'),t('رفع','Lift'))
 const drift=key('Space','aux drift',t('انزلاق','Drift'),t('انزلاق','Drift'))
 const boost=key('ShiftLeft','aux nitro',t('نايتروس','Nitro'),'N₂O')
 const brake=key('KeyS','brake',t('فرملة ورجوع','Brake and reverse'),t('فرامل','Brake'))
 const gas=key('KeyW','gas',t('تسارع','Accelerate'),t('تسارع','Gas'))
 const walk=attribute==='k'? `
   <button type="button" data-a="dismount" class="change-mode" aria-keyshortcuts="F">
     <span class="leave-seat">${svg('<path d="M5 17c1-5 2-11 6-12 4-1 8 1 8 7 0 4-4 8-4 11l-10-2zM5 26l9 2-1 4a4 4 0 0 1-8-2zM35 14c-1-5-2-11-6-12-4-1-8 1-8 7 0 4 4 8 4 11l10-2zM35 23l-9 2 1 4a4 4 0 0 0 8-2z"/>')}<span>نزول</span></span>
     <span class="take-seat">${svg('<circle cx="8" cy="26" r="6"/><circle cx="32" cy="26" r="6"/><path d="M8 26l7-9h11l6 9M4 14l10 3 4 9H9m17-9-3-7h-4"/>')}<span>ركوب</span></span>
   </button>
   <button type="button" class="walk-stick" aria-label="عصا المشي" aria-pressed="false">
     ${svg('<circle cx="20" cy="20" r="14" opacity=".25" stroke-width=".7" stroke-dasharray=".6 2.15"/><path d="m17 6 3-3 3 3M6 17l-3 3 3 3M34 17l3 3-3 3M17 34l3 3 3-3" stroke-width="1.45"/>')}<i></i>
   </button>
   ${key('Sprint','sprint','ركض','ركض')}`:''
 return '<div class="pad-bank steering">'+left+right+lift+'</div><div class="pad-bank pedals">'+boost+drift+brake+gas+'</div>'+walk
}

export function applyPadScale(scale=1){
 document.documentElement.style.setProperty('--pad-scale',String(Math.min(1.25,Math.max(.85,scale))))
}

// Measure the circle only when a finger lands. Pointer capture then allows
// moving off the circle without losing control or orbiting the camera.
function bindWalkStick(button,setKey){
 let id,x,y,r
 const knob=button.querySelector('i')
 const axis=value=>Math.sign(value)*Math.max(0,(Math.abs(value)-.15)/.85)
 function move(e){
   if(id!==e.pointerId)return
   const dx=e.clientX-x,dy=e.clientY-y
   const length=Math.max(r,Math.hypot(dx,dy))
   const u=dx/length,v=dy/length
   knob.style.transform='translate('+u*r+'px,'+v*r+'px)'
   setKey('walkTurn',axis(-u))
   setKey('walkForward',axis(Math.max(0,-v)))
   setKey('walkBack',axis(Math.max(0,v)))
 }
 function release(e){
   if(id===undefined||e&&e.pointerId!==id)return
   id=undefined
   button.setAttribute('aria-pressed','false')
   knob.style.transform=''
   setKey('walkPad',false)
   for(const key of ['walkTurn','walkForward','walkBack'])setKey(key,0)
 }
 button.onpointerdown=e=>{
   if(id!==undefined||e.button!==0)return
   e.preventDefault()
   const box=button.getBoundingClientRect()
   x=box.left+box.width*.5;y=box.top+box.height*.5;r=box.width*.33
   id=e.pointerId
   button.setPointerCapture(id)
   button.setAttribute('aria-pressed','true')
   setKey('walkPad',true)
   move(e)
 }
 button.onpointermove=move
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=release
 button.oncontextmenu=e=>e.preventDefault()
 return ()=>release(null)
}

export function walkPads(){
 return [['KeyA','يسار'],['KeyW','تقدّم'],['KeyS','تراجع'],['KeyD','يمين']].map(([code,label],i)=>
  '<button type="button" data-k="'+code+'" aria-label="'+label+'" aria-pressed="false"><span style="transform:rotate('+[0,90,-90,180][i]+'deg)">'+turn+'</span></button>').join('')
}

// Track all fingers per button. Releasing one of two fingers on the same
// control must not lift the other, even during a browser touch cancellation.
export function bindPads(container,selector,setKey){
 const active=new Map()
 const stick=container.querySelector('.walk-stick')
 const center=stick&&bindWalkStick(stick,setKey)
 function show(button,pressed){
   button.classList.toggle('on',pressed)
   button.setAttribute('aria-pressed',String(pressed))
   setKey(button.dataset.k||button.dataset.hold,pressed)
 }
 function release(e){
   const button=active.get(e.pointerId)
   if(!button)return
   active.delete(e.pointerId)
   for(const other of active.values())if(other===button)return
   show(button,false)
 }
 for(const button of container.querySelectorAll(selector)){
   button.onpointerdown=e=>{
     if(e.button!==0)return
     e.preventDefault()
     button.setPointerCapture(e.pointerId)
     active.set(e.pointerId,button)
     show(button,true)
   }
   button.onpointerup=button.onpointercancel=button.onlostpointercapture=release
   button.oncontextmenu=e=>e.preventDefault()
 }
 return ()=>{
   center?.()
   for(const button of active.values())show(button,false)
   active.clear()
 }
}
