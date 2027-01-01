// Included inline in hosted builds. iPhone and iPad offer no orientation lock
// to the web, so the game always opens in landscape: from its icon and in a
// Safari tab, even when the device's own rotation is locked. A real landscape viewport keeps dialogs, WebGL,
// media queries and touch coordinates in the same coordinate system.
;(()=>{
 const root=document.documentElement
 if(window!==window.top){
   if(window.frameElement?.id==='sandalaLandscape'){
     // A browser tab can still be installed and go fullscreen.
     root.dataset.iphoneGame=window.parent.document.documentElement.hasAttribute('data-installed')?'':'tab'
     window.frameElement.dispatchEvent(new Event('sandala-viewport'))
   }
   return
 }
 const phone=/iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='iPhone'
 // iPadOS asks for desktop pages and then calls itself a Mac with a touch screen.
 const pad=/iPad/.test(navigator.userAgent)||navigator.platform==='iPad'||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||
   (matchMedia('(display-mode: fullscreen)').matches&&new URL(location.href).searchParams.get('source')==='app')
 if(!phone&&!pad)return
 root.dataset.iphoneShell=''
 root.dataset.landscapeReady=''
 if(installed)root.dataset.installed=''
 const style=document.createElement('style')
 style.textContent=`
   html[data-iphone-shell],html[data-iphone-shell] body{margin:0;background:#091221;overflow:hidden;touch-action:none}
   html[data-iphone-shell] body>:not(#sandalaLandscape){display:none!important}
   #sandalaLandscape{
     position:fixed;top:0;left:0;width:100%;height:100%;display:block;
     border:0;direction:ltr;transform-origin:0 0;color-scheme:dark;
     --top:env(safe-area-inset-top,0px);--bottom:env(safe-area-inset-bottom,0px);
     --left:env(safe-area-inset-left,0px);--right:env(safe-area-inset-right,0px)
   }
   @media(orientation:portrait){
     #sandalaLandscape{left:100%;width:100vh;width:100dvh;height:100vw;height:100dvw;transform:rotate(90deg)}
   }`
 document.head.append(style)
 // Prefer a native lock if available. Rendering never waits for permission.
 const lock=async()=>{
   if(document.hidden||!screen.orientation?.lock)return
   try{await screen.orientation.lock('landscape')}catch{/* CSS handles locked portrait. */}
 }
 lock()
 document.addEventListener('DOMContentLoaded',()=>{
   const frame=document.createElement('iframe')
   frame.id='sandalaLandscape'
   frame.title='صندلة | Sandala Life'
   frame.allow='autoplay; accelerometer; gyroscope; fullscreen'
   const url=new URL(location.href)
   url.searchParams.set('view','landscape')
   frame.src=url.href
   const portrait=matchMedia('(orientation: portrait)')
   function sync(){
     const game=frame.contentDocument?.documentElement
     if(!game?.hasAttribute('data-iphone-game'))return
     const rotated=portrait.matches
     const previous=game.hasAttribute('data-clockwise')
     game.toggleAttribute('data-clockwise',rotated)
     // iOS reports safe areas on the outer viewport. After clockwise rotation,
     // the top cutout is at the game's left and the home indicator at its right.
     const css=getComputedStyle(frame)
     const sides=['top','right','bottom','left']
     for(const [i,side] of sides.entries()){
       const source=sides[(i+Number(rotated))%4]
       const value=css.getPropertyValue('--'+source).trim()||'0px'
       // Older iPhones can return zero even with the status bar overlaid.
       const inset=installed&&rotated&&source==='top'&&parseFloat(value)<22? '22px':value
       game.style.setProperty('--game-safe-'+side,inset)
     }
     if(previous!==rotated)frame.contentWindow.dispatchEvent(new Event('sandala-rotate'))
   }
   frame.addEventListener('sandala-viewport',sync)
   frame.addEventListener('load',()=>{
     sync()
     const child=frame.contentWindow
     // A first user gesture is required by some implementations. Ask from
     // the top-level context so the OS can orient its own UI when permitted.
     async function requestNative(){
       // In a tab the game's own fullscreen control asks for the whole page.
       if(!installed||!portrait.matches)return
       if(document.fullscreenEnabled&&!document.fullscreenElement&&root.requestFullscreen){
         try{await root.requestFullscreen({navigationUI:'hide'})}catch{/* Standalone viewport is still available. */}
       }
       await lock()
       sync()
     }
     child.addEventListener('click',requestNative,{capture:true,once:true})
   })
   document.addEventListener('fullscreenchange',sync)
   portrait.addEventListener?.('change',sync)
   window.addEventListener('resize',sync)
   window.visualViewport?.addEventListener('resize',sync)
   window.addEventListener('pageshow',sync)
   document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();lock()}})
   document.body.replaceChildren(frame)
 },{once:true})
})()
