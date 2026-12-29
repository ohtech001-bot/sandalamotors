import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {districts} from '../architecture.js'
import {qudsHouse} from '../qudsHomes.js'
import {neighborhood} from '../habitatIndex.js'
import {integrateStreetData} from '../villageRoads.js'
import {sampleGrid} from '../data.js'
import source from '../assets/geodata/world.json' with {type:'json'}
import routing from '../assets/geodata/routes.json' with {type:'json'}

const geo=integrateStreetData(structuredClone(source),routing)
const index={...neighborhood(geo),awayFromShops:()=>true}
const height=(x,z)=>sampleGrid(geo.grid,x,z)
const buildings=index.buildings.filter(b=>qudsHouse(b.id))
function build(near,quality,sites=buildings){
 const group=new Group(),boxes=[],walls=[],shell={xyz:[],uv:[],rgb:[],faces:[]}
 const houses={register(group,b,s,i){walls.push([b.id,i]);return true}}
 const batch={put(type,color,x,y,z,w,h,d,yaw){if(type==='box')boxes.push({x,y,z,w,h,d,yaw})}}
 districts(group,sites,near,{index,height,batch,quality,shadows:{strip(){}},houses,shell})
 assert.equal(group.children.length,1)
 assert.equal(shell.xyz.length,shell.rgb.length)
 assert.equal(shell.xyz.length/3,shell.uv.length/2)
 assert.ok(shell.xyz.every(Number.isFinite))
 assert.ok(shell.faces.every(i=>i>=0&&i<shell.xyz.length/3))
 group.children[0].geometry.dispose()
 return {walls,boxes,shell}
}

test('Al-Quds reference walls replace only selected elevations, keeping Blender on the others',()=>{
 assert.equal(buildings.length,5)
 const original=structuredClone(buildings.map(b=>b.points))
 const {walls}=build(true,2)
 for(const b of buildings)for(const i of b.points.keys()){
   assert.equal(walls.some(([id,n])=>id===b.id&&n===i),!qudsHouse(b.id).walls[i],b.id+' '+i)
 }
 assert.deepEqual(buildings.map(b=>b.points),original)
 for(const id of ['m0a1df0307316','m606758d746f5'])assert.equal(qudsHouse(id),undefined)
})

test('Both clay roofs keep their eaves and ridges during streaming',()=>{
 const tiled=buildings.filter(b=>qudsHouse(b.id).roof)
 assert.equal(tiled.length,2)
 for(const b of tiled){
   function roof(near){
     const {xyz,rgb}=build(near,2,[b]).shell
     const ys=xyz.filter((_,i)=>i%3===1&&rgb[i-1]>2*rgb[i])
     assert.ok(Math.max(...ys)-Math.min(...ys)>.9)
     return [Math.min(...ys),Math.max(...ys)]
   }
   assert.deepEqual(roof(true),roof(false))
 }
})

test('Shutters and terraces stay clear of the road and use cheaper trim on mobile',()=>{
 const eco=build(true,0),high=build(true,2)
 assert.ok(eco.boxes.length<high.boxes.length)
 for(const {x,z,w,d,yaw} of high.boxes){
   for(const a of [-w/2,0,w/2])for(const b of [-d/2,d/2]){
     const u=x+Math.cos(yaw)*a+Math.sin(yaw)*b,v=z-Math.sin(yaw)*a+Math.cos(yaw)*b
     assert.ok(index.clearance(u,v)>0,'road overlap at '+[u,v])
   }
 }
 assert.ok(high.boxes.length<450)
 assert.ok(high.shell.faces.length/3<2500)
})
