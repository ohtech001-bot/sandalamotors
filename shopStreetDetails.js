import {palette} from './shopArt.js'

// A shared pair of pavement heights and protrusions for each edge. Avoid
// terracing the forecourt whenever an oblique street crosses a slope.
export function shopRamp(site,net,floor,base,landing){
 const {x,z,nx,nz,width,clearance}=site
 const count=Math.ceil(width/.86),tile=(width+.12)/count
 const rim=[]
 for(let i=0;i<=count;i++){
   const u=(i-count*.5)*tile
   const road=net.project(x+u*nz,z-u*nx)
   // Leave the pale open yard in front of Liwan instead of paving the
   // full twelve metres between the cafe and its nearest approach.
   const d=Math.min(site.trade==='liwan'?4.15:11.7,clearance,road.distance-road.edge.r)-.36
   rim.push({u,run:d-landing,delta:floor(u,d)-base+.078})
 }
 const strips=[]
 for(let i=0;i<count;i++){
   const a=rim[i],b=rim[i+1]
   if(Math.min(a.run,b.run)<=.1)continue
   strips.push({u:(a.u+b.u)*.5,tile,run:(a.run+b.run)*.5,ends:[a.delta,b.delta,a.run,b.run]})
 }
 return strips
}

// Blade signs project over pedestrian space. Point both faces along the
// road, each with its own UV orientation, so lettering never mirrors.
export function projectingBlade(site,box,signAt,depth,top){
 const {trade,width:w,clearance}=site
 if(trade==='wash')return
 const [base,,accent]=palette[trade]
 const arm=trade==='pizza'?.7:0
 const size=Math.min(trade==='deli'?.87:.99,clearance-depth-arm-.44)
 if(size<.48)return
 const side=trade==='liwan'||trade==='market'||trade==='pizza'?-1:1
 const x=side*(w*.5-.076),y=top-.116,d=depth+arm+.148+size*.5
 const span=arm+size+.25
 const dark='#24272a'
 box(dark,x,y,d,.163,size+.068,size+.069)
 for(const k of [-1,1]){
   const level=y+k*size*.483
   box(accent,x,level,d,.175,.03,size+.058)
   box(dark,x,top-.244+k*.197,depth+span*.5-.094,.062,.063,span+.14)
   box(base,x,level,d+k*size*.478,.137,.043,.053)
   signAt(x+k*.083,y,d,size,k)
 }
 box(accent,x,y,d+size*.5+.034,.132,size,.018)
 box('#fff0c8',x,y,d+size*.5+.046,.028,size*.87,.014)
}

// Decorative equipment only, deliberately fitted to the existing shop
// envelope. No additional business premises or collision zones are added.
export function shopStreetDetails(site,{box,disc,bud},depth,top){
 const {trade,width:w,standalone}=site
 const [base,,accent]=palette[trade]
 const white='#dddacc',metal='#808486',dark='#2a3136'
 const cafe=trade==='liwan'||trade==='piano'
 if(standalone){
   // Sheet metal coping, rolled rain gutter, collars and roof-mounted
   // condenser with a slotted grille and curved return pipe.
   const side=trade==='pizza'||trade==='deli'?-1:1
   const x=side*(w*.5+.069)
   box('#656663',0,3.547,.572,w+.35,.16,.143)
   box(metal,0,3.624,.651,w+.35,.026,.037)
   disc(metal,x,1.75,.238,.051,3.51)
   for(const y of [.197,1.08,2.302,3.43])disc(dark,x,y,.238,.062,.064)
   disc(metal,x,3.49,.398,.05,.358,Math.PI/2)
   const u=side*w*.265,y=4.071,d=trade==='deli'?-.58:-1.082
   for(const k of [-1,1])box(dark,u+k*.456,3.646,d,.12,.168,.709)
   box(white,u,y,d,1.202,.73,.52)
   box(metal,u,y+.362,d,1.257,.05,.568)
   disc('#454b48',u-.149,y,d+.262,.296,.034,Math.PI/2)
   for(let j=-5;j<=5;j++)box('#a6a49a',u-.149,y+j*.053,d+.288,
     2*Math.sqrt(.091-j*j*.0028),.022,.012)
   disc(metal,u-.149,y,d+.298,.07,.035,Math.PI/2)
   box('#979688',u+.236,y,d+.263,.012,.68,.012)
   box('#727d77',u+.411,y+.183,d+.268,.178,.076,.013)
   for(let j=0;j<3;j++)box('#727577',u+.413,y-.235+j*.054,d+.268,.202,.015,.02)
   disc('#a89473',u+.732,3.841,d,.036,.498)
   box('#ae936e',u+.639,4.084,d,.244,.075,.07)
   if(trade==='pizza'){
     disc(metal,1.62,4.132,-1.658,.213,1.22)
     for(const y of [3.653,4.04,4.436,4.727])disc('#53585b',1.62,y,-1.658,.23,.034)
     for(const k of [-1,1])box(metal,1.62+k*.18,4.805,-1.658,.025,.18,.031)
     disc('#8e8d82',1.62,4.91,-1.658,.325,.062)
   }
 }
 if(trade==='wash')return
 // Concealed roller shutter head and the vertical guide channels.
 const cap=trade==='bakery'?2.601:2.404
 for(const side of [-1,1]){
   const edge=side*(w*.5-.177)
   if(!cafe&&trade!=='pizza'){
     box(metal,edge,1.193,.292,.108,2.394,.096)
     box(dark,edge+side*.012,1.19,.347,.027,2.391,.021)
     for(let j=0;j<5;j++)box(j%2?'#645f53':'#918b80',side*w*.247,cap-j*.042,.318,w*.469,.04,.056)
   }
   // Suspended aluminium letter rails with screw caps above the shop.
   for(let j=0;j<5;j++){
     const u=side*(.473-.097*j)*w
     box(metal,u,top+.017,depth+.006,.064,.074,.064)
   }
 }
 if(trade==='liwan'){
   // Carved green timber screens flank the cafe's brass arches.
   for(const side of [-1,1]){
     const x=side*(w*.5-.114)
     for(const d of [.474,1.486]){
       box(base,x,1.167,d,.141,2.346,.139)
       box(accent,x,1.982,d,.153,.078,.154)
       box(accent,x,.127,d,.155,.251,.157)
     }
     for(let j=0;j<8;j++)box(base,x,.45,.538+j*.126,.075,.881,.11)
     for(const y of [.912,2.286])box(accent,x,y,.98,.154,.07,1.146)
     for(let j=-4;j<=4;j++){
       const a=.324*j
       box(accent,x,1.706+.51*Math.cos(a),.98+.51*Math.sin(a),.106,.052,.187,a*-1)
     }
   }
 }else if(trade==='produce'){
   // Shallow striped shade over the stacked produce trays.
   const count=23,tile=w/count
   for(let i=0;i<count;i++){
     const tint=i%2?'#3b604f':'#416453',x=(i-count*.5+.5)*tile
     box(tint,x,2.395,depth+.302,tile+.002,.051,.741,.265)
     box(tint,x,2.197,depth+.649,tile+.001,.197,.046)
     for(const k of [-.25,.25])box('#516d60',x+k*tile,2.428,depth+.311,.029,.036,.729,.265)
   }
   box('#889b8e',0,2.089,depth+.653,w+.026,.041,.06)
   // Crate lips, chalk cards and their pins break up repeated rows.
   for(const side of [-1,1])for(let j=0;j<3;j++){
     const x=side*(2.28+j*.75)
     box('#7a5936',x,.565,1.48,.047,.27,.036)
     box('#ebe1b7',x,.651,1.51,.229,.138,.035,-.13)
     box('#916b45',x,.667,1.531,.154,.026,.009,-.13)
     box('#375234',x,.615,1.54,.111,.012,.009,-.13)
   }
 }else if(trade==='piano'){
   for(const k of [-1,1]){
     const x=k*w*.413
     box('#542e29',x,2.09,.44,.362,.255,.119)
     for(let j=-2;j<=2;j++)bud('#692a24',x+.062*j,1.494,.465,.065,.741,.02*j)
     box(accent,x,1.31,.524,.314,.075,.088)
   }
 }
}
