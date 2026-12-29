import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

const server=await createServer({configFile:false,cacheDir:'.local-tools/threshold-vite',
 server:{host:'127.0.0.1',port:4475,hmr:false,watch:null},plugins:[{
  name:'service-test',transform(code,id){
   if(id.endsWith('/main.js'))return code+'\nwindow.inspectRide=()=>({district,save,sync})'
  }
 }]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const errors=[]
 async function trial(mode,width,height,damage,cash,lang){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<900})
   page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
   page.setDefaultTimeout(45000)
   await page.addInitScript(profile=>{
      if(!localStorage.sandala)localStorage.sandala=JSON.stringify({owned:[0,138],id:0,graphics:1,
        district:{clock:'13',weather:'cloudy',season:'winter',liveSettings:true,adhan:false},...profile})
   },{lang,cash,damage:{0:damage,138:40}})
   const read=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
   const click=s=>page.locator(s).first().click()
   const ride=()=>click('body:not(.loading) [data-a='+mode+']')
   const service=page.locator('#road-service')
   const snap=async name=>page.screenshot({path:'tools/repair-'+name+'.jpg',quality:92})
   await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle',timeout:90000})
   await ride()
   if(mode==='play')await click('[data-nav=jump]')
   await page.locator('body.riding').waitFor({state:'attached'})
   await page.waitForFunction(()=>document.querySelector('#model').textContent.length>0)
   if(damage===29){
     assert.ok(await service.isHidden())
     await page.keyboard.down('ArrowUp')
     await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>5)
     await page.keyboard.up('ArrowUp')
     await page.evaluate(()=>{const {save,sync}=window.inspectRide();save.damage[0]=30;sync()})
   }
   await service.waitFor()
   await page.keyboard.down('ArrowUp')
   await page.keyboard.down('ShiftLeft')
   await page.waitForTimeout(1100)
   const values=await page.evaluate(()=>{
     const {district}=window.inspectRide()
     const rider=district.p
     return [rider.v,rider.boost,rider.throttle]
   })
   assert.deepEqual(values,[0,false,0])
   await page.keyboard.up('ArrowUp')
   await page.keyboard.up('ShiftLeft')
   await snap(mode)
   const price=Math.max(damage,30)*2
   if(cash<price){
     await click('[data-a=roadservice]')
     await page.locator('[data-nut="0"]').waitFor()
     await snap('wheel')
     for(let i=0;i<5;i++)await click('[data-nut="'+i+'"]')
     assert.equal((await read()).cash,price)
     assert.equal((await read()).damage[0],damage)
     await click('.job-terms button')
     await service.waitFor()
     await snap('ready')
     await click('[data-a=roadservice]')
   }else await page.keyboard.press('b')
   await service.waitFor({state:'hidden'})
   const paid=await read()
   assert.equal(paid.cash,Math.max(0,cash-price))
   assert.equal(paid.damage[0],undefined)
   assert.equal(paid.damage[138],40)
   await page.keyboard.press('b')
   assert.equal((await read()).cash,paid.cash)
   await page.keyboard.down('ArrowUp')
   await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>7)
   await page.keyboard.up('ArrowUp')
   if(mode==='play'){
     await page.keyboard.press('q')
     await click('[data-confirm]')
     await page.locator('.courier-run').waitFor()
     await page.waitForTimeout(1200)
     await snap('district-order')
   }
   await page.close()
   console.log('Service check passed',mode,width,damage,cash)
 }
 await trial('explore',568,320,30,20,'ar')
 await trial('play',1190,668,29,160,'en')
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
