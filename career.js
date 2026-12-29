import {transfer} from './phoneData.js'
import {bikes} from './data.js'
export const cups=[
 {ar:'الناشئون',en:'Rookie',tracks:[0,2],difficulty:0,target:10},
 {ar:'الهواة',en:'Club',tracks:[1,3],difficulty:1,target:12},
 {ar:'المتقدمون',en:'Expert',tracks:[3,4],difficulty:1,target:14},
 {ar:'المحترفون',en:'Pro',tracks:[4,5],difficulty:2,target:16}
]
// A second, independent path through the career. Fixed layouts and weather
// make retries comparable. Earned stars survive upgrades and slower finishes.
export const stages=[
 {track:0,edition:2,weather:'cycle',difficulty:0,laps:1,ar:'الانطلاقة',en:'First light'},
 {track:1,edition:1,weather:'clear',difficulty:0,laps:1,ar:'خطّ القمة',en:'Ridgeline'},
 {track:2,edition:0,weather:'clear',difficulty:1,laps:1,ar:'عبور الرمال',en:'Sand crossing'},
 {track:3,edition:4,weather:'rain',difficulty:1,laps:1,ar:'مطر الأرز',en:'Cedar rain'},
 {track:5,edition:5,weather:'snow',difficulty:2,laps:1,ar:'فوق الجليد',en:'Ice run'},
 {track:4,edition:6,weather:'night',difficulty:2,laps:2,ar:'نهائي المدينة',en:'City final'}
]
export const stageOpen=(c,i)=>Number.isInteger(i)&&!!stages[i]&&(i===0||c.stars[i-1]>0)
/** @type {Array<[string, string, (career: any) => boolean]>} */
export const badges=[
 ['أول لفة','First lap',c=>c.laps>=1],
 ['بلا اصطدام','Clean race',c=>c.clean>=1],
 ['صدارة السباق','Race winner',c=>c.wins>=1],
 ['خمس ثوانٍ في الهواء','5 s in the air',c=>c.air>=5],
 ['ثلاث بوابات ذهبية','3 gold gates',c=>c.gold>=3],
 ['ثلاث لفات ضد الساعة','3 time trials',c=>c.trials>=3],
 ['بطل صندلة','Sandala champion',c=>c.trophies.length===4]
]
export const points=(c,i)=>c.rounds[i*2]+c.rounds[i*2+1]
export const trialKey=(track,config)=>[track.id,config.weather,+!!config.simulation,+!!config.assist].join('-')
const validKey=/^[0-6]-(?:rain|clear|night|snow|cycle)-[01]-[01]$/
const number=v=>Number.isFinite(v)&&v>=0&&v<1e10?v:0
const validFrame=f=>Array.isArray(f)&&f.length===7&&f.every(v=>Number.isInteger(v)&&Math.abs(v)<1e6)
export function loadCareer(save){
 const raw=save.career||{},c={records:{},fastest:{},ghosts:{},trophies:[],rounds:[],stars:[],day:''}
 for(let i=0;i<stages.length;i++){
   const value=raw.stars?.[i]
   c.stars.push(stageOpen(c,i)&&[1,2,3].includes(value)?value:0)
 }
 for(const key of ['xp','laps','wins','races','trials','clean','air','gold','stunt','endless','days','escapes'])c[key]=number(raw[key])
 if(/^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.day))c.day=raw.day
 for(let j=0;j<8;j++)c.rounds.push([5,6,8,10].includes(raw.rounds?.[j])?raw.rounds[j]:0)
 for(let i=0;i<cups.length;i++){
   if(!c.rounds[2*i]||!c.rounds[2*i+1]||points(c,i)<cups[i].target)break
   c.trophies.push(i+1)
 }
 for(const [k,v] of Object.entries(raw.records||{}))if(validKey.test(k)&&number(v))c.records[k]=v
 for(const [k,v] of Object.entries(raw.fastest||{}))if(validKey.test(k)&&number(v))c.fastest[k]=v
 for(const [k,tape] of Object.entries(raw.ghosts||{})){
   if(c.records[k]&&Array.isArray(tape)&&tape.length&&tape.length<=2000&&tape.every(validFrame))c.ghosts[k]=tape
 }
 save.career=c
}
export function daily(now=new Date()){
 const date=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-')
 const index=now.getDate()%3
 return {date,index,ar:['أكمل لفة دون استعادة','أكمل لفة بلا اصطدام','اجمع ثانية في الهواء'][index],
   en:['Finish a lap without resetting','Finish a clean lap','Spend 1 s in the air'][index]}
}
export function score(run){
 return Math.floor(run.score+(run.config.mode==='endless'?Math.max(0,run.player.s):0))
}
export function settle(run,save,now=new Date()){
 if(!run.done||run.result)return run.result
 const {config,player,track}=run,{mode}=config,c=save.career
 const place=run.position-1,isRace=mode==='quick'||mode==='career',challenge=daily(now)
 const before=badges.map(b=>b[2](c))
 const result={coins:0,xp:0,achieved:[],newRecord:false}
 const stage=stages[config.stage]
 if(config.stage!=null&&(!stageOpen(c,config.stage)||mode!=='quick'||track.id!==stage.track||
    track.edition!==stage.edition||config.laps!==stage.laps||config.weather!==stage.weather||
    config.difficulty!==stage.difficulty))return run.result=result
 if(mode==='friends'||mode==='chase'&&(run.caught||player.finish==null))return run.result=result
 const valid=run.laps.length||run.player.gates>0
 if(!valid||(isRace||mode==='time')&&(player.finish==null||run.laps.length<config.laps))return run.result=result
 const clean=run.laps.length>0&&!run.collisions&&!run.resets
 c.laps+=run.laps.length
 c.air+=run.air
 c.gold+=run.bonus
 if(clean)c.clean++
 save.meters+=player.distance
 if(isRace){
   c.races++
   c.wins+=Number(!place)
   const key=trialKey(track,config)
   if(!track.edition&&run.bestLap<(c.fastest[key]||Infinity))c.fastest[key]=run.bestLap
   result.coins=[400,300,220,150][place]
   if(stage){
     const stars=place===0&&clean?3:place<2?2:1
     const gain=Math.max(0,stars-c.stars[config.stage])
     c.stars[config.stage]+=gain
     result.stars=stars
     result.starCoins=gain*60
     result.coins+=result.starCoins
   }
 }else if(mode==='chase'){
   c.escapes=(c.escapes||0)+1
   result.coins=220+90*config.difficulty
 }else if(mode==='stunt'||mode==='endless'){
   result.newRecord=score(run)>c[mode]
   c[mode]=Math.max(c[mode],score(run))
   result.coins=Math.min(450,Math.floor(score(run)/7))
 }else result.coins=mode==='time'?130:Math.min(300,Math.floor(player.distance/50))
 if(mode==='time'){
   c.trials++
   const k=trialKey(track,config)
   if(run.bestLap<(c.records[k]||Infinity)){
     result.newRecord=true
     c.records[k]=run.bestLap
     // Keep only a recent ghost for each venue. All best times persist.
     for(const old in c.ghosts)if(old.startsWith(track.id+'-'))delete c.ghosts[old]
     if(run.time<200)c.ghosts[k]=run.history
   }
 }
 if(mode==='career'){
   const i=config.cup,chapter=cups[i],round=chapter.tracks.indexOf(track.id)
   if(i<=c.trophies.length&&round!==-1){
     const id=i*2+round
     result.points=[10,8,6,5][place]
     c.rounds[id]=Math.max(c.rounds[id],result.points)
     if(i===c.trophies.length&&c.rounds[i*2]&&c.rounds[i*2+1]&&points(c,i)>=chapter.target){
       c.trophies.push(i+1)
       result.bike=bikes.findIndex(b=>b.unlock===i+1)
       if(!save.owned.includes(result.bike))save.owned.push(result.bike)
       if(!i&&!save.items.includes(8))save.items.push(8)
       result.coins+=200
     }
   }
 }
 if(c.day!==challenge.date&&[run.laps.length&&!run.resets,clean,run.air>=1][challenge.index]){
   c.day=challenge.date;c.days++;result.daily=true;result.coins+=100
 }
 badges.forEach((b,i)=>{if(!before[i]&&b[2](c))result.achieved.push(i)})
 result.xp=Math.min(500,Math.round(player.gates*5+run.air*5+run.bonus*8+(isRace?80-place*20:0)+(clean?30:0)))
 result.coins+=result.achieved.length*35
 c.xp+=result.xp;transfer(save,result.coins,'race')
 return run.result=result
}
