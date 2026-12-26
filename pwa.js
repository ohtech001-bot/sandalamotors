// Hosted builds only, preserving standalone file and development workflows.
if(import.meta.env.PROD&&!document.documentElement.hasAttribute('data-portable')&&window.isSecureContext&&/^https?:$/.test(location.protocol)
  &&'serviceWorker' in navigator){
  const report=status=>{document.documentElement.dataset.offline=status}
  async function install(){
    report('pending')
    try{
      const registration=await navigator.serviceWorker.register('./sw.js',{
        scope:'./',updateViaCache:'none'
      })
      // An existing active game remains usable while a new version downloads.
      if(registration.active){report('ready');return}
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
