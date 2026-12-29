// Assemble split OSM roundabouts in driving order. Never fill an open way.
export function islands(roads){
 const pending=roads.filter(r=>r.roundabout).slice(),result=[]
 const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]
 while(pending.length){
   const ring=pending.pop(),points=ring.points.slice()
   while(!same(points[0],points.at(-1))){
     const i=pending.findIndex(r=>same(r.points[0],points.at(-1)))
     if(i===-1)break
     points.push(...pending.splice(i,1)[0].points.slice(1))
   }
   if(points.length<5||!same(points[0],points.at(-1)))continue
   points.pop()
   const mean=i=>points.reduce((total,p)=>total+p[i],0)/points.length
   const x=mean(0),z=mean(1)
   const inside=points.map(([a,b])=>{
     const d=Math.hypot(a-x,b-z)
     const scale=Math.max(.05,1-(ring.width/2+.38)/d)
     return [x+(a-x)*scale,z+(b-z)*scale]
   })
   result.push({x,z,inside})
 }
 return result
}

import {Color} from 'three'
const {sin,cos,PI,hypot}=Math
const color=n=>new Color(n)
const dark=color(0x322f2e),steel=color(0x56595a),rust=color(0x64584f),edge=color(0x878581)
const bone=color(0xede5d1),red=color(0xc0493b),concrete=color(0xc6b8a3),blue=color(0x114691)
const gold=color(0xedac31),soil=color(0x805435),leaves=[0x436637,0x6d8439,0x96a448].map(color)
const tar=color(0x3d4045),fix=color(0x48494d)
const ash=color(0x969388),boxGreen=color(0x2f5949),lid=color(0x263e39)
const tau=2*PI
const hash=n=>{const k=sin(n*1.761+11.13)*8547;return k-Math.floor(k)}

// Each feature goes to one streamed cell. Shadow-casting props and flat
// paint reuse the road batches. All sign locations are artistic choices.
export function streetLife({tile,body,paint,beam,pos,junction,height}){
 const xyz=(x,z,h)=>[x,height(x,z)+h,z]
 function box(at,u,y,v,w,h,d,c){
   const a=u-w/2,b=u+w/2,p=v-d/2,q=v+d/2,k=y+h
   const A=at(a,k,p),B=at(b,k,p),C=at(b,k,q),D=at(a,k,q)
   const E=at(a,y,p),F=at(b,y,p),G=at(b,y,q),H=at(a,y,q)
   body.quad(A,B,C,D,c);body.quad(E,A,B,F,c);body.quad(F,B,C,G,c)
   body.quad(G,C,D,H,c);body.quad(H,D,A,E,c)
 }
 function disk(at,u,y,v,r,tone,n=12){
   const centre=at(u,y,v)
   const pt=i=>at(u+cos(i*tau/n)*r,y,v+sin(i*tau/n)*r)
   for(let i=0;i<n;i+=2)paint.quad(centre,pt(i),pt(i+1),pt(i+2),tone)
 }
 // Cast iron utility covers with an inset ring and a stamped grip pattern.
 function manhole(at){
   disk(at,0,.013,0,.426,tar,16)
   disk(at,0,.018,0,.355,edge,16)
   disk(at,0,.022,0,.316,dark,16)
   disk(at,0,.025,0,.282,steel)
   for(let j=-3;j<=3;j++){
     const b=j*.061,d=Math.sqrt(.25**2-b*b)
     paint.quad(at(-d,.029,b),at(d,.029,b),at(d,.029,b+.023),at(-d,.029,b+.023),dark)
   }
 }
 function planter(x,z,r,h){
   const y=height(x,z)+h
   const t=(angle,dist,H)=>[x+r*dist*cos(angle),y+r*H,z+r*dist*sin(angle)]
   for(let j=0;j<22;j++){
     const a=2.4*j,q=.42+.38*hash(j+x),v=1.4-q
     const A=t(a-.28,q*.53,v*.54),B=t(a+.28,q*.53,v*.54)
     const tip=t(a,q,v*.78),base=t(a,0,0)
     body.quad(base,A,tip,B,leaves[j%3])
   }
 }
 for(const {x,z,inside} of tile.circles){
   if(!tile.within(x,z))continue
   const center=xyz(x,z,.42)
   // A landscaped raised island follows the inner perimeter, including
   // the three joined arcs at the east end of the village.
   for(let i=0;i<inside.length;i++){
     const [a,b]=inside[i],[p,q]=inside[(i+1)%inside.length]
     const n=Math.ceil(hypot(p-a,q-b)/1.12)
     const at=(k,d,h)=>{
       const X=a+(p-a)*k/n,Z=b+(q-b)*k/n
       return xyz(X+(x-X)*d,Z+(z-Z)*d,h)
     }
     for(let j=0;j<n;j++){
       const A=at(j,0,.17),B=at(j+1,0,.17),C=at(j+1,.05,.18),D=at(j,.05,.18)
       body.quad(A,B,at(j+1,0,-.08),at(j,0,-.08),(i+j)%2?bone:dark)
       body.quad(A,B,C,D,concrete)
       body.quad(D,C,center,center,soil)
     }
     const pt=at(0,.28,0)
     planter(pt[0],pt[2],.84+.6*hash(i),.22)
     if(i%4)continue
     const nx=a-x,nz=b-z,r=hypot(nx,nz)
     const sign=(u,v,w=0)=>[a+(u*nz-w*nx)/r,height(a,b)+v,b-(u*nx+w*nz)/r]
     beam(body,sign(0,.1,.5),sign(0,1.23,.5),.05,steel)
     body.quad(sign(-.88,.85,.43),sign(.88,.85,.43),sign(.88,1.48,.43),sign(-.88,1.48,.43),blue)
     for(const j of [-.56,0,.56])for(const d of [-1,1]){
       body.quad(sign(j-.17,1.16+d*.28,.414),sign(j+.04,1.16+d*.28,.414),
         sign(j+.29,1.16,.414),sign(j+.08,1.16,.414),bone)
     }
   }
   planter(x,z,2.65,.4)
 }
 for(const e of tile.edges){
   const {road,half,l}=e
   if(road.surface!=='asphalt')continue
   const urban=['residential','tertiary','unclassified'].includes(road.kind)&&!road.oneway
   const seed=e.x*2.65+e.z*1.85
   function frame(t,s){
     const [x,z]=pos(e,t,s),base=height(x,z)
     return (u,y,v)=>[x+u*e.dx+v*e.dz,base+y,z+u*e.dz-v*e.dx]
   }
   function free(t,s,delta=.25){
     const [x,z]=pos(e,t,s)
     return tile.within(x,z)&&!junction(tile,e,x,z,delta)
   }
   // Direction arrows only appear on actual one-way approaches.
   if(road.oneway&&!road.roundabout&&l>=15&&free(l*.55,0)){
     const mark=(d,s)=>xyz(...pos(e,l*.55+d,s),.02)
     paint.quad(mark(-2,-.105),mark(-2,.105),mark(.47,.105),mark(.47,-.105),bone)
     paint.quad(mark(.45,-.58),mark(.45,.58),mark(1.86,0),mark(1.86,0),bone)
   }
   if(road.kind==='trunk'&&!road.roundabout){
     for(let d=6;d<l-5;d+=18)for(const sign of [-1,1]){
       const s=(half+.64)*sign
       if(!free(d,s,1))continue
       const at=frame(d,s)
       box(at,0,-.15,0,.09,1,.13,bone)
       box(at,0,.57,0,.099,.225,.135,dark)
       box(at,0,.61,0,.11,.134,.085,sign>0?bone:red)
     }
   }
   if(!urban)continue
   const side=hash(seed)>.5?1:-1
   for(let t=5+hash(seed+1)*9;t<l-3;t+=39){
     const s=side*half*.46
     if(!free(t,s,.7)||e.cross&&Math.abs(t-e.cross)<3)continue
     manhole(frame(t,s))
   }
   // A narrow tar seam along the wheel track with short branches.
   if(l>11&&hash(seed+27)>.37){
     const off=side*half*.71
     let prev=0
     for(let i=0;i<14;i++){
       const t=l*.38+i*.27,r=(hash(seed+i)-.5)*.31
       const p=(f,n)=>xyz(...pos(e,f,off+n),.015)
       if(free(t,off)&&(!e.cross||Math.abs(t-e.cross)>1.4)){
         paint.quad(p(t,prev),p(t+.27,r),p(t+.27,r+.032),p(t,prev+.032),tar)
         if(i%6===1)paint.quad(p(t,prev),p(t,prev+.035),p(t-.32,prev+.4),p(t-.36,prev+.4),fix)
       }
       prev=r
     }
   }
   for(let t=9;t<l-6;t+=25){
     const s=(half+1.97)*side,[x,z]=pos(e,t,s)
     if(!free(t,s,1.35)||tile.access(x,z,5)||!tile.clear(x,z))continue
     if(hash(seed+t)>.6){
       const at=frame(t,s)
       box(at,0,.01,0,.85,.93,.69,boxGreen)
       box(at,0,.94,0,.91,.092,.765,lid)
       box(at,0,1.028,0,.44,.06,.29,boxGreen)
       for(const u of [-.27,0,.27])box(at,u,.13,-.341*side,.048,.57,.036,lid)
     }else{
       const at=frame(t,s)
       box(at,0,-.09,0,1.32,.53,.7,ash)
       box(at,0,.43,0,1.4,.082,.78,concrete)
       box(at,0,.521,0,1.24,.018,.6,soil)
       for(const dx of [-.35,.32])planter(x+e.dx*dx,z+e.dz*dx,.71,.52)
     }
   }
   if(!e.cross)continue
   for(const sign of [-1,1]){
     const s=(half+.38)*sign,t=e.cross+sign*1.95
     if(t<.75||t>=l-.75||!free(t,s,.6))continue
     const [x,z]=pos(e,t,s)
     if(!tile.clear(x,z)||tile.access(x,z,2))continue
     const post=frame(t,s)
     beam(body,post(0,.07,0),post(0,.93,0),.068,rust,8)
     beam(body,post(0,.71,0),post(0,.83,0),.073,gold,8)
     box(post,0,.92,0,.13,.03,.13,steel)
   }
 }
}
