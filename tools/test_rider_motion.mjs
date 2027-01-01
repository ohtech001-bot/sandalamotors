import test from 'node:test'
import assert from 'node:assert/strict'
import {createRiderMotion} from '../riderMotion.js'

const ride=(p,seconds,options)=>{
 const motion=createRiderMotion(),peak={}
 for(let i=0;i<seconds*60;i++){
   const body=motion.update(p,1/60,options)
   for(const k in body){assert.ok(Number.isFinite(body[k]),k);peak[k]=Math.max(peak[k]||0,Math.abs(body[k]))}
 }
 return {body:motion.body,peak,motion}
}
test('The rider hangs off on the inside of a bend, mirrored on each side',()=>{
 const left=ride({v:16,lean:.6},2).body,right=ride({v:16,lean:-.6},2).body
 assert.ok(Math.abs(left.x)>.04&&Math.sign(left.x)===-Math.sign(right.x))
 assert.ok(Math.abs(left.x+right.x)<.004&&Math.abs(left.yaw)>.05)
})
test('Throttle folds the chest down and braking sits it up',()=>{
 const gas=ride({v:12,acceleration:9},1).body.pitch,brake=ride({v:12,acceleration:-9},1).body.pitch
 assert.ok(gas<-.05&&brake>.03)
})
test('A landing compresses the body and settles again',()=>{
 const motion=createRiderMotion(),p={v:12,airborne:true}
 for(let i=0;i<30;i++)motion.update(p,1/60)
 p.airborne=false;p.landingSpeed=5
 let low=1
 for(let i=0;i<20;i++)low=Math.min(low,motion.update(p,1/60).y)
 assert.ok(low<-.02)
 for(let i=0;i<180;i++)motion.update(p,1/60)
 assert.ok(Math.abs(motion.body.y)<.04)
})
test('Offsets stay within reach on a slow device, and reduced motion stays still',()=>{
 const motion=createRiderMotion()
 for(let i=0;i<400;i++){
   const body=motion.update({v:40*Math.abs(Math.sin(i)),lean:Math.sin(i*3),acceleration:30*Math.cos(i*2),airborne:i%7===0,rearRate:5*Math.sin(i),landingSpeed:9},.2,{chased:true})
   assert.ok(Math.abs(body.x)<.25&&Math.abs(body.y)<=.13&&Math.abs(body.pitch)<.5,JSON.stringify(body))
 }
 const calm=motion.update({v:20,lean:.8},1/60,{reduced:true})
 for(const k of ['x','y','z','pitch','roll','twist','yaw'])assert.equal(calm[k],0)
})
