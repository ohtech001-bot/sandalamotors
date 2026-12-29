import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

const server=await createServer({configFile:false,cacheDir:'.local-tools/notices-vite',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{entries:['notifications.js']}})
await server.listen()
let browser
try{
  browser=await chromium.launch({channel:'chrome'})
  const errors=[]
  const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true})
  page.on('pageerror',e=>errors.push(e.message))
  await page.clock.install()
  await page.route('**/notices-lab',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
    <html dir="rtl" lang="ar"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <body class="riding exploring"><output id="invite">123456</output>
    <dialog></dialog><output id="notices" hidden aria-live="polite" aria-atomic="true"></output></body></html>`}))
  await page.goto(server.resolvedUrls.local[0]+'notices-lab',{waitUntil:'networkidle'})
  await page.evaluate(async()=>{
    await import('/style.css')
    const {createNotifications}=await import('/notifications.js')
    window.save={lang:'ar',reduceMotion:true,volume:.8,effectsVolume:.6}
    window.cues=[]
    window.panel=document.querySelector('dialog')
    window.notify=createNotifications({save:window.save,sound:{cue:name=>window.cues.push(name)},dialog:window.panel})
    await document.fonts.ready
  })
  const rail=page.locator('#notices')
  const type=()=>rail.getAttribute('data-type')
  const message=()=>rail.locator('span').textContent()
  const notify=(text,options)=>page.evaluate(([text,options])=>window.notify(text,options),[text,options])
  await notify('تم التوصيل  +70 ϟ')
  assert.equal(await type(),'delivery')
  await notify('تم التوصيل  +70 ϟ')
  await notify('الخُوذة',{type:'item'})
  await notify('الخُوذة',{type:'item'})
  await notify('الشرطة تلاحقك · توقّف لتسليم نفسك')
  assert.equal(await type(),'police')
  assert.equal(await rail.getAttribute('aria-live'),'assertive')
  assert.deepEqual(await page.evaluate(()=>window.cues),['focus'])
  await notify('الشرطة تلاحقك · توقّف لتسليم نفسك')
  await notify('كاميرا المطاردة')
  assert.equal(await type(),'police')
  assert.equal(await rail.locator('svg').count(),1)
  assert.ok(await rail.evaluate(el=>{
    const r=el.getBoundingClientRect()
    return getComputedStyle(el).pointerEvents==='none'&&getComputedStyle(el).animationName==='none'&&
      r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight*.5&&el.scrollWidth<=el.clientWidth+1
  }))
  await notify('أوقفتك الشرطة · الغرامة 60')
  assert.equal(await type(),'fine')
  assert.equal(await rail.getAttribute('aria-live'),'polite')
  await page.clock.runFor(3150)
  assert.equal(await type(),'delivery')
  await page.clock.runFor(2900)
  assert.equal(await type(),'item')
  await page.clock.runFor(2900)
  assert.ok(await rail.isHidden())
  await page.evaluate(()=>{window.panel.showModal();window.save.lang='en';window.save.effectsVolume=0;document.documentElement.dir='ltr'})
  await notify('Bike damage 40%')
  assert.equal(await type(),'damage')
  await notify('Bike damage 44%')
  assert.equal(await message(),'Bike damage 44%')
  assert.equal(await page.locator('dialog #notices b').textContent(),'Vehicle condition')
  assert.equal(await page.locator('#invite').textContent(),'123456')
  await notify('Bike fully repaired')
  assert.equal(await type(),'repair')
  await notify('Accrued 35 credits',{type:'achievement'})
  await page.evaluate(()=>window.panel.close())
  await page.clock.runFor(6500)
  assert.ok(await rail.isHidden())
  assert.deepEqual(await page.evaluate(()=>window.cues),['focus','focus'])
  await page.setViewportSize({width:1280,height:720})
  await page.evaluate(()=>{window.save.effectsVolume=1;window.save.reduceMotion=false})
  for(const kind of ['job','purchase','discovery','level','achievement','fuel','battery','race']){
    await page.evaluate(()=>window.notify.clear())
    await notify('<b>'+kind+'</b>',{type:kind,silent:true})
    assert.equal(await type(),kind)
    assert.equal(await message(),'<b>'+kind+'</b>')
    assert.equal(await rail.locator('span b').count(),0)
    assert.equal(await rail.evaluate(el=>getComputedStyle(el).animationName),'notice-in')
  }
  assert.deepEqual(await page.evaluate(()=>window.cues),['focus','focus'])
  await page.evaluate(()=>window.notify.clear())
  await notify('Delivered +10')
  await notify('Next stop',{type:'job'})
  await rail.evaluate(el=>el.hidden=true)
  await page.clock.runFor(3200)
  assert.ok(await rail.isHidden())
  assert.deepEqual(errors,[])
  console.log('Notifications passed • priority, interruption, duplicates, cues, RTL, modal transitions, mobile and desktop')
}finally{await browser?.close();await server.close()}
