import * as T from 'three'

function hash(i,j){
 let x=Math.imul(i,785879)^Math.imul(j,647671)^0x4f103fd3
 x=Math.imul(x^(x>>>15),0x2c1b3c6d)
 x=Math.imul(x^(x>>>12),0x297a2d39)
 return ((x^(x>>>15))>>>0)/2147483648-1
}
export function rollingNoise(x,z){
 const i=Math.floor(x),j=Math.floor(z)
 let u=x-i,v=z-j
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
}

// A separate centimetre layer shares the near mesh lattice with suspension.
// Dilate asphalt first to protect its junctions. Fade field ruts to zero
// before a tile edge, where the next cell may use another resolution.
export function trailRelief({bounds,grid,roads,chunkSize}){
 const [x0,z0,x1,z1]=bounds,step=grid.step/8
 const w=1+Math.ceil((x1-x0)/step),d=1+Math.ceil((z1-z0)/step)
 const cells=new Int8Array(w*d),span=Math.round(chunkSize/step)
 for(const paved of [true,false])for(const road of roads){
   if((road.surface==='asphalt')!==paved||road.surface==='path')continue
   const reach=road.width*.5+(paved?step*1.42:2.8)
   for(let k=1;k<road.points.length;k++){
     const [x,z]=road.points[k-1],[a,b]=road.points[k]
     const dx=a-x,dz=b-z,len=dx*dx+dz*dz||1
     const i0=Math.max(0,Math.ceil((Math.min(x,a)-reach-x0)/step)),i1=Math.min(w-1,(Math.max(x,a)+reach-x0)/step)
     const j0=Math.max(0,Math.ceil((Math.min(z,b)-reach-z0)/step)),j1=Math.min(d-1,(Math.max(z,b)+reach-z0)/step)
     for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
       const key=i+w*j
       if(cells[key]===-128||!Math.min(i%span,j%span))continue
       const X=x0+i*step,Z=z0+j*step
       const t=Math.max(0,Math.min(1,((X-x)*dx+(Z-z)*dz)/len))
       const distance=Math.hypot(X-x-t*dx,Z-z-t*dz)
       if(distance>=reach)continue
       if(paved){cells[key]=-128;continue}
       const gain=road.surface==='dirt'?1:.65
       const h=(6*rollingNoise(X*.13,Z*.13)+3*rollingNoise(X*.34,Z*.34))*gain
       const cm=Math.round(h*Math.min(1,(reach-distance)*.48))
       if(Math.abs(cm)>Math.abs(cells[key]))cells[key]=cm
     }
   }
 }
 for(let k=0;k<cells.length;k++)if(cells[k]===-128)cells[k]=0
 return (x,z)=>{
   const X=(x-x0)/step,Z=(z-z0)/step
   if(X<0||Z<0||X>=w-1||Z>=d-1)return 0
   const i=Math.floor(X),j=Math.floor(Z),u=X-i,v=Z-j,k=j*w+i
   return .01*(u+v<=1?cells[k]*(1-u-v)+cells[k+1]*u+cells[k+w]*v:
     cells[k+1+w]*(u+v-1)+cells[k+1]*(1-v)+cells[k+w]*(1-u))
 }
}

// Periodic central differences generate linear, tangent-space normals.
// Canvas coordinates increase downwards, so invert the image Y derivative.
export function normalFromHeight(data,n,strength=1){
 const bytes=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=(x+y*n)*4
   const u=(data[(y*n+(x+n-1)%n)*4]-data[(y*n+(x+1)%n)*4])*strength/255
   const v=(data[((y+1)%n*n+x)*4]-data[((y+n-1)%n*n+x)*4])*strength/255
   const r=127.5/Math.hypot(u,v,1)
   bytes[k]=Math.round(127.5+u*r);bytes[k+1]=Math.round(127.5+v*r)
   bytes[k+2]=Math.round(127.5+r);bytes[k+3]=255
 }
 const tex=new T.DataTexture(bytes,n,n)
 tex.flipY=true;tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
