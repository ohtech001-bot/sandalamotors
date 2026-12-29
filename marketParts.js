// Small indexed modelling toolkit for the cycle frames and automotive interiors.
// Bake all constant details of each mechanism into one vertex-coloured draw.
import * as T from 'three'

const up=new T.Vector3(0,1,0)
const half=Math.PI/2
const pow=(x,e)=>Math.sign(x)*Math.abs(x)**e
export const rubber=0x191c20,alloy=0x9da5ae,black=0x0e1014,trim=0x292e36,ice=0xd4e3e9
export const pair=[-1,1]
export class Parts{
 positions=[]
 colors=[]
 triangles=[]
 add(geometry,ink,x,y,z,rotation=null){
   if(rotation)geometry.applyQuaternion(rotation)
   geometry.translate(x,y,z)
   const offset=this.positions.length/3,color=new T.Color(ink)
   const {position}=geometry.attributes
   for(let i=0;i<position.count;i++){
     this.positions.push(position.getX(i),position.getY(i),position.getZ(i))
     this.colors.push(color.r,color.g,color.b)
   }
   for(const k of geometry.index.array)this.triangles.push(offset+k)
   geometry.dispose()
 }
 pipe(ink,a,b,r,end=r,n=9){
   const v=new T.Vector3(...b).sub(new T.Vector3(...a)),length=v.length()
   if(length<.00001)return
   const q=new T.Quaternion().setFromUnitVectors(up,v.normalize())
   this.add(new T.CylinderGeometry(end,r,length,n),ink,...a.map((x,i)=>(x+b[i])*.5),q)
 }
 line(ink,points,r,n=7){
   for(let i=1;i<points.length;i++)this.pipe(ink,points[i-1],points[i],r,r,n)
 }
 // Superellipsoids with broad, softly radiused faces for seat cushions etc.
 pad(ink,[x,y,z],w,h,d,tilt=0,e=.34,n=16){
   const g=new T.SphereGeometry(1,n,10),p=g.attributes.position
   for(let i=0;i<p.count;i++)p.setXYZ(i,w*pow(p.getX(i),e),h*pow(p.getY(i),e),d*pow(p.getZ(i),e))
   this.add(g.rotateX(tilt),ink,x,y,z)
 }
 ring(ink,[x,y,z],r,tube,axis='x',n=36){
   const g=new T.TorusGeometry(r,tube,8,n)
   if(axis==='x')g.rotateY(half)
   this.add(g,ink,x,y,z)
 }
 finish(parent,name,options={}){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
   geometry.setIndex(this.triangles)
   geometry.computeVertexNormals()
   const m=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.22,...options}))
   m.name=name
   m.castShadow=true
   parent.add(m)
   return m
 }
}
