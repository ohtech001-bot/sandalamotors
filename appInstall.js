// Shared by the game and the lightweight install page. No WebGL dependencies.
export function setupInstall(landing=false){
 const root=document.documentElement
 const hosted=landing||!!root.dataset.release
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const android=/Android/.test(navigator.userAgent)
 const mac=!apple&&/Mac/.test(navigator.platform)
 const t=(ar,en)=>root.lang==='en'?en:ar
 const appMode=matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
 const standalone=()=>root.hasAttribute('data-iphone-game')||navigator.standalone===true||appMode.matches||
   (matchMedia('(display-mode: fullscreen)').matches&&new URL(location.href).searchParams.get('source')==='app')
 // Some home screen launchers restore the URL the player bookmarked.
 if(landing&&standalone()){location.replace('./?source=app');return}
 const dialog=landing?null:document.createElement('dialog')
 const view=dialog||document.createElement('main')
 view.id='appInstall'
 view.setAttribute('aria-labelledby','installHeading')
 document.body.append(view)
 const pending=()=>!!window.sandalaPrompt&&!window.sandalaAdded&&!standalone()
 let trying=false
 function sync(){
   const installed=standalone()||window.sandalaAdded===true
   root.toggleAttribute('data-installed',installed)
   root.toggleAttribute('data-installable',hosted&&!installed)
   document.querySelectorAll('button[data-install]').forEach(button=>button.toggleAttribute('hidden',!hosted||installed))
   const confirm=/** @type {HTMLButtonElement} */(view.querySelector('.install-now'))
   if(confirm)confirm.hidden=!pending()
 }
 function guide(full=false,message=''){
   const installed=standalone()||window.sandalaAdded===true
   const heading=full?t('اللعب بملء الشاشة','Full-screen play'):t('تثبيت اللعبة','Install game')
   const share='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V2m-5 5 5-5 5 5M7 10H4v12h16V10h-3"/></svg>'
   let steps
   if(!hosted){
     steps=[t('افتح رابط اللعبة في المتصفح لتثبيتها. لا يمكن تثبيت الملف المحلي.','Open the hosted game to install it. Local files cannot be installed.')]
   }else if(installed){
     steps=[t('افتح صندلة من أيقونة التطبيق على جهازك.','Open Sandala from the app icon on your device.')]
   }else if(apple){
     steps=[
       t('افتح هذه الصفحة في Safari واضغط «مشاركة» ','Open this page in Safari and tap Share ')+share,
       t('اختر «إضافة إلى الشاشة الرئيسية». إن لم تجدها، اضغط «تعديل الإجراءات».','Choose Add to Home Screen. If missing, tap Edit Actions.'),
       t('فعّل «فتح كتطبيق ويب» إن ظهر، ثم اضغط «إضافة».','Enable Open as Web App if shown, then tap Add.'),
       /iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='iPhone'?
       t('افتح صندلة من أيقونتها. ستظهر اللعبة أفقيًا تلقائيًا.','Launch Sandala from its icon. The game opens in landscape automatically.'):
       t('افتح صندلة من أيقونتها وأدر الجهاز أفقيًا.','Launch Sandala from its icon and turn your device sideways.')]
   }else if(android){
     steps=[t('افتح الصفحة في Chrome واضغط قائمة ⋮.','Open this page in Chrome and tap the ⋮ menu.'),
       t('اختر «إضافة إلى الشاشة الرئيسية» ثم «تثبيت».','Choose Add to Home screen and then Install.'),
       t('افتح صندلة من أيقونتها بالوضع الأفقي.','Open Sandala from its icon in landscape.')]
   }else if(mac&&/Safari/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg/.test(navigator.userAgent)){
     steps=[t('افتح قائمة «ملف» في Safari واختر «إضافة إلى شريط الأيقونات».','In Safari, choose File → Add to Dock.'),
       t('اضغط «إضافة» ثم شغّل صندلة من شريط الأيقونات.','Click Add and launch Sandala from the Dock.')]
   }else{
     steps=[t('افتح هذه الصفحة في Chrome أو Edge.','Open this page in Chrome or Edge.'),
       t('اضغط أيقونة التثبيت في شريط العنوان أو اختر «تثبيت التطبيق» من قائمة المتصفح.','Click the install icon in the address bar or choose Install app from the browser menu.'),
       t('أكّد التثبيت وافتح صندلة من تطبيقات الجهاز. اختر اختصار سطح المكتب إن ظهر.','Confirm and launch Sandala from your apps. Select a desktop shortcut if offered.')]
   }
   const hint=apple||android?t('افتح اللعبة من الشاشة الرئيسية لتلعب دون شريط المتصفح.','Launch from your Home Screen to play without the browser toolbar.'):
     mac?t('جرّب زر ملء الشاشة الأخضر أعلى النافذة.','Try the green full-screen control at the top of the window.'):
     t('جرّب مفتاح F11 لملء نافذة المتصفح أو ثبّت التطبيق.','Try F11 for browser fullscreen or install the app.')
   view.innerHTML='<div class="install-id">'+(hosted?'<img width="54" height="54" src="./sandala-192.png" alt="">':'')+
     '<div><bdi dir="ltr">Sandala Life</bdi><h2 id="installHeading">'+heading+'</h2></div>'+
     (landing?'':'<button type="button" class="install-close" aria-label="'+t('إغلاق','Close')+'">×</button>')+'</div>'+
     (full?'<p class="install-hint">'+hint+'</p>':'')+
     '<ol>'+steps.map(step=>'<li>'+step+'</li>').join('')+'</ol>'+
     '<p role="status">'+message+'</p><div class="install-actions">'+
     '<button type="button" class="install-now" hidden>'+t('تثبيت الآن','Install now')+'</button>'+
     (landing?'<a href="./play.html">'+t('افتح اللعبة','Play game')+'</a>':'')+'</div>'
   sync()
   view.querySelector('.install-now').addEventListener('click',promptInstall)
   if(dialog){
     view.querySelector('.install-close').addEventListener('click',()=>dialog.close())
     if(!dialog.open)dialog.showModal()
   }
 }
 async function promptInstall(){
   if(trying)return
   if(!pending()){guide();return}
   // This event is single-use. Call prompt before yielding the user gesture.
   const event=window.sandalaPrompt
   window.sandalaPrompt=null
   trying=true
   sync()
   try{
     const result=await event.prompt()
     const choice=result||await event.userChoice
     if(window.sandalaAdded)return
     if(choice?.outcome==='accepted'){
       guide(false,t('تم قبول الطلب. انتظر ظهور أيقونة صندلة.','Request accepted. Wait for the Sandala icon.'))
     }else guide(false,t('يمكنك التثبيت لاحقًا من قائمة المتصفح.','You can install later from the browser menu.'))
   }catch{guide(false,t('اتبع خطوات التثبيت من قائمة المتصفح.','Use the installation steps in the browser menu.'))}
   finally{trying=false}
 }
 window.addEventListener('beforeinstallprompt',sync)
 window.addEventListener('appinstalled',()=>{
   sync()
   if(landing||dialog?.open)guide(false,t('اكتمل التثبيت.','Installation complete.'))
 })
 appMode.addEventListener?.('change',sync)
 document.addEventListener('click',e=>{
   if(e.target instanceof Element&&e.target.closest('[data-install]'))promptInstall()
 })
 sync()
 if(landing){
   guide()
   if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
 }
 return {get open(){return dialog?.open},fullscreenHelp:()=>guide(true)}
}
