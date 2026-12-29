// Every mission must be rideable on the real street graph.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {createNetwork} from '../wayfinding.js'
import {itinerary} from '../expedition.js'
import {neighborhood} from '../habitatIndex.js'
import {integrateStreetData} from '../villageRoads.js'
import {shopPlans} from '../shopSites.js'
import {speedHumps} from '../trafficCalming.js'
import {bumpsFrom,onBump} from '../pro/wake.js'
import {createStance} from '../pro/rider.js'
import {missions,people,portrait} from '../pro/story.js'
import {packBits,unpackBits,readProgress,writeProgress} from '../pro/progress.js'

const read=name=>JSON.parse(readFileSync(new URL('../assets/geodata/'+name+'.json',import.meta.url)))
const geo=integrateStreetData(read('world'),read('routes')),survey=read('streetview')
const net=createNetwork(geo),index=neighborhood(geo)
const route=itinerary(geo,net,()=>0,(x,z,q)=>index.sanctuary(x,z,q)||index.blocked(x,z,q))
route.shops=shopPlans(geo,index,net)
const find=ref=>{
  if(ref.shop){const list=route.shops.filter(s=>s.trade===ref.shop);assert.ok(list.length>(ref.n||0),'Missing shop '+ref.shop+' '+ref.n);return list[ref.n||0].stop}
  if(ref.stop){const stop=route.stops.find(s=>s.id===ref.stop);assert.ok(stop,'Missing stop '+ref.stop);return stop.stop}
  return net.project(...ref.at,net.segments,net.largest)
}
test('Mission stops exist and are joined by legal streets',()=>{
  assert.equal(new Set(missions.map(m=>m.id)).size,missions.length)
  for(const m of missions){
    assert.ok(people[m.who]&&m.ar&&m.en&&m.say.length===2&&m.pay>0,m.id)
    if(m.tale!==undefined)continue
    let from=find(m.start||{shop:'bakery'}),meters=0
    for(const [ref,ar,en] of m.steps){
      const to=find(ref),leg=net.route(from.x,from.z,to)
      assert.ok(ar&&en&&leg&&Number.isFinite(leg.meters),m.id+' cannot reach '+en)
      meters+=leg.meters;from=to
    }
    assert.ok(meters>200&&meters<6000,m.id+' length '+meters)
  }
})
test('Filmed ride stays on the connected road network',()=>{
  assert.ok(survey.route.length>400)
  const near=survey.route.filter(([x,z])=>net.project(x,z,net.segments,net.largest)?.distance<12)
  assert.ok(near.length/survey.route.length>.95)
  assert.match(survey.source,/No imagery, faces or number plates/)
})
test('Street coverage survives a round trip and damaged records reset',()=>{
  const bits=Uint8Array.from({length:997},(_,i)=>i*7%3===0?1:0)
  assert.deepEqual(unpackBits(packBits(bits),bits.length),bits)
  assert.equal(unpackBits('',20).reduce((a,b)=>a+b,0),0)
  const box=new Map();globalThis.localStorage={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v)}
  const value=readProgress();value.done.bread={medal:2,time:60,count:1};value.album.push({src:'javascript:0',title:'x'})
  assert.ok(writeProgress(value));assert.equal(readProgress().done.bread.medal,2);assert.equal(readProgress().album.length,0)
  box.set('sandala.pro','{broken');assert.deepEqual(readProgress().done,{})
})
test('Speed humps carry their road direction for cargo and sound',()=>{
  const bumps=bumpsFrom(speedHumps)
  assert.equal(bumps.length,speedHumps.length)
  bumps.forEach((b,i)=>{
    assert.ok(Math.abs(Math.sin(b.a)*speedHumps[i].dz-Math.cos(b.a)*speedHumps[i].dx)<1e-9)
    assert.equal(onBump(bumps,b.x+.4,b.z),b);assert.equal(onBump(bumps,b.x+30,b.z),undefined)
  })
})
test('A boot reaches the road only at a standstill and gestures fade out',()=>{
  const stance=createStance(),p={v:0},run=(n,v)=>{p.v=v;for(let i=0;i<n;i++)stance.update(p,.016)}
  run(140,0);assert.ok(p.footDown>.98)
  stance.wave();run(40,0);assert.ok(p.greeting>.9);run(110,0);assert.equal(p.greeting,0)
  run(140,12);assert.equal(p.footDown,0)
  p.airborne=true;run(60,0);assert.equal(p.footDown,0)
})
test('Portraits are well formed',()=>{for(const p of Object.values(people)){const s=portrait(p);assert.ok(!/undefined|NaN/.test(s)&&s.startsWith('<svg')&&s.endsWith('</svg>'))}})
