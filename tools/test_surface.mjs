import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {racingCloth} from '../raceFabric.js'
import {rollingNoise,trailRelief,normalFromHeight} from '../roadSurface.js'
import {mirrorCamera,wetMirror} from '../wetMirror.js'
import geo from '../assets/geodata/world.json' with {type:'json'}

test('Noise follows field roads only, leaving shared mesh boundaries and asphalt unchanged',()=>{
 const height=trailRelief(geo)
 let trails=0,changed=0
 for(const {surface,points} of geo.roads){
   for(let k=1;k<points.length;k++){
     const [x,z]=points[k-1],[a,b]=points[k]
     for(let j=0;j<20;j++){
       const h=height(x+(a-x)*j/20,z+(b-z)*j/20)
       assert.ok(Math.abs(h)<=.09)
       if(surface==='asphalt')assert.equal(h,0)
       if(['dirt','gravel'].includes(surface)){
         trails++
         if(Math.abs(h)>.001)changed++
       }
     }
   }
 }
 assert.ok(changed>trails*.5)
 for(let x=-2000;x<2000;x+=200)for(let z=-2000;z<2000;z+=2.5)assert.equal(height(x,z),0)
 assert.ok(Math.abs(rollingNoise(1.00001,3)-rollingNoise(.99999,3))<.0001)
})

test('Race normals are periodic, linear and near unit length',()=>{
 const pixels=new Uint8Array(8*8*4)
 for(let i=0;i<8;i++)pixels[8*4*i]=242
 const tex=normalFromHeight(pixels,8)
 assert.equal(tex.colorSpace,T.NoColorSpace)
 const data=tex.image.data
 assert.ok(data[4]>128&&data[28]<128)
 for(let i=0;i<data.length;i+=4){
   const n=Math.hypot(...Array.from(data.subarray(i,i+3),x=>x/127.5-1))
   assert.ok(Math.abs(n-1)<.008)
 }
 tex.dispose()
})

test('Pennants retain pinned seams under gusts and settle when motion is disabled',()=>{
 for(const low of [true,false]){
   const {mesh,update}=racingCloth(low)
   const p=mesh.attributes.position,initial=p.array.slice()
   for(let i=0;i<480;i++)update(i/60,1.7,false)
   let reach=0
   for(let i=0;i<p.count;i++){
     if(initial[3*i]===0)assert.deepEqual(p.array.slice(3*i,3*i+3),initial.slice(3*i,3*i+3))
     reach=Math.max(reach,Math.abs(p.getZ(i)))
   }
   assert.ok(reach>.03&&reach<1.5)
   update(10,0,true)
   assert.deepEqual(p.array,initial)
   mesh.dispose()
 }
})

test('Reflected camera follows the slope and its near plane clips geometry below ground',()=>{
 const camera=new T.PerspectiveCamera(52,1.8,.1,500)
 camera.position.set(-.3,2,5);camera.lookAt(0,1,0)
 const mirror=new T.PerspectiveCamera()
 const plane=new T.Plane(new T.Vector3(.05,1,.02).normalize(),-.1)
 mirrorCamera(camera,mirror,plane)
 assert.ok(Math.abs(plane.distanceToPoint(mirror.position)+plane.distanceToPoint(camera.position))<1e-6)
 assert.ok(new T.Vector3(0,-1,0).project(mirror).z< -1)
 const above=new T.Vector3(0,1,0).project(mirror)
 assert.ok(Math.abs(above.z)<1)
})

test('Low settings skip extra rendering. A failing capture restores all renderer state',()=>{
 const camera=new T.PerspectiveCamera(50,2,.1,500)
 camera.position.set(0,2,5)
 const mirror=wetMirror(),surface={visible:true}
 const r={shadowMap:{autoUpdate:true},getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
   render(){assert.equal(surface.visible,false);throw Error('test restore')}}
 const run=tier=>mirror.capture(r,{},camera,new T.Vector3(),new T.Vector3(0,1,0),[surface],tier,.05)
 assert.equal(run(0),false)
 assert.throws(()=>run(1),/test restore/)
 assert.ok(surface.visible&&r.shadowMap.autoUpdate&&r.target===undefined)
 mirror.dispose()
})
