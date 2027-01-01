// A rider has weight. This layer turns the forces of the simulation into body
// movement: hips hang off in a bend, the chest folds under throttle and sits
// up on the brakes, knees soak up a landing, lungs keep breathing at a stop.
// Each channel is a damped spring, so the body follows the bike slightly late.
// The result in p.body only adds to the pose solved by armIK.js, whose reach
// limits still keep both hands on the bars and both boots on the pegs.
const {abs,sin,min,max,exp,sign}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const channels={
 // name: [stiffness, damping ratio]
 x:[62,.82],y:[150,.55],z:[90,.72],pitch:[70,.62],roll:[58,.78],twist:[48,.85],
 yaw:[95,.95],nod:[80,.8],tilt:[70,.9],knee:[60,.9]
}
export function createRiderMotion(){
 const body=Object.fromEntries(Object.keys(channels).map(k=>[k,0]))
 const speed={...body},goal={...body}
 let time=0,effort=0,still=0,glance=0,side=1,wait=3,air=false
 function rest(){
   for(const k in body)body[k]=speed[k]=goal[k]=0
   effort=still=glance=0;air=false
 }
 function update(p,dt,{reduced=false,chased=false}={}){
   p.body=body
   if(reduced||p.fall){rest();return body}
   dt=min(dt,.05);time+=dt
   const v=abs(p.v||0),lean=clamp(p.lean||0,-.9,.9),fast=clamp((v-4)/15,0,1)
   const accel=clamp((p.acceleration||0)/11,-1,1),wheelie=clamp((p.tilt||0)/.62,0,1),nose=clamp(-(p.tilt||0)/.38,0,1)
   const bend=abs(lean)<.05?0:sign(lean)*((abs(lean)-.05)/.85)
   still=v<.9&&!p.airborne?still+dt:0
   effort+=(clamp(abs(accel)*.55+abs(lean)*.7+(p.boost?.5:0)+wheelie*.6,0,1)-effort)*(1-exp(-dt*(abs(accel)+abs(lean)>.5?.55:.16)))
   // Glance back at the patrol, and look around while waiting.
   wait-=dt
   if(wait<0&&abs(lean)<.2){glance=still>1.6?1.5:chased&&fast>.1?.72:0;wait=still>1.6?3.4:2.7;side=-side}
   glance=max(0,glance-dt)
   const look=glance>0?side:0

   goal.x=-bend*fast*.115
   goal.y=p.airborne?.085:fast*.012-abs(bend)*.016
   goal.z=wheelie*.07+nose*.075-max(0,accel)*.02+max(0,-accel)*.045
   goal.pitch=wheelie*.1-max(0,accel)*.095-fast*.03*(p.boost?3.2:1)+max(0,-accel)*.085-(p.airborne?.05:0)
   // At walking pace the chest stays upright while the bike tips beneath it.
   goal.roll=bend*fast*.2-lean*(1-fast)*.3+(still?.02*sin(time*.6):0)
   goal.twist=bend*fast*.13+look*.14
   goal.yaw=bend*fast*.24+look*(still?.62:.92)
   goal.nod=max(0,accel)*.06-(p.airborne?.09:0)
   goal.tilt=-bend*fast*.16
   goal.knee=bend*fast
   // Landing speed and road bumps arrive as impulses, not as poses.
   if(air&&!p.airborne)speed.y-=min(2.1,(p.landingSpeed||2)*.34),speed.pitch-=min(1.9,(p.landingSpeed||2)*.27)
   air=!!p.airborne
   if(!air)speed.y-=clamp((p.rearRate||0)*.52+(p.frontRate||0)*.2,-1.6,1.6)*dt*9
   for(let left=dt;left>0;left-=.0084){
     const h=min(left,.0084)
     for(const k in channels){
       const [w2,z]=channels[k],w=Math.sqrt(w2)
       speed[k]+=(w2*(goal[k]-body[k])-2*z*w*speed[k])*h
       body[k]+=speed[k]*h
     }
   }
   body.y=clamp(body.y,-.075,.13)
   // Breath deepens after hard riding and settles again at a stop. Wind
   // tugs at the shoulders above 80 km/h.
   const wind=clamp((v-22)/26,0,1)
   body.breath=(.0045+.0085*effort)*sin(time*(1.55+2*effort))
   body.shiver=wind*(.006*sin(time*31)+.004*sin(time*47.3))
   return body
 }
 return {update,rest,body}
}
