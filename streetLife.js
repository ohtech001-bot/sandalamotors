import * as T from 'three'
import {generator,contains,overlaps,bounds} from './habitatIndex.js'

const {sin,cos,min,max,PI,hypot}=Math
// Fictional adults, confined to the middle of the 1.22 m residential
// frontage strip in earthRoads. A route ends before any gap or junction.
export function sidewalkRoutes(geo,net,habitat,blocked){
 const routes=[],avoid=geo.landuse.filter(l=>['school','pitch','playground'].includes(l.kind))
   .map(l=>({points:l.points,box:bounds(l.points)}))
 const sensitive=geo.landmarks.filter(l=>['school','mosque','playground'].includes(l.kind))
 for(const {road,a,b,length,r} of net.segments){
   if(road.kind!=='residential'||road.surface!=='asphalt'||road.oneway||road.roundabout||['lane','yard'].includes(road.section)||
      road.access==='private'||length<19||a.island!==net.largest||
      !contains(geo.village.ring,(a.x+b.x)/2,(a.z+b.z)/2))continue
   const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
   for(const side of [-1,1]){
     const x=a.x+dz*side*(r+.68),z=a.z-dx*side*(r+.68)
     let start=6
     for(let t=start;t<=length-4;t+=.5){
       const u=x+t*dx,v=z+t*dz
       if(t<=length-5&&contains(geo.village.ring,u,v)&&!geo.exclusions.some(q=>contains(q,u,v))&&
          habitat.clearance(u,v)>.63&&!habitat.blocked(u,v,1.33)&&!blocked(u,v,1.5)&&
          !habitat.sanctuary(u,v,15)&&!avoid.some(l=>overlaps(l,u,v,4))&&
          !sensitive.some(l=>hypot(l.x-u,l.z-v)<24))continue
       const span=min(28,t-start-.5)
       if(span>=7){
         const cx=x+dx*(start+span/2),cz=z+dz*(start+span/2)
         routes.push({x:x+dx*start,z:z+dz*start,dx,dz,span,cx,cz,d:hypot(cx,cz+26)})
       }
       start=t+.5
     }
   }
 }
 const chosen=[]
 for(const route of routes.sort((a,b)=>a.d-b.d)){
   if(chosen.every(q=>hypot(route.cx-q.cx,route.cz-q.cz)>min(51,18+route.d*.16)))chosen.push(route)
   if(chosen.length===44)break
 }
 return chosen
}

const coats=[0x416672,0xaa7255,0xd3c6ac,0x405371,0x607257,0x853d42,0x424749]
const jeans=[0x253449,0x494441,0x716054,0x424c58,0x22252a]
const skin=[0xb57955,0x985c3c,0xd39468,0x774831]
export function createStreetLife(scene,geo,net,habitat,height,blocked){
 const random=generator('village walks')
 const walkers=sidewalkRoutes(geo,net,habitat,blocked).map((r,i)=>({
   ...r,id:i,coat:coats[i%coats.length],pants:jeans[i%jeans.length],tone:skin[i%skin.length],
   hair:i%3===1?0x50392b:0x251e1d,scale:.94+random()*.11,
   speed:1.04+random()*.39,t:r.span*(.25+random()*.5),dir:i%2?1:-1,
   phase:random()*2*PI,wait:0,hidden:false
 }))
 const root=new T.Group()
 root.name='Village sidewalks'
 scene.add(root)
 const mesh=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
   new T.MeshStandardMaterial({roughness:.86}),20*12)
 const pixels=new Uint8Array(16*16*4)
 for(let i=0;i<256;i++)pixels[i*4+3]=155*max(0,1-((i%16-7.5)**2+((i>>4)-7.5)**2)/56)**2
 const map=new T.DataTexture(pixels,16,16)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(1.14,1.45).rotateX(-PI/2),
   new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),12)
 for(const batch of [mesh,shadows]){
   batch.count=0;batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(batch)
 }
 const base=new T.Object3D(),piece=new T.Object3D(),color=new T.Color()
 function part(x,y,z,w,h,d,ink,pitch=0){
   piece.position.set(x,y,z);piece.rotation.x=pitch;piece.scale.set(w,h,d)
   piece.updateMatrix();piece.matrix.premultiply(base.matrix)
   mesh.setColorAt(mesh.count,color.setHex(ink));mesh.setMatrixAt(mesh.count++,piece.matrix)
 }
 function draw(w,x,z,amount){
   const y=height(x,z)+.113,yaw=Math.atan2(w.dx*w.dir,w.dz*w.dir)
   base.position.set(x,y+.012,z);base.rotation.set(0,yaw,0)
   base.scale.setScalar(w.scale);base.updateMatrix()
   shadows.setMatrixAt(shadows.count++,base.matrix)
   const bob=.022*amount*cos(2*w.phase),hip=.89+bob,sway=.032*amount*cos(w.phase)
   part(0,hip+.036,0,.179,.15,.126,w.pants)
   part(sway,hip+.32,.014,.208,.346,.143,w.coat,.057)
   part(sway,hip+.49,.022,.246,.117,.125,w.coat)
   part(sway,hip+.612,.03,.076,.108,.075,w.tone)
   part(sway,hip+.754,.044,.102,.141,.115,w.tone)
   part(sway,hip+.825,.023,.109,.09,.119,w.hair)
   if(w.id%3===0)part(sway,hip+.787,.146,.096,.016,.084,w.coat)
   for(const side of [-1,1]){
     // Hips and shoulders counter-swing. Solve each knee from the ankle
     // and hip so the rear foot lifts only during the forward stride.
     const beat=side*sin(w.phase)*amount,swing=max(0,side*cos(w.phase))*amount
     const foot=.27*beat,ankle=.075+.119*swing
     const bend=Math.sqrt(max(0,.435**2-((hip-ankle)**2+foot**2)/4))
     const knee=foot*.5+bend,mid=(hip+ankle)*.5+foot*bend/(hip-ankle)
     const xx=.097*side
     part(xx,(hip+mid)*.5,knee*.5,.09,.264,.1,w.pants,-Math.atan2(knee,hip-mid))
     part(xx,(ankle+mid)*.5,(knee+foot)*.5,.073,.26,.079,w.pants,Math.atan2(knee-foot,mid-ankle))
     part(xx,ankle-.016,foot+.056,.079,.062,.146,w.id%2?0xcec3ad:0x29292b)
     const arm=-beat*.14,ax=side*.218+sway
     part(ax,hip+.343,.01+arm*.5,.066,.183,.073,w.coat,-Math.atan2(arm,.298))
     part(ax,hip+.064,.054+arm*1.5,.054,.165,.06,w.coat,-Math.atan2(.088+arm,.26))
     part(ax,hip-.08,.098+arm*2,.046,.078,.055,w.tone)
   }
 }
 function update(p,dt,options,viewing){
   root.visible=!viewing
   if(viewing)return
   const low=options.graphics===0,late=options.hour<6||options.hour>=21
   const sparse=late||options.weather==='storm'||options.weather==='rain'
   mesh.count=shadows.count=0
   for(const w of walkers){
     if(sparse&&w.id%3||hypot(p.x-w.cx,p.z-w.cz)>(low?73:112))continue
     const range=hypot(w.x+w.dx*w.t-p.x,w.z+w.dz*w.t-p.z)
     if(range<1.9)w.hidden=true
     if(range>26)w.hidden=false
     if(w.hidden)continue
     const amount=options.reduceMotion?0:min(1,max(0,(range-3)/2),.27+min(w.t,w.span-w.t))
     if(w.wait>0){
       if(!options.reduceMotion&&(w.wait-=dt)<=0)w.dir*=-1
     }else if(amount){
       const step=dt*w.speed*amount
       w.t=min(w.span,max(0,w.t+w.dir*step));w.phase+=step*PI/.63
       if(w.t===0||w.t===w.span)w.wait=1.15
     }
     draw(w,w.x+w.dx*w.t,w.z+w.dz*w.t,w.wait>0?0:amount)
     if(shadows.count===(low?5:12))break
   }
   if(mesh.count){
     mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
     shadows.instanceMatrix.needsUpdate=true
   }
 }
 function dispose(){
   root.removeFromParent();map.dispose()
   for(const batch of [mesh,shadows]){
     batch.dispose();batch.geometry.dispose();batch.material.dispose()
   }
 }
 return {update,dispose}
}
