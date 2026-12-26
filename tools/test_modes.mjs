// Run on the built, standalone game with node tools/test_modes.mjs.
// Fresh local save only. Races run at normal speed with unmodified clocks.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {Color} from 'three'
import {bikes} from '../data.js'
import {lapTime} from '../competition.js'

const game=new URL('../Sandala.html',import.meta.url)
const browser=await chromium.launch({channel:'chrome',
  args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
const context=await browser.newContext({viewport:{width:960,height:540},offline:true,reducedMotion:'reduce'})
const page=await context.newPage()
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
page.on('console',message=>{
  if(message.type()==='error')errors.push(message.text().slice(0,300))
})
page.on('request',request=>{
  if(/^https?:/.test(request.url()))errors.push('External request '+request.url())
})
page.setDefaultTimeout(45000)
const ui=id=>page.locator('#series [data-e="'+id+'"]')
const click=id=>ui(id).click()
const read=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
const series=page.locator('#series')
const assertHealthy=()=>assert.deepEqual(errors,[])

async function init(){
  await page.addInitScript(ghostRGB=>{
    if(!localStorage.getItem('sandala')){
      localStorage.setItem('sandala',JSON.stringify({
        lang:'en',cash:500,owned:[0],id:0,volume:0,simulation:false,assist:true,
        autoGas:true,quality:.65,graphics:0,adaptive:true,reduceMotion:true
      }))
    }
    // Observe the ghost material's linear colour at the WebGL boundary.
    // A PB on the HUD alone would not prove the translucent rider rendered.
    window.ghostSeen=false
    const gl=WebGL2RenderingContext.prototype,uniform=gl.uniform3f
    gl.uniform3f=function(location,r,g,b){
      if(Math.abs(r-ghostRGB[0])<1e-5&&Math.abs(g-ghostRGB[1])<1e-5&&Math.abs(b-ghostRGB[2])<1e-5){
        window.ghostSeen=true
      }
      return uniform.call(this,location,r,g,b)
    }
  },new Color(0x25dbff).toArray())
  await page.goto(game.href,{waitUntil:'load'})
  await openEvents()
  await click('settings')
  const dialog=page.locator('dialog[open][data-panel=settings]')
  await dialog.waitFor()
  for(const id of ['autoGas','assist','reduceMotion'])assert.ok(await dialog.locator('#'+id).isChecked())
  assert.equal(await dialog.locator('#quality').inputValue(),'Low')
  await dialog.locator('#handling').selectOption({index:1})
  assert.equal((await read()).simulation,true)
  await dialog.locator('#handling').selectOption({index:0})
  await dialog.locator('#view').focus()
  await page.keyboard.press('ArrowRight')
  await dialog.locator('article [data-a=close]').click()
  await dialog.waitFor({state:'hidden'})
  const save=await read()
  assert.equal(save.fov,64)
  assert.equal(save.simulation,false)
  assertHealthy()
  console.log('Offline settings and local save passed')
}
async function openEvents(){
  await page.locator('body:not(.loading) #home [data-a=events]').click()
  await ui('mode-time').waitFor()
}
async function start(mode){
  assert.equal(await series.locator('[data-select=assist]').inputValue(),'1')
  await click('start')
  await series.locator('.race-hud').waitFor()
  const rank=await series.locator('.race-rank').textContent()
  assert.match(rank,mode==='time'?/^TT$/:/^P[1-4]$/)
  assert.equal(await series.locator('.race-radar circle').count(),mode==='time'?2:5)
  assertHealthy()
  // Report real requestAnimationFrame cadence with the HUD active after GO.
  // Do not count boot, shader compilation, pauses, replay or post-race menus.
  await page.evaluate(()=>{
    const m=window.raceMeter={dt:0,count:0,previous:0}
    function frame(t){
      if(m!==window.raceMeter)return
      const live=document.querySelector('#series .race-speed b')
      if(!live)return
      if(Number(live.textContent)>0){
        if(m.previous){m.dt+=t-m.previous;m.count++}
        m.previous=t
      }else m.previous=0
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
}
async function results(label){
  await ui('replay').waitFor({timeout:240000})
  assertHealthy()
  const stats=await page.evaluate(()=>{
    const {count,dt}=window.raceMeter
    const c=document.querySelector('body > canvas')
    return {frames:count,meanRAF:Math.round(10000*count/dt)/10,
      buffer:[c.width,c.height],heapMiB:Math.round(performance.memory?.usedJSHeapSize/1048576)}
  })
  assert.ok(stats.frames>0&&stats.meanRAF>0)
  console.log(label,await series.locator('.race-sheet h3').textContent(),stats)
  return read()
}
async function timeTrials(){
  await click('mode-time')
  await click('track-0')
  assert.equal(await series.locator('[data-select=weather]').inputValue(),'clear')
  await start('time')
  const first=await results('First time trial')
  const key='0-clear-0-1'
  const record=first.career.records[key],tape=first.career.ghosts[key]
  assert.ok(record>0&&Math.abs(record-tape.length*.1)<.2)
  assert.equal(first.career.trials,1)
  assert.ok(tape.length>100&&tape.every(f=>f.length===7))
  assert.equal(await page.evaluate(()=>window.ghostSeen),false)
  assert.match(await series.innerText(),/S1.*S2.*S3/)
  await click('replay')
  await ui('results').waitFor()
  assert.match(await series.innerText(),/REPLAY/)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await click('results')
  await ui('replay').waitFor()
  assert.deepEqual(await read(),first,'replay must not grant another prize')

  // A reload proves that the tape passed through storage validation.
  await page.reload({waitUntil:'load'})
  await openEvents()
  await click('mode-time')
  assert.ok((await series.locator('.map-panel').textContent()).includes('PB '+lapTime(record)))
  await start('time')
  assert.ok((await series.locator('.race-best').textContent()).includes(lapTime(record)))
  // Brake to separate the two otherwise identical assisted runs.
  await page.keyboard.down('s')
  try{
    await page.waitForFunction(()=>window.ghostSeen,null,{timeout:25000})
  }finally{await page.keyboard.up('s')}
  const follow=await results('Saved ghost rematch')
  assert.equal(follow.career.trials,2)
  assert.equal(follow.career.records[key],record)
  assert.deepEqual(follow.career.ghosts[key],tape)
  await click('menu')
}
async function championship(){
  await click('mode-career')
  await ui('cup-0').waitFor()
  assert.ok(await ui('cup-1').isDisabled())
  await click('round-0')
  await start('career')
  const opener=await results('Rookie asphalt round')
  assert.ok(opener.career.rounds[0]>=5)
  assert.equal(opener.career.rounds[1],0)
  assert.deepEqual(opener.career.trophies,[])
  await click('cups')
  assert.ok(await ui('cup-1').isDisabled())
  await click('round-2')
  await start('career')
  const final=await results('Rookie desert round')
  assert.ok(final.career.rounds[1]>=5)
  assert.deepEqual(final.career.trophies,[1])
  assert.equal(final.career.races,2)
  const bike=bikes.findIndex(b=>b.unlock===1)
  assert.ok(final.owned.includes(bike))
  assert.ok(final.items.includes(8))
  assert.ok((await series.innerText()).includes(bikes[bike].name))
  await click('cups')
  assert.ok(await ui('cup-1').isEnabled())
  assert.ok(await ui('cup-2').isDisabled())
  await click('menu')
  await click('mode-time')
  const options=await series.locator('[data-select=bike] option').allTextContents()
  assert.ok(options.includes(bikes[bike].name))
  await click('menu')
  await click('profile')
  assert.match(await series.innerText(),/Trophies\s+1\/4/)
  await click('menu')
  await click('home')
  await series.waitFor({state:'hidden'})
  assertHealthy()
  console.log('Rookie championship awards, next cup, bike selector and rider profile passed')
}

try{
  await init()
  if(!process.argv.includes('--career-only'))await timeTrials()
  if(!process.argv.includes('--time-only'))await championship()
  assertHealthy()
}catch(error){
  console.error('Errors',errors,'UI',await series.innerText({timeout:3000}).catch(()=>'(unavailable)'))
  throw error
}finally{
  await browser.close()
}
