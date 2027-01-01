import {PerspectiveCamera} from 'three'

const {sin,cos,min,max,abs,exp,atan2,hypot}=Math
const clamp=(x,lo,hi)=>max(lo,min(hi,x))
const wrap=r=>atan2(sin(r),cos(r))
// Closed-form critically damped spring. Retaining velocity smooths a change
// of direction without giving a 30 Hz screen different tuning from a 120 Hz one.
function spring(){
  let value=0,rate=0
  return (target,omega,dt,reset=false)=>{
    if(reset){value=target;rate=0;return value}
    const error=value-target
    const velocity=rate+omega*error
    const decay=exp(-omega*dt)
    value=target+(error+velocity*dt)*decay
    rate=(rate-omega*velocity*dt)*decay
    return value
  }
}
// Camera presets measured from the rear tyre contact point.
// Values are boom length, eye height, look-ahead and target height in metres.
const views=[
  [4.05,1.84,5.2,1.03],
  [2.85,1.17,4.8,.96],
  [6.55,3.12,5,1.23],
  [-.94,1.41,14,1.28],
  [5.1,1.43,.7,.82]
]

export function createRaceCamera(){
  const camera=new PerspectiveCamera(63,16/9,.065,1500)
  const arm=spring(),heightRig=spring(),aim=spring(),targetY=spring(),roll=spring()
  const road=spring(),azimuth=spring(),follow=spring(),gaze=spring(),lens=spring()
  const pathY=spring(),release=spring(),compression=spring()
  let lastX,lastZ,mode=-1,orbit=0,restricted=false
  function resize(w,h){
    if(w>0&&h>0&&camera.aspect!==w/h){
      camera.aspect=w/h
      camera.updateProjectionMatrix()
    }
  }
  resize(globalThis.innerWidth,globalThis.innerHeight)
  function reset(){mode=-1}
  function update(p,save,dt,track){
    const {x,z,a}=p,y=p.y??0
    const reduced=save.reduceMotion
    const id=views[save.camera]?Number(save.camera):0
    const helmet=id===3,replay=id===4
    // Smooth in the bike's frame. World-space springs would make a fast bike
    // shrink in frame and cause violent sweeps after a reset or replay seek.
    // A cut into/out of the helmet avoids passing through the rider's head.
    const snap=mode<0||(helmet!==(mode===3))||(replay!==(mode===4))||
      (x-lastX)**2+(z-lastZ)**2>18**2||reduced
    mode=id
    lastX=x
    lastZ=z
    dt=clamp(dt||0,0,.15)
    const velocity=min(1,abs(p.v)/54)
    const travel=p.distance||0
    const lean=p.lean||0
    const portrait=clamp(1.15-camera.aspect,0,.8)
    const [back,height,lead,high]=p.car&&id!==3?[views[id][0]+2,views[id][1]+.85,views[id][2]+1,views[id][3]+.5]:views[id]
    const rush=reduced?0:velocity+(p.boost?.6:0)
    const shake=reduced?0:clamp(save.shake??.5,0,1)
    // Use the shape of the road, not a turn triggered only by steering. A
    // rider can change lanes, face backwards or drag the view away from it:
    // in those cases avoid pulling the entire camera onto the racing line.
    const steer=p.steer||0
    const progress=clamp((p.v-3)/17,0,1)
    const freeLook=1-clamp(abs(p.orbit||0)*2,0,1)
    const preview=reduced||replay?0:progress*freeLook
    let turn=lean*.155+steer*.045
    let grade=clamp(p.pitch||0,-.48,.48)
    if(preview>0){
      const d=clamp(p.v*.82,8,36)
      if(track?.at&&Number.isFinite(p.s)){
        const ahead=track.at(p.s+d,p.offset||0)
        const bend=wrap(atan2(x-ahead.x,z-ahead.z)-a)
        const align=1-clamp((abs(bend)-.45)/.68,0,1)
        turn+=align*(bend*.63-turn*.72)
        const rise=atan2(ahead.y-y,hypot(ahead.x-x,ahead.z-z))
        grade+=(rise-grade)*align*(p.airborne?.72:.44)
      }else if(track?.height){
        const rise=atan2(track.height(x-sin(a)*d,z-cos(a)*d)-y,d)
        grade+=(rise-grade)*(p.airborne?.68:.32)
      }
    }
    // Distance drives the wind and road frequencies, so a paused view
    // stays stationary. Fade in buffeting above 65 km/h. Suppress road
    // chatter while airborne and let the landing impulse decay separately.
    const rushSpeed=clamp((abs(p.v)-18)/25,0,1)
    const buffet=shake*rushSpeed*rushSpeed*(3-2*rushSpeed)*(p.boost?1.3:1)
    const chatter=p.airborne?0:sin(travel*1.22)*velocity*(p.dirt?.033:.006)
    const unload=compression(clamp((p.impact||0)*.1,0,.1),33,dt,snap)
    const bump=shake*(chatter+(p.rearTravel||0)*.44-unload)
      +buffet*(.014*sin(travel*.98)+.008*sin(travel*1.67))
    const buffetX=buffet*(.011*sin(travel*.72)+.007*sin(travel*1.13))
    const load=reduced||replay?0:clamp((p.acceleration||0)/14,-1,1)
    const clear=helmet||replay?0:clamp(p.clearance||0,0,1)
    const boom=arm(back+(helmet?0:.78*portrait+(replay?0:rush*.46)+load*.18+clear*1.42),15,dt,snap)
    const eye=heightRig(height+(replay&&!reduced?.46*sin(travel*.025):0)+(p.lift||0)+load*.062+clear*max(.35,3.22-height),clear>.4?24:16,dt,snap)
    const ahead=aim((lead+(helmet?1.8:1.22)*preview)*(1-.53*clear),16,dt,snap)
    const look=targetY(high+load*.06,14,dt,snap)
    const horizon=pathY(y,19,dt,snap)
    // Follow long grades, but soften a hard landing instead of following the
    // chassis exactly through each bounce. Keep the horizon close on steep hills.
    const vertical=helmet||replay?0:clamp((horizon-y)*.56,-.33,.39)
    // Replay sweeps are tied to distance so pausing holds the shot.
    const arc=replay?(reduced?.94:1.84*sin(travel*.012+.62)):0
    const orbitTarget=arc+(helmet?0:p.orbit||0)
    orbit=azimuth(snap?orbitTarget:orbit+wrap(orbitTarget-orbit),17,dt,snap)
    const lag=follow(reduced||replay||helmet?0:steer*min(.07,velocity*.14),13,dt,snap)
    const leadYaw=gaze(preview*clamp(turn,-.22,.22)*(1-portrait*.53),16,dt,snap)
    const slope=road(grade,19,dt,snap)
    const bank=roll(reduced?0:-lean*(helmet?.27:replay?.04:.10),16,dt,snap)
    const yaw=a+orbit-lag
    const armX=sin(yaw),armZ=cos(yaw)
    let length=boom
    if(track?.occupied&&!helmet){
      // Probe both sides of the near plane at a wall. Retract immediately,
      // then ease back out to avoid a visible pop when clearing the corner.
      const w=clamp(camera.aspect*.068,.08,.21)
      for(let d=.32;d<boom+.32;d+=.32){
        const u=x+armX*d,v=z+armZ*d
        if(track.occupied(u,v)||track.occupied(u+armZ*w,v-armX*w)||
           track.occupied(u-armZ*w,v+armX*w)){
          length=max(.12,d-.41)
          break
        }
      }
      const free=release(boom,11,dt,snap||!restricted)
      if(length<free)release(length,11,dt,true)
      else length=free
      restricted=boom-length>.007
    }else{
      restricted=false
    }
    const pos=camera.position
    pos.set(x+armX*length,y+vertical+eye-slope*length*cos(yaw-a)+bump,z+armZ*length)
    if(helmet&&p.eye){pos.copy(p.eye);pos.y+=bump}
    pos.x+=armZ*buffetX;pos.z-=armX*buffetX
    if(track?.project){
      // Keep the near plane on the rider's side of circuit walls.
      const q=track.project(pos.x,pos.z,p.s)
      const edge=track.halfWidth-.48
      const lane=track.at(q.s,clamp(q.offset,-edge,edge))
      if(abs(q.offset)>edge){pos.x=lane.x;pos.z=lane.z}
      pos.y=max(pos.y,lane.y+.58)
    }else if(track?.height)pos.y=max(pos.y,track.height(pos.x,pos.z)+.58)
    // A close obstruction raises the eye and shortens the aim to retain the bike.
    const close=helmet?0:clamp((2.5-hypot(pos.x-x,pos.z-z))/2,0,1)
    pos.y+=close*1.4
    const target=.7+(ahead-.7)*(1-close)*max(0,1-abs(wrap(orbit))*1.3)
    const heading=a+leadYaw*(1-close)
    const pitch=helmet&&p.eye?-.13+clamp(p.tilt||0,-.2,.85)*(reduced?.4:.76):0
    camera.lookAt(x-sin(heading)*target,y+vertical*.6+look+(slope+pitch)*target,z-cos(heading)*target)
    camera.rotateZ(bank+buffet*.0026*sin(travel*.78))
    const fov=clamp((save.fov??63)+portrait*15+(replay?-12:helmet?5:0)
      +(reduced?0:rush*12+rushSpeed*2.5-4),42,99)
    const next=lens(fov,12,dt,snap)
    if(snap||abs(camera.fov-next)>.005){
      camera.fov=next
      camera.updateProjectionMatrix()
    }
    return camera
  }
  return {camera,update,resize,reset}
}
