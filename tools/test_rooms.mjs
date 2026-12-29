// Uses only ephemeral loopback ports, in-memory riders and the built game.
// A test clock runs a whole race in seconds without changing simulation dt.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import {createRoomServer} from '../server.mjs'

async function harness(t,live=false){
  let now=0
  const server=createRoomServer(live?{}:{clock:()=>now})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const origin='http://127.0.0.1:'+server.address().port
  async function post(body,error='',headers={}){
    const res=await fetch(origin+'/api/rooms',{method:'POST',
      headers:{'Content-Type':'application/json',Origin:origin,...headers},
      body:typeof body==='string'?body:JSON.stringify(body)})
    assert.equal(res.headers.get('cache-control'),'no-store')
    const state=await res.json()
    if(error){
      assert.ok(!res.ok)
      // The periodic cleanup may already have removed an expired room.
      if(error==='expired')assert.ok(['missing','expired'].includes(state.error))
      else assert.deepEqual(state,{error})
    }else assert.ok(res.ok,state.error)
    return state
  }
  const watch=(m,op='sync',rest={})=>({
    code:m.code,token:m.token,op,...(op==='sync'?{seq:++m.seq}:{}),...rest
  })
  const create=async(track=0,bike=0)=>({...await post({op:'create',track,bike}),seq:0})
  const join=async(code,bike=0)=>({...await post({op:'join',code,bike}),seq:0})
  const sync=(m,input)=>post(watch(m,'sync',{input}))
  return {post,watch,create,join,sync,origin,advance:ms=>{now+=ms}}
}

test('Only built files are served. JSON room calls require same origin and known fields',async t=>{
  const {origin,post,create,watch}=await harness(t)
  const html=await fetch(origin+'/')
  assert.ok(html.ok&&(await html.text()).includes('<html'))
  for(const file of ['/server.mjs','/package.json','/.git/config','/dist/index.html']){
    assert.equal((await fetch(origin+file)).status,404)
  }
  const info={version:1,max:8}
  assert.deepEqual(await (await fetch(origin+'/api/rooms')).json(),info)
  assert.deepEqual(await post({op:'info'}),info)
  const valid={op:'create',track:0,bike:0}
  await post(valid,'origin',{Origin:'https://elsewhere.invalid'})
  await post(valid,'invalid',{'Content-Type':'text/plain'})
  await post('invalid json','invalid')
  await post('x'.repeat(2000),'invalid')
  for(const args of [{op:{toString:1}},{track:6},{track:-1},{bike:1.5},{bike:9999},{name:'display name'}]){
    await post({...valid,...args},'invalid')
  }
  const m=await create()
  for(const input of [{turn:2},{gas:-1},{brake:'yes'},{boost:1},{drift:1},{finish:1},{s:990},{gates:12},{reset:1},null]){
    await post(watch(m,'sync',{input}),'invalid')
  }
  await post(watch(m,'sync',{seq:-1}),'invalid')
  await post(watch(m,'sync',{finish:0}),'invalid')
})

test('Only the host can start. Leaving expires access and transfers lobby ownership',async t=>{
  const {create,post,join,watch,sync,advance}=await harness(t)
  const a=await create(),b=await create(3,12)
  assert.notEqual(a.code,b.code)
  assert.match(a.code,/^[0-9]{6}$/)
  assert.equal(a.track,0)
  assert.equal(a.phase,'lobby')
  await post(watch(a,'start'),'few')
  const c=await join(a.code,2)
  assert.notEqual(c.token,a.token)
  assert.ok(!JSON.stringify(c).includes(a.token))
  await post(watch(c,'start'),'unauthorized')
  await post(watch(c,'sync',{code:b.code}),'unauthorized')
  const before=await sync(a)
  assert.equal(before.members.length,2)
  assert.ok(!JSON.stringify(before).includes('token'))
  await post(watch(a,'leave'))
  await post(watch(a),'unauthorized')
  assert.equal((await sync(c)).me,0)
  advance(6000)
  const d=await join(c.code)
  assert.equal(d.members[0].online,false)
  advance(20000)
  const lobby=await sync(d)
  assert.equal(lobby.members.length,1)
  assert.equal(lobby.me,lobby.host)
  await post(watch(c),'unauthorized')
  await post(watch(d,'leave'))
  await post(watch(d),'missing')
  await post(watch(b),'expired')
})

test('Eight riders share a single authoritative clock, fixed grid, gates and finish times',async t=>{
  const {post,watch,create,join,sync,advance}=await harness(t)
  const host=await create()
  const players=[host,...await Promise.all([1,2,3,4,5,6,7].map(id=>join(host.code,id)))]
  const lobby=await sync(host)
  assert.equal(new Set(lobby.members.map(m=>m.name)).size,8)
  await post({op:'join',bike:1,code:host.code},'full')
  const start=await post(watch(host,'start'))
  assert.equal(start.wait,3)
  assert.equal(start.phase,'race')
  assert.equal(start.racers.length,8)
  assert.deepEqual(start.racers.map(r=>r.id),lobby.members.map(m=>m.bike))
  await post({op:'join',bike:1,code:host.code},'busy')
  advance(800)
  const guest=await sync(players[1],{gas:1})
  assert.ok(guest.wait>2&&guest.wait<2.5)
  const retry=await post(watch(host,'start'))
  assert.equal(guest.wait,retry.wait)
  assert.ok(guest.racers.every(r=>r.v===0))
  let states
  for(let i=0;i<300;i++){
    advance(250)
    states=await Promise.all(players.map(m=>sync(m,{gas:1})))
    if(states[0].phase==='results')break
  }
  const result=states[0]
  assert.equal(result.phase,'results')
  for(const state of states){
    assert.equal(state.time,result.time)
    assert.deepEqual(state.racers,result.racers)
    assert.ok(!players.some(m=>JSON.stringify(state).includes(m.token)))
  }
  for(const [slot,r] of result.racers.entries()){
    assert.equal(r.grid,slot)
    assert.equal(r.gates,12)
    assert.ok(r.finish>15&&r.finish<=result.time)
    assert.ok(r.distance>500)
  }
  advance(6000)
  const frozen=await sync(host,{gas:1,reset:true})
  assert.equal(frozen.time,result.time)
  assert.deepEqual(frozen.racers,result.racers)
  advance(120000)
  await post(watch(host),'expired')
})

test('The room applies rear-wheel drift and wheelie as distinct rider inputs',async t=>{
  const {post,watch,create,join,sync,advance}=await harness(t)
  const a=await create()
  await join(a.code)
  await post(watch(a,'start'))
  for(let n=0;n<10;n++){advance(500);await sync(a,{gas:1})}
  await sync(a,{turn:1,drift:true})
  advance(370)
  const skid=(await sync(a,{gas:1,trick:true})).racers[0]
  assert.ok(skid.slip>.7&&skid.slide>.15&&skid.tilt===0)
  advance(380)
  const lifted=(await sync(a,{})).racers[0]
  assert.ok(lifted.tilt>.4&&lifted.slip<skid.slip)
})
test('Stale input is dropped, lost clients coast and can return to the same slot',async t=>{
  const {post,watch,create,join,sync,advance}=await harness(t)
  const a=await create(),b=await join(a.code)
  await post(watch(a,'start'))
  for(let n=0;n<6;n++){advance(500);await sync(b)}
  const late=watch(b,'sync',{input:{gas:0,brake:1}})
  await sync(b,{gas:1})
  await post(late)
  advance(450)
  const moving=await sync(a)
  assert.ok(moving.racers[1].v>2&&moving.racers[1].gas)
  assert.equal(moving.racers[0].v,0)
  for(let n=0;n<6;n++){advance(1000);await sync(a)}
  const disconnected=await sync(a)
  assert.equal(disconnected.members[1].online,false)
  assert.equal(disconnected.racers[1].throttle,0)
  const back=await sync(b,{gas:1})
  assert.ok(back.members[1].online&&back.me===1)
  assert.deepEqual(back.racers,disconnected.racers)
  await post(watch(b,'leave'))
  await post(watch(b),'unauthorized')
  assert.equal((await sync(a)).members.length,2)
  await post(watch(a,'leave'))
  await post(watch(a),'missing')
})

test('Input bursts are bounded and the normal polling budget replenishes',async t=>{
  const {post,watch,create,sync,advance}=await harness(t)
  const m=await create()
  for(let i=0;i<40;i++)await sync(m)
  await post(watch(m),'rate')
  for(let i=0;i<20;i++){advance(50);await sync(m)}
})

test('Production clock advances the countdown between two real requests',async t=>{
  const {post,watch,create,join,sync}=await harness(t,true)
  const host=await create(2),other=await join(host.code)
  await post(watch(host,'start'))
  await pause(140)
  const frame=await sync(other)
  assert.ok(frame.wait<2.93)
  assert.equal(frame.racers.length,2)
})
