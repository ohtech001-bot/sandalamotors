import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {roadWake} from '../roadWake.js'
import {fractureCells} from '../shatteredTrim.js'
import {tyreEffects} from '../raceEffects.js'

test('Voronoi cells cover the panel exactly with no polygons outside nearest-seed half-planes',()=>{
 const seeds=[[.25,.04],[.7,.13],[.45,.85],[.33,.73],[.55,.42],[.97,.87]]
 const rings=fractureCells(seeds,1,1)
 const d=([a,b],[x,y])=>Math.hypot(a-x,b-y)
 let area=0
 for(const [i,ring] of rings.entries()){
   assert.ok(ring.length>=3)
   let prev=ring.at(-1)
   for(const p of ring){
     const [x,y]=p
     assert.ok(x>=0&&y>=0&&x<=1&&y<=1)
     for(const s of seeds)assert.ok(d(p,seeds[i])<=d(p,s)+1e-9)
     area+=(prev[0]*y-x*prev[1])/2
     prev=p
   }
 }
 assert.ok(Math.abs(area-1)<1e-9)
})

function setup(){
 const group=new T.Group(),wake=roadWake(group)
 const plume=group.getObjectByName('GPU wheel wake')
 const debris=group.getObjectByName('Voronoi trim')
 const p={x:0,z:0,a:0,v:12,surface:'dirt',y:0},options={hour:9}
 const ride=t=>wake.update(p,p.y,t,options)
 return {group,wake,p,options,ride,plume,debris}
}

test('Emission follows distance with no trail through the air or after jumping to a new location',()=>{
 const {p,wake,plume,ride}=setup(),g=plume.geometry
 ride(0)
 for(let i=1;i<6;i++)ride(i*.02)
 assert.equal(g.instanceCount,0)
 p.z=-1;ride(.12)
 assert.equal(g.instanceCount,3)
 const before=g.attributes.source.array.slice()
 p.z-=1;p.airborne=true;ride(.18)
 p.z-=1;p.airborne=false;ride(.24)
 p.z-=80;ride(.36)
 assert.deepEqual(g.attributes.source.array,before)
 wake.reset();assert.equal(g.instanceCount,0)
 assert.equal(plume.visible,false)
})

test('Rain uses projected water streaks and mist, with bounded capacity and fewer emissions on low',()=>{
 function sample(graphics){
   const {p,wake,plume,options,ride,group}=setup(),g=plume.geometry
   options.graphics=graphics;options.weather='rain'
   ride(0);p.z=-1.5;ride(.1)
   const n=g.instanceCount
   assert.equal(g.attributes.hue.getW(0),0)
   assert.equal(g.attributes.hue.getW(1),1)
   for(let i=2;i<500;i++){p.z-=1;ride(i*.1)}
   assert.equal(g.instanceCount,g.attributes.source.count)
   for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
   wake.dispose()
   assert.equal(group.children.length,0)
   return n
 }
 assert.ok(sample(0)<sample(2))
})

test('Solid contact scatters 16 independently rotating pieces and sparks once, then retires both draws',()=>{
 const {wake,plume,ride,options,p,debris}=setup()
 const kick=debris.geometry.attributes.kick
 const speeds=Array.from({length:kick.count},(_,i)=>kick.getX(i))
 assert.equal(new Set(speeds).size,16)
 wake.hit(p,0,0,2,options)
 assert.equal(debris.visible,false)
 wake.hit(p,0,0,12,options)
 assert.equal(plume.geometry.attributes.hue.getW(0),2)
 const emitted=plume.geometry.instanceCount
 wake.hit(p,0,.12,12,options)
 assert.equal(plume.geometry.instanceCount,emitted)
 assert.ok(debris.visible)
 p.v=0
 for(let i=1;i<=11;i++)ride(i/10)
 assert.ok(!debris.visible&&!plume.visible)
 options.reduceMotion=true
 wake.hit(p,0,1.2,22,options)
 assert.ok(!debris.visible&&!plume.visible)
})

test('A fall uses the incoming speed before physics zeroes the throttle',()=>{
 const {p,ride,debris}=setup()
 p.surface='asphalt';ride(0)
 p.v=0;p.fall=.01;ride(.03)
 assert.ok(debris.visible)
 p.fall=.22;ride(.24)
 assert.ok(debris.material.uniforms.age.value>.2)
})

test('Riders share one GPU buffer and a replay seek clears all effects and tyre marks',()=>{
 const group=new T.Group()
 const fx=tyreEffects(group,new T.PlaneGeometry(),{surface:'sand'},3,false,false)
 const plume=group.getObjectByName('GPU wheel wake'),debris=group.getObjectByName('Voronoi trim')
 const tracks=group.children.find(o=>o.isInstancedMesh)
 function frame(t,z,cooldown){
   fx.begin(t)
   for(let i=0;i<3;i++)fx.emit(i,{x:3*i,z,y:0,a:0,v:18,cooldown:i?0:cooldown},false)
 }
 frame(.5,0,0);frame(.6,-1.85,.69)
 assert.equal(tracks.count,3)
 assert.ok(plume.geometry.instanceCount>23&&debris.visible)
 frame(.1,0,0)
 assert.equal(tracks.count,0)
 assert.equal(plume.geometry.instanceCount,0)
 assert.equal(debris.visible,false)
})
