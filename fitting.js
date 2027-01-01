import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {standingRider} from './dismount.js'
import {gear} from './data.js'

const {PI}=Math
function texture(w,h,paint){
  const node=document.createElement('canvas')
  node.width=w;node.height=h
  paint(node.getContext('2d'),w,h)
  const map=new T.CanvasTexture(node)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export function fitting(env){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.05,40)
  scene.environment=env;scene.environmentIntensity=.61
  scene.background=new T.Color(0x120f0f)
  const ink=0x111318,stone=0x37393c,orange=0xff6408,silver=0x858d96
  const batches=new Map(),matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.73})
  const gloss=new T.MeshStandardMaterial({vertexColors:true,roughness:.21,metalness:.33})
  const lit=new T.MeshBasicMaterial({vertexColors:true})
  const lens=new T.MeshStandardMaterial({vertexColors:true,roughness:.092,metalness:.84})
  function put(geo,x,y,z,color,material=matte,yaw=0,pitch=0,roll=0){
    const g=geo.index?geo.toNonIndexed():geo
    g.rotateZ(roll);g.rotateX(pitch);g.rotateY(yaw);g.translate(x,y,z)
    if(!batches.has(material))batches.set(material,[])
    const tint=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    batches.get(material).push(g)
  }
  function box(x,y,z,w,h,d,c,m,yaw=0,tilt=0){
    put(new T.BoxGeometry(w,h,d),x,y,z,c,m,yaw,0,tilt)
  }
  const oval=(x,y,z,w,h,d,c,m)=>put(new T.SphereGeometry(1,20,14).scale(w,h,d),x,y,z,c,m)
  const ring=(y,r,h,c,m)=>put(new T.CylinderGeometry(r,r,h,80),0,y,0,c,m)
  const glowMap=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffff');g.addColorStop(.5,'#ffffff6a');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const shadow=new T.MeshBasicMaterial({map:glowMap,transparent:true,color:0x030505,depthWrite:false,vertexColors:true})
  const glow=new T.MeshBasicMaterial({map:glowMap,transparent:true,opacity:.5,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false})
  const contact=(x,y,z,w,d)=>put(new T.PlaneGeometry(w,d),x,y,z,0xffffff,shadow,0,-PI/2)
  const concrete=texture(1024,1024,(c,w,h)=>{
    let seed=35
    function random(){seed=seed*16807%2147483647;return seed/2147483647}
    const image=c.createImageData(w,h)
    for(let y=0;y<h;y++){
      const line=4*random()
      for(let x=0;x<w;x++){
        const v=102+line+random()*26+6*Math.sin(x*.022)*Math.cos(y*.049)
        image.data.set([v+3,v,v-4,255],(y*w+x)*4)
      }
    }
    c.putImageData(image,0,0)
    c.strokeStyle='#393534';c.lineWidth=3
    for(let x=0;x<w;x+=512)for(let y=0;y<h;y+=512)c.strokeRect(x,y,512,512)
  })
  concrete.wrapS=concrete.wrapT=T.RepeatWrapping;concrete.repeat.set(4,4)
  const floor=new T.Mesh(new T.PlaneGeometry(18,18).rotateX(-PI/2),new T.MeshStandardMaterial({map:concrete,roughness:.56,metalness:.15}))
  scene.add(floor)
  box(0,2,-3.32,18,6,.3,0x202025)
  box(0,4,1,18,.14,12,ink)
  for(let i=-46;i<46;i++){
    box(i*.158,1.85,-3.12,.12,4,.085,i%3===0?0x523628:0x5d4031)
  }
  // Platform, rubber inset, polished metal edge and amber luminous strip.
  ring(.058,1.04,.115,ink,gloss);ring(.096,1.05,.018,orange,lit)
  ring(.119,1.049,.038,silver,gloss);ring(.14,1.045,.028,0x292a2c)
  ring(.155,.926,.008,0xa68868,gloss);ring(.162,.92,.012,0x444349)
  contact(0,.006,0,3.22,3.22)
  contact(0,.17,0,1.42,1.7)
  for(const s of [-1,1])contact(s*.101,.172,.081,.43,.63)
  for(let i=-6;i<=6;i++){
    box(i*1.16,3.86,.2,.062,.16,7,stone)
    for(let z=-2;z<=2;z+=2){
      put(new T.CylinderGeometry(.106,.113,.21,18),i*1.16,3.72,z,ink,gloss,0,.41)
      put(new T.CylinderGeometry(.091,.091,.017,18),i*1.16,3.61,z-.039,0xffebc1,lit,0,.41)
    }
  }
  // Lit display cabinets have their own warm under-shelf illumination.
  for(const side of [-1,1]){
    const cx=side*2.655
    box(cx,1.55,-2.896,2.34,3.09,.23,ink)
    for(const s of [-1,1]){
      box(cx+s*1.145,1.54,-2.63,.08,3.08,.65,0x1c2022)
      box(cx+s*1.091,1.58,-2.408,.018,2.79,.015,orange,lit)
    }
    for(let i=0;i<5;i++){
      const h=.327+i*.664
      box(cx,h,-2.538,2.24,.059,.595,stone,gloss)
      box(cx,h-.042,-2.394,2.16,.013,.021,0xffd294,lit)
      if(i===4)break
      for(let j=-1;j<=1;j++){
        const x=cx+.709*j,y=h+.277,z=-2.532
        const paint=[0x141821,0xeeede9,0xd4241e,0xff9f0c,0x2a569e][(i+j+3+(side+1))%5]
        put(new T.PlaneGeometry(.96,.785),x,y+.106,-2.767,0xffbf7a,glow)
        contact(x,h+.031,z,.5,.481)
        oval(x,h+.083,z,.112,.063,.112,ink)
        oval(x,y,z,.176,.186,.205,paint,gloss)
        const yaw=-.38*side
        put(new T.SphereGeometry(1,24,10,.055,PI-.11,1.02,.707).scale(.184,.173,.225),x,y+.008,z,0x475970,lens,yaw)
        put(new RoundedBoxGeometry(.305,.109,.335,2,.048),x,y-.084,z+.06,paint,gloss,yaw)
        box(x-.065*side,y-.072,z+.248,.111,.023,.02,ink,matte,yaw)
        for(const s of [-1,1]){
          oval(x+s*.059,y+.147,z,.018,.034,.102,i%2===0?ink:0xeeeeef,gloss)
          oval(x+s*.17,y+.012,z,.014,.032,.032,silver,gloss)
        }
      }
    }
  }
  // Suits on hangers, on a rail offset from the wall.
  for(let bay=-1;bay<=1;bay++){
    const cx=bay*4.94
    box(cx,2.05,-2.69,2.51,.043,.055,silver,gloss)
    for(const s of [-1,1])box(cx+s*1.25,1.088,-2.69,.05,2.05,.05,stone)
    for(let i=0;i<7;i++){
      const x=cx+(i-3)*.34,c=gear[4+(i+2)%4][1]
      box(x,1.947,-2.696,.018,.207,.02,silver,gloss)
      put(new RoundedBoxGeometry(.393,.62,.204,3,.084),x,1.542,-2.665,bay===0?ink:c,matte,1)
      box(x,1.555,-2.593,.018,.529,.076,ink,matte,1)
      oval(x,1.86,-2.653,.117,.053,.11,ink)
      for(const s of [-1,1]){
        const z=-2.65-s*.205
        put(new RoundedBoxGeometry(.136,.629,.134,2,.064),x+s*.128,1.523,z,bay===0?stone:c,matte,1,s*.18)
        box(x+s*.139,1.393,z,.142,.042,.14,i%2?0xebe5db:ink,matte,1)
        oval(x+s*.126,1.748,z,.089,.113,.086,ink)
      }
    }
  }
  const sign=texture(1024,192,(c,w,h)=>{
    c.fillStyle='#0b0c10';c.fillRect(0,0,w,h)
    c.font='italic 900 100px Arial';c.textAlign='center'
    c.shadowBlur=20;c.shadowColor='#ff6400'
    c.fillStyle='#ff8129';c.fillText('RIDER',288,130)
    c.fillStyle='#ffe7cd';c.fillText('GEAR',672,130)
    c.fillStyle='#ff6400'
    for(let j=0;j<3;j++){
      const x=886+j*38
      c.beginPath();c.moveTo(x,60);c.lineTo(x+21,60);c.lineTo(x-5,130);c.lineTo(x-27,130);c.fill()
    }
  })
  const logo=new T.Mesh(new T.PlaneGeometry(2.64,.496),new T.MeshBasicMaterial({map:sign}))
  logo.position.set(0,2.671,-2.361);scene.add(logo)
  box(0,2.671,-2.42,2.688,.526,.1,orange,lit)
  for(const [material,geos] of batches)scene.add(new T.Mesh(mergeGeometries(geos),material))
  batches.clear()
  const key=new T.DirectionalLight(0xffdec0,1.47)
  key.position.set(2,4,3)
  scene.add(key,new T.HemisphereLight(0xfff3df,0x8d8fa2,1.01))
  function light(x,y,z,col,intensity){
    const source=new T.PointLight(col,intensity,5,2)
    source.position.set(x,y,z);scene.add(source)
  }
  light(-1.3,2.39,1.26,0xffe9d6,7)
  light(1.02,2.11,-.94,0xff6112,11)
  light(-1.16,2.21,-.89,0xa1cdff,9)
  let skin,rider,width,height,offset=.3
  return {render(renderer,save,time,angle=0){
    const id=[save.id,save.suit,save.helmet,save.colors?.[save.id]].join()
    if(skin!==id){
      skin=id;rider?.dispose()
      rider=standingRider(save)
      rider.root.position.y=.169
      scene.add(rider.root)
    }
    rider.update(time,angle)
    const aspect=renderer.domElement.width/renderer.domElement.height
    const portrait=aspect<1
    cam.aspect=aspect
    cam.position.set(0,1.22,4.15)
    cam.lookAt(0,1.094,0)
    cam.fov=portrait?56:35
    cam.updateProjectionMatrix()
    // Centre the rider in the space beside the actual rack. The old fixed
    // crop hid the rider's arm on short phones with wide safe areas.
    if(width!==innerWidth||height!==innerHeight){
      width=innerWidth;height=innerHeight
      const panel=document.querySelector('dialog[data-panel=shop][open]')
      if(panel){
        const safe=parseFloat(getComputedStyle(panel).getPropertyValue('--game-safe-left'))||0
        offset=1-(panel.getBoundingClientRect().left+safe)/width
      }
    }
    cam.projectionMatrix.elements[8]=portrait?0:offset
    cam.projectionMatrix.elements[9]=portrait?-.36:.02
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    renderer.render(scene,cam)
  }}
}
