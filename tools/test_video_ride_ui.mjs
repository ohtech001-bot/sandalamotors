import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1180,height:664},offline:true})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message,e.stack?.slice(0,250));errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,150));errors.push(m.text())}})
 await page.addInitScript(()=>{
   localStorage.sandala=JSON.stringify({cash:700,id:0,owned:[0],graphics:2,quality:1.1,adaptive:false,simulation:true,
     district:{clock:'13',weather:'cloudy',season:'winter',liveSettings:true,adhan:false}})
 })
 page.setDefaultTimeout(45000)
 const click=s=>page.locator(s).first().click(),nav=k=>click('[data-nav='+k+']')
 const shot=async name=>{
   await page.waitForTimeout(1200)
   await page.screenshot({path:'tools/video-'+name+'.jpg',quality:93})
   console.log(name,await page.locator('#task').textContent())
 }
 async function chapters(){
   await click('#mini')
   await nav('video')
   assert.equal(await page.locator('.atlas-list button').count(),18)
 }
 async function play(index,time,name){
   await page.locator('.atlas-list button').nth(index).click()
   await nav('videoride')
   await page.waitForFunction(s=>document.querySelector('#task').textContent.includes(s),time)
   await shot(name)
 }
 await page.goto(new URL('../Sandala.html',import.meta.url).href)
 await click('body:not(.loading) [data-a=explore]')
 await page.locator('.exploring #road:not(:empty)').waitFor({state:'attached'})
 await chapters()
 await shot('map')
 await play(0,'00:18','start')
 await page.keyboard.down('ArrowUp')
 await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>20)
 await page.keyboard.up('ArrowUp')
 await chapters()
 await play(5,'06:53','pizza')
 await chapters()
 await play(12,'13:35','carport')
 await chapters()
 await play(16,'16:22','mosque')
 await page.setViewportSize({width:640,height:360})
 await chapters()
 await shot('mobile')
 await play(17,'17:28','school')
 await click('#mini')
 await nav('clear')
 await page.waitForFunction(()=>!document.querySelector('#task').textContent.includes('17:28'))
 assert.deepEqual(errors,[])
 console.log('Video chapter navigation passed')
}finally{await browser.close()}
