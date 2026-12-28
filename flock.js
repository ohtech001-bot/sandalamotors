import * as T from 'three'

const {cos,sin,PI}=Math
const count=7

// A white stork faces -Z, wings spread along X. Groom the vanes once in
// metres, including a ridge along each shaft. There are no alpha cards.
function plumage(fine){
 const positions=[],colors=[],sides=[],indices=[]
 const chalk=0xe5dfcf,ivory=0xfff9e9,ash=0xb5b5ae,ink=0x282b34,slate=0x454958
 const tint=new T.Color()
 function point(x,y,z,color,side=0){
   positions.push(x,y,z)
   const c=tint.setHex(color)
   colors.push(c.r,c.g,c.b)
   sides.push(side)
   return sides.length-1
 }
 function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}

 // Cross sections from bill to rump. The rings also form the trailing legs.
 function loft(sections,x,n){
   let previous
   for(const [z,y,r,h,color] of sections){
     const base=sides.length
     for(let i=0;i<n;i++){
       const angle=2*PI*i/n
       point(x+r*cos(angle),y+h*sin(angle),z,color)
       const j=(i+1)%n
       if(previous!=null)quad(previous+i,previous+j,base+j,base+i)
     }
     previous=base
   }
 }
 loft([[-.74,.094,.001,.001,0xaf442c],[-.54,.096,.022,.019,0xdb6944],
       [-.53,.1,.03,.031,chalk],[-.49,.107,.049,.051,ivory],[-.44,.1,.035,.034,chalk],
       [-.26,.085,.038,.04,chalk],[-.115,.024,.085,.086,ivory],
       [.024,.002,.106,.098,chalk],[.18,.012,.08,.073,chalk],[.31,.02,.012,.012,ash]],0,fine?9:5)
 for(const s of [-1,1])loft([[.123,-.046,.014,.013,0xb24b2a],[.52,-.037,.007,.007,0xc76548],
   [.595,-.05,.002,.002,0x962f21]],.035*s,3)
 if(fine)for(const s of [-1,1]){
   const a=point(.031*s,.101,-.53,ink)
   point(.049*s,.122,-.497,ink)
   point(.049*s,.111,-.464,ink)
   point(.05*s,.101,-.497,ink)
   point(.052*s,.112,-.497,0x100f0c)
   for(let i=0;i<4;i++)indices.push(a+i,a+4,a+(i+1)%4)
 }

 // Each guide lays a pair of unequal vanes out perpendicular to its shaft.
 // Adjacent feathers overlap at the root, separating at the outer fingers.
 function vane(side,x,y,z,u,v,w,width,color,edge,primary=false){
   const dx=u-x,dz=w-z,scale=width/Math.hypot(dx,dz),a=dz*scale,b=-dx*scale
   const sign=side||1
   function vertex(t,f,r,col){
     return point(sign*(x+t*dx+f*a),y+(v-y)*t+r,z+t*dz+f*b,col,side)
   }
   const base=vertex(0,0,0,color)
   const left=vertex(.29,-.87,0,edge),right=vertex(.29,1.13,0,color)
   const tip=vertex(1,0,0,edge)
   if(!fine){
     indices.push(base,left,right,left,tip,right)
     return
   }
   const shaft=vertex(.29,0,.008,color)
   const reach=primary?.8:.918
   const l=vertex(reach,-.62,.003,edge),r=vertex(reach,.77,.003,color),m=vertex(reach,0,.009,color)
   indices.push(base,left,shaft,base,shaft,right)
   quad(left,l,m,shaft);quad(shaft,m,r,right)
   if(primary){
     quad(l,vertex(.964,-.32,.002,edge),tip,m)
     quad(m,tip,vertex(.945,.48,.002,color),r)
   }else indices.push(l,tip,m,m,tip,r)
 }
 const fan=fine?7:3
 for(let i=0;i<fan;i++){
   const t=i/(fan-1)-.5
   vane(0,.08*t,.031,.13,.21*t,.003+.014*cos(PI*t),.372-.062*t*t,.22/fan,chalk,ash)
 }
 for(const s of [-1,1]){
   // Cambered leading edge and coverts, attached continuously at the shoulder.
   const steps=fine?9:5
   for(let i=0;i<=steps;i++){
     const t=i/steps,x=s*(.045+.676*t),z=-.10-.072*sin(2.4*t),y=.03+.013*sin(PI*t)
     const p=point(x,y-.019,z,chalk,s)
     point(x,y+.022,z+.081,ivory,s)
     point(x,y-.003,z+.223-.112*t,ash,s)
     if(i){quad(p-3,p-2,p+1,p);quad(p-2,p-1,p+2,p+1)}
   }
   // Inner secondaries, black outer flight feathers and a shorter ivory row.
   const inner=fine?12:6
   for(let i=0;i<inner;i++){
     const t=i/(inner-1),x=.078+.47*t
     vane(s,x,.014+t*.012,-.062,.083+.59*t,-.023+.019*t,.275+.045*sin(PI*t),.68/inner,ink,slate)
     if(fine)vane(s,x,.043-t*.01,-.086,.084+.59*t,.018,.148+.021*sin(PI*t),.05,chalk,ash)
   }
   const outer=fine?9:6
   for(let i=0;i<outer;i++){
     const t=i/(outer-1)
     vane(s,.475+.152*t,.018+.011*t,-.048-.087*t,
       .635+.43*sin(1.85*t),.014+.071*t,.267-.453*t**1.36,.55/outer,t>.74?ink:slate,ink,true)
   }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setAttribute('wingSide',new T.Float32BufferAttribute(sides,1))
 geometry.setAttribute('stroke',new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}

// The two rotations are evaluated once per bird. The wrist lags the
// shoulder on the upstroke. Bend normals as well as the feather positions.
function feathers(shader){
 shader.vertexShader='attribute vec4 stroke;\nattribute float wingSide;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     float wristWeight=smoothstep(.43,.59,abs(position.x));
     mat2 shoulder=mat2(stroke.x,wingSide*stroke.y,-wingSide*stroke.y,stroke.x);
     vec2 fold=normalize(mix(vec2(1.,0.),stroke.zw,wristWeight));
     mat2 wrist=mat2(fold.x,wingSide*fold.y,-wingSide*fold.y,fold.x);
     if(wingSide!=0.) objectNormal.xy=shoulder*wrist*objectNormal.xy;
   `)
   .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(wingSide!=0.){
       vec2 hinge=vec2(.51*wingSide,.024);
       vec2 root=vec2(.058*wingSide,.022);
       transformed.xy=shoulder*(wrist*(position.xy-hinge)+hinge-root)+root;
     }
   `)
}

export function createFlock(parent,height){
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=feathers
 const levels=[false,true].map(fine=>{
   const mesh=new T.InstancedMesh(plumage(fine),material,count)
   mesh.name=fine?'Storks · primaries and coverts':'Storks · distant'
   mesh.visible=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   // All seven fly inside a fixed radius about a shared roost.
   mesh.boundingSphere=new T.Sphere(new T.Vector3(),83)
   parent.add(mesh)
   return mesh
 })
 const pose=new T.Object3D(),roll=new T.Quaternion(),along=new T.Vector3(0,0,-1)
 let cx=Infinity,cz=0,cy=0,start=0,heading=0
 function update(p,time,options){
   const day=options.sun?options.sun.y>0:options.hour>5&&options.hour<19
   if(!day||options.weather==='storm'||options.conditions?.kind==='storm'){
     for(const mesh of levels)mesh.visible=false
     return
   }
   // Stable world-space orbit. A new flock appears only after a jump or
   // when the previous birds have receded into the distance.
   const t=options.reduceMotion?0:time
   let distance=Math.hypot(p.x-cx,p.z-cz)
   if(distance>235||t<start){
     cx=p.x;cz=p.z;heading=p.a;start=t;distance=0
     let ground=height(cx,cz)
     for(let i=0;i<8;i++)ground=Math.max(ground,height(cx+64*cos(i*PI/4),cz+64*sin(i*PI/4)))
     cy=ground+17.5
     for(const mesh of levels){
       mesh.position.set(cx,cy,cz)
       mesh.rotation.y=heading
     }
   }
   const fine=options.graphics>0&&distance<115
   levels[0].visible=!fine;levels[1].visible=fine
   const mesh=levels[+fine],stroke=mesh.geometry.attributes.stroke
   mesh.count=options.graphics===0?4:count
   const sec=t-start
   for(let i=0;i<mesh.count;i++){
     const offset=i%2?i:-i,phase=sec*.17-.24-i*.055
     const rx=48+offset*1.75,rz=60+offset*1.75,x=rx*sin(phase),z=-rz*cos(phase)
     const rise=phase*2+i*.61,dx=rx*cos(phase),dz=rz*sin(phase)
     const lift=1.42*sin(rise)+.37*offset
     pose.position.set(x,lift,z)
     // Object3D.lookAt aims +Z. Point the tail against the flight tangent.
     pose.lookAt(x-dx,lift-2.84*cos(rise),z-dz)
     const bank=Math.atan(.17*.17*rx*rz/(9.81*Math.hypot(dx,dz)))
     pose.quaternion.multiply(roll.setFromAxisAngle(along,bank+.035*sin(rise)))
     pose.scale.setScalar(.964+.071*sin(i*4))
     pose.updateMatrix()
     mesh.setMatrixAt(i,pose.matrix)
     const beat=sec*(13.3+.35*sin(i))+i*1.72
     const power=options.reduceMotion?0:T.MathUtils.smoothstep(cos(sec*1.39+i*.78),-.34,.82)
     const a=.09+.56*power*sin(beat),b=-.13+.42*power*sin(beat-1.4)
     stroke.setXYZW(i,cos(a),sin(a),cos(b),sin(b))
   }
   mesh.instanceMatrix.needsUpdate=stroke.needsUpdate=true
 }
 // The owning wayside disposes all instance buffers, meshes and materials.
 return update
}
