import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Millimetres in the close-up. The screen's visible width is 70 mm.
// One orthographic overlay follows the DOM rectangle without reserving
// any part of the village renderer or changing its exposure.
const {PI,cos,sin}=Math
const v=(...xyz)=>new T.Vector3(...xyz)
const ease=(lo,hi,x)=>T.MathUtils.smootherstep(x,lo,hi)
const clamp=T.MathUtils.clamp
const lerp=T.MathUtils.lerp
const front=v(0,0,1),up=v(0,1,0)
const ink=0x10151b,edge=0x414854,coal=0x242831,hide=0x30343d,accent=0xf3913b
function mesh(root,geometry,material){
 const m=new T.Mesh(geometry,material)
 root.add(m)
 return m
}
function disposeTree(root){
 const resources=new Set()
 root.traverse(o=>{
   if(o.geometry)resources.add(o.geometry)
   if(o.material){
     resources.add(o.material)
     for(const k of ['map','bumpMap','matcap'])if(o.material[k])resources.add(o.material[k])
   }
 })
 resources.forEach(r=>r.dispose())
 root.clear()
}

// Circle of intersection for a two-bone chain. The pole keeps the elbow
// outside the body and the middle knuckles behind the phone's rear shell.
function joint(base,tip,pole,a,b){
 const axis=tip.clone().sub(base)
 const span=clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
 axis.normalize()
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize()
 const along=(a*a-b*b+span*span)/(2*span)
 return base.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
}

// Merge embroidered panels and stitching with the underlying leather.
function batch(){
 const parts=[]
 function add(g,color,x=0,y=0,z=0){
   if(!g.index)throw Error('Indexed parts required')
   if(x||y||z)g.translate(x,y,z)
   const c=new T.Color(color),n=g.attributes.position.count
   const tint=new Float32Array(n*3)
   for(let i=0;i<n;i++)c.toArray(tint,i*3)
   g.setAttribute('color',new T.BufferAttribute(tint,3))
   parts.push(g)
   return g
 }
 function seam(points,color,radius=.37,steps=points.length*2){
   const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,radius,5,false)
   add(g,color)
 }
 function finish(parent,material){
   const geo=mergeGeometries(parts)
   for(const p of parts)p.dispose()
   return mesh(parent,geo,material)
 }
 return {add,seam,finish}
}

// Closed, beveled continuous profile. A separate strip of polished steel
// on each side catches a different soft box during pocket rotation.
function caseBand(w,h,r,rows){
 const points=[],uv=[],indices=[],step=12,n=4*(step+1)
 for(const [i,[z,out]] of rows.entries()){
   for(let corner=0;corner<4;corner++){
     const right=corner===0||corner===3,above=corner<2
     const cx=(right?1:-1)*(w/2-r),cy=(above?1:-1)*(h/2-r)
     for(let j=0;j<=step;j++){
       const angle=(corner+j/step)*PI/2,k=points.length/3
       const x=cx+(r+out)*cos(angle),y=cy+(r+out)*sin(angle)
       points.push(x,y,z)
       uv.push(x/w+.5,y/h+.5)
       const next=(k+1)%n+i*n
       if(i)indices.push(k-n,next-n,k,k,next-n,next)
     }
   }
 }
 const end=points.length/3
 for(let j=1;j<n-1;j++)indices.push(end-n,end-n+j,end-n+j+1,0,j+1,j)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

function reflection(){
 // A small generated specular lookup, so no HDR decode, scene copy or
 // cube-map render is necessary for the reflective metal and camera ring.
 const n=128,px=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i/n-.5,y=j/n-.5,phase=x-.42*y
   const dist=(p,b,w)=>Math.exp(-(((p-b)/w)**2))
   const a=62+150*dist(phase,-.17,.115)+98*dist(phase,.23,.055)+104*dist(y,.28,.057)-47*dist(phase,.015,.062)
   const warm=dist(phase,.43,.062)*144
   px.set([Math.min(255,a*.94+warm),Math.min(255,a+warm*.76),Math.min(255,a*1.11+warm*.5),255],4*(j*n+i))
 }
 const tex=new T.DataTexture(px,n,n)
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 return new T.MeshMatcapMaterial({matcap:tex,vertexColors:true})
}
function handset(h){
 const g=new T.Group()
 const steel=batch(),black=batch(),shiny=batch()
 const alloy=0xd4dbe3
 steel.add(caseBand(70,h,7.35,[[-8.2,.9],[-7.96,1.82],[-7.44,2.34],[-6.8,2.54],
   [-2.02,2.54],[-1.37,2.4],[-.94,2.09],[-.82,1.81]]),alloy)
 black.add(caseBand(70,h,7.35,[[-.91,1.92],[-.67,2.02],[-.51,2.04],[-.31,1.98],[-.06,1.62],[0,1.42]]),0x090e18)
 const glass=new T.ShaderMaterial({
   vertexShader:`varying vec2 st;varying vec3 N;
   void main(){st=uv;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;varying vec3 N;
   void main(){
    float edge=st.x*.38+st.y-N.x*.8;
    vec3 sky=mix(vec3(.015,.023,.032),vec3(.065,.088,.122),st.y);
    vec3 light=sky+.112*smoothstep(.67,.683,edge)+.086*smoothstep(1.06,1.08,edge);
    gl_FragColor=vec4(light,1.);
   }`
 })
 mesh(g,caseBand(70,h,7.35,[[.01,.3],[.054,.21],[.08,.01]]),glass)
 for(const [side,y,size] of [[1,14,15],[-1,29,10],[-1,16,10],[-1,45,5.4]]){
   const cap=(d,w)=>caseBand(d,size,d*.48,[[0,.17],[w*.72,.14],[w,0]]).rotateY(side*PI/2)
   black.add(cap(2.91,.57),0x080b0e,side*37.36,y,-4.22)
   steel.add(cap(2.46,.48),side>0?0xf7b061:alloy,side*37.79,y,-4.22)
 }
 for(const side of [-1,1])for(const y of [-h*.398,h*.398]){
   black.add(new T.BoxGeometry(.145,.8,5.6),0x202530,side*37.49,y,-4.22)
 }
 // Physical iris and earpiece are in the top bezel so that even the camera
 // app can use the entire active display.
 const top=h/2+.91
 const disc=(r,depth)=>new T.CylinderGeometry(r,r,depth,28).rotateX(PI/2)
 steel.add(disc(.94,.14),0x9baebe,8.6,top,.08)
 shiny.add(disc(.79,.17),0x0c1322,8.6,top,.093)
 shiny.add(disc(.49,.18),0x538ccf,8.6,top,.12)
 shiny.add(disc(.28,.19),0x05080c,8.6,top,.14)
 steel.add(disc(.116,.19),0xffffff,8.4,top+.2,.16)
 black.add(caseBand(12,.75,.36,[[0,0],[.13,0]]),0x131b22,0,top,.05)
 for(let j=0;j<24;j++)steel.add(new T.BoxGeometry(.165,.39,.11),0x758695,-5.45+j*.47,top,.16)
 steel.finish(g,reflection())
 black.finish(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.31}))
 shiny.finish(g,new T.MeshBasicMaterial({vertexColors:true}))
 return g
}

// Sweep an asymmetric series of leather cross sections along a phalanx,
// palm or sleeve. Keep UV distance in millimetres to preserve grain size.
function loft(b,ink,path,width,depth,normal,steps=24,segments=20){
 const curve=new T.CatmullRomCurve3(path)
 const samples=curve.getPoints(steps)
 const frames=[],pos=[],uv=[],idx=[]
 const n=normal.clone()
 let distance=0
 const sample=(series,t)=>{
   const a=t*(series.length-1),i=Math.min(series.length-2,Math.floor(a))
   return lerp(series[i],series[i+1],a-i)
 }
 function around(i,a,out=0){
   const {right,forward,w,d}=frames[i]
   return samples[i].clone().addScaledVector(forward,(d+out)*cos(a)).addScaledVector(right,(w+out)*sin(a))
 }
 for(let i=0;i<=steps;i++){
   const axis=curve.getTangent(i/steps)
   n.addScaledVector(axis,-axis.dot(n)).normalize()
   const w=sample(width,i/steps),d=sample(depth,i/steps)
   frames.push({forward:n.clone(),right:axis.clone().cross(n),w,d})
   if(i)distance+=samples[i].distanceTo(samples[i-1])
   for(let j=0;j<=segments;j++){
     const a=j*2*PI/segments,k=pos.length/3,l=k-segments-1
     pos.push(...around(i,a).toArray())
     uv.push(a*width[1]/18,distance/18)
     if(i&&j)idx.push(l-1,l,k-1,k-1,l,k)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 // The duplicate seam vertex has a different UV but shares the same normal.
 const normals=g.attributes.normal
 for(let i=0;i<=steps;i++){
   const j=i*(segments+1),k=j+segments
   const a=v().fromBufferAttribute(normals,j).add(v().fromBufferAttribute(normals,k)).normalize()
   normals.setXYZ(j,...a.toArray());normals.setXYZ(k,...a.toArray())
 }
 b.add(g,ink)
 const band=(i,col,r=.42)=>b.seam(Array.from({length:17},(_,j)=>around(i,j*PI/8)),col,r,22)
 const along=(a,start,end,col,r=.36)=>b.seam(samples.slice(start,end+1).map((_,i)=>around(i+start,a,.12)),col,r)
 return {around,band,along}
}
function leather(){
 const n=128,texels=new Uint8Array(n*n)
 let seed=43
 for(let i=0;i<texels.length;i++){
   seed=(seed*16807)%2147483647
   texels[i]=seed%255
 }
 const bump=new T.DataTexture(texels,n,n,T.RedFormat)
 bump.wrapS=bump.wrapT=T.RepeatWrapping
 bump.magFilter=T.LinearFilter;bump.minFilter=T.LinearMipmapLinearFilter
 bump.generateMipmaps=true;bump.needsUpdate=true
 return new T.MeshStandardMaterial({vertexColors:true,bumpMap:bump,bumpScale:.19,roughness:.63,metalness:.07})
}
const wrist=v(36,-84,-26)
function glove(){
 const root=new T.Group(),part=batch()
 // Finger bases, target contacts and bend poles vary along the bevel.
 // The index finger sits clear of the volume keys.
 const palm=loft(part,coal,[wrist.clone().add(v(7,-13,1)),wrist,v(24,-59,-29),v(16,-29,-30),v(11,-11,-26),v(7,9,-24),v(8,21,-22)],
   [27,32,40,38,35,28,.5],[19,21,23,21,17,13,.5],front)
 palm.along(.88,4,19,edge,.74)
 palm.along(-.83,6,17,ink,1.4)
 for(const [i,[y,wrap,r,angle]] of [[9,-44,9.7,3.4],[-9,-46.5,10,1.9],[-28,-45,9.4,-.7],[-45,-41.6,8.1,-3.8]].entries()){
   const base=v(i===3?2:-9,y-9,-26)
   const contact=v(wrap,y,-10)
   const knuckle=joint(base,contact,v(-1,.21,-.56),i===3?32:28+i*1.25,21)
   const line=[base,knuckle,contact,v(wrap+.45,y+angle*.4,-2.8),v(wrap+3,y+angle,2.1),v(-32,y+angle*1.2,3.3)]
   const finger=loft(part,hide,line,[r*.83,r,r*.98,r*.93,r*.87,r*.84,r*.88,r*.97,r*.92,r*.87,.32],
     [r*.92,r,r*.98,r*.9,r*.86,r*.87,r*.88,r*.89,r*.77,r*.62,.26],up,40)
   finger.band(16,ink,.55)
   finger.band(17,edge,.36)
   finger.band(21,ink,.55)
   finger.band(22,ink,.43)
   finger.along(.93,11,38,edge,.39)
   finger.along(1.03,11,38,ink,.27)
   finger.along(2.42,12,38,ink,.5)
   // Curved flex grooves continue around the finger instead of floating
   // above the tip when the handset rotates out of the pocket.
   for(const j of [24,26,28])part.seam([finger.around(j,2.34),finger.around(j+1,1.77,.24),finger.around(j,1.14)],ink,.34)
 }
 const thumbRoot=v(31,-56,-29),thumbTip=v(44,3,5.8)
 const middle=joint(thumbRoot,thumbTip,v(1.3,-.33,-.18),39,36)
 const thumb=loft(part,hide,[thumbRoot,middle,v(48,-8,2),thumbTip,v(42,9.2,7)],
   [19,17,15,13,11.8,11,10,9.3,7.1,5.4,.35],[18,17,15,13.2,12,11,10,9,7.8,5,.45],v(.65,0,.95),40,26)
 thumb.band(21,ink,.5)
 thumb.band(22,edge,.5)
 thumb.band(24,ink,.5)
 thumb.along(-.57,6,35,ink,.7)
 thumb.along(.46,7,35,edge,.36)
 thumb.along(.56,8,24,accent,.48)
 for(let i=10;i<18;i+=2)part.seam([thumb.around(i,-.4),thumb.around(i,0,.15),thumb.around(i,.4)],ink,.36)
 // Reinforced wrist, accent piping and double stitched closure.
 const cuff=loft(part,ink,[v(60,-119,-18),v(46,-94,-23),v(40,-84,-26),v(33,-73,-26)],
   [41,39,37,37],[30,28,27,24],front)
 cuff.band(4,edge,.55)
 cuff.band(13,accent,1.84)
 cuff.band(17,0xbeb9ad,.91)
 cuff.band(21,ink,1.3)
 part.finish(root,leather())
 return root
}

function sleeve(root,upper){
 const b=batch(),from=v(0,0,0),tip=v(0,upper?272:257,0)
 const tube=loft(b,coal,[from,tip.clone().multiplyScalar(.37),tip],
   upper?[64,70,58]:[54,62,39],upper?[62,67,53]:[52,59,37],front,24,32)
 tube.along(.48,0,24,edge,2.5)
 tube.along(.57,0,24,accent,1.8)
 tube.band(19,ink,2.7);tube.band(20,edge,1.1)
 if(!upper){
   tube.band(21,accent,2.3)
   b.add(new T.SphereGeometry(53,16,12),coal)
 }
 return b.finish(root,leather())
}
function align(segment,from,to){
 segment.position.copy(from)
 segment.quaternion.setFromUnitVectors(up,to.clone().sub(from).normalize())
}

export function createPhoneHand(host,{reduced=false}={}){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,2200)
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'})
 const canvas=renderer.domElement
 canvas.setAttribute('aria-hidden','true')
 Object.assign(canvas.style,{position:'absolute',top:'0',right:'0',pointerEvents:'none',display:'block'})
 host.append(canvas)
 renderer.setClearColor(0,0)
 renderer.toneMapping=T.ACESFilmicToneMapping
 const assembly=new T.Group()
 scene.add(assembly)
 assembly.add(glove())
 const upper=sleeve(scene,true),lower=sleeve(scene,false)
 const sky=new T.HemisphereLight(0xfff5e3,0x7fabc8,1.1)
 const key=new T.DirectionalLight(0xfff1d6,2.55)
 const rim=new T.DirectionalLight(0xc3d9ff,3.3)
 key.position.set(-1,1,1);rim.position.set(1,1,-.66)
 scene.add(sky,key,rim)
 let handpiece,rect,h,scale,ext,t=0,disposed=false
 function setRect(box){
   if(disposed||!(box.width>0&&box.height>0))return
   rect=box
   scale=rect.width/70
   const span=rect.height/scale
   if(!handpiece||Math.abs(h-span)>.2){
     if(handpiece){assembly.remove(handpiece);disposeTree(handpiece)}
     h=span;handpiece=handset(h);assembly.add(handpiece)
   }
   const center=rect.left+rect.width/2,cy=rect.top+rect.height/2
   const left=Math.max(0,Math.floor(center-rect.width*1.3))
   const width=innerWidth-left
   ext=(innerHeight-cy)/scale
   const ratio=Math.min(devicePixelRatio,1.8,Math.sqrt(1.35e6/(width*innerHeight)))
   renderer.setSize(Math.max(1,Math.round(width*ratio)),Math.max(1,Math.round(innerHeight*ratio)),false)
   canvas.style.width=width+'px';canvas.style.height=innerHeight+'px'
   camera.position.z=1000
   Object.assign(camera,{left:(left-center)/scale,right:(innerWidth-center)/scale,top:cy/scale,bottom:-ext})
   camera.updateProjectionMatrix()
   move(t)
 }
 function move(progress){
   if(!rect||disposed)return
   t=clamp(progress,0,1)
   const u=reduced?(t>.5?1:0):ease(.03,.925,t)
   const swing=sin(u*PI),pull=1-u
   assembly.rotation.set(-.74*pull+.11*swing,-.62*pull,-.64*pull+.25*swing,'ZXY')
   assembly.position.set(31*pull-24*swing,-(ext+h*.68)*pull+5*swing,-112*pull)
   const hand=wrist.clone().applyQuaternion(assembly.quaternion).add(assembly.position)
   const shoulder=v(180,-228,283)
   const elbow=joint(shoulder,hand,v(.56,-1,-.38),272,257)
   align(upper,shoulder,elbow);align(lower,elbow,hand)
   canvas.style.visibility=t>0?'visible':'hidden'
   if(t>0)renderer.render(scene,camera)
 }
 function dispose(){
   if(disposed)return
   disposed=true;disposeTree(scene)
   renderer.dispose();canvas.remove()
 }
 return {setRect,move,dispose}
}

