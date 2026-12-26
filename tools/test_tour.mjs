import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadCareer,settle,stages,stageOpen} from '../career.js'
import {circuit} from '../circuits.js'
import {startRun,stepRun} from '../competition.js'
import {frameBudget} from '../graphics.js'
function drive(stage,simulation){
 const def=stages[stage]
 const run=startRun(circuit(def.track,def.edition),{...def,id:0,mode:'quick',stage,assist:true,simulation},{})
 while(!run.done&&run.time<170){
   stepRun(run,{turn:0,gas:1,brake:0})
   run.events.length=0
 }
 assert.ok(run.done&&run.player.gates===12*def.laps)
 return run
}
for(const simulation of [false,true]){
 test('All tour routes finish and previous stars persist, simulation '+simulation,()=>{
   const save={owned:[0],cash:12,meters:0,items:[0,4]}
   loadCareer(save)
   assert.equal(stageOpen(save.career,1),false)
   assert.equal(settle(drive(1,simulation),save).coins,0)
   for(let i=0;i<stages.length;i++){
     assert.ok(stageOpen(save.career,i))
     const r=drive(i,simulation)
     const result=settle(r,save)
     assert.equal(result.stars*60,result.starCoins)
     const before=save.cash
     assert.equal(settle(r,save),result)
     assert.equal(before,save.cash)
     loadCareer(save)
     assert.equal(save.career.stars[i],result.stars)
     assert.equal(settle(drive(i,simulation),save).starCoins,0)
   }
   assert.equal(save.career.trophies.length,0)
 })
}
test('Invalid and out-of-order medals never unlock later stages',()=>{
 const save={career:{stars:[1,3,5,2,2,2]}}
 loadCareer(save)
 assert.deepEqual(save.career.stars,[1,3,0,0,0,0])
})
test('Graphics adaptation handles sustained slowdowns, stable displays, pauses and manual mode',()=>{
 const step=frameBudget()
 function run(dt,n){
   let scale
   for(let i=0;i<n;i++)scale=step(1,true,dt)
   return scale
 }
 assert.equal(run(1/30,96),1)
 assert.equal(run(.11,1),1)
 assert.ok(run(.051,75)<.86)
 assert.equal(run(.055,240),.56)
 assert.equal(run(0,500),.56)
 assert.equal(run(.028,120),.56)
 assert.ok(run(.016,300)>.56)
 assert.equal(step(1,false,.10),1)
 assert.equal(run(.016,90),1)
})
