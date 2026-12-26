import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {streets,height} from './data'
const {sin,cos,PI}=Math
const dark=0x191e29,red=0xd01619,white=0xeff5fa
export function vehicle(paint,ambulance=false){
 const parts=[],wheels=new T.CylinderGeometry(.338,.338,.225,16)
 const temp=new T.Object3D()
 function shape(color,x,y,z,w,h,d,angle=0,tire=false){
   temp.position.set(x,y,z);temp.rotation.set(angle,0,tire?PI/2:0)
   temp.updateMatrix()
   const geo=tire?wheels.toNonIndexed():new RoundedBoxGeometry(w,h,d,1,Math.min(.09,w/5,h/5,d/5))
   geo.applyMatrix4(temp.matrix)
   const rgb=new T.Color(color),colors=new Float32Array(geo.attributes.position.count*3)
   for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
   geo.setAttribute('color',new T.BufferAttribute(colors,3))
   parts.push(geo)
 }
 shape(dark,0,.345,0,1.75,.27,4.36)
 shape(paint,0,.65,0,1.84,.62,4.55)
 shape(0x202b3e,0,1.08,.14,1.67,.58,2.27)
 shape(0x263649,0,1.068,-1.14,1.65,.38,.84,.65)
 shape(paint,0,1.384,.13,1.688,.09,2.14)
 shape(0x243144,0,1.083,1.34,1.62,.29,.74,-.8)
 shape(dark,0,.619,-2.284,.98,.29,.03)
 for(let sign of [-1,1]){
   shape(paint,sign*.818,1.108,.225,.069,.519,.096)
   shape(paint,sign*.935,1.091,-.96,.236,.125,.161)
   shape(0xffffcc,sign*.596,.806,-2.252,.525,.114,.079)
   shape(0xff151d,sign*.581,.796,2.262,.582,.099,.07)
   for(let s of [-1,1]){
     shape(0x0f141e,sign*.857,.353,s*1.406,1,1,1,0,true)
     shape(0x969da1,sign*.969,.346,s*1.406,.035,.366,.366)
   }
 }
 if(ambulance){
   shape(white,0,1.376,.914,2.064,2.32,3.45)
   shape(white,0,1.599,-.255,1.82,.37,1.658)
   shape(0x203857,0,1.264,-1.273,1.76,.623,.35,.409)
   shape(red,0,.933,.914,2.075,.217,3.48)
   shape(red,0,.518,.914,2.073,.057,3.48)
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
 shape(white,0,.59,ambulance?2.67:2.288,.494,.129,.032)
 const result=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.27}))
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
