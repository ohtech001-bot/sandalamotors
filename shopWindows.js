import * as T from 'three'
import {trades} from './market.js'
import {generator} from './habitatIndex.js'
import {drawTrade} from './windowArt.js'

const W=1536,H=1408
const signHeight=112,shopHeight=240
// The isolated tile on the left of each sign doubles as an illuminated
// hanging blade. All artwork is authored here for offline play.
const motifs=[
 'M16 56C14 40 26 29 38 29S62 40 60 56Z M27 42L31 36 M37 41L41 35 M47 42L51 36',
 'M39 35C30 26 16 33 19 45Q24 69 39 58Q54 69 59 45C62 33 48 26 39 35L39 23Q26 24 39 32Q54 29 54 18Q41 18 39 29',
 'M18 35L51 35Q51 55 41 56H27Q18 54 18 35 M51 39C67 35 66 51 48 50 M14 61H57 M30 28Q24 23 30 18 M40 28Q34 23 40 18',
 'M15 35H62L57 56H20Z M25 33L34 21 M52 33L43 21 M30 42V49 M39 42V49 M48 42V49',
 'M20 19L46 47A9 9 0 1 0 52 44L23 19Z M57 19L31 47A9 9 0 1 1 25 44L54 19Z',
 'M20 54L38 36Q36 16 54 19L45 28L53 36L62 27Q64 45 45 43L26 62Z M24 24L30 30 M47 47L59 59',
 'M39 23C22 5 19 34 29 34C6 33 22 59 33 45C20 62 56 65 44 45C55 59 72 33 49 34C59 34 55 5 39 23Z M32 34A7 7 0 1 0 46 34A7 7 0 1 0 32 34',
 'M25 19H52V61H25Z M25 52H52 M35 25H42 M38 56H39'
]
export function shopMaterial(night){
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const c=canvas.getContext('2d')
 for(const [i,trade] of trades.entries())drawTrade(c,i,trade,motifs[i])
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const mat=new T.MeshStandardMaterial({map,roughness:.35})
 mat.onBeforeCompile=s=>{
   s.uniforms.shopLights=night
   s.fragmentShader='uniform float shopLights;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n'+
    'float signBoard=step(.68182,vMapUv.y);\n'+
    'totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.46,.37,.29),vec3(.24),signBoard)*(1.+shopLights*4.);')
 }
 mat.customProgramCacheKey=()=>'shop-lights'
 return mat
}

// A light skyline reflection moves with the viewer. This is deliberately
// approximate and keeps the inset displays visible at street level without
// extra cameras, render targets or a photo panorama.
function glazing(material){
 if(material.userData.shopPane)return
 material.userData.shopPane=true
 material.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 sight=normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
    float grazing=pow(1.-max(0.,dot(normal,sight)),3.);
    float block=floor((ray.x-ray.z)*4.);
    float roof=.07+.19*fract(sin(block*71.5)*739.62);
    float sky=smoothstep(roof-.016,roof+.016,ray.y);
    float streak=abs(fract(ray.x*2.3+ray.z*1.7+ray.y*.62)-.5);
    float film=.075+.22*sky+.12*(1.-smoothstep(.01,.026,streak));
    diffuseColor.a=clamp(film+.61*grazing,0.,.68);
    outgoingLight*=mix(vec3(.48,.51,.55),vec3(.76,.88,1.),sky);
    #include <opaque_fragment>`)
 }
 material.customProgramCacheKey=()=>'shop-reflection-1'
}

// Each cell adds one mesh for all signs and displays, plus a single
// reflective glass layer up close. Frames and awnings share the trim batch.
export function shopWindows(group,ctx,near){
 const xyz=[],uv=[],indices=[],glass=[],panes=[]
 function front(s,plinth,storey){
   const {x,z,nx,nz,width:w,style,room,trade}=s
   const angle=Math.atan2(nx,nz)
   const [, , ,paint,accent]=trades[style]
   const metal=0x272c2f,trim=0xe2ddd0
   const px=(u,d)=>x+nz*u+nx*d,pz=(u,d)=>z-nx*u+nz*d
   const ground=(u,d)=>ctx.height(px(u,d),pz(u,d))
   const base=Math.max(ground(-w*.5,0),ground(0,.15),ground(w*.5,0))+.095
   const step=storey+plinth-base
   const box=(color,u,y,d,W,h,D,tilt=0)=>ctx.batch.put('box',color,px(u,d),base+y,pz(u,d),W,h,D,angle,tilt)
   const round=(type,color,u,y,d,W,h,D,tilt=0)=>ctx.batch.put(type,color,px(u,d),base+y,pz(u,d),W,h,D,angle,tilt)
   function panel(type,u,y,d,width,height,turn=0,label=0){
     const n=xyz.length/3,du=.5*width*Math.cos(turn),dd=-.5*width*Math.sin(turn)
     const l=px(u-du,d-dd),r=px(u+du,d+dd),a=pz(u-du,d-dd),b=pz(u+du,d+dd)
     xyz.push(l,base+y,a,r,base+y,b,r,base+y+height,b,l,base+y+height,a)
     const X=style%2*768,Y=Math.floor(style/2)
     const tag=10+(label%3)*94+(label>2?460:0)
     const [left,top,right,bottom]=type==='blade'?[9,9,105,103]:
       type==='stock'?[tag+1,195,tag+89,233]:
       type==='open'?[668,2,766,54]:type==='ticket'?[668,57,766,110]:
       type==='sign'?[3,3,662,109]:[3,3,765,!near&&(trade==='produce'||trade==='flowers')?191:237]
     const row=type==='room'||type==='stock'?448+Y*shopHeight:Y*signHeight
     const A=(X+left)/W,B=(X+right)/W,C=1-(row+bottom)/H,D=1-(row+top)/H
     uv.push(A,C,B,C,B,D,A,D)
     indices.push(n,n+1,n+2,n,n+2,n+3)
   }
   const fascia=Math.min(step-2.09,w*.133)
   const ceiling=step-fascia,depth=near?.87:.02
   panel('room',0,-.08,-depth,w+.03,ceiling+.13)
   panel('sign',0,ceiling,near?.17:.035,w,fascia-.01)
   if(!near)return base-plinth
   if(ctx.windowGlass){
     glazing(ctx.windowGlass)
     const n=glass.length/3
     for(const [u,y] of [[-.5,0],[.5,0],[.5,ceiling],[-.5,ceiling]]){
       glass.push(px(w*u,.015),base+y,pz(w*u,.015))
     }
     panes.push(n,n+1,n+2,n,n+2,n+3)
   }
   box(paint,0,ceiling+fascia*.5,.045,w+.05,fascia+.01,.23)
   box(trim,0,step-.018,.09,w+.1,.06,.25)
   box(metal,0,ceiling+.019,.118,w+.12,.044,.196)
   box(metal,0,ceiling-.006,-.38,w+.1,.08,1.09)
   for(const k of [-1,1])box(metal,k*w*.5,ceiling*.5,-.38,.14,ceiling,1.11)
   box(0x9e9283,0,.018,-.37,w,.11,1.14)
   if(room>=.4){
     const steps=Math.min(5,Math.max(1,Math.ceil((base-ground(0,1))/.17)))
     for(let i=0;i<steps;i++){
       const d=.2+Math.min(room,1.26)*(i+.5)/steps
       const lip=.05-i*.16
       const bottom=Math.min(lip-.16,ground(-1,d)-base-.13,ground(1,d)-base-.13)
       const tread=Math.min(room,1.26)/steps+.012
       box(0xcac1ae,0,(lip+bottom)*.5,d,2.12,lip-bottom,tread)
       box(0xe0d6bf,0,lip-.016,d+tread*.5,2.13,.04,.043)
     }
   }
   const f=.5*w-.14
   const timber=['bakery','coffee','produce','flowers'].includes(trade)
   const cabinet=trade==='workshop'?0x992817:trade==='mobile'?0xd6dce0:0x38251f
   for(const k of [-1,1]){
     for(const offset of [.55,(f+.55)*.5,f]){
       box(metal,k*offset,ceiling*.5,.015,.072,ceiling,.087)
       box(0x989393,k*offset,ceiling*.5,.066,.016,ceiling,.016)
     }
     const u=k*(f+.55)*.5
     box(paint,u,.21,0,f-.55,.31,.14)
     box(metal,u,.37,.03,f-.53,.05,.15)
     const span=f-.62
     box(cabinet,u,.52,-.51,f-.55,.98,.49)
     box(timber?0xbf9763:0xb7b8b8,u,1.02,-.51,f-.54,.06,.53)
     if(timber){
       for(let j=0;j<12;j++)box(j%3?0x75513a:0x82573a,u+span*((j+.5)/12-.5),.68,-.26,span/12-.018,.59,.034)
       box(accent,u,.957,-.223,span,.022,.02)
     }else for(let j=0;j<4;j++)box(0x97928b,u,.5+j*.135,-.25,f-.64,.018,.03)
     if(trade==='bakery'){
       const count=Math.floor((f-.68)/.26)
       box(0x7b4f2c,u,1.102,-.275,span,.103,.05)
       for(let j=0;j<count;j++){
         const v=k*(.72+.26*j)
         if(j<3&&k<0){
           round('goods',0xd1903e,v,1.263,-.49,.121,.34,.108,-.34)
           for(const y of [1.26,1.35,1.44])box(0xecc169,v,y,-.39-(y-1.26)*.35,.133,.016,.02)
         }else{
           round('goods',j%2?0xb26933:0xd39954,v,1.138,-.44,.137,.096,.18)
           if(j%2)round('goods',0xe3aa5d,v-k*.119,1.23,-.51,.14,.092,.153)
         }
       }
     }else if(trade==='coffee'&&k<0){
       for(let j=-2;j<=2;j++){
         const v=u+span*j*.17,h=.16+.041*(Math.abs(j)%2)
         round('drum',j%2?0xd7c7a1:0xa16c3b,v,1.05+h*.5,-.4,.096,h,.096)
         round('drum',0x38201b,v,1.058+h,-.4,.1,.032,.1)
         round('drum',0xdcaf5d,v,1.086+h,-.4,.039,.03,.039)
       }
     }else if(trade==='coffee'){
       box(0x767177,u,1.295,-.53,.56,.48,.41)
       box(0x20252a,u,1.23,-.31,.43,.267,.05)
       for(const v of [-.135,.135]){
         round('drum',0xf4ead7,u+v,1.145,-.26,.072,.109,.072)
         box(0xd3b26d,u+v,1.42,-.31,.11,.06,.03)
       }
       for(const v of [-.46,.46]){
         round('drum',0x211d1b,u+v,1.24,-.47,.122,.38,.122)
         round('drum',0xab885b,u+v,1.49,-.47,.13,.16,.13)
       }
     }else if(trade==='produce'){
       // Local crop-inspired assortments, not a census of a vendor's stock.
       for(let j=0;j<3;j++){
         const v=u+span*(j-1)/3
         box(0x8b693f,v,1.112,-.51,span/3-.033,.16,.51)
         for(let a=-1;a<=1;a++)for(let b=0;b<2;b++){
           const green=j===1
           round('goods',green?0x55742c:j===0?0x82ac52:0xdad89f,v+a*span*.098,1.24+b*.07,-.395-b*.209,
             green?.062:.108,green?.056:.103,green?.153:.107,.32)
         }
       }
     }else if(trade==='flowers'){
       for(let j=-1;j<=1;j++){
         const v=u+j*span*.33
         round('drum',0xb46e45,v,1.145,-.44,.117,.21,.117)
         round('goods',0x437438,v,1.32,-.44,.18,.207,.179)
         for(let n=0;n<4;n++)round('goods',[0xe1393f,0xffd9aa,0xfcb4ba][j+1],
           v+Math.sin(n*1.6)*.12,1.46+(n%2)*.067,-.44+.14*Math.cos(n*1.6),.091,.097,.087)
       }
     }else if(trade==='workshop'){
       for(let j=-1;j<=1;j++){
         const v=u+j*span*.325,r=Math.min(span*.131,.264)
         round('drum',0x17181a,v,1.08+r,-.52,r,.25,r,Math.PI/2)
         round('drum',0x98999c,v,1.08+r,-.385,r*.66,.03,r*.66,Math.PI/2)
         round('drum',0x23282a,v,1.08+r,-.36,r*.43,.044,r*.43,Math.PI/2)
       }
     }else if(trade==='barber'){
       box(0x663121,u,1.193,-.41,.777,.35,.237)
       box(0x38231f,u,1.438,-.404,.395,.18,.196)
       for(const side of [-1,1])box(0xaba090,u+side*.421,1.175,-.4,.06,.2,.193)
     }else if(trade==='mobile'){
       for(let j=0;j<5;j++){
         const v=u+span*((j+.5)/5-.5)
         box(0x171d29,v,1.19,-.43,.159,.288,.035,-.22)
         box(j%2?0x4080a8:0x2e4972,v,1.19,-.41,.133,.241,.013,-.22)
       }
     }else{
       for(let j=0;j<10;j++){
         const v=u+span*((j+.5)/10-.5)
         box([0xf5bb56,0xe7ddbc,0x488e75,0xbc523c][j%4],v,1.209,-.43,span*.086,.312,.149)
         box(0xebdca3,v,1.225,-.348,span*.069,.074,.015)
       }
     }
     if(trade!=='barber')panel('ticket',u+k*span*.25,.789,-.19,.331,.16)
     box(accent,u,1.96,-.41,f-.58,.038,.09)
     box(trim,u,1.89,.013,f-.55,.032,.024)
     box(0xb2a594,k*.085,1.07,.087,.036,.6,.065)
   }
   box(metal,0,1.91,.008,1.1,.067,.089)
   box(metal,0,.08,.019,1.13,.041,.046)
   box(metal,0,1,.019,.032,1.84,.044)
   for(const k of [-1,1]){
     for(const v of [.21,1.65])box(0x9d9a8d,k*.513,v,.08,.05,.143,.045)
     box(0xada293,k*.275,.802,.048,.512,.022,.015)
   }
   panel('open',-.295,1.29,.073,.414,.203)
   box(metal,-.295,1.39,.056,.44,.225,.026)
   box(metal,-.295,1.601,.057,.009,.252,.011)
   // The timber stall is seated separately from the building to follow
   // the actual slope of its forecourt. No props extend into traffic.
   if(s.stall){
     const d=s.stall,span=w*.75
     const y=Math.max(ground(-span/2,d),ground(span/2,d))-base+.035
     for(const k of [-1,1])for(const v of [-1,1]){
       const u=k*(span*.5-.19)
       const floor=ground(u,d+.8*v)-base-.18
       box(0x47362e,u,(2.61+y+floor)/2,d+.8*v,.09,2.61+y-floor,.09)
     }
     box(0x49352a,0,y+.43,d,span,.91,1.64)
     for(const k of [-1,1])box(0x403129,k*span*.34,y-.22,d,.21,.69,1.34)
     for(let j=0;j<5;j++)box(0xac764c,0,y+.12+j*.158,d+.83,span+.018,.133,.055)
     for(let j=0;j<15;j++){
       const u=span*((j+.5)/15-.5)
       box(j%2?0xf8e1ab:paint,u,y+2.61,d,span/15+.003,.064,2.39,.129)
       box(j%2?0xf8e1ab:paint,u,y+2.36,d+1.18,span/15+.003,.18,.07)
     }
     panel('sign',0,y+2.49,d+1.05,span*.84,.662)
     box(paint,0,y+2.82,d+.998,span*.845,.68,.095)
     const rng=generator(s.id)
     const colors=trade==='produce'?[0x90b44e,0xbd3027,0xec8c17,0x34712d,0xe2dcad,0x517737]:
       [0xb92332,0xffbdd5,0xe59d36,0xb85baf,0xf1dfaf,0xce316b]
     for(let j=0;j<6;j++){
       const u=span*((j+.5)/6-.5)
       box(0x765039,u,y+.91,d+.28,span/6-.05,.25,1.12)
       box(0xb8895b,u,y+1.013,d+.83,span/6-.086,.07,.076)
       for(let n=0;n<15;n++){
         const a=u+(n%5-2)*span/32,b=d+.58-Math.floor(n/5)*.28
         if(trade==='flowers')round('goods',0x538339,a,y+1.18,b,.159,.29,.157)
         const long=trade==='produce'&&j===3
         round('goods',colors[j],a,y+(trade==='flowers'?1.46:1.1)+rng()*.08,b,
           long?.063:.119,long?.055:.127,long?.19:.129,long?.25:0)
       }
       panel('stock',u,y+.875,d+.887,.39,.169,0,j)
     }
   }
   const length=Math.min(timber?1.35:.84,Math.max(.24,room-.1))
   const stripes=trade==='produce'?13:trade==='bakery'?21:trade==='flowers'?17:1
   for(let i=0;i<stripes;i++){
     const u=w*((i+.5)/stripes-.5),color=i%2?0xf2d6ad:paint
     box(color,u,ceiling-.037,length*.5,w/stripes+.002,.06,length*1.025,.16)
     box(color,u,ceiling-.107-.08*length,length,w/stripes+.002,.132,.06)
   }
   box(accent,0,ceiling-.164-.08*length,length+.034,w+.012,.019,.009)
   if(stripes===1){
     for(const k of [-1,1])box(accent,k*w*.459,ceiling-.1-.08*length,length+.037,.052,.123,.009)
   }
   if(length>.65)for(const k of [-1,1]){
     box(metal,k*(f-.12),ceiling-.34,length*.46,.045,.055,length*1.05,-.32)
   }
   // Two copies of the blade keep the pictogram upright from both directions.
   const blade=f-.1
   box(metal,blade,step+.08,.51,.06,.065,1.15)
   box(paint,blade,step-.35,.69,.086,.8,.8)
   for(const k of [-1,1])panel('blade',blade+.045*k,step-.74,.69,.79,.78,k*Math.PI/2)
   return base-plinth
 }
 function finish(){
   if(!indices.length)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(indices);g.computeVertexNormals()
   const m=new T.Mesh(g,ctx.windows())
   m.name='Village shopfronts';m.receiveShadow=near
   group.add(m)
   if(panes.length){
     const p=new T.BufferGeometry()
     p.setAttribute('position',new T.Float32BufferAttribute(glass,3))
     p.setIndex(panes);p.computeVertexNormals()
     const layer=new T.Mesh(p,ctx.windowGlass)
     layer.name='Shop display glass'
     group.add(layer)
   }
 }
 return {front,finish}
}
