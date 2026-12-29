import test from 'node:test'
import assert from 'node:assert/strict'
import {greenhouse} from '../fieldRoofs.js'
import {neighborhood,contains} from '../habitatIndex.js'
import {sampleGrid} from '../data.js'
import world from '../assets/geodata/world.json' with {type:'json'}

const index=neighborhood(world)
const tunnels=index.buildings.filter(b=>b.kind==='greenhouse')
const height=(x,z)=>sampleGrid(world.grid,x,z)
function mesh(b,near,brightness=25){
 const film={pos:[],uv:[],faces:[],colors:[]}
 const crop=()=>({spring:24,late:30,brightness})
 const ring=b.points.slice()
 let area=0
 for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length]
   area+=(x*Z-X*z)/2
 }
 if(area<0)ring.reverse()
 greenhouse(b,ring,near,{height,index,crop,batch:{put(){}}},film)
 return {...film,area:Math.abs(area)}
}
test('All multi-span tunnel roofs cover only the inferred agricultural footprint at both detail levels',()=>{
 assert.ok(tunnels.some(b=>b.points.length>5))
 for(const b of tunnels)for(const near of [false,true]){
   const {pos,uv,colors,faces,area}=mesh(b,near)
   assert.equal(pos.length,colors.length)
   assert.equal(pos.length/3,uv.length/2)
   for(const data of [pos,uv,colors])assert.ok(data.every(Number.isFinite),b.id)
   let projected=0
   for(let j=0;j<faces.length;j+=3){
     const [[x,,z],[u,,v],[a,,c]]=faces.slice(j,j+3).map(k=>pos.slice(k*3,k*3+3))
     const triangle=((u-x)*(c-z)-(v-z)*(a-x))/2
     if(Math.abs(triangle)<1e-8)continue
     assert.ok(triangle<0&&contains(b.points,(x+u+a)/3,(z+v+c)/3),b.id)
     projected+=Math.abs(triangle)
   }
   assert.ok(Math.abs(projected-area)<.0001,b.id+' roof discrepancy '+(projected-area))
   for(let i=0;i<pos.length;i+=3){
     const y=pos[i+1]-height(pos[i],pos[i+2])
     assert.ok(y>-.72&&y<=b.height+.001,b.id+' height '+y)
   }
 }
})

test('Satellite brightness only varies the tint, preserving geometry',()=>{
 const b=tunnels[0],dim=mesh(b,true,10),bright=mesh(b,true,30)
 assert.deepEqual(dim.pos,bright.pos)
 assert.notDeepEqual(dim.colors,bright.colors)
})
