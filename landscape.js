import './landscape.css'

// Installation declares the preferred screen orientation. In a normal tab
// use the actual viewport to enforce it, even when native locking is denied.
export function landscapeMode(onChange){
 const screenLock=screen.orientation
 const coarse=matchMedia('(pointer: coarse)')
 const handheld=()=>coarse.matches||navigator.maxTouchPoints>0||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
 const prompt=document.getElementById('rotatePhone')
 const button=document.getElementById('turnFull')
 const heading=document.getElementById('turnTitle')
 const detail=document.getElementById('turnDetail')
 let blocked=false
 const t=(ar,en)=>document.documentElement.lang==='en'?en:ar
 async function lock(){
   if(!handheld()||document.hidden||!screenLock?.lock)return
   try{await screenLock.lock('landscape')}catch{
     // Some browsers need fullscreen and others only support manual rotation.
   }
 }
 async function fullscreen(){
   if(document.fullscreenElement)return document.exitFullscreen()
   await document.documentElement.requestFullscreen()
   await lock()
 }
 function update(){
   const needsTurn=handheld()&&innerWidth<=innerHeight
   if(needsTurn===blocked)return
   blocked=needsTurn
   onChange(blocked)
   if(blocked){
     heading.textContent=t('أدر هاتفك أفقيًا','Turn your phone sideways')
     detail.textContent=t('فعّل التدوير التلقائي ثم أمسك الهاتف بالعرض.','Enable auto-rotate, then hold your phone horizontally.')
     button.textContent=t('فتح بملء الشاشة','Open fullscreen')
     button.hidden=!document.fullscreenEnabled||!!document.fullscreenElement||!screenLock?.lock
     prompt.showModal()
     lock()
   }else prompt.close()
 }
 prompt.oncancel=e=>e.preventDefault()
 button.onclick=async()=>{
   try{await fullscreen()}catch{
     detail.textContent=t('تعذّر ملء الشاشة. فعّل التدوير التلقائي وأدر الهاتف.','Fullscreen unavailable. Enable auto-rotate and turn your phone.')
   }
   update()
   if(blocked){button.hidden=true;heading.focus()}
 }
 // Pointer capture can survive rotation while a throttle or a map is held.
 // Cancel game input before the next frame and leave the underlying dialog intact.
 for(const type of ['click','pointerdown','pointermove','keydown','wheel']){
   window.addEventListener(type,e=>{
     if(!blocked||prompt.contains(e.target))return
     if(e.cancelable)e.preventDefault()
     e.stopImmediatePropagation()
   },{capture:true,passive:false})
 }
 window.addEventListener('resize',update)
 window.addEventListener('pageshow',()=>{update();if(!blocked)lock()})
 document.addEventListener('fullscreenchange',()=>{update();if(document.fullscreenElement)lock()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();lock()}})
 screenLock?.addEventListener?.('change',update)
 coarse.addEventListener?.('change',update)
 update()
 if(!blocked)lock()
 return {get blocked(){return blocked},fullscreen}
}
