// Exercise the actual audio graph in a fresh Chrome context without the game
// renderer. Only the bundler's ?url import is supplied by the test harness.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'

const root=new URL('../',import.meta.url)
const script=readFileSync(new URL('audio.js',root),'utf8')
const filename=script.match(/from '\.\/(.+\.wav)\?url'/)[1]
const wav=readFileSync(new URL(filename,root))
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<button>Start</button>'})
   if(url.pathname==='/audio.js')return route.fulfill({contentType:'text/javascript',body:script})
   if(['/districtAudio.js','/worldLoad.js'].includes(url.pathname))return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL(url.pathname.slice(1),root),'utf8')})
   if(url.pathname==='/'+filename){
     if(url.search==='?url')return route.fulfill({contentType:'text/javascript',body:'export default "/'+filename+'"'})
     return route.fulfill({contentType:'audio/wav',body:wav})
   }
   return route.abort()
 })
 await page.goto('http://localhost/')
 await page.evaluate(async()=>{
   const {createAudio}=await import('/audio.js')
   const original=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(to,...args){
     if(to instanceof AudioDestinationNode){
       window.output=this
       const probe=window.probe=this.context.createAnalyser()
       probe.fftSize=8192
       probe.smoothingTimeConstant=0
       original.call(this,probe)
     }
     return original.call(this,to,...args)
   }
   const begin=AudioBufferSourceNode.prototype.start
   window.clips=[]
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.loop&&this.buffer.duration<2)window.clips.push(this)
     return begin.apply(this,args)
   }
   const create=AudioContext.prototype.createOscillator
   window.oscillators=[]
   AudioContext.prototype.createOscillator=function(){
     const node=create.call(this)
     window.oscillators.push(node)
     return node
   }
   const audio=window.audio=createAudio()
   audio.mix(0,1)
   audio.volume(.75)
   const button=document.querySelector('button')
   button.onclick=()=>{
     audio.unlock()
     const ctx=audio.context,meter=ctx.createAnalyser()
     meter.fftSize=32768
     window.output.connect(meter)
     const end=ctx.currentTime+.24,timeout=performance.now()+4000
     audio.cue(button.dataset.action)
     window.clicked=(async()=>{
       while(ctx.currentTime<end){
         if(performance.now()>timeout)throw Error('Menu sound clock stalled')
         await new Promise(done=>setTimeout(done,10))
       }
       const samples=new Float32Array(meter.fftSize)
       meter.getFloatTimeDomainData(samples)
       window.output.disconnect(meter)
       return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)
     })()
   }
 })
 const button=page.locator('button')
 const press=async(action,props={})=>{
   await page.evaluate(async({action,props})=>{
     document.querySelector('button').dataset.action=action
     const audio=window.audio
     audio.mute(!!props.muted)
     audio.mix(0,props.effects??1)
     audio.volume(props.volume??.75)
     // Exercise the cue at a settled slider level, after the short volume ramp.
     if(props.volume)await new Promise(done=>setTimeout(done,300))
     if(props.resume)await audio.context.suspend()
     window.clicked=null
   },{action,props})
   if(props.resume)await button.press('Enter')
   else await button.tap()
   return page.evaluate(()=>window.clicked)
 }
 const launch=await press('explore')
 assert.ok(launch>.003,'first touch is audible with engine volume at zero')
 const tap=await press('settings',{resume:true})
 assert.ok(tap>.003,'keyboard after suspension')
 const focus=await press('focus')
 assert.ok(focus>.0005&&focus<tap)
 for(const action of ['play','events','garage','dealer','shop','help','full']){
   assert.ok(await press(action)>.003,'audible menu cue for '+action)
 }
 assert.ok(await press('settings',{volume:.15})<tap*.65)
 for(const options of [{effects:0},{volume:0},{muted:true}])assert.equal(await press('play',options),0)
 assert.ok(await press('audio')>.001)
 console.log('PASS menu touch, keyboard, resume, FX mix, volume and mute', {launch,tap})
 await page.waitForFunction(()=>window.clips.length===2&&window.probe.context.state==='running')
 const read=props=>page.evaluate(async props=>{
   const {audio,probe}=window
   audio.mix(props.engine??1,props.effects??0)
   audio.mute(!!props.muted)
   const p={rpm:4200,v:16,gear:2,throttle:.85,voice:1,...props}
   // Use audio clock for envelope settling, independent of the visual refresh.
   const until=probe.context.currentTime+.49
   while(probe.context.currentTime<until){
     audio.update(p,props.mode??'ride')
     await new Promise(done=>setTimeout(done,15))
   }
   const pcm=new Float32Array(probe.fftSize)
   const freq=new Float32Array(probe.frequencyBinCount)
   probe.getFloatTimeDomainData(pcm);probe.getFloatFrequencyData(freq)
   const step=probe.context.sampleRate/probe.fftSize
   let total=0,weighted=0
   for(let i=1;i<freq.length;i++){
     const power=10**(freq[i]/10)
     total+=power;weighted+=power*i*step
   }
   const tones=window.oscillators.filter(o=>o.type==='sine').map(o=>o.frequency.value)
   return {rms:Math.sqrt(pcm.reduce((sum,x)=>sum+x*x,0)/pcm.length),centroid:total?weighted/total:0,
     peak:freq.indexOf(Math.max(...freq))*step,rate:window.clips[1].playbackRate.value,tones}
 },props)
 const idle=await read({gear:0,rpm:1250,v:0,throttle:0})
 const cruise=await read({})
 const tallerGear=await read({v:29,gear:4})
 const fast=await read({gear:5,rpm:9400,v:40,mode:'race'})
 const coast=await read({throttle:0})
 const heavy=await read({voice:.72})
 const cut=await read({shift:.08})
 const electric=await read({electric:true,rpm:7200,v:28})
 const sand=await read({surface:'sand',engine:0,effects:1})
 const wet=await read({surface:'wet',engine:0,effects:1})
 const airborne=await read({surface:'sand',airHeight:1,engine:0,effects:1})
 const silent=await read({engine:0})
 const muted=await read({effects:1,muted:true})
 const paused=await read({mode:''})
 await page.evaluate(()=>{window.stopPreview=window.audio.throttle(1.28,true)})
 const preview=await read({mode:'showroom'})
 const sweep=await read({mode:'showroom'})
 await page.evaluate(()=>window.stopPreview())
 const closed=await read({mode:'showroom'})
 assert.ok(preview.rms>.005&&sweep.rms>.005)
 assert.ok(sweep.peak>preview.peak+150)
 assert.ok(closed.rms<.0001)
 console.table({idle,cruise,tallerGear,fast,coast,heavy,cut,electric,sand,wet,airborne,silent,muted,paused},
   ['rms','centroid','peak','rate'])
 assert.ok(idle.rms>.001&&fast.rms>.004)
 assert.ok(cruise.rate>idle.rate*1.5&&fast.rate>cruise.rate*1.8)
 assert.ok(Math.abs(tallerGear.rate-cruise.rate)<.025)
 assert.ok(cruise.tones.some(n=>Math.abs(n-(38+17.8*16))<1))
 assert.ok(tallerGear.tones.some(n=>Math.abs(n-(38+17.8*29))<1))
 assert.ok(fast.centroid>idle.centroid*1.7&&fast.centroid>cruise.centroid*1.3)
 assert.ok(heavy.rate<cruise.rate*.82)
 assert.ok(coast.rms<cruise.rms*.85&&cut.rms<cruise.rms*.65)
 assert.ok(Math.abs(electric.peak-(103+1010*.6))<10)
 assert.ok(sand.rms>.0005&&wet.centroid>sand.centroid*1.5&&airborne.rms<sand.rms*.7)
 assert.ok(muted.rms<.0001&&silent.rms<.0001&&paused.rms<.0001)
 assert.deepEqual(errors,[])
 console.log('PASS engine RPM, load, overrun, gear cut, bike voice, electric rotor, surfaces, air, mute and pause')
}finally{await browser.close()}
