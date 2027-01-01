import * as T from 'three'

// The Sandala rider on foot. One continuous skin is bent by the same joints
// that the walking and dismount poses already solve, so a knee, an elbow or a
// shoulder folds like cloth instead of two parts sliding over each other.
const {sin,cos,abs,exp,sqrt,max,min,PI,sign}=Math
export const jacket=0x4c5342,rib=0x2b3029,hoodie=0x8e8c84,jeans=0x2b394f,skinTone=0xb98160,accent=0xe08a35
const hairInk=0x17110e,leather=0xe9e5dc
const ramp=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const bump=(x,y)=>exp(-x*x-y*y)
const tint=hex=>new T.Color(hex)
const mixed=(a,b,t)=>[a.r+(b.r-a.r)*t,a.g+(b.g-a.g)*t,a.b+(b.b-a.b)*t]
// Cloth families share one material. The shader picks weave and sheen.
const SKIN=0,DENIM=1,KNIT=2,SHELL=3,SHOE=4,HAIR=5,EYE=6

// Smooth curve through measured rows [height, …values].
function profile(rows){
 const slope=rows.map((r,i)=>{
   const a=rows[max(0,i-1)],b=rows[min(rows.length-1,i+1)]
   return r.map((_,k)=>(b[k]-a[k])/(b[0]-a[0]||1))
 })
 return y=>{
   let i=0
   while(i<rows.length-2&&y>rows[i+1][0])i++
   const a=rows[i],b=rows[i+1],h=b[0]-a[0],t=min(1,max(0,(y-a[0])/h)),u=1-t
   return a.map((v,k)=>k?v*u*u*(1+2*t)+b[k]*t*t*(3-2*t)+h*t*u*(slope[i][k]*u-slope[i+1][k]*t):y)
 }
}

class Mesh3{
 xyz=[];rgb=[];cloth=[];index=[];joint=[];weight=[]
 vertex([x,y,z],[r,g,b],cloth,bones){
   this.xyz.push(x,y,z);this.rgb.push(r,g,b);this.cloth.push(cloth)
   if(!bones)return
   for(let i=0;i<4;i++){this.joint.push(bones[i]?.[0]??0);this.weight.push(bones[i]?.[1]??0)}
 }
 // Rows run upwards and columns counter-clockwise, seen from outside.
 grid(rows,columns,fn,closed=true){
   const first=this.xyz.length/3
   for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
     this.vertex(...fn(i/(rows-1),j/(closed?columns:columns-1),i,j))
     if(!i||(!closed&&j===columns-1))continue
     const a=first+(i-1)*columns,b=a+columns,k=(j+1)%columns
     this.index.push(a+j,b+j,a+k,b+j,b+k,a+k)
   }
 }
 tube(points,radius,color,cloth,bones,{n=6,steps=points.length*3,flat=1}={}){
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
   const frames=curve.computeFrenetFrames(steps,false)
   this.grid(steps+1,n,(u,v,i)=>{
     const p=curve.getPointAt(u),a=-v*2*PI,r=typeof radius==='function'?radius(u):radius
     p.addScaledVector(frames.normals[i],r*cos(a)).addScaledVector(frames.binormals[i],r*flat*sin(a))
     const at=p.toArray()
     return [at,typeof color==='function'?color(u,v):color,cloth,bones?.(at)]
   })
 }
 geometry(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
   g.setAttribute('cloth',new T.Float32BufferAttribute(this.cloth,1))
   if(this.joint.length){
     g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joint,4))
     g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weight,4))
   }
   g.setIndex(this.index);g.computeVertexNormals()
   return g
 }
}

function fabric(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
 m.customProgramCacheKey=()=>'sandala-street-1'
 m.onBeforeCompile=s=>{
   s.vertexShader='attribute float cloth;varying float vCloth;varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCloth=cloth;vRest=position;')
   s.fragmentShader='varying float vCloth;varying vec3 vRest;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float kind=floor(vCloth+.5);
    vec2 thread=vec2(vRest.x+vRest.z,vRest.y)*900.;
    float near=1.-smoothstep(.5,1.6,length(fwidth(thread)));
    if(kind==1.){
      diffuseColor.rgb*=1.+near*.2*sin(thread.x*1.3+thread.y*1.3);roughnessFactor=.88;
    }else if(kind==2.){
      diffuseColor.rgb*=1.+near*.07*sin(thread.x*1.7)*sin(thread.y);roughnessFactor=.93;
    }else if(kind==3.)roughnessFactor=.56;
    else if(kind==4.)roughnessFactor=.46;
    else if(kind==5.)roughnessFactor=.58;
    else if(kind==6.)roughnessFactor=.08;
    else roughnessFactor=.56;
   `).replace('#include <opaque_fragment>',`
    float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    // Light scattered at the edge of skin and the nap of woven cloth.
    outgoingLight+=diffuseColor.rgb*rim*(kind==0.?vec3(.34,.14,.08):vec3(.16))*(.35+.65*dot(reflectedLight.indirectDiffuse,vec3(.33)));
    #include <opaque_fragment>
   `)
 }
 return m
}

// Rest pose: arms hanging, legs straight, forward is -z. Limb lengths are the
// rest lengths used by dismount.js.
const hipX=.104,hipY=.967,kneeY=.529,ankleY=.084,armX=.178,armY=1.42,elbowY=1.117,wristY=.842,armZ=.012
export const streetFit={shoulder:[armX,.47,armZ],head:-.032}
const TORSO=0,HEAD=1
const bone=(s,k)=>2+(s<0?0:6)+k

export function streetClothes(root,shirt,head){
 const g=new Mesh3()
 const coat=tint(jacket),ribbed=tint(rib),marl=tint(hoodie),blue=tint(jeans),tee=tint(shirt),flesh=tint(skinTone)
 const worn=tint(0x667a95),thread=tint(0xb8864f),metal=tint(0xb9bcc0),black=tint(0x14171b),sole=tint(0xf1efe9),pop=tint(accent)
 const lit=(c,t)=>[c.r*t,c.g*t,c.b*t]
 const body=()=>[[TORSO,1]]
 // --- jeans ---------------------------------------------------------------
 const pelvis=profile([[.815,.055,.05,.006],[.84,.118,.09,.01],[.875,.15,.112,.014],[.92,.161,.119,.014],[.965,.158,.113,.008],[1.01,.15,.104,.004],[1.04,.147,.101,0]])
 const hipBones=at=>{
   const [x,y]=at
   const w=.55*ramp(.96,.84,y)*ramp(.01,.1,abs(x))
   return [[TORSO,1-w],[bone(x,0),w]]
 }
 g.grid(16,30,(u,v)=>{
   const y=.815+.225*u,a=v*2*PI,[,w,d,z]=pelvis(y),c=cos(a),s=sin(a)
   const seat=s>0?1+.07*bump((abs(c)-.5)/.35,(y-.895)/.04):1
   const p=[w*sign(c)*abs(c)**.9,y,z+d*seat*sign(s)*abs(s)**.9]
   return [p,lit(blue,.55+.45*ramp(.82,.9,y)),DENIM,hipBones(p)]
 })
 const leg=profile([[.075,.05,.058,.004,.103],[.1,.053,.061,.003,.103],[.13,.05,.056,.004,.103],[.2,.05,.056,.008,.103],[.3,.056,.065,.014,.103],[.38,.058,.067,.013,.103],
   [.46,.056,.062,.004,.102],[.529,.06,.066,-.004,.102],[.6,.065,.074,-.004,.1],[.7,.073,.085,0,.097],[.8,.081,.096,.004,.092],[.88,.083,.103,.008,.086],[.94,.07,.096,.01,.084]])
 for(const s of [-1,1]){
   const T0=bone(s,0),S0=bone(s,1),F0=bone(s,2)
   const legBones=at=>{
     const y=at[1]
     const top=ramp(.985,.865,y),low=ramp(kneeY+.062,kneeY-.062,y),foot=.5*ramp(.15,.08,y)
     return [[TORSO,1-top],[T0,top*(1-low)],[S0,low*(1-foot)],[F0,low*foot]]
   }
   g.grid(74,26,(u,v)=>{
     const y=.075+.865*u,a=v*2*PI,[,w,d,z,x]=leg(y),c=cos(a),n=sin(a)
     // Stacked folds over the shoe, creases behind the knee and at the hip.
     const stack=ramp(.27,.1,y)*.0055*sin(y*165+1.7*sin(a+s)+1.1*c)
     const knee=.0042*bump((y-kneeY)/.075,0)*sin(y*120+2.1*cos(a*1.0+.4))*(n>0?1.35:.55)
     const hip=.0035*ramp(.78,.88,y)*max(0,-n)*sin(y*95+c*s*3.4)
     const r=1+(stack+knee+hip)/w
     const p=[s*x+w*r*sign(c)*abs(c)**.95,y,z+d*r*n]
     const wash=.5*bump((y-.72)/.15,(n+.9)/.55)+.34*bump((y-.5)/.06,(n+.9)/.5)
     const shade=(.62+.38*ramp(.94,.82,y+.1*c*s))*(1-.22*ramp(-.2,-1,c*s)*ramp(.55,.85,y))*(1+14*(stack+knee+hip))
     const hem=y<.083?.75:1
     return [p,mixed(blue,worn,wash*.6).map(q=>q*shade*hem),DENIM,legBones(p)]
   })
   g.tube([[.082,.155],[.09,.19],[.096,.3],[.1,.45],[.101,.53],[.108,.66],[.115,.78],[.118,.88]].map(([,y])=>{
     const [,w,,z,x]=leg(y);return [s*(x+w*1.005),y,z]}),.0016,lit(thread,.9),DENIM,legBones,{n:4,steps:30})
   // Back pocket.
   const seat=(x,y)=>{
     const [,w,d,z]=pelvis(y),c=min(.98,(x/w)**(1/.9))
     return [s*x,y,z+.0035+d*(1+.07*bump((c-.5)/.35,(y-.895)/.04))*sqrt(1-c*c)**.9]
   }
   g.tube([seat(.03,.922),seat(.032,.872),seat(.063,.858),seat(.094,.872),seat(.096,.922),seat(.063,.925),seat(.03,.922)],.0015,lit(thread,.95),DENIM,hipBones,{n:4,steps:32})
 }
 // --- T-shirt and neck ----------------------------------------------------
 const chest=profile([[.925,.17,.131,.012],[.94,.171,.131,.012],[1,.162,.118,.006],[1.1,.152,.112,0],[1.2,.155,.115,-.001],[1.3,.168,.123,0],[1.38,.172,.119,.004],[1.44,.15,.1,.006],[1.475,.108,.083,.004],[1.497,.076,.073,0]])
 g.grid(34,34,(u,v)=>{
   const y=.925+.572*u,a=v*2*PI,[,w,d,z]=chest(y),c=cos(a),n=sin(a)
   const pecs=n<0?.007*bump((abs(c)-.42)/.33,(y-1.33)/.055):0
   const drape=.0035*sin(c*21+y*34)*ramp(1.3,1.05,y)+.002*sin(y*70+c*5)*ramp(1.15,.98,y)
   const r=1+drape/w
   return [[w*r*sign(c)*abs(c)**.88,y,z+(d*r+pecs)*sign(n)*abs(n)**.88],lit(tee,(.8+.2*ramp(.93,1.02,y))*(1+18*drape)*(y<.934?.82:1)),KNIT,body()]
 })
 g.tube(Array.from({length:13},(_,i)=>{const a=i/12*2*PI;return [.077*cos(a),1.497-.012*max(0,-sin(a)),.074*sin(a)]}),.0062,lit(tee,.86),KNIT,body,{n:7,steps:36})
 const neck=profile([[1.44,.078,.07,.006],[1.48,.062,.062,.002],[1.52,.057,.06,-.008],[1.56,.056,.06,-.017],[1.61,.056,.062,-.022]])
 const neckBones=at=>{const y=at[1],w=ramp(1.5,1.6,y);return [[TORSO,1-w],[HEAD,w]]}
 g.grid(12,24,(u,v)=>{
   const y=1.44+.17*u,a=v*2*PI,[,w,d,z]=neck(y),c=cos(a),n=sin(a)
   const cord=.004*bump((a%(2*PI)-4.0)/.28,0)+.004*bump((a%(2*PI)-5.42)/.28,0),apple=n<0?.0045*bump(c/.2,(y-1.545)/.014):0
   return [[(w+cord)*c,y,z+(d+cord+apple)*n],lit(flesh,.62+.3*ramp(1.6,1.5,y)),SKIN,neckBones([0,y])]
 })
 // --- open jacket ---------------------------------------------------------
 const shell=profile([[.962,.171,.129,.008],[1.005,.174,.131,.008],[1.022,.184,.14,.008],[1.05,.187,.141,.007],[1.12,.176,.131,.004],[1.2,.175,.13,.004],[1.28,.184,.137,.006],[1.35,.194,.141,.009],[1.405,.196,.133,.012],
   [1.445,.18,.117,.012],[1.475,.145,.101,.009],[1.498,.108,.09,.005],[1.512,.092,.086,.003]])
 const opening=y=>.4+.16*ramp(1.2,.97,y)+.22*ramp(1.38,1.5,y)
 const coatAt=(y,a)=>{
   const [,w,d,z]=shell(y),c=cos(a),n=sin(a)
   const waist=.0068*bump((y-1.045)/.04,0)*sin(a*13+2*sin(a*3))
   const back=n>0?.0045*sin(y*52+abs(c)*6.5)*bump((y-1.2)/.11,0):0
   const pit=.006*bump((y-1.33)/.06,(abs(c)-.9)/.35)*sin(y*80+n*7)
   const ribs=y<1.008?.0014*sin(a*150):0
   const fold=waist+back+pit+ribs,r=1+fold/w
   return {p:[w*r*sign(c)*abs(c)**.86,y,z+d*r*sign(n)*abs(n)**.86],fold}
 }
 g.grid(52,66,(u,v,i,j)=>{
   const y=.962+.55*u,gap=opening(y),a=-PI/2+gap+(2*PI-2*gap)*v
   const {p,fold}=coatAt(y,a),edge=j===0||j===65
   if(edge){p[0]*=.93;p[2]*=.93}
   const c=y<1.008?ribbed:coat,yoke=abs(y-1.385)<.004&&sin(a)>0?.62:1
   return [p,lit(c,(edge?.45:1)*yoke*(1+15*fold)*(.84+.16*ramp(.96,1.06,y))),y<1.008?KNIT:SHELL,body()]
 },false)
 for(const s of [-1,1])g.tube(Array.from({length:12},(_,i)=>{
   const y=.966+i*.0465,a=-PI/2+s*(opening(y)+.012);return coatAt(y,a).p.map((q,k)=>k===1?q:q*1.008)}),.0034,(u,v)=>lit(metal,v<.5?.9:.45),SHOE,body,{n:5,steps:40})
 // Chest label and two slanted pockets.
 for(const s of [-1,1])g.tube([[1.17,.62],[1.13,.5],[1.085,.37]].map(([y,t])=>{
   const a=-PI/2+s*(PI/2)*(1-t*.55);return coatAt(y,a).p.map((q,k)=>k===1?q:q*1.006)}),.0032,lit(ribbed,.8),SHELL,body,{n:5,steps:12})
 g.grid(4,8,(u,v)=>{
   const {p}=coatAt(1.3+.021*u,-PI/2-.72-.24*(1-v));return [[p[0]*1.014,p[1],p[2]*1.014],lit(pop,1),KNIT,body()]
 },false)
 // Stripe across the shoulders, visible from the chase camera.
 g.grid(4,40,(u,v)=>{
   const a=.38+(PI-.76)*v,{p}=coatAt(1.345+.016*u,a);return [[p[0]*1.012,p[1],p[2]*1.012],lit(pop,1),KNIT,body()]
 },false)
 // --- hood ----------------------------------------------------------------
 g.grid(34,16,(u,v)=>{
   const t=-.62+(PI+1.24)*(1-u),back=ramp(-.1,1,sin(t)),a=v*2*PI
   const end=min(1,min(u,1-u)*7),r=(.018+.019*back)*sqrt(max(.02,end))
   const R=[.101+.012*back,.088+.03*back],y=1.5-.03*back-.012*ramp(0,-.6,sin(t))
   const crease=1+.045*sin(t*6+a*2)*back,lay=r*cos(a)*crease
   return [[(R[0]+lay)*cos(t),y+r*(1+1.15*back)*sin(a)*crease,.004+(R[1]+lay)*sin(t)],lit(marl,(.78+.22*sin(a))*(.95+.06*sin(t*6+a*2)*back)),KNIT,body()]
 })
 for(const s of [-1,1])g.tube([[s*.058,1.487,-.082],[s*.062,1.44,-.112],[s*.058,1.39,-.132],[s*.06,1.345,-.137]],.0029,u=>lit(u>.93?metal:marl,.8),KNIT,body,{n:5,steps:14})
 // --- sleeves and hands ---------------------------------------------------
 const sleeve=profile([[.862,.036,.039,0,0],[.9,.037,.04,0,0],[.912,.042,.046,0,0],[.95,.043,.047,0,0],[1.03,.046,.051,0,0],[1.117,.047,.053,.002,0],[1.2,.05,.057,0,0],[1.28,.054,.064,0,0],[1.36,.06,.071,0,-.001],
   [1.41,.063,.073,0,-.005],[1.445,.053,.064,0,-.015],[1.468,.036,.048,0,-.03],[1.48,.008,.014,0,-.045]])
 for(const s of [-1,1]){
   const U=bone(s,3),L=bone(s,4),H=bone(s,5)
   const armBones=at=>{
     const y=at[1]
     const top=ramp(1.475,1.36,y),low=ramp(elbowY+.055,elbowY-.055,y),hand=.6*ramp(.9,.845,y)
     return [[TORSO,1-top],[U,top*(1-low)],[L,low*(1-hand)],[H,low*hand]]
   }
   g.grid(58,24,(u,v)=>{
     const y=.862+.618*u,a=v*2*PI,[,w,d,z,x]=sleeve(y),c=cos(a),n=sin(a),cuff=y<.905
     const elbow=.0042*bump((y-elbowY)/.06,0)*sin(y*98+2.6*n+s)*(n<0?1.3:.45)
     const wrist=.0032*bump((y-.935)/.026,0)*sin(y*170+a)
     const high=.0024*bump((y-1.3)/.06,0)*sin(y*70+c*s*4)
     const ribs=cuff?.0011*sin(a*40):0,fold=elbow+wrist+high+ribs
     const p=[s*(armX+x)+(w+fold)*c,y,armZ+z+(d+fold)*n]
     const inner=1-.3*ramp(0,-1,c*s)*ramp(1,1.3,y)
     return [p,lit(cuff?ribbed:coat,inner*(1+17*fold)),cuff?KNIT:SHELL,armBones(p)]
   })
   // Palm faces the thigh. Relaxed fingers curl inwards and slightly back.
   const hand=()=>[[H,1]],wx=s*armX
   const palm=profile([[.742,.011,.033,-.006],[.755,.0135,.037,-.006],[.79,.0155,.039,-.005],[.82,.016,.033,-.002],[.845,.0185,.026,0],[.885,.022,.027,0]])
   g.grid(13,18,(u,v)=>{
     const y=.742+.143*u,a=v*2*PI,[,w,d,z]=palm(y)
     return [[wx+w*cos(a),y,armZ+z+d*sin(a)],lit(flesh,.9+.1*cos(a)*s),SKIN,hand()]
   })
   for(let i=0;i<4;i++){
     const z=armZ-.034+i*.0185,l=[.071,.081,.076,.058][i],r=[.0082,.0086,.0083,.0073][i]
     g.tube([[wx,.765,z],[wx-s*.002,.742,z-.001],[wx-s*.008,.742-l*.45,z+.001],[wx-s*.022,.742-l*.83,z+.003],[wx-s*.033,.742-l,z+.005]],
       u=>r*(1-.22*u)*sqrt(max(.03,min(1,(1-u)*7))),u=>lit(flesh,.97-.12*bump((u-.5)/.05,0)-.1*bump((u-.78)/.05,0)),SKIN,hand,{n:8,steps:14})
   }
   g.tube([[wx-s*.004,.832,armZ-.022],[wx-s*.01,.805,armZ-.042],[wx-s*.017,.778,armZ-.052],[wx-s*.022,.752,armZ-.053]],
     u=>.0118*(1-.25*u)*sqrt(max(.03,min(1,(1-u)*6))),lit(flesh,.96),SKIN,hand,{n:8,steps:12})
   if(s<0){
     g.grid(3,20,(u,v)=>{const a=v*2*PI;return [[wx+.0265*cos(a),.851+.013*u,armZ+.032*sin(a)],lit(black,1),SHOE,hand()]})
     g.grid(5,14,(u,v)=>{const a=v*2*PI,r=.0135*min(1,u*1.6);return [[wx-.027-.006*min(1,(1-u)*3),.8575+r*sin(a),armZ-r*cos(a)],lit(u>.4?metal:black,u>.4?.9:.7),SHOE,hand()]})
   }
   // --- trainers ----------------------------------------------------------
   const F=()=>[[bone(s,2),1]],X=s*hipX,plan=profile([[-.208,.012,.022],[-.196,.031,.03],[-.17,.042,.036],[-.13,.0475,.047],[-.085,.046,.066],[-.045,.042,.088],[-.01,.039,.103],[.03,.037,.106],[.058,.034,.1],[.074,.022,.088],[.08,.008,.07]])
   const bend=z=>.007*ramp(-.02,-.14,z)*-s
   g.grid(40,17,(u,v)=>{
     const z=.08-.288*u,[,w,top]=plan(z),a=PI*v,c=cos(a),n=sin(a)
     const tongue=.008*bump((z+.055)/.04,c/.35)
     const p=[X+bend(z)+w*sign(c)*abs(c)**.72,.022+(top-.022)*n**.72+tongue*n,z]
     const heel=z>.045,toe=z<-.168,panel=abs(z+.03+.55*(p[1]-.05))<.0105&&p[1]<.078&&abs(c)>.55
     const ink=heel||panel?pop:toe?ribbed:tint(leather)
     return [p,lit(ink,(panel||heel?.9:1)*(.78+.22*ramp(.02,.05,p[1]))),SHOE,F()]
   },false)
   for(const [y0,y1,grow,c] of [[-.002,.008,1.02,black],[.007,.029,1.1,sole]])g.grid(5,40,(u,v)=>{
     const a=v*2*PI,z0=-.064,len=.146,z=z0+len*grow**.35*sin(a),w=profile([[-.215,.012],[-.19,.037],[-.13,.049],[-.06,.043],[.02,.04],[.06,.037],[.085,.012]])(min(.084,max(-.214,z)))[1]
     const r=u===0||u===1?.86:1,y=y0+(y1-y0)*min(1,max(0,(u-.25)*2))
     return [[X+bend(z)+(w*grow)*r*sign(cos(a))*min(1,abs(cos(a))*2.6),y,z0+(z-z0)*(u===0||u===1?.97:1)],lit(c,u<.3?.7:1),SHOE,F()]
   })
   for(let i=0;i<5;i++){
     const z=-.03-i*.019,t=plan(z)[2]+.006
     g.tube([[X+bend(z)-.019,t-.008,z],[X+bend(z),t+.001,z-.003],[X+bend(z)+.019,t-.008,z]],.0026,lit(sole,1),KNIT,F,{n:5,steps:8})
   }
 }
 const geometry=g.geometry(),mesh=new T.SkinnedMesh(geometry,fabric())
 mesh.name='Street rider · cotton and denim'
 mesh.castShadow=mesh.receiveShadow=true
 // The joints live beside the skin. dismount.js moves them like any part.
 const joint=(name='')=>{const b=new T.Bone();b.name=name;root.add(b);return b}
 const torso=joint(),rest=[[0,.95,0],[0,1.647,streetFit.head]]
 const limbs=[-1,1].map(s=>{
   rest.push([s*hipX,hipY,0],[s*hipX,kneeY,0],[s*hipX,ankleY,0],[s*armX,armY,armZ],[s*armX,elbowY,armZ],[s*armX,wristY,armZ])
   return {s,thigh:joint(),shin:joint(),foot:joint('Street rider · shoe'),upper:joint(),lower:joint(),glove:joint()}
 })
 const bones=[torso,head,...limbs.flatMap(l=>[l.thigh,l.shin,l.foot,l.upper,l.lower,l.glove])]
 const skeleton=new T.Skeleton(/** @type {T.Bone[]} */(bones),rest.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z)))
 mesh.bind(skeleton,new T.Matrix4())
 mesh.frustumCulled=false
 geometry.addEventListener('dispose',()=>skeleton.dispose())
 root.add(mesh)
 return {limbs,torso,fit:streetFit}
}

// --- head --------------------------------------------------------------------
// Measured outline: height, half width, front and back of the skull.
const outline=profile([[-.121,.004,-.072,-.06],[-.118,.023,-.086,-.036],[-.111,.036,-.0925,-.012],[-.099,.0475,-.0945,.012],[-.084,.056,-.0925,.034],[-.066,.0625,-.091,.05],[-.045,.067,-.0905,.066],
 [-.02,.071,-.09,.081],[.004,.0738,-.089,.09],[.028,.0757,-.0925,.095],[.055,.0765,-.0925,.0955],[.08,.0735,-.084,.09],[.102,.063,-.067,.076],[.117,.046,-.045,.054],[.126,.026,-.022,.032],[.1295,.003,.002,.008]])
function skull(t,y){
 const [,w,f,b]=outline(y),c=cos(t),s=sin(t),m=(f+b)/2,h=(b-f)/2,e=.93
 let x=w*sign(s)*abs(s)**e,z=m-h*sign(c)*abs(c)**e
 const front=ramp(0,.55,c),q=abs(x)
 if(front>0){
   const nose=profile([[-.052,0,.011],[-.0465,.006,.0115],[-.041,.0165,.0112],[-.034,.0215,.0102],[-.022,.0172,.0082],[-.004,.0112,.0066],[.012,.0066,.0068],[.024,.0036,.0085],[.04,0,.01]])
   if(y>-.052&&y<.04){const [,a,g]=nose(y);z-=front*a*exp(-((x/g)**2))}
   z-=front*(.0062*bump((q-.0118)/.0052,(y+.0385)/.0058)
     -.0098*bump((q-.031)/.0165,(y-.003)/.0125)+.0048*bump((q-.029)/.022,(y-.0255)/.0085)
     +.0056*bump((q-.0305)/.0145,(y-.0115)/.0034)+.0026*bump((q-.0305)/.014,(y+.0048)/.0042)
     +.0032*bump((q-.046)/.019,(y+.022)/.019)-.0032*bump((q-.046)/.014,(y+.052)/.017)
     +.0046*bump(x/.0165,(y+.0605)/.0036)+.0052*bump(x/.0145,(y+.0705)/.0043)-.0036*bump(x/.021,(y+.0655)/.0016)
     -.0026*bump(x/.02,(y+.0805)/.005)+.0052*bump(x/.017,(y+.1)/.012))
 }
 return [x,y,z]
}
const edgeOfHair=(x,y,z)=>{
 // Clean line over the forehead, sideburns, then down to the nape.
 const line=.0665+.004*cos(x*60)-.083*ramp(-.056,-.034,z)-.05*ramp(.012,.05,z)
 return ramp(line-.002,line+.005+.05*ramp(-.056,-.03,z),y)
}
const beardAt=(x,y,z)=>{
 const q=abs(x),line=-.083+.03*ramp(.017,.03,q)+.078*ramp(-.056,-.014,z)
 const jaw=ramp(line+.006,line-.006,y)*ramp(.03,-.002,z),lip=bump(x/.022,(y+.0525)/.0042)
 return max(jaw,min(1,lip*1.15))*(1-.96*bump(x/.0195,(y+.0655)/.0085))
}
function noise(x,y,z){return sin(x*311+sin(y*190)*2)*sin(y*273+sin(z*210)*2)*sin(z*337+x*120)}

export function streetHead(root){
 const g=new Mesh3(),flesh=tint(skinTone),warm=tint(0xa9573f),lips=tint(0x9a5546),hair=tint(hairInk),white=tint(0xd9d3ca)
 // More rows across the features, more columns towards the front.
 const levels=[]
 for(let i=0;i<12;i++)levels.push(-.121+.033*(1-cos(i/12*PI/2)))
 for(let i=0;i<58;i++)levels.push(-.088+.126*i/58)
 for(let i=0;i<=20;i++)levels.push(.038+.0915*sin(i/20*PI/2))
 g.grid(levels.length,76,(u,v,i)=>{
   const k=v*2-1,t=PI*(.42*k+.58*k**3),y=levels[i],p=skull(t,y),[x,,z]=p,q=abs(x)
   const cut=edgeOfHair(x,y,z),beard=beardAt(x,y,z),front=cos(t)>.2?1:0
   const brow=front*bump((q-.031)/.0155,(y-.0245-.0035*ramp(.012,.034,q)+.006*ramp(.036,.052,q))/.0034)
   const mouth=front*ramp(.45,.8,max(bump(x/.0205,(y+.0605)/.0046),bump(x/.0175,(y+.0708)/.0052)))
   const blush=.3*front*max(bump((q-.043)/.018,(y+.024)/.017),bump(x/.014,(y+.035)/.011))
   let c=new T.Color(...mixed(flesh,warm,blush))
   c=new T.Color(...mixed(c,lips,mouth*.8))
   const hollow=1-.3*front*bump((q-.031)/.017,(y-.0105)/.0075)-.35*front*bump(x/.02,(y+.0655)/.0014)-.3*front*bump((q-.007)/.004,(y+.0465)/.0026)-.28*ramp(-.1,-.119,y)
   c.multiplyScalar(hollow*(1+.02*noise(x,y,z)))
   const fuzz=min(1,max(cut*.94,beard*.8,brow*1.1))
   c=new T.Color(...mixed(c,hair,fuzz*(.93+.07*noise(z,x,y))))
   const grow=1+(.0022*beard*(1+.5*noise(x,y,z))+.0016*brow+.002*cut)/.08
   return [[x*grow,y,z*grow],[c.r,c.g,c.b],fuzz>.5?HAIR:SKIN]
 })
 for(const s of [-1,1]){
   // Eyeball, iris and pupil around the viewing axis.
   g.grid(11,18,(u,v)=>{
     const a=v*2*PI,b=1.35*(1-u),r=.0122,d=r*sin(b)
     const c=d<.0024?[.004,.004,.005]:d<.0057?mixed(tint(0x2c170c),tint(0x6e4526),(d-.0024)/.0033):d<.0063?[.02,.012,.01]:mixed(white,warm,.25*ramp(.0065,.011,d))
     return [[s*.0305+d*cos(a),.0036+d*sin(a),-.0648-r*cos(b)],c,EYE]
   })
   g.tube([[s*.0178,.0035,-.0772],[s*.024,.0083,-.0792],[s*.0315,.0098,-.0783],[s*.039,.0074,-.0737],[s*.0435,.003,-.0695]],u=>.00085*(1+.4*sin(u*PI)),[.012,.009,.008],HAIR,null,{n:5,steps:14})
   // Ear: outer rim, hollow and lobe.
   g.grid(9,26,(u,v)=>{
     const a=s*v*2*PI,r=1-u,lobe=ramp(-.4,-1,sin(a)),w=.0155*(1-.32*lobe),h=.0305
     const rim=.0115*ramp(1.02,.8,r)*(1-.58*ramp(.78,.5,r))+.003*ramp(0,1,cos(a+.5))*ramp(.2,.6,r)
     return [[s*(.0685+rim+.007*r*ramp(-.5,1,cos(a))),-.006+h*r*sin(a),.012+w*r*cos(a)+.14*(h*r*sin(a))],mixed(flesh,warm,.25+.3*ramp(.75,.3,r)).map(q=>q*(.62+.38*ramp(.35,.9,r))),SKIN]
   })
 }
 // Short sides, longer textured top brushed forwards and across.
 const rand=(seed=>()=>(seed=(seed*16807)%2147483647)/2147483647)(7331)
 const cap=(t,y,extra)=>{
   const [x,,z]=skull(t,y),d=[x,y-.02,z*.9],l=Math.hypot(...d),h=extra
   return [x+d[0]/l*h,y+d[1]/l*h,z+d[2]/l*h]
 }
 const crown=y=>.0015+.0155*ramp(.064,.1,y)
 g.grid(20,64,(u,v)=>{
   const t=v*2*PI,low=.06+.008*ramp(.2,.9,cos(t)),y=low+(.1293-low)*sin(u*PI/2)**.9
   const quiff=.008*ramp(.1,.95,cos(t))*ramp(.066,.085,y)*(1-u*.5)
   const p=cap(t,y,crown(y)+quiff+.0016*sin(t*23+y*240)*ramp(.07,.09,y))
   return [p,lift(hair,.75+.45*ramp(-.4,1,sin(t*23+y*240))*u),HAIR]
 })
 for(let i=0;i<300;i++){
   const t=(rand()-.5)*2*PI,y=.07+.058*rand()**.7,h=crown(y)+.0065*ramp(.1,.95,cos(t))
   const a=cap(t,y,h-.0015),f=ramp(-.3,.9,cos(t)),len=.017+.013*rand()
   // Everything leans to the rider's right; the fringe also lifts forwards.
   const dx=len*(.55+.25*rand()),dz=-len*(.25+.75*f),up=len*(.02+.3*f*rand())
   const shade=.7+.9*rand()
   g.tube([a,[a[0]+dx*.4,a[1]+up*1.05,a[2]+dz*.45],[a[0]+dx*.85,a[1]+up*.95,a[2]+dz*.85],[a[0]+dx*1.15,a[1]+up*.3-.0035-.005*ramp(.08,.05,a[1]-.012),a[2]+dz*1.1]],
     q=>.0054*sqrt(max(.02,(1-q)*(.35+q)*2.2)),q=>lift(hair,shade*(.8+.7*q)),HAIR,null,{n:4,steps:5,flat:.42})
 }
 function lift(c,k){return [c.r*k+.002*k,c.g*k+.0013*k,c.b*k+.001*k]}
 const mesh=new T.Mesh(g.geometry(),fabric())
 mesh.name='Street rider · face'
 mesh.castShadow=mesh.receiveShadow=true
 root.add(mesh)
 return mesh
}
