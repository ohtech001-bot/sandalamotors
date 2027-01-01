// Meet other riders in the same village. Only an invented name, the look of
// the rider and a position on the game map travel over the wire. Everything
// received is untrusted: it is checked field by field and can move a figure
// in the scene, never the player's own save.
const shapes=new Set(['bicycle','ebike','kick'])
export const greetings=[
 ['👋','مرحبا!','Hello!'],['🏍️','اتبعني','Follow me'],['📍','تعال لعندي','Come to me'],
 ['🏁','نتسابق؟','Race me?'],['✋','استنّاني','Wait for me'],['🙏','شكرًا','Thank you']
]
const limit=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max
const whole=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
// Letters, digits and single spaces. Long digit runs could be a phone number.
export function cleanName(raw){
 if(typeof raw!=='string')return ''
 const name=raw.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ]/gu,'').replace(/ +/g,' ').trim()
 return [...name].slice(0,14).join('').replace(/\p{N}{4,}/gu,run=>[...run].slice(0,3).join('')).trim()
}
export const randomName=(random=Math.random)=>'Rider '+(10+Math.floor(random()*90))
export function readPose(raw,knownShape=()=>false){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null
 if(typeof raw.i!=='string'||!/^[a-z0-9]{8,16}$/.test(raw.i))return null
 if(!limit(raw.x,-2500,2500)||!limit(raw.z,-2500,2500)||!limit(raw.a,-1e4,1e4)||!limit(raw.v,-30,120))return null
 const k=raw.k
 if(!(k===null||whole(k,0,999)||typeof k==='string'&&k.length<24&&(shapes.has(k)||knownShape(k))))return null
 return {
   i:raw.i,n:cleanName(raw.n)||'Rider',x:raw.x,z:raw.z,a:raw.a,v:raw.v,k,
   f:raw.f===1||k===null,
   c:whole(raw.c,0,0xffffff)?raw.c:null,h:whole(raw.h,0,40)?raw.h:0,u:whole(raw.u,0,40)?raw.u:4,
   l:limit(raw.l,-1.3,1.3)?raw.l:0,t:limit(raw.t,-.6,1.5)?raw.t:0,
   g:whole(raw.g,0,greetings.length-1)?raw.g:-1,s:whole(raw.s,0,1e9)?raw.s:0
 }
}
// The free plan shares a hundred messages a second between everybody, and one
// pose counts once for the sender and once for each listener.
export function interval({players,near,moving}){
 if(!players)return 9000
 if(!moving)return 5000
 if(!near)return 2500
 const all=players+1
 return Math.max(250,1000*all*all/80)
}
const hold=14000,most=60
export function createWorldLink({address,pose,name,id,knownShape,onchange=()=>{},Socket=globalThis.WebSocket,
 clock=()=>performance.now(),visible=()=>!globalThis.document?.hidden}){
 const peers=new Map(),topic='realtime:'+address.channel
 let socket,on=false,joined=false,ref=0,tries=0,nextTry=0,timer,sent=-1e9,beat=0,alive=0,greet=-1,serial=0,last,window_=0,count=0
 const push=(event,payload,at=topic)=>{
   if(socket?.readyState!==1)return
   const n=String(++ref)
   socket.send(JSON.stringify({topic:at,event,payload,ref:n,join_ref:at===topic?'1':null}))
 }
 const say=(event,payload)=>push('broadcast',{type:'broadcast',event,payload})
 function drop(){
   joined=false
   const old=socket;socket=null
   if(old){old.onopen=old.onmessage=old.onclose=old.onerror=null;try{old.close()}catch{/* Already closed. */}}
   peers.clear()
   onchange()
 }
 function again(){
   drop()
   nextTry=clock()+Math.min(60000,1500*2**tries++)*(.75+Math.random()*.5)
 }
 function connect(){
   if(!on||socket)return
   ref=0
   try{socket=new Socket(address.url+'/realtime/v1/websocket?apikey='+encodeURIComponent(address.key)+'&vsn=1.0.0')}catch{again();return}
   const own=socket
   alive=beat=clock()
   own.onopen=()=>push('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false}})
   own.onclose=own.onerror=()=>{if(own===socket)again()}
   own.onmessage=({data})=>{if(own===socket)receive(data)}
 }
 function receive(data){
   // A flood from one broken client must not stall the frame.
   const now=clock()
   if(now-window_>1000){window_=now;count=0}
   if(++count>260||typeof data!=='string'||data.length>4000)return
   let m
   try{m=JSON.parse(data)}catch{return}
   alive=now
   if(m?.event==='phx_reply'&&m.topic===topic&&!joined){
     if(m.payload?.status!=='ok'){tries=Math.max(tries,4);again();return}
     joined=true;tries=0;sent=-1e9;onchange()
     return
   }
   if(m?.topic!==topic)return
   if(m.event==='phx_error'||m.event==='phx_close'){tries=Math.max(tries,2);again();return}
   if(m.event!=='broadcast')return
   const {event,payload}=m.payload||{}
   if(event==='bye'){if(typeof payload?.i==='string'&&peers.delete(payload.i))onchange();return}
   if(event!=='pose')return
   const next=readPose(payload,knownShape)
   if(!next||next.i===id)return
   const old=peers.get(next.i)
   if(!old&&peers.size>=most)return
   // Somebody new arrived. Answer soon, each at a slightly different moment.
   if(!old)sent=Math.min(sent,now-interval(status())+300+Math.random()*900)
   const greeted=next.g>=0&&next.s&&next.s!==old?.s?now:old?.greeted??-1e9
   peers.set(next.i,{...next,at:now,greeted,fresh:greeted===now})
   if(!old||greeted===now)onchange(greeted===now?peers.get(next.i):undefined)
 }
 const status=()=>{
   const me=last||{x:0,z:0,v:0}
   let near=false
   for(const p of peers.values())near||=Math.hypot(p.x-me.x,p.z-me.z)<170
   return {players:peers.size,near,moving:Math.abs(me.v)>.15}
 }
 function tick(){
   if(!on)return
   const now=clock()
   if(!visible()){if(socket)leave();return}
   if(!socket){if(now>=nextTry)connect();return}
   if(now-alive>45000){again();return}
   if(now-beat>24000){beat=now;push('heartbeat',{},'phoenix')}
   let gone=false
   for(const [key,p] of peers)if(now-p.at>hold){peers.delete(key);gone=true}
   if(gone)onchange()
   if(!joined)return
   const was=last
   last=pose()
   if(!last)return
   // Starting, stopping and changing vehicles are announced at once.
   const turned=was&&(Math.abs(was.v)>.15!==Math.abs(last.v)>.15||was.k!==last.k||was.f!==last.f)
   if(now-sent<(turned?250:interval(status())))return
   sent=now
   const r=(n,d)=>Math.round(n*d)/d
   say('pose',{...last,x:r(last.x,100),z:r(last.z,100),a:r(last.a%(Math.PI*2),1000),v:r(last.v,100),l:r(last.l||0,100),t:r(last.t||0,100),
     i:id,n:name(),g:greet,s:serial})
 }
 function leave(){if(joined)say('bye',{i:id});drop();tries=nextTry=0}
 return {
   peers,id,
   get state(){return !on?'off':joined?'on':'wait'},
   start(){if(on)return;on=true;timer=setInterval(tick,60);connect();onchange()},
   stop(){if(!on)return;leave();on=false;clearInterval(timer);onchange()},
   greet(n){if(!greetings[n])return;greet=n;serial=serial%1e9+1+Math.floor(Math.random()*9);sent=-1e9},
   tick,leave
 }
}
