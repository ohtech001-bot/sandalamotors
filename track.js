import * as T from 'three'
import {cx,cz,trackY} from './data'

const {PI,sin,cos}=Math
const tau=2*PI
const white=0xf4f1e5,red=0xcc2034,steel=0x73818b,navy=0x142337,blue=0x1950c9

function texture(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=8
  return tex
}

export function buildTrack(scene,blocks){
  const complex=new T.Group()
  complex.position.set(cx-360,trackY,cz)
  scene.add(complex)
  let seed=228
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const pick=list=>list[Math.floor(rand()*list.length)]
  const pavement=texture(1024,1024,(c,w,h)=>{
    const image=c.createImageData(w,h)
    for(let i=0;i<image.data.length;i+=4){
      const n=62+36*(rand()+rand()-1)
      image.data[i]=n*.92;image.data[i+1]=n;image.data[i+2]=n*1.1;image.data[i+3]=255
    }
    c.putImageData(image,0,0)
    for(let i=0;i<120;i++){
      const x=rand()*w
      c.fillStyle='#09131f12';c.fillRect(x,0,rand()*5,h)
    }
    for(const x of [164,254,402,480,683,775]){
      const gradient=c.createLinearGradient(x-62,0,x+62,0)
      gradient.addColorStop(0,'#030a1200');gradient.addColorStop(.5,'#030a1240');gradient.addColorStop(1,'#030a1200')
      c.fillStyle=gradient;c.fillRect(x-62,0,124,h)
    }
    c.fillStyle='#e8e3d8'
    for(const x of [28,986])c.fillRect(x,0,10,h)
    c.fillRect(510,55,5,128);c.fillRect(510,567,5,128)
  })
  // The road's UVs follow the arc, keeping the rubber tracks tangent to the turn.
  const geo=new T.BufferGeometry(),pos=[],uv=[],indices=[]
  for(let i=0;i<=256;i++){
    const a=tau*i/256
    for(let j=0;j<=1;j++){
      const r=89+j*22
      pos.push(360-r*cos(a),.095,r*sin(a))
      uv.push(j,i*32/256)
    }
    const k=i*2
    if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const road=new T.Mesh(geo,new T.MeshStandardMaterial({map:pavement}))
  road.receiveShadow=true;complex.add(road)
  const batches=new Map(),tmp=new T.Object3D(),box=new T.BoxGeometry()
  const metal=new T.MeshStandardMaterial({roughness:.63}),light=new T.MeshBasicMaterial()
  const pole=new T.CylinderGeometry(1,1,1,8),board=new T.PlaneGeometry()
  function place(g,m,c,a,r,y,t,w,h,d,turn=0,tilt=0,roll=0){
    const key=g.id+'-'+m.id
    if(!batches.has(key))batches.set(key,{g,m,items:[]})
    tmp.position.set(360-r*cos(a)+t*sin(a),y,r*sin(a)+t*cos(a))
    tmp.rotation.set(tilt,a+turn,roll,'YXZ')
    tmp.scale.set(w,h,d);tmp.updateMatrix()
    batches.get(key).items.push([tmp.matrix.clone(),new T.Color(c)])
  }
  const part=(...args)=>place(box,metal,...args)
  const shine=(...args)=>place(box,light,...args)
  const bar=(...args)=>place(pole,metal,...args)
  function banner(title,background,foreground){
    const map=texture(1024,128,c=>{
      c.fillStyle=background;c.fillRect(0,0,1024,128)
      c.fillStyle=foreground
      c.font='italic 900 87px Arial';c.textAlign='center'
      c.fillText(title,512,94,839)
      for(const x of [26,951])for(let i=0;i<3;i++){
        const u=x+i*16
        c.beginPath();c.moveTo(u,92);c.lineTo(u+17,35)
        c.lineTo(u+28,35);c.lineTo(u+11,92);c.fill()
      }
    })
    return new T.MeshBasicMaterial({map})
  }
  const race=banner('SANDALA CIRCUIT','#112340','#ffffff')
  const motors=banner('SANDALA MOTORS','#f05418','#ffffff')
  const sport=banner('RACING','#124ace','#ffffff')
  const sponsors=[race,motors,sport]
  for(let i=0;i<256;i++){
    const a=tau*i/256
    for(const r of [89,111]){
      if(r===111&&Math.min(i,256-i)<5)continue
      part(i%2?white:red,a,r,.084,0,1.18,.07,r*tau/256+.015)
      part(0x3a8880,a,r===89?87.55:112.45,.039,0,1.9,.062,r*tau/256+.07)
    }
  }
  for(const r of [85,115]){
    for(let i=0;i<96;i++){
      if(r>100&&Math.min(i,96-i)<3)continue
      const a=tau*i/96,span=r*tau/96+.03
      part(navy,a,r,.65,0,.54,1.27,span)
      part(white,a,r,1.3,0,.58,.089,span)
      place(board,sponsors[Math.floor(i/3)%3],0xffffff,a,r+(r>100?-.28:.28),.69,0,span-.1,1.13,1,r>100?PI/2:-PI/2)
      const x=360-r*cos(a),z=r*sin(a)
      blocks.push({x:x+cx-360,z:z+cz,w:.65+Math.abs(sin(a))*span/2,d:.65+Math.abs(cos(a))*span/2})
    }
  }
  for(let i=0;i<24;i++)for(let j=0;j<2;j++){
    part((i+j)%2?navy:white,0,89.65+i*.9,.106,j*.82-.41,.91,.009,.825)
  }
  for(let i=1;i<6;i++)for(let s of [-1,1]){
    const a=-i*.057
    part(white,a,100+s*3,.104,0,2,.009,.12)
    for(let edge of [-1,1])part(white,a,100+s*3+edge,.104,-.59,.12,.009,1.2)
  }

  // Elevated gantry just beyond the start leaves the lap timing gate clear.
  const arch=.181
  for(const r of [87,113]){
    part(steel,arch,r,4,0,.63,8,.8)
    part(red,arch,r,1.19,0,1.17,2.35,1.25)
  }
  part(navy,arch,100,7.58,0,26.9,2.53,.87)
  for(const side of [-1,1]){
    place(board,race,0xffffff,arch,100,7.58,.45*side,21.65,2.39,1,side===1?0:PI)
  }
  shine(0xff6726,arch,100,6.3,0,26.9,.085,.97)
  part(navy,arch,100,5.88,-.04,4.27,.78,.48)
  const lights=new T.MeshBasicMaterial({color:0x44ff99})
  for(let i=-2;i<=2;i++)place(pole,lights,0xffffff,arch,100+i*.79,5.88,-.31,.232,.11,.232,0,PI/2)

  const fans=[]
  const shirt=[0xec3028,white,0x2c68ea,0xd78922,0x0d9a85,navy]
  const jet=0x222c39
  function stand(a,r,rows,columns){
    const s=r>100?1:-1,span=columns*.93
    const roof=3.75+rows*.63
    for(let j=0;j<rows;j++){
      const radius=r+j*s*1.41,h=.85+j*.63
      part(steel,a,radius,h/2,0,1.47,h,span)
      part(navy,a,radius,h,0,1.45,.13,span)
      for(let i=0;i<columns;i++){
        if(i%12===0)continue
        const t=(i-(columns-1)/2)*.93
        const skin=pick([0xbc7a54,0x87563c,0xe6ad84])
        const color=pick(shirt)
        part(blue,a,radius+s*.32,h+.4,t,.27,.76,.67)
        if(rand()<.11)continue
        part(jet,a,radius-s*.19,h+.31,t,.45,.57,.34)
        part(color,a,radius,h+.94,t,.31,.74,.51)
        bar(skin,a,radius,h+1.49,t,.17,.38,.17)
        bar(pick([jet,jet,color]),a,radius,h+1.68,t,.18,.135,.18)
        fans.push({a,radius,t,h,color,phase:rand()*tau})
      }
    }
    part(steel,a,r+s*(rows-1)*.705,roof,0,rows*1.41+1.8,.28,span+.8,0,0,s*.075)
    part(navy,a,r-s*1.51,roof+.32,0,.39,1.13,span+.91)
    place(board,motors,0xffffff,a,r-s*1.715,roof+.34,0,13,1,1,s*PI/2)
    shine(0xfff1ce,a,r-s*1.55,roof-.24,0,.39,.075,span)
    for(let i=-2;i<=2;i++){
      bar(steel,a,r+s*rows*1.33,roof/2,i*span*.24,.17,roof,.17)
    }
  }
  for(const a of [.302,.563,1.84,3.04,3.33,5.23])stand(a,117,6,30)
  stand(.38,81,5,24)
  for(let i=0;i<14;i++){
    const a=(i+.57)*tau/14,r=131
    bar(steel,a,r,9.3,0,.255,18.6,.255)
    part(navy,a,r,18.2,0,.48,2.4,5.19)
    for(let j=-2;j<=2;j++)for(const y of [17.76,18.68]){
      shine(0xfff5d4,a,r-.264,y,j,.09,.73,.78)
    }
    for(const j of [-1,1]){
      const b=a+j*.058
      bar(white,b,115,3.8,0,.05,7.6,.05)
      part(j<0?red:blue,b,115,6,.77,.05,3.25,1.5)
    }
  }

  for(const {g,m,items} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,items.length)
    items.forEach(([mat,col],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,col)})
    mesh.castShadow=m===metal;mesh.receiveShadow=m===metal
    complex.add(mesh)
  }
  const arms=new T.InstancedMesh(box,metal,fans.length*2)
  const tint=new T.Color()
  arms.frustumCulled=false
  complex.add(arms)
  return (time,p)=>{
    lights.color.set(p.race?.wait>0?0xff3217:0x44ff99)
    complex.visible=Math.hypot(p.x-cx,p.z-cz)<570
    if(!complex.visible)return
    arms.visible=p.x>cx-210&&Math.abs(p.z-cz)<230
    if(!arms.visible)return
    let index=0
    for(const {a,radius:r,t,h,color,phase} of fans){
      const x=360-r*cos(a)+t*sin(a),z=r*sin(a)+t*cos(a)
      if(Math.abs(x+cx-360-p.x)>97||Math.abs(z+cz-p.z)>97)continue
      for(const side of [-1,1]){
        const angle=side*(.7+.68*sin(time*4+phase))
        tmp.position.set(x+side*.31*sin(a)+.255*sin(a)*sin(angle),h+1.2+.255*cos(angle),z+side*.31*cos(a)+.255*cos(a)*sin(angle))
        tmp.rotation.set(angle,a,0,'YXZ');tmp.scale.set(.135,.62,.139)
        tmp.updateMatrix()
        arms.setMatrixAt(index,tmp.matrix)
        arms.setColorAt(index++,tint.set(color))
      }
    }
    arms.count=index
    if(index){arms.instanceMatrix.needsUpdate=true;arms.instanceColor.needsUpdate=true}
  }
}
