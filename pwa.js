import {settled} from './worldLoad.js'
const root=document.documentElement
const release=root.dataset.release
const hosted=import.meta.env.PROD&&release&&!root.hasAttribute('data-portable')&&/^https?:$/.test(location.protocol)
let registration,checking

// A non-navigation request also bypasses older, cache-first game workers.
// Do not depend on service worker support or on the large offline download.
async function publishedVersion(){
  if(navigator.onLine===false)return
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),20000)
  try{
    // Compete with neither a second copy of the HTML nor large model downloads.
    const response=await fetch('./release.txt',{cache:'no-store',mode:'same-origin',priority:'high',signal:controller.signal})
    if(response.ok)return (await response.text()).trim().match(/^[0-9a-f]{20}$/)?.[0]
  }catch{/* The saved game stays available offline. */}
  finally{clearTimeout(timer)}
}
export async function checkForUpdate(){
  if(!hosted)return 'unavailable'
  if(checking)return checking
  checking=publishedVersion().then(latest=>{
    const status=!latest?'unavailable':latest===release?'current':'ready'
    root.dataset.update=status
    if(status==='ready'){
      if(registration&&!registration.installing)registration.update().catch(()=>{})
      window.dispatchEvent(new Event('sandala-update'))
    }
    return status
  }).finally(()=>{checking=null})
  return checking
}
if(hosted){
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkForUpdate()})
  window.addEventListener('pageshow',e=>{if(e.persisted)checkForUpdate()})
  window.addEventListener('online',checkForUpdate)
  checkForUpdate()
}
if(hosted&&window.isSecureContext&&'serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',checkForUpdate)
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
    if(!navigator.serviceWorker.controller)await settled
    try{
      registration=await navigator.serviceWorker.register('./sw.js',{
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
