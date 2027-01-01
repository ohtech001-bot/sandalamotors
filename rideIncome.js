import {transfer} from './phoneData.js'

// Riding pays by the second of simulation: an ordinary ride 2, one wheel 4.
// Whole shekels only, so the balance stays an integer.
export const rideRates={cruise:2,wheelie:4}
export const courierTip=20
export function createRideIncome(save){
 let time=0,pot=0,rate=0,idle=0
 function update(p,dt,riding=true){
   const moving=riding&&!p.fall&&Math.abs(p.v)>1.4
   const wheelie=moving&&p.stuntTime>.12&&p.tilt>.16
   idle=moving?0:idle+dt
   rate=moving?wheelie?rideRates.wheelie:rideRates.cruise:0
   if(!moving){if(idle>1.5)time=pot=0;return 0}
   time+=dt;pot+=dt*rate
   if(time<1)return 0
   time%=1
   const paid=Math.round(pot)
   pot-=paid
   transfer(save,paid,'ride')
   return paid
 }
 return {update,get rate(){return rate}}
}
