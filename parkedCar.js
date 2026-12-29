import * as T from 'three'

// Dimensions shared by both traffic LODs in metres. The nose points down -Z.
export const carProfiles=[
   [2.006,.862,.302,-1.28,1.264,.856,1.477,-1.132,1.879,-.47,1.304,0xe7e5dd],
   [2.277,.889,.314,-1.436,1.364,.889,1.437,-1.187,1.724,-.396,.941,0x9ca4ac],
   [2.211,.906,.348,-1.391,1.359,1.008,1.635,-1.192,2.087,-.544,1.391,0x373d44],
   [2.232,.886,.336,-1.407,1.406,.963,1.865,-1.427,2.172,-.806,1.963,0xe0ded7]
]
// Distant shell, including the glazing and wheels, in a single indexed mesh.
export function parkedCar(type,paint=carProfiles[type][11]){
 const [half,w,tyre,front,back,belt,tall,lo,hi,rf,rr]=carProfiles[type]
 const van=type===3,suv=type===2
 const positions=[],normals=[],colors=[],indices=[]
 const col=new T.Color(paint)
 const tone=f=>col.clone().multiplyScalar(f).getHex()
 const trim=0x1e2225,black=0x121519,tyres=0x25272a,silver=0xa5a9a7,bright=0xe1e8ec
 const add=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z]
 const lerp=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t)
 const up=[0,1,0],down=[0,-1,0]
 const normal=new T.Vector3(),temp=new T.Vector3(),tint=new T.Color()
 function face(ink,out,...pts){
   normal.fromArray(pts[1]).sub(temp.fromArray(pts[0]))
   const [x,y,z]=pts[0]
   const b=pts.at(-1)
   normal.cross(temp.set(b[0]-x,b[1]-y,b[2]-z))
   if(normal.lengthSq()<1e-14)return
   const flip=normal.dot(temp.fromArray(out))<0
   normal.normalize().multiplyScalar(flip?-1:1)
   const n=positions.length/3
   tint.setHex(ink)
   for(const p of pts){
     positions.push(...p)
     normals.push(normal.x,normal.y,normal.z)
     colors.push(tint.r,tint.g,tint.b)
   }
   for(let j=1;j<pts.length-1;j++)indices.push(n,n+(flip?j+1:j),n+(flip?j:j+1))
 }
 function block(ink,p,dx,dy,dz){
   for(let k=0;k<3;k++)for(const sign of [-1,1]){
     const d=[dx,dy,dz],out=[0,0,0];out[k]=sign
     face(ink,out,...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
       const a=[0,0,0];a[k]=sign;a[(k+1)%3]=u;a[(k+2)%3]=v
       return p.map((val,m)=>val+d[m]*a[m]*.5)
     }))
   }
 }
 const nose=-half,tail=half,step=suv?.219:.163
 const hw=z=>w-.118*Math.max(0,1-(z-nose)/.52)**2-.096*Math.max(0,1-(tail-z)/.39)**2
 const by=z=>belt-.087*Math.max(0,(lo-z)/(lo-nose))+.03*Math.min(1,Math.max(0,(z-lo)/(hi-lo)))
 const edge=(s,z)=>[s*hw(z),by(z),z]
 const sill=(s,z)=>[s*(hw(z)-.067),by(z)+.063,z]
 const track=[nose,nose+.113,nose+.304,lo,hi,tail-.329,tail-.106,tail].sort((a,b)=>a-b)
 const roofW=w-(van?.145:suv?.226:.245)
 const roof=(s,t)=>[s*(roofW+.023*Math.sin(Math.PI*t)),tall-.058+.036*Math.sin(Math.PI*t),rf+t*(rr-rf)]
 const middle=(s,t)=>[s*roofW*.73,tall-.015+.015*Math.sin(Math.PI*t),rf+t*(rr-rf)]
 // Painted belt, arched lower wings, open wheel housings and sill returns.
 for(const s of [-1,1]){
   const out=[s,0,0]
   for(let j=1;j<track.length;j++){
     const a=track[j-1],b=track[j]
     face(tone(1.03),[s,1,0],edge(s,a),edge(s,b),sill(s,b),sill(s,a))
   }
   const flank=[[nose,step+.089],[nose+.113,step+.028],[nose+.304,step]]
   const radius=tyre+.055
   for(const axle of [front,back]){
     flank.push([axle-radius,step])
     for(let j=0;j<=8;j++){
       const a=Math.PI*j/8
       flank.push([axle-radius*Math.cos(a),tyre+radius*Math.sin(a)])
     }
     flank.push([axle+radius,step])
   }
   flank.push([tail-.329,step],[tail-.106,step+.013],[tail,step+.085])
   function section(point){
     const [z,y]=point
     const crown=y>step+.11&&Math.abs(z)<half-.31
     const r=hw(z)-(crown?.003:.047)
     return [[s*r,y,z],[s*(r+.009),y+(crown?.028:.066),z],[s*(hw(z)+.007),by(z)-.073,z],edge(s,z)]
   }
   for(let j=1;j<flank.length;j++){
     const a=section(flank[j-1]),b=section(flank[j])
     if(a[0][2]===b[0][2])continue
     for(let k=0;k<3;k++)face(k===0?(suv||van?trim:tone(.59)):k===1?tone(.926):tone(1.034),
       out,a[k],b[k],b[k+1],a[k+1])
     face(black,down,a[0],b[0],add(b[0],-s*.23),add(a[0],-s*.23))
   }
   // Side greenhouse with narrowing pillars and independent panes.
   function windowAt(t,v){
     const z=lo+t*(hi-lo)
     return lerp(sill(s,z),roof(s,t),v)
   }
   function band(first,last,bottom,top,ink,offset=0){
     face(ink,out,...[[first,bottom],[last,bottom],[last,top],[first,top]].map(([t,v])=>
       add(windowAt(t,v),s*offset)))
   }
   const mullion=van?.399:.483
   const areas=van?[[0,mullion],[mullion,1]]:[[0,mullion],[mullion,.844],[.844,1]]
   for(const [a,b] of areas){
     band(a,b,0,1,paint)
     if(van&&a>0){
       band(a+.014,b-.023,.094,.861,tone(.74),.006)
       band(a+.023,b-.031,.118,.839,paint,.009)
       continue
     }
     const i=a+(a===0?.032:.009),j=b-(b===1?.048:.009)
     band(i,j,.046,.938,trim,.008)
     band(i+.01,j-.01,.104,.507,0x20313a,.014)
     band(i+.01,j-.01,.507,.564,0x394d56,.014)
     band(i+.01,j-.01,.564,.879,0x304550,.014)
     if(!van)band(i,j,.027,.05,silver,.01)
   }
   // Door shut lines and body-coloured pull handles.
   for(const k of [mullion,van?.915:.839]){
     const z=lo+(hi-lo)*k
     const x=s*(hw(z)+.012),y=by(z)-.092
     block(suv?silver:tone(.64),[x,y,z-.151],.038,.038,.163)
     const bottom=step+.08
     face(tone(.26),out,[x,y,z],[x,y,z+.012],[s*(w-.021),bottom,z-.045],[s*(w-.021),bottom,z-.057])
   }
   const mirrorZ=lo+.358,mirrorY=by(mirrorZ)+.168
   block(trim,[s*(w+.002),mirrorY-.045,mirrorZ],.126,.045,.048)
   block(suv?trim:paint,[s*.936,mirrorY,mirrorZ],.162,.089,.124)
   block(0x526573,[s*.936,mirrorY,mirrorZ+.063],.128,.065,.01)
   if(suv||van)block(trim,[s*(roofW-.047),tall+.018,(rr+rf)/2],.034,.05,(rr-rf)*.89)
 }
 // Crown across the roof, and two creases down the bonnet and hatch.
 for(let j=0;j<4;j++){
   const a=j/4,b=(j+1)/4
   face(tone(1.025),up,middle(-1,a),middle(1,a),middle(1,b),middle(-1,b))
   for(const s of [-1,1])face(tone(.965),up,roof(s,a),middle(s,a),middle(s,b),roof(s,b))
 }
 for(const end of [-1,1]){
   const out=[0,0,end],rear=end===1,z=half*end
   const t=rear?1:0,base=rear?hi:lo
   const list=track.filter(k=>rear?k>=hi:k<=lo)
   const seam=(s,k)=>[s*(hw(k)-.066)*.78,by(k)+.091,k]
   for(let j=1;j<list.length;j++){
     const a=list[j-1],b=list[j]
     face(paint,up,seam(-1,a),seam(1,a),seam(1,b),seam(-1,b))
     for(const s of [-1,1])face(tone(1.064),up,seam(s,a),seam(s,b),sill(s,b),sill(s,a))
   }
   const glassRay=(a,v)=>lerp([a*(hw(base)-.067),by(base)+.064,base],
     [a*roofW,tall-.058,rear?rr:rf],v)
   function screen(a,b,u,v,ink){
     face(ink,[0,.45,end],glassRay(a,u),glassRay(b,u),glassRay(b,v),glassRay(a,v))
   }
   for(const s of [-1,1]){
     screen(s*.907,s,0,1,paint)
     screen(s*.872,s*.907,0,1,black)
   }
   screen(-.872,.872,0,.13,black)
   screen(-.872,.872,.13,.69,rear?0x203039:0x31444f)
   screen(-.872,.872,.69,.86,rear?0x30434b:0x495960)
   screen(-.872,.872,.86,.94,0x253641)
   screen(-.872,.872,.94,1,black)
   face(paint,out,roof(-1,t),roof(1,t),middle(1,t),middle(-1,t))
   if(rear&&van){
     const divider=(x,v)=>add(glassRay(x,v),0,0,.007)
     face(tone(.83),out,divider(-.043,0),divider(.043,0),divider(.043,1),divider(-.043,1))
     face(trim,out,add(divider(-.002,0),0,0,.003),add(divider(.002,0),0,0,.003),
       add(divider(.002,1),0,0,.003),add(divider(-.002,1),0,0,.003))
   }
   // Radiator, bumpers, lamp clusters with stepped light guides and a
   // plain yellow plate. Plate faces never contain personal identifiers.
   const lip=by(z),span=hw(z),low=step+.086
   const corner=(k,y)=>[k*span,y,z]
   face(tone(.86),out,corner(-1,low),corner(1,low),corner(1,lip),corner(-1,lip))
   face(paint,out,corner(-1,lip),corner(1,lip),sill(1,z),seam(1,z),seam(-1,z),sill(-1,z))
   const panel=(x,y,d=.006)=>[x,y,z+d*end]
   function strip(ink,a,b,ya,yb,d=.006){
     face(ink,out,panel(a,ya,d),panel(b,ya,d),panel(b,yb,d),panel(a,yb,d))
   }
   strip(suv||van?trim:tone(.54),-span,span,low,low+.089)
   if(!rear){
     strip(black,-.379,.379,lip-.132,lip+.028)
     strip(trim,-.447,.447,low+.053,lip-.193)
     for(let j=0;j<3;j++)strip(0x43474b,-.397,.397,low+.084+j*.038,low+.093+j*.038,.008)
     strip(silver,-.364,.364,lip-.04,lip-.019,.009)
   }else{
     strip(trim,-.337,.337,lip-.326,lip-.173)
     strip(silver,-.349,.349,lip-.169,lip-.154)
   }
   const plateY=rear?lip-.242:lip-.198
   strip(black,-.277,.277,plateY-.066,plateY+.065,.013)
   strip(0xe9ac23,-.258,.258,plateY-.052,plateY+.052,.017)
   strip(0x395282,-.258,-.223,plateY-.052,plateY+.052,.019)
   for(const s of [-1,1]){
     const inside=.377*s,outer=span*s,lowY=lip-(rear?.152:.093)
     face(rear?0x9d2722:0x77868e,out,panel(inside,lowY),panel(outer,lowY-.034),panel(outer,lip+.054),panel(inside,lip+.017))
     strip(rear?0xcf3427:bright,inside+.026*s,outer-.025*s,lip-.045,lip-.002,.011)
     strip(rear?0xd7d3c7:0xe7b256,outer-.13*s,outer-.029*s,lip-.095,lip-.061,.011)
     strip(trim,outer-.186*s,outer-.065*s,low+.072,low+.143,.01)
     strip(rear?0xac2d22:0xd7d7c9,outer-.166*s,outer-.09*s,low+.088,low+.112,.012)
     face(rear?0x9e2821:0xbbc8cb,[s,0,end],panel(outer,lip-.117),panel(outer,lip+.016),
       [s*(hw(z-end*.146)+.009),lip+.024,z-end*.146],[s*(hw(z-end*.146)+.009),lip-.056,z-end*.146])
   }
 }
 face(black,down,[-.701,step,nose+.14],[.701,step,nose+.14],[.701,step,tail-.14],[-.701,step,tail-.14])
 // Recessed alloy rims, tyre shoulders and brake discs.
 for(const s of [-1,1])for(const axle of [front,back]){
   const out=[s,0,0]
   const point=(a,f,r)=>[s*(w+r),tyre*(1+f*Math.cos(a)),axle+tyre*f*Math.sin(a)]
   const count=16
   const rim=[],inner=[]
   for(let k=0;k<count;k++){
     const a=k*Math.PI*2/count,b=(k+1)*Math.PI*2/count
     const radial=[0,Math.cos((a+b)*.5),Math.sin((a+b)*.5)]
     face(black,radial,point(a,1,-.234),point(a,1,-.044),point(b,1,-.044),point(b,1,-.234))
     face(tyres,out,point(a,1,-.044),point(b,1,-.044),point(b,.914,-.018),point(a,.914,-.018))
     face(black,out,point(a,.914,-.018),point(b,.914,-.018),point(b,.674,-.013),point(a,.674,-.013))
     face(silver,out,point(a,.674,-.013),point(b,.674,-.013),point(b,.594,-.016),point(a,.594,-.016))
     rim.push(point(a,.594,-.028));inner.push(point(a,1,-.234))
   }
   face(trim,out,...rim);face(black,[-s,0,0],...inner)
   const center=[]
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3
     face(suv?0x747f85:0xbcc3c5,out,point(a-.26,.13,-.005),point(a-.134,.61,-.011),
       point(a+.096,.61,-.011),point(a+.26,.13,-.005))
     center.push(point(a,.153,-.003))
   }
   face(silver,out,...center)
 }
 const result=new T.BufferGeometry()
 result.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 result.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 result.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 result.setIndex(indices)
 result.computeBoundingBox();result.computeBoundingSphere()
 return result
}
