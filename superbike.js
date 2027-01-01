import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {bikes} from './data.js'
import {attachRider} from './bike.js'
import {rigBike} from './graphics.js'
import {shadeAssembly,graphics,headlamp,runningGear,offroad,aero,silencer} from './raceTrim.js'
import {castings,matrixTail,finalDrive,instruments} from './motoFinish.js'
import {enamel} from './bikeSurfaces.js'
import {loadModel} from './modelPack.js'
import {track} from './worldLoad.js'
import {chassis,undress} from './frameKit.js'
import {dressUp} from './roadster.js'
import {wheel as laced} from './coachwork.js'
import R3 from './assets/fast/r3.pack?url'
import R1M from './assets/fast/r1m.pack?url'
import YZ450 from './assets/fast/yz450.pack?url'

// Real-model meshes, license and provenance in assets/bikes/README.md.
const catalog=[],frames=[]
const bare=new Map()
const frameSlot=id=>bikes[id]?.type==='ترابية'?2:chassis(bikes[id])?.slot??(heavyFrame(id)?1:0)
export function bikeCredits(){
  return `<details><summary>مصادر مجسّمات الدراجات</summary>
    <p>عُدّلت الخامات والمقاسات والعجلات وخُفّفت هندسة بعض المجسّمات بموجب <a style="color:#ffc88a" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>
    <p dir="ltr"><a style="color:#ffc88a" href="https://sketchfab.com/3d-models/yamaha-yzf-r3-2017-e346487f74504cc780a4aa6b92c5ee24" target="_blank" rel="noopener">Yamaha YZF-R3 2017</a> · e-restrepo1114</p>
    <p dir="ltr"><a style="color:#ffc88a" href="https://sketchfab.com/3d-models/yamaha-r1m-cc5e33e96a6241afa88ec00cd6867b80" target="_blank" rel="noopener">Yamaha R1M</a> · shindedhirendra780</p>
    <p dir="ltr"><a style="color:#ffc88a" href="https://sketchfab.com/3d-models/yamaha-yzf450f-1e41ed7fa5034f878bbbf637728a26e9" target="_blank" rel="noopener">Yamaha YZF450F</a> · J6HDCreations / JJDYT</p>
  </details>`
}
function heavyFrame(id){
  const b=bikes[id]
  return !!b&&b.build!=='thunder'&&(b.stockKph?b.stockKph>=200:b.power>=7)
}
export function frameName(id){
  if(bikes[id]?.type==='ترابية')return 'Yamaha YZ450F'
  const kit=bikes[id]&&chassis(bikes[id])
  if(kit)return ['Yamaha R3','Yamaha R1M','Yamaha YZ450F'][kit.slot]
  return bikes[id]?.type==='رياضية'?(heavyFrame(id)?'Yamaha R1M':'Yamaha R3'):''
}
// Entering the village needs the player's own frame only. The other two
// follow in the background, or at once when a showroom or race asks.
export function prepareFrame(id){return frameName(id)?frame(frameSlot(id)):Promise.resolve()}
export function prepareBikes(){return Promise.all([0,1,2].map(frame))}
function frame(index){
  return frames[index]??=track('bike-'+index,[4,11,3][index],loadModel(new GLTFLoader(),[R3,R1M,YZ450][index])).then(model=>{
      const parts=[]
      model.scene.traverse(o=>{
        if(!o.isMesh)return
        const geometry=o.geometry,name=o.name,material=o.material.name
        // The R3 casting contains a raised model name on both sides.
        // Keep the surrounding aluminium, replace the name with the chosen livery.
        if(index===0&&name==='body_aluminio_blanco'){
          const ids=geometry.index.array
          geometry.setIndex(new T.BufferAttribute(ids.filter((_,i)=>i<3432*3||i>=3512*3),1))
        }
        if(index===1&&material==='Material.005'){
          const ids=geometry.index.array
          // Separate the mirror indicators from the two clear lens covers.
          const lenses=geometry.clone()
          lenses.setIndex(new T.BufferAttribute(ids.slice(0,227*3),1))
          parts.push({name:'body_lens',material:'lens',geometry:lenses})
          geometry.setIndex(new T.BufferAttribute(ids.slice(227*3),1))
        }
        parts.push({name,material,geometry})
      })
      shadeAssembly(parts)
      catalog[index]=parts

  })
}

function surface(key,paint,wheel,geometry,big,dirt){
  const palette={
    color_0:[0x99999c,.31,.75],
    color_10988977:[0x85898c,.38,.73],
    color_12561038:[0xb48841,.245,.75],
    color_14077624:[0xf1f1f5,.29,.3],
    color_15277357:[0x384254,.35,.78],
    color_16448250:[paint,.27,.24],
    color_2828838:[0x1b1c20,.84,.02],
    color_2829873:[0x292b30,.42,.36],
    color_4634441:[paint,.24,.37],
    color_6383466:[0x555966,.34,.77],
    caucho_brillante:[0x18191c,.82,.02],
    aluminio_blanco:[wheel?0x84888f:0x777d86,.345,.76],
    vidrio:[0x183443,.105,.41],
    plastico_blanco:[0x434449,.4,.7],
    plastico_negro:[0x14161c,.46,.13],
    ALUMINIO_negro:[0x333640,.33,.72],
    'plastico_negro.001':[paint,.275,.32],
    luces_rojas:[0xc52912,.26,.14],
    metal_azul:[0x292932,.31,.61],
    Material:[0x526070,.18,.71],
    'Material.001':[wheel?0x262730:paint,.29,.39],
    'Material.002':[0x243444,.12,.25],
    'Material.003':[0x191b1f,wheel?.815:.52,.08],
    'Material.004':[0x999a9a,.22,.59],
    'Material.005':[0xff6320,.22,.51],
    'Material.006':[0x91959b,.35,.74],
    'Material.007':[0xfab436,.32,.71],
    'Material.008':[0xff1708,.19,.27],
    'Material.009':[0x786656,.35,.81],
    'Material.010':[0x383d4f,.38,.8],
    'Material.011':[0x302f30,.46,.45],
    'Material.012':[0x272b34,.26,.53],
    'Material.013':[0xffce26,.31,.12],
    'Material.014':[0x6e060f,.18,.59],
    'Material.015':[0xff8c22,.26,.24],
    glass:[0x95cef4,.085,.23],
    lens:[0xbde7ff,.11,.12],
    light:[0xe3f4ff,.24,.38],
  }
  const [color,roughness,metalness]=palette[key]||[0xeef2fa,.28,.66]
  const transparent=['vidrio','glass','lens'].includes(key)
  const painted=!wheel&&['plastico_negro.001','Material.001','color_4634441','color_16448250'].includes(key)
  const finish={color,roughness,metalness,side:T.DoubleSide,transparent,vertexColors:!!geometry.attributes.color,
    opacity:key==='lens'?.24:key==='glass'?(big?.41:.22):transparent?.61:1,depthWrite:!transparent}
  const mat=painted?enamel(geometry,{...finish,roughness:dirt?.29:.214,metalness:dirt?.16:.43,
    clearcoat:dirt?.69:1,clearcoatRoughness:dirt?.17:.092}):new T.MeshStandardMaterial(finish)
  if(key==='light'&&!big)headlamp(geometry,mat)
  else if(['light','Material.014','Material.008','luces_rojas'].includes(key)){
    mat.emissive.set(color)
    mat.emissiveIntensity=key==='luces_rojas'?.21:key==='Material.014'?.08:.83
  }
  return mat
}

// Undressed meshes are cut once per chassis and shared by every model on it.
function partsOf(kit,slot,electric){
  if(!kit?.style)return catalog[slot]
  const key=kit.style+slot+electric
  if(!bare.has(key))bare.set(key,undress(catalog[slot],slot,kit.style,electric))
  return bare.get(key)
}

export function realBike(id,paint,helmet=0,suit=4,options={}){
  const b=bikes[id]
  if(!frameName(id)||options.simple||!catalog[frameSlot(id)])return null
  // The R3 frame represents light sport models, the R1M frame the heavy
  // class. These are class stand-ins except on the two source models.
  const slot=frameSlot(id),kit=chassis(b),dress=kit?.dress
  const dirt=slot===2,big=slot===1,own=dress==='retro'||dress==='adventure'
  const g=new T.Group(),wheels=[new T.Group(),new T.Group()]
  wheels[0].position.set(0,dirt?.334:big?.31:.305,0)
  wheels[1].position.set(0,dirt?.343:big?.294:.287,dirt?-1.476:big?-1.412:-1.343)
  for(const wheel of wheels){wheel.userData.radius=wheel.position.y;g.add(wheel)}
  const color=paint||b.color
  const merge=[]
  // Laced wheels for the machines that really leave the factory on them.
  const wire=dress==='retro'&&!big&&(b.build==='cafe'||/SR400|Bonneville|Thruxton/.test(b.name))
  if(wire)for(const [i,hub] of wheels.entries()){
    const spare=laced(hub.position.z,hub.position.y,i?.052:.064,.222,{tread:false,retro:true,low:false,small:false,paint:color,power:b.power})
    hub.add(...spare.children)
  }
  for(const part of partsOf(kit,slot,!!b.electric)){
    if(wire&&!part.name.startsWith('body'))continue
    const wheel=part.name.startsWith('front')?wheels[1]:part.name.startsWith('rear')?wheels[0]:null
    const geometry=part.geometry.clone()
    const material=surface(part.material,color,wheel,geometry,big,dirt)
    const mesh=new T.Mesh(geometry,material)
    if(!wheel&&['Material.004','Material.006','Material.009','Material.010','Material.011',
      'aluminio_blanco','plastico_blanco','ALUMINIO_negro','metal_azul'].includes(part.material))merge.push(mesh)
    if(material.userData.paint&&!own)graphics(mesh,b,big,dirt,part.material,id,kit?.style==='naked')
    if(wheel)mesh.position.copy(wheel.position).negate()
    mesh.castShadow=mesh.receiveShadow=true
    ;(wheel||g).add(mesh)
  }
  castings(g,merge)
  if(!wire)runningGear(wheels,big,dirt,color,id)
  if(!dirt){
    finalDrive(g,wheels[0],big?-.115:-.107,big?.106:.098,.586)
    if(!kit)instruments(g,b,big?[0,.915,-1.268]:[0,.973,-1.195],big?-.42:-.84)
  }
  if(dirt)offroad(g,wheels)
  if(big&&(b.build==='phantom'||/R1M|V4|H2R|1000|ZX-10|RSV4|Hayabusa/.test(b.name)))aero(g,b)
  const pipes=[],dressed=dress&&dressUp(g,b,dress,slot,color,pipes)
  const tail=dressed?.tail||matrixTail(big,dirt)
  if(dress==='adventure'){tail.position.set(0,.9,.2);tail.scale.setScalar(1.25)}
  if(!dressed?.tail)g.add(tail)
  const plateCanvas=document.createElement('canvas')
  plateCanvas.width=256;plateCanvas.height=128
  const ctx=plateCanvas.getContext('2d')
  ctx.fillStyle='#161c28';ctx.fillRect(0,0,256,128)
  const glow=ctx.createLinearGradient(0,0,0,128)
  glow.addColorStop(0,'#fffbd7');glow.addColorStop(.39,'#ffd052');glow.addColorStop(1,'#e89b16')
  ctx.fillStyle=glow;ctx.fillRect(7,7,242,101)
  ctx.fillStyle='#111111';ctx.textAlign='center';ctx.font='bold 79px Arial'
  ctx.fillText('SM-'+String(id+1).padStart(2,'0'),128,89,210)
  ctx.font='900 italic 15px Arial';ctx.fillStyle='#ffffff';ctx.fillText('SANDALA   MOTORS',128,124,172)
  ctx.strokeStyle='#7e5b1f';ctx.lineWidth=2;ctx.strokeRect(11,11,234,93)
  for(const x of [26,230]){
    ctx.beginPath();ctx.arc(x,18,4.6,0,Math.PI*2)
    ctx.fillStyle='#454752';ctx.fill()
    ctx.fillStyle='#c1c3c7';ctx.fillRect(x-3,19,6,2)
  }
  const map=new T.CanvasTexture(plateCanvas);map.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(.184,.092),new T.MeshStandardMaterial({map,roughness:.38}))
  plate.position.set(0,big?.686:.688,big?.329:.354)
  plate.rotation.x=-.165
  plate.material.addEventListener('dispose',()=>map.dispose())
  if(dress==='retro'){plate.position.set(0,big?.6:.585,big?.27:.262);plate.rotation.x=-.2}
  if(kit&&dirt)plate.position.set(0,.755,.262)
  plate.visible=!dirt||!!kit
  g.add(plate)
  const flame=new T.Mesh(new T.ConeGeometry(.049,1,12),new T.MeshBasicMaterial({color:0xff7900,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}))
  flame.userData.origin=b.electric?new T.Vector3():pipes[0]||silencer(g,big,dirt)
  flame.rotation.x=1.27;flame.visible=false;g.add(flame)
  const rider=options.rider!==false&&attachRider(g,color,helmet,suit,dressed?dressed.fit:dirt?{seat:.933,bar:1.16,gripZ:-1.03,reach:.366}:big?{seat:.816,bar:.982,gripZ:-1.051,reach:.307}:{seat:.754,bar:.914,gripZ:-.961,reach:.32})
  return rigBike({g,wheels,tail,flames:[flame],rider},dirt?.44:.395,dirt?.61:.57,true)
}
