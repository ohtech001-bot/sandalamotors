import * as T from 'three'
import {pass,draw,target,noise,skyLookup} from './glsl.js'

// Physically based sky: single Rayleigh and Mie scattering with ozone, one
// ray-marched cloud deck and a matching image-based light for every material.
const {exp,max,min,PI}=Math
const {smoothstep}=T.MathUtils

const scattering=`
 const float ground=6360e3,top=6420e3;
 const vec3 rayleigh=vec3(5.802,13.558,33.1)*1e-6,ozone=vec3(.65,1.881,.085)*1e-6;
 vec2 sphere(vec3 o,vec3 d,float r){
   float b=dot(o,d),h=b*b-dot(o,o)+r*r;
   return h<0.?vec2(1e9,-1e9):vec2(-b-sqrt(h),-b+sqrt(h));
 }
 vec3 depth(float h,float mie){
   return vec3(exp(-h/8000.),mie*exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.));
 }
 vec3 extinction(vec3 d){return exp(-(rayleigh*d.x+3.996e-6*1.11*d.y+ozone*d.z));}
 vec3 atmosphere(vec3 d,vec3 l,float mie){
   vec3 o=vec3(0.,ground+140.,0.);
   float end=sphere(o,d,top).y;
   vec2 g=sphere(o,d,ground);
   if(g.x>0.)end=min(end,g.x);
   float mu=dot(d,l),k=.78,last=0.;
   float pr=.0596831*(1.+mu*mu);
   float pm=.1193662*(1.-k*k)*(1.+mu*mu)/((2.+k*k)*pow(1.+k*k-2.*k*mu,1.5));
   vec3 path=vec3(0.),sumR=vec3(0.),sumM=vec3(0.),multi=vec3(0.);
   for(int i=0;i<24;i++){
     float u=(float(i)+.5)/24.,t=end*u*u,step_=end*(float(i+1)*float(i+1))/576.-last;last+=step_;
     vec3 p=o+d*t;float h=length(p)-ground;
     vec3 q=depth(h,mie)*step_;path+=q;
     vec3 up=normalize(p),light=vec3(0.);
     float reach=sphere(p,l,top).y,was=0.;
     for(int j=0;j<8;j++){
       float v=(float(j)+.5)/8.,s=reach*v*v,w=reach*(float(j+1)*float(j+1))/64.-was;was+=w;
       light+=depth(max(0.,length(p+l*s)-ground),mie)*w;
     }
     float shade=smoothstep(-.09,.02,dot(up,l)+sqrt(max(0.,2.*h/ground)));
     vec3 e=extinction(path+light)*shade;
     sumR+=e*q.x;sumM+=e*q.y;
     // Light scattered more than once keeps twilight and the shaded side of
     // the sky from turning black.
     multi+=extinction(path+light*.42)*(rayleigh*q.x+3.996e-6*q.y)*smoothstep(-.16,.12,dot(up,l));
   }
   return sumR*rayleigh*pr+sumM*3.996e-6*pm+multi*.052;
 }
`
const lutShader=`
 varying vec2 uvs;
 uniform vec3 sun;uniform float mie,overcast,power,day;
 ${scattering}
 void main(){
   float a=(uvs.x-.5)*6.2831853,v=uvs.y*2.-1.,y=sign(v)*v*v;
   vec3 d=vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y));
   // Below the horizon reuse its colour. Terrain covers this area, the
   // lookup only has to stay continuous for haze and reflections.
   d.y=max(d.y,.0025);d=normalize(d);
   vec3 c=atmosphere(d,sun,mie)*power;
   c+=atmosphere(d,normalize(vec3(-sun.x,max(.25,-sun.y),-sun.z)),mie)*vec3(.62,.78,1.)*.11*(1.-day);
   c+=vec3(.021,.0125,.0062)*exp(-d.y*9.)*(1.-day);
   float l=dot(c,vec3(.25,.6,.15));
   vec3 grey=mix(vec3(l),vec3(.016,.025,.052)+day*vec3(.45,.5,.56)*(.62+.38*d.y),.72);
   c=mix(c,grey,overcast);
   c*=mix(1.,.36,smoothstep(0.,-.22,y));
   gl_FragColor=vec4(c,1.);
 }`
const noiseShader=`
 varying vec2 uvs;
 ${noise}
 void main(){
   vec2 p=uvs*8.;
   float base=fbm(p+3.7*vec2(value(p*.5,4.),value(p*.5+9.,4.)),8.);
   vec3 c=cellular(uvs*12.,12.,.95);
   gl_FragColor=vec4(base,fbm(uvs*32.,32.),clamp(1.-c.x*1.9,0.,1.),value(uvs*256.,256.));
 }`

const domeVertex=`
 varying vec3 ray;
 void main(){
   ray=position;
   vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
   gl_Position=p.xyww;
 }`
const domeFragment=`
 varying vec3 ray;
 uniform sampler2D lut,clouds,profile;
 uniform vec3 sun,sunColor;
 uniform float day,cover,overcast,mist,time,ridges;
 uniform sampler2D forks;uniform vec2 strikeAxis;uniform vec3 strikeMask;
 ${skyLookup}
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*43758.5453);}
 float density(vec2 p,float h){
   vec4 a=textureLod(clouds,p*.000037+time*vec2(.0011,.0004),0.);
   vec4 b=textureLod(clouds,p*.00021-time*vec2(.0019,.0007),0.);
   float body=a.r*.78+a.b*.22;
   float d=smoothstep(1.-cover,1.-cover+.24,body+.16);
   float shape=smoothstep(0.,.16,h)*(1.-smoothstep(.38,1.,h/(.35+.75*d)));
   return max(0.,d*shape-(b.g*.52+b.b*.18)*.62*(1.-overcast*.55));
 }
 void main(){
   vec3 d=normalize(ray);
   vec3 color=skyAt(lut,d);
   float up=smoothstep(.0,.05,d.y),mu=dot(d,sun);
   vec2 cell=vec2(atan(d.z,d.x)*190.,asin(clamp(d.y,-1.,1.))*190.);
   float star=hash(floor(cell));
   color+=vec3(.78,.88,1.)*smoothstep(.9945,1.,star)*(1.-smoothstep(.03,.34,length(fract(cell)-.5)))
     *(.55+.45*sin(time*3.+star*900.))*(1.-day)*(1.-overcast)*smoothstep(.04,.3,d.y)*.72;
   float moonDot=dot(d,-sun);
   vec3 lunar=normalize(cross(-sun,vec3(.1,1.,.2)));
   float face=.72+.28*hash(floor(vec2(dot(d,lunar),d.y)*900.));
   color+=vec3(.86,.93,1.)*(1.4*smoothstep(.99985,.9999,moonDot)*face+.055*pow(max(0.,moonDot),420.))*(1.-day)*(1.-overcast*.9);
   vec3 disc=sunColor*(26.*smoothstep(.99988,.99994,mu)+.11*pow(max(0.,mu),900.));
   float veil=1.;
   if(d.y>.012&&cover>.01){
     // March a curved slab so the deck meets the horizon instead of a plane.
     float r=6360e3,b=r*d.y,near_=sqrt(b*b+2.*r*1250.)-b,far_=sqrt(b*b+2.*r*2620.)-b;
     // Low over the horizon the slab is tens of kilometres deep. A bounded
     // march keeps the steps short enough not to show as a pattern.
     far_=min(far_,near_+4200.);
     float step_=(far_-near_)/float(STEPS),t=near_+step_*(.18+.64*hash(gl_FragCoord.xy*.37));
     vec3 lit=vec3(0.);float through=1.;
     vec3 zenith=skyAt(lut,vec3(0.,1.,0.))*1.15+skyAt(lut,normalize(vec3(-sun.x,.18,-sun.z)))*.42;
     float forward=.62+.9*pow(max(0.,mu),7.)+2.6*pow(max(0.,mu),64.);
     for(int i=0;i<STEPS;i++){
       vec2 p=d.xz*t;float h=(sqrt(r*r+2.*t*b+t*t)-r-1250.)/1370.,q=density(p,h);
       if(q>.004){
         float shade=density(p+sun.xz*170.,min(1.,h+.17))+density(p+sun.xz*430.,min(1.,h+.4))*1.4;
         float beam=exp(-shade*2.1),powder=1.-exp(-q*9.);
         float a=1.-exp(-q*min(step_,140.)*.0105);
         lit+=through*a*(sunColor*beam*mix(1.,powder,.3)*forward*(1.-overcast*.8)+zenith*(.46+.5*h));
         through*=1.-a;if(through<.03)break;
       }
       t+=step_;
     }
     // Distant clouds dissolve into the same haze as the hills.
     float haze=exp(-near_*.000021);
     lit=mix(color*(1.-through),lit,haze);
     color=color*through+lit;veil=through;
   }
   color+=disc*veil*(1.-overcast*.94)*up;
   // A closed deck still has structure: darker bellies and brighter gaps.
   if(overcast>.01&&d.y>0.){
     vec2 q=d.xz/(d.y+.11)*.055+time*vec2(.0021,.0009);
     float belly=textureLod(clouds,q,0.).r*.68+textureLod(clouds,q*2.7+.31,0.).g*.32;
     color*=mix(1.,.5+1.05*smoothstep(.26,.74,belly),overcast*(1.-mist)*smoothstep(0.,.2,d.y));
   }
   // The storm of the base game keeps its forks and its timing.
   float power=dot(strikeMask,vec3(1.)),front=dot(d.xz,strikeAxis);
   if(power>.001&&front>.65){
     vec2 q=vec2(.5+dot(d.xz,vec2(strikeAxis.y,-strikeAxis.x))/(front*.59),max(0.,d.y)/(front*.395));
     float fork=dot(texture2D(forks,clamp(q,0.,1.)).rgb,strikeMask)*smoothstep(0.,.07,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));
     vec2 r=q-vec2(.5,.77);
     color+=vec3(.54,.69,1.)*(fork*4.2+power*exp(-dot(r,r)*8.)*.34);
   }
   vec3 ridge=texture2D(profile,vec2(atan(d.z,d.x)*.15915494+.5,.5)).rgb*.249;
   vec3 covers=smoothstep(vec3(-.0009),vec3(.0009),ridge-d.y)*ridges;
   vec3 mist=skyAt(lut,normalize(vec3(d.x,.03,d.z)));
   vec3 earth=vec3(.058,.071,.049)*(.1+day)*(1.-.4*overcast);
   // Level country far away is fully dissolved; only real hills keep a tone.
   vec3 rise=smoothstep(vec3(.001),vec3(.014),ridge);
   color=mix(color,mix(earth,mist,mix(1.,.86,rise.b)),covers.b);
   color=mix(color,mix(earth,mist,mix(1.,.7,rise.g)),covers.g);
   color=mix(color,mix(earth,mist,mix(1.,.5,rise.r)),covers.r);
   gl_FragColor=vec4(color,1.);
 }`
// What the bikes and windows reflect: the same sky above a simple skyline.
const envShader=`
 varying vec2 uvs;
 uniform sampler2D lut;uniform vec3 sun,sunColor;uniform float day,overcast,cover;
 ${skyLookup}
 float hash(float p){return fract(sin(p*127.1)*43758.5453);}
 void main(){
   float a=(uvs.x-.5)*6.2831853,e=(uvs.y-.5)*3.14159265;
   vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));
   vec3 c=skyAt(lut,vec3(d.x,max(.002,d.y),d.z));
   vec3 zenith=skyAt(lut,vec3(0.,1.,0.));
   c=mix(c,(sunColor*.17+zenith*1.3),.42*cover*smoothstep(.1,.45,d.y)*(1.-overcast)*step(.5,hash(floor(uvs.x*22.)+floor(uvs.y*31.)*7.)));
   c+=sunColor*3.2*smoothstep(.985,.999,dot(d,sun))*(1.-overcast);
   vec3 flat_=vec3(.29,.245,.19)*(sunColor*max(0.,sun.y)*.3*(1.-overcast*.8)+zenith*1.1);
   c=mix(c,flat_*(1.+.4*smoothstep(-.5,-.05,d.y)),smoothstep(.004,-.03,d.y));
   float block=floor(uvs.x*46.),roof=.035+.16*hash(block)*step(.24,hash(block+9.));
   float facing=.5+.5*dot(normalize(d.xz),-normalize(sun.xz+.0001));
   vec3 wall=vec3(.6,.52,.41)*(sunColor*.31*facing*(1.-overcast*.8)+zenith*.9)*(.7+.5*hash(block+3.));
   c=mix(c,wall,step(d.y,roof)*step(-.02,d.y));
   gl_FragColor=vec4(min(c,vec3(26.)),1.);
 }`

// Kasten-Young air mass and the same coefficients as the shader keep the
// directional light in step with the colour of the sky around it.
export function sunlight(y,mie,color){
 const degrees=Math.asin(max(-.1,min(1,y)))*180/PI
 const mass=1/(max(.012,y)+.50572*max(.6,degrees+6.07995)**-1.6364)
 const r=8000*mass,m=1200*mass*mie*4.4356e-6,o=15000*mass
 return color.setRGB(exp(-(5.802e-6*r+m+.65e-6*o)),exp(-(13.558e-6*r+m+1.881e-6*o)),exp(-(33.1e-6*r+m+.085e-6*o)))
}

export function createSky(renderer,scene){
 const lut=target(256,128,{wrapS:T.RepeatWrapping}),env=target(256,128,{wrapS:T.RepeatWrapping})
 env.texture.mapping=T.EquirectangularReflectionMapping
 const grain=target(512,512,{type:T.UnsignedByteType,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const sun=new T.Vector3(0,1,0),sunColor=new T.Color(1,1,1)
 const lutPass=pass(lutShader,{sun:{value:sun},mie:{value:1},overcast:{value:0},power:{value:20},day:{value:1}})
 const envPass=pass(envShader,{lut:{value:lut.texture},sun:{value:sun},sunColor:{value:sunColor},day:{value:1},overcast:{value:0},cover:{value:.3}})
 const noisePass=pass(noiseShader)
 const uniforms={lut:{value:lut.texture},clouds:{value:grain.texture},profile:{value:null},sun:{value:sun},sunColor:{value:sunColor},
   day:{value:1},cover:{value:.3},overcast:{value:0},mist:{value:0},time:{value:0},ridges:{value:0},
   forks:{value:null},strikeAxis:{value:new T.Vector2()},strikeMask:{value:new T.Vector3()}}
 const material=new T.ShaderMaterial({vertexShader:domeVertex,fragmentShader:domeFragment,uniforms,side:T.BackSide,depthWrite:false,
   toneMapped:false,fog:false,defines:{STEPS:18}})
 const dome=new T.Mesh(new T.BoxGeometry(),material)
 dome.name='Rayleigh sky';dome.frustumCulled=false;dome.renderOrder=13
 scene.add(dome)
 let pmrem,light,ready=false,lastY=9,lastKey='',lastLight=0,previous
 const state={day:1,overcast:0,mie:1,cover:.3}
 function adopt(){
   // The survey skyline stays in charge of the ridges around the valley.
   previous=[]
   scene.traverse(o=>{
     if(o===dome||!o.material?.uniforms?.profile)return
     const old=o.material.uniforms
     uniforms.profile.value=old.profile.value;uniforms.ridges.value=1
     for(const k of ['forks','strikeAxis','strikeMask'])if(old[k])uniforms[k]=material.uniforms[k]=old[k]
     previous.push(o)
   })
 }
 function update({direction,weather,hour,time=0,tier=2,observed=null}){
   if(!previous)adopt()
   const wet=weather==='rain'||weather==='storm',fog=weather==='fog'
   // A live reading carries the measured cloud cover in per cent.
   const measured=observed?min(1,max(0,observed.cover/100)):-1
   const goal=wet?.93:fog?.86:weather==='cloudy'?(measured<0?.17:.06+.62*smoothstep(measured,.35,1)):0
   const cover=wet?.95:fog?.9:weather==='cloudy'?(measured<0?.66:.5+.42*measured):measured<0?.39:.24+.24*measured
   sun.copy(direction)
   const day=smoothstep(direction.y,-.13,.16)
   Object.assign(state,{day,overcast:goal,mie:fog?7:wet?3.4:weather==='cloudy'?2.1:1.25,cover})
   sunlight(max(direction.y,.004),state.mie,sunColor)
   sunColor.multiplyScalar(3.7*smoothstep(direction.y,-.055,.03)*(1-goal*.88))
   uniforms.day.value=day;uniforms.cover.value=cover;uniforms.overcast.value=goal;uniforms.mist.value=fog?1:0;uniforms.time.value=time
   const steps=tier>=3?26:tier>=2?18:9
   if(material.defines.STEPS!==steps){material.defines.STEPS=steps;material.needsUpdate=true}
   const key=weather+Math.round(hour*30)+':'+Math.round(goal*25)+':'+Math.round(cover*25)
   if(ready&&key===lastKey)return state
   lastKey=key
   const old=renderer.getRenderTarget()
   if(!ready)draw(renderer,noisePass,grain)
   const u=lutPass.uniforms
   u.mie.value=state.mie;u.overcast.value=goal;u.day.value=day
   draw(renderer,lutPass,lut)
   if(!ready||Math.abs(direction.y-lastY)>.021||lastLight!==weather+Math.round(goal*12)){
     lastY=direction.y;lastLight=weather+Math.round(goal*12)
     envPass.uniforms.day.value=day;envPass.uniforms.overcast.value=goal;envPass.uniforms.cover.value=cover
     draw(renderer,envPass,env)
     pmrem??=new T.PMREMGenerator(renderer)
     const next=pmrem.fromEquirectangular(env.texture)
     light?.dispose();light=next
   }
   renderer.setRenderTarget(old)
   ready=true
   return state
 }
 return {lut:lut.texture,noise:grain.texture,sun,sunColor,dome,update,state,
   get light(){return light?.texture},
   get strike(){const m=uniforms.strikeMask.value;return m.x+m.y+m.z},
   show(on){dome.visible=on;for(const o of previous||[])o.visible=!on},
   invalidate(){ready=false;lastKey=''},
   dispose(){
     dome.removeFromParent();dome.geometry.dispose();material.dispose()
     for(const m of [lutPass,envPass,noisePass])m.dispose()
     for(const t of [lut,env,grain,light])t?.dispose()
     pmrem?.dispose()
   }}
}
