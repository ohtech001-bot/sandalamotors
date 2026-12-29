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
const site=mkdtempSync(join(work,'update-')),out=join(site,'dist')
function publish(version,build=buildOffline){
  rmSync(out,{recursive:true,force:true})
  for(const folder of ['assets','credits'])mkdirSync(join(out,folder),{recursive:true})
  writeFileSync(join(out,'credits','note.txt'),'Sandala')
  writeFileSync(join(out,'assets','late-'+version+'.js'),'export const version='+version)
  writeFileSync(join(out,'index.html'),`<!doctype html><title>Sandala</title><script type="module" src="./assets/pwa.js"></script><script type="module">
    window.version=${version};window.late=()=>import('./assets/late-${version}.js').then(m=>m.version)</script>`)
  writeFileSync(join(out,'assets','pwa.js'),pwa)
  build(out)
}
const mime={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json','.txt':'text/plain'}
let stall=false
const server=createServer((req,res)=>{
  const path=req.url.split('?')[0],file=join(out,path==='/'?'index.html':path)
  if(stall&&path.endsWith('index.html'))return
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
    return (await (await fetch('./sw.js',{cache:'no-store'})).text()).match(/'([0-9a-f]{20})'/)[1]+(r.waiting||r.installing?' pending':'')
  })
  // The version named in sw.js on the server is saved and in charge.
  const settled=async page=>{
    for(let i=0;i<120;i++){
      const now=await worker(page)
      if((await names(page)).some(n=>n.endsWith(now)))return
      await page.waitForTimeout(250)
    }
    assert.fail('The new version was never saved')
  }
  publish(1)
  const ride=await context.newPage()
  await ride.goto(base);await settled(ride);await ride.reload()
  assert.equal(await version(ride),1)

  publish(2)
  await ride.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  await settled(ride)
  assert.equal(await version(ride),1,'An open ride must not reload by itself')
  assert.equal(await ride.evaluate(()=>window.late()),1,'An open ride lost a file of its version')
  await ride.reload()
  assert.equal(await version(ride),2,'A refresh must open the new version')
  assert.equal(await ride.evaluate(()=>window.late()),2)

  // Repeat the quiet visit. A stuck waiting version shows up within a few rounds.
  let latest=2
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

  stall=true
  const start=Date.now()
  await visit.reload()
  assert.equal(await version(visit),latest)
  assert.ok(Date.now()-start<8000,'A stalled network must fall back to the saved version')
  server.close();server.closeAllConnections();await context.setOffline(true)
  await visit.reload()
  assert.equal(await version(visit),latest)
  assert.equal(await visit.evaluate(()=>window.late()),latest)
  console.log('PASS new version on first visit and refresh, open ride kept, one saved copy, slow network and offline')
}finally{
  await browser.close()
  if(server.listening){server.close();server.closeAllConnections()}
  assert.equal(join(dirname(site),'/'),join(work,'/'))
  rmSync(site,{recursive:true,force:true,maxRetries:3})
}
