// Player-local daily objectives, reset on Sandala's calendar day, not UTC.
import {villageTime} from '../villageTime.js'
export function dayGoals(store,now=Date.now()){
 const date=villageTime(now).date
 if(store.shift?.date!==date)store.shift={date,orders:0,safe:0,mission:0}
 const targets=[
   ['orders',2,'سلّم طلبين','Deliver two orders'],
   ['safe',1,'أنهِ توصيلًا آمنًا','Make a safe delivery'],
   ['mission',1,'أكمل مهمة في القرية','Finish a village mission']
 ]
 return targets.map(([key,max,ar,en])=>({key,max,ar,en,count:Math.min(max,Math.max(0,Number(store.shift[key])||0))}))
}
export function trackGoals(store,stats,now=Date.now()){
 const unlocked=[]
 for(const goal of dayGoals(store,now)){
   const n=Number(stats[goal.key]||0)
   if(n<=0||goal.count===goal.max)continue
   store.shift[goal.key]=Math.min(goal.max,n+goal.count)
   if(store.shift[goal.key]===goal.max)unlocked.push(goal)
 }
 return unlocked
}
