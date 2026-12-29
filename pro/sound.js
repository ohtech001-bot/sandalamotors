// Village soundscape synthesised at run time. It has its own graph so that the
// engine mix of the base game stays exactly as it was.
const {random,max,min,sin,exp,PI,hypot,abs}=Math
let ctx,noise,strings=new Map()
export const context=()=>{
 if(ctx)return ctx
 const A=window.AudioContext||window.webkitAudioContext;if(!A)return null
 try{ctx=new A()}catch{return null}
 noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noise.getChannelData(0);let b=0
 for(let i=0;i<d.length;i++){const w=random()*2-1;b=.97*b+.03*w;d[i]=w*.5+b*3}
 return ctx
}
const hz=n=>440*2**((n-69)/12)
// Karplus-Strong string with a short, woody body: close to an oud.
function string(note,seconds=2.6){
 const id=note+':'+seconds;if(strings.has(id))return strings.get(id)
 const sr=ctx.sampleRate,n=Math.floor(sr*seconds),buffer=ctx.createBuffer(1,n,sr),out=buffer.getChannelData(0),period=sr/hz(note),size=Math.floor(period),line=new Float32Array(size+1)
 let last=0;for(let i=0;i<=size;i++){const w=random()*2-1;last=last*.55+w*.45;line[i]=last*(1-.55*abs(i/size-.18))}
 const frac=period-size;let prev=0
 for(let i=0,k=0;i<n;i++){const a=line[k],b=line[(k+1)%size],v=a*(1-frac*.5)+b*frac*.5;line[k]=(v*.52+prev*.48)*.9965;prev=v;out[i]=v*min(1,i/40)*exp(-i/n*2.2);k=(k+1)%size}
 strings.set(id,buffer);return buffer
}
function pluck(to,note,when,level=.3,pan=0){
 const s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter(),q=ctx.createStereoPanner?.()
 s.buffer=string(note);f.type='peaking';f.frequency.value=230;f.gain.value=7;f.Q.value=1.1;g.gain.value=level
 s.connect(f).connect(g);if(q){q.pan.value=pan;g.connect(q).connect(to)}else g.connect(to);s.start(when)
}
function drum(to,when,kind,level){
 const g=ctx.createGain();g.connect(to)
 if(kind==='dum'){const o=ctx.createOscillator();o.frequency.setValueAtTime(128,when);o.frequency.exponentialRampToValueAtTime(62,when+.16);g.gain.setValueAtTime(level,when);g.gain.exponentialRampToValueAtTime(.0005,when+.34);o.connect(g);o.start(when);o.stop(when+.36)}
 else{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();s.buffer=noise;f.type='bandpass';f.frequency.value=2600;f.Q.value=1.7;g.gain.setValueAtTime(level*.55,when);g.gain.exponentialRampToValueAtTime(.0004,when+.075);s.connect(f).connect(g);s.start(when,random());s.stop(when+.1)}
}
// Original melody over a hijaz scale with a light maqsum rhythm.
export function createMusic(volume=()=>.6){
 let out,timer,step=0,next=0,on=false
 const tune=[62,63,66,67,69,67,66,63, 62,-1,66,67,69,70,69,67, 66,67,69,72,70,69,67,66, 67,66,63,62,-1,62,63,62],bass=[50,50,55,50],rhythm=['dum','tek','','tek','dum','','tek','']
 function tick(){
   if(!ctx||!on)return
   while(next<ctx.currentTime+.35){
     const i=step%32,bar=Math.floor(step/8),n=tune[i],beat=.262,round=Math.floor(step/32)%4
     if(n>0&&(round!==3||i%2===0)){pluck(out,n,next+random()*.012,.2+.06*(i%4===0),-.25);if(i%8===0)pluck(out,n+12,next+.02,.06,.35);if(random()<.16)pluck(out,n,next+beat*.5,.1,-.2)}
     if(i%8===0)pluck(out,bass[bar%4],next,.3,.12)
     if(round>0&&rhythm[i%8])drum(out,next,rhythm[i%8],.13)
     next+=beat;step++
   }
 }
 return {
   start(){if(on||!context())return;ctx.resume?.();on=true;out??=(()=>{const g=ctx.createGain(),d=ctx.createDelay(.6),w=ctx.createGain();g.gain.value=0;d.delayTime.value=.23;w.gain.value=.24;g.connect(ctx.destination);g.connect(d);d.connect(w).connect(ctx.destination);w.connect(d);return g})();next=ctx.currentTime+.08;out.gain.cancelScheduledValues(0);out.gain.setTargetAtTime(volume()*1.5,ctx.currentTime,.7);clearInterval(timer);timer=setInterval(tick,120);tick()},
   level(){if(out&&on)out.gain.setTargetAtTime(volume()*1.5,ctx.currentTime,.12)},
   stop(){if(!on)return;on=false;clearInterval(timer);out?.gain.setTargetAtTime(0,ctx.currentTime,.25)},get playing(){return on}
 }
}
export function createStage({save,geo,survey,route,bumps=[]}){
 let out,air,rainy,clockAt=2,splashAt=0,wet=0,started=false,quiet=false,lastPitch=0
 const abort=new AbortController(),level=()=>quiet||document.hidden?0:(save.volume??.6)*(save.effectsVolume??1)
 function boot(){
   if(started||!context())return
   started=true;ctx.resume?.();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination)
   const loop=(freq,q)=>{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.value=0;s.connect(f).connect(g).connect(out);s.start(0,random());return {f,g:g.gain}}
   air=loop(420,.4);rainy=loop(5200,.35)
 }
 for(const type of ['pointerdown','keydown'])window.addEventListener(type,boot,{signal:abort.signal})
 if(navigator.userActivation?.hasBeenActive)boot()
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
     boot();if(!started)return
     const t=ctx.currentTime+.03,v=ctx.createGain();v.gain.value=.9;v.connect(out);out.gain.setTargetAtTime(level(),t,.02)
     const line={start:[[62,0],[66,.11],[69,.22],[74,.36]],step:[[69,0],[74,.09]],win:[[62,0],[66,.1],[69,.2],[74,.3],[78,.42],[81,.56],[74,.56]],lose:[[66,0],[63,.17],[62,.36]],spark:[[81,0],[86,.05]]}[name]
     if(line)for(const [n,d] of line)pluck(v,n,t+d,.42,(n-70)/40)
     if(name==='win'||name==='start')for(const [k,d] of [['dum',0],['tek',.2],['tek',.3],['dum',.42]])drum(v,t+d,k,.25)
     if(name==='shutter'){burst(v,t,.03,3800,.6,2);burst(v,t+.075,.045,2400,.5,2)}
   },
   update(p,dt,{options,wetness=0,flushed=0,paused=false}){
     if(!started)return
     quiet=paused;const t=ctx.currentTime,v=abs(p.v),hour=options.hour,rain=options.weather==='rain',day=hour>6&&hour<19
     out.gain.setTargetAtTime(level(),t,.12);air.g.setTargetAtTime(.02+min(.075,v*.0017)+(rain?.02:0),t,.3);air.f.frequency.setTargetAtTime(360+v*22,t,.3);rainy.g.setTargetAtTime(rain?.075:0,t,.6)
     if(flushed)for(let i=0;i<min(9,flushed*3);i++)burst(voice(random()*1.2-.6,.15),t+i*.05+random()*.03,.05,820+random()*500,.35,1.4)
     // Sheets of water leave the tyres in puddles.
     wet+=((wetness>.32?1:0)-wet)*min(1,dt*5)
     if(wet>.3&&v>4&&t>splashAt){burst(voice(random()*.5-.25,0),t,.16+random()*.12,1500+v*45,min(.34,.05+v*.009),.6);splashAt=t+.07+random()*.12}
     const b=bumps.reduce((m,q)=>{const d=hypot(q.x-p.x,q.z-p.z);return d<m.d?{d}:m},{d:9e9});if(b.d<1.6&&v>2){if(!onBump){onBump=true;burst(voice(0,0),t,.12,120,min(1.2,v*.09),.7);burst(voice(0,0),t+.09,.12,105,min(1,v*.07),.7)}}else if(b.d>3)onBump=false
     clockAt-=dt;if(clockAt>0||v>22)return
     clockAt=2.4+random()*6
     const far=.35+random()*.9,pan=random()*1.8-.9,go=n=>calls[n](voice(pan,far),t+.03)
     const s=school.length?nearest(school,p):{d:9e9},w=sites.length?nearest(sites,p):{d:9e9},r=random()
     if(rain){if(r<.2)calls.thunder(voice(pan,.6),t);return}
     if(day&&s.d<95&&hour<15.5&&r<.6)calls.child(voice(pan*.6,s.d/80),t);else if(day&&w.d<90&&hour>7&&hour<17&&r<.62)calls.hammer(voice(pan*.7,w.d/70),t)
     else if(hour>4.4&&hour<8.4&&r<.55)go('rooster');else if(day)go(r<.6?'dove':r<.76?'dog':r<.86?'rooster':'tractor');else go(r<.55?'owl':r<.86?'dog':'owl')
     lastPitch=r
   },
   get last(){return lastPitch},
   dispose(){abort.abort();out?.gain.setTargetAtTime(0,ctx.currentTime,.08);const o=out;setTimeout(()=>o?.disconnect(),600);started=false}
 }
}
