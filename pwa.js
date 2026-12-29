// Hosted builds only, preserving standalone file and development workflows.
if(import.meta.env.PROD&&!document.documentElement.hasAttribute('data-portable')&&window.isSecureContext&&/^https?:$/.test(location.protocol)
  &&'serviceWorker' in navigator){
  const report=status=>{document.documentElement.dataset.offline=status}
  // Look for a published version now and put a saved one in charge. The page
  // itself never reloads, so a race or a delivery isn't interrupted.
  function refresh(registration){
    // Repeat while it waits. A busy device can miss a single request.
    const activate=()=>{
      if(!registration.waiting)return
      registration.waiting.postMessage('activate')
      setTimeout(activate,3000)
    }
    activate()
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing
      worker?.addEventListener('statechange',()=>{if(worker.state==='installed')setTimeout(activate,1200)})
    })
    registration.update().catch(()=>{})
  }
  async function install(){
    report('pending')
    try{
      const registration=await navigator.serviceWorker.register('./sw.js',{
        scope:'./',updateViaCache:'none'
      })
      // An existing active game remains usable while a new version downloads.
      // The next visit or refresh opens the new one, see tools/offline.mjs.
      if(registration.active){report('ready');refresh(registration);return}
      const worker=registration.installing||registration.waiting
      if(!worker){report('unavailable');return}
      function check(){
        if(worker.state==='activated')report('ready')
        else if(worker.state==='redundant')report('unavailable')
      }
      worker.addEventListener('statechange',check)
      check()
    }catch{report('unavailable')}
  }
  if(document.readyState==='complete')install()
  else window.addEventListener('load',install,{once:true})
}
