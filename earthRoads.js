import * as T from 'three'
import {geo,height} from './geo.js'
import paversURL from './assets/streets/pavement_04_diff_1k.jpg'
import {islands,streetLife} from './streetFurniture.js'

const {sin,cos,PI,min,max,hypot}=Math
const urban=road=>road.surface==='asphalt'&&road.width>=5&&road.kind!=='trunk'&&!road.roundabout
const roadDeck=road=>road.surface==='asphalt'
function rectangle(points){
 let x=Infinity,z=Infinity,r=-Infinity,b=-Infinity
 for(const [a,c] of points){x=min(x,a);z=min(z,c);r=max(r,a);b=max(b,c)}
 return {x,z,r,b}
}

export function indexStreets(shops=[],local=[]){
 const reservations=local.filter(site=>site.decor).map(({decor:{x,z,width}})=>({x,z,r:width*.5+1.65}))
 const segments=[],boxes=geo.buildings.map(b=>rectangle(b.points))
 const nodes=new Map()
 const circles=islands(geo.roads)
 for(const road of geo.roads){
   const {points,width}=road
   let distance=0
   for(let i=1;i<points.length;i++){
     const [x,z]=points[i-1],[a,b]=points[i]
     const l=hypot(a-x,b-z)
     if(l<.01)continue
     const dx=(a-x)/l,dz=(b-z)/l
     const edge={road,x,z,a,b,l,dx,dz,distance,half:width/2,cross:0,start:0,end:0,entry:false,exit:false,
       box:{x:min(x,a),z:min(z,b),r:max(x,a),b:max(z,b)}}
     segments.push(edge)
     for(const key of [x+':'+z,a+':'+b]){
       if(!nodes.has(key))nodes.set(key,[])
       nodes.get(key).push(edge)
     }
     distance+=l
   }
 }
 // Cosmetic crossing on one incoming paved approach of a three-way or
 // larger junction. Never introduce a route or turn based on this marking.
 for(const [key,set] of nodes){
   // Offset lines on adjoining spans meet on the angle bisector, including
   // at a T where the through road shouldn't lose the opposite sidewalk.
   for(const e of set){
     const start=key===e.x+':'+e.z
     const o=set.find(q=>q!==e&&q.road===e.road&&(start?q.a===e.x&&q.b===e.z:q.x===e.a&&q.z===e.b))
     if(o){
       const tan=(e.dx*o.dz-e.dz*o.dx)/max(.01,1+e.dx*o.dx+e.dz*o.dz)
       const limit=min(1.1,.45*min(e.l,o.l)/(e.half+1.55))
       e[start?'start':'end']=max(-limit,min(limit,tan))
     }
     if(set.length>=3)e[start?'entry':'exit']=true
   }
   if(set.length<3)continue
   const edge=set.filter(e=>e.l>=10&&urban(e.road)&&e.half>=3&&!e.cross)
      .sort((a,b)=>b.l-a.l)[0]
   if(edge)edge.cross=key===edge.x+':'+edge.z?6.7:edge.l-6.7
 }
 return (x,z,size)=>{
   const hits=(q,p)=>q.r>=x-p&&q.x<=x+size+p&&q.b>=z-p&&q.z<=z+size+p
   const edges=segments.filter(s=>hits(s.box,10+s.half))
   const buildings=boxes.filter(b=>hits(b,4))
   const within=(a,b)=>a>=x&&b>=z&&a<x+size&&b<z+size
   const clear=(a,b)=>!buildings.some(q=>a>q.x-.55&&a<q.r+.55&&b>q.z-.55&&b<q.b+.55)&&
     !reservations.some(q=>(a-q.x)**2+(b-q.z)**2<q.r*q.r)
   const access=(a,b,d)=>shops.some(s=>Math.hypot(s.roadX-a,s.roadZ-b)<d+2)
   return {x,z,size,within,edges,clear,access,circles}
 }
}

function pos(e,t,s){
 return [e.x+e.dx*t+e.dz*s,e.z+e.dz*t-e.dx*s]
}
function verge(e,t,s){
 return pos(e,t+s*(e.start+(e.end-e.start)*t/e.l),s)
}
function junction(tile,e,x,z,slack){
 return tile.edges.some(o=>{
   if(o===e||o.road===e.road&&((o.a===e.x&&o.b===e.z)||(o.x===e.a&&o.z===e.b)))return false
   const dx=x-o.x,dz=z-o.z
   const f=min(o.l,max(0,dx*o.dx+dz*o.dz))
   return (dx-f*o.dx)**2+(dz-f*o.dz)**2<(o.half+slack)**2
 })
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
   if(urban(r))stroke(e,r.width+3.16,'#0000e9')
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
 for(const e of edges)if(roadDeck(e.road))stroke(e,e.road.width,'#b00000')
 for(const e of edges)if(roadDeck(e.road)){
   stroke(e,e.road.width-.55,'#f40000')
 }
 for(const e of edges)if(roadDeck(e.road)){
   if(resolution>=320){
     const n=!e.road.oneway&&e.half>2.8?2:1
     for(let i=0;i<n;i++)for(const side of [-1,1]){
       const offset=(n===1?0:(i-.5)*e.half)+side*.76
       stroke(e,.66,'#e40000',offset)
       stroke(e,.34,'#d90000',offset)
     }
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
function materialBatch(){
 const positions=[],colors=[],indices=[],uv=[]
 function quad(a,b,c,d,tint,coords=null){
   const i=positions.length/3
   positions.push(...a,...b,...c,...d)
   if(coords)uv.push(...coords)
   for(let j=0;j<4;j++)colors.push(tint.r,tint.g,tint.b)
   indices.push(i,i+1,i+2,i+2,i+3,i)
 }
 function exportMesh(material){
   if(!indices.length)return null
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   if(uv.length)geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geom.setIndex(indices);geom.computeVertexNormals()
   return new T.Mesh(geom,material)
 }
 return {quad,exportMesh}
}
const tint=h=>new T.Color(h),white=tint(0xe3dbc5),yellow=tint(0xe29b23),kerb=tint(0xb1a28f)
const steel=tint(0x57595d),metal=tint(0x889099),shell=tint(0x40434b),signal=tint(0xffd592)
const post=tint(0xb6ab96),rubber=tint(0x372e26)
const blue=tint(0x154c9d),ink=tint(0x29272a),drain=tint(0x49444a)
const red=tint(0xb74234),paving=new T.Color(2.75,2.82,2.98),clay=new T.Color(3.45,1.96,1.77),tactile=new T.Color(5,3.4,1.3)
const crack=tint(0x3c393b),gutter=tint(0x766e61)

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
 const body=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const map=new T.TextureLoader().load(paversURL)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
 const pavement=new T.MeshStandardMaterial({vertexColors:true,map,side:T.DoubleSide,roughness:.89})
 const marking=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const pool=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xffc989})
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#ffffff77');g.addColorStop(.43,'#ffffff3e');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 pool.map=new T.CanvasTexture(canvas)
 return {body,marking,pavement,glow,pool,update(brightness,weather){
   pavement.roughness=weather==='rain'?.49:.89
   glow.visible=pool.visible=brightness>.012
   glow.opacity=brightness
   pool.opacity=brightness*.48
 },dispose(){body.dispose();map.dispose();pavement.dispose();marking.dispose();glow.dispose();pool.map.dispose();pool.dispose()}}
}
export function streetDetail(tile,materials){
 const body=materialBatch(),paint=materialBatch(),lenses=materialBatch(),walk=materialBatch()
 const pools=[],uv=[],indices=[]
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
   if(!roadDeck(e.road))continue
   const {distance,l,half,road}=e
   const strip=(t,u,a,b,h=.019)=>{
      const corner=(f,d)=>{
         const [x,z]=pos(e,f,d)
         return [x,height(x,z)+h,z]
      }
      return [corner(t,a),corner(u,a),corner(u,b),corner(t,b)]
   }
   if(e.cross){
     const m=e.cross,[cx,cz]=pos(e,m,0)
     if(tile.within(cx,cz)){
        for(let stripe=-half+.4;stripe+.39<half-.12;stripe+=.8){
          paint.quad(...strip(m-1.13,m+1.13,stripe,stripe+.39,.02),white)
        }
        const side=-half-.59
        const [x,z]=pos(e,m-1.77,side)
        if(tile.clear(x,z)&&!junction(tile,e,x,z,.4)){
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
   if(urban(road)){
     for(let t=13.5-distance%27;t<l-.8;t+=27){
       if(t<.4)continue
       const side=Math.floor((distance+t)/27)%2?1:-1
       const d=side*(half-.53),[x,z]=pos(e,t,d)
       if(!tile.within(x,z)||junction(tile,e,x,z,.83))continue
       paint.quad(...strip(t,t+.69,d-.213,d+.213,.02),drain)
       for(let k=0;k<8;k++){
         const j=t+.046+k*.079
         paint.quad(...strip(j,j+.051,d-.174,d+.174,.025),ink)
       }
     }
   }
   const n=Math.ceil(l/(urban(road)?1.17:2))
   for(let i=0;i<n;i++){
      const t=i*l/n,u=(i+1)*l/n,m=(t+u)*.5
      const [x,z]=pos(e,m,0)
      if(!tile.within(x,z))continue
      if(!road.oneway&&half>3.55&&(!e.cross||Math.abs(m-e.cross)>2.2)&&!junction(tile,e,x,z,1)){
         // Maintain lane dash phase when a way is split at a surveyed node.
         const cycle=7.5,mark=3.16
         const start=Math.floor((distance+t)/cycle)*cycle-distance
         if(start+mark>t)paint.quad(...strip(t,min(u,start+mark),-.055,.055),white)
         if(start+cycle<u)paint.quad(...strip(start+cycle,u,-.055,.055),white)
      }
      for(const s of [-1,1]){
        const [a,b]=verge(e,m,half*s)
        if(junction(tile,e,a,b,.48))continue
        if(road.kind==='trunk'||road.kind==='tertiary'||road.oneway){
          const ends=(q,d)=>{
            const [X,Z]=verge(e,q,d*s)
            return [X,height(X,Z)+.019,Z]
          }
          paint.quad(ends(t,half-.28),ends(u,half-.28),ends(u,half-.155),ends(t,half-.155),road.kind==='trunk'?yellow:white)
        }
        if(!urban(road))continue
        const [ox,oz]=verge(e,m,(half+1.55)*s)
        if(junction(tile,e,ox,oz,.24))continue
        const near=Math.abs(m-e.cross)
        const crossing=e.cross&&near<1.44
        const corner=e.entry&&t<8||e.exit&&u>l-8
        // Each kerb stone drops at the crossing. The walking surface is
        // tiled along the street instead of being fixed to the world axes.
        function edgePoint(q,offset,h){
          const [X,Z]=verge(e,q,(half+offset)*s)
          const ramp=e.cross?min(1,max(0,Math.abs(q-e.cross)-1.05)):1
          return [X,height(X,Z)+(h>.03?.022+(h-.022)*ramp:h),Z]
        }
        const point=(offset,h)=>[edgePoint(t,offset,h),edgePoint(u,offset,h)]
        const band=(batch,A,B,color,uv=null)=>batch.quad(A[0],A[1],B[1],B[0],color,uv)
        const face=point(0,.118),rim=point(.185,.122),outer=point(1.55,.106)
        tile.walk?.add(face,outer)
        const tone=corner?((i%2)?red:white):i%5===0?post:kerb
        band(body,point(-.012,-.055),face,tone)
        band(body,face,rim,tone)
        band(body,outer,point(1.55,-.05),kerb)
        band(paint,point(-.162,.014),point(-.012,.014),gutter)
        const v=(distance+t)/2.35,w=(distance+u)/2.35
        const sidewalk=road.kind==='residential'&&parseInt(road.id.slice(1),10)%4!==0?clay:paving
        band(walk,rim,outer,crossing?tactile:sidewalk,[0,v,0,w,.58,w,.58,v])
        if(i===0||i===n-1){
          const j=i===0?0:1
          body.quad(rim[j],outer[j],point(1.55,-.05)[j],point(0,-.055)[j],kerb)
        }
        if(!corner&&i%3===0)paint.quad(...strip(t,t+.015,s*(half-.32),s*(half-.02),.019),crack)
      }
   }
   if(half<2.7)continue
   const spacing=urban(road)?28:42
   for(let t=11-distance%spacing;t<l;t+=spacing){
      if(t<0)continue
      const side=Math.floor((distance+t)/spacing)%2?1:-1
      const d=(half+.62)*side,[x,z]=pos(e,t,d)
      if(!tile.within(x,z)||junction(tile,e,x,z,.44)||!tile.clear(x,z)||tile.access(x,z,4))continue
      const y=height(x,z)
      const point=(offset,h,advance=0)=>{
         const [a,b]=pos(e,t+advance,d-offset*side)
         return [a,y+h,b]
      }
      beam(body,point(0,-.2),point(0,6.3),.077,metal)
      beam(body,point(0,-.1),point(0,.56),.135,steel)
      beam(body,point(0,6.25),point(.32,6.64),.058,metal)
      beam(body,point(.32,6.64),point(1.32,6.8),.05,metal)
      beam(body,point(1.19,6.8),point(2.07,6.8),.131,shell)
      const pane=[point(1.19,6.66,-.137),point(2.06,6.66,-.137),point(2.06,6.66,.137),point(1.19,6.66,.137)]
      lenses.quad(...pane,signal)
      const [lx,lz]=pos(e,t,d-side*2.6)
      lightPatch(lx,lz,point(1.63,6.61))
   }
   if(!urban(road)||l<19)continue
   // Span utilities only along a continuous residential frontage.
   let previous=null
   for(let t=3;t<l-1;t+=29){
     const [x,z]=pos(e,t,-half-1.21)
     if(!tile.clear(x,z)||junction(tile,e,x,z,.9)||tile.access(x,z,4)){previous=null;continue}
     const y=height(x,z)
     const pole=(s,h)=>[x+s*e.dz,y+h,z-s*e.dx]
     const fixture=pole(0,8.18)
     if(tile.within(x,z)){
       beam(body,pole(0,-.24),pole(0,8.32),.109,post)
       beam(body,pole(-.69,8.18),pole(.69,8.18),.058,steel,4)
       if(previous){
         for(const side of [-.52,.52]){
           let prior
           for(let j=0;j<=4;j++){
             const f=j/4,pt=fixture.map((v,k)=>previous[k]*(1-f)+v*f)
             pt[0]+=e.dz*side;pt[2]-=e.dx*side;pt[1]-=1.77*f*(1-f)
             if(prior)beam(body,prior,pt,.014,rubber,3)
             prior=pt
           }
         }
       }
     }
     previous=fixture
   }
 }
 streetLife({tile,body,paint,beam,pos,junction,height})
 const objects=[body.exportMesh(materials.body),paint.exportMesh(materials.marking),lenses.exportMesh(materials.glow),walk.exportMesh(materials.pavement)]
 if(objects[0])objects[0].receiveShadow=objects[0].castShadow=true
 if(objects[1])objects[1].receiveShadow=true
 if(objects[3])objects[3].receiveShadow=true
 if(pools.length){
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(pools,3))
   geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices)
   objects.push(new T.Mesh(geom,materials.pool))
 }
 return objects.filter(Boolean)
}
