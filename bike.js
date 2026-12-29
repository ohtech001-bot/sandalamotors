import * as T from 'three'
import {bikes,gear} from './data.js'
import {coachwork} from './coachwork.js'
import {markLink,rigBike} from './graphics.js'
import {suitPanels,sleeve} from './leathers.js'

const {PI,sin,cos,sqrt}=Math
const tau=PI*2, up=new T.Vector3(0,1,0)
const ink=0x0d1016, rubber=0x15171c, black=0x191e27, graphite=0x2b3340
const steel=0x77818d, chrome=0xc9d2dc, gold=0xc48639, snow=0xecf5ff
const sides=[-1,1]
const point=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const offset=([x,y,z],a,b,c)=>[x+a,y+b,z+c]
const pow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p)

// Build indexed geometry in-place. Each surface family is one draw call.
class Surface {
  constructor(simple=false){this.simple=simple}
  xyz=[]
  color=[]
  index=[]
  tint=new T.Color()
  start(c){this.tint.set(c);return this.xyz.length/3}
  vertex(p,lum=1){
    this.xyz.push(...p)
    this.color.push(this.tint.r*lum,this.tint.g*lum,this.tint.b*lum)
  }
  grid(c,rows,columns,fn,wrapRows=false,wrapCols=true){
    const start=this.start(c)
    for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
      this.vertex(fn(i,j))
      if((i===rows-1&&!wrapRows)||(j===columns-1&&!wrapCols))continue
      const a=start+i*columns,b=start+((i+1)%rows)*columns,k=(j+1)%columns
      this.index.push(a+j,b+j,a+k,b+j,b+k,a+k)
    }
  }
  // Stations are [longitudinal Z, height, half-width, half-height].
  shell(c,stations,segments=16,p=.81){
    if(this.simple)segments=Math.min(segments,8)
    this.grid(c,stations.length,segments,(i,j)=>{
      const [z,y,w,h,x=0]=stations[i],a=tau*j/segments
      return [x+w*pow(sin(a),p),y+h*pow(cos(a),p),z]
    })
  }
  // Stations are [height, half-width, half-depth, center Z, center X].
  loft(c,stations,n=16,p=1){
    if(this.simple)n=Math.min(n,8)
    this.grid(c,stations.length,n,(i,j)=>{
      const [y,w,d,z,x=0]=stations[i],a=tau*j/n
      return [x+w*pow(cos(a),p),y,z+d*pow(sin(a),p)]
    })
  }
  oval(c,[x,y,z],w,h,d,n=12){
    if(this.simple)n=Math.min(n,6)
    const levels=n/2
    this.loft(c,Array.from({length:levels+1},(_,i)=>{
      const a=i*PI/levels
      return [y-h*cos(a),w*sin(a),d*sin(a),z,x]
    }),n)
  }
  pipe(c,a,b,r,end=r,n=8){
    if(this.simple)n=Math.min(n,6)
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const rot=new T.Quaternion().setFromUnitVectors(up,v)
    const start=this.start(c),q=new T.Vector3()
    for(let j=0;j<n;j++){
      const t=tau*j/n
      q.set(cos(t),0,sin(t)).applyQuaternion(rot)
      this.vertex(offset(a,q.x*r,q.y*r,q.z*r))
      this.vertex(offset(b,q.x*end,q.y*end,q.z*end))
      const u=start+2*j,w=start+2*((j+1)%n)
      this.index.push(u,u+1,w,w,u+1,w+1)
    }
    for(let j=1;j<n-1;j++){
      const m=start+2*j
      this.index.push(start,m,m+2,start+1,m+3,m+1)
    }
  }
  line(c,path,r,n=6){
    for(let i=1;i<path.length;i++)this.pipe(c,path[i-1],path[i],r,r,n)
  }
  // Freeform convex panel, mirrored on the far side where needed.
  panel(c,points,s=1){
    const k=this.start(c)
    for(const [x,y,z] of points)this.vertex([s*x,y,z])
    for(let i=1;i<points.length-1;i++)this.index.push(k,k+i,k+i+1)
  }
  box(c,[x,y,z],w,h,d){
    const a=x-w/2,b=x+w/2,e=y-h/2,f=y+h/2,u=z-d/2,v=z+d/2
    const a0=[a,e,u],a1=[a,f,u],a2=[a,f,v],a3=[a,e,v],b0=[b,e,u],b1=[b,f,u],b2=[b,f,v],b3=[b,e,v]
    for(const quad of [[a0,a1,a2,a3],[b3,b2,b1,b0],[a0,b0,b1,a1],[a3,a2,b2,b3],[a1,b1,b2,a2],[a0,a3,b3,b0]])this.panel(c,quad)
  }
  build(parent,style='matte'){
    if(this.xyz.length===0)return
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    const common={side:T.DoubleSide,vertexColors:true}
    const gloss=style==='gloss'
    const mat=style==='light'?new T.MeshBasicMaterial({...common,toneMapped:false}):
      new T.MeshStandardMaterial({...common,roughness:gloss?.235:this.atlas?.54:.63,metalness:gloss?.32:.09})
    if(this.atlas){
      geometry.setAttribute('uv',new T.BufferAttribute(this.uv,2))
      const map=this.atlas
      mat.map=map
      if(!gloss)mat.addEventListener('dispose',()=>map.dispose())
    }
    // Broad highlights from the horizon and narrow overhead softboxes.
    if(gloss)mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
        float fres = pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        float band = smoothstep(-.08,.08,ray.y)*(1.-smoothstep(.10,.24,ray.y));
        float strip = smoothstep(.95,.98,abs(dot(ray,normalize(vec3(.25,.96,.12)))));
        outgoingLight += (.045 + .19*fres)*(vec3(.32,.56,1.)*max(ray.y,0.) +
          vec3(.89,.94,1.)*(1.25*band+strip*1.8));
        #include <opaque_fragment>
      `)
    }
    const m=new T.Mesh(geometry,mat)
    if(this.links)m.userData.links=this.links
    m.castShadow=style!=='light'
    parent.add(m)
    return m
  }
}

function makeWheel(parent,z,r,w,accent,knobs,simple,id){
  const m=new Surface(simple),front=z!==0,rim=r*.68,N=simple?24:48
  const radial=(x,a,d)=>[x,sin(a)*d,cos(a)*d]
  function revolve(c,profile){
    m.grid(c,profile.length,N,(i,j)=>radial(profile[i][0],tau*j/N,profile[i][1]),true)
  }
  revolve(rubber,[
    [-.73*w,rim-.008],[-w,r*.868],[-.99*w,r*.927],[-.82*w,r*.966],[-.52*w,r*.989],
    [0,r],[.52*w,r*.989],[.82*w,r*.966],[.99*w,r*.927],[w,r*.868],[.73*w,rim-.008]
  ])
  const edge=w*.84
  revolve(black,[[-edge,rim-.022],[-edge,rim],[edge,rim],[edge,rim-.022]])
  for(const s of sides){
    const q=edge*s
    revolve(accent,[[q+s*.001,rim-.012],[q+s*.001,rim-.005],[q,rim-.005]])
    if(!simple){
      for(let j=0;j<30;j++){
        const a=j*tau/30
        if(knobs){
          const A=radial(s*w*.8,a,r*.971),B=radial(.15*s*w,a-.047,r*.997)
          m.pipe(ink,A,B,.015,.016,5)
        }else{
          m.line(0x252830,[radial(.12*s*w,a,r+.0006),radial(.53*s*w,a+.036,r*.991),radial(.84*s*w,a+.092,r*.966)],.0024,4)
        }
      }
    }
  }
  const spokes=knobs?(simple?12:28):5+id%3
  for(let k=0;k<spokes;k++){
    const a=tau*k/spokes
    if(knobs)m.pipe(steel,radial(k%2?.025:-.025,a-.48,.026),radial(0,a,rim-.016),.002)
    else{
      const split=radial(0,a+.12,.123)
      m.pipe(graphite,radial(0,a,.023),split,.025,.014,5)
      for(const t of [-.12,.37])m.pipe(graphite,split,radial(0,a+t,rim-.013),.015,.009,5)
    }
  }
  m.pipe(steel,[-w,0,0],[w,0,0],.037,.037,12)
  for(const s of sides){
    const x=s*(front?.072:edge+.013),rotor=front?.151:.11
    const rotorTint=!front&&s===-1?0x74604a:steel
    revolve(rotorTint,[[x,rotor-.028],[x,rotor],[x+s*.006,rotor],[x+s*.006,rotor-.028]])
    for(let j=0;j<6;j++){
      const a=tau*j/6
      m.pipe(graphite,[x,0,0],radial(x,a,rotor-.021),.012,.008)
      if(!simple){
        m.pipe(gold,radial(x,a,rotor-.022),radial(x+s*.009,a,rotor-.022),.006,.006,6)
        for(let k=0;k<4;k++){
          const angle=a+k*tau/24,d=rotor-.008-(k%2)*.008
          m.pipe(ink,radial(x+s*.006,angle,d),radial(x+s*.007,angle,d),.004,.004,6)
        }
      }
    }
  }
  const wheel=m.build(parent)
  wheel.position.set(0,r,z)
  wheel.userData.radius=r
  return wheel
}

// Origin is the rear contact patch. The front wheel points along -Z.
export function bike(id,paint,helmet=0,suit=4,options={}){
  const spec=bikes[id],type=spec.type,c=paint||spec.color
  const simple=!!options.simple,sport=type==='رياضية',low=type==='كروزر'
  const dirt=type==='ترابية',adv=type==='مغامرات',tour=type==='سياحية',scoot=type==='سكوتر'
  const trails=dirt||adv,faired=sport||tour||adv||scoot,classic=low||type==='كلاسيكية'
  const bags=spec.build?tour||spec.build==='expedition':adv||tour||low
  if(!simple&&!sport&&!dirt){
    const model=coachwork(spec,c)
    if(options.rider!==false){
      const m=new Surface(),p=new Surface()
      rider({m,p,c,...model.fit,sport,trails,low,scoot,simple,helmet,suit})
      model.rider=riderGroup(model.g,m,p,{...model.fit,c,suit})
    }
    return rigBike(model,model.rake,.572)
  }
  const accent=new T.Color(c),pale=accent.clone().lerp(new T.Color(snow),.31)
  const deep=accent.clone().multiplyScalar(.38)
  const trim=spec.accent||(id%3===2?gold:snow)
  const g=new T.Group(),m=new Surface(simple),p=new Surface(simple),led=new Surface(simple),brake=new Surface(simple)
  const front=spec.wheelbase?-spec.wheelbase:low?-1.69:trails?-1.50:scoot?-1.34:-1.417-.006*(id%5)
  const r=scoot?.255:dirt?.333:.316,f=trails?.35:r-.008
  const wheels=[
    makeWheel(g,0,r,trails?.074:scoot?.07:.096+.001*spec.power,c,trails,simple,id),
    makeWheel(g,front,f,trails?.054:.065,c,trails,simple,id)
  ]
  const seat=low?.684:trails?.912:scoot?.758:.815
  const bar=low?1.115:trails?1.205:sport?.987:1.098
  const gripZ=low?-1.042:sport?-1.117:-1.084
  const axle=[0,f,front],head=[0,bar+.032,front+(low?.488:.28)]
  for(const s of sides){
    const L=offset(axle,.101*s,0,0),H=offset(head,.101*s,0,0)
    const link=markLink(p,m)
    const fork=(c,a,b,r)=>p.pipe(c,point(L,H,a),point(L,H,b),r,r,12)
    fork(chrome,0,.61,.021)
    link('fork',f+.17,f+.39)
    fork(graphite,.028,.052,.035)
    p.pipe(steel,offset(axle,.07*s,0,0),offset(axle,.13*s,0,0),.036,.033,10)
    p.pipe(chrome,offset(axle,.13*s,0,0),offset(axle,.137*s,0,0),.019,.019,6)
    const caliper=[s*.091,f+.049,front+.127]
    p.oval(0xc3955f,caliper,.028,.064,.031,8)
    m.pipe(ink,caliper,point(L,H,.43),.008)
    link('axle')
    fork(classic?steel:gold,.45,1,.03)
    for(const t of [.46,.49,.84,.96])fork(graphite,t-.012,t+.012,.035)
    const swing=markLink(p)
    const A=[.126*s,r,0],B=[.119*s,.465,-.647]
    p.pipe(graphite,A,B,.031,.063,6)
    p.pipe(steel,offset(A,.032*s,0,0),offset(B,.052*s,.02,0),.008)
    p.pipe(steel,A,offset(A,.04*s,0,0),.028,.025,8)
    swing('arm')
    m.pipe(black,[.134*s,.392,-.598],[.162*s,seat+.035,-.988],.057,.043)
    p.pipe(classic?chrome:graphite,[.136*s,.471,-.615],[.113*s,seat-.06,-.198],.024,.016)
    p.pipe(graphite,[.147*s,.436,-.612],[.157*s,.825,-1.135],.036,.053)
    m.pipe(ink,[.147*s,.657,-.617],[.086*s,seat+.04,.067],.023,.016)
    if(!simple){
      const hose=[[s*.097,f+.103,front+.041],[s*.14,bar-.2,-1.11],[s*.15,bar+.016,-1.142]]
      const hoseTravel=markLink(m)
      m.line(rubber,hose,.006)
      hoseTravel('fork',f+.11,bar-.16)
      for(let k=0;k<3;k++)p.pipe(chrome,[s*.16,.446+k*.053,-.513],[s*.183,.446+k*.053,-.513],.007)
    }
  }
  const chainX=-.102
  const chain=markLink(m)
  for(const s of sides)m.pipe(steel,[chainX,r+.108*s,0],[chainX,.471+.05*s,-.58],.008)
  m.pipe(black,[-.11,r+.151,-.054],[-.11,.564,-.571],.013)
  chain('arm')
  const shock=markLink(p)
  p.pipe(chrome,[0,.441,-.413],[0,.785,-.647],.026)
  for(let i=0;i<9;i++)p.pipe(gold,[0,.491+i*.028,-.443-i*.018],[0,.505+i*.028,-.452-i*.018],.049)
  shock('shock',.441,.785)
  m.pipe(graphite,[-.18,.449,-.782],[.18,.449,-.782],.165,.165,16)
  for(const s of sides){
    const A=[.17*s,.421,-.785],B=offset(A,.038*s,0,0)
    p.pipe(0x504943,A,B,.133,.115,18)
    p.pipe(graphite,B,offset(B,.012*s,0,0),.071,.068,16)
    for(let i=0;i<8;i++){
      const a=i*tau/8,v=offset(B,0,sin(a)*.1,cos(a)*.1)
      p.pipe(chrome,v,offset(v,.006*s,0,0),.0064)
    }
  }
  m.box(graphite,[0,.583,-.891],.36,.26,.319)
  if(spec.build==='volt'){
    m.box(graphite,[0,.507,-.898],.36,.453,.385)
    for(const s of sides)for(let k=0;k<7;k++)p.box(k===5?trim:steel,[s*.185,.33+k*.06,-.908],.014,.013,.344)
  }else if(!faired){
    for(const s of sides){
      const A=[0,.417,-.813],B=[0,.679,-.819+.15*s]
      m.pipe(black,A,B,.137,.166,8)
      for(let i=3;i<8;i++)p.pipe(steel,point(A,B,i/8),point(A,B,i/8+.035),.175,.175,8)
      const x=.178*s
      m.box(black,[x,.566,-.827],.057,.177,.25)
      for(let j=0;j<6;j++)p.box(steel,[x,.493+j*.03,-.827],.062,.011,.257)
      p.line(classic?chrome:graphite,[[x,.684,-1.026],[x,.315,-1.049],[x,.207,-.908],[x,.214,-.573]],.017)
    }
  }
  if(!spec.electric)for(let i=0;i<(simple?2:4);i++){
    const x=(i-(simple?.5:1.5))*.074
    p.line(0x8b715d,[[x,.581,-1.01],[x,.52,-1.11],[x,.277,-1.04],[x*.68,.205,-.937],[x*.45,.206,-.58]],.028,8)
  }
  // Upswept exhausts, carbon heat shields, titanium caps and hollow outlets.
  const flames=[]
  if(!spec.electric)for(const s of sides){
    const tip=[s*.245,bags?.404:.63,.19],base=[s*.215,bags?.241:.464,-.308]
    p.line(steel,[[s*.054,.21,-.59],[s*.126,.224,-.494],[s*.176,bags?.232:.296,-.426],base],.037)
    const section=(c,a,b,x,y=x)=>p.pipe(c,point(base,tip,a),point(base,tip,b),x,y,12)
    section(steel,0,.125,.044,.068)
    section(low?chrome:graphite,.125,.86,.07,.077)
    section(chrome,.163,.208,.074)
    section(chrome,.77,.803,.078)
    section(steel,.86,.963,.077,.065)
    section(0x43405b,.963,1,.065,.065)
    section(ink,1,1.006,.055)
    m.pipe(ink,point(base,tip,1.006),point(base,tip,1.01),.049,.049,16)
    const flame=new T.Mesh(new T.ConeGeometry(.058,1,12),new T.MeshBasicMaterial({color:0xff8226,transparent:true,opacity:.92,toneMapped:false,blending:T.AdditiveBlending,depthWrite:false}))
    flame.userData.origin=new T.Vector3(...tip)
    flame.position.copy(flame.userData.origin)
    flame.rotation.x=1.27;flame.visible=false
    g.add(flame);flames.push(flame)
  }

  // Rear cowl, stepped saddle, split tail light and rear hugger.
  const tailY=low?.74:sport?.991:seat+.124
  const tailZ=low?.294:trails?.321:.224
  const midY=seat+.022
  m.shell(black,[[-.829,seat-.081,.12,.05],[-.491,seat-.064,.149,.072],[-.134,tailY-.113,.151,.074],[tailZ,tailY-.015,.041,.012]])
  p.shell(c,[[-.512,seat-.043,.132,.022],[-.276,midY,.16,.039],[-.09,tailY-.049,.172,.062],[tailZ-.09,tailY-.011,.125,.046],[tailZ,tailY,.087,.024],[tailZ+.006,tailY,.006,.003]],12,.61)
  m.shell(ink,[[-.79,seat+.023,.091,.009],[-.685,seat-.001,.159,.03],[-.474,seat,.163,.031],[-.339,seat+.019,.155,.038],[-.231,midY+.046,.147,.029],[-.198,midY+.05,.138,.009]])
  m.shell(rubber,[[-.229,midY+.055,.135,.013],[-.09,tailY+.006,.146,.019],[tailZ-.066,tailY+.03,.081,.018],[tailZ-.018,tailY+.024,.028,.007]])
  for(const s of sides){
    const a=[0,tailY-.014,tailZ+.011],b=[s*.084,tailY+.004,tailZ+.004],d=[s*.135,tailY+.019,tailZ-.09]
    p.line(0x84040b,[a,b,d],.022)
    brake.line(0xff1829,[offset(a,0,.001,.016),offset(b,.012*s,0,.013),offset(d,.011*s,.008,.007)],.013)
    p.line(trim,[[s*.152,midY-.01,-.289],[s*.17,tailY-.069,-.088],[s*.143,tailY-.037,tailZ-.107]],.006)
    m.pipe(ink,[s*.073,tailY-.051,tailZ-.07],[s*.196,tailY-.055,tailZ-.008],.009)
    led.oval(0xff8111,[s*.198,tailY-.054,tailZ-.007],.031,.011,.014,8)
  }
  const rearGuard=markLink(m)
  m.shell(graphite,[[-.306,.494,.106,.01],[-.22,.592,.117,.017],[-.135,.66,.123,.016],[-.016,.69,.124,.013],[.04,.69,.097,.004]],8)
  rearGuard('arm')
  // Keep the identifying shapes in distant racers without extra draw calls.
  if(spec.build==='maxi'){
    m.box(graphite,[0,tailY+.143,.145],.459,.192,.293)
    p.box(c,[0,tailY+.251,.145],.464,.05,.294)
    p.box(trim,[0,tailY+.16,.293],.343,.016,.012)
  }
  if(spec.build==='cruiser'){
    for(const s of sides)p.line(chrome,[[s*.122,tailY-.06,0],[s*.131,tailY+.218,.212],[0,tailY+.254,.235]],.014)
    m.box(ink,[0,tailY+.173,.192],.249,.114,.055)
  }
  if(spec.build==='phantom')for(const s of sides)p.line(trim,[[s*.195,.766,-1.333],[s*.316,.747,-1.273],[s*.317,.783,-1.246]],.016)
  if(bags)for(const s of sides){
    const x=.263*s
    m.box(black,[x,.67,-.067],.192,.334,.496)
    p.shell(low?deep:c,[[-.345,.759,.043,.042,x],[-.297,.79,.107,.058,x],[.156,.79,.107,.058,x],[.203,.75,.046,.039,x]],8,.44)
    p.box(chrome,[x,.766,.186],.151,.014,.013)
    m.box(graphite,[x+s*.097,.653,-.066],.009,.158,.381)
    p.box(chrome,[x+s*.103,.735,-.066],.012,.011,.382)
    p.box(0x980e0e,[x,.666,.189],.132,.039,.018)
  }
  // Tank and cheek panels. The sportbike fairing sweeps over the radiator
  // and narrows into separate lower blades around the front wheel.
  if(!scoot){
    const h=trails?.953:classic?.84:.895,w=dirt?.155:.23+.002*spec.power
    p.shell(c,[[-1.233,h-.026,.108,.061],[-1.136,h+.012,w*.852,.134],[-1,h+.025,w,.17],[-.86,h+.003,w*.918,.16],[-.713,h-.029,w*.636,.105],[-.665,h-.037,.073,.034]],20,classic?1:.8)
    p.pipe(steel,[0,h+.19,-1],[0,h+.198,-1],.055,.055,16)
    p.pipe(ink,[0,h+.198,-1],[0,h+.2,-1],.04,.04,16)
    for(const s of sides){
      const x=s*w
      p.line(pale,[[x*.94,h+.091,-1.095],[x*.978,h+.104,-1],[x*.896,h+.089,-.86],[x*.571,h+.054,-.724]],.006)
      p.pipe(trim,[x*.953,h+.045,-1.004],[x*1.011,h+.045,-1.004],.032,.03,16)
      p.pipe(ink,[x*1.011,h+.045,-1.004],[x*1.02,h+.045,-1.004],.021,.021,12)
    }
  }else{
    p.shell(c,[[-1.267,.549,.106,.106],[-1.108,.59,.196,.355],[-.989,.548,.181,.302],[-.811,.331,.169,.043],[-.526,.355,.145,.08]])
    m.box(black,[0,.357,-.784],.407,.046,.453)
  }
  if(sport||tour||adv){
    const w=adv?.265:.249
    p.shell(deep,[[-1.16,.535,.18,.155],[-1.053,.462,.218,.273],[-.822,.346,.216,.169],[-.552,.26,.157,.048],[-.375,.238,.061,.008]],12,.55)
    for(const s of sides){
      const h=bar-.06
      const v=[[.158,h,-1.531],[w-.02,h+.037,-1.34],[w+.011,h+.008,-1.109],[w+.026,.81,-.954],[.244,.588,-.877],[.224,.464,-1.04],[.186,.643,-1.154]]
      for(let j=0;j<v.length;j++)p.panel(j===2?deep:c,[[w+.032,.814,-1.103],v[j],v[(j+1)%v.length]],s)
      p.panel(c,[[.235,.46,-1.074],[.186,.224,-1.012],[.159,.216,-.524],[.236,.356,-.79]],s)
      p.panel(ink,[[.284,.806,-1.123],[.288,.774,-.977],[.261,.655,-.906],[.254,.607,-.977]],s)
      p.panel(trim,[[.285,h-.067,-1.154],[.28,h-.065,-1.073],[.28,.806,-.94],[.25,.708,-.884]],s)
      p.panel(pale,[[.268,.755,-1.113],[.24,.464,-1.056],[.224,.374,-.914]],s)
      p.line(trim,[[s*.224,.32,-1.081],[s*.238,.303,-.941],[s*.184,.234,-.602]],.009)
      if(id%2===0)p.panel(black,[[.208,h-.069,-1.352],[.321,h-.044,-1.301],[.282,h-.073,-1.177],[.213,h-.081,-1.179]],s)
    }
  }
  const nose=front-.153
  if(faired||dirt){
    const y=bar-.056
    p.shell(c,[[nose,y,.062,.025],[nose+.082,y+.009,.168,.074],[nose+.24,y+.049,.233,.095],[-1.208,y+.038,.219,.12],[-1.18,y+.022,.117,.049]],14,.712)
    const H=tour||adv?.401:dirt?.195:.248
    p.shell(dirt?snow:0x172736,[[nose+.032,y+.037,.076,.011],[nose+.171,y+.092,.14,.046],[-1.265,y+H*.717,.147,.041],[-1.204,y+H,.133,.013],[-1.196,y+H,.126,.004]])
    for(const s of sides){
      const a=[s*.032,y+.013,nose-.004],b=[s*.146,y+.051,nose+.043],d=[s*.21,y+.103,nose+.146]
      p.line(ink,[a,b,d],.028)
      led.line(0xdafaff,[offset(a,0,.008,-.026),offset(b,s*.009,.009,-.024),offset(d,s*.007,.009,-.02)],.011,8)
      led.oval(snow,[s*.084,y-.009,nose],.032,.028,.031,10)
      p.line(graphite,[[s*.053,y+.029,nose-.02],[s*.161,y+.103,nose+.162],[s*.138,y+H,-1.198]],.009)
    }
  }else{
    const z=front+(low?.218:.036)
    for(const s of sides)p.pipe(steel,[s*.1,bar-.089,z+.072],[s*.1,bar-.1,head[2]-.054],.017)
    m.pipe(ink,[0,bar-.088,z+.153],[0,bar-.088,z],.088,.123,16)
    p.pipe(chrome,[0,bar-.088,z],[0,bar-.088,z-.017],.126,.118,20)
    led.pipe(0xffefcd,[0,bar-.088,z-.017],[0,bar-.088,z-.022],.101,.101,20)
  }
  const mud=f*2+(trails?.175:.032)
  const frontGuard=markLink(p)
  p.shell(c,[[front-.273,mud-.036,.056,.005],[front-.194,mud-.013,.083,.024],[front-.084,mud,.093,.027],[front+.065,mud,.088,.023],[front+.217,mud-.076,.08,.019],[front+.24,mud-.094,.064,.007]],12)
  if(!trails)frontGuard('axle')
  p.pipe(graphite,[-.127,bar,-1.16],[.127,bar,-1.16],.022)
  m.box(ink,[0,bar+.047,-1.206],.195,.088,.06)
  led.box(0x66c5ed,[0,bar+.054,-1.174],.123,.036,.008)
  const reach=low?.394:trails?.38:.332
  for(const s of sides){
    const grip=[s*reach,bar,gripZ]
    m.pipe(steel,[0,bar-.034,-1.16],grip,.019)
    m.pipe(rubber,offset(grip,-s*.057,0,0),offset(grip,s*.051,0,0),.026)
    p.pipe(chrome,offset(grip,-s*.069,0,-.072),offset(grip,s*.062,0,-.057),.007)
    const mirror=[s*(reach+.048),bar+.172,-1.295]
    const mount=faired||dirt?[s*.185,bar+.043,-1.314]:point([0,bar-.034,-1.16],grip,.723)
    p.line(black,[mount,offset(mirror,-s*.043,0,0),mirror],.014)
    p.oval(black,mirror,.081,.042,.034,10)
    p.oval(0x7990a3,offset(mirror,0,0,.016),.066,.03,.026,10)
  }
  let pilot
  if(options.rider!==false){
    const shell=new Surface(simple),fabric=new Surface(simple)
    rider({m:fabric,p:shell,c,seat,bar,gripZ,reach,sport,trails,low,scoot,simple,helmet,suit})
    pilot=riderGroup(g,fabric,shell,{seat,bar,gripZ,reach,c,suit})
  }
  m.build(g);p.build(g,'gloss');led.build(g,'light')
  const tail=brake.build(g,'light')
  return rigBike({g,wheels,flames,tail,rider:pilot},(head[2]-front)/(head[1]-f),.647)
}

// The rider's hands and hips are constrained by the handlebar and saddle
// positions. A longer reach puts the shoulders forward in a racing tuck.
export function attachRider(g,c,helmet,suit,{seat=.8,bar=.94,gripZ=-1.17,reach=.326,hipZ,peg,trails=false}={}){
  const m=new Surface(),p=new Surface()
  rider({m,p,c,seat,bar,gripZ,reach,hipZ,peg,sport:!trails,trails,low:false,scoot:false,simple:false,helmet,suit})
  return riderGroup(g,m,p,{seat,bar,gripZ,reach,c,suit})
}
function riderGroup(g,m,p,fit){
  const mount=new T.Group(),body=new T.Group()
  mount.position.y=fit.seat
  body.position.y=-fit.seat
  mount.userData.fit=fit;mount.userData.joints=m.joints
  mount.add(body);g.add(mount)
  m.build(body);p.build(body,'gloss')
  return mount
}
// First person uses the real tank, screen and handlebars of the selected
// model. Keep only the forearms in front of the eye to avoid clipping the head.
export function helmetEye(model,enabled){
  if(!model.rider)return
  model.rider.visible=!enabled
  if(model.arms)model.arms.visible=enabled
  if(!enabled)return
  const {bar,gripZ,reach,c,suit}=model.rider.userData.fit
  if(!model.arms){
    const arms=new Surface()
    for(const side of sides){
      const hand=[side*reach,bar+.015,gripZ],elbow=offset(hand,side*.087,.013,.4)
      arms.pipe(gear[suit][1],hand,elbow,.039,.083,18)
      arms.pipe(ink,hand,point(hand,elbow,.39),.053,.067,16)
      arms.pipe(c,point(hand,elbow,.34),point(hand,elbow,.41),.067,.069,16)
      arms.oval(black,hand,.071,.056,.073,18)
      for(let i=-2;i<=2;i++){
        arms.oval(rubber,offset(hand,.024*i,.006,-.045),.013,.039,.032)
        arms.oval(graphite,offset(hand,.024*i,.045,-.017),.011,.013,.024)
      }
    }
    model.arms=arms.build(model.g)
    model.arms.castShadow=false
    model.eye=new T.Vector3()
  }
  return model.g.localToWorld(model.eye.set(0,bar+.48,gripZ+.56))
}
// Intersect the two limb-length spheres. Project the bend direction into
// their common plane so elbow and knee angles follow each frame's controls.
function bend(a,b,upper,lower,pole){
  const axis=new T.Vector3(...b).sub(new T.Vector3(...a))
  const d=axis.length()
  axis.normalize()
  const u=(upper*upper-lower*lower+d*d)/(2*d)
  const normal=new T.Vector3(...pole)
  normal.addScaledVector(axis,-normal.dot(axis)).normalize()
  return new T.Vector3(...a).addScaledVector(axis,u)
    .addScaledVector(normal,sqrt(Math.max(0,upper*upper-u*u))).toArray()
}

function boot(m,p,[x,y,z],s,c){
  // A flattened sole rests on the peg. The leather toe slopes forward to
  // the gear selector, with the ankle guard and slider on the outside.
  const stations=[[-.209,-.05,.012,.006],[-.196,-.05,.046,.024],
    [-.152,-.043,.054,.032],[-.103,-.033,.053,.041],[-.028,-.011,.056,.059],
    [.035,-.012,.056,.06],[.065,-.022,.044,.042],[.073,-.029,.009,.012]]
  const last=stations.map(([d,h,w,r])=>[z+d,y+h,w,r,x-s*d*.064])
  m.shell(black,last,12,.72)
  m.shell(ink,last.map(([q,,w,,u])=>[q,y-.065+(q-z)*.055,w*1.04,.009,u]),10,.5)
  p.oval(graphite,[x+s*.052,y+.008,z+.002],.014,.028,.031,10)
  p.oval(steel,[x+s*.066,y+.008,z+.002],.004,.01,.01,8)
  m.line(c,[[x+s*.061,y-.021,z-.084],[x+s*.054,y-.032,z+.043],
    [x+s*.035,y-.033,z+.065],[x-s*.029,y-.032,z+.066]],.006)
  p.pipe(steel,[x+s*.052,y-.045,z-.191],[x+s*.062,y-.049,z-.141],.008)
}

function armor(p,center,s,color){
  // Offset the outer cap from its gasket to avoid the intersecting
  // spheres and bright rectangular edges of the old shoulder protectors.
  const [x,y,z]=center
  const rows=[[-.034,.058,.08,ink],[-.012,.08,.105,black],[.011,.083,.109,graphite],
    [.019,.082,.106,color],[.026,.079,.103,snow],[.034,.078,.1,black],
    [.054,.071,.094,graphite],[.07,.052,.068,graphite],[.077,.003,.005,black]]
  for(let i=1;i<rows.length;i++){
    p.grid(rows[i][3],2,16,(k,j)=>{
      const [h,w,d]=rows[i-1+k],t=j*tau/16
      return [x+s*(.034+w*cos(t)+h*.2),y+h-w*cos(t)*.19,z+d*sin(t)]
    })
  }
  for(let i=-1;i<=1;i++){
    const a=offset(center,.096*s,.037,i*.022)
    p.pipe(ink,a,offset(a,.008*s,-.016,-.007),.004)
  }
}

function rider({m,p,c,seat,bar,gripZ,reach,sport,trails,low,scoot,simple,helmet,suit,hipZ=low?-.398:-.46,peg}){
  const coat=gear[suit][1],shell=gear[helmet][1]
  const forward=sport?(bar<seat+.06?.367:.314):trails?.197:low?.16:scoot?.133:.213
  const shoulderZ=hipZ-forward
  const Y=seat+.094,neck=Y+sqrt(.535**2-forward**2)
  const spine=t=>[0,Y+t*(neck-Y),hipZ-t*forward+.036*sin(PI*t)]
  const body=(t,w,d)=>[spine(t)[1],w,d,spine(t)[2]]
  m.loft(black,[[seat-.013,.09,.086,hipZ],[seat,.16,.118,hipZ],[seat+.031,.182,.136,hipZ],
    body(.04,.195,.15),body(.199,.186,.147),body(.325,.15,.13)],16,.855)
  if(simple)m.loft(coat,[body(.148,.179,.132),body(.28,.163,.153),body(.601,.202,.168),body(.871,.233,.168),body(1,.19,.151),body(1.083,.094,.097)],16,.902)
  m.pipe(ink,spine(.938),offset(spine(1),0,.143,-.082),.081,.074,12)
  if(!simple)m.loft(ink,[body(.974,.124,.122),body(1.038,.127,.121),body(1.105,.093,.096)],20)
  const back=(t,x,d)=>offset(spine(t),x,0,d)
  if(simple)m.pipe(black,back(.319,0,.095),back(.941,0,.112),.088,.114,12)
  m.oval(ink,back(.971,0,.054),.142,.071,.141,14)
  for(const s of sides){
    const a=(t,x,d)=>back(t,x*s,d)
    if(simple){
      m.line(c,[a(.238,.126,.114),a(.573,.137,.14),a(.869,.165,.142),a(1,.104,.139)],.019)
      m.line(snow,[a(.286,.104,.125),a(.627,.115,.157),a(.891,.138,.157)],.006)
      m.pipe(snow,a(.801,.003,.274),a(.946,.078,.219),.011)
      m.pipe(c,a(.735,.001,.272),a(.836,.078,.237),.013)
    }
    const hip=[s*.125,Y+.009,hipZ]
    const heel=peg?[s*peg[0],peg[1]+.076,peg[2]+.078]:
      [s*(scoot?.19:.221),Y-(low?.424:.466),low?-.969:scoot?-.886:-.498]
    const knee=bend(hip,heel,.433,.418,[s*(scoot?.09:trails?.15:.217),0,-1])
    const toe=offset(heel,s*.012,-.035,-.164)
    if(simple){
      m.pipe(coat,hip,knee,.113,.081,12)
      m.oval(coat,hip,.114,.097,.107)
    }else{
      sleeve(m,hip,knee,[[-.219,.022,.036],[-.15,.068,.078,black],[.02,.095,.106,coat],
        [.21,.101,.11,coat],[.48,.094,.102,coat],[.71,.084,.091,coat],[1,.076,.079,black]])
      m.oval(black,offset(hip,-s*.018,-.02,.024),.096,.09,.102)
    }
    m.oval(black,knee,.086,.096,.088)
    m.pipe(black,knee,heel,.079,.056,12)
    if(simple){
      m.pipe(rubber,point(heel,knee,.679),heel,.077,.061,10)
      m.pipe(c,point(heel,knee,.565),point(heel,knee,.637),.08,.08,10)
    }else{
      sleeve(m,heel,knee,[[-.1,.056,.053],[.047,.061,.077,ink],[.116,.067,.073,graphite],
       [.207,.064,.063,black],[.37,.064,.067,rubber],[.54,.078,.083,graphite],
       [.603,.08,.087,c],[.628,.079,.084,snow],[.69,.077,.082,ink],[.715,.069,.075,black]])
      for(let i=0;i<3;i++){
        const d=point(heel,knee,.2+i*.064)
        m.pipe(graphite,offset(d,-.038,0,.055),offset(d,.038,0,.055),.0065)
      }
      p.oval(black,offset(point(heel,knee,.48),.04*s,0,.04),.029,.068,.042)
      m.pipe(snow,offset(heel,-.035,-.017,.067),offset(heel,.035,-.017,.067),.006)
    }
    p.oval(graphite,offset(knee,s*.067,.005,-.029),.041,.071,.068)
    p.oval(black,offset(knee,s*.084,.004,-.023),.031,.059,.055)
    p.oval(c,offset(knee,s*.103,.004,-.021),.015,.04,.037)
    if(simple){
      m.pipe(c,offset(hip,s*.1,0,.012),offset(knee,s*.068,.03,.012),.021,.014)
      m.pipe(rubber,heel,toe,.062,.051,10)
      m.pipe(ink,offset(heel,0,-.054,.023),offset(toe,0,-.035,-.022),.039,.041)
      m.oval(black,toe,.057,.053,.071)
    }else{
      const thigh=(t,x,y,z)=>offset(point(hip,knee,t),s*x,y,z)
      m.line(c,[thigh(.04,.086,.039,.01),thigh(.25,.098,.025,.001),
        thigh(.54,.092,.024,0),thigh(.8,.079,.045,0)],.011)
      m.line(snow,[thigh(.18,.1,.012,.004),thigh(.54,.094,.008,0),thigh(.68,.089,.018,0)],.004)
      boot(m,p,heel,s,c)
    }
    if(!peg)p.pipe(steel,[s*.134,heel[1]-.081,heel[2]-.078],offset(heel,.06*s,-.081,-.078),.013)
    const shoulder=a(.896,.19,-.009)
    const wrist=[s*reach,bar,gripZ]
    const elbow=bend(shoulder,wrist,.308,.303,[s*(trails?.61:.34),-.89,.69])
    // Rest pose for the optional skeleton in pro/rider.js.
    ;(m.joints??={hips:[0,Y,hipZ],neck:spine(1),sides:[]}).sides.push({s,hip,knee,heel,shoulder,elbow,wrist})
    if(simple){
      m.pipe(coat,shoulder,elbow,.092,.066,12)
      m.oval(coat,shoulder,.1,.094,.104)
      p.oval(graphite,offset(shoulder,s*.034,.026,.017),.082,.076,.099)
      p.oval(c,offset(shoulder,s*.055,.039,.021),.071,.065,.089)
    }else{
      m.oval(coat,offset(shoulder,-s*.022,.003,.005),.106,.078,.094)
      sleeve(m,shoulder,elbow,[[-.12,.067,.063],[.056,.087,.098,coat],[.218,.089,.094,c],
        [.27,.086,.091,snow],[.35,.083,.089,black],[.58,.081,.084,coat],
        [.744,.073,.077,coat],[.803,.072,.075,c],[1,.064,.067,black]])
      armor(p,offset(shoulder,0,.018,0),s,c)
    }
    if(simple)m.pipe(coat,elbow,wrist,.069,.045,12)
    else sleeve(m,elbow,wrist,[[0,.06,.06],[.15,.067,.072,coat],[.265,.064,.074,coat],
      [.423,.059,.064,coat],[.455,.057,.063,snow],[.474,.06,.066,c],[.531,.058,.059,ink],
      [.577,.055,.059,graphite],[.739,.048,.052,black],[.77,.05,.052,c],[.86,.046,.049,ink],[1,.04,.043,black]])
    m.oval(ink,elbow,.066,.069,.073)
    p.oval(graphite,offset(elbow,s*.031,0,.026),.049,.052,.057)
    if(simple)m.pipe(c,offset(shoulder,s*.078,.029,.038),offset(elbow,s*.049,.012,.035),.021,.015)
    if(simple){
      m.pipe(ink,point(elbow,wrist,.531),wrist,.068,.049,10)
      m.pipe(c,point(elbow,wrist,.557),point(elbow,wrist,.679),.069,.061)
    }
    m.oval(black,offset(wrist,0,.016,0),.053,.041,.054)
    if(!simple)for(let k=0;k<4;k++){
      const finger=offset(wrist,s*(k-1.5)*.022,.013,-.026)
      m.oval(ink,finger,.012,.035,.029,8)
      p.oval(graphite,offset(finger,0,.036,.012),.011,.011,.02,8)
    }
  }
  const y=neck+.187,z=shoulderZ-(sport?.115:.081)
  const n=simple?12:22
  const levels=[
    [-.144,.104,.145,-.04],[-.124,.129,.165,-.031],[-.103,.137,.173,-.024],[-.05,.153,.17,-.003],
    [.031,.157,.175,0],[.096,.147,.158,.003],[.135,.119,.129,.008],[.159,.076,.083,.013],
    [.168,.039,.044,.016],[.17,.001,.001,.016]
  ]
  if(simple)p.loft(shell,levels.map(([h,x,d,q])=>[y+h,x,d,z+q]),n,.908)
  const visor=(t,v)=>{
    const b=v*1.4,r=1-t*t*.071
    return [sin(b)*.164*r,y+.018+.063*t+.012*cos(b),z-.19*cos(b)*r-.006]
  }
  if(simple)p.grid(0x132534,6,n,(i,j)=>visor(i*.4-1,j*2/(n-1)-1),false,false)
  else{
    // Mirror coating, with a cooler brow and bronze lower edge.
    const colors=[0x2c1611,0x804028,0x995c27,0x583821,0x19293b,0x27516c,0x487d93,0x1d435c,0x142637]
    const base=p.color.length
    p.grid(0,colors.length,n,(i,j)=>visor(i/4-1,j*2/(n-1)-1),false,false)
    const tint=new T.Color()
    colors.forEach((color,i)=>{
      for(let j=0;j<n;j++)tint.set(color).multiplyScalar(.5+.5*sin(PI*j/(n-1)))
        .toArray(p.color,base+3*(i*n+j))
    })
  }
  const arc=(t,col,w)=>p.line(col,Array.from({length:13},(_,j)=>visor(t,j/6-1)),w)
  arc(1,ink,.007);arc(-1,ink,.007)
  if(!simple)arc(.88,steel,.002)
  for(const s of sides){
    const bolt=[s*.155,y+.012,z-.019]
    p.pipe(black,bolt,offset(bolt,s*.01,0,0),.025,.025,10)
    p.pipe(steel,offset(bolt,s*.01,0,0),offset(bolt,s*.012,0,0),.014,.014,8)
    const stripe=(x,h,d)=>[s*x,y+h,z+d]
    if(!simple){
      p.shell(shell,[[z+.042,y+.104,.024,.018,s*.123],[z+.122,y+.093,.029,.016,s*.096],
        [z+.164,y+.087,.045,.013,s*.063],[z+.186,y+.085,.053,.004,s*.052]],10,.56)
      p.line(black,[stripe(.126,.065,.093),stripe(.091,.064,.148),stripe(.007,.065,.175)],.008)
      p.line(ink,[stripe(.072,.126,-.109),stripe(.061,.151,-.069),stripe(.056,.156,-.025)],.006)
      p.line(ink,[stripe(.133,-.076,.083),stripe(.09,-.083,.135),stripe(.017,-.087,.158)],.005)
      continue
    }
    p.line(c,[stripe(.139,-.064,.091),stripe(.09,-.086,.138),stripe(.013,-.1,.15)],.011)
    p.line(snow,[stripe(.132,-.079,.087),stripe(.083,-.101,.131),stripe(.017,-.119,.141)],.004)
    p.line(c,[stripe(.061,.101,-.153),stripe(.058,.162,-.056),stripe(.052,.17,.03),stripe(.049,.137,.129),stripe(.038,.079,.176)],.011)
    p.line(graphite,[stripe(.134,.068,.103),stripe(.103,.045,.155),stripe(.016,.037,.185)],.015)
  }
  p.box(black,[0,y-.107,z-.192],.083,.031,.018)
  if(!simple){
    p.loft(rubber,[[y-.15,.086,.121,z-.031],[y-.146,.108,.148,z-.041],
      [y-.138,.114,.155,z-.038],[y-.133,.107,.149,z-.032]],24,.92)
    for(let k=-1;k<=1;k++)p.box(ink,[0,y-.107+k*.008,z-.203],.068-Math.abs(k)*.019,.005,.005)
  }
  if(simple)p.box(steel,[0,y+.002,z+.184],.069,.024,.009)
  else suitPanels(m,p,c,shell,coat,spine,levels,y,z)
}
