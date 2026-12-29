// Opt-in integration test, never part of the offline build or unit suite.
// Plays a short interval directly from Nablus. No audio capture or storage.
import {chromium,webkit,devices} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {station} from '../radio.js'

const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<button id="start">Listen</button><button id="pause">Pause</button>
<script type="module">
import {createRadio} from '/radio.js'
const Native=window.Audio
window.Audio=function(){
 const audio=window.probe=new Native()
 if(${process.argv.includes('--gain')})Object.defineProperty(audio,'volume',{get:()=>1,set(){}})
 return audio
}
let ctx
window.transitions=[]
const player=window.player=createRadio({
 preferences:{master:.35,radioVolume:.35},
 context:()=>ctx??=new AudioContext(),
 onChange:s=>transitions.push(s.status)
})
document.querySelector('#start').onclick=player.play
document.querySelector('#pause').onclick=player.pause
</script>`
const js=readFileSync(new URL('../radio.js',import.meta.url))
const server=createServer((req,res)=>{
 if(req.url==='/')res.writeHead(200,{'Content-Type':'text/html'}).end(html)
 else if(req.url==='/radio.js')res.writeHead(200,{'Content-Type':'text/javascript'}).end(js)
 else res.writeHead(404).end()
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
let browser
try{
 const arg=process.argv.find(s=>s.startsWith('--webkit='))
 const ios=!!arg||process.argv.includes('--webkit')
 const android=process.argv.includes('--android')
 browser=ios?await webkit.launch(arg?{executablePath:arg.slice(9)}:{}):await chromium.launch({channel:'chrome'})
 const page=await browser.newPage(ios?devices['iPhone 13']:android?devices['Pixel 7']:{})
 console.log(ios?'WebKit emulation':android?'Chrome Android emulation':'Chrome desktop',browser.version())
 const errors=[]
 let requests=0
 page.on('pageerror',e=>errors.push(e.message))
 page.on('requestfailed',req=>{
   const message=req.failure()?.errorText
   if(message!=='net::ERR_ABORTED')console.log('Request failure',message)
 })
 page.on('request',req=>{if(req.url()===station.stream)requests++})
 page.on('response',res=>{
   if(res.url()!==station.stream)return
   const h=res.headers()
   console.log('Status',res.status(),h['content-type'],h['icy-name'],h['access-control-allow-origin'])
 })
 const report=()=>page.evaluate(()=>({
   status:window.player.state.status,time:window.probe?.currentTime,ready:window.probe?.readyState,
   decodedBytes:window.probe?.webkitAudioDecodedByteCount,code:window.probe?.error?.code,events:window.transitions
 }))
 try{
   await page.goto('http://127.0.0.1:'+server.address().port)
   assert.equal(requests,0)
   await page.click('#start')
   const waitLive=()=>page.waitForFunction(()=>window.player.state.playing,null,{timeout:25000})
   await waitLive()
   const begin=await report()
   await page.waitForTimeout(6500)
   const after=await report()
   console.log('Before, after',begin,after)
   assert.ok(after.time>begin.time+3)
   assert.equal(after.status,'playing')
   if(process.argv.includes('--gain'))assert.equal(await page.evaluate(()=>window.probe.crossOrigin),'anonymous')
   if(after.decodedBytes!=null)assert.ok(after.decodedBytes>0)
   await page.evaluate(()=>window.player.interrupt('adhan',true))
   assert.equal((await report()).status,'paused')
   assert.equal(await page.evaluate(()=>window.probe.hasAttribute('src')),false)
   await page.waitForTimeout(600)
   await page.evaluate(()=>window.player.interrupt('adhan',false))
   await waitLive()
   assert.equal(requests,2)
   await page.click('#pause')
   assert.equal((await report()).status,'paused')
   assert.deepEqual(errors,[])
   console.log('Confirmed live playback, Adhan suspension, reconnect and explicit pause')
 }catch(e){
   console.log(await report(),errors)
   throw e
 }finally{await page.evaluate(()=>window.player?.dispose())}
}finally{
 await browser?.close()
 server.close()
}

