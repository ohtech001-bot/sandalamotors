import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

const server=await createServer({configFile:false,cacheDir:'.local-tools/repairs-vite',
  server:{host:'127.0.0.1',port:4461,hmr:false,watch:null}})
await server.listen()
let browser
try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(45000)
  await page.addInitScript(()=>{
    if(!localStorage.sandala)localStorage.sandala=JSON.stringify({
      owned:[0,138,139],id:0,district:{clock:'13',weather:'clear',season:'spring',liveSettings:true,adhan:false},cash:140,damage:{0:50,138:99,139:24},graphics:0
    })
  })
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle',timeout:90000})
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.sandala))
  const pick=page.locator('[data-pick=owned]'),button=page.locator('.pit-service [data-a=repair]')
  const open=async()=>{
    if(await page.locator('body.on-foot').count()){await page.keyboard.press('m');await page.locator('[data-nav=home]').tap()}
    await page.locator('body:not(.loading) [data-a=garage]:visible').first().tap()
    await pick.waitFor()
  }
  const fits=()=>page.locator('.pit-service').evaluate(el=>
    [el,...el.querySelectorAll('button,span,small')].every(n=>n.scrollWidth<=n.clientWidth+1))
  await open()
  assert.ok(await fits())
  assert.equal(await button.locator('b').textContent(),'100')
  await button.tap()
  assert.equal((await read()).cash,40)
  assert.equal((await read()).damage[0],undefined)
  assert.equal(await button.count(),0)
  await pick.selectOption('138')
  assert.ok(await fits())
  assert.ok(await button.isDisabled())
  assert.equal(await button.locator('b').textContent(),'198')
  await page.locator('.pit-service [data-a=workshop]').tap()
  for(let i=0;i<5;i++)await page.locator('[data-nut="'+i+'"]').tap()
  assert.equal((await read()).cash,90)
  assert.equal((await read()).damage[138],99)
  await page.keyboard.press('Escape')
  await open()
  await page.setViewportSize({width:1280,height:720})
  await pick.selectOption('139')
  assert.ok(await fits())
  assert.ok(await button.isEnabled())
  await page.reload({waitUntil:'networkidle',timeout:90000})
  await open()
  assert.deepEqual((await read()).damage,{138:99,139:24})
  assert.equal((await read()).cash,90)
  await page.keyboard.press('Escape')
  await page.keyboard.press('f')
  await page.waitForFunction(()=>document.querySelector('#bike-wear').textContent.includes('24%'))
  await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)===0)
  assert.deepEqual(errors,[])
  console.log('Mobile and desktop garage repair, job wages, insufficient funds, reload and village HUD passed')
}finally{
  await browser?.close()
  await server.close()
}
