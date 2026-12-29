// Probe the actual stereo mix through Vite. No device recording or speakers
// are needed. Keep the engine slider down to isolate the surroundings.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {passBy} from '../districtAudio.js'

const rider={x:0,z:0,a:0,v:14}
const toward=passBy(rider,{x:1,z:-12,a:Math.PI,speed:9})
const away=passBy(rider,{x:1,z:12,a:Math.PI,speed:9})
assert.ok(toward.doppler>1&&away.doppler<1)
assert.ok(toward.front>away.front&&toward.pan>0)
assert.ok(passBy({...rider,a:Math.PI},{x:1,z:0,a:0,speed:9}).pan<0)

const server=await createServer({configFile:false,cacheDir:'.local-tools/audio-vite',
 server:{host:'127.0.0.1',port:4593,hmr:false,watch:null},optimizeDeps:{entries:['audio.js']}})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/sound-lab',route=>route.fulfill({contentType:'text/html',body:'<button>Start</button>'}))
 await page.goto(server.resolvedUrls.local[0]+'sound-lab')
 await page.evaluate(async()=>{
   const {createAudio}=await import('/audio.js')
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dest,...rest){
     if(dest instanceof AudioDestinationNode){
       const ctx=this.context,split=ctx.createChannelSplitter(2)
       connect.call(this,split)
       window.probes=[0,1].map(side=>{
         const meter=ctx.createAnalyser()
         meter.fftSize=4096
         split.connect(meter,side)
         return meter
       })
     }
     return connect.call(this,dest,...rest)
   }
   const create=AudioContext.prototype.createStereoPanner
   window.panners=0
   AudioContext.prototype.createStereoPanner=function(){
     window.panners++
     return create.call(this)
   }
   const sound=window.sound=createAudio()
   sound.mix(0,1)
   sound.volume(.86)
   document.querySelector('button').onclick=()=>sound.unlock()
 })
 await page.click('button')
 const read=opts=>page.evaluate(async o=>{
   const {sound,probes}=window,ctx=probes[0].context
   const p={x:0,z:0,a:0,v:o.speed||0,gear:0,rpm:1000,surface:o.surface||'asphalt'}
   const cars=o.car?[{id:1,x:o.car,z:0,a:0,speed:9,visible:true}]:[]
   const echo={town:o.town,quiet:true,cars}
   const options={hour:o.hour??11,weather:o.weather||'clear'}
   sound.mix(0,o.fx??1)
   sound.mute(!!o.mute)
   const until=ctx.currentTime+.8
   const signal=new Float32Array(probes[0].fftSize)
   const accum=[0,0]
   let samples=0
   do{
     if(!o.leave)sound.district(p,echo,options,!!o.helmet)
     sound.update(p,o.menu?'':'ride')
     if(until-ctx.currentTime<.23){
       for(let i=0;i<2;i++){
         probes[i].getFloatTimeDomainData(signal)
         for(const x of signal)accum[i]+=x*x
       }
       samples+=signal.length
     }
     await new Promise(resolve=>setTimeout(resolve,18))
   }while(ctx.currentTime<until)
   const [l,r]=accum.map(x=>Math.sqrt(x/samples))
   return {l,r,energy:Math.hypot(l,r)}
 },opts)
 const right=await read({car:3}),left=await read({car:-3}),far=await read({car:62})
 const field=await read({}),town=await read({town:true}),night=await read({hour:22})
 const dry=await read({speed:12}),gravel=await read({speed:12,surface:'gravel'})
 const rain=await read({weather:'rain',helmet:true})
 const muted=await read({car:3,mute:true}),off=await read({car:3,fx:0})
 const menu=await read({menu:true}),again=await read({car:3}),exit=await read({leave:true})
 console.table({right,left,far,field,town,night,dry,gravel,rain,muted,off,menu,again,exit})
 assert.ok(right.r>right.l*2&&left.l>left.r*2)
 assert.ok(right.energy>far.energy*2)
 assert.ok(field.energy>.0006&&town.energy>.0005&&night.energy>.0006)
 assert.ok(gravel.energy>dry.energy*1.4&&rain.energy>field.energy)
 for(const s of [muted,off,menu,exit])assert.ok(s.energy<.00015)
 assert.ok(again.r>again.l*2)
 assert.equal(await page.evaluate(()=>window.panners),2)
 assert.deepEqual(errors,[])
 console.log('PASS stereo traffic, distance, Doppler, rural day/night, town, gravel, rain, mute, menus, exit and re-entry')
}finally{
 await browser.close()
 await server.close()
}
