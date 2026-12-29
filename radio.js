// Exact audio#live-audio-player source on the station's own website, checked
// 2026-12-29. This is a listener connection. Do not cache, relay or record it.
export const station=Object.freeze({
 name:'إذاعة القرآن الكريم – نابلس',
 website:'https://quran-radio.com/',
 stream:'https://quran-radio.org:8080/;?type=http&nocache=29'
})

const clamp=(value,fallback)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback
const delays=[1500,4000,9000]

/**
 * The phone and dashboard share this instance. Restoring a save grants no
 * permission to start playback in this tab. Only play() can do that.
 * @param {{preferences?:{radioEnabled?:boolean,radioVolume?:number,master?:number},
 *   onChange?:(state:{status:string,enabled:boolean,playing:boolean,volume:number,physicalVolume:boolean,attempt:number})=>void,
 *   context?:()=>AudioContext|null}} [options]
 */
export function createRadio({preferences={},onChange=()=>{},context=null}={}){
 let enabled=preferences.radioEnabled===true
 let status=enabled?'paused':'idle'
 let volume=clamp(preferences.radioVolume,.5),master=clamp(preferences.master,1)
 let media,source,gain,disposed=false,started=false,live=false,attempt=0,serial=0
 let signalled=false,previous=0,steady=0,retry,watchdog,physicalVolume=false
 const holds=new Set(),clean=[]
 const snapshot=()=>({status,enabled,playing:status==='playing',volume,physicalVolume,attempt})
 const permitted=()=>started&&!holds.size&&!disposed
 function change(next,force=false){
   if(disposed||status===next&&!force)return
   status=next
   onChange(snapshot())
 }
 function listen(target,type,fn){
   if(!target?.addEventListener)return
   target.addEventListener(type,fn)
   clean.push(()=>target.removeEventListener(type,fn))
 }
 function mix(){
   if(!media)return
   const level=master*volume
   media.muted=!level
   if(gain){
     const t=gain.context.currentTime
     gain.gain.setTargetAtTime(level,t,.025)
   }else if(!physicalVolume)media.volume=level
 }
 function release(){
   serial++
   clearTimeout(retry);clearTimeout(watchdog)
   live=false;signalled=false
   if(!media?.hasAttribute('src'))return
   media.pause()
   // Drop the transport and any buffered recitation. Returning opens at the
   // current broadcast position rather than playing audio from before Adhan.
   media.removeAttribute('src')
   media.load()
 }
 function stop(next){
   release();started=false;attempt=0
   change(next,true)
 }
 function failure(){
   if(!permitted()||!live)return
   release()
   if(attempt>=delays.length){stop('unavailable');return}
   retry=setTimeout(connect,delays[attempt++])
   change('retry',true)
 }
 function arm(){
   clearTimeout(watchdog)
   watchdog=setTimeout(failure,15000)
 }
 function progress(){
   if(!live||!signalled||media.paused||media.ended||media.readyState<2)return
   if(gain&&gain.context.state!=='running')return
   const now=media.currentTime
   if(!Number.isFinite(now)||now<=previous)return
   previous=now
   if(now-steady>15)attempt=0
   arm()
   change('playing')
 }
 function prepare(){
   media=new Audio()
   media.preload='none'
   // iOS may reserve element.volume for hardware keys. Only use Web Audio
   // where needed and with CORS. The station advertises ACAO * on its MP3.
   try{media.volume=.37;physicalVolume=Math.abs(media.volume-.37)>.01}catch{physicalVolume=true}
   if(physicalVolume&&context){
     try{
       const ctx=context()
       media.crossOrigin='anonymous'
       gain=ctx.createGain()
       gain.gain.value=master*volume
       gain.connect(ctx.destination)
       source=ctx.createMediaElementSource(media)
       source.connect(gain)
       physicalVolume=false
       // On a phone call the OS may suspend the graph while the element's
       // clock keeps advancing. Never show LIVE for this silent graph.
       listen(ctx,'statechange',()=>{
         if(live&&status==='playing'&&ctx.state!=='running')stop('paused')
       })
     }catch{
       gain?.disconnect();gain=null
     }
   }
   listen(media,'playing',()=>{
     if(!live||media.paused)return
     signalled=true
     steady=previous=media.currentTime||0
     change('buffering')
   })
   listen(media,'timeupdate',progress)
   listen(media,'waiting',()=>{
     if(!live||media.paused)return
     signalled=false;change('buffering')
   })
   listen(media,'stalled',()=>{
     if(live&&media.readyState<3)change('buffering')
   })
   listen(media,'pause',()=>{
     if(live&&media.paused&&!media.ended&&!media.error)stop('paused')
   })
   listen(media,'ended',failure)
   listen(media,'error',failure)
 }
 function connect(){
   if(!permitted())return
   release()
   if(globalThis.navigator?.onLine===false){change('unavailable');return}
   const id=serial
   function denied(error){
     if(id!==serial||!live)return
     if(error?.name==='NotAllowedError')stop('blocked')
     else failure()
   }
   try{
     if(!media)prepare()
     live=true
     mix()
     change('connecting',true)
     if(!permitted()||serial!==id)return
     media.src=station.stream
     arm()
     if(gain&&gain.context.state!=='running')gain.context.resume().catch(denied)
     Promise.resolve(media.play()).catch(denied)
   }catch(error){
     if(!live)stop('unavailable')
     else denied(error)
   }
 }
 function play(){
   if(disposed||live)return
   enabled=started=true;attempt=0
   if(holds.size)change('paused',true)
   else connect()
 }
 function pause(){
   if(disposed)return
   enabled=false
   stop('paused')
 }
 function interrupt(reason,on,resume=true){
   if(disposed)return
   if(on){
     if(holds.has(reason))return
     holds.add(reason)
     if(started){release();change('paused')}
   }else if(!holds.delete(reason))return
   if(!resume)started=false
   if(permitted())connect()
 }
 const doc=globalThis.document,win=globalThis.window
 if(doc?.hidden)holds.add('hidden')
 listen(doc,'visibilitychange',()=>interrupt('hidden',doc.hidden))
 listen(win,'pagehide',()=>interrupt('page',true))
 listen(win,'pageshow',()=>interrupt('page',false))
 listen(win,'offline',()=>{if(permitted()){release();change('unavailable')}})
 listen(win,'online',()=>{if(permitted()&&!live){attempt=0;connect()}})
 return {
   get state(){return snapshot()},
   play,pause,interrupt,
   setVolume(value){volume=clamp(value,volume);mix()},
   setMaster(value){master=clamp(value,master);mix()},
   dispose(){
     if(disposed)return
     disposed=true
     for(const fn of clean)fn()
     release();source?.disconnect();gain?.disconnect()
     media=source=gain=null;status='idle'
   }
 }
}
