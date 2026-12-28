// The drive passes both deep orange tiled hoods and shallow sheet-metal
// shelters. Keep every bracket within the clear part of its own wall bay.
// All measurements are in metres. Positive d points towards the street.
function clearSpan({room},centre,w,depth){
 const n=Math.ceil(w/.45)
 for(let i=0;i<=n;i++){
   const u=centre+w*(i/n-.5)
   for(const d of [.08,depth*.5,depth+.09])if(!room(u,d))return false
 }
 return true
}

export function porchPlan(facade,name,u){
 const {look,size,step,quality}=facade
 const garage=name==='Garage',modern=name==='EntryModern'
 // A loggia above the landing already provides shade. Reserve the
 // remaining slot for one canopy per facade.
 if((!garage&&!modern)||facade.overhang||facade.hasCanopy||quality<1||size<2.65||step<3||look.shades<.21)return
 const clay=look.age>.43
 const width=size*(garage?.96:.91)
 const depth=[clay?1.34:1.06,.78].find(d=>clearSpan(facade,u,width,d))
 if(!depth)return
 return {width,depth,u,clay,crest:step*.91,drop:depth*(clay?.286:.107)}
}

function awning(facade,plan){
 const {add,px,pz,base,solid,angle,wood,look,quality}=facade
 const {width:w,depth:d,u,clay,crest:h,drop}=plan
 const run=Math.hypot(d,drop),slope=-Math.atan2(drop,d)
 const beam=clay?wood:look.dark
 const cover=clay?(look.age>.75?0x995443:0xad6149):look.age>.23?0x677373:0xb0b4ac
 function sheet(c,offset,v,t,W,H,D){
   add('box',c,px(u+offset,v),base+h-v*drop/d+t,pz(u+offset,v),W,H,D,angle,slope)
 }
 sheet(cover,0,d*.5,0,w,.064,run)
 solid(beam,u,h-drop-.053,d-.044,w-.036,.126,.095)
 solid(beam,u,h-.075,.04,w-.023,.163,.091)
 for(const k of [-1,1]){
   const offset=k*(w*.5-.126)
   // Shallow wall cleats, exposed rafters and sloping knee braces.
   solid(beam,u+offset,h-.32,.047,.072,.56,.093)
   sheet(beam,offset,d*.5,-.082,.072,.101,run)
   const rise=.44-drop*.64,reach=d*.64
   add('box',beam,px(u+offset,reach*.5),base+h-.572+rise*.5,pz(u+offset,reach*.5),
     .054,.063,Math.hypot(rise,reach),angle,Math.atan2(rise,reach))
 }
 if(quality<2)return
 const n=Math.max(5,Math.round(w/(clay?.237:.48)))
 for(let i=0;i<n;i++){
   const x=(i+.5)*w/n-w*.5
   const color=clay?[0xc17b5a,0xb97158,0xc58668,0xb77152][i%4]:0x9ca7ab
   sheet(color,x,d*.5+.018,.047,clay?.087:.024,.047,run+.046)
 }
 if(clay){
   for(let v=.3;v<d-.13;v+=.31)solid(0x763e2b,u,h-v*drop/d+.033,v,w,.017,.034)
 }else solid(0xc2c7c6,u,h-drop-.018,d+.011,w,.054,.043)
}

function screen(facade,centre){
 const {step,size,solid,look}=facade
 const width=size*.603
 if(!clearSpan(facade,centre,width,.24))return
 const c=look.shades>.58?0xc7c9bd:look.dark
 const bottom=step*.312,top=step*.751
 for(const h of [bottom,top])solid(c,centre,h,.142,width+.07,.048,.065)
 for(const k of [-1,1]){
   solid(c,centre+k*width*.5,(top+bottom)*.5,.091,.056,top-bottom,.182)
 }
 const count=Math.round(width/.196)
 for(let i=1;i<count;i++){
   const u=centre+width*(i/count-.5)
   solid(c,u,(top+bottom)*.5,.15,.024,top-bottom,.03)
 }
 solid(c,centre,bottom+.22,.163,width,.026,.041)
}

function serviceBox(facade,centre){
 const {step,solid,look}=facade
 if(!clearSpan(facade,centre,.72,.25))return
 const paint=look.age>.56?0x95968a:0xc1c2ba
 // Flush electrical cabinet with an inspection opening, conduit and latch.
 solid(0x50534c,centre,1.44,.09,.576,.769,.192)
 solid(paint,centre,1.44,.173,.548,.732,.064)
 solid(0x393d3a,centre-.056,1.55,.212,.215,.131,.019)
 solid(0x7d8989,centre-.056,1.55,.226,.172,.089,.014)
 solid(look.dark,centre+.21,1.38,.212,.027,.118,.02)
 solid(0x8b8983,centre-.14,(step+1.81)/2,.05,.053,step-1.81,.065)
 solid(0x85837c,centre-.14,.526,.051,.068,1.079,.076)
}

export function streetBay(facade,name,centre){
 const {look,quality,size,step}=facade
 if(!quality||step<2.71||size<2.45)return
 const plan=porchPlan(facade,name,centre)
 if(plan){
   awning(facade,plan)
   facade.hasCanopy=true
 }else if(name==='Casement'&&quality>1&&look.age>.51&&!facade.hasScreen){
   screen(facade,centre)
   facade.hasScreen=true
 }else if((name==='Render'||name==='Pier')&&look.shades>.45&&!facade.hasMeter){
   serviceBox(facade,centre)
   facade.hasMeter=true
 }
}
