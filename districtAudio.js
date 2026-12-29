// Web Audio synthesis only. Short sparse impulses are rendered into reusable
// buffers instead of allocating a source and a filter for every raindrop.
const {abs,sin,cos,min,max,hypot,PI}=Math
const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x))
function texture(ctx,kind){
 let seed=kind.charCodeAt(0)*977
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const day=kind==='birds',night=kind==='insects',water=kind==='rain'
 const rate=12000,length=day?13.7:night?8.1:water?3.7:2.3
 const buffer=ctx.createBuffer(2,Math.floor(length*rate),rate)
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
 let t=.01
 while(t<length){
   const n=day?2+Math.floor(rand()*3):night?6+Math.floor(rand()*7):1
   const pan=.16+.68*rand(),base=day?1840+rand()*1440:night?3630+rand()*450:
     water?1400+rand()*2450:350+rand()*980
   const level=.34+.57*rand(),duration=day?.063+rand()*.075:night?.025:water?.022:.013
   for(let k=0;k<n;k++){
     const j=Math.floor(t*rate),freq=base*(.95+rand()*.095)
     let phase=0
     for(let i=0;i<duration*rate&&i+j<left.length;i++){
       const u=i/(duration*rate)
       const sweep=day?1+.16*sin(5*u)+.052*cos(u*13):night?1+.035*u:1-.43*u
       phase+=2*PI*freq*sweep/rate
       const shape=day||night?sin(PI*u)**2:(1-u)**4
       const tone=sin(phase)
       const value=level*shape*(day||night?tone:tone*.43+(rand()-.5)*(water?.7:1.35))
       left[j+i]+=value*pan;right[j+i]+=value*(1-pan)
     }
     t+=duration*(day?1.4:night?1.9:.47)
   }
   t+=day?.85+rand()*3:night?.1+rand()*.74:rand()*(water?.014:.026)
 }
 return buffer
}

// World axes are east X, south Z. Positive stereo pan is the rider's right.
// Relative velocity, not the frame delta, sets the Doppler shift, even after
// a map jump. A close pass changes timbre as the car goes behind the rider.
export function passBy(p,car){
 const dx=car.x-p.x,dz=car.z-p.z,d=max(.2,hypot(dx,dz))
 const x=dx/d,z=dz/d,s=sin(p.a),c=cos(p.a)
 const ahead=-x*s-z*c,right=x*c-z*s
 const closing=(p.v||0)*ahead+car.speed*(x*sin(car.a)+z*cos(car.a))
 const doppler=343/(343-clamp(closing,-45,45))
 return {pan:right*.94,level:clamp(1-d/72)**2/(1+.068*d),
   doppler,front:clamp((ahead+1)*.5)}
}

export function districtAudio(ctx,bus,noise){
 const gate=ctx.createGain(),ear=ctx.createBiquadFilter()
 gate.gain.value=0
 ear.type='lowpass';ear.frequency.value=13500;ear.Q.value=.47
 ear.connect(gate);gate.connect(bus)
 const target=(param,value,time=.07)=>param.setTargetAtTime(value,ctx.currentTime,time)
 function source(node,destination,buffer,offset=0){
   const gain=ctx.createGain()
   gain.gain.value=0
   node.connect(gain);gain.connect(destination)
   if(buffer){node.buffer=buffer;node.loop=true;node.start(0,offset)}
   else node.start()
   return {node,gain:gain.gain}
 }
 function band(hz,q,offset,to=ear){
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
   filter.connect(to)
   return {...source(ctx.createBufferSource(),filter,noise,offset),frequency:filter.frequency}
 }
 const loop=kind=>source(ctx.createBufferSource(),ear,texture(ctx,kind))
 const birds=loop('birds'),insects=loop('insects'),rain=loop('rain'),stones=loop('stones')
 const grass=band(1040,.68,1.625),street=band(290,.62,.92)
 const harmonics=Float32Array.of(0,.42,1,.18,.45,.11,.24,.059,.125,.053,.066,.028,.055)
 const pulses=ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics)
 function vehicle(offset){
   const pan=ctx.createStereoPanner?.()??ctx.createGain(),filter=ctx.createBiquadFilter()
   pan.connect(ear)
   filter.type='lowpass';filter.Q.value=.68;filter.connect(pan)
   const motor=ctx.createOscillator()
   motor.setPeriodicWave(pulses)
   const engine=source(motor,filter),tires=band(790,.86,offset,pan)
   return {id:-1,engine,tires,pan:pan.pan,cutoff:filter.frequency}
 }
 // One fixed pair of voices covers the closest moving or idling vehicles.
 // Keep each car in its slot as the two swap places during overtaking.
 const voices=[vehicle(.31),vehicle(2.43)]
 function carVoice(slot,p,car,wet,time){
   if(!car){
     if(slot.id!==-1){
       target(slot.engine.gain,0);target(slot.tires.gain,0)
       slot.id=-1
     }
     return
   }
   slot.id=car.id
   const {level,front,pan,doppler}=passBy(p,car)
   const speed=clamp(car.speed/10),tone=.91+(car.id%5)*.037
   const rpm=850+car.speed*(car.speed>7.3?136:204)+12*sin(time*14+car.id)
   if(slot.pan)target(slot.pan,pan,.028)
   target(slot.cutoff,260+860*front+speed*450,.056)
   target(slot.engine.node.frequency,rpm/60*tone*doppler,.028)
   target(slot.engine.gain,level*(.072+speed*.128),.048)
   target(slot.tires.frequency,(wet?1920:585+580*speed)*doppler*(.78+.32*front),.047)
   target(slot.tires.gain,level*speed*(wet?.285:.153),.045)
 }
 let active=false,last=-1,detached=false,idle=0,inMenu=false,tail=.16
 const listener={x:0,z:0,a:0,v:0}
 const car={x:0,z:-25,a:-PI/2,speed:9,id:42,visible:true}
 const vista={cars:[car],town:false},morning={hour:9,weather:'clear'}
 function menu(){
   // Reuse the village voices for the view from the menu. A distant car
   // crosses the scene and resets only after passing out of earshot.
   car.x=(ctx.currentTime*car.speed+84)%197-98
   update(listener,vista,morning,false)
 }
 function pause(){
   if(active){
     tail=inMenu?.75:.16
     target(gate.gain,0,inMenu?.16:.014);active=false
     // Clear the previous street's envelopes before a new ride or map jump.
     for(const slot of voices){
       slot.id=-1
       // A menu car should never trail the player onto a quiet road.
       target(slot.engine.gain,0,inMenu?.095:.02);target(slot.tires.gain,0,inMenu?.095:.02)
     }
     for(const layer of [grass,street,birds,insects,rain,stones])target(layer.gain,0,inMenu?tail:.02)
     idle=ctx.currentTime
   }
   if(!detached&&ctx.currentTime-idle>tail){gate.disconnect();detached=true}
 }
 function update(p,echo,options,helmet){
   const t=ctx.currentTime
   if(active&&t-last<(inMenu?1/16:1/36))return
   last=t
   inMenu=p===listener
   if(!active){
     if(detached){gate.connect(bus);detached=false}
     target(gate.gain,inMenu?.83:1,inMenu?.25:.045)
     active=true
   }
   const hour=options.hour??12,day=options.sun?clamp((options.sun.y+.08)*6):clamp(min(hour-5.3,19.2-hour)*1.8)
   const wet=options.weather==='rain'||options.weather==='storm'
   const fog=options.weather==='fog',cloud=options.weather==='cloudy'
   const speed=abs(p.v||0),motion=clamp(speed/12),quiet=echo.quiet?.35:1
   const shelter=echo.town?.36:1,mask=1-.68*motion
   const gust=1+.26*sin(t*.88)+.13*sin(t*2.08+.93)
   target(ear.frequency,helmet?3850:fog?6100:13500,.11)
   target(street.gain,(echo.town?.092:.012)*quiet*(.36+.64*day)*mask*gust,.29)
   target(grass.frequency,(cloud?710:1030)*gust,.36)
   target(grass.gain,shelter*mask*gust*(wet?.028:cloud?.071:.045),.24)
   target(birds.gain,(wet?0:.125)*shelter*day*mask*quiet,.25)
   target(insects.gain,(wet?0:.065)*shelter*(1-day)*mask*quiet,.25)
   target(rain.gain,wet?(helmet?.24:.135)*(.8+.4*gust):0,.099)
   const loose=p.surface==='gravel'?.31:p.surface==='dirt'?.16:p.surface==='sand'?.063:0
   target(stones.node.playbackRate,.55+.89*motion,.058)
   target(stones.gain,p.airborne||p.airHeight>.015?0:loose*motion*(1+.46*clamp(p.slip||0)),.031)
   let first,second,a=72**2,b=a
   for(const c of echo.cars){
     if(!c.visible)continue
     const keep=c.id===voices[0].id||c.id===voices[1].id
     const d=((p.x-c.x)**2+(p.z-c.z)**2)*(keep?.86:1)
     if(d<a){second=first;b=a;first=c;a=d}
     else if(d<b){second=c;b=d}
   }
   if(second?.id===voices[0].id||first?.id===voices[1].id)[first,second]=[second,first]
   carVoice(voices[0],p,first,wet,t)
   carVoice(voices[1],p,second,wet,t)
 }
 return {update,pause,menu}
}
