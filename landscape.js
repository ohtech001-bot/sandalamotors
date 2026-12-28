import './landscape.css'

// Some mobile browsers decline the lock outside a gesture or fullscreen.
// Guard actual input and time in both cases, including a held throttle.
export function landscapeMode(onChange){
 const orientation=/** @type {ScreenOrientation & {lock?:(direction:'landscape')=>Promise<void>}} */(screen.orientation)
 const coarse=matchMedia('(pointer: coarse)')
 const handheld=()=>coarse.matches||navigator.maxTouchPoints>0||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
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
   await lock()
 }
 function update(){
   const turn=handheld()&&innerWidth<=innerHeight
   if(turn===blocked)return
   blocked=turn
   onChange(turn)
   if(!turn){panel.close();return}
   heading.textContent=t('أدر هاتفك أفقيًا','Turn your phone sideways')
   detail.textContent=t('فعّل التدوير التلقائي ثم أمسك الهاتف بالعرض.','Enable auto-rotate, then hold your phone horizontally.')
   button.textContent=t('فتح بملء الشاشة','Open fullscreen')
   button.hidden=!document.fullscreenEnabled||!!document.fullscreenElement||!orientation?.lock
   panel.showModal()
   lock()
 }
 panel.oncancel=e=>e.preventDefault()
 button.onclick=async()=>{
   try{await fullscreen()}catch{
     detail.textContent=t('تعذّر ملء الشاشة. فعّل التدوير التلقائي وأدر الهاتف.','Fullscreen unavailable. Enable auto-rotate and turn your phone.')
   }
   update()
   if(blocked){button.hidden=true;heading.focus()}
 }
 for(const type of ['click','pointerdown','pointermove','keydown','wheel']){
   window.addEventListener(type,e=>{
     if(!blocked||e.target instanceof Node&&panel.contains(e.target))return
     if(e.cancelable)e.preventDefault()
     e.stopImmediatePropagation()
   },{capture:true,passive:false})
 }
 window.addEventListener('resize',update)
 window.addEventListener('pageshow',()=>{update();if(!blocked)lock()})
 document.addEventListener('fullscreenchange',()=>{update();if(document.fullscreenElement)lock()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();lock()}})
 orientation?.addEventListener?.('change',update)
 coarse.addEventListener?.('change',update)
 update()
 if(!blocked)lock()
 return {get blocked(){return blocked},fullscreen}
}
