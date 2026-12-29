import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group,Matrix4,Vector3} from 'three'
import {createFlock} from '../flock.js'

function lab(){
 const group=new Group(),update=createFlock(group,()=>0)
 const rider={x:0,z:0,a:.45},options={graphics:2,hour:10,weather:'clear',reduceMotion:false}
 const frame=t=>{
   update(rider,t,options)
   const shown=group.children.filter(m=>m.visible)
   assert.ok(shown.length<=1)
   return shown[0]
 }
 return {frame,rider,options}
}

test('Wing groom and instance budgets, day/night, storm and mobile LOD',()=>{
 const {frame,rider,options}=lab()
 const detail=frame(0)
 assert.ok(detail.isInstancedMesh&&detail.count===7)
 const {position,wingSide,normal,stroke}=detail.geometry.attributes
 assert.equal(wingSide.count,position.count)
 assert.equal(stroke.count,detail.count)
 assert.ok(normal.array.every(Number.isFinite))
 for(const side of [-1,1]){
   const lengths=[]
   for(let i=0;i<position.count;i++)if(wingSide.getX(i)===side)lengths.push(side*position.getX(i))
   assert.ok(Math.max(...lengths)>1&&Math.max(...lengths)<1.1)
 }
 // Wings can share a gliding pose while others are mid-stroke.
 assert.ok(new Set([...stroke.array].filter((_,i)=>i%4===1)).size>2)
 options.graphics=0
 const mobile=frame(1)
 assert.equal(mobile.count,4)
 assert.ok(mobile.geometry.index.count*4/3<1000)
 options.graphics=2
 rider.x=140
 assert.equal(frame(2),mobile)
 options.hour=23
 assert.equal(frame(3),undefined)
 Object.assign(options,{sun:{y:.01}})
 assert.ok(frame(4))
 options.weather='storm'
 assert.equal(frame(5),undefined)
 options.weather='clear'
 Object.assign(options,{sun:{y:-.01}})
 assert.equal(frame(6),undefined)
})

test('Banked flight tracks the tangent, remains independent of rider motion and stays inside the culling bounds',()=>{
 const {frame,rider}=lab()
 const m=new Matrix4(),p=new Vector3(),v=new Vector3(),front=new Vector3()
 const previous=Array.from({length:7},()=>new Vector3())
 for(let tick=0;tick<1200;tick++){
   const mesh=frame(tick/30)
   for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,m)
     p.setFromMatrixPosition(m)
     assert.ok(p.length()+1.3<mesh.boundingSphere.radius)
     assert.ok(p.y+mesh.position.y>12)
     if(tick){
       v.subVectors(p,previous[i])
       const speed=v.length()*30
       assert.ok(speed>5&&speed<13)
       front.set(0,0,-1).transformDirection(m)
       assert.ok(front.dot(v.normalize())>.9999)
     }
     previous[i].copy(p)
   }
   rider.x+=.05;rider.a+=.01
 }
 const before=frame(40).instanceMatrix.array.slice()
 rider.x+=4;rider.z+=6
 assert.deepEqual(frame(40).instanceMatrix.array,before)
 rider.x+=600
 assert.equal(frame(41).position.x,rider.x)
})

test('Reduced motion holds both the flight and the independent wrist poses',()=>{
 const {frame,options}=lab()
 options.reduceMotion=true
 const mesh=frame(0)
 const before=mesh.instanceMatrix.array.slice(),wing=mesh.geometry.attributes.stroke.array.slice()
 frame(28)
 assert.deepEqual(mesh.instanceMatrix.array,before)
 assert.deepEqual(mesh.geometry.attributes.stroke.array,wing)
 options.reduceMotion=false
 frame(29)
 assert.notDeepEqual(mesh.instanceMatrix.array,before)
 assert.notDeepEqual(mesh.geometry.attributes.stroke.array,wing)
})
