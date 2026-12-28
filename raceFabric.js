import * as T from 'three'

// The same metre-scale cloth serves every trackside pole in a batch.
// Two neighbours, diagonals and long links model stretch, shear and bending.
// Only the leading seam is pinned. The integrator always advances at 60 Hz.
export function racingCloth(coarse=false,phase=0){
 const nx=coarse?5:10,ny=coarse?9:17,stride=nx+1
 const width=1.43,height=3.4
 const mesh=new T.PlaneGeometry(width,height,nx,ny).translate(width/2,0,0)
 const position=mesh.attributes.position.setUsage(T.DynamicDrawUsage)
 const p=position.array,prev=p.slice(),rest=p.slice()
 const links=[]
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
   const i=(y*stride+x)*3
   for(const [dx,dy,strength] of [[1,0,1],[0,1,1],[1,1,.66],[-1,1,.66],[2,0,.27],[0,2,.21]]){
     if(x+dx>nx||x+dx<0||y+dy>ny||(!x&&!dx))continue
     const j=i+3*(dy*stride+dx),m=x?1:0,n=x+dx?1:0
     links.push([i,j,Math.hypot(width*dx/nx,height*dy/ny),strength*m/(m+n),strength*n/(m+n)])
   }
 }
 mesh.boundingSphere=new T.Sphere(new T.Vector3(.64,0,0),2.65)
 let last=-1,carry=0,clock=phase
 function step(wind){
   clock+=1/60
   const gust=wind*(1+.27*Math.sin(clock*3.1))
   for(let i=0;i<p.length;i+=3){
     const u=rest[i]/width
     if(u<.0001)continue
     const wave=clock*6.4-u*5.2+rest[i+1]*.71
     const flap=Math.sin(wave)+.38*Math.cos(wave*1.78+clock)
     const x=p[i],y=p[i+1],z=p[i+2]
     p[i]+=(x-prev[i])*.965+(12+18*gust)/3600
     p[i+1]+=(y-prev[i+1])*.965+(-9.81+gust*3*flap)/3600
     p[i+2]+=(z-prev[i+2])*.954+(24*gust*flap-9*z)/3600
     prev[i]=x;prev[i+1]=y;prev[i+2]=z
   }
   for(let pass=0;pass<3;pass++)for(const [i,j,length,a,b] of links){
     const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2]
     const f=1-length/Math.sqrt(x*x+y*y+z*z+1e-10)
     p[i]+=x*f*a;p[i+1]+=y*f*a;p[i+2]+=z*f*a
     p[j]-=x*f*b;p[j+1]-=y*f*b;p[j+2]-=z*f*b
   }
 }
 function update(time,wind,reduced){
   if(reduced||time<last){
     if(last<0)return
     p.set(rest);prev.set(rest);last=-1;carry=0;clock=phase
   }else{
     carry+=last<0?1/60:Math.min(.067,time-last)
     last=time
     if(carry<1/60)return
     while(carry>=1/60){step(wind);carry-=1/60}
   }
   position.needsUpdate=true
   mesh.computeVertexNormals()
 }
 return {mesh,update}
}
