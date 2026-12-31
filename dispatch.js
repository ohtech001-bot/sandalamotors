import {transfer} from './phoneData.js'
// Orders are local game missions. Only completed runs enter the save file.
// Each leg uses the world's navigator, including one-way streets and bends.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const handoffRadius=4.5
export const handoffSpeed=5/3.6

// Prices are per order, including the entire safety bonus. Neither a cargo
// multiplier nor an unusually long detour can turn a meal into a freight rate.
export function deliveryFare(tier,meters,account,vehicle){
 if(tier===2)return {base:90,tip:0}
 const mode=account?.market?.difficulty
 const ease=mode==='casual'?2:mode==='balanced'?1:0
 const cargo=vehicle?.shape==='van'?2:vehicle?.kind==='car'?1:0
 const tip=4
 const base=Math.min(50-tip,30+Math.min(9,Math.floor(meters/95))+tier*4+ease+cargo)
 return {base,tip}
}

export function makeOffers({start,shops,destinations,route,round=0,walking=false,vehicle=null,account=null}){
 const options=[]
 const paths=new Map()
 function trace(from,to){
   const key=(from.id??'$')+'>'+to.id
   if(!paths.has(key))paths.set(key,route(from.stop||from,to.stop))
   return paths.get(key)
 }
 const stores=shops.map(shop=>({shop,path:trace(start,shop)}))
   .filter(s=>s.path).sort((a,b)=>a.path.meters-b.path.meters)
 if(!stores.length)return options
 const taken=new Set()
 for(let tier=0;tier<3;tier++){
   const index=tier===0?0:stores.length<2?0:1+(round*2+tier-1)%(stores.length-1)
   const {shop,path}=stores[index]
   const legs=[]
   const pickup=gap(start,shop.stop)>handoffRadius
   if(pickup)legs.push({site:shop,path,pickup:true})
   let from=shop
   for(let i=0;i<(tier===2?2:1);i++){
     const candidates=destinations.filter(s=>(!s.kind||s.kind==='home'&&s.building&&s.receiver)&&
       s!==shop&&!legs.some(l=>l.site===s)&&
       gap(from.stop,s.stop)>85&&(i>0||gap(start,s.stop)>40))
       .map(site=>({site,path:trace(from,site),pickup:false}))
       .filter(s=>s.path&&Number.isFinite(s.path.meters)&&s.path.meters>=85)
       .sort((a,b)=>a.path.meters-b.path.meters)
     if(!candidates.length)break
     const fresh=candidates.filter(s=>!taken.has(s.site.id))
     const group=fresh.length?fresh:candidates
     const pick=group[tier===0?round%Math.min(2,group.length):
       tier===1?Math.floor(group.length*.55):Math.floor(group.length*.38)]
     taken.add(pick.site.id)
     legs.push(pick);from=pick.site
   }
   if(legs.length!==(pickup?1:0)+(tier===2?2:1))continue
   const meters=Math.round(legs.reduce((sum,leg)=>sum+leg.path.meters,0))
   const van=vehicle?.shape==='van',car=vehicle?.kind==='car'
   const bicycle=vehicle?.kind==='cycle',scooter=vehicle?.category?.includes('scooter')
   const farm=['nursery','produce'].includes(shop.id)
   const contract=account?.market?.company&&tier===2&&car
   const cruise=walking?1.65:bicycle?4.25:7
   const limit=Math.ceil((24+legs.length*14+meters/cruise)/5)*5
   const {base,tip}=deliveryFare(tier,meters,account,vehicle)
   const jobType=contract?'contract':farm?'farm':van?'freight':car?'car':walking?'walk':bicycle?'cycle':scooter?'scooter':'moto'
   options.push({shop,walking,tier,legs,meters,limit,base,tip,jobType:account?jobType:undefined})
 }
 return options
}
export function startOrder(offer){
 return {offer,index:0,remaining:offer.limit,finished:false}
}
// The quoted fare is fixed at acceptance. The order map and remaining
// distance should follow the actual rider after a detour or a handover.
export function currentTrip(job,route){
 const legs=job.offer.legs.slice(job.index)
 if(!legs.length)return {legs,meters:0}
 if(route)legs[0]={...legs[0],path:route}
 const meters=legs.reduce((sum,leg)=>sum+leg.path.meters,0)
 return {legs,meters}
}
export function tipNow(job){
 if(job.unsafe)return 0
 if(job.offer.jobType)return job.offer.tip
 return Math.round(job.offer.tip*Math.max(0,Math.min(1,job.remaining/(job.offer.limit*.4))))
}
export function tickOrder(job,dt,rider,canHandOver=true){
 if(job.finished)return null
 if(Math.abs(rider.v)>50/3.6)job.unsafe=true
 job.remaining=Math.max(0,job.remaining-Math.max(0,dt))
 if(!job.remaining){
   job.finished=true
   return {type:'expired',paid:0,tip:0}
 }
 const leg=job.offer.legs[job.index]
 if(!canHandOver||rider.airborne||Math.abs(rider.v)>handoffSpeed||gap(rider,leg.site.stop)>handoffRadius)return null
 job.index++
 if(job.index<job.offer.legs.length)return {type:leg.pickup?'collected':'next',paid:0,tip:0}
 job.finished=true
 const tip=tipNow(job)
 return {type:'delivered',paid:job.offer.base+tip,tip,safe:!job.unsafe}
}
export function completeOrder(save,result){
 if(save.market&&result?.type==='expired')save.market.clean=0
 if(result?.type!=='delivered')return
 if(save.market)save.market.clean=(result.safe??!!result.tip)?save.market.clean+1:0
 transfer(save,result.paid,'delivery')
 save.courier.count++
 save.courier.coins+=result.paid
 save.courier.tips+=result.tip
}
export function clockText(seconds){
 const n=Math.ceil(Math.max(0,seconds))
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}
