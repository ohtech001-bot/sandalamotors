import * as T from 'three'
import {geo,crop} from './geo.js'

// Sentinel measurements control broad seasonal colours. OSM controls where
// cultivated rows appear. Individual furrows and choices of colour are artistic.
function fieldAtlas(){
 const [x0,z0,x1,z1]=geo.bounds
 const w=x1-x0,d=z1-z0,n=1024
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
   // R/G encode the direction normal to the longest boundary, B encodes land use.
   const rx=Math.round(127.5-127*Math.sin(angle)),rz=Math.round(127.5+127*Math.cos(angle))
   const type=farm?255:green?146:70
   c.fillStyle='rgb('+rx+','+rz+','+type+')'
   c.fill('evenodd')
   if(farm){
     c.strokeStyle='rgb(0,0,35)';c.lineWidth=2.2;c.stroke()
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

const layers=`
  vec2 xy=metricPosition;
  vec2 chart=(xy-terrainBounds.xy)*terrainBounds.zw;
  vec3 zone=texture2D(fields,chart).rgb;
  vec3 obs=texture2D(vegetation,chart).rgb;
  vec3 road=texture2D(map,vMapUv).rgb;
  vec4 flecks=texture2D(aggregate,xy*.237);
  vec4 coarse=texture2D(aggregate,xy*.023);
  float grain=texture2D(aggregate,xy*.76).a;
  float grit=1.+(flecks.b-.389)*.94+(coarse.b-.389)*.67+(grain-.5)*.35;
  float vigor=smoothstep(.09,.8,mix(obs.g,obs.r,season.x));
  float crops=smoothstep(.77,.97,zone.b);
  float plots=smoothstep(.41,.55,zone.b)*(1.-crops);
  float built=smoothstep(.15,.27,zone.b)*(1.-smoothstep(.3,.4,zone.b));
  float track=dot(xy,zone.rg*2.-1.);
  float detail=1.-smoothstep(28.,150.,length(vViewPosition));
  float furrow=sin(track*7.45+coarse.b*.4)*.095+sin(track*15.)*.03;
  float sunBleach=season.z;
  vec3 soil=mix(vec3(.194,.094,.049),vec3(.488,.327,.177),smoothstep(.27,.68,obs.b));
  vec3 wheat=mix(vec3(.259,.271,.066),vec3(.49,.33,.089),sunBleach);
  vec3 meadow=mix(vec3(.049,.135,.028),vec3(.17,.26,.053),season.y);
  vec3 cover=mix(soil,wheat,smoothstep(.03,.53,vigor+season.w+plots*.26));
  cover=mix(cover,meadow,smoothstep(.32,.91,vigor+.52*plots));
  cover=mix(cover,vec3(.373,.292,.204)*(1.-.38*vigor),built*.93);
  cover*=1.+crops*furrow*detail+(coarse.a-.5)*.22;
  cover*=1.-.31*(1.-smoothstep(.013,.058,abs(zone.b-.137)));
  float asphalt=smoothstep(.06,.56,road.r);
  float gravel=smoothstep(.12,.56,min(road.g,road.b));
  float earth=smoothstep(.09,.53,road.g);
  float curb=smoothstep(.06,.6,road.b)*(1.-gravel);
  vec2 slab=abs(fract(xy*vec2(1.9,2.7))-.5);
  float crack=(1.-smoothstep(.468,.495,max(slab.x,slab.y)));
  vec3 stone=vec3(.385,.314,.239)*(1.-.25*detail*(1.-crack));
  cover=mix(cover,stone,curb);
  vec3 loam=mix(vec3(.447,.261,.137),vec3(.36,.319,.253),gravel);
  cover=mix(cover,loam*(.24+.79*road.g)*(1.+(flecks.b-.389)*1.13),earth);
  float wet=rainfall*(.75+.25*smoothstep(.18,.65,coarse.a));
  vec3 tar=vec3(.086,.088,.099)*(.18+.88*road.r)*(1.+(grain-.5)*.63);
  cover=mix(cover,tar,asphalt);
  diffuseColor.rgb=cover*grit*(1.-wet*.32);
`

export function groundMaterials(){
 const {atlas,ndvi,bounds}=fieldAtlas(),stone=aggregate()
 const parameters={
   fields:{value:atlas},vegetation:{value:ndvi},terrainBounds:{value:bounds},
   aggregate:{value:stone},season:{value:new T.Vector4()},rainfall:{value:0}
 }
 const palettes={
   winter:[.97,0,.06,.19],spring:[.81,.47,.12,.12],
   summer:[.02,1,1,0],autumn:[.32,.74,.85,.018]
 }
 function update({season,weather}){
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
       uniform sampler2D fields,vegetation,aggregate;
     `+shader.fragmentShader.replace('#include <map_fragment>',layers)
       .replace('#include <roughnessmap_fragment>',`
          float roughnessFactor=roughness-.094*asphalt-.114*wet-.436*asphalt*wet+(flecks.b-.389)*.155;`)
       .replace('#include <normal_fragment_maps>',`
          vec3 perturbation=vec3(flecks.r-.5,0.,flecks.g-.5);
          normal=normalize(normal+mat3(viewMatrix)*perturbation*(.64-.3*asphalt)*detail);`)
   }
   return mat
 }
 return {surface,update,dispose(){atlas.dispose();ndvi.dispose();stone.dispose()}}
}
