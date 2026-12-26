import {test} from 'node:test'
import assert from 'node:assert/strict'
import {circuit} from '../circuits.js'
import {startRun,stepRun} from '../competition.js'

// The lead rider is slower. A second opponent can arrive from behind or
// occupy an adjacent line. After placement, all movement uses the solver.
function straight(obstacle='',difficulty=1){
  const track=circuit(0)
  const run=startRun(track,{mode:'quick',id:0,difficulty,assist:false,laps:1,
    simulation:false,weather:'clear'},{})
  run.time=2.5;run.wait=0
  const [player,rival,left,right]=run.racers
  const place=(p,s,offset,v)=>Object.assign(p,track.at(s,offset),{s,offset,lane:offset,v})
  place(player,15,0,12)
  place(rival,0,0,24)
  if(['boxed','left'].includes(obstacle))place(left,0,-3,24)
  else left.finish=0
  if(['boxed','right'].includes(obstacle))place(right,0,3,24)
  else if(obstacle==='rear')place(right,-8,3,36)
  else right.finish=0
  return run
}
const cruise={gas:.25,turn:0,brake:0}

test('Predict the faster rider behind before picking a passing side',()=>{
  for(const kind of ['left','right','rear']){
    const run=straight(kind)
    stepRun(run,cruise)
    const bot=run.racers[1]
    assert.equal(bot.passStage,'pass')
    assert.equal(bot.passTarget,0)
    assert.equal(Math.sign(bot.passLane),kind==='left'?1:-1)
    assert.ok(bot.brake&&!bot.boost)
  }
})

test('Brake in a blocked corridor instead of weaving or boosting through the pack',()=>{
  const run=straight('boxed')
  const rival=run.racers[1]
  for(let n=0;n<28;n++){
    stepRun(run,cruise)
    assert.ok(!rival.boost&&rival.passStage!=='pass')
    assert.ok(Math.abs(rival.lane)<.25)
  }
  assert.ok(rival.v<22)
  assert.equal(rival.faults,0)
})

test('A clean pass costs fuel and holds its line until the tail has cleared',()=>{
  const run=straight('right')
  const [player,rival]=run.racers
  let alongside=false,merge=false,returned=false,used=false
  for(let n=0;n<340;n++){
    stepRun(run,cruise)
    const lead=rival.s-player.s
    if(rival.boost&&rival.fuel<100)used=true
    if(Math.abs(lead)<2.1){
      alongside=true
      assert.equal(rival.passStage,'pass')
      assert.ok(rival.offset<player.offset-1.75)
    }
    if(rival.passStage==='merge'){
      assert.ok(lead>4.5)
      merge=true
    }
    if(merge&&rival.passStage==='line'&&rival.lane>0)returned=true
  }
  assert.ok(used&&alongside&&merge&&returned)
  assert.equal(rival.faults,0)
  assert.equal(run.collisions,0)
})

test('Rookie opponents respect their fuel policy on the same straight',()=>{
  const run=straight('',0)
  for(let n=0;n<250;n++)stepRun(run,cruise)
  assert.equal(run.racers[1].fuel,100)
})
