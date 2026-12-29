// Read PCM from the actual Web Audio graph, with no speaker or microphone.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({configFile:false,cacheDir:'.local-tools/mixer-vite',
 server:{host:'127.0.0.1',port:4689,hmr:false,watch:null},optimizeDeps:{entries:['audio.js']}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 const page=await browser.newPage({hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/sound-lab',r=>r.fulfill({contentType:'text/html',body:'<button>Start</button>'}))
 await page.goto(server.resolvedUrls.local[0]+'sound-lab')
 const initial=await page.evaluate(async()=>{
   const {createAudio}=await import('/audio.js')
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dest,...args){
     if(dest instanceof AudioDestinationNode){
       const probe=window.probe=this.context.createAnalyser()
       probe.fftSize=4096
       connect.call(this,probe)
     }
     return connect.call(this,dest,...args)
   }
   const sound=window.sound=createAudio()
   sound.observeVolume(level=>{window.level=level})
   sound.mix(0,1)
   sound.channels({adhan:.32,ambience:.86})
   sound.menu(true)
   document.querySelector('button').onclick=()=>sound.unlock()
   return [!!sound.context,sound.phone('call'),window.level.adhan]
 })
 assert.deepEqual(initial,[false,false,.32])
 await page.locator('button').tap()
 await page.waitForFunction(()=>window.sound.context.state==='running')
 const test=await page.evaluate(async()=>{
   const {sound,probe}=window,ctx=sound.context
   const pcm=new Float32Array(probe.fftSize)
   const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
   const energy=()=>{
     probe.getFloatTimeDomainData(pcm)
     return Math.sqrt(pcm.reduce((sum,x)=>sum+x*x,0)/pcm.length)
   }
   const read=async(mode='',p={},duration=.55)=>{
     const end=ctx.currentTime+duration
     do{sound.update(p,mode);await sleep(18)}while(ctx.currentTime<end)
     return energy()
   }
   const menu=await read('',{},.83)
   sound.menu(false)
   const tail=await read('',{},.086),off=await read('',{},.84)
   const taps=[]
   for(const type of ['tap','unlock','app','confirm','message','delivery','call']){
     const started=sound.phone(type),duplicate=sound.phone(type)
     await sleep(64)
     taps.push({type,started,duplicate,energy:energy()})
     await sleep(170)
   }
   sound.priority({radio:true})
   const noMessage=!sound.phone('message')
   sound.priority({radio:false,adhan:true})
   const noDelivery=!sound.phone('delivery')
   sound.priority({adhan:false})
   sound.channels({notification:0,ringtone:0,interface:0,emergency:0})
   await sleep(720)
   const silent=!sound.phone('message')&&!sound.phone('call')&&!sound.phone('tap')
   const rider={v:0,siren:1}
   const police=await read('ride',rider)
   sound.priority({adhan:true})
   const ducked=await read('ride',rider)
   sound.priority({adhan:false})
   rider.emergency=true
   const ambulanceOff=await read('ride',rider)
   sound.channels({emergency:1,police:0})
   const ambulance=await read('ride',rider)
   rider.emergency=false
   const policeOff=await read('ride',rider)
   sound.dispose()
   sound.unlock()
   await sleep(50)
   const closed=!sound.context&&ctx.state==='closed'
   return {menu,tail,off,taps,noMessage,noDelivery,silent,police,ducked,ambulanceOff,ambulance,policeOff,closed}
 })
 console.log(test)
 assert.ok(test.menu>.0004&&test.tail>.0002&&test.off<.0001)
 for(const tap of test.taps)assert.ok(tap.started&&!tap.duplicate&&tap.energy>.0001,tap.type)
 assert.ok(test.noMessage&&test.noDelivery&&test.silent&&test.closed)
 assert.ok(test.police>.003&&test.ambulance>.003&&test.ducked<test.police*.25)
 assert.ok(test.ambulanceOff<.0001&&test.policeOff<.0001)
 assert.deepEqual(errors,[])
 console.log('PASS menu fade, phone sounds, deduplication, silent channels, Adhan, radio priority, sirens and disposal')
}finally{
 await browser?.close()
 await server.close()
}
