import * as T from 'three'
import {contains,generator} from './habitatIndex.js'

import {greenhouse} from './fieldRoofs.js'
import {opening,balconyRail,terrace,recess} from './frontage.js'
import {garden} from './courtyards.js'

// Each streamed cell has one stone-and-glass shell mesh and a few batched
// trim meshes. The same survey ring drives its entire facade and foundation.
export function districts(group,buildings,near,ctx){
 const {facades,height,index,batch}=ctx
 const xyz=[],uv=[],rgb=[],faces=[]
 const shell={xyz,uv,rgb,faces}
 const contact=ctx.shadows
 const quality=ctx.quality??1
 const film={pos:[],uv:[],colors:[],faces:[]}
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
   const shop=ctx.shopFronts?.get(b.id)
   const kind=b.landmark?.kind||(!shop&&b.fieldRoof)||b.kind
   if(kind==='greenhouse'){
     greenhouse(b.fieldRoof?{...b,height:3.72}:b,ring,near,ctx,film)
     continue
   }
   const mosque=kind==='mosque'
   const publicHall=['school','kindergarten','community_centre','public_building'].includes(kind)
   const shed=['farm','greenhouse','greenhouse_horticulture','industrial','storage_tank','barn','shed','warehouse'].includes(kind)
   const home=!shed&&!mosque&&!publicHall
   const sides=ring.map(([x,z],i)=>{
     const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)||.001
     const dx=(u-x)/length,dz=(v-z)/length
     const bays=Math.max(1,Math.round(length/(shed?5.5:3.38))),size=length/bays
     const edge=Array.from({length:bays+1},(_,j)=>height(x+j*size*dx,z+j*size*dz))
     const mx=(x+u)*.5,mz=(z+v)*.5
     const clear=index.clearance(mx+dz,mz-dx)
     const facesStreet=index.clearance(mx-dz,mz+dx)>clear+.5
     return {x,z,dx,dz,length,edge,bays,size,mx,mz,clear,facesStreet,
       score:Math.min(length,16)*.63-clear+(facesStreet?5:0)}
   })
   const front=sides.reduce((a,b)=>a.score>b.score?a:b)
   const high=Math.max(...sides.map(s=>Math.max(...s.edge)))+.05
   const h=b.fieldRoof&&shed?3.58:Math.max(2,b.height||(mosque?9.9:6.8))
   const floors=mosque?2:shed?1:Math.max(1,Math.min(7,b.levels||Math.round(h/3.32)))
   const parapet=mosque?.22:Math.min(h*.08,.46),step=(h-parapet)/floors
   const style=mosque?0:publicHall?1:shed?2:pick([0,1,1,3,3,3,3,4,5,5,5,7])
   const trim=publicHall?0x65949b:pick([cream,0xe4d4c7,0xdcd9d0,0xbcaa95,0xf9f0df])
   const tone=.89+rng()*.19
   const glazing=mosque?4:publicHall?2:pick([0,0,1,1,2,2,2,3,4])
   const wood=pick([0x593c2d,0x83533a,0x855c44,0x674230])
   const rail=pick([0x454842,0x404042,0x283437,0x483b32])
   const variant=Math.floor(rng()*6)
   const cladding=pick([0,1,2,7])
   const landing=contains(ring,b.x,b.z)
   const door=home&&!shop&&front.bays>=4&&variant>1?
     (variant%2?1:front.bays-2):Math.floor((front.bays-1)/2)
   // Set the dwelling's ground floor a step above the street entrance.
   // A steep uphill back garden needn't leave the front door suspended.
   const base=home&&!shop?Math.min(high,Math.max(front.edge[door],front.edge[door+1])+.29):high
   // Blender uses the same surveyed rings, finished-floor levels and facade
   // directions as collision and navigation. Skip protected custom models.
   if(ctx.record){
     if((home||publicHall)&&!b.custom)ctx.record({id:b.id,ring,base,h,step,floors,variant,door,publicHall,
       front:sides.indexOf(front),sides:sides.map(s=>({...s,store:!!shop&&Math.hypot(s.mx-shop.x,s.mz-shop.z)<.1}))})
     continue
   }
   for(const s of sides){
     const {x,z,dx,dz,length,bays,size,edge,mx,mz}=s
     const main=s===front,angle=Math.atan2(-dz,dx)
     const display=shop&&Math.hypot(mx-shop.x,mz-shop.z)<.1
     const built=near&&ctx.houses?.register(group,b,s,sides.indexOf(s),base,step,floors,parapet,display)
     const detailed=near&&(mosque||(publicHall&&quality>0)||(s.facesStreet&&s.clear<(quality===0?5:12))||(main&&s.clear<8))
     const px=(u,d)=>mx+dx*u+dz*d,pz=(u,d)=>mz+dz*u-dx*d
     const at=(u,d)=>height(px(u,d),pz(u,d))-base
     const solid=(color,u,y,d,w,H,D)=>add('box',color,px(u,d),base+y,pz(u,d),w,H,D,angle)
     const room=(u,d)=>index.clearance(px(u,d),pz(u,d))>.48&&
       index.awayFromShops(px(u,d),pz(u,d),.45)&&!index.occupied(px(u,d),pz(u,d),.45,b)
     function bay(j,low,high,tile,tint=1,portion=1,finish=style){
       const a=xyz.length/3
       const x1=x+dx*j*size,z1=z+dz*j*size,x2=x1+dx*size,z2=z1+dz*size
       const y1=base+low,y2=base+high
       xyz.push(x1,y1,z1,x1,y2,z1,x2,y2,z2,x2,y1,z2)
       const bright=tint*tone,shadow=bright*(low<.1?.49:.94)
       sample(shadow);sample(bright);sample(bright);sample(shadow)
       const u=(tile+.012)/8,v=1-(finish+.012)/8,t=v-.122*portion
       uv.push(u,t,u,v,u+.122,v,u+.122,t)
       faces.push(a,a+1,a+2,a,a+2,a+3)
     }
     const portal=main?door:Math.floor((bays-1)/2)
     const entry=(portal+.5)*size-length/2
     const free=main&&!display&&length>3.1&&room(entry,1.3)&&room(entry+size*.35,1.3)&&room(entry-size*.35,1.3)
     const terraceWidth=Math.min(length-.47,size*(bays>3?2.5:1.68))
     const residence=home&&main&&!shop&&detailed&&bays>1&&size>2.45&&step>2.6
     const inset=.91+(variant%3)*.16
     const canInset=j=>[.085,.5,.915].every(k=>{
       const u=(j+k)*size-length/2
       return contains(ring,px(u,-inset-.29),pz(u,-inset-.29))
     })
     const porch=residence&&canInset(portal)
     const other=portal+(portal<(bays-1)/2?1:-1)
     const gallery=porch&&floors>1&&(!free||variant!==1)
     const wide=gallery&&bays>=3&&variant!==0&&canInset(other)
     const center=wide?(portal+other+1)*size*.5-length*.5:entry
     const span=wide?size*2:size
     const garage=porch&&bays>2&&variant!==3&&s.clear<1.78?(portal>=bays/2?0:bays-1):-1
     const balcony=main&&!display&&home&&floors>1&&!gallery&&length>5&&
       [-.5,0,.5].every(u=>room(u*terraceWidth,1.37))&&s.clear<17
     const entrance=main&&!display&&size>2.15
     if(detailed&&!display&&length>1.9)contact.strip(px,pz,-length/2,length/2,0,main?1.24:.87)
     for(let j=0;j<bays;j++){
       const u=(j+.5)*size-length/2
       const lo=Math.min(edge[j],edge[j+1])-base-.32
       if(lo<0)bay(j,lo,0,7,.69,Math.min(1,-lo/step))
       for(let f=0;f<floors;f++){
         const y=f*step
         if(built&&!(display&&f===0))continue
         const recessed=(!f&&porch&&j===portal)||(gallery&&f>0&&(j===portal||wide&&j===other))
         const shades=home&&glazing!==4&&(j+3*f+style)%5===0
         const hidden=display&&f===0&&Math.abs(u)<(shop.width+size)*.5
         const service=home&&!display&&bays>=3&&(j+variant*3)%5===2
         const tile=size<1.94||hidden||!f&&j===garage?7:entrance&&j===portal&&f===0?6:
           (balcony||gallery)&&j===portal&&f>0?5:recessed?2:shed&&j%4!==0?7:
           service&&f===0?7:service&&f>0?3:shades?1:glazing
         const finish=home&&((variant<2&&!f)||(variant===3&&j===portal)||(variant===4&&j===0)||service)?cladding:style
         const lighting=balcony&&f<floors-1&&Math.abs(u)<3.5?.72:1
         const depth=tile===6?.34:tile===5?.26:mosque?.255:tile===1?.09:.142
         if(recessed){
           const x1=x+dx*j*size-dz*inset,z1=z+dz*j*size+dx*inset
           opening(shell,x1,z1,dx,dz,size,base+y,step,tile,style,tone*.47,.13)
           if(j===portal){
             const c=f>0?center:entry,w=f>0?span:size
             recess(shell,px,pz,c,base+y,w,step,inset,finish,tone)
             for(const k of [-1,1]){
               const a=c+k*(w/2-.113)
               solid(trim,a,y+step/2,.012,.252,step,.288)
               solid(cream,a,y+.16,.036,.296,.306,.329)
             }
             solid(trim,c,y+step-.158,.012,w,.32,.298)
             solid(wood,c,y+step-.339,-.109,w,.072,.19)
             if(variant%3===0){
               add('arch',trim,px(c,.042),base+y+step-.83,pz(c,.042),(w-.48)*.49,.54,.21,angle)
             }else if(wide&&f>0&&variant===2)solid(trim,c,y+step*.5,.018,.226,step,.242)
             if(!f){
               solid(0xaa9988,c,.017,-inset/2,w-.35,.125,inset+.23)
               solid(wood,c,step-.431,-inset*.68,w-.32,.078,.069)
               solid(rail,c+w*.343,1.6,-.128,.141,.44,.142)
               solid(0xf8dfb4,c+w*.343,1.62,-.043,.119,.29,.05)
             }
           }
           continue
         }else if(detailed&&tile!==7&&(quality>0||f<2||mosque)){
           opening(shell,x+dx*j*size,z+dz*j*size,dx,dz,size,base+y,step,tile,finish,tone*lighting,depth)
         }else bay(j,y,y+step,tile,lighting,1,finish)
         if(!near)continue
         if(hidden)continue
         if(!f&&j===garage){
           const w=size-.41,top=step*.79,bottom=Math.min(at(u,.15),0)-.12,H=top-bottom
           solid(rail,u,(top+bottom)/2,.045,w,H,.112)
           const n=quality?11:6
           for(let i=0;i<n;i++)solid(variant%2?wood:0x69655e,u,bottom+(i+.5)*H/n,.115,w-.15,H/n*.82,.058)
           solid(trim,u,top+.062,.102,w+.27,.145,.386)
           for(const k of [-1,1])solid(trim,u+k*w*.5,(top+bottom)/2,.111,.141,H,.237)
         }
         if(tile<5&&(main||mosque||publicHall||detailed)){
           solid(cream,u,y+.265*step,.057,size*(tile===2?.77:.60),.079,.21)
           if(tile===1&&!publicHall&&!mosque){
             solid(0xb3aea4,u,y+.803*step,.089,.57*size,.18,.205)
             for(const k of [-1,1])solid(0xe8dfd2,u+k*.251*size,y+.544*step,.036,.045,step*.493,.102)
           }
           if(publicHall)solid(trim,u,y+.897*step,.12,size-.04,.101,.31)
           if(tile===4&&detailed){
             add('arch',cream,px(u,.061),base+y+.708*step,pz(u,.061),size*.258,step*.214,.144,angle)
             for(const k of [-1,1])solid(cream,u+k*size*.27,y+.496*step,.06,size*.038,.434*step,.132)
           }else if(home&&detailed&&tile===0&&variant%2===0){
             for(const k of [-1,1])solid(variant===0?0x497165:wood,u+k*.34*size,y+.54*step,.065,size*.137,step*.508,.082)
           }
         }
         if(!f&&mosque&&size>2.3)solid(cream,u-size*.47,h*.49,.085,.207,h,.19)
         if(main&&size>2.25&&home&&f===1&&j===bays-1&&bays>1&&quality>0){
           const k=u+.24*size,h=y+.19*step
           solid(0xd9d7ca,k,h,.202,.84,.49,.395)
           solid(iron,k+.071,h,.409,.411,.391,.031)
           for(let n=-2;n<=2;n++)solid(0xabaea8,k+.07,h+n*.078,.43,.422,.022,.018)
           solid(trim,k-.34,h-.22,.165,.04,.13,.435)
           solid(trim,k-.35,y+.07*step,.08,.039,.16*step,.046)
         }
       }
       if(!built)bay(j,h-parapet,h,7,.97,parapet/step)
     }
     if(!near||length<1.25)continue
     const parapetHeight=home?.225+(variant%3)*.091:.06
     if(home)solid(trim,0,h+parapetHeight*.45,-.025,length+.036,parapetHeight+.08,.188)
     solid(cream,0,h+parapetHeight,.008,length+.11,.082,.244)
     if(!publicHall&&!mosque&&!shed&&length>5.3&&main){
       const pipe=length*.5-.135
       solid(0xb6a998,pipe,h*.5,.086,.11,h,.11)
       for(let f=0;f<floors;f++)solid(iron,pipe,step*(f+.44),.097,.135,.039,.14)
     }
     if(!display&&entrance){
       for(const k of [-1,1]){
         const w=length*.5+entry*k-size*.22
         solid(0x908275,-k*(length-w)*.5,.13,.04,w,.26,.1)
       }
     }else if(!display)solid(0x908275,0,.13,.04,length,.26,.10)
     if(home&&detailed&&length>4.3){
       solid(wood,0,h-.104,.08,length+.13,.066,.205)
       if(variant===3&&main&&length>7){
         const n=Math.ceil(length/1.92)
         solid(rail,0,h+.76,-.061,length,.061,.07)
         solid(rail,0,h+.52,-.061,length,.037,.049)
         for(let j=0;j<=n;j++)solid(rail,(length-.13)*(j/n-.5),h+.48,-.062,.065,.566,.065)
       }
       if(!display&&variant%3!==0)for(const k of [-1,1]){
         solid(trim,k*(length*.5-.138),h*.5,.02,.242,h,.14)
       }
     }
     if(publicHall)solid(trim,0,h-.31,.115,length,.31,.28)
     if(mosque){
       for(const level of [step-.15,h-.22]){
         solid(0xdac09b,0,level,.094,length,.27,.216)
         solid(green,0,level,.182,length,.112,.092)
         solid(cream,0,level+.159,.108,length+.08,.081,.305)
       }
       for(const k of [-1,1])solid(trim,k*(length*.5-.117),h/2,.036,.232,h,.228)
     }
     if(free){
       const w=Math.min(size*.9,2.49)
       const count=Math.max(1,Math.min(5,Math.ceil((.14-at(entry,1.1))/.16)))
       for(let i=0;i<count;i++){
         const d=(i+.5)*1.24/count,y=.085-i*.16
         const bottom=Math.min(y-.17,at(entry-w/2,d)-.16,at(entry+w/2,d)-.16)
         solid(cream,entry,(bottom+y)/2,d,w,y-bottom,1.24/count+.008)
       }
       if(!porch&&!built){
         solid(trim,entry,.91*step,.51,w+.51,.19,1.12)
         if(home&&detailed){
           solid(wood,entry,.87*step,.914,w+.33,.1,.19)
           for(let k=-2;k<=2;k++)solid(wood,entry+k*w*.22,.86*step,.49,.075,.11,1.12)
           solid(rail,entry+w*.367,.46*step,.117,.216,.39,.166)
           solid(0xe1bb71,entry+w*.367,.46*step,.21,.147,.264,.07)
         }
         for(const k of [-1,1])solid(cream,entry+k*w*.456,.46*step,.19,.168,.926*step,.408)
       }
       if(home&&!shop&&garage<0&&s.clear>.51&&s.clear<16&&length>6.7){
         garden({shell,length,entry,room,at,px,pz,solid,trim,wood,rail,variant,add,index,base,angle,contact,quality})
       }
     }
     for(let f=1;f<floors;f++){
       const y=f*step
       if((!home||variant%3!==1)&&(!display||base+y>height(mx,mz)+3.36))solid(trim,0,y,.045,length+.08,.154,.19)
       if(built)continue
       if(gallery){
         const shift=(color,u,y,d,w,h,t)=>solid(color,u+center,y,d-inset,w,h,t)
         balconyRail(shift,span-.36,y,inset+.104,variant%3,rail,trim)
         if(variant>1&&f===floors-1){
           const shade=[0x426961,0xbb8350,0x49675e,0xa77d52,0x95523d,0xc9a878][variant]
           const top=y+step-.342
           add('box',shade,px(center,.27),base+top,pz(center,.27),span-.23,.074,.92,angle,-.33)
           solid(shade,center,top-.216,.69,span-.23,.16,.072)
           solid(cream,center,top-.28,.73,span-.23,.025,.018)
         }
         if(f===1||(f+variant)%3){
           const u=center+span*((variant+f)%2?.227:-.227)
           solid(0x94523a,u,y+.986,.109,1.03,.247,.356)
           add('planter',variant%2?0xffffff:0xffce85,px(u,.255),base+y+.749,pz(u,.255),1.46,.87,.39,angle)
         }
         continue
       }
       if(!balcony)continue
       const w=terraceWidth
       balconyRail(solid,w,y,1.31,variant%3,rail,trim)
       solid(0x99563e,w*.32,y+.235,.86,.82,.23,.31)
       add('planter',0xf2ebba,px(w*.32,.975),base+y+.181,pz(w*.32,.975),1.27,.64,.47,angle)
     }
   }
   const start=xyz.length/3
   for(const [x,z] of ring){
     xyz.push(x,base+h-.021,z)
     rgb.push(.72,.68,.61)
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
       add('drum',0xb29353,a,y+.404,c,R+.094,.117,R+.094)
       add('cap',green,a,y+.445,c,R,R*1.07,R)
       add('drum',0xa68045,a,y+.72+R*1.07,c,.047,.77,.047)
       add('drum',0xcb995a,a,y+.447+R*1.07,c,.144,.177,.144)
       const f=R>2?.31:.21
       add('crescent',0xc28d32,a,y+1.03+f+R*1.07,c,f,f,f,-1.27)
     }
     dome(0,0,4.26);dome(-6.2,-6.1,1.52);dome(6.2,6.1,1.58);dome(-6.3,6.2,1.52)
     let u=6.77*scale,v=-6.79*scale
     while(Math.abs(u)>1&&!contains(ring,x+u,z+v)){u*=.82;v*=.82}
     const tower=(color,level,r,H)=>add('drum',color,x+u,y+level,z+v,r,H,r)
     tower(cream,4.74,1.36,9.56)
     for(const level of [.42,1.01,7.46,8.41,9.04]){
       tower(0xd7be96,level,1.442,.188)
       tower(0x3c715b,level+.122,1.403,.061)
     }
     tower(0x275348,11.52,.96,3.97)
     for(const [l,r,H] of [[9.39,1.73,.25],[9.65,1.92,.3],[9.88,2.09,.18],[10.72,2.06,.15],[12.9,1.48,.34],[13.21,1.17,.57]])tower(cream,l,r,H)
     for(let j=0;j<12;j++){
       const a=j*Math.PI/6
       add('box',cream,x+u+Math.cos(a)*1.103,y+11.55,z+v+Math.sin(a)*1.103,.113,2.95,.16,-a)
       add('box',cream,x+u+Math.cos(a)*1.89,y+10.26,z+v+Math.sin(a)*1.89,.112,.86,.42,-a)
       if(near){
         const theta=a+Math.PI/12
         const panel=(tone,level,r,w,H,d)=>add('box',tone,x+u+Math.cos(theta)*r,y+level,z+v+Math.sin(theta)*r,d,H,w,-theta)
         panel(0xd6c096,4.196,1.309,.429,5.52,.048)
         panel(0xf0dfbf,4.196,1.34,.316,5.27,.041)
         panel(0x825f39,10.328,1.85,.745,.068,.063)
         if(j%3===0){
           panel(0x405451,5.817,1.379,.226,1.58,.047)
           panel(cream,5.817,1.41,.028,1.57,.042)
         }
       }
     }
     tower(0xc9a55b,10.843,2.044,.075)
     add('cap',cream,x+u,y+13.45,z+v,1.11,1.27,1.11)
     tower(0xa68045,15.12,.047,1.078)
     add('crescent',0xc28d32,x+u,y+15.98,z+v,.37,.37,.37,-1.27)
   }else if(near&&!shed&&Math.abs(area)>65){
     add('drum',pick([0x262429,0x36373e,0x3a3c3e,cream]),x,y+.625,z,.575,1.25,.575)
     add('drum',iron,x,y+1.26,z,.418,.116,.418)
     if(quality>0)for(const level of [.25,.54,.84])add('drum',0x484743,x,y+level,z,.593,.048,.593)
     const a=x+dx*1.51,c=z+dz*1.51
     if([-1,1].every(k=>[-1,1].every(l=>contains(ring,a+k*dx*.75+l*dz*1.18,c+k*dz*.75-l*dx*1.18)))){
       add('box',cream,a,y+.566,c,1.245,.14,1.94,yaw,.51)
       add('box',0x143f54,a,y+.64,c,1.139,.058,1.845,yaw,.51)
       add('drum',0xf4eee3,a+dz*.82,y+1.37,c-dx*.82,.29,1.45,.29,yaw+Math.PI/2,Math.PI/2)
       for(const k of [-1,1])add('box',iron,a+dz*.75+k*dx*.485,y+.57,c-dx*.75+k*dz*.485,.06,1.14,.06,yaw)
     }
     if(Math.abs(area)>111&&home&&variant<2){
       terrace(add,ring,x,y,z,dx,dz,trim,wood)
     }else if(Math.abs(area)>130&&rng()>.33&&[-1.35,1.35].every(k=>
       [-1.39,1.39].every(l=>contains(ring,x+(l-2.63)*dx+k*dz,z+(l-2.63)*dz-k*dx)))){
       add('box',trim,x-2.63*dx,y+.876,z-2.63*dz,2.67,1.81,2.48,yaw)
       add('box',cream,x-2.63*dx,y+1.82,z-2.63*dz,2.87,.13,2.75,yaw)
       add('box',wood,x-2.63*dx+dz*1.26,y+.849,z-2.63*dz-dx*1.26,.89,1.72,.059,yaw)
       if(home&&variant===4){
         const X=x-2.63*dx,Z=z-2.63*dz
         for(let j=0;j<3;j++)add('box',trim,X,y+1.931+j*.146,Z,2.68,.163,2.31-j*.66,yaw)
         for(const k of [-1,1]){
           add('box',0xa04930,X-dz*.75*k,y+2.14,Z+dx*.75*k,3.01,.116,1.66,yaw,k*.391)
           if(quality>0)for(let j=-6;j<=6;j++){
             const u=j*.228
             add('box',j%3?0xbe5c38:0xd2764e,X-dz*.75*k+dx*u,y+2.21,Z+dx*.75*k+dz*u,.073,.063,1.66,yaw,k*.391)
           }
         }
         add('box',0xb65b3b,X,y+2.49,Z,3.09,.14,.181,yaw)
       }
     }
   }
 }
 if(film.faces.length){
   const surface=new T.BufferGeometry()
   surface.setAttribute('position',new T.Float32BufferAttribute(film.pos,3))
   surface.setAttribute('uv',new T.Float32BufferAttribute(film.uv,2))
   surface.setAttribute('color',new T.Float32BufferAttribute(film.colors,3))
   surface.setIndex(film.faces);surface.computeVertexNormals()
   const roof=new T.Mesh(surface,ctx.plastic)
   roof.receiveShadow=roof.castShadow=near
   group.add(roof)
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
