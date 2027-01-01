import * as T from 'three'
import {visorRain} from './atmosphere.js'
import {weatherVolume} from './stormSky.js'
import {airLight} from './daylight.js'
import environment from './assets/fast/horizon.webp'
import {geo,height} from './geo.js'
import {sampleGrid} from './data.js'

const color=v=>new T.Color(v)
const {sin,cos,PI}=Math
const {smoothstep}=T.MathUtils
const limestone=color(0xd8c9af),wetGround=color(0x858c99),duskGround=color(0x645978)
const haze=color(0xbad6e6),amber=color(0xf8b78c),night=color(0x263659),storm=color(0x899bae)
const sunDay=color(0xfff6e8),sunLow=color(0xff975b),moon=color(0x99afff)

// Approximate solar time, not a clock or a weather service. South is +Z.
export function sunVector(hour,season,v){
 const lat=geo.origin.lat*PI/180
 const decl=(season==='winter'?-21:season==='summer'?21:season==='spring'?8:-8)*PI/180
 const h=(hour-12)*PI/12
 return v.set(-cos(decl)*sin(h),sin(lat)*sin(decl)+cos(lat)*cos(decl)*cos(h),
    sin(lat)*cos(decl)*cos(h)-cos(lat)*sin(decl)).normalize()
}
// Project the sampled skyline beyond the fogged chunk boundary into three
// angular traces. This keeps the actual distant ridge shapes on small GPUs
// without pushing the camera far plane out to 10 km.
function skyline(){
 const n=512,values=new Uint8Array(n*4)
 const tex=new T.DataTexture(values,n,1)
 tex.wrapS=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter
 let a=Infinity,b=0
 function update(x,z){
   const g=geo.horizon
   if(!g||Math.hypot(x-a,z-b)<64)return
   a=x;b=z
   const eye=height(x,z)+2.6
   const east=g.x0+g.step*(g.width-1),south=g.z0+g.step*(g.depth-1)
   for(let i=0;i<n;i++){
     const theta=((i+.5)/n-.5)*PI*2,dx=cos(theta),dz=sin(theta)
     const p=i*4
     values[p]=values[p+1]=values[p+2]=0;values[p+3]=255
     for(let range=940;range<10000;range+=g.step){
       const u=x+range*dx,v=z+range*dz
       if(u<g.x0||u>east||v<g.z0||v>south)break
       const dy=sampleGrid(g,u,v)-eye
       const project=dy/Math.hypot(range,dy)
       const j=p+(range<2850?0:range<5430?1:2)
       values[j]=Math.max(values[j],Math.min(255,Math.round(1024*project)))
     }
   }
   tex.needsUpdate=true
 }
 return {tex,update}
}
function sky(group,env,solar,horizon,ridges,clouds){
 const uniforms={skyTexture:{value:env},lightDir:{value:solar},mist:{value:horizon},
   profile:{value:ridges.tex},...clouds.uniforms,
   cloudTime:{value:0},day:{value:1},evening:{value:0},overcast:{value:0}}
 const material=new T.ShaderMaterial({depthWrite:false,side:T.BackSide,uniforms,
  vertexShader:`
  varying vec3 ray;
  void main(){
    ray=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
  }`,
  fragmentShader:`
  varying vec3 ray;
  uniform sampler2D skyTexture,profile;
  uniform vec3 lightDir,mist;
  uniform float day,evening,overcast,cloudTime;
  ${airLight}
  ${clouds.shader}
  void main(){
    vec3 d=normalize(ray);
    float h=max(0.,d.y);
    vec2 uv=vec2(.5+atan(d.z,d.x)*.15915494,.5+asin(min(.9999,h))*.31830989);
    vec2 clouds=vec2(fract(uv.x+cloudTime),uv.y);
    vec3 sampleCloud=texture2D(skyTexture,clouds).rgb;
    float gap=length((clouds-vec2(.686,.54))*vec2(2.,1.));
    sampleCloud=mix(texture2D(skyTexture,vec2(fract(clouds.x+.21),uv.y)).rgb,sampleCloud,smoothstep(.04,.17,gap));
    float masses=smoothstep(.014,.94,sampleCloud.r-.26*sampleCloud.b+.03);
    vec3 blue=mix(vec3(.009,.016,.052),clearAtmosphere(d,lightDir),day);
    blue=mix(blue,vec3(.067,.11,.255),evening*.26);
    blue=mix(blue,vec3(.105,.14,.179)*(.14+.86*day),overcast);
    vec3 sky=mix(mist,blue,smoothstep(.0,.32,h));
    vec2 cell=uv*vec2(1200.,600.);
    float stars=fract(sin(dot(floor(cell),vec2(41.7,38.1)))*163.92);
    sky+=smoothstep(.997,1.,stars)*(1.-smoothstep(.04,.38,length(fract(cell)-.5)))*(1.-day)*smoothstep(.11,.51,h);
    vec3 litCloud=mix(vec3(.905,.959,1.),vec3(1.,.53,.3),evening);
    litCloud=mix(litCloud,vec3(.496,.524,.546),overcast);
    sky=mix(sky,litCloud*(.039+.961*day),masses*smoothstep(.02,.19,h)*.52);
    float glow=max(0.,dot(lightDir,d));
    float disc=1.-smoothstep(.014,.017,length(d-lightDir));
    vec3 beam=mix(vec3(1.,.91,.81),vec3(1.,.457,.183),evening);
    sky+=beam*(9.*disc+1.7*pow(glow,390.)+.25*pow(glow,17.))*(1.-overcast)*(1.-masses*.85)*smoothstep(-.03,.008,d.y);
    sky+=vec3(.65,.77,.88)*(1.-smoothstep(.011,.013,length(d+lightDir)))*(1.-overcast)*(1.-day);
    sky=cloudLayer(sky,d,lightDir,day,evening,overcast);
    vec3 ridge=texture2D(profile,vec2(uv.x,.5)).rgb*.249;
    vec3 cover=smoothstep(vec3(-.0011),vec3(.0011),ridge-d.y);
    vec3 rangeColor=mist*mix(vec3(.47,.603,.665),vec3(.69,.476,.46),evening);
    float occlusion=max(max(.49*cover.g,.34*cover.b),.68*cover.r);
    sky=mix(sky,rangeColor,occlusion*(1.-overcast)*smoothstep(-.027,.009,d.y));
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})
 const mesh=new T.Mesh(new T.BoxGeometry(),material)
 mesh.frustumCulled=false;mesh.renderOrder=12;group.add(mesh)
 return uniforms
}

function showers(group,low){
 let seed=312
 const random=()=>((seed=(seed*16807)%2147483647)/2147483647)
 const visor=visorRain(group,low,random)
 const geometry=new T.BufferGeometry(),coords=[]
 for(let i=0;i<(low?420:990);i++){
   const x=random(),y=random(),z=random()
   coords.push(x,y,z,x,y,z)
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 const time={value:0}
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time},
   vertexShader:`
    varying float opacity;
    uniform float time;
    void main(){
      vec3 p=fract(position+vec3(time*.06,-time*1.15,.0)+cameraPosition*vec3(-1./27.,-1./14.,-1./27.));
      vec3 delta=(p-.5)*vec3(27.,14.,27.);
      delta+=vec3(.044,-.47,0.)*mod(float(gl_VertexID),2.);
      opacity=.24*smoothstep(.42,3.,length(delta))*(1.-smoothstep(8.,14.,length(delta)));
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+delta,1.);
    }`,
   fragmentShader:`
    varying float opacity;
    void main(){ gl_FragColor=vec4(.82,.88,.945,opacity); }`})
 const falling=new T.LineSegments(geometry,material)
 falling.frustumCulled=false;group.add(falling)
 return (t,speed,raining,motion)=>{
    falling.visible=raining
    time.value=t
    visor(t,speed,raining&&motion?innerHeight:0)
 }
}
export function valleySky(scene,group,settings){
 const env=new T.TextureLoader().load(environment)
 env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace
 scene.environment=env
 scene.fog=new T.FogExp2(haze.clone(),.0022)
 const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(0xdceaff,0xc4a382,1.04)
 const beam=new T.SpotLight(0xfff6dc,0,48,.365,.64,1.45)
 group.add(sun,sun.target,ambient,beam,beam.target)
 const low=settings.graphics===0
 sun.castShadow=true
 const size=[1024,1536,2048,3072][settings.graphics??1]
 sun.shadow.mapSize.setScalar(size)
 const w=low?48:64
 Object.assign(sun.shadow.camera,{left:-w,right:w,top:w,bottom:-w,near:1,far:530})
 sun.shadow.normalBias=.034;sun.shadow.bias=-.000085
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.autoUpdate=false
 const ridges=skyline(),volume=weatherVolume(settings.graphics??1)
 const direction=new T.Vector3(),uniforms=sky(group,env,direction,scene.fog.color,ridges,volume)
 const rain=showers(group,low)
 let lastHour=-42,lastSeason,lastX=Infinity,lastZ=0,t=0,stormAge=0
 function update(player,dt,settings){
   const {season='spring',weather='clear',hour=16,reduceMotion=false}=settings
   const wet=weather==='rain',fog=weather==='fog'
   const observed=settings.conditions
   const clouds=wet?.94:fog?.83:observed?observed.cover*.0092:weather==='cloudy'?.67:0
   const {x,z,a=0}=player
   ridges.update(x,z)
   t+=dt
   if(settings.sun)direction.copy(settings.sun)
   else sunVector(hour,season,direction)
   const day=smoothstep(direction.y,-.155,.185),lamps=1-smoothstep(direction.y,-.085,.145)
   const gold=smoothstep(direction.y,-.16,.045)*(1-smoothstep(direction.y,.095,.41))*(1-.72*clouds)
   uniforms.day.value=day
   uniforms.evening.value=gold
   uniforms.overcast.value=clouds
   uniforms.cloudTime.value=reduceMotion?0:t*.00076*(observed?Math.min(3,.3+observed.wind/16):1)
   stormAge=wet&&!reduceMotion?stormAge+dt:0
   volume.update(t,stormAge,reduceMotion,a)
   rain(t,player.v||0,wet,!reduceMotion)
   scene.fog.density=fog?.013:wet?.0047:low?.0036:.00249
   scene.fog.color.copy(haze).lerp(amber,gold).lerp(storm,clouds).lerp(night,1-day)
   scene.environmentIntensity=.16+.54*day*(1.-clouds*.52)
   ambient.intensity=.61+.49*day+.25*clouds
   ambient.color.copy(haze).lerp(sunDay,gold*.46).lerp(moon,1-day)
   // Pale walls and limestone return a broad warm fill. When the road
   // darkens under rain, taper the bounce without dimming the horizon.
   ambient.groundColor.copy(limestone).lerp(wetGround,wet?.88:clouds*.3).lerp(duskGround,1-day)
   sun.intensity=(.43+2.52*day)*(1-.86*clouds)
   sun.color.copy(sunDay).lerp(sunLow,gold).lerp(moon,1-day)
   if(Math.abs(hour-lastHour)>.05||lastSeason!==season||Math.abs(x-lastX)+Math.abs(z-lastZ)>21){
     lastHour=hour;lastSeason=season;lastX=x;lastZ=z
     sun.target.position.set(x,height(x,z),z)
     sun.position.copy(direction)
     if(direction.y<-.02)sun.position.negate()
     sun.position.y=Math.max(.29,sun.position.y)
     sun.position.normalize().multiplyScalar(243).add(sun.target.position)
     sun.shadow.needsUpdate=true
   }
   const dx=-sin(a),dz=-cos(a),y=height(x,z)
   beam.position.set(x+dx*1.57,y+.94,z+dz*1.57)
   beam.target.position.set(x+dx*16,height(x+dx*16,z+dz*16),z+dz*16)
   beam.intensity=settings.walking?0:lamps*115+(wet||fog?42:0)
   return lamps
 }
 return {update,sun,beam,dispose(){
    sun.shadow.dispose();scene.fog=null;scene.environment=null;env.dispose();ridges.tex.dispose();volume.dispose()
    group.traverse(o=>{if(o.geometry){o.geometry.dispose();o.material.dispose()}})
 }}
}
