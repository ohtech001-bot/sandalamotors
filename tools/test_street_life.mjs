import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import world from '../assets/geodata/world.json' with {type:'json'}
import meta from '../assets/geodata/routes.json' with {type:'json'}
import {integrateStreetData} from '../villageRoads.js'
import {createNetwork,inside} from '../wayfinding.js'
import {neighborhood} from '../habitatIndex.js'
import {sidewalkRoutes,createStreetLife} from '../streetLife.js'

const g=structuredClone(world)
integrateStreetData(g,meta)
const net=createNetwork(g),h=neighborhood(g)
const reserved=(x,z,r)=>Math.hypot(x-8,z-12)<5+r
test('Sidewalk walks stay clear of carriageways, structures and reserved sites',()=>{
 const paths=sidewalkRoutes(g,net,h,reserved)
 assert.ok(paths.length>=20&&paths[0].d<30)
 assert.deepEqual(paths,sidewalkRoutes(g,net,h,reserved))
 for(const path of paths)for(let d=0;d<=path.span;d+=.125){
   const x=path.x+path.dx*d,z=path.z+path.dz*d
   assert.ok(inside(g.village.ring,x,z)&&h.clearance(x,z)>.4)
   assert.ok(!h.blocked(x,z,1)&&!h.sanctuary(x,z,14)&&!reserved(x,z,1))
 }
})

test('Two pooled draws respect motion, preview, density and unload',()=>{
 const scene=new Scene(),life=createStreetLife(scene,g,net,h,()=>0,reserved)
 const root=scene.children[0],[people,shadows]=root.children
 const options={graphics:0,hour:10,weather:'clear',reduceMotion:true}
 const frame=()=>life.update({x:0,z:-26},.033,options,false)
 frame()
 assert.ok(people.count>0&&shadows.count<=5&&people.count<=people.instanceMatrix.count)
 const snapshot=people.instanceMatrix.array.slice()
 frame()
 assert.deepEqual(snapshot,people.instanceMatrix.array)
 options.reduceMotion=false
 for(let i=0;i<1200;i++)frame()
 assert.notDeepEqual(snapshot,people.instanceMatrix.array)
 assert.ok(people.instanceMatrix.array.every(Number.isFinite))
 life.update({x:0,z:-26},0,options,true)
 assert.equal(root.visible,false)
 let disposed=0
 for(const obj of [people,shadows,people.geometry,shadows.geometry,people.material,
   shadows.material,shadows.material.map])obj.addEventListener('dispose',()=>disposed++)
 life.dispose()
 assert.equal(disposed,7)
 assert.equal(scene.children.length,0)
})
