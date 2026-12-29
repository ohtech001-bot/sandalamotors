import * as T from 'three'
import {pass,draw,target,warm,skyLookup} from './glsl.js'

const {min,max}=Math

// Cinematic frame: HDR scene, ambient occlusion with ray-marched contact
// shadows, screen-space reflections on wet streets, volumetric light, camera
// motion blur, bloom, exposure adaptation and an ACES film curve.
// Reflections and contact shadows trace rays through the depth buffer. They
// see what is on screen, which is the honest limit of the technique.
const common=`
 varying vec2 uvs;
 uniform sampler2D depthMap;
 uniform mat4 unproject,view,toWorld;uniform mat4 lens;
 uniform vec2 texel;uniform float frame;
 float rawDepth(vec2 p){return textureLod(depthMap,p,0.).r;}
 vec3 position3(vec2 p,float z){vec4 v=unproject*vec4(vec3(p,z)*2.-1.,1.);return v.xyz/v.w;}
 vec3 at(vec2 p){return position3(p,rawDepth(p));}
 float dither(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*mod(frame,64.),vec2(.06711056,.00583715))));}
 vec3 faceNormal(vec2 p,vec3 c){
   vec3 l=c-at(p-vec2(texel.x,0.)),r=at(p+vec2(texel.x,0.))-c;
   vec3 b=c-at(p-vec2(0.,texel.y)),t=at(p+vec2(0.,texel.y))-c;
   vec3 dx=abs(l.z)<abs(r.z)?l:r,dy=abs(b.z)<abs(t.z)?b:t;
   return normalize(cross(dx,dy));
 }
`
const occlusionShader=common+`
 uniform vec3 sunView;uniform float contact;
 void main(){
   float z=rawDepth(uvs);
   if(z>=1.){gl_FragColor=vec4(1.);return;}
   vec3 p=position3(uvs,z),n=faceNormal(uvs,p);
   float grain=dither(gl_FragCoord.xy),far_=-p.z,sum=0.;
   float radius=1.25+min(2.6,far_*.035);
   vec2 reach=min(vec2(.13),radius*vec2(lens[0][0],lens[1][1])*.5/far_);
   for(int i=0;i<DIRECTIONS;i++){
     float a=(float(i)+grain)*6.2831853/float(DIRECTIONS);
     vec2 dir=vec2(cos(a),sin(a))*reach;
     for(int j=0;j<STEPS;j++){
       float u=(float(j)+.35+.6*fract(grain*7.31+float(i)*.37))/float(STEPS);
       vec3 v=at(uvs+dir*u*u)-p;
       float d=dot(v,v);
       sum+=max(0.,dot(v,n)*inversesqrt(d+.0001)-.09)*max(0.,1.-d/(radius*radius));
     }
   }
   float ao=clamp(1.-sum*2.35/float(DIRECTIONS*STEPS),0.,1.);
   // A short ray toward the sun grounds tyres, feet, kerbs and window sills,
   // where one shadow map over 136 metres has no resolution left.
   float lit=1.;
   if(contact>0.&&far_<70.){
     float facing=dot(n,sunView);
     if(facing>.02){
       float len=.16+far_*.014;vec3 o=p+n*(.008+far_*.0011);
       for(int i=0;i<SHADOW;i++){
         vec3 q=o+sunView*len*(float(i)+grain)/float(SHADOW);
         vec4 c=lens*vec4(q,1.);vec2 s=c.xy/c.w*.5+.5;
         if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)break;
         float gap=at(s).z-q.z;
         if(gap>.006+far_*.0008&&gap<len*1.4){lit=0.;break;}
       }
       lit=mix(1.,lit,contact*smoothstep(.02,.2,facing)*(1.-smoothstep(45.,70.,far_)));
     }
   }
   gl_FragColor=vec4(ao,lit,0.,1.);
 }`
const beamShader=common+`
 uniform sampler2DShadow shadowMap;uniform mat4 shadowMatrix;
 uniform vec3 eye,sun,sunColor,beamAt,beamTo;uniform float shadowReady,haze,lamps,beamPower,wet,ground;
 uniform sampler2D noiseMap;uniform float time;
 void main(){
   float z=rawDepth(uvs);
   vec3 p=(toWorld*vec4(position3(uvs,min(z,.99999)),1.)).xyz,ray=p-eye;
   float len=length(ray);vec3 d=ray/len;len=min(len,RANGE);
   float mu=dot(d,sun),g=.8;
   float phase=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)+.012;
   float grain=dither(gl_FragCoord.xy),through=1.;
   vec3 sum=vec3(0.);
   for(int i=0;i<STEPS;i++){
     float u=(float(i)+grain)/float(STEPS),t=len*u*u,step_=len*(2.*u+1./float(STEPS))/float(STEPS);
     vec3 q=eye+d*t;
     float lift=q.y-ground;
     float body=haze*exp(-max(0.,lift)*.055)*(.62+.76*textureLod(noiseMap,q.xz*.0061+vec2(time*.004,q.y*.013),0.).g);
     float lit=1.;
     vec4 s=shadowMatrix*vec4(q,1.);s.xyz/=s.w;
     if(shadowReady>.5&&all(greaterThan(s.xyz,vec3(0.)))&&all(lessThan(s.xyz,vec3(1.))))lit=textureLod(shadowMap,vec3(s.xy,s.z-.0012),0.);
     vec3 light=sunColor*phase*lit;
     if(beamPower>0.){
       vec3 v=q-beamAt;float r=length(v),c=dot(v/r,beamTo);
       light+=vec3(1.,.93,.79)*beamPower*smoothstep(.935,.992,c)*smoothstep(.12,1.4,r)/(1.+r*r*.16)*.085;
     }
     float a=1.-exp(-body*step_);
     sum+=light*a*through;through*=1.-a;
   }
   gl_FragColor=vec4(sum,through);
 }`
const wetness=`
 uniform sampler2D noiseMap,roadMap;uniform vec4 roadFrame;uniform float wet,puddles,time,rain;
 // x: film of water, y: standing water. Low, worn patches fill up first.
 vec2 water(vec3 p){
   float street=texture2D(roadMap,(p.xz-roadFrame.xy)*roadFrame.zw).r;
   float broad=texture2D(noiseMap,p.xz*.0171).r,fine=texture2D(noiseMap,p.zx*.093).g;
   float edge=smoothstep(.15,.42,street)*(1.-smoothstep(.62,.98,street));
   float pool=smoothstep(.575-.17*puddles,.655-.13*puddles,broad*.72+fine*.27+edge*.055)*smoothstep(.12,.4,street)*step(.01,puddles);
   return vec2(wet*smoothstep(.1,.45,street),pool);
 }`
const reflectionShader=common+wetness+`
 uniform sampler2D sceneMap,lut;uniform vec3 eye;
 ${skyLookup}
 void main(){
   gl_FragColor=vec4(0.);
   float z=rawDepth(uvs);if(z>=1.)return;
   vec3 v=position3(uvs,z);if(-v.z>120.)return;
   vec3 n=faceNormal(uvs,v),p=(toWorld*vec4(v,1.)).xyz,wn=normalize(mat3(toWorld)*n);
   if(wn.y<.9)return;
   vec2 w=water(p);if(max(w.x,w.y)<.01)return;
   float grain=dither(gl_FragCoord.xy);
   vec2 ripple=(texture2D(noiseMap,p.xz*.71+time*vec2(.05,.031)).gb-.5)*.012*w.y;
   if(rain>.5){
     // Raindrop rings, one per cell and beat.
     for(int k=0;k<2;k++){
       vec2 g=p.xz*(2.4+float(k)*1.3)+float(k)*7.3,i=floor(g),f=fract(g)-.5;
       float h=fract(sin(dot(i,vec2(41.3,289.7)))*4375.85),t=fract(time*1.15+h);
       vec2 o=f-(vec2(fract(h*17.),fract(h*53.))-.5)*.5;float r=length(o);
       ripple+=normalize(o+.0001)*sin((r-t*.46)*62.)*smoothstep(.055,0.,abs(r-t*.46))*(1.-t)*.05*max(w.y,.3*w.x);
     }
   }
   // Water film over rough asphalt smears highlights towards the viewer.
   float rough=(1.-w.y)*.075;
   vec3 m=normalize(vec3(ripple.x+(grain-.5)*rough,1.,ripple.y+(fract(grain*13.7)-.5)*rough));
   vec3 d=normalize(p-eye),r=reflect(d,m);r.y=max(r.y,.012);
   vec3 ray=normalize(mat3(view)*r);
   float f=.02+.98*pow(1.-max(0.,-dot(d,m)),5.);
   vec3 c=skyAt(lut,normalize(r));
   float stride=.16,t=.05+stride*grain;bool hit=false;vec2 s=uvs;
   for(int i=0;i<STEPS;i++){
     vec3 q=v+vec3(0.,0.,0.)+ray*t;
     if(q.z>-.1)break;
     vec4 e=lens*vec4(q,1.);s=e.xy/e.w*.5+.5;
     if(s.x<0.||s.x>1.||s.y>1.||s.y<0.)break;
     float dz=at(s).z-q.z;
     if(dz>0.&&dz<stride*1.8+.25){
       float lo=t-stride,hi=t;
       for(int j=0;j<5;j++){
         float mid=(lo+hi)*.5;q=v+ray*mid;e=lens*vec4(q,1.);s=e.xy/e.w*.5+.5;
         if(at(s).z-q.z>0.)hi=mid;else lo=mid;
       }
       hit=true;break;
     }
     stride*=1.19;t+=stride;
   }
   if(hit&&rawDepth(s)<1.){
     vec2 b=abs(s-.5)*2.;float fade=(1.-smoothstep(.82,1.,b.x))*(1.-smoothstep(.88,1.,b.y));
     c=mix(c,min(texture2D(sceneMap,s).rgb,vec3(14.)),fade);
   }
   float amount=max(w.y,w.x*.47)*mix(f,1.,.07*w.y)*(1.-smoothstep(80.,120.,-v.z));
   gl_FragColor=vec4(c*amount,amount);
 }`
const blurShader=common+`
 uniform sampler2D source;uniform vec2 unit;
 void main(){
   float z=at(uvs).z,total=0.;vec4 sum=vec4(0.);
   for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
     vec2 p=uvs+(vec2(i,j)+.0)*unit;
     float w=exp(-abs(at(p).z-z)*(4./(.4-z*.05))-float(i*i+j*j)*.13);
     sum+=texture2D(source,p)*w;total+=w;
   }
   gl_FragColor=sum/max(total,.0001);
 }`
const composeShader=common+wetness+`
 uniform sampler2D sceneMap,occlusion,beams,mirror,lut;uniform vec3 eye,sun,sunColor;
 uniform vec2 halfTexel;uniform float fogDensity,ground,useOcclusion,useBeams,useMirror,overcast,day,occlusionPower;
 ${skyLookup}
 vec4 soft(sampler2D map,float z){
   // Nearest-depth upsampling keeps half-resolution effects inside edges.
   vec4 best=vec4(0.);float total=0.;
   for(int i=0;i<2;i++)for(int j=0;j<2;j++){
     vec2 p=uvs+(vec2(i,j)-.5)*halfTexel;
     float w=1./(.004+abs(at(p).z-z)/(1.-z*.06));
     best+=texture2D(map,p)*w;total+=w;
   }
   return best/total;
 }
 void main(){
   vec4 base=texture2D(sceneMap,uvs);vec3 c=max(base.rgb,0.);
   float z=rawDepth(uvs);
   vec3 v=position3(uvs,min(z,.999999)),p=(toWorld*vec4(v,1.)).xyz,ray=p-eye;
   float len=length(ray);vec3 d=ray/len;
   if(z<1.){
     float l=dot(c,vec3(.25,.6,.15));
     if(useOcclusion>.5){
       vec2 a=soft(occlusion,v.z).rg;
       float o=pow(a.r,occlusionPower);
       // Bounce light tints creases with the surface colour instead of ink.
       vec3 tint=c/max(max(c.r,max(c.g,c.b)),.001);
       vec3 multi=max(vec3(o),pow(vec3(o),mix(vec3(1.),vec3(.55),tint)));
       c*=mix(multi,vec3(1.),smoothstep(1.4,4.,l));
       c*=mix(1.,.42+.58*a.g,(1.-overcast)*day);
     }
     // Sun-bleached asphalt is a neutral grey, slightly warm where it wears.
     float street=smoothstep(.2,.5,texture2D(roadMap,(p.xz-roadFrame.xy)*roadFrame.zw).r);
     if(street>0.&&normalize(mat3(toWorld)*faceNormal(uvs,v)).y>.9){float g=dot(c,vec3(.3,.59,.11));c=mix(c,g*vec3(1.045,1.,.945),street*.72*smoothstep(.02,-.06,c.r-c.b));}
     if(wet+puddles>0.){
       vec2 w=water(p);
       vec3 n=normalize(mat3(toWorld)*faceNormal(uvs,v));
       float flat_=smoothstep(.86,.95,n.y);w*=flat_;
       c*=1.-.4*w.x*.6-.5*w.y*.8;
       if(useMirror>.5){vec4 m=soft(mirror,v.z);c=c*(1.-m.a*flat_)+m.rgb*flat_;}
     }
     // Aerial perspective: haze takes the colour of the sky behind it, so
     // hills facing the sun glow and the opposite side stays blue.
     float dense=fogDensity*len;
     float layer=exp(-max(0.,(p.y+eye.y)*.5-ground)*.012);
     float fog=1.-exp(-dense*dense*mix(1.,layer,.6));
     vec3 h=skyAt(lut,normalize(vec3(d.x,max(.028,d.y),d.z)));
     c=mix(c,h,fog);
   }
   if(useBeams>.5){vec4 b=soft(beams,v.z);c=c*mix(1.,b.a,step(z,.99999))+b.rgb;}
   gl_FragColor=vec4(min(c,vec3(60.)),1.);
 }`
const downShader=`
 varying vec2 uvs;uniform sampler2D source;uniform vec2 texel;uniform float first;
 vec3 tap(vec2 o){return texture2D(source,uvs+o*texel).rgb;}
 float weight(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b)));}
 void main(){
   vec3 a=tap(vec2(-1,-1)),b=tap(vec2(1,-1)),c=tap(vec2(-1,1)),d=tap(vec2(1,1)),e=tap(vec2(0.));
   vec3 s;
   if(first>.5){
     float wa=weight(a),wb=weight(b),wc=weight(c),wd=weight(d),we=weight(e)*2.;
     s=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);
     float l=max(s.r,max(s.g,s.b));
     s*=smoothstep(.55,2.1,l)*.94+.06;
   }else s=(a+b+c+d)*.19+e*.24;
   gl_FragColor=vec4(s,1.);
 }`
const upShader=`
 varying vec2 uvs;uniform sampler2D source,base;uniform vec2 texel;uniform float mixIn;
 void main(){
   vec3 s=vec3(0.);
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
     s+=texture2D(source,uvs+vec2(i,j)*texel).rgb*float((2-abs(i))*(2-abs(j)));
   gl_FragColor=vec4(mix(texture2D(base,uvs).rgb,s/16.,mixIn),1.);
 }`
const meterShader=`
 varying vec2 uvs;uniform sampler2D source,last;uniform float rate;
 void main(){
   float s=0.;
   for(int i=0;i<8;i++)for(int j=0;j<6;j++){
     vec2 p=(vec2(i,j)+.5)/vec2(8.,6.);
     s+=log(max(.004,dot(textureLod(source,p,0.).rgb,vec3(.25,.6,.15))));
   }
   float now=s/48.,was=texture2D(last,vec2(.5)).r;
   gl_FragColor=vec4(rate>=1.?now:mix(was,now,rate),0.,0.,1.);
 }`
const finalShader=common+`
 uniform sampler2D image,bloom,meter;
 uniform mat4 before,rider;uniform float blur,bloomPower,exposure,vignette,grain,meterReady,sharpen,flash;
 uniform vec3 lift,gain;uniform float contrast,saturation;
 vec3 film(vec3 c){
   // Stephen Hill's fit of the ACES reference and output transforms.
   const mat3 i=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);
   const mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
   c=i*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);
   return clamp(o*c,0.,1.);
 }
 void main(){
   vec3 c=texture2D(image,uvs).rgb;
   if(sharpen>0.){
     vec3 a=texture2D(image,uvs+vec2(texel.x,0.)).rgb,b=texture2D(image,uvs-vec2(texel.x,0.)).rgb;
     vec3 d=texture2D(image,uvs+vec2(0.,texel.y)).rgb,e=texture2D(image,uvs-vec2(0.,texel.y)).rgb;
     vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
     c=clamp(c+(c*4.-a-b-d-e)*sharpen,lo,hi);
   }
   if(blur>0.){
     float z=rawDepth(uvs);
     vec4 w=toWorld*vec4(position3(uvs,min(z,.99999)),1.);
     vec3 q=(rider*w).xyz;
     // The rider moves with the camera. Test against a box around the bike so
     // only the world streaks past.
     float self_=step(abs(q.x),.95)*step(.055,q.y)*step(q.y,2.2)*step(-2.35,q.z)*step(q.z,1.05);
     vec4 o=before*w;vec2 s=(uvs-(o.xy/o.w*.5+.5))*blur*(1.-self_);
     float n=length(s);s*=min(1.,.03/max(n,.00001));
     if(n>.0006){
       vec3 sum=c;float total=1.,g=dither(gl_FragCoord.xy)-.5;
       for(int i=0;i<SAMPLES;i++){
         vec2 p=uvs+s*((float(i)+.5+g)/float(SAMPLES)-.5);
         vec3 r=(rider*(toWorld*vec4(position3(p,min(rawDepth(p),.99999)),1.))).xyz;
         float k=1.-step(abs(r.x),.95)*step(.055,r.y)*step(r.y,2.2)*step(-2.35,r.z)*step(r.z,1.05);
         sum+=min(textureLod(image,p,0.).rgb,vec3(20.))*k;total+=k;
       }
       c=sum/total;
     }
   }
   c=mix(c,texture2D(bloom,uvs).rgb,bloomPower);
   float adapt=1.;
   if(meterReady>.5)adapt=clamp(pow(.17/exp(texture2D(meter,vec2(.5)).r),.42),.68,1.62);
   c*=exposure*adapt;
   vec2 e=(uvs-.5)*vec2(1.,.82);
   c*=1.-vignette*smoothstep(.18,.86,dot(e,e)*2.4);
   c=film(c);
   c=pow(c,vec3(.4545));
   float l=dot(c,vec3(.2126,.7152,.0722));
   c=mix(vec3(l),c,saturation);
   c=(c-.5)*contrast+.5;
   c=c*gain+lift*(1.-c);
   c+=flash*(1.-c);
   float n=fract(sin(dot(gl_FragCoord.xy+mod(frame,97.)*3.1,vec2(12.9898,78.233)))*43758.5453)-.5;
   c+=n*(grain*(1.-l*.7)+.0039);
   gl_FragColor=vec4(c,1.);
 }`

const u=v=>({value:v})
export function createPipeline(renderer){
 const shared={depthMap:u(null),unproject:u(new T.Matrix4()),view:u(new T.Matrix4()),toWorld:u(new T.Matrix4()),lens:u(new T.Matrix4()),texel:u(new T.Vector2()),frame:u(0)}
 const eye=u(new T.Vector3()),sun=u(new T.Vector3()),sunColor=u(new T.Color()),lut=u(null),noiseMap=u(null),time=u(0),ground=u(0)
 const moist={noiseMap,roadMap:u(null),roadFrame:u(new T.Vector4()),wet:u(0),puddles:u(0),time,rain:u(0)}
 const occlusion=pass(occlusionShader,{...shared,sunView:u(new T.Vector3()),contact:u(1)},{defines:{DIRECTIONS:5,STEPS:4,SHADOW:10}})
 const beam=pass(beamShader,{...shared,eye,sun,sunColor,ground,time,noiseMap,shadowMap:u(null),shadowMatrix:u(new T.Matrix4()),shadowReady:u(0),
   haze:u(.004),lamps:u(0),wet:moist.wet,beamAt:u(new T.Vector3()),beamTo:u(new T.Vector3()),beamPower:u(0)},{defines:{STEPS:14,RANGE:'95.'}})
 const mirror=pass(reflectionShader,{...shared,...moist,eye,lut,sceneMap:u(null)},{defines:{STEPS:26}})
 const smooth=pass(blurShader,{...shared,source:u(null),unit:u(new T.Vector2())})
 const compose=pass(composeShader,{...shared,...moist,eye,sun,sunColor,lut,ground,sceneMap:u(null),occlusion:u(null),beams:u(null),mirror:u(null),halfTexel:u(new T.Vector2()),
   fogDensity:u(.0025),useOcclusion:u(0),useBeams:u(0),useMirror:u(0),overcast:u(0),day:u(1),occlusionPower:u(1.25)})
 const down=pass(downShader,{source:u(null),texel:u(new T.Vector2()),first:u(0)})
 const up=pass(upShader,{source:u(null),base:u(null),texel:u(new T.Vector2()),mixIn:u(.6)})
 const metering=pass(meterShader,{source:u(null),last:u(null),rate:u(1)})
 const finish=pass(finalShader,{...shared,image:u(null),bloom:u(null),meter:u(null),before:u(new T.Matrix4()),rider:u(new T.Matrix4()),blur:u(0),bloomPower:u(.06),
   exposure:u(1),vignette:u(.3),grain:u(.012),meterReady:u(0),sharpen:u(0),flash:u(0),lift:u(new T.Vector3()),gain:u(new T.Vector3(1,1,1)),contrast:u(1.05),saturation:u(1.06)},{defines:{SAMPLES:8}})
 const materials=[occlusion,beam,mirror,smooth,compose,down,up,metering,finish]
 const size=new T.Vector2(),viewProjection=new T.Matrix4(),last=new T.Matrix4()
 let set=null,compiled=false,signature='',meters=null,flip=0,metered=false,fresh=true,frame=0
 const stats={passes:0,width:0,height:0}
 function release(){
   if(!set)return
   for(const t of [set.scene,set.color,set.half,set.a,set.shade,set.b,set.c,...set.mips,...set.ups])t?.dispose()
   set.scene.depthTexture?.dispose();set=null
 }
 function allocate(tier){
   renderer.getDrawingBufferSize(size)
   const w=Math.max(2,size.x),h=Math.max(2,size.y),samples=tier>=2?4:2
   const key=[w,h,samples,tier>=2].join()
   if(key===signature&&set)return
   release();signature=key;fresh=true
   const depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
   const scene=target(w,h,{samples,depthBuffer:true,depthTexture})
   const W=Math.ceil(w/2),H=Math.ceil(h/2),half=tier>=2
   set={scene,color:target(w,h),a:half?target(W,H,{type:T.UnsignedByteType}):null,shade:half?target(W,H,{type:T.UnsignedByteType}):null,b:half?target(W,H):null,c:half?target(W,H):null,half:half?target(W,H):null,mips:[],ups:[]}
   for(let i=0,x=W,y=H;i<(tier>=2?6:4)&&min(x,y)>7;i++){
     set.mips.push(target(x,y,{type:T.HalfFloatType}))
     if(i)set.ups.push(target(set.mips[i-1].width,set.mips[i-1].height))
     x=Math.ceil(x/2);y=Math.ceil(y/2)
   }
   meters??=[target(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter}),target(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})]
   stats.width=w;stats.height=h
   tune(tier)
 }
 function tune(tier){
   occlusion.defines.DIRECTIONS=tier>=3?7:5;occlusion.defines.STEPS=tier>=3?5:4;occlusion.defines.SHADOW=tier>=3?16:10
   beam.defines.STEPS=tier>=3?26:14;mirror.defines.STEPS=tier>=3?40:26;finish.defines.SAMPLES=tier>=3?12:8
   for(const m of [occlusion,beam,mirror,finish])m.needsUpdate=true
 }
 function prepare(tier){
   tune(tier);warm(renderer,[compose,down,up,metering,...tier>=2?[occlusion,smooth,beam,mirror]:[]]);warm(renderer,[finish],true)
 }
 function soften(source,destination){
   smooth.uniforms.source.value=source.texture
   smooth.uniforms.unit.value.set(1/source.width,1/source.height)
   draw(renderer,smooth,destination)
 }
 function render(scene,camera,look){
   const tier=look.tier
   allocate(tier)
   camera.updateMatrixWorld()
   renderer.setRenderTarget(set.scene)
   if(!compiled){compiled=true;renderer.compile(scene,camera)}
   renderer.render(scene,camera)
   shared.depthMap.value=set.scene.depthTexture
   shared.lens.value.copy(camera.projectionMatrix);shared.unproject.value.copy(camera.projectionMatrixInverse)
   shared.view.value.copy(camera.matrixWorldInverse);shared.toWorld.value.copy(camera.matrixWorld)
   shared.texel.value.set(1/set.scene.width,1/set.scene.height);shared.frame.value=look.still?0:frame++
   eye.value.setFromMatrixPosition(camera.matrixWorld);sun.value.copy(look.sun);sunColor.value.copy(look.sunColor)
   lut.value=look.lut;noiseMap.value=look.noise;time.value=look.time;ground.value=look.ground
   moist.wet.value=look.wet;moist.puddles.value=look.puddles;moist.rain.value=look.rain?1:0
   moist.roadMap.value=look.roadMap;moist.roadFrame.value.copy(look.roadFrame)
   const c=compose.uniforms
   c.useOcclusion.value=c.useBeams.value=c.useMirror.value=0
   if(tier>=2){
     occlusion.uniforms.sunView.value.copy(look.shadowSun).transformDirection(camera.matrixWorldInverse)
     occlusion.uniforms.contact.value=look.contact
     draw(renderer,occlusion,set.a)
     soften(set.a,set.shade);c.occlusion.value=set.shade.texture;c.useOcclusion.value=1
     const b=beam.uniforms,map=look.light?.shadow?.map?.depthTexture
     b.shadowMap.value=map||null;b.shadowReady.value=map?1:0
     if(map)b.shadowMatrix.value.copy(look.light.shadow.matrix)
     b.haze.value=look.haze;b.lamps.value=look.lamps;b.beamPower.value=look.beamPower
     b.beamAt.value.copy(look.beamAt);b.beamTo.value.copy(look.beamTo)
     draw(renderer,beam,set.half);soften(set.half,set.b);c.beams.value=set.b.texture;c.useBeams.value=1
     if(look.wet+look.puddles>.01){
       mirror.uniforms.sceneMap.value=set.scene.texture
       draw(renderer,mirror,set.half);soften(set.half,set.c);c.mirror.value=set.c.texture;c.useMirror.value=1
     }
     c.halfTexel.value.set(1/set.b.width,1/set.b.height)
   }
   c.sceneMap.value=set.scene.texture;c.fogDensity.value=look.fog;c.overcast.value=look.overcast;c.day.value=look.day
   draw(renderer,compose,set.color)
   // Spray and smoke go over the finished wet road, faded against its depth.
   const over=look.overlay
   if(over?.visible){
     const {depthMap,texel}=over.userData.uniforms,clear=renderer.autoClear;depthMap.value=set.scene.depthTexture;texel.value.copy(shared.texel.value)
     renderer.autoClear=false;renderer.setRenderTarget(set.color);renderer.render(over,camera);renderer.autoClear=clear
   }
   let source=set.color
   for(const [i,mip] of set.mips.entries()){
     down.uniforms.source.value=source.texture;down.uniforms.first.value=i?0:1
     down.uniforms.texel.value.set(1/source.width,1/source.height)
     draw(renderer,down,mip);source=mip
   }
   for(let i=set.ups.length-1;i>=0;i--){
     up.uniforms.source.value=source.texture;up.uniforms.base.value=set.mips[i].texture
     up.uniforms.texel.value.set(1/source.width,1/source.height);up.uniforms.mixIn.value=.58
     draw(renderer,up,set.ups[i]);source=set.ups[i]
   }
   metering.uniforms.source.value=set.color.texture;metering.uniforms.last.value=meters[flip].texture
   metering.uniforms.rate.value=metered&&!look.cut?1-Math.exp(-Math.min(.2,look.dt)*1.5):1
   flip=1-flip;draw(renderer,metering,meters[flip]);metered=true
   const f=finish.uniforms
   viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   f.image.value=set.color.texture;f.bloom.value=source.texture;f.meter.value=meters[flip].texture;f.meterReady.value=1
   f.before.value.copy(last);if(look.rider)f.rider.value.copy(look.rider).invert()
   f.blur.value=fresh||look.cut||tier<2||look.still?0:look.motion*min(1.4,.0166/max(.004,look.dt))
   f.bloomPower.value=look.bloom;f.exposure.value=look.exposure;f.vignette.value=look.vignette;f.grain.value=look.still?0:look.grain
   f.sharpen.value=tier>=2?.055:0;f.flash.value=look.flash||0
   f.lift.value.fromArray(look.grade.lift);f.gain.value.fromArray(look.grade.gain);f.contrast.value=look.grade.contrast;f.saturation.value=look.grade.saturation
   draw(renderer,finish,null)
   last.copy(viewProjection);fresh=false
   stats.passes=2+set.mips.length+set.ups.length+(tier>=2?5:0)
 }
 return {render,prepare,stats,cut(){fresh=true;metered=false},
   dispose(){release();for(const m of materials)m.dispose();for(const t of meters||[])t.dispose();meters=null;signature=''}}
}
