import * as T from 'three'
import {contains,generator} from '../habitatIndex.js'
import {shopWindows} from '../shopWindows.js'
import {districts} from '../architecture.js'
import {finishes,facadeMaterial,finish,part} from './materials.js'
import survey from '../assets/geodata/streetview.json'

const {max,min,abs,round,hypot,floor,ceil,sin,cos,PI}=Math

// Growable vertex streams. Building one 200 m cell writes tens of thousands of
// numbers, so plain arrays and per-vertex objects are too slow to stream.
export class Mesher{
 constructor(size=4096){
   this.n=0;this.k=0;this.size=size
   this.make(size);this.index=new Uint32Array(size*1.5|0)
 }
 make(n){
   const old=this.position&&{...this}
   this.position=new Float32Array(n*3);this.normal=new Float32Array(n*3);this.uv=new Float32Array(n*2)
   this.look=new Float32Array(n*4);this.rect=new Float32Array(n*4);this.color=new Float32Array(n*3)
   if(old)for(const k of ['position','normal','uv','look','rect','color'])this[k].set(old[k])
   this.size=n
 }
 vertex(x,y,z,nx,ny,nz,u,v,L,R,C,shade=1){
   if(this.n+1>this.size)this.make(this.size*2)
   const i=this.n++,a=i*3,b=i*4
   this.position[a]=x;this.position[a+1]=y;this.position[a+2]=z
   this.normal[a]=nx;this.normal[a+1]=ny;this.normal[a+2]=nz
   this.uv[i*2]=u;this.uv[i*2+1]=v
   this.look.set(L,b);this.rect.set(R,b)
   this.color[a]=C[0]*shade;this.color[a+1]=C[1]*shade;this.color[a+2]=C[2]*shade
   return i
 }
 face(a,b,c){
   if(this.k+3>this.index.length){const q=new Uint32Array(this.index.length*2);q.set(this.index);this.index=q}
   this.index[this.k++]=a;this.index[this.k++]=b;this.index[this.k++]=c
 }
 // Four corners in counter-clockwise order with their own metric uv.
 quad(p,n,uv,L,R,C){
   const i=this.n
   for(let j=0;j<4;j++)this.vertex(p[j][0],p[j][1],p[j][2],n[0],n[1],n[2],uv[j][0],uv[j][1],L,R,C)
   this.face(i,i+1,i+2);this.face(i,i+2,i+3)
 }
 box(x,y,z,w,h,d,yaw,L,C){
   const s=sin(yaw),c=cos(yaw),a=w/2,b=d/2,P=(u,v,q)=>[x+u*c+q*s,y+v,z-u*s+q*c],R=[w,h,0,0]
   const lo=-h/2,hi=h/2
   this.quad([P(-a,lo,b),P(a,lo,b),P(a,hi,b),P(-a,hi,b)],[s,0,c],[[0,0],[w,0],[w,h],[0,h]],L,R,C)
   this.quad([P(a,lo,-b),P(-a,lo,-b),P(-a,hi,-b),P(a,hi,-b)],[-s,0,-c],[[0,0],[w,0],[w,h],[0,h]],L,R,C)
   this.quad([P(a,lo,b),P(a,lo,-b),P(a,hi,-b),P(a,hi,b)],[c,0,-s],[[0,0],[d,0],[d,h],[0,h]],L,R,C)
   this.quad([P(-a,lo,-b),P(-a,lo,b),P(-a,hi,b),P(-a,hi,-b)],[-c,0,s],[[0,0],[d,0],[d,h],[0,h]],L,R,C)
   this.quad([P(-a,hi,b),P(a,hi,b),P(a,hi,-b),P(-a,hi,-b)],[0,1,0],[[0,0],[w,0],[w,d],[0,d]],L,R,C)
   if(lo+y>.4)this.quad([P(-a,lo,-b),P(a,lo,-b),P(a,lo,b),P(-a,lo,b)],[0,-1,0],[[0,0],[w,0],[w,d],[0,d]],L,R,C)
 }
 geometry(){
   if(!this.k)return null
   const g=new T.BufferGeometry(),n=this.n
   for(const [name,size] of [['position',3],['normal',3],['uv',2],['look',4],['rect',4],['color',3]])
     g.setAttribute(name,new T.BufferAttribute(this[name].slice(0,n*size),size))
   g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(this.index.subarray(0,this.k)):this.index.slice(0,this.k),1))
   g.computeBoundingSphere()
   return g
 }
}

const tone=new T.Color()
const rgb=hex=>{tone.set(hex);return [tone.r,tone.g,tone.b]}
const stones=['#f3e3c2','#efe0c4','#e6d2ab','#f5ebd6','#e2cba2','#eadbbd'].map(rgb)
const renders=['#f4f1ea','#efe6d3','#ece9e2','#e9c98c','#e0b878','#d9d3c7','#e8d9c4','#cdc6ba','#e7c4a8','#c9d3d6'].map(rgb)
const greys=['#d8d5ce','#c9c6bf','#e2dfd8'].map(rgb)
const tiles=['#d98a66','#c97a5c','#b96a52','#d79a7c'].map(rgb)
const cream=rgb('#f0e6d2'),iron=rgb('#2a2c2e'),white=rgb('#eeeeea')

// Smallest rectangle around a footprint. Hipped roofs need a clean ridge.
export function rectangle(points){
 let best
 for(let i=0;i<points.length;i++){
   const [x,z]=points[i],[u,v]=points[(i+1)%points.length],l=hypot(u-x,v-z)
   if(l<2)continue
   const dx=(u-x)/l,dz=(v-z)/l
   let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity
   for(const [p,q] of points){const s=p*dx+q*dz,t=-p*dz+q*dx;a=min(a,s);b=max(b,s);c=min(c,t);d=max(d,t)}
   const area=(b-a)*(d-c)
   if(!best||area<best.area){
     const s=(a+b)/2,t=(c+d)/2
     best={area,x:s*dx-t*dz,z:s*dz+t*dx,w:b-a,d:d-c,dx,dz}
   }
 }
 if(best&&best.d>best.w)Object.assign(best,{w:best.d,d:best.w,dx:-best.dz,dz:best.dx})
 return best
}

// Everything visible about one house, decided once from its survey id. The
// street video supplies measured tint and roofline where the camera passed.
export function character(b,area,shop){
 const rng=generator('look'+b.id),pick=a=>a[floor(rng()*a.length)]
 const seen=survey.buildings[b.id],roll=rng(),level=round(b.height/3)
 let floors=level<=1?1:level===2?[2,2,2,3,1,3,2][floor(rng()*7)]:[3,3,2,4,3][floor(rng()*5)]
 if(seen?.h&&area>45)floors=max(1,min(4,round((seen.h*.62+b.height*.38)/3.25)))
 if(area<34)floors=1
 if(shop)floors=max(2,floors)
 const raw=survey.unfinished.includes(b.id)
 let main,sides,color,back
 const [r,g,bl]=seen?seen.c:[0,0,0],spread=seen?(max(r,g,bl)-min(r,g,bl))/max(r,g,bl):0
 const grey=seen?spread<.05&&r+g+bl<395:roll>.93
 const bright=seen?r+g+bl>560:roll>.7&&roll<.8
 if(raw||(!shop&&!seen&&roll>.945&&area>70)){main=sides=finish.concrete;color=back=pick(greys)}
 else if(grey){main=pick([finish.concrete,finish.block,finish.render]);sides=finish.block;color=back=pick(greys)}
 else if(bright&&!shop&&rng()<.6){main=sides=finish.render;color=back=pick(renders.slice(0,3))}
 else{
   main=pick([finish.ashlar,finish.ashlar,finish.ashlar,finish.rock,finish.render])
   color=main===finish.render?pick(renders):pick(stones)
   // Stone on the street side and render or bare block at the back is the
   // most common combination in the village.
   if(main!==finish.render&&rng()<.34){sides=pick([finish.render,finish.render,finish.block]);back=sides===finish.block?pick(greys):pick(renders)}
   else{sides=main;back=color}
 }
 if(seen&&main!==finish.block&&main!==finish.concrete){
   const l=(r+g+bl)/3||1,k=.35
   color=color.map((v,i)=>v*(1-k)+v*k*min(1.12,max(.86,[r,g,bl][i]/l*(.75+l/640))))
 }
 const unfinished=raw||main===finish.concrete&&rng()<.55
 return {rng,floors,main,sides,color,back,unfinished,seen:!!seen,step:3.04+rng()*.22,
   roof:shop||unfinished?'flat':area>78&&area<520&&rng()<.33?'hip':'flat',tile:pick(tiles),
   balcony:pick([part.railing,part.railing,part.balusters,part.wall]),grime:.12+rng()*.62,
   window:[.62+rng()*.34,.6+rng()*.13],arches:rng()<.17,trim:pick([cream,cream,white,rgb('#d9cdb8')])}
}

export function createVillage(renderer,quality){
 const sheets=finishes(renderer,quality>=2?1024:512),night={value:0}
 const solid=facadeMaterial(sheets,night),open=facadeMaterial(sheets,night,{open:true})
 const lost=e=>{if(!e.detail)sheets.bake()}
 window.addEventListener('sandala-context',lost)

 function build(group,buildings,near,ctx){
   const {height,index,batch}=ctx
   const homes=[],rest=[]
   for(const b of buildings)(b.kind==='yes'&&!b.landmark&&!b.custom||b.kind==='school'&&!b.custom?homes:rest).push(b)
   if(rest.length)districts(group,rest,near,ctx)
   if(!homes.length)return
   night.value=ctx.night?.value??0
   const mesh=new Mesher(near?16384:6144),bars=new Mesher(512)
   const retail=shopWindows(group,ctx,near)
   for(const b of homes)house(b,mesh,bars,retail,near,ctx)
   retail.finish()
   for(const [m,material,name] of [[mesh,solid.material,'Village houses'],[bars,open.material,'Village railings']]){
     const geometry=m.geometry()
     if(!geometry)continue
     const o=new T.Mesh(geometry,material)
     o.name=name;o.receiveShadow=true;o.castShadow=near&&m===mesh
     group.add(o)
   }
   function house(b,mesh,bars,retail,near,ctx){
     const ring=b.points.slice(),shape=ring.map(([x,z])=>new T.Vector2(x,z))
     const signed=T.ShapeUtils.area(shape),area=abs(signed)
     if(area<1)return
     if(signed<0){ring.reverse();shape.reverse()}
     const school=b.kind==='school',shop=ctx.fronts.get(b.id),q=character(b,area,shop),{rng}=q
     if(school)Object.assign(q,{main:finish.ashlar,sides:finish.render,color:stones[3],back:renders[1],roof:'flat',floors:max(1,min(2,q.floors)),unfinished:false,arches:false,balcony:part.railing})
     // Frames run counter-clockwise seen from outside: s to the right, d out.
     const sides=ring.map(([u,v],i)=>{
       const [x,z]=ring[(i+1)%ring.length],length=hypot(u-x,v-z)||.001
       const dx=(u-x)/length,dz=(v-z)/length,nx=-dz,nz=dx
       const n=max(1,ceil(length/3.6)),edge=Array.from({length:n+1},(_,j)=>height(x+dx*length*j/n,z+dz*length*j/n))
       const mx=(x+u)/2,mz=(z+v)/2
       return {x,z,dx,dz,nx,nz,length,edge,n,mx,mz,clear:index.clearance(mx+nx,mz+nz),
         open:!index.occupied(mx+nx*1.1,mz+nz*1.1,.35,b)}
     })
     const front=shop&&sides.find(s=>hypot(s.mx-shop.x,s.mz-shop.z)<.01)||sides.reduce((a,b)=>min(a.length,17)*.68-a.clear-(a.open?0:40)>=min(b.length,17)*.68-b.clear-(b.open?0:40)?a:b)
     const base=max(...sides.map(s=>max(...s.edge)))+.05,step=q.step,parapet=q.roof==='hip'?.12:.62+rng()*.3
     const wallTop=q.floors*step,h=wallTop+parapet,yaw=Math.atan2(-front.dz,front.dx)
     const lift=near?.014:.05
     for(const s of sides){
       const {x,z,dx,dz,nx,nz,length}=s,main=s===front
       const face=main||s.clear<14&&q.main!==q.sides&&rng()<.4?q.main:q.sides,color=face===q.main?q.color:q.back
       const at=(u,y,d=0)=>[x+dx*u+nx*d,base+y,z+dz*u+nz*d],N=[nx,0,nz]
       const L=[face,part.wall,(b.x*.13+b.z*.07)%7,q.grime],R=[length,h,0,0]
       const angle=Math.atan2(-dz,dx)
       const put=(type,c,u,y,d,w,H,D)=>batch.put(type,c,x+dx*u+nx*d,base+y,z+dz*u+nz*d,w,H,D,angle)
       const slab=(material,c,u,y,d,w,H,D)=>mesh.box(x+dx*u+nx*d,base+y,z+dz*u+nz*d,w,H,D,angle,material,c)
       const wall=(a,b,lo,hi)=>{if(b-a>.02&&hi-lo>.02)mesh.quad([at(a,lo),at(b,lo),at(b,hi),at(a,hi)],N,[[a,lo],[b,lo],[b,hi],[a,hi]],L,R,color)}
       const pane=(kind,u,y,w,H,depth=.17,arch=0,aux=0)=>{
         const e=kind===part.garage||kind===part.opening?.03:.11,a=w/2+e,c=H/2+e
         mesh.quad([at(u-a,y-c,lift),at(u+a,y-c,lift),at(u+a,y+c,lift),at(u-a,y+c,lift)],N,[[-a,-c],[a,-c],[a,c],[-a,c]],
           [face,kind,(abs(u*7.31+y*3.17+b.x+b.z*1.7)%53)+.01,aux],[w/2,H/2,depth,arch],color)
       }
       // Follow the ground, so no wall floats on sloping streets.
       for(let j=0;j<s.n;j++){
         const a=length*j/s.n,c=length*(j+1)/s.n,lo=min(s.edge[j],s.edge[j+1])-base-.35
         mesh.quad([at(a,lo),at(c,lo),at(c,0),at(a,0)],N,[[a,lo],[c,lo],[c,0],[a,0]],[main?finish.rock:finish.concrete,part.wall,1.3,.8],[length,h,0,0],main?q.color:q.back)
       }
       let bottom=0
       if(main&&shop){
         const threshold=retail.front(shop,base,step),half=shop.width/2,c=length/2
         bottom=step
         wall(0,c-half,0,step);wall(c+half,length,0,step);if(threshold>0)wall(c-half,c+half,0,threshold)
       }
       wall(0,length,bottom,h)
       if(!s.open||length<1.7)continue
       const bays=max(1,round(length/(school?2.9:3.35))),bay=length/bays,portal=floor((bays-1)/2)
       const deep=(u,d)=>{const p=at(u,0,d);return index.clearance(p[0],p[2])>.42&&!index.occupied(p[0],p[2],.42,b)}
       const entrance=main&&!shop&&length>3.1&&deep((portal+.5)*bay,1.3)
       const balcony=!school&&q.floors>1&&length>5.2&&(main||s.clear<16)&&deep(length/2,1.5)&&deep(length*.28,1.5)&&deep(length*.72,1.5)&&(main||rng()<.45)
       const wide=balcony?min(length-.5,bay*(bays>3?2.6:min(bays,2))):0,ground=s.edge[0]-base
       for(let f=0;f<q.floors;f++)for(let j=0;j<bays;j++){
         if(main&&shop&&f===0)continue
         const u=(j+.5)*bay,y=f*step,roll=generator(b.id+':'+s.mx.toFixed(1)+':'+f+':'+j)()
         const onBalcony=balcony&&f>0&&abs(u-length/2)<wide/2
         if(q.unfinished&&(f===q.floors-1||roll<.5)){pane(part.opening,u,y+1.42,min(bay*.62,2.1),1.9,.24);continue}
         if(f===0&&entrance&&j===portal){pane(part.door,u,y+1.18,min(1.25,bay*.6),2.24,.2,q.arches?1:0,rng());continue}
         if(f===0&&main&&!school&&!shop&&bay>2.7&&roll<.22&&s.clear>4&&j!==portal){pane(part.garage,u,y+1.22,min(2.7,bay-.4),2.36,.14,0,rng());continue}
         if(onBalcony){pane(part.window,u,y+1.2,min(2.2,bay*.72),2.2,.16,q.arches?1:0,1);continue}
         if(!school&&!main&&roll>.87)continue
         const small=!main&&roll<.2,w=school?bay*.74:small?.62:min(2.1,max(.8,bay*(.36+.2*q.window[0]))),H=school?1.55:small?.7:1.18+q.window[1]*.42
         const cy=school?1.85:small?2.05:.98+H/2
         pane(!school&&roll>.8?part.shutter:part.window,u,y+cy,w,H,.18,q.arches&&main&&!small?1:0,f===0&&!school?2.:0)
         if(!near)continue
         put('box',0xe9dfcb,u,y+cy-H/2-.13,.085,w+.34,.075,.2)
         if(roll>.56&&roll<.7&&f>0&&!school){
           // Split air conditioners with their drain pipe.
           const c=u+w/2+.72;if(c>length-.5)continue
           put('box',0xe7e6e0,c,y+1.1,.24,.82,.56,.31);put('box',0x3a3f42,c-.1,y+1.1,.4,.44,.44,.02)
           put('box',0x8c8c86,c,y+.78,.2,.7,.04,.36);put('box',0xd9d9d3,c+.33,y*.5+.4,.045,.045,y+.8,.045)
         }
       }
       if(near){
         // Floor bands, cornice and a rain pipe give long walls their scale.
         if(q.main!==finish.render&&main)for(let f=1;f<q.floors;f++)slab([finish.ashlar,part.wall,2,.1],q.trim,length/2,f*step,.03,length+.06,.17,.12)
         if(q.roof!=='hip')slab([finish.concrete,part.wall,3,.5],q.unfinished?q.back:q.trim,length/2,h+.035,-.09,length+.1,.09,.34)
         if(length>6&&!main&&rng()<.7)put('drum',0xdad6cc,.3,h/2,.07,.052,h,.052)
       }
       if(balcony)for(let f=1;f<q.floors;f++){
         const y=f*step,d=1.36,c=length/2,wallish=q.balcony===part.wall
         slab([finish.concrete,part.wall,4,.4],q.trim,c,y-.02,d/2,wide,.2,d)
         if(q.unfinished&&f===q.floors-1)continue
         const rail=(p,r,n,w)=>{
           const o=wallish?mesh:bars,L=[wallish?face:0,wallish?part.wall:q.balcony,1,b.id.charCodeAt(2)%2],C=wallish?color:q.balcony===part.railing?iron:q.trim
           const lo=base+y+.08,hi=lo+1.02
           o.quad([[p[0],lo,p[2]],[r[0],lo,r[2]],[r[0],hi,r[2]],[p[0],hi,p[2]]],n,[[0,0],[w,0],[w,1.02],[0,1.02]],L,[w,1.02,0,0],C)
         }
         rail(at(c-wide/2,0,d),at(c+wide/2,0,d),N,wide)
         rail(at(c-wide/2,0,0),at(c-wide/2,0,d),[-dx,0,-dz],d);rail(at(c+wide/2,0,d),at(c+wide/2,0,0),[dx,0,dz],d)
         if(wallish)rail(at(c+wide/2,0,d-.12),at(c-wide/2,0,d-.12),[-nx,0,-nz],wide)
         if(near){
           put('box',wallish?0xefe6d3:q.balcony===part.railing?0x26282a:0xefe6d3,c,y+1.12,d-.03,wide+.06,.07,wallish?.2:.09)
           if(f===1&&q.floors>1&&!q.unfinished)for(const k of [-1,1])put('drum',0xe9dfcc,c+k*(wide/2-.2),y/2+ground/2,d-.2,.15,y-ground,.15)
           if(rng()<.4)laundry(put,rng,c,y,d,wide)
         }
       }
       if(entrance&&near){
         const u=(portal+.5)*bay,w=min(bay*.95,2.4),count=max(1,min(7,ceil((.1-(height(...flat(at(u,0,1.2)))-base))/.165)))
         for(let i=0;i<count;i++){
           const d=.3+(i+.5)*.32,y=.02-i*.165,lo=min(y-.2,height(...flat(at(u,0,d)))-base-.2)
           slab([finish.ashlar,part.wall,5,.3],q.trim,u,(lo+y)/2,d,w,y-lo,.33)
         }
         if(!balcony&&rng()<.6){
           slab([finish.tile,part.paint,1,.7],q.tile,u,2.75,.55,w+.5,.1,1.15)
           for(const k of [-1,1])put('box',0x2f3133,u+k*w*.48,2.55,.5,.05,.06,1)
         }
         put('box',0xfff0cf,u+w*.42,2.28,.07,.13,.2,.12)
       }
       if(near&&!main&&s.clear>2.2&&q.floors>1&&length>6.4&&!school&&rng()<.2&&[.12,.4,.7].every(k=>deep(length*k,1.1))){
         // Outside stairs to the upper flat, a signature of extended families.
         const n=ceil(step/.18),run=min(length*.66,n*.29)
         for(let i=0;i<n;i++)slab([finish.concrete,part.wall,6,.6],q.back,length*.14+run*i/n,step*(i+1)/n-.09-(i<4?.1*i:.2),.62,run/n+.02,i<4?.18+.2*i:.42,1.06)
         slab([finish.concrete,part.wall,6,.6],q.back,length*.14+run+.55,step-.1,.62,1.2,.2,1.06)
         pane(part.door,length*.14+run+.55,step+1.14,.95,2.1,.16,0,.8)
         const o=at(length*.14,0,1.12),e=at(length*.14+run,step,1.12)
         bars.quad([[o[0],o[1]+.1,o[2]],[e[0],e[1]+.05,e[2]],[e[0],e[1]+1,e[2]],[o[0],o[1]+1.05,o[2]]],N,[[0,0],[run,0],[run,.95],[0,.95]],[0,part.railing,1,0],[run,.95,0,0],iron)
       }
     }
     roof()
     function roof(){
       const y=base+h,flatTop=(points,level,material,color)=>{
         const start=mesh.n
         for(const [x,z] of points)mesh.vertex(x,level,z,0,1,0,x,z,material,[1,1,0,0],color)
         for(const [i,j,k] of T.ShapeUtils.triangulateShape(shape,[]))mesh.face(start+i,start+k,start+j)
       }
       const box=rectangle(ring),fill=area/box.area
       if(q.roof==='hip'&&fill>.8){
         flatTop(ring,y-.02,[finish.concrete,part.wall,2,.4],q.trim)
         const o=.46,w=box.w/2+o,d=box.d/2+o,rise=min(2.7,d*.5),ridge=max(.05,w-d),top=y+rise
         const P=(u,v,Y)=>[box.x+box.dx*u-box.dz*v,Y,box.z+box.dz*u+box.dx*v]
         const slope=hypot(d,rise),ny=d/slope,out=rise/slope,L=[finish.tile,part.wall,rng()*5,.2],R=[1,1,0,0],C=q.tile
         const dir=(u,v)=>[(box.dx*u-box.dz*v)*out,ny,(box.dz*u+box.dx*v)*out]
         mesh.quad([P(-w,d,y),P(w,d,y),P(ridge,0,top),P(-ridge,0,top)],dir(0,1),[[-w,0],[w,0],[ridge,slope],[-ridge,slope]],L,R,C)
         mesh.quad([P(w,-d,y),P(-w,-d,y),P(-ridge,0,top),P(ridge,0,top)],dir(0,-1),[[-w,0],[w,0],[ridge,slope],[-ridge,slope]],L,R,C)
         for(const k of [-1,1]){
           const i=mesh.n,n=dir(k,0),a=P(k*w,-k*d,y),c=P(k*w,k*d,y),t=P(k*ridge,0,top)
           // Winding differs from the long sides because this end is a triangle.
           mesh.vertex(...c,...n,-d,0,L,R,C);mesh.vertex(...a,...n,d,0,L,R,C);mesh.vertex(...t,...n,0,slope,L,R,C);mesh.face(i,i+1,i+2)
         }
         const angle=Math.atan2(-box.dz,box.dx)
         mesh.box(box.x,y-.07,box.z,w*2,.13,d*2,angle,[finish.render,part.paint,1,.7],white)
         if(near){
           const n=ceil(ridge*2/.42);for(let i=0;i<=n;i++){const p=P(-ridge+ridge*2*i/max(1,n),0,top+.02);batch.put('drum',0xb56a4d,p[0],p[1],p[2],.13,.44,.13,angle+PI/2,PI/2)}
           if(rng()<.5){const p=P(ridge*.4,d*.45,y+rise*.62);batch.put('box',0xd8c7a6,p[0],p[1],p[2],.7,1.5,.7,angle);batch.put('box',0xb9a88a,p[0],p[1]+.8,p[2],.9,.12,.9,angle)}
         }
         return
       }
       const level=base+wallTop+.06
       flatTop(ring,level,[finish.concrete,part.wall,rng()*6,.5],q.unfinished?q.back:rng()<.55?white:greys[1])
       // Inside faces of the parapet.
       for(const s of sides){
         const N=[-s.nx,0,-s.nz],e=.2,a=[s.x-s.nx*e,s.z-s.nz*e],c=[s.x+s.dx*s.length-s.nx*e,s.z+s.dz*s.length-s.nz*e]
         mesh.quad([[c[0],level,c[1]],[a[0],level,a[1]],[a[0],y,a[1]],[c[0],y,c[1]]],N,[[0,0],[s.length,0],[s.length,parapet],[0,parapet]],[finish.render,part.wall,1,.6],[s.length,parapet,0,0],q.back)
       }
       const inside=(u,v,r=1)=>{const x=b.x+front.dx*u+front.nx*v,z=b.z+front.dz*u+front.nz*v
         return [[-r,-r],[r,-r],[r,r],[-r,r],[0,0]].every(([i,j])=>contains(ring,x+i,z+j))?[x,z]:null}
       if(q.unfinished){
         // Columns and starter bars wait for the next storey.
         const n=floor(box.w/3.6)+1,m=floor(box.d/3.8)+1
         for(let i=0;i<n;i++)for(let j=0;j<m;j++){
           const u=(i/max(1,n-1)-.5)*(box.w-1),v=(j/max(1,m-1)-.5)*(box.d-1),x=box.x+box.dx*u-box.dz*v,z=box.z+box.dz*u+box.dx*v
           if(!contains(ring,x,z))continue
           const H=rng()<.7?.7:2.4
           mesh.box(x,level+H/2,z,.34,H,.34,Math.atan2(-box.dz,box.dx),[finish.concrete,part.wall,2,.5],q.back)
           if(near)for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])batch.put('box',0x6e3f28,x+i*.11,level+H+.45,z+j*.11,.018,.95,.018,.2,i*j*.05)
         }
         return
       }
       if(area<46||school)return
       const units=min(3,max(1,round(area*q.floors/210)))
       for(let i=0;i<units;i++){
         // Solar water heater: panel, drum on a stand. Every roof has them.
         const p=inside(-3+i*2.6,1.2);if(!p)continue
         const s=.62
         batch.put('box',0x16202b,p[0],level+.62,p[1],1.05,.06,1.95,0,s);batch.put('box',0xb9bdbd,p[0],level+.59,p[1],1.13,.05,2.03,0,s)
         batch.put('drum',0xeceae4,p[0],level+1.42,p[1]-1.05,.31,1.35,.31,PI/2,PI/2)
         if(near)for(const [i,j] of [[-.45,-1.05],[.45,-1.05],[-.45,-.55],[.45,-.55]])batch.put('box',0x8b9090,p[0]+i,level+.6,p[1]+j,.045,1.2,.045)
       }
       const tank=inside(3.4,-1.6,.8);if(tank&&rng()<.72){batch.put('drum',rng()<.6?0x1d1f21:0xe9e7df,tank[0],level+.78,tank[1],.62,1.4,.62);batch.put('drum',0x2a2c2e,tank[0],level+1.54,tank[1],.3,.14,.3)}
       const head=inside(.5,-3,1.7);if(head&&area>120){
         mesh.box(head[0],level+1.22,head[1],3,2.44,3.3,yaw,[q.sides,part.wall,3,.4],q.back);mesh.box(head[0],level+2.5,head[1],3.3,.13,3.6,yaw,[finish.concrete,part.wall,3,.4],q.trim)
       }
       if(!near)return
       const dish=inside(-1.2,-2.4,.6);if(dish&&rng()<.7){batch.put('box',0x8b9090,dish[0],level+.55,dish[1],.05,1.1,.05);batch.put('cap',0xdcdcd6,dish[0],level+1.2,dish[1],.46,.13,.46,.4,1.9)}
       const shade=inside(-.5,3.1,2);if(shade&&rng()<.4){
         for(const [i,j] of [[-2,-1.7],[2,-1.7],[2,1.7],[-2,1.7]])batch.put('box',0x5b4636,shade[0]+front.dx*i+front.nx*j,level+1.3,shade[1]+front.dz*i+front.nz*j,.11,2.6,.11,yaw)
         mesh.box(shade[0],level+2.68,shade[1],4.8,.09,4.2,yaw,[rng()<.5?finish.tile:finish.sheet,part.wall,2,.3],rng()<.5?q.tile:white)
       }
     }
   }
 }
 return {build,update(hour,weather,dark){
     const day=max(0,min(1,sin((hour-6)/12*PI)*2.4))
     night.value=dark?.value??1-day
     for(const m of [solid,open]){m.uniforms.daylight.value=day;m.uniforms.rainfall.value=weather==='rain'?1:0}
   },
   sheets,night,solid,open,
   dispose(){window.removeEventListener('sandala-context',lost);sheets.dispose();solid.material.dispose();open.material.dispose()}}
}
const flat=p=>[p[0],p[2]]
function laundry(put,rng,c,y,d,wide){
 const colors=[0xf3f1ea,0x37556f,0xa33b36,0xd9b25c,0x5f7f63,0x2c2f36]
 put('box',0xd0d0ca,c,y+1.95,d-.1,wide*.8,.012,.012)
 for(let u=-wide*.36;u<wide*.36;u+=.3+rng()*.25){const w=.22+rng()*.22,h=.3+rng()*.45;put('box',colors[floor(rng()*6)],c+u,y+1.94-h/2,d-.1,w,h,.015)}
}
