import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {modelName} from './equipment.js'
import {subdivideRings} from './bikeSurfaces.js'

function print(mat,width,height,paint){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 paint(c.getContext('2d'))
 const map=new T.CanvasTexture(c)
 map.anisotropy=4
 map.colorSpace=T.SRGBColorSpace
 mat.addEventListener('dispose',()=>map.dispose())
 return map
}

// Combine static castings with similar finishes before rigging. Preserve the
// imported per-vertex occlusion and each casting's linear base color.
export function castings(parent,meshes){
 if(meshes.length<2)return
 const shapes=meshes.map(m=>{
   const g=m.geometry,colors=g.attributes.color,c=m.material.color
   const rgb=new Float32Array(colors.count*3),finish=new Uint8Array(colors.count*2)
   const rough=Math.round(255*m.material.roughness),metal=Math.round(255*m.material.metalness)
   for(let i=0;i<colors.count;i++){
     rgb[i*3]=colors.getX(i)*c.r
     rgb[i*3+1]=colors.getY(i)*c.g
     rgb[i*3+2]=colors.getZ(i)*c.b
     finish[2*i]=rough;finish[2*i+1]=metal
   }
   const copy=new T.BufferGeometry()
   copy.setIndex(g.index)
   for(const key of ['position','normal'])copy.setAttribute(key,g.attributes[key])
   copy.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   copy.setAttribute('casting',new T.BufferAttribute(finish,2,true))
   return copy
 })
 const geo=mergeGeometries(shapes)
 if(!geo)return
 // The engine, fork and frame keep their individual metal and roughness
 // factors even though they share one draw. Two normalized bytes per vertex.
 const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 casting; varying vec2 vCasting;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\nvCasting=casting;')
   shader.fragmentShader='varying vec2 vCasting;\n'+shader.fragmentShader.replace(
     '#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nroughnessFactor*=vCasting.x;metalnessFactor*=vCasting.y;')
 }
 mat.customProgramCacheKey=()=>'sandala-castings-1'
 const batch=new T.Mesh(geo,mat)
 batch.castShadow=batch.receiveShadow=true
 for(const m of meshes){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
 parent.add(batch)
}

// Slotted chain plates share one periodic roller texture. Wheel phase drives
// the complete loop, including the two half-turns around the sprockets.
export function finalDrive(group,rear,x,radius,length){
 const material=new T.MeshStandardMaterial({metalness:.71,roughness:.31,alphaTest:.45,side:T.DoubleSide})
 material.map=print(material,128,96,c=>{
   c.fillStyle='#292723';c.fillRect(0,15,128,66)
   const plate=c.createLinearGradient(0,0,0,96)
   for(const [t,v] of [[0,'#fff4b1'],[.24,'#cca164'],[.52,'#9a6936'],[.78,'#d6ac64'],[1,'#503621']])plate.addColorStop(t,v)
   c.fillStyle=plate;c.beginPath();c.roundRect(1,5,126,86,39);c.fill()
   for(const [r,v] of [[31,'#4b3627'],[26,'#fae5b2'],[22,'#6a6356'],[16,'#272526'],[9,'#acb1b9']]){
     c.fillStyle=v;c.beginPath();c.arc(64,48,r,0,Math.PI*2);c.fill()
   }
 })
 material.map.wrapS=T.RepeatWrapping
 const y=rear.position.y,dy=.435-y,r=.046
 const paths=[]
 for(let k=0;k<=22;k++){
   const theta=k*Math.PI/22
   paths.push([y+Math.cos(theta)*radius,Math.sin(theta)*radius])
 }
 for(let k=0;k<=12;k++){
   const theta=k*Math.PI/12
   paths.push([y+dy-Math.cos(theta)*r,-length-Math.sin(theta)*r])
 }
 paths.push(paths[0])
 const points=[],uv=[],idx=[]
 let d=0
 for(let i=0;i<paths.length;i++){
   const [h,z]=paths[i]
   if(i)d+=Math.hypot(h-paths[i-1][0],z-paths[i-1][1])
   const [py,pz]=paths[(i+paths.length-2)%(paths.length-1)]
   const [ny,nz]=paths[(i+1)%(paths.length-1)]
   const scale=.01/Math.hypot(ny-py,nz-pz)
   const dy=(nz-pz)*scale,dz=-(ny-py)*scale
   points.push(x,h-dy,z-dz,x,h+dy,z+dz,x+.016,h+dy,z+dz,x+.016,h-dy,z-dz)
   uv.push(d,0,d,1,d,0,d,1)
   if(i)for(let j=0;j<4;j++){
     const a=4*i+j,b=4*i+(j+1)%4
     idx.push(a-4,b-4,a,a,b-4,b)
   }
 }
 const repeats=Math.round(d/.021)
 for(let k=0;k<uv.length;k+=2)uv[k]*=repeats/d
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 const drive=new T.Mesh(geo,material)
 drive.userData.links=[{start:0,end:points.length/3,kind:'arm'}]
 drive.onBeforeRender=()=>{material.map.offset.x=(-rear.rotation.x*radius*repeats/d)%1}
 group.add(drive)
}

// Printed instrument surround. A permanent tachometer scale and model plate
// stay legible in the garage without reporting a speed that contradicts HUD.
export function instruments(g,spec,point,tilt=-.84){
 const mat=new T.MeshBasicMaterial({alphaTest:.5,toneMapped:false})
 mat.map=print(mat,512,256,c=>{
   c.fillStyle='#26303d';c.beginPath();c.roundRect(2,2,508,252,42);c.fill()
   c.fillStyle='#080e16';c.beginPath();c.roundRect(10,10,492,236,37);c.fill()
   c.fillStyle='#182834';c.beginPath();c.roundRect(32,29,448,197,24);c.fill()
   for(const x of [19,493])for(const y of [42,214]){
     c.fillStyle='#8899aa';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill()
   }
   c.beginPath();c.strokeStyle='#63afcd';c.lineWidth=3;c.moveTo(49,161);c.lineTo(140,77);c.lineTo(450,77);c.stroke()
   for(let i=0;i<43;i++){
     c.fillStyle=i>=35?'#ff512f':i>=26?'#f1b947':'#b3e2ea'
     c.fillRect(50+i*9.5,50+Math.max(0,9-i)*8.4,6,13+(i%5===0?9:0))
   }
   c.fillStyle='#ffffff';c.font='bold italic 51px Arial';c.textAlign='center'
   c.fillText(modelName(spec).toUpperCase(),288,150,322)
   c.fillStyle=spec.accent||'#83d6ff';c.font='bold 24px Arial'
   c.fillText(spec.brand.toUpperCase(),267,201,280)
 })
 const screen=new T.Mesh(new T.PlaneGeometry(.158,.079),mat)
 screen.position.set(...point);screen.rotation.x=tilt
 g.add(screen)
}

// A thin molded housing with optical ribs, a dark gasket and two nested
// chevrons. Its local +Z faces the chase camera. Brake gain remains live.
export function matrixTail(big,dirt){
 const mat=new T.MeshStandardMaterial({alphaTest:.5,roughness:.21,metalness:.06,
   side:T.DoubleSide,emissive:0xffdac5,emissiveIntensity:.87,vertexColors:true})
 mat.map=print(mat,512,160,c=>{
   c.lineJoin='round';c.lineCap='round'
   const housing=new Path2D('M4 15 Q5 4 23 6 L217 31 L295 31 L489 6 Q507 4 508 15 L480 92 L325 154 L187 154 L32 92 Z')
   c.fillStyle='#101015';c.fill(housing);c.clip(housing)
   const glass=c.createLinearGradient(0,0,0,160)
   for(const [t,v] of [[0,'#f4725a'],[.17,'#86070c'],[.64,'#280005'],[1,'#940309']])glass.addColorStop(t,v)
   c.fillStyle=glass;c.fillRect(11,11,490,138)
   for(let i=0;i<64;i++){
     c.fillStyle='#ff594826';c.fillRect(8*i+3,1,2,159)
   }
   for(const s of [-1,1]){
     c.save();c.translate(256,0);c.scale(s,1)
     const path=new Path2D('M14 116 L60 116 L201 68 L220 36 L45 63')
     c.strokeStyle='#ff1810';c.shadowColor='#ff0f05';c.shadowBlur=16;c.lineWidth=27;c.stroke(path)
     c.shadowBlur=0;c.lineWidth=8;c.strokeStyle='#ffd3b5';c.stroke(path)
     for(let i=0;i<7;i++){
       c.fillStyle='#ff7560';c.fillRect(14+i*19,86-i*3.5,11,7)
     }
     c.restore()
   }
 })
 const width=dirt?.095:big?.159:.192,h=dirt?.03:big?.063:.055
 const geo=new T.PlaneGeometry(width,h,12,1)
 const pos=geo.attributes.position
 // The dark moulded plastic can catch highlights independently of the
 // diodes. Existing brake controls drive their emission in every camera.
 geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(pos.count*3).fill(32),3,true))
 mat.emissiveMap=mat.map
 mat.onBeforeRender=()=>{mat.emissiveIntensity=.87*mat.color.r}
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i)/width
   pos.setZ(i,-x*x*.097-pos.getY(i)*.23)
 }
 const lens=new T.Mesh(geo,mat)
 lens.position.set(0,dirt?.974:big?.946:.917,dirt?.173:big?.186:.253)
 // The bezel seats the lens in the OEM tail cowl, including its lower
 // edge which would otherwise be visible edge-on in a showroom orbit.
 const pos3=[],tri=[]
 const loop=[[0,.35],[.46,.5],[.48,.37],[.40,-.07],[.16,-.46],[0,-.46],
   [-.16,-.46],[-.40,-.07],[-.48,.37],[-.46,.5]]
 const housing=subdivideRings(4,loop.length,(i,j)=>{
   const [x,y]=loop[j],scale=[1.04,1.12,1.14,.89][i]
   const d=[-.002,-.008,-.019,dirt?-.047:-.109][i]
   return [x*width*scale,y*h*scale+i*.002,d-x*x*.097-y*h*.23]
 })
 const n=housing.columns
 for(let i=0;i<housing.rows;i++){
   for(let j=0;j<n;j++){
     pos3.push(...housing.point(i,j))
     if(i){
       const a=i*n+j,b=i*n+(j+1)%n
       tri.push(a,b,a-n,a-n,b,b-n)
     }
   }
 }
 const bezel=new T.BufferGeometry()
 bezel.setAttribute('position',new T.Float32BufferAttribute(pos3,3))
 bezel.setIndex(tri);bezel.computeVertexNormals()
 lens.add(new T.Mesh(bezel,new T.MeshStandardMaterial({color:0x1a2028,roughness:.3,metalness:.28,side:T.DoubleSide})))
 return lens
}
