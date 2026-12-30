import './landscape.css'

// Some mobile browsers decline the lock outside a gesture or fullscreen.
// Guard actual input and time in both cases, including a held throttle.
export function landscapeMode(onChange){
 const orientation=/** @type {ScreenOrientation & {lock?:(direction:'landscape')=>Promise<void>}} */(screen.orientation)
 const touch=matchMedia('(any-pointer: coarse), (hover: none)')
 const portrait=matchMedia('(orientation: portrait)')
 const handheld=()=>touch.matches||navigator.maxTouchPoints>0||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
 function mustTurn(){
   // Small in-app browsers sometimes advertise desktop input devices.
   if(portrait.matches||innerWidth<=innerHeight)return innerWidth<=600||handheld()
   // A keyboard or the browser toolbar can leave a portrait phone with a
   // wide viewport. Check the actual display before resuming the ride.
   if(!handheld()||screen.height<=screen.width||innerWidth>screen.width+2)return false
   return orientation?.type?.startsWith('portrait')??(window.orientation%180===0)
 }
 const panel=/** @type {HTMLDialogElement} */(document.getElementById('rotatePhone'))
 const button=document.getElementById('turnFull')
 const heading=document.getElementById('turnTitle')
 const detail=document.getElementById('turnDetail')
 let blocked=false
 const t=(ar,en)=>document.documentElement.lang==='en'?en:ar
 async function lock(){
   if(!handheld()||document.hidden||!orientation?.lock)return
   try{await orientation.lock('landscape')}catch{/* Rotate manually when unavailable. */}
 }
 async function fullscreen(){
   if(document.fullscreenElement)return document.exitFullscreen()
   await document.documentElement.requestFullscreen()
   // fullscreenchange performs the lock once fullscreen is active.
 }
 function update(){
   const turn=mustTurn()
   if(turn!==blocked){
     blocked=turn
     document.body.classList.toggle('needs-landscape',turn)
     document.documentElement.classList.toggle('needs-landscape',turn)
     onChange(turn)
   }
   if(!turn){
     if(panel.open)panel.close()
     panel.removeAttribute('open')
     return
   }
   button.hidden=!document.fullscreenEnabled||!!document.fullscreenElement||!orientation?.lock
   if(panel.hasAttribute('open'))return
   heading.textContent=t('أدر هاتفك أفقيًا','Turn your phone sideways')
   detail.textContent=t('فعّل التدوير التلقائي ثم أمسك الهاتف بالعرض.','Enable auto-rotate, then hold your phone horizontally.')
   button.textContent=t('فتح بملء الشاشة','Open fullscreen')
   if(panel.showModal)panel.showModal()
   else {panel.setAttribute('open','');heading.focus()}
   lock()
 }
 panel.oncancel=e=>e.preventDefault()
 panel.onclose=()=>{if(blocked)update()}
 button.onclick=async()=>{
   try{await fullscreen()}catch{
     detail.textContent=t('تعذّر ملء الشاشة. فعّل التدوير التلقائي وأدر الهاتف.','Fullscreen unavailable. Enable auto-rotate and turn your phone.')
   }
   update()
   if(blocked)heading.focus()
 }
 for(const type of ['click','pointerdown','pointermove','pointerup','keydown','wheel']){
   window.addEventListener(type,e=>{
     if(!blocked||e.target instanceof Node&&panel.contains(e.target))return
     if(e.cancelable)e.preventDefault()
     e.stopImmediatePropagation()
   },{capture:true,passive:false})
 }
 function retryLock(event){
   if(!event.isTrusted||blocked||!handheld())return
   window.removeEventListener('click',retryLock,true)
   lock()
 }
 window.addEventListener('click',retryLock,true)
 window.addEventListener('resize',update)
 window.addEventListener('orientationchange',update)
 window.addEventListener('focus',update)
 window.visualViewport?.addEventListener('resize',update)
 window.addEventListener('pageshow',()=>{update();if(!blocked)lock()})
 document.addEventListener('fullscreenchange',()=>{update();if(document.fullscreenElement)lock()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();lock()}})
 orientation?.addEventListener?.('change',update)
 touch.addEventListener?.('change',update)
 portrait.addEventListener?.('change',update)
 update()
 document.documentElement.dataset.landscapeReady=''
 if(!blocked)lock()
 return {get blocked(){return blocked},fullscreen}
}
