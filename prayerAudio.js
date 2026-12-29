import adhanURL from './assets/adhan/adhan.mp3?url'

const historyKey='sandala.adhan.played.v1'
// Keep a small fallback for private windows where storage is unavailable.
let recent=[]
function played(){
 try{
   const ids=JSON.parse(localStorage.getItem(historyKey)||'[]')
   if(Array.isArray(ids))return [...new Set([...recent,...ids])]
 }catch{ /* Storage access may be denied. */ }
 return recent
}
function remember(id){
 recent=[...played().slice(-14),id]
 try{localStorage.setItem(historyKey,JSON.stringify(recent))}catch{ /* Session only. */ }
}

// The caller supplies a date + prayer ID from the village clock. The player
// never requests permission, schedules background alarms or retries on a timer.
/** @param {(playing:boolean,reason:string)=>void} onChange
 * @param {(()=>AudioContext)|null} sharedContext */
export function createPrayerAudio(onChange=()=>{},sharedContext=null){
 let ctx,volumeNode,unlocked=false,disposed=false,current=null
 const settings={enabled:false,paused:false,muted:false,volume:1}
 const allowed=()=>!disposed&&settings.enabled&&!settings.paused&&!settings.muted&&settings.volume>0

 // Call synchronously inside a trusted button/key handler. Do not download
 // or decode the recording just because the player interacted with the game.
 function unlock(){
   if(disposed)return
   unlocked=true
   if(!settings.enabled)return
   try{
     ctx??=sharedContext?sharedContext():new AudioContext({sampleRate:24000})
     if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{})
   }catch{ /* A denied context will be reported when the prayer is due. */ }
 }
 function release(item){
   if(!item.node)return
   item.node.onended=null
   item.node.stop()
   item.node.disconnect()
   item.node=null
 }
 function finish(reason){
   if(!current)return
   const item=current
   current=null
   item.abort.abort()
   release(item)
   onChange(false,reason)
 }
 function start(item){
   const node=ctx.createBufferSource()
   node.buffer=item.buffer
   node.connect(volumeNode)
   node.onended=()=>{if(current===item&&item.node===node)finish('ended')}
   item.node=node
   // Give the radio and game mixer a short lead to yield on onChange.
   item.started=ctx.currentTime+.055
   node.start(item.started,item.offset)
 }
 function update(patch){
   if(disposed)return
   const previous=settings.volume
   Object.assign(settings,patch)
   settings.volume=Math.min(1,Math.max(0,Number(settings.volume)||0))
   if(volumeNode&&previous!==settings.volume){
     volumeNode.gain.setTargetAtTime(settings.volume,ctx.currentTime,.018)
   }
   if(!current)return
   if(!settings.enabled||settings.muted||!settings.volume)return finish('stopped')
   if(settings.paused){
     if(!current.buffer)return finish('paused')
     if(current.node){
       current.offset+=Math.max(0,ctx.currentTime-current.started)
       release(current)
       onChange(false,'paused')
     }
   }else if(current.buffer&&!current.node){
     if(current.offset>=current.buffer.duration)return finish('ended')
     start(current)
     onChange(true,'playing')
   }
 }
 async function play(id){
   if(!id||current||!allowed()||played().includes(id))return false
   if(unlocked&&sharedContext)ctx??=sharedContext()
   if(!unlocked||!ctx||ctx.state!=='running'){
     onChange(false,'blocked')
     return false
   }
   const item=current={abort:new AbortController(),offset:0,node:null,buffer:null,started:0}
   // Fetch once per actual alert, without a Range request, so the same URL
   // works with the offline cache and the portable build's data URI.
   async function deliver(){
     if(current!==item||played().includes(id))return false
     const response=await fetch(adhanURL,{signal:item.abort.signal})
     if(!response.ok)throw new Error('Adhan unavailable')
     const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
     if(current!==item||!allowed()||played().includes(id))return false
     if(ctx.state!=='running'){finish('blocked');return false}
     if(!volumeNode){
       volumeNode=ctx.createGain()
       volumeNode.connect(ctx.destination)
     }
     volumeNode.gain.value=settings.volume
     item.buffer=buffer
     start(item)
     remember(id)
     onChange(true,'playing')
     return true
   }
   try{
     // Only one tab may start a given prayer. The storage marker survives
     // page reloads and is written only once playback has actually started.
     const started=navigator.locks?
       await navigator.locks.request(historyKey,{ifAvailable:true},lock=>lock?deliver():false):
       await deliver()
     if(!started&&current===item)current=null
     return started
   }catch{
     if(current===item)finish('error')
     return false
   }
 }
 function dispose(){
   if(disposed)return
   disposed=true
   finish('stopped')
   volumeNode?.disconnect()
   if(ctx&&!sharedContext)ctx.close().catch(()=>{})
 }
 return {unlock,update,play,stop:()=>finish('stopped'),get playing(){return !!current?.node},dispose}
}
