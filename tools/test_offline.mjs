// Run after npm run build. Uses a fresh temporary Chrome profile and real dist/.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {createServer} from 'node:http'
import {dirname,extname,join,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'

const dist=fileURLToPath(new URL('../dist/',import.meta.url))
const files=new Map()
for(const entry of readdirSync(dist,{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue
  const path=join(entry.parentPath,entry.name)
  files.set(relative(dist,path).replaceAll('\\','/'),path)
}
assert.ok(files.has('sw.js')&&files.has('manifest.webmanifest'),'Build the game before running this test')
const manifest=JSON.parse(readFileSync(files.get('manifest.webmanifest'),'utf8'))
assert.equal(manifest.orientation,'landscape')
assert.equal(manifest.display,'fullscreen')
assert.equal(manifest.id,'./')
assert.equal(manifest.start_url,'./?source=app')
const mime={
  '.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.webmanifest':'application/manifest+json','.json':'application/json',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
  '.woff':'font/woff','.woff2':'font/woff2','.wav':'audio/wav','.mp3':'audio/mpeg','.webm':'video/webm','.glb':'model/gltf-binary'
}
const mount='/subfolder/'
const server=createServer((req,res)=>{
  const path=decodeURIComponent(req.url.split('?')[0])
  const file=path.startsWith(mount)&&files.get(path.slice(mount.length)||'index.html')
  if(!file){console.error('Missing file',path);res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
  res.end(readFileSync(file))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const base='http://127.0.0.1:'+server.address().port+mount
const errors=[]
// Keep this path short: Chrome can fail opening CacheStorage under long
// Windows sandbox temp directories before it requests even the first asset.
const work=join(dist,'..','.local-tools')
mkdirSync(work,{recursive:true})
const profile=mkdtempSync(join(work,'pwa-'))
let context
try{
  context=await chromium.launchPersistentContext(profile,{
    channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    viewport:{width:1024,height:640}
  })
  context.setDefaultTimeout(60000)
  context.on('weberror',error=>errors.push(error.error().message))
  context.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,200))})
  const page=await context.newPage()
  await page.addInitScript(()=>{
    if(!localStorage.sandala)localStorage.sandala=JSON.stringify({owned:[0],id:0,graphics:1,adaptive:false})
  })
  const session=await context.newCDPSession(page)
  await session.send('ServiceWorker.enable')
  session.on('ServiceWorker.workerErrorReported',e=>console.error(e))
  await page.goto(base)
  await page.waitForFunction(()=>['ready','unavailable'].includes(document.documentElement.dataset.offline))
  assert.equal(await page.locator('html').getAttribute('data-offline'),'ready')
  await session.send('Page.enable')
  const {installabilityErrors}=await session.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors,[])
  const cached=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.ready
    const prefix='sandala-v1:'+encodeURIComponent(registration.scope)+':'
    const key=(await caches.keys()).find(k=>k.startsWith(prefix))
    return (await (await caches.open(key)).keys()).map(request=>request.url)
  })
  const expected=[...files.keys()].filter(f=>!['sw.js','play.html','release.txt'].includes(f)).map(f=>f==='index.html'?base:new URL(f,base).href)
  assert.deepEqual(cached.sort(),expected.sort(),'All release files must be present before going offline')
  console.log('Chrome installability passed, cached',cached.length,'files.')

  // Stop serving the files too. A request that escapes Playwright's offline
  // emulation (for example a worker fetch) cannot conceal a missing asset.
  server.close()
  server.closeAllConnections()
  await context.setOffline(true)
  const navigation=await page.reload()
  assert.ok(navigation.fromServiceWorker(),'Offline reload was not served by the game worker')
  assert.ok(!server.listening&&await page.evaluate(()=>!!navigator.serviceWorker.controller))
  await page.waitForSelector('body:not(.loading) #home')
  assert.ok(await page.locator('#cover').evaluate(img=>img.complete&&img.naturalWidth>0))
  await page.locator('[data-a="explore"]').click()
  await page.locator('.exploring #km:visible').waitFor()
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>5)
  await page.keyboard.up('w')
  await page.keyboard.press('m')
  await page.locator('.atlas-list button').nth(4).click()
  await page.locator('[data-nav="view"]').click()
  await page.locator('#overlook:visible').waitFor()
  await page.locator('#skip').click()
  await page.keyboard.press('m')
  await page.locator('[data-nav=home]').click()
  console.log('Offline geographic layers, driving and field viewpoint verified.')
  await page.locator('[data-a="play"]').click()
  await page.locator('[data-nav=facilities][aria-pressed=true]').waitFor()
  await page.locator('[data-nav=jump]').click()
  await page.locator('#km:visible').waitFor()
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#km').textContent)>6)
  await page.keyboard.up('w')
  console.log('Offline village riding verified.')
  await page.close()

  const instructions=await context.newPage()
  const fallback=await instructions.goto(base+'install.html')
  assert.ok(fallback.fromServiceWorker()&&fallback.ok())
  await instructions.locator('#installHeading').waitFor()
  const shortcut=await instructions.goto(base+'play.html?source=shortcut',{waitUntil:'commit'})
  assert.ok(shortcut.fromServiceWorker()&&shortcut.ok())
  await instructions.close()

  // Simulate a launch from a home-screen shortcut with no live tabs.
  const race=await context.newPage()
  const launch=await race.goto(new URL(manifest.start_url,base).href)
  assert.ok(launch.fromServiceWorker(),'Cold launch was not served by the game worker')
  await race.waitForSelector('body:not(.loading) #home')
  await race.locator('[data-a="events"]').click()
  await race.locator('[data-e="mode-quick"]').click()
  await race.locator('[data-e="start"]').click()
  await race.locator('.race-speed b').waitFor()
  await race.keyboard.down('w')
  await race.waitForFunction(()=>Number(document.querySelector('.race-speed b')?.textContent)>6)
  await race.keyboard.up('w')
  assert.match(await race.locator('.race-rank').textContent(),/^P[1-4]$/)
  await race.close()
  const phone=await context.newPage()
  await phone.setViewportSize({width:390,height:844})
  await phone.addInitScript(()=>{
    Object.defineProperty(navigator,'platform',{value:'iPhone'})
    if(window===window.top)Object.defineProperty(navigator,'standalone',{value:true})
  })
  const home=await phone.goto(new URL(manifest.start_url,base).href)
  assert.ok(home.fromServiceWorker())
  const game=phone.frameLocator('#sandalaLandscape')
  await game.locator('html[data-clockwise] body:not(.loading) #home').waitFor()
  assert.ok(await game.locator('#rotatePhone').isHidden())
  console.log('Offline Home Screen launch in landscape verified')
  assert.deepEqual(errors,[])
  console.log('Offline cold start, countdown and quick race verified.')
}finally{
  if(server.listening)server.close()
  await context?.close()
  assert.equal(dirname(profile),work)
  rmSync(profile,{recursive:true,force:true,maxRetries:3})
}
