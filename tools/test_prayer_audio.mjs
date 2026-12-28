import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({configFile:false,cacheDir:'.local-tools/prayer-audio-vite',
 server:{host:'127.0.0.1',port:4687,hmr:false,watch:null},optimizeDeps:{entries:['prayerAudio.js']}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 const context=await browser.newContext()
 const pages=await Promise.all([context.newPage(),context.newPage()])
 const errors=[],mp3=[]
 for(const page of pages){
   page.on('pageerror',e=>errors.push(e.message))
   page.on('request',r=>{if(r.url().endsWith('.mp3'))mp3.push(r)})
   await page.route('**/sound-lab',r=>r.fulfill({contentType:'text/html',body:'<button>Enable</button>'}))
   await page.goto(server.resolvedUrls.local[0]+'sound-lab')
   await page.evaluate(async()=>{
     const {createPrayerAudio}=await import('/prayerAudio.js')
     const w=window
     w.events=[];w.offsets=[]
     w.player=createPrayerAudio((on,why)=>w.events.push([on,why]),()=>w.ctx)
     document.querySelector('button').onclick=()=>{
       w.ctx=new AudioContext()
       const gain=w.ctx.createGain.bind(w.ctx)
       w.ctx.createGain=()=>w.gain=gain()
       const source=w.ctx.createBufferSource.bind(w.ctx)
       w.ctx.createBufferSource=()=>{
         const node=source(),start=node.start.bind(node)
         node.start=(t,offset)=>{w.offsets.push(offset);w.duration=node.buffer.duration;start(t,offset)}
         return node
       }
       w.player.unlock()
     }
   })
   assert.equal(await page.evaluate(()=>window.player.play('day:dhuhr')),false)
   assert.equal(await page.evaluate(()=>{
     window.player.update({enabled:true,volume:.4})
     return window.player.play('day:dhuhr')
   }),false)
   await page.click('button')
   await page.waitForFunction(()=>window.ctx.state==='running')
 }
 assert.equal(mp3.length,0)
 const results=await Promise.all(pages.map(page=>page.evaluate(()=>window.player.play('day:dhuhr'))))
 assert.equal(results.filter(Boolean).length,1)
 assert.equal(mp3.length,1)
 assert.equal(mp3[0].headers().range,undefined)
 const active=pages[results.indexOf(true)]
 const data=await active.evaluate(async()=>{
   const {player,ctx}=window
   const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
   await wait(210)
   player.update({paused:true})
   const paused=!player.playing
   await wait(160)
   player.update({paused:false,volume:.27})
   await wait(190)
   const resumed=player.playing,volume=window.gain.gain.value
   player.update({muted:true})
   const muted=!player.playing&&!await player.play('day:asr')
   player.update({muted:false,volume:0})
   const silent=!await player.play('day:asr')
   player.update({volume:.4})
   const repeated=await player.play('day:dhuhr')
   const next=await player.play('day:asr')
   player.stop()
   const pending=player.play('day:maghrib')
   player.dispose()
   return {offsets:window.offsets,duration:window.duration,paused,resumed,volume,muted,silent,
     repeated,next,stopped:!player.playing,cancelled:!await pending,shared:ctx.state==='running'}
 })
 assert.ok(Math.abs(data.duration-154)<1)
 assert.ok(data.paused&&data.resumed&&data.offsets[1]>.1&&data.offsets[2]===0)
 assert.ok(Math.abs(data.volume-.27)<.005)
 assert.ok(data.muted&&data.silent&&!data.repeated&&data.next&&data.stopped&&data.cancelled&&data.shared)
 assert.deepEqual(errors,[])
 console.log('PASS full adhan decode, consent, duplicate suppression across tabs, gain, pause, mute, stop and cancellation')
}finally{
 await browser?.close()
 await server.close()
}
