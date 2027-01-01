import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {modelName} from './equipment.js'

// Bake ambient visibility once per GLB. Orthographic depth layers keep
// cavities dark as the bike rotates in the studio, without a post-process.
export function shadeAssembly(parts){
  const n=192, depth=new Float32Array(n*n), samples=14
  const layers=parts.filter(p=>!['glass','vidrio','light','lens'].includes(p.material)).map(({geometry:g})=>{
    const {position:p,normal}=g.attributes, size=p.count
    return {g,p,normal,ix:g.index.array, u:new Float32Array(size),v:new Float32Array(size),w:new Float32Array(size),
      all:new Float32Array(size),lit:new Float32Array(size)}
  })
  for(let j=0;j<samples;j++){
    const y=2*(j+.5)/samples-1, r=Math.sqrt(1-y*y), c=Math.cos(j*2.4), s=Math.sin(j*2.4)
    const scale=n/2.65
    depth.fill(-10)
    for(const {p,ix,u,v,w} of layers){
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),h=p.getY(i)-.59,z=p.getZ(i)+.7, q=x*c+z*s
        u[i]=n/2+scale*(x*s-z*c)
        v[i]=n/2+scale*(h*r-y*q)
        w[i]=r*q+y*h
      }
      for(let k=0;k<ix.length;k+=3){
        const a=ix[k],b=ix[k+1],d=ix[k+2]
        const left=Math.ceil(Math.min(u[a],u[b],u[d])),right=Math.floor(Math.max(u[a],u[b],u[d]))
        const top=Math.ceil(Math.min(v[a],v[b],v[d])),bottom=Math.floor(Math.max(v[a],v[b],v[d]))
        const du=u[b]-u[a],dv=v[b]-v[a],eu=u[d]-u[a],ev=v[d]-v[a],area=du*ev-dv*eu
        if(Math.abs(area)<.001)continue
        for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
          const x=col-u[a],h=row-v[a],f=(x*ev-h*eu)/area,m=(h*du-x*dv)/area
          if(f<0||m<0||f+m>1)continue
          const z=(1-f-m)*w[a]+f*w[b]+m*w[d]
          if(z>depth[row*n+col])depth[row*n+col]=z
        }
      }
    }
    for(const {u,v,w,all,lit,normal} of layers){
      for(let i=0;i<u.length;i++){
        const dot=normal.getX(i)*r*c+normal.getY(i)*y+normal.getZ(i)*r*s
        if(dot<=0)continue
        all[i]+=dot
        if(depth[Math.round(v[i])*n+Math.round(u[i])]<w[i]+.018)lit[i]+=dot
      }
    }
  }
  for(const {g,p,all,lit} of layers){
    const colors=new Uint8Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const visibility=lit[i]/(all[i]||1)
      colors.fill(Math.round(255*(.34+.66*visibility)),3*i,3*i+3)
    }
    g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true))
  }
}

function texture(material,w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.anisotropy=4
  tex.colorSpace=T.SRGBColorSpace
  material.addEventListener('dispose',()=>tex.dispose())
  return tex
}

// These meshes have no imported UVs. Build two handed projections directly
// against their body panels so lettering follows each curve in an orbit.
function project(geo,uv){
  const p=geo.attributes.position, data=new Float32Array(2*p.count)
  for(let i=0;i<p.count;i++){
    const [u,v]=uv(p.getX(i),p.getY(i),p.getZ(i))
    data[2*i]=u
    data[2*i+1]=v
  }
  geo.setAttribute('uv',new T.BufferAttribute(data,2))
}

function paintFilm(parent,geometry,uv,draw,sideOnly=true){
  const mat=new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.28,metalness:.34,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:sideOnly?T.DoubleSide:T.FrontSide})
  mat.forceSinglePass=true
  mat.map=texture(mat,1024,512,draw)
  const geo=geometry.clone()
  project(geo,uv)
  if(sideOnly){
    const indices=[],ix=geo.index.array,p=geo.attributes.position,t=geo.attributes.uv
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],b=ix[i+1],c=ix[i+2]
      // Discard crossings of the mirror seam as well as unrelated panels.
      if(p.getX(a)*p.getX(b)<=0||p.getX(a)*p.getX(c)<=0)continue
      if(Math.min(t.getX(a),t.getX(b),t.getX(c))>1||Math.max(t.getX(a),t.getX(b),t.getX(c))<0)continue
      if(Math.min(t.getY(a),t.getY(b),t.getY(c))>1||Math.max(t.getY(a),t.getY(b),t.getY(c))<0)continue
      if(Math.abs(p.getX(a))+Math.abs(p.getX(b))+Math.abs(p.getX(c))<.214)continue
      indices.push(a,b,c)
    }
    geo.setIndex(indices)
  }
  parent.add(new T.Mesh(geo,mat))
}

// Relative brightness of a paint, for legible letters on it.
function luma(paint){
  const c=new T.Color(paint)
  return .3*c.r**.45+.59*c.g**.45+.11*c.b**.45
}

function lettering(ctx,word,x,y,size,width,color,italic=true){
  ctx.save()
  ctx.translate(x,y)
  if(italic)ctx.transform(1,0,-.27,1,0,0)
  ctx.font='900 '+size+'px Arial'
  ctx.textAlign='center'
  if(color!=='#10131c'&&color!=='#14171d'){
    ctx.lineWidth=size*.03
    ctx.strokeStyle='#10152299'
    ctx.strokeText(word,0,0,width)
  }
  ctx.fillStyle=color
  ctx.fillText(word,0,0,width)
  ctx.restore()
}

export function graphics(mesh,bike,big,dirt,key,id,naked=false){
  const model=modelName(bike).replace(/^YZF-/,'')
  const white='#f0f4fc',ink='#10131c',silver='#b6c0cb'
  if(dirt&&key==='color_16448250'){
    const number=bike.build==='desert'?'72':String(id+1).padStart(2,'0')
    paintFilm(mesh,mesh.geometry,(x,y,z)=>z<-.8?[.25-(x-.006)*1.86,(y-.898)*3.05]:[.75-Math.sign(x)*(z+.208)*1.56,(y-.635)*2.60],ctx=>{
      for(const x of [256,768]){
        ctx.fillStyle=ink
        ctx.beginPath()
        ctx.roundRect(x-158,126,316,245,31)
        ctx.fill()
        lettering(ctx,number,x,319,x===256?210:185,272,bike.accent||white)
        lettering(ctx,bike.brand.toUpperCase(),x,166,27,183,silver)
      }
    },false)
    return
  }
  const style=id%3
  // Project a scalloped perforated grip and enamel badge directly onto
  // each side of the tank. The texture stays independent of custom paint.
  if(!dirt&&!big){
    paintFilm(mesh,mesh.geometry,(x,y,z)=>[
      .5-Math.sign(x)*(z+.886)/.49,(y-.742)/.322
    ],ctx=>{
      ctx.save()
      const pad=new Path2D('M110 156 Q150 112 254 135 L755 184 Q1005 208 924 405 L823 486 L154 432 Z')
      ctx.fillStyle='#0c111c';ctx.fill(pad);ctx.clip(pad)
      for(let row=0;row<21;row++)for(let j=0;j<38;j++){
        ctx.fillStyle=row%2?'#1d2330':'#252a33'
        ctx.beginPath();ctx.ellipse(100+j*24+(row%2)*12,138+row*20,9,8,.08,0,Math.PI*2);ctx.fill()
      }
      ctx.restore()
      slashBadge(ctx,bike.brand.toUpperCase(),bike.accent||'#d8e5f4')
    })
  }
  if(naked){
    // Without a fairing the name sits on the tank, as it does on the road.
    if(big)paintFilm(mesh,mesh.geometry,(x,y,z)=>[.5-Math.sign(x)*(z+.86)/.4,.5+(y-.89+(z+.86)*.1)/.2],ctx=>{
      const light=luma(bike.color)>.55?'#14171d':'#f4f6f9'
      lettering(ctx,bike.brand.toUpperCase(),512,250,96,560,light)
      lettering(ctx,model.toUpperCase(),512,330,54,420,bike.accent||silver)
    })
    return
  }
  // Each model has an enamel side transfer, separate from its paint tint.
  paintFilm(mesh,mesh.geometry,(x,y,z)=>{
    const center=dirt?-.865:big?-1.265:-.973
    const u=.5-Math.sign(x)*(z-center)/(dirt?.63:big?.55:.83)
    const v=.5+(y-(dirt?.852:big?.638:.628)+(z-center)*(dirt?.33:big?.34:.285))/(dirt?.4:big?.35:.41)
    return [u,v]
  },ctx=>{
    const slash=(x,y,w,h,skew,shade)=>{
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+w,y)
      ctx.lineTo(x+w-skew,y+h)
      ctx.lineTo(x-skew,y+h)
      ctx.closePath()
      ctx.fillStyle=shade
      ctx.fill()
    }
    const width=dirt?245:big?263:192
    const mid=dirt?505:big?492:504
    const height=dirt?88:big?82:68
    if(bike.build){
      if(bike.build==='thunder'){
        ctx.fillStyle=bike.accent
        ctx.beginPath()
        for(const [x,y] of [[88,91],[670,185],[572,220],[946,276],[322,446],[442,334],[94,313],[249,246]])ctx.lineTo(x,y)
        ctx.closePath();ctx.fill()
        slash(mid-210,160,459,135,77,ink)
        for(let i=0;i<4;i++)slash(183+i*36,305,19,64,46,white)
        slash(97,89,499,8,5,white)
        slash(mid+245,160,10,138,80,white)
      }else if(bike.build==='phantom'){
        slash(mid-340,192,708,134,117,ink)
        for(let i=0;i<5;i++)slash(mid-310+i*67,314,53,85-i*11,82-i*11,bike.accent)
        slash(mid-20,194,388,13,12,bike.accent)
        for(let i=0;i<10;i++)slash(mid+201+i*17,221,11,78,59,white)
      }else{
        slash(113,156,792,173,130,ink)
        slash(161,314,682,16,12,bike.accent)
        for(let i=0;i<3;i++)slash(220+i*50,107,26,108,77,white)
      }
      lettering(ctx,model.toUpperCase(),mid-17,282,height,width*1.45,white)
      lettering(ctx,bike.brand.toUpperCase(),mid+5,199,28,202,white,false)
      return
    }
    // Factory livery: a large maker's name straight on the lacquer, the model
    // below it and one slim pinstripe. No backing plate behind the letters.
    const light=luma(bike.color)>.55?ink:white
    if(dirt){
      slash(mid-215,214,430,86,50,ink)
      lettering(ctx,model.toUpperCase(),mid-17,288,height,width,white)
      lettering(ctx,bike.brand.toUpperCase(),mid-85,208,28,173,white,false)
      return
    }
    lettering(ctx,bike.brand.toUpperCase(),mid-4,262,big?78:88,width*(big?1.25:1.9),light)
    lettering(ctx,model.toUpperCase(),mid+34,330,big?56:62,width,light)
    slash(mid-190,286,big?150:210,7,4,style===1?silver:light)
  })
}

function slashBadge(ctx,brand,accent){
  ctx.beginPath()
  ctx.moveTo(258,65);ctx.lineTo(788,65);ctx.lineTo(699,163);ctx.lineTo(169,163)
  ctx.fillStyle='#0f1623';ctx.fill()
  lettering(ctx,brand,486,136,61,405,'#ffffff')
  ctx.fillStyle=accent
  for(let i=0;i<3;i++)ctx.fillRect(240+i*146,158,136,9)
}

export function headlamp(geometry,mat){
  // Twin polycarbonate projector cups, stepped reflector and daytime strip.
  project(geometry,(x,y)=>[Math.abs(x)/.215,(y-.70)/.145])
  mat.map=texture(mat,512,320,ctx=>{
    ctx.fillStyle='#101b28'
    ctx.fillRect(0,0,512,320)
    const gradient=ctx.createRadialGradient(235,173,4,235,173,85)
    for(const [at,c] of [[0,'#fff'],[.29,'#d2ecff'],[.47,'#54758e'],[.61,'#162331'],[.67,'#9fbbdf'],[.76,'#20303c'],[.92,'#a2b0b8'],[1,'#111c2d']])gradient.addColorStop(at,c)
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,512,320)
    for(let n=0;n<9;n++){
      ctx.fillStyle=n%2?'#718096':'#3e4d5e'
      ctx.fillRect(343+n*14,118-n*6,8,75)
    }
    ctx.beginPath()
    ctx.moveTo(43,205)
    ctx.lineTo(465,83)
    ctx.lineTo(478,113)
    ctx.lineWidth=15
    ctx.strokeStyle='#e2f6ff'
    ctx.shadowBlur=20
    ctx.shadowColor='#49abff'
    ctx.stroke()
  })
  mat.emissiveMap=mat.map
  mat.emissive.set(0xb8e4ff)
}

function tire(front,mesh,radius,big){
  // The original R3 tire has just a few radial sections and no tread.
  // Sweep a rounded section around the axle with continuous UVs.
  const width=front?(big?.066:.057):big?.098:.078
  const lip=big?.216:front?.223:.224
  const cross=[[.56,lip-.008],[.85,lip],[.975,lip+.012],[1,lip+.025],[.94,radius-.025],
    [.78,radius-.015],[.55,radius-.006],[.32,radius-.002],[0,radius]]
  const profile=[...cross,...cross.slice(0,-1).reverse().map(([x,r])=>[-x,r])]
  const points=[],uv=[],indices=[],n=profile.length,segments=64
  for(let j=0;j<=segments;j++){
    const a=j*2*Math.PI/segments
    for(let i=0;i<n;i++){
      const [x,r]=profile[i]
      points.push(x*width,r*Math.cos(a),r*Math.sin(a))
      uv.push(i/(n-1),j/segments)
      const k=j*n+i
      if(j&&i)indices.push(k-n-1,k,k-1,k-n-1,k-n,k)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  // Close the UV seam without a highlight popping once per revolution.
  const normals=g.attributes.normal
  for(let i=0;i<n;i++){
    const opposite=i+n*segments
    const normal=new T.Vector3().fromBufferAttribute(normals,i)
    normal.add(new T.Vector3().fromBufferAttribute(normals,opposite)).normalize()
    for(const j of [i,opposite])normals.setXYZ(j,normal.x,normal.y,normal.z)
  }
  mesh.geometry.dispose()
  mesh.geometry=g
  mesh.position.set(0,0,0)
  const mat=mesh.material
  mat.vertexColors=false
  mat.roughness=.71
  mat.color.set(0xffffff)
  mat.map=texture(mat,256,512,ctx=>{
    const grad=ctx.createLinearGradient(0,0,256,0)
    for(const [pos,c] of [[0,'#0b0d10'],[.14,'#1c1d20'],[.29,'#2a2b2e'],[.42,'#333638'],[.5,'#484948'],[.58,'#333638'],[.71,'#2a2b2e'],[.86,'#1c1d20'],[1,'#0b0d10']])grad.addColorStop(pos,c)
    ctx.fillStyle=grad
    ctx.fillRect(0,0,256,512)
    // Directional water channels with polished lips and scuffed shoulders.
    for(let i=0;i<256;i++){
      ctx.fillStyle=i%3?'#c2bfad0a':'#0205163b'
      ctx.fillRect(i,0,1,512)
    }
    for(let i=0;i<2650;i++){
      ctx.fillStyle=i%2?'#c3cacb19':'#05060530'
      ctx.fillRect(52+(i*17.713)%151,(i*i*1.7)%512,1,2+i%7)
    }
    if(front){ctx.fillStyle='#090b0e';ctx.fillRect(126,0,4,512)}
    for(let n=-1;n<5;n++)for(const side of [-1,1]){
      const pos=n*128+(side===1?64:0)
      const channel=(x,y,d,h)=>{
        for(const lip of [1,0]){
          ctx.beginPath()
          ctx.moveTo(128+side*x,pos+y)
          ctx.quadraticCurveTo(128+side*(x+d*.22),pos+y+h*.51+lip*3,128+side*(x+d),pos+y+h+lip*2)
          ctx.lineTo(128+side*(x+d+.6),pos+y+h-13)
          ctx.quadraticCurveTo(128+side*(x+d*.29),pos+y+h*.46,128+side*x,pos+y)
          ctx.fillStyle=lip?'#797e80':'#05060a'
          ctx.fill()
        }
      }
      channel(big?8:5,0,big?64:70,105)
      channel(38,2,42,58)
      channel(21,83,50,60)
    }
    for(const side of [-1,1]){
      ctx.save();ctx.translate(128+side*105,256);ctx.rotate(-side*Math.PI/2)
      ctx.fillStyle='#777879';ctx.textAlign='center';ctx.font='italic 900 17px Arial'
      ctx.fillText(big?'SM  RACING':'TORQUE  SPORT',-76,7,146)
      ctx.font='bold 12px Arial'
      ctx.fillText(front?'120/70 ZR17':big?'190/55 ZR17':'150/60 R17',108,5,111)
      ctx.fillStyle='#e7a548'
      for(let j=0;j<3;j++)ctx.fillRect(-195+j*10,-6,6,12)
      ctx.restore()
    }
  })
  mat.map.wrapT=T.RepeatWrapping
  mat.map.repeat.y=5
  // Precompute tangent-space bevels from the compound and cut channels.
  const data=mat.map.image.getContext('2d').getImageData(0,0,256,512).data
  const normal=new Uint8Array(data.length)
  for(let i=0;i<data.length;i+=4){
    const dx=(data[i-4]||0)-(data[i+4]||0)
    const dy=data[(i+1024)%data.length]-data[(i-1024+data.length)%data.length]
    const k=127/Math.hypot(dx,dy,80)
    normal[i]=128+dx*k;normal[i+1]=128+dy*k;normal[i+2]=128+80*k;normal[i+3]=255
  }
  const relief=new T.DataTexture(normal,256,512)
  relief.flipY=true;relief.generateMipmaps=true
  relief.magFilter=T.LinearFilter;relief.minFilter=T.LinearMipmapLinearFilter
  relief.wrapT=T.RepeatWrapping;relief.repeat.y=5;relief.needsUpdate=true
  mat.normalMap=relief;mat.normalScale.set(.58,.73)
  mat.addEventListener('dispose',()=>relief.dispose())
}

export function runningGear(wheels,big,dirt,color,id){
  for(const [i,w] of wheels.entries()){
    const front=i===1
    if(!dirt){
      const rubber=w.children.find(m=>m.material.roughness>.8)
      if(rubber)tire(front,rubber,w.position.y,big)
    }else{
      // The reduced motocross meshes have only a few tall centre lugs.
      // Offset the shoulder blocks to keep a dirt channel between rows.
      const pieces=[]
      for(let k=0;k<38;k++){
        const angle=k*Math.PI/19
        for(const side of [-1,1]){
          const x=side*(front?.029:.043),r=front?.324:.313
          const lug=new T.BoxGeometry(front?.022:.031,.028,.032)
          lug.rotateY(side*.38).translate(x,r,0).rotateX(angle+(side<0?.077:0))
          pieces.push(lug)
        }
      }
      const tread=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({color:0x202224,roughness:.81}))
      w.add(tread)
    }
    const radius=dirt?(front?.253:.222):big?.217:.221
    const offset=dirt?(front?.022:.032):big?(front?.068:.092):front?.046:.056
    const band=new T.MeshStandardMaterial({color,metalness:.48,roughness:.28,side:T.DoubleSide})
    band.userData.paint=true
    const width=id%3===2?.007:.0054
    const rims=[-1,1].map(side=>new T.RingGeometry(radius-width,radius,80).rotateY(side*Math.PI/2).translate(side*offset,0,0))
    w.add(new T.Mesh(mergeGeometries(rims),band))
    if(!big&&!dirt)rotor(w,front?.148:.098,[front?.077:.095])
    if(!front&&!dirt){
      const parts=[],x=big?-.106:-.098,r=big?.106:.098
      const ring=new T.RingGeometry(r*.67,r,48).rotateY(-Math.PI/2).translate(x,0,0)
      parts.push([ring,0x726351])
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        const spoke=new T.BoxGeometry(.012,.074,.019).translate(x,.041,0).rotateX(a)
        const pin=new T.CylinderGeometry(.006,.006,.014,6).rotateZ(Math.PI/2).translate(x,.075,0).rotateX(a)
        parts.push([spoke,0x33383f],[pin,0xcecbbe])
      }
      combined(w,parts,.63,.33)
    }
    if(big&&front)rotor(w,.158,[.0778,-.0778])
    if(big&&!front)rotor(w,.111,[-.079])
    if(dirt&&front)rotor(w,.129,[-.035])
    if(dirt&&!front)rotor(w,.108,[.066])
  }
}

function rotor(wheel,radius,offsets){
  // The imported decimated brake carriers need a machined friction track.
  const mat=new T.MeshStandardMaterial({metalness:.69,roughness:.33,side:T.DoubleSide})
  mat.map=texture(mat,512,512,ctx=>{
    ctx.translate(256,256)
    const gradient=ctx.createLinearGradient(-180,-200,200,180)
    for(const [t,col] of [[0,'#a2a3a4'],[.23,'#c8c8c5'],[.38,'#797c7c'],[.56,'#c1c0ba'],[.93,'#9b9b9b']])gradient.addColorStop(t,col)
    ctx.fillStyle=gradient
    ctx.fillRect(-256,-256,512,512)
    for(let r=180;r<256;r+=3){
      ctx.beginPath()
      ctx.arc(0,0,r,0,Math.PI*2)
      ctx.strokeStyle=r%2?'#11131832':'#ffffff26'
      ctx.stroke()
    }
    for(let n=0;n<24;n++){
      for(let i=0;i<3;i++){
        ctx.beginPath()
        ctx.arc(204+17*i,8*i,4.75,0,Math.PI*2)
        ctx.fillStyle='#11141b'
        ctx.fill()
        ctx.strokeStyle='#dedfdc'
        ctx.stroke()
      }
      if(n%3===0){
        ctx.beginPath()
        ctx.arc(187,0,9,0,Math.PI*2)
        ctx.fillStyle='#3a3327'
        ctx.fill()
        ctx.lineWidth=4
        ctx.strokeStyle='#c4a467'
        ctx.stroke()
        ctx.lineWidth=1
      }
      ctx.rotate(Math.PI/12)
    }
  })
  for(const x of offsets){
    const plate=new T.Mesh(new T.RingGeometry(radius*.70,radius,80),mat)
    plate.rotation.y=Math.PI/2
    plate.position.x=x
    wheel.add(plate)
  }
}

function combined(group,parts,metalness=.57,roughness=.34){
  for(const [geo,tint] of parts){
    const c=new T.Color(tint),colors=new Float32Array(geo.attributes.position.count*3)
    for(let j=0;j<colors.length;j+=3)c.toArray(colors,j)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
  }
  const geo=mergeGeometries(parts.map(([g])=>g))
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,side:T.DoubleSide}))
  group.add(mesh)
  for(const [g] of parts)g.dispose()
  return mesh
}

// Tapered can, heat-coloured outlet and two cinch bands. Model the hollow
// bore from the same local axis as the animated exhaust plume.
export function silencer(group,big,dirt){
  const parts=[]
  const tip=dirt?new T.Vector3(.119,.894,.149):big?
    new T.Vector3(.218,.559,.126):new T.Vector3(.208,.498,.097)
  const axis=new T.Vector3(dirt?.14:.11,dirt?.28:.41,.96).normalize()
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis)
  const radius=dirt?.047:.061
  const length=dirt?.22:.276
  function sleeve(start,end,r1,r2,colour,closed=false){
    const geo=new T.CylinderGeometry(radius*r2,radius*r1,end-start,24,1,!closed)
    // Only the barrel uses the woven artwork. Keep ferrules on white UV.
    const uv=geo.attributes.uv
    if(start!==-length)for(let i=0;i<uv.count;i++)uv.setXY(i,.001,.001)
    const center=tip.clone().addScaledVector(axis,(start+end)/2)
    geo.applyQuaternion(rot).translate(center.x,center.y,center.z)
    parts.push([geo,colour])
  }
  sleeve(-length-.037,-length,.68,1,0x7f8795)
  sleeve(-length,-.045,1,1.016,0xffffff)
  for(const t of [-length+.015,-.063]){
    sleeve(t,t+.011,1.027,1.027,0xc1c6ce)
    sleeve(t+.011,t+.016,1.029,1.029,0x11151f)
  }
  sleeve(-.045,-.024,1.017,.912,0x252832)
  sleeve(-.024,-.021,.912,.88,0x898f96)
  sleeve(-.021,-.019,.88,.745,0x191c23)
  sleeve(-.019,-.015,.745,.715,0xcaa46c)
  sleeve(-.015,-.009,.715,.714,0x785479)
  sleeve(-.009,-.002,.714,.69,0x344aab)
  sleeve(-.002,0,.69,.685,0x7dc9d4)
  sleeve(0,-.001,.685,.623,0xcbcdd0)
  sleeve(-.001,-.013,.623,.595,0x323540)
  sleeve(-.013,-.035,.595,.565,0x101217)
  sleeve(-.035,-.034,.565,.565,0x040609,true)
  const body=combined(group,parts,.62,.28)
  body.material.map=texture(body.material,512,256,ctx=>{
    ctx.fillStyle=dirt?'#afb4bf':'#1e2431';ctx.fillRect(0,0,512,256)
    ctx.fillStyle=dirt?'#c1c5ca':'#3e4757'
    for(let j=0;j<64;j++)for(let k=0;k<128;k++)if((j+k)%4<2)ctx.fillRect(k*4,j*4,4,4)
    ctx.fillStyle='#ffffff';ctx.fillRect(0,244,12,12)
    ctx.translate(114,121);ctx.rotate(Math.PI/2)
    ctx.fillStyle='#10151c';ctx.beginPath();ctx.roundRect(-73,-28,146,56,7);ctx.fill()
    ctx.strokeStyle='#b6bdc5';ctx.lineWidth=3;ctx.stroke()
    ctx.transform(1,0,-.25,1,0,0)
    ctx.fillStyle='#ff5633';ctx.font='bold 43px Arial';ctx.fillText('S',-59,15)
    ctx.fillStyle='#f7f9ff';ctx.fillText('M',-32,15)
    ctx.font='bold 16px Arial';ctx.fillText('EVO',12,0)
    ctx.fillStyle='#ffbb38';ctx.fillRect(14,6,43,8)
  })
  return tip
}


// A bolted clutch housing, chain rollers and fins restore missing mechanical
// detail on the off-road model. Fixed parts move with the frame, not the wheel.
export function offroad(group,wheels){
  const parts=[],graphite=0x3a3c43,steel=0xa3a5a6,gold=0x987543
  const cyl=(x,y,z,r,len,col,n=32)=>parts.push([new T.CylinderGeometry(r,r,len,n).rotateZ(Math.PI*.5).translate(x,y,z),col])
  for(const side of [-1,1]){
    const z=side<0?-.787:-.705,y=side<0?.488:.464
    cyl(side*.083,y,z,.084,.048,graphite)
    cyl(side*.111,y,z,.079,.015,0x616068)
    cyl(side*.119,y,z,.064,.009,graphite)
    cyl(side*.126,y,z,.026,.009,0x606168)
    cyl(side*.132,y,z,.017,.006,0x303138,6)
    for(let n=0;n<8;n++){
      const a=n*Math.PI/4
      cyl(side*.122,y+.071*Math.sin(a),z+.071*Math.cos(a),.0045,.009,steel,6)
    }
  }
  for(let i=0;i<7;i++)parts.push([new T.BoxGeometry(.171,.006,.104).rotateX(-.27).translate(0,.524+i*.017,-.797-.005*i),graphite])
  const ring=new T.Mesh(new T.RingGeometry(.079,.111,56),new T.MeshStandardMaterial({color:0x73654c,metalness:.71,roughness:.38,side:T.DoubleSide}))
  ring.rotation.y=Math.PI/2
  ring.position.x=-.073
  wheels[0].add(ring)
  const x=-.08
  for(let side of [-1,1]){
    const y=.334+side*.109,delta=.412+side*.041-y
    parts.push([new T.BoxGeometry(.011,.011,Math.hypot(.63,delta)).rotateX(Math.atan2(delta,.63)).translate(x,y+delta*.5,-.315),0x2f2b22])
    for(let j=0;j<35;j++)cyl(x,y+delta*j/35,-.018*j,.0042,.014,gold,6)
  }
  for(let j=0;j<19;j++){
    const a=(j+.5)*Math.PI/19
    cyl(x,.334+.109*Math.cos(a),.109*Math.sin(a),.0043,.012,gold,6)
  }
  // Put the LED on a dark rubber bracket directly under the rear mudguard.
  parts.push([new T.BoxGeometry(.081,.023,.037).translate(0,.981,.145),0x23242c])
  combined(group,parts)
}

export function aero(group,bike){
  // Two swept, hollow carbon blades with a vertical end plate. The wings
  // sit above the transfer, tucked behind the projector headlights.
  const pos=[],uv=[],index=[]
  for(const s of [-1,1]){
    const start=pos.length/3
    const sweep=bike.brand==='Ducati'?.039:.011
    const sections=[[.16,.711,-1.452,.124],[.222,.719,-1.426,.136],
      [.276,.726,-1.388+sweep,.095],[.307,.742,-1.348+sweep,.07],[.309,.765,-1.343+sweep,.062]]
    for(const [i,[x,y,z,len]] of sections.entries()){
      for(const [a,h] of [[0,0],[.14,.007],[.88,.008],[1,.005],[.88,0],[.14,-.006]]){
        pos.push(s*x,y+h+len*a*.16,z+len*a)
        uv.push(x*9,(z+len*a)*9)
      }
      if(!i)continue
      for(let j=0;j<6;j++){
        const a=start+6*i+j,b=start+6*i+(j+1)%6
        index.push(a,b,b-6,a,b-6,a-6)
      }
    }
    const end=start+24
    for(let i=1;i<5;i++)index.push(end,end+i,end+i+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({roughness:.32,metalness:.52,side:T.DoubleSide})
  mat.map=texture(mat,128,128,ctx=>{
    ctx.fillStyle='#0c1019'
    ctx.fillRect(0,0,128,128)
    ctx.fillStyle='#363941'
    for(let i=0;i<32;i++)for(let j=0;j<32;j++)if((i+j)%4<2)ctx.fillRect(4*i,4*j,4,4)
  })
  mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping
  group.add(new T.Mesh(geo,mat))
}
