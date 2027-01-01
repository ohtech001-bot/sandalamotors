import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorldLink,readPose,cleanName,interval,greetings} from '../worldLink.js'
import {worldAddress} from '../worldConfig.js'
import {createRelay} from './world_relay.mjs'

const address={url:'wss://world.test',key:'k',channel:'t'}
const ids=['aaaaaaaaaaaa','bbbbbbbbbbbb','cccccccccccc']
function village(n=2,relay=createRelay()){
 let now=0
 class Socket{
   constructor(){
     this.readyState=0
     this.end=relay.attach(data=>queueMicrotask(()=>this.onmessage?.({data})))
     queueMicrotask(()=>{this.readyState=1;this.onopen?.()})
   }
   send(text){this.end.receive(text)}
   close(){this.readyState=3;this.end.close()}
 }
 const riders=ids.slice(0,n).map((id,i)=>{
   const me={x:i*20,z:0,a:0,v:10,k:0,f:0,c:255,h:0,u:4,l:0,t:0,shown:true}
   const link=createWorldLink({address,id,name:()=>'سائق '+i,pose:()=>me,Socket,clock:()=>now,visible:()=>me.shown,knownShape:s=>s==='compact'})
   return {me,link}
 })
 const run=async ms=>{for(let t=0;t<ms;t+=50){now+=50;for(const r of riders)r.link.tick();await new Promise(r=>setImmediate(r))}}
 return {relay,riders,run}
}
// The timer inside start() is replaced by explicit ticks.
const quiet=async(t,fn)=>{const real=globalThis.setInterval;globalThis.setInterval=()=>0;try{await fn()}finally{globalThis.setInterval=real}}

test('two riders meet, see movement, greet and say goodbye',t=>quiet(t,async()=>{
 const {riders:[a,b],run}=village()
 a.link.start();await run(1000);b.link.start();await run(4000)
 assert.equal(a.link.state,'on')
 assert.equal(a.link.peers.get(ids[1]).n,'سائق 1')
 assert.equal(b.link.peers.size,1)
 a.me.x=140;await run(600)
 assert.ok(Math.abs(b.link.peers.get(ids[0]).x-140)<1)
 a.link.greet(2);await run(300)
 assert.equal(b.link.peers.get(ids[0]).g,2);assert.equal(greetings[2].length,3)
 a.link.stop();await run(200)
 assert.equal(b.link.peers.size,0);assert.equal(a.link.state,'off')
}))
test('a hidden game leaves the village and returns by itself',t=>quiet(t,async()=>{
 const {riders:[a,b],run}=village()
 a.link.start();b.link.start();await run(4000)
 a.me.shown=false;await run(300);assert.equal(b.link.peers.size,0)
 a.me.shown=true;await run(6000);assert.equal(b.link.peers.size,1)
 a.link.stop();b.link.stop()
}))
test('the message rate respects the free plan',t=>quiet(t,async()=>{
 const {riders,run,relay}=village(3)
 for(const r of riders)r.link.start()
 await run(6000);relay.log.length=0;await run(10000)
 const poses=relay.log.filter(m=>m.event==='pose').length
 assert.ok(poses*3/10<=80,poses+' poses');assert.ok(poses>=60)
 for(const r of riders)r.me.v=0
 await run(1000);relay.log.length=0;await run(10000)
 assert.ok(relay.log.filter(m=>m.event==='pose').length<=9,'Parked riders stay quiet')
 for(let players=1;players<60;players++){const all=players+1;assert.ok(1000/interval({players,near:true,moving:true})*all*all<=80.001||all<5)}
 for(const r of riders)r.link.stop()
}))
test('hostile messages are refused or reduced to safe values',()=>{
 const good={i:ids[0],n:'محمد',x:1,z:2,a:0,v:3,k:0}
 assert.equal(readPose(good).n,'محمد')
 for(const bad of [null,[],'x',{...good,i:'<img>'},{...good,x:NaN},{...good,x:1e9},{...good,z:'5'},{...good,v:Infinity},{...good,a:undefined},
   {...good,k:'__proto__'},{...good,k:'rocket'},{...good,k:1.5},{...good,k:-1}])assert.equal(readPose(bad),null,JSON.stringify(bad))
 const odd=readPose({...good,c:'red',h:9999,l:44,t:-9,g:99,s:-1,extra:'x'})
 assert.deepEqual([odd.c,odd.h,odd.l,odd.t,odd.g,odd.s,'extra' in odd],[null,0,0,0,-1,0,false])
 assert.equal(cleanName('<b>Ali</b>'),'bAlib');assert.equal(cleanName('0501234567'),'050')
 assert.equal([...cleanName('ا'.repeat(50))].length,14);assert.equal(cleanName({}),'');assert.equal(readPose({...good,n:'<>'}).n,'Rider')
})
test('no connection is configured for files or unknown hosts',()=>{
 assert.equal(worldAddress({hostname:'example.com',search:'?world=test',protocol:'http:'}),null)
 assert.equal(worldAddress({hostname:'',search:'?world=test',protocol:'file:'}),null)
 assert.equal(worldAddress({hostname:'127.0.0.1',search:'?world=test',protocol:'http:'}).url,'wss://world.test')
})
