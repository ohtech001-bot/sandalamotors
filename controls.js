// Translate physical inputs to the same bounded commands used by the physics
// solver. No sensor permissions or gamepad identifiers are stored.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const deadzone=(x,z)=>Math.sign(x)*clamp((Math.abs(x)-z)/(1-z),0,1)

function gamepad(){
  try{
    const pads=globalThis.navigator?.getGamepads?.()
    if(pads)for(const pad of pads)if(pad?.connected&&pad.mapping==='standard')return pad
  }catch{/* Embedded or restricted contexts can deny device input. */}
  return null
}
function button(pad,index){
  const b=pad?.buttons[index]
  return b?clamp(b.value??Number(b.pressed),0,1):0
}

// Only called by active ride handlers. Menus and form inputs retain their
// shortcuts. Some browsers reserve Ctrl+W even during gameplay.
export function guardRideKey(e){
  if(e.code.startsWith('Arrow')||e.code==='Space'||
    e.ctrlKey&&['KeyW','KeyA','KeyS','KeyD','KeyR','KeyC','KeyE','KeyM','KeyF','KeyQ'].includes(e.code)){
    e.preventDefault()
  }
}

export function createControls(save){
  const win=globalThis.window
  let angle,neutral,screenAngle,lastSample=0,active=false,disposed=false
  let finishRequest,permissionPending=false
  const drive={}
  const canOpen=()=>!!win?.DeviceOrientationEvent&&win.isSecureContext!==false&&!disposed
  const rotation=()=>(win?.screen?.orientation?.angle??win?.orientation??0)+
    (win?.document?.documentElement?.hasAttribute('data-clockwise')?90:0)
  function sample(e){
    if(!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return
    const next=rotation()
    const radians=next*Math.PI/180
    // Landscape rotates the steering axis to beta. Fold upside-down values
    // through sine so switching between landscape orientations is continuous.
    const beta=Math.asin(Math.sin(e.beta*Math.PI/180))*180/Math.PI
    angle=e.gamma*Math.cos(radians)+beta*Math.sin(radians)
    if(screenAngle!==next||neutral===undefined)neutral=angle
    screenAngle=next
    lastSample=performance.now()
    finishRequest?.(true)
  }
  function listen(){
    if(active)return
    win.addEventListener('deviceorientation',sample,{passive:true})
    active=true
  }
  function disableTilt(){
    if(active)win.removeEventListener('deviceorientation',sample)
    active=false
    neutral=angle=undefined
    finishRequest?.(false)
  }
  function calibrate(){
    if(!active||angle===undefined||rotation()!==screenAngle)return false
    neutral=angle
    return true
  }
  async function requestTilt(){
    if(!canOpen()||permissionPending)return false
    permissionPending=true
    try{
      const sensor=win.DeviceOrientationEvent
      if(typeof sensor.requestPermission==='function'&&await sensor.requestPermission()!=='granted')return false
      if(disposed)return false
      listen()
      if(angle!==undefined&&performance.now()-lastSample<600)return calibrate()
      return await new Promise(resolve=>{
        const timer=setTimeout(()=>finishRequest?.(false),2000)
        finishRequest=valid=>{
          clearTimeout(timer)
          finishRequest=undefined
          if(!valid)disableTilt()
          resolve(valid&&calibrate())
        }
      })
    }catch{
      disableTilt()
      return false
    }finally{permissionPending=false}
  }
  // A fresh permission prompt must always be tied to a deliberate tap.
  if(save.tilt&&canOpen()&&typeof win.DeviceOrientationEvent.requestPermission!=='function')listen()

  function read(keys={}){
    const pad=gamepad()
    const digital=+!!(keys.KeyA||keys.ArrowLeft)-+!!(keys.KeyD||keys.ArrowRight)
    const dpad=button(pad,14)-button(pad,15)
    const stick=-deadzone(pad?.axes[0]||0,.14)
    const tilt=save.tilt&&neutral!==undefined&&screenAngle===rotation()?
      deadzone((neutral-angle)/25,.095):0
    const sensitivity=clamp(save.sensitivity||1,.5,1.5)
    // A captured thumb on the walk pad also suppresses sensor steering at
    // its neutral point. It must be possible to walk straight on a tilted phone.
    const turn=digital||dpad||stick||(keys.walkPad?keys.walkTurn||0:tilt)
    drive.sensitivity=sensitivity
    // Change the stick response around its neutral point, retaining enough
    // steering travel for hairpins even at the lowest sensitivity.
    drive.turn=Math.sign(turn)*Math.abs(turn)**(1/sensitivity)
    const gas=Math.max(+!!(keys.KeyW||keys.ArrowUp),button(pad,0),deadzone(button(pad,7),.05),keys.walkForward||0)
    drive.brake=Math.max(+!!(keys.KeyS||keys.ArrowDown),button(pad,1),deadzone(button(pad,6),.05),keys.walkBack||0)
    drive.manualGas=gas
    drive.gas=drive.brake?0:save.autoGas?1:gas
    drive.reverse=!save.autoGas
    drive.drift=!!keys.Space
    drive.trick=!!(keys.ControlLeft||keys.ControlRight)||button(pad,3)>.5
    drive.boost=!!(keys.ShiftLeft||keys.ShiftRight)||button(pad,2)>.5
    drive.sprint=drive.boost||!!keys.Sprint
    drive.camera=button(pad,4)>.5
    drive.reset=button(pad,5)>.5
    drive.pause=button(pad,9)>.5
    return drive
  }
  function dispose(){disposed=true;disableTilt()}
  return {read,calibrate,requestTilt,disableTilt,dispose}
}
