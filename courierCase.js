import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// A single mesh owned and released with its bike. The mount follows the actual
// tail of each model so the box pitches and banks with the chassis.
function makeCase(model){
 const parts=[],shell=0xf37f26,rubber=0x151e27,webbing=0x34414c,tape=0xfff4ce
 function box(color,x,y,z,w,h,d,angle=0,r=0){
   const mesh=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d).toNonIndexed()
   mesh.rotateZ(angle);mesh.translate(x,y,z)
   const count=mesh.attributes.position.count,values=new Float32Array(count*3),tint=new T.Color(color)
   for(let i=0;i<count;i++)tint.toArray(values,3*i)
   mesh.setAttribute('color',new T.BufferAttribute(values,3))
   parts.push(mesh)
 }
 const lamp=model.tail.geometry
 if(!lamp.boundingSphere)lamp.computeBoundingSphere()
 const tail=model.tail.position.y>0?model.tail.position:lamp.boundingSphere.center
 const tall=tail.y<.8
 const rack=tall?.31:.097
 for(const s of [-1,1]){
   box(webbing,.083*s,-rack*.5,-.13,.026,rack+.018,.14)
   box(rubber,.083*s,-.01,-.085,.047,.03,.33)
 }
 box(rubber,0,.018,0,.485,.045,.41,0,.01)
 box(shell,0,.222,0,.478,.37,.396,0,.027)
 box(rubber,0,.366,0,.483,.029,.401,0,.012)
 box(shell,0,.412,0,.49,.076,.415,0,.018)
 for(const s of [-1,1]){
   box(webbing,.168*s,.245,0,.032,.421,.412)
   box(rubber,.168*s,.316,.21,.05,.065,.019)
   box(tape,.168*s,.316,.222,.033,.014,.006)
   box(tape,.241*s,.135,0,.006,.03,.315)
   box(0xe53925,.159*s,.066,.202,.11,.026,.014)
   for(const y of [.15,.224])box(rubber,.054*s,y,.203,.13,.041,.009,s*.48)
 }
 const geometry=mergeGeometries(parts)
 for(const part of parts)part.dispose()
 const bag=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.09}))
 bag.position.set(0,tail.y+rack,tail.z+(tall?.154:.04))
 bag.name='Courier case'
 model.g.add(bag)
 return bag
}
export function courierCase(model,job){
 const visible=!!job&&!job.finished&&!job.offer.legs[job.index].pickup
 if(visible&&!model.courierCase)model.courierCase=makeCase(model)
 if(model.courierCase)model.courierCase.visible=visible
}
