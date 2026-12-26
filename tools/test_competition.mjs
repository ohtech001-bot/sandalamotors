// Deterministic simulation regressions. No browser, GPU or local storage needed.
// Run with node --test tools/test_competition.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {circuit,circuits} from '../circuits.js'
import {bikes,villageCircuit} from '../data.js'
import {STEP,GATES,startRun,stepRun,resetRider,frameAt,gateDistance,bonusLane,tween} from '../competition.js'
import {badges,cups,daily,loadCareer,points,score,settle,trialKey} from '../career.js'

const tracks=[...circuits.map((_,id)=>circuit(id)),villageCircuit]
const idle={gas:0,turn:0,brake:0}
const gas={...idle,gas:1}
const cleanDay=new Date(2026,6,1,12)
const airDay=new Date(2026,6,2,12)
const noResetDay=new Date(2026,6,3,12)

function profile(){
  const save={cash:0,owned:[0],items:[],meters:0}
  loadCareer(save)
  return save
}
function begin(track=tracks[0],config={},save=profile()){
  return startRun(track,{mode:'time',id:0,laps:1,difficulty:2,weather:'clear',
    assist:true,simulation:false,...config},save)
}
function until(r,stop,input=gas,seconds=100){
  for(let i=0;i<seconds/STEP&&!stop(r)&&!r.done;i++)stepRun(r,input)
  assert.ok(stop(r),'track '+r.track.id+' at '+r.time.toFixed(2)+' s, gate counts '+r.racers.map(p=>p.gates))
  return r
}
function finish(r,input=gas,seconds=100){return until(r,v=>v.done,input,seconds)}
function locate(track,p,s,offset=0){
  Object.assign(p,track.at(s,offset),{s,offset})
}
function near(actual,want,tolerance=1e-6){
  assert.ok(Math.abs(actual-want)<=tolerance,actual+' ≠ '+want+' ± '+tolerance)
}
function rewardOnce(r,save,today=cleanDay){
  const before=save.cash,xp=save.career.xp
  const result=settle(r,save,today)
  assert.equal(save.cash-before,result.coins)
  assert.equal(save.career.xp-xp,result.xp)
  const snapshot=structuredClone(save)
  assert.deepEqual(settle(r,save,today),result)
  assert.deepEqual(save,snapshot)
  return result
}

test('six closed venues and the village circuit wrap in either direction and project right-positive lanes',()=>{
  assert.equal(circuits.length,6)
  for(const track of tracks){
    const {length,halfWidth}=track
    for(let n=-4;n<=180;n++){
      const s=n*length/173,centre=track.at(s)
      assert.ok(Math.abs(centre.curvature)<1/38)
      for(const offset of [-halfWidth,0,halfWidth]){
        const p=track.at(s,offset)
        near(p.x-centre.x,Math.cos(p.a)*offset)
        near(p.z-centre.z,-Math.sin(p.a)*offset)
        near(p.y,track.at(s-length,offset).y)
        for(const hint of [undefined,s-.2]){
          const q=track.project(p.x,p.z,hint)
          assert.ok(q.s>=0&&q.s<length)
          near(q.offset,offset,.002)
          const d=q.s-s
          near(d-length*Math.round(d/length),0,.002)
        }
      }
    }
  }
})

for(const track of tracks){
  test('assisted solo lap, ordered sectors and gates, track '+track.id,()=>{
    const r=begin(track)
    assert.equal(r.racers.length,1)
    assert.equal(bonusLane(r),null)
    until(r,v=>v.wait===0)
    assert.equal(r.time,0)
    near(r.player.s,0)
    assert.ok(r.events.includes('go'))
    for(let i=1;i<=GATES;i++){
      near(gateDistance(r),i*track.length/GATES)
      until(r,v=>v.player.gates===i)
      assert.ok(r.player.s>=i*track.length/GATES)
    }
    assert.equal(r.events.filter(e=>e==='gate').length,GATES)
    assert.equal(r.done,true)
    assert.equal(r.sectors.length,3)
    assert.equal(r.laps.length,1)
    near(r.sectors.reduce((a,b)=>a+b,0),r.bestLap)
    near(r.player.finish,r.bestLap)
    near(r.time,r.player.finish,STEP)
    const final=r.time
    stepRun(r,gas)
    assert.equal(r.time,final)
  })
  test('all three opponents can pass a stationary rider and finish unassisted, track '+track.id,()=>{
    const r=begin(track,{mode:'quick',assist:false})
    assert.equal(r.racers.length,4)
    until(r,v=>v.racers.slice(1).every(p=>p.finish!=null),idle)
    assert.equal(r.position,4)
    assert.equal(r.done,false)
    assert.equal(r.player.gates,0)
    for(const p of r.racers.slice(1)){
      assert.equal(p.gates,GATES)
      assert.ok(p.finish>0&&p.finish<=r.time)
      assert.ok(p.distance>.8*track.length)
    }
  })
}

test('no credit for jumping forward, crossing backwards or crossing the same gate twice',()=>{
  const r=begin(tracks[0],{assist:false}),p=r.player,g=gateDistance(r)
  r.wait=0
  Object.assign(p,r.track.at(3*g,0))
  stepRun(r,idle)
  assert.equal(p.gates,0)
  near(p.s,0)
  locate(r.track,p,g+.04)
  p.a+=Math.PI;p.v=18
  stepRun(r,idle)
  assert.ok(p.s<g)
  assert.equal(p.gates,0)
  for(let i=0;i<2;i++){
    locate(r.track,p,g-.04)
    stepRun(r,gas)
    assert.ok(p.s>g)
    assert.equal(p.gates,1)
  }
})

test('contact separates motorcycles, counts a single hit, and reset keeps earned gates and fuel',()=>{
  const r=begin(tracks[0],{mode:'quick',assist:false})
  r.wait=0
  const p=r.player,other=r.racers[1]
  const g=gateDistance(r)
  locate(r.track,p,g-.08)
  p.v=13
  stepRun(r,gas)
  assert.equal(p.gates,1)
  locate(r.track,other,p.s+.9,.2)
  stepRun(r,idle)
  assert.equal(r.collisions,1)
  assert.ok(Math.abs(other.offset-p.offset)>1.05)
  assert.ok(p.v<13)
  locate(r.track,p,g+9,r.track.halfWidth)
  stepRun(r,idle)
  assert.ok(p.offset<r.track.halfWidth)
  assert.equal(r.collisions,1)
  p.fuel=12
  const distance=p.distance
  resetRider(r)
  assert.equal(r.resets,1)
  assert.equal(p.gates,1)
  near(p.s,g)
  assert.equal(p.v,0)
  assert.ok(Math.abs(p.offset-other.offset)>1.7)
  assert.equal(p.distance,distance)
  assert.equal(p.fuel,12)
  near(tween(p,.5).s,g)
  resetRider(r)
  assert.equal(r.resets,1)
  assert.ok(p.recover>0)
})

test('unfinished attempts, partial lap results and idle timeouts do not pay, unlock or record',()=>{
  for(const mode of ['time','quick','career','stunt','endless']){
    const save=profile(),snapshot=structuredClone(save)
    const r=begin(tracks[0],{mode,cup:0,laps:2},save)
    if(mode==='stunt'||mode==='endless')finish(r,idle)
    else{
      until(r,v=>v.laps.length===1)
      assert.equal(settle(r,save),undefined)
      r.done=true
    }
    assert.equal(rewardOnce(r,save).coins,0)
    assert.deepEqual(save,snapshot)
  }
})

test('championships unlock the four award bikes in order and survive a save round trip',()=>{
  const save=profile()
  const early=finish(begin(tracks[4],{mode:'career',cup:3},save))
  rewardOnce(early,save)
  assert.equal(points(save.career,3),0)
  for(const [cup,chapter] of cups.entries()){
    const config={mode:'career',cup,id:save.owned.at(-1),difficulty:chapter.difficulty}
    const [first,last]=chapter.tracks
    const race=()=>finish(begin(tracks[first],config,save))
    const opener=rewardOnce(race(),save)
    assert.equal(points(save.career,cup),opener.points)
    assert.equal(save.career.trophies.length,cup)
    rewardOnce(race(),save)
    assert.equal(points(save.career,cup),opener.points,'replaying one round cannot farm points')
    const result=rewardOnce(finish(begin(tracks[last],config,save)),save)
    assert.ok(points(save.career,cup)>=chapter.target)
    assert.equal(save.career.trophies.length,cup+1)
    assert.equal(bikes[result.bike].unlock,cup+1)
    assert.ok(save.owned.includes(result.bike))
    if(cup===cups.length-1)assert.ok(result.achieved.includes(badges.length-1))
    const restored=JSON.parse(JSON.stringify(save))
    loadCareer(restored)
    assert.deepEqual(restored.career,save.career)
  }
  assert.deepEqual(save.career.trophies,[1,2,3,4])
  assert.equal(new Set(save.owned).size,5)
  assert.deepEqual(save.items,[8])
})

test('daily conditions rotate using local dates, award once, and distinguish clean from no reset',()=>{
  const save=profile()
  const clean=()=>finish(begin())
  assert.deepEqual([cleanDay,airDay,noResetDay].map(d=>daily(d).index),[1,2,0])
  assert.ok(rewardOnce(clean(),save,cleanDay).daily)
  assert.ok(!rewardOnce(clean(),save,cleanDay).daily)
  assert.ok(!rewardOnce(clean(),save,airDay).daily)
  const restart=begin()
  until(restart,v=>v.player.gates===1)
  resetRider(restart)
  assert.ok(!rewardOnce(finish(restart),save,noResetDay).daily)
  const touched=clean()
  touched.collisions=1
  assert.ok(rewardOnce(touched,save,noResetDay).daily)
  assert.equal(save.career.days,2)
})

test('time records preserve a faster ghost, interpolate across yaw wrap and validate saved frames',()=>{
  const track=tracks[0],save=profile(),r=begin(track)
  until(r,v=>v.time>=5)
  const ref={...r.player}
  finish(r)
  const result=rewardOnce(r,save)
  const key=trialKey(track,r.config)
  assert.ok(result.newRecord)
  near(save.career.records[key],r.bestLap)
  const tape=save.career.ghosts[key]
  assert.equal(frameAt(tape,-1,track),null)
  assert.equal(frameAt(tape,r.time+1,track),null)
  const midway=frameAt(tape,5,track)
  near(midway.s,ref.s,1.2)
  near(midway.y,track.at(midway.s,midway.offset).y,1e-5)
  const wrap=[[0,0,313,0,0,0,0],[100,0,-313,0,0,0,0]]
  near(frameAt(wrap,.05,track).a,Math.PI)
  const slower=begin(track)
  until(slower,v=>v.time>=2,idle)
  assert.ok(!rewardOnce(finish(slower),save).newRecord)
  assert.deepEqual(save.career.ghosts[key],tape)
  const wet=finish(begin(track,{weather:'rain'})),alt=trialKey(track,wet.config)
  assert.equal(wet.surface,'wet')
  assert.notEqual(key,alt)
  assert.ok(rewardOnce(wet,save).newRecord)
  assert.ok(save.career.records[key]&&save.career.records[alt])
  assert.deepEqual(Object.keys(save.career.ghosts),[alt])
  const restored=JSON.parse(JSON.stringify(save))
  loadCareer(restored)
  assert.deepEqual(restored.career.ghosts[alt],JSON.parse(JSON.stringify(wet.history)))
  restored.career.ghosts[alt][0][1]=null
  loadCareer(restored)
  assert.deepEqual(restored.career.ghosts,{})
})

test('desert jumps produce airtime, clean landings and a timed stunt score',()=>{
  const save=profile(),r=begin(tracks[2],{mode:'stunt'})
  until(r,v=>v.player.tilt>.16,{...gas,trick:true})
  until(r,v=>v.score>0,{...gas,trick:true})
  assert.equal(r.air,0)
  finish(r,{...gas,trick:true})
  near(r.time,75,STEP)
  assert.ok(r.events.includes('land'))
  assert.ok(r.air>1)
  const result=rewardOnce(r,save,airDay)
  assert.ok(result.newRecord&&result.daily)
  assert.equal(save.career.stunt,score(r))
  assert.ok(result.coins>0)
})

test('distance mode lays out six closed and playable variants per venue',()=>{
  for(const [id] of circuits.entries()){
    const lengths=new Set()
    for(let variant=1;variant<=6;variant++){
      const track=circuit(id,variant)
      lengths.add(track.length)
      near(track.at(track.length).x,track.at(0).x)
      const r=begin(track,{mode:'endless'})
      until(r,v=>v.laps.length===1)
      assert.ok(r.bonus>0)
    }
    assert.equal(lengths.size,6)
  }
})

test('endurance bonus lane improves time and score, and a partial timed run can pay',()=>{
  const save=profile()
  function pass(bonus){
    const r=begin(tracks[0],{mode:'endless',assist:false})
    r.wait=0
    const d=bonusLane(r)
    locate(r.track,r.player,gateDistance(r)-.04,bonus?d:d+Math.sign(-d||1)*3.5)
    r.player.v=11
    stepRun(r,gas)
    assert.equal(r.player.gates,1)
    return r
  }
  const gold=pass(true),plain=pass(false)
  assert.ok(gold.deadline>plain.deadline&&plain.deadline>20)
  assert.equal(gold.bonus,1)
  assert.equal(plain.bonus,0)
  assert.ok(score(gold)>score(plain))
  finish(gold,idle)
  assert.equal(gold.laps.length,0)
  assert.ok(rewardOnce(gold,save).newRecord)
  assert.equal(save.career.endless,score(gold))
  assert.equal(save.career.gold,1)
  const long=finish(begin(tracks[5],{mode:'endless'}),gas,300)
  assert.ok(long.laps.length>=1&&long.bonus>=3)
  assert.ok(long.time>=long.deadline)
  assert.ok(rewardOnce(long,save).newRecord)
})
