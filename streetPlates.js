import * as T from 'three'
import {onLine} from './wayfinding.js'

// Two-sided name plates. Their roadside placement is illustrative. Both
// directions share one small texture and one draw call for the lettering.
export function streetPlates(scene,geo,height,net,busy){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=512
 const c=canvas.getContext('2d')
 const stands=[],vertices=[],uv=[],index=[]
 const streets=geo.village.streets
 for(const [i,s] of streets.entries()){
   const u=(i%4)*512,v=Math.floor(i/4)*168
   c.save();c.translate(u,v)
   c.fillStyle='#102d4c';c.fillRect(0,0,512,168)
   c.fillStyle='#085688';c.strokeStyle='#f6f7ec';c.lineWidth=5
   c.beginPath();c.roundRect(8,8,496,152,11);c.fill();c.stroke()
   c.fillStyle='#ffffff';c.textAlign='center'
   c.font='bold 64px Arial';c.direction='rtl';c.fillText(s.ar,256,81,442)
   c.direction='ltr';c.font='bold 40px Arial';c.fillText(s.en,256,137,452)
   for(const x of [23,489]){
     c.fillStyle='#b6c8d0';c.beginPath();c.arc(x,84,5,0,Math.PI*2);c.fill()
   }
   c.restore()
   for(const reverse of [false,true]){
     for(const d of [12,17,24,9,32,42,53,68,85]){
       if(d>s.meters*.48)break
       const p=onLine(s.points,reverse?s.meters-d:d)
       const a=p.a+(reverse?Math.PI:0)
       const r=net.project(p.x,p.z).edge.r+1.4
       const dx=Math.cos(a),dz=-Math.sin(a)
       const x=p.x+dx*r,z=p.z+dz*r
       if(busy(x,z,1.06)||stands.some(q=>Math.hypot(x-q.x,z-q.z)<6))continue
       if([-1,0,1].some(t=>net.contact(x+dx*t,z+dz*t)))continue
       const y=height(x,z)
       stands.push({x,y,z,a})
       for(const side of [1,-1]){
         const n=vertices.length/3
         for(const [k,l] of [[-1,0],[1,0],[1,1],[-1,1]]){
           vertices.push(x+side*(dx*k-dz*.046),y+2.18+l*.65,z+side*(dz*k+dx*.046))
           uv.push((u+(k===1?509:3))/2048,1-(v+(l?3:165))/512)
         }
         index.push(n,n+1,n+2,n,n+2,n+3)
       }
       break
     }
   }
 }
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
 const labels=new T.Mesh(g,new T.MeshBasicMaterial({map:tex}))
 const metal=new T.MeshStandardMaterial({color:0x929a9d,metalness:.46,roughness:.56})
 const frame=new T.InstancedMesh(new T.BoxGeometry(),metal,stands.length*2)
 const obj=new T.Object3D()
 for(const [j,q] of stands.entries()){
   obj.rotation.y=q.a;obj.position.set(q.x,q.y+1.21,q.z)
   obj.scale.set(.076,2.58,.072);obj.updateMatrix();frame.setMatrixAt(j*2,obj.matrix)
   obj.position.y=q.y+2.505;obj.scale.set(2.012,.66,.084)
   obj.updateMatrix();frame.setMatrixAt(j*2+1,obj.matrix)
 }
 scene.add(frame,labels)
 return {
   blocked:(x,z,r=.42)=>stands.some(s=>(x-s.x)**2+(z-s.z)**2<(r+.05)**2),
   dispose(){
     scene.remove(frame,labels)
     frame.dispose();frame.geometry.dispose();metal.dispose()
     labels.geometry.dispose();labels.material.dispose();tex.dispose()
   }
 }
}
