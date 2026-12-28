import * as T from 'three'
import {contains} from './habitatIndex.js'

// A covered porch or loggia occupies part of a surveyed building, including
// on streets where there isn't space for an overhanging balcony. Build its
// returns once across all bays in the opening and shade the deep corners.
export function recess(shell,px,pz,u,y,width,h,depth,style,tone){
 const {xyz,rgb,uv,faces}=shell
 const edge=u-width*.5,end=u+width*.5
 function corner(a,b,d,k){
   xyz.push(px(a,-d),y+b,pz(a,-d))
   uv.push((7.02+.96*((a-edge)/width*.68+d/depth*.32))/8,1-(style+.98-.96*(b/h*.75+d/depth*.25))/8)
   const light=tone*k*(d?.41:1)
   rgb.push(light,light,light)
 }
 function strip(a,b,c,e,k){
   const n=xyz.length/3
   corner(a,b,0,k);corner(c,e,0,k)
   corner(c,e,depth,k);corner(a,b,depth,k)
   faces.push(n,n+1,n+2,n,n+2,n+3)
 }
 strip(edge,0,edge,h,.83)
 strip(end,h,end,0,.76)
 strip(edge,h,end,h,.51)
 strip(end,0,edge,0,.69)
}

// Model the reveals in the same cell mesh as the wall. A UV rectangle on
// the existing atlas supplies the inset glazing. The stone jambs use the
// plain masonry tile so the glass mask never lights them up at night.
export function opening(mesh,x,z,dx,dz,size,y,step,tile,style,tone,depth){
 const {xyz,rgb,uv,faces}=mesh
 const span=tile===2?164:tile===3?90:tile===6?100:124
 const l=.5-span/512,r=1-l
 const lo=tile===6?0:tile===5?.079:.297,hi=tile===6?.794:tile===5?.833:tile===4?.936:.776
 function point(a,b,d,shade,plain){
   xyz.push(x+dx*a*size-dz*d,y+b*step,z+dz*a*size+dx*d)
   if(plain)uv.push((7.35+a*.2)/8,1-(style+.49-b*.13+d*.3)/8)
   else uv.push((tile+.012+a*.976)/8,1-(style+.988-b*.976)/8)
   const c=tone*shade
   rgb.push(c,c,c)
 }
 function indices(){
   const n=xyz.length/3-4
   faces.push(n,n+1,n+2,n,n+2,n+3)
 }
 function panel(u,v,a,b,d,k){
   if(b<=v)return
   const dim=k*(.72+v*.28),bright=k*(.72+b*.28)
   point(u,v,d,dim);point(u,b,d,bright)
   point(a,b,d,bright);point(a,v,d,dim)
   indices()
 }
 panel(0,0,l,1,0,1)
 panel(r,0,1,1,0,1)
 panel(l,hi,r,1,0,1)
 panel(l,0,r,lo,0,1)
 panel(l,lo,r,hi,depth,.85)
 function reveal(a,b,u,v,k){
   point(a,b,0,k,true);point(u,v,0,k,true)
   point(u,v,depth,k*.39,true);point(a,b,depth,k*.39,true)
   indices()
 }
 reveal(l,lo,l,hi,.79);reveal(r,hi,r,lo,.69)
 reveal(l,hi,r,hi,.54);reveal(r,lo,l,lo,1)
}

// One shared moulded arch, scaled to each stone bay or mosque window.
export function arch(){
 const path=new T.Shape()
 path.absarc(0,0,1.11,0,Math.PI,false)
 path.lineTo(-.98,0)
 path.absarc(0,0,.98,Math.PI,0,true)
 path.closePath()
 return new T.ExtrudeGeometry(path,{depth:1,bevelEnabled:false,curveSegments:6}).translate(0,0,-.5)
}

// Revolve a slightly ribbed shell so the skyline responds to the moving
// sunlight. The underside rests directly on the circular stone drum.
export function ribbedCap(){
 const geometry=new T.SphereGeometry(1,72,13,0,2*Math.PI,0,Math.PI/2)
 const p=geometry.attributes.position
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)
   const scale=1+.016*Math.cos(Math.atan2(z,x)*18)
   p.setX(i,x*scale)
   p.setZ(i,z*scale)
 }
 geometry.computeVertexNormals()
 return geometry
}

// Keep pitched slats and the covered stair housing over legal rooftop
// corners. Avoid hanging a pergola in the elbow of an L-shaped house.
export function terrace(put,ring,x,y,z,dx,dz,tint,wood){
 const yaw=Math.atan2(-dz,dx)
 for(const sign of [-1,1]){
   const base=sign*3.11
   const X=(u,v)=>x+dx*(u+base)+dz*v,Z=(u,v)=>z+dz*(u+base)-dx*v
   if(![-1.9,0,1.9].every(u=>[-1.55,0,1.55].every(v=>contains(ring,X(u,v),Z(u,v)))))continue
   const box=(c,u,h,v,w,H,d)=>put('box',c,X(u,v),y+h,Z(u,v),w,H,d,yaw)
   for(const k of [-1,1]){
     for(const side of [-1,1])box(wood,k*1.53,1.09,side*1.18,.122,2.24,.122)
     box(wood,0,2.16,k*1.18,3.51,.156,.145)
   }
   for(let j=-4;j<=4;j++)box(wood,j*.42,2.323,0,.142,.157,2.8)
   box(tint,0,.34,-1.1,2.93,.49,.27)
   return
 }
}

export function balconyRail(solid,w,y,depth,style,iron,trim){
 const edge=depth-.095,n=Math.max(4,Math.ceil(w/.52))
 solid(trim,0,y,depth/2,w,.20,depth)
 solid(0x776351,0,y-.073,edge+.095,w+.04,.058,.037)
 const masonry=style===1,slats=style===2
 const curb=masonry?.59:.16
 solid(trim,0,y+.10+curb/2,edge,w,curb,.153)
 solid(iron,0,y+1.104,edge,w+.02,.065,.078)
 if(slats)for(let j=0;j<4;j++)solid(iron,0,y+.37+j*.175,edge,w,.045,.048)
 if(!slats)solid(iron,0,y+.23+curb,edge,w,.039,.042)
 for(let j=0;j<=n;j++){
   if(slats&&j%3&&j!==n)continue
   const pier=masonry&&j%4===0
   solid(pier?trim:iron,(j/n-.5)*(w-.14),y+.594+curb/2,edge,pier?.13:.038,1-curb,pier?.155:.038)
 }
 for(const k of [-1,1]){
   const u=k*(w*.5-.07)
   solid(iron,u,y+1.104,edge*.5,.061,.061,edge)
   solid(trim,u,y+.10+curb/2,edge*.5,.139,curb,edge)
   solid(iron,u,y+.594+curb/2,edge*.5,.038,1-curb,.038)
 }
}
