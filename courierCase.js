import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// A single mesh owned and released with its bike. The mount follows the actual
// tail of each model so the box pitches and banks with the chassis.
function insulatedBag(rack=0){
 const parts=[],shell=0xf37f26,rubber=0x151e27,webbing=0x34414c,tape=0xfff4ce
 function box(color,x,y,z,w,h,d,angle=0,r=0){
   const mesh=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d).toNonIndexed()
   mesh.rotateZ(angle);mesh.translate(x,y,z)
   const count=mesh.attributes.position.count,values=new Float32Array(count*3),tint=new T.Color(color)
   for(let i=0;i<count;i++)tint.toArray(values,3*i)
   mesh.setAttribute('color',new T.BufferAttribute(values,3))
   parts.push(mesh)
 }
 if(rack)for(const s of [-1,1]){
   box(webbing,.083*s,-rack*.5,-.13,.026,rack+.018,.14)
   box(rubber,.083*s,-.01,-.085,.047,.03,.33)
 }
 box(rubber,0,.018,0,.485,.045,.41,0,.01)
 box(shell,0,.222,0,.478,.37,.396,0,.027)
 box(rubber,0,.366,0,.483,.029,.401,0,.012)
 box(shell,0,.412,0,.49,.076,.415,0,.018)
 box(webbing,0,.464,0,.15,.019,.044,0,.007)
 box(rubber,0,.243,.203,.243,.155,.024,0,.011)
 for(const s of [-1,1]){
   box(webbing,.069*s,.45,0,.016,.033,.044)
   box(webbing,.168*s,.245,0,.032,.421,.412)
   box(rubber,.168*s,.316,.21,.05,.065,.019)
   box(tape,.168*s,.316,.222,.033,.014,.006)
   box(tape,.241*s,.135,0,.006,.03,.315)
   box(0xe53925,.159*s,.066,.202,.11,.026,.014)
   for(const y of [.195,.251])box(tape,.039*s,y,.218,.093,.021,.009,s*.48)
 }
 const geometry=mergeGeometries(parts)
 for(const part of parts)part.dispose()
 const bag=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.09}))
 bag.name='Courier case'
 return bag
}
export function courierBackpack(){
 const bag=insulatedBag()
 bag.geometry.translate(0,-.23,0)
 bag.scale.set(.81,.97,.71)
 bag.name='Courier backpack'
 return bag
}
function makeCase(model){
 const shape=model.g.userData.shape
 let bag
 if(['ebike','bicycle','kick'].includes(shape)){
   const kick=shape==='kick',ebike=shape==='ebike'
   bag=insulatedBag(kick?.59:ebike?.038:.24)
   bag.scale.set(.81,.9,.8)
   bag.position.set(0,kick?.71:ebike?.656:.82,kick?.41:.615)
 }else if(!model.tail?.geometry){
   bag=insulatedBag(.12)
   bag.position.set(0,.92,.74)
 }else{
   const lamp=model.tail.geometry
   if(!lamp.boundingSphere)lamp.computeBoundingSphere()
   const tail=model.tail.position.y>0?model.tail.position:lamp.boundingSphere.center
   const tall=tail.y<.8
   const rack=tall?.31:.097
   bag=insulatedBag(rack)
   bag.position.set(0,tail.y+rack,tail.z+(tall?.154:.04))
 }
 model.g.add(bag)
 return bag
}
export function courierCase(model,job,receiving=false){
 const visible=receiving||!!job&&!job.finished&&!job.offer.legs[job.index].pickup
 if(visible&&!model.courierCase)model.courierCase=makeCase(model)
 if(model.courierCase)model.courierCase.visible=visible
}
