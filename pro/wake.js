import * as T from 'three'

const {max,min,exp,abs,PI,hypot,atan2}=Math
// Kinetic energy goes into the brake discs and leaves with the airflow. Hard
// braking makes them glow. Spray, smoke and sparks belong to roadWake.js.
export function createBrakes(){
 let owner=null,discs=null,last=0,heat=0
 function release(){
   if(!discs)return
   for(const o of discs.rings){o.geometry.dispose();o.removeFromParent()}
   discs.paint.dispose();discs=null
 }
 // Rings share the wheel transform, so they turn and steer with it.
 function fit(model){
   release();owner=model
   if(!model?.wheels)return
   const paint=new T.MeshBasicMaterial({color:0,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),rings=[]
   model.wheels.forEach((wheel,i)=>{
     const r=(wheel.userData.radius||.3)*(i?.5:.38),shape=new T.RingGeometry(r*.74,r,40).rotateY(PI/2)
     for(const s of i?[-1,1]:[1]){
       const ring=new T.Mesh(shape,paint)
       ring.name='Brake heat';ring.visible=false;ring.position.x=s*(i?.078:.085);wheel.add(ring);rings.push(ring)
     }
   })
   discs={paint,rings}
 }
 return {
   get heat(){return heat},
   update(p,dt,model){
     if(model!==owner)fit(model)
     const v=abs(p.v),slow=max(0,(last-v)/max(dt,.004));last=v
     heat=min(1,heat+(slow>2.5&&slow<30?slow*v*dt*.0034:0))*exp(-dt*(.13+v*.006))
     if(!discs)return
     const h=max(0,heat-.3)/.7
     for(const o of discs.rings)o.visible=h>.01
     discs.paint.color.setRGB(h*1.7,h*h*.3,h*h*h*.03)
   },
   // The model is rebuilt after a visit to the garage.
   release(){release();owner=null},dispose(){release()}
 }
}
// Speed humps of the village in the form missions and sounds use.
export const bumpsFrom=humps=>humps.map(h=>({x:h.x,z:h.z,a:atan2(-h.dx,-h.dz)}))
export const onBump=(bumps,x,z,r=1.6)=>bumps.find(b=>hypot(b.x-x,b.z-z)<r)
