import './landscape.css'

// Keep one-finger scrolling in menus. Wheel and camera controls in the game
// use pointer events, so cancelling browser zoom must not stop propagation.
function guardZoom(handheld){
 const options={capture:true,passive:false}
 const cancel=event=>{if(event.cancelable)event.preventDefault()}
 for(const name of ['gesturestart','gesturechange','gestureend']){
   document.addEventListener(name,cancel,options)
 }
 document.addEventListener('touchmove',event=>{
   if(event.touches.length>1)cancel(event)
 },options)
 document.addEventListener('dblclick',event=>{
   if(handheld()&&!(event.target instanceof Element&&event.target.closest('input,textarea')))cancel(event)
 },options)
}

// Some mobile browsers decline the lock outside a gesture or fullscreen.
// Guard actual input and time in both cases, including a held throttle.
export function landscapeMode(onChange){
 const orientation=/** @type {ScreenOrientation & {lock?:(direction:'landscape')=>Promise<void>}} */(screen.orientation)
 const touch=matchMedia('(any-pointer: coarse), (hover: none)')
 const portrait=matchMedia('(orientation: portrait)')
 const iphoneGame=document.documentElement.hasAttribute('data-iphone-game')
 // Inside the rotated Safari page, fullscreen belongs to the outer document.
 const tab=document.documentElement.dataset.iphoneGame==='tab'
 const installedGame=iphoneGame&&!tab
 const host=tab?window.parent.document:document
 const page=document.documentElement
 const handheld=()=>touch.matches||navigator.maxTouchPoints>0||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
 function mustTurn(){
   if(iphoneGame)return false
   // Small in-app browsers sometimes advertise desktop input devices.
   if(portrait.matches||innerWidth<=innerHeight)return innerWidth<=600||handheld()
   // A keyboard or the browser toolbar can leave a portrait phone with a
   // wide viewport. Check the actual display before resuming the ride.
   if(!handheld()||screen.height<=screen.width||innerWidth>screen.width+2)return false
   return orientation?.type?.startsWith('portrait')??(window.orientation%180===0)
 }
 const panel=/** @type {HTMLDialogElement} */(document.getElementById('rotatePhone'))
 const install=document.getElementById('appInstall')
 const button=document.getElementById('turnFull')
 const heading=document.getElementById('turnTitle')
 const detail=document.getElementById('turnDetail')
 const root=/** @type {HTMLElement & {webkitRequestFullscreen?:()=>void,webkitRequestFullScreen?:()=>void}} */(host.documentElement)
 const doc=/** @type {Document & {webkitFullscreenElement?:Element,webkitCurrentFullScreenElement?:Element,
   webkitIsFullScreen?:boolean,webkitFullscreenEnabled?:boolean,webkitExitFullscreen?:()=>void,webkitCancelFullScreen?:()=>void}} */(host)
 const installedFull=matchMedia('(display-mode: fullscreen)')
 const nativeFull=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement||doc.webkitCurrentFullScreenElement||doc.webkitIsFullScreen)
 const isFull=()=>installedGame||nativeFull()||installedFull.matches
 // Some WebKit versions expose a method without the corresponding enabled flag.
 const standard=()=>typeof root.requestFullscreen==='function'&&doc.fullscreenEnabled!==false
 const webkit=()=>(doc.webkitFullscreenEnabled??doc.fullscreenEnabled)===false?null:
   root.webkitRequestFullscreen||root.webkitRequestFullScreen
 const supported=()=>!installedGame&&(standard()||typeof webkit()==='function')
 let attempted=false,pending
 let blocked=false
 const t=(ar,en)=>document.documentElement.lang==='en'?en:ar
 async function lock(){
   if(iphoneGame||!handheld()||document.hidden||!orientation?.lock)return
   try{await orientation.lock('landscape')}catch{/* Rotate manually when unavailable. */}
 }
 // Older Safari methods return void and report failure through an event.
 function changeDisplay(run){
   const previous=nativeFull()
   return new Promise((resolve,reject)=>{
     const changes=['fullscreenchange','webkitfullscreenchange']
     const errors=['fullscreenerror','webkitfullscreenerror']
     let timer
     function finish(error){
       for(const type of changes)doc.removeEventListener(type,changed,true)
       for(const type of errors)doc.removeEventListener(type,failed,true)
       clearTimeout(timer)
       if(error)reject(error)
       else resolve(undefined)
     }
     function changed(){if(nativeFull()!==previous)finish(null)}
     function failed(){finish(new Error('Fullscreen request failed'))}
     for(const type of changes)doc.addEventListener(type,changed,true)
     for(const type of errors)doc.addEventListener(type,failed,true)
     timer=setTimeout(failed,3000)
     try{
       const result=run()
       if(result?.then){clearTimeout(timer);result.then(()=>finish(null),finish)}
       else changed()
     }catch(error){finish(error)}
   })
 }
 async function toggleDisplay(){
   if(nativeFull()){
     const prefixed=doc.webkitExitFullscreen||doc.webkitCancelFullScreen
     const exit=doc.fullscreenElement?doc.exitFullscreen||prefixed:prefixed||doc.exitFullscreen
     if(!exit)throw new Error('Fullscreen exit unavailable')
     return changeDisplay(()=>exit.call(doc))
   }
   if(installedGame||installedFull.matches)return
   if(standard()){
     try{return await changeDisplay(()=>root.requestFullscreen({navigationUI:'hide'}))}
     catch(error){
       // Retry only an incompatible argument, never a permission denial.
       if(isFull()||navigator.userActivation?.isActive===false||
         !['TypeError','NotSupportedError'].includes(error.name)||
         !/option|argument|parameter|navigationUI|dictionary/i.test(error.message))throw error
       return changeDisplay(()=>root.requestFullscreen())
     }
   }
   const enter=webkit()
   if(!enter)throw new Error('Fullscreen unavailable')
   return changeDisplay(()=>enter.call(root))
 }
 function fullscreen(){
   attempted=true
   // A second tap while the browser is still changing modes must not exit.
   pending??=toggleDisplay().finally(()=>{pending=null})
   return pending
 }
 function autoFull(event){
   if(attempted||blocked||!event.isTrusted||!handheld()||!supported()||isFull()||
     document.hidden||document.body.classList.contains('loading'))return
   const target=event.target
   if(!(target instanceof Element))return
   // A profile switch reloads the document, losing the original tap.
   if(event.type==='pointerup'){
     if(event.pointerType!=='touch'||!target.closest('body.riding #touch,body.riding>canvas'))return
   }else if(!target.closest('#home .launch button:not([data-a=settings],[data-a=newlife]),#home .filmCaption,#home .shortcuts button,#dash .next,#series :is([data-e=start],[data-e=launch],[data-e=village])'))return
   // Ask inside the play gesture, before loading the world. Respect manual exit.
   fullscreen().catch(()=>{/* Continue within the available viewport. */})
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
   button.hidden=!supported()||isFull()||!orientation?.lock
   // Rotating while reading the install steps must not cover the open dialog.
   if(panel.hasAttribute('open')||install?.hasAttribute('open'))return
   heading.textContent=t('أدر هاتفك أفقيًا','Turn your phone sideways')
   detail.textContent=button.hidden?t('فعّل التدوير التلقائي ثم أمسك الهاتف بالعرض.','Enable auto-rotate, then hold your phone horizontally.'):
     t('اضغط أي مكان وسنقلب شاشة هاتفك إلى الوضع الأفقي.','Tap anywhere and your phone screen will switch to landscape.')
   button.textContent=t('العب بالعرض','Play in landscape')
   if(panel.showModal)panel.showModal()
   else {panel.setAttribute('open','');heading.focus()}
   lock()
 }
 panel.oncancel=e=>e.preventDefault()
 panel.onclose=()=>{if(blocked)update()}
 install?.addEventListener('close',()=>{if(blocked)update()})
 // One tap anywhere turns an Android screen: fullscreen first, then the lock.
 panel.addEventListener('click',event=>{
   if(button.hidden||event.target instanceof Element&&event.target.closest('button,a'))return
   button.click()
 })
 button.onclick=async()=>{
   try{await fullscreen()}catch{
     if(page.hasAttribute('data-installable'))detail.textContent=t('اضغط «تثبيت اللعبة» وافتحها من أيقونتها، أو أدر الهاتف للعب هنا.','Tap “Install game” and open it from its icon, or rotate your phone to play here.')
   }
   update()
   if(blocked)heading.focus()
 }
 for(const type of ['click','pointerdown','pointermove','pointerup','keydown','wheel']){
   window.addEventListener(type,e=>{
     if(!blocked||e.target instanceof Node&&(panel.contains(e.target)||install?.contains(e.target)))return
     if(e.cancelable)e.preventDefault()
     e.stopImmediatePropagation()
   },{capture:true,passive:false})
 }
 function retryLock(event){
   if(!event.isTrusted||blocked||!handheld())return
   window.removeEventListener('click',retryLock,true)
   lock()
 }
 function displayChanged(){
   page.toggleAttribute('data-fullscreen',isFull())
   page.toggleAttribute('data-can-fullscreen',supported()&&(!installedFull.matches||nativeFull()))
   document.querySelector('header [data-a=full]')?.setAttribute('aria-pressed',String(isFull()))
   update()
   if(isFull())lock()
 }
 guardZoom(handheld)
 window.addEventListener('click',autoFull,true)
 window.addEventListener('pointerup',autoFull,true)
 window.addEventListener('click',retryLock,true)
 window.addEventListener('resize',update)
 window.addEventListener('orientationchange',update)
 window.addEventListener('focus',update)
 window.visualViewport?.addEventListener('resize',update)
 window.addEventListener('pageshow',()=>{displayChanged();if(!blocked&&!isFull())lock()})
 doc.addEventListener('fullscreenchange',displayChanged)
 doc.addEventListener('webkitfullscreenchange',displayChanged)
 installedFull.addEventListener?.('change',displayChanged)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();lock()}})
 orientation?.addEventListener?.('change',update)
 touch.addEventListener?.('change',update)
 portrait.addEventListener?.('change',update)
 displayChanged()
 document.documentElement.dataset.landscapeReady=''
 if(!blocked&&!isFull())lock()
 return {get blocked(){return blocked},fullscreen}
}
