import {contains,generator} from './habitatIndex.js'
import {streetBay} from './streetPorch.js'
import {filmLook} from './filmFacades.js'

// Paired finishes for the Blender walls and the surrounding balcony returns.
// Tints multiply the light already in the source stone/stucco textures.
const finishes=[
 // The film shows mostly cream and honey stone, warm render, some white and
 // an occasional unfinished grey block.
 [0xfffaf0,0xf4ecdc],[0xfff5e1,0xefe2c9],[0xfffdf9,0xf3eee4],
 [0xf3e0bd,0xe2cda6],[0xfff1da,0xf1dfc2],[0xd3cec3,0xbeb9ae],
 [0xefd3ae,0xdcbf9a],[0xfffefb,0xf7f3ea],[0xecdcc0,0xd8c5a3]
]
export function residence(id,x=0,z=0){
 const random=generator('dwelling-'+id)
 // Bias toward newer white finishes at the north-east edge. Individual
 // buildings and colour assignment remain an interpretation of the imagery.
 const n=Math.floor(random()*finishes.length)
 const [paint,stone]=finishes[x>112&&z< -85?[0,1,2,7][n%4]:n]
 const dark=[0x343536,0x585952,0x5f5047,0x615348][Math.floor(random()*4)]
 const cantilever=random()<.7?.59+random()*.55:0
 const shades=random(),age=random(),film=filmLook(id)
 return {paint:film?.paint??paint,stone:film?.stone??stone,dark,cantilever,shades,age:film?.age??age,
   courses:film?.courses,tile:film?.tile}
}

// Some houses retain arched entrances and verandas but have square
// window openings, as in the drive. Both Blender bays fit the same slot.
export function windowBay(name,look){
 return name==='Fanlight'&&look?.age<.62?'Casement':name
}

// Never move a ground floor, touch an adjacent building or hang a balcony
// over a driving lane. The source loggias have a 1.32 m deep solid shell.
// Moving one out a little leaves its back behind the street wall.
export function projection(facade,centre,width){
 const {look,room,size,step}=facade
 if(size<2.5||step<2.77||!look.cantilever)return 0
 const n=Math.ceil(width/.75)
 for(const depth of [look.cantilever,.45]){
   let ok=true
   for(let j=0;j<=n&&ok;j++){
     const u=centre+(j/n-.5)*width
     ok=room(u,depth+.22)&&room(u,depth*.5)
   }
   if(ok)return depth
 }
 return 0
}

function balcony(facade,name,centre,span,floor,depth){
 const {look,step,floors,solid,quality,wood}=facade
 const {stone,dark}=look
 const y=floor*step,modern=name==='LoggiaModern'
 // The slab's soffit and lip project beyond the casting. Continuous side
 // cheeks close the simpler mesh when the fine model drops out of range.
 const face=depth+.153
 solid(stone,centre,y-.052,face/2,span+.084,.214,face+.035)
 solid(modern?dark:0xa6937d,centre,y-.119,face+.032,span+.095,.052,.05)
 for(const sign of [-1,1]){
   const x=centre+sign*(span*.5+.021)
   solid(modern?dark:stone,x,y+step*.5,depth*.5,.074,step,depth+.05)
 }
 if(floor===floors-1){
   solid(stone,centre,y+step+.037,face*.5,span+.19,.229,face+.18)
   solid(dark,centre,y+step-.094,face+.083,span+.124,.038,.069)
 }
 if(quality&&look.shades>.66&&[-.5,-.25,0,.25,.5].every(k=>facade.room(centre+k*span,face+.95))){
   const shade=[0x9e523d,0xe0d4be,0x995440,0xb9b3a5][Math.floor(look.age*4)]
   const {add,px,pz,base,angle}=facade
   const top=y+step-.21
   const d=face+.31
   add('box',shade,px(centre,d),base+top,pz(centre,d),span-.23,.083,1.07,angle,-.28)
   solid(shade,centre,top-.213,d+.51,span-.23,.172,.044)
   solid(0xe1d9c7,centre,top-.276,d+.535,span-.23,.021,.023)
   for(const k of [-1,1])solid(wood,centre+k*(span*.5-.2),top-.24,d,.055,.049,1.07)
 }
}

// Stacked half-round balconies on a street corner, a familiar outline in the
// village. Each is a cast drum sunk into the wall, floating clear of the lane.
export function roundBalconies(b,facade,variant){
 const {look,length,step,floors,room,px,pz,base,add,quality}=facade
 if(floors<2||length<7.4||look.age<.38||step<2.75)return false
 const side=variant%2?1:-1
 for(const r of [1.72,1.42,1.16])for(const u of [side*(length*.5-r-.1),-side*(length*.5-r-.1)]){
   if(![-1,-.6,0,.6,1].every(k=>room(u+k*r,Math.sqrt(1.02-k*k)*r+.3)))continue
   const x=px(u,-.08),z=pz(u,-.08)
   const ring=(tone,y,R,h)=>add('round',tone,x,base+y,z,R,h,R)
   for(let f=1;f<=floors;f++){
     const y=f*step,roof=f===floors
     ring(look.stone,y-.04,r+.07,.19)
     if(roof){ring(look.stone,y+.11,r+.13,.12);break}
     ring(look.paint,y+.45,r,.82)
     ring(look.stone,y+.9,r+.055,.1)
     // The floor inside the parapet is only seen from uphill.
     ring(0x6d665b,y+.955,r-.13,.012)
     if(quality>0)ring(look.dark,y+1.13,r-.02,.035)
   }
   return true
 }
 return false
}

// Exterior condensers occupy solid masonry beneath the sill. A motor hub,
// grille, pipe chase and L brackets resolve only in nearby housing cells.
function condenser(facade,u,y){
 const {solid,look,quality,add,px,pz,base,angle}=facade
 const frame=look.age>.6?0xb8b9af:0xd7d8ce
 solid(frame,u,y,.199,.935,.52,.365)
 solid(0x888b85,u+.314,y,.39,.21,.388,.022)
 const fan=(c,r,d)=>add('drum',c,px(u-.143,d),base+y,pz(u-.143,d),r,.028,r,angle,-Math.PI/2)
 fan(0x46494a,.209,.39)
 if(quality>0){
   fan(0xa5a6a1,.056,.409)
   for(let i=-2;i<=2;i++)solid(0xaeafa8,u-.143,y+.069*i,.421,Math.sqrt(.158-.019*i*i),.013,.012)
   for(const k of [-1,1])solid(0x655e56,u+k*.321,y-.274,.188,.062,.047,.412)
   solid(0xb9b7a8,u+.485,y+.148,.083,.047,.408,.057)
   solid(0x307485,u+.314,y+.125,.407,.144,.035,.012)
 }
}

// Return the extra depth for this Blender instance. All trim goes through
// the same cell-local instance pools as the original masonry details.
export function dressBay(facade,name,centre,floor){
 if(!facade?.detailed)return 0
 const {look,step,size,solid,room,quality}=facade
 if(floor===0)streetBay(facade,name,centre)
 if(name.startsWith('Loggia')){
   const depth=projection(facade,centre,size*2)
   if(depth)balcony(facade,name,centre,size*2,floor,depth)
   return depth
 }
 if(!['Casement','Sunblind','Panorama','Venetian','Shutters','Fanlight'].includes(name))return 0
 const k=Math.round((centre+facade.length*.5)/size-.5)
 const y=floor*step
 if(size>2.45&&step>=3&&floor===1&&!facade.hasAir&&
     (k+Math.floor(look.age*7))%3!==0&&room(centre,.64)){
   condenser(facade,centre+size*.066,y+.39)
   facade.hasAir=true
 }
 if(!['Casement','Panorama'].includes(name)||!room(centre,.52))return 0
 const closure=(look.shades+floor*.151+k*.43)%1
 if(closure<.43)return 0
 const width=size*(name==='Casement'?.584:.769)
 if(name==='Casement')solid(look.stone,centre,y+.82*step,.126,width+.16,.192,.282)
 const take=step*(.163+.31*(closure-.43)/.57)
 const high=y+.766*step
 solid(0xdeddd5,centre,high-take*.5,-.011,width-.042,take,.1)
 solid(0x686b65,centre,high-take,.022,width-.041,.045,.082)
 if(quality>1)for(let i=.09;i<take-.045;i+=.09)solid(0xbab9b4,centre,high-i,.042,width-.047,.012,.012)
 return 0
}

// Roof placements are estimates. Work inward from the road-facing edge
// so each object has a valid patch on the existing (often concave) roof.
export function roofPlan(b,front,area,near){
 const random=generator('roof-'+b.id)
 const {mx,mz,dx,dz,length}=front
 const centre=(b.x-mx)*dx+(b.z-mz)*dz
 const depth=(b.x-mx)*-dz+(b.z-mz)*dx
 const spaces=[]
 const place=(kind,u,v,w,d)=>{
   if(spaces.some(p=>Math.abs(p.u-u)<(p.w+w)/2+.16&&Math.abs(p.v-v)<(p.d+d)/2+.16))return false
   const x=mx+dx*u-dz*v,z=mz+dz*u+dx*v
   for(const a of [-.5,0,.5])for(const c of [-.5,0,.5]){
     if(!contains(b.points,x+dx*w*a-dz*d*c,z+dz*w*a+dx*d*c))return false
   }
   spaces.push({kind,u,v,x,z,w,d})
   return true
 }
 const side=random()<.5?-1:1
 const type=random()
 if(area>92&&type<.79){
   const room=area>145&&type<.33
   const kind=room?'room':type>.57?'pergola':'stairs'
   const w=room?Math.min(7.4,Math.max(length*.52,4.75)):kind==='stairs'?3.44:4.13
   const d=room?4.84:3.42
   const offset=Math.max(0,(length-w)*.5-.74)*side
   const setback=d*.5+.68+random()*.94
   place(kind,offset,setback,w,d)||place(kind,0,setback,w,d)||place(kind,centre,depth,w,d)
 }
 if(!near)return spaces
 const solar=random()<.87
 const device=(kind,w,d,sign)=>{
   const u=Math.max(0,(length-w)*.5-.87)*sign,v=d*.5+.65
   return place(kind,u,v,w,d)||place(kind,u,depth,w,d)||place(kind,centre,depth,w,d)||
     place(kind,-u,v,w,d)||place(kind,-u,depth,w,d)||place(kind,centre,depth*1.49,w,d)
 }
 if(solar)device('solar',3.18,3.18,-side)
 if(random()<.85)device('tank',1.46,1.46,side)
 if(random()<.61)device('dish',1.68,1.68,-side)
 return spaces
}

// Keep the skyline when distant. The finer castings, pipework and shading
// slats use only the shared instanced box and cylinder meshes.
export function roofLife(b,front,area,y,look,near,quality,add){
 const {dx,dz}=front,yaw=Math.atan2(-dz,dx)
 const {stone,dark,age}=look
 const ivory=0xf2eee5,iron=0x494d4e
 for(const {kind,x,z,w,d} of roofPlan(b,front,area,near)){
   const box=(color,u,h,v,W,H,D)=>add('box',color,x+u*dx+v*dz,y+h,z+u*dz-v*dx,W,H,D,yaw)
   if(kind==='room'||kind==='stairs'){
     const room=kind==='room',H=room?2.83:2.36
     const width=w-.48,depth=d-.53,face=depth*.5
     box(stone,0,H*.5-.03,0,width,H+.04,depth)
     box(ivory,0,H,0,w-.06,.19,d-.09)
     if(!near)continue
     box(dark,0,H-.12,face+.051,width+.19,.08,.12)
     const u=width*.5-.79
     const door=age>.57?0x705645:look.shades>.5?0x546a67:0x858580
     box(0x2f3032,u,.963,face,.96,1.94,.114)
     box(door,u,.931,face+.053,.801,1.79,.045)
     const span=width-1.84
     box(iron,-.663,1.45,face,span,1.22,.108)
     box(0x27363e,-.663,1.45,face+.047,span-.097,1.11,.052)
     box(ivory,-.663,.814,face+.061,span+.193,.091,.242)
     // In an uphill view the utility room is often the first part of a
     // house to appear. Cast a reveal and give its panes a transom, with
     // a different tint in the upper section that faces the open sky.
     if(quality>0){
       box(age>.44?0x61737b:0x415968,-.663,1.813,face+.076,span-.11,.372,.012)
       box(dark,-.663,1.61,face+.09,span,.041,.059)
       box(stone,-.663,2.109,face+.073,span+.184,.115,.214)
       box(iron,u,1.964,face+.06,1.095,.065,.205)
       box(iron,u+.279,1.058,face+.094,.041,.291,.054)
       if(!room)box(dark,-.663,1.45,face+.078,.054,1.16,.045)
       if(quality>1){
         const inset=age>.57?0x473931:0x40474a
         for(const k of [-1,1])box(stone,-.663+k*(span*.5+.023),1.45,face+.064,.085,1.25,.173)
         for(let j=0;j<5;j++)box(inset,u,1.437+j*.061,face+.078,.573,.029,.026)
       }
     }
     if(room){
       const n=Math.ceil(span/.91)
       for(let j=1;j<n;j++)box(dark,-.663+span*(j/n-.5),1.45,face+.093,.054,1.16,.045)
       for(const k of [-1,1]){
         box(dark,k*width*.5,1.49,0,.094,1.06,1.73)
         box(ivory,k*(width*.5+.068),1.47,0,.08,1.14,.069)
         if(quality>0){
           box(0x354851,k*(width*.5+.047),1.49,0,.016,.984,1.64)
           box(ivory,k*(width*.5+.081),.96,0,.19,.074,1.855)
         }
       }
     }
     if(!room&&age>.71){
       // A few tiled caps among the predominantly flat cast roofs.
       for(let j=0;j<4;j++)box(stone,0,H+.131+.134*j,0,width-.04,.144,2.57-.666*j)
       for(const k of [-1,1]){
         const roof=(u,dy,W,color)=>add('box',color,x+dx*u-dz*.794*k,y+H+.39+dy,
           z+dz*u+dx*.794*k,W,.117,1.721,yaw,k*.356)
         roof(0,0,w-.105,0x9d452d)
         if(quality>0)for(let j=-5;j<=5;j++)roof(j*.287,.041,.074,j%2?0xab5739:0xbd6040)
       }
       box(0xa64b32,0,H+.691,0,w-.067,.151,.201)
     }
   }else if(kind==='pergola'){
     const wood=age>.41?0x70513a:dark
     for(const sign of [-1,1]){
       for(const edge of [-1,1])box(wood,sign*1.67,1.137,1.31*edge,.122,2.31,.122)
       box(wood,0,2.27,1.31*sign,3.86,.151,.159)
     }
     if(near){
       for(let j=-5;j<=5;j++)box(wood,j*.369,2.41,0,.162,.142,3.17)
       box(0xb9aa8c,0,.37,-1.28,3.12,.59,.32)
     }else box(wood,0,2.38,0,3.86,.15,3.17)
   }else if(kind==='solar'){
     // Positive Z is geographic south regardless of the house bearing.
     const panel=(color,h,W,H,D)=>add('box',color,x,y+h,z,W,H,D,0,.52)
     panel(0xa8a9a0,.573,1.35,.131,2.031)
     panel(0x14374c,.635,1.257,.063,1.954)
     add('drum',ivory,x,y+1.45,z-.847,.31,1.56,.31,Math.PI/2,Math.PI/2)
     for(const k of [-1,1]){
       add('box',iron,x+.51*k,y+.574,z-.84,.057,1.17,.062)
       if(quality)add('drum',0xc1c2ba,x+.77*k,y+1.45,z-.847,.317,.062,.317,Math.PI/2,Math.PI/2)
     }
     if(quality)panel(0x9ca9b0,.681,.024,.021,1.94)
   }else if(kind==='tank'){
     const tank=age>.86?0xedebe0:0x333434
     add('drum',tank,x,y+.693,z,.573,1.41,.573)
     add('drum',iron,x,y+1.419,z,.398,.105,.398)
     if(quality)for(const h of quality>1?[.31,.61,1.01]:[.61])add('drum',tank,x,y+h,z,.594,.054,.594)
   }else if(kind==='dish'){
     add('box',iron,x,y+.534,z,.057,1.106,.067)
     add('drum',0xe2dfd6,x,y+1.044,z+.128,.51,.069,.512,0,.977)
     if(quality){
       add('box',iron,x,y+.872,z+.325,.035,.035,.65,0,-.46)
       add('drum',0x6f7276,x,y+1.046,z+.607,.063,.132,.065,0,1.61)
     }
   }
 }
}
