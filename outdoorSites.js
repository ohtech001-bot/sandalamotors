import * as T from 'three'
import {bounds,contains,generator,overlaps} from './habitatIndex.js'

// Surveyed site boundaries only. Paint, colours, furniture and the sport
// on unlabelled pitches are illustrative and can be superseded by a model.
const tiles={
 field:[8,8,1008,528],court:[8,552,628,352],play:[652,552,364,314],
 school:[8,922,334,94],park:[358,922,334,94],net:[708,882,308,134]
}
const {PI,atan2,hypot,sin,cos}=Math
const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])

// One lazily allocated atlas shared between all sites and both LODs.
function makeMaterial(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const c=canvas.getContext('2d'),rng=generator('court')
 const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 function circle(x,y,r,fill='',start=0,end=PI*2){
   c.beginPath();c.arc(x,y,r,start,end)
   if(fill){c.fillStyle=fill;c.fill()}
   c.stroke()
 }
 for(const [key,[x,y,w,h]] of Object.entries(tiles)){
   c.save();c.translate(x,y)
   c.beginPath();c.rect(0,0,w,h);c.clip()
   c.lineWidth=2;c.strokeStyle='#f4f0df'
   if(key==='school'||key==='park'){
     const school=key==='school'
     rect(school?'#154457':'#235746',0,0,w,h)
     rect('#e2ac5b',0,0,10,h)
     c.textAlign='center';c.fillStyle='#fffbe6'
     c.font='bold 46px Arial';c.direction='rtl'
     c.fillText(school?'المدرسة':'حديقة عامة',w/2,50,w-28)
     c.font='bold 22px Arial';c.direction='ltr'
     c.fillText(school?'S C H O O L':'P U B L I C   P A R K',w/2,81)
   }else if(key==='net'){
     for(let i=0;i<w;i+=10)rect('#dfdfcb',i,0,1.8,h)
     for(let j=0;j<h;j+=9)rect('#dfdfcb',0,j,w,1.8)
   }else{
     if(key==='play'){
       rect('#ab674b',0,0,w,h)
       c.strokeStyle='#ddac6c';c.lineWidth=6
       circle(w*.28,h*.5,90,'#c98f51')
       circle(w*.75,h*.5,76,'#376c68')
     }else{
       const field=key==='field'
       if(field)for(let i=0;i<16;i++)rect(i%2?'#678547':'#718f4e',w*i/16,0,w/16,h)
       else rect('#396c79',0,0,w,h)
       c.strokeRect(5,5,w-10,h-10)
       c.beginPath();c.moveTo(w/2,5);c.lineTo(w/2,h-5);c.stroke()
       circle(w/2,h/2,field?82:44,field?'':'#b25b3d')
       for(const side of [-1,1]){
         c.save();c.translate(side===1?5:w-5,h/2);c.scale(side,1)
         if(field){
           c.strokeRect(0,-173,152,346);c.strokeRect(0,-78,51,156)
           circle(101,0,2.2,'#f4f0df')
           circle(101,0,82,'',-.9,.9)
         }else{
           circle(34,0,162,'',-1.29,1.29)
           for(const y of [-156,156])rect('#f4f0df',0,y-1,79,2)
           rect('#b25b3d',0,-58,136,116);c.strokeRect(0,-58,136,116)
           circle(136,0,43);circle(34,0,30,'',-PI/2,PI/2)
           for(let j=0;j<4;j++)for(const s of [-1,1])rect('#f4f0df',34+j*25,s*61-4,3,8)
         }
         c.restore()
       }
     }
     const pixels=c.getImageData(x,y,w,h),bytes=pixels.data
     for(let k=0;k<bytes.length;k+=4){
       const noise=(rng()+rng()-1)*27
       for(let j=0;j<3;j++)bytes[k+j]+=noise
     }
     c.putImageData(pixels,x,y)
   }
   c.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness:.9,side:T.DoubleSide,alphaTest:.38})
}

// Local +Z faces outwards at a gate or into the field at a goal.
function frame(x,z,yaw){
 const dx=cos(yaw),dz=sin(yaw)
 return {yaw,at:(u,v)=>[x+dx*u+dz*v,z-dz*u+dx*v]}
}
function frontage({points},index){
 let best,score=Infinity
 for(let i=0;i<points.length;i++){
   const p=points[i],q=points[(i+1)%points.length],width=length(p,q)
   if(width<13)continue
   const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2
   const a=atan2(p[1]-q[1],q[0]-p[0])
   const yaw=contains(points,x+sin(a),z+cos(a))?a+PI:a
   const d=index.clearance(x,z)
   if(d<score&&d<16){best={...frame(x,z,yaw),width};score=d}
 }
 return best
}

function plan(site,index,height){
 const {points,kind}=site
 const items=[],solids=[],panels=[],paths=[]
 const iron=0x324a48,sand=0xe2cfab,cedar=0xa06439,blue=0x207086,red=0xba4735
 function block(f,u,v,w,d,probe=false){
   const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>f.at(u+a*w/2,v+b*d/2))
   if(!ring.every(([x,z])=>contains(points,x,z)&&index.clear(x,z,1.1)))return false
   if(!probe)solids.push({points:ring,box:bounds(ring)})
   return true
 }
 function fixture(f){
   const [a,b]=f.at(0,0),y=height(a,b)
   return (color,u,h,v,w,H,d,fine=false,tilt=0,type='box')=>{
     const [x,z]=f.at(u,v)
     items.push({type,color,x,y:y+h,z,w,H,d,yaw:f.yaw,tilt,fine})
   }
 }
 function panel(f,key,u,h,v,w,H){
   const [x,z]=f.at(u,v)
   panels.push({key,f,u,v,y:height(x,z)+h,w,H})
 }
 let surface
 if(kind==='school'||kind==='park'){
   const edge=frontage(site,index)
   if(!edge)return
   const school=kind==='school',inset=school?.84:2.45
   const local=(u,v)=>{const [x,z]=edge.at(u,v);return frame(x,z,edge.yaw)}
   // Where several school buildings share a plot, choose the gap
   // with the deepest clear approach along the street-facing edge.
   let offset=0,best=-Infinity
   for(let i=-12;i<=12;i++){
     const u=i*.5
     if(Math.abs(u)+3>edge.width/2)continue
     const candidate=local(u,-inset)
     if(![-1,1].every(s=>block(candidate,s*2,0,.44,.56,true)))continue
     let score=-Math.abs(u)*.1
     for(let depth=0;depth<=7;depth++){
       const [x,z]=edge.at(u,-inset-depth)
       if(!contains(points,x,z)||!index.clear(x,z,1.56))break
       score++
     }
     if(score>best){best=score;offset=u}
   }
   const gate=local(offset,-inset)
   if(![-1,1].every(s=>block(gate,s*2,0,.44,.56)))return
   const reserve=ring=>paths.push({points:ring,box:bounds(ring)})
   reserve([[-1.75,.5],[1.75,.5],[1.75,-3.5],[-1.75,-3.5]].map(([x,z])=>gate.at(x,z)))
   reserve([[-1,0],[1,0],[1,-inset],[-1,-inset]].map(([s,z])=>edge.at(s*edge.width/2,z)))
   const beam=fixture(gate)
   for(const s of [-1,1]){
     beam(sand,s*2,1.5,0,.44,4.48,.56)
     beam(0xb7a58c,s*2,.13,0,.52,1,.63)
     beam(iron,s*2,3.78,0,.52,.12,.63)
     for(let i=0;i<6;i++)beam(0xb4a588,s*2,.25+.42*i,0,.45,.03,.57,true)
   }
   beam(iron,0,3.29,0,4.12,1.04,.18)
   panel(gate,kind,0,3.29,.102,3.65,.95)
   // Fence each side in short sections, leaving a clear opening and
   // omitting any section too close to a street or another footprint.
   const count=Math.min(8,Math.floor((edge.width/2-2.3)/2.65))
   for(let j=0;j<count;j++)for(const s of [-1,1]){
     const f=local(offset+s*(3.56+2.65*j),-inset)
     if(!block(f,0,0,2.65,.27))continue
     const bar=fixture(f)
     bar(sand,0,-.07,0,2.65,1.01,.27)
     bar(0xc5b598,0,.435,0,2.67,.065,.32)
     bar(iron,0,school?1.61:1.11,0,2.65,.08,.08)
     bar(iron,s*1.27,.78,0,.11,school?1.87:1.12,.12)
     for(let k=-5;k<=5;k++)bar(iron,.236*k,school?1:.75,0,.036,school?1.22:.72,.04,true)
   }
   // Park seating set back from the roadside fence.
   if(!school)for(const u of [-9,-4.9,4.9,9]){
     const f=local(offset+u,-inset-2.3)
     if(!block(f,0,0,2,.64))continue
     const seat=fixture(f)
     for(const s of [-1,1]){
       seat(iron,s*.81,.09,0,.11,.78,.55)
       seat(iron,s*.81,.73,.29,.095,.63,.09)
     }
     for(let i=0;i<4;i++){
       seat(cedar,0,.47,-.21+i*.14,1.96,.081,.125)
       seat(cedar,0,.59+.13*i,.25,1.96,.115,.072)
     }
   }
 }else{
   if(points.length!==4)return
   const n=length(points[0],points[1])>length(points[1],points[2])?0:1
   const [a,b,c,d]=[0,1,2,3].map(i=>points[(n+i)%4])
   const w=length(a,b),h=length(a,d)
   if(w<16||h<12||w>160||h>105)return
   const across=Math.ceil(w/2),down=Math.ceil(h/2)
   for(let i=0;i<=across;i++)for(let j=0;j<=down;j++){
     const [x,z]=project({a,b,c,d},i/across,j/down)
     if(!index.clear(x,z,.25)||index.clearance(x,z)<1.5)return
   }
   const ball=site.name?.toLowerCase().includes('basketball')
   surface={key:kind==='playground'?'play':ball?'court':'field',a,b,c,d,w,h}
   if(kind==='playground'){
     const yaw=atan2(a[1]-b[1],b[0]-a[0])
     for(const s of [-1,1]){
       const f=frame(site.x+s*w*.235*cos(yaw),site.z-s*w*.235*sin(yaw),yaw)
       const put=fixture(f)
       if(s===1){
         if(!block(f,0,0,4.2,.49))continue
         for(const k of [-1,1]){
           block(f,k*2,0,.14,1.96)
           for(const v of [-1,1])put(blue,k*2,1.11,v*.51,.12,3.22,.12,false,-v*.33)
           put(iron,k*.97,.55,0,.69,.09,.34)
           for(const side of [-1,1])put(iron,k*.97+side*.31,1.57,0,.035,2.04,.035,true)
         }
         put(0xe39935,0,2.59,0,4.42,.17,.18)
       }else{
         const [x,z]=f.at(0,1.94),chute=frame(x,z,yaw)
         if(!block(f,0,0,1.6,1.6)||!block(chute,0,.06,.95,2.48))return
         for(const k of [-1,1])for(const v of [-1,1])put(blue,k*.71,1.36,v*.71,.12,3.24,.12)
         put(cedar,0,1.3,0,1.6,.18,1.6)
         put(0xe99836,0,2.98,0,1.15,.66,1.15,false,0,'cap')
         for(const k of [-1,1])put(0xe99836,k*.71,1.79,0,.12,.92,1.42)
         for(let j=0;j<5;j++)put(iron,0,.25+j*.23,-.81,1.38,.07,.12,true)
         const [x0,z0]=f.at(0,0),[x1,z1]=f.at(0,3.2)
         const top=1.33,foot=height(x1,z1)-height(x0,z0)+.18
         const tilt=atan2(top-foot,2.52),span=hypot(top-foot,2.52)
         put(red,0,(top+foot)/2,1.94,.9,.12,span,false,tilt)
         for(const k of [-1,1]){
           put(0xeb9d29,k*.43,(top+foot)/2+.09,1.94,.09,.25,span,false,tilt)
           put(iron,k*.33,foot-.17,3.13,.1,.43,.1)
         }
       }
     }
   }else for(const [p,q] of [[a,d],[b,c]]){
     const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2
     const f=frame(x,z,atan2(site.x-x,site.z-z)),put=fixture(f)
     if(ball){
       if(!block(f,0,.28,.23,.22))continue
       put(iron,0,1.67,.28,.14,3.65,.14)
       put(iron,0,3.46,.67,.14,.13,.84)
       put(0xf7f2df,0,3.5,1.1,1.82,1.14,.1)
       put(red,0,3.34,1.17,.66,.48,.04)
       put(0xffffff,0,3.34,1.2,.54,.36,.035)
       put(0xd74622,0,3.05,1.45,.23,.23,.23,false,PI/2,'hoop')
       for(let k=0;k<12;k++)put(0xe5dcca,.18*cos(k*PI/6),2.86,1.45+.18*sin(k*PI/6),.02,.38,.02,true)
     }else{
       const width=Math.min(7.3,h*.24),H=width<6?2.03:2.44
       if(!block(f,0,.82,width+.16,1.48))continue
       for(const k of [-1,1]){
         put(0xf8f5ea,k*width/2,H/2,1.49,.12,H+.28,.12)
         put(0xc5ccc9,k*width/2,H,.85,.08,.08,1.32)
         put(0xc5ccc9,k*width/2,H/2,.21,.07,H+.2,.07)
       }
       put(0xf8f5ea,0,H,1.49,width+.12,.12,.12)
       put(0xc5ccc9,0,H,.21,width+.12,.08,.08)
       panel(f,'net',0,H/2,.21,width,H)
     }
   }
 }
 return {surface,panels,items,solids,paths,points,box:bounds(points)}
}

function project({a,b,c,d},u,v){
 const lerp=i=>(1-v)*(a[i]+u*(b[i]-a[i]))+v*(d[i]+u*(c[i]-d[i]))
 return [lerp(0),lerp(1)]
}

export function outdoorSites(index,height){
 const plans=new Map()
 for(const site of index.landmarks){
   if(!site.points?.length||!['school','park','pitch','playground'].includes(site.kind))continue
   const layout=plan(site,index,height)
   if(layout)plans.set(site,{...layout,anchor:site})
 }
 const sites=[...plans.values()]
 function occupied(x,z,r,plant=false,replacements=null){
   return sites.some(site=>{
     if(replacements?.has(site.anchor))return false
     const [a,b,c,d]=site.box
     if(x+r<a||x-r>c||z+r<b||z-r>d)return false
     if(plant&&site.surface)return overlaps(site,x,z,r)
     return (plant&&site.paths.some(s=>overlaps(s,x,z,r)))||site.solids.some(s=>overlaps(s,x,z,r))
   })
 }
 let material
 function render(group,landmarks,batch,near){
   if(!landmarks.length)return
   const xyz=[],uv=[],faces=[]
   function grid(key,m,n,sample){
     const [x,y,w,h]=tiles[key]
     for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
       const u=i/m,v=j/n,k=xyz.length/3
       xyz.push(...sample(u,v))
       uv.push((x+1+u*(w-2))/1024,1-(y+1+v*(h-2))/1024)
       if(i&&j)faces.push(k-m-2,k-1,k,k-m-2,k,k-m-1)
     }
   }
   for(const site of landmarks){
     const layout=plans.get(site)
     if(!layout)continue
     const {surface,panels,items}=layout
     for(const p of items)if(near||!p.fine)batch.put(p.type,p.color,p.x,p.y,p.z,p.w,p.H,p.d,p.yaw,p.tilt)
     for(const {key,f,u,v,y,w,H} of panels){
       if(!near&&key==='net')continue
       grid(key,1,1,(s,t)=>{
         const [x,z]=f.at(u+(s-.5)*w,v)
         return [x,y+(.5-t)*H,z]
       })
     }
     if(!surface)continue
     const {key,w,h}=surface
     // Bilinear projection preserves all four surveyed corners. Sample
     // the same DEM as the road and chassis across the entire surface.
     const step=near?2:4
     grid(key,Math.ceil(w/step),Math.ceil(h/step),(s,t)=>{
       const [x,z]=project(surface,s,t)
       return [x,height(x,z)+.042,z]
     })
   }
   if(!faces.length)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(faces);g.computeVertexNormals()
   const mesh=new T.Mesh(g,material??=makeMaterial())
   mesh.name='Public grounds'
   mesh.userData.sites=landmarks.filter(site=>plans.has(site)).map(site=>site.id)
   mesh.receiveShadow=near
   group.add(mesh)
 }
 return {occupied,render,dispose(){material?.map.dispose();material?.dispose()}}
}
