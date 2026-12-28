import * as T from 'three'

// Distinct silhouettes seen along the recorded drive. Coordinates are
// estimates. Keep their solids and all supports outside the road surface.
const shapes={
 boards:[6.7,1.05,'pole'], solar:[10,3.6,'pole'], truck:[7.4,2.25,'car'],
 loops:[8,.32,'rail'], tin:[6,.36,'rail'], mirror:[.52,.38,'pole'],skip:[3.25,1.38,'bin']
}
const steel=0x667479,trim=0xc2c2b5,dark=0x293034,white=0xece6da,green=0x205141
const red=0xb94639
// Original illustrations of farmland, based on the colours of the two
// boards at the northeast bend. Their small print is not legible on film.
function countryside(index){
 const canvas=document.createElement('canvas')
 canvas.width=640;canvas.height=384
 const c=canvas.getContext('2d'),sky=c.createLinearGradient(0,0,0,230)
 sky.addColorStop(0,'#769ebd');sky.addColorStop(1,'#edf0dc')
 c.fillStyle=sky;c.fillRect(0,0,640,384)
 for(let layer=0;layer<5;layer++){
   c.fillStyle=['#92a5a6','#819382','#778952','#bbbc6a','#739241'][layer]
   c.beginPath();c.moveTo(0,384)
   for(let u=0;u<=640;u+=5){
     const f=u*.011+index*2+layer*2.6
     c.lineTo(u,156+23*layer+11*Math.sin(f)+5*Math.sin(f*.43))
   }
   c.lineTo(640,384);c.fill()
 }
 for(let i=0;i<54;i++){
   const x=(i*167+index*23)%640,y=198+9*Math.sin(.027*x),h=4+i%12
   c.fillStyle=i%2?'#e2decd':'#f0e8cc'
   c.fillRect(x,y-h,9+i%6,h)
   c.fillStyle='#4a5637';c.fillRect(x+12,y-6,3,8)
 }
 for(let i=-17;i<20;i++){
   c.fillStyle=i%2?'#67843b':'#97a54b'
   c.beginPath();c.moveTo(320+27*i,240);c.lineTo(320+45*i,320)
   c.lineTo(335+45*i,320);c.fill()
 }
 c.fillStyle='#f6f6e7';c.fillRect(0,292,640,92)
 c.fillStyle='#1e5943';c.fillRect(0,285,640,10)
 c.textAlign='center';c.direction='rtl'
 c.font='bold 47px Cairo, Arial';c.fillText(index?'مرج ابن عامر':'صندلة',320,353)
 c.textAlign='right';c.font='bold 63px Cairo, Arial';c.fillStyle='#f6f6e7'
 c.shadowColor='#314160';c.shadowBlur=5
 c.fillText(index?'سهل المرج':'أهلاً وسهلاً',603,98)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness:.71})
}
function placement(site,habitat,avoid){
 const [w,d,type]=shapes[site.kind]
 const nx=site.side*Math.cos(site.yaw),nz=-site.side*Math.sin(site.yaw)
 const widths=['loops','tin','solar'].includes(site.kind)?[w,w*.63]:[w]
 for(const length of widths)for(const offset of [0,-1.8,1.8,-3.6,3.6,-6,6,-9,9,-12,12]){
   for(const margin of [.35,.87,1.64,2.5,3.7]){
     const reach=site.r+d/2+margin
     const x=site.x+offset*nz-reach*nx,z=site.z-offset*nx-reach*nz
     let clear=true
     for(let i=0;i<=Math.ceil(length/.62)&&clear;i++){
       const u=length*(i/Math.ceil(length/.62)-.5),a=x+u*nz,b=z-u*nx
       if(habitat.clearance(a,b,6)<d/2+.13||habitat.sanctuary(a,b,d/2+.15)||
           habitat.blocked(a,b,d/2+.1)||avoid(a,b,d/2+.18))clear=false
     }
     if(clear)return {...site,x,z,nx,nz,w:length,d,type}
   }
 }
 return null
}
function furnish(q,height){
 const {x,z,nx,nz,w,d,kind}=q
 const group=new T.Group(),batches=new Map(),local=new T.Object3D()
 group.rotation.y=Math.atan2(nx,nz)
 const y=height(x,z)
 group.position.set(x,y,z)
 group.name='Street detail '+kind+' · '+q.second
 function add(shape,color,u,h,v,a,b,c,rz=0,ry=0,rx=0){
   if(!batches.has(shape))batches.set(shape,[])
   local.position.set(u,h,v);local.scale.set(a,b,c)
   local.rotation.set(rx,ry,rz,'YXZ');local.updateMatrix()
   batches.get(shape).push([local.matrix.clone(),color])
 }
 const box=(...args)=>add('box',...args)
 const post=(u,h,v,r,c=steel)=>add('round',c,u,h*.5-.12,v,r,h+.24,r)
 function curb(n,pitch,depth=.13){
   for(let i=0;i<n;i++){
     const u=(i-(n-1)*.5)*pitch,h=height(x+nz*u,z-nx*u)-y
     box(i%2?red:0xe0ddd3,u,h+.018,depth,pitch-.006,.23,.16)
   }
 }
 if(kind==='loops'){
   const n=Math.floor(w/1.54)
   curb(n*2,.77)
   for(let j=0;j<=n;j++)post((j-n*.5)*1.54,1.1,0,.035,green)
   for(let j=0;j<n;j++){
     const u=(j+.5-n*.5)*1.54
     for(const h of [.53,1.04])for(let i=0;i<10;i++){
       const a=(i+.5)*Math.PI/10
       box(green,u+.775*Math.cos(a),h-.28+.37*Math.sin(a),0,.26*Math.hypot(Math.sin(a),.5*Math.cos(a))+.018,.048,.044,
         -Math.atan2(.37*Math.cos(a),.775*Math.sin(a)))
     }
   }
 }else if(kind==='tin'){
   for(let j=-w/2;j<w/2;j+=1.6)post(j,2.12,-.07,.065)
   box(0xb6b09e,0,.18,0,w,.64,.28)
   box(0x9a9da0,0,1.22,0,w,1.68,.045)
   for(let i=.05;i<w;i+=.12)box(0xb6b9b8,i-w/2,1.23,.035,.035,1.7,.046)
   box(steel,0,2.08,.02,w,.05,.08)
 }else if(kind==='skip'){
   const ochre=0xc79928
   box(ochre,0,.61,0,2.85,.85,1.25)
   box(0x443621,0,1.05,0,2.88,.04,1.23)
   for(const sign of [-1,1]){
     const v=sign*.63
     box(ochre,0,1.06,v,3.18,.095,.094)
     for(const j of [-1,1]){
       box(ochre,j*.64,1.37,v,1.59,.135,.108,-.89*j)
       box(0xf3e7c1,j*.64,1.37,v*1.016,.21,.14,.11,-.89*j)
       box(0x836429,j*1.44,.65,0,.09,.92,1.27,-.25*j)
     }
     box(ochre,0,1.97,v,.46,.105,.105)
     for(let i=0;i<5;i++)box(0xaa8020,(i-2)*.57,.61,v,.065,.78,.052)
   }
 }else if(kind==='boards'){
   for(const j of [-1,1]){
     const u=1.68*j
     box(0x756b5b,u,.15,0,1.15,.65,.82)
     box(dark,u,1.7,0,.38,3.2,.32,-.12)
     box(steel,u,3.7,.06,3.19,1.98,.18)
     box(white,u,3.7,.164,3.07,1.87,.04)
     if(typeof document!=='undefined'){
       const print=new T.Mesh(new T.PlaneGeometry(2.97,1.76),countryside(j>0))
       print.position.set(u,3.7,.19)
       group.add(print)
     }
   }
 }else if(kind==='solar'){
   for(let i=0;i<4;i++){
     const u=w*(i/3-.5)
     post(u,3.5,-1.37,.087)
     box(steel,u,3.01,-.61,.08,1.98,.085,0,0,.92)
     box(trim,u,3.75,0,.068,.125,d,.0,0,-.16)
   }
   box(0x263848,0,3.86,0,w,.115,d,0,0,-.16)
   for(let i=0;i<=9;i++)box(trim,w*(i/9-.5),3.928,0,.028,.026,d,0,0,-.16)
   for(const j of [-1,0,1])box(trim,0,3.92+j*.28,j*1.77,w,.087,.072)
   post(0,8,-1.68,.08)
   for(const j of [-1,1])box(white,.22*j,7.95,-1.6,.37,.25,.18,0,0,.46)
 }else if(kind==='mirror'){
   post(0,3.1,0,.046)
   box(dark,0,2.67,.055,.24,.1,.19)
   const turn=.68
   add('sphere',0xb83d2b,0,2.82,.11,.46,.46,.085,0,turn)
   add('glass',0xc8dde5,.038,2.82,.16,.42,.42,.1,0,turn)
   box(0xe5dcc4,0,.24,0,.28,.68,.28)
 }else if(kind==='truck'){
   box(0x353735,0,.72,0,6.96,.42,1.77)
   for(const j of [-1,1]){
     const v=j*.96
     for(const u of [-2.43,1.39,2.49]){
       add('round',0x242628,u,.54,v,.53,.31,.53,0,0,1.57)
       add('round',steel,u,.54,v*1.15,.32,.045,.32,0,0,1.57)
       add('round',dark,u,.54,v*1.18,.16,.05,.16,0,0,1.57)
     }
     box(dark,-2.06,2,v*1.115,.074,1.34,.055)
     box(0xb5973b,.78,1.26,v*1.104,4.95,.084,.031)
     for(let i=0;i<6;i++)box(trim,-1.48+.93*i,1.99,v*1.1,.068,1.36,.08)
   }
   box(white,-2.64,1.42,0,1.82,.82,2.14)
   box(0x354550,-2.64,2.31,0,1.76,1,2.07)
   box(white,-2.64,2.95,0,1.92,.32,2.17)
   box(white,-1.98,2.25,0,.41,1.06,2.15)
   box(0xd7d6c8,.89,1.92,0,5.1,1.52,2.05)
   box(trim,.89,2.71,0,5.27,.16,2.23)
   box(0x443931,.89,2.8,0,5,.04,2)
   for(const j of [-1,1]){
     box(red,3.51,.78,.78*j,.06,.23,.37)
     box(0xfff4cd,-3.57,1.19,.74*j,.048,.24,.45)
   }
   box(0xe8b04c,3.52,.68,0,.09,.14,.5)
 }
 return {group,batches}
}
export function videoLandmarks(scene,habitat,height,sites,avoid){
 const shapes3D={box:new T.BoxGeometry(),round:new T.CylinderGeometry(1,1,1,14),
   sphere:new T.SphereGeometry(1,16,10),glass:new T.SphereGeometry(1,22,16)}
 const paint=new T.MeshStandardMaterial({metalness:.19,roughness:.59})
 const glass=new T.MeshStandardMaterial({metalness:.74,roughness:.13,emissive:0x465256})
 const places=[]
 function kindAt(x,z,r=.42){
   for(const q of places){
     const dx=x-q.x,dz=z-q.z
     if(Math.abs(dx)>7+r||Math.abs(dz)>7+r)continue
     const u=dx*q.nz-dz*q.nx,v=dx*q.nx+dz*q.nz
     if(Math.abs(v)<q.d/2+r&&Math.abs(u)<q.w/2+r)return q.type
   }
   return null
 }
 const blocked=(x,z,r=.42)=>!!kindAt(x,z,r)
 for(const site of sites.filter(s=>shapes[s.kind])){
   const q=placement(site,habitat,(x,z,r)=>avoid(x,z,r)||blocked(x,z,r))
   if(!q)continue
   const {group,batches}=furnish(q,height)
   for(const [shape,items] of batches){
     const mesh=new T.InstancedMesh(shapes3D[shape],shape==='glass'?glass:paint,items.length)
     items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))})
     mesh.castShadow=mesh.receiveShadow=true
     group.add(mesh)
   }
   places.push({...q,group});scene.add(group)
 }
 habitat.reservePlanting?.((x,z,r)=>!blocked(x,z,r))
 return {places,blocked,kindAt,
   update(x,z){for(const p of places)p.group.visible=(p.x-x)**2+(p.z-z)**2<145**2},
   dispose(){
     for(const p of places){
       p.group.removeFromParent()
       for(const m of p.group.children){
         if(m.isInstancedMesh)m.dispose()
         else{m.geometry.dispose();m.material.map.dispose();m.material.dispose()}
       }
     }
     for(const g of Object.values(shapes3D))g.dispose()
     paint.dispose();glass.dispose()
   }}
}
