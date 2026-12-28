import assert from 'node:assert/strict'
import test from 'node:test'
import {lightningPath,weatherVolume} from '../stormSky.js'

test('the three recursive strikes are deterministic and all forks grow from a parent',()=>{
 const a=lightningPath(78239)
 assert.deepEqual(a,lightningPath(78239))
 assert.notDeepEqual(a,lightningPath(78239+1901))
 assert.ok(a.length>10&&a[0].path.length>=65)
 for(const [i,{path,power}] of a.entries()){
   assert.ok(path.every(([x,y])=>Number.isFinite(x+y)))
   if(i)assert.ok(a.slice(0,i).some(p=>p.power>power&&
     p.path.some(([x,y])=>x===path[0][0]&&y===path[0][1])))
 }
})

test('density fills all three axes and strike data stays unallocated until rain',()=>{
 const sky=weatherVolume(1),u=sky.uniforms
 assert.equal(u.vapour.value.image.data,null)
 sky.update(11,0,false)
 const {width,height,depth,data}=u.vapour.value.image
 assert.equal(data.length,width*height*depth)
 assert.ok(data.length<=256*1024)
 for(const step of [1,width,width*height]){
   let sum=0
   for(let i=step;i<data.length;i++)sum+=Math.abs(data[i]-data[i-step])
   assert.ok(sum>data.length)
 }
 assert.equal(u.forks.value,null)
 sky.update(12,1,false)
 const pixels=u.forks.value.image.data
 for(let channel=0;channel<3;channel++){
   let count=0
   for(let i=channel;i<pixels.length;i+=4)if(pixels[i]>80)count++
   assert.ok(count>160&&count<2000)
 }
 sky.dispose()
})

test('rain creates one local pulse at a time, fixed in world space while turning',()=>{
 const sky=weatherVolume(3),u=sky.uniforms
 for(let i=0;i<3;i++){
   const start=3+13*i
   sky.update(start,start,false,.6)
   assert.equal(u.strikeMask.value.length(),0)
   sky.update(start+.2,start+.2,false,.6)
   assert.equal(u.strikeMask.value.getComponent(i),1)
   const axis=u.strikeAxis.value.clone()
   sky.update(start+.6,start+.6,false,.1)
   assert.ok(u.strikeAxis.value.equals(axis))
   assert.ok(u.strikeMask.value.length()<1)
   sky.update(start+2,start+2,false)
   assert.equal(u.strikeMask.value.length(),0)
 }
 sky.update(3.2,3.2,true)
 assert.equal(u.strikeMask.value.length(),0)
 assert.equal(u.windTime.value,0)
 sky.dispose()
})
