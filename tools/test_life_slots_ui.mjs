// Run after building. A throwaway browser profile owns all four saves.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
const errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
page.setDefaultTimeout(55000)
const action=a=>page.locator('[data-a="'+a+'"]:visible').first().click()
const game=new URL('../Sandala.html',import.meta.url)
const stored=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
try{
 await page.addInitScript(()=>{
   if(localStorage.sandala)return
   localStorage.sandala=JSON.stringify({lang:'en',cash:3456,owned:[0,12],id:12,volume:0,quality:.65,
     graphics:0,reduceMotion:true,adaptive:false,meters:8000,
     district:{clock:'13',weather:'clear',season:'spring',liveSettings:true,adhan:false}})

 })
 await page.goto(game.href)
 await page.locator('body:not(.loading) #home').waitFor()
 assert.equal(await page.locator('html').getAttribute('dir'),'ltr')
 await action('piano')
 await page.locator('.exploring #km').waitFor()
 await page.keyboard.press('Escape')
 await action('home')
 const pin=await stored('sandala.road')
 assert.ok(Math.abs(pin.x+104)<.02&&Math.abs(pin.z+112)<.02,JSON.stringify(pin))
 await action('newlife')
 await action('create-2')
 await page.locator('.on-foot #task:not(:empty)').waitFor({state:'attached'})
 const life=await stored('sandala.life.2')
 assert.equal(life.cash,500)
 assert.deepEqual(life.owned,[])
 assert.equal(life.volume,0)
 assert.equal(life.district.adhan,false)
 assert.equal(life.lang,'en')
 await action('pause')
 await action('home')
 await action('newlife')
 await action('life-1')
 await page.locator('.exploring #km').waitFor()
 assert.equal(await page.locator('#profileNumber').textContent(),'01')
 await action('pause')
 await action('home')
 const restored=await stored('sandala.road')
 assert.ok(Math.hypot(pin.x-restored.x,pin.z-restored.z)<.05)
 await action('continue')
 await page.locator('.exploring #km').waitFor()
 const primary=await stored('sandala')
 assert.equal(primary.cash,3456)
 assert.deepEqual(primary.owned,[0,12])
 assert.equal(primary.id,12)
 await action('pause')
 await action('home')
 await action('multiplayer')
 await page.locator('#series').getByText(/This file supports solo play/).waitFor()
 assert.deepEqual(errors,[])
 console.log('Offline live save switching, English, separate funds, dismount, checkpoint restore, multiplayer fallback passed')
}finally{await browser.close()}
