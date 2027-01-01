import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bikes,gear,height} from './data.js'
import {carryPhone,checkScreen,reachPocket} from './handsetProp.js'
import {streetClothes,streetHead} from './riderBody.js'
import {courierBackpack} from './courierCase.js'
import {walkPace,runPace} from './footTravel.js'

export const duration=6
const {sin,cos,PI,abs,sqrt}=Math
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)
const dark=0x10131b, rubber=0x171920, carbon=0x252e3b, bright=0xe5edf6, alloy=0x8994a0
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(lo,hi,x){
  const v=clamp((x-lo)/(hi-lo))
  return v*v*(3-2*v)
}
function rotated(x,y,z,yaw){return vec(x,y,z).applyAxisAngle(up,yaw)}

// Each rigid section of the suit is a single draw. Cross-sections describe
// the changing silhouette of the leather, including the cuff and rib panels.
function section(root,material){
  const parts=[]
  function put(geo,col,x=0,y=0,z=0){
    const c=new T.Color(col),n=geo.attributes.position.count
    const colors=new Float32Array(n*3)
    for(let i=0;i<n;i++)c.toArray(colors,i*3)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    geo.deleteAttribute('uv')
    if(x||y||z)geo.translate(x,y,z)
    parts.push(geo)
  }
  function rings(col,levels){
    const vertices=[],indices=[],count=24
    for(let i=0;i<levels.length;i++){
      const [y,w,d,z=0,x=0]=levels[i]
      for(let j=0;j<count;j++){
        const a=j*2*PI/count,base=i*count,b=base+j,c=base+(j+1)%count
        vertices.push(x+w*cos(a),y,z+d*sin(a))
        if(i)indices.push(b-count,b,c-count,b,c,c-count)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    put(geo,col)
  }
  function pad(c,x,y,z,w,h,d){
    put(new T.SphereGeometry(1,14,10).scale(w,h,d),c,x,y,z)
  }
  function seam(c,r,...path){
    const track=new T.CatmullRomCurve3(path.map(p=>vec(...p)))
    put(new T.TubeGeometry(track,path.length*3,r,6,false),c)
  }
  function make(){
    const obj=new T.Mesh(mergeGeometries(parts),material)
    obj.receiveShadow=true
    root.add(obj)
    return obj
  }
  return {put,pad,rings,seam,make}
}

function racingSuit(root,main,accent){
  const leather=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.09})
  const body=section(root,leather)
  body.rings(main,[[-.085,.052,.052],[-.064,.159,.106],[.018,.186,.135],[.093,.171,.13],[.165,.147,.118]])
  body.rings(main,[[.056,.176,.139],[.134,.166,.147],[.187,.168,.132],[.292,.18,.155],[.409,.222,.161],[.489,.238,.14],[.528,.185,.112],[.563,.094,.092]])
  body.rings(rubber,[[.523,.115,.099],[.576,.111,.106],[.629,.083,.085]])
  body.rings(carbon,[[.092,.177,.145],[.123,.172,.15]])
  body.seam(alloy,.004,[0,.139,-.147],[0,.211,-.141],[0,.397,-.162],[0,.537,-.108])
  body.pad(carbon,0,.366,.148,.103,.199,.077)
  body.pad(dark,0,.475,.126,.123,.093,.074)
  for(const s of [-1,1]){
    body.seam(accent,.017,[s*.126,.127,.089],[s*.155,.292,.089],[s*.181,.434,.099],[s*.131,.522,.082])
    body.seam(bright,.005,[s*.112,.127,.112],[s*.136,.292,.107],[s*.162,.445,.107],[s*.123,.524,.087])
    body.seam(accent,.015,[s*.067,.161,-.126],[s*.143,.294,-.091],[s*.188,.449,-.076])
    body.seam(bright,.006,[s*.016,.369,-.165],[s*.091,.401,-.151],[s*.162,.448,-.097])
    body.seam(bright,.01,[0,.42,.227],[s*.056,.459,.205],[s*.086,.481,.183])
    body.seam(accent,.014,[0,.385,.226],[s*.046,.417,.211],[s*.08,.435,.187])
    for(let j=0;j<5;j++){
      const y=.207+j*.033
      body.seam(dark,.008,[0,y,.196+j*.007],[s*.05,y+.012,.185+j*.006],[s*.087,y+.039,.172])
    }
  }
  return {torso:body.make(),limbs:racingLimbs(root,main,accent,leather)}
}
function buildSuit(root,save,onFoot=false){
  const main=gear[save.suit][1],helmet=gear[save.helmet]?.[1]??gear[0][1]
  const accent=save.colors?.[save.id]||bikes[save.id]?.color||0x765337
  const lacquer=new T.MeshStandardMaterial({vertexColors:true,roughness:.185,metalness:.31})
  const head=section(root,lacquer)
  head.rings(helmet,[[-.144,.072,.091,-.036],[-.133,.127,.158,-.037],[-.096,.149,.177,-.027],
    [-.047,.159,.181,-.005],[.027,.165,.184],[.086,.154,.168],[.132,.118,.131],[.164,.063,.073],[.174,.001,.001]])
  head.rings(dark,[[-.15,.093,.105,-.029],[-.138,.138,.169,-.031],[-.125,.139,.172,-.03]])
  head.pad(0x101820,0,-.094,-.204,.056,.017,.009)
  for(const s of [-1,1]){
    head.pad(carbon,s*.161,.002,-.016,.011,.026,.026)
    head.pad(alloy,s*.172,.002,-.016,.004,.012,.012)
    head.seam(accent,.011,[s*.141,-.061,.091],[s*.082,-.088,.144],[s*.012,-.095,.151])
    head.seam(bright,.004,[s*.134,-.078,.092],[s*.081,-.101,.126],[s*.013,-.111,.148])
    head.seam(accent,.011,[s*.063,.101,-.15],[s*.056,.162,-.048],[s*.052,.172,.007],[s*.048,.144,.099],[s*.037,.083,.168])
    head.seam(carbon,.006,[s*.139,.063,.093],[s*.1,.041,.158],[s*.019,.028,.185])
  }
  const visor=new T.Mesh(new T.SphereGeometry(1,42,12,PI+.17,PI-.34,1.15,.762),
    new T.MeshStandardMaterial({color:0x344758,metalness:.81,roughness:.098}))
  visor.scale.set(.173,.165,.205)
  visor.position.set(0,.009,-.011)
  const skull=head.make()
  skull.add(visor)
  const street=save.suit===4,clothes=street?streetClothes(root,main,skull):racingSuit(root,main,accent)
  return {fit:null,...clothes,skull,face:onFoot?streetHead(root):null}
}

function racingLimbs(root,main,accent,leather){
  const limbs=[-1,1].map(s=>{
    const thigh=section(root,leather),shin=section(root,leather),foot=section(root,leather)
    const upper=section(root,leather),lower=section(root,leather),glove=section(root,leather)
    thigh.pad(main,0,0,0,.106,.101,.119)
    thigh.rings(main,[[-.438,.079,.084],[-.276,.099,.103],[-.099,.109,.123],[0,.106,.103]])
    thigh.seam(accent,.014,[s*.1,-.029,.02],[s*.102,-.178,.018],[s*.092,-.304,0],[s*.074,-.412,-.025])
    thigh.seam(bright,.004,[s*.109,-.037,-.009],[s*.104,-.171,-.014],[s*.094,-.291,-.033])
    shin.pad(rubber,0,0,0,.086,.099,.099)
    shin.pad(carbon,0,.001,-.069,.072,.085,.045)
    shin.pad(accent,s*.076,-.014,-.032,.024,.055,.047)
    shin.rings(dark,[[-.445,.053,.054],[-.367,.066,.076,.012],[-.194,.08,.091,.019],[-.063,.075,.074],[0,.078,.077]])
    shin.rings(accent,[[-.212,.081,.092,.018],[-.183,.084,.094,.019]])
    shin.pad(carbon,0,-.267,-.049,.061,.103,.025)
    shin.pad(alloy,s*.056,-.399,0,.014,.032,.032)
    foot.pad(rubber,0,-.016,-.054,.068,.072,.144)
    foot.pad(dark,0,-.031,-.157,.066,.042,.075)
    foot.pad(0x090b11,0,-.071,-.081,.07,.019,.154)
    foot.pad(carbon,0,.016,.015,.067,.066,.061)
    foot.seam(accent,.008,[s*.063,-.04,.038],[s*.064,-.05,-.083],[s*.057,-.044,-.18])
    upper.pad(main,0,0,0,.093,.096,.099)
    upper.rings(main,[[-.303,.059,.068],[-.157,.078,.086],[-.071,.085,.091],[0,.092,.092]])
    upper.pad(carbon,s*.051,.012,.005,.054,.082,.089)
    upper.pad(accent,s*.076,.018,.004,.036,.061,.07)
    upper.seam(accent,.011,[s*.078,-.058,.036],[s*.071,-.14,.039],[s*.056,-.294,.028])
    lower.pad(rubber,0,0,0,.068,.069,.066)
    lower.rings(main,[[-.275,.046,.044],[-.171,.061,.058],[-.073,.066,.068],[0,.063,.061]])
    lower.rings(rubber,[[-.257,.048,.051],[-.19,.066,.067],[-.146,.069,.071]])
    lower.rings(accent,[[-.194,.067,.068],[-.171,.069,.071]])
    lower.pad(carbon,s*.046,-.066,.026,.024,.085,.044)
    glove.pad(rubber,0,-.033,0,.044,.067,.057)
    glove.pad(carbon,s*.025,-.045,0,.027,.035,.053)
    glove.pad(rubber,-s*.03,-.056,-.046,.017,.04,.021)
    for(let k=0;k<4;k++){
      const z=.023*k-.035
      glove.pad(alloy,s*.043,-.059,z,.011,.013,.011)
      glove.seam(dark,.011,[0,-.071,z],[-s*.006,-.107,z],[-s*.035,-.126,z])
    }
    return {s,thigh:thigh.make(),shin:shin.make(),foot:foot.make(),upper:upper.make(),lower:lower.make(),glove:glove.make()}
  })
  return limbs
}

// Analytic two-bone IK. The pole determines the knee/elbow bending plane,
// keeping the left boot planted as the rider swings the right leg across.
function bend(from,to,pole,upper,lower){
  const axis=to.clone().sub(from),length=Math.max(.0001,axis.length())
  axis.divideScalar(length)
  const d=Math.min(length,upper+lower-.0001)
  const t=(d*d+upper*upper-lower*lower)/(2*d)
  const h=sqrt(Math.max(0,upper*upper-t*t))
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  return from.clone().addScaledVector(axis,t*length/d).addScaledVector(pole,h)
}
function bone(mesh,start,end,rest,yaw){
  const y=start.clone().sub(end)
  mesh.position.copy(start)
  mesh.scale.y=y.length()/rest
  y.normalize()
  const x=rotated(1,0,0,yaw)
  const z=x.clone().cross(y).normalize()
  x.crossVectors(y,z)
  mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}

function profile(id,model){
  const shape=model.g?.userData.shape
  if(shape==='ebike'||shape==='bicycle'||shape==='kick'){
    const kick=shape==='kick'
    return {seat:kick?.882:.903,hipZ:kick?.111:.239,forward:kick?.148:.308,
      heel:[kick?.049:.145,kick?.717:.566,kick?.076:.142],
      reach:kick?.202:.263,bar:kick?1.164:shape==='ebike'?1.08:1.019,gripZ:kick?-.354:-.426}
  }
  const type=bikes[id]?.type
  const low=type==='كروزر',sport=type==='رياضية',trails=type==='ترابية'||type==='مغامرات',scoot=type==='سكوتر'
  const base={
    seat:low?.684:trails?.912:scoot?.758:.815,
    hipZ:low?-.398:-.482,
    forward:sport?.406:trails?.215:low?.103:.243,
    heel:[scoot?.19:.231,low?.424:.466,low?-.969:scoot?-.886:-.551],
    reach:low?.394:trails?.38:.332,
    bar:low?1.115:trails?1.205:sport?.987:1.098,
    gripZ:low?-1.042:sport?-1.117:-1.084
  }
  // The imported sport frames have different saddle heights and clip-ons.
  if(sport&&model.wheels?.[0]?.isGroup){
    Object.assign(base,id>=8?{seat:.847,bar:.982,gripZ:-1.051,reach:.307}:
      {seat:.781,bar:.914,gripZ:-.961,reach:.32})
  }
  return base
}

// Nonuniform Catmull-Rom curve through boot contact and clearance positions.
function swingPath(spec){
  const [x,d,z]=spec.heel
  const h=Math.max(1.212,spec.seat+.369)
  return new T.CatmullRomCurve3([
    vec(x,spec.seat+.086-d,z),vec(.362,.566,-.36),vec(.499,.788,-.04),
    vec(.366,h-.059,.171),vec(.098,h,.202),vec(-.195,h-.018,.159),
    vec(-.397,.876,.034),vec(-.382,.47,-.184),vec(-.36,.091,-.65)
  ])
}

const firstStep=2.42,stand=vec(-.536,0,-.51)
function gait(goal,t,reverse){
  const origin=reverse?goal:stand
  const line=(reverse?stand:goal).clone().sub(origin)
  const length=line.length()
  line.normalize()
  const yaw=Math.atan2(-line.x,-line.z)
  const steps=Math.max(4,Math.round(length/.67)+1)
  const phase=steps*clamp((reverse?duration-t:t-firstStep)/(duration-firstStep))
  const stride=length/(steps-1)
  const travel=clamp((phase-.5)/(steps-1))
  const sway=Math.min(1,phase,steps-phase)
  const center=origin.clone().addScaledVector(line,length*travel)
  center.add(rotated(-.036*sin(PI*phase)*sway,.948-.028*cos(phase*2*PI)*sway,0,yaw))
  function boot(s){
    const parity=s>0?0:1
    const start=Math.floor((phase-parity)/2)*2+parity
    const p=clamp(phase-start),lift=sin(p*PI)
    const a=Math.max(0,start-1),b=Math.min(steps-1,start+1)
    const forward=stride*T.MathUtils.lerp(a,b,ease(0,1,p))
    return origin.clone().addScaledVector(line,forward).add(rotated(s*.108,.09+.142*lift,0,yaw))
  }
  return {center,yaw,boot,arms:-cos(phase*PI)*sway}
}

function pose(actor,spec,swing,goal,t,reverse,stride){
  const {torso,skull,limbs}=actor
  const step=stride||gait(goal,t,reverse)
  const phone=step.phone||0,lift=checkScreen(phone)
  const rotate=ease(1.82,firstStep,t)
  const walk=ease(firstStep-.06,firstStep+.3,t)
  const rise=ease(.16,.79,t),slide=ease(.44,1.69,t)
  const center=vec(-.112*rise-.272*slide,spec.seat+.086,spec.hipZ)
  center.y=T.MathUtils.lerp(center.y,.973,rise)-.025*ease(1.53,2,t)
  center.lerp(step.center,rotate)
  const yaw=step.yaw*rotate
  const running=step.running||0,roll=step.roll||0
  const bendAngle=Math.asin(spec.forward/.529)*(1-ease(.28,2,t))+(.042+.165*running+(step.push||0))*walk+.24*sin(slide*PI)
  const sway=step.arms*(actor.face?-.09-.03*running:.108)
  torso.position.copy(center)
  torso.rotation.set(-bendAngle,yaw+sway,roll-.126*sin(slide*PI),'YXZ')
  const anchor=(x,y,z)=>vec(x,y,z).applyQuaternion(torso.quaternion).add(center)
  const fit=actor.fit
  skull.position.copy(anchor(0,.522,fit?fit.head+.034:-.02)).add(rotated(0,.175,(fit?-.034:-.062)-.075*(1-rise),yaw))
  skull.rotation.set(-.036-.131*sin(slide*PI)-.23*lift+(step.nod||0),yaw+(step.look||0)+.43*sin(PI*ease(1.15,2.4,t))-.32*lift,-.05*sin(slide*PI),'YXZ')
  if(actor.face){
    skull.visible=t<firstStep*.84
    actor.face.visible=!skull.visible
    actor.face.position.copy(skull.position)
    actor.face.rotation.copy(skull.rotation)
    actor.face.rotation.y+=sway*.16
    actor.face.rotation.z=roll*.35
  }
  for(const {s,thigh,shin,foot,upper,lower,glove} of limbs){
    const hip=center.clone().add(rotated(s*(actor.face?.104:.132),.017,0,yaw-sway*.69))
    const [x,d,z]=spec.heel
    const ankle=step.boot(s)
    if(rotate<1){
      const contact=s===1?swing.getPoint(ease(.44,1.925,t)):
        vec(-x,spec.seat+.086-d,z).lerp(vec(-.444,.09,-.399),ease(0,.49,t))
      ankle.lerp(contact,1-rotate)
    }
    const swingOut=s===1?sin(PI*ease(.44,1.925,t)):0
    const kneePole=rotated(s*.36*(1-rise)+.87*swingOut,-.07, -1+.86*swingOut,yaw)
    const knee=bend(hip,ankle,kneePole,.447,.452)
    bone(thigh,hip,knee,.438,yaw)
    bone(shin,knee,ankle,.445,yaw)
    foot.position.copy(ankle)
    const pitch=step.pitch?.(s)??-2*(ankle.y-.09)
    foot.rotation.set(-.24*(1-rise)-.34*swingOut+pitch*walk,yaw-s*.055,0,'YXZ')
    const shoulder=fit?anchor(s*fit.shoulder[0],fit.shoulder[1],fit.shoulder[2]):anchor(s*.218,.477,.012)
    const hand=vec(s*spec.reach,spec.bar,spec.gripZ)
    const reach=s>0?ease(.28,1.6,t):ease(.93,1.98,t)
    const relaxed=shoulder.clone().add(rotated(s*((fit?.05:.071)-.037*running),
      -.539+.052*abs(step.arms)+(.195+.075*Math.max(0,s*step.arms))*running,
      -.093-.114*running+s*(.213+.135*running)*step.arms,yaw))
    hand.lerp(relaxed,reach)
    hand.x+=s*.072*sin(reach*PI)
    if(s>0){
      if(phone)hand.lerp(anchor(.251,.036,-.078).lerp(anchor(.23,.375,-.413),lift),reachPocket(phone))
      carryPhone(actor,torso.parent,hand,phone,yaw)
    }
    const elbow=bend(shoulder,hand,rotated(s*.387,-.19,1,yaw),.309,.287)
    bone(upper,shoulder,elbow,.303,yaw)
    bone(lower,elbow,hand,.275,yaw)
    glove.position.copy(hand)
    glove.rotation.set(.45*(1-reach)+s*.22*step.arms,yaw,-s*.09,'YXZ')
    if(s>0)glove.rotation.x+=2.76*lift
  }
  return center
}

function contactShadows(root){
  const c=document.createElement('canvas')
  c.width=c.height=64
  const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#0b101bbb')
  gradient.addColorStop(.51,'#0e112055')
  gradient.addColorStop(1,'#00000000')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(c),geo=new T.PlaneGeometry(1,1).rotateX(-PI/2)
  const pads=[0,1,2].map(()=>{
    const obj=new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
    root.add(obj)
    return obj
  })
  return (actor,center)=>{
    pads[0].position.set(center.x,.022,center.z)
    pads[0].scale.set(1.19,1,1.36)
    pads[0].material.opacity=.54
    actor.limbs.forEach(({foot},i)=>{
      const pad=pads[i+1],boot=foot.position
      pad.material.opacity=clamp(1.28-boot.y*3.1)
      pad.position.set(boot.x,.023,boot.z).add(rotated(0,0,-.049,foot.rotation.y))
      pad.rotation.y=foot.rotation.y
      pad.scale.set(.347,1,.572)
    })
  }
}

export function createDismount(scene){
  const root=new T.Group(),suit=new T.Group()
  scene.add(root);root.add(suit)
  const shadow=contactShadows(root)
  root.visible=false
  let skin,actor,spec,path
  return (model,save,position,door,elapsed,reverse=false)=>{
    if(elapsed<0){
      root.visible=false
      return null
    }
    const signature=[save.id,save.colors?.[save.id],save.helmet,save.suit].join()
    if(signature!==skin){
      suit.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
      suit.clear()
      actor=buildSuit(suit,save)
      spec=profile(save.id,model)
      path=swingPath(spec)
      skin=signature
    }
    const {x,z,a}=position
    root.visible=true
    root.position.set(x,model.g.position.y,z)
    root.rotation.y=a
    const goal=rotated(door.x-x,0,door.z-z,-a)
    const t=duration*clamp(reverse?1-elapsed/duration:elapsed/duration)
    const center=pose(actor,spec,path,goal,t,reverse)
    const point=rotated(center.x,0,center.z,a)
    const curb=.085*ease(2.8,4.3,t)+.07*ease(5.34,5.99,t)
    root.position.y+=(height(x+point.x,z+point.z)-height(x,z))*ease(.7,2.4,t)+curb
    shadow(actor,center)
    const progress=ease(1.32,4.07,t)
    const boom=vec(-2.55,1.36,1.655).lerp(vec(2.28,1.53,2.75),progress)
    boom.z+=1.04*sin(progress*PI)
    const eye=vec(center.x*progress,0,center.z).add(boom)
    const look=vec(center.x-.42*progress,.924,center.z-.06)
    const world=v=>v.applyAxisAngle(up,a).add(root.position)
    return {eye:world(eye),look:world(look)}
  }
}

// The fitting room uses the same suit panels and joint constraints as the
// dismount. Keep both boots on the platform during the idle pose.
export function standingRider(save){
  const root=new T.Group(),body=new T.Group()
  root.add(body)
  body.position.set(-stand.x,0,-stand.z)
  const actor=buildSuit(body,save),spec=profile(save.id,{})
  pose(actor,spec,swingPath(spec),vec(stand.x,0,-5),firstStep,false)
  const neutral=actor.skull.position.clone()
  const materials=new Set()
  body.traverse(obj=>{if(obj.isMesh)materials.add(obj.material)})
  return {
    root,
    update(time,angle){
      root.rotation.y=PI-.34+angle
      actor.torso.scale.y=1+.009*sin(time*2.45)
      actor.skull.position.copy(neutral)
      actor.skull.position.y+=.005*sin(time*2.45)
      actor.skull.rotation.y=.081*sin(time*.72)
      actor.skull.rotation.x=-.053+.017*cos(time*1.14)
    },
    dispose(){
      root.removeFromParent()
      body.traverse(obj=>{if(obj.isMesh)obj.geometry.dispose()})
      materials.forEach(mat=>mat.dispose())
    }
  }
}

// Use the same suit, grip profile, leg clearance spline and two-bone
// constraints outdoors. Ground is the district sampler, including humps.
export function walkingRider(scene,ground){
 const root=new T.Group(),suit=new T.Group()
 root.visible=false;root.add(suit);scene.add(root)
 const shadow=contactShadows(root)
 let skin,actor,spec,path,phase=0,amount=0,clock=0,pack
 let pace=0,push=0,bank=0,heading=0,settle=0
 function release(group){
   group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}})
   group.clear()
 }
 function update(model,save,p,parked,riseTime,dt){
   const signature=[save.id,save.helmet,save.suit,save.colors[save.id],model.g?.userData.shape].join()
   if(signature!==skin){
     release(suit)
     actor=buildSuit(suit,save,true)
     pack=null
     spec=profile(save.id,model);path=swingPath(spec)
     skin=signature
   }
   root.visible=true
   const off=riseTime<1.32
   const at=off?parked:p
   const t=off?riseTime*firstStep/1.32:duration
   const center=rotated(p.x-at.x,0,p.z-at.z,-at.a)
   const mirror=off&&center.x>0?-1:1
   center.x*=mirror
   root.position.set(at.x,ground(at.x,at.z)+.026,at.z)
   root.rotation.y=at.a;root.scale.x=mirror
   clock+=dt
   const speed=off?0:Math.min(runPace,p.walkSpeed||0)
   amount+=(clamp(speed/1.18)-amount)*(1-Math.exp(-dt*17))
   const running=ease(walkPace,runPace,speed)
   // Drive phase by distance actually travelled, including wall slides.
   // One full cycle covers two steps. The shorter running stance leaves a
   // flight interval, while walking has a brief period of double support.
   const stride=.602+.257*clamp(speed/walkPace)+.575*running
   const stance=.536-.223*running
   phase=(phase+1+Math.sign(p.walkVelocity||0)*speed*dt/(2*stride))%1
   const a=phase*2*PI,sway=sin(a)*amount
   // The chest leads when setting off, trails when stopping, and the whole
   // body banks into a turn. Standing still shifts weight between the feet.
   const ease1=1-Math.exp(-dt*6),turning=Math.atan2(sin(p.a-heading),cos(p.a-heading))/Math.max(dt,.004)
   heading=p.a
   push+=(Math.max(-.14,Math.min(.2,(speed-pace)/Math.max(dt,.004)*.03))-push)*ease1;pace=speed
   bank+=(Math.max(-.17,Math.min(.17,turning*speed*.016))-bank)*ease1
   settle+=(1-amount-settle)*(1-Math.exp(-dt*1.6))
   const idle=off?0:settle,shiftWeight=idle*sin(clock*.52)
   const steps={},baseX=center.x
   const step={center,boot:side=>steps[side].point,pitch:side=>steps[side].pitch,
     yaw:0,running,push,look:idle*.34*sin(clock*.37)*Math.max(0,sin(clock*.83)),nod:push*-.45+idle*.03*sin(clock*.61),
     roll:-.033*sway+bank-.022*shiftWeight,arms:-cos(a)*amount,phone:off?0:clamp(p.phone||0)}
   center.x-=sway*(.027-.015*running)-.024*shiftWeight+bank*.16
   center.y=(actor.fit?.962:.944)+(1-amount)*.0035*sin(clock*2.7)-amount*(.028+.026*cos(a*2)+.039*running*sin(a*2))
   for(const side of [-1,1]){
     const u=(phase+(side>0?.5:0))%1
     const v=clamp((u-stance)/(1-stance))
     const reach=stride*stance
     const forward=u<stance?stride*(2*u-stance):reach*(1-2*ease(0,1,v))
     const lift=sin(PI*v)
     const pitch=amount*(.125*(1-ease(0,.24,u/stance)+ease(.81,1,v))-
       (.43+.43*running)*ease(.79,1,u/stance)*(1-ease(.23,.82,v)))
     const point=vec(baseX+side*(.108-.042*amount),.09,center.z+forward*amount)
     if(!off&&amount>.01){
       const groundPoint=rotated(point.x,0,point.z,at.a)
       point.y+=ground(at.x+groundPoint.x,at.z+groundPoint.z)-root.position.y+.026
     }
     point.y+=Math.max(0,-sin(pitch)*.188)+amount*lift*(.082+.163*running)*(1.42-.85*v)
     // Lower the pelvis on downhill contacts instead of stretching the shin.
     const dx=point.x-center.x-side*.104,dz=point.z-center.z
     const support=point.y+sqrt(Math.max(0,.89**2-dx*dx-dz*dz))-.017
     center.y=Math.max(.78,Math.min(center.y,support))
     steps[side]={point,pitch}
   }
   if(p.carryingOrder&&!pack){
     pack=courierBackpack()
     pack.position.set(0,.298,save.suit===4?.278:.356)
     actor.torso.add(pack)
     const straps=section(pack,new T.MeshStandardMaterial({vertexColors:true,roughness:.75}))
     for(const s of [-1,1])straps.seam(0x191f29,.022,
       [s*.17,.163,-.155],[s*.189,.239,-.413],[s*.194,.124,-.533],[s*.21,-.037,-.464],[s*.185,-.16,-.161])
     straps.make()
   }
   if(pack)pack.visible=!!p.carryingOrder
   const hips=pose(actor,spec,path,center,t,false,step)
   if(off)root.position.y+=(ground(p.x,p.z)-ground(at.x,at.z))*ease(.7,firstStep,t)
   shadow(actor,hips)
   return root.localToWorld(hips.clone())
 }
 return {update,hide(){root.visible=false},dispose(){root.removeFromParent();release(root)}}
}
