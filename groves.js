import * as T from 'three'
import {generator} from './habitatIndex.js'
import {cultivated,rows,irrigation} from './cultivation.js'

const {sin,cos,PI}=Math
const wild=new Set(['forest','wood','scrub','grassland','grass','meadow','park','garden','recreation_ground'])
const built=new Set(['residential','school','village_green','commercial','playground'])
// Four foliage silhouettes share one texture. Branch tapering, nested leaf
// clusters and baked self-shadows are generated locally from a fixed seed.
function leafAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=512
 const c=canvas.getContext('2d'),rng=generator(18217)
 function line(x,z,u,v,w,color){
   c.beginPath();c.moveTo(x,z);c.lineTo(u,v)
   c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 c.lineCap='round'
 for(let tile=0;tile<4;tile++){
   c.save()
   c.translate(512*tile,0)
   c.beginPath();c.rect(3,4,506,508);c.clip()
   const small=tile===2,tall=tile===1
   const colors=small?['#253d1e','#40632d','#778c43','#a5a54f','#c3bc72']:
    tall?['#142a20','#1f392a','#325331','#56733d','#8fa060']:
    ['#16271f','#354836','#5a7052','#889c71','#b9bf8b']
   if(tile===3){
     // A neutral straw texture accepts green, ripe and harvested tints.
     for(let j=0;j<445;j++){
       const x=256+(rng()-.5)*507,y=523-rng()*27
       const d=(rng()-.43)*32,h=(64+rng()**1.64*383)*(.95+.065*sin(x*.116))
       const g=c.createLinearGradient(x,y,x+d,y-h)
       g.addColorStop(0,'#635943');g.addColorStop(.71,rng()>.55?'#c7c5a7':'#aeaf8b');g.addColorStop(1,'#f5edd3')
       line(x,y,x+d,y-h,1.3+rng()*2.6,g)
       if(h>272)line(x+d,y-h,x+d+3,y-h-28,4.5,'#f4e6bc')
     }
   }else{
     const branch=(x,z,u,v,w)=>{
       line(x,z,u,v,w,'#493b2d');line(x-w*.29,z,u-w*.22,v,w*.24,'#a59579')
     }
     const groups=[]
     if(tall){
       branch(256,527,257,165,35)
       for(let i=0;i<58;i++){
         const f=i/58
         groups.push([256+(rng()-.5)*(1-f)*93,432-f*386,91-f*51])
       }
     }else{
       const y=small?474:393
       branch(256,530,248,y,small?21:38)
       branch(248,y,261,y-53,small?14:28)
       // Fork the trunk into crooked limbs. An uneven upper and lower
       // crown breaks the straight silhouette of a row of tree cards.
       for(let i=0;i<10;i++){
         const u=(i+.5)/5-1,x=252+u*179
         const z=y-254+u*u*104+rng()*74
         const kx=260+u*(63+rng()*55),kz=y-62-rng()*63
         branch(252,y+7-i*4,kx,kz,10+rng()*11)
         branch(kx,kz,x,z,7+rng()*7)
         for(let j=0;j<6;j++){
           const a=x+50*(rng()-.5),b=z+(rng()-.42)*127
           branch(x,z,a,b,3.8)
           groups.push([a,b,37+rng()*41])
         }
       }
     }
     groups.sort((a,b)=>b[1]-a[1])
     for(const [x,y,r] of groups){
       const v=tall?.72:1
       for(let j=0;j<265;j++){
         const t=rng()*PI*2,l=rng()**.51*r*(.93+.1*sin(5*t+x))
         const X=x+cos(t)*l*v,Y=y+sin(t)*l
         const shade=Math.max(0,Math.min(4,Math.floor(1.65-(Y-y)*1.65/r+(x-X)*.67/r+rng()*2.7-.9)))
         c.fillStyle=colors[shade]
         c.beginPath();c.ellipse(X,Y,(1.7+rng()*4)*v,3+rng()*8,t+rng()-.5,0,2*PI);c.fill()
       }
     }
   }
   c.restore()
 }
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=2
 return texture
}

export function greenery(){
 const wind={value:0}
 const leaves=new T.MeshLambertMaterial({map:leafAtlas(),side:T.DoubleSide,alphaTest:.44})
 leaves.onBeforeCompile=s=>{
   s.uniforms.breeze=wind
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat phase=dot(instanceMatrix[3].xz,vec2(.27,.41));\n'+
      'float sway=sin(phase+1.73*breeze)+.38*sin(phase*.8+3.1*breeze);\n'+
      'transformed.x+=sway*.017*max(0.,position.y)*max(0.,position.y);\n'+
      'if(uv.x>.75){\n'+
      ' vec2 offset=instanceMatrix[3].xz-cameraPosition.xz;\n'+
      ' transformed.y*=1.-smoothstep(36.*36.,92.*92.,dot(offset,offset));\n'+
      '}')
   // Each card represents a volume of leaves lit from above. Flipping
   // the normals on its reverse face made every other plant turn black.
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;')
 }
 leaves.customProgramCacheKey=()=>'sandala-foliage-3'
 const cards=[]
 for(let type=0;type<4;type++){
   const pos=[],normal=[],uv=[],idx=[],count=3
   for(let i=0;i<count;i++){
     const a=i*PI/count,w=cos(a)*.5,d=sin(a)*.5,o=i*4
     // A diagonal centre avoids bare slits when looking down a planted row.
     const sign=i?1:-1
     if(type===3&&i===2)pos.push(-.36,0,-.44,.36,0,.44,.32,1.18,.43,-.36,1.18,-.42)
     else if(type===3)pos.push(-.5,0,sign*.5,.5,0,sign*.5,.5,1,sign*.235,-.5,1,sign*.235)
     else pos.push(-w,0,-d,w,0,d,w,1,d,-w,1,-d)
     for(let j=0;j<4;j++){
       if(type===3)normal.push(0,.965,sign*.26)
       else normal.push(-sin(a)*.47,.882,cos(a)*.47)
     }
     const x=(type+.008)/4,u=x+.246
     uv.push(x,0,u,0,u,1,x,1)
     idx.push(o,o+1,o+2,o,o+2,o+3)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geo.setIndex(idx)
   cards.push(geo)
 }
 return {leaves,wind,cards}
}

const tints={
 winter:[0xb8d8a5,0xa0ca83,0x789d4d],
 spring:[0xd8e8bf,0xd5e8a2,0xa3ba5b],
 summer:[0xf3e3b6,0xffd379,0xe2b46c],
 autumn:[0xeac9a9,0xefa45d,0xc99453]
}

// Low olive-like crowns stand in for persistent broadleaf cover. Both
// satellite passes must show growth unless the source maps an orchard.
function evergreen(area,sample){
 return area.kind==='orchard'||sample?.spring>35&&sample?.late>31&&Math.abs(sample.spring-sample.late)<24
}

function plantRows(cell,ctx,area,season,quality,bush,grass){
 const {crop,index,height,batch}=ctx
 const rand=generator(area.id+':plants:'+cell.id)
 const ripe=season==='summer'||season==='autumn'
 const spacing=[4.8,4,3.2,2.4][quality]
 const length=[6.6,5.8,5,4.8][quality]
 rows(cell,ctx,area,spacing,length,(x,z,yaw)=>{
   const sample=crop(x,z)
   const moisture=(ripe?sample.late:sample.spring)??0
   const clearance=index.clearance(x,z,6)
   if(clearance<1.2)return
   if(clearance<5){
     // Seeding from the field side leaves the road and its shoulder free.
     if(!index.clear(x,z,1.17))return
     const dice=rand(),y=height(x,z)
     if(dice<.12)batch.put('rock',0xae987e,x,y,z,.29+rand()*.36,.21+rand()*.19,.42,rand()*PI)
     else if(dice<.28)batch.put('bush',bush,x,y-.22,z,2.16,1.05+rand()*.5,2.16,rand()*PI)
     else batch.put('stalk',grass,x,y-.055,z,1.82,.4+rand()*.41,.97,rand()*PI)
     return
   }
   if(evergreen(area,sample)||moisture<18&&(!ripe||sample.spring<54||rand()>.15))return
   const width=length*(1.055+.046*rand())
   if(!index.clear(x,z,width*.5+.43))return
   // Green cover survives the dry-season preset only in greener May
   // samples. A cut strip of low stubble remains after the spring flush.
   const green=moisture>(ripe?35:25)
   const color=green?(season==='winter'?0x7ea545:0x99b451):(season==='autumn'?0xc59a65:0xe9c174)
   const h=green?(.27+.0048*moisture)*(season==='winter'?.82:1):.29
   batch.put('stalk',color,x,height(x,z)-.032,z,width,h*(.91+rand()*.26),green?1.76:.84,yaw)
 },{stagger:true})
 irrigation(cell,ctx,area)
}

export function plantCell(cell,near,ctx,season,quality){
 const {index,height,crop,batch}=ctx
 const step=cell.size,rng=generator('hedge'+cell.id),detail=generator('path'+cell.id)
 const [leaf,bush,grass]=tints[season]||tints.spring
 const put=(type,x,z,w,h,tint,angle)=>batch.put(type,tint,x,height(x,z)-(type==='bush'?.22:.08),z,w,h,w,angle)
 const tree=(x,z,tall,scale)=>{
   const h=(tall?6.6:3.8)*scale,w=h*(tall?.56:1.14)
   if(!index.clear(x,z,Math.max(tall?2.38:2.75,w*.54)))return
   const tint=leaf-(scale>1.12?0x17170c:scale<1?0x020d12:0)
   put(tall?'pine':'olive',x,z,w,h,tint,rng()*PI)
 }
 for(const {kind,x,z,scale=1} of cell.plants){
   if(!index.clear(x,z,1.5))continue
   if(kind==='olive'||kind==='cypress')tree(x,z,kind==='cypress',scale)
   if(near&&kind==='bush')put('bush',x,z,2.15*scale,1.23*scale,bush,.12)
   if(near&&kind==='grass')put('stalk',x,z,1.76*scale,.64*scale,grass,.29)
   if(near&&kind==='rock')batch.put('rock',0xaf956f,x,height(x,z),z,.72*scale,.42*scale,.48*scale,.31)
 }
 const fields=new Set()
 let hasMeadow=false
 const n=Math.floor(step/11)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const x=cell.x+(i+.21+rng()*.57)*step/n,z=cell.z+(j+.21+rng()*.57)*step/n
   const area=index.parcel(x,z),kind=area?.kind
   if(!kind||!index.legal([x,z]))continue
   if(cultivated.has(kind)){fields.add(area);continue}
   if(wild.has(kind))hasMeadow=true
   const probability=rng()
   if(wild.has(kind)&&probability<(['forest','wood'].includes(kind)?.86:.23)){
     tree(x,z,rng()<.34,.83+rng()*.57)
   }else if(built.has(kind)&&index.clearance(x,z)<8&&probability<.27){
     tree(x,z,rng()<.51,.86+rng()*.46)
   }else if(near&&(wild.has(kind)||built.has(kind))&&index.clear(x,z,1.5)){
     if(probability<.74)put('bush',x,z,1.56+detail(),.84+detail()*.82,bush,detail()*PI)
     if(probability<.18&&kind==='scrub'){
       batch.put('rock',0xb69b74,x,height(x,z),z,.37+detail()*.42,.15+detail()*.36,.39,detail()*PI)
     }
   }
 }
 for(const area of fields){
   rows(cell,ctx,area,9.6,9.2,(x,z)=>{
     if(evergreen(area,crop(x,z)))tree(x,z,false,.92+rng()*.34)
   })
   if(near)plantRows(cell,ctx,area,season,quality,bush,grass)
 }
 if(!near||!hasMeadow)return
 const g=Math.floor(step/[6,5,4.4,4][quality])
 const tufts=quality===0?2:3
 for(let i=0;i<g;i++)for(let j=0;j<g;j++){
   const x=cell.x+(i+.38+rng()*.35)*step/g,z=cell.z+(j+.22+rng()*.64)*step/g
   const kind=index.parcel(x,z)?.kind
   if(!wild.has(kind))continue
   if(!index.clear(x,z,2.51))continue
   const h=season==='summer'?.44:.51
   const angle=rng()*PI
   for(let k=0;k<tufts;k++){
     const u=x+(k-1)*1.07+(.5-rng())*.19,v=z+(rng()-.5)*.54
     if(!wild.has(index.parcel(u,v)?.kind))continue
     put('stalk',u,v,1.63+rng()*.74,h*(.8+rng()*.68),grass,angle)
   }
 }
}
