// Physical sound cues only. All sources feed the existing engine/effects
// faders. No external samples, timers, worklets or media playback needed.
export function createStreetSound({ctx,engine,bus,gain,set,filtered,wave,oneShot}){
 const clamp=x=>Math.max(0,Math.min(1,x))
 function spatial(target){
   if(!ctx.createStereoPanner)return {node:target}
   const node=ctx.createStereoPanner()
   node.connect(target)
   return {node,pan:node.pan}
 }
 // A pair of quiet, band-limited early returns from road-side buildings.
 // Keep delay times fixed so switching walls won't bend the engine pitch.
 function reflection(seconds,side){
   const delay=ctx.createDelay(.1),damp=ctx.createBiquadFilter(),channel=spatial(engine)
   if(channel.pan)channel.pan.value=side
   delay.delayTime.value=seconds
   damp.type='lowpass';damp.frequency.value=2100
   const send=gain(0,channel.node)
   return {delay,damp,send}
 }
 const left=reflection(.029,-.78),right=reflection(.048,.78)
 // Feed the returns from a separate engine input to avoid a feedback path.
 const dry=gain(1,engine)
 for(const {delay,damp,send} of [left,right])dry.connect(delay).connect(damp).connect(send)
 const outdoor=gain(0,bus)
 const passing=spatial(outdoor),wildlife=spatial(outdoor)
 const tire=filtered(850,.7,passing.node),car=wave('sine',65,passing.node)
 const orders=Float32Array.of(0,.86,.67,.19,.35,.22,.17,.1,.07)
 const combustion=ctx.createPeriodicWave(new Float32Array(orders.length),orders)
 car.source.setPeriodicWave(combustion)
 const breeze=filtered(780,.68,outdoor)
 let nextCall=0,nextSpray=0,wasElectric=false
 let previous,open=false,nextPop=0
 function passBy(p,racers){
   let object=p.audibleCar,range=48
   if(racers){
     object=null
     for(const q of racers){
       if(q===p||q===p.race?.player||q.fall||q.dnf)continue
       const d=Math.hypot(q.x-p.x,q.z-p.z)
       if(d<range){object=q;range=d}
     }
   }
   if(!object){
     set(tire.level,0);set(car.level,0)
     return
   }
   const dx=object.x-p.x,dz=object.z-p.z
   range=Math.max(1,Math.hypot(dx,dz))
   const s=Math.sin(p.a),c=Math.cos(p.a)
   const side=(dx*c-dz*s)/range
   const approaching=(object.v*(Math.sin(object.a)*dx+Math.cos(object.a)*dz)-p.v*(s*dx+c*dz))/range
   const doppler=343/(343-Math.max(-88,Math.min(88,approaching)))
   const strength=clamp((48-range)/42)/(1+.032*range*range)
   if(passing.pan)set(passing.pan,.91*side,.045)
   const electric=!!object.electric
   if(electric!==wasElectric){
     if(electric)car.source.type='sine'
     else car.source.setPeriodicWave(combustion)
     wasElectric=electric
   }
   const speed=Math.abs(object.v)
   const rpm=object.rpm??0
   const frequency=racers?(electric?103+.084*rpm:Math.max(44,rpm*.032)*(object.voice||1)):55+7.8*speed
   set(car.source.frequency,doppler*frequency,.038)
   set(car.level,strength*(electric?.023:.049+.058*clamp(speed/12)),.037)
   set(tire.filter.frequency,(p.surface==='wet'?1710:660)*doppler,.04)
   set(tire.level,strength*clamp(speed/5)*(.07+.19*clamp(Math.abs(approaching)/19)),.035)
 }
 function ambience(p,time,v,water,ground,loose){
   const village=p.roadKind==='residential'||p.roadKind==='tertiary'||p.roadKind==='service'
   const day=p.hour>5&&p.hour<19
   const air=(1-.7*clamp(v/16))*(village?.72:1)
   set(breeze.filter.frequency,570+134*Math.sin(time*.79)+167*Math.sin(time*.31),.12)
   set(breeze.level,(water?.018:day?.029:.014)*air,.11)
   if(!water&&time>=nextCall&&v<11){
     if(wildlife.pan)set(wildlife.pan,Math.random()*1.66-.83,.02)
     if(day){
       // A short chirrup with a rising onset and a softer descending reply.
       const pitch=2100+Math.random()*1050
       oneShot('sine',pitch,pitch*1.55,.083,.018*air,.055,wildlife.node)
       oneShot('sine',pitch*1.49,pitch*.86,.145,.015*air,.126,wildlife.node)
       if(Math.random()<.6)oneShot('sine',pitch*1.31,pitch,.108,.011*air,.263,wildlife.node)
       nextCall=time+3.8+Math.random()*6.1
     }else{
       const pitch=3810+Math.random()*690
       for(let i=0;i<5;i++)oneShot('sine',pitch,pitch*1.034,.043,.006*air,.046+i*.056,wildlife.node)
       nextCall=time+.9+Math.random()*2.1
     }
   }
   if(time<nextSpray)return
   if(ground&&loose&&v>1.6){
     // Gravel contacting the fairing, paced by wheel travel.
     oneShot('noise',1350+Math.random()*1300,410,.047,.077*clamp(v/8),0,outdoor)
     nextSpray=time+(.63+Math.random()*1.8)/Math.min(16,v)
   }else if(water){
     oneShot('noise',4200+Math.random()*2400,1850,.063,.047+Math.random()*.041,0,outdoor)
     nextSpray=time+.067+Math.random()*.24
   }
 }
 function update(p,running,racers,v,load,ground,loose,water){
   const time=ctx.currentTime
   set(outdoor.gain,running?1:0,.016)
   set(left.send.gain,running?.29*(p.wallLeft||0):0,.085)
   set(right.send.gain,running?.29*(p.wallRight||0):0,.085)
   if(!running){open=false;return}
   passBy(p,racers)
   if(Number.isFinite(p.hour))ambience(p,time,v,water,ground,loose)
   else set(breeze.level,0)
   // Don't restart when dismissing a map or pausing an existing session.
   const firing=!(p.electric??p.spec?.electric)
   if(previous!==p){
     if(firing&&v<.2){
       oneShot('noise',1600,440,.095,.119,0,dry)
       oneShot('triangle',92,47,.14,.081,.042,dry)
       oneShot('noise',490,134,.207,.147,.074,dry)
     }
     previous=p;open=false
   }
   if(load>.68)open=true
   if(open&&load<.21){
     open=false
     if(firing&&time>nextPop&&p.rpm>4800&&v>7){
       // A single, soft exhaust crackle on closing the throttle.
       oneShot('noise',815,125,.153,.121,0,dry)
       oneShot('sine',147,48,.185,.089,.009,dry)
       oneShot('noise',680,198,.09,.054,.081+Math.random()*.056,dry)
       nextPop=time+.84
     }
   }
 }
 return {dry,update}
}
