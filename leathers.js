import * as T from 'three'
import {subdivideRings} from './bikeSurfaces.js'
import {accent as accentInk,jacket as jacketInk,rib as ribInk} from './riderBody.js'

// Fit the full-size rider with a single colour map shared between
// textile and lacquer passes. The compact opponent rig has no such map.
const tau=Math.PI*2
const height=1024
const ink='#111622',white='#f3f5fb'
const tint=color=>'#'+new T.Color(color).getHexString()
function livery(paint,shell,coat,casual){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=height
 const ctx=canvas.getContext('2d')
 const accent=tint(paint)
 function path(color,points,width=0){
   ctx.beginPath()
   points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
   if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
   else{ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 }
 function type(word,x,y,size,width,color){
   ctx.save()
   ctx.translate(x,y)
   ctx.transform(1,0,-.21,1,0,0)
   ctx.textAlign='center'
   ctx.font='900 '+size+'px Arial'
   ctx.fillStyle=color
   ctx.fillText(word,0,0,width)
   ctx.restore()
 }
 function both(draw){
   ctx.save()
   draw()
   ctx.translate(512,0);ctx.scale(-1,1)
   draw()
   ctx.restore()
 }
 const rect=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 // Cut panels, perforations and double-stitched seams of the leather suit.
 rect(coat,0,0,512,320)
 both(()=>{
   path(ink,[[99,0],[171,0],[230,283],[206,320],[91,320]])
   path(accent,[[51,42],[172,29],[225,194],[202,166],[187,175],[149,97],[39,105]])
   path(white,[[145,41],[171,50],[204,137],[178,113]])
   path(ink,[[158,42],[191,35],[213,109],[197,111]])
   path('#202734',[[183,73],[208,83],[214,164],[256,205],[256,273],[208,246]])
   for(let j=0;j<12;j++){
     const x=181+j*2,y=166+j*9
     path(j%2?'#414754':'#05080e',[[x,y],[x+27,y+32]],4)
   }
   const seam=[[175,0],[209,151],[239,186],[227,253],[195,276],[169,320]]
   path('#05090e',seam,4)
   ctx.setLineDash([3,3]);path('#858996',seam,1);ctx.setLineDash([])
   path(white,[[133,307],[183,238],[225,256],[201,276],[172,282]])
   path(accent,[[149,314],[184,268],[240,281],[216,304]])
   path(ink,[[202,39],[256,36],[256,214],[209,170]])
 })
 rect('#ffffff20',217,76,78,2)
 type('SANDALA',256,67,23,100,white)
 type('R A C I N G',256,88,10,55,white)
 path(accent,[[221,100],[298,100],[288,151],[256,182],[215,152]])
 path(ink,[[223,105],[290,105],[281,149],[255,171],[220,149]])
 type('01',254,155,67,59,white)
 for(let j=0;j<42;j++){
   ctx.fillStyle='#05090e36'
   for(let i=0;i<84;i++)ctx.fillRect(i*6+(j%2)*3,j*7,1.5,2)
 }
 for(let i=0;i<8;i++)path('#05080d88',[[202+i,216+6*i],[256,236+6*i],[310-i,216+6*i]],3)
 rect(ink,0,282,512,34)
 type('SM',256,307,26,68,white)
 if(casual){
   // An open jacket over the T-shirt, the same clothes as on foot. The back
   // is in the middle of the strip and the zip runs down both outer edges.
   rect(tint(jacketInk),0,0,512,320)
   both(()=>{
     rect(coat,0,0,46,320)
     path('#00000055',[[46,0],[53,0],[53,290],[46,290]])
     path('#b4b7ba',[[51,0],[51,292]],3)
     path('#141812',[[86,196],[112,256]],4)
     rect(tint(accentInk),92,112,24,11)
     path('#00000030',[[132,6],[150,67],[168,139],[158,91],[167,64]])
     path('#0000002b',[[131,94],[159,201],[159,272],[170,188]])
     path('#ffffff1c',[[161,191],[200,137],[168,206],[159,255]])
     path('#00000024',[[150,262],[226,278],[256,262],[196,246]])
     path('#ffffff14',[[176,226],[240,246],[256,232],[206,216]])
     path('#00000028',[[196,170],[256,188],[256,200],[214,190]])
     path('#ffffff12',[[146,60],[150,160],[140,190],[136,90]])
     path('#00000055',[[256,100],[176,97],[134,88]],2)
   })
   rect(tint(accentInk),136,106,240,9)
   type('SANDALA',256,141,17,92,'#d9d3c2')
   both(()=>rect(tint(ribInk),50,290,206,30))
   for(let i=52;i<460;i+=4)rect('#00000040',i,290,1.5,30)
 }
 // The helmet seam is hidden beneath the visor at the front of the shell.
 rect(shell,0,320,512,192)
 both(()=>{
   path(ink,[[10,391],[127,374],[189,389],[242,478],[238,502],[28,512]])
   path(accent,[[155,320],[214,320],[243,351],[244,391],[236,389],[197,350]])
   path(white,[[118,332],[204,364],[225,391],[197,385]])
   path(accent,[[3,412],[125,422],[219,451],[241,472],[158,455],[71,439]])
   path(white,[[12,434],[177,469],[230,474],[219,485],[24,458]])
   for(let i=0;i<5;i++)path('#cfdae8',[[127+10*i,396],[131+10*i,408+2*i]],4)
   path('#10151b',[[44,473],[256,488],[256,512],[44,512]])
 })
 type('SM',256,426,22,46,white)
 type('MOTORSPORT',256,437,7,54,white)
 // Mirror the outside patch onto each sleeve without mirroring the lettering.
 if(!casual)for(const left of [false,true])for(const arm of [false,true]){
   ctx.save()
   ctx.translate(arm?256:0,left?768:512)
   ctx.beginPath();ctx.rect(0,0,256,256);ctx.clip()
   rect(coat,0,0,256,256)
   path(ink,[[0,0],[256,0],[256,92],[172,67],[81,98],[0,77]])
   path(ink,[[0,256],[256,256],[256,147],[152,167],[43,130],[0,146]])
   path(accent,[[0,42],[76,72],[235,57],[219,92],[95,88],[0,130]])
   path(white,[[0,50],[55,75],[131,77],[58,89],[0,117]])
   path('#252d3a',[[0,178],[91,144],[242,178],[217,197],[138,172],[0,211]])
   path(accent,[[88,150],[184,146],[256,119],[256,163],[186,169]])
   path(white,[[0,167],[64,147],[109,157],[74,154]])
   const seam=[[0,151],[60,134],[152,155],[225,136],[256,137]]
   path(ink,seam,3);ctx.setLineDash([2,2]);path('#dadee9',seam,.8);ctx.setLineDash([])
   const print=(word,x,y,size,width)=>{
     ctx.save();ctx.translate(x,y)
     if(left)ctx.rotate(Math.PI)
     type(word,0,size*.31,size,width,white);ctx.restore()
   }
   if(arm){
     path(ink,[[20,67],[61,79],[167,106],[157,147],[71,135],[10,111]])
     print('SM',122,122,24,58)
     print('RACING',121,left?107:137,8,38)
   }else{
     path(ink,[[17,118],[75,99],[201,104],[184,148],[65,131]])
     print('SANDALA',129,123,18,98)
   }
   const band=arm?184:193
   rect(ink,band,0,80,256)
   rect(white,band+8,0,3,256)
   rect(accent,band+11,0,12,256)
   for(let i=0;i<6;i++)rect('#364150',band+31+i*5,0,2,256)
   for(let j=0;j<52;j++)for(let i=0;i<50;i++)rect('#05090e48',i*5+j%2*2,j*5,1,1.4)
   ctx.restore()
 }
 // White swatch for every untextured vertex in these batches.
 rect('#fff',0,0,24,24)
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=4
 return tex
}
function bind(surface,texture){
 const uv=surface.uv=new Float32Array(surface.xyz.length/3*2)
 for(let i=0;i<uv.length;i+=2){uv[i]=12/512;uv[i+1]=1-12/height}
 for(const [index,x,y] of surface.patches||[]){
   uv[2*index]=x/512;uv[2*index+1]=1-y/height
 }
 surface.atlas=texture
}

// Index ranges are recorded before the surface is uploaded. Helpers add
// colour seams to the same vertex buffers that take the rider morph targets.
export function suitPanels(m,p,paint,shell,coat,spine,levels,y,z,casual=false){
 const map=livery(paint,shell,coat,casual)
 const shape=(x,p)=>Math.sign(x)*Math.abs(x)**p
 const jacket=casual?[
   [.039,.191,.151,0],[.063,.196,.154,0],[.097,.189,.145,0],[.148,.192,.147,0],
   [.222,.174,.146,0],[.298,.178,.145,0],[.49,.171,.144,0],[.678,.193,.149,0],
   [.811,.212,.156,0],[.911,.228,.145,0],[.989,.189,.127,0],[1.049,.097,.096,0]
 ]:[
   [-.05,.17,.11,-.009],[.045,.187,.142,.001],[.16,.18,.157,.008],
   [.24,.167,.162,.01],[.34,.164,.163,.011],[.51,.186,.177,.016],
   [.68,.208,.184,.024],[.82,.231,.182,.031],[.907,.232,.174,.026],
   [.98,.206,.161,.019],[1.05,.145,.136,.009],[1.098,.087,.088,0]
 ]
 const n=32
 const first=m.xyz.length/3
 m.grid(0xffffff,jacket.length,n+1,(i,j)=>{
   const [t,w,d,extra]=jacket[i],a=tau*(j/n-.5),[,h,q]=spine(t)
   const depth=shape(Math.cos(a),.82)
   const armor=extra*Math.max(0,depth)**8
   return [-w*shape(Math.sin(a),.84),h,q+d*depth+armor]
 },false,false)
 bind(m,map)
 for(let i=0;i<jacket.length;i++)for(let j=0;j<=n;j++){
   const k=first+i*(n+1)+j
   m.uv[2*k]=1-j/n
   m.uv[2*k+1]=1-(312-(jacket[i][0]+.05)*264)/height
 }
 const base=p.xyz.length/3
 // Keep the UV seam beneath the visor. Split its coincident vertices
 // only after subdivision to keep the crown smooth across the front.
 const cage=20
 const helmet=subdivideRings(levels.length,cage,(i,j)=>{
   const [h,w,d,shift]=levels[i],a=tau*(j/cage-.5)
   return [-w*shape(Math.sin(a),.908),y+h,z+shift+d*shape(Math.cos(a),.908)]
 })
 p.grid(0xffffff,helmet.rows,helmet.columns+1,helmet.point,false,false)
 bind(p,map)
 for(let i=0;i<helmet.rows;i++)for(let j=0;j<=helmet.columns;j++){
   const k=base+i*(helmet.columns+1)+j
   p.uv[2*k]=1-j/helmet.columns
   p.uv[2*k+1]=1-(507-(p.xyz[3*k+1]-y+.144)*557)/height
 }
}

// A stitched, tapered piece over the axis of a limb. Local forward is kept
// towards the back of the bike as the leg bends around the fuel tank.
export function sleeve(m,a,b,rows,n=14,panel=''){
 const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
 const side=new T.Vector3(0,0,1).cross(dir).normalize()
 const out=dir.clone().cross(side)
 const levels=rows.map(([t])=>a.map((v,k)=>v+(b[k]-v)*t))
 if(panel){
   const hand=Math.sign(a[0]),center=Math.atan2(side.x*hand,out.x*hand)
   const lo=rows[0][0],hi=rows.at(-1)[0],origin=panel==='arm'?256:0
   m.patches??=[]
   m.grid(0xffffff,rows.length,n+1,(i,j)=>{
     const [t,w,d]=rows[i],u=(t-lo)/(hi-lo),v=j/n
     const theta=center+(v-.5)*tau
     const x=w*Math.sin(theta),z=d*Math.cos(theta)
     m.patches.push([m.xyz.length/3,origin+2+u*252,(hand>0?514:770)+252*(1-v)])
     return levels[i].map((value,k)=>value+x*side.getComponent(k)+z*out.getComponent(k))
   },false,false)
   return
 }
 for(let i=1;i<rows.length;i++){
   m.grid(rows[i][3],2,n,(k,j)=>{
     const q=i-1+k,[,w,d]=rows[q],s=tau*j/n
     const x=w*Math.sin(s),z=d*Math.cos(s)
     return [levels[q][0]+x*side.x+z*out.x,levels[q][1]+x*side.y+z*out.y,levels[q][2]+x*side.z+z*out.z]
   })
 }
}
