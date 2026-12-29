import * as T from 'three'
import {marketAtlas,palette,panelRects} from './shopArt.js'
import {shopPlans,shopObstacle} from './shopSites.js'
import {generator} from './habitatIndex.js'
import {pizzaHouse,renderGrey} from './pizzaHouse.js'
import {pianoHouse,pianoStone} from './pianoHouse.js'
import {shopGlass} from './shopGlass.js'
import {projectingBlade,shopRamp,shopStreetDetails} from './shopStreetDetails.js'
export {shopPlans}

// Positions and shop interiors are illustrative. Only publish a display for
// a named site, never use arbitrary residential walls to fill a quota.
export function createShops(scene,geo,height,habitat,net){
 const places=shopPlans(geo,habitat,net),group=new T.Group(),map=marketAtlas(places)
 habitat.setShops?.(places)
 const metal=new T.MeshStandardMaterial({metalness:.17,roughness:.62})
 // Shade the porch in shop-local coordinates. The same instanced draw
 // includes the canopy lights, the paving, chairs and display stands.
 const power={value:0},wet={value:0}
 metal.onBeforeCompile=shader=>{
   shader.uniforms.porchPower=power
   shader.uniforms.porchWet=wet
   shader.vertexShader=`
     attribute vec4 fixture;
     attribute vec4 rampEnds;
     varying vec3 inPorch;
     varying vec4 lightsAt;
   `+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(rampEnds.z>0.){
       // All apron strips meet their neighbour at both corners even on
       // a steep crossfall. The back edge remains flush with the sill.
       vec2 graded=mix(rampEnds.xz,rampEnds.yw,position.x+.5);
       transformed.y+=(position.z+.5)*graded.x/instanceMatrix[1][1];
       transformed.z+=(position.z+.5)*(graded.y/instanceMatrix[2][2]-1.);
     }
     inPorch=(instanceMatrix*vec4(transformed,1.)).xyz;
     lightsAt=fixture;
   `)
   shader.fragmentShader=`
     varying vec3 inPorch;
     varying vec4 lightsAt;
     uniform float porchPower;
     uniform float porchWet;
     float speckle(vec2 uv){
       vec3 p=fract(vec3(uv.xyx)*.1031);
       p+=dot(p,p.yzx+33.33);
       return fract((p.x+p.y)*p.z);
     }
     float underLamp(vec3 offset){
       float d2=dot(offset,offset);
       return smoothstep(.3,1.,-offset.y*inversesqrt(.002+d2))/(1.+.32*d2);
     }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float wetStone=0.;
     if(lightsAt.w<-2.5){
       // Courses wrap around the cafe's rounded bays. Fade mortar out at
       // distance to avoid shimmering at a low mobile render resolution.
       vec2 wall=vec2(inPorch.x+inPorch.z,inPorch.y);
       vec2 uv=wall*vec2(1.42,3.54);
       vec2 aa=max(fwidth(uv),vec2(.002));
       uv.x+=mod(floor(uv.y),2.)*.5;
       vec2 seam=smoothstep(vec2(.0),vec2(.009,.023)+aa*.4,abs(fract(uv+.5)-.5));
       float footprint=max(aa.x,aa.y);
       float block=speckle(floor(uv));
       float stone=.826+.17*block;
       stone*=mix(.65,1.,mix(min(seam.x,seam.y),1.,smoothstep(.065,.55,footprint)));
       // Pitted faces and runoff below the projecting cornice and sills.
       // Filter the high frequencies before they become sub-pixel.
       float chip=speckle(floor(wall*vec2(48.,76.)))-.5;
       stone+=chip*.21*(1.-smoothstep(.018,.061,footprint));
       float below=min(abs(wall.y-9.62),min(abs(wall.y-7.34),abs(wall.y-4.15)));
       float leak=speckle(floor(wall*vec2(10.,.25)));
       stone*=1.-(.17+.08*porchWet)*leak*(1.-smoothstep(.0,.76,below))*(1.-smoothstep(.08,.25,footprint));
       stone*=.63+.37*smoothstep(.0,2.1,inPorch.y);
       diffuseColor.rgb*=stone*(1.-.09*porchWet)*mix(vec3(.982,.956,.91),vec3(1.),block);
     }else if(lightsAt.w<-1.5){
       vec2 uv=vec2(inPorch.x+inPorch.z,inPorch.y);
       vec2 t=uv*1.46;
       vec2 f=fract(t);
       f=f*f*(3.-2.*f);
       vec2 i=floor(t);
       float cloud=mix(mix(speckle(i),speckle(i+vec2(1,0)),f.x),
         mix(speckle(i+vec2(0,1)),speckle(i+1.),f.x),f.y);
       float grain=speckle(floor(uv*83.))-.5;
       float drip=speckle(floor(uv*vec2(13.,.27)))-.5;
       float streak=1.-smoothstep(0.,1.65,abs(uv.y-3.4));
       float rim=smoothstep(.03,.52,inPorch.y);
       diffuseColor.rgb*=(.74+.33*cloud+grain*.18+.1*streak*drip)*(.67+.33*rim);
       diffuseColor.rgb*=1.-.22*porchWet;
     }else if(lightsAt.w<-.5){
       vec2 coords=inPorch.xz/vec2(.62,.34);
       float aa=max(length(fwidth(coords)),.002);
       coords.x+=.5*mod(floor(coords.y),2.);
       vec2 frac=abs(fract(coords)-.5);
       float edge=1.-smoothstep(.0,.009+aa*.48,.5-max(frac.x,frac.y));
       float stone=.77+.22*speckle(floor(coords));
       stone+=(speckle(floor(inPorch.xz*112.))-.5)*.13*(1.-smoothstep(.018,.085,aa));
       float ao=.27+.73*smoothstep(.12,2.7,inPorch.z);
       float exposure=smoothstep(.72,1.28,inPorch.z/lightsAt.z*.56);
       wetStone=porchWet*exposure*(.62+.38*speckle(floor(coords)+3.7));
       stone*=1.-.39*wetStone;
       ao*=.67+.33*smoothstep(.19,.83,max(abs(inPorch.z-.89),abs(abs(inPorch.x)-lightsAt.x*1.58)));
       vec2 ground=vec2(abs(inPorch.x)-lightsAt.x*1.6,inPorch.z-.8);
       ao*=1.-.59*exp(-dot(ground,ground*vec2(1.,9.)));
       ao*=.64+.36*smoothstep(.0,.29,abs(inPorch.z-1.49));
       // Coarse, rubbed aggregate at each entry and a border of darker
       // half tiles where the paved approach meets the packed earth.
       float edgeRow=abs(inPorch.x)-lightsAt.x*2.807;
       stone*=1.-.36*smoothstep(-aa*.28,.012+aa*.28,edgeRow);
       diffuseColor.rgb*=stone*ao*(1.-edge*.56*(1.-smoothstep(.012,.15,aa)));
     }else{
       diffuseColor.rgb*=.68+.32*smoothstep(.0,.165,inPorch.y);
       diffuseColor.rgb*=.77+.23*smoothstep(.13,1.37,inPorch.z);
     }
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=mix(roughnessFactor,.111,wetStone);
     if(lightsAt.w<-2.5)roughnessFactor=.89-.22*porchWet;
   `).replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     if(lightsAt.w<-2.5)metalnessFactor=0.;
   `).replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     if(lightsAt.y>0.){
       float light=underLamp(inPorch-lightsAt.xyz)+underLamp(inPorch-lightsAt.xyz*vec3(-1.,1.,1.));
       totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.712,.44)*porchPower*(max(0.,lightsAt.w)*3.1+.87*light);
     }
   `)
 }
 metal.customProgramCacheKey=()=>'shop-porch-v4'
 const sign=new T.MeshStandardMaterial({map,metalness:.08,roughness:.46,emissiveMap:map,emissive:0xffffff})
 const pane=shopGlass(map,power)
 const cube=new T.BoxGeometry(),sphere=new T.IcosahedronGeometry(1,0),round=new T.CylinderGeometry(1,1,1,16)
 const helper=new T.Object3D(),tone=new T.Color(),bundles=[]
 const slate='#22292a',aluminium='#aaa9a0',ivory='#ebe4ce'
 places.forEach((site,i)=>{
   const {x,z,nx,nz,width:w,trade,setback,standalone}=site
   const [tint,,accent]=palette[trade],grocery=trade==='bakery',wash=trade==='wash'
   const piano=trade==='piano',pizza=trade==='pizza',cafe=piano||trade==='liwan'
   const {fascia,panel,window,blade}=panelRects(i)
   const floor=(u,d)=>height(x+u*nz+d*nx,z-u*nx+d*nz)
   const landing=site.landing??(wash?.19:1.56)
   const high=Math.max(...[-.5,0,.5].map(k=>Math.max(floor(k*w,0),floor(k*w,landing))))
   const base=high+(wash?.17:.064)
   site.sill=base-height(x,z)
   const part=new T.Group()
   part.name=site.id;part.position.set(x,base,z);part.rotation.y=Math.atan2(nx,nz)
   bundles.push(part);group.add(part)
   const labels=[],glass=[],boxes=[],fruit=[],discs=[],grades=new Map()
   function box(color,u,y,d,width,h,l,tilt=0,roll=0,yaw=0){
     helper.position.set(u,y,d);helper.scale.set(width,h,l)
     helper.rotation.set(tilt,yaw,roll);helper.updateMatrix()
     boxes.push([helper.matrix.clone(),color])
   }
   function disc(color,u,y,d,r,h,tilt=0,roll=0){
     helper.position.set(u,y,d);helper.scale.set(r,h,r)
     helper.rotation.set(tilt,0,roll);helper.updateMatrix()
     discs.push([helper.matrix.clone(),color])
   }
   function bud(color,u,y,d,r,h,roll=0){
     helper.position.set(u,y,d);helper.scale.set(r,h,r)
     helper.rotation.set(.18,0,roll);helper.updateMatrix()
     fruit.push([helper.matrix.clone(),color])
   }
   function quad(batch,u,y,d,width,h,region,tilt=0,side=0){
     batch.push([u,y,d,width,h,...region,tilt,side])
   }
   // Keep both the stands and the shop house above the lowest measured corner.
   const bottom=standalone?Math.min(-.545,...[-.5,0,.5].flatMap(k=>
     [0,-2.05,-(site.depth??4.1)].map(d=>floor(k*w,d)-base-.12))):0
   if(standalone&&!pizza&&!piano){
     box('#ccbea2',0,1.658,-2.05,w+.3,3.574,4.1)
     box('#786e61',0,(bottom-.1)/2,-2.05,w+.322,-.1-bottom,4.104)
     for(let j=0;j<22;j++)box('#b6b7af',w*((j+.5)/22-.5),3.52,-1.87,w/22+.005,.095,4.93)
     box(slate,0,3.43,-1.85,w+.55,.13,5)
     for(const s of [-1,1])box('#afa28a',s*(w/2+.1),1.58,0,.24,3.47,.32)
   }
   // Door sill and display stock sit level. Individual paving strips meet
   // the sloping verge, including streets with a strong transverse slope.
   const paving=boxes.length
   if(!wash){
     box('#948a79',0,-.524,landing/2,w+.12,1.044,landing)
     box('#c6bdab',0,-.046,landing/2,w+.13,.092,landing)
     const ramp=shopRamp(site,net,floor,base,landing)
     for(const {u,tile,run,ends} of ramp){
       grades.set(boxes.length,ends)
       box('#b9b0a1',u,-.44,landing+.5*run,tile,.88,run)
     }
   }
   const endPaving=boxes.length
   const depth=wash?.07:Math.min(grocery?2.14:pizza?1.15:1.83,setback)
   const boardHeight=grocery?.86:.72,y=grocery?3.18:2.87
   const top=y+.5*boardHeight
   const bottomAt=u=>wash?floor(u,.135)+.135-base:0
   if(piano){
     pianoHouse({box,disc,bud,fascia,panel,window,bottom,w,depth:site.depth,ground:(u,d)=>floor(u,d)-base,
       label:(...args)=>quad(labels,...args),glaze:(...args)=>quad(glass,...args)})
   }else if(pizza){
     pizzaHouse({box,disc,bud,canvas:map.image,fascia,window,bottom,
       label:(...args)=>quad(labels,...args),glaze:(...args)=>quad(glass,...args)})
   }else{
     const skin=wash?.045:.18
     if(!wash)box(slate,0,1.24,skin*.43,w,2.66,skin*.91)
     quad(glass,0,1.25,skin,w-.06,2.49,window)
     for(const side of [-1,1]){
       const lift=bottomAt(side*w*.5)
       box(wash?'#457c91':cafe?tint:ivory,side*(w/2-.04),1.25+.5*lift,skin,.138,2.7-lift,wash?.07:.21)
       if(!wash){
         const center=side*w*(grocery?.245:cafe?.274:.23)
         const span=w*(grocery?.48:cafe?.386:.436)
         for(const y of [.039,2.19])box(slate,center,y,skin+.05,span,.07,.073)
         for(const at of [-.49,-.25,0,.25,.49]){
           const u=center+at*span
           box('#233032',u,1.15,skin+.04,.045,2.24,.063)
           if(at===0&&!cafe)for(const k of [-1,1])box(aluminium,u+.106*k,1.05,skin+.097,.021,.42,.054)
         }
         if(grocery){
           quad(labels,center,2.36,.27,span,.732,panel)
           for(let j=0;j<7;j++)box('#4b4b48',center,1.98-j*.039,.25,span,.033,.045)
         }else if(cafe){
           const door=side*.039*w
           box('#29231c',door,2.248,.252,.079*w,.108,.121)
           box('#25241f',side*.021,1.113,.245,.033,2.221,.087)
           box('#282623',door,.073,.25,.079*w,.116,.082)
           box(accent,side*.108,1.109,.316,.036,.587,.044)
           for(const y of [.886,1.322])box('#6d685a',side*.108,y,.274,.033,.025,.078)
           box(tint,center,.226,.264,span,.386,.079)
           for(const y of [.406,2.194])box(accent,center,y,.31,span,.026,.024)
           const end=side*w*.466
           for(let j=0;j<4;j++)box(j%2?tint:accent,end+j*side*.059,1.26,.319,.043,2.51,.095)
         }else{
           box(accent,center,.36,.244,span,.18,.06)
           box(aluminium,center,1.8,.245,span,.023,.03)
         }
       }
     }
     box(tint,0,y,depth-.03,w+.03,boardHeight,.08)
     quad(labels,0,y,depth+.018,w,boardHeight-.014,fascia)
     box(slate,0,top,depth-.059,w+.053,.044,.14)
     if(!wash){
       const underside=y-boardHeight/2
       box('#dfddd0',0,underside-.04,depth/2,w+.05,.068,depth+.09)
       for(const f of [-.489,-.192,.18,.49]){
         const u=w*f
         box(aluminium,u,underside-.051,depth*.51,.073,.11,depth)
         if(!cafe)box(aluminium,u,underside-.39,depth*.347,.062,.061,depth*.65,-.57)
         if(Math.abs(f)>.4){
           box(ivory,u,underside/2,.29,.094,underside,.093)
           box(slate,u,underside-.136,depth*.73,.29,.064,.265)
         }
       }
       for(const side of [-1,1]){
         const u=w*.49*side
         box(cafe?tint:'#cfcebd',u,y,depth/2,.058,boardHeight,depth)
         box('#fff0c8',u*.45,underside-.12,depth*.56,1.12,.034,.17)
       }
     }
     if(standalone){
       // The side elevations are visible up and down the street. Inset
       // illuminated name boards above bands of ventilated cedar cladding.
       const plank=generator(site.id+'slats')
       for(const s of [-1,1]){
         const u=s*(w*.5+.163)
         box(slate,u,1.601,-1.984,.043,3.241,4.09)
         for(let j=0;j<32;j++){
           const tone=plank()
           box(tone>.72?'#855533':tone>.34?'#79543d':'#80563d',u+s*.044,1.682,-4.008+(j+.5)*.127,
             .064,3.054,.114)
         }
         box(slate,u+s*.076,.166,-1.984,.132,.342,4.12)
         box(tint,u+s*.099,2.113,-2.05,.128,.655,3.84)
         quad(labels,u+s*.166,2.113,-2.05,3.735,.542,fascia,0,s)
         for(const d of [-3.36,-.74]){
           box(slate,u+s*.178,2.635,d,.365,.043,.176)
           box('#fff0c8',u+s*.308,2.594,d,.092,.037,.168)
         }
       }
     }
     if(trade==='produce'){
       const inks=['#d7552d','#e5aa32','#8ea333','#5e894b','#cf3b28','#dcaf57']
       const rand=generator('sandala-produce')
       for(const s of [-1,1])for(let row=0;row<3;row++){
         const y=.43+.254*row,d=1.29-row*.34
         box(slate,s*3.02,y/2,d,2.37,y,.29)
         for(let j=0;j<3;j++){
           const u=s*(2.28+j*.75)
           box('#735130',u,y,d,.712,.14,.39)
           box('#b08b55',u,y+.021,d+.19,.725,.065,.06)
           for(let k=0;k<15;k++){
             helper.position.set(u-.256+.13*(k%5)+rand()*.022,y+.1+rand()*.05,d-.13+Math.floor(k/5)*.116)
             helper.scale.setScalar(.08);helper.rotation.set(rand(),rand(),rand());helper.updateMatrix()
             fruit.push([helper.matrix.clone(),inks[(j+row+(s>0?2:0))%inks.length]])
           }
         }
       }
     }else if(grocery||trade==='market'){
       // Pallets of wrapped bottles, a chest freezer and stacked open crates.
       if(!grocery){
         const u=-w*.346
         box('#263836',u,1.02,.791,1.232,2.038,.766)
         box('#b5c3bc',u,1.937,.791,1.28,.102,.81)
         box('#182623',u,1.092,1.178,1.152,1.61,.023)
         for(let i=0;i<3;i++){
           const y=.568+.522*i
           quad(labels,u,y,1.193,1.087,.501,[panel[0]+i*128,panel[1],128,128])
           box(aluminium,u,y-.252,1.22,1.147,.024,.068)
         }
         for(const side of [-1,1]){
           box('#486965',u+side*.554,1.105,1.219,.044,1.595,.083)
           box('#fff0c8',u+side*.527,1.105,1.245,.017,1.552,.021)
           box(aluminium,u+side*.046,1.025,1.256,.022,.466,.049)
         }
         box('#1f312f',u,1.108,1.235,.032,1.598,.094)
         for(let j=0;j<4;j++)box('#0d1917',u,.096+j*.04,1.195,1.073,.019,.045)
       }else for(let j=0;j<3;j++)for(let k=0;k<2;k++){
         const u=-w*.326+.69*k
         box('#674e32',u,.067,.86,.675,.11,.93)
         box(j===1?'#60799a':'#6b8199',u,.25+j*.305,.86,.64,.291,.76)
         for(let a=0;a<7;a++){
           box('#89a5bd',u-.254+a*.084,.253+j*.305,1.243,.066,.25,.046)
           box('#324f7a',u-.254+a*.084,.265+j*.305,1.271,.069,.074,.009)
         }
         box('#cdcac2',u,.106+j*.305,.86,.653,.029,.797)
       }
       const u=w*.33
       box('#dde2dc',u,.52,.755,1.49,.97,.798)
       box('#5b88a2',u,.51,1.158,1.36,.673,.02)
       box('#f6f9ef',u,1.04,.76,1.54,.09,.829)
       for(let j=0;j<3;j++)for(let k=0;k<3;k++)
         box('#bdd7de',u+(j-1)*.412,.495,1.174,.283,.025,.014,0,k*Math.PI/3)
       for(const k of [-1,1]){
         box('#a7bdbe',u+k*.357,1.091,.752,.698,.019,.735)
         box('#49616b',u+k*.071,1.12,.752,.039,.054,.27)
       }
       for(let j=0;j<3;j++){
         const a=u+1.046
         box('#355072',a,.127+.222*j,.86,.476,.21,.63)
         for(let v=0;v<4;v++)box('#182d48',a-.15+.098*v,.127+.222*j,1.182,.065,.105,.01)
       }
     }else if(trade==='deli'){
       // Shallow recessed cold case against the north-side wall.
       box('#c8c4af',w*.33,.59,.488,1.97,1.08,.423)
       box('#373e43',w*.33,.91,.695,1.89,.38,.025)
       quad(labels,w*.33,.916,.711,1.846,.337,panel)
       for(const k of [-1,1])box(aluminium,w*.33+k*.304,.914,.721,.019,.369,.043)
       for(let j=0;j<12;j++)box('#747372',w*.33,.2+j*.027,.707,1.89,.009,.018)
     }else if(cafe){
       const wood='#995f3d',frame='#352923'
       // Mullions, outdoor pendant lights and independent shop trims.
       const gold=accent
       const pitch=w*.193
       for(const side of [-1,1]){
         for(const ix of [-.5,.5]){
           const u=side*w*.274+ix*pitch
           const radius=pitch*.49
           for(let i=0;i<16;i++){
             const a=(i+.5)*Math.PI/16
             box(gold,u+radius*Math.cos(a),1.395+radius*Math.sin(a),.331,
               .057,.202*radius,.072,0,a)
           }
           for(const k of [-1,1])box(gold,u+radius*k,.9,.331,.049,1.017,.073)
         }
         const edge=side*(w*.5-.117)
         for(let i=0;i<5;i++)box(i%2?frame:wood,edge-side*.052*i,1.266,.421,.044,2.525,.085)
         box(gold,edge-side*.105,.145,.422,.295,.285,.154)
         box(gold,edge-side*.105,2.35,.422,.295,.065,.154)
       }
       for(let i=-3;i<=3;i++){
         const x=i*w*.145,z=depth*.841
         const y=2.142+Math.abs(i%2)*.087
         disc(frame,x,(2.467+y)/2,z,.011,2.467-y)
         disc(gold,x,y+.032,z,.04,.066)
         bud('#fdd78f',x,y-.054,z,.09,.115)
         for(const k of [-1,1])disc(gold,x,y-.045+k*.076,z,.086,.028)
         for(let j=0;j<6;j++)box(gold,x+.087*Math.cos(j*1.047),y-.042,z+.087*Math.sin(j*1.047),.013,.169,.013)
       }
       // Planters inside the existing furniture bands. Each stem follows
       // a different arc with clustered elliptical leaves and flowers.
       const foliage=generator(site.id+'terrace')
       for(const s of [-1,1]){
         const edge=s*w*.465,z=1.219
         disc('#98513a',edge,.226,z,.199,.442)
         disc('#bd7350',edge,.427,z,.222,.075)
         disc('#382824',edge,.467,z,.198,.018)
         for(let j=0;j<33;j++){
           const a=j*2.39996,h=foliage()*.53+.27,r=(.84-h)*.45+.058
           const dx=Math.sin(a),x=edge+dx*r,d=z+Math.cos(a)*r
           bud(['#294331','#637331','#3f612e','#819745'][j%4],x,.378+h*.77,d,.079,.237,-dx*r*2.6)
           if(j%4===0)bud('#e9d3b7',x,.584+h*.77,d,.043,.057)
         }
       }
       // Keep furniture in the two outer setback bands already reserved by
       // the collision index. The centre remains open to the footpath.
       const u=w*.305
       box('#39322b',0,.012,.575,w*.145,.023,.582)
       for(let j=0;j<5;j++)box('#584c38',0,.025,.359+.1*j,w*.139,.006,.014)
       for(const s of [-1,1]){
         box(wood,u,.49,.87+s*.139,.666,.976,.061,-s*.229)
         for(const k of [-1,1])box(frame,u+k*.292,.491,.87+s*.139,.062,1.007,.083,-s*.229)
       }
       quad(labels,u,.525,1.042,.507,.71,[panel[0],panel[1],128,128],-.229)
       box(accent,u,.992,.87,.729,.051,.174)
       // Two cafe tables, brass edge or timber trim, paired seats and cups.
       for(const [x,d] of [[-w*.354,.845],[w*.402,.876]]){
         disc(frame,x,.028,d,.223,.056)
         disc(frame,x,.371,d,.046,.695)
         disc(frame,x,.713,d,.353,.049)
         disc(wood,x,.754,d,.342,.036)
         for(const k of [-1,1]){
           disc('#dcd5be',x+k*.133,.78,d,.089,.015)
           disc('#fff3db',x+k*.133,.832,d,.051,.091)
           disc('#523429',x+k*.133,.879,d,.043,.005)
           disc('#fff3db',x+k*.197,.836,d,.025,.021,Math.PI/2)
         }
         for(const side of [-1,1]){
           if(x>0&&side<0)continue
           const a=x+side*.563
           for(const f of [-1,1])for(const k of [-1,1])
             box(frame,a+f*.159,.214,d+k*.17,.04,.424,.04)
           box(wood,a,.441,d,.415,.057,.438)
           box('#376652',a,.477,d,.401,.067,.425)
           box(wood,a+side*.187,.694,d,.052,.503,.433,0,-side*.12)
         }
       }
     }else{
       for(const a of [-.497,.497])box('#658487',w*a,1.25,.079,.145,2.5,.034)
       for(let j=0;j<6;j++)box('#777b78',0,2.48-j*.022,.091,w-.2,.015,.042)
     }
     projectingBlade(site,box,(u,y,d,size,side)=>quad(labels,u,y,d,size,size,blade,0,side),depth,top)
   }
   const extrasAt=[boxes.length,fruit.length,discs.length]
   if(!pizza&&!piano)shopStreetDetails(site,{box,disc},depth,top)
   for(const [data,material] of [[labels,sign],[glass,pane]]){
     const pos=[],uv=[],idx=[],size=[]
     for(const [u,y,d,width,h,a,t,W,H,tilt,side] of data){
       const n=pos.length/3
       for(const [l,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
         const lift=material===pane?bottomAt(u+l*width*.5):0
         if(side)pos.push(u,y+v*h*.5,d-side*l*width*.5)
         else pos.push(u+l*width*.5,y+v*h*.5*Math.cos(tilt)+(v<0?lift:0),d+v*h*.5*Math.sin(tilt))
         size.push(width,h-lift,wash?0:1)
         uv.push((a+(l>0?W-3:3))/2048,1-(t+(v<0?H-3:3))/2048)
       }
       idx.push(n,n+1,n+2,n,n+2,n+3)
     }
     const geom=new T.BufferGeometry()
     geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     if(material===pane)geom.setAttribute('baySize',new T.Float32BufferAttribute(size,3))
     geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(idx);geom.computeVertexNormals()
     const mesh=new T.Mesh(geom,material);mesh.receiveShadow=true;part.add(mesh)
   }
   for(const [items,geom,medium] of [[boxes,cube,extrasAt[0]],[fruit,sphere,extrasAt[1]],[discs,round,extrasAt[2]]]){
     if(!items.length)continue
     const batch=geom.clone(),fixture=[]
     items.forEach(([,ink],j)=>{
       const apron=geom===cube&&j>=paving&&j<endPaving
       fixture.push(w*.49*.45,wash?0:y-boardHeight/2-.12,depth*.56,
         apron?-1:ink===renderGrey?-2:ink===pianoStone?-3:ink==='#fff0c8'||ink==='#fdd78f'?1:0)
     })
     batch.setAttribute('fixture',new T.InstancedBufferAttribute(new Float32Array(fixture),4))
     const ramps=new Float32Array(items.length*4)
     if(geom===cube)for(const [ix,ends] of grades)ramps.set(ends,4*ix)
     batch.setAttribute('rampEnds',new T.InstancedBufferAttribute(ramps,4))
     const inst=new T.InstancedMesh(batch,metal,items.length)
     inst.userData.max=items.length;inst.userData.medium=medium
     items.forEach(([m,c],j)=>{inst.setMatrixAt(j,m);inst.setColorAt(j,tone.set(c))})
     // A shop may first enter range at medium detail, with all roof
     // cylinders still hidden. Establish bounds before changing the count.
     inst.computeBoundingSphere()
     inst.receiveShadow=true;inst.castShadow=geom===cube;part.add(inst)
   }
 })
 group.name='Village storefronts';scene.add(group)
 function update(p,options){
   const range=options.graphics===0?132:235
   bundles.forEach((b,i)=>{
     const d2=(p.x-places[i].x)**2+(p.z-places[i].z)**2
     b.visible=d2<range*range
     if(!b.visible)return
     const near=d2<(options.graphics===0?45:78)**2
     // The limestone silhouette remains visible down the street. Avoid
     // uploading the full window atlas for an unreadable, distant sign.
     for(const mesh of b.children){
       if(mesh.isInstancedMesh)mesh.count=near?mesh.userData.max:mesh.userData.medium
       else mesh.visible=d2<(options.graphics===0?74:110)**2
     }
   })
   const night=1-T.MathUtils.smoothstep(options.sun?.y??Math.sin(((options.hour??12)-6)*Math.PI/12),-.1,.24)
   power.value=night
   wet.value=options.weather==='rain'?1:0
   sign.emissiveIntensity=.21+night*.63
   pane.roughness=options.weather==='rain'?.115:.22
 }
 return {places,update,blocked:(x,z,r)=>shopObstacle(places,x,z,r),dispose(){
   group.removeFromParent()
   for(const b of bundles)for(const m of b.children){
     if(m.isInstancedMesh)m.dispose()
     m.geometry.dispose()
   }
   for(const resource of [cube,sphere,round,metal,pane,sign,map])resource.dispose()
 }}
}
