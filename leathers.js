import * as T from 'three'

// Fit the full-size rider with a single 512² colour map shared between
// textile and lacquer passes. The compact opponent rig has no such map.
const tau=Math.PI*2
const ink='#111622',white='#f3f5fb'
const tint=color=>'#'+new T.Color(color).getHexString()
function livery(paint,shell,coat){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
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
 type('SM',256,427,20,44,white)
 // White swatch for every untextured vertex in these batches.
 rect('#fff',0,0,24,24)
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=4
 return tex
}
function bind(surface,texture){
 const uv=surface.uv=new Float32Array(surface.xyz.length/3*2)
 for(let i=0;i<uv.length;i+=2){uv[i]=12/512;uv[i+1]=500/512}
 surface.atlas=texture
}

// Index ranges are recorded before the surface is uploaded. Helpers add
// colour seams to the same vertex buffers that take the rider morph targets.
export function suitPanels(m,p,paint,shell,coat,spine,levels,y,z){
 const map=livery(paint,shell,coat)
 const shape=(x,p)=>Math.sign(x)*Math.abs(x)**p
 const jacket=[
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
   m.uv[2*k+1]=1-(312-(jacket[i][0]+.05)*264)/512
 }
 const base=p.xyz.length/3
 p.grid(0xffffff,levels.length,n+1,(i,j)=>{
   const [h,w,d,shift]=levels[i],a=tau*(j/n-.5)
   return [-w*shape(Math.sin(a),.908),y+h,z+shift+d*shape(Math.cos(a),.908)]
 },false,false)
 bind(p,map)
 for(let i=0;i<levels.length;i++)for(let j=0;j<=n;j++){
   const k=base+i*(n+1)+j
   p.uv[2*k]=1-j/n
   p.uv[2*k+1]=(5+(levels[i][0]+.144)*557)/512
 }
}

// A stitched, tapered piece over the axis of a limb. Local forward is kept
// towards the back of the bike as the leg bends around the fuel tank.
export function sleeve(m,a,b,rows,n=14){
 const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
 const side=new T.Vector3(0,0,1).cross(dir).normalize()
 const out=dir.clone().cross(side)
 const levels=rows.map(([t])=>a.map((v,k)=>v+(b[k]-v)*t))
 for(let i=1;i<rows.length;i++){
   m.grid(rows[i][3],2,n,(k,j)=>{
     const q=i-1+k,[,w,d]=rows[q],s=tau*j/n
     const x=w*Math.sin(s),z=d*Math.cos(s)
     return [levels[q][0]+x*side.x+z*out.x,levels[q][1]+x*side.y+z*out.y,levels[q][2]+x*side.z+z*out.z]
   })
 }
}
