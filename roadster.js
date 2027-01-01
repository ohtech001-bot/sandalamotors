import * as T from 'three'
import {markLink} from './graphics.js'
import {instruments} from './motoFinish.js'
import {Parts} from './coachwork.js'

// Everything that turns a bare real chassis (frameKit.js) into a roadster,
// a retro twin, an adventure bike or a tourer: lamps, bars, mirrors, tanks,
// saddles, screens and luggage. Metres, front along -Z, rear axle at Z 0.

const ink=0x0b0d10,iron=0x24282e,slate=0x50565d,silver=0xaab0b6,chrome=0xd4d8dc,
  white=0xffffff,hide=0x17181b,lit=0xf2fbff,amber=0xff8a12
const sides=[-1,1]
/** @typedef {[x:number, y:number, z:number]} XYZ */
/** @type {(p:XYZ, x:number, y:number, z:number)=>XYZ} */
const add=([a,b,c],x,y,z)=>[a+x,b+y,c+z]
/** @type {(a:XYZ, b:XYZ, t:number)=>XYZ} */
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]

// Steering head of each source mesh: top of the fork legs and their rake.
const heads=[
  {top:/** @type {XYZ} */([0,.925,-1.045]),rake:.44,leg:.098,wb:1.343,f:.287},
  {top:/** @type {XYZ} */([0,.93,-1.095]),rake:.48,leg:.1,wb:1.412,f:.294},
  {top:/** @type {XYZ} */([0,1.125,-1.01]),rake:.5,leg:.09,wb:1.476,f:.343}
]

export class Kit {
  mat=new Parts()
  cast=new Parts()
  alloy=new Parts()
  body=new Parts()
  led=new Parts()
  glass=new Parts()
  brake=new Parts()
  // Faceted skin through matching polygons. Doubling each corner keeps the
  // creases of a pressed plastic panel instead of inflating it.
  /** @param {Parts} layer @param {number} c @param {XYZ[][]} rings */
  loft(layer,c,rings){
    const n=rings[0].length
    layer.grid(c,rings.length,n*2,(i,j)=>rings[i][(j>>1)%n])
  }
  // A moulded side panel from its outline, with a raised field.
  /** @param {Parts} layer @param {number} c @param {XYZ[]} edge @param {number} s */
  panel(layer,c,edge,s,depth=.03,rise=.008){
    // Cut the corners twice so the outline is a moulded curve, then shade
    // the skin smoothly. Only the folded rim keeps a hard line.
    for(let pass=0;pass<2;pass++)edge=edge.flatMap((p,i)=>{const q=edge[(i+1)%edge.length];return [mix(p,q,.16),mix(p,q,.84)]})
    const mid=edge.reduce((a,p)=>add(a,p[0]/edge.length,p[1]/edge.length,p[2]/edge.length),/** @type {XYZ} */([0,0,0]))
    const at=(t,x)=>edge.map(p=>{const q=mix(p,mid,t);return /** @type {XYZ} */([s*(q[0]+x),q[1],q[2]])})
    const skin=rings=>layer.grid(c,rings.length,edge.length,(i,j)=>rings[i][j])
    skin([at(.03,-depth),at(.004,-.003),at(.014,0)])
    skin([at(.014,0),at(.1,rise*.5),at(.28,rise),at(.5,rise*1.15),at(.75,rise*1.2),at(.999,rise*1.2)])
  }
  build(g,paint){
    const made=[this.mat.build(g,.66,.05),this.cast.build(g,.4,.5),this.alloy.build(g,.19,.9),
      this.body.build(g,.24,.34,paint,'paint'),this.glass.build(g,.1,.2,white,'glass'),this.led.build(g,0,0,white,'lamp')]
    const tail=this.brake.build(g,0,0,white,'lamp')
    for(const mesh of [...made,tail])if(mesh)mesh.userData.native=true
    return tail
  }
}

/** @param {Kit} k @param {XYZ} at */
export function projector({mat,alloy,led},at,r=.034){
  alloy.turn(slate,add(at,0,0,.05),at,[[0,r*.6],[.5,r*1.1],[1,r*1.16],[1,r]],28)
  mat.cap(ink,add(at,0,0,.012),add(at,0,0,.002),r,r,24)
  led.cap(lit,add(at,0,0,.002),add(at,0,0,-.007),r*.74,r*.62,24)
}

/** @param {Kit} k @param {XYZ} c */
export function roundLamp(k,c,r=.092,rim=chrome,shell=iron){
  const at=t=>add(c,0,0,t)
  k.cast.turn(shell,at(.15),at(0),[[0,.014],[.14,r*.62],[.45,r*.93],[1,r]],40)
  k.alloy.turn(rim,at(.012),at(-.02),[[0,r],[.3,r*1.06],[.8,r*1.05],[1,r*.95],[1,r*.86]],44)
  k.cast.cap(slate,at(0),at(-.014),r*.92,r*.9,40)
  // Ring and cross bar of the current LED inserts, domed clear cover.
  k.led.turn(lit,at(-.014),at(-.02),[[0,r*.84],[1,r*.82],[1,r*.69],[0,r*.67]],48)
  k.led.cap(lit,at(-.014),at(-.022),r*.34,r*.3,28)
  k.cast.rod(ink,add(at(-.018),-r*.66,0,0),add(at(-.018),-r*.37,0,0),.007)
  k.cast.rod(ink,add(at(-.018),r*.37,0,0),add(at(-.018),r*.66,0,0),.007)
  k.glass.turn(0xa9bccb,at(-.018),at(-.034),[[0,r*.95],[.6,r*.72],[.9,r*.4],[1,.001]],36)
}

// Compact LED masks in the manner of each maker's naked family.
/** @param {Kit} k @param {string} face @param {number} y @param {number} z */
function mask(k,face,y,z){
  const wide={twin:1.3,vee:1.24,split:.82,cyclops:1}[face]??1,tall={split:1.36,twin:.86,vee:.8}[face]??1
  /** @type {(points:number[][], z:number)=>XYZ[]} */
  const ring=(points,at)=>[...points,...points.toReversed().map(([a,b,c=0])=>[-a,b,c])].map(([a,b,c=0])=>[a*wide,y+b*tall,at+c])
  k.loft(k.mat,ink,[
    ring([[.012,.016],[.03,.004],[.014,-.022]],z+.004),
    ring([[.03,.05],[.066,.016],[.03,-.058]],z),
    ring([[.052,.078,.004],[.108,.046,.022],[.052,-.082]],z+.03),
    ring([[.072,.118,.03],[.128,.062,.02],[.066,-.094]],z+.086),
    ring([[.06,.12,.03],[.1,.06],[.05,-.07]],z+.16)
  ])
  for(const s of sides){
    // Painted cheek around the lens and a short fly screen above it.
    k.panel(k.body,white,[[.06*wide,y+.103*tall,z+.05],[.116*wide,y+.058*tall,z+.042],[.136*wide,y+.03*tall,z+.1],
      [.13*wide,y+.02*tall,z+.19],[.104*wide,y+.118*tall,z+.19]],s,.014,.006)
    const brow=face==='split'?[[.018,.076],[.05,.03],[.03,-.055]]:
      face==='vee'?[[.014,-.034],[.05,.006],[.1,.05]]:face==='twin'?[[.022,.05],[.07,.056],[.104,.04]]:
      [[.034,.03],[.062,.038],[.1,.058]]
    const line=brow.map(([a,b],i)=>/** @type {XYZ} */([s*a*wide,y+b*tall,z-.006+(face==='split'?.002:.013)*i]))
    k.cast.tube(iron,line.map(p=>add(p,0,0,.005)),.0085,6,12)
    k.led.tube(lit,line,.0055,6,12)
  }
  if(face==='twin'||face==='vee')for(const s of sides)projector(k,[s*.05*wide,y-.004,z-.004],.027)
  else if(face==='split')for(const s of sides)projector(k,[s*.02,y-.008,z-.004],.018)
  else projector(k,[0,y-.046,z-.008],.033)
  k.glass.grid(0x1c2229,8,13,(i,j)=>{
    const t=i/7,x=j/6-1
    return [x*(.07+.022*t)*wide,y+.11*tall+t*.085-.016*x*x,z+.062+t*.085+.05*x*x]
  },false)
}

// Wide tapered bar, clamps, grips, levers, switch blocks, bar-end weights,
// hoses and mirrors. Grips turn with the steering, the clamp stays put.
/** @param {T.Group} g @param {Kit} k @param {*} head
 * @param {{bar:number,gripZ:number,reach:number}} fit */
export function cockpit(g,k,head,{bar,gripZ,reach},{retro=false,bare=false,low=false}={}){
  const {mat,cast,alloy}=k,tone=retro?chrome:iron
  const [,ty,tz]=head.top
  /** @type {XYZ} */
  const clamp=[0,Math.max(ty+.03,bar-.045),tz+.018]
  if(!bare){
    for(const s of sides)alloy.cap(slate,[s*.045,ty-.01,tz+.006],[s*.045,clamp[1]+.012,clamp[2]],.018,.016,14)
    for(const s of sides)alloy.cap(slate,[s*.03,clamp[1],clamp[2]],[s*.062,clamp[1],clamp[2]],.022,.022,16)
  }
  for(const s of sides){
    /** @type {XYZ} */
    const hand=[s*reach,bar,gripZ]
    /** @type {(x:number,y?:number,z?:number)=>XYZ} */
    const at=(x,y=0,z=0)=>[s*(reach+x),bar+y,gripZ+z-x*.16]
    if(!bare)alloy.tube(tone,[[0,clamp[1],clamp[2]],[s*.09,clamp[1]+.002,clamp[2]],[s*(reach-.19),bar+(low?-.01:.006),gripZ-.055],at(-.07),hand],.0125,12,24)
    const turning=markLink(mat,cast,alloy)
    mat.cap(hide,at(-.06),at(.06),.0175,.0175,18)
    for(let i=0;i<9;i++)mat.rod(iron,at(-.05+i*.0115),at(-.046+i*.0115),.0184,.0184,16)
    alloy.cap(slate,at(.06),at(.08),.0165,.013,18)
    cast.cap(iron,at(-.105),at(-.066),.024,.022,14)
    cast.rod(s>0?0xb01c22:slate,at(-.09,.02,.014),at(-.078,.023,.014),.006,.006,8)
    // Master cylinder, reservoir and a folded lever with a ball end.
    cast.cap(iron,at(-.1,.006,-.022),at(-.085,.05,-.034),.017,.018,16)
    cast.rod(slate,at(-.11,0,-.016),at(-.07,-.002,-.034),.012,.009,10)
    alloy.tube(retro?silver:slate,[at(-.08,-.002,-.04),at(-.03,-.004,-.06),at(.03,-.008,-.058),at(.064,-.012,-.046)],.0055,8,14)
    alloy.cap(slate,at(.06,-.012,-.05),at(.074,-.013,-.046),.008,.008,10)
    /** @type {XYZ} */
    const foot=at(-.095,.02,-.008),glass=at(.045,.158,-.045)
    alloy.tube(retro?chrome:iron,[foot,add(foot,s*.02,.07,-.014),add(glass,-s*.03,-.03,-.002),glass],.0052,8,16)
    const oval=retro?[.05,.05]:[.072,.04],shape=retro?1:.72
    cast.form(iron,[[glass[2]-.026,glass[1],.01,.006,glass[0]],[glass[2]-.012,glass[1],oval[0]*.86,oval[1]*.86,glass[0]],
      [glass[2]+.004,glass[1],oval[0],oval[1],glass[0]]],shape,20)
    alloy.form(0x90a2b2,[[glass[2]+.004,glass[1],oval[0]*.93,oval[1]*.91,glass[0]],[glass[2]+.0046,glass[1],.0001,.0001,glass[0]]],shape,20,1)
    turning('grip')
    mat.tube(ink,[at(-.1,.0,-.03),[s*.2,bar+.01,gripZ-.14],[s*.1,ty+.01,tz-.07],[s*.08,ty-.17,tz-.05]],.0042,6,20)
  }
  g.userData.bar=clamp
}

/** @param {T.Group} g @param {Kit} k @param {*} bike @param {XYZ} at */
function dash(g,k,bike,at,round=false){
  if(round){
    k.cast.cap(iron,add(at,0,-.045,-.03),at,.05,.052,32)
    k.alloy.turn(chrome,add(at,0,-.004,-.003),add(at,0,.005,.003),[[0,.054],[1,.053],[1,.046]],36)
  }else k.cast.form(iron,[[at[2]-.038,at[1]-.022,.07,.016],[at[2],at[1]-.008,.088,.018],[at[2]+.03,at[1]+.012,.084,.012]],.4,16)
  instruments(g,bike,add(at,0,.014,.007),-.95)
}

/** @param {Kit} k @param {*} head @param {number} y @param {number} z */
export function signals({cast,led},head,y,z,x=.12){
  for(const s of sides){
    /** @type {XYZ} */
    const end=[s*(x+.07),y,z]
    cast.rod(iron,[s*(x-.03),y,z+.03],end,.006,.005,8)
    cast.cap(iron,add(end,-s*.006,0,.004),add(end,s*.045,-.002,.01),.013,.009,12)
    led.cap(amber,add(end,0,0,-.006),add(end,s*.038,-.001,.001),.01,.007,12)
  }
}

// Retro tank: long teardrop with knee pads, seam and a flush filler.
/** @param {Kit} k */
export function roundTank(k,y,start,end,w,h,pads=true){
  const {body,mat,alloy,cast}=k,len=end-start
  const at=t=>start+len*t
  body.form(white,[[at(0),y+.012,.035,.03],[at(.06),y+.02,w*.55,h*.66],[at(.22),y+.022,w*.9,h*.95],[at(.42),y+.018,w,h],
    [at(.64),y+.002,w*.88,h*.9],[at(.84),y-.024,w*.58,h*.64],[at(.96),y-.045,w*.36,h*.35],[at(1),y-.05,.02,.01]],.9,24,4,true)
  for(const s of sides){
    if(pads)mat.form(hide,[[at(.5),y-.02,.002,.004,s*w*.93],[at(.56),y-.02,.012,h*.5,s*w*.91],[at(.74),y-.032,.012,h*.48,s*w*.745],[at(.86),y-.045,.003,.02,s*w*.56]],.7,14)
    if(!pads)continue
    alloy.cap(chrome,[s*(w*.985),y+.02,at(.36)],[s*(w*1.012),y+.02,at(.36)],.03,.029,28)
    cast.cap(0x7f1a1a,[s*(w*1.012),y+.02,at(.36)],[s*(w*1.016),y+.02,at(.36)],.023,.022,28)
  }
  const top=y+.018+h
  alloy.cap(chrome,[0,top-.008,at(.36)],[0,top+.012,at(.37)],.036,.033,32)
  cast.cap(slate,[0,top+.012,at(.37)],[0,top+.014,at(.37)],.012,.012,8)
}

/** @param {Kit} k @param {number[][]} line */
export function saddle({mat},line,c=hide,ribs=0){
  const skin=mat.form(c,line,.66,20,4,true)
  for(const s of sides)mat.tube(0x5d554e,line.map(([z,y,w,h])=>[s*w*.95,y+h*.42,z]),.002,5,30)
  for(let i=1;i<=ribs;i++){
    const t=.12+.76*i/(ribs+1)
    mat.tube(0x0a0a0c,[-1,-.5,0,.5,1].map(x=>{const p=skin(t,Math.cos(x*1.15),x<0?-1:1);return [p[0],p[1]+.0008,p[2]]}),.0026,5,16)
  }
}

/** @param {Kit} k */
export function shocks({alloy,cast},a,b){
  for(const s of sides){
    /** @type {XYZ} */
    const A=[s*a[0],a[1],a[2]]
    /** @type {XYZ} */
    const B=[s*b[0],b[1],b[2]]
    const travel=markLink(alloy,cast)
    alloy.cap(chrome,A,B,.012,.012,14)
    cast.cap(iron,mix(A,B,.66),B,.027,.027,20)
    cast.cap(iron,A,mix(A,B,.1),.022,.022,16)
    const coil=Array.from({length:70},(_,i)=>{const t=i*Math.PI/4.4;return add(mix(A,B,.1+.62*i/69),Math.sin(t)*.026,0,Math.cos(t)*.026)})
    alloy.tube(chrome,coil,.0048,6,160)
    travel('shock',A[1],B[1])
  }
}

/** @param {T.Group} g @param {Kit} k @param {number} x */
export function peashooter(g,k,flames,x,from,tip,r=.045,tone=chrome){
  k.alloy.turn(tone,from,tip,[[0,.022],[.1,.024],[.3,r],[.82,r*1.02],[.97,r*.72],[1,r*.66],[.99,r*.56],[.9,r*.54]],28)
  k.mat.cap(ink,mix(from,tip,.9),mix(from,tip,.95),r*.54,r*.54,20)
  for(const t of [.31,.8])k.alloy.rod(slate,mix(from,tip,t),mix(from,tip,t+.012),r*1.04,r*1.04,28)
  flames.push(new T.Vector3(...tip))
}

/** @param {Kit} k */
function roundTail({cast,alloy,brake,mat},y,z){
  cast.rod(iron,[0,y-.005,z-.07],[0,y-.01,z+.005],.02,.03)
  alloy.turn(chrome,[0,y-.01,z],[0,y-.01,z+.028],[[0,.036],[1,.041],[1,.035]],32)
  brake.cap(0xd3121a,[0,y-.01,z+.012],[0,y-.01,z+.034],.036,.031,28)
  mat.rod(ink,[0,y-.05,z-.06],[0,y-.16,z+.05],.012,.01)
}

/** Maker's name on a slim plate. Front of the canvas is transparent.
 * @param {T.Group} g */
export function script(g,text,draw){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.textAlign='center';ctx.textBaseline='middle'
  draw(ctx,text)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const material=new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.35,metalness:.2,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  material.addEventListener('dispose',()=>map.dispose())
  /** @param {(u:number,v:number)=>XYZ} at */
  return at=>{
    const geo=new T.PlaneGeometry(1,1,16,4),p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setXYZ(i,...at(p.getX(i)+.5,p.getY(i)+.5))
    geo.computeVertexNormals()
    g.add(new T.Mesh(geo,material))
  }
}

// --- complete dresses -----------------------------------------------------

const face=b=>b.brand==='KTM'?'split':b.brand==='Ducati'?'vee':/MT-10|FZ8|FZ1$|FZ6/.test(b.name)||b.build==='talon'?'twin':'cyclops'

/** @param {T.Group} g @param {Kit} k @param {*} b @param {number} slot */
function naked(g,k,b,slot,muscle=false){
  const big=slot===1,head=heads[slot],{body,mat,cast,alloy}=k
  const fit=big?{seat:.816,bar:1.045,gripZ:-.97,reach:.37}:{seat:.754,bar:1.03,gripZ:-.915,reach:.355}
  const [,ty,tz]=head.top,lampZ=tz-.235,lampY=ty-.075
  const round=muscle||/FZ-X|Vela/.test(b.name)||b.build==='volt'||b.name==='Ducati Monster'
  cockpit(g,k,head,fit)
  dash(g,k,b,[0,ty+.115,tz-.075])
  for(const s of sides){
    // Lamp stays clamp to both fork legs.
    for(const y of [.03,-.1])alloy.rod(iron,[s*head.leg,lampY+y+.02,tz+(ty-lampY-y)*-head.rake],[s*.075,lampY+y,lampZ+.13],.009,.008,8)
  }
  if(round)roundLamp(k,[0,lampY+.005,lampZ+.03],.088,slate)
  else mask(k,face(b),lampY,lampZ)
  signals(k,head,lampY-.075,lampZ+.15,.1)
  // Air scoops beside the tank and short covers for the radiator ends.
  const w=big?.212:.2,d=big?0:.055
  for(const s of sides){
    const scoop=/** @type {XYZ[]} */([[w*.96,.85,-1.185+d],[w*1.03,.905,-1.1+d],[w*1.04,.9,-.96+d],[w*1.02,.845,-.84+d],[w*1.07,.765,-.96+d],[w*1.06,.72,-1.11+d]])
    k.panel(body,white,scoop,s,.05,.012)
    k.panel(mat,ink,[[w*1.055,.835,-1.15+d],[w*1.09,.85,-1.06+d],[w*1.1,.79,-1.0+d],[w*1.1,.75,-1.09+d]],s,.01,.004)
    for(let i=0;i<4;i++)cast.rod(slate,[s*w*1.105,.826-i*.018,-1.128+d+i*.008],[s*w*1.125,.832-i*.018,-1.04+d+i*.005],.0024,.0024,5)
    k.panel(big?cast:mat,iron,[[w*.8,.72,-1.14+d],[w*.93,.725,-1.05+d],[w*.9,.56,-1.0+d],[w*.78,.5,-1.05+d]],s,.03,.006)
  }
  // Painted spoiler beside the collector.
  if(b.build==='talon')for(const s of sides)
    k.panel(body,white,[[.15,.3,-1.0],[.168,.3,-.9],[.16,.235,-.66],[.14,.19,-.66],[.13,.18,-.95]],s,.04,.004)
  if(b.electric)battery(k,b,big)
  return fit
}

function battery({cast,alloy,mat},b,big){
  const w=big?.15:.14
  cast.form(iron,[[-1.06,.5,.05,.05],[-1.03,.5,w*.9,.17],[-.94,.485,w,.215],[-.66,.48,w,.21],[-.57,.47,w*.8,.13],[-.55,.47,.03,.03]],.24,28)
  for(const s of sides){
    for(let i=0;i<9;i++)alloy.rod(slate,[s*(w+.003),.33+i*.034,-.97],[s*(w+.003),.33+i*.034,-.68],.0055,.0055,6)
    alloy.cap(slate,[s*w,.42,-.62],[s*(w+.034),.42,-.62],.088,.082,36)
    cast.cap(iron,[s*(w+.034),.42,-.62],[s*(w+.04),.42,-.62],.06,.056,32)
    mat.tube(0xff6a14,[[s*.07,.7,-.72],[s*.14,.66,-.8],[s*.13,.55,-.86]],.009,8,14)
  }
}

/** @param {T.Group} g @param {Kit} k @param {*} b @param {number} slot */
function retro(g,k,b,slot,flames){
  const big=slot===1,head=heads[slot],{body,alloy}=k
  const cafe=b.build==='cafe'||/Thruxton|900 GP/.test(b.name),[,ty,tz]=head.top
  const fit={seat:big?.8:.775,bar:cafe?.955:big?1.03:1.02,gripZ:big?-.99:-.93,reach:cafe?.315:.355}
  cockpit(g,k,head,fit,{retro:!big,low:cafe})
  for(const s of sides)dashPod(k,[s*.052,ty+.085,tz-.055])
  const lampY=ty-.07,lampZ=tz-.2
  for(const s of sides)alloy.rod(big?iron:chrome,[s*head.leg,lampY+.01,tz-(ty-lampY)*head.rake],[s*.088,lampY,lampZ+.06],.011,.011,10)
  roundLamp(k,[0,lampY,lampZ],.094,big?slate:chrome,big?iron:0x15171a)
  signals(k,head,lampY-.03,lampZ+.1,.115)
  const y=big?.895:.855,start=big?-1.06:-1.01,w=big?.17:.158
  roundTank(k,y,start,big?-.56:-.52,w,big?.12:.118)
  // Side covers, subframe rails and a flat twin seat.
  const sy=big?.815:.79
  const cover=b.power<6||/SR400|T120/.test(b.name)?0x3a241b:hide
  saddle(k,cafe?[[-.6,sy,.06,.012],[-.52,sy-.004,.125,.036],[-.36,sy-.002,.14,.04],[-.22,sy+.006,.135,.038],[-.17,sy+.02,.11,.02]]:
    [[-.6,sy+.004,.06,.012],[-.52,sy,.12,.036],[-.34,sy,.138,.043],[-.12,sy+.012,.135,.043],[.08,sy+.02,.12,.038],[.15,sy+.024,.07,.018]],cover,cafe?3:9)
  if(cafe)body.form(white,[[-.21,sy+.03,.1,.02],[-.17,sy+.066,.13,.068],[-.02,sy+.07,.132,.07],[.12,sy+.05,.1,.046],[.18,sy+.04,.03,.012]],.86,22,4)
  for(const s of sides){
    alloy.tube(iron,[[s*.1,y-.1,start+.12],[s*.125,sy-.075,-.62],[s*.12,sy-.055,-.3],[s*.105,sy-.03,.06],[s*.04,sy-.024,.15]],.0125,10,24)
    alloy.tube(iron,[[s*.125,.47,-.52],[s*.125,sy-.19,-.36],[s*.112,sy-.045,-.02]],.0105,10,16)
    k.panel(body,white,[[.13,sy-.07,-.57],[.142,sy-.062,-.36],[.128,sy-.11,-.24],[.14,sy-.215,-.4],[.136,sy-.2,-.53]],s,.03,.012)
  }
  // Short chrome or painted guard over the rear tyre and twin shocks.
  const tyre=big?.31:.305,guard=markLink(body)
  body.grid(white,30,13,(i,j)=>{
    const a=-.5+1.72*i/29,x=(j-6)/6,r=tyre+.045-.03*x*x
    return [x*(big?.108:.09),tyre+Math.cos(a)*r,Math.sin(a)*r]
  },false)
  guard('arm')
  roundTail(k,sy-.03,.2)
  for(const s of sides)k.led.cap(amber,[s*.1,sy-.05,.14],[s*.145,sy-.05,.15],.013,.011,14)
  if(!big){
    shocks(k,[.145,.34,-.05],[.13,sy-.07,-.14])
    // Cradle tubes make a steel frame of the R3's diamond chassis.
    for(const s of sides){
      alloy.tube(iron,[[s*.05,.79,-.985],[s*.1,.52,-1.01],[s*.13,.23,-.9],[s*.13,.2,-.68],[s*.125,.36,-.52]],.0135,10,24)
      alloy.tube(chrome,[[s*.06,.47,-.98],[s*.085,.36,-1.03],[s*.15,.235,-.9],[s*.165,.235,-.62],[s*.17,.25,-.46]],.019,14,26)
      peashooter(g,k,flames,s,[s*.17,.25,-.47],[s*.205,.33,.14],.046)
    }
    for(let i=0;i<9;i++)for(const s of sides)alloy.rod(silver,[s*.145,.44+i*.021,-.93+i*.007],[s*.145,.44+i*.021,-.78+i*.007],.0042,.0042,6)
  }
  // Extra pulled-back fairing for the GP and café racers.
  if(/900 GP/.test(b.name)||b.build==='cafe'){
    body.form(white,[[lampZ+.012,lampY,.1,.1],[lampZ+.05,lampY+.02,.13,.118],[lampZ+.12,lampY+.045,.15,.118],[lampZ+.17,lampY+.065,.14,.085]],.8,24,4)
    screenOver(k,lampY+.12,lampZ+.065,.105,.12,.13)
  }
  return fit
}

/** @param {Kit} k @param {XYZ} at */
export function dashPod({cast,alloy,led},at){
  cast.cap(iron,add(at,0,-.05,-.03),at,.038,.041,28)
  alloy.turn(chrome,add(at,0,-.004,-.003),add(at,0,.005,.003),[[0,.044],[1,.043],[1,.037]],32)
  cast.cap(ink,at,add(at,0,.002,.001),.038,.037,28)
  led.rod(0xffffff,add(at,0,.004,.002),add(at,.02,.011,-.018),.0016,.001,5)
}

/** Clear screen, tilted back from its lower edge.
 * @param {Kit} k */
export function screenOver({glass,cast},y,z,w,h,back,tint=0x8fa3b2){
  const at=(t,v)=>/** @type {XYZ} */([v*(w+.02*Math.sin(t*Math.PI)-.03*t),y+t*h-.02*v*v,z+t*back+.07*v*v])
  glass.grid(tint,14,17,(i,j)=>at(i/13,j/8-1),false)
  for(const s of sides)cast.tube(ink,[at(0,s),at(.5,s),at(1,s)],.003,6,12)
  cast.tube(ink,[at(1,-1),at(1,0),at(1,1)],.003,6,12)
}

/** @param {Kit} k */
export function panniers(k,y,z,len=.43,soft=false){
  const {body,cast,alloy,led}=k
  for(const s of sides){
    const x=s*.275,z0=z-len/2,z1=z+len/2
    if(soft){
      // Aluminium expedition boxes: crisp edges, corner guards and latches.
      const ring=(at,g=0)=>[[-.09+g,-.17+g],[.09-g,-.17+g],[.09-g,.14-g],[-.09+g,.14-g]].map(([a,b])=>/** @type {XYZ} */([x+a,y+b,at]))
      k.loft(alloy,0x9da3a8,[ring(z0,.08),ring(z0),ring(z1),ring(z1,.08)])
      for(const a of [z0,z1])for(const q of ring(a))cast.cap(iron,add(q,0,0,-.018),add(q,0,0,.018),.014,.014,8)
      cast.form(iron,[[z0-.004,y+.146,.088,.01,x],[z0+.01,y+.15,.095,.016,x],[z1-.01,y+.15,.095,.016,x],[z1+.004,y+.146,.088,.01,x]],.3,16,1)
    }else{
      body.form(white,[[z0-.02,y+.01,.03,.06,x],[z0+.03,y,.078,.135,x],[z,y,.1,.155,x],[z1-.05,y+.01,.096,.145,x],[z1+.01,y+.03,.05,.07,x]],.55,24,5)
      cast.tube(ink,[[x+s*.06,y+.03,z0-.005],[x+s*.101,y+.035,z],[x+s*.072,y+.045,z1-.005]],.004,6,20)
      led.form(0x8d0a10,[[z1-.01,y+.05,.055,.02,x],[z1+.012,y+.05,.035,.012,x]],.6,14,2)
    }
    for(const t of [-.12,.12])cast.rod(slate,[s*.11,y+.1,z+t],[x-s*.07,y+.06,z+t],.011,.011,8)
  }
}

/** @param {Kit} k */
function topCase({body,cast,led,alloy},y,z){
  for(const s of sides)alloy.tube(slate,[[s*.1,y-.05,z-.2],[s*.11,y-.02,z-.02],[s*.1,y-.015,z+.18]],.01,8,14)
  cast.form(iron,[[z-.19,y+.06,.12,.03],[z-.16,y+.06,.2,.07],[z+.02,y+.06,.225,.078],[z+.17,y+.06,.19,.066],[z+.2,y+.06,.08,.03]],.5,24,4)
  body.form(white,[[z-.18,y+.14,.11,.02],[z-.15,y+.15,.196,.07],[z+.02,y+.155,.22,.09],[z+.16,y+.145,.18,.07],[z+.195,y+.13,.07,.02]],.6,24,4)
  led.tube(0xa80b12,[[-.15,y+.08,z+.17],[0,y+.08,z+.205],[.15,y+.08,z+.17]],.008,8,18)
}

/** @param {T.Group} g @param {Kit} k @param {*} b */
function tour(g,k,b){
  const head=heads[1],fit={seat:.816,bar:1.075,gripZ:-.95,reach:.36},{body,alloy,mat}=k
  cockpit(g,k,head,fit)
  dash(g,k,b,[0,1.03,-1.19])
  const full=/FJR|Venture/.test(b.name)||b.build==='tourer'
  screenOver(k,.945,-1.385,full?.19:.15,full?.36:.3,full?.27:.23)
  // Wider upper cowl for the hands, tipped in the body colour.
  for(const s of sides){
    k.panel(body,white,[[.15,.95,-1.36],[.215,.985,-1.2],[.235,.93,-1.06],[.225,.83,-1.05],[.2,.84,-1.25]],s,.03,.012)
    k.panel(mat,ink,[[.226,.915,-1.17],[.24,.925,-1.08],[.236,.875,-1.08],[.222,.868,-1.15]],s,.01,.004)
    k.led.tube(lit,[[s*.19,.93,-1.3],[s*.222,.945,-1.2],[s*.238,.925,-1.1]],.004,6,12)
    alloy.tube(iron,[[s*.1,.9,-.16],[s*.16,.93,-.02],[s*.13,.98,.16],[0,.985,.2]],.012,10,20)
  }
  if(/GT|FJR|Venture/.test(b.name)||b.build==='tourer')panniers(k,.68,-.02)
  if(full||b.build==='tourer')topCase(k,1.0,.2)
  return fit
}

/** @param {T.Group} g @param {Kit} k */
function trail(g,k){
  const head=heads[2],[,ty,tz]=head.top
  // Street trim for a dual sport: number-plate cowl, lamp and signals.
  const y=ty-.1,z=tz-.175
  k.body.form(white,[[z-.03,y,.05,.05],[z-.012,y+.005,.1,.11],[z+.05,y+.02,.118,.135],[z+.13,y+.03,.1,.12]],.62,24,4)
  k.cast.turn(ink,[0,y-.02,z+.02],[0,y-.02,z-.034],[[0,.066],[1,.07],[1,.06]],36)
  k.led.cap(lit,[0,y-.02,z-.024],[0,y-.02,z-.036],.057,.048,32)
  k.glass.turn(0xa9bccb,[0,y-.02,z-.034],[0,y-.02,z-.052],[[0,.062],[.7,.04],[1,.001]],32)
  signals(k,head,y-.02,z+.08,.1)
  for(const s of sides)k.led.cap(amber,[s*.06,.93,.1],[s*.13,.925,.12],.014,.011,14)
  k.cast.rod(iron,[-.06,.935,.1],[.06,.935,.1],.007)
  return {seat:.933,bar:1.16,gripZ:-1.03,reach:.366}
}

/** @param {T.Group} g @param {Kit} k @param {*} b */
function adventure(g,k,b){
  const head=heads[2],[,ty,tz]=head.top,{body,mat,cast,alloy,led}=k
  const fit={seat:.905,bar:1.175,gripZ:-1.02,reach:.385}
  const rally=b.build==='rally'||/Ténéré 700|XT660|F 900/.test(b.name)
  const boxes=/World Raid|Super Ténéré|R 1300|Africa/.test(b.name)||b.build==='expedition'
  cockpit(g,k,head,fit,{bare:true})
  alloy.tube(iron,[[-.31,1.17,-1.0],[-.1,1.165,-1.0],[.1,1.165,-1.0],[.31,1.17,-1.0]],.0135,12,20)
  // Broad tank reaching down beside the radiator, and its dark shrouds.
  body.form(white,[[-1.0,.99,.05,.03],[-.965,.985,.13,.085],[-.87,.975,.2,.125],[-.76,.95,.198,.125],[-.65,.915,.14,.09],[-.58,.9,.06,.03]],.74,26,5,true)
  alloy.cap(slate,[0,1.09,-.85],[0,1.106,-.853],.038,.036,30)
  for(const s of sides){
    k.panel(body,white,[[.2,1.03,-1.13],[.232,1.0,-.96],[.226,.93,-.77],[.218,.83,-.82],[.212,.72,-.98],[.2,.79,-1.13]],s,.08,.01)
    k.panel(mat,iron,[[.226,.87,-1.12],[.237,.85,-.97],[.233,.85,-.83],[.222,.8,-.86],[.216,.735,-.99],[.214,.79,-1.11]],s,.03,.01)
    k.panel(mat,ink,[[.16,.8,-1.14],[.195,.715,-1.0],[.18,.58,-.96],[.145,.6,-1.06]],s,.05,.008)
    k.panel(mat,iron,[[.12,.86,-.6],[.128,.87,-.35],[.112,.84,-.1],[.108,.76,-.28],[.12,.72,-.5]],s,.03,.01)
    k.panel(body,white,[[.12,.885,-.3],[.116,.9,-.05],[.09,.915,.17],[.095,.87,.1],[.11,.845,-.16]],s,.03,.008)
    // Hand guards travel with the grips.
    const guard=markLink(mat,cast)
    const x=fit.reach,z=fit.gripZ
    k.panel(mat,ink,[[x-.13,1.215,z-.1],[x+.03,1.225,z-.09],[x+.1,1.18,z-.045],[x+.04,1.125,z-.075],[x-.12,1.145,z-.1]],s,.006,.004)
    cast.rod(iron,[s*(x+.085),1.172,z-.02],[s*(x+.09),1.178,z-.055],.008)
    guard('grip')
    // Crash bars around the engine.
    alloy.tube(rally?iron:silver,[[s*.1,.86,-1.02],[s*.215,.68,-1.06],[s*.235,.52,-.94],[s*.19,.38,-.78],[s*.1,.36,-.72]],.0135,10,30)
    alloy.tube(rally?iron:silver,[[s*.225,.6,-1.0],[s*.22,.62,-.82],[s*.11,.64,-.7]],.012,10,16)
  }
  const light=new T.Color(b.color).getHSL({h:0,s:0,l:0}).l>.55
  const name=script(g,b.name.split(' ').slice(1).join(' '),(ctx,text)=>{
    ctx.font='italic 900 80px Arial';ctx.fillStyle=light?'#15181d':'#f3f5f7';ctx.fillText(text.toUpperCase(),256,64,470)
  })
  for(const s of sides)name((u,v)=>[s*(.246-.03*Math.abs(u-.5)),.905+v*.06+.0*u,-1.09+(s<0?u:1-u)*.25])
  saddle(k,[[-.66,.915,.07,.014],[-.58,.885,.115,.034],[-.42,.872,.145,.04],[-.24,.882,.15,.042],[-.17,.91,.145,.045],[.02,.925,.13,.042],[.13,.93,.07,.02]],hide,7)
  // Aluminium bash plate with drain slots.
  alloy.form(silver,[[-1.04,.52,.085,.014],[-.99,.4,.12,.05],[-.9,.335,.14,.03],[-.62,.325,.135,.022],[-.56,.34,.1,.012]],.42,20,4)
  for(let i=0;i<4;i++)cast.rod(ink,[-.06,.309,-.86+i*.06],[.06,.309,-.86+i*.06],.007,.007,6)
  // Face: a rally tower with four lenses, or the offset lamps of a big twin.
  const y=ty-.1,z=tz-.235
  if(rally){
    k.loft(mat,ink,[[-.02,.02],[-.072,.0],[-.078,.03],[-.05,.16]].map((_,i)=>[[.05,.1],[.062,-.07],[.03,-.1],[-.03,-.1],[-.062,-.07],[-.05,.1]]
      .map(([a,c])=>/** @type {XYZ} */([a*[.4,1,1.22,1.1][i],y+c*[.5,1,1.08,1][i],z+[0,0,.03,.15][i]]))))
    for(const s of sides)for(const d of [.046,-.03])projector(k,[s*.03,y+d,z-.006],.0235)
    for(const s of sides)led.tube(lit,[[s*.012,y-.072,z-.006],[s*.05,y-.068,z-.002]],.004,6,6)
  }else{
    mask(k,'twin',y-.01,z)
  }
  for(const s of sides)k.panel(body,white,[[.085,y+.1,z+.05],[.14,y+.13,z+.16],[.185,y+.04,z+.27],[.175,y-.12,z+.2],[.09,y-.12,z+.06]],s,.02,.012)
  screenOver(k,y+.1,z+.035,rally?.125:.155,rally?.27:.34,.15)
  dash(g,k,b,[0,ty+.13,tz-.08])
  // Beak under the lamp and a close painted guard over the tyre.
  if(!rally)body.form(white,[[z-.2,y-.245,.02,.006],[z-.13,y-.225,.055,.014],[z,y-.19,.085,.022],[z+.12,y-.165,.09,.03]],.62,20,4)
  const fender=markLink(mat)
  mat.grid(iron,30,15,(i,j)=>{
    const a=-1.0+1.9*i/29,x=(j-7)/7
    return [x*.072,head.f+Math.cos(a)*(head.f+.032-.026*x*x),-head.wb-Math.sin(-a)*(head.f+.032-.026*x*x)]
  },false)
  fender('axle')
  signals(k,head,y-.1,z+.13,.12)
  // Rack, tail lamp carrier and luggage.
  for(const s of sides)alloy.tube(slate,[[s*.11,.9,-.12],[s*.12,.965,.04],[s*.1,.975,.2],[0,.975,.225]],.0115,10,18)
  for(const d of [.06,.13])alloy.rod(slate,[-.11,.97,d],[.11,.97,d],.009)
  mat.rod(ink,[0,.9,.1],[0,.74,.25],.018,.014)
  if(boxes)panniers(k,.72,-.02,.42,true)
  if(b.build==='expedition')topCase(k,1.0,.13)
  return fit
}

/** Fit the chosen dress. Returns the rider's contact points and its tail lamp, if any.
 * @param {T.Group} g @param {*} bike @param {string} dress @param {number} slot
 * @param {number|string} paint @param {T.Vector3[]} pipes outlets of any added silencers */
export function dressUp(g,bike,dress,slot,paint,pipes){
  const k=new Kit()
  const fit=dress==='retro'?retro(g,k,bike,slot,pipes):dress==='tour'?tour(g,k,bike):
    dress==='trail'?trail(g,k):dress==='adventure'?adventure(g,k,bike):naked(g,k,bike,slot,dress==='muscle')
  return {fit,tail:k.build(g,paint)}
}
