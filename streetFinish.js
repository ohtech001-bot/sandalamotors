import * as T from 'three'

// Every rebuild of a streaming tile must retrace the same repairs and joints.
export function sequence(seed){
 let v=(Math.abs(seed|0)%2147483646)+1
 return ()=>((v=v*16807%2147483647)/2147483647)
}

// One shared strip of pavers and four smaller swatches. Coordinates are in
// atlas pixels. Padding keeps the lower mip levels away from adjoining cells.
export const clearUV=[882,479,883,480],ironUV=[4,260,252,508]
export const pavers=i=>[4+254*(i&3),5,258+254*(i&3),251]
export const faceUV=[773,265,1019,353],lipUV=[773,372,1019,428]

export function streetAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const c=canvas.getContext('2d',{willReadFrequently:true}),rand=sequence(87123)
 function rect(x,y,w,h,colour){
   c.fillStyle=colour;c.fillRect(x,y,w,h)
 }
 function disc(radius,colour){
   c.beginPath();c.arc(0,0,radius,0,2*Math.PI)
   c.fillStyle=colour;c.fill()
 }
 rect(0,0,1024,512,'white')
 // Staggered rectangular stones. Shallow bevels catch a thin strip of
 // sunlight, with dust trapped by the road edge and the back of the walk.
 rect(0,0,1024,256,'#8d867b')
 for(let j=0;j<9;j++)for(let i=-1;i<17;i++){
   const x=4+63.5*(i+(j%2)*.5),y=4+j*27.5
   const tone=Math.round(203+rand()*30),warm=Math.round(rand()*12)
   rect(x,y,62.4,26.4,'#b0a89b')
   rect(x,y,61.4,25.4,'#faf4e6')
   rect(x+1.1,y+1.3,60.2,24.1,'rgb('+tone+','+(tone-4-warm)+','+(tone-13-warm)+')')
 }
 const shade=c.createLinearGradient(0,0,0,256)
 shade.addColorStop(0,'#2e211994');shade.addColorStop(.19,'#33221909')
 shade.addColorStop(.8,'#45372500');shade.addColorStop(1,'#3929154c')
 rect(0,0,1024,256,shade)
 // Inspection cover with concentric gaskets, diagonal raised ribs, lifting
 // slots, fasteners and cast lettering. The alpha cutout is the outer seal.
 c.clearRect(0,256,256,256)
 c.save();c.translate(128,384)
 for(const [r,tone] of [[123,'#333130'],[118,'#7d776e'],[110,'#403a35'],[104,'#171817'],
    [100,'#9e9281'],[97,'#584f49'],[82,'#292723'],[79,'#655c51']])disc(r,tone)
 c.save();c.clip()
 for(let k=0;k<2;k++){
   c.rotate(k?Math.PI/2:.63)
   for(let i=-5;i<=5;i++){
     rect(i*15-2,-85,4,170,'#393734')
     rect(i*15-3,-85,2.6,170,'#afa293')
   }
 }
 c.restore()
 for(let i=0;i<6;i++){
   rect(-4,-93,9,9,'#35312e')
   rect(-3,-93,7,6,'#b7aa96')
   c.rotate(Math.PI/3)
 }
 rect(-48,-15,96,30,'#413f3a')
 c.fillStyle='#c2b5a4';c.textAlign='center';c.font='bold 19px Arial'
 c.fillText('D 400',0,7)
 for(const x of [-66,66])rect(x-5,-14,10,28,'#1d1d1a')
 c.restore()
 // Chipped paint and sealant. Broken flecks are holes in the same opaque
 // marking batch, so the terrain's own aggregate shows through them.
 rect(256,256,512,256,'#f2efe9')
 for(let i=0;i<4400;i++){
   const x=261+rand()*500,y=261+rand()*244
   const w=rand()**5*6+1,h=.4+rand()*2
   if(rand()<.38)c.clearRect(x,y,w,h)
   else rect(x,y,w,h,rand()<.5?'#554b3d8c':'#7a78709c')
 }
 // Consecutive precast kerbs, including the darker joint at the ends.
 rect(768,256,256,103,'#edeae5')
 rect(768,329,256,30,'#d9d5cf')
 rect(768,354,256,5,'#87837d')
 for(const x of [771,1018])rect(x,256,4,103,'#787066')
 const gutter=c.createLinearGradient(0,372,0,429)
 gutter.addColorStop(0,'#bdb8ad');gutter.addColorStop(.21,'#eeeae4')
 gutter.addColorStop(.78,'#cecac1');gutter.addColorStop(1,'#635e58')
 rect(768,365,256,70,gutter)
 rect(769,365,6,70,'#766f66')
 const data=c.getImageData(0,0,1024,512),d=data.data
 for(let y=0,k=0;y<512;y++)for(let x=0;x<1024;x++,k+=4){
   if(y>=440&&x>=768)continue
   const noise=(rand()+rand()-1)*(y>=256&&x>=256&&x<768?59:29)
   d[k]+=noise;d[k+1]+=noise;d[k+2]+=noise
 }
 c.putImageData(data,0,0)
 const tex=new T.CanvasTexture(canvas)
 tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 tex.name='Street castings, pavement and paint'
 return tex
}

// The red band is also the bitumen's value. A resurfaced block can be a
// different age from its neighbour, and a trench can cut across either.
export function surfaceRepairs(e){
 const random=sequence(Math.round(e.x*7429+e.z*71))
 const {l,half}=e,patches=[]
 const patch=(t,s,len,w)=>{
   const x=e.x+e.dx*t+e.dz*s,z=e.z+e.dz*t-e.dx*s
   const n=Math.max(3,Math.ceil(len/.85)),skew=random()*.2-.1,points=[]
   for(const side of [1,-1])for(let i=0;i<=n;i++){
     const f=(side>0?i:n-i)/n-.5
     const along=f*len+.13*(random()-.5)
     const lateral=side*(w+.13*(random()-.5))+.15*f+skew
     points.push([x+along*e.dx+lateral*e.dz,z+along*e.dz-lateral*e.dx])
   }
   patches.push({tone:random()>.18?'#9f0000':'#fd0000',points})
 }
 const step=e.village?14:29
 for(let t=4+random()*step;t<l-3;t+=step*(.64+random())){
   const len=Math.min(2*t-1,2*(l-t)-1,1.14+random()**2*(e.village?10:16))
   const w=Math.min(half*.34,.23+random()*.64)
   const s=(random()>.5?1:-1)*random()*(half-w-.54)
   patch(t,s,len,w)
 }
 return patches
}

export function sealAsphalt(e,tile,paint,height,colours){
 const random=sequence(Math.round(e.z*19437-e.x*1379))
 const {l,half}=e
 const joint=(a,b,w,colour)=>{
   const [x,z]=a,[u,v]=b
   if(!tile.within((x+u)*.5,(z+v)*.5))return
   const r=w/(Math.hypot(u-x,v-z)||1),dx=r*(z-v),dz=r*(u-x)
   const p=(a,b)=>[a,height(a,b)+.006,b]
   paint.quad(p(x-dx,z-dz),p(u-dx,v-dz),p(u+dx,v+dz),p(x+dx,z+dz),colour,clearUV)
 }
 for(const {points} of e.repairs){
   for(let i=0;i<points.length;i++){
     const w=.005+.014*random()
     if(w>.012)joint(points[i],points[(i+1)%points.length],w,colours.pitch)
   }
 }
 // Meandering tar repairs and broken, dust-filled shoulders. Distances
 // are in the local road basis so the texture never swims under the rider.
 const local=(t,s)=>[e.x+e.dx*t+e.dz*s,e.z+e.dz*t-e.dx*s]
 for(let t=3+random()*13;t<l-3;t+=14+random()*16){
   const side=random()<.5?-1:1
   const shoulder=!e.village&&random()<.74
   const d=(shoulder?half-.07:.22+random()*(half-1.12))*side
   const end=Math.min(l-.49,t+3+random()*(shoulder?19:6))
   let s=d,a=local(t,d)
   for(let i=t;i<end;){
     i+=.25+random()*(shoulder?1.07:.45)
     s=d+(s-d)*.74+(random()-.5)*(shoulder?.093:.29)
     const b=local(i,s)
     const w=shoulder?.02+.084*random():.008+.018*random()
     if(i<l)joint(a,b,w,shoulder?colours.gutter:colours.pitch)
     a=b
   }
 }
}
