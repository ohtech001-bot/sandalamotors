import * as T from 'three'
import {generator} from './habitatIndex.js'
import {contactMesh} from './courtyards.js'
import {onMap} from './wayfinding.js'

// Approximate light roof on the inside of the southern bend. Its size is
// constrained by the existing loop. No surveyed height, use or business name.
const cx=-51.5,cz=276,angle=.32,w=5.9,d=8.9
const c=Math.cos(angle),s=Math.sin(angle)
const X=(u,v)=>cx+c*u-s*v,Z=(u,v)=>cz+s*u+c*v
export const yardFootprint={points:[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[X(u,v),Z(u,v)])}

function hitsWall(x,z,r){
 const dx=x-cx,dz=z-cz
 const u=Math.max(0,Math.abs(c*dx+s*dz)-w),v=Math.max(0,Math.abs(c*dz-s*dx)-d)
 return u*u+v*v<=r*r
}

export function liwanYard(scene,geo,height,habitat,net){
 const root=new T.Group(),hall=new T.Group(),grove=new T.Group()
 root.name='Southern bend'
 root.add(hall,grove);scene.add(root)
 // Use the uphill edge of the loading apron as the datum. The plinth
 // extends into the slope and each doorway has a separate sill.
 const grade=(u,v)=>height(X(u,v),Z(u,v))
 const base=grade(0,d)
 hall.position.set(cx,base,cz);hall.rotation.y=-angle
 const geometry=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.72,metalness:.08})
 const dark=0x2e393b,trim=0x507071,cream=0xe7ddc9,concrete=0xb3a995
 const shell=[],fine=[],target=new T.Object3D()
 function box(color,u,y,v,width,h,depth,detail=false,roll=0,pitch=0){
   target.position.set(u,y,v);target.rotation.set(pitch,0,roll)
   target.scale.set(width,h,depth);target.updateMatrix()
   const batch=detail?fine:shell
   batch.push([target.matrix.clone(),new T.Color(color)])
 }
 function instance(group,shape,material,items,cast){
   const mesh=new T.InstancedMesh(shape,material,items.length)
   for(const [i,[matrix,color]] of items.entries()){
     mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)
   }
   mesh.receiveShadow=true;mesh.castShadow=cast
   group.add(mesh)
   return mesh
 }
 // Warm rendered masonry below a shallow pitched insulated-sheet roof.
 // Side clerestories are set high enough to clear the rising ground.
 box(0xd6c7ad,0,2.33,-.21,w*2-.16,5.76,d*2-.42)
 box(concrete,0,.16,-.21,w*2-.04,1.31,d*2-.37)
 for(const k of [-1,1]){
   for(let j=0;j<4;j++){
     const v=(j-1.5)*4.36
     box(0x546369,k*5.845,4.1,v,.054,.91,3.51)
     box(cream,k*5.88,3.61,v,.17,.09,3.69)
     box(dark,k*5.865,4.53,v,.082,.105,3.58,true)
     for(const t of [-1,0,1])box(0xb4b6ad,k*5.878,4.1,v+t*.87,.075,.87,.046,true)
   }
   for(let j=-2;j<=2;j++)box(cream,k*5.85,2.41,j*4.34,.1,5.53,.235)
   // Opposing roof planes meet under a folded ridge. Offset the ribs
   // along each plane so they catch raking light without alpha blending.
   const slope=-k*.079
   box(0xd3c7af,k*2.94,5.074,0,5.93,.62,17.79,false,slope)
   box(0xe1e3dd,k*3.04,5.45,0,6.16,.17,18.59,false,slope)
   for(let j=-21;j<=21;j++)box(0xf1eee3,k*3.04,5.548,j*.43,6.14,.052,.039,true,slope)
   box(trim,k*6.12,5.18,0,.19,.24,18.67)
   for(const end of [-1,1]){
     box(0x899595,k*5.95,2.55,end*8.58,.115,6,.11,true)
     box(cream,k*3.04,5.392,end*9.298,6.21,.276,.072,false,slope)
     box(trim,k*3.04,5.3,end*9.348,6.21,.059,.062,true,slope)
   }
 }
 box(0xd7dad3,0,5.795,0,.22,.11,18.75)
 // Two inset shutters and a glazed pedestrian entry facing the bend.
 for(const u of [-5.72,-.99,3.72,5.72])box(cream,u,1.99,8.67,.36,5.02,.46)
 for(const u of [-3.36,1.36]){
   const floor=grade(u,d)-base+.14,top=3.97
   box(dark,u,1.92,8.526,4.39,4.57,.11)
   box(0x969f9d,u,(top+floor)/2,8.597,4.14,top-floor,.105)
   for(let j=1;j<29;j++)box(j>24?0x667575:0xb3bcb7,u,floor+j*(top-floor)/29,8.664,4.12,.031,.035,true)
   box(0x464f50,u,floor+.061,8.662,4.16,.117,.061)
   box(concrete,u,floor-.25,8.716,4.33,.50,.368)
   for(const k of [-1,1])box(0x546364,u+k*2.115,1.91,8.716,.12,4.48,.12,true)
 }
 box(dark,4.72,2.01,8.61,1.68,4.48,.2)
 box(0x54727c,4.72,2.44,8.722,1.36,3.14,.042)
 for(const y of [1.15,2.76,3.59])box(dark,4.72,y,8.765,1.42,.076,.052,true)
 box(0xb7b8ac,4.28,1.55,8.803,.035,.44,.066,true)
 box(concrete,4.72,.14,8.765,1.66,.54,.27)
 box(cream,0,4.63,8.71,11.8,.91,.38)
 box(trim,0,4.21,9.413,11.84,.13,1.36,false,0,.108)
 box(dark,0,4.075,10.07,11.88,.149,.08)
 for(const x of [-5.52,-.96,3.73,5.52])box(0x4a5050,x,3.93,9.4,.08,.07,1.28,true,0,-.26)
 for(const x of [-3.36,1.36]){
   box(dark,x,4.71,8.98,.42,.16,.21,true)
   box(0xefe6cb,x,4.695,9.09,.36,.115,.027,true)
 }
 instance(hall,geometry,mat,shell,true)
 const ribs=instance(hall,geometry,mat,fine,false)
 const contact=contactMesh(height)
 for(const sign of [-1,1]){
   contact.strip(X,Z,-w,w,d*sign,sign*.76,.58)
   contact.strip((v,u)=>X(u,v),(v,u)=>Z(u,v),-d,d,w*sign,sign*.75,.5)
 }
 const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
 shade.forceSinglePass=true
 contact.finish(root,shade)

 // Two strips of olives perpendicular to the village edge. Leave gaps
 // around the user's Liwan pin, nearby houses and the access tracks.
 const shadows=contactMesh(height),random=generator('south-olives')
 const trees=[],stems=[],crowns=[]
 const bark=new T.CylinderGeometry(.105,.18,1,7)
 for(const [startX,startZ,rows,count] of [[-86,312,3,9],[-52,328,3,14]]){
   for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
     const x=startX+row*6.13-i*.32+random()*.48
     const z=startZ+i*6.46+row*.37+random()*.54
     if(!onMap(geo,x,z,4)||habitat.blocked(x,z,3)||habitat.sanctuary(x,z,4)||
       habitat.clearance(x,z,4)<3||net.contact(x,z)||Math.hypot(x+37,z-310)<14)continue
     const y=height(x,z),h=3.25+random()*.87
     trees.push({x,z})
     target.position.set(x,y+h*.144,z);target.rotation.set(0,i,0);target.scale.set(1,h*.39,1);target.updateMatrix()
     stems.push([target.matrix.clone(),new T.Color(0x615341)])
     target.position.set(x,y-.06,z);target.rotation.y=random()*6.28;target.scale.set(h*1.14,h,h*1.14);target.updateMatrix()
     crowns.push([target.matrix.clone(),new T.Color(random()<.5?0xd3e3bd:0xc9d9b5)])
     shadows.shade(x,z,h*.64)
   }
 }
 if(trees.length){
   instance(grove,bark,mat,stems,false)
   instance(grove,habitat.foliage.olive,habitat.foliage.leaves,crowns,true)
   shadows.finish(grove,shade)
 }
 const touches=(x,z,r)=>z>=305-r&&z<=425+r&&x>=-95-r&&x<=-26+r&&
   trees.some(t=>(x-t.x)**2+(z-t.z)**2<r*r)
 habitat.reservePlanting((x,z,r)=>!hitsWall(x,z,r+.65)&&!touches(x,z,r+2.39))
 return {
   update(x,z){
     const dist=(x-cx)**2+(z-cz)**2
     root.visible=dist<525**2
     ribs.visible=dist<108**2
     grove.visible=(x+62)**2+(z-364)**2<360**2
   },
   blocked:(x,z,r=.45)=>hitsWall(x,z,r)||touches(x,z,r+.16),
   dispose(){
     root.removeFromParent()
     root.traverse(obj=>{
       if(obj instanceof T.InstancedMesh)obj.dispose()
       else if(obj instanceof T.Mesh)obj.geometry.dispose()
     })
     geometry.dispose();mat.dispose();bark.dispose();shade.dispose()
   }
 }
}
