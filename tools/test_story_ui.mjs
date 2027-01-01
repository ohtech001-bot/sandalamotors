// Run after npm run build. Plays the missions panel in the offline game.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']}),errors=[]
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}});p.setDefaultTimeout(90000)
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await p.addInitScript(()=>{if(!localStorage.sandala)localStorage.sandala=JSON.stringify({cash:900,owned:[0],id:0,graphics:1,quality:.75,adaptive:false,volume:0,district:{clock:"13",season:"spring",weather:"clear",liveSettings:true,adhan:false}})})
  await p.goto(new URL('../Sandala.html',import.meta.url).href);await p.locator('body:not(.loading)').waitFor({state:'attached'})
  await p.locator('#home.live').waitFor({state:'attached'});assert.ok(await p.locator('#dash .next').isVisible())
  // The home card leads straight into the first mission.
  await p.locator('#dash .next').click();await p.locator('#objective:not([hidden])').waitFor()
  assert.match(await p.locator('#objective').textContent(),/1\/3/);assert.ok(await p.locator('#talk').isVisible());assert.ok(await p.locator('#dash').isHidden())
  await p.keyboard.press('j');const panel=p.locator('dialog[open][data-panel=missions]');await panel.waitFor()
  assert.equal(await panel.locator('.job').count(),16)
  assert.equal(await panel.locator('.daily-goals span').count(),3)
  await panel.locator('[data-m=tab][data-n=streets]').click();assert.ok(await panel.locator('canvas').isVisible())
  await panel.locator('[data-m=tab][data-n=album]').click();assert.ok(await panel.locator('.shots').isVisible())
  await panel.locator('[data-m=tab][data-n=jobs]').click();await panel.locator('[data-m=quit]').click();await panel.waitFor({state:'hidden'})
  assert.ok(await p.locator('#objective').isHidden());
  // The HUD refreshes about fifteen times a second.
  await p.waitForFunction(()=>!document.querySelector('#task').textContent,null,{timeout:10000})
  // Original keys and the original save stay untouched by the new record.
  await p.keyboard.press('m');await p.locator('dialog[open][data-panel=district]').waitFor();await p.keyboard.press('Escape')
  const save=await p.evaluate(()=>({main:JSON.parse(localStorage.sandala),pro:JSON.parse(localStorage['sandala.pro']||'null')}));assert.ok(save.main.cash>=900&&!('missions' in save.main))
  assert.deepEqual(errors,[]);console.log('Home card, mission start, panel, street map, album and cancel passed')
}finally{await browser.close()}
