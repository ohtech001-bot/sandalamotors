import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { gear } from './data.js'

// All dimensions in this close-up are in millimetres. +Z faces the rider.
const V=(...p)=>new T.Vector3(...p)
const {PI,sin,cos}=Math
const ease=(t,a,b)=>T.MathUtils.smootherstep(t,a,b)
const mix=T.MathUtils.lerp
const up=V(0,1,0)
export const checkoutDuration=6.35
export function cashNotes(price){
  // Three standard denominations plus a game credit slip for the remainder.
  const values=[]
  let rest=price
  for(let i=3;i>0;i--){
    const limit=Math.min(price*.48,rest-i)
    const amount=[500,200,100,50,20,10,5,2,1].find(d=>d<=limit)
    values.push(amount);rest-=amount
  }
  return [...values.slice(1),rest,values[0]]
}
function texture(w,h,draw){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  draw(el.getContext('2d'),w,h)
  const map=new T.CanvasTexture(el)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function grain(c,w,h,strength){
  const data=c.getImageData(0,0,w,h)
  let seed=7
  for(let i=0;i<data.data.length;i+=4){
    seed=seed*16807%2147483647
    const v=(seed/2147483647-.5)*strength
    for(let j=0;j<3;j++)data.data[i+j]+=v
  }
  c.putImageData(data,0,0)
}
function label(c,txt,x,y,font,color,align='left',limit=1000){
  c.font=font;c.fillStyle=color;c.textAlign=align;c.fillText(txt,x,y,limit)
}

// Fictional game scrip. Four pulls, with an exact total for every sale.
function noteArt(amount,i){
  return texture(768,352,(c,w,h)=>{
    const ink=['#163e49','#173964','#53314b','#18433a'][i]
    const paper=['#bbddd1','#bccfea','#e3ced5','#bed7b5'][i]
    const grad=c.createLinearGradient(0,0,w,h)
    grad.addColorStop(0,paper);grad.addColorStop(.48,'#fff7dd');grad.addColorStop(1,paper)
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(12,12,w-24,h-24)
    c.lineWidth=1;c.strokeRect(19,19,w-38,h-38)
    c.globalAlpha=.35
    for(let j=0;j<64;j++){
      c.beginPath()
      for(let x=22;x<w-20;x+=2)c.lineTo(x,39+j*4.25+13*sin(x*.052+j*.22))
      c.stroke()
    }
    c.globalAlpha=1
    c.save();c.translate(506,175)
    for(let j=0;j<32;j++){
      c.rotate(PI/16);c.beginPath();c.ellipse(0,0,142,74,0,0,2*PI);c.stroke()
    }
    c.beginPath();c.arc(0,0,89,0,2*PI);c.fillStyle=ink;c.fill()
    c.beginPath();c.arc(0,0,79,0,2*PI);c.strokeStyle='#c9a861';c.lineWidth=4;c.stroke()
    label(c,'SM',-3,22,'italic 900 66px Arial','#ffeed1','center')
    c.restore()
    label(c,'صندلة موتورز',337,68,'bold 35px Arial',ink,'right')
    label(c,amount,221,213,'900 132px Arial',ink,'center',203)
    label(c,'SANDALA   •   GAME CREDIT',47,256,'bold 21px Arial',ink)
    label(c,'SM   0092  108'+i,47,313,'22px monospace',ink)
    label(c,amount,731,314,'bold 52px Arial',ink,'right',93)
    const foil=c.createLinearGradient(0,0,0,352)
    for(const [f,v] of [[0,'#aa8048'],[.38,'#fff8ce'],[.61,'#b78543'],[1,'#ffe9a1']])foil.addColorStop(f,v)
    c.fillStyle=foil;c.fillRect(344,15,20,322)
    grain(c,w,h,17)
  })
}

// A tapered elliptical sweep. The same construction forms the palm, finger
// segments and thumb pads so no joint has a visible spherical hinge.
function contour(rows,axis=up){
  const path=new T.CatmullRomCurve3(rows.map(r=>V(...r)))
  const pts=[],uv=[],idx=[],n=16,steps=(rows.length-1)*4
  for(let j=0;j<=steps;j++){
    const p=path.getPoint(j/steps),dir=path.getTangent(j/steps)
    const x=V().crossVectors(axis,dir).normalize(),y=V().crossVectors(dir,x)
    const k=Math.min(rows.length-2,Math.floor(j/4))
    const rx=mix(rows[k][3],rows[k+1][3],j/4-k),ry=mix(rows[k][4],rows[k+1][4],j/4-k)
    for(let i=0;i<=n;i++){
      const v=p.clone().addScaledVector(x,rx*cos(i*2*PI/n)).addScaledVector(y,ry*sin(i*2*PI/n))
      pts.push(v.x,v.y,v.z);uv.push(i/n,j/steps)
      const a=j*(n+1)+i
      if(j&&i)idx.push(a-n-2,a-n-1,a,a-n-2,a,a-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}

export function createCheckout({env,price,bike,color,suit}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,8,3600)
  scene.background=new T.Color(0x263343)
  scene.environment=env;scene.environmentIntensity=.43
  const keyLight=new T.DirectionalLight(0xffead5,2.32)
  keyLight.position.set(-330,780,165)
  keyLight.castShadow=true
  Object.assign(keyLight.shadow.camera,{left:-440,right:440,top:410,bottom:-410,near:80,far:1500})
  keyLight.shadow.camera.updateProjectionMatrix()
  keyLight.shadow.mapSize.set(1024,1024);keyLight.shadow.normalBias=.65
  keyLight.shadow.bias=-.0002;keyLight.shadow.radius=3
  const rim=new T.DirectionalLight(0xb2d6ff,1.6)
  rim.position.set(550,360,-410)
  scene.add(keyLight,rim,new T.HemisphereLight(0xdceaff,0xbd9870,.68))
  function group(parent,...p){
    const g=new T.Group();parent.add(g)
    if(p.length)g.position.set(...p)
    return g
  }
  const surface=(color,roughness=.6,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map})
  const print=map=>surface(0xffffff,.65,0,map)
  function mesh(parent,geo,mat,...p){
    const o=new T.Mesh(geo,mat)
    o.castShadow=o.receiveShadow=true
    if(p.length)o.position.set(...p)
    parent.add(o)
    return o
  }
  const box=(g,m,x,y,z,w,h,d,r=0)=>mesh(g,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,x,y,z)
  const flat=(g,m,x,y,z,w,d)=>{
    const o=mesh(g,new T.PlaneGeometry(w,d),m,x,y,z)
    o.rotation.x=-PI/2;o.castShadow=false
    return o
  }
  const cable=(g,m,path,r)=>mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>V(...p))),20,r,8),m)
  const chrome=surface(0xc1c8ce,.24,.87),edge=surface(0x39424c,.3,.54)
  const black=surface(0x0d1015,.52),navy=surface(0x13203a,.77)
  const ivory=surface(0xe0dfd6),accent=surface(color,.23,.45)
  const grainMap=texture(256,256,(c,w,h)=>{
    c.fillStyle='#bcbcbc';c.fillRect(0,0,w,h);grain(c,w,h,118)
  })
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping
  grainMap.repeat.set(2,2)
  function fabric(color,roughness=.68){
    const m=surface(color,roughness)
    m.bumpMap=grainMap;m.bumpScale=.27
    return m
  }
  const gloves=fabric(0x1a202a,.54),pads=fabric(0x313741,.43),stitches=surface(0x87909b)
  const jacket=fabric(gear[suit]?.[1]||0x131821)
  const skin=fabric(0xad6440,.62)
  const cloth=fabric(0x182438,.78)
  const walnut=print(texture(1024,512,(c,w,h)=>{
    c.fillStyle='#75482f';c.fillRect(0,0,w,h)
    for(let i=0;i<1350;i++){
      c.strokeStyle=i%2?'#1f0e041d':'#edbe7f13'
      c.beginPath()
      for(let x=0;x<=w;x+=8)c.lineTo(x,(i*107.33)%h+5*sin(x*.009+i*.003)+3*sin(x*.021+i*.027))
      c.stroke()
    }
    grain(c,w,h,20)
  }))
  box(scene,walnut,0,-30,-8,1700,52,625,4)
  box(scene,navy,0,-284,258,1680,460,52)
  box(scene,chrome,0,-65,284,1680,6,3)
  box(scene,edge,0,130,-819,2900,1040,64)
  for(let i=-8;i<=8;i++)box(scene,black,i*99,127,-774,77,960,30)
  for(const i of [-1,1]){
    box(scene,new T.MeshBasicMaterial({color:0x337dff}),i*425,111,-745,14,900,32)
  }
  box(scene,black,0,-2.5,0,858,5,438,2)
  const leather=print(texture(1536,784,(c,w,h)=>{
    c.fillStyle='#242831';c.fillRect(0,0,w,h)
    c.setLineDash([8,5]);c.strokeStyle='#92775d';c.lineWidth=2;c.strokeRect(12,12,w-24,h-24)
    label(c,'SANDALA   /   MOTORS',w/2,92,'italic 900 36px Arial','#b69b72','center')
    grain(c,w,h,20)
  }))
  leather.bumpMap=grainMap;leather.bumpScale=.14
  flat(scene,leather,0,.05,0,855,435)
  const contract=group(scene,-198,.2,-52)
  contract.rotation.y=.17
  box(contract,edge,0,2,0,167,4,222,2)
  const invoice=print(texture(768,1024,(c,w,h)=>{
    c.fillStyle='#efece6';c.fillRect(0,0,w,h)
    c.fillStyle='#192434';c.fillRect(0,0,w,132)
    label(c,'SANDALA   MOTORS',40,90,'italic 900 56px Arial','#fcfaf1')
    label(c,'عقد شراء دراجة نارية',715,222,'bold 45px Arial','#192434','right')
    label(c,bike.name,50,319,'bold 44px Arial','#182434','left',654)
    c.fillStyle=color;c.fillRect(50,365,86,40)
    label(c,color.toUpperCase(),160,399,'36px monospace','#192434')
    for(let i=0;i<9;i++){
      c.fillStyle=i%3?'#acb3b8':'#677282'
      c.fillRect(50,458+i*31,640-(i*273%187),7)
    }
    label(c,'الإجمالي',711,844,'bold 48px Arial','#203448','right')
    label(c,price.toLocaleString('en-US')+'   CR',49,848,'bold 59px Arial','#203448')
    c.fillStyle='#a8b2ba';c.fillRect(49,908,658,3)
    grain(c,w,h,12)
  }))
  flat(contract,invoice,0,4.1,0,154,209)
  box(contract,chrome,0,6,-101,69,5,13,2)
  const pen=group(contract,68,9,6)
  pen.rotation.y=.08
  for(const [z,d,r,m] of [[0,120,4.8,black],[-47,2,5,chrome],[55,3,4.9,chrome],[-61,3,4,chrome]]){
    mesh(pen,new T.CylinderGeometry(r,r,d,24),m,0,0,z).rotation.x=PI/2
  }
  mesh(pen,new T.ConeGeometry(4.8,14,24),chrome,0,0,67).rotation.x=PI/2
  box(pen,chrome,0,5.2,-39,3,1.9,44,.9)
  // The salesperson leans in behind the counter, with a zip-front uniform.
  const seller=group(scene,0,0,-475)
  box(seller,cloth,0,125,0,390,690,235,88)
  box(seller,edge,0,150,118,9,608,4)
  box(seller,chrome,0,150,121,2,608,1)
  for(const side of [-1,1]){
    mesh(seller,contour([
      [174*side,347,-46,.1,.1],[188*side,277,-27,82,76],[221*side,202,-16,76,71],
      [254*side,116,24,68,64],[268*side,48,67,69,63],[269*side,12,72,40,43],[266*side,-3,75,.1,.1]
    ],V(0,0,1)),cloth)
    for(let i=0;i<2;i++){
      const band=box(seller,i?ivory:surface(0x225bcb),82*side,264+i*16,116,147,10+i*5,5,2)
      band.rotation.z=side*.07
    }
    cable(seller,edge,[[146*side,280,105],[116*side,161,117],[129*side,97,114],[150*side,14,104]],2)
  }
  const badge=print(texture(384,104,(c,w,h)=>{
    c.fillStyle='#f0f4fb';c.fillRect(0,0,w,h)
    label(c,'SANDALA',16,74,'italic 900 64px Arial','#182333')
  }))
  mesh(seller,new T.PlaneGeometry(101,27),badge,91,199,120)

  // A leather sleeve trails each grip. The salesperson approaches from
  // the far side of the counter. Wrist and fingertips share a local frame.
  function hand(side,staff=false){
    const root=group(scene),palm=group(root)
    root.rotation.y=staff?PI:0
    palm.scale.x=staff?-side:side
    const body=staff?skin:gloves
    const sculpt=(g,mat,rows)=>mesh(g,contour(rows),mat)
    sculpt(palm,body,[[24,-13,-21,1,1],[34,-14,-11,31,12],[44,-11,8,42,17],[58,-8,31,44,19],[78,-5,59,33,18],[89,-3,79,31,21],[97,-2,91,1,1]])
    for(let i=0;i<4;i++){
      const finger=group(palm,i*10,-i*2-5,i*18)
      finger.rotation.y=i*.14-.06
      const r=10.3-i*.54,k=i===3?7:0
      sculpt(finger,body,[[43,-14,-7,1,1],[33,-13,-12,r,r],[11,-13,-19,r,r*.96],[-7+k,-11,-16,r*.86,r*.82],[-24+k,-9,-9,r*.81,r*.82],[-28+k,-9,-7,r*.62,r*.64],[-31+k,-9,-6,.4,.4]])
      if(!staff){
        sculpt(finger,pads,[[29,-20,-16,.1,.1],[16,-20,-19,6,3],[8,-21,-18,6,3],[2,-19,-17,.3,.3]])
      }
    }
    const thumb=group(palm,39,2,35)
    sculpt(thumb,body,[[24,-7,3,.2,.2],[10,-3,2,16,16],[-6,3,-5,15,14],[-18,6,-17,13,12],[-36,9,-30,12,11],[-47,9,-34,9,9],[-52,9,-35,.2,.2]])
    if(!staff){
      sculpt(thumb,pads,[[-18,16,-16,.4,.4],[-25,18,-21,8,2.8],[-38,19,-31,9,2.8],[-45,16,-34,.3,.3]])
      cable(thumb,stitches,[[4,8,8],[-10,11,4],[-24,15,-8],[-39,14,-19],[-48,12,-24]],.48)
      cable(thumb,edge,[[-11,8,-18],[-15,16,-13],[-24,16,-6]],1.3)
      cable(palm,pads,[[43,2,2],[56,10,23],[71,12,42],[82,10,64]],1.6)
    }else{
      sculpt(thumb,surface(0xcb8769,.44),[[-28,18,-26,.1,.1],[-32,19.7,-28,6,.9],[-38,19.8,-31,7,.9],[-43,19,-33,6,.8],[-46,17.9,-35,.2,.2]])
      for(let i=0;i<3;i++){
        cable(thumb,surface(0x925538,.72),[[-15-i*2,17.4,-20],[-17-i*2,17.8,-16],[-20-i*2,17.2,-12]],.41)
      }
    }
    const arm=group(palm,79,-4,62)
    arm.rotation.y=.42
    arm.rotation.x=staff?-.35:.18
    const sleeve=staff?cloth:jacket
    const ring=(z,l,r1,r2,m)=>{
      const b=mesh(arm,new T.CylinderGeometry(r2,r1,l,32),m,0,0,z)
      b.rotation.x=PI/2;b.scale.z=.79
      return b
    }
    ring(1,14,30,34,body)
    ring(25,42,36,39,staff?ivory:black)
    ring(21,17,38,39,staff&&side>0?chrome:edge)
    ring(41,19,43,45,sleeve)
    ring(56,11,45,47,staff?navy:pads)
    ring(67,8,46,47,staff?navy:ivory)
    ring(104,71,47,53,sleeve)
    const forearm=ring(298,318,53,76,sleeve)
    if(staff&&side>0){
      const dial=print(texture(160,160,(c,w,h)=>{
        c.fillStyle='#11171f';c.fillRect(0,0,w,h)
        c.translate(w/2,h/2)
        c.fillStyle='#c6d6de'
        for(let i=0;i<12;i++){c.rotate(PI/6);c.fillRect(-3,-66,6,14)}
        c.rotate(.85);c.fillRect(-3,-49,6,51)
        c.rotate(-1.69);c.fillRect(-3,-33,6,35)
      }))
      mesh(arm,new T.CylinderGeometry(23,24,9,48),chrome,0,31,19)
      mesh(arm,new T.CircleGeometry(20,48),dial,0,36,19).rotation.x=-PI/2
    }
    if(!staff){
      box(arm,black,0,31,22,39,9,21,4)
      box(arm,pads,0,36,21,32,3,15,1.5)
      for(let i=-1;i<2;i++)box(arm,ivory,i*7,38,21,3,1,9).rotation.y=.37
    }
    return (x,y,z,open,angle=0)=>{
      root.position.set(x,y,z)
      palm.rotation.y=angle
      thumb.rotation.x=open*.62
      thumb.rotation.y=open*.2
      if(staff){
        const dir=palm.worldToLocal(V(side*269,48,-408)).sub(arm.position)
        const length=Math.max(24,dir.length()-134)
        forearm.scale.y=length/318
        forearm.position.z=137+length/2
        arm.quaternion.setFromUnitVectors(V(0,0,1),dir.normalize())
      }
    }
  }
  const left=hand(-1),right=hand(1),take=hand(-1,true),offer=hand(1,true)
  const notes=cashNotes(price).map((amount,i)=>{
    const p=print(noteArt(amount,i));p.side=T.DoubleSide
    const n=mesh(scene,new T.PlaneGeometry(159,73,22,5),p)
    n.rotation.order='YXZ'
    return n
  })
  const key=group(scene)
  box(key,black,0,0,0,44,12,60,6)
  box(key,edge,0,5,-3,41,5,49,2.5)
  box(key,accent,0,8,-4,37,3,45,1.5)
  box(key,black,0,9,-2,30,2,32,1)
  const logo=print(texture(192,192,(c,w,h)=>{
    c.fillStyle='#121720';c.fillRect(0,0,w,h)
    label(c,'SM',93,129,'italic 900 97px Arial','#f8f3ed','center')
  }))
  flat(key,logo,0,10.15,-2,28,28)
  box(key,chrome,0,0,-50,11,4,46,1.7)
  box(key,edge,0,2,-51,3,.4,42)
  for(const side of [-1,1])for(let i=0;i<6;i++){
    box(key,chrome,side*5,0,-69+i*6,3+i%3,3.6,4,.7)
  }
  mesh(key,new T.TorusGeometry(13,1.5,10,48),chrome,0,0,38).rotation.x=PI/2
  const tag=group(key,-1,-1,50)
  tag.rotation.y=-.51
  box(tag,accent,0,0,32,20,3,67,1.5)
  const stamp=print(texture(480,120,(c,w,h)=>{
    c.fillStyle='#1b202b';c.fillRect(0,0,w,h)
    label(c,bike.name,240,81,'bold 59px Arial','#f3f6fa','center',436)
  }))
  flat(tag,stamp,0,1.6,34,59,15).rotation.z=PI/2

  const duration=checkoutDuration
  function update(t,aspect){
    const push=ease(t,3.48,3.95),collect=ease(t,4,4.65)
    const reach=ease(t,4.68,5.48),release=ease(t,5.49,5.96),lift=ease(t,5.7,6.35)
    const approach=ease(t,3.34,3.98)
    const sx=2*sin(t*4),sy=3*sin(t*3.6)
    const origin=V(-64+sx,96+sy,83)
    const stack=V(87-40*push-146*collect,2+27*push+65*collect,44-118*push-154*collect)
    let grip=V()
    notes.forEach((n,i)=>{
      const start=.3+i*.64,u=ease(t,start,start+.45)
      const curl=sin(u*PI)
      const shift=V((i-1.5)*2,3-i,0)
      n.position.copy(origin).lerp(stack,u).add(shift)
      // Keep the leading edge raised until it clears the remaining notes.
      n.position.x+=39*ease(t,start+.2,start+.34)*(1-ease(t,start+.385,start+.54))
      n.position.y=mix(origin.y,stack.y,ease(t,start+.3,start+.54))+curl*29+shift.y+u*(i-1.5)*1.55
      n.position.z+=curl*24
      n.rotation.x=-PI/2+mix(.23,.01,u)-.08*curl
      n.rotation.y=mix(-.11,.10,u)+.035*(i-1.5)-.26*curl+.13*collect
      const attr=n.geometry.attributes.position
      for(let j=0;j<attr.count;j++){
        const x=attr.getX(j)/79.5
        const bend=9*(1-x*x)*(1-u)+10*curl*cos(PI*x)+9*Math.max(x,0)**2*u*(1-push)
        attr.setZ(j,bend)
      }
      attr.needsUpdate=true;n.geometry.computeVertexNormals()
      const target=V(66,-1,attr.getZ(20)).applyEuler(n.rotation).add(n.position)
      if(i===0)grip.copy(target)
      else grip.lerp(target,ease(t,start-.17,start+.04))
    })
    const withdraw=ease(t,2.48,3.45)
    left(origin.x-66-180*withdraw,origin.y+1+11*withdraw,origin.z+7+220*withdraw,withdraw)
    const reset=t>.84&&t<2.39?Math.max(0,sin((t-.84)*2*PI/.64)):0
    grip.y+=reset*27
    const slide=ease(t,2.78,3.42),returning=ease(t,3.92,4.52)
    grip.lerp(V(123-34*push,24+5*push,48-118*push),slide)
    grip.lerp(V(244,76,195),returning)
    take(-202+181*approach-142*collect,38-9*approach+65*collect,-199+122*approach-155*collect,.65*(1-ease(t,3.9,4.08)),.16)
    const k=key.position
    k.set(187-188*reach-29*lift,7+80*(1-reach)+114*lift,-229+221*reach+86*lift)
    key.rotation.set(lift*.38,-.25+.85*reach+.11*lift,.09*lift)
    offer(k.x+12+196*release+29*lift,k.y+6+52*release-114*lift,k.z-219*release-86*lift,release,-.26)
    const getKey=ease(t,5.04,5.7)
    grip.lerp(V(k.x+18,k.y+7,k.z),getKey)
    right(grip.x,grip.y,grip.z,reset+.82*slide*(1-push)+returning*(1-getKey),-.17*push+.37*getKey)
    const focus=ease(t,3.42,4.14),close=ease(t,4.63,6.15)
    const portrait=Math.max(0,Math.min(1,(1.23-aspect)*1.46))
    const gaze=V(-4+22*focus-36*close,55-33*focus+99*lift,60-108*focus+60*close+65*lift)
    const dist=1-.32*close+portrait*.03
    camera.position.copy(gaze).addScaledVector(V(11+13*sin(t*.8),419+3*sin(t*2),410+35*focus),dist)
    camera.lookAt(gaze)
    camera.aspect=aspect
    camera.fov=2*Math.atan(Math.max(.297,.34/aspect))*180/PI
    camera.updateProjectionMatrix()
  }
  function dispose(){
    const items=new Set([grainMap,keyLight.shadow])
    scene.traverse(o=>{
      if(!o.isMesh)return
      items.add(o.geometry);items.add(o.material)
      if(o.material.map)items.add(o.material.map)
    })
    items.forEach(item=>item.dispose())
  }
  update(0,1.78)
  return {scene,camera,update,duration,dispose}
}
