import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {bikes} from './data.js'
import {attachRider} from './bike.js'
import {rigBike} from './graphics.js'
import {shadeAssembly,graphics,headlamp,runningGear,offroad,aero,silencer} from './raceTrim.js'
import {castings,matrixTail,finalDrive,instruments} from './motoFinish.js'
import R3 from './assets/bikes/r3.glb?url'
import R1M from './assets/bikes/r1m.glb?url'
import YZ450 from './assets/bikes/yz450.glb?url'

// Real-model meshes, license and provenance in assets/bikes/README.md.
let catalog
let loading
export function bikeCredits(){
  return `<details><summary>مصادر مجسّمات الدراجات</summary>
    <p>عُدّلت الخامات والمقاسات والعجلات وخُفّفت هندسة بعض المجسّمات بموجب <a style="color:#ffc88a" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>
    <p dir="ltr"><a style="color:#ffc88a" href="https://sketchfab.com/3d-models/yamaha-yzf-r3-2017-e346487f74504cc780a4aa6b92c5ee24" target="_blank" rel="noopener">Yamaha YZF-R3 2017</a> · e-restrepo1114</p>
    <p dir="ltr"><a style="color:#ffc88a" href="https://sketchfab.com/3d-models/yamaha-r1m-cc5e33e96a6241afa88ec00cd6867b80" target="_blank" rel="noopener">Yamaha R1M</a> · shindedhirendra780</p>
    <p dir="ltr"><a style="color:#ffc88a" href="https://sketchfab.com/3d-models/yamaha-yzf450f-1e41ed7fa5034f878bbbf637728a26e9" target="_blank" rel="noopener">Yamaha YZF450F</a> · J6HDCreations / JJDYT</p>
  </details>`
}
function heavyFrame(id){return id>=8&&bikes[id]?.build!=='thunder'}
export function frameName(id){
  if(bikes[id]?.type==='ترابية')return 'Yamaha YZ450F'
  return bikes[id]?.type==='رياضية'?(heavyFrame(id)?'Yamaha R1M':'Yamaha R3'):''
}
export function prepareBikes(){
  const loader=new GLTFLoader()
  return loading??=Promise.all([R3,R1M,YZ450].map(url=>loader.loadAsync(url))).then(models=>{
    catalog=models.map((model,index)=>{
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
      return parts
    })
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
  const mat=painted?new T.MeshPhysicalMaterial({...finish,roughness:dirt?.29:.214,metalness:dirt?.16:.43,
    clearcoat:dirt?.69:1,clearcoatRoughness:dirt?.17:.092}):new T.MeshStandardMaterial(finish)
  if(painted)mat.userData.paint=true
  if(key==='light'&&!big)headlamp(geometry,mat)
  else if(['light','Material.014','Material.008','luces_rojas'].includes(key)){
    mat.emissive.set(color)
    mat.emissiveIntensity=key==='luces_rojas'?.21:key==='Material.014'?.08:.83
  }
  return mat
}

export function realBike(id,paint,helmet=0,suit=4,options={}){
  const b=bikes[id]
  if(!catalog||!frameName(id)||options.simple)return null
  // The R3 frame represents light sport models, the R1M frame the heavy
  // class. These are class stand-ins except on the two source models.
  const dirt=b.type==='ترابية',big=!dirt&&heavyFrame(id)
  const g=new T.Group(),wheels=[new T.Group(),new T.Group()]
  wheels[0].position.set(0,dirt?.334:big?.31:.305,0)
  wheels[1].position.set(0,dirt?.343:big?.294:.287,dirt?-1.476:big?-1.412:-1.343)
  for(const wheel of wheels){wheel.userData.radius=wheel.position.y;g.add(wheel)}
  const color=paint||b.color
  const merge=[]
  for(const part of catalog[dirt?2:big?1:0]){
    const wheel=part.name.startsWith('front')?wheels[1]:part.name.startsWith('rear')?wheels[0]:null
    const geometry=part.geometry.clone()
    const material=surface(part.material,color,wheel,geometry,big,dirt)
    const mesh=new T.Mesh(geometry,material)
    if(!wheel&&['Material.004','Material.006','Material.009','Material.010','Material.011',
      'aluminio_blanco','plastico_blanco','ALUMINIO_negro','metal_azul'].includes(part.material))merge.push(mesh)
    if(material.userData.paint)graphics(mesh,b,big,dirt,part.material,id)
    if(wheel)mesh.position.copy(wheel.position).negate()
    mesh.castShadow=mesh.receiveShadow=true
    ;(wheel||g).add(mesh)
  }
  castings(g,merge)
  runningGear(wheels,big,dirt,color,id)
  if(!dirt){
    finalDrive(g,wheels[0],big?-.115:-.107,big?.106:.098,.586)
    instruments(g,b,big?[0,.915,-1.268]:[0,.973,-1.195],big?-.42:-.84)
  }
  if(dirt)offroad(g,wheels)
  if(big&&(b.build==='phantom'||/R1M|V4|H2R|1000|ZX-10|RSV4|Hayabusa/.test(b.name)))aero(g,b)
  const tail=matrixTail(big,dirt)
  g.add(tail)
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
  plate.visible=!dirt
  g.add(plate)
  const flame=new T.Mesh(new T.ConeGeometry(.049,1,12),new T.MeshBasicMaterial({color:0xff7900,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}))
  flame.userData.origin=b.electric?new T.Vector3():silencer(g,big,dirt)
  flame.rotation.x=1.27;flame.visible=false;g.add(flame)
  const rider=options.rider!==false&&attachRider(g,color,helmet,suit,dirt?{seat:.933,bar:1.16,gripZ:-1.03,reach:.366}:big?{seat:.816,bar:.982,gripZ:-1.051,reach:.307}:{seat:.754,bar:.914,gripZ:-.961,reach:.32})
  return rigBike({g,wheels,tail,flames:[flame],rider},dirt?.44:.395,dirt?.61:.57,true)
}
