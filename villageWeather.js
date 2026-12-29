import {VILLAGE_LAT,VILLAGE_LON} from './villageTime.js'

// Fixed village forecast grid. Never request the player's location.
export const weatherURL='https://api.open-meteo.com/v1/forecast?latitude='+VILLAGE_LAT+
 '&longitude='+VILLAGE_LON+'&current=temperature_2m,weather_code,precipitation,cloud_cover,wind_speed_10m&timeformat=unixtime'
const key='sandala.weather.v1',minute=60000,interval=15*minute
const validCodes=new Set([0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99])

export function readWeather(c,now=Date.now()){
 if(!c||![c.time,c.temperature_2m,c.weather_code,c.precipitation,c.cloud_cover,c.wind_speed_10m].every(Number.isFinite))return null
 const {time,temperature_2m:temp,weather_code:code,precipitation:mm,cloud_cover:cover,wind_speed_10m:wind}=c
 const at=time*1000,age=now-at
 if(age< -5*minute||age>2*60*minute||temp< -50||temp>65||!validCodes.has(code)||
    cover<0||cover>100||wind<0||wind>400||mm<0)return null
 const kind=code>=95?'storm':(code>=71&&code<=77)||code===85||code===86?'snow':
   code>=51||mm>0?'rain':code===45||code===48?'fog':code>=2||cover>=50?'cloudy':'clear'
 // The asphalt, visor and ambience share the existing wet surface simulation.
 const weather=kind==='storm'||kind==='snow'?'rain':kind
 return {at,temp,wind,mm,cover,weather,kind}
}

export function villageWeather(onChange){
 let current=null,pending=null,failed=false,next=0,disposed=false
 try{
   const saved=JSON.parse(localStorage.getItem(key)||'null')
   if(readWeather(saved,Date.now()))current=saved
 }catch{ /* Browser storage is optional. */ }

 async function refresh(){
   if(disposed||pending)return
   if(navigator.onLine===false){failed=true;next=Date.now()+minute;return}
   const controller=new AbortController()
   pending=controller
   const timer=setTimeout(()=>controller.abort(),20000)
   try{
     const response=await fetch(weatherURL,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
     if(!response.ok)throw Error('Weather service unavailable')
     const data=(await response.json()).current,now=Date.now()
     if(disposed)return
     if(!readWeather(data,now)||Math.abs(now-data.time*1000)>30*minute)throw Error('Outdated conditions')
     current=data
     failed=false
     next=now+interval
     try{localStorage.setItem(key,JSON.stringify(current))}catch{ /* Session only. */ }
   }catch(err){
     if(!disposed&&import.meta.env?.DEV)console.warn('Forecast unavailable',err)
     failed=true;next=Date.now()+(controller.signal.aborted?15000:3*minute)
   }finally{
     clearTimeout(timer)
     pending=null
     if(!disposed)onChange()
   }
 }
 return {
   sample(now,enabled){
     if(!enabled)return {status:'manual',reading:null}
     if(now>=next||next-now>interval)void refresh()
     const reading=readWeather(current,now)
     const status=reading?(failed||!next||now-reading.at>30*minute||navigator.onLine===false?'saved':'live'):
       pending?'loading':'offline'
     return {status,reading}
   },
   retry(){next=0;onChange()},
   dispose(){disposed=true;pending?.abort()}
 }
}
