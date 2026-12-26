// Integration check against this build, with separate local browser profiles,
// a real 100 Hz server clock, normal controls and no injected race state.
import {chromium} from 'playwright'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createRoomServer} from '../server.mjs'

const server=createRoomServer()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const errors=[]
const action=(p,key)=>p.locator('#series [data-e="'+key+'"]')
const shot=(p,name)=>p.screenshot({path:'tools/friends-'+name+'.jpg',quality:89})
const telemetry=new Map()
const observations=[]
let browser

async function openRider(lang,width,height){
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'})
  const p=await ctx.newPage()
  p.setDefaultTimeout(35000)
  const trace={clock:[],finish:null,left:false,synced:0}
  telemetry.set(p,trace)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',msg=>{
    if(msg.type()==='error'&&!msg.text().includes('404'))errors.push(msg.text().slice(0,150))
  })
  p.on('response',res=>{
    if(res.status()>=400&&res.url()!==origin+'/api/rooms')errors.push(res.status()+' '+res.url())
    if(res.url()!==origin+'/api/rooms'||res.request().method()!=='POST')return
    const op=res.request().postDataJSON().op
    if(op==='leave'&&res.ok())trace.left=true
    if(op!=='sync'&&op!=='start')return
    observations.push(res.json().then(state=>{
      if(state.error)errors.push(state.error)
      if(state.phase==='race'){
        if(state.wait>0)trace.clock.push(state.wait)
        trace.synced++
      }
      if(state.phase==='results')trace.finish=state.racers.map(r=>[r.gates,r.finish])
    }).catch(e=>errors.push(e.message)))
  })
  await p.addInitScript(lang=>{
    localStorage.sandala=JSON.stringify({lang,cash:500,id:0,owned:[0],volume:0,
      autoGas:true,assist:true,graphics:0,quality:.65,adaptive:true,reduceMotion:true})
  },lang)
  await p.goto(origin,{waitUntil:'networkidle'})
  await p.locator('body:not(.loading) [data-a=events]').click()
  await action(p,'mode-friends').click()
  await p.locator('input#room-code').waitFor()
  return p
}

try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const clients=await Promise.all([openRider('ar',1280,720),openRider('en',844,390)])
  const [host,guest]=clients
  const field=guest.locator('input#room-code')
  await field.fill('12')
  await action(guest,'join').click()
  await guest.locator('[data-status]').filter({hasText:/six-digit/i}).waitFor()
  await field.fill('000000')
  await action(guest,'join').click()
  await guest.locator('[data-status]').filter({hasText:/not found/i}).waitFor()
  await action(host,'create').click()
  const code=await host.locator('output#invite').textContent()
  assert.match(code,/^[1-9][0-9]{5}$/)
  assert.ok(await action(host,'launch').isDisabled())
  await field.fill(code.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[+d]))
  await action(guest,'join').click()
  assert.equal(await guest.locator('output#invite').textContent(),code)
  assert.equal(await action(guest,'launch').count(),0)
  await host.locator('[data-e=launch]:enabled').waitFor()
  await shot(host,'lobby')
  await shot(guest,'guest')
  await guest.setViewportSize({width:390,height:844})
  await shot(guest,'portrait')
  for(const page of clients){
    const inPanel=await page.locator('output#invite').evaluate(el=>{
      const code=el.getBoundingClientRect(),box=el.parentElement.getBoundingClientRect()
      return code.left>=box.left-1&&code.right<=box.right+1&&code.top>=box.top-1&&code.bottom<=box.bottom+1
    })
    assert.ok(inPanel,'Room code must stay inside its own panel')
  }
  await guest.setViewportSize({width:844,height:390})
  await action(host,'launch').click()
  await Promise.all(clients.map(p=>p.locator('.race-hud').waitFor()))
  await Promise.all(clients.map(p=>p.waitForFunction(
    ()=>+document.querySelector('.race-speed b')?.textContent>35,undefined,{timeout:21000})))
  await shot(host,'race')
  await Promise.all(clients.map(p=>p.locator('.race-sheet .lineup').waitFor({timeout:85000})))
  await Promise.all(observations)
  await shot(host,'finish')
  const rankings=await Promise.all(clients.map(p=>p.locator('.race-sheet .lineup > div').allTextContents()))
  assert.equal(rankings[0].length,2)
  assert.deepEqual(rankings[0],rankings[1])
  assert.deepEqual(telemetry.get(host).finish,telemetry.get(guest).finish)
  const positions=new Set()
  for(const p of clients){
    const trace=telemetry.get(p)
    assert.ok(trace.clock.length>0&&trace.synced>100)
    assert.ok(trace.finish?.length===2&&trace.finish.every(([g,f])=>g===12&&f>10))
    const place=await p.locator('.race-sheet .lineup .mine strong').textContent()
    assert.ok(place.startsWith('1')||place.startsWith('2'))
    positions.add(place[0])
    await action(p,'menu').click()
    await action(p,'mode-friends').waitFor()
    await action(p,'home').click()
    await p.locator('body:not(.inseries) [data-a=events]').waitFor()
    assert.ok(await p.evaluate(()=>!JSON.stringify(localStorage).includes('token')))
    await p.waitForTimeout(250)
    assert.ok(trace.left)
  }
  assert.equal(positions.size,2)
  assert.deepEqual(errors,[])
  console.log('Two live clients, Arabic and English, invite, countdown, motion, results, leave',
    telemetry.get(host).finish,'race snapshots per client',clients.map(p=>telemetry.get(p).synced))
}finally{
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
