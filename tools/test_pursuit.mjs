import {test} from 'node:test'
import assert from 'node:assert/strict'
import {circuit} from '../circuits.js'
import {startRun,stepRun,replayAt,resetRider} from '../competition.js'
import {loadCareer,settle} from '../career.js'

function begin(id=4,mode='chase'){
 const save={owned:[0],cash:10,meters:0,items:[0,4]}
 loadCareer(save)
 const run=startRun(circuit(id),{mode,id:0,laps:1,assist:true,simulation:false,
  difficulty:0,weather:id===4?'rain':'cycle'},save)
 return {save,run}
}
function play(run,control){
 let maxPressure=0
 for(let i=0;!run.done&&i<12500;i++){
   stepRun(run,{gas:0,brake:0,turn:0,...control(run)})
   maxPressure=Math.max(maxPressure,run.pressure)
   run.events.length=0
 }
 assert.ok(run.done)
 return maxPressure
}
test('Patrol starts behind, catches an idle rider, replay retains positions, no award',()=>{
 const {save,run}=begin()
 assert.equal(run.racers.length,3)
 assert.ok(run.racers.slice(1).every(p=>p.s<0))
 assert.equal(play(run,()=>({})),1)
 assert.ok(run.caught&&run.nearest<7&&run.time<9)
 assert.equal(run.moment.kind,'close')
 run.watchMoment=true
 const initial=replayAt(run,run.moment.start,1)
 const final=replayAt(run,run.moment.end,1)
 assert.ok(initial.s<final.s&&final.s<=0)
 assert.equal(settle(run,save).coins,0)
 assert.equal(save.cash,10)
 assert.equal(save.career.escapes,0)
})
test('Completing the pursuit requires all gates. Reset cannot erase the capture meter',()=>{
 for(const id of [0,2,4]){
   const {save,run}=begin(id)
   play(run,r=>({gas:1,boost:r.nearest<10}))
   assert.ok(!run.caught&&run.player.finish&&run.player.gates===12)
   const result=settle(run,save)
   assert.ok(result.coins>=220)
   assert.equal(settle(run,save),result)
   loadCareer(save)
   assert.equal(save.career.escapes,1)
   assert.equal(save.career.races,0)
 }
 const {run}=begin()
 while(!run.done&&run.pressure<.25)stepRun(run,{gas:0,brake:0,turn:0})
 const before=run.pressure
 resetRider(run)
 assert.equal(run.pressure,before)
})
test('A highlight survives beyond the rolling replay and cycle-weather ghosts survive a reload',()=>{
 const {save,run}=begin(2,'time')
 play(run,()=>({gas:1}))
 const m=run.moment
 assert.equal(m.kind,'jump')
 assert.ok(m.frames.length<=251&&m.frames.length>=180)
 assert.ok(m.end-m.start>3)
 run.watchMoment=true
 assert.ok(replayAt(run,m.center-.35).airHeight>.12)
 settle(run,save)
 loadCareer(save)
 assert.ok(save.career.ghosts['2-cycle-0-1'].length>100)
})
test('Race opponents choose passing lanes and make recoverable errors',()=>{
 const {run}=begin(0,'quick')
 const mistakes=new Set(),lanes=new Set()
 play(run,()=>{
   for(const bot of run.racers.slice(1)){
     if(bot.mistake)mistakes.add(bot.grid)
     if(Math.abs(bot.lane)>2.4)lanes.add(bot.grid)
   }
   return {gas:.72}
 })
 assert.ok(mistakes.size>=2&&lanes.size>=2)
 assert.ok(run.player.finish)
})
