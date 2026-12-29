import {stepRide,maxYaw,contactGrip,followGround,resetMotion} from './dynamics.js'
import {bikeSpec} from './equipment.js'
import {bikes} from './data.js'

const {abs,sin,cos,atan2,min,max}=Math
const clamp=(v,l,h)=>min(h,max(l,v))
const angle=a=>atan2(sin(a),cos(a))
export const STEP=1/100, GATES=12
export function lapTime(t){
 if(!Number.isFinite(t)||t<0)return '–:––.––'
 const ticks=Math.round(t*100)
 return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0')
}
const profiles=[
 {id:11,pace:1,line:.85,risk:.96,reaction:.31,smooth:.9},
 {id:26,pace:.955,line:-.72,risk:.77,reaction:.19,smooth:1},
 {id:8,pace:.91,line:.25,risk:.87,reaction:.46,smooth:.7}
]

function spawn(track,id,grid,spec){
 const s=-Math.floor(grid/2)*4.6,offset=grid%2===1?-1.9:1.9
 const p={...track.at(s,offset),id,s,offset,spec,grid,v:0,steer:0,gear:0,rpm:1200,distance:0,tilt:0,lean:0,
   shift:0,boost:false,fuel:100,slide:0,slip:0,airHeight:0,vertical:0,pitch:0,fall:0,race:true,
   gates:0,faults:0,blocked:0,cooldown:0,finish:null,previous:{},lane:offset,recover:0}
 resetMotion(p)
 p.voice=bikes[id].pitch;p.electric=!!spec.electric
 if(p.electric)p.rpm=0
 remember(p)
 return p
}
const renderFields=['x','y','z','a','s','lean','tilt','pitch','airHeight','distance','v',
  'riderLean','frontSpin','rearSpin','frontTravel','rearTravel','impact','forkYaw','frontLoad','yawRate','rollRate']
function remember(p){for(const k of renderFields)p.previous[k]=p[k]}
export function tween(p,fraction,out={}){
 Object.assign(out,p)
 for(const k of renderFields){
   const delta=p[k]-p.previous[k]
   out[k]=p.previous[k]+fraction*(k==='a'?angle(delta):delta)
 }
 return out
}
function driveLine(track,p,opts,lane){
 const v=max(0,p.v),look=clamp(v*.43+4,6,23)
 const goal=track.at(p.s+look,lane)
 const facing=atan2(p.x-goal.x,p.z-goal.z)
 const yaw=maxYaw(max(v,4),p.spec,opts)
 const aim=angle(facing-p.a)
 return clamp(2*max(v,6)*sin(aim)/look/max(.1,yaw),-1,1)
}
// Brake before the corner. Grip, bike limits, grade and the racer's own risk
// preference determine the pace. Neither the clock nor player position moves a bot.
function paceLimit(track,p,opts,risk,limit=p.spec.top){
 const grip=contactGrip(p.spec,opts)
 const braking=min(p.spec.brake,grip*(opts.simulation?10.8:17))*.73
 for(let d=1;d<max(45,p.v*p.v/(2*braking)+20);d+=7){
   const k=abs(track.at(p.s+d).curvature)
   if(k<.002)continue
   const apex=Math.sqrt((opts.simulation?12.2:16.6)*grip*risk/k)
   limit=min(limit,Math.sqrt(apex*apex+2*braking*max(0,d-9)))
 }
 return limit
}
// Plan at 10 Hz. Servo steering, clearance braking and tyre forces still
// run at every physics tick. Consider bikes arriving from behind as well
// as a slower rider ahead, and hold the passing side until the tail clears.
function planPass(run,p,profile,opts){
 const {time,track,racers,config}=run
 const skill=config.difficulty
 const bend=track.at(p.s+13).curvature
 const grip=contactGrip(p.spec,opts)
 const loose=opts.simulation&&grip<.76
 const nearJump=track.jumps?.some(s=>{
   const gap=s+Math.round((p.s-s)/track.length)*track.length-p.s
   return gap> -4&&gap<max(13,p.v*.9)
 })
 const line=-clamp(bend*80,-2.3,2.3)*profile.smooth+profile.line*2
 const risk=profile.risk+skill*.054
 const limit=paceLimit(track,p,opts,loose?min(.95,risk):risk)
 p.mistake=!nearJump&&sin(time*.71+p.grid*7.1)>.954&&sin(time*.43+p.grid)>0
 p.pace=min(limit,p.spec.top*profile.pace)*[.67,.84,1][skill]
 if(p.mistake)p.pace*=.83+skill*.035
 p.nextPlan=time+.1
 if(p.airborne)return
 const target=p.mistake?line+profile.line*1.6:line
 const look=1.18+.2*skill
 const pack=[]
 let leader,closest=Infinity
 for(const q of racers){
   if(q===p||q.finish!=null)continue
   const gap=q.s-p.s,closing=p.v-q.v
   const future=gap-closing*look
   if(max(gap,future)<-5||min(gap,future)>max(11,p.v*.6))continue
   const across=q.v*sin(track.at(q.s).a-q.a+q.slide)
   const lane=q.offset+clamp(across*.45,-1.65,1.65)
   const entry={q,gap,future,lane}
   pack.push(entry)
   if(gap<=0||gap>=closest||closing<-.7||future>7||abs(lane-p.offset)>3.4)continue
   leader=entry;closest=gap
 }
 if(p.passStage==='pass'){
   const q=racers[p.passTarget]
   if(q.finish!=null||p.s>q.s+4.5){
     p.passStage='merge';p.mergeAt=time+.3
   }else if(q.s-p.s>max(16,p.v*.85)||time-p.passAt>4){
     p.passStage='line'
   }
 }
 if(p.passStage==='merge'&&time>p.mergeAt)p.passStage='line'
 // Reserve a lateral corridor for the whole move. Moving across a bike
 // already alongside is unsafe even if the final lane itself looks clear.
 const edge=min(5.4,track.halfWidth-2.7)
 const passing=p.passStage==='pass'||p.passStage==='merge'
 const attack=leader&&!passing&&!nearJump&&abs(bend)<.017&&time>1
 const preferred=passing?p.passLane:attack?leader.lane:target
 const lanes=attack?[preferred-3.2,preferred+3.2,-edge,edge]:
   [preferred,p.lane,-edge,edge,0]
 let best=p.lane,cost=Infinity
 for(const raw of lanes){
   const lane=clamp(raw,-edge,edge)
   let penalty=abs(lane-p.lane)*.36+abs(lane-(attack?target:preferred))
   if(attack&&abs(lane-leader.lane)<2.5)continue
   for(const other of pack){
     const {q,gap,future}=other
     if(max(gap,future)<-4.5||min(gap,future)>9)continue
     const planned=q.grid?q.lane:other.lane
     const d=min(abs(lane-q.offset),abs(lane-other.lane),abs(lane-planned))
     if(d<2.45)penalty+=10*(2.45-d)
     if(abs(gap)<5&&abs(p.offset-q.offset)>1){
       const side=Math.sign(p.offset-q.offset)
       if((lane-q.offset)*side<0)penalty+=40
       if((lane-planned)*side<1.9)penalty+=22
     }
     if(q.passStage==='pass'&&abs(q.passLane-lane)<1.7)penalty+=7
   }
   if(penalty<cost){cost=penalty;best=lane}
 }
 if(attack&&cost<10){
   p.passStage='pass';p.passAt=time;p.passLane=best;p.passTarget=leader.q.grid
 }
 p.desiredLane=nearJump||attack&&cost>=10?p.lane:best
}
export function computer(run,p,profile,opts){
 const {time,racers,config}=run
 if(time<profile.reaction)return {gas:0,turn:0,brake:0}
 if(p.nextPlan==null||time>=p.nextPlan)planPass(run,p,profile,opts)
 let cap=p.pace
 const attack=p.passStage==='pass'
 p.lane+=(p.desiredLane-p.lane)*(attack?.046:.025)
 const turn=driveLine(run.track,p,opts,p.lane)
 const grip=contactGrip(p.spec,opts)
 const margin=opts.simulation&&grip<.76?2.5:1.75
 let clear=true
 for(const other of racers){
   if(other===p||other.finish!=null)continue
   const gap=other.s-p.s
   if(gap<=0||gap>max(12,p.v*1.7)||abs(p.offset-other.offset)>margin)continue
   const closing=p.v-other.v
   if(gap<6+max(0,closing))clear=false
   const space=max(0,gap-2.8-max(0,closing)*.22)
   const brake=grip*(opts.simulation?9:13)
   const safe=Math.sqrt(other.v*other.v+2*brake*space)
   cap=min(cap,max(3.4,safe-(gap<3?2.9:gap<4?.9:0)))
 }
 // Spend real fuel only with a clear run. Intermediate rivals save it
 // for a committed pass, professionals can also use it on open straights.
 const boost=clear&&!p.mistake&&!p.airborne&&abs(turn)<.18&&p.v>14&&p.v<cap-2&&
   (config.difficulty===2||attack&&config.difficulty===1)&&p.fuel>(attack?8:25)
 return {turn,gas:clamp((cap-p.v)*.7,0,1),brake:clamp((p.v-cap-1)*.34,0,1),boost}
}
export function surfaceFor(track,weather){
 return weather==='rain'&&track.surface==='asphalt'?'wet':track.surface
}
export function startRun(track,config,save){
 const chase=config.mode==='chase'
 const solo=!['quick','career'].includes(config.mode)
 // Pair the MT-09 with an MT-07 on easy pursuits. The R1 joins higher
 // difficulties, where its extra straight-line speed is intentional.
 const ids=config.players??(chase?[config.id,config.difficulty===0?24:11,26]:solo?[config.id]:[config.id,...profiles.map(b=>b.id)])
 const racers=ids.map((id,i)=>spawn(track,id,i,bikeSpec(bikes[id],id,i?{}:save)))
 for(const rider of racers){
   rider.surface=surfaceFor(track,config.weather)
   rider.weather=config.weather
   rider.dirt=rider.surface==='sand'||rider.surface==='dirt'
   if(chase&&rider.grid){
     const s=-10-rider.grid*4
     Object.assign(rider,track.at(s,rider.offset),{s})
     remember(rider)
   }
 }
 const run={track,config,racers,player:racers[0],time:0,wait:3,position:1,
   surface:surfaceFor(track,config.weather),done:false,events:[],laps:[],sectors:[],sectorStart:0,lapStart:0,
   score:0,combo:0,air:0,resets:0,collisions:0,bonus:0,history:[],deadline:config.mode==='stunt'?75:config.mode==='endless'?20:Infinity,
   bestLap:Infinity,clip:[],clipCount:0,pressure:0,proximity:0,nearest:14,caught:false,
   moment:null,watchMoment:false}
 if(chase)run.deadline=120
 return run
}
export function gateDistance(run){return (run.player.gates+1)*run.track.length/GATES}
export function bonusLane(run){
 if(run.config.mode!=='endless')return null
 const g=run.player.gates,section=Math.floor(g/3)
 const patterns=[[0,1,-1],[1,0,-1],[-1,1,0],[1,-1,1],[-1,0,1]]
 const lane=patterns[(section*3+Math.floor(section/4)+(run.track.edition||0))%patterns.length][g%3]
 return lane*Math.min(5,3.1+section*.21)
}
export function resetRider(run,p=run.player){
 if(run.done||run.wait>0||p.recover>0||p.finish!=null)return
 const s=p.gates*run.track.length/GATES
 const off=[0,-4,4,-6,6].find(o=>run.racers.every(b=>b===p||abs(b.s-s)>3||abs(b.offset-o)>1.7))??0
 const fresh=spawn(run.track,p.id,p.grid,p.spec)
 Object.assign(p,fresh,run.track.at(s,off),{s,offset:off,gates:p.gates,fuel:p.fuel,distance:p.distance,recover:.65})
 remember(p);run.resets++;run.combo=0
 run.events.push('reset')
}
function hit(run,p){
 if(p.cooldown>0)return
 p.cooldown=.72;p.faults++
 if(p===run.player){
   run.collisions++;run.combo=0;run.events.push('hit')
 }
}
function patrol(run,p,opts){
 const target=run.player
 const gap=target.s-p.s,side=p.grid===1?-1:1
 const risk=[.91,1,1.08][run.config.difficulty]
 const line=clamp(target.offset+side*(gap>18?2:1.35),-5,5)
 p.lane+=(line-p.lane)*.032
 const turn=driveLine(run.track,p,opts,p.lane)
 // Close on either flank without steering through the rider. Match pace
 // inside the capture zone, including when a slow player stops entirely.
 const maxSpeed=paceLimit(run.track,p,opts,risk)
 const cap=min(maxSpeed,max(0,target.v+(gap-1.5)*1.5))
 const boost=gap>24&&abs(turn)<.22&&p.v>13&&cap-p.v>2
 return {turn,gas:clamp(cap-p.v,0,1),brake:clamp((p.v-cap)*.4,0,1),boost}
}
function pursuit(run,dt){
 const p=run.player
 const gap=min(...run.racers.slice(1).map(r=>Math.hypot(r.s-p.s,r.offset-p.offset)))
 run.nearest=gap
 run.proximity=clamp(1-gap/42,0,1)
 p.siren=run.proximity
 const close=gap<7&&run.time>1.8
 run.pressure=clamp(run.pressure+dt*(close?1/[4,3,2.3][run.config.difficulty]:-.19),0,1)
 if(run.pressure>=1&&p.finish==null){
   run.caught=run.done=true
   run.events.push('finish')
 }
}
function onCourse(run,p,dt,input,simulation){
 const {track}=run
 const base=track.at(p.s,p.offset),ahead=track.at(p.s+1,p.offset)
 // Ramps are defined in distance along the course, unlike the underlying
 // landscape. Only courses with jumps need a projection for the wheel rays.
 const height=track.jumps?.length?(x,z)=>{
   const hit=track.project(x,z,p.s)
   return track.at(hit.s,hit.offset).y
 }:track.terrain||(()=>base.y)
 const opts={height,surface:run.surface,grade:ahead.y-base.y,airborne:p.airborne,simulation,allowReverse:false,rain:run.config.weather==='rain'}
 const friends=run.config.mode==='friends'
 if(p.grid&&!friends)input=run.config.mode==='chase'?patrol(run,p,opts):computer(run,p,profiles[p.grid-1],opts)
 else if(run.config.assist&&p.v>=0){
   // Corner assistance brakes for bends only. The engine and nitrous decide
   // straight-line speed, including the coast-down after releasing boost.
   const limit=paceLimit(track,p,opts,simulation&&contactGrip(p.spec,opts)<.76?1:1.09,Infinity)
   const steering=driveLine(track,p,opts,friends?(p.grid%2?-.95:.95):0)
   const manual=abs(input.turn)
   input={...input,turn:clamp(steering*(1-manual*.72)+input.turn*.94,-1,1)}
   if(p.v>limit+1){
     input.gas=0;input.boost=false
     input.brake=max(input.brake,min(1,(p.v-limit)*.21))
   }
 }
 const oldV=p.v,oldS=p.s
 p.cooldown=max(0,p.cooldown-dt)
 if(p.recover>0){p.recover-=dt;return}
 stepRide(p,input,p.spec,dt,opts)
 const point=track.project(p.x,p.z,p.s),len=track.length
 const ds=point.s-oldS-Math.round((point.s-oldS)/len)*len
 // Reject impossible projection jumps before any gate can be awarded.
 if(abs(ds)>max(1.8,p.v*dt*1.7)){
   p.x=p.previous.x;p.z=p.previous.z;p.v*=.65;hit(run,p);return
 }
 p.s+=ds
 const bound=track.halfWidth-.88
 p.offset=clamp(point.offset,-bound,bound)
 const ground=track.at(p.s,p.offset)
 if(abs(point.offset)>bound){
   hit(run,p)
   p.v*=.91
   p.a=ground.a+Math.sign(point.offset)*.13;p.slide=0
   p.x=ground.x;p.z=ground.z
 }
 const wb=p.spec.wheelbase
 const grade=(track.at(p.s+wb,p.offset).y-ground.y)/wb
 const flight=followGround(p,base.y,ground.y,grade,dt)
 p.y=ground.y+p.airHeight
 if(flight>.16&&p===run.player){
   run.events.push('land');run.air+=flight
   if(p.cooldown<=0&&abs(p.lean)<.52&&abs(p.landingPitch+p.tilt)<.42&&p.landingSpeed<10){
     markMoment(run,'jump',6+flight)
     run.combo=min(5,run.combo+1)
     run.score+=Math.round(flight*120*run.combo)
   }else{
     run.combo=0
   }
 }
 if(!p.grid&&input.trick&&oldV>7&&p.tilt>.16){
   run.score+=dt*20*(1+run.combo*.25)
   if(p.stuntTime>=1&&p.stuntTime<1+dt)markMoment(run,'trick',5)
 }
 p.blocked=ds<.001&&input.gas>.45&&p.v<3?p.blocked+dt:0
 if(p.blocked>2){
   if(!p.grid||friends)resetRider(run,p)
   else{p.a=ground.a;p.slide=0;p.blocked=0}
 }
}
function contact(run){
 const riders=run.racers
 for(let i=0;i<riders.length;i++)for(let j=i+1;j<riders.length;j++){
   const a=riders[i],b=riders[j]
   if(a.finish!=null||b.finish!=null||abs(a.y-b.y)>.8||abs(a.s-b.s)>2.15)continue
   const gap=a.offset-b.offset
   if(abs(gap)>1.05)continue
   const rear=a.s<b.s?a:b,front=rear===a?b:a
   rear.v=min(rear.v,front.v*.89)
   const direction=gap>0?1:-1
   for(const rider of [a,b]){
     hit(run,rider)
     const push=(rider===a?direction:-direction)*(.55-abs(gap)*.5)
     const bound=run.track.halfWidth-.89
     rider.offset=clamp(rider.offset+push,-bound,bound)
     const {x,z}=run.track.at(rider.s,rider.offset)
     rider.x=x;rider.z=z
   }
 }
}
function checkGate(run,p,dt){
 const {track,config}=run,gate=(p.gates+1)*track.length/GATES
 if(p.previous.s>=gate||p.s<gate||p.s<=p.previous.s)return
 const stamp=run.time-dt*(p.s-gate)/(p.s-p.previous.s)
 const lane=bonusLane(run)
 p.gates++
 if(p===run.player){
   run.events.push('gate')
   if(lane!==null){
     const bonus=abs(lane-p.offset)<3
     run.deadline+=max(1.3,3.25-.07*p.gates)+(bonus?1.5:0)
     if(bonus){run.bonus++;run.score+=50;run.events.push('bonus')}
   }
   if(p.gates%4===0){run.sectors.push(stamp-run.sectorStart);run.sectorStart=stamp}
   if(p.gates%GATES===0){
     const time=stamp-run.lapStart
     run.laps.push(time);run.lapStart=stamp
     run.bestLap=min(run.bestLap,time)
   }
 }
 if(p.gates>=config.laps*GATES&&(['quick','career','time','friends'].includes(config.mode)||config.mode==='chase'&&!p.grid))p.finish=stamp
}
const Q=100
function capture(p){
 return [p.s,p.offset,p.a,p.lean,p.tilt,p.airHeight,p.v].map(n=>Math.round(n*Q))
}
// Keep the original compact ghost format. Slow motion needs the higher
// frequency fork and wheel channels, held only in a local rolling buffer.
const replayHz=50,clipSize=replayHz*9
const motionFields=[...renderFields,'steer','offset','acceleration','slip','shift','brake','boost']
function recordMovement(run){
 if(run.config.mode==='friends')return
 if(run.time+1e-6<run.clipCount/replayHz)return
 const slot=run.clipCount++%clipSize
 // Each sample packs all bikes together so an overtake, pursuit or close
 // finish stays in sync when the rolling clip is copied into a highlight.
 const sample=run.clip[slot]??=new Float32Array(motionFields.length*run.racers.length)
 let index=0
 for(const rider of run.racers){
   for(const field of motionFields)sample[index++]=+rider[field]||0
 }
 const m=run.moment
 if(m&&run.time<=m.center+2){
   m.frames.push(sample.slice())
   m.end=(run.clipCount-1)/replayHz
 }
}
// Retain a single highlight outside the rolling buffer. No camera frames or
// replay data are written to the user's save.
function markMoment(run,kind,weight){
 if(run.config.mode==='friends'||(run.moment?.weight??0)>=weight||run.clipCount<2)return
 const first=max(0,run.clipCount-3*replayHz)
 const frames=[]
 for(let j=first;j<run.clipCount;j++)frames.push(run.clip[j%clipSize].slice())
 run.moment={kind,weight,center:run.time,start:first/replayHz,end:(run.clipCount-1)/replayHz,frames}
}
export function replayAt(run,time,grid=0){
 const rider=run.racers[grid]
 if(!rider||grid&&rider.finish!=null&&time>=rider.finish)return null
 const m=run.watchMoment?run.moment:null
 const clip=m?m.frames:run.clip,count=m?clip.length:run.clipCount
 const t=clamp((time-(m?.start??0))*replayHz,0,count-1),j=Math.floor(t)
 if(!count||j<count-clipSize)return null
 const a=clip[j%clipSize],b=clip[min(j+1,count-1)%clipSize]
 const out={electric:rider.electric,dirt:rider.dirt,airborne:false}
 for(let i=0;i<motionFields.length;i++){
   const k=motionFields[i],n=grid*motionFields.length+i,d=b[n]-a[n]
   out[k]=k==='brake'||k==='boost'?a[n]:a[n]+(t-j)*(k==='a'?angle(d):d)
 }
 out.airborne=out.airHeight>.01
 return out
}
export function frameAt(tape,time,track){
 if(!tape?.length||time<0||time>tape.length*.1)return null
 const u=min(tape.length-1,time*10),i=Math.floor(u),a=tape[i],b=tape[min(i+1,tape.length-1)]
 const [s,offset,yaw,lean,tilt,airHeight,v]=a.map((n,k)=>n/Q+(u-i)*(k===2?angle((b[k]-n)/Q):(b[k]-n)/Q))
 const xyz=track.at(s,offset)
 return {...xyz,s,offset,lean,tilt,airHeight,v,a:yaw,y:xyz.y+airHeight,distance:s,
   pitch:Math.atan(track.at(s+1,offset).y-xyz.y),steer:lean,brake:false}
}
export function stepRun(run,input,dt=STEP){
 if(run.done)return
 if(run.wait>0){
   const prev=Math.ceil(run.wait)
   run.wait=max(0,run.wait-dt)
   if(Math.ceil(run.wait)!==prev)run.events.push(run.wait?'tick':'go')
   return
 }
 run.time+=dt
 const {player,config,racers}=run
 player.weather=config.weather
 recordMovement(run)
 if(run.history.length<2000&&run.time+1e-6>=run.history.length*.1)run.history.push(capture(player))
 for(const p of racers){
   remember(p)
   if(p.finish!=null)continue
   onCourse(run,p,dt,input,config.simulation)
 }
 contact(run)
 for(const p of racers)if(p.finish==null)checkGate(run,p,dt)
 if(config.mode==='chase')pursuit(run,dt)
 const previous=run.position
 run.position=1+racers.slice(1).filter(p=>p.finish!=null?(player.finish==null||p.finish<player.finish):player.finish==null&&p.s>player.s).length
 if(run.time>3&&run.position<previous&&config.mode!=='chase')markMoment(run,'pass',6-run.position*.4)
 if(abs(player.lean)>.53&&player.v>14&&!player.cooldown)markMoment(run,'bend',2)
 if(config.mode==='chase'&&run.pressure>.45)markMoment(run,'close',5.5)
 if(player.finish!=null||run.time>=run.deadline){
   run.done=true;run.events.push('finish')
 }
}

// Same rules for every slot. Only the room server advances this simulation.
export function startFriends(track,ids){
 if(ids.length<2||ids.length>8||!ids.every(id=>Number.isInteger(id)&&bikes[id]))throw Error('Invalid roster')
 const run=startRun(track,{players:ids,id:ids[0],mode:'friends',weather:'clear',simulation:false,
   assist:true,laps:1,difficulty:0},{})
 run.deadline=180
 return run
}
export function stepFriends(run,inputs){
 if(run.done)return
 run.events.length=0
 if(run.wait>0){
   run.wait=max(0,run.wait-STEP)
   return
 }
 run.time+=STEP
 for(const p of run.racers){
   remember(p)
   if(p.finish!=null)continue
   const input=inputs[p.grid]||{}
   if(input.reset)resetRider(run,p)
   onCourse(run,p,STEP,{...input,turn:input.turn||0,brake:input.brake||0},false)
 }
 contact(run)
 for(const p of run.racers){
   if(p.finish==null)checkGate(run,p,STEP)
   if(p.finish!=null)run.deadline=min(run.deadline,p.finish+30)
 }
 run.done=run.time>=run.deadline||run.racers.every(p=>p.finish!=null)
}
