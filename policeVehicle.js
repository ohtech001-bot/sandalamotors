import * as T from 'three'
import {parkedCar} from './parkedCar.js'

// The markings are fictional. The car is built from the game's own hatchback.
// A single atlas holds both body badges and the mirrored side stripes.
function livery(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=256
 const c=canvas.getContext('2d')
 c.fillStyle='#12264d';c.fillRect(0,0,1024,256)
 c.fillStyle='#388ee8';c.fillRect(0,0,1024,16)
 c.fillStyle='#f2bc51';c.fillRect(0,220,1024,6)
 for(const x of [15,826])for(let i=0;i<4;i++){
   c.fillStyle=i%2?'#cee2f3':'#4c85c5'
   c.fillRect(x+46*i,75,46,41);c.fillRect(x+46*i,157,46,41)
   c.fillStyle=i%2?'#4c85c5':'#cee2f3'
   c.fillRect(x+46*i,116,46,41)
 }
 c.fillStyle='#fff';c.textAlign='center'
 c.font='bold 138px Arial';c.direction='rtl';c.fillText('شرطة',512,139)
 c.font='bold 65px Arial';c.direction='ltr';c.fillText('S A N D A L A   •   P A T R O L',512,204,496)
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

export function policeVehicle(scene,height){
 const group=new T.Group()
 group.name='Sandala patrol';group.visible=false;scene.add(group)
 const pieces=new Set(),materials=new Set()
 const box=new T.BoxGeometry(),plaque=new T.PlaneGeometry()
 const glow=glowMap(),badge=typeof document!=='undefined'?livery():null
 function mesh(geometry,material,x,y,z,w=1,h=1,d=1){
   const m=new T.Mesh(geometry,material)
   pieces.add(geometry);materials.add(material)
   m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m)
   return m
 }
 const car=mesh(parkedCar(0),new T.MeshStandardMaterial({roughness:.28,metalness:.21,vertexColors:true}),0,0,0)
 car.castShadow=car.receiveShadow=true
 const navy=new T.MeshStandardMaterial({color:0x102547,roughness:.39})
 const stripe=new T.MeshStandardMaterial({map:badge,color:badge?0xffffff:0x183b75,roughness:.41})
 const running=new T.MeshBasicMaterial({color:0xfff7da})
 mesh(box,navy,0,1.49,.17,1.19,.068,.29)
 mesh(box,running,0,1.55,.17,.37,.084,.228)
 mesh(box,navy,0,.492,2.009,1.13,.12,.023)
 mesh(plaque,stripe,0,.778,2.016,1.16,.224)
 const lights=[]
 for(const s of [-1,1]){
   mesh(plaque,stripe,s*.88,.553,0,1.81,.381).rotation.y=s*Math.PI/2
   mesh(box,navy,s*.877,.769,0,.017,.024,2.86)
   const color=s<0?0xff2125:0x247bff
   const lamp=new T.MeshBasicMaterial({color,toneMapped:false})
   mesh(box,lamp,s*.404,1.575,.17,.448,.128,.267)
   mesh(box,lamp,s*.28,.565,-2.013,.195,.045,.019)
   mesh(box,running,s*.555,.735,-2.003,.326,.055,.016)
   const flare=new T.SpriteMaterial({color,map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
   const light=new T.Sprite(flare)
   light.position.set(s*.41,1.67,.17)
   group.add(light);materials.add(flare)
   const pool=mesh(plaque,new T.MeshBasicMaterial({color,map:glow,depthWrite:false,transparent:true,
     blending:T.AdditiveBlending}),s*1.03,.087,0,5.8,6.8)
   pool.rotation.x=-Math.PI/2
   lights.push({s,light,lamp,pool,color})
 }
 return {
   hide(){group.visible=false},
   update(unit,time,reduced){
     const {x,z,a}=unit,dx=Math.sin(a)*1.45,dz=Math.cos(a)*1.45
     const pitch=Math.atan((height(x-dx,z-dz)-height(x+dx,z+dz))/2.9)
     const roll=Math.atan((height(x+dz,z-dx)-height(x-dz,z+dx))/2.9)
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
     for(const g of pieces)g.dispose()
     for(const m of materials)m.dispose()
     badge?.dispose();glow.dispose()
   }
 }
}
