import {opening} from './frontage.js'

// 02:57–03:24. Match visible motifs to nearby surveyed walls. These are
// artistic interpretations, not measured house dimensions or addresses.
// Indices use the positive-area ring in districts(), as in the Blender kit.
const homes=new Map([
 ['m335b428bd721',{roof:{side:1,depth:4.5},walls:{1:'lime',2:'lime'}}],
 // A separate videoHouses portico already covers wall 4 at 02:56.
 ['m8cb8c58ff221',{roof:{side:3,depth:16.42},walls:{3:'lime',4:'porch'}}],
 ['m34f84fc0756b',{walls:{3:'terrace',9:'terrace'}}],
 ['med41899d1b3e',{walls:{5:'canopy'}}],
 ['m046394d159b2',{walls:{1:'corner',2:'shutters'}}]
])
export const qudsHouse=id=>homes.get(id)

// Four slopes on the house's main rectangle, leaving the narrow service
// extension of the larger villa flat. Baked course shading uses a single
// plain tile on the existing rough masonry atlas. No separate roof mesh.
export function clayHip(shell,side,depth,y,near,quality){
 const {xyz,rgb,uv,faces}=shell
 const {mx,mz,dx,dz}=side
 const w=side.length/2+.18,d=depth/2+.18,rise=Math.min(w,d)*.375
 const W=Math.max(.018,w-d),D=Math.max(.018,d-w)
 /** @type {Array<[number,number]>} */
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
 const courses=near?Math.ceil(Math.min(w,d)/(quality?.33:.59)):1
 function point([a,b],t,shade,drop=0){
   const u=a*(w+(W-w)*t),v=depth/2+b*(d+(D-d)*t)
   xyz.push(mx+dx*u-dz*v,y+.028+rise*t-drop,mz+dz*u+dx*v)
   rgb.push(.71*shade,.283*shade,.132*shade)
   uv.push(.937+.055*u/w,.818+.052*b*(1-t))
 }
 for(let i=0;i<4;i++){
   const a=corners[i],b=corners[(i+1)%4]
   const e=xyz.length/3
   point(a,0,.68);point(b,0,.68)
   point(b,0,.38,.21);point(a,0,.38,.21)
   faces.push(e,e+1,e+2,e,e+2,e+3)
   for(let r=0;r<courses;r++){
     const p=xyz.length/3
     point(a,r/courses,near?.69:.85);point(b,r/courses,near?.69:.85)
     point(b,(r+1)/courses,1);point(a,(r+1)/courses,1)
     faces.push(p,p+2,p+1,p,p+3,p+2)
   }
 }
 const p=xyz.length/3
 for(const c of corners)point(c,1,1)
 faces.push(p,p+2,p+1,p,p+3,p+2)
}

const ivory=0xe9e5da,lead=0x706d64
export function qudsFacade(finish,{side,shell,solid,room,bay,step,h,base,near,quality}){
 const {x,z,dx,dz,bays,size,length,edge}=side
 const old=finish==='corner'||finish==='shutters'
 const terrace=finish==='terrace',shade=finish==='canopy'
 const style=old?5:terrace?3:1
 const tone=old?.74:terrace?1.08:.93
 for(let j=0;j<bays;j++){
   const u=(j+.5)*size-length/2
   const lo=Math.min(0,Math.min(edge[j],edge[j+1])-base-.32)
   // Keep the sill at grade on the uphill side. The deep foundation on
   // the return of the corner block carries small windows, not a door.
   const entrance=j===Math.floor(bays/2)&&finish!=='porch'&&finish!=='shutters'
   const sill=entrance?Math.min(0,Math.max(edge[j],edge[j+1])-base+.06):0
   if(lo<sill)bay(j,lo,sill,7,.62,Math.min(1,(sill-lo)/step),style)
   for(let f=0;f<=1;f++){
     const door=entrance&&!f
     const tile=door?6:terrace&&f?5:finish==='porch'?7:old&&!f?3:2
     const light=tone*(!f&&terrace?.58:!f&&shade?.76:old&&!f?1.31:1)
     const bottom=door?sill:f*step
     if(!near||tile===7)bay(j,bottom,bottom+step,tile,light,1,style)
     else opening(shell,x+j*dx*size,z+j*dz*size,dx,dz,size,base+bottom,step,tile,style,light,door?.29:.16)
     if(door&&sill<0)bay(j,sill+step,step,7,light,-sill/step,style)
   }
   bay(j,step*2,h,7,tone*.93,(h-2*step)/step,style)
   if(!near||finish==='porch')continue
   if(old){
     // Sun-faded timber leaves, partly closed on alternate upper windows.
     const y=step*1.53,top=step*1.8
     solid(0xb3a997,u,step*1.29,.05,size*.79,.113,.24)
     solid(0x8d8373,u,top,.045,size*.8,.131,.22)
     // The corner building's outer openings have projecting iron grilles
     // in the approach footage. Keep the back of each grille off the leaves.
     if(quality>0&&(j===0||j===bays-1)){
       const span=size*.61
       for(const rise of [-1,1]){
         solid(0x514e47,u,y+rise*step*.168,.161,span+.042,.042,.045)
         solid(0x69645b,u+rise*span*.5,y,.123,.039,step*.451,.128)
       }
       for(let k=-3;k<=3;k++)solid(0x46443f,u+k*span/8,y,.179,.026,step*.446,.027)
     }
     for(const sign of [-1,1]){
       const width=size*(j%2?.206:.157)
       const at=u+sign*size*(j%2?.205:.324)
       solid(0x494942,at,y,.048,width,step*.48,.084)
       if(quality>0){
         const color=j%2===0?0x716b59:0x6b6a5c
         for(let k=-2;k<=2;k++)solid(color,at,y+k*.287,.094,width-.055,.253,.03)
       }
     }
   }else if(!terrace){
     solid(ivory,u,step*1.29,.045,size*.70,.087,.225)
     solid(lead,u,step*1.784,.042,size*.735,.155,.193)
   }
 }
 if(!near||finish==='porch')return
 const full=length-.14
 if(terrace||shade){
   // Cantilever only. No new ground pillars or changes to collision.
   const depth=[1.62,1.16,.76].find(d=>[-.5,-.25,0,.25,.5].every(t=>room(full*t,d)))
   if(depth){
     const edge=depth-.09
     solid(0x98968e,0,step-.154,depth/2,full,.092,depth)
     solid(ivory,0,step-.023,depth/2,full,.201,depth)
     if(terrace){
       solid(ivory,0,step+.438,edge,full,.773,.17)
       solid(0xc4c2b8,0,step+.84,edge,full+.05,.07,.24)
       solid(ivory,0,h-.285,depth/2,full+.08,.239,depth+.13)
       solid(lead,0,h-.131,depth,full+.12,.076,.119)
       for(const sign of [-1,1]){
         solid(ivory,sign*(full/2-.095),step+.438,depth/2,.18,.773,depth)
         solid(ivory,sign*(full/2-.37),step+step/2,edge-.094,.24,step,.251)
       }
       for(let k=0;k<=3;k++)solid(0x858882,0,step+.895+k*.083,edge,full,.031,.042)
     }else{
       solid(0x887663,0,step-.19,edge,full,.245,.16)
       if(quality)for(let i=0;i<=bays*2;i++)solid(lead,(i/(bays*2)-.5)*(full-.13),step-.285,depth/2,.091,.16,depth)
     }
   }
 }
 if(old||shade){
   solid(old?0xa89e8d:ivory,0,h-.128,.026,length+.041,.26,.232)
   solid(old?0x776f64:lead,0,h-.291,.022,length,.082,.194)
   solid(old?0xb1a996:ivory,0,step+.054,.037,length,.119,.185)
   const u=full*.5-.166
   solid(0x848177,u,h/2,.071,.081,h,.096)
   for(const y of [.57,step+.33,h-.49])solid(0x5d615f,u,y,.085,.144,.049,.111)
 }else if(!terrace){
   solid(0xaf9a80,0,h-.094,.058,length+.12,.173,.185)
 }
}
