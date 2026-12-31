import {saveKey,readSave,readLife,writeSave} from './storage.js'

// Each tab stays bound to one slot even while another tab switches lives.
// Recreate the runtime on a switch so event closures never retain a different career.
export function profileSession(){
 let slot=1,launch=''
 try{
   const value=Number(sessionStorage.getItem('life.slot'))
   if([2,3,4].includes(value))slot=value
   launch=sessionStorage.getItem('life.launch')||''
   sessionStorage.removeItem('life.launch')
 }catch{ /* Private windows may have no storage. */ }
 const key=saveKey(slot)+'.road'
 function checkpoint(spot){
   try{
     if(spot&&[spot.x,spot.z,spot.a].every(Number.isFinite))localStorage.setItem(key,JSON.stringify(spot))
   }catch{ /* Optional location, never replace a save. */ }
 }
 function location(){
   try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}
 }
 function exists(n){
   const k=saveKey(n)
   return localStorage.getItem(k)!==null||localStorage.getItem(k+'.backup')!==null
 }
 function profiles(){
   return [1,2,3,4].map(n=>{
     const used=exists(n)
     const data=used?readSave({cash:500,owned:[0]},n):null
     return {n,used,cash:data?.cash,owned:data?Object.keys(data.market.units).length:0}
   })
 }
 function change(n,create,current){
   if(![1,2,3,4].includes(n)||n===slot||exists(n)===create)return false
   if(create){
     // Inherit accessibility, camera and audio preferences, never career data.
     const fresh=readLife({id:0,owned:[],items:[0,4],helmet:0,suit:4,meters:0,best:0},n)
     for(const key of ['lang','adaptive','graphics','quality','fov','camera','volume','lastVolume',
       'engineVolume','effectsVolume','haptics','shake','motionBlur','reduceMotion','sensitivity','padScale']){
       fresh[key]=current[key]
     }
     if(current.phone)fresh.phone.prefs={...current.phone.prefs}
     if(current.district)fresh.district={...current.district,visits:[],completed:false}
     if(!writeSave(fresh,n))return false
   }
   sessionStorage.setItem('life.launch',create?'entrance':'resume')
   sessionStorage.setItem('life.slot',String(n))
   return true
 }
 return {slot,launch,checkpoint,location,profiles,change}
}
