// Offline state-machine tests. The opt-in network test lives in test_radio_live.mjs.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createRadio,station} from '../radio.js'

function setup(t,options={},fixedVolume=false){
 t.mock.timers.enable({apis:['setTimeout']})
 const win=new EventTarget(),doc=new EventTarget()
 let audio,n=0
 const events=[]
 const send=(target,name)=>target.dispatchEvent(new Event(name))
 class Media extends EventTarget{
   constructor(){
     super();audio=this;n++
     this.paused=true;this.ended=false;this.error=null;this.src=''
     this.readyState=4;this.currentTime=0;this.plays=0;this.loads=0
     if(fixedVolume)Object.defineProperty(this,'volume',{get:()=>1,set(){}})
   }
   play(){this.plays++;this.paused=false;return this.result}
   pause(){this.paused=true;send(this,'pause')}
   hasAttribute(attr){return attr==='src'&&!!this.src}
   removeAttribute(attr){if(attr==='src')this.src=''}
   load(){this.loads++;this.currentTime=0}
   fire(name){send(this,name)}
   advance(time){this.currentTime=time;this.fire('timeupdate')}
 }
 const globals={Audio:Media,document:doc,window:win,navigator:{onLine:true}}
 for(const [name,value] of Object.entries(globals)){
   const old=Object.getOwnPropertyDescriptor(globalThis,name)
   Object.defineProperty(globalThis,name,{value,configurable:true})
   t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
 }
 const radio=createRadio({onChange:s=>events.push(s.status),...options})
 t.after(()=>radio.dispose())
 return {radio,events,get media(){return audio},count:()=>n,
   hide(hidden){doc.hidden=hidden;send(doc,'visibilitychange')},
   network(on){globals.navigator.onLine=on;send(win,on?'online':'offline')},
   page(on){send(win,on?'pageshow':'pagehide')},
   tick:ms=>t.mock.timers.tick(ms)}
}

test('a saved choice alone makes no request, and playing requires a moving media clock',t=>{
 const x=setup(t,{preferences:{radioEnabled:true}}),r=x.radio
 assert.equal(r.state.enabled,true)
 assert.equal(r.state.status,'paused')
 x.hide(true);x.hide(false);x.network(false);x.network(true);x.tick(50000)
 assert.equal(x.count(),0)
 r.play();r.play()
 const m=x.media
 assert.equal(m.plays,1)
 assert.equal(m.src,station.stream)
 assert.equal(new URL(m.src).protocol,'https:')
 assert.equal(r.state.playing,false)
 m.advance(.1);m.fire('playing');m.advance(.1)
 assert.equal(r.state.status,'buffering')
 m.advance(.5)
 assert.equal(r.state.playing,true)
 m.fire('waiting');m.advance(.6)
 assert.equal(r.state.playing,false)
 m.fire('playing');m.advance(.8)
 assert.deepEqual(x.events,['connecting','buffering','playing','buffering','playing'])
 r.pause()
 assert.equal(m.src,'')
 assert.equal(r.state.enabled,false)
 m.fire('playing');m.advance(1);m.fire('error');x.tick(50000)
 assert.equal(m.plays,1)
 assert.equal(r.state.status,'paused')
})

test('Adhan, page hide and visibility can overlap without overlapping streams',t=>{
 const x=setup(t),r=x.radio
 r.play()
 const m=x.media
 r.interrupt('adhan',true);r.interrupt('adhan',true)
 assert.equal(m.loads,1)
 assert.equal(m.src,'')
 assert.equal(r.state.enabled,true)
 x.hide(true);x.page(false);r.interrupt('adhan',false);x.hide(false)
 assert.equal(m.plays,1)
 x.page(true);x.page(true)
 assert.equal(m.plays,2)
 r.interrupt('adhan',true);r.pause();r.interrupt('adhan',false)
 assert.equal(m.plays,2)
 assert.equal(r.state.enabled,false)
 r.interrupt('adhan',true);r.play()
 assert.equal(r.state.status,'paused')
 assert.equal(m.plays,2)
 r.interrupt('adhan',false,false);x.hide(true);x.hide(false)
 assert.equal(m.plays,2)
 r.play()
 assert.equal(m.plays,3)
 assert.equal(x.count(),1)
})

test('offline status and recovery respect user pause and disposal',t=>{
 const x=setup(t),r=x.radio
 x.network(false);r.play()
 assert.equal(r.state.status,'unavailable')
 assert.equal(x.count(),0)
 x.network(true);x.network(true)
 const m=x.media
 assert.equal(m.plays,1)
 x.network(false)
 assert.equal(m.src,'')
 assert.equal(r.state.status,'unavailable')
 r.pause();x.network(true);x.tick(50000)
 assert.equal(m.plays,1)
 r.play();m.fire('ended')
 assert.equal(r.state.status,'retry')
 r.dispose();r.dispose();x.tick(50000);m.fire('error');x.hide(true);x.hide(false);r.play()
 assert.equal(m.plays,2)
 assert.equal(m.src,'')
})

test('network errors, stalled playback and stream end have bounded retry delays',t=>{
 const x=setup(t),r=x.radio
 r.play()
 const m=x.media
 m.fire('error');m.fire('error')
 assert.equal(r.state.attempt,1)
 for(const [i,delay] of [1500,4000,9000].entries()){
   assert.equal(r.state.status,'retry')
   x.tick(delay-1)
   assert.equal(m.plays,i+1)
   x.tick(1)
   assert.equal(m.plays,i+2)
   if(i===0)x.tick(15000)
   else m.fire('ended')
 }
 assert.equal(r.state.status,'unavailable')
 x.tick(90000)
 assert.equal(m.plays,4)
 r.play();m.fire('error');x.tick(1500)
 m.fire('playing');m.advance(18);m.fire('waiting');x.tick(15000)
 assert.equal(r.state.status,'retry')
 assert.equal(r.state.attempt,1)
 r.pause();x.tick(1500)
 assert.equal(m.plays,6)
})

test('denied autoplay and OS pause need a new gesture, and stale rejections are ignored',async t=>{
 const x=setup(t),r=x.radio
 r.play()
 const m=x.media
 m.pause()
 assert.equal(r.state.status,'paused')
 m.result=Promise.reject(new DOMException('Denied','NotAllowedError'))
 r.play()
 await Promise.resolve()
 assert.equal(r.state.status,'blocked')
 x.hide(true);x.hide(false);x.tick(50000)
 assert.equal(m.plays,2)
 let reject
 m.result=new Promise((_,fail)=>reject=fail)
 r.play();r.pause()
 m.result=undefined
 r.play();m.fire('playing');m.advance(.4)
 reject(new DOMException('Old request','AbortError'))
 await Promise.resolve()
 assert.equal(r.state.playing,true)
})

test('master and station volumes combine and stay muted at zero',t=>{
 const x=setup(t,{preferences:{master:.5,radioVolume:.8}}),r=x.radio
 r.play()
 assert.equal(x.media.volume,.4)
 r.setVolume(2);r.setMaster(.25)
 assert.equal(x.media.volume,.25)
 r.setVolume(NaN)
 assert.equal(x.media.volume,.25)
 r.setMaster(-1)
 assert.equal(x.media.muted,true)
 r.setMaster(1);r.setVolume(0)
 assert.equal(x.media.muted,true)
 r.setVolume(.5)
 assert.equal(x.media.muted,false)
 assert.equal(x.media.volume,.5)
})

test('fixed device volume can use the game context and a single gain node',t=>{
 let attached=0,disconnected=0,last
 const node={connect(){},disconnect(){disconnected++}}
 const ctx=Object.assign(new EventTarget(),{currentTime:0,state:'running',
   createGain:()=>({...node,context:ctx,gain:{setTargetAtTime:v=>last=v}}),
   createMediaElementSource:m=>{assert.equal(m.crossOrigin,'anonymous');attached++;return node}})
 const x=setup(t,{context:()=>ctx},true),r=x.radio
 r.play();r.setVolume(.8);r.setMaster(.25)
 assert.equal(last,.2)
 x.media.fire('playing');x.media.advance(.7)
 assert.equal(r.state.playing,true)
 ctx.state='interrupted';ctx.dispatchEvent(new Event('statechange'))
 assert.equal(r.state.playing,false)
 assert.equal(x.media.src,'')
 ctx.state='running';r.play()
 assert.equal(attached,1)
 r.dispose()
 assert.equal(disconnected,2)
})
