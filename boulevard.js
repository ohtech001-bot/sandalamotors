import * as T from 'three'
import {markLink} from './graphics.js'
import {modelName} from './equipment.js'
import {wheel} from './coachwork.js'
import {instruments} from './motoFinish.js'
import {Kit,cockpit,dashPod,panniers,peashooter,projector,roundLamp,roundTank,saddle,screenOver,script,shocks,signals} from './roadster.js'

// Low V-twin cruisers and step-through scooters. Neither shares a frame with
// the sport meshes, so both are drawn to their own published proportions.
// Metres, rear axle above the origin, front along -Z.

const ink=0x0b0d10,iron=0x24282e,slate=0x50565d,silver=0xaab0b6,chrome=0xd6dade,
  white=0xffffff,hide=0x17181b,lit=0xf2fbff,amber=0xff8a12,red=0xd3121a
const sides=[-1,1],{sin,cos,PI}=Math
/** @typedef {[x:number, y:number, z:number]} XYZ */
/** @type {(p:XYZ, x:number, y:number, z:number)=>XYZ} */
const add=([a,b,c],x,y,z)=>[a+x,b+y,c+z]
/** @type {(a:XYZ, b:XYZ, t:number)=>XYZ} */
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]

// Smooth values between a few stations along a body.
/** @param {number[][]} rows @returns {(t:number)=>number[]} */
function blend(rows){
  const n=rows.length-1
  return t=>{
    const q=Math.min(n-1e-6,Math.max(0,t*n)),i=Math.floor(q),u=q-i
    const a=rows[i],b=rows[i+1],p=rows[i-1]||a,r=rows[i+2]||b
    return a.map((v,k)=>.5*(2*v+(b[k]-p[k])*u+(2*p[k]-5*v+4*b[k]-r[k])*u*u+(3*v-p[k]-3*b[k]+r[k])*u*u*u))
  }
}

// A skin whose columns listed in `folds` are doubled to keep a pressed edge.
/** @param {import('./coachwork.js').Parts} layer
 * @param {(t:number,u:number)=>XYZ} fn
 * @param {number[]} columns */
function skin(layer,c,rows,columns,fn,folds=[]){
  const cols=columns.flatMap(u=>folds.includes(u)?[u,u]:[u])
  let start=0
  // Separate strips between folds: shared normals never cross the crease.
  for(let i=1;i<=cols.length;i++)if(i===cols.length||cols[i]===cols[i-1]){
    const strip=cols.slice(start,i)
    if(strip.length>1)layer.grid(c,rows,strip.length,(a,b)=>fn(a/(rows-1),strip[b]),false)
    start=i
  }
}
const span=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1))

/** U-shaped steel mudguard wrapped around a wheel. Angles from straight up,
 * positive towards the rear. */
function mudguard(layer,c,hub,gap,z,w,from,to,skirt=1){
  layer.grid(c,44,21,(i,j)=>{
    const a=from+(to-from)*i/43,p=(j/10-1)*1.62*skirt
    const end=1-.35*Math.max(0,Math.abs(i/43-.5)*2-.86)/.14
    const R=hub+gap-.055*(1-cos(p))*1.15
    return [w*Math.sign(p)*Math.min(1,Math.abs(sin(p))**.8)*end,hub+cos(a)*R,z+sin(a)*R]
  },false)
}

function plume(g,flames,origin){
  const flame=new T.Mesh(new T.ConeGeometry(.048,1,14),new T.MeshBasicMaterial({color:0xff8521,transparent:true,opacity:.92,toneMapped:false,blending:T.AdditiveBlending,depthWrite:false}))
  flame.userData.origin=origin
  flame.position.copy(origin)
  flame.rotation.x=1.27
  flame.visible=false
  g.add(flame)
  flames.push(flame)
}

function plate(g,spec,at,tilt){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#161c28';ctx.fillRect(0,0,256,128)
  ctx.fillStyle='#ffd052';ctx.fillRect(7,7,242,101)
  let n=0
  for(const c of spec.name)n=(31*n+c.charCodeAt(0))%10000
  ctx.fillStyle='#111';ctx.textAlign='center';ctx.font='bold 70px Arial'
  ctx.fillText('SM-'+String(n).padStart(4,'0'),128,84,222)
  ctx.font='900 italic 15px Arial';ctx.fillStyle='#fff';ctx.fillText('SANDALA   MOTORS',128,124,172)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(.184,.092),new T.MeshStandardMaterial({map,roughness:.38}))
  mesh.material.addEventListener('dispose',()=>map.dispose())
  mesh.position.set(...at);mesh.rotation.x=tilt
  g.add(mesh)
}

// Telescopic fork between the axle and the yokes.
/** @param {Kit} k */
function fork({alloy,cast},f,wb,head,x,{lower=chrome,upper=iron}={}){
  const [,ty,tz]=head.top
  for(const s of sides){
    /** @type {XYZ} */
    const A=[s*x,f,-wb]
    /** @type {XYZ} */
    const B=[s*x,ty,tz]
    const slide=markLink(alloy,cast)
    alloy.rod(chrome,A,B,.0185,.0185,18)
    alloy.turn(lower,add(A,0,-.03,-.005),mix(A,B,.46),[[0,.02],[.05,.029],[.9,.027],[1,.022]],22)
    slide('fork',f+.1,ty-.25)
    cast.rod(upper,mix(A,B,.62),mix(A,B,.95),.028,.03,22)
    const hub=markLink(alloy)
    alloy.cap(silver,[s*.04,f,-wb],[s*(x+.03),f,-wb],.019,.016,16)
    hub('axle')
  }
  for(const t of [.66,.985])cast.form(iron,[[mix([0,f,-wb],[0,ty,tz],t)[2]-.035,mix([0,f,-wb],[0,ty,tz],t)[1],x*.9,.012],
    [mix([0,f,-wb],[0,ty,tz],t)[2],mix([0,f,-wb],[0,ty,tz],t)[1],x+.035,.02],
    [mix([0,f,-wb],[0,ty,tz],t)[2]+.04,mix([0,f,-wb],[0,ty,tz],t)[1],x*.5,.014]],.5,18)
}

/** @param {*} spec @param {number|string} paint */
export function boulevard(spec,paint){
  return spec.type==='سكوتر'?scooter(spec,paint):cruiser(spec,paint)
}

// --- cruisers --------------------------------------------------------------

function cruiser(b,paint){
  const g=new T.Group(),flames=[],k=new Kit(),{body,mat,cast,alloy,led}=k
  const fat=/Fat Boy|Road Star|V Star 950|V Star 650/.test(b.name),glide=/Road Glide/.test(b.name)
  const bobber=/Bolt|Iron/.test(b.name),long=/Raider|Stryker/.test(b.name)||b.build==='cruiser'
  const dark=bobber||b.build==='cruiser',shine=dark?iron:chrome
  const wb=b.wheelbase??(long?1.7:bobber?1.57:1.64),r=.322,f=long?.345:fat||glide?.325:.335
  const wheels=[wheel(0,r,.088,.212,{tread:false,retro:!dark,low:true,small:false,paint,power:b.power}),
    wheel(-wb,f,fat||glide?.066:.05,f-.1,{tread:false,retro:!dark,low:true,small:false,paint,power:b.power})]
  g.add(...wheels)
  if(fat)for(const [i,w] of wheels.entries()){
    // Solid dished discs, a fat cruiser's calling card.
    const disc=new Kit(),R=i?f-.1:.212
    for(const s of sides)disc.alloy.turn(chrome,[s*.03,0,0],[s*.062,0,0],[[0,R*.99],[.25,R*.97],[.55,R*.8],[.8,R*.42],[1,R*.3],[1,.001]],56)
    disc.build(w,paint)
  }
  const head={top:/** @type {XYZ} */([0,.965,-wb+(long?.5:.43)]),rake:.66,leg:.105,wb,f}
  const [,ty,tz]=head.top
  const fit={seat:.68,bar:glide?1.05:long?1.09:1.06,gripZ:-1.0+(long?.0:.03),reach:.4}
  fork(k,f,wb,head,.105,{lower:dark?iron:chrome,upper:dark?iron:chrome})
  cockpit(g,k,head,fit,{retro:!dark})

  // V-twin. Crankcase, two finned barrels 50° apart, rocker boxes, push rods.
  /** @type {XYZ} */
  const crank=[0,.385,-.8]
  cast.form(iron,[[-1.0,.36,.05,.05],[-.96,.37,.115,.115],[-.8,.385,.135,.155],[-.62,.385,.13,.13],[-.45,.37,.12,.1],[-.41,.37,.05,.04]],.62,24,5)
  for(const d of sides){
    /** @type {XYZ} */
    const top=[0,.715,-.8+d*.168],at=t=>mix(crank,top,t)
    cast.rod(dark?ink:slate,at(.32),at(.86),.086,.086,32)
    for(let i=0;i<13;i++)alloy.rod(dark?iron:silver,at(.38+i*.032),at(.388+i*.032),.108-.0012*i,.108-.0012*i,36)
    alloy.turn(shine,at(.8),at(1),[[0,.1],[.12,.108],[.55,.102],[.9,.075],[1,.03],[1,.001]],32)
    for(const s of [-.02,.02])alloy.rod(chrome,[.118,.43,-.8+d*.045+s],[.1,.655,-.8+d*.142+s],.0075,.0075,10)
    for(let i=0;i<4;i++){const a=PI/4+i*PI/2,q=add(at(.965),sin(a)*.05,0,cos(a)*.05);alloy.cap(silver,q,add(q,0,.016,0),.008,.008,6)}
  }
  // Timing cover and round air cleaner on the right, primary on the left.
  alloy.turn(shine,[.12,.39,-.79],[.17,.39,-.79],[[0,.112],[.6,.106],[.95,.085],[1,.06],[1,.001]],40)
  alloy.turn(shine,[.1,.58,-.8],[.178,.58,-.8],[[0,.045],[.35,.05],[.4,.094],[.8,.094],[1,.082],[1,.001]],44)
  cast.cap(ink,[.178,.58,-.8],[.181,.58,-.8],.056,.054,36)
  alloy.form(shine,[[-.965,.375,.01,.03,-.15],[-.94,.375,.03,.088,-.155],[-.82,.378,.038,.112,-.158],[-.6,.378,.037,.1,-.157],[-.48,.375,.03,.07,-.153],[-.455,.375,.008,.02,-.15]],.82,24,5)
  for(let i=0;i<8;i++){const a=i*PI/4;alloy.cap(slate,[-.18,.378+sin(a)*.082,-.72+cos(a)*.17],[-.197,.378+sin(a)*.08,-.72+cos(a)*.168],.0075,.007,6)}
  // Staggered pipes run back along the right flank.
  for(const [i,d] of [[0,-1],[1,1]]){
    const y=i?.345:.25,z=-.8+d*.13
    alloy.tube(shine,[[.06,.6,z+d*.07],[.14,.56,z+d*.12],[.178,.42,z+d*(i?.06:.1)],[.186,y+.02,z+(i?.1:.16)],[.192,y,-.42]],.0235,16,34)
    alloy.turn(dark?ink:chrome,mix([.06,.6,z+d*.07],[.14,.56,z+d*.12],.0),[.1,.585,z+d*.1],[[0,.034],[1,.03]],18)
    /** @type {XYZ} */
    const tip=[.205,y+.018,i?.19:.24]
    const outlets=[]
    peashooter(g,k,outlets,1,[.192,y,-.43],tip,.044,dark?iron:chrome)
    if(!i)plume(g,flames,outlets[0])
  }
  // Double cradle, backbone and a short swing arm with low shocks.
  for(const s of sides){
    alloy.tube(iron,[[s*.035,ty-.1,tz+.05],[s*.075,.62,-1.05],[s*.115,.28,-.99],[s*.118,.215,-.86],[s*.118,.215,-.56],[s*.13,.36,-.42],[s*.125,.6,-.32]],.016,12,40)
    alloy.tube(iron,[[s*.03,ty-.06,tz+.05],[s*.06,.77,-.9],[s*.1,.66,-.55],[s*.125,.6,-.32],[s*.12,.61,-.1]],.016,12,30)
    const arm=markLink(cast,alloy)
    cast.tube(iron,[[s*.125,.36,-.43],[s*.14,.345,-.2],[s*.142,r,0]],.022,12,16)
    alloy.cap(silver,[s*.11,r,0],[s*.168,r,0],.024,.02,18)
    arm('arm')
  }
  shocks(k,[.158,.345,-.06],[.132,.6,-.2])
  // Toothed belt on the left side, behind its guard.
  const belt=markLink(mat,cast),loop=[]
  for(let i=0;i<=20;i++){const a=PI*i/20;loop.push([r+cos(a)*.098,sin(a)*.098])}
  for(let i=0;i<=12;i++){const a=PI*i/12;loop.push([.375-cos(a)*.05,-.52-sin(a)*.05])}
  mat.grid(0x131416,loop.length,4,(i,j)=>{
    const [y,z]=loop[i],a=Math.atan2(y-(z>-.26?r:.375),z-(z>-.26?0:-.52)),q=j===1||j===2?.006:0
    return [-.118-(j>1?.024:0),y+sin(a)*q,z+cos(a)*q]
  },true,true)
  cast.tube(iron,[[-.13,r+.118,.03],[-.13,.47,-.25],[-.13,.455,-.46]],.011,8,16)
  belt('arm')
  // Fenders: long and valanced at the rear, trimmed on the bobbers.
  const front=markLink(body,cast)
  mudguard(body,white,f,.036,-wb,fat||glide?.088:.07,long||bobber?-.55:-.95,long||bobber?.85:1.55,fat||glide?1:.72)
  for(const s of sides)cast.rod(dark?iron:chrome,[s*.085,f+.14,-wb+.05],[s*.06,2*f+.0,-wb+.02],.011,.015,8)
  front('axle')
  const rear=markLink(body)
  mudguard(body,white,r,.062,0,.122,-.62,bobber?.95:1.5)
  rear('arm')
  // Tank, chrome console, emblem line, sculpted saddle.
  roundTank(k,.81,tz+.045,-.55,long?.158:.172,.108,false)
  alloy.form(shine,[[tz+.16,.93,.01,.006],[tz+.2,.937,.034,.014],[-.86,.932,.036,.014],[-.72,.9,.024,.012],[-.62,.862,.008,.006]],.9,16,4)
  const name=script(g,modelName(b),(ctx,text)=>{
    ctx.font='italic bold 76px Georgia, serif';ctx.lineWidth=7;ctx.strokeStyle='#15171b';ctx.strokeText(text,256,66,470)
    ctx.fillStyle=b.accent||'#e7e9ec';ctx.fillText(text,256,66,470)
  })
  for(const s of sides)name((u,v)=>[s*((long?.158:.172)*(.985-.5*(v-.5)**2)+.004-.05*Math.max(0,u*(s<0?1:-1)+(s<0?0:1)-.6)),.795+v*.062,-.96+(s<0?u:1-u)*.25])
  const two=!bobber
  saddle(k,[[-.575,.755,.05,.012],[-.52,.715,.1,.035],[-.4,.668,.155,.04],[-.27,.67,.168,.045],[-.17,.72,.15,.05],[-.13,.74,.12,.03]],hide,5)
  if(two)saddle(k,[[-.14,.745,.06,.014],[-.08,.765,.105,.028],[.06,.752,.105,.028],[.14,.728,.06,.012]],hide,3)
  for(const s of sides){
    k.panel(dark?mat:body,dark?ink:white,[[.13,.6,-.52],[.142,.595,-.33],[.14,.47,-.33],[.14,.45,-.46]],s,.03,.008)
    // Fender struts, forward foot boards, and the brake and shift pedals.
    alloy.rod(shine,[s*.128,.61,-.2],[s*.126,.69,.13],.014,.011,10)
    mat.form(hide,[[-1.06,.3,.03,.006,s*.215],[-1.04,.298,.05,.011,s*.215],[-.84,.285,.05,.011,s*.215],[-.82,.284,.03,.006,s*.215]],.5,12,3)
    alloy.rod(iron,[s*.11,.25,-.94],[s*.2,.285,-.94],.011,.011,10)
    alloy.tube(shine,[[s*.19,.3,-.9],[s*.2,.34,-1.02],[s*.205,.4,-1.1]],.008,8,10)
    led.cap(amber,[s*.12,.62,.17],[s*.175,.62,.18],.018,.014,16)
  }
  const edge=bobber?.26:.31
  k.brake.cap(red,[0,.655,edge],[0,.645,edge+.03],.034,.028,26)
  alloy.turn(shine,[0,.655,edge-.03],[0,.645,edge+.02],[[0,.025],[.5,.039],[1,.039],[1,.033]],30)
  cast.rod(ink,[0,.64,edge-.06],[0,.5,edge+.05],.016,.012)
  plate(g,b,[0,.49,edge+.07],-.2)
  if(glide){
    // Frame-mounted shark nose with twin lamps, low screen and hard bags.
    const z=-wb+.1
    body.form(white,[[z+.005,.925,.1,.05],[z+.02,.928,.17,.075],[z+.09,.945,.255,.105],[z+.2,.975,.325,.12],[z+.29,.99,.34,.1],[z+.33,1.0,.3,.06]],.56,32,6)
    for(const s of sides)projector(k,[s*.066,.925,z-.002],.04)
    for(const s of sides)led.tube(lit,[[s*.125,.925,z+.012],[s*.2,.94,z+.05],[s*.27,.96,z+.12]],.006,8,14)
    screenOver(k,1.05,z+.12,.24,.17,.15,0x39434c)
    panniers(k,.56,.02,.52)
    instruments(g,b,[0,1.1,z+.42],-.8)
  }else{
    roundLamp(k,[0,ty-.1,tz-.215],fat?.108:.092,shine,dark?iron:chrome)
    for(const s of sides)cast.rod(dark?iron:chrome,[s*.09,ty-.14,tz-.04],[s*.06,ty-.13,tz-.12],.012,.014)
    signals(k,head,ty-.16,tz-.1,.13)
    dashPod(k,[0,ty+.1,tz-.02])
    if(/V Star 950|Road Star/.test(b.name))screenOver(k,ty+.02,tz-.19,.22,.42,.2)
  }
  if(/Road Star|V Star 650|Fat Boy/.test(b.name)||b.build==='cruiser'){
    // Sissy bar with a padded rest.
    alloy.tube(shine,[[-.115,.64,.02],[-.118,.8,.13],[-.1,1.02,.2],[0,1.05,.205],[.1,1.02,.2],[.118,.8,.13],[.115,.64,.02]],.0095,10,50)
    mat.form(hide,[[.16,.95,.03,.02],[.17,.95,.085,.07],[.2,.95,.085,.07],[.21,.95,.03,.02]],.6,20,4)
  }
  const tail=k.build(g,paint)
  return {g,wheels,flames,tail,fit,rake:(head.top[2]+wb)/(ty-f)}
}

// --- scooters --------------------------------------------------------------

function scooter(b,paint){
  const name=b.name,classic=b.build==='city'||/Vespa|Vino|Fascino|D’elight/.test(name)
  const maxi=!classic&&(b.build==='maxi'||/XMAX|TMAX/.test(name)),sport=!classic&&!maxi&&/Aerox|Zuma|RayZR|NMAX/.test(name)
  const g=new T.Group(),flames=[],k=new Kit(),{body,mat,cast,alloy,led}=k
  const wb=b.wheelbase??(maxi?1.55:classic?1.3:1.34),r=maxi?.3:classic?.252:.278,f=maxi?.3:classic?.252:.282
  const width=maxi?.062:classic?.05:.057,rim=maxi?.19:classic?.145:.172
  const options={tread:false,retro:false,low:false,small:true,paint,power:b.power}
  const wheels=[wheel(0,r,width*1.12,rim,options),wheel(-wb,f,width,rim,options)]
  g.add(...wheels)
  const head={top:/** @type {XYZ} */([0,classic?.9:.93,-wb+.29]),rake:.48,leg:.075,wb,f}
  const [,ty,tz]=head.top
  const seat=maxi?.79:classic?.775:.77
  const fit={seat,bar:maxi?1.08:1.04,gripZ:-wb+(maxi?.49:.39),reach:maxi?.36:.335}
  fork(k,f,wb,{...head,top:[0,.66,-wb+.2]},classic?.06:.083,{lower:classic?silver:iron})
  cockpit(g,k,head,fit,{retro:classic})
  const light=new T.Color(paint).getHSL({h:0,s:0,l:0}).l>.55

  // Apron. t climbs from the floor to the cowl, u runs across it.
  const spine=blend(classic?
    [[.3,-wb+.4,.14,.05],[.42,-wb+.285,.165,.09],[.6,-wb+.235,.185,.1],[.78,-wb+.215,.165,.08],[.9,-wb+.225,.1,.05]]:maxi?
    [[.27,-wb+.43,.12,.06],[.42,-wb+.31,.185,.17],[.6,-wb+.18,.215,.24],[.77,-wb-.005,.2,.27],[.88,-wb+.0,.19,.24],[1.0,-wb+.12,.165,.16]]:
    [[.28,-wb+.41,.12,.06],[.42,-wb+.3,.17,.15],[.58,-wb+.19,.195,.2],[.72,-wb+.07,.185,.21],[.83,-wb+.05,.17,.2],[.95,-wb+.15,.135,.13]])
  const apron=(t,u,out=0)=>{
    const [y,z,w,d]=spine(t),a=Math.abs(u),fold=classic?0:.02*Math.exp(-(((a-.55)/.16)**2))
    return /** @type {XYZ} */([(w+out)*Math.sign(u)*sin(a*1.35)/sin(1.35),y-(classic?0:.035*a*(1-t)),z+d*a**(classic?2.2:1.7)-fold-out])
  }
  skin(body,white,26,[...span(-1,-.55,8),...span(-.5,.5,11),...span(.55,1,8)],apron,classic?[]:[-.55,.55])
  // Inner shield, glove box and the lower grille between the legs.
  skin(mat,iron,16,span(-1,1,13),(t,u)=>{
    const [y,z,w,d]=spine(.04+t*.93),a=Math.abs(u)
    return [w*.985*Math.sign(u)*sin(a*1.35)/sin(1.35),y,z+d*.98+.05-.05*a]
  })
  if(!classic){
    const deep=spine(.5)[1]+spine(.5)[3]+.03
    mat.form(ink,[[deep-.05,.68,.1,.06],[deep,.68,.125,.085],[deep+.035,.68,.11,.075],[deep+.04,.68,.02,.02]],.5,20,3)
    for(let i=0;i<6;i++){
      const t=.26+i*.03
      mat.tube(ink,span(-.4,.4,7).map(u=>apron(t,u,.0015)),.0042,6,12)
    }
  }else cast.tube(chrome,span(-1,1,15).map(u=>apron(.995,u,.002)),.005,8,30)

  // Lamps set flush into the nose.
  if(classic){
    const vespa=/Vespa/.test(name)||b.build==='city'
    if(vespa){
      body.form(white,[[tz-.115,ty+.1,.04,.04],[tz-.095,ty+.1,.082,.072],[tz-.03,ty+.105,.12,.07],[tz+.05,ty+.105,.11,.055],[tz+.09,ty+.1,.05,.03]],.92,26,5)
      for(const s of sides)body.form(white,[[fit.gripZ-.06,ty+.115,.02,.018,s*.14],[fit.gripZ-.045,ty+.118,.09,.034,s*.15],[fit.gripZ,ty+.12,.09,.03,s*.15],[fit.gripZ+.02,ty+.12,.02,.014,s*.14]],.8,18,4)
      roundLamp(k,[0,ty+.1,tz-.1],.07,chrome,iron)
      // Pressed tie down the middle of the shield.
      skin(alloy,chrome,16,[-.09,-.045,0,.045,.09],(t,u)=>apron(.3+t*.58,u*(1-.3*t),.006+.006*(1-Math.abs(u)/.09)))
      for(let i=0;i<4;i++)mat.tube(ink,[apron(.5+i*.06,-.05,.013),apron(.5+i*.06,.05,.013)],.0035,6,4)
    }else roundLamp(k,[0,.86,spine(.86)[1]-.06],.088,chrome,iron)
    for(const s of sides){
      const q=apron(.8,s*.62,.006)
      led.cap(amber,add(q,0,0,.01),add(q,s*.012,0,-.014),.024,.018,20)
    }
  }else{
    const lo=maxi?.56:.55,hi=maxi?.76:.77
    for(const s of sides){
      // Smoked lens, chrome inner bowl, two projectors and a day-light blade.
      const lens=(t,u,out)=>apron(lo+(hi-lo)*(t*(.55+.45*(1-u))+u*.38),s*(.1+.6*u),out)
      skin(mat,ink,9,span(0,1,10),(t,u)=>lens(t,u,.0035))
      for(const u of sport?[.26]:[.2,.48])projector(k,add(lens(.42,u,.004),0,0,-.004),maxi?.026:.022)
      led.tube(lit,span(0,1,8).map(u=>lens(.99,u,.006)),.0055,8,18)
      led.tube(lit,span(.45,1,6).map(u=>lens(.06,u,.006)),.0035,8,12)
      k.glass.grid(0xbfd2de,8,8,(i,j)=>lens(i/7,j/7,.013),false)
      led.tube(amber,span(.66,.9,5).map(u=>apron(lo-.06,s*u,.004)),.006,8,10)
      // Dark winglet below the lamp breaks the apron into two tones.
      skin(mat,iron,6,span(.5,.98,8),(t,u)=>apron(.2+t*(.2+.1*u),s*u,.004))
    }
    script(g,b.brand,(ctx,text)=>{ctx.font='900 62px Arial';ctx.fillStyle=light?'#15181d':'#f2f4f6';ctx.fillText(text.toUpperCase(),256,64,420)})(
      (u,v)=>apron((maxi?.8:.82)+v*.035,-(.23-u*.46),.004))
    screenOver(k,maxi?.985:.93,-wb+(maxi?.085:.12),maxi?.155:.12,maxi?.36:sport?.13:.2,maxi?.22:.1,maxi?0xa9bac6:0x2a323a)
  }
  // Floor: flat boards, or a raised tunnel on the maxi machines.
  const back=-.5,start=-wb+.42
  mat.form(iron,[[start-.03,.285,.1,.02],[start+.02,.27,.2,.035],[-.62,.27,.205,.035],[back+.04,.3,.17,.05],[back+.1,.33,.08,.03]],.42,22,4)
  body.form(white,[[start-.02,.245,.1,.02],[start+.04,.238,.19,.03],[-.66,.238,.19,.03],[back+.06,.27,.15,.035],[back+.14,.3,.07,.02]],.5,22,4)
  for(const s of sides)for(let i=0;i<7;i++)mat.rod(ink,[s*(maxi?.13:.06),.307,start+.07+i*.045],[s*.19,.305,start+.07+i*.045],.004,.004,6)
  if(maxi||sport)mat.form(iron,[[start-.04,.42,.06,.16],[start+.08,.41,.085,.17],[-.7,.41,.09,.17],[-.56,.47,.11,.16],[-.5,.5,.06,.08]],.6,20,5)

  // Rear bodywork. Creased flanks sweep up to a pointed tail.
  if(classic){
    body.form(white,[[-.55,.5,.05,.12],[-.51,.52,.15,.19],[-.36,.545,.185,.185],[-.12,.56,.2,.165],[.1,.57,.165,.13],[.24,.58,.09,.08],[.28,.585,.02,.02]],.92,30,6,true)
    for(const s of sides){
      body.form(white,[[-.38,.47,.012,.02,s*.17],[-.34,.47,.055,.1,s*.175],[-.14,.465,.08,.145,s*.18],[.06,.47,.065,.12,s*.172],[.19,.485,.012,.02,s*.15]],.95,24,6)
      cast.tube(chrome,[[s*.222,.5,-.33],[s*.262,.49,-.13],[s*.235,.495,.08]],.0045,8,18)
    }
  }else{
    const rise=maxi?.03:.02
    const at=blend([[-.56,.58,.34,.1],[-.44,.66,.36,.165],[-.28,.7,.42,.195],[-.06,.735,.49,.19],[.14,.775+rise,.59,.15],[.3,.82+rise,.7,.09],[maxi?.4:.36,.845+rise,.79,.045]])
    for(const s of sides)skin(body,white,30,[...span(0,.42,6),...span(.47,.75,4),...span(.8,1,4)],(t,u)=>{
      const [z,top,low,w]=at(t)
      // top edge, shoulder crease, hollow flank, lower crease
      const x=u<.42?w*(.72+.28*(u/.42)**.6):u<.8?w*(1-.13*sin((u-.42)/.38*PI*.5)):w*(.87-.5*(u-.8)/.2)
      return [s*x,top+(low-top)*(u<.42?u*.62:.26+(u-.42)*1.276),z]
    },[.42,.8])
    // Dark lower trim and a slim painted blade.
    for(const s of sides){
      k.panel(mat,iron,[[.155,.44,-.5],[.178,.52,-.3],[.17,.6,-.02],[.14,.6,.02],[.15,.44,-.28],[.13,.36,-.48]],s,.04,.006)
      script(g,modelName(b),(ctx,text)=>{ctx.font='italic 900 84px Arial';ctx.fillStyle=light?'#1a1d22':'#f2f4f6';ctx.fillText(text.toUpperCase(),256,66,470)})(
        (u,v)=>{const q=s<0?u:1-u,[z,top,low,w]=at(.34+q*.3);return [s*(w*.985+.007),top+(low-top)*(.6-v*.24),z]})
    }
    mat.form(iron,[[-.5,.62,.09,.05],[-.3,.66,.15,.06],[0,.7,.15,.05],[.2,.77,.1,.04],[.34,.83,.04,.02]],.6,20,4)
  }
  const s0=classic?-.53:-.56
  saddle(k,classic?[[s0,seat-.05,.05,.012],[s0+.07,seat-.035,.12,.04],[-.28,seat-.03,.155,.045],[-.12,seat-.02,.15,.045],[.06,seat-.005,.135,.04],[.16,seat-.005,.06,.014]]:
    [[s0,seat-.075,.04,.012],[s0+.07,seat-.045,.105,.035],[-.32,seat-.03,.165,.042],[-.17,seat-.018,.165,.045],[-.11,seat+.035,.15,.05],[.08,seat+.05,.135,.042],[.2,seat+.06,.06,.016]],hide,classic?4:2)
  // Grab rails, tail lamp, hugger and plate.
  const tz1=classic?.27:maxi?.4:.355,ty1=classic?.6:maxi?.84:.825
  for(const s of sides){
    alloy.tube(classic?chrome:iron,classic?[[s*.1,.7,.08],[s*.12,.755,.22],[0,.765,.3]]:[[s*.14,seat+.0,-.02],[s*.155,seat+.05,.14],[s*.1,seat+.085,.27],[0,seat+.09,.29]],.0095,10,20)
    k.brake.tube(red,classic?[[0,ty1,tz1+.02],[s*.035,ty1,tz1+.012]]:[[0,ty1-.005,tz1+.008],[s*.045,ty1,tz1-.008],[s*.105,ty1-.01,tz1-.11]],classic?.022:.0095,10,14)
    led.cap(amber,[s*.07,ty1-.09,tz1-.02],[s*.125,ty1-.09,tz1-.015],.013,.01,14)
  }
  cast.tube(iron,[[0,ty1-.05,tz1-.06],[0,ty1-.14,tz1+.03],[0,.5,tz1+.07]],.022,10,14)
  plate(g,b,[0,classic?.47:.56,tz1+.085],-.2)
  const guard=markLink(mat,body)
  mudguard(classic?body:mat,classic?white:iron,f,classic?.034:.028,-wb,classic?.085:.072,classic?-1.25:-.85,classic?1.35:1.1,classic?1:.8)
  guard('axle')
  const hug=markLink(mat)
  mudguard(mat,iron,r,.03,0,.078,-.9,.75,.75)
  hug('arm')
  // Swinging power unit: CVT case left, silencer right, twin shocks.
  const unit=markLink(cast,alloy,mat)
  cast.form(b.electric?slate:iron,[[-.47,.33,.03,.05,-.1],[-.43,.32,.045,.085,-.115],[-.25,.31,.045,.08,-.118],[-.06,r+.005,.045,.095,-.118],[.05,r,.04,.075,-.115],[.09,r,.01,.02,-.11]],.72,26,5)
  for(const z of [-.38,-.02])alloy.cap(slate,[-.155,z<-.2?.32:r,z],[-.172,z<-.2?.32:r,z],z<-.2?.045:.062,z<-.2?.04:.055,30)
  for(let i=0;i<6;i++)alloy.rod(slate,[-.163,.29+i*.012,-.3],[-.163,.285+i*.012,-.14],.003,.003,5)
  cast.form(iron,[[-.55,.34,.05,.04],[-.5,.34,.1,.1],[-.34,.34,.1,.11],[-.2,.33,.06,.07]],.55,20,4)
  if(!b.electric){
    mat.form(ink,[[-.2,.44,.03,.03,-.13],[-.16,.45,.045,.06,-.135],[.04,.44,.04,.055,-.135],[.08,.43,.01,.01,-.13]],.5,16,4)
    /** @type {XYZ} */
    const tip=[.165,maxi?.43:.37,.2]
    alloy.tube(slate,[[.07,.29,-.42],[.13,.23,-.36],[.15,.24,-.26]],.019,12,16)
    const outlets=[]
    peashooter(g,k,outlets,1,[.15,.245,-.27],tip,maxi?.06:.05,classic?chrome:iron)
    k.panel(classic?alloy:cast,classic?chrome:slate,[[.205,.33,-.13],[.212,.375,.02],[.212,.345,.09],[.205,.28,-.03]],1,.004,.004)
    plume(g,flames,outlets[0])
  }
  unit('arm')
  shocks(k,[.125,r+.04,.03],[.115,classic?.54:.62,-.07])
  // Wide clear dash behind the screen.
  if(!classic||!/Vespa/.test(name))instruments(g,b,[0,fit.bar+.03,tz-.06],-.95)
  else dashPod(k,[0,ty+.185,tz-.01])
  const tail=k.build(g,paint)
  return {g,wheels,flames,tail,fit,rake:.48}
}
