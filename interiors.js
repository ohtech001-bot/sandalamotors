import {createMarketModel} from './marketModels.js'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bikes, gear, showroomPads } from './data.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { createCheckout } from './checkout.js'
import studioUrl from './assets/studio/studio_small_09_1k.hdr?url'
import stoneUrl from './assets/fast/studio-concrete.webp'
import woodUrl from './assets/fast/studio-walnut.webp'

const { sin,cos,PI } = Math
const clamp = T.MathUtils.clamp
const vec = (x,y,z) => new T.Vector3(x,y,z)
const enter = (elapsed,duration) => Math.pow(1-clamp(elapsed/duration,0,1),3)

function canvasMap(w,h,draw) {
  const el=document.createElement('canvas')
  el.width=w
  el.height=h
  draw(el.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(el)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

// An HDR studio light rig in equirectangular space keeps polished parts legible from any angle.
function lightRig() {
  const w=512,h=256, data=new Uint16Array(w*h*4)
  for(let j=0;j<h;j++){
    const y=sin(PI*(.5-j/h))
    for(let i=0;i<w;i++){
      const u=i/w*2*PI
      const softbox=y>.58&&y<.94&&cos(4*u)>.45
      const window=y>.035&&y<.38&&cos(6*u)>.84
      const rim=y>-.08&&y<-.05
      const q=softbox?5.4:window?3.7:rim?1.2:y>0?.18+.17*y:.10
      const at=4*(j*w+i)
      data[at]=T.DataUtils.toHalfFloat(q*(window?.67:.91))
      data[at+1]=T.DataUtils.toHalfFloat(q)
      data[at+2]=T.DataUtils.toHalfFloat(q*(window?1.7:1.1))
      data[at+3]=T.DataUtils.toHalfFloat(1)
    }
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  tex.mapping=T.EquirectangularReflectionMapping
  tex.needsUpdate=true
  return tex
}

function disposeTree(root,includeMaps=true) {
  const parts=new Set()
  root.traverse(o=>{
    if(o.isReflector)o.dispose()
    if(o.geometry)parts.add(o.geometry)
    if(o.shadow)parts.add(o.shadow)
    if(o.material)for(const m of [o.material].flat()){
      parts.add(m)
      if(includeMaps&&m.map)parts.add(m.map)
    }
  })
  for(const item of parts)item.dispose()
}

function room(env){
  const scene=new T.Scene(), fixed=new T.Group(), camera=new T.PerspectiveCamera(43,1,.045,90)
  scene.add(fixed)
  scene.background=new T.Color(0xc7e1ff)
  scene.environment=env
  scene.environmentIntensity=.55
  const paints=new Map()
  const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry(), orb=new T.SphereGeometry(1,20,14)
  const tube=new T.CylinderGeometry(1,1,1,24)
  function surface(color,roughness=.56,metalness=0) {
    const key=[color,roughness,metalness].join(':')
    if(!paints.has(key))paints.set(key,new T.MeshStandardMaterial({color,roughness,metalness}))
    return paints.get(key)
  }
  function lit(color,map=null) {
    return new T.MeshBasicMaterial({color,map,toneMapped:false})
  }
  function add(parent,geo,paint,x,y,z,w=1,h=1,d=1){
    const o=new T.Mesh(geo,paint.isMaterial?paint:surface(paint))
    o.position.set(x,y,z)
    o.scale.set(w,h,d)
    parent.add(o)
    return o
  }
  function block(parent,paint,x,y,z,w,h,d,r=0) {
    if(!r)return add(parent,cube,paint,x,y,z,w,h,d)
    return add(parent,new RoundedBoxGeometry(w,h,d,2,r),paint,x,y,z)
  }
  const sphere=(g,c,...args)=>add(g,orb,c,...args)
  const panel=(g,c,x,y,z,w,h)=>add(g,plane,c,x,y,z,w,h)
  const cylinder=(g,c,x,y,z,r,h)=>add(g,tube,c,x,y,z,r,h,r)
  function rod(g,c,a,b,r,r2=r) {
    const v=vec(...a),u=vec(...b),m=v.clone().lerp(u,.5)
    const o=add(g,r===r2?tube:new T.CylinderGeometry(r2/r,1,1,20),c,m.x,m.y,m.z,r,u.distanceTo(v),r)
    o.quaternion.setFromUnitVectors(vec(0,1,0),u.sub(v).normalize())
    return o
  }
  const shadowTex=canvasMap(128,128,ctx=>{
    const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0,'#000e')
    gradient.addColorStop(.42,'#0007')
    gradient.addColorStop(1,'#0000')
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,128,128)
  })
  function shadow(g,x,y,z,w,d,opacity=.89) {
    const mat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity,depthWrite:false})
    const o=panel(g,mat,x,y,z,w,d)
    o.rotation.x=-PI/2
    return o
  }
  // Combine repeated architectural details without batching the interactive props.
  function bake(g=fixed){
    const batches=new Map()
    g.updateWorldMatrix(true,true)
    const inv=g.matrixWorld.clone().invert()
    g.traverse(obj=>{
      if(!obj.isMesh||obj.material.transparent)return
      const mat=obj.material
      if(!batches.has(mat))batches.set(mat,[])
      batches.get(mat).push(obj)
    })
    for(const [mat,parts] of batches){
      if(parts.length<2)continue
      const geo=parts.map(obj=>{
        const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
        geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,obj.matrixWorld))
        obj.removeFromParent()
        return geo
      })
      add(g,mergeGeometries(geo),mat,0,0,0)
      geo.forEach(item=>item.dispose())
    }
  }
  function directional(color,power,x,y,z){
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
    return light
  }
  return {scene,fixed,camera,add,surface,lit,block,sphere,panel,cylinder,rod,shadow,bake,directional}
}

// Hazy silhouettes behind the windows stay separate from the foreground frames and blinds.
function cityView(){
  return canvasMap(2048,512,(ctx,w,h)=>{
    const sky=ctx.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#80bef3')
    sky.addColorStop(.64,'#fff0cb')
    sky.addColorStop(1,'#a5bdd7')
    ctx.fillStyle=sky
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<3;i++){
      ctx.beginPath()
      ctx.moveTo(0,h)
      for(let x=0;x<w;x+=7)ctx.lineTo(x,300+sin(x*.008+2*i)*42+sin(x*.043)*8+cos(x*.09)*5+i*54)
      ctx.lineTo(w,h)
      ctx.fillStyle=['#c2ccda','#afbdcc','#92a6ba'][i]
      ctx.fill()
    }
    for(let layer=0;layer<2;layer++)for(let i=0;i<55;i++){
      const size=22+17*(1+cos(i*45))
      const x=i*38+layer*25,y=370+sin(i*49+layer)*22+layer*70
      ctx.fillStyle=layer?'#998d7f':'#c4bab0'
      ctx.fillRect(x,y,size,h-y)
      ctx.fillRect(x+size*.2,y-5,7,5)
      ctx.fillStyle=layer?'#dfc6a9':'#efe1ce'
      ctx.fillRect(x-1,y,size+2,3)
      ctx.fillStyle=layer?'#484447':'#83888b'
      for(let j=y+7;j<h;j+=15)for(let k=4;k<size-5;k+=11)ctx.fillRect(x+k,j,5,8)
      ctx.fillStyle=layer?'#47563e':'#829070'
      ctx.beginPath();ctx.ellipse(x+size,y+19,6,19+9*sin(i),0,0,2*PI);ctx.fill()
    }
  })
}

function reflectiveFloor(){
  const shader={
    ...Reflector.ReflectorShader,
    vertexShader:Reflector.ReflectorShader.vertexShader
      .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 tile;')
      .replace('vUv = textureMatrix', 'tile = position.xy; vUv = textureMatrix'),
    fragmentShader:`
      varying vec2 tile;
      varying vec4 vUv;
      uniform sampler2D tDiffuse;
      void main(){
        vec2 uv=vUv.xy/vUv.w;
        vec2 cell=fract(tile/1.45);
        float edge=min(min(cell.x,1.-cell.x),min(cell.y,1.-cell.y));
        vec2 off=vec2(0.,.006);
        vec3 ref=texture2D(tDiffuse,uv).rgb*.4;
        ref+=texture2D(tDiffuse,uv+off).rgb*.2;
        ref+=texture2D(tDiffuse,uv-off).rgb*.2;
        ref+=texture2D(tDiffuse,uv+off*2.).rgb*.1;
        ref+=texture2D(tDiffuse,uv-off*2.).rgb*.1;
        float stone=.9+.15*fract(sin(dot(floor(tile*240.),vec2(13.1,42.1)))*13348.);
        vec3 base=vec3(.045,.060,.088)*stone+ref*.27;
        gl_FragColor=vec4(base*(.65+.35*smoothstep(.0,.005,edge)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }
  const mirror=new Reflector(new T.PlaneGeometry(17,17),{
    shader, textureWidth:512, textureHeight:320, multisample:0,clipBias:.001
  })
  mirror.rotation.x=-PI/2
  return mirror
}

function showroom(env,bike,reflections) {
  const {scene,fixed:g,camera,add,surface,lit,block,sphere,panel,rod,shadow,bake,directional}=room(env)
  const studio=new HDRLoader().load(studioUrl,texture=>{
    texture.mapping=T.EquirectangularReflectionMapping
    scene.environment=texture
    scene.environmentIntensity=.78
    scene.environmentRotation.y=1.38
    dirty=true
  },undefined,()=>console.warn('Using the built-in studio light rig'))
  scene.environmentIntensity=.67
  scene.add(new T.HemisphereLight(0xdceaff,0x887f78,.43))
  const key=directional(0xfff0d8,2.01,3,7,4)
  directional(0xd0e1ff,2.33,-4,4,-6)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-1.9,right:1.9,top:2,bottom:-1.6,near:.1,far:14})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.autoUpdate=false
  key.shadow.normalBias=.004
  key.shadow.bias=-.00019
  key.shadow.radius=3
  const charcoal=surface(0x262629,.62,.31),steel=surface(0x818283,.3,.88)
  const accent=lit(0xffbd78), strip=lit(0xfff4df),light=lit(0xffead2), black=0x0f1012
  function texture(url,x,y){
    const map=new T.TextureLoader().load(url,()=>{dirty=true})
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.repeat.set(x,y)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    return map
  }
  const wood=new T.MeshStandardMaterial({map:texture(woodUrl,.45,1.45),color:0x916648,roughness:.63})
  const stone=texture(stoneUrl,1.7,1.7)
  const platform=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.004,color:0x888882,roughness:.48,metalness:.29})
  const windows=lit(0xffffff,cityView())
  const radius=8.1,H=4.3
  // Reuse the floor's last render while neither the viewpoint nor display inventory changes.
  let dirty=true,floor
  if(reflections){
    floor=reflectiveFloor()
    const draw=floor.onBeforeRender
    const eye=new T.Matrix4(),projection=new T.Matrix4()
    floor.onBeforeRender=function(renderer,scene,camera){
      if(!dirty&&eye.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix))return
      eye.copy(camera.matrixWorld)
      projection.copy(camera.projectionMatrix)
      dirty=false
      draw.call(this,renderer,scene,camera)
    }
    scene.add(floor)
  }else block(g,0x394452,0,-.06,0,16.4,.12,16.4)
  block(g,charcoal,0,H,0,16.4,.14,16.4)
  block(g,charcoal,0,H/2,-radius,16.4,H,.2)
  block(g,black,0,1.65,-7.81,8.25,3.16,.48)
  block(g,accent,0,3.26,-7.8,8.33,.032,.5)
  block(g,accent,0,.16,-7.8,8.33,.028,.5)
  for(let j=-41;j<=41;j++){
    const x=j*.19
    block(g,Math.abs(x)>3.6?wood:charcoal,x,2.12,-7.53,.13,4.24,.097)
  }
  // Rear lightbox changes with the current manufacturer.
  const logo=canvasMap(1536,320,()=>{})
  const logoMat=lit(0xffffff,logo)
  logoMat.transparent=true
  block(g,black,0,3.29,-7.4,5.2,1.27,.09)
  panel(g,logoMat,0,3.29,-7.33,4.75,.99)
  for(const s of [-1,1]){
    // Backlit equipment display and timber cabinet in each side bay.
    const center=s*4.98
    block(g,black,center,1.54,-7.4,2.5,2.94,.24)
    block(g,wood,center,.39,-7.03,2.49,.72,.54)
    for(const h of [.78,1.36,1.94,2.52]){
      block(g,steel,center,h,-7.04,2.51,.055,.5)
      block(g,light,center,h-.037,-6.86,2.44,.012,.045)
      if(h>2.4)continue
      for(let i=0;i<4;i++){
        const x=center+(i-1.5)*.59
        const shell=surface([0xa9b1c4,0x282929,0x9b2b25,0xc0bcb2,0x11131a][(i+Math.floor(h*4))%5],.21,.49)
        sphere(g,shell,x,h+.201,-7,.156,.173,.18)
        sphere(g,surface(0x0d1826,.09,.73),x,h+.21,-6.913,.159,.076,.128)
        block(g,shell,x,h+.115,-6.87,.22,.085,.136,.041)
      }
    }
  }
  function drawLogo(text){
    const el=logo.image,ctx=el.getContext('2d')
    ctx.clearRect(0,0,el.width,el.height)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle='#fff7e5'
    ctx.font='900 192px "Arial Black", Arial'
    ctx.shadowColor='#fff4dd'
    ctx.shadowBlur=15
    ctx.fillText(text.toUpperCase(),el.width/2,el.height*.541,1420)
    logo.needsUpdate=true
  }
  for(const s of [-1,1]){
    const wall=new T.Group()
    wall.position.x=s*radius
    wall.rotation.y=-s*PI/2
    g.add(wall)
    panel(wall,windows,0,1.67,-.37,18.9,H+1)
    for(let x=-8;x<=8;x+=2){
      block(wall,steel,x,H/2,0,.087,H,.2)
      block(wall,charcoal,x,H/2,.1,.056,H,.05)
    }
    for(const y of [.26,3.45,4.1])block(wall,charcoal,0,y,0,16.4,.089,.2)
    for(let j=0;j<8;j++)block(wall,steel,0,4.15-j*.105,.1,16.4,.068,.16).rotation.x=.24
    for(let z=-7;z<=7;z+=3.5){
      block(g,charcoal,6.89*s,H/2,z,.52,H,.55)
      block(g,accent,6.61*s,2.23,z,.025,3.38,.067)
      block(g,steel,6.89*s,.21,z,.61,.42,.62)
    }
    for(let n=0;n<2;n++){
      const postX=s*(3.65+n*3.32)
      block(g,steel,postX,H/2,-7.4,.12,H,.18)
      block(g,strip,postX,H/2,-7.295,.033,H,.045)
    }
    for(let z=-7;z<8;z+=1.25){
      block(g,charcoal,s*5,H-.16,z,5.95,.18,.19)
      block(g,strip,s*5,H-.265,z,4.8,.031,.045)
    }
    block(g,charcoal,s*5.01,H/2,radius,5.94,H,.23)
    block(g,light,s*5.01,3.41,radius-.15,5.94,.043,.06)
  }
  panel(g,windows,0,1.78,radius+.04,5.85,4.92).rotation.y=PI
  for(const x of [-2,0,2])block(g,charcoal,x,H/2,radius,.08,H,.13)
  for(const y of [.31,3.34])block(g,charcoal,0,y,radius,4,.076,.14)
  for(const x of [-.1,.1])block(g,steel,x,1.14,radius-.13,.04,.56,.052)
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=2.4*sin(a),z=2.4*cos(a)
    block(g,charcoal,x,3.73,z,2.1,.17,.19).rotation.y=a
    block(g,strip,x,3.64,z,2.01,.04,.13).rotation.y=a
    rod(g,steel,[x,3.78,z],[x,4.26,z],.011)
  }
  const stage=new T.Group()
  scene.add(stage)
  for(const [x,z,r] of showroomPads){
    const parent=x===0?stage:g
    for(const [y,h,size,mat] of [
      [.032,.064,r-.08,black],[.069,.017,r-.032,accent],[.102,.059,r,steel],
      [.14,.028,r-.02,charcoal],[.156,.008,r-.085,strip],[.161,.007,r-.093,platform]
    ])add(parent,new T.CylinderGeometry(size,size,h,96),mat,x,y,z)
    for(let i=0;i<44;i++){
      const a=i*PI/22
      block(parent,steel,x+(r-.15)*sin(a),.166,z+(r-.15)*cos(a),.015,.004,.064).rotation.y=a
    }
    shadow(g,x,.005,z,r*2.6,r*2.6)
  }
  // Reception is behind the two flanking displays, outside the central aisle.
  block(g,wood,0,.53,-5.72,2.82,1.04,.68,.07)
  block(g,steel,0,1.064,-5.72,2.96,.056,.76,.02)
  block(g,accent,0,.94,-5.37,2.68,.018,.016)
  block(g,black,.6,1.29,-5.77,.53,.348,.037,.015)
  rod(g,steel,[.6,1.08,-5.78],[.6,1.23,-5.78],.018)
  const navy=surface(0x1a2c41),skin=surface(0xb27653),hair=surface(0x271e1c)
  sphere(g,navy,-.26,1.23,-6.24,.256,.367,.145)
  rod(g,skin,[-.26,1.42,-6.24],[-.26,1.63,-6.24],.074)
  sphere(g,skin,-.26,1.66,-6.24,.108,.144,.117)
  sphere(g,hair,-.26,1.735,-6.263,.115,.083,.12)
  sphere(g,skin,-.26,1.644,-6.123,.017,.026,.019)
  sphere(g,hair,-.26,1.568,-6.176,.077,.05,.051)
  for(const side of [-1,1]){
    const x=-.26+side*.201
    sphere(g,skin,-.26+.106*side,1.66,-6.246,.018,.032,.024)
    sphere(g,hair,-.26+.045*side,1.675,-6.13,.012,.008,.006)
    rod(g,navy,[x,1.404,-6.24],[x+side*.09,1.13,-6.17],.077,.055)
    rod(g,navy,[x+side*.09,1.13,-6.17],[x,1.133,-5.94],.055,.043)
    sphere(g,skin,x,1.134,-5.88,.044,.035,.08)
  }
  block(g,strip,-.375,1.365,-6.107,.083,.044,.008)
  block(g,strip,-.26,1.416,-6.118,.065,.16,.008)
  const deskMap=canvasMap(768,170,c=>{
    c.fillStyle='#17222c';c.fillRect(0,0,768,170)
    c.textAlign='center';c.fillStyle='#ebf1f9';c.font='bold 58px Arial'
    c.fillText('صندلة   /   تسليم المفاتيح',384,101)
  })
  panel(g,lit(0xffffff,deskMap),0,.65,-5.36,1.92,.425)
  const kiosk=new T.Group()
  scene.add(kiosk)
  const card=canvasMap(640,400,()=>{})
  block(kiosk,charcoal,0,.53,0,.055,1.06,.055)
  block(kiosk,steel,0,.024,0,.34,.035,.32)
  block(kiosk,black,0,1.04,0,.58,.39,.04,.018)
  panel(kiosk,lit(0xffffff,card),0,1.04,.022,.555,.35)
  kiosk.rotation.y=.58
  let floorKey,displayCar
  function floorDisplay(floor){
    const item=floor?.r
    const token=item&&[item.key,floor.color,floor.price].join()
    if(token===floorKey)return
    floorKey=token;dirty=true
    if(displayCar){
      displayCar.removeFromParent();disposeTree(displayCar,false);displayCar=null
    }
    kiosk.visible=!!item
    if(!item)return
    if(item.shape){
      displayCar=createMarketModel(item.shape,floor.color)
      displayCar.position.set(-4.46,.016,2.14)
      displayCar.rotation.y=Math.PI
      scene.add(displayCar)
      kiosk.position.set(-3.03,0,3.05)
    }else kiosk.position.set(-1.52,0,.87)
    const c=card.image.getContext('2d')
    c.fillStyle='#1b2630';c.fillRect(0,0,640,400)
    c.fillStyle='#ffc560';c.fillRect(0,0,640,16)
    c.fillStyle='#ffffff';c.font='bold 54px Arial'
    c.fillText(item.name,27,105,588)
    c.font='34px Arial';c.fillText(item.trim||item.category,27,178,588)
    c.fillStyle='#ffd081';c.font='bold 70px Arial'
    c.fillText(floor.price?floor.price.toLocaleString('en-US')+' ₪':'—',27,298,588)
    c.fillStyle='#ffffff';c.font='28px Arial';c.fillText('SANDALA   /   SIMULATION',27,366)
    card.needsUpdate=true
  }
  kiosk.visible=false
  bake()
  bake(stage)
  stage.traverse(o=>{if(o.material===platform)o.receiveShadow=true})
  const display=new T.Group()
  scene.add(display)
  function mount(id,color,x,z,rotation,hero=false){
    const {g,flames,wheels}=bike(id,color,0,4,{rider:false})
    flames?.forEach(o=>o.visible=false)
    const bikeRoot=new T.Group()
    const paint=new Set()
    g.traverse(o=>{
      if(!o.isMesh)return
      if(o.material.userData.paint)paint.add(o.material)
      o.castShadow=hero&&!o.material.transparent
      o.receiveShadow=hero
    })
    bikeRoot.userData.paint=paint
    bikeRoot.position.set(x,.166,z)
    bikeRoot.rotation.y=rotation
    const centers=wheels.map(w=>w.position.z)
    g.position.z=-(centers[0]+centers[1])/2
    bikeRoot.add(g)
    shadow(bikeRoot,0,.002,0,1.46,3.1,.85)
    for(const z of centers){
      shadow(bikeRoot,0,.003,z+g.position.z,.49,.78,1)
      shadow(bikeRoot,0,.004,z+g.position.z,.26,.35,1)
    }
    ;(hero?stage:display).add(bikeRoot)
    return bikeRoot
  }
  let selected,signature,neighbors,lastColor
  const flanks=[]
  function update(state,save){
    floorDisplay(state.floor)
    const id=state.id??save.id
    const color=state.color||save.colors?.[id]||bikes[id].color
    if(id!==signature||state.floor?.r.make!==stage.userData.brand){
      stage.userData.brand=state.floor?.r.make
      dirty=true
      if(selected){selected.removeFromParent();disposeTree(selected,false)}
      selected=mount(id,color,0,0,0,true)
      const bounds=new T.Box3().setFromObject(selected.children[0])
      selected.userData.height=bounds.max.y-.166
      selected.userData.length=bounds.max.z-bounds.min.z
      drawLogo(state.floor?.r.make||bikes[id].brand)
      signature=id
      lastColor=color
      key.shadow.needsUpdate=true
    }
    if(lastColor!==color){
      for(const mat of selected.userData.paint)mat.color.set(color)
      lastColor=color
    }
    const yaw=-2.125+state.angle
    if(selected.rotation.y!==yaw){
      selected.rotation.y=yaw
      key.shadow.needsUpdate=true
    }
    const pair=state.neighbors||[28,48]
    if(neighbors!==pair.join('/')){
      dirty=true
      for(const m of flanks){m.removeFromParent();disposeTree(m,false)}
      flanks.length=0
      for(let j=0;j<2;j++){
        const key=pair[j]??[28,48][j],s=j*2-1
        const [x,z]=showroomPads[j+1]
        flanks.push(mount(key,save.colors?.[key]||bikes[key].color,x,z,s*2.27))
      }
      neighbors=pair.join('/')
    }
    const aspect=camera.aspect, intro=enter(state.elapsed??5,1.85)
    camera.clearViewOffset()
    if(state.free){
      const {x,z,yaw}=state.free
      camera.fov=66
      camera.position.set(x,1.58,z)
      camera.lookAt(x-sin(yaw),1.58+Math.tan(state.free.pitch??-.2),z-cos(yaw))
    }else{
      const {height,length}=selected.userData
      const portrait=aspect<.83, low=innerHeight<=520
      const pitch=state.elevation, top=Math.sin(pitch)
      const span=Math.max(height*2.09+top*.86,length*1.16/aspect,2.36)
      const radius=3.73+intro*3.2
      const aim=.166+height*.505
      camera.fov=360/PI*Math.atan(span/(7.46*state.zoom))
      camera.position.set(-intro*.72,aim+top*radius+intro*.55,cos(pitch)*radius)
      camera.lookAt(0,aim,0)
      camera.setViewOffset(1000*aspect,1000,0,portrait?114:low?52:76,1000*aspect,1000)
    }
  }
  // Focus on the central platform. The distant layer can stay cached while the
  // bike turns or changes paint. Free exploration always renders full geometry.
  let backdrop,screen
  const pose=new T.Matrix4(),lens=new T.Matrix4()
  function render(renderer,state){
    if(!reflections||state.free){
      renderer.render(scene,camera)
      if(state.free)dirty=true
      return
    }
    if(!backdrop){
      backdrop=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
      screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        uniforms:{image:{value:backdrop.texture},pixel:{value:new T.Vector2()}},
        depthTest:false,depthWrite:false,
        vertexShader:`varying vec2 coords;
          void main(){coords=uv; gl_Position=vec4(position.xy,1.,1.);}`,
        fragmentShader:`uniform sampler2D image;
          uniform vec2 pixel;
          varying vec2 coords;
          void main(){
            vec3 sum=texture2D(image,coords).rgb;
            for(int i=1;i<=12;i++){
              float f=float(i);
              vec2 delta=vec2(cos(f*2.4),sin(f*2.4))*sqrt(f)*.57;
              sum+=texture2D(image,coords+pixel*delta).rgb;
            }
            gl_FragColor=vec4(sum*(.55/13.),1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }))
      screen.renderOrder=-100
      screen.frustumCulled=false
      screen.visible=false
      scene.add(screen)
    }
    camera.updateMatrixWorld()
    const h=Math.min(490,Math.floor(renderer.domElement.height*.55)),w=Math.round(h*camera.aspect)
    if(dirty||h!==backdrop.height||w!==backdrop.width||!pose.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix)){
      pose.copy(camera.matrixWorld);lens.copy(camera.projectionMatrix)
      backdrop.setSize(w,h)
      screen.material.uniforms.pixel.value.set(1/w,1/h)
      stage.visible=false
      const old=renderer.getRenderTarget()
      renderer.setRenderTarget(backdrop)
      renderer.render(scene,camera)
      renderer.setRenderTarget(old)
      stage.visible=true;key.shadow.needsUpdate=true
    }
    screen.visible=true
    floor.visible=g.visible=display.visible=false
    renderer.render(scene,camera)
    screen.visible=false
    floor.visible=g.visible=display.visible=true
  }
  return {scene,camera,update,render,dispose:()=>{studio.dispose();backdrop?.dispose()}}
}

// Medical monitor painted in a small texture independent of the HUD.
function monitorScreen(){
  const map=canvasMap(480,300,()=>{})
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const c=map.image.getContext('2d')
  let tick=-1
  function update(t){
    const frame=Math.floor(t*18)
    if(frame===tick)return
    tick=frame
    c.fillStyle='#061624';c.fillRect(0,0,480,300)
    c.fillStyle='#274150';c.fillRect(0,0,480,29)
    c.font='bold 17px Arial';c.fillStyle='#ecf9ff';c.fillText('ICU     03                         ECG                       12:08',12,21)
    c.lineWidth=1
    c.strokeStyle='#172834'
    for(let n=0;n<24;n++){
      c.beginPath();c.moveTo(n*16,30);c.lineTo(n*16,286);c.stroke()
      c.beginPath();c.moveTo(0,n*16+30);c.lineTo(372,n*16+30);c.stroke()
    }
    const values=[72+Math.floor(1.5*sin(t)),98,16]
    for(let i=0;i<3;i++){
      const y=76+83*i
      c.fillStyle=c.strokeStyle=['#4aff9f','#6aeaff','#ffd75a'][i]
      c.font='bold 18px Arial'
      c.fillText(['HR','SpO₂','RESP'][i],385,y-18)
      c.font='bold 48px Arial'
      c.fillText(values[i],385,y+29)
      c.lineWidth=3
      c.beginPath()
      for(let x=8;x<371;x++){
        const phase=(x/87+20+(frame%3600)*1.2/18)%1
        const pulse=(offset,spread)=>Math.exp(-(((phase-offset)/spread)**2))
        const signal=[
          pulse(.18,.05)*.18-pulse(.34,.03)*.26+pulse(.39,.025)-pulse(.446,.027)*.52+pulse(.72,.081)*.22,
          pulse(.29,.12)*.7+pulse(.57,.15)*.26-.3,
          .5*sin(x/33+t*1.68)
        ][i]
        c.lineTo(x,y-32*signal)
      }
      c.stroke()
    }
    map.needsUpdate=true
  }
  return {map,update}
}

function hospital(env) {
  const {scene,fixed,camera,add,surface,lit,block,sphere,panel,cylinder,rod,shadow,bake,directional}=room(env)
  let g=fixed
  scene.environmentIntensity=.48
  scene.add(new T.HemisphereLight(0xe6faff,0xced6e6,.66))
  const key=directional(0xfff7e5,3.2,-5,5,1.7)
  directional(0xc4e0ff,.85,4,2,1)
  const white=0xe9f2f7, panelWhite=0xbcced5, blue=0x1f7ea2, ink=0x153146
  const chrome=surface(0xbdccdb,.19,.8), wood=surface(0xb38863,.54,.05),light=lit(0xfff7e0),lightCold=lit(0xebffff)
  const teal=0x176983, floor=surface(0x92adb5,.44,.06)
  block(g,floor,0,-.052,.4,7.3,.104,6.1)
  for(let i=-4;i<=4;i++){
    block(g,0x879fa8,i*.8,0,.5,.004,.003,6.1)
    block(g,0x879fa8,0,0,i*.8,7.3,.003,.004)
  }
  // Ward walls, slatted window and cove lighting.
  block(g,0xd3e6ed,0,1.65,-2.14,7.2,3.3,.18)
  block(g,0x659ead,0,.61,-2.035,7.2,1.22,.06)
  block(g,white,0,1.22,-1.98,7.2,.071,.13)
  block(g,teal,0,.083,-1.98,7.2,.16,.083)
  block(g,white,0,3.21,.32,7.2,.19,6.1)
  for(const x of [-2,0,2])for(const z of [-.8,1.6]){
    block(g,chrome,x,3.105,z,1.58,.067,.69)
    block(g,lightCold,x,3.062,z,1.53,.035,.61)
  }
  for(const s of [-1,1])for(const y of [.36,2.9]){
    block(g,panelWhite,s*3.4,y,.52,.13,.72,5.38)
  }
  const sky=lit(0xffffff,cityView())
  panel(g,sky,-3.56,1.57,.52,5.84,2.64).rotation.y=PI/2
  block(g,white,-3.26,.77,.52,.47,.081,5.34)
  for(const z of [-1.92,-.65,.63,1.91,3.19])block(g,white,-3.38,1.59,z,.17,2.08,.068)
  for(let j=0;j<16;j++)block(g,white,-3.23,2.59-.074*j,.52,.13,.041,5.34).rotation.z=.3
  for(let j=0;j<9;j++)block(g,surface(j%2?0x74bacc:0x92cada),-3.1+.058*sin(j*PI/2),1.68,-1.93+j*.078,.16,2.66,.114,.047)
  for(let i=0;i<14;i++)block(g,wood,-1.38+.212*i,1.56,-1.93,.206,2.78,.086)
  for(const y of [.23,2.83])block(g,light,0,y,-1.87,2.95,.026,.036)
  block(g,panelWhite,0,1.55,-1.804,2.58,.38,.187,.033)
  block(g,white,0,1.55,-1.698,2.54,.29,.03)
  block(g,light,0,1.749,-1.812,2.4,.021,.14)
  for(const x of [-1.12,-.97,-.82,-.67,.58,.73,.88,1.03]){
    block(g,panelWhite,x,1.575,-1.671,.119,.106,.036,.01)
    for(const s of [-1,1])sphere(g,ink,x+s*.021,1.578,-1.651,.009,.009,.007)
  }
  for(let i=0;i<3;i++){
    const x=-.29+.29*i
    rod(g,chrome,[x,1.56,-1.695],[x,1.56,-1.629],.061)
    rod(g,[0x3495cd,0x25947d,0xca9230][i],[x,1.56,-1.631],[x,1.56,-1.62],.042)
  }
  const sign=canvasMap(640,218,(ctx,w,h)=>{
    ctx.fillStyle='#145571';ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#e1fcff';ctx.fillRect(53,99,124,30);ctx.fillRect(100,52,30,124)
    ctx.textAlign='center';ctx.font='bold 64px Cairo,Arial';ctx.fillText('مستشفى صندلة',400,104,411)
    ctx.font='bold 32px Arial';ctx.fillStyle='#8eefff';ctx.fillText('SANDALA HOSPITAL',402,164,406)
  })
  block(g,chrome,0,2.255,-1.864,1.683,.59,.086,.025)
  panel(g,lit(0xffffff,sign),0,2.255,-1.815,1.64,.555)
  bake()
  g=new T.Group()
  scene.add(g)
  // Bed, articulated backrest, casters, rails and brake.
  shadow(g,0,.012,0,2.22,3.43)
  block(g,white,0,.25,0,.71,.12,1.87,.046)
  for(const s of [-1,1])for(const q of [-1,1]){
    const x=.36*s,z=.84*q
    rod(g,ink,[x-.048,.105,z],[x+.048,.105,z],.103)
    rod(g,panelWhite,[x-.05,.105,z],[x+.05,.105,z],.058)
    cylinder(g,chrome,x,.2,z,.036,.19)
  }
  for(const s of [-1,1]){
    rod(g,chrome,[-.26,.29,.61*s],[-.26,.56,-.61*s],.032)
    rod(g,chrome,[.26,.29,.61*s],[.26,.56,-.61*s],.032)
  }
  block(g,panelWhite,0,.586,0,.974,.121,2.176,.061)
  block(g,blue,0,.634,0,.989,.061,2.181,.036)
  block(g,white,0,.717,.395,.937,.159,1.313,.059)
  block(g,white,0,.858,-.635,.937,.162,.916,.068).rotation.x=.39
  block(g,0xfdffff,0,1.028,-.804,.69,.168,.419,.081).rotation.x=.39
  for(const s of [-1,1]){
    for(const z of [-.96,1.047]){
      cylinder(g,chrome,.487*s,.845,z,.022,.559)
    }
    for(const z of [-.66,.63]){
      const y=z<0?.915:.821
      block(g,white,.485*s,y,z,.075,.235,.705,.031)
      block(g,blue,.485*s,y+.084,z,.082,.058,.66,.024)
      block(g,teal,.526*s,y-.018,z,.015,.101,.313,.012)
      for(const q of [-1,0,1])sphere(g,white,.537*s,y-.018,z+.083*q,.013,.021,.021)
    }
    for(const q of [-1,1])rod(g,chrome,[.489*s,.603,.832*q],[.489*s,.84,.832*q],.018)
  }
  block(g,panelWhite,0,.89,1.058,1.036,.437,.086,.041)
  block(g,white,0,.91,1.109,1.007,.366,.034,.016)
  block(g,blue,0,1.033,1.133,.829,.069,.027,.011)
  block(g,white,0,1.001,-1.114,1.032,.544,.108,.045)
  // Sculpt the duvet around the patient's knees and feet.
  const quilt=new T.PlaneGeometry(.96,1.21,44,49)
  quilt.rotateX(-PI/2)
  const verts=quilt.attributes.position
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getZ(i),side=Math.abs(x)
    const arch=.114*Math.exp(-(((side-.118)/.135)**2))+.085*Math.exp(-(((z-.454)/.142)**2))
    const y=.029+(.033+arch)*clamp((.41-side)*9,0,1)+.009*sin(31*z+sin(x*21))+.01*cos(49*x+sin(14*z))
    verts.setY(i,y-.08*clamp((side-.42)*18,0,1))
  }
  quilt.computeVertexNormals()
  const cloth=surface(0x6fb6ce,.88)
  cloth.side=T.DoubleSide
  add(g,quilt,cloth,0,.816,.41)
  block(g,0xa7dfeb,0,.971,-.169,.755,.075,.111,.032)
  // Heads are assembled in local face-forward space so the patient can rest against the pillow.
  const skin=surface(0xb57a5b,.76), gloves=surface(0x9ed7ea,.59), hair=0x292329
  function head(group,isNurse=false){
    const h=new T.Group()
    group.add(h)
    sphere(h,skin,0,.017,0,.095,.122,.105)
    sphere(h,skin,0,-.04,.025,.079,.075,.086)
    sphere(h,skin,0,-.021,.101,.016,.031,.019)
    for(const s of [-1,1]){
      sphere(h,skin,.093*s,-.013,0,.015,.025,.013)
      sphere(h,hair,.038*s,.025,.095,.024,.005,.005).rotation.z=s*.084
      sphere(h,hair,.038*s,.003,.101,.018,.003,.005)
      if(isNurse){
        sphere(h,white,.038*s,.005,.101,.017,.004,.006)
        sphere(h,hair,.036*s,.005,.107,.006,.005,.004)
      }
    }
    sphere(h,hair,0,.072,-.022,.101,.081,.113)
    if(isNurse){
      sphere(h,teal,0,.095,-.019,.117,.074,.127)
      cylinder(h,teal,0,.072,0,.106,.05)
      sphere(h,blue,0,-.06,.079,.086,.063,.047)
      for(let i=0;i<3;i++)block(h,0x8dd5ea,0,-.03-.021*i,.124,.102,.004,.003)
      for(const s of [-1,1])rod(h,white,[s*.094,-.002,.005],[s*.071,-.04,.095],.004)
    }else{
      sphere(h,0x753e36,0,-.063,.109,.021,.003,.004)
      cylinder(h,white,0,.061,0,.105,.041)
      block(h,white,.033,.06,.1,.043,.036,.009,.004).rotation.y=.35
    }
    return h
  }
  const patient=new T.Group()
  scene.add(patient)
  const suit=surface(0x203655,.62)
  const chest=block(patient,suit,0,.963,-.379,.433,.534,.225,.11)
  chest.rotation.x=-1.181
  rod(patient,skin,[0,1.024,-.57],[0,1.137,-.72],.074)
  const resting=head(patient)
  resting.position.set(0,1.167,-.73)
  resting.rotation.x=-.94
  resting.rotation.y=.1
  for(const s of [-1,1]){
    const shoulder=[s*.192,1.04,-.537],elbow=[s*.276,.912,-.243],hand=[s*.231,.939,.013]
    sphere(patient,suit,...shoulder,.084,.082,.088)
    rod(patient,suit,shoulder,elbow,.082,.06)
    rod(patient,suit,elbow,hand,.061,.044)
    rod(patient,blue,[s*.214,1.112,-.51],[s*.272,.977,-.236],.012)
    sphere(patient,suit,...elbow,.064,.06,.06)
    rod(patient,white,[s*.242,.936,-.049],hand,.05)
    sphere(patient,skin,s*.224,.941,.053,.048,.023,.069)
    for(let j=0;j<4;j++)sphere(patient,skin,s*(.196+j*.019),.934,.102,.0095,.013,.047-j*.003)
    rod(patient,skin,[s*.195,.945,.03],[s*.162,.936,.081],.014)
  }
  // Clinician carrying a chart, standing across the bed.
  const clinician=new T.Group()
  clinician.position.set(-.923,0,-.18)
  clinician.rotation.y=1.21
  g.add(clinician)
  const scrubs=surface(0x197a92,.68)
  shadow(clinician,0,.006,0,.9,.72)
  for(const s of [-1,1]){
    const x=s*.113
    block(clinician,white,x,.072,.062,.148,.136,.286,.058)
    rod(clinician,scrubs,[x,.118,0],[x,.947,0],.076,.113)
  }
  block(clinician,scrubs,0,1.182,0,.435,.649,.242,.108)
  rod(clinician,skin,[0,1.418,0],[0,1.606,0],.068)
  const physician=head(clinician,true)
  physician.position.y=1.674
  physician.rotation.x=.317
  for(const s of [-1,1]){
    rod(clinician,0x7ac1ce,[s*.087,1.468,.082],[0,1.333,.125],.01)
    const shoulder=[s*.191,1.411,0],elbow=[s*.267,1.134,.059],hand=[s*.141,1.245,.289]
    const cuff=[s*.239,1.236,.036]
    sphere(clinician,scrubs,...shoulder,.088,.089,.09)
    rod(clinician,scrubs,shoulder,cuff,.091,.072)
    rod(clinician,skin,cuff,elbow,.057,.044)
    sphere(clinician,skin,...elbow,.046,.048,.046)
    rod(clinician,skin,elbow,hand,.048,.031)
    sphere(clinician,gloves,...hand,.036,.051,.038)
  }
  block(clinician,ink,0,1.225,.285,.302,.201,.017,.008).rotation.x=-.661
  block(clinician,white,.105,1.313,.124,.082,.064,.006)
  block(clinician,blue,.105,1.33,.129,.076,.012,.003)
  // ECG and bedside instruments.
  const monitor=monitorScreen()
  const mount=new T.Group()
  mount.position.set(.918,1.48,-1.137)
  mount.rotation.y=.45
  g.add(mount)
  cylinder(mount,chrome,0,-.71,0,.023,1.42)
  block(mount,panelWhite,0,-1.366,0,.439,.072,.373,.033)
  for(let i of [-1,1])for(let j of [-1,1]){
    const x=.166*i,z=.133*j
    rod(mount,ink,[x-.021,-1.436,z],[x+.021,-1.436,z],.042)
  }
  block(mount,white,0,-.266,0,.621,.05,.34,.022)
  block(mount,panelWhite,0,0,0,.587,.474,.169,.043)
  block(mount,ink,0,.011,.081,.556,.406,.045,.017)
  panel(mount,lit(0xffffff,monitor.map),0,.028,.108,.511,.32)
  for(let i=0;i<6;i++)block(mount,i===5?lit(0x64debc):0xb0c4cd,-.198+.077*i,-.162,.109,.044,.022,.011)
  const config={color:0xc0e8f4,transparent:true,opacity:.62,roughness:.27}
  const iv=new T.MeshStandardMaterial(config)
  cylinder(g,chrome,-.66,1.042,-1.006,.012,2.046)
  cylinder(g,chrome,-.66,.032,-1.006,.146,.045)
  rod(g,chrome,[-.83,2.05,-1.006],[-.49,2.05,-1.006],.012)
  block(g,iv,-.535,1.91,-1.006,.144,.241,.068,.03)
  block(g,white,-.536,1.939,-.969,.104,.071,.009)
  cylinder(g,chrome,-.535,1.774,-1.006,.012,.061)
  const line=new T.CatmullRomCurve3([vec(-.535,1.77,-1),vec(-.527,1.205,-.848),vec(-.416,1.106,-.215),vec(-.241,.947,-.036)])
  add(g,new T.TubeGeometry(line,39,.0045,6,false),panelWhite,0,0,0)
  const bedside=new T.Group()
  bedside.position.set(-1.718,0,-1.372)
  g.add(bedside)
  block(bedside,wood,0,.506,0,.59,.893,.59,.035)
  block(bedside,white,0,.974,0,.637,.056,.632,.02)
  for(let i=0;i<3;i++){
    block(bedside,panelWhite,0,.255+i*.263,.296,.544,.248,.026,.009)
    block(bedside,chrome,0,.292+i*.263,.329,.214,.017,.033)
  }
  const helmet=surface(0x151928,.19,.44)
  sphere(bedside,helmet,0,1.142,0,.153,.172,.183)
  sphere(bedside,surface(0x213f53,.11,.64),0,1.154,.059,.161,.071,.152)
  block(bedside,helmet,0,1.054,.103,.247,.105,.182,.038)
  bake(g)
  // Contact shadows are baked once because only the patient's breathing and monitor animate.
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-3.4,right:3.4,top:3.4,bottom:-3.4,near:.2,far:13})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.012
  key.shadow.autoUpdate=false
  key.shadow.needsUpdate=true
  scene.traverse(o=>{
    if(o.isMesh&&o.material.isMeshStandardMaterial){
      o.castShadow=o.parent!==fixed
      o.receiveShadow=true
    }
  })
  function update(state,save,t){
    monitor.update(t)
    suit.color.set(gear[save.suit??4][1])
    helmet.color.set(gear[save.helmet??0][1])
    chest.scale.z=1+.024*sin(t*2.1)
    const intro=enter(state.elapsed??4,3.5)
    const portrait=clamp((1.21/camera.aspect-1)*.64,0,1)
    const x=2.76+.21*portrait
    camera.position.set(x-.8*intro,1.69+intro*.19,1.378+intro*1.23+portrait*.45)
    camera.fov=43+portrait*34
    camera.lookAt(0,1.048-portrait*.2,-.18-portrait*.45)
  }
  return {scene,camera,update}
}

export function createInteriors(renderer,bike){
  let env,checkout
  const rooms={}
  return {
    render(mode,state,save,time,dt){
      env??=lightRig()
      const canvas=renderer.domElement
      const aspect=canvas.width/Math.max(1,canvas.height)
      if(state.payment){
        checkout??=createCheckout({env,...state.payment,suit:save.suit,helmet:save.helmet})
        checkout.update(state.payment.elapsed,aspect)
        renderer.render(checkout.scene,checkout.camera)
        return
      }
      if(checkout){checkout.dispose();checkout=null}
      if(!rooms[mode]){
        rooms[mode]=mode==='hospital'?hospital(env):showroom(env,bike,renderer.extensions.has('EXT_color_buffer_float')&&save.quality!==.65)
      }
      const {scene,camera,update}=rooms[mode]
      camera.aspect=aspect
      update(state,save,time,dt)
      camera.updateProjectionMatrix()
      const previous=renderer.toneMapping
      if(mode==='showroom')renderer.toneMapping=T.NeutralToneMapping
      if(rooms[mode].render)rooms[mode].render(renderer,state)
      else renderer.render(scene,camera)
      renderer.toneMapping=previous
    },
    dispose(){
      checkout?.dispose()
      for(const name of Object.keys(rooms)){
        rooms[name].dispose?.()
        disposeTree(rooms[name].scene)
        delete rooms[name]
      }
      env?.dispose()
      env=null
    }
  }
}
