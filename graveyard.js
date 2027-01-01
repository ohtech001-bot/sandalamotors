import * as T from 'three'
import {contains,generator} from './habitatIndex.js'

// Sandala's cemetery as the owner's drive passes it (film seconds 272–289 and
// 777–782): a stained concrete wall along both streets, two gates, a rusted
// picket fence to the south, a steel mourning canopy inside the east wall, a
// palm, pines and floodlight masts, and white headstones above the wall.
// Individual graves are invented and carry no names. Metres, +X east, +Z south.

/** @typedef {[x:number, y:number, z:number]} XYZ */
const {sin,cos,PI}=Math,wallTop=1.5
// The dead lie on their right side facing Mecca, so every grave runs across
// the bearing of 157 degrees with the head to the west.
const qibla=157*PI/180,along=[cos(qibla),sin(qibla)].map(v=>-v),
  ax=-along[0],az=-along[1],bx=-az,bz=ax

function rough(c,rng,x,y,w,h,n,tones,min,max){
  for(let i=0;i<n;i++){
    c.fillStyle=tones[Math.floor(rng()*tones.length)];c.globalAlpha=.04+rng()*.13
    c.beginPath();c.ellipse(x+rng()*w,y+rng()*h,min+rng()*max,(min+rng()*max)*.5,rng()*3,0,7);c.fill()
  }
  c.globalAlpha=1
}

// One sheet serves everything that is not foliage. The upper bands tile.
function sheet(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d'),rng=generator('weathered concrete')
  const clip=(x,y,w,h,draw)=>{c.save();c.beginPath();c.rect(x,y,w,h);c.clip();draw();c.restore()}
  // 0–256: cement render, pale where it has flaked, black with lichen on top.
  clip(0,0,1024,256,()=>{
    const g=c.createLinearGradient(0,0,0,256)
    for(const [t,v] of /** @type {[number,string][]} */([[0,'#5a5446'],[.09,'#776d5a'],[.3,'#948468'],[.75,'#9b876a'],[1,'#85735a']]))g.addColorStop(t,v)
    c.fillStyle=g;c.fillRect(0,0,1024,256)
    rough(c,rng,0,0,1024,256,620,['#3f382b','#b09671','#75603f','#a78f6d'],3,26)
    // Board marks of the shuttering, then damp running down from the top.
    for(let y=22;y<256;y+=31){c.fillStyle='rgba(52,44,32,.16)';c.fillRect(0,y+rng()*4,1024,2);c.fillStyle='rgba(214,197,166,.1)';c.fillRect(0,y+5,1024,9)}
    c.filter='blur(5px)'
    for(let i=0;i<95;i++){
      const x=rng()*1024,l=25+rng()**2*190,w=6+rng()*30,s=c.createLinearGradient(0,0,0,l)
      s.addColorStop(0,'rgba(42,39,31,.34)');s.addColorStop(1,'rgba(42,39,31,0)')
      c.fillStyle=s;c.fillRect(x,-8,w,l)
    }
    c.filter='none'
    for(let i=0;i<15;i++){
      const x=40+rng()*930,y=75+rng()*150,r=8+rng()*25
      c.fillStyle=rng()<.5?'#b3a082':'#bdac8f';c.globalAlpha=.5;c.beginPath()
      for(let k=0;k<23;k++){const a=k*PI/11.5,q=r*(.68+rng()*.4);c.lineTo(x+cos(a)*q*1.7,y+sin(a)*q*.72)}
      c.fill();c.globalAlpha=1
    }
    c.strokeStyle='rgba(38,31,22,.55)';c.lineWidth=1.3
    for(const x of [255,611,870]){c.beginPath();c.moveTo(x,0);for(let y=0;y<256;y+=20)c.lineTo(x+rng()*8-4,y+20);c.stroke()}
  })
  // 256–512: packed soil with pebbles and winter weeds.
  clip(0,256,1024,256,()=>{
    c.fillStyle='#8b7757';c.fillRect(0,256,1024,256)
    rough(c,rng,0,256,1024,256,700,['#6d5a3d','#a8926d','#5f6a39','#75824a','#c0ab87'],3,24)
    for(let i=0;i<2300;i++){c.fillStyle=['#b9a98a','#6f6147','#cfc2a5','#6e7d3f','#556531'][i%5];c.globalAlpha=.6;c.fillRect(rng()*1024,256+rng()*256,1+rng()*3,1+rng()*3)}
    c.globalAlpha=1
  })
  // 512–576 rust, 576–704 marble, 704–768 plain white.
  clip(0,512,1024,64,()=>{
    c.fillStyle='#6a4a37';c.fillRect(0,512,1024,64)
    rough(c,rng,0,512,1024,64,420,['#8d5232','#3c2d26','#a1663d','#52483f'],2,12)
  })
  clip(0,576,1024,128,()=>{
    c.fillStyle='#e6e3da';c.fillRect(0,576,1024,128)
    rough(c,rng,0,576,1024,128,260,['#b7b4a8','#fbfaf4','#a29d8d','#cfc6ae'],3,20)
    c.strokeStyle='rgba(122,120,113,.22)'
    for(let i=0;i<22;i++){let x=rng()*1024,y=576;c.beginPath();c.moveTo(x,y);while(y<704){x+=rng()*34-12;y+=12;c.lineTo(x,y)}c.stroke()}
  })
  c.fillStyle='#fff';c.fillRect(0,704,1024,64)
  // 768–1024: four headstones, then a palm frond.
  for(let i=0;i<4;i++){
    const x=i*160
    c.fillStyle=['#edebe3','#dedad0','#d9ccb2','#4c4d4f'][i];c.fillRect(x,768,160,256)
    clip(x,768,160,256,()=>rough(c,rng,x,768,160,256,90,i===3?['#2f3032','#6b6c6e']:['#b9b4a4','#fff','#9d9887'],3,20))
    c.strokeStyle=c.fillStyle=i===3?'#d6bb78':i===1?'#8b6f35':'#34342f'
    c.lineWidth=2.5;c.beginPath();c.moveTo(x+18,1014);c.lineTo(x+18,848);c.quadraticCurveTo(x+80,764,x+142,848);c.lineTo(x+142,1014);c.stroke()
    c.font='bold 30px "Noto Naskh Arabic","Traditional Arabic",Tahoma,serif';c.textAlign='center';c.direction='rtl'
    c.fillText('الفاتحة',x+80,872)
    // Worn lines. They cannot be read, on purpose.
    for(let k=0;k<4;k++){
      let q=x+42+rng()*10;c.globalAlpha=.66
      while(q<x+116){const w=3+rng()*11;c.fillRect(q,902+k*25+rng()*3,w,2.5);if(rng()<.5)c.fillRect(q+w*.6,894+k*25,2,8);q+=w+3}
      c.globalAlpha=1
    }
  }
  c.clearRect(640,768,384,256)
  c.strokeStyle='#8c8a4b';c.lineWidth=7;c.beginPath();c.moveTo(640,896);c.lineTo(1022,896);c.stroke()
  for(let i=0;i<74;i++){
    const x=652+i*5,l=i<12?34+i*7:118*(1-((i-12)/66)**3)
    for(const s of [-1,1]){
      c.strokeStyle=['#4e6b35','#62793f','#3f5a2c','#7a8648'][Math.floor(rng()*4)];c.lineWidth=3.4
      c.beginPath();c.moveTo(x,896);c.quadraticCurveTo(x+12,896+s*l*.5,x+30+rng()*10,896+s*l);c.stroke()
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=8
  return map
}
// Canvas pixels to texture coordinates.
const V=y=>1-y/1024
const white=[.1,V(736),.1,V(736)],stone=(u,w)=>[u,V(586),u+w,V(694)],rust=(u,w)=>[u,V(518),u+w,V(570)]

class Stonework{
  xyz=[];uv=[];rgb=[];normal=[];tone=new T.Color()
  /** @param {XYZ[]} p four corners, counter-clockwise from outside
   * @param {number|number[]} color one tint, or one per corner */
  quad(p,uv,color=0xffffff,n=null){
    const [a,b,c,d]=p
    let normals=n
    if(!normals){
      const ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=d[0]-b[0],vy=d[1]-b[1],vz=d[2]-b[2]
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)||1,one=[x/l,y/l,z/l]
      normals=[one,one,one,one]
    }
    const [u0,v0,u1,v1]=uv,t=[[u0,v1],[u1,v1],[u1,v0],[u0,v0]]
    for(const i of [0,1,2,0,2,3]){
      const {r,g,b:blue}=this.tone.setHex(typeof color==='number'?color:color[i])
      this.xyz.push(...p[i]);this.uv.push(...t[i]);this.normal.push(...normals[i]);this.rgb.push(r,g,blue)}
  }
  /** Box with its foot at y. (ux,uz) is the direction of its width. */
  block(x,y,z,w,h,d,ux,uz,uv,color=0xffffff,top=uv){
    const P=(a,b,c)=>/** @type {XYZ} */([x+ux*a*w/2-uz*c*d/2,y+b*h,z+uz*a*w/2+ux*c*d/2])
    this.quad([P(-1,0,1),P(1,0,1),P(1,1,1),P(-1,1,1)],uv,color)
    this.quad([P(1,0,-1),P(-1,0,-1),P(-1,1,-1),P(1,1,-1)],uv,color)
    this.quad([P(1,0,1),P(1,0,-1),P(1,1,-1),P(1,1,1)],uv,color)
    this.quad([P(-1,0,-1),P(-1,0,1),P(-1,1,1),P(-1,1,-1)],uv,color)
    this.quad([P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1)],top,color)
  }
  /** Square bar between two points. */
  bar(a,b,r,uv=white,color=0xffffff,r2=r){
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    const s=new T.Vector3(0,1,0);if(Math.abs(d.y)>.9)s.set(1,0,0)
    s.cross(d).normalize();const q=d.clone().cross(s)
    const P=(o,r,i)=>{const u=[1,-1,-1,1][i%4]*r,v=[1,1,-1,-1][i%4]*r;return /** @type {XYZ} */([o[0]+s.x*u+q.x*v,o[1]+s.y*u+q.y*v,o[2]+s.z*u+q.z*v])}
    for(let i=0;i<4;i++)this.quad([P(a,r,i),P(a,r,i+1),P(b,r2,i+1),P(b,r2,i)],uv,color)
  }
  /** Upright stone with a rounded or ogee head, lettered on both faces. */
  slab(x,y,z,w,h,t,ux,uz,kind,color,round){
    const edge=[]
    for(let i=0;i<=8;i++){const a=PI*i/8;edge.push([cos(a)*w/2,h-round+sin(a)*round*(round>w*.4&&i===4?1.14:1)])}
    const P=(u,v,s)=>/** @type {XYZ} */([x+ux*u-uz*s*t/2,y+v,z+uz*u+ux*s*t/2])
    const tex=(u,v)=>[(kind*160+80+u/w*150)/1024,V(1022-v/h*246)],{r,g,b}=this.tone.setHex(color)
    for(const s of [1,-1]){
      const outline=[[-w/2,0],[w/2,0],...edge],N=[-uz*s,0,ux*s]
      for(let i=1;i+1<outline.length;i++)for(const q of s>0?[0,i,i+1]:[0,i+1,i]){
        const [u,v]=outline[q];this.xyz.push(...P(u,v,s));this.uv.push(...tex(u*s,v));this.normal.push(...N);this.rgb.push(r,g,b)
      }
    }
    const rim=[[w/2,0],...edge,[-w/2,0]],uv=stone(.3,.06)
    for(let i=1;i<rim.length;i++){const [u,v]=rim[i-1],[m,n]=rim[i];this.quad([P(u,v,1),P(u,v,-1),P(m,n,-1),P(m,n,1)],uv,kind===3?0x55565a:color)}
  }
  build(material,name){
    const geo=new T.BufferGeometry()
    for(const [key,list,size] of /** @type {[string,number[],number][]} */([['position',this.xyz,3],['normal',this.normal,3],['uv',this.uv,2],['color',this.rgb,3]]))
      geo.setAttribute(key,new T.Float32BufferAttribute(list,size))
    const mesh=new T.Mesh(geo,material)
    mesh.name=name
    return mesh
  }
}

/** @typedef {[x:number, z:number]} Spot */
/** Where things stand. Shared by the drawing code and the tests.
 * @param {{points:number[][]}} site */
export function cemeteryPlan({points}){
  const [ne,bend,se,sw,nw]=points
  /** @type {(a:number[], b:number[], t:number)=>Spot} */
  const mix=([a,b],[c,d],t)=>[a+(c-a)*t,b+(d-b)*t]
  const run=(a,b,t,u,kind)=>({a:mix(a,b,t),b:mix(a,b,u),kind})
  const sides=[run(nw,ne,0,.05,'wall'),run(nw,ne,.05,.16,'sheet'),run(nw,ne,.16,1,'wall'),run(ne,bend,0,1,'wall'),
    run(bend,se,0,.3,'wall'),run(bend,se,.3,.42,'gate'),run(bend,se,.42,.5,'wall'),run(bend,se,.5,1,'fence'),
    run(se,sw,0,1,'fence'),run(sw,nw,0,1,'wall')]
  const edges=points.map((p,i)=>[p,points[(i+1)%points.length]])
  const inside=(x,z)=>contains(points,x,z)?Math.min(...edges.map(([[a,b],[c,d]])=>{
    const l=(c-a)**2+(d-b)**2,t=Math.min(1,Math.max(0,((x-a)*(c-a)+(z-b)*(d-b))/l))
    return Math.hypot(x-a-(c-a)*t,z-b-(d-b)*t)})):-1
  // A path leads from the east gate to the far wall, another from the north.
  const door=mix(bend,se,.36),north=mix(nw,ne,.105),fork=[mix(nw,ne,.42)[0],door[1]-1.5]
  const paths=[[door,fork],[fork,[north[0],north[1]+1]],[fork,[fork[0]-9,fork[1]+.5]]]
  const walk=(x,z)=>Math.min(...paths.map(([[a,b],[c,d]])=>{
    const l=(c-a)**2+(d-b)**2,t=Math.min(1,Math.max(0,((x-a)*(c-a)+(z-b)*(d-b))/l))
    return Math.hypot(x-a-(c-a)*t,z-b-(d-b)*t)}))
  // Filled ground: level with a knee behind the concrete, flush at both
  // gates and behind the open fence.
  const ease=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
  const lift=(x,z)=>.56*ease(30,19,z)*Math.min(...[door,north].map(([a,b])=>ease(1.5,6.5,Math.hypot(x-a,z-b))))
  const canopy={a:mix(ne,bend,.3),b:mix(ne,bend,.97)}
  const shade=(x,z)=>x>canopy.a[0]-5.2&&z>canopy.a[1]-1.5&&z<canopy.b[1]+1.5
  /** @type {[kind:string, x:number, z:number, h:number][]} */
  const trees=[['palm',ne[0]-6.6,ne[1]+12.5,5.4],['pine',ne[0]-15.5,ne[1]+12,7.6],['pine',ne[0]-18.4,ne[1]+13.4,8.3],
    ['pine',ne[0]-22.2,ne[1]+10,6.2],['cypress',bend[0]-2.6,bend[1]+4.4,6.8],['cypress',bend[0]-4.1,bend[1]+6,5.4],
    ['olive',se[0]-3.4,se[1]-6,4.2],['olive',se[0]-10,se[1]-3.6,3.8],['olive',sw[0]+4,sw[1]-5,4.4],['pine',sw[0]+4.5,sw[1]-23,7.2]]
  /** @type {Spot[]} */
  const masts=[[ne[0]-1.2,ne[1]+6],[bend[0]-1.5,bend[1]-5],[nw[0]+6.5,nw[1]+1.7],[sw[0]+2,sw[1]-15]]
  const rng=generator('rest in peace'),graves=[],[mx,mz]=[(ne[0]+sw[0])/2,(ne[1]+sw[1])/2]
  for(let i=-12;i<=12;i++)for(let j=-26;j<=26;j++){
    const row=i*3.35,step=j*1.52+rng()*.16,skew=(rng()-.5)*.07,keep=rng(),style=rng(),size=rng(),colour=rng()
    const x=mx+ax*row+bx*step,z=mz+az*row+bz*step
    if(inside(x,z)<2.1||walk(x,z)<2||shade(x,z)||keep>(z>se[1]-16?.55:.93))continue
    if(trees.some(t=>Math.hypot(x-t[1],z-t[2])<1.9)||masts.some(m=>Math.hypot(x-m[0],z-m[1])<1.6))continue
    graves.push({x,z,skew,style,size:size<.1?.68:1,colour})
  }
  return {sides,paths,lift,inside,walk,canopy,trees,masts,graves,pole:[ne[0]+.1,ne[1]-.1],door}
}

export function createGraveyard(){
  let map,material
  const ready=()=>material||=new T.MeshStandardMaterial({map:map=sheet(),vertexColors:true,roughness:.88,alphaTest:.42,side:T.DoubleSide})
  function wall(work,height,{a,b},near){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/(near?2:5))),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,t=.13
    const at=i=>{
      const x=a[0]+ux*l*i/n,z=a[1]+uz*l*i/n,q=[-1,0,1].map(k=>height(x-uz*k*1.1,z+ux*k*1.1))
      return {x,z,top:height(x,z)+wallTop,low:Math.min(...q)-.25}
    }
    const P=(p,s,y)=>/** @type {XYZ} */([p.x-uz*s*t,y,p.z+ux*s*t])
    const u0=(a[0]+a[1])*.031
    for(let i=0;i<n;i++){
      const p=at(i),q=at(i+1),u=u0+l*i/n/6.4,v=u0+l*(i+1)/n/6.4,uv=[u,V(4),v,V(252)]
      work.quad([P(p,1,p.low),P(q,1,q.low),P(q,1,q.top),P(p,1,p.top)],uv)
      work.quad([P(q,-1,q.low),P(p,-1,p.low),P(p,-1,p.top),P(q,-1,q.top)],uv)
      work.quad([P(p,1,p.top),P(q,1,q.top),P(q,-1,q.top),P(p,-1,p.top)],[u,V(2),v,V(22)],0xb9b3a4)
    }
    for(const [p,s] of /** @type {[*,number][]} */([[at(0),-1],[at(n),1]])){
      const A=P(p,s,p.low),B=P(p,-s,p.low),C=P(p,-s,p.top),D=P(p,s,p.top)
      work.quad(s<0?[B,A,D,C].reverse():[A,B,C,D],[u0,V(4),u0+.04,V(252)])
    }
  }
  function fence(work,height,{a,b},near){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/2.6),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l
    const at=(d,y)=>{const x=a[0]+ux*d,z=a[1]+uz*d;return /** @type {XYZ} */([x,height(x,z)+y,z])}
    for(let i=0;i<=n;i++){const d=l*i/n;work.bar(at(d,-.3),at(d,2.3),.04,rust(.1*i%1,.05),i%3?0xffffff:0xd89a66)}
    for(let i=0;i<n;i++){
      const d=l*i/n,e=l*(i+1)/n
      for(const y of [.28,1.98])work.bar(at(d,y),at(e,y),.021,rust(.17*i%1,.3))
      if(near)for(let k=1;k<19;k++){const q=d+(e-d)*k/19;work.bar(at(q,.1),at(q,2.2),.0095,rust((i*.31+k*.07)%1,.02),0xbdb0a8)}
    }
  }
  function gate(work,height,{a,b,kind}){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l
    const at=d=>{const x=a[0]+ux*d,z=a[1]+uz*d;return [x,height(x,z),z]}
    const sheetMetal=kind==='sheet',h=sheetMetal?1.72:2.15
    if(!sheetMetal)for(const d of [-.14,l+.14]){
      const [x,y,z]=at(d)
      work.block(x,y-.3,z,.42,2.75,.42,ux,uz,stone(.2,.1),0xd9cdb5)
      work.block(x,y+2.45,z,.54,.1,.54,ux,uz,stone(.4,.05))
    }
    for(const s of [0,1]){
      const d0=.03+s*l/2,d1=(s+1)*l/2-.03,m=(d0+d1)/2,[x,y,z]=at(m),w=d1-d0
      if(sheetMetal)work.block(x,y+.06,z,w,h,.035,ux,uz,rust(s*.3,.28),0xcdb9a6)
      else{
        work.block(x,y+.1,z,w,.82,.03,ux,uz,rust(s*.4,.2),0x7d9a86)
        for(let k=0;k<=9;k++){const q=at(d0+w*k/9);work.bar([q[0],y+.9,q[2]],[q[0],y+h-.06+.16*sin(PI*(s?9-k:k)/18),q[2]],.011,white,0x3b5146)}
      }
      for(const yy of [.1,h*.5,h])work.bar([at(d0)[0],y+yy,at(d0)[2]],[at(d1)[0],y+yy,at(d1)[2]],.022,sheetMetal?rust(.6,.3):white,sheetMetal?0xffffff:0x3b5146)
      for(const d of [d0,d1])work.bar([at(d)[0],y+.05,at(d)[2]],[at(d)[0],y+h+.03,at(d)[2]],.025,sheetMetal?rust(.2,.1):white,sheetMetal?0xffffff:0x3b5146)
    }
  }
  function canopy(work,height,{a,b},near){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,nx=-uz,nz=ux
    // n points into the cemetery: the roof rises away from the street.
    const base=Math.max(...[0,.5,1].map(t=>height(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)))
    const P=(d,s,y)=>/** @type {XYZ} */([a[0]+ux*d+nx*s,y,a[1]+uz*d+nz*s])
    const posts=8,low=base+2.42,high=base+3.3,steel=0xa9adab
    for(let i=0;i<posts;i++){
      const d=.5+(l-1)*i/(posts-1),f=P(d,1,0),y=height(f[0],f[2])
      work.bar(P(d,1,y-.2),P(d,1,low+.1),.055,white,steel)
      work.bar(P(d,.2,low-.07),P(d,4.2,high-.09),.045,white,steel)
      work.bar(P(d,1,low-.75),P(d,2.3,low+.34),.032,white,steel)
    }
    for(const s of [.35,1.6,2.9,4.1])work.bar(P(0,s,low-.02+(high-low)*(s-.2)/4),P(l,s,low-.02+(high-low)*(s-.2)/4),.028,white,steel)
    const waves=near?Math.round(l/.26):Math.round(l/3)
    for(let i=0;i<waves;i++){
      const k=near?.035:0,d=l*i/waves,m=l*(i+.5)/waves,e=l*(i+1)/waves
      for(const [p,q,o,r] of [[d,m,0,k],[m,e,k,0]])
        work.quad([P(p,.05,low+o),P(q,.05,low+r),P(q,4.35,high+r),P(p,4.35,high+o)].reverse(),white,i%7===3?0x6e716e:0x858986)
    }
    for(const s of [.03,4.37])work.bar(P(0,s,s<1?low:high),P(l,s,s<1?low:high),.03,white,0xdcdeda)
    // Concrete benches for the mourners.
    for(let i=0;i<posts-1;i++){
      const d=.5+(l-1)*(i+.5)/(posts-1),[x,,z]=P(d,2.6,0),y=height(x,z)
      for(const q of [-.8,.8])work.block(x+ux*q,y-.1,z+uz*q,.16,.5,.34,ux,uz,stone(.1,.03),0xc9c2b2)
      work.block(x,y+.4,z,2.1,.08,.42,ux,uz,stone(.1*i,.2),0xe4dfd1)
    }
  }
  function palm(work,x,z,y,h){
    let p=[x,y-.2,z]
    for(let i=1;i<=7;i++){
      const q=[x+.05*i*i*.1,y+h*i/7,z+.03*i]
      work.bar(p,q,.19-.006*i,[.3,V(300),.36,V(480)],i%2?0x8a7a63:0x736550,.165-.006*i);p=q
    }
    const rng=generator('palm')
    for(let i=0;i<26;i++){
      const a=i*2.4,rise=.95-i*.062,l=2.5+rng()*.6,n=5,dx=cos(a),dz=sin(a)
      const at=t=>[p[0]+dx*l*t*(1-.13*t),p[1]+rise*l*t-1.55*t*t*(1.1-rise*.35),p[2]+dz*l*t*(1-.13*t)]
      for(let k=0;k<n;k++){
        const A=at(k/n),B=at((k+1)/n),w=.5
        for(const s of [-1,1]){
          const up=s*w*.4
          const E=q=>/** @type {XYZ} */([q[0]-dz*s*w,q[1]-Math.abs(up),q[2]+dx*s*w])
          const u=(640+384*k/n)/1024,v=(640+384*(k+1)/n)/1024
          const c=/** @type {XYZ[]} */([A,B,E(B),E(A)])
          work.quad(s>0?c.reverse():c,s>0?[u,V(1022),v,V(896)].map((q,i)=>i===1?V(896):i===3?V(1022):q):[u,V(770),v,V(896)],0xffffff)
        }
      }
    }
  }
  function mast(work,x,z,y,h,turn){
    work.bar([x,y-.2,z],[x,y+h,z],.07,white,0x8d9294,.045)
    for(const s of [-1,1]){
      const a=turn+s*.5
      work.bar([x,y+h-.1,z],[x+cos(a)*.35,y+h+.06,z+sin(a)*.35],.025,white,0x73797b)
      work.block(x+cos(a)*.42,y+h-.12,z+sin(a)*.42,.42,.32,.16,-sin(a),cos(a),white,0x4b5053)
    }
  }
  /** One grave: kerbed earth, a stepped marble tomb or a low cement bed. */
  function grave(work,height,g,near){
    const {x,z,size,style,colour}=g,c=cos(g.skew),s=sin(g.skew),ux=ax*c-az*s,uz=az*c+ax*s
    const L=1.98*size,W=.78*size,y=Math.min(...[-1,0,1].map(k=>height(x+ux*L*.5*k,z+uz*L*.5*k)))-.06
    const tone=[0xffffff,0xe9e2d2,0xd9cfba,0xf4f2ec,0xc9c6bf][Math.floor(colour*5)],uv=stone(colour,.16)
    let h
    if(style<.42){
      h=.44;work.block(x,y,z,L,h*.55,W,ux,uz,uv,tone);work.block(x,y+h*.55,z,L-.2,h*.45,W-.2,ux,uz,uv,tone)
      if(near)work.block(x,y+h,z,L-.5,.07,W*.42,ux,uz,uv,tone)
    }else if(style<.8){
      // Kerb open to the soil, planted or strewn with pebbles.
      h=.36
      work.block(x,y,z,L,h,W,ux,uz,uv,tone,[colour,V(300),colour+.2,V(380)])
      if(near){
        for(const k of [-1,1]){
          work.block(x-uz*k*(W/2-.05),y+h-.02,z+ux*k*(W/2-.05),L,.07,.1,ux,uz,uv,tone)
          work.block(x+ux*k*(L/2-.05),y+h-.02,z+uz*k*(L/2-.05),.1,.07,W,ux,uz,uv,tone)
        }
      }
    }else{h=.26;work.block(x,y,z,L,h,W,ux,uz,[colour,V(90),colour+.3,V(200)],0xd8d5cd)}
    const kind=Math.floor(colour*17)%7,stoneKind=kind===6?3:kind%3,tall=(.78+.34*((colour*7)%1))*size
    const hx=x-ux*(L/2-.1),hz=z-uz*(L/2-.1),round=[.17,.25,.06][Math.floor(style*31)%3]
    work.slab(hx,y+.1,hz,.52*size,tall+.16,.075,-uz,ux,stoneKind,0xffffff,round)
    if(near)work.slab(x+ux*(L/2-.1),y+.1,z+uz*(L/2-.1),.36*size,.62*size,.06,-uz,ux,stoneKind===3?1:stoneKind,0xffffff,round*.7)
  }
  function ground(work,height,plan,points,near){
    const X=points.map(p=>p[0]),Z=points.map(p=>p[1]),step=near?1.1:5
    const x0=Math.min(...X),z0=Math.min(...Z),normal=(x,z)=>{
      const a=height(x-1,z)-height(x+1,z),b=height(x,z-1)-height(x,z+1),l=Math.hypot(a,2,b);return [a/l,2/l,b/l]}
    for(let i=0;x0+i*step<Math.max(...X);i++)for(let j=0;z0+j*step<Math.max(...Z);j++){
      const x=x0+i*step,z=z0+j*step
      /** @type {Spot[]} */
      const c=[[x,z+step],[x+step,z+step],[x+step,z],[x,z]]
      if(!c.every(q=>plan.inside(...q)>-.5))continue
      const flip=j%2,soil=new T.Color(0xb9b59d),trod=new T.Color(0xfff4df)
      const tint=c.map(q=>soil.clone().lerp(trod,Math.min(1,Math.max(0,2.1-plan.walk(...q)))).getHex())
      work.quad(c.map(([a,b])=>/** @type {XYZ} */([a,height(a,b)+.045,b])),
        [x/9,flip?V(508):V(262),(x+step)/9,flip?V(262):V(508)],tint,c.map(q=>normal(...q)))
    }
  }
  return {
    /** @param {{points:number[][]}} site */
    render(site,near,{height,batch,quality,shadows},group){
      const plan=cemeteryPlan(site),inner=(x,z)=>height(x,z)+plan.lift(x,z),yard=new Stonework(),metal=new Stonework()
      ground(yard,inner,plan,site.points,near)
      for(const side of plan.sides){
        if(side.kind==='wall')wall(yard,height,side,near)
        else if(side.kind==='fence')fence(metal,height,side,near&&quality>0)
        else gate(metal,height,side)
        if(near&&side.kind==='wall'){
          const {a,b}=side,l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l
          shadows.strip((u,v)=>a[0]+dx*u-dz*v,(u,v)=>a[1]+dz*u+dx*v,0,l,0,.7,.4)
        }
      }
      canopy(metal,inner,plan.canopy,near)
      for(const g of plan.graves)grave(yard,inner,g,near)
      for(const [i,[x,z]] of plan.masts.entries())mast(metal,x,z,inner(x,z),7.4+i%2*.9,i*1.9)
      const [px,pz]=plan.pole,py=height(px,pz)
      metal.bar([px,py-.2,pz],[px,py+8.6,pz],.13,white,0x9a9a92,.085)
      metal.bar([px,py+7.9,pz],[px+.9,py+8.35,pz-.9],.03,white,0x8d9294)
      metal.block(px+1,py+8.3,pz-1,.5,.1,.2,.707,-.707,white,0x5b6062)
      const rng=generator('cemetery green')
      for(const [kind,x,z,h] of plan.trees){
        const y=inner(x,z)
        if(kind==='palm'){palm(metal,x,z,y,h*.72);continue}
        if(kind==='pine'){
          // Umbrella crown on a bare leaning trunk, clear of the wall.
          metal.bar([x,y-.2,z],[x+.25,y+h*.72,z+.1],.15,[.3,V(300),.36,V(480)],0x7a6450,.09)
          batch.put('olive',0x6f8a58,x+.2,y+h*.42,z,h*.66,h*.6,h*.66,rng()*3)
        }else if(kind==='cypress')batch.put('pine',0xa9b67c,x,y-.1,z,h*.42,h,h*.42,rng()*3)
        else batch.put('olive',0xb7c398,x,y-.1,z,h,h,h,rng()*3)
      }
      for(let i=0;i<(near?64:14);i++){
        const g=plan.graves[Math.floor(rng()*plan.graves.length)],x=g.x+bx*.76+(rng()-.5)*.2,z=g.z+bz*.76+(rng()-.5)*.3,h=.35+rng()*.5
        batch.put('bush',[0x8fa060,0xa7ad6b,0x7f9a5c][i%3],x,inner(x,z)-.05,z,h*1.2,h,h*1.2,rng()*3)
      }
      ready()
      for(const [work,name] of /** @type {[Stonework,string][]} */([[yard,'Cemetery stone'],[metal,'Cemetery steel']])){
        const mesh=work.build(material,name)
        mesh.castShadow=near;mesh.receiveShadow=true
        group.add(mesh)
      }
    },
    dispose(){map?.dispose();material?.dispose()}
  }
}
