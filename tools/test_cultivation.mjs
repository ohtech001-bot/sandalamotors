import test from 'node:test'
import assert from 'node:assert/strict'
import world from '../assets/geodata/world.json' with {type:'json'}
import vegetation from '../assets/geodata/vegetation.json' with {type:'json'}
import {sampleGrid} from '../data.js'
import {neighborhood} from '../habitatIndex.js'
import {cultivated,fieldPlan,rows} from '../cultivation.js'
import {plantCell} from '../groves.js'

const {playable,chunkSize:size}=world
const index=neighborhood(world)
const height=(x,z)=>sampleGrid(world.grid,x,z)
function crop(x,z){
 const {x0,z0,step,width,spring,late}=vegetation
 const i=Math.round((x-x0)/step)+Math.round((z-z0)/step)*width
 return {spring:spring[i],late:late[i]}
}

test('Rows follow the longest original edge, avoiding clipped edges and holes',()=>{
 const field={kind:'farmland',points:[[0,0],[200,0],[140,95],[30,115]],
   holes:[[[40,15],[80,15],[80,55],[40,55]]]}
 const playable=[0,0,200,200]
 const index=neighborhood({...world,playable,landuse:[field]})
 const {nx,nz}=fieldPlan(field,playable)
 assert.ok(Math.abs(nx*30+nz*115)<.7)
 let count=0
 rows({x:0,z:0,size:200},{playable,index},field,4,5,(x,z)=>{
   assert.ok(x<40||x>=80||z<15||z>=55)
   count++
 })
 assert.ok(count>200)
})

test('Mapped field rows remain continuous across streaming cell boundaries',()=>{
 const ctx={playable,index}
 const farms=world.landuse.filter(p=>cultivated.has(p.kind))
 assert.ok(farms.length)
 for(const field of farms){
   const [a,b,c,d]=fieldPlan(field,playable).box
   const positions=new Set()
   const visit=(cell,add)=>rows(cell,ctx,field,9.6,9.2,(x,z)=>{
     const key=x+','+z
     if(add)positions.add(key)
     else assert.ok(positions.delete(key),'Unexpected duplicate or shifted plant '+key)
   },{stagger:true})
   visit({x:a,z:b,size:Math.max(c-a,d-b)+1},true)
   for(let x=Math.floor(a/size)*size;x<c;x+=size){
     for(let z=Math.floor(b/size)*size;z<d;z+=size)visit({x,z,size},false)
   }
   assert.equal(positions.size,0,field.id)
 }
})

test('Plantings and irrigation respect real clearances and both seasonal observations',()=>{
 const trees=items=>items.filter(([kind])=>kind==='olive'||kind==='pine')
 let valves=0,planted=0
 for(const [x,z] of [[-400,-1800],[-400,-1200],[-400,-400],[0,-1400]]){
   const cell={x,z,id:x+','+z,size,plants:[]}
   function build(near,season,quality){
     const items=[]
     const batch={put:(...args)=>items.push(args)}
     plantCell(cell,near,{playable,index,crop,height,batch},season,quality)
     return items
   }
   const spring=build(true,'spring',1),summer=build(true,'summer',0)
   assert.deepEqual(trees(spring),trees(build(false,'spring',1)))
   assert.deepEqual(spring,build(true,'spring',1))
   assert.notDeepEqual(spring,summer)
   for(const [kind,,a,y,b,w] of [...spring,...summer]){
     assert.ok(Number.isFinite(y)&&index.clear(a,b,.5),kind+' at '+a+','+b)
     const farm=cultivated.has(index.parcel(a,b)?.kind)
     if(kind==='stalk'&&w>3){
       assert.ok(farm)
       assert.ok(index.clearance(a,b)>w/2)
       assert.ok(Math.abs(y-height(a,b))<.05)
       planted++
     }
     if(kind==='olive'&&farm)assert.ok(crop(a,b).spring>35&&crop(a,b).late>31)
     if(kind==='box'||kind==='drum'){
       assert.ok(farm&&index.clearance(a,b)>2.25)
       if(kind==='box'&&w>.4){
         assert.ok(crop(a,b).late>=42)
         valves++
       }
     }
   }
 }
 assert.ok(valves>0&&planted>100)
})
