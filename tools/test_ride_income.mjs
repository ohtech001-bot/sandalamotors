import assert from 'node:assert/strict'
import test from 'node:test'
import {createRideIncome,rideRates,courierTip} from '../rideIncome.js'
const earn=(p,seconds,riding,dt=.01)=>{
 const save={cash:0},income=createRideIncome(save)
 for(let i=0;i<Math.round(seconds/dt);i++)income.update(p,dt,riding)
 assert.ok(Number.isSafeInteger(save.cash))
 return save.cash
}
test('Riding earns 2 a second, one wheel earns 4 and a delivery tip is 20',()=>{
 assert.deepEqual(rideRates,{cruise:2,wheelie:4});assert.equal(courierTip,20)
 for(const dt of [.01,1/60,1/30]){
   assert.ok(Math.abs(earn({v:9},30,true,dt)-60)<=2)
   assert.ok(Math.abs(earn({v:14,stuntTime:2,tilt:.6},30,true,dt)-120)<=4)
 }
})
test('Standing, walking, falling and a touch of the wheelie control earn no bonus',()=>{
 assert.equal(earn({v:0},20,true),0)
 assert.equal(earn({v:.8},20,true),0)
 assert.equal(earn({v:20},20,false),0)
 assert.equal(earn({v:20,fall:1},20,true),0)
 assert.ok(earn({v:14,stuntTime:.05,tilt:.02},30,true)<=60)
})
test('Mixing both styles pays each for its own share of the second',()=>{
 const save={cash:0},income=createRideIncome(save)
 for(let i=0;i<1000;i++)income.update({v:12,...(i%100<50?{stuntTime:1,tilt:.5}:{})},.01,true)
 assert.ok(Math.abs(save.cash-30)<=3,String(save.cash))
})
