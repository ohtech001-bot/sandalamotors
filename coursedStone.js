import {generator} from './habitatIndex.js'

// Sawn local limestone in level courses, as on most houses along the filmed
// ride. Drawn from a fixed seed: no photograph is used. One tile covers
// 2.1 metres and repeats in both directions. Height is stored first, so the
// colour and the tangent normals agree at every joint.
export function coursedStone(size=1024){
 const rng=generator('limestone courses'),rows=8,h=size/rows,joint=size/340
 const height=new Float32Array(size*size),tone=new Float32Array(size*size*3)
 const blocks=[]
 for(let r=0;r<rows;r++){
   const edges=[];let x=rng()*size*.2
   while(x<size*.93+edges[0]||!edges.length){edges.push(x);x+=h*(1.35+rng()*1.25);if(edges.length>1&&x>size+edges[0]-h)break}
   edges.forEach((a,i)=>blocks.push({r,a,b:edges[i+1]??edges[0]+size,
     light:.9+rng()*.16,warm:rng(),tilt:(rng()-.5)*.02,rough:.5+rng()}))
 }
 const grid=64,field=Float32Array.from({length:grid*grid},()=>rng()),fine=Float32Array.from({length:size*size},()=>rng())
 const soft=(u,v)=>{
   const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b)
   const f=(x,y)=>field[(x&63)+(y&63)*grid]
   return (f(i,j)*(1-s)+f(i+1,j)*s)*(1-t)+(f(i,j+1)*(1-s)+f(i+1,j+1)*s)*t
 }
 for(const q of blocks)for(let y=Math.floor(q.r*h);y<(q.r+1)*h;y++)for(let X=Math.floor(q.a);X<q.b;X++){
   const x=(X+size)%size,k=x+y*size
   const edge=Math.min(X-q.a,q.b-X,y-q.r*h,(q.r+1)*h-y)
   const face=Math.min(1,Math.max(0,(edge-joint*.5)/(joint*2)))
   const broad=soft(x/size*16,y/size*16),vein=soft(x/size*64,y/size*32),grain=fine[k]
   height[k]=face*(1+.1*q.rough*broad+.07*vein)+.05*grain*face+q.tilt*(y/h)
   // Cream with honey and grey stones in between. Mortar is a little darker.
   const l=q.light*(.93+.1*broad+.055*vein+.035*(grain-.5)),m=.62+.38*face
   tone[3*k]=(216+9*q.warm)*l*m
   tone[3*k+1]=(205+3*q.warm)*l*m
   tone[3*k+2]=(187-13*q.warm)*l*m
 }
 const canvas=()=>{const c=document.createElement('canvas');c.width=c.height=size;return c}
 const color=canvas(),normal=canvas()
 const a=color.getContext('2d'),b=normal.getContext('2d'),p=a.createImageData(size,size),n=b.createImageData(size,size)
 const strength=1.5*size/1024
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const k=x+y*size,i=4*k
   for(let c=0;c<3;c++)p.data[i+c]=tone[3*k+c]
   const dx=(height[(x+1)%size+y*size]-height[(x+size-1)%size+y*size])*strength
   const dy=(height[x+((y+1)%size)*size]-height[x+((y+size-1)%size)*size])*strength
   const l=1/Math.hypot(dx,dy,1)
   n.data[i]=127.5-127.5*dx*l;n.data[i+1]=127.5+127.5*dy*l;n.data[i+2]=127.5+127.5*l
   p.data[i+3]=n.data[i+3]=255
 }
 a.putImageData(p,0,0);b.putImageData(n,0,0)
 return {color,normal}
}
