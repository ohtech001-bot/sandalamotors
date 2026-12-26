import * as T from 'three'
import streets from './assets/map/streets.json'
import homes from './assets/map/homes.json'
import sites from './assets/map/sites.json'
import vegetation from './assets/map/vegetation.json'
import {height,cx,cz} from './data'
import {greenhouses,isFieldStructure} from './greenhouses'

const {sin,cos,PI}=Math
function canvas(w,h){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el.getContext('2d')
}
function texture(c){
  const t=new T.CanvasTexture(c.canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}

// Paint a branching olive or cypress on transparent crossed foliage cards.
function foliage(random,tall){
  const c=canvas(512,512)
  const paint=(x,y,dx,dy,width)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(dx,dy)
    c.strokeStyle='#514338';c.lineWidth=width;c.stroke()
    c.strokeStyle='#948166';c.lineWidth=width*.22;c.stroke()
  }
  const groups=[]
  if(tall){
    paint(256,514,256,70,22)
    for(let i=0;i<36;i++){
      const f=i/36
      groups.push([256+(random()-.5)*100*(1-f),452-412*f,62-40*f])
    }
  }else{
    c.lineCap='round'
    paint(256,512,248,359,32)
    for(let j=0;j<8;j++){
      const a=(j/7-.5)*2.38
      const x=248+sin(a)*106,y=368-cos(a)*103
      paint(248,380,x,y,19)
      for(let i=0;i<5;i++){
        const theta=a+random()-.5
        const u=x+sin(theta)*96,v=y-cos(theta)*111
        paint(x,y,u,v,5)
        groups.push([u,v,39+random()*51])
      }
    }
  }
  const colors=tall?['#1b3125','#2b472a','#375531','#536e39','#738843']:['#33432e','#4c5d39','#647543','#808c56','#a2aa76']
  for(const [x,y,r] of groups){
    for(let i=0;i<132;i++){
      const a=random()*PI*2,l=random()*r
      const u=x+sin(a)*l,v=y+cos(a)*l
      const tint=Math.floor(Math.max(0,Math.min(4,2-(v-y)*1.5/r+random()*2-1)))
      c.fillStyle=colors[tint];c.beginPath()
      c.ellipse(u,v,r*(.06+random()*.071),r*(.09+random()*.12),random()*PI,0,2*PI);c.fill()
    }
  }
  return texture(c)
}

// False-colour palette for the vegetation index, with reddish valley soil
// at low NDVI. Each 10 m sample is registered at the centre of its cell.
function landscapeColors(values){
  const {width,depth}=vegetation
  const pixels=canvas(width,depth)
  const colors=[[0,'#ad7556'],[12,'#a76543'],[19,'#be995a'],[28,'#a59d51'],
    [38,'#838c43'],[55,'#5c7638'],[74,'#53722d'],[94,'#294e2a']]
  const shades=colors.map(([index,hex])=>[index,new T.Color(hex)])
  const tint=new T.Color()
  for(let i=0;i<values.length;i++){
    const v=Math.max(0,Math.min(94,values[i]??22))
    const j=shades.findIndex(([index])=>index>=v)
    const [b,end]=shades[j],[a,start]=shades[Math.max(j-1,0)]
    tint.copy(start).lerp(end,(v-a)/(b-a||1))
    pixels.fillStyle=tint.getStyle()
    pixels.fillRect(i%width,Math.floor(i/width),1,1)
  }
  return pixels.canvas
}

export function countryside(scene,blocks){
  let seed=734821
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const c=canvas(2048,1536)
  const x0=-850,z0=-550,width=1470,depth=1120
  c.scale(2048/width,1536/depth);c.translate(-x0,-z0)
  const sample=canvas(width,depth)
  sample.translate(-x0,-z0)
  const olive=[],cypress=[]
  const drawLine=(ctx,pts)=>{
    ctx.beginPath()
    pts.forEach(([x,z])=>ctx.lineTo(x,z))
    ctx.stroke()
  }
  sample.lineCap=sample.lineJoin='round'
  for(const f of homes){sample.lineWidth=5;drawLine(sample,f);sample.fill()}
  for(const [x,z] of Object.values(sites))sample.fillRect(x-19,z-19,38,38)
  for(const road of streets){
    sample.lineWidth=road.width+5.8
    drawLine(sample,road.points)
  }
  const mask=sample.getImageData(0,0,width,depth).data
  const clear=(x,z)=>x>x0+3&&x<x0+width-3&&z>z0+3&&z<z0+depth-3&&Math.hypot(x-cx,z-cz)>154&&
    !mask[(Math.floor(x-x0)+Math.floor(z-z0)*width)*4+3]
  const inTunnel=greenhouses(scene,blocks,clear)
  const occupied=new Set()
  function plant(x,z,tall=false){
    if(!clear(x,z)||inTunnel(x,z))return
    const id=Math.floor(x/5)*1024+Math.floor(z/5)
    if(occupied.has(id))return
    occupied.add(id)
    const h=tall?7+random()*5:3.45+random()*2
    ;(tall?cypress:olive).push([x,z,h])
  }

  // Vegetation that remains green on both observation dates can support
  // a simulated orchard. Tree species and furrow boundaries are illustrative.
  const persistent=(x,z)=>{
    const {x0,z0,step,width,spring,late}=vegetation
    const index=Math.round((z-z0)/step)*width+Math.round((x-x0)/step)
    return late[index]>27&&spring[index]>31
  }
  const angle=.247
  c.save();c.rotate(angle)
  for(let v=-800;v<830;){
    const h=21+random()*50
    for(let u=-1030;u<865;){
      const w=63+random()*125
      const direction=random()>.82
      c.strokeStyle='#41261245';c.lineWidth=.86;c.strokeRect(u,v,w,h)
      c.fillStyle=random()>.48?'#ffdc9118':'#3c21141a'
      c.fillRect(u+1,v+1,w-2,h-2)
      const step=2.3+random()*1.6
      for(let j=4;j<(direction?w:h)-3;j+=step){
        c.fillStyle=random()>.6?'#fbda8333':'#2619052c'
        if(direction)c.fillRect(u+j,v+2,.93,h-5)
        else c.fillRect(u+2,v+j,w-5,.93)
      }
      for(let x=u+6;x<u+w-5;x+=9)for(let z=v+6;z<v+h-5;z+=9){
        const X=x*cos(angle)-z*sin(angle)+random(),Z=x*sin(angle)+z*cos(angle)+random()
        if(X>x0&&X<x0+width&&Z>z0&&Z<z0+depth&&persistent(X,Z))plant(X,Z)
      }
      u+=w
    }
    v+=h
  }
  c.restore()
  // Earth courtyards and unpaved shoulders between farms and roads.
  c.lineCap=c.lineJoin='round'
  for(const [index,f] of homes.entries()){
    if(isFieldStructure(index))continue
    c.fillStyle='#c3ad8e'
    c.lineWidth=10+random()*5;c.strokeStyle=c.fillStyle
    drawLine(c,f);c.fill()
  }
  for(const [x,z] of Object.values(sites)){
    c.fillStyle='#baaa8c';c.fillRect(x-14,z-14,28,28)
  }
  for(const {points,width:w,kind} of streets){
    c.strokeStyle='#bca57e';c.lineWidth=w+3.1;drawLine(c,points)
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,z]=points[i],dx=x-a,dz=z-b
      const len=Math.hypot(dx,dz)
      const group=random()<.38
      for(let j=3;j<len;j+=group?9:17){
        if(random()>.7)continue
        const u=j/len,v=(random()>.5?1:-1)*(w/2+4.2+random()*1.7)/len
        plant(a+dx*u+dz*v,b+dz*u-dx*v,group||kind==='trunk')
      }
    }
  }
  for(const [x,z,h] of [...olive,...cypress]){
    const spot=c.createRadialGradient(x,z,0,x,z,h*.81)
    spot.addColorStop(0,'#151c0bc9');spot.addColorStop(1,'#1e250c00')
    c.fillStyle=spot;c.fillRect(x-h,z-h,h*2,h*2)
  }
  const maps={}
  function season(name){
    if(maps[name])return maps[name]
    const pixels=canvas(2048,1536)
    const soil=landscapeColors(vegetation[name])
    const {step}=vegetation
    pixels.drawImage(soil,.5+(x0-vegetation.x0)/step,.5+(z0-vegetation.z0)/step,width/step,depth/step,0,0,2048,1536)
    pixels.drawImage(c.canvas,0,0)
    return maps[name]=texture(pixels)
  }
  const geo=new T.PlaneGeometry(width,depth,width/5,depth/5).rotateX(-PI/2)
  geo.translate(x0+width/2,0,z0+depth/2)
  const vertex=geo.attributes.position
  for(let i=0;i<vertex.count;i++)vertex.setY(i,height(vertex.getX(i),vertex.getZ(i))+.007)
  geo.computeVertexNormals()
  const turf=new T.Mesh(geo,new T.MeshStandardMaterial({map:season('spring')}))
  // The field plan spans over a kilometre. A second repeatable layer keeps
  // individual stones and dry stalks sharp beside the front wheel.
  const grain=canvas(384,384)
  const layer=grain.createImageData(384,384)
  for(let i=0;i<layer.data.length;i+=4){
    const v=164+(random()+random()-1)*92
    layer.data[i]=layer.data[i+1]=layer.data[i+2]=v;layer.data[i+3]=255
  }
  grain.putImageData(layer,0,0)
  for(let i=0;i<7200;i++){
    const x=random()*384,y=random()*384
    grain.strokeStyle=random()>.5?'#eedfa84f':'#311e1842'
    grain.lineWidth=.6+random()*1.1
    grain.beginPath();grain.moveTo(x,y);grain.lineTo(x+random()*7-3,y+random()*6);grain.stroke()
  }
  const detail=new T.CanvasTexture(grain.canvas)
  detail.wrapS=detail.wrapT=T.RepeatWrapping
  detail.anisotropy=4
  turf.material.onBeforeCompile=shader=>{
    shader.uniforms.groundDetail={value:detail}
    shader.fragmentShader='uniform sampler2D groundDetail;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb *= .19 + 1.22 * texture2D(groundDetail,vMapUv*vec2(233.,182.)).rgb;'
    )
  }
  turf.receiveShadow=true
  turf.userData.patch=92
  scene.add(turf)

  const helper=new T.Object3D(),plane=new T.PlaneGeometry(),wind={value:0}
  for(const trees of [olive,cypress]){
    const tall=trees===cypress
    const material=new T.MeshBasicMaterial({map:foliage(random,tall),side:T.DoubleSide,alphaTest:.37})
    material.onBeforeCompile=shader=>{
      shader.uniforms.villageWind=wind
      shader.vertexShader='uniform float villageWind;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 treePosition=instanceMatrix*vec4(transformed,1.);
        float phase=dot(instanceMatrix[3].xz,vec2(.31,.08));
        float sway=sin(villageWind*1.6+phase)+.48*sin(villageWind*3.4+phase*.72);
        treePosition.x+=uv.y*uv.y*.082*sway;
        vec4 mvPosition=modelViewMatrix*treePosition;
        gl_Position=projectionMatrix*mvPosition;`)
    }
    material.customProgramCacheKey=()=>'field-wind-1'
    const cells=new Map()
    for(const tree of trees){
      const key=Math.floor(tree[0]/230)*64+Math.floor(tree[1]/230)
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(tree)
    }
    for(const batch of cells.values()){
      const mesh=new T.InstancedMesh(plane,material,batch.length*3)
      mesh.userData.detailRange=[320,460,645,920]
      let index=0
      for(const [x,z,h] of batch){
        const a=random()*PI,color=new T.Color().setHSL(.125,.19,.7+random()*.3)
        helper.position.set(x,height(x,z)+h*.5-.05,z)
        helper.scale.set(tall?h*.73:h*1.21,h,1)
        for(let j=0;j<3;j++){
          helper.rotation.y=a+j*PI/3
          helper.updateMatrix()
          mesh.setColorAt(index,color);mesh.setMatrixAt(index++,helper.matrix)
        }
      }
      mesh.castShadow=true;scene.add(mesh)
    }
  }
  return (value,time)=>{wind.value=time;turf.material.map=season(value==='late'?'late':'spring')}
}
