// Small human gestures on top of the authored skeleton in armIK.js: a boot on
// the road at a standstill, a wave to the villagers and a raised hand at the
// end of a mission. The values are zero while riding, so the race pose of the
// base game is untouched.
const {abs,exp,max,min}=Math
const ramp=(x,a,b)=>{const u=max(0,min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
export function createStance(){
 let foot=0,wave=0,cheer=0,time=0
 return {
   wave(){wave=1.9},cheer(){cheer=1.7},get resting(){return foot},
   update(p,dt,still=false){
     dt=min(dt,.05);time+=dt
     const stopped=abs(p.v||0)<.9&&!p.fall&&!p.airborne&&!((p.airHeight||0)>.05)
     foot+=((stopped?1:0)-foot)*(still?1:1-exp(-dt*(stopped?4.2:6.5)))
     if(foot<.003&&!stopped)foot=0
     wave=max(0,wave-dt);cheer=max(0,cheer-dt)
     p.footDown=foot;p.greetingTime=still?0:time
     p.greeting=max(ramp(wave,0,.3)*(1-ramp(wave,1.55,1.9)),ramp(cheer,0,.3)*(1-ramp(cheer,1.4,1.7)))
   },
   // The machine leans on that leg by a few degrees.
   lean(group){group.rotation.z+=.045*foot}
 }
}
