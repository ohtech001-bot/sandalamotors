// Exercise the actual audio graph in a fresh Chrome context without the game
// renderer. Only the bundler's ?url import is supplied by the test harness.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'

const root=new URL('../',import.meta.url)
const script=readFileSync(new URL('audio.js',root),'utf8')
const street=readFileSync(new URL('streetSound.js',root),'utf8')
const filename=script.match(/from '\.\/(.+\.wav)\?url'/)[1]
const wav=readFileSync(new URL(filename,root))
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<button>Start</button>'})
   if(url.pathname==='/audio.js')return route.fulfill({contentType:'text/javascript',body:script})
   if(url.pathname==='/streetSound.js')return route.fulfill({contentType:'text/javascript',body:street})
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
       const probe=window.probe=this.context.createAnalyser()
       probe.fftSize=8192
       probe.smoothingTimeConstant=0
       original.call(this,probe)
       const split=this.context.createChannelSplitter(2)
       original.call(this,split)
       window.stereo=[0,1].map(i=>{
         const meter=this.context.createAnalyser()
         meter.fftSize=4096
         split.connect(meter,i)
         return meter
       })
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
   audio.mix(1,0)
   audio.volume(.75)
   document.querySelector('button').onclick=()=>audio.unlock()
 })
 await page.click('button')
 await page.waitForFunction(()=>window.clips.length===2&&window.probe.context.state==='running')
 const read=props=>page.evaluate(async props=>{
   const {audio,probe}=window
   audio.mix(props.engine??1,props.effects??0)
   audio.mute(!!props.muted)
   const p={x:0,z:0,a:0,rpm:4200,v:16,gear:2,throttle:.85,voice:1,...props}
   // Use audio clock for envelope settling, independent of the visual refresh.
   const until=probe.context.currentTime+.49
   while(probe.context.currentTime<until){
     audio.update(p,props.mode??'ride',props.racers)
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
   const rms=buffer=>Math.sqrt(buffer.reduce((sum,x)=>sum+x*x,0)/buffer.length)
   const [left,right]=window.stereo.map(meter=>{
     const buffer=new Float32Array(meter.fftSize)
     meter.getFloatTimeDomainData(buffer)
     return buffer
   })
   return {rms:rms(pcm),left:rms(left),right:rms(right),diff:rms(left.map((x,i)=>x-right[i])),centroid:total?weighted/total:0,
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
 const effects={engine:0,effects:1,v:0}
 const field=await read({...effects,hour:10,roadKind:'track'})
 const rain=await read({...effects,hour:9,weather:'rain'})
 const helmet=await read({...effects,hour:9,weather:'rain',camera:3})
 const map=await read({...effects,hour:9,weather:'rain',mode:''})
 const left=await read({...effects,audibleCar:{x:-3,z:0,a:0,v:6}})
 const right=await read({...effects,audibleCar:{x:3,z:0,a:0,v:6}})
 const approaching=await read({...effects,audibleCar:{x:0,z:4,a:0,v:22}})
 const receding=await read({...effects,audibleCar:{x:0,z:-4,a:0,v:22}})
 const rival=await read({...effects,racers:[{x:-3,z:0,a:0,v:22,rpm:7500}]})
 const wall=await read({wallLeft:1})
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
 console.table({field,rain,map,left,right,approaching,receding,rival,wall,helmet},['rms','peak','left','right','diff','centroid'])
 assert.ok(field.rms>.0003&&rain.rms>field.rms*1.4&&map.rms<.0001)
 assert.ok(left.left>3*left.right&&right.right>3*right.left)
 assert.ok(approaching.peak>receding.peak*1.08)
 assert.ok(rival.left>rival.right*2)
 assert.ok(wall.diff>cruise.diff+.0001&&helmet.centroid<rain.centroid*.78)
 assert.deepEqual(errors,[])
 console.log('PASS engine RPM, load, overrun, gear cut, bike voice, electric rotor, surfaces, air, mute and pause')
 console.log('PASS ambient sound, rain, map silence, stereo traffic, Doppler, rival, wall returns and helmet')
}finally{await browser.close()}
