import * as T from 'three'
import {geo,crop} from './geo.js'
import {cultivation,fieldTone,regions,strip} from './villagePlan.js'
import asphaltURL from './assets/fast/asphalt_02_Diffuse.webp'
import slopeURL from './assets/fast/asphalt_02_nor_gl.webp'
import mudURL from './assets/fast/brown_mud_03_Diffuse.webp'
import paverURL from './assets/fast/patterned_paving_02_Diffuse.webp'

// Sentinel measurements control broad seasonal colours. OSM controls where
// cultivated rows appear. Individual furrows and choices of colour are artistic.
// Every strip of farmland as one turned rectangle. R is its bearing, G what
// grows there. Thin baulks of dry earth stay visible between neighbours.
function fieldStrips(n,x0,z0,w,d){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d')
 const base=()=>c.setTransform(n/w,0,0,n/d,-x0*n/w,-z0*n/d)
 const fields=new Map()
 for(let x=x0;x<x0+w;x+=12)for(let z=z0;z<z0+d;z+=12){
   const f=strip(x,z)
   if(!fields.has(f.id))fields.set(f.id,f)
 }
 // Regions are tested from first to last, so paint them in reverse.
 const limits=[[-330,215,235,z0+d],[60,-330,330,5],[150,-20,x0+w,z0+d],[x0,z0,x0+w,z0+d]]
 for(let r=regions.length-1;r>=0;r--){
   const [a,b,e,f]=limits[r],tone=Math.round(regions[r].bearing/Math.PI*255)
   base();c.save()
   c.beginPath();c.rect(a,b,e-a,f-b);c.clip()
   c.fillStyle='rgb('+tone+',110,255)';c.fillRect(a,b,e-a,f-b)
   for(const q of fields.values()){
     if(!q.id.startsWith(r+':'))continue
     base();c.translate(q.x,q.z);c.rotate(q.angle)
     c.fillStyle='rgb('+tone+','+fieldTone[cultivation(q,crop)]+',255)'
     c.fillRect(-q.half+.9,-q.width/2+.9,q.half*2-1.8,q.width-1.8)
   }
   c.restore()
 }
 return canvas
}
function fieldAtlas(){
 const [x0,z0,x1,z1]=geo.bounds
 const w=x1-x0,d=z1-z0,n=matchMedia('(pointer: coarse)').matches?1536:2048
 const strips=fieldStrips(n,x0,z0,w,d)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d')
 c.setTransform(n/w,0,0,n/d,-x0*n/w,-z0*n/d)
 c.fillStyle='black';c.fillRect(x0,z0,w,d)
 for(const area of geo.landuse){
   const {kind,points}=area
   if(!points.length)continue
   const farm=['farmland','orchard','farmyard','vineyard','greenhouse_horticulture'].includes(kind)
   const green=['forest','wood','park','scrub','meadow','grass','pitch','playground','grassland'].includes(kind)
   const built=['parking','school','commercial','residential','industrial'].includes(kind)
   if(!farm&&!green&&!built)continue
   let angle=0,max=0
   c.beginPath()
   for(const ring of [points,...(area.holes||[])]){
     for(let i=0;i<ring.length;i++){
       const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
       if(!i)c.moveTo(x,z)
       else c.lineTo(x,z)
       const len=(a-x)**2+(b-z)**2
       if(len>max){max=len;angle=Math.atan2(b-z,a-x)}
     }
     c.closePath()
   }
   // R encodes the bearing of the rows, G the crop and B the land use.
   const turn=Math.round(((angle%Math.PI+Math.PI)%Math.PI)/Math.PI*255)
   const type=farm?255:green?146:70
   c.fillStyle='rgb('+turn+',170,'+type+')'
   c.fill('evenodd')
   if(kind==='farmland'){
     c.save();c.clip('evenodd');c.setTransform(1,0,0,1,0,0);c.drawImage(strips,0,0);c.restore()
   }
   if(farm){
     c.strokeStyle='rgb('+turn+',0,35)';c.lineWidth=2.2;c.stroke()
   }
 }
 const atlas=new T.CanvasTexture(canvas)
 atlas.flipY=false
 const m=400,data=new Uint8Array(m*m*4)
 for(let j=0,k=0;j<m;j++)for(let i=0;i<m;i++,k+=4){
    const sample=crop(x0+w*(i+.5)/m,z0+d*(j+.5)/m)
    const a=sample?.spring??29,b=sample?.late??18,r=sample?.brightness??14
    data[k]=Math.max(0,a*2.55)
    data[k+1]=Math.max(0,b*2.55)
    data[k+2]=Math.max(0,Math.min(255,r*8))
    data[k+3]=255
 }
 const ndvi=new T.DataTexture(data,m,m)
 ndvi.minFilter=ndvi.magFilter=T.LinearFilter
 ndvi.needsUpdate=true
 return {atlas,ndvi,bounds:new T.Vector4(x0,z0,1/w,1/d)}
}

// One world-aligned mask across the village. R is soft enclosure near
// existing house footprints, G the extent of paved door yards and B the
// parallel concrete strips along narrow streets. No external image tiles.
function streetGround(){
 const n=1536,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 ctx.setTransform(2,0,0,2,768,628)
 ctx.lineJoin=ctx.lineCap='round'
 ctx.globalCompositeOperation='lighten'
 const houses=new Path2D(),yards=Array.from({length:5},()=>new Path2D())
 for(const w of geo.roads){
   if(!w.section||w.section==='yard')continue
   ctx.beginPath()
   for(const [x,z] of w.points)ctx.lineTo(x,z)
   ctx.lineWidth=w.width+(w.section==='lane'?2.4:4.3)
   ctx.strokeStyle=w.section==='lane'?'#0000fe':'#00375b';ctx.stroke()
 }
 for(const b of geo.buildings){
   const [x,z]=b.points[0]
   if(x< -421||x>421||z< -349||z>490)continue
   const cov=Math.floor(Math.abs(137*x+61*z))%5
   const path=yards[cov]
   path.moveTo(x,z)
   for(const xy of b.points)path.lineTo(xy[0],xy[1])
   path.closePath()
 }
 for(const [cov,path] of yards.entries()){
   ctx.lineWidth=3.4+cov*1.86;ctx.strokeStyle='rgb(0,'+(110+cov*33)+',0)';ctx.stroke(path)
   houses.addPath(path)
 }
 for(const [width,tone] of [[9,16],[5,47],[2.5,100],[1.1,174]]){
   ctx.lineWidth=width;ctx.strokeStyle='rgb('+tone+',0,0)';ctx.stroke(houses)
 }
 ctx.fillStyle='#cd0000';ctx.fill(houses)
 const map=new T.CanvasTexture(canvas)
 map.flipY=false
 return map
}

// Generate a seamless aggregate texture once. Pigment, large aggregate and
// tangent-space slope share one mip chain, independent of terrain resolution.
function aggregate(){
 const n=512,data=new Uint8Array(n*n*4),stone=new Float32Array(n*n)
 let seed=12345
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<stone.length;i++)stone[i]=98+(rand()+rand()-1)*30
 for(let i=0;i<6200;i++){
   const x=rand()*n,y=rand()*n,r=.6+rand()**4*5,h=rand()*48-12
   for(let a=Math.ceil(x-r);a<=x+r;a++)for(let b=Math.ceil(y-r);b<=y+r;b++){
     if((a-x)**2+1.75*(b-y)**2>r*r)continue
     stone[(a&511)+(b&511)*n]+=h+9*(y-b)
   }
 }
 for(let i=0;i<stone.length;i++){
   const a=i*4,row=i&~511,l=row+((i+511)&511),r=row+((i+1)&511)
   const t=(i+n)%stone.length,b=(i+stone.length-n)%stone.length
   data[a]=Math.max(0,Math.min(255,128+(stone[l]-stone[r])*.67))
   data[a+1]=Math.max(0,Math.min(255,128+(stone[b]-stone[t])*.67))
   data[a+2]=stone[i]
   data[a+3]=rand()*255
 }
 const tex=new T.DataTexture(data,n,n)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 tex.needsUpdate=true
 return tex
}

// A single set of maps serves the entire district. Leave the procedural
// surface active while loading or when an individual image is unavailable.
function streetTiles(){
 const loader=new T.TextureLoader(),ready=new T.Vector4(0,0,0,0)
 let disposed=false,quality=1
 const mobile=matchMedia('(pointer: coarse)').matches
 const tiles=[asphaltURL,slopeURL,mudURL,paverURL].map((url,i)=>{
   const tile=loader.load(url,texture=>{
     if(disposed)return
     // Scale only the GPU copy. Both members of the asphalt pair follow
     // the same limit so a crack and its lighting stay registered.
     if(quality===0||mobile&&quality===1){
       const small=document.createElement('canvas')
       small.width=small.height=512
       const ctx=small.getContext('2d',{alpha:false})
       ctx.imageSmoothingQuality='high'
       ctx.drawImage(texture.image,0,0,512,512)
       texture.image=small
       texture.anisotropy=2
     }
     ready.setComponent(i,1)
   })
   tile.name=['Asphalt','Asphalt GL normal','Trail loam','Stone paving'][i]
   tile.wrapS=tile.wrapT=T.RepeatWrapping
   tile.anisotropy=4
   if(i!==1)tile.colorSpace=T.SRGBColorSpace
   return tile
 })
 const uniforms={
   bitumen:{value:tiles[0]},bitumenSlope:{value:tiles[1]},
   fieldMud:{value:tiles[2]},paving:{value:tiles[3]},tileReady:{value:ready},
   blendNormals:{value:!mobile}
 }
 return {uniforms,quality(level){quality=level;uniforms.blendNormals.value=level>0&&(!mobile||level>1)},dispose(){
   disposed=true
   for(const map of tiles)map.dispose()
 }}
}

const layers=`
  vec2 xy=metricPosition;
  vec2 chart=(xy-terrainBounds.xy)*terrainBounds.zw;
  vec3 zone=texture2D(fields,chart).rgb;
  vec3 obs=texture2D(vegetation,chart).rgb;
  vec3 road=texture2D(map,vMapUv).rgb;
  vec2 plotUV=(xy+vec2(384.,314.))/768.;
  float village=1.-smoothstep(.46,.5,max(abs(plotUV.x-.5),abs(plotUV.y-.5)));
  vec3 frontage=texture2D(doorYards,plotUV).rgb*village;
  vec4 flecks=texture2D(aggregate,xy*.237);
  vec4 coarse=texture2D(aggregate,xy*.023);
  float grain=texture2D(aggregate,xy*.76).a;
  float grit=1.+(flecks.b-.389)*.94+(coarse.b-.389)*.67+(grain-.5)*.35;
  float vigor=smoothstep(.09,.8,mix(obs.g,obs.r,season.x));
  float crops=smoothstep(.77,.97,zone.b);
  float plots=smoothstep(.41,.55,zone.b)*(1.-crops);
  float built=smoothstep(.15,.27,zone.b)*(1.-smoothstep(.3,.4,zone.b));
  float bearing=zone.r*3.14159;
  float track=dot(xy,vec2(-sin(bearing),cos(bearing)));
  float detail=1.-smoothstep(28.,150.,length(vViewPosition));
  float furrow=sin(track*7.45+coarse.b*.4)*.095+sin(track*15.)*.03;
  float sunBleach=season.z;
  vec3 soil=mix(vec3(.194,.094,.049),vec3(.488,.327,.177),smoothstep(.27,.68,obs.b));
  vec3 wheat=mix(vec3(.259,.271,.066),vec3(.49,.33,.089),sunBleach);
  vec3 meadow=mix(vec3(.049,.135,.028),vec3(.17,.26,.053),season.y);
  vec3 cover=mix(soil,wheat,smoothstep(.03,.53,vigor+season.w+plots*.26));
  cover=mix(cover,meadow,smoothstep(.32,.91,vigor+.52*plots));
  // Strip farming round the village: ploughed red earth, green rows, dry
  // stubble and the floor of the olive groves.
  vec3 ploughed=mix(vec3(.158,.076,.047),vec3(.262,.142,.088),smoothstep(.25,.75,obs.b*.55+coarse.a*.5));
  vec3 rows=mix(mix(vec3(.036,.112,.024),vec3(.118,.217,.05),coarse.a),wheat*1.05,season.z);
  vec3 stubble=mix(vec3(.302,.226,.117),vec3(.42,.317,.162),coarse.a);
  vec3 grove=mix(ploughed*1.28,mix(meadow,stubble,season.z),.42+.3*(coarse.a-.5));
  vec3 parcel=mix(ploughed,stubble,smoothstep(.3,.36,zone.g));
  parcel=mix(parcel,rows,smoothstep(.52,.58,zone.g));
  parcel=mix(parcel,grove,smoothstep(.74,.8,zone.g));
  float tilled=(1.-smoothstep(.3,.36,zone.g))+.8*smoothstep(.52,.58,zone.g)*(1.-smoothstep(.74,.8,zone.g));
  furrow*=.5+1.9*tilled;
  cover=mix(cover,parcel,crops*.94);
  cover=mix(cover,vec3(.373,.292,.204)*(1.-.38*vigor),built*.93);
  // Behind the paved yards: small gardens, red earth and winter grass.
  float garden=built*(1.-smoothstep(.06,.5,frontage.g))*smoothstep(.36,.56,coarse.b*.7+.32*flecks.a);
  cover=mix(cover,mix(ploughed*1.3,mix(meadow,stubble,season.z*.8),smoothstep(.3,.7,coarse.a+.25*vigor)),garden*.8);
  cover*=1.+crops*furrow*detail+(coarse.a-.5)*.22;
  cover*=1.-.31*(1.-smoothstep(.013,.058,abs(zone.b-.137)));
  float asphalt=smoothstep(.06,.56,road.r);
  float gravel=smoothstep(.12,.56,min(road.g,road.b));
  float earth=smoothstep(.09,.53,road.g);
  float curb=smoothstep(.06,.6,road.b)*(1.-gravel);
  // World-space UVs never reset at the edges of a streamed patch. Supply
  // pixel derivatives explicitly when sampling in divergent branches.
  vec2 dx=dFdx(xy),dz=dFdy(xy);
  float closeSurface=1.-smoothstep(26.,91.,length(vViewPosition));
  vec3 stone=vec3(.316,.227,.166);
  if(closeSurface*tileReady.w>0.&&curb+built>.001&&asphalt<1.){
    vec3 facing=textureGrad(paving,xy/1.8,dx/1.8,dz/1.8).rgb;
    vec3 tiles=facing*vec3(1.48,1.43,1.39);
    stone=mix(stone,tiles,closeSurface*.67);
    float doorstep=frontage.g*(.83+.17*flecks.a);
    cover=mix(cover,tiles,built*closeSurface*(.16+.62*doorstep));
  }
  cover=mix(cover,stone,curb);
  vec3 loam=mix(vec3(.447,.261,.137),vec3(.36,.319,.253),gravel);
  if(closeSurface*tileReady.z>0.&&earth>.001){
    vec3 mud=textureGrad(fieldMud,xy/1.3,dx/1.3,dz/1.3).rgb;
    vec3 clods=clamp(mud*vec3(10.2,13.25,19.5),.26,1.93);
    loam*=mix(vec3(1.),clods,(.66-.19*gravel)*closeSurface);
  }
  cover=mix(cover,loam*(.24+.79*road.g)*(1.+(flecks.b-.389)*1.13),earth);
  float shoulder=frontage.b*smoothstep(.3,.8,built);
  vec3 cement=mix(vec3(.202,.183,.158),vec3(.359,.329,.281),coarse.a);
  cover=mix(cover,cement,shoulder*(.72+.2*flecks.a));
  // Vary the wetness in metre-scale patches. A long, low-frequency read
  // of the existing noise breaks up the repeating rows of puddles.
  // In the paved area the mask also stores dust (green) and compacted
  // tracks / gutter basins (blue). Gravel and yard decoding stays intact.
  float street=asphalt*village*closeSurface;
  float silt=street*smoothstep(.02,.47,road.g)*(1.-smoothstep(.48,.65,road.g));
  float rut=street*smoothstep(.06,.48,road.b);
  float pool=0.;
  if(rainfall>0.){
    float basinNoise=texture2D(aggregate,xy*.00056+vec2(.843,.793)).a;
    float basin=.14+.72*basinNoise+.132*sin(xy.x*2.11+sin(xy.y*1.63))+.084*cos(xy.y*1.06+sin(xy.x*1.15));
    pool=smoothstep(.27,.73,basin+.29*(coarse.a-.5)+.18*(flecks.b-.4)+.37*rut-.11*silt);
  }
  float wet=rainfall*(.64+.36*pool);
  vec3 tar=vec3(.086,.088,.099)*(1.+(grain-.5)*.53);
  vec2 asphaltSlope=vec2(0.);
  float pavement=asphalt*closeSurface;
  if(pavement>.001&&tileReady.x>0.){
    // A second, rotated chip scale disrupts the repeated diagonal crack
    // in the asphalt scan. Domain warping and the low-frequency binder
    // variation are shared between adjacent streamed terrain patches.
    mat2 axes=mat2(.8,.6,.6,-.8);
    vec2 st=axes*xy/3.82;
    vec2 du=axes*dx/3.82,dv=axes*dz/3.82;
    st+=.14*sin(xy.yx*.43)+.079*cos(xy*.73);
    vec3 mixStone=textureGrad(bitumen,st,du,dv).rgb;
    mat2 stoneAxes=mat2(.28,-.96,-.96,-.28);
    vec2 base=stoneAxes*xy;
    vec2 spread=stoneAxes*dx,across=stoneAxes*dz;
    vec3 chips=textureGrad(bitumen,base/2.21,spread/2.21,across/2.21).rgb;
    float scale=textureGrad(aggregate,base*.00038,spread*.00038,across*.00038).a;
    float stains=textureGrad(aggregate,xy*.0024,dx*.0024,dz*.0024).a;
    float chipWeight=.12+.73*smoothstep(.23,.77,scale);
    mixStone=mix(mixStone,chips,chipWeight);
    // Old binder breaks through along the compacted wheel paths. Use
    // the same metre-space variation for the worn shoulders and ruts.
    float abrasion=smoothstep(.27,.72,.68*stains+.32*coarse.a);
    rut*=.42+.81*abrasion;
    silt*=.67+.59*abrasion;
    mixStone*=.72+.32*scale+.26*stains+.33*(coarse.a-.5);
    tar=mix(tar,mixStone*vec3(.75,.786,.88),.89*closeSurface);
    if(tileReady.y>0.){
      // Rotate each slope back to road space before blending. On low
      // settings sample the base normal alone, keeping the
      // second lookup out of the mobile default path.
      vec2 slopeA=axes*(textureGrad(bitumenSlope,st,du,dv).xy*2.-1.);
      if(blendNormals){
        vec2 slopeB=stoneAxes*(textureGrad(bitumenSlope,base/2.21,spread/2.21,across/2.21).xy*2.-1.);
        slopeA=mix(slopeA,slopeB,chipWeight);
      }
      asphaltSlope=slopeA*pavement*(.81-.24*rut);
    }
  }
  // Weathered, pale aggregate over a cooler binder.
  float dust=smoothstep(.32,.79,coarse.a*.58+flecks.b*.21+road.r*.28);
  tar*=clamp(1.23*road.r+.039,.58,1.26);
  tar=tar*vec3(1.23,1.19,1.09)+vec3(.028,.024,.018)*dust+vec3(.022,.021,.018)*village;
  tar+=silt*vec3(.132,.106,.078)*(.76+.45*dust)*(1.-.67*wet);
  tar*=1.-rut*(.115+.14*wet);
  float apron=asphalt*smoothstep(.57,.86,road.g);
  tar=mix(tar,vec3(.368,.313,.232)*(.72+.51*coarse.a),apron);
  cover=mix(cover,tar,asphalt);
  cover*=1.-.69*frontage.r;
  diffuseColor.rgb=cover*mix(grit,1.,pavement*.46*tileReady.x)*(1.-wet*.32);
`

export function groundMaterials(mirror){
 const {atlas,ndvi,bounds}=fieldAtlas(),stone=aggregate(),yards=streetGround()
 const streets=streetTiles()
 const parameters={
   ...streets.uniforms,
   fields:{value:atlas},vegetation:{value:ndvi},terrainBounds:{value:bounds},doorYards:{value:yards},
   aggregate:{value:stone},season:{value:new T.Vector4()},rainfall:{value:0}
 }
 const palettes={
   winter:[.97,0,.06,.19],spring:[.81,.47,.12,.12],
   summer:[.02,1,1,0],autumn:[.32,.74,.85,.018]
 }
 function update({season,weather,graphics=1}){
    streets.quality(graphics)
    parameters.season.value.fromArray(palettes[season]||palettes.spring)
    parameters.rainfall.value=weather==='rain'?1:0
 }
 function surface(mask){
   const mat=new T.MeshStandardMaterial({map:mask,roughness:.84})
   mat.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,parameters)
     shader.vertexShader='varying vec2 metricPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n metricPosition=position.xz;')
     shader.fragmentShader=`
       varying vec2 metricPosition;
       uniform vec4 terrainBounds,season;
       uniform float rainfall;
       uniform bool blendNormals;
       uniform sampler2D fields,vegetation,aggregate,doorYards;
       uniform sampler2D bitumen,bitumenSlope,fieldMud,paving;
       uniform vec4 tileReady;
     `+shader.fragmentShader.replace('#include <map_fragment>',layers)
       .replace('#include <roughnessmap_fragment>',`
          float roughnessFactor=clamp(roughness-.095*asphalt-.09*wet-.524*asphalt*wet+(flecks.b-.389)*.135+.073*silt-.124*rut,.105,.98);`)
       .replace('#include <normal_fragment_maps>',`
          vec2 slope=(flecks.rg-.5)*(.77-.24*asphalt-.32*pavement*tileReady.y)+asphaltSlope;
          vec3 perturbation=vec3(slope.x,0.,slope.y);
          normal=normalize(normal+mat3(viewMatrix)*perturbation*(1.-.76*pool*rainfall)*detail);`)
     mirror.shade(shader,'asphalt*rainfall*(.18+.82*pool)')
   }
   return mat
 }
 return {surface,update,dispose(){streets.dispose();atlas.dispose();ndvi.dispose();stone.dispose();yards.dispose()}}
}
