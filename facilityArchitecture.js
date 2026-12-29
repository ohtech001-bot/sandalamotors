import * as T from 'three'
import {bike} from './bike.js'
import {bikes} from './data.js'
import {roomRays} from './roomRays.js'
import {generator} from './habitatIndex.js'
import {createMarketModel} from './marketModels.js'
import {Parts} from './marketParts.js'

// Use the same CC0 materials as the existing village (assets/masonry/README.md).
// Each site owns only the geometry that comes into view; signs are bilingual,
// so the player can still identify a site with all navigation UI hidden.
const identity={
 hospital:[0x03766d,'الطوارئ','EMERGENCY','24'],
 police:[0x174574,'الشرطة','POLICE','01'],
 dealer:[0xdda044,'معرض صندلة للمركبات','SANDALA MOTORS','02'],
 garage:[0x954329,'المرآب والصيانة','WORKSHOP','03'],
 parcel:[0x9c6413,'مركز التوصيل','DELIVERY','04'],
 circuit:[0x9c2534,'السباق والتدريب','RACING SCHOOL','05'],
 service:[0x176957,'وقود • شحن • غسيل','FUEL / CHARGE / WASH','06']
}

function fascia(site){
 const [color,title,en,number]=identity[site.id]
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=192
 const c=canvas.getContext('2d')
 const accent='#'+color.toString(16).padStart(6,'0')
 c.fillStyle=accent;c.fillRect(0,0,1024,192)
 c.fillStyle='#f6f3e9';c.fillRect(9,9,1006,174)
 c.fillStyle=accent;c.fillRect(16,16,162,160)
 c.fillStyle='#fff'
 c.textAlign='center';c.font='bold 99px "Barlow Condensed",sans-serif'
 if(site.id==='hospital'){
   c.fillRect(82,39,30,110);c.fillRect(42,79,110,30)
 }else if(site.id==='circuit'){
   for(let i=0;i<5;i++)for(let j=0;j<5;j++){
     if((i+j)%2===0)c.fillRect(37+i*24,36+j*24,24,24)
   }
 }else c.fillText(number,97,131)
 c.fillStyle='#172728';c.textAlign='right'
 c.direction='rtl';c.font='800 80px Cairo,Arial,sans-serif'
 c.fillText(title,972,92,755)
 c.direction='ltr';c.font='bold 46px "Barlow Condensed",sans-serif'
 c.fillStyle=accent;c.fillText(en,972,157,480)
 c.textAlign='left';c.fillStyle='#435554'
 c.font='bold 26px Arial,sans-serif'
 c.fillText('SANDALA / LIFE',205,153,230)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 return texture
}

// Batch repeated mouldings, steel frames, shutters and glazing per surface,
// including both animated door leaves in a single instanced draw.
function assembly(group,cube){
 const batches=new Map(),matrix=new T.Matrix4(),color=new T.Color()
 function piece(mat,tint,x,y,z,w,h,d,slide=0){
   if(!batches.has(mat))batches.set(mat,[])
   batches.get(mat).push({tint,x,y,z,w,h,d,slide})
 }
 function build(){
   const sliding=[]
   for(const [mat,parts] of batches){
     const mesh=new T.InstancedMesh(cube,mat,parts.length)
     parts.forEach(({tint,x,y,z,w,h,d},i)=>{
       mesh.setColorAt(i,color.setHex(tint))
       mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z))
     })
     mesh.receiveShadow=true
     const moves=parts.some(part=>part.slide)
     mesh.castShadow=!moves&&!mat.transparent&&!mat.isMeshBasicMaterial
     if(moves){
       sliding.push({mesh,parts})
       mesh.boundingSphere=new T.Sphere();mesh.computeBoundingSphere()
       mesh.boundingSphere.radius+=1.1
     }
     group.add(mesh)
   }
   batches.clear()
   return value=>{
     for(const {mesh,parts} of sliding){
       parts.forEach(({x,y,z,w,h,d,slide},i)=>{
         if(slide)mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x+slide*value,y,z))
       })
       mesh.instanceMatrix.needsUpdate=true
     }
   }
 }
 return {piece,build}
}

// Planar UVs in metres keep the limestone courses continuous over corners.
// Cut the central entrance all the way back to a separate lit vestibule.
function shell(site,height,group,surfaces,roof){
 const {width,depth,nx,nz}=site,half=width/2
 const positions=[],uv=[],indices=[]
 function quad(a,b,c,d,w,h){
   const start=positions.length/3
   positions.push(...a,...b,...c,...d)
   uv.push(0,0,w/2.1,0,w/2.1,h/2.1,0,h/2.1)
   indices.push(start,start+1,start+2,start,start+2,start+3)
 }
 function wall(x,z,x1,z1,base=-1,top=roof){
   quad([x,base,z],[x1,base,z1],[x1,top,z1],[x,top,z],Math.hypot(x1-x,z1-z),top-base)
 }
 if(site.id==='dealer'){
   wall(-half,0,-half+.58,0);wall(half-.58,0,half,0)
   wall(-1.845,0,-1.19,0);wall(1.19,0,1.845,0)
   for(const side of [-1,1]){
     const left=side<0?-half+.58:1.845,right=side<0?-1.845:half-.58
     wall(left,0,right,0,-1,displayBase(side))
     wall(left,0,right,0,2.71)
   }
 }else{
   wall(-half,0,-1.19,0);wall(1.19,0,half,0)
 }
 wall(-1.19,0,1.19,0,2.88)
 const lobby=site.id==='dealer'?-2.34:-1.48
 wall(-1.19,0,-1.19,lobby);wall(1.19,lobby,1.19,0)
 wall(half,0,half,-depth);wall(half,-depth,-half,-depth);wall(-half,-depth,-half,0)
 function finish(mat,cast){
   const mesh=new T.Mesh(new T.BufferGeometry(),mat)
   mesh.geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   mesh.geometry.setIndex([...indices]);mesh.geometry.computeVertexNormals()
   mesh.castShadow=cast;mesh.receiveShadow=true;group.add(mesh)
   positions.length=0;indices.length=0;uv.length=0
 }
 finish(surfaces.stone,true)
 // Follow local terrain instead of levelling the lot. Narrow the driveway
 // to the verified free strip between the existing trees and kerb furniture.
 function point(x,z){
   const elevation=height(site.x+nz*x+nx*z,site.z-nx*x+nz*z)
   return [x,elevation-site.y+.032,z]
 }
 for(let i=0;i<16;i++){
   const a=(i/8-1)*half,b=((i+1)/8-1)*half
   quad(point(a,1.2),point(b,1.2),point(b,0),point(a,0),b-a,1.2)
 }
 const drive=site.id==='dealer'||site.id==='service'?half:1.45
 for(let i=0;i<5;i++){
   const a=1.2+i*.60,b=a+.6
   const count=drive>2?16:2
   for(let j=0;j<count;j++){
     const u=drive*(j*2/count-1),v=u+drive*2/count
     quad(point(u,b),point(v,b),point(v,a),point(u,a),v-u,.60)
   }
 }
 finish(surfaces.concrete,false)
}


// Stock stays behind the glass and within the existing two-metre reveals.
// Reuse the single-draw traffic LOD and create the attendant only up close.
function displayVehicles(group){
 const stand=new T.Group()
 const car=createMarketModel('compact',0xe2e8f1,true)
 car.rotation.y=-Math.PI/2-.059
 car.position.set(-4.23,displayBase(-1)+.058,-1.054)
 car.userData.lights.y=.72
 car.userData.chassis.material.emissive.setHex(0x171b21)
 car.userData.chassis.castShadow=false
 stand.add(car)
 for(const side of [-1,1]){
   const sport=side<0
   const id=sport?1:bikes.findIndex(b=>b.type==='ترابية')
   const model=bike(id<0?0:id,sport?0xdf2218:0x2963df,0,0,{simple:true,rider:false})
   model.g.rotation.y=side*2.11
   model.g.position.set(4.23+side*1.57,displayBase(1)+.058,-1.412)
   model.g.traverse(m=>{
     if(m.isMesh){
       m.castShadow=false
       if(m.material.emissive)m.material.emissive.setHex(0x17120e)
     }
   })
   stand.add(model.g)
 }
 const staff=new Parts(),skin=0xaf7854,suit=0x23384a,hair=0x241e1c
 // Local coordinates relative to a seated sales representative's chair.
 staff.pad(0x13202c,[0,.98,-.169],.252,.352,.084,-.086)
 staff.pad(suit,[0,.98,0],.209,.355,.133,-.055,.6)
 staff.pipe(skin,[0,1.219,0],[0,1.399,.043],.064)
 staff.pad(skin,[0,1.432,.048],.103,.142,.109,0,.8)
 staff.pad(hair,[0,1.521,.025],.111,.075,.119,0,.73)
 staff.pad(hair,[0,1.433,-.027],.108,.118,.061)
 staff.pad(skin,[0,1.422,.155],.018,.027,.021,0,.75,8)
 staff.pipe(hair,[-.028,1.373,.148],[.026,1.373,.148],.004)
 for(const s of [-1,1]){
   staff.pipe(hair,[s*.026,1.45,.157],[s*.059,1.45,.145],.006)
   staff.pipe(hair,[s*.021,1.472,.153],[s*.067,1.467,.143],.005)
   staff.pipe(suit,[s*.165,1.232,0],[s*.263,1.105,.222],.09,.062)
   staff.pipe(suit,[s*.263,1.105,.222],[s*.174,1.137,.458],.062,.048)
   staff.pad(skin,[s*.162,1.133,.504],.052,.03,.073,0,.72,8)
   staff.pipe(0xefae49,[s*.081,1.308,.073],[0,1.121,.151],.008)
 }
 staff.pad(0xf8f2dd,[.128,1.225,.108],.046,.027,.011,0,.45,8)
 const rep=staff.finish(stand,'Sales desk',{emissive:0x170f0a})
 rep.position.set(-.23,0,-1.732)
 rep.castShadow=false
 group.add(stand)
 return stand
}

// Step the two plinths with the surveyed crossfall. A level storefront
// across the entire plot would put the western sill below the pavement.
function displayBase(side){return side<0?.78:.33}

// All bilingual signs, display cards and grade-following parking paint are
// packed into one atlas. Every surface stays inside the existing forecourt.
function marketSigns(group,site,height){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=512
 const c=canvas.getContext('2d'),gold='#ffca65',white='#f4f8fc',ink='#14212e'
 const [,title,en]=identity.dealer
 function bar(x,y,w,h,color=gold){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function type(text,x,y,size,w,color=white,rtl=false){
   c.fillStyle=color;c.direction=rtl?'rtl':'ltr';c.textAlign='center'
   c.font='bold '+size+'px '+(rtl?'Cairo,Arial':'"Barlow Condensed",Arial')+',sans-serif'
   c.fillText(text,x,y,w)
 }
 bar(0,0,1024,512,ink)
 for(let i=0;i<3;i++){
   c.save();c.translate(97+i*39,40);c.transform(1,0,-.44,1,0,0)
   bar(0,0,24,112,i===2?white:gold)
   c.restore()
 }
 type(title,598,98,77,741,white,true)
 type(en,598,161,54,587,gold)
 for(const side of [-1,1]){
   const car=side<0,x=car?256:768,u=car?640:896
   bar(x-206,215,412,3,'#526678')
   type(car?'سيارات':'دراجات وتجهيزات',x,293,64,428,white,true)
   type(car?'AUTO   /   NEW + USED':'MOTO   /   RIDER GEAR',x,351,39,428,gold)
   bar(u-120,392,240,112,white)
   bar(u-113,399,14,98)
   type(car?'CITY  •  01':'SPORT  •  02',u+8,438,39,183,ink)
   type(car?'سيارة مدمجة':'دراجة رياضية',u+8,486,32,183,ink,true)
 }
 type('الاستقبال',250,447,47,378,white,true)
 type('RECEPTION',250,495,37,364,gold)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const positions=[],uv=[],indices=[]
 function panel(points,px,py,w,h){
   const n=positions.length/3
   for(const p of points)positions.push(...p)
   const l=px/1024,r=(px+w)/1024,t=1-py/512,b=1-(py+h)/512
   uv.push(l,b,r,b,r,t,l,t)
   indices.push(n,n+1,n+2,n,n+2,n+3)
 }
 function sign(x,y,z,w,h,...rect){
   const a=w/2,b=h/2
   panel([[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]],...rect)
 }
 sign(0,3.82,.365,6.4,1.2,1,1,1022,190)
 sign(0,2.086,-2.197,1.65,.413,4,389,504,119)
 for(const s of [-1,1]){
   sign(s*5.105,3.82,.183,3.29,1.2,s<0?3:515,196,506,182)
   sign(s*2.273,displayBase(s)+.398,-.245,.458,.214,s<0?523:779,396,234,104)
 }
 // Offset slightly above the apron. Sample the same terrain function at
 // every painted vertex, subdividing long lines to avoid buried sections.
 function at(u,v){
   const y=height(site.x+site.nz*u+site.nx*v,site.z-site.nx*u+site.nz*v)
   return [u,y-site.y+.048,v]
 }
 function stripe(x,z,u,v,w=.067,amber=false){
   const d=Math.hypot(u-x,v-z),a=(v-z)*w/(2*d),b=(x-u)*w/(2*d)
   const count=Math.ceil(d/.52)
   for(let j=0;j<count;j++){
     const p=(u-x)/count,q=(v-z)/count,cx=x+p*j,cz=z+q*j
     panel([at(cx-a,cz-b),at(cx+p-a,cz+q-b),at(cx+p+a,cz+q+b),at(cx+a,cz+b)],amber?84:162,91,4,4)
   }
 }
 stripe(-6.91,1.49,-1.73,1.49)
 for(const x of [-6.91,-1.73])stripe(x,1.49,x,4.03)
 stripe(1.73,1.49,6.91,1.49)
 for(let j=0;j<5;j++){
   const x=1.73+1.17*j
   stripe(x,1.49,x+.49,4.03)
 }
 for(const z of [1.31,1.78,2.25])for(const s of [-1,1])stripe(s*.457,z+.242,0,z,.086,true)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 const label=new T.Mesh(geo,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,roughness:.5}))
 group.add(label)
 return label
}

function construct(site,height,surfaces,cube){
 const group=new T.Group()
 group.name='fictional-'+site.id
 group.position.set(site.x,site.y,site.z)
 group.rotation.y=Math.atan2(site.nx,site.nz)
 const {id,width,depth}=site,half=width/2
 const {metal,glass,doors,lamp}=surfaces
 const {piece,build}=assembly(group,cube)
 const member=(...args)=>piece(metal,...args)
 const light=(...args)=>piece(lamp,...args)
 const pane=(...args)=>piece(glass,...args)
 const accent=identity[id][0],ink=0x263034,trim=0xb9b6a9,cream=0xe9e6dd,bronze=0x966e4d
 const civic=id==='hospital'||id==='police'
 const upper=civic||id==='circuit'
 const canopy=id==='hospital'||id==='service'
 const roof=upper?8.3:id==='dealer'||id==='garage'?5.96:5.15
 const random=generator('forecourt-'+id)
 shell(site,height,group,surfaces,roof)

 // Roof deck, parapet coping, flashing and a pair of vented condensers.
 member(ink,0,roof-.45,-depth/2,width-.16,.16,depth-.16)
 for(const z of [-depth,0])member(cream,0,roof,z,width+.18,.12,.27)
 for(const side of [-1,1]){
   member(cream,side*half,roof,-depth/2,.27,.12,depth)
   const u=side*width*.22
   member(trim,u,roof+.04,-depth+.97,1.68,.81,1.04)
   for(let i=0;i<6;i++)member(ink,u,roof-.25+.11*i,-depth+.44,1.38,.048,.05)
   member(trim,side*(half-.16),roof/2-.25,.075,.096,roof+.5,.096)
   for(let i=1;i<roof;i+=1.75)member(ink,side*(half-.16),i,.08,.15,.065,.14)
 }
 if(id==='police'){
   member(trim,-2.2,roof+1.36,-1.8,.055,3.5,.055)
   for(let i=0;i<3;i++)member(trim,-2.2,roof+2.66-i*.27,-1.8,.42+i*.26,.028,.028)
   light(0xff6b43,-2.2,roof+3.13,-1.8,.08,.09,.08)
 }
 // Deep reveals with individual lintels, bronze casement dividers, external
 // louvres and returning side windows. Opaque reflective panes bound overdraw.
 function windowBay(u,v,w,h,side=0){
   const frame=(add,tint,du,dv,f,span,t,thick)=>{
     if(side)add(tint,side*(half+f),v+dv,u+du,thick,t,span)
     else add(tint,u+du,v+dv,f,span,t,thick)
   }
   frame(member,ink,0,0,.024,w+.13,h+.14,.08)
   frame(pane,random()>.48?0x6b8e9b:0x486876,0,0,.07,w,h,.032)
   const panels=Math.ceil(w/1.29)
   for(let j=0;j<=panels;j++)frame(member,ink,(j/panels-.5)*w,0,.112,.054,h+.12,.07)
   frame(member,ink,0,h/2-.37,.109,w,.043,.068)
   frame(member,cream,0,-h/2-.094,.09,w+.24,.108,.24)
   frame(member,trim,0,h/2+.09,.095,w+.26,.13,.28)
   if(v>4)for(let i=0;i<3;i++)frame(member,bronze,0,h/2-.052-i*.135,.16,w+.06,.051,.105)
 }
 for(const side of [-1,1]){
   for(let j=0;j<2;j++)windowBay(-depth*(.28+.42*j),2.2,depth*.25,1.55,side)
   if(upper){
     for(let j=0;j<2;j++)windowBay(-depth*(.28+.42*j),6.17,depth*.26,1.65,side)
   }
 }
 if(upper){
   const bays=width>10?5:3,span=(width-1.17)/bays
   for(let j=0;j<bays;j++)windowBay((j-bays/2+.5)*span,6.15,span-.47,1.65)
   member(ink,0,7.55,.18,width-.14,.14,.64)
   member(accent,0,7.58,.52,width-.14,.09,.043)
 }

 // Recessed service desk behind two working sliding leaves.
 if(id==='dealer'){
   member(0x172633,0,1.08,-2.32,2.4,3.72,.06)
   member(0x172633,0,2.09,-2.25,1.71,.472,.093)
   for(let j=-8;j<=8;j++)member(0x946343,j*.136,1.54,-2.28,.078,2.27,.047)
   member(0x1b2838,0,.5,-1.09,2.17,1.11,.57)
   member(0xc7b7a0,0,.043,-1.761,2.36,.065,1.18)
   light(0xffcf77,0,.963,-.796,2.115,.025,.016)
   member(ink,-.209,1.114,-1.223,.343,.021,.118)
   member(0x83969c,.44,1.287,-.995,.106,.032,.022)
 }else{
   member(ink,0,1.08,-1.47,2.4,3.72,.06)
   member(0xb6a991,0,1.8,-1.37,2.35,1.95,.14)
   member(accent,0,.5,-1.09,2.17,1.11,.57)
 }
 member(cream,0,1.06,-1.08,2.24,.087,.63)
 member(ink,.44,1.28,-1.04,.62,.37,.08)
 member(ink,.44,1.12,-1.07,.07,.2,.09)
 member(trim,0,-.02,-.63,2.4,.095,1.55)
 member(ink,0,2.77,.023,2.54,.26,.29)
 light(0xffefc7,0,2.56,-1.25,2,.043,.1)
 for(const side of [-1,1]){
   member(ink,side*1.22,1.18,.052,.124,3.14,.2)
   const leaf=(tint,x,y,z,w,h,d)=>piece(doors,tint,side*x,y,z,w,h,d,side*1.04)
   piece(surfaces.display,0x557685,side*.588,1.24,.063,1.16,2.72,.046,side*1.04)
   leaf(ink,.026,1.27,.093,.048,2.72,.052)
   leaf(ink,.588,.12,.1,1.16,.22,.044)
   leaf(cream,.58,1.29,.096,1.16,.062,.024)
   leaf(trim,.11,1.06,.123,.032,.48,.052)
 }

 // Purpose-specific ground floor bays. Roller shutters have narrow vision
 // lights. The delivery lockers and fuel consoles sit flush with the wall.
 const bayWidth=half-2.43
 for(const side of [-1,1]){
   const x=side*(half/2+.63)
   if(id==='dealer'){
     const base=displayBase(side)
     const top=2.71
     const h=top-base
     const centre=(top+base)/2
     // Window frame with a continuous, unobstructed vision panel.
     for(const edge of [-1,1]){
       member(ink,x+edge*bayWidth/2,centre,.069,.093,h,.154)
       member(ink,x+edge*bayWidth*.415,centre,.08,.038,h,.07)
       member(ink,x,centre+edge*h/2,.058,bayWidth+.09,.079,.13)
       member(cream,x+edge*(bayWidth/2+.02),centre,-1.06,.1,h,2.16)
       member(ink,x,centre+edge*h/2,-1.05,bayWidth,.114,2.11)
     }
     piece(surfaces.display,0x94bad2,x,centre,.04,bayWidth,h-.04,.018)
     member(ink,x,top-.23,.066,bayWidth,.044,.076)
     member(trim,x,base-.083,.087,bayWidth+.17,.102,.22)
     member(ink,x,(base-1)/2-.04,.054,bayWidth+.12,base+.91,.087)
     for(let i=-6;i<=6;i++)member(i%3?bronze:accent,x+i*bayWidth*.075,(base-1)/2-.11,.112,.055,base+.82,.056)
     member(0x243344,x,centre,-2.16,bayWidth+.13,h+.15,.13)
     member(ink,side*2.273,base+.398,-.268,.493,.252,.042)
     member(trim,side*2.273,base+.181,-.273,.042,.235,.049)
     member(ink,side*2.273,base+.071,-.273,.278,.027,.196)
     light(0xffcf77,x,top-.312,-1.984,bayWidth-.18,.022,.037)
     if(side>0)member(ink,x,centre,.076,.055,h,.085)
     for(let j=-6;j<=6;j++){
       member(j%3?0x363738:accent,x+j*.355,centre,-2.06,.155,h,.073)
     }
     for(const d of [-1.65,-.38]){
       light(0xffedcf,x,top-.075,d,bayWidth-.27,.035,.094)
     }
     light(0xffddb0,x,base+.013,-.079,bayWidth-.048,.032,.048)
   }else if(id==='garage'||id==='service'&&side<0){
     member(ink,x,1.31,.041,bayWidth+.26,3.12,.09)
     for(let j=0;j<16;j++){
       member(j===7?accent:0x939c9a,x,j*.202-.34,.095,bayWidth,.187,.064)
     }
     for(let j=-1;j<=1;j++)pane(0x30566a,x+j*bayWidth*.31,1.68,.14,bayWidth*.26,.29,.05)
   }else if(id==='parcel'&&side>0){
     member(ink,x,1.27,.04,bayWidth+.22,2.46,.1)
     for(let j=0;j<3;j++)for(let i=0;i<4;i++){
       const u=x+(j-1)*bayWidth/3,y=.42+i*.557
       member(i===1&&j===1?ink:(i+j)%3?accent:cream,u,y,.103,bayWidth/3-.024,.54,.04)
       light(0xb5f4cf,u+.19,y+.09,.13,.082,.042,.022)
     }
   }else if(id==='service'){
     member(ink,x,1.25,.036,bayWidth+.18,2.93,.09)
     for(const j of [-1,1]){
       const u=x+j*.94
       member(j<0?accent:cream,u,1.29,.088,1.16,2.26,.095)
       member(ink,u,1.77,.153,1,.67,.062)
       light(0x8ddbd5,u,1.77,.19,.68,.28,.023)
       for(let k=0;k<3;k++)member(ink,u-.29+k*.29,.8,.16,.11,.74,.095)
     }
   }else{
     windowBay(x,1.81,bayWidth,1.58)
     if(id==='circuit'){
       member(ink,x,.02,.084,bayWidth+.2,1.04,.12)
       for(let i=0;i<10;i++)member(i%3===0?accent:bronze,x-bayWidth*.45+i*bayWidth*.1,.08,.17,.067,.89,.06)
     }
   }
 }
 const overhang=canopy?2.68:id==='dealer'?1.57:1.12
 const span=canopy&&id==='hospital'?6.4:width-.35
 member(ink,0,3.01,overhang/2,span,.255,overhang+.1)
 member(accent,0,3.026,overhang+.06,span,.25,.052)
 member(trim,0,2.885,overhang/2,span-.17,.036,overhang-.15)
 for(let i=-1;i<=1;i++){
   light(0xffefd0,span*.32*i,2.856,overhang*.77,span*.18,.034,.092)
 }
 const signWidth=Math.min(6.4,width*.704)
 const signDepth=canopy?overhang-.118:.17
 member(ink,0,3.83,signDepth,signWidth+.14,1.35,.38)
 let label
 if(id==='dealer'){
   label=marketSigns(group,site,height)
   for(const side of [-1,1])member(ink,side*5.105,3.82,.078,3.43,1.35,.193)
   member(ink,0,4.951,.053,width-.525,.82,.136)
   for(let i=-17;i<=17;i++)member(0x455562,i*.389,4.95,.152,.052,.82,.088)
   light(0xffeac0,0,4.542,.197,width-.57,.027,.042)
 }else{
   const map=fascia(site)
   label=new T.Mesh(new T.PlaneGeometry(signWidth,1.2),new T.MeshStandardMaterial({
     map,roughness:.4,metalness:.05,emissive:0xffffff,emissiveMap:map}))
   label.position.set(0,3.82,signDepth+.195);group.add(label)
 }
 if(width>11&&id!=='dealer'){
   for(const side of [-1,1]){
     const panel=(width-signWidth)/2-.63
     const x=side*(half-panel/2-.41)
     member(ink,x,3.88,.078,panel,1.32,.18)
     for(let i=-4;i<=4;i++)member(i%2&&id==='circuit'?cream:accent,x+i*panel*.11,3.88,.221,panel*.054,1.31,.148)
   }
 }
 const move=build()
 let openness=0,showroom
 return {group,label,update(distance,night,reduceMotion,dt){
   if(id==='dealer'&&distance<46&&!showroom)showroom=displayVehicles(group)
   if(showroom)showroom.visible=distance<46
   label.material.emissiveIntensity=.18+.64*night
   const target=distance<2.68?1:0
   if(target===openness)return
   openness=reduceMotion?target:openness+Math.sign(target-openness)*Math.min(Math.abs(target-openness),dt*2.84)
   move(openness)
 }}
}

function materials(){
 const loader=new T.TextureLoader()
 const texture=(url,normal=false)=>{
   const t=loader.load(url)
   if(!normal)t.colorSpace=T.SRGBColorSpace
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=2
   return t
 }
 const stone=new T.MeshStandardMaterial({
   map:texture(new URL('./assets/masonry/stone.jpg',import.meta.url).href),
   normalMap:texture(new URL('./assets/masonry/stone-n.jpg',import.meta.url).href,true),
   normalScale:new T.Vector2(.56,.56),roughness:.82})
 const concrete=new T.MeshStandardMaterial({
   map:texture(new URL('./assets/masonry/concrete.jpg',import.meta.url).href),
   roughness:.89})

 // Smaller bays use the same view-dependent reflection probe as the
 // village shops. The eye vector is local to each pane, so turning past
 // the facade moves both the reflected street and the rooms behind it.
 const probe=texture(new URL('./assets/masonry/street.jpg',import.meta.url).href)
 const dusk={value:0}
 function glazing(transparent=false){
   const mat=new T.MeshStandardMaterial({roughness:.19,metalness:.26,envMapIntensity:.64,
     transparent,opacity:transparent?.22:1,depthWrite:!transparent})
   mat.customProgramCacheKey=()=>transparent?'displayGlass':'facilityGlass'
   mat.onBeforeCompile=shader=>{
     shader.uniforms.streetView={value:probe}
     shader.uniforms.afterDark=dusk
     shader.vertexShader=`
       varying vec3 eyeInBay;
       varying vec3 panePosition;
     `+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vec3 centre=instanceMatrix[3].xyz;
       vec3 eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-centre;
       vec3 point=mat3(instanceMatrix)*position;
       vec3 tangentX=vec3(normal.z,0.,-normal.x);
       float compression=min(1.,3.2/max(.1,max(instanceMatrix[0].x,instanceMatrix[2].z)));
       eyeInBay=vec3(dot(eye,tangentX)*compression,eye.y+1.57,dot(eye,normal));
       panePosition=vec3(dot(point,tangentX)*compression,point.y+1.57,.018);
     `)
     shader.fragmentShader=`
       uniform sampler2D streetView;
       uniform float afterDark;
       varying vec3 panePosition;
       ${roomRays}
     `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
       vec3 gaze=normalize(vViewPosition);
       vec3 ray=inverseTransformDirection(reflect(-gaze,normal),viewMatrix);
       vec3 reflection=texture2D(streetView,equirectUv(ray),.44).rgb;
       float edge=pow(1.-clamp(dot(normal,gaze),0.,1.),3.);
       totalEmissiveRadiance+=reflection*vec3(.76,.9,1.)*(1.-.89*afterDark)*(.48+edge);
       ${transparent?'diffuseColor.a+=edge*.47;':`
         float nearBay=1.-smoothstep(27.,50.,length(vViewPosition));
         if(nearBay>0.){
           totalEmissiveRadiance+=interiorRadiance(panePosition,eyeInBay,.78,afterDark)*nearBay;
         }
       `}
     `)
   }
   return mat
 }
 const glass=glazing()
 glass.addEventListener('dispose',()=>probe.dispose())
 glass.userData.dusk=dusk

 return {stone,concrete,
   metal:new T.MeshStandardMaterial({roughness:.53,metalness:.22}),
   glass,display:glazing(true),
   doors:new T.MeshStandardMaterial({roughness:.21,metalness:.43}),
   lamp:new T.MeshBasicMaterial()}
}

export function facilityArchitecture(scene,height){
 const models=new Map()
 const cube=new T.BoxGeometry()
 let surfaces,last
 return {
   update(places,p,{graphics=1,hour=12,reduceMotion=false}={}){
     const radius=graphics>1?295:195
     const now=performance.now(),dt=Math.min(.1,(now-(last??now))/1000)
     last=now
     const night=T.MathUtils.smoothstep(Math.abs(hour-12),4.7,6.6)
     for(const site of places){
       const d=Math.hypot(site.x-p.x,site.z-p.z)
       let model=models.get(site)
       if(d>=radius){if(model)model.group.visible=false;continue}
       if(!model){
         surfaces??=materials()
         model=construct(site,height,surfaces,cube)
         models.set(site,model);scene.add(model.group)
       }
       model.group.visible=true
       model.update(d,night,reduceMotion,dt)
     }
     if(surfaces){
       surfaces.glass.userData.dusk.value=night
       surfaces.doors.emissive.setHex(0xffd29a).multiplyScalar(.13*night)
       surfaces.lamp.color.setScalar(.82+night*1.05)
     }
   },
   dispose(){
     for(const {group,label} of models.values()){
       group.removeFromParent()
       label.material.map.dispose();label.material.dispose()
       group.traverse(m=>{
         if(m.isInstancedMesh)m.dispose()
         else if(m.isMesh){m.geometry.dispose();if(m!==label)m.material.dispose()}
       })
     }
     for(const material of Object.values(surfaces||{})){
       material.map?.dispose();material.normalMap?.dispose();material.dispose()
     }
     cube.dispose();models.clear()
   }
 }
}
