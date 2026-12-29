import * as T from 'three'
import {carProfiles} from './parkedCar.js'

// Each nearby car is one indexed draw, including tyres, glazing and lamp
// lenses. Linear reflectance, finish and axle are independent at seams.
// Wheel offsets are zero on the fixed body and signed along local Z.
export function streetFinish(type=0,paint=carProfiles[type][11]){
 const mat=new T.MeshStandardMaterial({vertexColors:true})
 const drive=new T.Vector4(0,0,0,0) // roll about x, running lights, brake, indicator side
 const tint=new T.Color(paint),base=new T.Color(carProfiles[type][11])
 const dye=new T.Vector3(tint.r/base.r,tint.g/base.g,tint.b/base.b)
 mat.userData.drive=drive
 mat.onBeforeCompile=shader=>{
   shader.uniforms.drive={value:drive}
   shader.uniforms.dye={value:dye}
   shader.vertexShader='attribute vec4 finish; attribute vec2 axle; varying vec3 coating; uniform vec4 drive; uniform vec3 dye;\n'+shader.vertexShader
     .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
       coating=finish.xyz;
       vColor.rgb*=mix(vec3(1.),dye,finish.w);
       float theta=axle.x>0. ? drive.x : 0.;
       float c=cos(theta), s=sin(theta);
       mat2 rotateWheel=mat2(c,s,-s,c);
       objectNormal.yz=rotateWheel*objectNormal.yz;
       if (finish.z>0.5) {
         coating.z=finish.z<1.5 ? drive.y : finish.z<2.5 ? drive.y*.38+drive.z : max(0.,sign(position.x)*drive.w);
       }`)
     .replace('#include <begin_vertex>',`#include <begin_vertex>
       transformed.yz=axle+rotateWheel*(transformed.yz-axle);`)
   shader.fragmentShader='varying vec3 coating;\n'+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=coating.x;')
     .replace('#include <metalnessmap_fragment>',`float metalnessFactor=coating.y;
       totalEmissiveRadiance+=diffuseColor.rgb*coating.z;`)
 }
 return mat
}

const {sin,cos,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const ramp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
const range=n=>Array.from({length:n+1},(_,i)=>i/n)
const trim=[0x171b1e,.49,.04],rubber=[0x242527,.86,0],cavity=[0x0d0e10,.98,0]
const chrome=[0xc1c7c8,.2,.81],alloy=[0x858e91,.32,.68]
const glass=[0x344858,.128,.41],tint=[0x203340,.135,.37]
const red=[0x8c0b12,.19,.24],stop=[0xf32321,.17,.14,2]
const drl=[0xd7eeff,.19,.2,1],indicator=[0xee9217,.21,.16,3]

// Curved ribbons share normals along each panel. A new patch is used at
// a stamped crease, material change or shut line to keep the edge sharp.
function panels(){
 const positions=[],indices=[],colors=[],finish=[],axles=[]
 const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),color=new T.Color()
 let offset=[0,0]
 function patch(ink,out,cols,rows,at){
   const w=cols.length
   color.setHex(ink[0])
   for(const [j,v] of rows.entries())for(const [i,u] of cols.entries()){
     const [x,y,z,ao=1]=at(u,v)
     const k=positions.length/3
     positions.push(x,y,z)
     colors.push(ao*color.r,ao*color.g,ao*color.b)
     finish.push(ink[1],ink[2],ink[3]||0,ink[4]||0)
     axles.push(...offset)
     if(!i||!j)continue
     a.fromArray(positions,3*(k-1)).sub(n.set(x,y,z))
     b.fromArray(positions,3*(k-w)).sub(n)
     a.cross(b)
     const dir=typeof out==='function'?out(u,v):out
     if(a.dot(n.fromArray(dir))>=0)indices.push(k,k-1,k-1-w,k,k-1-w,k-w)
     else indices.push(k,k-w,k-1-w,k,k-1-w,k-1)
   }
 }
 function build(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
   g.setAttribute('axle',new T.Float32BufferAttribute(axles,2))
   g.setIndex(indices)
   g.computeVertexNormals()
   g.computeBoundingBox();g.computeBoundingSphere()
   return g
 }
 return {patch,build,wheel:(r,z)=>{offset=[r,z]}}
}

// Owner cars reuse the traffic body pressings but have open window cutouts,
// a separate glass layer and four independently steerable wheels.
export function streetCar(type,paint=carProfiles[type][11],parts=null){
 const [half,w,tyre,front,back,belt,tall,lo,rearGlass,rf,rr]=parts?.profile||carProfiles[type]
 const van=type===3,suv=type===2,sedan=type===1
 const skin=panels(),glazing=parts&&panels(),{build,wheel}=skin,body=[paint,.224,.33,0,1]
 let patch=skin.patch
 const darkPanel=[new T.Color(paint).multiplyScalar(.26).getHex(),.32,.21]
 const up=[0,1,0],down=[0,-1,0],pair=[0,1]
 const span=half-.27,step=suv?.218:van?.19:.152
 const hi=Math.min(span-.034,rearGlass),wheelRadius=tyre+.042
 const sill=z=>belt+.065+.049*z/half-.164*Math.max(0,(lo-z)/(lo+span))**2
 const sideWidth=z=>w-.014*(z/span)**4
 const profile=[0,.09,.135,.23,.4,.63,.72,.77,.89,.963,1]
 const shift=[-.064,-.033,-.022,-.016,-.021,-.008,.004,.001,-.009,-.03,-.077]
 const intensity=[.35,.68,.45,.7,.87,.99,1,.9,1,1,.93]
 function coat(z,t){
   let i=0
   while(i<profile.length-2&&t>profile[i+1])i++
   const f=(t-profile[i])/(profile[i+1]-profile[i])
   return [sideWidth(z)+mix(shift[i],shift[i+1],f),mix(step,sill(z),t),z,mix(intensity[i],intensity[i+1],f)]
 }
 const roofWidth=w-(van?.127:suv?.184:.207)
 function sideGlass(t,v){
   const z=mix(lo,hi,t),rise=sin(PI*v),bow=sin(PI*t)
   return [mix(sideWidth(z)-.077,roofWidth+.025*bow,v)+.024*rise,
     mix(sill(z),tall-.081+.035*bow,v)+.049*rise,
     mix(z,mix(rf,rr,t),v)-.014*rise]
 }
 const screen=(e,u,v)=>{
   const [x,y,z]=sideGlass(e,v)
   return [x*u,y+.052*(1-u*u),z+(2*e-1)*.082*(1-u*u)]
 }
 const cross=[-1,-.965,-.88,-.74,-.54,-.31,0,.31,.54,.74,.88,.965,1]
 patch(body,up,cross,range(5),(u,t)=>{
   const [x,y,z]=sideGlass(t,1)
   return [u*x,y+.052*(1-u*u),z+(t*2-1)*.082*(1-u*u)]
 })
 const rails=[[-span,step+.075],[-span+.055,step+.028]]
 for(const axle of [front,back]){
   rails.push([axle-wheelRadius,step])
   for(const t of range(12))rails.push([axle-wheelRadius*cos(PI*t),tyre+wheelRadius*sin(PI*t)])
   rails.push([axle+wheelRadius,step])
 }
 rails.push([span-.055,step+.025],[span,step+.075])
 for(const s of [-1,1]){
   const side=[s,0,0]
   // The lip surrounds a genuinely open wheel well. Each successive
   // section blends onto the stamped side panel above the tyres.
   const wing=(i,v)=>{
     const [z,y]=rails[i]
     const [x,py,,ao]=coat(z,v)
     const k=(y-step)/(sill(z)-step),lift=k*(1-v)
     return [s*(x+lift*.094),py+lift*(sill(z)-step),z,mix(ao,1,k)]
   }
   const sections=rails.map((_,i)=>i)
   patch(body,side,sections,profile.slice(1),wing)
   patch(suv||van?trim:body,side,sections,[0,.09],wing)
   patch(cavity,down,sections,pair,(i,t)=>{
     const [x,y,z]=wing(i,0)
     return [x-s*.31*t,y,z]
   })
   for(const axle of [front,back]){
     const coords=[-.31,0,...range(16).slice(1).map(x=>PI*x),PI+.31]
     const lip=(angle,r)=>{
       const a=Math.min(PI,Math.max(0,angle)),z=axle-(wheelRadius+r)*cos(a)
       const y=angle===a?tyre+(wheelRadius+r)*sin(a):step
       const outer=sideWidth(z)+.012
       return [s*(outer-r*.21-.035*Math.max(0,(tyre-y)/.16)),y,z,r?.97:.58]
     }
     patch(suv?trim:body,side,coords,[0,.016,.035],lip)
     patch(suv?trim:body,side,coords,[0,.086],(a,d)=>{
       const [x,y,z]=lip(a,.035)
       return [x-s*d,y+.008,z+Math.sign(z-axle)*.24*d]
     })
     patch(cavity,side,coords,[0,.28],(a,d)=>{
       const [x,y,z]=lip(a,0)
       return [x-s*d,y-.016*d,z+(axle-z)*.11*d]
     })
     patch(cavity,side,[-wheelRadius,wheelRadius],[step,tyre+wheelRadius],(u,v)=>[s*(w-.289),v,axle+u])
   }
   // Beltline, sculpted side panes, pillars and quarter light.
   const windowPt=(t,v,d=0)=>{
     const [x,y,z]=sideGlass(t,v)
     return [s*(x+d),y,z]
   }
   const post=van?.388:sedan?.484:.47
   const edges=[0,.055,.2,post,.65,.785,.907,.966,1]
   if(!parts)patch(body,side,edges,range(5),(t,v)=>windowPt(t,v))
   const panes=van?[[.034,post]]:[[.03,post],[post,.808],[.808,sedan?.938:.956]]
   function pane(ink,a,b,base,cap,d){
     patch(ink,side,range(4),[base,(base+cap)/2,cap],(u,v)=>{
       const t=mix(a,b,u)
       const offset=Math.max(0,v-.67)**2*(b>.89?.4:.05)
       const start=a<.1?.06*(1-v)**3:0
       const end=b>.89?(sedan?.055:.022)*v:0
       return [...windowPt(t+start*(1-u)-(offset+end)*u,v,d),.58+.53*v]
     })
   }
   if(parts){
     // Glazing sits inside the painted A/C pillars and black perimeter seal.
     const edge=(a,b,y,h,mat=body)=>patch(mat,side,range(6),range(4),
       (u,v)=>windowPt(mix(a,b,u),mix(y,h,v)))
     edge(0,1,0,.087)
     edge(0,1,.922,1)
     edge(0,.058,.087,.922)
     edge(panes.at(-1)[1]-.027,1,.087,.922)
     edge(.058,panes.at(-1)[1]-.027,.087,.124,trim)
     edge(.058,panes.at(-1)[1]-.027,.874,.922,trim)
     for(const [a,b] of panes){
       if(a!==panes[0][0])edge(a-.022,a+.022,.124,.874,trim)
       const start=a===panes[0][0]?.058:a+.022,end=b===panes.at(-1)[1]?b-.027:b-.022
       glazing.patch(a===panes[0][0]?glass:tint,side,range(6),range(4),
         (u,v)=>windowPt(mix(start,end,u),mix(.124,.874,v)))
     }
   }else{
     pane(trim,.03,panes.at(-1)[1],.018,.976,.012)
     for(const [a,b] of panes)pane(a===.03||van?glass:tint,a+.012,b-.011,.083,.912,.021)
   }
   if(van){
     pane(darkPanel,post+.01,.97,.09,.844,.01)
     pane(body,post+.019,.956,.117,.82,.016)
   }
   patch(suv||van?trim:chrome,side,edges,[.006,.046],(t,v)=>windowPt(t,v,.024))
   // Door gaskets follow the shoulder line, staying clear of both arches.
   for(const z of [front+wheelRadius+.062,mix(lo,hi,post),back-wheelRadius-.063]){
     const panel=(u,v)=>{
       const [x,y]=coat(z,v)
       return [s*(x+.005),y,z+u-.032*(1-v)**2]
     }
     patch(darkPanel,side,[0,.009],profile.slice(1),panel)
     if(z<front+wheelRadius+.08)continue
     patch(darkPanel,side,[-.227,-.083],[.672,.726],panel)
     patch(body,side,[-.242,-.181,-.091,-.061],[.686,.699,.728],(u,v)=>{
       const [x,y,a]=panel(u,v)
       return [x+s*(.016+.018*sin((u+.242)*PI/.181)),y,a]
     })
   }
   // Shell mirrors, black stalk, inset reflector, fitted roof rails.
   const mirrorZ=lo+.37,ym=sill(mirrorZ)+.111
   patch(trim,side,[w-.134,w+.064],[0,.048],(x,h)=>[s*x,ym-.07+h,mirrorZ+.07])
   const mirror=(a,z)=>[s*(w+.017+cos(a)*.097*(1-z*z)),ym+.055*sin(a)*(1-z*z),mirrorZ+.097*z]
   patch(body,(a,z)=>[s*cos(a),sin(a),z],range(10).map(k=>k*PI*2),[-.971,-.63,-.22,.43],mirror)
   patch(alloy,[0,0,1],range(10).map(k=>k*PI*2),[.43,.99],(a,z)=>{
     const [x,y]=mirror(a,z)
     return [x,y,mirrorZ+.049]
   })
   if(suv||van)patch(trim,up,range(6),[-.044,0,.044],(t,u)=>{
     const [x,y,z]=sideGlass(.07+t*.85,1)
     return [s*(x-.052+u),y+.1*sin(PI*t)**.5-Math.abs(u),z]
   })
 }
 // Front and rear share a wrapping bumper section, with distinct lamp,
 // intake and diffuser contours. All offsets are in local metres.
 for(const e of [0,1]){
   const sign=e*2-1,normal=[0,0,sign],z=sign*span
   const cap=(u,v,d=0)=>{
     const [x,y,,ao]=coat(z,v)
     return [u*(x+d*.62),y+.075*(1-v)+.043*v*(1-u*u),sign*(half-.27*u**8+d),ao]
   }
   const columns=[-1,-.988,-.963,-.92,-.85,-.73,-.54,-.28,0,.28,.54,.73,.85,.92,.963,.988,1]
   patch(body,normal,columns,profile,cap)
   patch(body,up,cross,[0,.16,.59,.89,1],(u,v)=>{
     const [px,y,pz]=ramp(cap(u,1),screen(e,u,0),v)
     return [px+u*.018*sin(PI*v),y+.02*sin(PI*v)*(1+Math.abs(u)**3),pz]
   })
   // Bowed front and rear windscreens with ceramic masks and a centre
   // brake light. The darker lower band suggests the cabin in silhouette.
   if(parts){
     for(const edge of [[0,.08],[.92,1]])patch(trim,normal,cross,edge,(u,v)=>screen(e,u,v))
     for(const s of [-1,1])patch(body,normal,[s,s*.923],[.08,.45,.92],(u,v)=>screen(e,u,v))
     glazing.patch(e?tint:glass,normal,cross.map(u=>u*.923),[.08,.45,.92],(u,v)=>screen(e,u,v))
   }else patch(trim,normal,cross,[0,.07,.45,.924,1],(u,v)=>screen(e,u,v))
   if(!parts)patch(e?tint:glass,normal,range(10).map(k=>(2*k-1)*.9),[.08,.15,.34,.59,.82,.918],(u,v)=>{
     const [x,y,z]=screen(e,u,v)
     return [x,y+.009,z+.013*sign,v<.16?.45:.6+.58*v]
   })
   if(e&&!sedan){
     patch(trim,up,cross,[0,.061,.129],(u,d)=>{
       const [x,y,z]=screen(e,u,1)
       return [x,y-.095*d,z+d]
     })
     patch(stop,normal,[-.147,.147],[-.047,-.025],(u,v)=>{
       const [x,y,z]=screen(e,u,1)
       return [x,y+v,z+.112]
     })
   }
   const ribbon=(ink,a,b,low,high,d=.008)=>patch(ink,normal,columns.filter(k=>k>a&&k<b).concat(a,b).sort((a,b)=>a-b),
     [low,high],(u,v)=>cap(u,v,d))
   ribbon(trim,-.89,.89,.014,.129)
   ribbon(alloy,-.73,.73,.052,.082,.011)
   if(!e&&suv&&parts){
     ribbon(drl,-.57,.57,.774,.789,.012)
     ribbon(trim,-.698,.698,.112,.329,.014)
     for(const v of [.165,.231,.297])ribbon(alloy,-.64,.64,v,v+.014,.022)
   }else if(!e){
     patch(trim,normal,range(8),[.1,.23,.4,.63,.72,.77],(u,v)=>cap((u*2-1)*(.63-.18*v),v,.012))
     for(const v of [.17,.245,.32,.407,.63,.7])ribbon(alloy,-.505,.505,v,v+.014,.018)
     ribbon(chrome,-.661,.661,.741,.769,.02)
   }else{
     ribbon(trim,-.36,.36,.402,.646)
     ribbon(chrome,-.398,.398,.66,.688,.011)
     if(parts&&suv)ribbon(stop,-.48,.48,.759,.791,.019)
     if(parts&&van)ribbon(trim,-.006,.006,.684,.995,.018)
   }
   const plate=e?.521:.492
   ribbon(cavity,-.331,.331,plate-.094,plate+.094,.027)
   ribbon([0xf0b128,.4,.14],-.312,.312,plate-.076,plate+.076,.031)
   ribbon([0x264d89,.35,.14],-.312,-.26,plate-.076,plate+.076,.038)
   // Fictional fleet code SL plus a short segment number. No real plates.
   const registration=/^SL-\d{6,10}$/.test(parts?.reg)?[109,56,64,...[...parts.reg.slice(3)].map(n=>[63,6,91,79,102,109,125,7,127,111][n])]:null
   for(const [i,bits] of (registration||[109,56,63,[6,91,79,102][type]]).entries()){
     const x=registration?-.222+i*.504/registration.length:-.16+i*.114
     const stretch=registration?6.44/registration.length:1
     for(const [k,[a,b,y,h]] of [[0,.058,.05,.06],[.047,.058,0,.05],[.047,.058,-.05,0],
       [0,.058,-.06,-.05],[0,.011,-.05,0],[0,.011,0,.05],[0,.058,-.006,.006]].entries()){
       if(bits>>k&1)ribbon(trim,x+a*stretch,x+b*stretch,plate+y,plate+h,.036)
     }
   }
   for(const s of [-1,1]){
     // Sweep the light guide onto both front wings. Side repeaters are
     // separate material channels, activated only when the car turns.
     function lens(ink,a,b,base,top,d){
       const points=columns.filter(k=>k>a&&k<b)
       patch(ink,normal,[a,...points,b],[base,top],(u,v)=>{
         const rise=(u-.43)*(e?.047:.2)
         return cap(s*u,v+rise,d)
       })
     }
     lens(e?red:trim,.451,1,.623,.823,.015)
     lens(e?stop:drl,.484,1,.762,.797,.023)
     lens(e?stop:chrome,.635,.944,.683,.735,.019)
     lens(indicator,.927,.979,.653,.737,.024)
     if(parts&&(van&&e||type===0)){
       lens(e?red:trim,.805,.933,.317,.676,.021)
       lens(e?stop:drl,.846,.873,.344,.667,.026)
     }
     lens(e?red:trim,.68,.913,.134,.238,.014)
     lens(e?stop:alloy,.73,.863,.151,.183,.022)
     const branch=(u,v)=>{
       const [x,y]=coat(z,v)
       return [s*(x+.016),y+u*.064,z-sign*u]
     }
     const y=e?.713:.801
     patch(e?red:trim,[s,0,0],[0,.081,.153],[y-.053,y+.073],branch)
     patch(e?stop:chrome,[s,0,0],[0,.138],[y+.014,y+.045],(u,v)=>{
       const [x,h,a]=branch(u,v)
       return [x+.004*s,h,a]
     })
   }
 }
 patch(cavity,down,[-.603,.603],parts?[front-.26,back+.26]:[-span,span],(x,z)=>[x,step,z])
 // Revolved tyre sidewalls include a contact shoulder, rim bead, brake
 // rotor, dished spokes and hub. Share one offset per axle for the shader.
 if(parts){
   parts.glass=glazing.build()
   parts.wheels=[]
 }
 for(const s of [-1,1])for(const z of [front,back]){
   const rim=parts&&panels()
   if(rim)patch=rim.patch
   else wheel(tyre,z)
   const point=(a,r,d)=>[s*(w+d),tyre+cos(a)*r*tyre,z+sin(a)*r*tyre]
   const ring=(ink,profile,out=()=>[s,0,0])=>patch(ink,out,range(parts?48:24).map(k=>2*PI*k),
     profile,(a,[r,d])=>point(a,r,d))
   ring(cavity,[[.02,-.243],[.899,-.243]],()=>[-s,0,0])
   ring(rubber,[[.885,-.243],[.995,-.219],[1,-.064],[.944,-.039]],a=>[0,cos(a),sin(a)])
   ring(rubber,[[.944,-.039],[.869,-.028],[.708,-.038]])
   ring(chrome,[[.708,-.038],[.675,-.029],[.62,-.036]])
   ring(trim,[[.62,-.036],[.601,-.088],[.55,-.091]])
   ring([0x42484f,.49,.39],[[.55,-.091],[.034,-.091]])
   ring(chrome,[[.192,-.03],[.028,-.023]])
   if(parts){
     for(const r of [.74,.781,.866])ring(trim,[[r,-.028],[r+.019,-.026]])
     for(const d of [-.105,-.151,-.193])ring(cavity,[[1.001,d],[1.001,d+.008]],a=>[0,cos(a),sin(a)])
     ring(trim,[[.14,-.025],[.012,-.017]])
     ring(alloy,[[.414,-.09],[.506,-.088]])
   }
   const spokes=sedan?7:suv?6:5
   for(let i=0;i<spokes;i++){
     const angle=i*2*PI/spokes
     for(const branch of [-1,1]){
       patch(chrome,[s,0,0],[-1,1],[.123,.36,.657],(u,r)=>{
         const d=r<.36?.11:.062
         return point(angle+u*d+branch*(r>.4?.159:d),r,-.025-.012*r)
       })
     }
   }
   if(rim){
     const x=s*(w-.134)
     parts.wheels.push({x,z,geometry:rim.build().translate(-x,-tyre,-z)})
   }
 }
 const geometry=build()
 geometry.name=['Sira hatch','Nahr saloon','Jabal crossover','Sahl cargo'][type]
 return geometry
}

// The map's parked instances, moving traffic and patrols all share these
// immutable buffers. Release once the last district consumer has gone.
let models,users=0
export function acquireStreetCars(){
 models??=carProfiles.map((_,i)=>streetCar(i))
 users++
 let held=true
 return {models,release(){
   if(!held)return
   held=false
   if(!--users){
     for(const model of models)model.dispose()
     models=null
   }
 }}
}
export const carDetailDistance=[17,26,35,43]
