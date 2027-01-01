import {quiet} from './worldLoad.js'
import engineURL from './music-5s-bb1afbd80acd.wav?url'
import {districtAudio} from './districtAudio.js'

// Optional, owner-approved vocal recording. An empty slot does not issue a
// request. Keep direct ES-module use working without the Vite transform.
let vocalURL='',lineAssets={}
try{
 lineAssets=import.meta.glob('./assets/voice/*.wav',{eager:true,query:'?url',import:'default'})
 const assets=import.meta.glob('./assets/voice/menu-nasheed.mp3',{eager:true,query:'?url',import:'default'})
 vocalURL=Object.values(assets)[0]||''
}catch{ /* Unbundled audio lab. */ }

// Synthesize short mechanical clicks, glass and vibration motor pulses. The
// two resonances decay at different rates, like the case around a phone.
function phoneBuffer(ctx,kind,preset){
 const ring=kind==='delivery'||kind==='call'
 const gestures={tap:[810,.052,.12],app:[630,.093,.1],unlock:[1320,.14,.13],
   confirm:[950,.102,.15],message:[1770,.23,.15]}
 const [hz,duration,level]=ring?[[865,.205,.17],[525,.14,.17],[189,.25,.21]][preset]:gestures[kind]
 const bursts=kind==='call'?4:ring||kind==='unlock'?2:1
 const gap=ring?duration+.07:.061
 const rate=24000,buffer=ctx.createBuffer(1,Math.ceil((duration+gap*(bursts-1))*rate),rate)
 const samples=buffer.getChannelData(0)
 for(let b=0;b<bursts;b++){
   let phase=0
   for(let i=0;i<duration*rate;i++){
     const t=i/rate,u=t/duration,attack=Math.min(1,t*340)
     const sweep=ring?.03*Math.sin(142*t):.27*Math.exp(-32*u)-.15*u
     phase+=Math.PI*2*hz*(1+sweep)/rate
     const body=Math.sin(phase)+.32*Math.sin(phase*2.17)+.12*Math.sin(phase*3.65)
     const envelope=ring?Math.sin(u*Math.PI)**.65:Math.exp(-5*u)*(1-u)
     const contact=(Math.random()-.5)*Math.exp(-t*390)
     samples[i+Math.round(b*gap*rate)]+=level*attack*(body*envelope+contact)
   }
 }
 return buffer
}

// Resonance of each menu switch in Hz. Keep the attack audible on a phone
// even when the low end of the heavier ignition switches drops out.
const switchHz={
 focus:690,explore:285,play:316,events:377,garage:235,dealer:420,shop:480,
 settings:535,help:615,full:455,audio:570
}

// Short crossfaded sections of the generated engine sound. Gain, pitch and load
// follow the simulation instead of replaying a prerecorded acceleration.
export function createAudio(){
 let ctx,master,engine,bus,wind,hiss,road,siren,echoSiren,horn,sirenPan,sirenTurn=0,sirenAt=0,gust=0,slide,sample,rev,low,high,room,noise
 let motor,intake,exhaust,grit,rain,engineLevel=1,effectLevel=1,muted=false
 let lastShift=0,lastFall=false,lastBoost=false,beepAt=0,volume=.65,cutUntil=0
 const levels={ambience:1,interface:1,vehicle:1,footsteps:1,collision:1,police:1,
   emergency:1,ringtone:1,notification:1,nasheed:0,adhan:1}
 const track={},phoneSounds=new Map(),playing=new Set(),lastPhone=new Map()
 const abort=new AbortController()
 let duck,menuOpen=false,radio=false,adhan=false,disposed=false
 let vocal,vocalBuffer,loading=false,failed=false,police,emergency
 const observers=new Set()
 const lines=new Map(),talking=new Set()
 let session=0
 function endLines(){
   session++
   for(const node of talking){node.stop();node.disconnect()}
   talking.clear()
 }
 async function line(name){
   const cash=name==='coins'
   const enabled=()=>ctx&&!disposed&&!muted&&!document.hidden&&volume&&effectLevel&&!adhan&&!radio
   if(!enabled()||!lines.has(name))return
   const current=session
   const buffer=await lines.get(name)
   if(!enabled()||session!==current||!buffer)return
   if(!cash)endLines()
   const source=ctx.createBufferSource(),out=gain(cash?.83:name==='thanks'?.95:.72,cash?track.interface:bus)
   source.buffer=buffer;source.connect(out)
   source.onended=()=>{talking.delete(source);source.disconnect();out.disconnect()}
   talking.add(source)
   source.start()
 }
 const unit=x=>Math.min(1,Math.max(0,Number(x)||0))
 function gain(v=0,to=bus){
   const node=ctx.createGain();node.gain.value=v;node.connect(to);return node
 }
 function set(param,value,ramp=.06){
   if(ctx)param.setTargetAtTime(value,ctx.currentTime,ramp)
 }
 function loop(buffer){
   const source=ctx.createBufferSource(),level=gain(0,engine)
   source.buffer=buffer;source.loop=true;source.connect(level);source.start()
   return {source,level:level.gain}
 }
 function filtered(freq,q,to=track.vehicle){
   const source=ctx.createBufferSource()
   source.buffer=noise;source.loop=true
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
   const levelNode=gain(0,to)
   source.connect(filter).connect(levelNode);source.start()
   return {source,filter,level:levelNode.gain}
 }
 function wave(type,hz,to=track.vehicle){
   const node=ctx.createOscillator(),level=gain(0,to)
   node.type=type;node.frequency.value=hz;node.connect(level);node.start()
   return {source:node,level:level.gain}
 }
 function oneShot(type,hz,endHz,len,level,delay=0,to=track.interface,attack=.008){
   if(!ctx||muted||!volume||disposed)return
   const t=ctx.currentTime+delay,out=gain(0,to),source=type==='noise'?ctx.createBufferSource():ctx.createOscillator()
   let node=source
   if(type==='noise'){
     source.buffer=noise
     if(hz){
       node=ctx.createBiquadFilter()
       node.type='bandpass'
       node.Q.value=.84
       source.connect(node)
     }
   }else source.type=type
   if(hz){node.frequency.setValueAtTime(hz,t);node.frequency.exponentialRampToValueAtTime(endHz,t+len)}
   out.gain.setValueAtTime(.0001,t);out.gain.linearRampToValueAtTime(level,t+attack)
   out.gain.exponentialRampToValueAtTime(.0001,t+len)
   source.onended=()=>{source.disconnect();node.disconnect();out.disconnect()}
   node.connect(out);source.start(t);source.stop(t+len+.02)
 }
 function cue(action){
   if(!ctx||muted||!volume||!effectLevel)return
   // Legacy notification toasts share the keyboard focus sound.
   if((radio||adhan)&&action==='focus')return
   if(!Object.hasOwn(switchHz,action)){
     oneShot('sine',520,390,.062,.072)
     return
   }
   // A short detent, the body of the switch, then the spring snapping back.
   // Synthesize immediately on the FX bus, without waiting for engine decode.
   const hz=switchHz[action],focus=action==='focus'
   const launch=action==='explore'||action==='play'||action==='events'
   // Leave a few render quanta for a newly opened context or an unmuting bus.
   const delay=action==='audio'?.035:.012
   oneShot('noise',2250+hz*2,720,.041,focus?.078:.23,delay,track.interface,.0015)
   oneShot('triangle',hz*1.34,hz*.56,focus?.045:.105,focus?.078:.21,delay,track.interface,.003)
   if(focus)return
   oneShot('sine',hz*2.9,hz*2.37,.075,.084,delay+(launch?.043:.021),track.interface,.002)
   if(launch)oneShot('noise',320,1950,.245,.225,delay+.01,track.interface,.025)
 }
 function event(name){
   // Short physical transients and timing signals, with independent envelopes.
   switch(name){
     case 'land':
       oneShot('sine',98,33,.29,.35,0,track.collision)
       oneShot('noise',850,150,.24,.28,0,track.collision)
       oneShot('noise',340,680,.09,.09,.084,track.collision)
       break
     case 'hit':
       oneShot('triangle',168,37,.26,.31,0,track.collision)
       oneShot('noise',3400,490,.33,.31,0,track.collision)
       oneShot('noise',1180,550,.24,.12,.1,track.collision)
       break
     case 'tick':oneShot('sine',780,780,.18,.225);break
     case 'go':oneShot('sine',1390,1390,.53,.26);break
     case 'finish':
       oneShot('noise',420,2350,.84,.27)
       oneShot('sine',690,1260,.47,.16)
       break
     case 'gate':oneShot('triangle',470,890,.14,.13);break
     case 'bonus':oneShot('sine',1980,2760,.29,.125);break
     case 'reset':oneShot('noise',2100,200,.44,.17);break
   }
 }
 // Police radio, a new star, a clean getaway and an arrest.
 function chase(what){
   const to=track.police
   if(!to)return
   if(what==='start'||what==='star'){
     oneShot('noise',2100,2600,.075,.13,0,to,.002)
     oneShot('sine',what==='star'?880:740,what==='star'?880:740,.085,.1,.08,to)
     oneShot('sine',what==='star'?1170:740,what==='star'?1170:740,.1,.1,.19,to)
     oneShot('noise',1500,900,.32,.075,.3,to,.01)
     oneShot('sine',92,38,.42,.3,0,track.collision)
   }else if(what==='escaped'){
     oneShot('noise',2400,260,.9,.13,0,to,.05)
     oneShot('sine',520,780,.34,.11,.12,to,.03)
   }else if(what==='caught'){
     oneShot('sine',120,41,.24,.34,0,track.collision)
     oneShot('noise',640,210,.19,.26,0,track.collision)
     for(const d of [.34,.41,.47,.62])oneShot('noise',4200,3100,.03,.16,d,to,.001)
   }
 }
 // Air pushed aside by a car going the other way.
 function pass(side=0,speed=12){
   if(!ctx||muted||!volume||disposed)return
   const out=ctx.createStereoPanner?.()??ctx.createGain()
   if(out.pan)out.pan.value=Math.max(-1,Math.min(1,side))
   out.connect(track.vehicle)
   const force=unit(speed/30)
   oneShot('noise',520+900*force,210,.34+.16*(1-force),.1+.24*force,0,out,.09)
   oneShot('sine',118,61,.4,.05+.1*force,0,out,.1)
   setTimeout(()=>out.disconnect(),900)
 }
 function clip(from,to){
   const rate=sample.sampleRate,start=Math.floor(from*rate),n=Math.floor((to-from)*rate),edge=Math.floor(.08*rate)
   const part=ctx.createBuffer(1,n-edge,rate),result=part.getChannelData(0),pcm=sample.getChannelData(0)
   const len=result.length
   for(let i=0;i<len;i++){
     const w=Math.min(1,i/edge)
     result[i]=pcm[start+i]*w+(i<edge?pcm[start+i+len]*(1-w):0)
   }
   return loop(part)
 }
 function resume(){
   if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{})
 }
 function phone(kind,preset=0){
   const alert=kind==='delivery'||kind==='call'||kind==='message'
   const channel=kind==='message'?'notification':alert?'ringtone':'interface'
   if(!ctx||muted||!volume||disposed||!levels[channel]||document.hidden||
     (channel==='interface'&&!effectLevel)||
     (alert&&(radio||adhan))||ctx.state==='closed')return false
   if(!['call','delivery','message','unlock','tap','app','confirm'].includes(kind))return false
   const time=ctx.currentTime
   if(time-(lastPhone.get(kind)??-10)<(alert?.65:.055)||playing.size>=4)return false
   if(channel==='notification'&&[...playing].some(p=>p.channel==='ringtone'))return false
   if(channel==='ringtone')stopAlerts()
   lastPhone.set(kind,time)
   const index=channel==='ringtone'&&[1,2].includes(+preset)?+preset:0
   const key=kind+index
   if(!phoneSounds.has(key))phoneSounds.set(key,phoneBuffer(ctx,kind,index))
   const node=ctx.createBufferSource()
   const entry={channel,node}
   playing.add(entry)
   node.buffer=phoneSounds.get(key)
   node.connect(track[channel])
   node.onended=()=>{playing.delete(entry);node.disconnect()}
   node.start(time+.008)
   return true
 }
 function stopAlerts(all=false){
   for(const item of playing){
     if(!all&&item.channel==='interface')continue
     item.node.stop()
     playing.delete(item)
   }
 }
 async function syncVocal(){
   if(!ctx||disposed||!vocalURL||loading||failed)return
   const priority=radio||adhan
   if(!menuOpen||muted||priority||!volume||!levels.nasheed){
     if(vocal){
       // Each play has its own fade, so reopening the menu cannot raise a
       // previous voice again while its tail is still scheduled.
       const {node,level}=vocal
       if(priority)node.stop()
       else{set(level.gain,0,.09);node.stop(ctx.currentTime+.55)}
       vocal=null
     }
     return
   }
   if(vocal)return
   if(!vocalBuffer){
     loading=true
     try{
       const response=await fetch(vocalURL,{signal:abort.signal})
       if(!response.ok)throw Error('Missing menu voice')
       const decoded=await ctx.decodeAudioData(await response.arrayBuffer())
       if(!disposed)vocalBuffer=decoded
     }catch{failed=true}
     loading=false
     return syncVocal()
   }
   const node=ctx.createBufferSource(),level=gain(0,track.nasheed)
   node.buffer=vocalBuffer;node.loop=true;node.connect(level)
   node.onended=()=>{node.disconnect();level.disconnect()}
   node.start();set(level.gain,.58,.28)
   vocal={node,level}
 }
 function syncLevels(){
   if(!ctx||disposed)return
   set(duck.gain,adhan?.14:radio?.42:1,adhan?.021:.13)
   for(const [key,output] of Object.entries(track)){
     if(key==='nasheed'&&(radio||adhan)){
       // Silence any previous menu fade tail before recitation starts.
       output.gain.cancelScheduledValues(ctx.currentTime)
       output.gain.setValueAtTime(0,ctx.currentTime)
     }else set(output.gain,levels[key],.03)
   }
   syncVocal()
 }
 function notify(){
   for(const fn of observers)fn({volume,muted,adhan:levels.adhan})
 }
 function channels(prefs){
   for(const key of Object.keys(levels))if(Object.hasOwn(prefs,key))levels[key]=unit(prefs[key])
   syncLevels()
   notify()
 }
 function priority(next){
   if(next.radio!=null)radio=!!next.radio
   if(next.adhan!=null)adhan=!!next.adhan
   if(adhan||radio){stopAlerts(true);endLines()}
   syncLevels()
 }
 function menu(active){
   menuOpen=!!active
   if(!ctx||disposed)return
   if(menuOpen&&!muted&&volume&&effectLevel&&levels.ambience){
     environment??=districtAudio(ctx,track.ambience,noise)
     environment.menu()
   }else environment?.pause()
   syncVocal()
 }
 function unlock(){
   if(disposed)return
   if(ctx){resume();return}
   const Context=window.AudioContext||window.webkitAudioContext
   if(!Context)return
   try{ctx=new Context()}catch{return}
   resume()
   const comp=ctx.createDynamicsCompressor()
   comp.threshold.value=-14;comp.ratio.value=6;comp.connect(ctx.destination)
   master=gain(muted?0:volume,comp)
   duck=gain(1,master)
   engine=gain(engineLevel,duck)
   bus=gain(effectLevel,duck)
   for(const [key,value] of Object.entries(levels)){
     if(key==='adhan')continue // Prayer playback is independent of ducking.
     track[key]=gain(value,['nasheed','ringtone','notification'].includes(key)?master:bus)
   }
   syncLevels()
   noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   wind=filtered(360,.6);hiss=filtered(4300,.6);road=filtered(175,.42);room=filtered(240,.8,track.ambience)
   slide=wave('sine',940)
   grit=filtered(1680,1.25);rain=filtered(2350,.41,track.ambience)
   // A short pressure pulse per crank cycle supplies the low orders beneath
   // the recording. Open the exhaust filter with load rather than just gain.
   exhaust=ctx.createBiquadFilter()
   exhaust.type='lowpass';exhaust.Q.value=.61;exhaust.frequency.value=360
   exhaust.connect(engine)
   const orders=Float32Array.of(0,1,.72,.5,.21,.26,.13,.08,.05,.034,.027)
   rev=wave('sine',21,exhaust)
   rev.source.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(orders.length),orders))
   motor=wave('sine',48,engine)
   intake=filtered(660,.89,engine)
   for(const [path,url] of Object.entries(lineAssets)){
     const key=path.split('/').pop().slice(0,-4)
     lines.set(key,quiet().then(()=>fetch(url,{signal:abort.signal})).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data)).catch(()=>null))
   }
   quiet().then(()=>fetch(engineURL,{signal:abort.signal})).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
     if(disposed)return
     sample=buffer;low=clip(.08,1.38);high=clip(3.08,4.21)
   }).catch(err=>{if(!disposed)console.warn('Audio decode',err)})
   menu(menuOpen)
 }
 let lastStep=-1,doorOpen=false
 let environment,pending
 function district(rider,echo,options,helmet){
   if(ctx)pending={rider,echo,options,helmet}
 }
 function update(p,mode){
   if(!ctx)return
   const time=ctx.currentTime
   // Only the current exploration frame may keep its soundscape open.
   // The same audio context is reused for menus, the showroom and races.
   const local=mode==='ride'&&pending?.rider===p&&pending
   pending=null
   if((local||menuOpen)&&!muted&&volume>0&&effectLevel>0&&levels.ambience){
     environment??=districtAudio(ctx,track.ambience,noise)
     if(local)environment.update(p,local.echo,local.options,local.helmet)
     else environment.menu()
   }else environment?.pause()
   const entry=mode&&p.entry
   const phase=entry?(entry.reverse?6-entry.elapsed:entry.elapsed):0
   const onFoot=local&&local.options.walking
   const step=onFoot?Math.floor(p.walkDistance/(p.walkSpeed>3.1?1.36:.89)):phase>2.43?Math.floor((phase-2.43)*2.8):-1
   if(step>=0&&step!==lastStep){
     const grit=p.surface==='sand'||p.surface==='dirt',run=p.walkSpeed>3.1
     const foot=step%2?.92:1.06
     oneShot('sine',122*foot,49,run?.115:.098,run?.141:.104,0,track.footsteps)
     oneShot('noise',grit?1380:810,260,grit?.106:.056,grit?.054:.032,.017,track.footsteps)
     oneShot('noise',1630*foot,490,.047,.019,run?.063:.09,track.footsteps)
   }
   if(doorOpen!==(phase>4.55)&&entry){
     oneShot('noise',0,0,.48,.031,0,track.ambience)
     oneShot('sine',164,93,.28,.034,0,track.ambience)
   }
   lastStep=step;doorOpen=phase>4.55
   const ride=mode==='ride'||mode==='race',fall=ride&&p.fall>0,running=ride&&!fall&&!onFoot
   const v=running?Math.abs(p.v):0,t=Math.min(1,v/55),rpm=running?(p.rpm??1200):1200,r=unit(rpm/12000)
   const bicycle=p.vehicle?.shape==='bicycle'
   const electric=p.electric??p.spec?.electric
   const combustion=running&&!electric&&!bicycle
   const weather=local?local.options.weather:p.weather
   const water=weather==='rain'||weather==='wet'||weather==='storm'
   const wet=water||p.surface==='wet',sand=p.surface==='sand'
   const loose=sand||p.surface==='dirt'||p.dirt
   const ground=running&&!(p.airHeight>.015)
   const slip=ground?unit(p.slip):0
   const brake=unit(p.brakeForce??+!!p.brake)
   const throttle=unit(p.throttle??+!!p.gas)
   const load=p.boost?1:throttle*(1-brake)
   const pitch=Math.min(1.35,Math.max(.55,p.voice||1))
   const shaft=Math.max(0,rpm)/60
   const wobble=1+(.003+.012*(1-r)**4)*(Math.sin(time*29)+.48*Math.sin(time*41))
   const upshift=combustion&&lastShift>0&&p.gear>lastShift&&v>6
   if(upshift)cutUntil=time+.067
   const cut=upshift||time<cutUntil||p.shift>0
   const power=combustion?(cut?.33:1):0
   const ramp=cut?.012:.041
   if(low){
     // Measured spacing between harmonic bands in these two extracts is
     // about 27 and 69 Hz. Match them to the same shaft speed while blending.
     const cycles=shaft*pitch*wobble
     set(low.source.playbackRate,Math.max(.38,Math.min(3.25,cycles/27)),.028)
     set(high.source.playbackRate,Math.max(.42,Math.min(3.85,cycles/69)),.028)
     const cross=unit((shaft-37)/37)*Math.PI*.5
     set(low.level,power*Math.cos(cross)*(.46+.31*load),ramp)
     set(high.level,power*Math.sin(cross)*(.245+.38*load),ramp)
   }
   set(rev.source.frequency,Math.max(10,shaft*wobble*(pitch<.8?.5:1)),.022)
   set(exhaust.frequency,(300+860*r+1230*load)*pitch,.043)
   set(rev.level,power*(.036+.067*load+.011*r),ramp)
   set(intake.filter.frequency,(320+1630*r)*pitch,.032)
   set(intake.level,power*(.004+.093*load*load)*(.35+.65*r),ramp)
   // Final-drive whine follows wheel speed even through a shift. Electric
   // bikes use a stronger rotor tone with regenerative braking on overrun.
   const rotation=unit(v/6)
   const assisted=p.vehicle?.shape==='ebike'
   set(motor.source.frequency,assisted?68+v*25+load*14:electric?103+1010*r:38+17.8*v,.033)
   set(motor.level,!running||bicycle?0:rotation*(assisted?.011+.025*load+.011*brake:electric?.017+.042*load+.024*brake:.002+.005*t),.045)
   set(wind.filter.frequency,210+470*t)
   // Gusts against the helmet, slow and irregular, grow with the speed.
   gust=.5+.28*Math.sin(time*2.3)+.22*Math.sin(time*5.9+1.7*Math.sin(time*.8))
   set(wind.level,(.155*t*t+.032*unit(v/15))*(1+.42*gust*unit(v/20))+(running&&p.weather==='snow'?.045+.014*Math.sin(time*1.3):0))
   set(rain.level,(running||onFoot)&&water?.049+.022*t:0,.22)
   set(hiss.level,running&&p.boost?.085:0)
   set(road.filter.frequency,(sand?105:loose?172:wet?540:228)+130*t)
   set(road.level,ground?(sand?.34:loose?.25:wet?.11:.068)*unit(v/14):0)
   set(grit.filter.frequency,sand?630:loose?1100:wet?2980:2350-930*slip)
   set(grit.level,ground?(.21*slip+.057*brake+(sand?.067:wet?.034:0))*unit(v/12):0)
   set(slide.source.frequency,1040-370*slip+(38+85*slip)*Math.sin(time*21))
   set(slide.level,ground&&!loose&&v>6?.048*slip+.019*brake:0)
   const stands=running&&(p.race||mode==='race')
   set(room.filter.frequency,stands?825:240)
   set(room.level,mode==='hospital'?.039:mode==='showroom'?.025:stands?.081+.018*Math.sin(time*3):0)
   const patrol=ride?unit(p.siren):0,ambulance=fall||p.emergency
   if((fall||patrol)&&!siren){
     police=gain(0,track.police);emergency=gain(0,track.emergency)
     sirenPan=ctx.createStereoPanner?.()??ctx.createGain()
     sirenPan.connect(police);sirenPan.connect(emergency)
     // A horn has a hard edge near by. Distance takes the top end away.
     horn=ctx.createBiquadFilter()
     horn.type='lowpass';horn.Q.value=.7;horn.frequency.value=1800
     horn.connect(sirenPan)
     siren=wave('sawtooth',810,horn);echoSiren=wave('sawtooth',640,horn)
   }
   if(siren){
     if(sirenPan.pan)set(sirenPan.pan,p.sirenPan||0)
     set(police.gain,ambulance?0:1);set(emergency.gain,ambulance?1:0)
     // Slow wail at first. From three stars the cars switch to a fast yelp
     // in turns, and a second car answers a little out of step.
     const stars=p.wanted||1,step=Math.min(.1,Math.max(0,time-sirenAt))
     const yelp=stars>=5?Math.floor(time/1.9)%2===1:stars>=3&&Math.floor(time/3.4)%3===2
     sirenAt=time;sirenTurn+=step*(yelp?3.5:.31)
     const wail=turn=>650+735*(.5-.5*Math.cos(2*Math.PI*turn))**.8
     set(siren.source.frequency,ambulance?870+256*Math.sin(time*6):wail(sirenTurn),yelp?.018:.05)
     set(echoSiren.source.frequency,wail(sirenTurn*.93+.37)*.985,yelp?.018:.05)
     set(horn.frequency,ambulance?2100:750+2900*patrol)
     set(siren.level,fall?Math.min(.075,p.fall*.033):.046*patrol*patrol)
     set(echoSiren.level,!fall&&stars>=3?.024*patrol*patrol:0)
   }
   if(fall&&!lastFall){
     oneShot('noise',0,0,.69,.22,0,track.collision)
     oneShot('sine',130,26,.57,.46,0,track.collision)
   }
   if(p.gear!==lastShift&&combustion&&lastShift>0&&p.gear>0&&v>6){
     oneShot('triangle',185,54,.11,.115,0,engine)
     oneShot('noise',1260,360,.08,.075,0,engine)
     if(!upshift)oneShot('noise',430,1060,.16,.095,.022,engine)
   }
   if(running&&p.boost&&!lastBoost)oneShot('noise',1900,5900,.43,.12,0,track.vehicle)
   if(mode==='hospital'&&time>beepAt){oneShot('sine',950,950,.11,.1,0,track.emergency);beepAt=time+.92}
   lastFall=fall;lastBoost=p.boost;lastShift=combustion?p.gear:0
 }
 function dispose(){
   if(disposed)return
   disposed=true
   endLines();lines.clear()
   abort.abort()
   stopAlerts(true);phoneSounds.clear();lastPhone.clear()
   observers.clear();pending=null
   environment?.pause()
   if(vocal)vocal.node.stop()
   vocal=vocalBuffer=sample=null
   if(ctx)ctx.close().catch(()=>{})
   // The UI may retain a disposed mixer after a scene is torn down. Drop
   // node references as well as closing the hardware context.
   for(const key of Object.keys(track))delete track[key]
   ctx=master=engine=bus=environment=duck=low=high=noise=null
   wind=hiss=road=siren=echoSiren=horn=sirenPan=slide=rev=room=police=emergency=null
   motor=intake=exhaust=grit=rain=null
 }
 return {unlock,update,event,chase,pass,district,menu,channels,priority,phone,dispose,line,endLines,
   get context(){return ctx},
   get ambienceBus(){return track.ambience},
   get hasNasheed(){return !!vocalURL&&!failed},
   observeVolume(fn){observers.add(fn);fn({volume,muted,adhan:levels.adhan});return ()=>observers.delete(fn)},
   volume(v){volume=unit(v);if(master&&!muted)set(master.gain,volume);syncVocal();notify()},
   mix(eng,fx){
     engineLevel=unit(eng);effectLevel=unit(fx)
     if(engine)set(engine.gain,engineLevel)
     if(bus)set(bus.gain,effectLevel)
   },
   counter(action){
     if(!ctx)return
     if(action==='key'){
       for(const t of [0,.055,.112]){
         oneShot('sine',2850,2740,.105,.07,t)
         oneShot('sine',4310,4210,.095,.031,t+.009)
         oneShot('noise',0,0,.032,.05,t)
       }
       return
     }
     if(action==='tap'){
       oneShot('sine',175,60,.14,.19)
       oneShot('noise',0,0,.082,.084)
       return
     }
     // Paper rustle follows the motion, with several tiny overlapping creases.
     const paper=action==='paper',len=paper?.16:.34
     for(let i=0;i<(paper?4:1);i++){
       const t=ctx.currentTime+i*.04
       const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),envelope=gain(0,track.interface)
       src.buffer=noise
       f.type='bandpass';f.Q.value=.85
       f.frequency.setValueAtTime(paper?1250+i*300:840,t)
       f.frequency.exponentialRampToValueAtTime(paper?4950:380,t+len)
       envelope.gain.setValueAtTime(.0001,t)
       envelope.gain.linearRampToValueAtTime(paper?.065:.14,t+len*.21)
       envelope.gain.exponentialRampToValueAtTime(.0001,t+len)
       src.connect(f).connect(envelope)
       src.start(t,Math.random()*2,len)
     }
   },
   cue,
   throttle(pitch,electric=false){
     if(!ctx)return
     if(electric){
       // Motor rotor and reduction gears spin up together, then coast.
       // Keep a separate gate so changing the selected bike can fade them
       // immediately, even during a previously scheduled speed sweep.
       const t=ctx.currentTime,gate=gain(1,engine),rotor=gain(0,gate)
       rotor.gain.setValueAtTime(0,t)
       rotor.gain.linearRampToValueAtTime(.034,t+.28)
       rotor.gain.linearRampToValueAtTime(.062,t+1.14)
       rotor.gain.exponentialRampToValueAtTime(.0001,t+3.2)
       for(const [ratio,amplitude] of [[1,1],[2.13,.16]]){
         const motor=ctx.createOscillator()
         motor.frequency.setValueAtTime(103*ratio,t)
         motor.frequency.linearRampToValueAtTime(452*pitch*ratio,t+.53)
         motor.frequency.linearRampToValueAtTime(811*pitch*ratio,t+1.12)
         motor.frequency.exponentialRampToValueAtTime(108*ratio,t+3.16)
         motor.connect(gain(amplitude,rotor))
         motor.start(t);motor.stop(t+3.22)
       }
       return ()=>set(gate.gain,0,.015)
     }
     if(!sample)return
     const source=ctx.createBufferSource(),vol=gain(.65,engine)
     source.playbackRate.value=pitch
     source.buffer=sample;source.connect(vol);source.start(0,1,3.92)
     vol.gain.setTargetAtTime(0,ctx.currentTime+3.25/pitch,.11)
     return ()=>set(vol.gain,0,.03)
   },
   mute(paused){
     muted=!!paused
     notify()
     syncVocal()
     if(muted){stopAlerts(true);endLines();pending=null;environment?.pause()}
     if(master)set(master.gain,muted?0:volume,.03)
   }
 }
}
