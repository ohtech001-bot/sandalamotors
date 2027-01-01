import * as T from 'three'
import {generator} from './habitatIndex.js'
import {cultivation,regionAt,regions,strip} from './villagePlan.js'

const {sin,cos,PI}=Math
const farm=new Set(['farmland','allotments','vineyard','orchard','plant_nursery','farmyard'])
const wild=new Set(['forest','wood','scrub','grassland','grass','meadow','park','garden','recreation_ground'])
const built=new Set(['residential','school','village_green','commercial','playground'])
// Five foliage silhouettes share one texture. Branch tapering, nested leaf
// clusters and baked self-shadows are generated locally from a fixed seed.
function leafAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=2560;canvas.height=512
 const c=canvas.getContext('2d'),rng=generator(18217)
 function line(x,z,u,v,w,color){
   c.beginPath();c.moveTo(x,z);c.lineTo(u,v)
   c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 c.lineCap='round'
 for(let tile=0;tile<5;tile++){
   c.save()
   c.translate(512*tile,0)
   const small=tile===2,tall=tile===1
   // Pack two complete branch silhouettes in the empty margins of the
   // narrow cypress tile. No new texture or draw for the crown lobes.
   if(tall){
     for(const pine of [false,true]){
       const rand=generator(pine?371:523),mid=pine?448:64
       const shades=pine?['#263f32','#32523c','#48674a','#638359','#8da273']:
         ['#334532','#4d603d','#697f51','#879968','#a7b28a']
       for(let i=0;i<40;i++){
         const t=i/40,s=i%2?1:-1
         const y=443-t*356,dx=(pine?1-.76*t:.47+.45*sin(t*PI))*s*(17+rand()*18)
         const x=mid+dx
         line(mid,y+34,x,y-27,3,pine?'#2b4334':'#56452e')
         for(let j=0;j<94;j++){
           const k=rand(),u=mid+dx*k+(rand()-.5)*30,v=y-58*k+(rand()-.5)*60
           const value=Math.floor(1.2+(y-v)/42+s*.47+rand()*2-.96)
           c.fillStyle=shades[Math.max(0,Math.min(4,value))]
           c.beginPath()
           c.ellipse(u,v,.82+rand()*1.66,(pine?4:8)+rand()*12,s*(pine?.18:.09),0,PI*2)
           c.fill()
         }
       }
     }
   }
   c.beginPath();c.rect(tall?130:3,4,tall?252:506,508);c.clip()
   const colors=small?['#253d1e','#40632d','#778c43','#a5a54f','#c3bc72']:
    tall?['#142a20','#1f392a','#325331','#56733d','#8fa060']:
    ['#232f1e','#3e4b2f','#66744b','#8c9669','#b4b688']
   if(tile===4){
     // Bougainvillea trailing over a pot or garden wall. Use the same wind
     // material as the trees, with fine leaf cut-outs instead of solid blobs.
     for(let j=0;j<62;j++){
       const x=43+rng()*426,z=246+rng()*53
       const u=26+rng()*460,w=j%3===0?312+rng()*181:25+rng()*182
       const k=j%3===0?1:-1
       let a=x,b=z
       for(let m=1;m<=13;m++){
         const f=m/13,Y=z+(w-z)*f,X=x+(u-x)*f+12*Math.sin(f*6+j)
         line(a,b,X,Y,3.5,'#476639')
         a=X;b=Y
         const s=m%2?1:-1
         c.fillStyle=['#263f27','#3f6e2f','#547f38','#769b4c'][Math.floor(rng()*4)]
         c.beginPath();c.ellipse(X+s*7,Y,6+rng()*5,12+rng()*7,s*k*.89,0,2*PI);c.fill()
       }
       if(rng()>.33){
         for(let n=0;n<7;n++){
           const t=n*2.4
           c.fillStyle=['#d63466','#a7234b','#fe7491','#ff9aaf'][Math.floor(rng()*4)]
           c.beginPath();c.ellipse(a+sin(t)*10,b+cos(t)*14,6+rng()*7,12+rng()*4,t,0,2*PI);c.fill()
         }
       }
     }
   }else if(tile===3){
     for(let j=0;j<260;j++){
       const x=256+(rng()-.5)*357,y=529-rng()*34
       const d=(rng()-.52)*107+(x-230)*.26
       const h=(46+rng()**2*373)*(1-.83*Math.abs(x-256)/190)
       const g=c.createLinearGradient(x,y,x+d,y-h)
       g.addColorStop(0,'#605028');g.addColorStop(.71,rng()>.55?'#baa343':'#989c4f');g.addColorStop(1,'#e1bf70')
       line(x,y,x+d,y-h,1.7+rng()*3.2,g)
       if(h>285)line(x+d,y-h,x+d+3,y-h-18,7,'#c6ac53')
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
         groups.push([256+(rng()-.5)*(1-f)*86,370-f*328,77-f*49])
       }
     }else{
       const y=small?510:366
       branch(256,544,246,y,small?22:32)
       for(let i=0;i<12;i++){
         const a=(i/11-.5)*2.37+(rng()-.5)*.14
         const x=250+sin(a)*(77+rng()*64),z=y-cos(a)*(84+rng()*66)
         const midX=(small?x:257)+(rng()-.5)*59,midZ=y-27-rng()*25
         branch(small?midX:252,y+9,midX,midZ,6+rng()*9)
         branch(midX,midZ,x,z,6+rng()*6)
         for(let j=0;j<5;j++){
           const angle=a+rng()-.5,u=x+sin(angle)*57,v=z-cos(angle)*(55+rng()*96)
           branch(x,z,u,v,3.2)
           // Leave transparent gutters on all exposed edges of the atlas.
           groups.push([u,v,Math.min(small?39+rng()*48:25+rng()*43,v-15,u-14,498-u)])
           if(small&&j<2)groups.push([x,z+31,50+rng()*47])
         }
       }
     }
     groups.sort((a,b)=>a[1]-b[1])
     for(const [x,y,r] of groups){
       const v=tall?.72:1
       for(let j=0;j<235;j++){
         const t=rng()*PI*2,l=rng()**.55*r
         const X=x+cos(t)*l*v,Y=y+sin(t)*l
         const shade=Math.max(0,Math.min(4,Math.floor(1.72-(Y-y)*2/r+(x-X)*.67/r+rng()*2.4-.89)))
         c.fillStyle=colors[shade]
         c.beginPath();c.ellipse(X,Y,(1.1+rng()*2.9)*v,2.5+rng()*5.1,t+rng()-.5,0,2*PI);c.fill()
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
 const leaves=new T.MeshLambertMaterial({map:leafAtlas(),side:T.DoubleSide,alphaTest:.38})
 leaves.onBeforeCompile=s=>{
   s.uniforms.breeze=wind
   // These normals describe a canopy lit from above on either face.
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
     '#include <normal_fragment_begin>\nnormal *= faceDirection;')
     // A warm transmission lobe for backlit leaves. Use the existing
     // solar light, so no extra lighting pass and no glow at night.
     .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 sunDir=directionalLights[0].direction;
          float back=max(0.,-dot(normal,sunDir));
          float rim=max(0.,-dot(geometryViewDir,sunDir));
          reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*
            vec3(.12,.14,.065)*back*(.33+rim*rim);
        #endif
      `)
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat phase=dot(instanceMatrix[3].xz,vec2(.27,.41));\n'+
      'float sway=sin(phase+1.73*breeze)+.38*sin(phase*.8+3.1*breeze);\n'+
      'transformed.x+=sway*.017*max(0.,position.y)*max(0.,position.y);')
 }
 leaves.customProgramCacheKey=()=>'sandala-foliage-3'
 const cards=[]
 for(let type=0;type<5;type++){
   const pos=[],normal=[],uv=[],idx=[],count=type>=3?2:3
   for(let i=0;i<count;i++){
     const r=type===1?.24:.5
     const a=type===4?(i===0?-.4:.4):i*PI/count,w=cos(a)*r,d=sin(a)*r,o=i*4
     const lean=type===4?.19:0
     pos.push(-w,0,-d-lean,w,0,d-lean,w,1,d+lean,-w,1,-d+lean)
     for(const side of [-1,1,1,-1]){
       const bend=type<=1?.63*side:0
       normal.push(cos(a)*bend-sin(a)*.47,.882,sin(a)*bend+cos(a)*.47)
     }
     const x=(type+(type===1?.26:.008))/5,u=x+(type===1?.096:.1968)
     uv.push(x,0,u,0,u,1,x,1)
     idx.push(o,o+1,o+2,o,o+2,o+3)
   }
   if(type<=1){
     // Peripheral sprays give olive and cypress crowns volume at street
     // height. Only sample foliage, keeping the trunk on the centre axis.
     for(let i=0;i<7;i++){
       const a=2.4*i,dx=cos(a),dz=sin(a),o=pos.length/3
       const taper=type===1?1-.073*i:1-.031*i
       const d=(type===1?.127:.248)*taper,w=(type===1?.174:.232)*taper
       const h=(type===1?.52:.383)+.048*sin(7.3*i)
       const y=(type===1?.137:.302)+i*.057
       const u=(type===1?1.758:1.008)/5,v=u+.234/5
       for(const [s,f] of [[-1,0],[1,0],[1,1],[-1,1]]){
         const l=d*(1.04-f*(type===1?.44:.21))
         const tilt=(type===1?.021:.062)*s*sin(5.3*i)
         pos.push(dx*l+dz*w*s,y+f*h+tilt,dz*l-dx*w*s)
         normal.push(dx*.49+dz*.52*s,.82+.39*f,dz*.49-dx*.52*s)
         uv.push(s<0?u:v,f)
       }
       idx.push(o,o+1,o+2,o,o+2,o+3)
     }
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
 winter:[0xc6cf9b,0xb0cd82,0x9ab06b],
 spring:[0xd9deb4,0xdbdd98,0xbccb74],
 summer:[0xe4d297,0xffd379,0xf5c177],
 autumn:[0xffc08c,0xefa45d,0xe99b5c]
}

// Orient the two ends along each surveyed quadrilateral's long axis.
// The basketball label comes from the registry. Other goal designs
// are illustrative sports equipment, not surveyed structures.
function goalPosts(l,{batch,height,index}){
 const p=l.points
 if(!p||p.length!==4)return
 const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
 const n=distance(p[0],p[1])>distance(p[1],p[2])?0:1
 const ball=l.name.toLowerCase().includes('basketball')
 const w=ball?1.82:Math.min(7.3,distance(p[n],p[(n+3)%4])*.24)
 const stripe=(a,b,color=0xf6f1d8)=>{
   const length=distance(a,b),count=Math.ceil(length/4)
   const dx=(b[0]-a[0])/count,dz=(b[1]-a[1])/count,d=length/count
   const yaw=Math.atan2(dx,dz)
   for(let k=0;k<count;k++){
     const x=a[0]+dx*k,z=a[1]+dz*k
     const lo=height(x,z),hi=height(x+dx,z+dz)
     batch.put('box',color,x+dx/2,(lo+hi)/2+.038,z+dz/2,.118,.02,Math.hypot(d,hi-lo)+.025,yaw,Math.atan2(lo-hi,d))
   }
 }
 for(let j=0;j<4;j++)stripe(p[j],p[(j+1)%4])
 const mid=p.map(([x,z],j)=>[(x+p[(j+1)%4][0])/2,(z+p[(j+1)%4][1])/2])
 stripe(mid[n],mid[n+2])
 const radius=ball?1.8:w*.94
 const point=a=>[l.x+radius*cos(a),l.z+radius*sin(a)]
 for(let j=0;j<28;j++)stripe(point(j*PI/14),point((j+1)*PI/14))
 for(let side=0;side<2;side++){
   const a=p[(n+side*2)%4],b=p[(n+side*2+3)%4]
   const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
   if(!index.clear(x,z,.34))continue
   const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
   const dx=Math.cos(yaw),dz=-Math.sin(yaw)
   const direction=Math.sign((l.x-x)*dz-(l.z-z)*dx)
   const y=height(x,z)
   function box(tint,u,d,v,W,H,D){
     batch.put('box',tint,x+dx*u+dz*d*direction,y+v,z+dz*u-dx*d*direction,W,H,D,yaw)
   }
   if(ball){
     box(0x566574,0,0,1.69,.14,3.56,.14)
     box(0x566574,0,.43,3.45,.11,.14,1.02)
     box(0xf9f1e3,0,.94,3.48,w,1.13,.12)
     box(0x8b2025,0,1.01,3.33,.66,.47,.04)
     box(0xffffff,0,1.04,3.33,.52,.37,.04)
     batch.put('hoop',0xc3341b,x+dz*1.31*direction,y+3.05,z-dx*1.31*direction,.24,.24,.24,yaw,PI/2)
   }else{
     for(const k of [-1,1]){
       box(0xf6f4e9,k*w/2,.07,1.16,.09,2.53,.09)
       box(0xe1e0d6,k*w/2,-.33,2.34,.06,.066,.88)
       box(0x9aaca8,k*w/2,-.78,1.1,.056,2.52,.056)
     }
     box(0xf3f2e9,0,.07,2.39,w+.09,.11,.09)
     box(0xe5e7e2,0,-.78,2.33,w+.09,.066,.062)
   }
 }
}

export function plantCell(cell,near,ctx,season,quality){
 const {index,height,crop,batch}=ctx
 const step=cell.size,rng=generator('hedge'+cell.id),detail=generator('path'+cell.id)
 const [leaf,bush,grass]=tints[season]||tints.spring
 const put=(type,x,z,w,h,tint,angle)=>{
   if(!index.awayFromShops(x,z,w*.5))return
   batch.put(type,tint,x,height(x,z)-(type==='bush'?.22:.08),z,w,h,w,angle)
   if(near&&type==='bush'&&quality>0)ctx.shadows.shade(x,z,w*.57)
 }
 const tree=(x,z,tall,scale)=>{
   const h=(tall?6.6:3.8)*scale
   if(!index.clear(x,z,tall?2.38:2.75)||!index.awayFromShops(x,z,h*(tall?.28:.54)))return
   put(tall?'pine':'olive',x,z,h*(tall?.56:1.08),h,leaf,rng()*PI)
   if(near&&built.has(index.parcel(x,z)?.kind)){
     const y=height(x,z)
     ctx.shadows.shade(x,z,Math.max(1.95,h*(tall?.31:.63)))
     batch.put('drum',0x594735,x,y+h*.133,z,.105*scale,h*.306,.112*scale)
     batch.put('drum',0xb9ac91,x,y-.025,z,1.12,.23,1.12)
     batch.put('drum',0x615035,x,y+.069,z,.966,.066,.966)
   }
 }
 for(const {kind,x,z,scale=1} of cell.plants){
   if(!index.clear(x,z,1.5))continue
   if(kind==='olive'||kind==='cypress')tree(x,z,kind==='cypress',scale)
   if(near&&kind==='bush')put('bush',x,z,2.15*scale,1.23*scale,bush,.12)
   if(near&&kind==='grass')put('stalk',x,z,1.76*scale,.64*scale,grass,.29)
   if(near&&kind==='rock')batch.put('rock',0xaf956f,x,height(x,z),z,.72*scale,.42*scale,.48*scale,.31)
 }
 // Field crops are restricted to an agricultural polygon. A regularly
 // planted broadleaf stand outside a mapped orchard also requires green
 // returns in both Sentinel snapshots. Species are artistic estimates.
 const density=season==='summer'?1:1.15
 const n=Math.floor(step/11)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const x=cell.x+(i+.21+rng()*.57)*step/n,z=cell.z+(j+.21+rng()*.57)*step/n
   const kind=index.parcel(x,z)?.kind
   if(!kind||!index.legal([x,z]))continue
   const planted=farm.has(kind)
   const value=crop?.(x,z)
   const persistent=value?.spring>31&&value?.late>29
   const probability=rng()
   if(kind==='orchard'||(planted&&kind!=='farmland'&&persistent&&probability<.62)){
     tree(x,z,false,.84+rng()*.44)
   }else if(wild.has(kind)&&probability<(['forest','wood'].includes(kind)?.86:.23)){
     tree(x,z,rng()<.34,.83+rng()*.57)
   }else if(built.has(kind)&&index.clearance(x,z)<25&&probability<(kind==='residential'?.72:.27)){
     tree(x,z,rng()<.51,.86+rng()*.46)
   }else if(near&&(planted||wild.has(kind)||built.has(kind))&&index.clear(x,z,1.5)){
     if(!planted&&probability<.74)put('bush',x,z,1.56+detail(),.84+detail()*.82,bush,detail()*PI)
     if(probability<.18&&kind==='scrub'){
       batch.put('rock',0xb69b74,x,height(x,z),z,.37+detail()*.42,.15+detail()*.36,.39,detail()*PI)
     }
   }
 }
 // Small fruit trees fill the narrow yards between the houses.
 if(cell.buildings.length){
   const m=Math.floor(step/7.5)
   for(let i=0;i<m;i++)for(let j=0;j<m;j++){
     const x=cell.x+(i+.2+detail()*.6)*step/m,z=cell.z+(j+.2+detail()*.6)*step/m,r=detail()
     if(r>.74||index.parcel(x,z)?.kind!=='residential'||!index.clear(x,z,1.25)||index.clearance(x,z,6)<3.4)continue
     const h=2.3+r*2.2
     if(r>.6)put('pine',x,z,h*.62,h*1.35,leaf,r*9)
     else put('olive',x,z,h*.92,h,r<.3?0xa8c98a:leaf,r*9)
   }
 }
 // Olive groves stand in rows along their own strip of land.
 const along=quality?6.6:8.4,across=quality?7.4:9
 for(const region of regions){
   const c=cos(region.bearing),s=sin(region.bearing),r=step*.71+4
   const X=cell.x+step/2,Z=cell.z+step/2,U=X*c+Z*s,V=Z*c-X*s
   for(let i=Math.ceil((V-r)/across);i*across<V+r;i++)for(let j=Math.ceil((U-r)/along);j*along<U+r;j++){
     const u=j*along+(i%2)*along*.5,v=i*across,x=u*c-v*s,z=u*s+v*c
     if(x<cell.x||z<cell.z||x>=cell.x+step||z>=cell.z+step||regionAt(x,z)!==region)continue
     if(index.parcel(x,z)?.kind!=='farmland'||!index.legal([x,z]))continue
     const field=strip(x,z)
     if(field.edge<2.6||cultivation(field,crop)!=='olive')continue
     tree(x+(rng()-.5)*.7,z+(rng()-.5)*.7,false,.8+rng()*.34)
   }
 }
 if(!near)return
 const g=Math.floor(step/[6,5,4.4,4][quality])
 const tufts=quality===0?2:3
 for(let i=0;i<g;i++)for(let j=0;j<g;j++){
   const x=cell.x+(i+.38+rng()*.35)*step/g,z=cell.z+(j+.22+rng()*.64)*step/g
   const kind=index.parcel(x,z)?.kind
   if(!farm.has(kind)&&!wild.has(kind))continue
   const wildEdge=wild.has(kind)
   if(kind==='farmland'&&cultivation(strip(x,z),crop)==='soil'&&rng()>.07)continue
   const indexValue=crop?.(x,z)
   const moisture=(season==='summer'||season==='autumn'?indexValue?.late:indexValue?.spring)??25
   if(!wildEdge&&moisture<18&&rng()>.095)continue
   if(!index.clear(x,z,1.97))continue
   const h=(wildEdge?.44:.35+Math.min(1,moisture*.01)*.41)*density
   const angle=rng()*PI
   for(let k=0;k<tufts;k++){
     const u=x+(k-1)*1.07+(.5-rng())*.19,v=z+(rng()-.5)*.54
     const species=season==='winter'||season==='spring'?0xc7dd91:grass
     put('stalk',u,v,1.1+rng()*.8,h*(.68+rng()*.58),species,angle+1.21*k)
   }
 }
 // Small public-space dressing is only used on mapped recreation grounds.
 for(const l of cell.landmarks){
   if(l.kind==='pitch'&&!l.model)goalPosts(l,ctx)
   if(!['park','playground','recreation_ground'].includes(l.kind)||l.model)continue
   const {x,z}=l
   if(!index.clear(x,z,1.5))continue
   const y=height(x,z)
   for(const sign of [-1,1])batch.put('box',0x323338,x+sign*.74,y+.237,z,.092,.56,.58)
   for(let k=0;k<4;k++){
     batch.put('box',0x95623f,x,y+.52,z-.2+.14*k,1.86,.08,.12)
     batch.put('box',0xb98a59,x,y+.638+k*.136,z-.24,1.86,.116,.07)
   }
 }
}
