import * as T from 'three'
import {height,trail} from './data'
import {trailInstances} from './visibility.js'
import {gravel} from './roadcraft.js'
const {sin,cos,PI}=Math

export function terrain(scene,rand){
 // Fixed seed keeps the rocks, sand and vegetation stable from run to run.
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const c=canvas.getContext('2d'),img=c.createImageData(512,512)
 for(let i=0;i<img.data.length;i+=4){
   const n=190+rand()*50-rand()*55
   img.data.set([n,n,n,255],i)
 }
 c.putImageData(img,0,0)
 for(let j=0;j<3600;j++){
   const x=rand()*512,y=rand()*512,w=rand()**4*5+.1
   c.fillStyle=rand()>.5?'#714f3765':'#ffefd588'
   c.beginPath();c.ellipse(x,y,w,w*.54,rand()*6,0,2*PI);c.fill()
 }
 const sand=new T.CanvasTexture(canvas)
 sand.wrapS=sand.wrapT=T.RepeatWrapping
 sand.anisotropy=4
 const land=new T.PlaneGeometry(1600,2000,320,400)
 land.rotateX(-PI/2);land.translate(-110,0,-360)
 const {position,uv}=land.attributes,colors=[]
 for(let i=0;i<position.count;i++){
   const x=position.getX(i),z=position.getZ(i),elevation=height(x,z)
   const underFields=x> -850&&x<620&&z> -550&&z<570
   position.setY(i,elevation-(underFields?.24:0))
   uv.setXY(i,x/8,z/8)
   const variation=1+sin(x*.11+sin(z*.22))*cos(z*.12)*.071+rand()*.085
   const col=new T.Color(z< -570?0xb38866:0xdec493)
   colors.push(...col.multiplyScalar(variation).toArray())
 }
 land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 land.computeVertexNormals()
 const earth=new T.Mesh(land,new T.MeshStandardMaterial({map:sand,vertexColors:true}))
 earth.userData.patch=110
 earth.receiveShadow=true
 scene.add(earth)

 // Separate gravel bed follows the centre line and the actual mountain grade.
 const dirt=new T.PlaneGeometry(1,1,16,420)
 const width=17,dirtCol=[]
 for(let i=0;i<dirt.attributes.position.count;i++){
   const z=-550-1.5*Math.floor(i/width),k=i%width
   const flare=Math.min(1,(-550-z)/17)
   const offset=(k-8)*(.51+.86*flare),x=trail(z)+offset
   dirt.attributes.position.setXYZ(i,x,height(x,z)+.139,z)
   dirt.attributes.uv.setXY(i,k/16,z/13)
   const col=new T.Color(k===0||k===16?0xb78c67:k===6||k===10?0xc69769:0xdca873)
   dirtCol.push(...col.multiplyScalar(.85+rand()*.22).toArray())
 }
 dirt.setIndex([...dirt.index.array].reverse())
 dirt.computeVertexNormals()
 dirt.setAttribute('color',new T.Float32BufferAttribute(dirtCol,3))
 const ruts=gravel()
 const trailMesh=new T.Mesh(dirt,new T.MeshStandardMaterial({map:ruts,bumpMap:ruts,bumpScale:.018,vertexColors:true,side:T.DoubleSide}))
 trailMesh.userData.patch=84
 scene.add(trailMesh)

 // Layered sandstone ridges with rocky spurs beyond the playable boundary.
 for(let row=0;row<3;row++){
   const geometry=new T.PlaneGeometry(1,1,320,12),col=[]
   for(let i=0;i<geometry.attributes.position.count;i++){
     const a=2*PI*(i%321)/320,t=Math.floor(i/321)/12
     const r=891+row*93+t*174+15*sin(a*11)+rand()*7
     const x=cos(a)*r,z=sin(a)*r
     const profile=46+15*sin(7*a+row*2)+18*cos(13*a+row)+7*sin(a*31)+4*cos(a*87)
     const cliff=(profile+row*19)*(1-(1-t)**1.5)+rand()*7-14
     geometry.attributes.position.setXYZ(i,x,cliff+height(x,z),z)
     geometry.attributes.uv.setXY(i,x*.05,cliff*.07)
     const tone=new T.Color(0x916451).multiplyScalar(.73+rand()*.24+Math.sin(cliff*.42)*.11)
     col.push(...tone.toArray())
   }
   geometry.computeVertexNormals()
   geometry.setAttribute('color',new T.Float32BufferAttribute(col,3))
   scene.add(new T.Mesh(geometry,new T.MeshStandardMaterial({map:sand,vertexColors:true,side:T.DoubleSide,flatShading:true})))
 }
 const scratch=new T.Object3D(),updates=[]
 function scatter(geo,count,fn,rock=false){
   const cluster=new T.InstancedMesh(geo,new T.MeshStandardMaterial({flatShading:!rock,roughness:.94,map:rock?sand:null}),count)
   for(let i=0;i<count;i++){
     const [x,z,a,h,b,tone]=fn(i)
     scratch.position.set(x,height(x,z),z)
     scratch.scale.set(a,h,b);scratch.rotation.set(rand()*.25,rand()*PI,rand()*.19)
     scratch.updateMatrix()
     cluster.setMatrixAt(i,scratch.matrix);cluster.setColorAt(i,new T.Color(tone))
   }
   if(count>=900){
     const tier=trailInstances(cluster,new T.IcosahedronGeometry(1,rock?1:0),rock?90:58,rock?640:270)
     updates.push(tier.refresh);scene.add(tier.secondary)
   }
   scene.add(cluster)
 }
 const stone=new T.IcosahedronGeometry(1,3)
 const verts=stone.attributes.position
 for(let i=0;i<verts.count;i++){
   const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i)
   const noise=1+.16*sin(4*x+z)*sin(6*y+z)+.065*cos(11*z+2*y)
   verts.setXYZ(i,x*noise,(y-.15*x)*noise,z*noise)
 }
 stone.computeVertexNormals()
 scatter(stone,900,i=>{
   const z=-562-rand()*620,side=i%2?1:-1
   const d=13+rand()**2*125,x=trail(z)+side*d
   const size=Math.min((d-10)*.37,.25+rand()**3*7)
   return [x,z,size,size*(.48+rand()),size*.95,i%4?0x916144:0xb18d6b]
 },true)
 scatter(new T.IcosahedronGeometry(1,1),1800,i=>{
   const z=-561-rand()*590,side=i%2?1:-1
   const x=trail(z)+side*(10.8+rand()**2*97),r=.1+.61*rand()
   return [x,z,r,r*.76,r*.89,i%2?0x777744:0x888949]
 })
 scatter(new T.CylinderGeometry(.08,.1,2.2,8),220,i=>{
   const z=-560-i*2.64
   return [trail(z)+(i%2?11.2:-11.2),z,1,1,1,i%3?0xfce9c2:0xcd4c23]
 })
 return (x,z,level)=>{for(const refresh of updates)refresh(x,z,level)}
}
