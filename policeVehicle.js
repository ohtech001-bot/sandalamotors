import * as T from 'three'
import {carProfiles} from './parkedCar.js'
import {acquireStreetCars,streetFinish} from './streetCars.js'

// The markings are fictional. The car is built from the game's own hatchback.
// A single atlas holds both body badges and the mirrored side stripes.
function livery(medical){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=256
 const c=canvas.getContext('2d')
 c.fillStyle=medical?'#a71e31':'#12264d';c.fillRect(0,0,1024,256)
 c.fillStyle='#388ee8';c.fillRect(0,0,1024,16)
 c.fillStyle='#f2bc51';c.fillRect(0,220,1024,6)
 for(const x of [15,826])for(let i=0;i<4;i++){
   c.fillStyle=i%2?'#cee2f3':'#4c85c5'
   c.fillRect(x+46*i,75,46,41);c.fillRect(x+46*i,157,46,41)
   c.fillStyle=i%2?'#4c85c5':'#cee2f3'
   c.fillRect(x+46*i,116,46,41)
 }
 c.fillStyle='#fff';c.textAlign='center'
 c.font='bold 138px Arial';c.direction='rtl';c.fillText(medical?'إسعاف':'شرطة',512,139)
 c.font='bold 65px Arial';c.direction='ltr';c.fillText(medical?'E M E R G E N C Y':'S A N D A L A   •   P A T R O L',512,204,496)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
function glowMap(){
 const n=48,pixels=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const d=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2
   pixels.set([255,255,255,Math.round(255*Math.max(0,1-d)**2.6)],(y*n+x)*4)
 }
 const texture=new T.DataTexture(pixels,n,n)
 texture.magFilter=T.LinearFilter;texture.needsUpdate=true
 return texture
}

export function policeVehicle(scene,height,medical=false){
 const type=medical?3:0,lift=medical?.388:0
 const group=new T.Group()
 group.name=medical?'Sandala rescue':'Sandala patrol';group.visible=false;scene.add(group)
 const pieces=new Set(),materials=new Set()
 const box=new T.BoxGeometry(),plaque=new T.PlaneGeometry()
 const glow=glowMap(),badge=typeof document!=='undefined'?livery(medical):null
 function mesh(geometry,material,x,y,z,w=1,h=1,d=1){
   const m=new T.Mesh(geometry,material)
   pieces.add(geometry);materials.add(material)
   m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m)
   return m
 }
 const fleet=acquireStreetCars(),finish=streetFinish(type),drive=finish.userData.drive
 const car=mesh(fleet.models[type],finish,0,0,0)
 pieces.delete(car.geometry)
 let lastX,lastZ,lastSpeed=0
 car.castShadow=car.receiveShadow=true
 const navy=new T.MeshStandardMaterial({color:0x102547,roughness:.39})
 const stripe=new T.MeshStandardMaterial({map:badge,color:badge?0xffffff:0x183b75,roughness:.41})
 const running=new T.MeshBasicMaterial({color:0xfff7da})
 mesh(box,navy,0,1.49+lift,.17,1.19,.068,.29)
 mesh(box,running,0,1.55+lift,.17,.37,.084,.228)
 mesh(plaque,stripe,0,medical?1.32:.826,medical?2.235:2.025,medical?1.38:.701,medical?.36:.128)
 const lights=[]
 for(const s of [-1,1]){
   mesh(plaque,stripe,s*(medical?.905:.88),medical?.628:.553,0,medical?3.12:1.81,.381).rotation.y=s*Math.PI/2
   mesh(box,navy,s*.877,.769,0,.017,.024,2.86)
   if(medical){
     const red=new T.MeshStandardMaterial({color:0xba2029,roughness:.45})
     mesh(box,red,s*.886,.88,0,.023,.068,3.45)
     mesh(box,red,s*.64,1.99,1.58,.25,.086,.13)
     mesh(box,running,s*.64,2.04,1.58,.17,.04,.11)
   }
   const color=s<0?0xff2125:0x247bff
   const lamp=new T.MeshBasicMaterial({color,toneMapped:false})
   mesh(box,lamp,s*.404,1.575+lift,.17,.448,.128,.267)
   mesh(box,lamp,s*.28,.572,medical?-2.24:-2.027,.195,.045,.019)
   const flare=new T.SpriteMaterial({color,map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
   const light=new T.Sprite(flare)
   light.position.set(s*.41,1.67+lift,.17)
   group.add(light);materials.add(flare)
   const pool=mesh(plaque,new T.MeshBasicMaterial({color,map:glow,depthWrite:false,transparent:true,
     blending:T.AdditiveBlending}),s*1.03,.087,0,5.8,6.8)
   pool.rotation.x=-Math.PI/2
   lights.push({s,light,lamp,pool,color})
 }
 return {
   hide(){group.visible=false;lastX=lastZ=undefined;lastSpeed=0},
   update(unit,time,reduced){
     const {x,z,a}=unit,dx=Math.sin(a)*1.45,dz=Math.cos(a)*1.45
     const pitch=Math.atan((height(x-dx,z-dz)-height(x+dx,z+dz))/2.9)
     const roll=Math.atan((height(x+dz,z-dx)-height(x-dz,z+dx))/2.9)
     if(lastX!==undefined)drive.x=(drive.x-Math.hypot(x-lastX,z-lastZ)/carProfiles[type][2])%(2*Math.PI)
     drive.y=1.65;drive.z=unit.v<lastSpeed||unit.v<.3?2.2:0
     lastX=x;lastZ=z;lastSpeed=unit.v
     group.visible=true
     group.position.set(x,height(x,z)+.036,z)
     group.rotation.set(pitch,a,roll,'YXZ')
     const pulse=reduced?0:Math.sin(time*10.5)
     for(const {s,light,lamp,pool,color} of lights){
       const power=.58+s*.42*pulse
       lamp.color.setHex(color).multiplyScalar(power*2)
       light.scale.setScalar(.68+power*1.4);light.material.opacity=power
       pool.material.opacity=power*.52
     }
   },
   dispose(){
     group.removeFromParent()
     fleet.release()
     for(const g of pieces)g.dispose()
     for(const m of materials)m.dispose()
     badge?.dispose();glow.dispose()
   }
 }
}
