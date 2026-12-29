import * as T from 'three'
import {contains,generator} from './habitatIndex.js'
import {shopWindows} from './shopWindows.js'
import {greenhouse} from './fieldRoofs.js'

// Each streamed cell has one stone-and-glass shell mesh and a few batched
// trim meshes. The same survey ring drives its entire facade and foundation.
export function districts(group,buildings,near,ctx){
 const {facades,height,index,batch}=ctx
 const xyz=[],uv=[],rgb=[],faces=[]
 const film={pos:[],colors:[],faces:[],uv:[]}
 const retail=shopWindows(group,ctx,near)
 const cream=0xf0e4cf,iron=0x3d4146,green=0x117456
 const sample=(shade)=>rgb.push(shade,shade,shade)
 const add=(type,color,x,y,z,w,h,d,angle=0,tilt=0)=>batch.put(type,color,x,y,z,w,h,d,angle,tilt)
 for(const b of buildings){
   const rng=generator(b.id)
   const pick=a=>a[Math.floor(rng()*a.length)]
   const ring=b.points.slice(),shape=ring.map(([x,z])=>new T.Vector2(x,z))
   const area=T.ShapeUtils.area(shape)
   if(Math.abs(area)<1)continue
   if(area<0){ring.reverse();shape.reverse()}
   const kind=b.landmark?.kind||b.kind
   if(kind==='greenhouse'||kind==='greenhouse_horticulture'){
     greenhouse(b,ring,near,ctx,film)
     continue
   }
   const mosque=kind==='mosque'
   const publicHall=['school','kindergarten','community_centre','public_building'].includes(kind)
   const shed=['farm','industrial','storage_tank','barn','shed','warehouse'].includes(kind)
   const sides=ring.map(([x,z],i)=>{
     const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)||.001
     const dx=(u-x)/length,dz=(v-z)/length
     const bays=Math.max(1,Math.round(length/(shed?5.5:3.38))),size=length/bays
     const edge=Array.from({length:bays+1},(_,j)=>height(x+j*size*dx,z+j*size*dz))
     const mx=(x+u)*.5,mz=(z+v)*.5
     const clear=index.clearance(mx+dz,mz-dx)
     return {x,z,dx,dz,length,edge,bays,size,mx,mz,clear,score:Math.min(length,17)*.68-clear}
   })
   const shop=ctx.fronts.get(b.id)
   const front=(shop&&sides.find(s=>s.mx===shop.x&&s.mz===shop.z))||sides.reduce((a,b)=>a.score>b.score?a:b)
   const base=Math.max(...sides.map(s=>Math.max(...s.edge)))+.05
   const h=Math.max(2,b.height||(mosque?9.9:6.8))
   const floors=mosque?2:shed?1:Math.max(1,Math.min(7,b.levels||Math.round(h/3.32)))
   const parapet=mosque?.22:Math.min(h*.08,.46),step=(h-parapet)/floors
   const style=mosque?0:publicHall?1:shed?2:pick([0,0,1,1,1,2,3,3,4,5,6,7])
   const trim=publicHall?0x65949b:pick([cream,0xe4d4c7,0xdcd9d0,0xbcaa95,0xf9f0df])
   const tone=.78+rng()*.21
   const glazing=mosque?4:publicHall?2:pick([0,0,1,1,2,2,2,3,4])
   const domestic=!shed&&!publicHall&&!mosque&&Math.abs(area)<740
   const detail=generator('exterior'+b.id)
   const landing=contains(ring,b.x,b.z)
   for(const s of sides){
     const {x,z,dx,dz,length,bays,size,edge,mx,mz}=s
     const main=s===front,angle=Math.atan2(-dz,dx)
     const px=(u,d)=>mx+dx*u+dz*d,pz=(u,d)=>mz+dz*u-dx*d
     const at=(u,d)=>height(px(u,d),pz(u,d))-base
     const solid=(color,u,y,d,w,H,D)=>add('box',color,px(u,d),base+y,pz(u,d),w,H,D,angle)
     const room=(u,d)=>index.clearance(px(u,d),pz(u,d))>.48&&!index.occupied(px(u,d),pz(u,d),.45,b)
     function bay(j,low,high,tile,tint=1,portion=1,from=0,to=1){
       if(to-from<.001)return
       const a=xyz.length/3
       const x1=x+dx*(j+from)*size,z1=z+dz*(j+from)*size,x2=x+dx*(j+to)*size,z2=z+dz*(j+to)*size
       const y1=base+low,y2=base+high
       xyz.push(x1,y1,z1,x1,y2,z1,x2,y2,z2,x2,y1,z2)
       const bright=tint*tone,shadow=bright*(low<.1?.49:.94)
       sample(shadow);sample(bright);sample(bright);sample(shadow)
       const u=(tile+.012)/8,v=1-(style+.012)/8,t=v-.122*portion
       uv.push(u,t,u,v,u+.122,v,u+.122,t)
       faces.push(a,a+1,a+2,a,a+2,a+3)
     }
     const portal=Math.floor((bays-1)/2)
     const entry=(portal+.5)*size-length/2
     const free=main&&!shop&&length>3.1&&room(entry,1.3)
     const threshold=main&&shop?retail.front(shop,base,step):0
     const balcony=free&&!shed&&!publicHall&&!mosque&&floors>1&&length>5&&room(0,1.4)
     for(let j=0;j<bays;j++){
       const u=(j+.5)*size-length/2
       const lo=Math.min(edge[j],edge[j+1])-base-.32
       bay(j,lo,threshold,7,.69,Math.min(1,(threshold-lo)/step))
       for(let f=0;f<floors;f++){
         if(main&&shop&&f===0){
           // Open the ground floor to a recessed display. Keep the stone
           // piers, upper storeys and surveyed outline of the same house.
           bay(j,threshold,step,7,1,1,0,Math.min(1,.5+(-shop.width/2-u)/size))
           bay(j,threshold,step,7,1,1,Math.max(0,.5+(shop.width/2-u)/size),1)
           continue
         }
         const y=f*step
         // Stable per-room shutter positions survive streaming and LOD changes.
         const roll=detail()
         const windowType=domestic&&glazing!==4&&glazing!==2?
           (roll<.19?3:roll<.35?1:glazing===3?0:glazing):glazing
         const tile=size<1.94?7:main&&j===portal&&f===0?6:
           balcony&&j===portal&&f>0?5:shed&&j%4!==0?7:windowType
         bay(j,y,y+step,tile,balcony&&f<floors-1&&Math.abs(u)<3.5?.73:1)
         if(!near)continue
         if(tile<5&&(main||mosque||publicHall)){
           solid(cream,u,y+.265*step,.057,size*(tile===2?.77:.60),.079,.21)
           if(publicHall||mosque)solid(trim,u,y+.897*step,.12,size-.04,.101,.31)
           if(domestic&&tile<4&&roll<.49){
             const width=size*(tile===2?.69:.536)
             solid(trim,u,y+.806*step,.041,width+.12,.106,.15)
             for(const side of [-1,1])solid(trim,u+side*width*.5,y+.54*step,.032,.072,step*.524,.085)
           }
         }
         if(mosque&&size>2.3)solid(cream,u-size*.47,h*.49,.085,.28,h,.19)
         if(domestic&&f>0&&tile<4&&s.clear<13&&size>2.78&&j+1<bays&&roll>.865&&
            !(balcony&&Math.abs(u+size*.5)<size*1.5)){
           const mid=u+size*.5,H=y+.64*step
           if(!room(mid,.46))continue
           solid(0xe0ddd3,mid,H,.221,.81,.51,.34)
           add('drum',iron,px(mid-.094,.40),base+H,pz(mid-.094,.40),.205,.029,.205,angle,Math.PI/2)
           solid(0xb0b4ac,mid-.094,H,.42,.399,.033,.028)
           solid(0x4b817e,mid+.245,H+.147,.406,.203,.041,.023)
           solid(0x998e7f,mid+.334,H-.47,.068,.045,.507,.061)
         }
       }
       bay(j,h-parapet,h,7,.97,parapet/step)
     }
     if(!near||length<1.25)continue
     solid(cream,0,h,.04,length+.11,.12,.25)
     if(!main||!shop)solid(0x908275,0,.16,.04,length,.33,.10)
     if(publicHall)solid(trim,0,h-.31,.115,length,.31,.28)
     if(free){
       const w=Math.min(size*.9,2.49)
       const count=Math.max(1,Math.min(5,Math.ceil((.14-at(entry,1.1))/.16)))
       for(let i=0;i<count;i++){
         const d=.33+(i+.5)*.94/count,y=.12-i*.16
         const bottom=Math.min(y-.17,at(entry-w/2,d)-.16,at(entry+w/2,d)-.16)
         solid(cream,entry,(bottom+y)/2,d,w,y-bottom,.96/count+.008)
       }
       solid(trim,entry,.91*step,.51,w+.51,.19,1.12)
       for(const k of [-1,1])solid(cream,entry+k*w*.456,.46*step,.19,.168,.926*step,.408)
       if(!publicHall&&!mosque&&!shed&&s.clear>3.8&&length>9){
         // A low garden wall and inset metal gates keep doorways legible.
         // Skip the courtyard entirely when it would overlap a neighbour.
         const d=Math.min(4,s.clear-.56),end=Math.min(length*.421,6.5)
         if([0,-1,-.65,.65,1].every(t=>room(t*end,d)&&room(t*end,d*.58))){
           const lip=.89+Math.max(at(-end,d),at(end,d))
           for(const k of [-1,1]){
             const u=(1.15+end)*.5*k,width=end-1.15
             const bottom=Math.min(at(k*end,d),at(k*1.15,d))-.22
             solid(0xc2b09c,u,(lip+bottom)*.5,d,width,lip-bottom,.23)
             solid(cream,u,lip,d,width+.06,.092,.33)
             solid(trim,k*1.17,lip-.51,d,.29,1.97,.36)
           }
           solid(iron,0,lip-.26,d,2.23,1.14,.064)
           for(let j=-4;j<=4;j++)solid(0x7a6557,j*.23,lip-.21,d+.04,.047,1.25,.06)
         }
       }
     }
     for(let f=1;f<floors;f++){
       const y=f*step
       solid(trim,0,y,.045,length+.08,.154,.19)
       if(!balcony)continue
       const w=Math.min(length-.27,size*(bays>3?2.5:1.6))
       solid(cream,0,y,.63,w,.225,1.33)
       solid(iron,0,y+1.057,1.21,w,.057,.062)
       solid(iron,0,y+.31,1.21,w,.043,.041)
       const n=Math.ceil(w/.36)
       for(let k=0;k<=n;k++)solid(iron,(k/n-.5)*(w-.09),y+.59,1.21,.033,.945,.036)
       for(const k of [-1,1]){
         solid(iron,k*(w*.5-.04),y+1.054,.61,.055,.058,1.24)
         solid(iron,k*(w*.5-.04),y+.59,.6,.032,.936,.038)
       }
       solid(0x99563e,w*.32,y+.235,.86,.82,.23,.31)
       solid(0x3d6436,w*.32,y+.456,.86,.84,.254,.35)
     }
   }
   const start=xyz.length/3
   for(const [x,z] of ring){
     xyz.push(x,base+h-.021,z)
     rgb.push(.61,.58,.55)
     uv.push(.962,.941)
   }
   for(const [i,j,k] of T.ShapeUtils.triangulateShape(shape,[]))faces.push(start+i,start+k,start+j)
   if(!landing)continue
   const {x,z}=b,y=base+h
   const {dx,dz}=front,yaw=Math.atan2(-dz,dx)
   if(mosque){
     // The earlier regional model provides the proportions and colour
     // reference. Its domes and minaret now sit on the actual public ring.
     const scale=Math.min(1,Math.sqrt(Math.abs(area))/19.7)
     const dome=(u,v,r)=>{
       const a=x+scale*u,c=z+scale*v,R=r*scale
       if(!contains(ring,a,c))return
       add('drum',cream,a,y+.19,c,R+.16,.42,R+.16)
       add('cap',green,a,y+.36,c,R,R*1.07,R)
       add('drum',0xa68045,a,y+.63+R*1.07,c,.047,.77,.047)
       const f=R>2?.31:.21
       add('crescent',0xc28d32,a,y+1.03+f+R*1.07,c,f,f,f,-1.27)
     }
     dome(0,0,4.26);dome(-6.2,-6.1,1.52);dome(6.2,6.1,1.58);dome(-6.3,6.2,1.52)
     let u=6.77*scale,v=-6.79*scale
     while(Math.abs(u)>1&&!contains(ring,x+u,z+v)){u*=.82;v*=.82}
     const tower=(color,level,r,H)=>add('drum',color,x+u,y+level,z+v,r,H,r)
     tower(cream,4.74,1.36,9.56)
     tower(0x275348,11.52,.96,3.97)
     for(const [l,r,H] of [[9.39,1.73,.25],[9.65,1.92,.3],[9.88,2.09,.18],[10.72,2.06,.15],[12.9,1.48,.34],[13.21,1.17,.57]])tower(cream,l,r,H)
     for(let j=0;j<12;j++){
       const a=j*Math.PI/6
       add('box',cream,x+u+Math.cos(a)*1.103,y+11.55,z+v+Math.sin(a)*1.103,.113,2.95,.16,-a)
       add('box',cream,x+u+Math.cos(a)*1.89,y+10.26,z+v+Math.sin(a)*1.89,.112,.86,.42,-a)
     }
     add('cap',cream,x+u,y+13.45,z+v,1.11,1.27,1.11)
     tower(0xa68045,15.12,.047,1.078)
     add('crescent',0xc28d32,x+u,y+15.98,z+v,.37,.37,.37,-1.27)
   }else if(near&&!shed&&Math.abs(area)>65){
     add('drum',pick([0x262429,0x36373e,0x3a3c3e,cream]),x,y+.625,z,.575,1.25,.575)
     add('drum',iron,x,y+1.26,z,.418,.116,.418)
     const a=x+dx*1.51,c=z+dz*1.51
     if(contains(ring,a,c)){
       add('box',cream,a,y+.566,c,1.245,.14,1.94,yaw,.51)
       add('box',0x143f54,a,y+.64,c,1.139,.058,1.845,yaw,.51)
     }
     if(Math.abs(area)>164&&rng()>.49&&contains(ring,x-3*dx,z-3*dz)){
       add('box',trim,x-2.63*dx,y+.876,z-2.63*dz,2.67,1.81,2.48,yaw)
       add('box',cream,x-2.63*dx,y+1.82,z-2.63*dz,2.87,.13,2.75,yaw)
     }
   }
 }
 retail.finish()
 if(film.faces.length){
   const surface=new T.BufferGeometry()
   surface.setAttribute('position',new T.Float32BufferAttribute(film.pos,3))
   surface.setAttribute('uv',new T.Float32BufferAttribute(film.uv,2))
   surface.setAttribute('color',new T.Float32BufferAttribute(film.colors,3))
   surface.setIndex(film.faces);surface.computeVertexNormals()
   const sheds=new T.Mesh(surface,ctx.plastic)
   sheds.name='Agricultural tunnels'
   sheds.receiveShadow=sheds.castShadow=near
   group.add(sheds)
 }
 if(!faces.length)return
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.setIndex(faces);geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,facades)
 mesh.castShadow=mesh.receiveShadow=near
 group.add(mesh)
}
