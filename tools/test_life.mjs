// Local test server. All player data belongs to isolated Chrome profiles.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const before=process.argv.includes('--before')
const previous=process.argv.includes('--v8')
const out=previous?resolve('.local-tools/v8-life'):resolve('.local-tools/life-'+(before?'before':'after'))
await mkdir(out,{recursive:true})
const root=previous?resolve('.local-tools/v9-base'):before?resolve('.local-tools/v8-base'):process.cwd()
const server=await createServer({root,configFile:false,cacheDir:resolve('.local-tools/v8-test-vite'),
 server:{host:'127.0.0.1',hmr:false,watch:null,fs:{allow:[process.cwd()]}}})
let browser
async function inspect(mobile){
 const prefix=mobile?'phone':'desktop'
 const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1440,height:900}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.setDefaultTimeout(40000)
 const capture=async name=>{
   await page.waitForTimeout(520)
   await page.screenshot({path:join(out,prefix+'-'+name+'.jpg'),quality:92})
 }
 const click=act=>page.locator('[data-a="'+act+'"]:visible').first().click()
 await page.addInitScript(high=>{
   if(!localStorage.sandala)localStorage.sandala=JSON.stringify({cash:1975,id:0,owned:[0,12],meters:4567,graphics:high?2:1,quality:1,volume:0,adaptive:false,
     district:{liveSettings:true,weather:'clear',clock:'13',season:'spring',adhan:false}})
 },!mobile&&!before)
 await page.goto(server.resolvedUrls.local[0])
 await page.locator('body:not(.loading) #home main').waitFor()
 const ready=await page.evaluate(()=>performance.now())
 if(!before){
   await page.locator('#home.live').waitFor()
   assert.deepEqual(await page.evaluate(()=>{const {cash,meters}=JSON.parse(localStorage.sandala);return [cash,meters]}),[1975,4567])
 }
 await capture('home')
 await click('help')
 await capture('help')
 if(!before){
   for(const n of [1,2,3,4,0]){
     await page.locator('[data-guide="'+n+'"]').click()
     assert.equal(await page.locator('.guidePages section:visible').count(),1)
     assert.equal(await page.locator('.guidePages section').nth(n).isVisible(),true)
   }
 }
 await page.keyboard.press('Escape')
 await click('settings')
 await capture('settings')
 await page.keyboard.press('Escape')
 await click('explore')
 await page.locator('body.exploring #mini').waitFor()
 await capture('notice')
 await page.waitForTimeout(3100)
 await capture('ride')
 await page.keyboard.press('Escape')
 await capture('pause')
 if(!before)assert.equal(await page.locator('dialog[open]').getAttribute('data-panel'),'pause')
 await page.keyboard.press('Escape')
 await page.keyboard.press('KeyF')
 await page.locator('body.on-foot').waitFor({state:'attached'})
 await capture('walk')
 await page.keyboard.press('KeyF')
 await page.keyboard.press('Escape')
 await click('home')
 await page.locator('#home:visible').waitFor()
 assert.deepEqual(errors,[])
 await writeFile(join(out,prefix+'.json'),JSON.stringify({ready}))
 console.log(prefix,ready)
 await page.close()
}
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 await inspect(false)
 await inspect(true)
}finally{await browser?.close();await server.close()}

