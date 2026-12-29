import * as T from 'three'
import {geo,crop} from './geo.js'
import {cultivated,fieldPlan} from './cultivation.js'
import {generator} from './habitatIndex.js'
import aggregateURL from './assets/streets/asphalt_01_diff_1k.jpg'
import weatheringURL from './assets/streets/aerial_asphalt_01_diff_1k.jpg'

// Sentinel measurements control broad seasonal colours. OSM controls where
// cultivated rows appear. Individual furrows and choices of colour are artistic.
function fieldAtlas(){
 const [x0,z0,x1,z1]=geo.bounds
 const w=x1-x0,d=z1-z0,n=1024
 const [x,z,a,b]=geo.playable
 // Use the full atlas resolution over the surveyed area. The blank
 // gutter keeps clamp-to-edge from extending farms into the horizon.
 const scaleX=(n-8)/(a-x),scaleZ=(n-8)/(b-z)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d')
 c.fillStyle='black';c.fillRect(0,0,n,n)
 c.setTransform(scaleX,0,0,scaleZ,4-x*scaleX,4-z*scaleZ)
 c.lineJoin='round'
 for(const area of geo.landuse){
   const {kind,points}=area
   if(!points.length)continue
   const farm=cultivated.has(kind)
   const park=['forest','wood','park','scrub','meadow','grass','pitch','playground','grassland'].includes(kind)
   const built=['parking','school','commercial','residential','industrial'].includes(kind)
   if(!farm&&!park&&!built)continue
   c.beginPath()
   for(const ring of [points,...(area.holes||[])]){
     for(let i=0;i<ring.length;i++){
       const [x,z]=ring[i]
       if(!i)c.moveTo(x,z)
       else c.lineTo(x,z)
     }
     c.closePath()
   }
   const {red,green}=farm?fieldPlan(area,geo.playable):{red:0,green:0}
   const type=farm?224+Math.round(generator(area.id)()*31):park?146:70
   c.fillStyle='rgb('+red+','+green+','+type+')'
   c.fill('evenodd')
   if(farm){
     c.strokeStyle='rgb('+red+','+green+',189)';c.lineWidth=3.4;c.stroke()
   }
 }
 const atlas=new T.CanvasTexture(canvas)
 atlas.flipY=false
 const jitter=generator('soil'),m=401,data=new Uint8Array(m*m*4)
 for(let j=0,k=0;j<m;j++)for(let i=0;i<m;i++,k+=4){
    const sample=crop(x0+w*i/(m-1),z0+d*j/(m-1))
    const a=sample?.spring??29,b=sample?.late??18,r=sample?.brightness??14
    data[k]=Math.max(0,a*2.55)
    data[k+1]=Math.max(0,b*2.55)
    data[k+2]=Math.max(0,Math.min(255,r*8))
    data[k+3]=jitter()*255
 }
 const ndvi=new T.DataTexture(data,m,m)
 ndvi.minFilter=ndvi.magFilter=T.LinearFilter
 ndvi.needsUpdate=true
 return {atlas,ndvi,bounds:new T.Vector4(x0-w/(2*m-2),z0-d/(2*m-2),(m-1)/(m*w),(m-1)/(m*d)),
   parcels:new T.Vector4(x-4/scaleX,z-4/scaleZ,scaleX/n,scaleZ/n)}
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
   const a=i*4,l=(i+1)%stone.length,t=(i+n)%stone.length
   data[a]=128+(stone[l]-stone[i])*.72
   data[a+1]=128+(stone[t]-stone[i])*.72
   data[a+2]=stone[i]
   data[a+3]=rand()*255
 }
 const tex=new T.DataTexture(data,n,n)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 tex.needsUpdate=true
 return tex
}

// One cached image covers the compact built-up core. Red is unobstructed
// sky at ground level, green is courtyard stone, blue is shop spill light.
function courtyardMap(shops){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const c=canvas.getContext('2d',{alpha:false})
 c.fillStyle='#ff0000';c.fillRect(0,0,1024,1024)
 c.setTransform(1,0,0,1,424,480)
 c.lineJoin='round'
 const walls=new Path2D()
 for(const {points} of geo.buildings){
   if(!points.length)continue
   walls.moveTo(points[0][0],points[0][1])
   for(let i=1;i<points.length;i++)walls.lineTo(points[i][0],points[i][1])
   walls.closePath()
 }
 for(const [width,tone] of [[12,'#ff3300'],[9,'#ff6600'],[6,'#e7ac00'],[3.4,'#bec400'],[1.6,'#7fd500']]){
   c.strokeStyle=String(tone);c.lineWidth=Number(width);c.stroke(walls)
 }
 c.fillStyle='#49da00';c.fill(walls)
 c.globalCompositeOperation='lighter'
 for(const shop of shops){
   const x=shop.x+shop.nx,z=shop.z+shop.nz
   const gradient=c.createRadialGradient(x,z,0,x,z,8)
   gradient.addColorStop(0,'#0000ff');gradient.addColorStop(1,'#000000')
   c.fillStyle=gradient;c.fillRect(x-8,z-8,16,16)
 }
 const tex=new T.CanvasTexture(canvas)
 tex.flipY=false
 return tex
}

const layers=`
  vec2 xy=metricPosition;
  vec2 chart=(xy-terrainBounds.xy)*terrainBounds.zw;
  vec3 zone=texture2D(fields,(xy-parcelBounds.xy)*parcelBounds.zw).rgb;
  vec4 obs=texture2D(vegetation,chart);
  vec3 road=texture2D(map,vMapUv).rgb;
  vec2 localUV=(xy+vec2(424.,480.))/1024.;
  float localMix=1.-smoothstep(.47,.5,max(abs(localUV.x-.5),abs(localUV.y-.5)));
  vec3 court=mix(vec3(1.,0.,0.),texture2D(courts,localUV).rgb,localMix);
  vec4 flecks=texture2D(aggregate,xy*.237);
  vec4 coarse=texture2D(aggregate,xy*.023);
  float grain=texture2D(aggregate,xy*.76).a;
  float grit=1.+(flecks.b-.389)*.94+(coarse.b-.389)*.67+(grain-.5)*.35;
  float crops=smoothstep(.75,.88,zone.b);
  float margin=1.-smoothstep(.014,.09,abs(zone.b-.741));
  float plots=smoothstep(.41,.55,zone.b)*(1.-smoothstep(.59,.69,zone.b));
  float fieldTone=smoothstep(.87,1.,zone.b)-.5;
  float moisture=mix(obs.g,obs.r,season.x);
  float vigor=smoothstep(.09,.8,moisture+crops*((obs.a-.5)*.125+fieldTone*.14));
  float built=smoothstep(.15,.27,zone.b)*(1.-smoothstep(.3,.4,zone.b));
  float detail=1.-smoothstep(28.,150.,length(vViewPosition));
  // Furrows and paired tractor wheelings share a world-space direction
  // with the instanced crop. Fade each frequency before it can alias.
  vec2 axis=zone.rg*2.-1.;
  axis*=inversesqrt(max(.01,dot(axis,axis)));
  float track=dot(xy,axis)+.18*(obs.a-.5)+.095*(coarse.a-.5);
  float pixel=fwidth(track);
  float ridge=track*7.853982;
  float rows=crops*detail*(1.-smoothstep(.12,.57,pixel));
  float wheels=abs(abs(fract(track/16.+.5)-.5)*16.-.8);
  float tram=crops*(1.-smoothstep(.084,.28+min(.38,pixel),wheels))*(1.-smoothstep(.24,1.1,pixel));
  float sunBleach=season.z;
  vec3 soil=mix(vec3(.194,.094,.049),vec3(.488,.327,.177),smoothstep(.27,.68,obs.b));
  vec3 wheat=mix(vec3(.194,.251,.052),vec3(.53,.343,.096),sunBleach);
  vec3 meadow=mix(vec3(.046,.145,.028),vec3(.127,.217,.047),season.y);
  vec3 cover=mix(soil,wheat,smoothstep(.03,.53,vigor+season.w+plots*.26));
  cover=mix(cover,meadow,smoothstep(.32,.91,vigor+.52*plots));
  vec3 yard=mix(vec3(.29,.216,.134),vec3(.091,.141,.046),smoothstep(.13,.54,vigor));
  cover=mix(cover,yard,built*.96);
  float straw=crops*smoothstep(.19,.66,obs.r-obs.g)*sunBleach;
  cover=mix(cover,wheat,straw*(.37+fieldTone*.6));
  cover=mix(cover,mix(soil*.68,meadow*.85,smoothstep(.18,.5,moisture)),margin*.76);
  cover=mix(cover,soil*.62,tram*.7);
  cover*=1.+rows*(.109*cos(ridge)+.045*cos(2.*ridge))+(coarse.a-.5)*.22;
  cover*=1.+crops*(.31*fieldTone+.21*(obs.a-.5)+detail*(.25*(coarse.a-.5)+.38*(flecks.a-.5)));
  float asphalt=smoothstep(.06,.56,road.r);
  float gravel=smoothstep(.12,.56,min(road.g,road.b));
  float earth=smoothstep(.09,.53,road.g);
  float curb=smoothstep(.06,.6,road.b)*(1.-gravel);
  float relief=sin(ridge)*rows*(1.-max(max(asphalt,earth),curb))*(.19-.1*vigor);
  vec2 slab=abs(fract(xy*vec2(1.9,2.7))-.5);
  float crack=(1.-smoothstep(.468,.495,max(slab.x,slab.y)));
  vec3 stone=vec3(.385,.314,.239)*(1.-.25*detail*(1.-crack));
  cover=mix(cover,stone*vec3(.87,.86,.87),smoothstep(.14,.6,court.g));
  cover=mix(cover,stone,curb);
  vec3 loam=mix(vec3(.447,.261,.137),vec3(.36,.319,.253),gravel);
  cover=mix(cover,loam*(.24+.79*road.g)*(1.+(flecks.b-.389)*1.13),earth);
  float wet=rainfall*(.75+.25*smoothstep(.18,.65,coarse.a));
  // Linear-light macro wear across the full street plus independent stone
  // detail. All sampling uses metres in the same frame, including tile edges.
  vec2 deckUV=mat2(.96,-.28,.28,.96)*xy;
  vec3 weathered=texture2D(weathering,deckUV/25.).rgb;
  vec3 chip=texture2D(bitumen,xy/3.1).rgb;
  float chips=dot(chip,vec3(.2126,.7152,.0722));
  float sealed=clamp(dot(weathered,vec3(.27,.6,.13))*7.9,.29,1.7);
  float wear=mix(.52+.48*sealed,sealed,detail);
  float rut=clamp((.965-road.r)*2.5,0.,.9);
  float shoulder=smoothstep(.155,.265,1.-road.r);
  vec3 tar=vec3(.078,.085,.098)*wear*(1.-rut*.65);
  tar*=mix(1.,clamp(.24+chips*9.8,.44,1.67),detail);
  tar+=vec3(.076,.051,.025)*shoulder*(1.-rainfall*.45);
  wet*=.58+.42*smoothstep(.57,1.28,1.34-wear+coarse.b+rut);
  cover=mix(cover,tar,asphalt);
  diffuseColor.rgb=cover*grit*(1.-wet*.32)*court.r;
  totalEmissiveRadiance+=vec3(.21,.104,.034)*court.b*court.b*shopLights*(.84+wet*.86);
`

export function groundMaterials(shops=[]){
 const {atlas,ndvi,bounds,parcels}=fieldAtlas(),stone=aggregate(),courts=courtyardMap(shops)
 const textures=[aggregateURL,weatheringURL].map(url=>{
   const tex=new T.TextureLoader().load(url)
   tex.colorSpace=T.SRGBColorSpace
   tex.wrapS=tex.wrapT=T.RepeatWrapping
   tex.anisotropy=4
   return tex
 })
 const parameters={
   courts:{value:courts},shopLights:{value:0},
   bitumen:{value:textures[0]},weathering:{value:textures[1]},
   fields:{value:atlas},vegetation:{value:ndvi},terrainBounds:{value:bounds},parcelBounds:{value:parcels},
   aggregate:{value:stone},season:{value:new T.Vector4()},rainfall:{value:0}
 }
 const palettes={
   winter:[.97,0,.06,.19],spring:[.81,.47,.12,.12],
   summer:[.02,1,1,0],autumn:[.32,.74,.85,.018]
 }
 function update({season,weather},lamps){
    parameters.shopLights.value=lamps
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
       uniform vec4 terrainBounds,parcelBounds,season;
       uniform float rainfall,shopLights;
       uniform sampler2D fields,vegetation,aggregate,bitumen,weathering,courts;
     `+shader.fragmentShader.replace('#include <map_fragment>',layers)
       .replace('#include <roughnessmap_fragment>',`
          float roughnessFactor=clamp(roughness-.077*asphalt-.1*wet-.53*asphalt*wet+(wear-1.)*.135*asphalt+(flecks.b-.389)*.155,.1,1.);`)
       .replace('#include <normal_fragment_maps>',`
          vec3 perturbation=vec3(flecks.r-.5,0.,flecks.g-.5);
          perturbation=perturbation*(.64-.3*asphalt)*detail+vec3(axis.x,0.,axis.y)*relief;
          normal=normalize(normal+mat3(viewMatrix)*perturbation);`)
   }
   return mat
 }
 return {surface,update,dispose(){atlas.dispose();ndvi.dispose();stone.dispose();courts.dispose();for(const tex of textures)tex.dispose()}}
}
