import * as T from 'three'
import {contains,generator} from '../habitatIndex.js'
import {Mesher} from './village.js'
import {finish,part} from './materials.js'
import {Kit,Field,ink,kitMaterial} from './kit.js'
import * as props from './props.js'
import survey from '../assets/geodata/streetview.json'

const {sin,cos,abs,hypot,floor,round,atan2,min,max,PI}=Math
// Fleet colours counted from the recording: mostly white and silver.
const paints=[0xf1f1ee,0xf1f1ee,0xf1f1ee,0xe6e6e2,0xb9bdc0,0xb9bdc0,0x8d9296,0x3a3d41,0x17191c,0x1f3047,0x6d1f1c,0x7c725e]
const cell=16,key=(x,z)=>floor(x/cell)*4096+floor(z/cell)

// Capsules in a small hash grid. Rider collision asks for one point per frame.
function barriers(){
 const map=new Map()
 return {
   add(ax,az,bx,bz,r){
     const o={ax,az,bx,bz,r},seen=new Set()
     for(let x=min(ax,bx)-r-1;;x+=cell){
       const X=min(x,max(ax,bx)+r+1)
       for(let z=min(az,bz)-r-1;;z+=cell){
         const Z=min(z,max(az,bz)+r+1),k=key(X,Z)
         if(!seen.has(k)){seen.add(k);map.has(k)?map.get(k).push(o):map.set(k,[o])}
         if(Z<z)break
       }
       if(X<x)break
     }
   },
   hit(x,z,pad=.35){
     return !!map.get(key(x,z))?.some(({ax,az,bx,bz,r})=>{
       const dx=bx-ax,dz=bz-az,t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
       return (x-ax-t*dx)**2+(z-az-t*dz)**2<(r+pad)**2
     })
   }
 }
}

function neighbours(buildings){
 const homes=buildings.filter(b=>b.kind==='yes'&&!b.landmark&&!b.custom),map=new Map()
 for(const b of homes){const [a,c,d,e]=b.box;for(let x=a-cell;x<=d+cell;x+=cell)for(let z=c-cell;z<=e+cell;z+=cell){const k=key(x,z);map.has(k)?map.get(k).push(b):map.set(k,[b])}}
 return {near:(x,z)=>map.get(key(x,z))?.find(b=>contains(b.points,x,z))?.id||null,
   around:(x,z,r)=>homes.filter(b=>hypot(b.x-x,b.z-z)<r).sort((a,b)=>hypot(a.x-x,a.z-z)-hypot(b.x-x,b.z-z))}
}

// Everything that stands between the kerb and the houses. Kinds and positions
// come from the filmed route, yards and parked cars extend the same pattern.
export function createStreet({scene,geo,net,habitat,height,route,stops,village,quality}){
 const bumps=[]
 const root=new T.Group();root.name='Street life';scene.add(root)
 const walls=barriers(),glow={value:1},sway={value:0},fields=[]
 const hard=kitMaterial({glow}),leaf=kitMaterial({sway,double:true})
 const places=[...route.shops.map(s=>[s.x,s.z,s.width/2+4.5]),...route.stops.map(s=>[s.stop.x,s.stop.z,7]),...route.stops.map(s=>[s.x,s.z,7]),
   ...stops.map(s=>[s.decor?.x??s.x,s.decor?.z??s.z,9]),...route.entries.map(s=>[s.stop.x,s.stop.z,6])]
 const near=(x,z,pad=0)=>places.some(([a,b,r])=>(a-x)**2+(b-z)**2<(r+pad)**2)
 const taken=[]
 const free=(x,z,r)=>habitat.clearance(x,z)>r&&!habitat.blocked(x,z,r)&&!habitat.sanctuary(x,z,r+7)&&!near(x,z,r)&&!taken.some(t=>(t[0]-x)**2+(t[1]-z)**2<(t[2]+r)**2)
 const seat=(x,z,a,span)=>{
   const dx=-sin(a)*span,dz=-cos(a)*span
   return Math.atan2(height(x+dx,z+dz)-height(x-dx,z-dz),span*2)
 }
 const list=new Map(),put=(kind,o)=>{list.has(kind)?list.get(kind).push(o):list.set(kind,[o])}
 const place=(kind,x,z,a,size,{r=0,half=0,...rest}={})=>{
   taken.push([x,z,size]);put(kind,{x,y:height(x,z),z,a,...rest})
   if(r){const dx=sin(a)*half,dz=cos(a)*half;walls.add(x-dx,z-dz,x+dx,z+dz,r)}
 }
 const pylons=[]
 const vehicles={tipper:[3.4,1.2],tanker:[3.5,1.2],cage:[2.5,.95],van:[2.3,.92],tractor:[1.5,1],buggy:[1.1,.6]}
 for(const [kind,x0,z0,a,side] of survey.props){
   const at=net.project(x0,z0)
   if(!at)continue
   let dx=x0-at.x,dz=z0-at.z;const l=hypot(dx,dz)||1;dx/=l;dz/=l
   const edge=at.edge.r,push=want=>{for(let d=max(l,edge+want);d<edge+want+7;d+=.45){const x=at.x+dx*d,z=at.z+dz*d,r=vehicles[kind]?.[1]??.45;if(free(x,z,r))return [x,z]}return null}
   if(kind==='bump'||kind==='crossing'||kind==='yield'){
     const p=push(.42);if(p&&abs(hypot(p[0]-at.x,p[1]-at.z)-edge)<2.4)place(kind==='bump'?'warning':kind,p[0],p[1],a,.4,{r:.06})
     if(kind==='bump'&&at.edge.length>9){const yaw=atan2(-at.edge.dx,-at.edge.dz);bumps.push({x:at.x,z:at.z,a:yaw});put('bump'+(edge>3.2?'wide':''),{x:at.x,y:height(at.x,at.z)+.035,z:at.z,a:yaw})}
     continue
   }
   if(kind==='billboards'){const p=[x0,z0];if(free(...p,2))place('billboard',...p,a+PI,7,{r:.3,half:0});continue}
   const p=push(kind==='pylon'?1.45:kind==='palm'||kind==='flame'?2.6:vehicles[kind]?vehicles[kind][1]+.75:1.75)
   if(!p||kind==='boulders'||kind==='rail')continue
   if(vehicles[kind]){const [half,r]=vehicles[kind],s=[-1,0,1].every(i=>free(p[0]-sin(a)*half*i,p[1]-cos(a)*half*i,r*.8));if(s)place(kind,...p,a,half,{r,half:half-r*.6,tilt:seat(...p,a,half*.6),c:paints[round(abs(x0))%paints.length]});continue}
   const turn=side>0?a-PI/2:a+PI/2
   place(kind+(kind==='palm'||kind==='flame'?round(abs(x0*3+z0))%2:''),...p,kind==='bin'||kind==='skip'?turn:abs(x0),kind==='skip'?1.2:kind==='bin'?.45:.8,{r:kind==='skip'?.62:kind==='cactus'?1.1:.3,half:kind==='skip'?.4:0,s:kind==='palm'||kind==='flame'?.85+abs(x0*7%10)/33:1})
   if(kind==='bin'&&abs(round(z0))%3===0){const q=[p[0]-sin(a)*.78,p[1]-cos(a)*.78];if(habitat.clearance(...q)>.7)place('bin',...q,turn+.12,.4,{r:.3})}
   if(kind==='pylon')pylons.push({x:p[0],z:p[1],a})
 }
 for(const [,x,z,a] of survey.props.filter(p=>p[0]==='rail'))if(habitat.clearance(x,z)>-.05&&!near(x,z))
   {put('rail',{x,y:height(x,z),z,a:a+PI/2});walls.add(x-sin(a)*.9,z-cos(a)*.9,x+sin(a)*.9,z+cos(a)*.9,.05)}

 // Residential frontages: sample a line behind the pavement, keep runs with
 // a house behind them, then close each run with walls, gates and cars.
 const mesher=new Map(),sheet=(x,z)=>{const k=floor(x/170)+':'+floor(z/170);if(!mesher.has(k))mesher.set(k,new Mesher(2048));return mesher.get(k)}
 const parked=[],houses=neighbours(habitat.buildings),corner=net.nodes.filter(n=>n.links.length>2),stone=['#efe0c4','#e6d2ab','#f1e6d0','#d9cdb8','#e9e4da'].map(h=>{const c=new T.Color(h);return [c.r,c.g,c.b]})
 const gate=[0x23272b,0x5a3a26,0x2f4a3f,0xc9c9c4,0x31465c].map(h=>{const c=new T.Color(h);return [c.r,c.g,c.b]})
 const behind=(x,z,nx,nz)=>{for(let d=1.6;d<13;d+=1.7){const h=houses.near(x+nx*d,z+nz*d);if(h)return h}return null}
 const boulders=survey.props.filter(p=>p[0]==='boulders')
 for(const road of geo.roads){
   if(road.surface!=='asphalt'||road.width<4||road.roundabout||road.kind==='trunk'||road.kind==='service'&&road.width<4.5)continue
   const off=road.width/2+2.42
   for(const side of [1,-1]){
     const line=[]
     let left=0
     for(let i=1;i<road.points.length;i++){
       const [ax,az]=road.points[i-1],[bx,bz]=road.points[i],l=hypot(bx-ax,bz-az);if(l<.01)continue
       const ux=(bx-ax)/l,uz=(bz-az)/l,nx=-uz*side,nz=ux*side
       for(let t=left;t<l;t+=2.3)line.push({x:ax+ux*t+nx*off,z:az+uz*t+nz*off,nx,nz,ux,uz})
       left=2.3-(l-(l?floor((l-left)/2.3)*2.3+left:0));if(left>=2.3||left<0)left=0
     }
     let run=[]
     const flush=()=>{if(run.length>4)frontage(run);run=[]}
     for(const p of line){
       const {x,z,nx,nz}=p
       const ok=habitat.clearance(x,z)>off-road.width/2-.35&&!habitat.blocked(x,z,.75)&&!habitat.sanctuary(x,z,12)&&!near(x,z,1)&&!corner.some(c=>(c.x-x)**2+(c.z-z)**2<8.5**2)&&!taken.some(t=>(t[0]-x)**2+(t[1]-z)**2<(t[2]+.7)**2)
       p.house=ok&&behind(x,z,nx,nz)
       if(!p.house||run.length&&(hypot(run.at(-1).x-x,run.at(-1).z-z)>3.4||run.at(-1).nx*nx+run.at(-1).nz*nz<.86)){flush();if(!p.house)continue}
       run.push(p)
     }
     flush()
   }
 }
 function frontage(run){
   const id=run[floor(run.length/2)].house,r=generator('yard'+id),style=r()
   const rough=boulders.some(b=>hypot(b[1]-run[0].x,b[2]-run[0].z)<26),open=!rough&&style>.79
   const mat=rough?finish.boulder:style<.34?finish.ashlar:style<.5?finish.rock:style<.66?finish.render:style<.74?finish.block:finish.concrete
   const H=rough?1.25+r()*.9:.75+r()*.75,tint=rough?[1,1,1]:stone[floor(r()*5)],rail=!rough&&r()<.45,phase=2+floor(r()*3),g=gate[floor(r()*5)]
   for(let i=0;i<run.length-1;i++){
     const p=run[i],q=run[i+1],slot=(i+phase)%7,car=open||slot===3&&run.length>6
     if(car){
       // An open bay: a car nose-in or along the frontage.
       const mx=(p.x+q.x)/2+p.nx*.25,mz=(p.z+q.z)/2+p.nz*.25,a=atan2(-p.ux,-p.uz)+(r()<.5?PI:0)
       if((!open||i%3===1)&&parked.length<120&&[-1.7,0,1.7].every(d=>free(mx+p.ux*d,mz+p.uz*d,1.02))&&r()<.8){
         const roll=r(),kind=roll<.36?'sedan':roll<.66?'hatch':roll<.87?'suv':'pickup',L=2.2
         taken.push([mx,mz,2.7]);parked.push(1)
         put(kind,{x:mx,y:height(mx,mz)+.02,z:mz,a,tilt:seat(mx,mz,a,1.4),c:paints[floor(r()*paints.length)]})
         walls.add(mx-p.ux*(L-.9),mz-p.uz*(L-.9),mx+p.ux*(L-.9),mz+p.uz*(L-.9),.88)
       }
       continue
     }
     if(open)continue
     // Moved cars reserve their own bay before a wall is raised beside them.
     if(taken.some(t=>t[2]>2.5&&(t[0]-(p.x+q.x)/2)**2+(t[1]-(p.z+q.z)/2)**2<3.5**2))continue
     const m=sheet(p.x,p.z),yp=height(p.x,p.z),yq=height(q.x,q.z),l=hypot(q.x-p.x,q.z-p.z),nx=p.nx,nz=p.nz,w=rough?.5:.2
     const isGate=!rough&&slot===5,h=isGate?1.72:H,kind=isGate?[finish.sheet,part.wall,1,.2]:[mat,part.wall,(p.x*.17+p.z*.11)%7,.75],C=isGate?g:tint
     const u=i*2.3,cap=rough||isGate?0:.07
     const face=(s,lo,hi,look,color,d=0)=>{
       const a=s>0?[p.x-nx*d,p.z-nz*d]:[q.x+nx*(w+d),q.z+nz*(w+d)],b=s>0?[q.x-nx*d,q.z-nz*d]:[p.x+nx*(w+d),p.z+nz*(w+d)],ya=s>0?yp:yq,yb=s>0?yq:yp,N=[-nx*s,0,-nz*s]
       // Winding depends on the side of the road the frontage is on.
       const flip=(b[0]-a[0])*N[2]-(b[1]-a[1])*N[0]>0,P=[[a[0],ya+lo,a[1]],[b[0],yb+lo,b[1]],[b[0],yb+hi,b[1]],[a[0],ya+hi,a[1]]],U=[[u,lo],[u+l,lo],[u+l,hi],[u,hi]]
       if(flip)m.quad([P[1],P[0],P[3],P[2]],N,[U[1],U[0],U[3],U[2]],look,[l,hi,0,0],color);else m.quad(P,N,U,look,[l,hi,0,0],color)
     }
     face(1,-.4,h,kind,C);face(-1,-.4,h,kind,C)
     const top=(lo,d,look,color)=>{const P=[[p.x-nx*d,yp+lo,p.z-nz*d],[q.x-nx*d,yq+lo,q.z-nz*d],[q.x+nx*(w+d),yq+lo,q.z+nz*(w+d)],[p.x+nx*(w+d),yp+lo,p.z+nz*(w+d)]],up=(P[1][2]-P[0][2])*(P[2][0]-P[0][0])-(P[1][0]-P[0][0])*(P[2][2]-P[0][2])>0
       m.quad(up?P:[P[1],P[0],P[3],P[2]],[0,1,0],[[u,0],[u+l,0],[u+l,w],[u,w]],look,[l,w,0,0],color)}
     if(cap){const L=[finish.ashlar,part.wall,1,.2];face(1,h,h+cap,L,stone[2],.05);face(-1,h,h+cap,L,stone[2],.05);top(h+cap,.05,L,stone[2])}else top(h,0,kind,C)
     // End caps and gate piers.
     if(isGate||i===0||i===run.length-2||(i+1+phase)%7===3||(i-1+phase)%7===3)for(const e of [p,q])if(!rough)m.box(e.x+nx*.1,height(e.x,e.z)+.72,e.z+nz*.1,.34,2.0,.34,atan2(-p.uz,p.ux),[finish.ashlar,part.wall,2,.4],stone[2])
     if(rail&&!isGate)put('fence',{x:(p.x+q.x)/2+nx*.1,y:(yp+yq)/2+h+cap,z:(p.z+q.z)/2+nz*.1,a:atan2(-p.uz,p.ux),roll:Math.atan2(yq-yp,l),s:1})
     else if(!rough&&!isGate&&r()<.28)put('hedge',{x:(p.x+q.x)/2+nx*.75,y:(yp+yq)/2+h*.55,z:(p.z+q.z)/2+nz*.75,a:r()*6,s:.8+r()*.5,c:r()<.4?0xd0528c:r()<.3?0xe07a35:0x7f9c52})
     walls.add(p.x+nx*w/2,p.z+nz*w/2,q.x+nx*w/2,q.z+nz*w/2,w/2+.05)
   }
 }
 const statics=[]
 for(const m of mesher.values()){const g=m.geometry();if(!g)continue;const o=new T.Mesh(g,village.solid.material);o.name='Yard walls';o.castShadow=o.receiveShadow=true;root.add(o);statics.push(o)}

 // Sagging lines between consecutive masts and to the nearest house.
 const wire=new Kit(),black=ink(0x121314,.8)
 const cable=(a,b,sag)=>{let p=a;for(let i=1;i<=9;i++){const t=i/9,q=a.map((v,k)=>v+(b[k]-v)*t);q[1]-=sag*4*t*(1-t);wire.tube(p,q,.013,black,3);p=q}}
 for(const [i,p] of pylons.entries()){
   const y=height(p.x,p.z),others=pylons.slice(i+1).map(o=>({o,d:hypot(o.x-p.x,o.z-p.z)})).filter(v=>v.d<62).sort((a,b)=>a.d-b.d).slice(0,2)
   for(const {o,d} of others){const a=atan2(o.x-p.x,o.z-p.z),n=[cos(a),-sin(a)],Y=height(o.x,o.z);for(const k of [-.9,-.4,.4,.9])cable([p.x+n[0]*k,y+10.15,p.z+n[1]*k],[o.x+n[0]*k,Y+10.15,o.z+n[1]*k],d*.022+.1)}
   for(const h of houses.around(p.x,p.z,24).slice(0,3)){const e=h.points.reduce((a,b)=>hypot(a[0]-p.x,a[1]-p.z)<hypot(b[0]-p.x,b[1]-p.z)?a:b);cable([p.x,y+9.2,p.z],[e[0],height(e[0],e[1])+min(h.height,6)+.2,e[1]],.5)}
 }
 if(wire.p.length){const o=new T.Mesh(wire.geometry(),hard);o.name='Service lines';root.add(o);statics.push(o)}

 const fence=new Kit(),iron=ink(0x24272a,.45,.5)
 fence.box(0,.72,0,2.32,.035,.035,iron);fence.box(0,.1,0,2.32,.03,.03,iron);for(let i=0;i<14;i++)fence.box(-1.08+i*.166,.4,0,.018,.72,.018,iron)
 const hedge=new Kit(),r=generator('bougainvillea'),green=ink(0x4c6b33,.8),bloom=ink(0xffffff,.7,0,1)
 for(let i=0;i<150;i++){const a=r()*6.28,e=r()*3,q=.95*Math.cbrt(r()),x=cos(a)*sin(e)*q*1.3,y=.55+cos(e)*q*.7,z=sin(a)*sin(e)*q*.62,b=r()*6.28,s=.13+r()*.1;hedge.quad([x-cos(b)*s,y-.05,z-sin(b)*s],[x+sin(b)*s,y-s,z-cos(b)*s],[x+cos(b)*s,y+.05,z+sin(b)*s],[x-sin(b)*s,y+s,z+cos(b)*s],r()<.42?bloom:green)}
 const levels=quality>=2?2:1,shapes={
   sedan:()=>props.car('sedan',levels),hatch:()=>props.car('hatch',levels),suv:()=>props.car('suv',levels),pickup:()=>props.car('pickup',levels),van:()=>props.car('van',levels),
   tipper:()=>props.truck('tipper'),tanker:()=>props.truck('tanker'),cage:()=>props.truck('cage'),tractor:props.tractor,buggy:props.buggy,bin:props.bin,skip:props.skip,pylon:props.pylon,
   bump:()=>props.bump(2.6),bumpwide:()=>props.bump(3.3),warning:()=>props.sign('warning'),crossing:()=>props.sign('crossing'),yield:()=>props.sign('yield'),rail:props.rail,billboard:props.billboard,
   fence:()=>fence.geometry(),hedge:()=>hedge.geometry(),palm0:()=>props.palm(1),palm1:()=>props.palm(2),flame0:()=>props.flame(1),flame1:()=>props.flame(2),araucaria:props.araucaria,cactus:props.cactus}
 const plants=/palm|flame|hedge|arauc|cactus/,tall=/palm|flame|arauc|pylon|billboard/
 for(const [kind,items] of list)if(shapes[kind])fields.push(new Field(root,shapes[kind](),plants.test(kind)?leaf:hard,items,{name:'Street '+kind,reach:tall.test(kind)?420:kind==='hedge'||kind==='fence'||kind==='rail'?120:190,shadow:kind!=='fence'&&!/bump/.test(kind)}))
 let lx=1e9,lz=0
 return {root,stats:Object.fromEntries([...list].map(([k,v])=>[k,v.length])),taken,bumps,
   blocked:(x,z)=>walls.hit(x,z),
   update(p,dt,options,night,still){
     if(!still)sway.value+=dt*(options.weather==='rain'?1.7:1)
     glow.value=.4+night*5
     if(hypot(p.x-lx,p.z-lz)>9){lx=p.x;lz=p.z;for(const f of fields)f.update(p.x,p.z,[.5,.75,1,1.3][options.graphics]??1)}
   },
   dispose(){for(const f of fields)f.dispose();for(const o of statics)o.geometry.dispose();hard.dispose();leaf.dispose();root.removeFromParent()}}
}
