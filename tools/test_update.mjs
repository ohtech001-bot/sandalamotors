// A small site published several times through the real worker generator.
// Checks that players get the newest version and that an open ride survives.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {dirname,extname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {buildOffline} from './offline.mjs'

const work=fileURLToPath(new URL('../.local-tools/',import.meta.url))
mkdirSync(work,{recursive:true})
const pwa=readFileSync(new URL('../pwa.js',import.meta.url),'utf8').replace('import.meta.env.PROD','true')
// The page says when its own downloads are done, here at once.
const load="export const settled=Promise.resolve()"
const site=mkdtempSync(join(work,'update-')),out=join(site,'dist')
function publish(version,build=buildOffline){
  rmSync(out,{recursive:true,force:true})
  for(const folder of ['assets','credits'])mkdirSync(join(out,folder),{recursive:true})
  writeFileSync(join(out,'credits','note.txt'),'Sandala')
  writeFileSync(join(out,'assets','late-'+version+'.js'),'export const version='+version)
  writeFileSync(join(out,'index.html'),`<!doctype html><html><title>Sandala</title><script type="module">
    import {checkForUpdate} from './assets/pwa.js'
    window.check=checkForUpdate;window.addEventListener('sandala-update',()=>{window.notified=true})
    window.version=${version};window.late=()=>import('./assets/late-${version}.js').then(m=>m.version)</script></html>`)
  writeFileSync(join(out,'assets','pwa.js'),pwa)
  writeFileSync(join(out,'assets','worldLoad.js'),load)
  build(out)
}
const mime={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json','.txt':'text/plain'}
let stall=false,slow=false
const server=createServer((req,res)=>{
  const path=req.url.split('?')[0],file=join(out,path==='/'?'index.html':path)
  if(path==='/index.html'){res.writeHead(301,{location:'/'});res.end();return}
  if(stall&&path==='/')return
  if(slow&&path==='/'){
    setTimeout(()=>{res.writeHead(200,{'Content-Type':'text/html'});res.end('<title>Slow but fresh</title>')},4500)
    return
  }
  if(!existsSync(file)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-store'});res.end(readFileSync(file))
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:'chrome'})
try{
  const context=await browser.newContext()
  context.setDefaultTimeout(20000)
  const version=page=>page.evaluate(()=>window.version)
  const names=page=>page.evaluate(()=>caches.keys())
  const worker=page=>page.evaluate(async()=>{
    const r=await navigator.serviceWorker.ready
    const published=(await (await fetch('./sw.js',{cache:'no-store'})).text()).match(/'([0-9a-f]{20})'/)[1]
    return published+(r.waiting||r.installing||r.active?.state!=='activated'?' pending':'')
  })
  // The version named in sw.js on the server is saved and in charge.
  const settled=async page=>{
    for(let i=0;i<120;i++){
      // The new cache can appear between two browser calls. Check the
      // registration last so an installing worker cannot look ready.
      const keys=await names(page)
      const now=await worker(page)
      if(keys.some(n=>n.endsWith(now)))return
      await page.waitForTimeout(250)
    }
    assert.fail('The new version was never saved')
  }
  // Reproduce a phone still controlled by the original cache-first worker.
  // Even a new query string on the root URL used to open the old document.
  publish(0)
  writeFileSync(join(out,'legacy.html'),'<title>Existing install</title>')
  writeFileSync(join(out,'sw.js'),`self.addEventListener('fetch',e=>{
    if(e.request.mode==='navigate'&&new URL(e.request.url).pathname==='/'){
      e.respondWith(new Response('<title>Cached menu</title>',{headers:{'Content-Type':'text/html'}}))
    }
  })`)
  const legacy=await browser.newPage()
  await legacy.goto(base+'legacy.html')
  await legacy.evaluate(async()=>{
    localStorage.setItem('saved-ride','preserved')
    await navigator.serviceWorker.register('./sw.js')
    await navigator.serviceWorker.ready
  })
  await legacy.goto(base+'?refresh=1')
  assert.equal(await legacy.title(),'Cached menu')
  publish(1)
  await legacy.goto(base+'play.html')
  assert.equal(await version(legacy),1)
  await settled(legacy)
  await legacy.goto(base)
  assert.equal(await version(legacy),1)
  assert.equal(await legacy.evaluate(()=>localStorage.getItem('saved-ride')),'preserved')
  await legacy.close()
  console.log('PASS legacy cache recovery via play.html and subsequent root navigation')
  const ride=await context.newPage()
  await ride.goto(base);await settled(ride);await ride.reload()
  assert.equal(await version(ride),1)
  assert.equal(await ride.evaluate(()=>window.check()),'current')
  assert.equal(await ride.locator('html').getAttribute('data-release'),await worker(ride))
  await ride.evaluate(()=>localStorage.setItem('saved-ride','keep'))

  publish(2)
  await ride.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  await settled(ride)
  await ride.waitForFunction(()=>window.notified&&document.documentElement.dataset.update==='ready')
  assert.equal(await version(ride),1,'An open ride must not reload by itself')
  assert.equal(await ride.evaluate(()=>window.late()),1,'An open ride lost a file of its version')
  await ride.reload()
  assert.equal(await version(ride),2,'A refresh must open the new version')
  assert.equal(await ride.evaluate(()=>window.late()),2)
  assert.equal(await ride.evaluate(()=>localStorage.getItem('saved-ride')),'keep')
  assert.equal(await ride.evaluate(()=>window.check()),'current')

  // A browser without service workers can still check from settings or when
  // brought back online. A page in use is never forcibly reloaded.
  const plain=await browser.newPage({serviceWorkers:'block'})
  await plain.addInitScript(()=>{delete Navigator.prototype.serviceWorker})
  await plain.goto(base)
  assert.equal(await plain.evaluate(()=>window.check()),'current')
  publish(3)
  await plain.evaluate(()=>window.dispatchEvent(new Event('online')))
  await plain.waitForFunction(()=>window.notified)
  assert.equal(await plain.evaluate(()=>window.check()),'ready')
  assert.equal(await version(plain),2)
  await plain.close()

  // Repeat the quiet visit. A stuck waiting version shows up within a few rounds.
  let latest=3
  while(latest<12){
    publish(++latest)
    const page=await context.newPage();await page.goto(base)
    assert.equal(await version(page),latest);await settled(page);await page.close()
  }

  publish(++latest)
  await ride.close()
  const visit=await context.newPage()
  await visit.goto(base+'?source=shortcut')
  assert.equal(await version(visit),latest,'The first visit after publishing must open the new version')
  assert.equal(await visit.evaluate(()=>window.late()),latest)
  await settled(visit);await visit.reload();await visit.waitForTimeout(400)
  assert.equal((await names(visit)).length,1,'Old versions must not pile up')

  slow=true
  await visit.goto(base+'play.html?update=1')
  assert.equal(await visit.title(),'Slow but fresh','A manual update must wait beyond the default fallback timer')
  slow=false
  await visit.goto(base)
  stall=true
  const start=Date.now()
  await visit.reload()
  assert.equal(await version(visit),latest)
  assert.ok(Date.now()-start<8000,'A stalled network must fall back to the saved version')
  server.close();server.closeAllConnections();await context.setOffline(true)
  await visit.reload()
  assert.equal(await version(visit),latest)
  assert.equal(await visit.evaluate(()=>window.late()),latest)
  assert.equal(await visit.evaluate(()=>window.check()),'unavailable')
  console.log('PASS redirect-safe update, foreground and manual checks, open ride and save kept, one saved copy, slow network and offline')
}finally{
  await browser.close()
  if(server.listening){server.close();server.closeAllConnections()}
  assert.equal(join(dirname(site),'/'),join(work,'/'))
  rmSync(site,{recursive:true,force:true,maxRetries:3})
}
