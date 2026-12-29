import * as T from 'three'
import {onLine,gap,lengthOf} from './wayfinding.js'
import {generator} from './habitatIndex.js'
import {pianoFrontage} from './shopCorrections.js'

const {sin,cos,PI}=Math
// The cafe's foreground tree is visible all the way down to its roots.
// Tapered limbs split from a winding stem with continuous bark ridges.
function cafeTree(){
 const p=[],tint=[],faces=[],sprays=[]
 function branch(n,sections){
   const start=p.length/3
   for(const [j,[x,y,z,r]] of sections.entries()){
     for(let i=0;i<n;i++){
       const a=2*PI*i/n+.042*j,flute=sin(i*13.7)+.55*sin(i*29.4+.57*j)
       const radius=r*(1+.12*flute),shade=(.88+.173*flute)*(j?.96:.58)
       p.push(x+radius*cos(a),y,z+radius*sin(a))
       tint.push(.177*shade,.12*shade,.079*shade)
       if(!j)continue
       const u=start+j*n+i,v=start+j*n+(i+1)%n
       faces.push(u-n,u,v-n,v-n,u,v)
     }
   }
 }
 branch(18,[[0,-.21,0,.36],[0,.067,0,.287],[.06,.29,-.022,.195],[.09,.86,.036,.167],
   [.03,1.28,.064,.156],[-.02,1.76,.024,.191],[-.034,2.09,-.031,.133],[.23,3.62,-.18,.056]])
 for(let i=0;i<6;i++){
   const a=i*2.4,c=cos(a),s=sin(a)
   branch(8,[[0,1.57+.073*i,0,.102],[.28*c,2.03+.09*i,.28*s,.093],
     [.69*c-.14*s,2.55+.074*i,.69*s+.14*c,.082],[.91*c,3.24+.082*i,.91*s,.056],
     [1.25*c,4.12+.081*i,1.25*s,.026]])
 }
 // A light, open canopy as seen above the pale car at 03:26–03:29.
 // Connect successive forks instead of placing complete olive trees aloft.
 // Bark and secondary shoots are a single batch even on mobile.
 const rand=generator('piano-winter-tree')
 for(let i=0;i<6;i++){
   const a=i*2.4,c=cos(a),sn=sin(a)
   for(const fork of [-1,0,1]){
     const angle=a+fork*(.46+.45*rand())
     const out=.85+rand()*.94
     const start=fork?[.91*c,3.24+.082*i,.91*sn,.051]:[1.25*c,4.12+.081*i,1.25*sn,.028]
     const [x,y,z]=start
     const rise=1.24+rand()*1.14
     const point=u=>[x+cos(angle)*out*u+.17*sin(u*5.9),y+rise*u,z+sin(angle)*out*u+.12*sin(u*8),.039*(1-u)+.008]
     branch(5,[start,point(.28),point(.58),point(1)])
     for(const t of [.28,.58,1]){
       const [u,h,v]=point(t)
       const b=angle+(t===.58?1.1:-1.19)*(.46+rand()),d=.55+rand()*.53
       const tx=u+cos(b)*d,tz=v+sin(b)*d,ty=h+.27+rand()*.79
       branch(4,[[u,h,v,.017],[u+.54*(tx-u),h+.23,v+.38*(tz-v),.012],[tx,ty,tz,.003]])
       for(const sign of [-1,1]){
         const turn=b+sign*1.05
         branch(3,[[tx,ty,tz,.006],[tx+.32*cos(turn),ty+.34+rand()*.11,tz+.32*sin(turn),.0015]])
       }
       if(rand()>.32)sprays.push([tx,ty,tz,b,.46+rand()*.86])
     }
   }
 }
 const g=new T.BufferGeometry()
 g.userData.sprays=sprays
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 g.setIndex(faces);g.computeVertexNormals()
 return g
}
// Fronds curve in their own vertical plane. Split leaflets cast broken shadows.
function palmCrown(){
 const pos=[],colors=[],tri=[]
 function triangle(a,b,c,r,g,h){
   const n=pos.length/3
   pos.push(...a,...b,...c);tri.push(n,n+1,n+2)
   colors.push(r*.52,g*.52,h*.52,r,g,h,r*1.23,g*1.23,h*1.23)
 }
 for(let j=0;j<19;j++){
   const a=j*2.4,dx=cos(a),dz=sin(a),lo=j/18
   const tip=2.18-lo*3.4,length=1.36+Math.sin(lo*2.5)*1.08
   const pt=(t,s=0,h=0)=>[dx*length*t+dz*s,tip*t+4.34*t*(1-t)+h,dz*length*t-dx*s]
   for(let k=0;k<16;k++){
     const t=k/16,w=.05+.37*Math.sin(t*3)
     const c=.12+.04*sin(j*36+k*11)
     for(const sign of [-1,1]){
       triangle(pt(t),pt(t+.09),pt(t+.175,w*sign,-w*.59),c*.69,c*1.32,c*.32)
       triangle(pt(t,.025*sign),pt(t+.1),pt(t),.18,.24,.09)
     }
   }
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geom.setIndex(tri);geom.computeVertexNormals()
 return geom
}
function boards(){
 const c=document.createElement('canvas')
 c.width=1024;c.height=512
 const b=c.getContext('2d')
 b.fillStyle='#edece1';b.fillRect(0,0,1024,512)
 b.strokeStyle='#16201f';b.lineWidth=14;b.beginPath();b.roundRect(14,14,996,484,25);b.stroke()
 b.fillStyle='#16201f';b.textAlign='center';b.direction='rtl'
 b.font='bold 124px Arial';b.fillText('סנדלה',512,136)
 b.font='900 145px Cairo,Arial';b.fillText('صندلة',512,300)
 b.direction='ltr';b.font='bold 125px Arial';b.fillText('Sandala',512,452)
 // Reuse the lettering for the tapered direction panel at the roundabout.
 const atlas=document.createElement('canvas')
 atlas.width=1024;atlas.height=1024
 const paint=atlas.getContext('2d')
 paint.drawImage(c,0,0);paint.translate(0,512)
 paint.fillStyle='#efeee4';paint.fillRect(0,0,1024,512)
 paint.lineWidth=12;paint.strokeStyle='#17231d';paint.beginPath()
 paint.moveTo(26,256);paint.lineTo(227,16);paint.lineTo(1006,16)
 paint.lineTo(1006,496);paint.lineTo(227,496);paint.closePath();paint.stroke()
 paint.drawImage(c,61,30,902,450,231,26,765,460)
 const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
export function entryScenery(scene,geo,height,habitat,net,local){
 const group=new T.Group(),all=new Set(),markers=[]
 scene.add(group)
 const trunk=new T.CylinderGeometry(.13,.22,1,8)
 const cafeStem=cafeTree()
 const cylinder=new T.CylinderGeometry(1,1,1,40)
 const box=new T.BoxGeometry(),crown=palmCrown(),sphere=new T.IcosahedronGeometry(1,0)
 const white=new T.MeshStandardMaterial({roughness:.8}),green=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const sign=new T.MeshStandardMaterial({map:boards(),roughness:.51,metalness:.12})
 const panel=new T.PlaneGeometry()
 const uv=panel.attributes.uv
 for(let k=0;k<uv.count;k++)uv.setY(k,.5+.5*uv.getY(k))
 const pointer=new T.BufferGeometry()
 pointer.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,-.29,-.5,0,.5,-.5,0,.5,.5,0,-.29,.5,0],3))
 pointer.setAttribute('uv',new T.Float32BufferAttribute([0,.25,.21,0,1,0,1,.5,.21,.5],2))
 pointer.setIndex([0,1,2,0,2,3,0,3,4]);pointer.computeVertexNormals()
 const temp=new T.Object3D(),batches=new Map(),stems=[],clusters=[]
 // Group instances by access road or roundabout, so only nearby palms
 // and planters need to render or participate in the shadow pass.
 function flush(x,z,r){
   const part=new T.Group()
   for(const [geometry,{m,objects}] of batches){
     const inst=new T.InstancedMesh(geometry,m,objects.length)
     for(const [i,[matrix,color]] of objects.entries()){inst.setMatrixAt(i,matrix);inst.setColorAt(i,color)}
     inst.receiveShadow=true
     inst.castShadow=geometry===crown||geometry===trunk||geometry===cafeStem||geometry===habitat.foliage.olive
     part.add(inst);all.add(inst)
   }
   batches.clear();group.add(part);clusters.push({part,x,z,r})
 }
 function put(g,x,y,z,w,h,d,a,color,m=white){
   if(!batches.has(g))batches.set(g,{m,objects:[]})
   temp.position.set(x,y,z);temp.rotation.set(0,a,0);temp.scale.set(w,h,d);temp.updateMatrix()
   batches.get(g).objects.push([temp.matrix.clone(),new T.Color(color)])
 }
 function palm(x,z,base,scale,a){
   const h=scale*3.95
   stems.push({x,z})
   put(trunk,x,base+h*.5-.05,z,scale,h+.18,scale,a,0x796449)
   for(let k=0;k<8;k++)put(sphere,x,base+h-.58+k*.072,z,.225*scale,.127,.23*scale,k,k%2?0x695030:0x8a6c44)
   put(crown,x,base+h,z,scale,scale,scale,a,0xffffff,green)
 }
 // Al-Quds runs between cultivated strips. The old Route 60 panorama
 // informs the palm cluster and low pergolas, not the current road layout.
 function alQuds(position,clear){
   const {leaves,olive,bush,stalk}=habitat.foliage
   const {x,z,a}=position(6,1,5.9)
   if(clear(x,z,1.7)){
     const direction=a-.95,y=height(x,z)+2.05
     for(const d of [-.56,.96])put(box,x+d*cos(direction),y-1.04,z-d*sin(direction),.067,2.54,.067,direction,0x969792)
     put(pointer,x+.06*sin(direction),y,z+.06*cos(direction),3.06,1.53,1,direction,0xffffff,sign)
   }
   for(const [d,r,size] of [[8,10,.83],[13,6,.96],[19,11,.79],[24,4.5,1.1],[30,8,.91],[33,3.4,.82],[46,5,.89]]){
     const v=position(d,1,r)
     if(clear(v.x,v.z,2.1))palm(v.x,v.z,height(v.x,v.z),size,d*.65)
   }
   // Short vines with a shared top rail. Keep each bay independent so
   // the planting can break at a driveway, a bus bay or a mapped building.
   for(const start of [10,48,118,159]){
     for(let row=0;row<2;row++)for(let i=0;i<8;i++){
       const d=start+3*i,edge=position(d,1,6.3+row*4.7)
       const {x,z,a}=edge
       if(!clear(x,z,1.8))continue
       const y=height(x,z)
       put(box,x,y+.8,z,.094,1.95,.094,a,0x83705a)
       put(box,x,y+1.67,z,.073,.061,2.96,a,0x645840)
       for(let j=-1;j<=1;j++){
         const tone=(d+j+row)%3===0?0xbcd582:0xddec94
         put(bush,x+j*sin(a),y+1.03+.14*cos(5*d+j),z+j*cos(a),2.3,1.14,2.3,d+j,tone,leaves)
       }
     }
   }
   for(const start of [10,79,198]){
     for(let row=0;row<2;row++)for(let i=0;i<6;i++){
       const d=start+5.2*i
       const {x,z}=position(d,-1,4.4+row*5.6)
       if(!clear(x,z,2.15))continue
       const y=height(x,z),h=3.5+.48*sin(d+row)
       stems.push({x,z})
       put(trunk,x,y+h*.15,z,.7,h*.36,.7,d,0x63503e)
       put(olive,x,y-.06,z,h*1.08,h,h*1.08,d,0xd8e8af,leaves)
     }
   }
   // Narrow wild margins soften the edge of the plastic tunnels.
   for(const side of [-1,1])for(let j=0;j<110;j++){
     const d=3+1.96*j
     const {x,z,a}=position(d,side,1.46+.69*sin(j*49+side))
     if(!clear(x,z,.64))continue
     const h=.48+.17*cos(68*j)
     put(stalk,x,height(x,z)-.06,z,2.55,h,2.55,a+j*.8,j%3?0xefd086:0xbdd47e,leaves)
   }
 }
 for(const {x,z,r} of geo.village.circles){
   const y=height(x,z)
   put(cylinder,x,y-.11,z,r-.03,.53,r-.03,0,0xbba98b)
   put(cylinder,x,y+.155,z,r-.79,.13,r-.79,0,0x686942)
   const n=2*Math.round(r*PI/.88)
   for(let i=0;i<n;i++){
     const a=i*2*PI/n,X=x+sin(a)*(r-.1),Z=z+cos(a)*(r-.1)
     put(box,X,y+.02,Z,2*PI*r/n+.01,.38,.23,a,i%2?0xe8e1ce:0x484846)
     if(i%2===0)put(sphere,x+sin(a)*(r-1.3),y+.41,z+cos(a)*(r-1.3),.86,.45,.68,a,0x55652b)
   }
   palm(x,z,y+.19,1.35,x)
   for(let i=0;i<6;i++){
     const a=i*PI/3
     put(sphere,x+sin(a)*2.9,y+.56,z+cos(a)*2.9,1.02,.74,.96,a,i%2?0x667633:0x45603a)
   }
   flush(x,z,r)
 }
 // The pin is computed from the OSM boundary. Roadside furniture and
 // the exact tree positions are interpretations placed on clear ground.
 for(const [i,point] of geo.village.entries.slice(0,2).entries()){
   const road=geo.roads.find(s=>s.id===point.way)
   const position=(d,side,offset)=>{
     const p=onLine(road.points,d)
     const r=side*(road.width*.5+offset)
     return {x:p.x+r*cos(p.a),z:p.z-r*sin(p.a),a:p.a}
   }
   const clear=(x,z,r)=>habitat.clearance(x,z,7)>r&&!habitat.blocked(x,z,r)&&
      !habitat.sanctuary(x,z,4)&&!local.blocked(x,z,r)&&!net.contact(x,z)
   if(!i)alQuds(position,clear)
   for(const distance of i?[264,244,229,214,193]:[39,47,57,73,122]){
     const {x,z,a}=position(distance,1,2.35)
     if(!clear(x,z,1.45))continue
     const y=height(x,z)+2.3
     for(const s of [-1,1])put(box,x+cos(a)*s*.93-sin(a)*.12,y-1.34,z-sin(a)*s*.93-cos(a)*.12,.084,2.88,.084,a,0x888b85)
     put(box,x-sin(a)*.04,y,z-cos(a)*.04,2.86,1.45,.07,a,0x656461)
     put(panel,x,y,z,2.82,1.41,1,a,0xffffff,sign)
     markers.push({x,z})
     break
   }
   for(let j=0;j<20;j++){
     const {x,z}=position((i?139:52)+j*8.1,1,4.3+.45*sin(j))
     if(!clear(x,z,2.15))continue
     palm(x,z,height(x,z),.85+.16*sin(7*j),j*5.19)
   }
   const mid=position(i?216:126,1,3)
   flush(mid.x,mid.z,108)
 }
 // Palms and olive crowns seen over courtyard walls on the local drive.
 // Evaluate after shop and parking placement. Preserve the approach signs.
 function streetTrees(clear,clearApron=/** @type {(x:number,z:number,r:number)=>boolean} */(()=>true)){
   // Entry verge instances predate the interactive lots. Compact their
   // existing buffers in place so grass never pierces paved forecourts.
   const matrix=new T.Matrix4(),shade=new T.Color()
   for(const mesh of all){
     if(mesh.geometry!==habitat.foliage.stalk)continue
     let count=0
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,matrix)
       const xyz=matrix.elements
       if(!clearApron(xyz[12],xyz[14],1.34))continue
       if(count!==i){
         mesh.setMatrixAt(count,matrix)
         mesh.getColorAt(i,shade);mesh.setColorAt(count,shade)
       }
       count++
     }
     mesh.count=count
   }
   const trees=[],groups=new Map(),{leaves,olive,bush}=habitat.foliage
   // 03:26. A high, spreading crown behind the pale car. Leave the sign
   // visible below the branches and reserve the trunk before filling plots.
   const {anchor,nx,nz}=pianoFrontage(geo)
   const x=anchor.x+12.65*nz-2.93*nx,z=anchor.z-12.65*nx-2.93*nz
   if(clear(x,z)&&habitat.clearance(x,z,5)>2.7&&!habitat.blocked(x,z,1.4)){
     const y=height(x,z)
     trees.push({x,z,date:false,size:1})
     stems.push({x,z})
     put(cafeStem,x,y,z,1,1,1,0,0xffffff,green)
     for(const [u,h,v,a,w] of cafeStem.userData.sprays){
       put(bush,x+u,y+h-.23,z+v,w,w*.62,w*.83,a,h>5.24?0xf0e6ba:0xb5bb98,leaves)
     }
     flush(x,z,5)
   }
   for(const road of geo.roads){
     if(!road.section||road.section==='yard')continue
     const len=lengthOf(road.points),rng=generator('garden'+road.id)
     for(let d=7+rng()*11;d<len-4;d+=14+rng()*22){
       const p=onLine(road.points,d)
       for(let j=0;j<6;j++){
         const offset=(j%2?-1:1)*(road.width*.5+3.5+3.8*rng())
         const x=p.x+cos(p.a)*offset,z=p.z-sin(p.a)*offset
         if(!clear(x,z)||habitat.clearance(x,z,5)<2.7||habitat.blocked(x,z,2.43)||
           habitat.sanctuary(x,z,5)||trees.some(t=>(x-t.x)**2+(z-t.z)**2<90))continue
         const tree={x,z,date:rng()<.42,size:.85+.44*rng()}
         trees.push(tree)
         const key=Math.floor(x/108)*4096+Math.floor(z/108)
         if(!groups.has(key))groups.set(key,[])
         groups.get(key).push(tree)
         break
       }
     }
   }
   for(const group of groups.values()){
     for(const {x,z,date,size} of group){
       const y=height(x,z)
       if(date)palm(x,z,y,size*1.29,x+.72*z)
       else{
         stems.push({x,z})
         const h=size*5.28
         put(trunk,x,y+h*.21,z,1.12,h*.46,1.12,z,0x655341)
         put(olive,x,y-.06,z,h*1.18,h,h*1.18,x,0xb3d08b,leaves)
       }
     }
     flush(group[0].x,group[0].z,120)
   }
   habitat.reservePlanting((x,z,r)=>!trees.some(t=>Math.abs(t.x-x)<r+1.6&&(t.x-x)**2+(t.z-z)**2<(r+1.6)**2))
 }
 return {markers,streetTrees,update(p,quality){
   const distance=quality===0?185:quality===1?295:460
   for(const c of clusters)c.part.visible=gap(c,p)<distance+c.r
 },blocked(x,z){
   return stems.some(s=>Math.abs(s.x-x)<.56&&gap(s,{x,z})<.56)
 },dispose(){
   group.removeFromParent()
   for(const mesh of all)mesh.dispose()
   for(const g of [trunk,cafeStem,cylinder,box,crown,sphere,panel,pointer])g.dispose()
   white.dispose();green.dispose();sign.map.dispose();sign.dispose()
 }}
}
