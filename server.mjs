// Private, single-process races. Serve the game and its in-memory room API
// on one origin. No accounts, public directory, client-submitted positions,
// permanent player data or chat. The offline build never needs this module.
import {createServer} from 'node:http'
import {randomBytes,randomInt} from 'node:crypto'
import {createReadStream,readdirSync} from 'node:fs'
import {join,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {bikes} from './data.js'
import {circuit,circuits} from './circuits.js'
import {startFriends,stepFriends,STEP} from './competition.js'

const maxRiders=8, maxRooms=64
const tickMs=1000*STEP
const neutral={turn:0,gas:0,brake:0,boost:false,trick:false,drift:false,reset:false}
const aliases=['Falcon','Viper','Kite','Wolf','Lynx','Fox','Hawk','Orca']
const info={version:1,max:maxRiders}
const statuses={missing:404,invalid:400,origin:403,unauthorized:403,expired:410,
  full:409,busy:409,few:409,rate:429}
const only=(obj,keys)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)
   &&Object.keys(obj).every(key=>keys.includes(key))
const index=(n,items)=>Number.isInteger(n)&&n>=0&&n<items.length
const fresh=(m,now)=>!!m.token&&now-m.seen<5000

// Only normalised controls enter the fixed-step simulation. A reset is an
// edge, consumed once even if several physics ticks share a network frame.
function controls(body){
  if(!only(body,Object.keys(neutral)))return null
  const c={...neutral,...body}
  for(const key of ['gas','brake','turn']){
    if(!Number.isFinite(c[key])||c[key]<(key==='turn'?-1:0)||c[key]>1)return null
  }
  for(const key of ['boost','trick','drift','reset'])if(typeof c[key]!=='boolean')return null
  return c
}

function addRider(room,bike,now){
  const names=aliases.filter(a=>!room.members.some(m=>m.name.startsWith(a+' ')))
  const name=names[randomInt(names.length)]+' '+randomInt(10,100)
  const m={bike,name,token:randomBytes(24).toString('hex'),seen:now,
    inputAt:-Infinity,seq:-1,input:{...neutral},budget:40,refill:now}
  room.members.push(m)
  return m
}

function advance(room,now){
  const {run,members}=room
  if(!run){
    room.members=members.filter(m=>now-m.seen<25000)
    return room.members.length>0&&now-room.created<900000
  }
  if(!members.some(m=>m.token))return false
  // Never allow a huge fixed-step backlog after hosting resumes from sleep.
  if(now-room.at>1000)room.at=now-1000
  while(!run.done&&room.at+tickMs<=now){
    room.at+=tickMs
    for(let i=0;i<members.length;i++){
      const m=members[i]
      room.inputs[i]=m.token&&room.at-m.inputAt<500?m.input:neutral
    }
    stepFriends(run,room.inputs)
    for(const m of members)m.input.reset=false
    run.events.length=0
    if(run.done)room.completed=now
  }
  return !run.done||now-room.completed<120000
}

// Never serialize internal room/member objects. Public fields are explicit
// so additions to the solver or player session cannot leak credentials.
const visible=['id','grid','finish','gates','faults','gear','rpm','boost','brake','fuel',
 'x','y','z','v','a','distance','s','offset','steer','lean','tilt','riderLean','pitch',
 'throttle','brakeForce','slip','slide','shift','acceleration','frontSpin','rearSpin',
 'frontTravel','rearTravel','airHeight','airborne','impact','recover','cooldown','forkYaw','frontLoad','yawRate','rollRate',
 'dirt','surface','electric','voice','race','gas','airTime','landingSpeed']
function pose(p){
  const out={}
  for(const k of visible){
    const value=p[k]
    out[k]=typeof value==='number'?Math.round(value*100000)/100000:value
  }
  return out
}
function snapshot(room,member,now,issueToken=false){
  const {code,members,track,run}=room
  const result={code,me:members.indexOf(member),host:0,track,tick:++room.tick,
    phase:!run?'lobby':run.done?'results':'race',wait:run?.wait||0,time:run?.time||0,
    remaining:run&&!run.done?Math.max(0,Math.min(180,run.deadline)-run.time):0,
    members:members.map(m=>({bike:m.bike,name:m.name,online:fresh(m,now)})),
    racers:run?run.racers.map(pose):[]}
  if(issueToken)result.token=member.token
  return result
}

const fields={
  info:['op'],create:['op','bike','track'],join:['op','bike','code'],
  sync:['op','code','token','input','seq'],start:['op','code','token'],leave:['op','code','token']
}

function roomService(now){
  const rooms=new Map(),limits=new Map()
  // Addresses only live in this short-lived request throttle. Ignore
  // forwarding headers. Enforce per-client limits at any public proxy too.
  function allowed(address,at){
    if(!limits.has(address)&&limits.size>=4096)return false
    const value=limits.get(address)??{left:32,at}
    value.left=Math.min(32,value.left+(at-value.at)*.002)
    value.at=at
    limits.set(address,value)
    if(value.left<1)return false
    value.left--
    return true
  }
  function command(body,address){
    if(typeof body?.op!=='string'||!Object.hasOwn(fields,body.op)||!only(body,fields[body.op]))return 'invalid'
    const {op,code,bike,track,token,seq}=body,at=now()
    if(op==='info')return info
    if(op==='create'||op==='join'){
      if(!allowed(address,at))return 'rate'
      if(!index(bike,bikes))return 'invalid'
      if(op==='create'){
        if(!index(track,circuits))return 'invalid'
        if(rooms.size>=maxRooms)return 'busy'
        let key
        do{key=String(randomInt(100000,1000000))}while(rooms.has(key))
        const room={code:key,track,created:at,tick:0,members:[]}
        rooms.set(key,room)
        return snapshot(room,addRider(room,bike,at),at,true)
      }
    }
    if(typeof code!=='string'||!/^\d{6}$/.test(code))return 'invalid'
    const room=rooms.get(code)
    if(!room)return op==='join'||allowed(address,at)?'missing':'rate'
    if(!advance(room,at)){
      rooms.delete(code)
      return 'expired'
    }
    if(op==='join'){
      if(room.run)return 'busy'
      if(room.members.length===maxRiders)return 'full'
      return snapshot(room,addRider(room,bike,at),at,true)
    }
    const member=room.members.find(m=>m.token&&m.token===token)
    if(!member)return allowed(address,at)?'unauthorized':'rate'
    if(op==='leave'){
      if(room.run)member.token=null // stable roster for interpolation and results
      else room.members.splice(room.members.indexOf(member),1)
      if(!room.members.some(m=>m.token))rooms.delete(code)
      return {ok:true}
    }
    member.budget=Math.min(40,member.budget+(at-member.refill)*.035)
    member.refill=at
    if(member.budget<1)return 'rate'
    member.budget--
    if(op==='start'){
      if(member!==room.members[0])return 'unauthorized'
      if(!room.run){
        member.seen=at
        if(room.members.length<2||room.members.some(m=>!fresh(m,at)))return 'few'
        room.run=startFriends(circuit(room.track),room.members.map(m=>m.bike))
        room.inputs=[]
        room.at=at
      }
    }else{
      if(!Number.isSafeInteger(seq)||seq<0)return 'invalid'
      const input=body.input===undefined?{...neutral}:controls(body.input)
      if(!input)return 'invalid'
      if(seq>member.seq){
        member.seq=seq
        if(room.run){
          input.reset||=member.input.reset
          member.input=input
          member.inputAt=at
        }
      }
    }
    member.seen=at
    return snapshot(room,member,at)
  }
  let nextSweep=0
  function step(){
    const at=now()
    for(const [key,room] of rooms)if(!advance(room,at))rooms.delete(key)
    if(at<nextSweep)return
    for(const [key,v] of limits)if(at-v.at>60000)limits.delete(key)
    nextSweep=at+5000
  }
  return {step,command}
}

const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
 '.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
 '.woff2':'font/woff2','.woff':'font/woff','.json':'application/json','.geojson':'application/geo+json',
 '.glb':'model/gltf-binary','.wav':'audio/wav','.mp3':'audio/mpeg','.webm':'video/webm','.hdr':'application/octet-stream','.pack':'application/octet-stream',
 '.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'}
function publicFiles(){
  const root=fileURLToPath(new URL('./dist/',import.meta.url))
  const files=new Map()
  for(const entry of readdirSync(root,{recursive:true,withFileTypes:true})){
    if(!entry.isFile())continue
    const path=join(entry.parentPath,entry.name)
    const key=relative(root,path).replaceAll('\\','/')
    const type=mime[entry.name.slice(entry.name.lastIndexOf('.'))]
    if(type&&/^(?:(?:index|play|install)\.html|release\.txt|manifest\.webmanifest|sw\.js|sandala-\d+\.png|(?:credits|assets)\/.+)$/.test(key)){
      files.set('/'+key,{path,type})
    }
  }
  return files
}
function send(res,result){
  const error=typeof result==='string'
  res.writeHead(error?statuses[result]:200,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(error?{error:result}:result))
}

export function createRoomServer({clock=()=>performance.now(),origin=''}={}){
  const files=publicFiles(),rooms=roomService(clock)
  const canonical=origin?new URL(origin).origin:null
  if(canonical&&!/^https?:\/\//.test(canonical))throw Error('Invalid PUBLIC_ORIGIN')
  const server=createServer({requestTimeout:7000,headersTimeout:6000},(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Frame-Options','DENY')
    const path=req.url.split('?')[0]
    if(path==='/api/rooms'){
      if(req.method==='GET')return send(res,info)
      if(req.method!=='POST')return send(res,'invalid')
      // In direct mode a loopback request must originate at loopback, even
      // if another domain happens to resolve to it. A TLS proxy uses the
      // operator's explicit origin instead of trusting forwarding headers.
      const addr=req.socket.localAddress.replace(/^::ffff:/,'')
      const port=req.socket.localPort===80?'':':'+req.socket.localPort
      const hosts=[(addr.includes(':')?'['+addr+']':addr)+port]
      if(addr==='127.0.0.1'||addr==='::1')hosts.push('localhost'+port)
      if(!canonical&&!hosts.includes(req.headers.host))return send(res,'origin')
      if(req.headers.origin!==(canonical||'http://'+req.headers.host)||
          req.headers['sec-fetch-site']==='cross-site')return send(res,'origin')
      if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')return send(res,'invalid')
      const pieces=[]
      let size=0
      req.on('data',chunk=>{
        size+=chunk.length
        if(size<=1024)pieces.push(chunk)
        else if(!res.writableEnded){
          res.setHeader('Connection','close')
          send(res,'invalid')
        }
      })
      req.on('end',()=>{
        if(res.writableEnded)return
        let body
        try{body=JSON.parse(Buffer.concat(pieces).toString('utf8'))}catch{return send(res,'invalid')}
        send(res,rooms.command(body,req.socket.remoteAddress))
      })
      return
    }
    // Resolve paths exclusively through the fixed build manifest. User paths
    // are never concatenated with filesystem paths or decoded twice.
    const file=files.get(path==='/'?'/index.html':path)
    if(!file||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
    // Only the same-origin iPhone shell needs to embed the game document.
    if(path==='/'||path==='/index.html'||path==='/play.html')res.setHeader('X-Frame-Options','SAMEORIGIN')
    res.setHeader('Content-Type',file.type)
    res.setHeader('Cache-Control','no-cache')
    if(req.method==='HEAD'){res.end();return}
    createReadStream(file.path).on('error',()=>res.destroy()).pipe(res)
  })
  const timer=setInterval(rooms.step,20)
  timer.unref()
  server.once('close',()=>clearInterval(timer))
  return server
}

if(import.meta.main){
  const port=Number(process.env.PORT||4238),host=process.env.HOST||'127.0.0.1'
  const origin=process.env.PUBLIC_ORIGIN||''
  const server=createRoomServer({origin})
  server.listen(port,host,()=>console.log('Sandala Motors',origin||'http://'+host+':'+server.address().port+'/'))
}
