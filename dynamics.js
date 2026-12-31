// Vehicle units are metres, seconds and radians. Positive yaw turns left.
// stepRide is deliberately independent of renderer, clocks and input devices.
const {min,max,abs,sign,sin,cos,sqrt,exp,atan}=Math
const G=9.81
const clamp=(n,lo,hi)=>max(lo,min(hi,n))
const smooth=(from,to,rate,dt)=>from+(to-from)*(1-exp(-rate*dt))
const tires={
  asphalt:{grip:1,      pace:1,   roll:1,   bumps:.001},
  wet:    {grip:.80,    pace:.95, roll:1.1, bumps:.0016},
  gravel: {grip:.67,    pace:.8,  roll:1.6, bumps:.009},
  dirt:   {grip:.73,    pace:.82, roll:1.8, bumps:.013},
  sand:   {grip:.62,    pace:.78, roll:2.35,bumps:.017},
  ice:    {grip:.54,    pace:.86, roll:.7,  bumps:.003}
}
// Speeds, proportional to top speed, where each gear reaches the shift light.
const ratios=[0,.30,.46,.615,.765,.9,1.04]

export function contactGrip(spec,opts) {
  const road=tires[opts.surface]||tires.asphalt
  // Arcade assistance smooths the worst losses of grip. The benefit of better
  // tyres is retained on every surface, including braking in a straight line.
  const loose=['dirt','sand','gravel'].includes(opts.surface)
  const damp=opts.rain&&loose?.91:1
  const adhesion=(opts.simulation?road.grip:.25+.75*road.grip)*damp
  const tread=loose?spec.looseGrip??1:1
  return clamp((spec.grip??1)*adhesion*tread,.33,1.45)
}

/** Full-lock yaw rate (rad/s) including the lateral acceleration limit. */
export function maxYaw(speed,spec,opts={}) {
  const v=abs(speed), turn=spec.handling??1
  // Bicycle steering geometry caps rotation near standstill. The contact
  // patch, rather than a fixed steering angle, caps yaw at high speed.
  const lateral=(opts.simulation?16.4:22.5)*contactGrip(spec,opts)*sqrt(turn)
  const geometry=opts.simulation?1.42/(spec.wheelbase||1.42):1
  return min(v*.385*turn*geometry,2.12*turn/(1+.019*v),lateral/max(v,1))
}

function gearbox(p,v,top,electric,throttle,dt) {
  const speed=abs(v),load=speed/top
  let gear=clamp(p.gear||1,1,6)
  if(v<-.08)gear=-1
  else if(speed<.08)gear=0
  else if(electric)gear=1
  else {
    if(load>ratios[gear]&&gear<6)gear++
    while(gear>1&&load<ratios[gear-1]*.84)gear--
  }
  if(!electric&&p.gear>0&&gear>0&&gear!==p.gear)p.shift=.093
  const cut=min(1,(p.shift||0)/dt)
  p.shift=max(0,(p.shift||0)-dt)
  p.gear=gear
  const band=gear<0?speed/11:electric?load:load/ratios[gear||1]
  const target=electric?11800*band:max(1240+2350*throttle,11300*band)
  p.rpm=smooth(p.rpm??1250,min(12200,target),19,dt)
  const rev=p.rpm/11300
  // Flat electric torque through launch. Combustion torque peaks mid-band,
  // drops above the power peak and briefly unloads during gear changes.
  return electric?1.08-.15*rev:(1-.55*(rev-.69)**2)*(1-.72*cut)
}

// A vertical ray has an exact intersection with a single-valued height field.
// Work in metres, from the suspension hardpoint to the tyre contact. The
// two sprung ends have independent vertical velocities. A constant slope
// should stop loading the springs once the chassis follows the gradient.
const rest=.48,droop=.052,bumpStop=.082
function probe(ray,height,x,z,dt,spring,damping,lifted){
  const ground=height(x,z)
  if(!ray)ray={y:ground+rest,ground,v:0,stroke:0}
  ray.x=x;ray.z=z
  const rise=ground-ray.ground
  ray.ground=ground
  if(lifted){
    ray.y=ground+rest;ray.v=0;ray.contact=false
    ray.stroke=0
    return ray
  }
  const top=ray.y+ray.v*dt
  const distance=top-ground
  ray.contact=distance<=rest+droop
  ray.stroke=clamp(rest-distance,-droop,bumpStop)
  // On full extension there is no tensile force pulling the bike down.
  // Long flights are integrated by followGround. The stops here only bound
  // local axle deflections around the moving reference ground plane.
  ray.y=ground+rest-ray.stroke
  ray.v=ray.contact
    ?clamp((ray.v+damping*rise+dt*spring*ray.stroke)/(1+damping*dt),-8,8)
    :min(ray.v,0)-G*dt
  return ray
}
function suspension(p,spec,dt,road,airborne,sim,hill,height) {
  const tune=spec.suspension??1
  const landing=p.wasAirborne&&!airborne
  p.wasAirborne=airborne
  // Longitudinal weight transfer around the centre of mass. Positive travel
  // denotes compression. The rear wheel meets bumps a wheelbase later.
  const wheelbase=spec.wheelbase||1.42
  // Normal load split for a nominal 0.55 m centre of mass. Remove the
  // gravity component when estimating the contact force on a gradient.
  const transfer=(p.acceleration+hill)*.55/(G*wheelbase)
  const share=clamp(.5-transfer,.035,.965)
  // The suspension and rider take a moment to settle after a load reversal.
  p.frontLoad=airborne||p.tilt>.15?0:p.tilt<-.12?1:
    smooth(landing?.5:p.frontLoad??.5,share,17*tune,dt)
  const load=sim?(.5-share)*.075/tune:
    clamp(p.acceleration/G,-1.7,1.7)*.029*(1.42/wheelbase)/tune
  // The resultant support force also rises while holding a banked turn.
  const lateral=sim?p.yawRate*p.v/G:0
  const squat=sim?min(1,sqrt(1+lateral*lateral)-1)*.023/tune:0
  const rough=road.bumps*min(1,abs(p.v)/7)/tune
  const rearPos=p.roadDistance??p.distance??0
  const front=airborne||p.tilt>.15?-.039:rough*bumps(rearPos+wheelbase)-load+squat*share
  const rear=airborne||p.tilt<-.12?-.039:rough*bumps(rearPos)+load*.78+squat*(1-share)
  const impulse=landing?clamp(abs(p.landingSpeed??3)*.47,0,3.6):0
  const spring=560*tune, damping=32*sqrt(tune)
  const f=(p.frontTravel||0)-(p.frontRay?.stroke||0)
  const r=(p.rearTravel||0)-(p.rearRay?.stroke||0)
  if(height){
    const x=p.x-sin(p.a)*wheelbase,z=p.z-cos(p.a)*wheelbase
    p.frontRay=probe(p.frontRay,height,x,z,dt,spring,damping,airborne||p.tilt>.15)
    p.rearRay=probe(p.rearRay,height,p.x,p.z,dt,spring,damping,airborne||p.tilt<-.12)
    if(!p.frontRay.contact)p.frontLoad=0
    else if(!p.rearRay.contact)p.frontLoad=1
  }else p.frontRay=p.rearRay=null
  const bias=clamp(-(p.landingPitch||0)*1.4,-.32,.32)
  p.frontRate=((p.frontRate||0)+impulse*(1+bias)+dt*spring*(front-f))/(1+dt*damping)
  p.rearRate=((p.rearRate||0)+impulse*(1-bias)+dt*spring*(rear-r))/(1+dt*damping)
  p.frontTravel=clamp(f+p.frontRate*dt+(p.frontRay?.stroke||0),-droop,bumpStop)
  p.rearTravel=clamp(r+p.rearRate*dt+(p.rearRay?.stroke||0),-droop,bumpStop)
}

// The steering command requests a curvature. A brief opposite steering
// impulse tips the chassis into a fast turn, while at parking speeds the
// front wheel follows the bars directly. Angular and tyre response times
// depend on wheelbase, mass, damping and the contact patch.
function bankTurn(p,spec,v,demand,steerRate,grip,mass,air,dt){
  const speed=abs(v),fast=clamp((speed-4)/14,0,1)
  const base=spec.wheelbase||1.42
  const loose=clamp((1-grip)*1.65,0,1)
  const steer=speed>.08?atan(base*demand/v):p.steer*.5
  const lean=p.lean||0,rate=p.rollRate||0
  if(air){
    // No surface torque or drag in the horizontal plane while in flight.
    p.yawRate=0
    p.slide??=0
    p.rollRate=rate*exp(-dt*9)
    p.lean=clamp(lean+(rate-p.rollRate)/9,-.86,.86)
    p.forkYaw=smooth(p.forkYaw||0,0,6,dt)
    return 0
  }
  const response=clamp(mass*1.42/base*sqrt(spec.suspension??1),.67,1.4)
  const counter=fast*clamp(steerRate*.004,-.036,.036)
  const target=clamp(atan(v*demand/G),-.86,.86)
  // Exact critically damped roll response over the current fixed step.
  const omega=20*response/(1+.25*fast)
  const decay=exp(-omega*dt),offset=lean-target
  const change=(rate+omega*offset)*dt
  p.rollRate=(rate-omega*change)*decay
  p.lean=clamp(target+(offset+change)*decay,-.86,.86)
  const agility=(38-16*fast)*response*(1-.29*loose)
  const prior=p.yawRate??demand
  p.yawRate=speed<.08?0:smooth(prior,demand-counter*3,agility,dt)
  p.forkYaw=clamp(steer-counter,-.54,.54)
  // Lateral tyre deflection takes time to build and relax. Saturation
  // grows smoothly under combined cornering and braking on loose ground.
  const drive=p.steer*(.011+.022*loose+p.slip*(.076+.077*loose))
  p.slide=smooth(p.slide||0,drive*fast,(14-7*loose)*response,dt)
  return speed<.08?0:(p.yawRate+prior)*.5
}

function bumps(s){
  return .52*sin(s*1.47)+.33*sin(s*2.84+.63)+.15*sin(s*4.61)
}

// Integrate signed rolling travel. Roll backwards in reverse and let a
// lifted wheel coast under its own inertia until it meets the surface.
function spin(p,v,dt,air,grade){
  const grounded=v*Math.hypot(1,grade)
  const freeFront=air||p.tilt>.15||p.frontRay?.contact===false
  const freeRear=air||p.tilt<-.12||p.rearRay?.contact===false
  const drag=exp(-dt*(.16+p.brakeForce*6))
  const front=freeFront?(p.frontRateMps??v)*drag:grounded
  const rear=freeRear?(p.rearRateMps??v)*drag+p.throttle*dt*5:
    grounded*(1+p.slip*(p.throttle*.28-p.brakeForce*.2))*(1-.72*p.rearLock)
  p.frontSpin=(p.frontSpin??p.distance??0)+front*dt
  p.rearSpin=(p.rearSpin??p.distance??0)+rear*dt
  p.frontRateMps=front;p.rearRateMps=rear
  p.roadDistance=(p.roadDistance??0)+grounded*dt
}

// Follow the ground only while it can support the bike. A convex crest
// cannot pull the tyres down faster than gravity. Resolve touchdown relative
// to the landing slope, even on downramps where both are moving down.
export function followGround(p,oldHeight,newHeight,grade,dt){
  const climbing=(newHeight-oldHeight)/dt
  const flying=!!p.airborne
  const vertical=p.vertical??climbing
  const launchVelocity=vertical-(flying?0:G*dt*.5)
  const gap=(p.airHeight||0)+launchVelocity*dt-G*dt*dt*.5-(newHeight-oldHeight)
  const rampAngle=atan(grade)
  p.impact=(p.impact||0)*exp(-dt*10)
  if(flying?gap>0:abs(p.v)>5&&vertical>.75&&gap>.00013){
    p.airborne=true;p.airTime=(p.airTime||0)+dt
    p.airHeight=gap
    p.vertical=launchVelocity-G*dt
    const target=Math.atan2(p.vertical,max(6,abs(p.v)))*.68+.045*p.throttle-.065*p.brakeForce
    p.pitch=smooth(p.pitch??rampAngle,clamp(target,-.38,.45),5,dt)
    return 0
  }
  const duration=p.airTime||0
  if(flying){
    p.landingPitch=p.pitch-rampAngle
    p.landingSpeed=max(0,climbing-launchVelocity+G*dt)/Math.hypot(1,grade)
    p.impact=min(1,p.landingSpeed/9)
  }
  p.airborne=false;p.airTime=0;p.airHeight=0;p.vertical=climbing
  p.pitch=smooth(p.pitch??rampAngle,rampAngle,flying?44:26,dt)
  return duration
}

// Clear forces when teleporting, dismounting or changing bikes. These
// transients must never turn into a phantom throttle input or landing.
export function resetMotion(p){
  Object.assign(p,{throttle:0,brakeForce:0,brake:false,gas:false,shift:0,boost:false,
    frontRay:null,rearRay:null,
    slide:0,slip:0,rearLock:0,driftAngle:0,steer:0,yawRate:0,rollRate:0,forkYaw:0,frontLoad:.5,
    reverseTime:0,stuntTime:0,acceleration:0,airborne:false,
    airTime:0,airHeight:0,vertical:0,wasAirborne:false,impact:0,landingSpeed:0,
    landingPitch:0,pitch:0,lean:0,riderLean:0,tilt:0,frontTravel:0,rearTravel:0,
    frontRate:0,rearRate:0,frontRateMps:0,rearRateMps:0,frontSpin:0,rearSpin:0,roadDistance:0})
}

/** One positive fixed interval, normally 1/120 or 1/60 second. Course
 * boundaries, altitude, rewards and collision resolution belong to the caller. */
export function stepRide(p,input,spec,dt,opts={}) {
  if(!(dt>0))return p
  const road=tires[opts.surface]||tires.asphalt
  const sim=!!opts.simulation,air=!!opts.airborne
  const grip=contactGrip(spec,opts),mass=sqrt(205/clamp(spec.mass??205,95,415))
  const speed=abs(p.v),before=p.v
  const pressure=clamp(+input.brake||0,0,1)
  const gas=pressure>0?0:clamp(+input.gas||0,0,1)
  // Rate-limit the two controls independently. Brakes take priority over
  // power. Holding down a key follows the same curve as a thumb trigger.
  const prevGas=p.throttle||0,prevBrake=p.brakeForce||0
  p.throttle=smooth(prevGas,gas,gas>prevGas?(sim?7:11):23,dt)
  p.brakeForce=smooth(prevBrake,pressure,pressure>prevBrake?(sim?13:19):32,dt)
  if(!gas&&p.throttle<.005)p.throttle=0
  if(!pressure&&p.brakeForce<.01)p.brakeForce=0
  const throttle=(p.throttle+prevGas)*.5,brake=(p.brakeForce+prevBrake)*.5
  const acceleration=spec.accel*mass
  const top=spec.top
  p.brake=pressure>0||brake>.035&&!gas
  p.gas=throttle>.01&&!p.brake
  p.surface=opts.surface||'asphalt'
  p.dirt=p.surface==='dirt'||p.surface==='sand'||p.surface==='gravel'
  p.fuel??=100
  // Rear brake only. Blend in above 18 km/h, progressively releasing it
  // near walking speed. Never initiate a slide in reverse or in flight.
  const sliding=!!input.drift&&p.v>5&&!air
  const lock=sliding?min(1,(p.v-5)/3):0
  p.rearLock=air?0:smooth(p.rearLock||0,lock,sliding?12:9,dt)
  if(p.rearLock<.001)p.rearLock=0
  p.boost=!!input.boost&&!spec.governed&&!p.brake&&!sliding&&p.v>2&&!air&&p.fuel>(p.boost?0:5)
  // Release to refill. Holding an empty bottle must not create repeated
  // short bursts of power as the charge crosses the activation threshold.
  p.fuel=clamp(p.fuel+dt*(p.boost?-26:input.boost?0:8),0,100)
  const torque=gearbox(p,p.v,top,!!spec.electric,p.gas?throttle:0,dt)
  const turn=clamp(input.turn||0,-1,1)
  const sensitivity=clamp(input.sensitivity||1,.5,1.5)
  const rate=(sim?8:12)*mass*(abs(turn)<abs(p.steer||0)?1.28:sensitivity)
  const oldSteer=p.steer||0
  p.steer=smooth(oldSteer,turn,rate,dt)
  const wheelie=!!input.trick&&!sliding&&p.v>6&&!air
  p.stuntTime=wheelie?(p.stuntTime||0)+dt:0
  const pitch=wheelie?(p.brake?-.38:.62+min(.32,p.stuntTime*.085)):0
  p.tilt=smooth(p.tilt||0,pitch,air?1.1:7,dt)
  const grade=clamp(opts.grade||0,-1,1)
  const hill=G*grade/sqrt(1+grade*grade)
  const cruisingSpeed=top*(road.pace+(p.dirt?((spec.looseGrip??1)-1)*.35:0))
  const throttleSpeed=cruisingSpeed+(p.boost?min(18,.24*cruisingSpeed):0)
  const normalSpeed=speed/throttleSpeed
  const corner=abs(p.steer)*min(1,speed/13)
  const stopping=spec.brake*mass*brake*(1-.095*corner)
  // Shared traction budget. Braking or driving while cornering leaves
  // less force at the contact patch than the same input in a straight.
  const fraction=corner*(sim?.84:.62)
  const reserve=sqrt(1-fraction*fraction)
  // During a quick throttle/brake reversal the previously unloaded axle
  // must regain normal force before it can deliver its full grip.
  const frontShare=sim&&!p.wasAirborne?p.frontLoad??.5:.5
  const rearBite=clamp((1-frontShare)*2,.38,1)
  const frontBite=clamp(frontShare*2,.45,1)
  const tractiveCap=(sim?11.8:17.8)*grip*reserve*rearBite
  const brakingCap=(sim?10.8:17)*grip*reserve*(1+.015*(spec.brake-17))*frontBite
  const injection=p.boost?min(13,acceleration):0
  const drive=p.brake?0:(acceleration*torque*throttle+injection)*max(0,1-normalSpeed**2.18)*(1-.68*p.rearLock)
  const rolling=road.roll*1.85+.00148*speed*speed
  const excess=max(0,stopping/brakingCap-1,drive/tractiveCap-1)
  const overload=max(0,corner*(brake+.35*throttle+.55*(1-grip))-.28)
  const skid=air?0:clamp(max(.94*p.rearLock,(excess*.32/(sim?1+.46*excess:1)+overload*.77)*min(1,speed/8)),0,1)
  p.slip=smooth(p.slip||0,skid,skid>.2?9:5,dt)
  if(!air){
    const reverseAllowed=opts.allowReverse!==false&&input.reverse!==false
    p.reverseTime=pressure>0&&speed<.09?(p.reverseTime||0)+dt:0
    if(p.brake&&reverseAllowed&&(p.v<-.001||p.reverseTime>=.48)){
      p.v=max(-6.5,p.v-dt*brake*5)
    }else if(p.brake){
      // At high brake pressure a skidding tyre can't supply its full
      // rolling resistance in addition to the traction-limited stop.
      const drag=rolling/(1+brake*max(0,road.roll-1))
      const decel=min(stopping,brakingCap)+drag+hill*sign(before)
      p.v=sign(before)*max(0,speed-max(.9,decel)*dt)
    }else if((p.gas||p.boost)&&before<0){
      p.v=min(0,before+dt*min(spec.brake,brakingCap))
    }else{
      const resistance=rolling*(1-(p.boost?1:throttle))
      const cornerDrag=speed*corner*corner*(sim?.062:.038)+p.slip*.81+p.rearLock*min(6,tractiveCap*.58)
      const limiter=min(18,max(0,speed-throttleSpeed)*2)
      const coast=max(0,speed-dt*(resistance+cornerDrag+limiter))*sign(before)
      p.v=max(-6.5,coast+dt*(min(drive,tractiveCap)-(speed>.15||p.gas?hill:0)))
      // Prevent stationary roll-back and zero-crossing jitter on steep banks.
      if(!p.gas&&before*p.v<=0)p.v=0
      if(p.gas)p.v=max(0,p.v)
    }
  }else p.reverseTime=0
  // A speed-governed cycle also needs braking on downhill runs.
  if(spec.governed)p.v=min(p.v,top)
  p.acceleration=clamp((p.v-before)/dt,-35,35)
  const v=(before+p.v)*.5
  const steerGrip=(1-p.slip*(sim?.24:.15))*(1-.33*min(1,abs(p.tilt)*1.65))
  const demand=air?0:p.steer*sign(v)*maxYaw(v,spec,opts)*steerGrip
  // Rear lock swings the chassis out of line with its velocity. Separate
  // that rotation from ordinary tyre deflection so entering the drift
  // cannot instantly reverse the player's lateral motion.
  const priorDrift=p.slide?p.driftAngle||0:0
  const prevSlip=(p.slide||0)-priorDrift
  p.slide=prevSlip
  let yaw=demand
  const lean=clamp(atan(v*demand/G),sim?-.86:-.7,sim?.86:.7)
  if(spec.car){
    // Front-steered two-axle approximation. Limit lateral load by the same
    // tyre patch as the bikes without applying motorcycle counter-steer.
    const lockAngle=.55/(1+.009*speed*speed)
    const radiusYaw=v*Math.tan(p.steer*lockAngle)/spec.wheelbase
    const limit=grip*G/Math.max(.5,speed)
    yaw=air?0:smooth(p.yawRate||0,clamp(radiusYaw,-limit,limit),sim?6:10,dt)
    p.yawRate=yaw
    p.lean=p.riderLean=p.rollRate=0
    p.forkYaw=p.steer*lockAngle
    p.slide=smooth(prevSlip,p.steer*p.slip*.085,air?.6:6,dt)
  }else if(sim){
    yaw=bankTurn(p,spec,v,demand,(p.steer-oldSteer)/dt,grip,mass,air,dt)
  }else{
    p.yawRate=yaw
    p.rollRate=0
    p.forkYaw=p.steer*min(.29,1.5/(5+abs(p.v)))
    p.slide=smooth(prevSlip,p.steer*p.slip*.15,air?.6:6,dt)
    p.lean=smooth(p.lean||0,lean,air?2:8,dt)
  }
  p.riderLean=smooth(p.riderLean||0,lean*(.16+.14*min(speed/28,1)),7.5,dt)
  const heading=p.a-priorDrift+yaw*dt*.5-(sim?(p.slide+prevSlip)*.5:p.slide)
  const breakaway=p.steer*p.rearLock*clamp(.37/grip,.26,.54)
  p.driftAngle=air?priorDrift:smooth(priorDrift,breakaway,sim?6:8,dt)
  if(abs(p.driftAngle)<.0001)p.driftAngle=0
  p.slide+=p.driftAngle
  if(!air)p.forkYaw=clamp(p.forkYaw-.7*p.driftAngle,-.54,.54)
  p.a+=yaw*dt+p.driftAngle-priorDrift
  p.x-=sin(heading)*v*dt
  p.z-=cos(heading)*v*dt
  suspension(p,spec,dt,road,air,sim,hill,opts.height)
  spin(p,v,dt,air,grade)
  p.distance=(p.distance||0)+abs(v)*dt
  return p
}
