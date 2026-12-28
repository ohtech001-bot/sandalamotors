import * as T from 'three'
import {marketAtlas,palette,panelRects} from './shopArt.js'
import {shopPlans,shopObstacle} from './shopSites.js'
import {generator} from './habitatIndex.js'
export {shopPlans}

// Positions and shop interiors are illustrative. Only publish a display for
// a named site, never use arbitrary residential walls to fill a quota.
export function createShops(scene,geo,height,habitat,net){
 const places=shopPlans(geo,habitat,net),group=new T.Group(),map=marketAtlas(places)
 habitat.setShops?.(places)
 const metal=new T.MeshStandardMaterial({metalness:.17,roughness:.62})
 // Shade the porch in shop-local coordinates. The same instanced draw
 // includes the canopy lights, the paving, chairs and display stands.
 const power={value:0}
 metal.onBeforeCompile=shader=>{
   shader.uniforms.porchPower=power
   shader.vertexShader=`
     attribute vec4 fixture;
     varying vec3 inPorch;
     varying vec4 lightsAt;
   `+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     inPorch=(instanceMatrix*vec4(position,1.)).xyz;
     lightsAt=fixture;
   `)
   shader.fragmentShader=`
     varying vec3 inPorch;
     varying vec4 lightsAt;
     uniform float porchPower;
     float underLamp(vec3 offset){
       float d2=dot(offset,offset);
       return smoothstep(.3,1.,-offset.y*inversesqrt(.002+d2))/(1.+.32*d2);
     }
   `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     if(lightsAt.y>0.){
       float light=underLamp(inPorch-lightsAt.xyz)+underLamp(inPorch-lightsAt.xyz*vec3(-1.,1.,1.));
       totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.712,.44)*porchPower*(lightsAt.w*3.1+.87*light);
     }
   `)
 }
 metal.customProgramCacheKey=()=>'shop-porch-v1'
 const sign=new T.MeshStandardMaterial({map,metalness:.08,roughness:.46,emissiveMap:map,emissive:0xffffff})
 const pane=new T.MeshStandardMaterial({map,metalness:.14,roughness:.22,envMapIntensity:.72,emissiveMap:map,emissive:0xffe4c3})
 const cube=new T.BoxGeometry(),sphere=new T.IcosahedronGeometry(1,0)
 const helper=new T.Object3D(),tone=new T.Color(),bundles=[]
 const slate='#22292a',aluminium='#aaa9a0',ivory='#ebe4ce'
 places.forEach((site,i)=>{
   const {x,z,nx,nz,width:w,trade,clearance,setback,standalone}=site
   const [tint,,accent]=palette[trade],grocery=trade==='bakery',wash=trade==='wash'
   const piano=trade==='piano',pizza=trade==='pizza',cafe=piano||trade==='liwan'
   const {fascia,panel,window}=panelRects(i)
   const floor=(u,d)=>height(x+u*nz+d*nx,z-u*nx+d*nz)
   const landing=wash?.19:1.56
   const high=Math.max(...[-.5,0,.5].map(k=>Math.max(floor(k*w,0),floor(k*w,landing))))
   const base=high+(wash?.17:.064)
   site.sill=base-height(x,z)
   const part=new T.Group()
   part.name=site.id;part.position.set(x,base,z);part.rotation.y=Math.atan2(nx,nz)
   bundles.push(part);group.add(part)
   const labels=[],glass=[],boxes=[],fruit=[]
   function box(color,u,y,d,width,h,l,tilt=0,roll=0){
     helper.position.set(u,y,d);helper.scale.set(width,h,l)
     helper.rotation.set(tilt,0,roll);helper.updateMatrix()
     boxes.push([helper.matrix.clone(),color])
   }
   function quad(batch,u,y,d,width,h,region,tilt=0){
     batch.push([u,y,d,width,h,...region,tilt])
   }
   if(standalone){
     box('#ccbea2',0,1.45,-2.05,w+.3,3.99,4.1)
     for(let j=0;j<22;j++)box('#b6b7af',w*((j+.5)/22-.5),3.52,-1.87,w/22+.005,.095,4.93)
     box(slate,0,3.43,-1.85,w+.55,.13,5)
     for(const s of [-1,1])box('#afa28a',s*(w/2+.1),1.58,0,.24,3.47,.32)
   }
   // Door sill and display stock sit level. Individual paving strips meet
   // the sloping verge, including streets with a strong transverse slope.
   box('#948a79',0,-.524,landing/2,w+.12,1.044,landing)
   box('#c6bdab',0,-.046,landing/2,w+.13,.092,landing+.012)
   if(!wash){
     const strips=Math.ceil(w/.97),tile=(w+.1)/strips
     for(let k=0;k<strips;k++){
       const u=(k+.5-strips/2)*tile
       const road=net.project(x+u*nz,z-u*nx)
       const apron=Math.min(11.7,clearance,road.distance-road.edge.r)-.36
       const delta=floor(u,apron)-base+.074,run=apron-landing
       if(run<=.1)continue
       const tilt=-Math.atan2(delta,run)
       box(k%3?'#aaa395':'#afa99b',u,delta/2-.44,(apron+landing)/2-.44*Math.sin(tilt),
         tile-.009,.88,Math.hypot(run,delta),tilt)
     }
   }
   const skin=wash?.045:.18
   box(slate,0,1.24,skin*.43,w,2.66,skin*.91)
   quad(glass,0,1.25,skin,w-.06,2.49,window)
   for(const side of [-1,1]){
     box(wash?'#457c91':cafe?tint:ivory,side*(w/2-.04),1.25,skin,.138,2.7,wash?.07:.21)
     if(!wash){
       const center=side*w*(grocery?.245:cafe||pizza?.274:.23)
       const span=w*(grocery?.48:cafe||pizza?.386:.436)
       for(const y of [.039,2.19])box(slate,center,y,skin+.05,span,.07,.073)
       for(const at of [-.49,-.25,0,.25,.49]){
         const u=center+at*span
         box('#233032',u,1.15,skin+.04,.045,2.24,.063)
         if(at===0&&!cafe&&!pizza)for(const k of [-1,1])box(aluminium,u+.106*k,1.05,skin+.097,.021,.42,.054)
       }
       if(grocery){
         quad(labels,center,2.36,.27,span,.732,panel)
         for(let j=0;j<7;j++)box('#4b4b48',center,1.98-j*.039,.25,span,.033,.045)
       }else if(cafe||pizza){
         const door=side*.039*w
         box('#29231c',door,2.248,.252,.079*w,.108,.121)
         box('#25241f',side*.021,1.113,.245,.033,2.221,.087)
         box('#282623',door,.073,.25,.079*w,.116,.082)
         box(pizza?aluminium:accent,side*.108,1.109,.316,.036,.587,.044)
         for(const y of [.886,1.322])box('#6d685a',side*.108,y,.274,.033,.025,.078)
         box(tint,center,.226,.264,span,.386,.079)
         for(const y of [.406,2.194])box(accent,center,y,.31,span,.026,.024)
         const end=side*w*.466
         for(let j=0;j<4;j++)box(j%2?tint:accent,end+j*side*.059,1.26,.319,.043,2.51,.095)
         for(const k of [-1,1])quad(labels,center+k*.364*span,2.336,.274,span*.27,.227,
           [panel[0]+128,panel[1],384,128])
       }else{
         box(accent,center,.36,.244,span,.18,.06)
         box(aluminium,center,1.8,.245,span,.023,.03)
       }
     }
   }
   const depth=wash?.07:Math.min(grocery?2.14:1.83,setback)
   const boardHeight=grocery?.86:.72,y=grocery?3.18:2.87
   const top=y+.5*boardHeight
   box(tint,0,y,depth-.03,w+.03,boardHeight,.08)
   quad(labels,0,y,depth+.018,w,boardHeight-.014,fascia)
   box(slate,0,top,depth-.059,w+.053,.044,.14)
   if(!wash){
     const underside=y-boardHeight/2
     box('#dfddd0',0,underside-.04,depth/2,w+.05,.068,depth+.09)
     for(const f of [-.489,-.192,.18,.49]){
       const u=w*f
       box(aluminium,u,underside-.051,depth*.51,.073,.11,depth)
       box(aluminium,u,underside-.39,depth*.347,.062,.061,depth*.65,-.57)
       if(Math.abs(f)>.4){
         box(ivory,u,underside/2,.29,.094,underside,.093)
         box(slate,u,underside-.136,depth*.73,.29,.064,.265)
       }
     }
     for(const side of [-1,1]){
       const u=w*.49*side
       box(cafe||pizza?tint:'#cfcebd',u,y,depth/2,.058,boardHeight,depth)
       box('#fff0c8',u*.45,underside-.12,depth*.56,1.12,.034,.17)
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
     for(let j=0;j<3;j++)for(let k=0;k<2;k++){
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
     for(let j=0;j<5;j++)box('#bdd7de',u+.059*j,.365+j*.065,1.174,.856-.107*j,.025,.014)
     for(let j=0;j<3;j++){
       const a=u+1.046
       box('#355072',a,.127+.222*j,.86,.476,.21,.63)
       for(let v=0;v<4;v++)box('#182d48',a-.15+.098*v,.127+.222*j,1.182,.065,.105,.01)
     }
   }else if(trade==='deli'){
     box('#c8c4af',w*.33,.59,.737,1.97,1.08,.852)
     box('#373e43',w*.33,.91,1.17,1.89,.38,.025)
     for(let j=0;j<12;j++)box('#747372',w*.33,.2+j*.027,1.166,1.89,.009,.018)
   }else if(cafe||pizza){
     const wood=piano?'#513228':'#995f3d',frame=piano?'#b58b49':'#352923'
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
     if(pizza){
       // Takeaway pass with a tiled face, stack of folded boxes and a till.
       const x=-w*.356
       box('#e9d3a0',x,.518,.76,1.85,1.036,.741)
       for(let r=0;r<5;r++)for(let j=0;j<9;j++){
         const col=(j+r)%2?tint:ivory
         box(col,x+(j-4)*.198,.122+r*.198,1.14,.187,.188,.027)
       }
       box('#a99d8e',x,1.055,.76,1.962,.075,.889)
       for(let j=0;j<7;j++){
         box('#dcad74',x-.445,1.118+j*.058,.79,.481,.054,.438)
         box(tint,x-.445,1.118+j*.058,1.009,.209,.031,.006)
       }
       box(slate,x+.435,1.127,.731,.484,.061,.314)
       box('#2b2e34',x+.435,1.292,.731,.354,.27,.065,.18)
       box('#728b86',x+.435,1.317,.773,.292,.168,.013,.18)
       // Fresh herbs in a terra-cotta planter alongside the menu.
       box('#a65538',w*.4,.328,.821,.63,.642,.51)
       box('#d28355',w*.4,.648,.821,.705,.115,.568)
       box('#48271a',w*.4,.713,.821,.621,.027,.492)
       for(let j=0;j<20;j++){
         const a=j*.827
         box(['#487039','#365033','#619149'][j%3],w*.4+.284*Math.sin(a),.82+.079*Math.cos(3*a),
           .821+.212*Math.cos(a),.094,.374,.075,.66*Math.cos(a),-.65*Math.sin(a))
       }
     }else{
       // Two cafe tables, brass edge or timber trim, paired seats and cups.
       for(const [x,d] of [[-w*.354,.845],[w*.402,.876]]){
         box(frame,x,.028,d,.404,.056,.391)
         box(frame,x,.371,d,.067,.695,.067)
         box(frame,x,.713,d,.621,.049,.617)
         box(piano?'#d3c7b3':wood,x,.754,d,.61,.036,.607)
         box('#dcd5be',x,.78,d,.159,.012,.159)
         box('#fff3db',x,.841,d,.096,.113,.096)
         box('#523429',x,.899,d,.078,.005,.078)
         for(const side of [-1,1]){
           if(x>0&&side<0)continue
           const a=x+side*.563
           for(const f of [-1,1])for(const k of [-1,1])
             box(frame,a+f*.159,.214,d+k*.17,.04,.424,.04)
           box(wood,a,.441,d,.415,.057,.438)
           box(piano?'#7b3432':'#376652',a,.477,d,.401,.067,.425)
           box(wood,a+side*.187,.694,d,.052,.503,.433,0,-side*.12)
         }
         box(slate,x,2.236,d,.017,.371,.017)
         box(frame,x,2.046,d,.232,.102,.232)
         box('#fdd78f',x,1.981,d,.207,.047,.207)
       }
     }
   }else{
     for(const a of [-.497,.497])box('#658487',w*a,1.25,.079,.145,2.5,.034)
     for(let j=0;j<6;j++)box('#777b78',0,2.48-j*.022,.091,w-.2,.015,.042)
   }
   for(const [data,material] of [[labels,sign],[glass,pane]]){
     const pos=[],uv=[],idx=[]
     for(const [u,y,d,width,h,a,t,W,H,tilt] of data){
       const n=pos.length/3
       for(const [l,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
         pos.push(u+l*width*.5,y+v*h*.5*Math.cos(tilt),d+v*h*.5*Math.sin(tilt))
         uv.push((a+(l>0?W-3:3))/2048,1-(t+(v<0?H-3:3))/2048)
       }
       idx.push(n,n+1,n+2,n,n+2,n+3)
     }
     const geom=new T.BufferGeometry()
     geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(idx);geom.computeVertexNormals()
     const mesh=new T.Mesh(geom,material);mesh.receiveShadow=true;part.add(mesh)
   }
   for(const [items,geom] of [[boxes,cube],[fruit,sphere]]){
     if(!items.length)continue
     const batch=geom.clone(),fixture=[]
     for(const [,ink] of items)fixture.push(w*.49*.45,wash?0:y-boardHeight/2-.12,depth*.56,
       ink==='#fff0c8'||ink==='#fdd78f'?1:0)
     batch.setAttribute('fixture',new T.InstancedBufferAttribute(new Float32Array(fixture),4))
     const inst=new T.InstancedMesh(batch,metal,items.length)
     items.forEach(([m,c],j)=>{inst.setMatrixAt(j,m);inst.setColorAt(j,tone.set(c))})
     inst.receiveShadow=true;inst.castShadow=geom===cube;part.add(inst)
   }
 })
 group.name='Village storefronts';scene.add(group)
 function update(p,options){
   const range=options.graphics===0?132:235
   bundles.forEach((b,i)=>{b.visible=(p.x-places[i].x)**2+(p.z-places[i].z)**2<range*range})
   const night=1-T.MathUtils.smoothstep(options.sun?.y??Math.sin(((options.hour??12)-6)*Math.PI/12),-.1,.24)
   power.value=night
   sign.emissiveIntensity=.21+night*.63
   pane.emissiveIntensity=.24+night*.7
   pane.roughness=options.weather==='rain'?.115:.22
 }
 return {places,update,blocked:(x,z,r)=>shopObstacle(places,x,z,r),dispose(){
   group.removeFromParent()
   for(const b of bundles)for(const m of b.children){
     if(m.isInstancedMesh)m.dispose()
     m.geometry.dispose()
   }
   for(const resource of [cube,sphere,metal,pane,sign,map])resource.dispose()
 }}
}
