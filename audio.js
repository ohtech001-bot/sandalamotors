import engineURL from './music-5s-bb1afbd80acd.wav?url'
import {districtAudio} from './districtAudio.js'

// Resonance of each menu switch in Hz. Keep the attack audible on a phone
// even when the low end of the heavier ignition switches drops out.
const switchHz={
 focus:690,explore:285,play:316,events:377,garage:235,dealer:420,shop:480,
 settings:535,help:615,full:455,audio:570
}

// Short crossfaded sections of the generated engine sound. Gain, pitch and load
// follow the simulation instead of replaying a prerecorded acceleration.
export function createAudio(){
 let ctx,master,engine,bus,wind,hiss,road,siren,sirenPan,slide,sample,rev,low,high,room,noise
 let motor,intake,exhaust,grit,rain,engineLevel=1,effectLevel=1,muted=false
 let lastShift=0,lastFall=false,lastBoost=false,beepAt=0,volume=.65,cutUntil=0
 const unit=x=>Math.min(1,Math.max(0,Number(x)||0))
 function gain(v=0,to=bus){
   const node=ctx.createGain();node.gain.value=v;node.connect(to);return node
 }
 function set(param,value,ramp=.06){
   param.setTargetAtTime(value,ctx.currentTime,ramp)
 }
 function loop(buffer){
   const source=ctx.createBufferSource(),level=gain(0,engine)
   source.buffer=buffer;source.loop=true;source.connect(level);source.start()
   return {source,level:level.gain}
 }
 function filtered(freq,q,to=bus){
   const source=ctx.createBufferSource()
   source.buffer=noise;source.loop=true
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
   const levelNode=gain(0,to)
   source.connect(filter).connect(levelNode);source.start()
   return {source,filter,level:levelNode.gain}
 }
 function wave(type,hz,to=bus){
   const node=ctx.createOscillator(),level=gain(0,to)
   node.type=type;node.frequency.value=hz;node.connect(level);node.start()
   return {source:node,level:level.gain}
 }
 function oneShot(type,hz,endHz,len,level,delay=0,to=bus,attack=.008){
   if(!ctx)return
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
   node.connect(out);source.start(t);source.stop(t+len+.02)
 }
 function cue(action){
   if(!ctx||muted||!volume||!effectLevel)return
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
   oneShot('noise',2250+hz*2,720,.041,focus?.078:.23,delay,bus,.0015)
   oneShot('triangle',hz*1.34,hz*.56,focus?.045:.105,focus?.078:.21,delay,bus,.003)
   if(focus)return
   oneShot('sine',hz*2.9,hz*2.37,.075,.084,delay+(launch?.043:.021),bus,.002)
   if(launch)oneShot('noise',320,1950,.245,.225,delay+.01,bus,.025)
 }
 function event(name){
   // Short physical transients and timing signals, with independent envelopes.
   switch(name){
     case 'land':
       oneShot('sine',98,33,.29,.35)
       oneShot('noise',850,150,.24,.28)
       oneShot('noise',340,680,.09,.09,.084)
       break
     case 'hit':
       oneShot('triangle',168,37,.26,.31)
       oneShot('noise',3400,490,.33,.31)
       oneShot('noise',1180,550,.24,.12,.1)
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
 function unlock(){
   if(ctx){resume();return}
   const Context=window.AudioContext||window.webkitAudioContext
   if(!Context)return
   ctx=new Context()
   resume()
   const comp=ctx.createDynamicsCompressor()
   comp.threshold.value=-14;comp.ratio.value=6;comp.connect(ctx.destination)
   master=gain(muted?0:volume,comp)
   engine=gain(engineLevel,master)
   bus=gain(effectLevel,master)
   noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   wind=filtered(360,.6);hiss=filtered(4300,.6);road=filtered(175,.42);room=filtered(240,.8)
   sirenPan=ctx.createStereoPanner?.()
   sirenPan?.connect(bus)
   siren=wave('triangle',810,sirenPan);slide=wave('sine',940)
   grit=filtered(1680,1.25);rain=filtered(2350,.41)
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
   fetch(engineURL).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).then(track=>{
     sample=track;low=clip(.08,1.38);high=clip(3.08,4.21)
   }).catch(err=>console.warn('Audio decode',err))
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
   if(local&&!muted&&volume>0&&effectLevel>0){
     environment??=districtAudio(ctx,bus,noise)
     environment.update(p,local.echo,local.options,local.helmet)
   }else environment?.pause()
   const entry=mode&&p.entry
   const phase=entry?(entry.reverse?6-entry.elapsed:entry.elapsed):0
   const onFoot=local&&local.options.walking
   const step=onFoot?Math.floor(p.walkDistance/.73):phase>2.43?Math.floor((phase-2.43)*2.8):-1
   if(step>=0&&step!==lastStep){
     oneShot('sine',136,52,.138,.146)
     oneShot('noise',0,0,.077,.037)
   }
   if(doorOpen!==(phase>4.55)&&entry){
     oneShot('noise',0,0,.48,.031)
     oneShot('sine',164,93,.28,.034)
   }
   lastStep=step;doorOpen=phase>4.55
   const ride=mode==='ride'||mode==='race',fall=ride&&p.fall>0,running=ride&&!fall&&!onFoot
   const v=running?Math.abs(p.v):0,t=Math.min(1,v/55),rpm=running?(p.rpm??1200):1200,r=unit(rpm/12000)
   const electric=p.electric??p.spec?.electric
   const combustion=running&&!electric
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
   set(motor.source.frequency,electric?103+1010*r:38+17.8*v,.033)
   set(motor.level,!running?0:rotation*(electric?.017+.042*load+.024*brake:.002+.005*t),.045)
   set(wind.filter.frequency,210+470*t)
   set(wind.level,.22*t*t+(running&&p.weather==='snow'?.056+.018*Math.sin(time*1.3):0))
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
   const patrol=running?unit(p.siren):0
   if(sirenPan)set(sirenPan.pan,p.sirenPan||0)
   set(siren.source.frequency,patrol?770+245*Math.sin(time*9):870+256*Math.sin(time*6))
   set(siren.level,fall?Math.min(.115,p.fall*.05):.048*patrol*patrol)
   if(fall&&!lastFall){oneShot('noise',0,0,.69,.22);oneShot('sine',130,26,.57,.46)}
   if(p.gear!==lastShift&&combustion&&lastShift>0&&p.gear>0&&v>6){
     oneShot('triangle',185,54,.11,.115,0,engine)
     oneShot('noise',1260,360,.08,.075,0,engine)
     if(!upshift)oneShot('noise',430,1060,.16,.095,.022,engine)
   }
   if(running&&p.boost&&!lastBoost)oneShot('noise',1900,5900,.43,.12)
   if(mode==='hospital'&&time>beepAt){oneShot('sine',950,950,.11,.1);beepAt=time+.92}
   lastFall=fall;lastBoost=p.boost;lastShift=combustion?p.gear:0
 }
 let onLevel
 return {unlock,update,event,district,
   get context(){return ctx},
   observeVolume(fn){onLevel=fn;fn({volume,muted});return ()=>{onLevel=null}},
   volume(v){volume=unit(v);if(master&&!muted)set(master.gain,volume);onLevel?.({volume,muted})},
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
       const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),envelope=gain()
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
     onLevel?.({volume,muted})
     if(muted){pending=null;environment?.pause()}
     if(master)set(master.gain,muted?0:volume,.03)
   }
 }
}
