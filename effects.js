import * as T from 'three'
import {streets,height} from './data'
const {sin,cos,PI}=Math
const dark=0x191e29,red=0xd01619,white=0xeff5fa
export function vehicle(paint,ambulance=false){
 // All of the coachwork, trim and four wheels share one coloured buffer.
 // The front points down -Z. Maintain the same collision and parking envelope.
 const xyz=[],colors=[],rgb=new T.Color(),trim=0x9caab5,ink=0x10141a
 const wagon=(paint&1)===0
 function face(color,a,b,c,d){
   rgb.set(color)
   for(const v of d?[a,b,c,a,c,d]:[a,b,c]){
     xyz.push(...v);colors.push(rgb.r,rgb.g,rgb.b)
   }
 }
 function strip(a,b,shades){
   for(let i=1;i<a.length;i++)face(shades[i-1],a[i-1],b[i-1],b[i],a[i])
 }
 function shape(color,x,y,z,w,h,d,angle=0){
   const edge=s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([j,k])=>
     [x+s*w/2,y+(j*h*cos(angle)-k*d*sin(angle))/2,z+(j*h*sin(angle)+k*d*cos(angle))/2])
   const a=edge(-1),b=edge(1)
   face(color,...a);face(color,...b)
   strip([...a,a[0]],[...b,b[0]],[color,color,color,color])
 }
 function wheel(s,z){
   const x=ambulance?1.055:.944
   const point=(a,r,t=0)=>[s*(x+t),.338+r*cos(a),z+r*sin(a)]
   const section=a=>[point(a,.338,-.209),point(a,.338,-.028),point(a,.304),point(a,.22),
     point(a,.204,.009),point(a,.193,-.013)]
   for(let i=0;i<20;i++){
     const a=i*PI/10,b=(i+1)*PI/10
     strip(section(a),section(b),[ink,0x24262a,0x14171c,0xbfc8ce,0x687381])
     face(0x262d34,point(a,.193,-.013),point(b,.193,-.013),point(a,0,-.013))
   }
   for(let i=0;i<6;i++){
     const a=i*PI/3
     face(trim,point(a-.45,.047,.018),point(a-.06,.205,.004),
       point(a+.103,.205,.004),point(a+.41,.047,.018))
     face(0x74818d,point(a,.055,.019),point(a+PI/3,.055,.019),point(a,0,.027))
   }
 }
 // Cut the wheel openings into the lower sill rather than letting the
 // tyres protrude through a solid body. Crown the hood at the centre.
 /** @type {Array<[number,number,number,number]>} */
 const sections=[[-2.265,.31,.724,.764],[-2.19,.25,.843,.834],[-1.96,.213,.885,.895]]
 for(const axle of [-1.406,1.406]){
   if(axle>0)sections.push([0,.195,.895,.978])
   sections.push([axle-.392,.213,.9,axle<0?.91:1.021])
   for(let j=0;j<=8;j++){
     const z=axle-.388*cos(PI*j/8)
     sections.push([z,.326+.395*sin(PI*j/8),.922,axle<0?.952+.096*(z-axle):1.01-.032*(z-axle)])
   }
   sections.push([axle+.392,.213,.905,axle<0?.99:.997])
 }
 sections.push([1.94,.219,.894,.98],[2.19,.25,.834,.957],[2.265,.309,.738,.903])
 shape(ink,0,.412,0,1.385,.385,4.36)
 const recess=rgb.set(paint).multiplyScalar(.49).getHex()
 for(const s of [-1,1]){
   const section=([z,y,w,h])=>[[s*.69,y+.04,z],[s*(w-.046),y,z],[s*w,y+.031,z],
     [s*w,h-.134,z],[s*(w-.021),h-.057,z],[s*(w-.09),h,z],[0,h+.023,z]]
   let prev
   for(const row of sections){
     const next=section(row)
     if(prev)strip(prev,next,[ink,recess,paint,paint,paint,paint])
     prev=next
   }
   for(const row of [sections[0],sections.at(-1)]){
     const [,a,b,c,d,e,f]=section(row),g=[0,a[1],a[2]]
     face(paint,g,a,b,c);face(paint,g,c,d,e);face(paint,g,e,f)
   }
   wheel(s,-1.406);wheel(s,1.406)
   shape(dark,s*.89,.233,0,.055,.066,1.982)
   if(!ambulance){
     // Roof and pillars follow the sloped windshields. The wagon keeps
     // the high roofline behind the rear seats, with a shorter rear glass.
     const cabin=[[-1.31,.912,.967,.81],[-1.197,.915,1.048,.807],
       [-.605,.924,1.399,.714],[-.5,.925,1.439,.705],[-.264,.927,1.471,.699],
       [.164,.936,1.481,.696],[.255,.939,1.481,.696],
       [wagon?1.19:.95,.947,wagon?1.462:1.411,.689],
       [wagon?1.43:1.062,.95,wagon?1.422:1.359,.704],
       [wagon?1.823:1.689,.96,1.025,.796],[wagon?1.859:1.725,.96,.972,.809]]
     const glass=[paint,0x344757,0x354758,0x334757,0x334757,ink,0x2b3f50,paint,0x2c394b,paint]
     let previous
     for(const [i,[z,y,h,w]] of cabin.entries()){
       const edge=[.85*s,y,z],top=[s*w,h,z]
       const panel=[edge,[.848*s,y+.016,z],[w*s,h-.033,z],top,[s*(w-.065),h+.018,z],[0,h+.033,z]]
       if(i){
         const roof=i===2||i===9?0x354856:paint
         strip(previous,panel,[trim,glass[i-1],ink,paint,roof])
       }
       previous=panel
     }
     for(const z of [.203,-.968,.981])shape(recess,s*.905,.576,z,.009,.57,.012)
     for(const z of [.008,.872])shape(trim,s*.915,.816,z,.035,.032,.169)
     shape(ink,s*.916,1.021,-.946,.2,.046,.068)
     shape(paint,s*1.012,1.071,-.962,.18,.096,.122)
     shape(trim,s*1.012,1.067,-.898,.163,.067,.012)
   }
   const lamp=(x,y,z)=>[s*x,y,z]
   face(0xd1e8fc,lamp(.351,.636,-2.274),lamp(.734,.663,-2.27),
     lamp(.789,.748,-2.262),lamp(.377,.731,-2.274))
   face(0xbed3ed,lamp(.734,.663,-2.27),lamp(.863,.691,-2.201),
     lamp(.859,.77,-2.201),lamp(.789,.748,-2.262))
   face(0xbed3ed,lamp(.863,.691,-2.201),lamp(.89,.718,-2.015),
     lamp(.89,.801,-2.015),lamp(.859,.77,-2.201))
   face(0xfafefa,lamp(.385,.643,-2.281),lamp(.716,.669,-2.278),
     lamp(.726,.693,-2.277),lamp(.36,.659,-2.28))
   shape(0xe38b27,s*.752,.702,-2.253,.047,.065,.032)
   shape(ink,s*.603,.425,-2.271,.173,.108,.033)
   shape(0xadc3cb,s*.6,.437,-2.289,.112,.032,.013)
   if(!ambulance){
     face(0xbd1117,lamp(.309,.74,2.272),lamp(.726,.693,2.27),lamp(.741,.826,2.27),lamp(.309,.811,2.272))
     face(0xbb121c,lamp(.726,.693,2.27),lamp(.859,.714,2.205),lamp(.86,.841,2.205),lamp(.741,.826,2.27))
     face(0xbb121c,lamp(.859,.714,2.205),lamp(.905,.754,1.967),lamp(.902,.848,1.967),lamp(.86,.841,2.205))
     shape(0xff4132,s*.538,.787,2.281,.372,.019,.009)
     shape(trim,s*.566,.74,2.278,.234,.017,.012)
     shape(red,s*.552,.416,2.272,.163,.032,.013)
   }
 }
 shape(ink,0,.551,-2.27,.706,.244,.032)
 for(let i=0;i<4;i++)shape(0x546373,0,.458+i*.057,-2.288,.671,.012,.009)
 shape(0xeab444,0,.514,-2.298,.398,.103,.016)
 shape(trim,0,.679,-2.299,.109,.035,.013)
 shape(ink,0,.349,-2.255,1.39,.062,.056)
 if(ambulance){
   shape(white,0,1.616,.914,2.064,1.84,3.45)
   shape(white,0,.493,.039,2.064,.45,1.68)
   shape(white,0,.493,2.243,2.064,.45,.79)
   shape(white,0,1.743,-.255,1.82,.141,1.658)
   shape(0x203857,0,1.321,-.913,1.738,.774,.225)
   shape(0x203857,0,1.31,-1.222,1.76,.912,.102,.519)
   for(const s of [-1,1]){
     face(0x354250,[s*.88,.879,-1.5],[s*.88,1.721,-1.031],[s*.88,1.72,-.77],[s*.88,.879,-.77])
     shape(white,s*.884,1.293,-1.256,.044,.929,.068,.519)
   }
   shape(red,0,.933,.914,2.075,.217,3.48)
   shape(red,0,.518,.039,2.073,.057,1.68)
   shape(red,0,.518,2.243,2.073,.057,.79)
   for(let s of [-1,1]){
     shape(0x293952,s*.479,1.825,2.64,.779,.578,.047)
     shape(0xff3030,s*.926,.843,2.65,.11,.726,.052)
     for(let [a,b] of [[.16,.69],[.69,.16]]){
       shape(red,s*1.035,1.762,.666,.034,a,b)
       shape(red,s*.478,1.812,2.667,a*.56,b*.56,.024)
     }
   }
   shape(dark,0,1.383,2.659,.025,2.228,.022)
 }
 shape(ink,0,.59,ambulance?2.67:2.274,.531,.15,.032)
 shape(0xf5b443,0,.59,ambulance?2.689:2.294,.479,.106,.019)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 const result=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.28,side:T.DoubleSide}))
 result.receiveShadow=true
 return result
}
function glowMap(){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'white');g.addColorStop(.16,'#ffffff99');g.addColorStop(.5,'#ffffff22');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 return new T.CanvasTexture(c)
}
export function effects(scene){
 const map=glowMap()
 const flare=(color,add=true)=>new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}))
 const glow=flare(0xff260c),rescue=vehicle(white,true)
 const redLamp=flare(0xff180d),blueLamp=flare(0x117cff)
 for(const [sign,lamp] of [[1,redLamp],[-1,blueLamp]]){
   const light=new T.Mesh(new T.BoxGeometry(.75,.151,.31),new T.MeshBasicMaterial({color:lamp.material.color}))
   light.position.set(sign*.42,2.608,-.561)
   rescue.add(light,lamp);lamp.position.copy(light.position);lamp.position.y+=.11
 }
 const fleet=[vehicle(0xb43828),vehicle(0x294d71),vehicle(0xe9e6d6),vehicle(0x676773)]
 const traffic=streets.filter(r=>['residential','tertiary','trunk'].includes(r.kind)).map(r=>{
   const route=new T.CatmullRomCurve3(r.points.map(([x,z])=>new T.Vector3(x,.103,z)))
   return {route,length:route.getLength()}
 }).filter(r=>r.length>126).map(({route,length},i)=>{
   const car=fleet[i%4].clone()
   scene.add(car)
   return {car,route,length,offset:(i+1)*119}
 })
 scene.add(glow,rescue)
 const particles=Array.from({length:36},()=>{
   const m=flare(0xdab580,false)
   m.visible=false;scene.add(m);return {m,life:0}
 })
 let cursor=0
 return function update(p,time,dt,b){
   const {x,z,a,v,fall}=p,y=height(x,z)
   const impact=[]
   for(const {car,route,length,offset} of traffic){
     const t=((time*7+offset)/length)%2,s=t<1?1:-1,k=t<1?t:2-t
     const pos=route.getPointAt(k),dir=route.getTangentAt(k)
     const X=pos.x-s*dir.z*1.52,Z=pos.z+s*dir.x*1.52
     const grade=height(X+s*dir.x*.5,Z+s*dir.z*.5)-height(X-s*dir.x*.5,Z-s*dir.z*.5)
     const bank=height(X-s*dir.z*.5,Z+s*dir.x*.5)-height(X+s*dir.z*.5,Z-s*dir.x*.5)
     car.rotation.set(Math.atan(grade),Math.atan2(-s*dir.x,-s*dir.z),Math.atan(bank),'YXZ')
     car.position.set(X,height(X,Z)+.103,Z)
     const d=Math.hypot(x-car.position.x,z-car.position.z)
     car.visible=d<164&&(!p.entry||d>9)&&k>.01&&k<.99
     if(d<8&&car.visible)impact.push({x:car.position.x,z:car.position.z,w:1.12+Math.abs(dir.x),d:1.12+Math.abs(dir.z)})
   }
   p.traffic=impact
   const offset=fall?Math.max(-.4,12-5.8*fall):0
   const X=fall?x+2.6*cos(a)+sin(a)*offset:-103,Z=fall?z-2.6*sin(a)+cos(a)*offset:159
   const slope=height(X-.5*sin(a),Z-.5*cos(a))-height(X+.5*sin(a),Z+.5*cos(a))
   const bank=height(X+.5*cos(a),Z-.5*sin(a))-height(X-.5*cos(a),Z+.5*sin(a))
   rescue.position.set(X,height(X,Z)+.12,Z)
   rescue.rotation.set(fall?Math.atan(slope):0,fall?a:0,fall?Math.atan(bank):0,'YXZ')
   redLamp.visible=!!fall&&sin(time*18)>0;blueLamp.visible=!!fall&&!redLamp.visible
   redLamp.scale.setScalar(3);blueLamp.scale.setScalar(3)
   b.g.localToWorld(glow.position.set(0,.97,.29))
   glow.scale.setScalar(p.brake?1.14:.63);glow.material.opacity=p.brake?.94:.56;glow.visible=!fall&&!p.entry
   b.tail.material.color.setScalar(p.brake?2.8:1)
   if(!p.airborne&&(p.dirt||p.brake||p.boost)&&Math.abs(v)>5){
     const {m}=particles[cursor]
     particles[cursor].life=.64;cursor=(cursor+1)%particles.length
     m.position.set(x+sin(a)*.26+Math.random()*.21,y+.2,z+cos(a)*.26)
     m.material.color.set(p.dirt?0xe3b281:p.boost?0x74cfff:0xbabcc2)
     m.visible=true
   }
   for(const part of particles)if(part.life>0){
     const {m}=part;part.life=Math.max(0,part.life-dt)
     m.scale.setScalar(.35+(1-part.life)*1.25);m.position.y+=dt*.9
     m.material.opacity=part.life*.67;m.visible=part.life>0
   }
 }
}
