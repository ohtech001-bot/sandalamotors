import {stepRide} from './dynamics.js'

// Benchmarks use the gameplay time step, with a freshly settled bike, no
// steering, boost or grade. No player/garage state enters the simulation.
const dt=.01
const vehicle=v=>({x:0,z:0,a:0,v,distance:0,frontTravel:0})
const throttle={gas:1},brake={brake:1}

export function sprintTime(spec,simulation,surface='asphalt'){
  const p=vehicle(0),target=100/3.6
  const options={surface,simulation}
  for(let tick=0;tick<1400;tick++){
    const v=p.v
    stepRide(p,throttle,spec,dt,options)
    // Interpolate the crossing inside the last step. A slower machine on
    // loose ground may never reach the target, so display an unavailable run.
    if(p.v>=target)return (tick+(target-v)/(p.v-v))*dt
  }
  return null
}

export function roadTest(spec,simulation,surface){
  const p=vehicle(90/3.6)
  const options={surface,simulation,allowReverse:false}
  let peak=0
  for(let tick=0;tick<1000&&p.v>0;tick++){
    stepRide(p,brake,spec,dt,options)
    peak=Math.max(peak,p.frontTravel)
  }
  return {sprint:sprintTime(spec,simulation,surface),stop:p.v===0?p.distance:null,dive:peak*1000}
}
