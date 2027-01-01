// Route village effects through the same mixer and lifecycle as the player.
const {random,max,min,sin,PI,hypot,abs}=Math
export function createStage({sound,geo,survey,route,bumps=[]}){
 let ctx,noise,out,clockAt=2,splashAt=0,wet=0,started=false,quiet=false,lastPitch=0
 const level=()=>quiet||document.hidden?0:1
 function boot(){
   if(started||!sound.context||!sound.ambienceBus)return
   ctx=sound.context
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
   const d=noise.getChannelData(0)
   let b=0
   for(let i=0;i<d.length;i++){const w=random()*2-1;b=.97*b+.03*w;d[i]=w*.5+b*3}
   started=true;out=ctx.createGain();out.gain.value=0;out.connect(sound.ambienceBus)
 }
 const voice=(pan,far)=>{const g=ctx.createGain(),q=ctx.createStereoPanner?.(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=9000/(1+far*3);g.gain.value=2.5/(1+far*2.6);g.connect(f);if(q){q.pan.value=max(-1,min(1,pan));f.connect(q).connect(out)}else f.connect(out);return g}
 function tone(to,type,when,length,points,peak){
   const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;points.forEach(([t,f],i)=>i?o.frequency.linearRampToValueAtTime(f,when+t*length):o.frequency.setValueAtTime(f,when))
   g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(peak,when+min(.05,length*.2));g.gain.setValueAtTime(peak,when+length*.7);g.gain.exponentialRampToValueAtTime(.0001,when+length);o.connect(g).connect(to);o.start(when);o.stop(when+length+.02);return o
 }
 function burst(to,when,length,freq,peak,q=1){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type='bandpass';f.frequency.setValueAtTime(freq,when);f.frequency.exponentialRampToValueAtTime(freq*.45,when+length);f.Q.value=q;g.gain.setValueAtTime(peak,when);g.gain.exponentialRampToValueAtTime(.0003,when+length);s.connect(f).connect(g).connect(to);s.start(when,random()*1.5);s.stop(when+length+.02)}
 const calls={
   rooster(v,t){for(const [d,l,a,b] of [[0,.17,540,700],[.21,.14,700,760],[.38,.2,820,980],[.6,.85,1010,560]]){tone(v,'sawtooth',t+d,l,[[0,a],[.35,max(a,b)*1.05],[1,b]],.05);tone(v,'triangle',t+d,l,[[0,a*2],[1,b*2]],.03)}},
   dog(v,t){for(let i=0;i<2+random()*3;i++){const d=i*(.27+random()*.1);tone(v,'sawtooth',t+d,.13,[[0,360],[.3,520],[1,230]],.07);burst(v,t+d,.1,900,.12)}},
   dove(v,t){for(const [d,l,f] of [[0,.22,430],[.3,.48,520],[.92,.24,440],[1.24,.22,430]])tone(v,'sine',t+d,l,[[0,f*.93],[.4,f],[1,f*.9]],.075)},
   owl(v,t){tone(v,'sine',t,.3,[[0,1230],[.4,1290],[1,1180]],.055)},
   child(v,t){for(let i=0;i<4;i++)tone(v,'triangle',t+i*.21+random()*.06,.16,[[0,560+random()*280],[.5,820+random()*340],[1,600+random()*200]],.018)},
   hammer(v,t){for(let i=0;i<5;i++){burst(v,t+i*.43,.05,2500,.3,3);tone(v,'triangle',t+i*.43,.14,[[0,1650],[1,1590]],.035)}},
   tractor(v,t){for(let i=0;i<46;i++)burst(v,t+i*.078,.06,150,.32*sin(PI*i/46),1.2)},
   thunder(v,t){burst(v,t,.5,240,.5,.4);burst(v,t+.2,3.4,95,.95,.35)}
 }
 const nearest=(list,p)=>list.reduce((b,q)=>{const d=hypot(q[0]-p.x,q[1]-p.z);return d<b.d?{d,q}:b},{d:1e9})
 const sites=geo.buildings.filter(b=>survey.unfinished.includes(b.id)).map(b=>b.points[0]),school=route.stops.filter(s=>s.kind==='school'||s.kind==='pitch').map(s=>[s.x,s.z])
 let onBump=false
 return {
   thunder(){if(started)calls.thunder(voice(random()*1.4-.7,.3),ctx.currentTime+.5+random())},
   sting(name){
     if(name!=='shutter'){
       const mechanical={win:'finish',lose:'reset',step:'gate',spark:'bonus'}[name]
       if(mechanical)sound.event?.(mechanical)
       else sound.cue(name==='start'?'play':'focus')
       return
     }
     boot()
     if(!started)return
     const t=ctx.currentTime+.03,v=voice(0,0)
     burst(v,t,.03,3800,.4,2);burst(v,t+.075,.045,2400,.35,2)
   },
   update(p,dt,{options,wetness=0,flushed=0,paused=false}){
     boot();if(!started)return
     quiet=paused;const t=ctx.currentTime,v=abs(p.v),hour=options.hour,rain=options.weather==='rain'||options.weather==='storm',day=hour>6&&hour<19
     out.gain.setTargetAtTime(level(),t,.12);
     if(flushed)for(let i=0;i<min(9,flushed*3);i++)burst(voice(random()*1.2-.6,.15),t+i*.05+random()*.03,.05,820+random()*500,.35,1.4)
     // Sheets of water leave the tyres in puddles.
     wet+=((wetness>.32?1:0)-wet)*min(1,dt*5)
     if(wet>.3&&v>4&&t>splashAt){burst(voice(random()*.5-.25,0),t,.16+random()*.12,1500+v*45,min(.34,.05+v*.009),.6);splashAt=t+.07+random()*.12}
     const b=bumps.reduce((m,q)=>{const d=hypot(q.x-p.x,q.z-p.z);return d<m.d?{d}:m},{d:9e9});if(b.d<1.6&&v>2){if(!onBump){onBump=true;burst(voice(0,0),t,.12,120,min(1.2,v*.09),.7);burst(voice(0,0),t+.09,.12,105,min(1,v*.07),.7)}}else if(b.d>3)onBump=false
     clockAt-=dt;if(clockAt>0||v>22)return
     clockAt=2.4+random()*6
     const far=.35+random()*.9,pan=random()*1.8-.9,go=n=>calls[n](voice(pan,far),t+.03)
     const s=school.length?nearest(school,p):{d:9e9},w=sites.length?nearest(sites,p):{d:9e9},r=random()
     if(rain){return}
     if(day&&s.d<95&&hour<15.5&&r<.6)calls.child(voice(pan*.6,s.d/80),t);else if(day&&w.d<90&&hour>7&&hour<17&&r<.62)calls.hammer(voice(pan*.7,w.d/70),t)
     else if(hour>4.4&&hour<8.4&&r<.55)go('rooster');else if(day)go(r<.6?'dove':r<.76?'dog':r<.86?'rooster':'tractor');else go(r<.55?'owl':r<.86?'dog':'owl')
     lastPitch=r
   },
   get last(){return lastPitch},
   dispose(){out?.gain.setTargetAtTime(0,ctx.currentTime,.08);const o=out;setTimeout(()=>o?.disconnect(),600);started=false}
 }
}
