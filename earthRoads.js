import * as T from 'three'
import {geo,height} from './geo.js'
import {inside} from './wayfinding.js'
import {planCorners,paveCorner,returnScale} from './streetCorners.js'
import {streetFinish,kerbPaint} from './streetProfiles.js'
import {surfaceRepairs,sealAsphalt,streetAtlas,pavers,sequence,ironUV,clearUV,faceUV,lipUV} from './streetFinish.js'

const {sin,cos,PI,min,max,hypot}=Math
const roadDeck=road=>road.surface==='asphalt'
const frontage=e=>e.village&&!e.road.estimated&&!['lane','yard'].includes(e.road.section)&&!e.road.oneway&&!e.road.roundabout&&
  (e.road.kind==='residential'||e.road.kind==='tertiary')&&roadDeck(e.road)
const route60=road=>road.ref==='60'||road.kind==='trunk'

// Only split the visual profile. A way can run from fields through the
// boundary to the centre of town without a single OSM vertex at the gate.
function visualPath(road,village){
 const cuts=village?.entries.filter(p=>p.way===road.id&&p.surface==='asphalt')
 if(!cuts?.length)return road.points
 const points=[road.points[0]]
 for(let i=1;i<road.points.length;i++){
   const [x,z]=road.points[i-1],[a,b]=road.points[i],dx=a-x,dz=b-z
   for(const p of cuts){
     const u=((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)
     if(u>.0001&&u<.9999&&hypot(x+u*dx-p.x,z+u*dz-p.z)<.03)points.push([x+u*dx,z+u*dz])
   }
   points.push(road.points[i])
 }
 return points
}
function rectangle(points){
 let x=Infinity,z=Infinity,r=-Infinity,b=-Infinity
 for(const [a,c] of points){x=min(x,a);z=min(z,c);r=max(r,a);b=max(b,c)}
 return {x,z,r,b}
}

export function indexStreets(){
 const segments=[],boxes=geo.buildings.map(b=>rectangle(b.points))
 const nodes=new Map(),runs=[]
 for(const road of geo.roads){
   const points=visualPath(road,geo.village),width=road.width,run=[]
   const seed=sequence(Number(road.id.slice(1)))
   const value=Math.round((route60(road)?185:road.section==='lane'?223:199)+seed()*30)
   let distance=0
   for(let i=1;i<points.length;i++){
     const [x,z]=points[i-1],[a,b]=points[i]
     const l=hypot(a-x,b-z)
     if(l<.01)continue
     const dx=(a-x)/l,dz=(b-z)/l
     const village=roadDeck(road)&&inside(geo.village?.ring||[],(x+a)/2,(z+b)/2)
     const finish=streetFinish(road,(x+a)*.5,(z+b)*.5,value)
     const edge={road,x,z,a,b,l,dx,dz,distance,half:width/2,cross:0,village,
       arrow:0,yieldAt:0,direction:0,inset:0,outset:0,...finish,
       kerbs:{[-1]:{start:0,end:l},1:{start:0,end:l}},corners:[],repairs:[],
       box:{x:min(x,a),z:min(z,b),r:max(x,a),b:max(z,b)}}
     const prev=run.at(-1)
     if(roadDeck(road)&&!road.roundabout&&l>8)edge.repairs=surfaceRepairs(edge)
     if(prev){
       // Both adjacent verges meet on the same angle bisector.
       const dot=dx*prev.dx+dz*prev.dz
       if(dot>.67){
         edge.inset=(dx*prev.dz-dz*prev.dx)/(1+dot)
         prev.outset=-edge.inset
       }
     }
     run.push(edge)
     segments.push(edge)
     for(const key of [x+':'+z,a+':'+b]){
       if(!nodes.has(key))nodes.set(key,[])
       nodes.get(key).push(edge)
     }
     distance+=l
   }
   if(run.length&&roadDeck(road)&&!road.roundabout)runs.push(run)
 }
 // Teardrop approaches use mapped way order. A two-way street meeting
 // the circle at its first node yields on its reverse (right-hand) lane.
 for(const run of runs){
   const first=run[0],last=run.at(-1),len=last.distance+last.l
   const approach=(key,sign)=>{
     const circle=nodes.get(key).find(e=>e.road.roundabout)
     if(!circle||len<10)return
     const back=circle.half+2.55
     const d=sign>0?len-back:back
     const e=run.find(e=>e.distance+e.l>=d)
     if(e){e.yieldAt=d-e.distance;e.direction=sign}
   }
   if(!first.road.oneway)approach(first.x+':'+first.z,-1)
   approach(last.a+':'+last.b,1)
   if(!first.road.oneway||first.road.kind==='service')continue
   // Pick a straight segment near the middle, away from both merges.
   let best=null,error=Infinity
   for(const e of run){
     const a=max(e.distance+1.82,5.1),b=min(e.distance+e.l-1.82,len-(last.direction?9.2:5.1))
     if(a>b)continue
     const at=max(a,min(b,len*.49)),miss=Math.abs(at-len*.49)
     if(miss<error){error=miss;best=e;best.arrow=at-e.distance}
   }
   for(const e of run)if(e!==best)e.arrow=0
 }
 // Cosmetic crossing on one incoming paved approach of a three-way or
 // larger junction. Never introduce a route or turn based on this marking.
 for(const set of nodes.values()){
   if(set.length<3)continue
   if(set.some(e=>e.road.roundabout)||!set.every(e=>roadDeck(e.road)))continue
   const edge=set.find(e=>e.l>13&&frontage(e)&&e.half>=3&&set.some(q=>q.road!==e.road&&q.x===e.a&&q.z===e.b))
   // 03:19–03:25. One faded transverse band at the second junction,
   // not the generic zebra crossing and blue pedestrian sign.
   if(edge&&edge.road.id!=='w678236166')edge.cross=edge.l-8.4
 }
 planCorners(nodes,frontage,e=>e.village&&e.road.section==='lane'&&!e.road.estimated)
 return (x,z,size)=>{
   const hits=(q,p)=>q.r>=x-p&&q.x<=x+size+p&&q.b>=z-p&&q.z<=z+size+p
   const edges=segments.filter(s=>hits(s.box,10+s.half))
   const buildings=boxes.filter(b=>hits(b,4))
   const within=(a,b)=>a>=x&&b>=z&&a<x+size&&b<z+size
   const clear=(a,b)=>!buildings.some(q=>a>q.x-.55&&a<q.r+.55&&b>q.z-.55&&b<q.b+.55)
   return {x,z,size,within,edges,clear}
 }
}

function pos(e,t,s){
 return [e.x+e.dx*t+e.dz*s,e.z+e.dz*t-e.dx*s]
}
function verge(e,t,s){
 const shift=t===0?e.inset:t===e.l?e.outset:0
 return pos(e,t+s*shift,s)
}
function clearApproach(x,z){
 const v=geo.village
 return !v||!v.circles.some(c=>hypot(x-c.x,z-c.z)<c.r+14)&&
    !v.entries.some(p=>p.surface==='asphalt'&&hypot(x-p.x,z-p.z)<17)
}
function junction(tile,e,x,z,slack,kerb=false){
 return tile.edges.some(o=>{
     if(o===e)return false
     if(o.road===e.road&&e.dx*o.dx+e.dz*o.dz>.67&&
       ((e.a===o.x&&e.b===o.z)||(e.x===o.a&&e.z===o.b)))return false
   const dx=x-o.x,dz=z-o.z
   const d=dx*o.dx+dz*o.dz
   if(kerb&&(d<0||d>o.l))return false
   const f=min(o.l,max(0,d))
   return (dx-f*o.dx)**2+(dz-f*o.dz)**2<(o.half+slack)**2
 })
}

// Encode broken dusty edges and low spots alongside the carriageway in
// the existing streamed road mask. Each patch is anchored to its segment,
// so the profile stays fixed across different tile boundaries and presets.
function layGrit(c,e){
 if(e.l<5)return
 const lane=e.road.section==='lane',rnd=sequence(719*e.x-89*e.z)
 const wetBend=e.road.id==='w123803815'&&e.z>103
 for(const s of [-1,1]){
   const a=e.kerbs[s].start+1.44,b=e.kerbs[s].end-1.44
   if(b-a<2)continue
   const point=(t,d)=>pos(e,t,s*(e.half-d))
   const step=lane?1.15:2.04,count=Math.ceil((b-a)/step)
   c.beginPath();c.moveTo(...point(a,.08))
   for(let i=0;i<=count;i++){
     const d=.22+rnd()**2*(lane?.63:.34)
     c.lineTo(...point(a+(b-a)*i/count,d))
   }
   c.lineTo(...point(b,.08));c.closePath()
   c.globalAlpha=lane?.8:.52;c.fillStyle=e.verge;c.fill()
   for(let i=a+rnd()*5;i<b-2.5;i+=7+rnd()*11){
     const l=Math.min(b-i,2.5+rnd()*6.6),w=(wetBend?1.55:.76)*(.4+rnd()*.6)
     c.beginPath();c.moveTo(...point(i,.31))
     for(let j=1;j<=8;j++)c.lineTo(...point(i+l*j/9,.31+w*sin(j*PI/9)*(.49+rnd()*.61)))
     c.lineTo(...point(i+l,.31));c.closePath()
     c.fillStyle='#b123f3';c.globalAlpha=.69;c.fill()
   }
 }
 c.globalAlpha=1
}

// Project rounded envelopes for each road onto the same substrate. Intersections
// use the union of all carriageways. The 2px gutter is rendered with adjacent
// roads as well, so changing a tile's level does not break a centreline.
export function roadMask(tile,resolution){
 const {x,z,size,edges}=tile
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=resolution+4
 const c=canvas.getContext('2d',{alpha:false})
 const scale=resolution/size
 c.setTransform(scale,0,0,scale,2-x*scale,2-z*scale)
 c.lineJoin=c.lineCap='round'
 function stroke(e,w,color,s=0){
    const dx=s*e.dz,dz=-s*e.dx
    c.strokeStyle=color
    c.lineWidth=w
    c.beginPath();c.moveTo(e.x+dx,e.z+dz);c.lineTo(e.a+dx,e.b+dz);c.stroke()
 }
 for(const e of edges){
   const r=e.road
   if(frontage(e))stroke(e,r.width+2.44,'#0000e9')
   else stroke(e,r.width+.97,'#009344')
 }
 for(const e of edges){
   const {surface,width}=e.road
   if(roadDeck(e.road))continue
   const gravel=surface==='gravel'
   stroke(e,width,gravel?'#00efdd':'#00ee00')
   if(surface==='path')continue
   for(const side of [-1,1]){
     const offset=side*min(.83,e.half*.5)
     stroke(e,.54,gravel?'#00c2c1':'#00b000',offset)
     stroke(e,.19,gravel?'#00dad6':'#00c900',offset)
   }
 }
 // A continuous pale yard at the southern bend, retaining two accesses.
 // The mask's green channel selects the local pale aggregate finish.
 for(const e of edges)if(e.road.section==='yard'){
   c.beginPath()
   for(const [a,b] of e.road.points)c.lineTo(a,b)
   c.closePath();c.fillStyle=c.strokeStyle='#dbf000';c.lineWidth=7.3;c.fill();c.stroke()
   break
 }
 for(const e of edges)if(roadDeck(e.road)&&e.road.section!=='yard')stroke(e,e.road.width,'#a20000')
 for(const e of edges)if(roadDeck(e.road)){
   if(e.road.section==='yard')continue
   if(e.village)stroke(e,e.road.width,e.verge)
   stroke(e,e.road.width-.51,e.tone)
   for(const turn of e.corners)paveCorner(c,turn,e.tone)
 }
 if(resolution>=256)for(const e of edges)if(roadDeck(e.road)){
   if(e.road.section==='yard')continue
   if(!e.road.roundabout){
     const n=!e.road.oneway&&e.half>2.8?2:1
     for(let i=0;i<n;i++)for(const side of [-1,1]){
       const offset=(n===1?0:(i-.5)*e.half)+side*.76
       if(!e.village){stroke(e,.47,e.wear,offset);continue}
       const [x,z]=verge(e,0,offset),[a,b]=verge(e,e.l,offset)
       // No hard circular caps at every digitised bend. The two widths
       // simulate a softer rut around a polished inner contact strip.
       c.beginPath();c.moveTo(x,z);c.lineTo(a,b)
       c.globalAlpha=.22;c.lineWidth=.81;c.strokeStyle=e.wear;c.stroke()
       c.globalAlpha=.53;c.lineWidth=.36;c.stroke()
       c.globalAlpha=1
     }
     if(e.village)layGrit(c,e)
   }
   for(const {tone,points} of e.repairs){
     c.beginPath()
     for(const [a,b] of points)c.lineTo(a,b)
     c.closePath();c.lineWidth=.092;c.strokeStyle='#8a0000';c.fillStyle=tone
     c.fill();c.stroke()
   }
 }
 const texture=new T.CanvasTexture(canvas)
 texture.flipY=false
 texture.anisotropy=2
 texture.repeat.setScalar(resolution/(resolution+4))
 texture.offset.setScalar(2/(resolution+4))
 return texture
}

// Batches for curbs, painted markings and street furniture. Placement and
// markings are regional interpretations, not a record of individual poles.
function materialBatch(textured=false,paint=false){
 const positions=[],colors=[],indices=[],uv=[]
 function inkUV(x,z){
   if(!paint)return clearUV
   const u=264+Math.abs(x*311+z*129)%180,v=261+Math.abs(z*819-x*281)%95
   return [u,v,u+308,v+149]
 }
 function triangle(a,b,c,tint){
   const i=positions.length/3
   if(textured){
     const [x,y,r,s]=inkUV(a[0],a[2])
     uv.push(x/1024,y/512,r/1024,y/512,(x+r)/2048,s/512)
   }
   positions.push(...a,...b,...c)
   for(let j=0;j<3;j++)colors.push(tint.r,tint.g,tint.b)
   indices.push(i,i+1,i+2)
 }
 function quad(a,b,c,d,tint,swatch=undefined){
   const i=positions.length/3
   if(textured){
     const [x,y,r,s]=swatch||inkUV(a[0],a[2])
     uv.push(x/1024,y/512,r/1024,y/512,r/1024,s/512,x/1024,s/512)
   }
   positions.push(...a,...b,...c,...d)
   for(let j=0;j<4;j++)colors.push(tint.r,tint.g,tint.b)
   indices.push(i,i+1,i+2,i+2,i+3,i)
 }
 function exportMesh(material){
   if(!indices.length)return null
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   if(textured)geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geom.setIndex(indices);geom.computeVertexNormals()
   return new T.Mesh(geom,material)
 }
 return {quad,triangle,exportMesh}
}
const tint=h=>new T.Color(h),white=tint(0xe3dbc5),yellow=tint(0xe5ab32),kerb=tint(0xb1a28f)
const red=tint(0xb74236),pale=tint(0xbdae9c),cream=tint(0xddd6c8),gutter=tint(0x696055)
const rail=tint(0x225747),charcoal=tint(0x464646)
const seaGreen=tint(0x78a6a2),wornPaint=tint(0xc6bfac)
const steel=tint(0x57595d),metal=tint(0x889099),shell=tint(0x40434b),signal=tint(0xffd592)
const blue=tint(0x154c9d),ink=tint(0x29272a),drain=tint(0x49444a)
const walk=tint(0xcbb6a7),lip=tint(0x837d75),lid=tint(0xf5f1eb),pitch=tint(0x625d58)

function beam(batch,a,b,r,tone,n=6){
 const direction=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).normalize()
 const side=new T.Vector3(0,0,1)
 if(Math.abs(direction.z)>.96)side.set(0,1,0)
 side.cross(direction).normalize()
 const up=new T.Vector3().crossVectors(direction,side)
 const offset=(pt,k)=>pt.map((v,i)=>v+r*(side.getComponent(i)*cos(k*2*PI/n)+up.getComponent(i)*sin(k*2*PI/n)))
 let lastA=offset(a,0),lastB=offset(b,0)
 for(let k=1;k<=n;k++){
   const p=offset(a,k),q=offset(b,k)
   batch.quad(lastA,p,q,lastB,tone)
   lastA=p;lastB=q
 }
}

export function streetMaterials(){
 const map=streetAtlas()
 const body=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.88,side:T.DoubleSide})
 const marking=new T.MeshLambertMaterial({map,alphaTest:.47,vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const pool=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xffc989})
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#ffffff77');g.addColorStop(.43,'#ffffff3e');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 pool.map=new T.CanvasTexture(canvas)
 return {body,marking,glow,pool,update(brightness){
   glow.visible=pool.visible=brightness>.012
   glow.opacity=brightness
   pool.opacity=brightness*.48
 },wet(rain){
   body.roughness=rain?.53:.88
   body.color.setScalar(rain?.76:1)
 },dispose(){map.dispose();body.dispose();marking.dispose();glow.dispose();pool.map.dispose();pool.dispose()}}
}
export function streetDetail(tile,materials,clearFront=/** @type {(x:number,z:number)=>boolean} */(()=>true),close=true){
 const body=materialBatch(true),paint=materialBatch(true,true),lenses=materialBatch()
 const pools=[],uv=[],indices=[]
 // A single continuous cross section for runs and radiused corners. Lower
 // both faces of the kerb at a crossing and slope the walk up to the rear.
 function slab(start,end,colour,i){
   const a=start(0),b=end(0),c=end(.163),d=start(.163)
   const p=start(1.22,.109),q=end(1.22,.109)
   body.quad(a,b,c,d,colour,faceUV)
   body.quad(a,b,end(0,-.026),start(0,-.026),colour,faceUV)
   body.quad(d,c,q,p,walk,pavers(i))
   body.quad(p,q,end(1.22,-.035),start(1.22,-.035),kerb)
   if(close)paint.quad(start(-.25,.008),end(-.25,.008),end(0,.008),start(0,.008),lip,lipUV)
 }
 function section(at,y,scale=1){
   return (out,h=y)=>{
     const [x,z]=at(out*scale)
     return [x,height(x,z)+(h<0?h:h*scale),z]
   }
 }
 // Drape the glow against the same height function as the roadway.
 function lightPatch(x,z,beam){
   const start=pools.length/3
   for(let j=0;j<5;j++)for(let i=0;i<5;i++){
     const a=x+(i-2)*2.5,b=z+(j-2)*2.5
     pools.push(a,height(a,b)+.037,b)
     uv.push(i/4,j/4)
     if(i*j){
       const k=start+5*j+i
       indices.push(k-6,k-1,k,k-6,k,k-5)
     }
   }
   const [a,h,b]=beam
   for(const d of [-1,1]){
     const k=pools.length/3
     for(let j=0;j<4;j++){
       const dx=(j%2-.5)*1.14
       pools.push(a+dx,h+(j<2?-.74:.74),b+d*dx)
       uv.push(j%2,j<2?0:1)
     }
     indices.push(k,k+1,k+2,k+2,k+1,k+3)
   }
 }
 for(const e of tile.edges){
   if(!roadDeck(e.road)||e.road.section==='yard')continue
   const {distance,l,half,road}=e,urban=frontage(e),highway=route60(road)
   const inset=urban?0:highway&&!road.oneway?.58:.28
   const corner=(f,d,h=.011)=>{
      const [x,z]=verge(e,f,d)
      return [x,height(x,z)+h,z]
   }
   const strip=(t,u,a,b,h=.011)=>[corner(t,a,h),corner(u,a,h),corner(u,b,h),corner(t,b,h)]
   if(close&&!road.roundabout&&l>8)sealAsphalt(e,tile,paint,height,{pitch,gutter})
   const bend=road.id==='w678236166'&&e.x>=-168.12
   if(bend&&e.l>20&&e.z> -134){
     const m=e.l-13.3,[x,z]=pos(e,m,0)
     if(tile.within(x,z)){
       for(let j=0;j<12;j++){
         const edge=(j/6-1)*(half-.24),w=(half-.24)/6
         paint.quad(...strip(m,m+.28+.056*sin(j*7),edge,edge+w-.02),wornPaint)
       }
       for(const k of [-1,1]){
         const d=half*k*.52
         paint.triangle(corner(m,d-.69),corner(m,d+.69),corner(m-k*1.58,d),white)
       }
     }
   }
   for(const {at,steps,taper} of e.corners){
     const [x,z]=at(.5)
     if(!tile.within(x,z))continue
     const face=f=>section(d=>at(f,d),.116,returnScale(taper,f))
     let a=face(0)
     for(let j=1;j<=steps;j++){
       const b=face(j/steps)
       const turn=Math.hypot(x+104.61,z+111.69)<10||Math.hypot(x+157.28,z+205.09)<10
       slab(a,b,turn?(j%2?cream:charcoal):j%3?kerb:pale,j);a=b
     }
   }
   if(e.arrow){
     const m=e.arrow,[x,z]=pos(e,m,0)
     if(tile.within(x,z)&&!junction(tile,e,x,z,.38)){
       paint.quad(...strip(m-1.61,m-.52,-.113,.113),white)
       paint.quad(...strip(m-.52,m+.42,-.113,.113),white)
       paint.triangle(corner(m+.42,-.57),corner(m+.42,.57),corner(m+1.62,0),white)
     }
   }
   if(e.direction){
     const {yieldAt:m,direction:dir}=e,[x,z]=pos(e,m,0)
     if(tile.within(x,z)){
       // Keep the triangles inside the painted shoulder, clear of the centre line.
       const lane=(road.oneway?2*half:half)-inset,mid=road.oneway?inset*.5:-dir*lane*.5
       const count=Math.max(3,Math.floor((lane-.42)/.62))
       for(let i=0;i<count;i++){
         const d=mid+(i-(count-1)/2)*.62
         paint.triangle(corner(m,d-.246),corner(m,d+.246),corner(m-dir*.64,d),white)
       }
     }
   }
   if(e.cross){
     const m=e.cross,[cx,cz]=pos(e,m,0)
     if(tile.within(cx,cz)){
        const count=Math.floor((half*2-.24)/.8)
        for(let j=0;j<count;j++){
          const stripe=(j-(count-1)*.5)*.8
          paint.quad(...strip(m-1.13,m,stripe-.2,stripe+.2),white)
          paint.quad(...strip(m,m+1.13,stripe-.2,stripe+.2),white)
        }
        const side=-half-1.34
        const [x,z]=pos(e,m-1.77,side)
        if(tile.clear(x,z)&&clearFront(x,z)&&clearApproach(x,z)&&!junction(tile,e,x,z,.72)){
          const base=height(x,z)
          const p=(s,y,thickness=0)=>[x+s*e.dz-thickness*e.dx,base+y,z-s*e.dx-thickness*e.dz]
          beam(body,p(0,-.14),p(0,2.8),.047,steel)
          body.quad(p(-.38,2.14,.06),p(.38,2.14,.06),p(.38,2.9,.06),p(-.38,2.9,.06),white)
          body.quad(p(-.35,2.17,.067),p(.35,2.17,.067),p(.35,2.87,.067),p(-.35,2.87,.067),blue)
          body.quad(p(-.312,2.224,.075),p(.312,2.224,.075),p(.011,2.791,.075),p(-.011,2.791,.075),white)
          for(const sign of [-1,1]){
            beam(body,p(.006,2.455,.085),p(.127*sign,2.287,.085),.023,ink,4)
            beam(body,p(-.037,2.554,.085),p(.101*sign,2.423,.085),.018,ink,4)
          }
          beam(body,p(.006,2.442,.085),p(-.037,2.567,.085),.031,ink,4)
          beam(body,p(-.04,2.609,.08),p(-.04,2.609,.114),.035,ink,8)
        }
     }
   }
   if((urban||road.section==='lane')&&close){
     const rnd=sequence(e.x*2371+e.z*712)
     // Covers follow the service run, with varied position and spacing.
     for(let t=5+rnd()*19;t<l-2;t+=23+19*rnd()){
       const d=(rnd()-.5)*half,[x,z]=pos(e,t,d)
       if(!tile.within(x,z)||junction(tile,e,x,z,.8)||e.cross&&Math.abs(t-e.cross)<2)continue
       const r=.346+.066*rnd()
       paint.quad(...strip(t-r,t+r,d-r,d+r,.014),lid,ironUV)
     }
     for(let t=13.5-distance%27;t<l-.8;t+=27){
       if(t<.4)continue
       const side=Math.floor((distance+t)/27)%2?1:-1
       const d=side*(half-.53),[x,z]=pos(e,t,d)
       if(!tile.within(x,z)||junction(tile,e,x,z,.83)||e.cross&&Math.abs(t-e.cross)<2.2)continue
       paint.quad(...strip(t,t+.69,d-.213,d+.213,.009),drain,clearUV)
       for(let k=0;k<8;k++){
         const j=t+.046+k*.079
         paint.quad(...strip(j,j+.051,d-.174,d+.174,.013),ink,clearUV)
       }
     }
   }
   // Residential streets, service drives and roundabouts stay unlined.
   // Shoulders follow the rural section of a connector, ending at town.
   if(road.roundabout)continue
   const spine=highway||road.kind==='tertiary'&&!bend
   if(!spine&&!urban)continue
   const n=spine?Math.ceil(l/(e.cross?1.07:1.83)):0
   for(let i=0;i<n;i++){
      const t=i*l/n,u=i+1===n?l:(i+1)*l/n,m=(t+u)*.5
      const [x,z]=pos(e,m,0)
      if(!tile.within(x,z))continue
      if(spine&&!road.oneway&&(!e.cross||Math.abs(m-e.cross)>2.2)&&!junction(tile,e,x,z,1)){
         // Maintain lane dash phase when a way is split at a surveyed node.
         const cycle=highway?11.8:urban?8.7:10.6,mark=highway?4.15:urban?2.76:3.34
         const start=Math.floor((distance+t)/cycle)*cycle-distance
         if(start+mark>t)paint.quad(...strip(t,min(u,start+mark),-.055,.055),white)
         if(start+cycle<u)paint.quad(...strip(start+cycle,u,-.055,.055),white)
      }
      if(!urban)for(const s of [-1,1]){
        const [a,b]=pos(e,m,half*s)
        if(junction(tile,e,a,b,.8))continue
        if(road.oneway&&s>0)continue
        paint.quad(...strip(t,u,(half-inset-.061)*s,(half-inset+.061)*s),yellow)
      }
   }
   if(!urban)continue
   for(const s of [-1,1]){
     const {start,end}=e.kerbs[s],cross=e.cross
     const cuts=[start]
     if(cross)for(const d of [-2.12,-1.15,1.15,2.12]){
       if(cross+d>start+.21&&cross+d<end-.21)cuts.push(cross+d)
     }
     // Residential driveway skirts are cosmetic. Their placement is seeded
     // independently on opposite sides and leaves the crossing clear.
     const skirts=[]
     if(close&&road.kind==='residential'){
       const random=sequence(e.x*1319+e.z*533+s*45741)
       for(let p=start+6+random()*11;p<end-4;p+=18+random()*12){
         if(cross&&Math.abs(p-cross)<7)continue
         skirts.push(p)
         cuts.push(p-2.23,p-1.51,p+1.51,p+2.23)
       }
       cuts.sort((a,b)=>a-b)
     }
     cuts.push(end)
     let block=Math.floor(distance)
     const at=t=>{
       let y=cross?.014+.102*min(1,max(0,(Math.abs(t-cross)-1.15)/.97)):.116
       for(const d of skirts)y=min(y,.029+.087*max(0,(Math.abs(t-d)-1.51)/.72))
       return section(d=>verge(e,t,s*(half+d)),y)
     }
     for(let j=1;j<cuts.length;j++){
       const from=cuts[j-1],to=cuts[j],count=Math.max(1,Math.round((to-from)/(close||cross?1.19:2.67)))
       let t=from
       for(let i=1;i<=count;i++,block++){
         const u=i===count?to:from+(to-from)*i/count,m=(t+u)*.5
         const [x,z]=pos(e,m,s*half)
         if(tile.within(x,z)&&!junction(tile,e,x,z,.15,true)){
           const crossing=cross&&Math.abs(m-cross)<4.06
           const mosque=s===1&&road.id==='w123803818'&&z>11&&z<42||
             s===1&&road.id==='w123803810'&&x>22&&x<55
           const school=road.id==='w123803809'&&s===-1&&x> -80&&x< -10
           const band=kerbPaint(road,x,z,s)
           const colour=band==='stop'?(block%2?red:yellow):crossing||band==='red'?(block%2?red:cream):band==='black'?(block%2?charcoal:cream):block%3?kerb:pale
           slab(at(t),at(u),colour,block)
           if(close&&(mosque||school)&&!crossing&&u-t>.7&&clearFront(x,z)){
             const pt=(f,h)=>corner(t+(u-t)*f,s*(half+.19),h+.11)
             beam(body,pt(0,-.07),pt(0,1.02),.038,rail)
             beam(body,pt(1,-.07),pt(1,1.02),.038,rail)
             for(const h of [.36,.79])for(let k=0;k<5;k++){
               const p=f=>pt(f,h+.24*4*f*(1-f))
               beam(body,p(k/5),p((k+1)/5),.024,rail,4)
             }
           }
         }
         t=u
       }
     }
   }
   const spacing=road.kind==='residential'?36:31
   for(let t=11-distance%spacing;t<l;t+=spacing){
      if(t<0)continue
      const side=Math.floor((distance+t)/spacing)%2?1:-1
      const d=(half+1.41)*side,[x,z]=pos(e,t,d)
      if(!tile.within(x,z)||!clearApproach(x,z)||junction(tile,e,x,z,1.32)||
        !tile.clear(x,z)||!clearFront(x,z)||e.cross&&Math.abs(t-e.cross)<4.7)continue
      const y=height(x,z)
      const point=(offset,h,advance=0)=>{
         const [a,b]=pos(e,t+advance,d-offset*side)
         return [a,y+h,b]
      }
      const lamp=bend||road.id==='w123803822'&&x<0&&z< -110?seaGreen:metal
      beam(body,point(0,-.2),point(0,6.3),.077,lamp)
      beam(body,point(0,-.1),point(0,.56),.135,steel)
      beam(body,point(0,6.25),point(.32,6.64),.058,lamp)
      beam(body,point(.32,6.64),point(1.32,6.8),.05,lamp)
      beam(body,point(1.19,6.8),point(2.07,6.8),.131,shell)
      const pane=[point(1.19,6.66,-.137),point(2.06,6.66,-.137),point(2.06,6.66,.137),point(1.19,6.66,.137)]
      lenses.quad(...pane,signal)
      const [lx,lz]=pos(e,t,d-side*2.6)
      lightPatch(lx,lz,point(1.63,6.61))
   }
 }
 const objects=[body.exportMesh(materials.body),paint.exportMesh(materials.marking),lenses.exportMesh(materials.glow)]
 if(objects[0])objects[0].receiveShadow=objects[0].castShadow=true
 if(objects[1])objects[1].receiveShadow=true
 if(pools.length){
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(pools,3))
   geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices)
   objects.push(new T.Mesh(geom,materials.pool))
 }
 return objects.filter(Boolean)
}
