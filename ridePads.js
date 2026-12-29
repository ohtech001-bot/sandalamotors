// The race HUD is rebuilt on resume. The village and showroom share a
// persistent set of controls. Keep the same physical directions in RTL.
const svg=content=>'<svg viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">'+content+'</svg>'
const turn=svg('<path fill="currentColor" d="M26 5h-9L4 20l13 15h9L13 20z"/><path fill="currentColor" opacity=".46" d="M38 5h-7L18 20l13 15h7L25 20z"/>')
const symbols={
 KeyA:turn,KeyD:turn,
 KeyW:svg('<path fill="currentColor" d="m3 18 17-15 17 15v9L20 13 3 27z"/><path fill="currentColor" opacity=".64" d="m3 31 17-14 17 14v7L20 25 3 38z"/>'),
 KeyS:svg('<g stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><circle cx="20" cy="20" r="12"/><path d="M6 9a18 18 0 0 0 0 22M34 9a18 18 0 0 1 0 22"/></g><path fill="currentColor" d="M13 15h14v4H13zm1 7h12l-6 6z"/>'),
 ShiftLeft:svg('<path fill="currentColor" d="M21 2h12L22 16h11L12 39l5-17H7z"/><path stroke="currentColor" stroke-width="2.5" opacity=".65" d="M3 12h8M1 17h6M29 26h9M26 31h6"/>'),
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
 return '<div class="pad-bank steering">'+left+right+lift+'</div><div class="pad-bank pedals">'+boost+drift+brake+gas+'</div>'
}

export function walkPads(){
 return [['KeyA','يسار'],['KeyW','تقدّم'],['KeyS','تراجع'],['KeyD','يمين']].map(([code,label],i)=>
  '<button type="button" data-k="'+code+'" aria-label="'+label+'" aria-pressed="false"><span style="transform:rotate('+[0,90,-90,180][i]+'deg)">'+turn+'</span></button>').join('')
}

// Track all fingers per button. Releasing one of two fingers on the same
// control must not lift the other, even during a browser touch cancellation.
export function bindPads(container,selector,setKey){
 const active=new Map()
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
   for(const button of active.values())show(button,false)
   active.clear()
 }
}
