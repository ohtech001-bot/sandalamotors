import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'

// Run after npm run build. Only touch the offline game in fresh Chrome contexts.
const game=new URL('../Sandala.html',import.meta.url)
const errors=[]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const required=['piano','continue','newlife','multiplayer','explore','play','events','market','dealer','garage','shop','help','settings','full','audio']

function inspectMenu(actions){
  const problems=[]
  const controls=[...document.querySelectorAll('#home :is(button,a,input,select),header :is(button,a,input,select)')]
    .filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true}))
  for(const id of actions){
    if(!controls.some(el=>el.dataset.a===id))problems.push('Missing '+id)
  }
  const boxes=[]
  for(const el of controls){
    const id=el.dataset.a||el.id||el.textContent.trim()
    const {left,right,top,bottom,width,height}=el.getBoundingClientRect()
    if(!width||!height||left<-.5||top<-.5||right>innerWidth+.5||bottom>innerHeight+.5){
      problems.push(id+' outside viewport '+JSON.stringify({left,right,top,bottom}))
    }
    const hit=document.elementFromPoint(left+width/2,top+height/2)
    if(!el.contains(hit)||el.disabled)problems.push(id+' is blocked')
    for(const box of boxes){
      const dx=Math.min(right,box.right)-Math.max(left,box.left)
      const dy=Math.min(bottom,box.bottom)-Math.max(top,box.top)
      if(dx>.5&&dy>.5)problems.push(id+' overlaps '+box.id+' by '+dx.toFixed(1)+'×'+dy.toFixed(1))
    }
    boxes.push({id,left,right,top,bottom})
  }
  return problems
}

async function testDevice(touch,sizes){
  const [width,height]=sizes[0]
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
  page.setDefaultTimeout(40000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,240))})
  await page.addInitScript(()=>{localStorage.sandala=JSON.stringify({district:{clock:'13',weather:'clear',season:'spring',liveSettings:true,adhan:false},cash:1975,meters:4567,volume:.37,owned:[0],id:0})})
  await page.goto(game.href,{waitUntil:'networkidle'})
  await page.waitForSelector('body:not(.loading) #home main')
  const home=page.locator('#home')
  for(const [width,height] of sizes){
    const size=width+'x'+height
    await page.setViewportSize({width,height})
    await page.evaluate(async()=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      await document.querySelector('#cover').decode()
    })
    const path=fileURLToPath(new URL('entry-'+size+'.jpg',import.meta.url))
    await page.screenshot({path,quality:92,animations:'disabled'})
    if(touch&&width<=height){await page.locator('#rotatePhone:modal').waitFor();continue}
    const problems=await page.evaluate(inspectMenu,required)
    for(const id of ['#cover','#money','#level']){
      if(!await page.locator(id).isVisible())problems.push(id+' hidden')
    }
    if((await page.locator('#money').textContent()).replace(/[,\s]/g,'')!=='1975')problems.push('Cash not restored')
    if(!/\b3\b/.test(await page.locator('#level').textContent()))problems.push('Expected level 3')
    errors.push(...problems.map(problem=>size+' '+problem))
    console.log(size,problems.length?problems.join(', '):'OK')
  }
  if(touch)await page.setViewportSize({width:844,height:390})
  const activate=el=>touch?el.tap():el.click()
  assert.equal(await page.locator('#levelProgress').evaluate(el=>el.value),567)
  const audio=page.locator('header [data-a="audio"]')
  const volume=()=>page.evaluate(()=>JSON.parse(localStorage.sandala).volume)
  await activate(audio)
  assert.equal(await volume(),0)
  assert.equal(await audio.getAttribute('aria-label'),'تشغيل الصوت')
  await activate(audio)
  assert.equal(await volume(),.37)
  if(!touch){
    for(const [key,expected] of [['ArrowDown','continue'],['ArrowUp','help'],['ArrowDown','continue'],['ArrowDown','newlife'],['ArrowDown','explore'],['ArrowDown','garage']]){
      await page.keyboard.press(key)
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.a),expected)
    }
    await page.keyboard.press('Enter')
    await page.locator('dialog[open][data-panel="garage"]').waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('m');await page.locator('[data-nav=home]').click()
    await home.waitFor()
  }
  for(const panel of ['help','settings','garage']){
    await activate(page.locator(`:is(#home,header) [data-a="${panel}"]:visible`).first())
    const dialog=page.locator(`dialog[open][data-panel="${panel}"]`)
    await dialog.waitFor()
    if(panel==='settings')await page.keyboard.press('Escape')
    else await activate(dialog.locator('[data-a=close]').first())
    await dialog.waitFor({state:'hidden'})
    if(panel==='garage'){await page.keyboard.press('m');await activate(page.locator('[data-nav=home]'))}
    await home.waitFor()
  }
  const {cash,meters}=await page.evaluate(()=>JSON.parse(localStorage.sandala))
  assert.deepEqual({cash,meters},{cash:1975,meters:4567})
  await page.close()
}

try{
  await testDevice(false,[[1440,900],[1920,1080],[1366,768],[1024,768]])
  await testDevice(true,[[768,1024],[844,390],[568,320],[480,320],[568,239],[667,275],[320,568],[360,640],[390,844]])
  assert.deepEqual(errors,[])
  console.log('Home controls, progress, help, settings and garage passed on desktop and touch')
}finally{await browser.close()}
