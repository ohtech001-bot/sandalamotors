import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {subdivideRings,enamel} from '../bikeSurfaces.js'
import {castings} from '../motoFinish.js'

test('Closed hoops use Catmull–Clark vertex, edge and face weights and open end rules',()=>{
 // Unit impulse inside a regular valence-four cage. The contribution of
 // its center to an updated vertex is 9/16, edge 3/8, face 1/4.
 const q=subdivideRings(5,8,(i,j)=>[i===2&&j===0?1:0,i,j===0?1:0])
 assert.equal(q.rows,9)
 assert.equal(q.columns,16)
 assert.equal(q.point(4,0)[0],9/16)
 assert.equal(q.point(4,1)[0],3/8)
 assert.equal(q.point(5,0)[0],3/8)
 assert.equal(q.point(5,1)[0],1/4)
 assert.equal(q.point(5,15)[0],1/4)
 assert.equal(q.point(0,0)[2],.75)
 for(let j=0;j<16;j++){
   assert.equal(q.point(0,j)[1],0)
   assert.equal(q.point(8,j)[1],4)
 }
 for(let i=0;i<9;i++)assert.deepEqual(q.point(i,0),q.point(i,16))
})

test('Enamel keeps linear microstructure coherent across repaints and frees shared maps at final release',()=>{
 const a=new T.BoxGeometry(),b=new T.SphereGeometry()
 const options={roughness:.2,metalness:.4,color:0x23559f,clearcoat:1}
 const front=enamel(a,options),rear=enamel(b,options)
 assert.ok(front.isMeshPhysicalMaterial&&front.userData.paint)
 assert.equal(front.roughnessMap,front.metalnessMap)
 assert.equal(front.clearcoatNormalMap,rear.clearcoatNormalMap)
 assert.equal(a.attributes.uv.count,a.attributes.position.count)
 assert.ok(b.attributes.uv.array.every(Number.isFinite))
 const release=[]
 for(const tex of [front.roughnessMap,front.clearcoatNormalMap]){
   assert.equal(tex.colorSpace,T.NoColorSpace)
   assert.ok(tex.generateMipmaps&&tex.wrapS===T.RepeatWrapping&&tex.wrapT===T.RepeatWrapping)
   assert.equal(tex.image.width,128)
   assert.ok(new Set(tex.image.data).size>60)
   tex.addEventListener('dispose',()=>release.push(tex))
 }
 const uv=a.attributes.uv.array.slice()
 front.color.set('#f03110')
 assert.equal(front.color.getHex(),0xf03110)
 assert.deepEqual(a.attributes.uv.array,uv)
 front.dispose();front.dispose()
 assert.equal(release.length,0)
 rear.dispose()
 assert.equal(new Set(release).size,2)
 a.dispose();b.dispose()
})

test('Distinct alloy roughness and metalness survive batching into one draw',()=>{
 const parent=new T.Group()
 const finishes=[[.23,.88],[.52,.37]]
 for(const [roughness,metalness] of finishes){
   const g=new T.BoxGeometry()
   g.setAttribute('color',new T.BufferAttribute(new Uint8Array(g.attributes.position.count*3).fill(255),3,true))
   parent.add(new T.Mesh(g,new T.MeshStandardMaterial({roughness,metalness})))
 }
 castings(parent,[...parent.children])
 assert.equal(parent.children.length,1)
 const {geometry,material}=parent.children[0]
 const f=geometry.attributes.casting
 assert.equal(f.count,geometry.attributes.position.count)
 for(let i=0;i<f.count;i++){
   const [rough,metal]=finishes[i<f.count/2?0:1]
   assert.ok(Math.abs(f.getX(i)-rough)<.002)
   assert.ok(Math.abs(f.getY(i)-metal)<.002)
 }
 geometry.dispose();material.dispose()
})
