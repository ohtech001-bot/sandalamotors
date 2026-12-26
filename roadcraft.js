import * as T from 'three'
import {height,cx,cz} from './data.js'

// Fixed texture seeds keep paving marks stationary and independent of the
// placement of street furniture or rider cosmetics.
function grain(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function canvas(width,height){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 return c.getContext('2d')
}
function repeat(c){
 const texture=new T.CanvasTexture(c.canvas)
 texture.wrapT=texture.wrapS=T.RepeatWrapping
 texture.anisotropy=4
 return texture
}

// Worn shoulders, two wheel paths and drain covers share one alpha atlas.
// Match the grade at each edge sample rather than floating a flat plane on a hill.
export function roadWear(scene,edges){
 const rand=grain(493),c=canvas(512,1024)
 const v=[],uv=[],idx=[]
 for(const sign of [-1,1]){
   const x=sign===1?512:0
   const edge=c.createLinearGradient(x,0,x-sign*68,0)
   edge.addColorStop(0,'#160e0bba');edge.addColorStop(.15,'#180f0c80')
   edge.addColorStop(.34,'#c8986a40');edge.addColorStop(1,'#c89b7000')
   c.fillStyle=edge;c.fillRect(x,0,-sign*68,768)
   for(const offset of [72,175]){
     const u=256+sign*offset,shade=c.createLinearGradient(u-38,0,u+38,0)
     shade.addColorStop(0,'#0b112000');shade.addColorStop(.49,'#0b111d45');shade.addColorStop(1,'#0b111d00')
     c.fillStyle=shade;c.fillRect(u-38,0,76,768)
     for(let i=0;i<65;i++){
       c.fillStyle=rand()<.8?'#1917250c':'#eab97c0a'
       c.fillRect(u+rand()*54-27,rand()*710,rand()*2.2,rand()*54)
     }
   }
   for(let i=0;i<950;i++){
     c.fillStyle=rand()<.55?'#c69c7060':'#2e191541'
     c.fillRect(x-sign*rand()**3*50,rand()*764,rand()*2,rand()*4)
   }
 }
 for(const [r,col] of /** @type {const} */ ([[124,'#0e111ac0'],[117,'#94908b'],[113,'#353641'],[106,'#13141a'],[99,'#5d6069']])){
   c.beginPath();c.arc(128,896,r,0,Math.PI*2);c.fillStyle=col;c.fill()
 }
 for(let k=-7;k<=7;k++){
   const w=Math.sqrt(91**2-(k*12)**2)
   c.fillStyle='#303139';c.fillRect(128-w,896+k*12,w*2,5)
   c.fillStyle='#8a8b8b';c.fillRect(128-w,896+k*12-1,w*2,1)
 }
 c.fillStyle='#35363b';c.fillRect(266,780,236,232)
 c.fillStyle='#15151a';c.fillRect(274,788,220,216)
 for(let i=0;i<10;i++){
   c.fillStyle='#61626b';c.fillRect(273,791+22*i,222,9)
   c.fillStyle='#969799';c.fillRect(273,791+22*i,222,2)
 }
 function quad(e,t,d,len,w,u0,v0,u1,v1){
   const base=v.length/3
   for(let j=0;j<4;j++){
     const f=t+len*(j>>1),a=d+w*((j&1)-.5)
     const x=e.x+f*e.dx+a*e.dz,z=e.z+f*e.dz-a*e.dx
     v.push(x,height(x,z)+.094,z)
     uv.push(j&1?u1:u0,1-(j>1?v1:v0))
   }
   idx.push(base,base+2,base+1,base+2,base+3,base+1)
 }
 for(const e of edges){
   if(e.kind==='track'||e.l<8||Math.hypot(e.x-cx,e.z-cz)<116)continue
   const steps=Math.ceil((e.l-6)/3.5),span=(e.l-6)/steps
   for(let i=0;i<steps;i++){
     const y=i%5
     quad(e,3+i*span,0,span,2*e.h-.08,.002,.002+y*.148,.998,.002+(y+1)*.148)
   }
   for(let d=6;d<e.l-4;d+=32+rand()*16){
     const side=rand()<.5?-1:1
     quad(e,d,side*(e.h-.6),.61,.37,.516,.755,.99,.994)
     if(d+8<e.l)quad(e,d+4,-side*.82,.81,.81,.003,.752,.497,.997)
   }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(idx)
 const atlas=new T.CanvasTexture(c.canvas)
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
 const surface=new T.MeshBasicMaterial({map:atlas,transparent:true,depthWrite:false,
   side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 surface.forceSinglePass=true
 const mesh=new T.Mesh(geometry,surface)
 mesh.renderOrder=-2;mesh.userData.patch=86
 scene.add(mesh)
}

// Tyre ruts follow the path UVs rather than a fixed world axis.
export function gravel(){
 const c=canvas(1024,512),r=grain(47823),image=c.createImageData(1024,512)
 for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
   const t=y*Math.PI/256
   const a=Math.abs(x-512+Math.sin(t)*8+Math.cos(4*t)*1.7)
   const d=Math.min(Math.abs(a-49),Math.abs(a-111),Math.abs(a-215))
   const rut=Math.max(0,1-d/18)
   const base=202+(r()+r()-1)*76+12*Math.sin(.08*a+Math.sin(t*3))-
      rut*(48+Math.sin(1.4*t*64+Math.abs(d)*.32)*15)
   const k=(x+1024*y)*4
   image.data[k]=base;image.data[k+1]=base-rut*7;image.data[k+2]=base-rut*11;image.data[k+3]=255
 }
 c.putImageData(image,0,0)
 for(let i=0;i<7400;i++){
   const x=r()*1024,y=r()*512,size=r()**4*3.2+.22
   c.fillStyle='#28160e65';c.fillRect(x,y,size*1.2,size)
   c.fillStyle='#ffecd783';c.fillRect(x,y-.35*size,size,size*.5)
 }
 return repeat(c)
}
