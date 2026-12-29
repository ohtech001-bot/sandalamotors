import * as T from 'three'
import {pass,draw,noise,warm} from './glsl.js'

// Physically based building finishes, synthesised once on the GPU. The list
// comes from the street survey video: coursed limestone, rock-faced stone,
// render, raw concrete, grey block, clay tiles, boulder walls, metal sheet.
export const finish={ashlar:0,rock:1,render:2,concrete:3,block:4,tile:5,boulder:6,sheet:7}
export const metres=[2.4,2.4,3,3,1.6,1.8,2.3,1.2]

const surface=`
 varying vec2 uvs;uniform float layer,mode,texel;
 ${noise}
 struct Face{vec3 color;float height,rough;};
 // Courses of stone with irregular joints that still repeat seamlessly.
 vec4 courses(vec2 p,float rows,float columns,float loose){
   float y=p.y*rows,r=floor(y),shift=hash1(vec2(r,3.7));
   float x=p.x*columns+shift*columns,i=floor(x);
   float a=i+(hash1(vec2(mod(i,columns),r))-.5)*loose,b=i+1.+(hash1(vec2(mod(i+1.,columns),r))-.5)*loose;
   if(x<a){b=a;i-=1.;a=i+(hash1(vec2(mod(i,columns),r))-.5)*loose;}
   else if(x>b){a=b;i+=1.;b=i+1.+(hash1(vec2(mod(i+1.,columns),r))-.5)*loose;}
   float ratio=rows/columns;
   float edge=min(min(x-a,b-x)*ratio,min(fract(y),1.-fract(y)));
   return vec4(edge,mod(i,columns),r,(x-a)/(b-a));
 }
 Face face(vec2 p){
   Face f;f.color=vec3(.8);f.rough=.8;f.height=0.;
   float dust=fbm(p*8.,8.),fine=fbm(p*64.,64.);
   if(layer<.5){
     vec4 c=courses(p,8.,4.,.5);float id=hash1(c.yz+2.3),e=smoothstep(.018,.075,c.x);
     f.height=e*(.34+.05*id)+(fine-.5)*.05*e+(dust-.5)*.05;
     vec3 warm=mix(vec3(.93,.875,.77),vec3(.985,.955,.885),id);
     f.color=warm*(.9+.16*(dust-.35))*(.96+.12*(fine-.5));
     f.color*=mix(vec3(.8,.765,.7),vec3(1.),e);
     f.color=mix(f.color,f.color*vec3(.95,.88,.77),smoothstep(.58,.8,fbm(p*16.+id*7.,16.))*.55);
     f.rough=.72+.14*fine;
   }else if(layer<1.5){
     vec4 c=courses(p,8.,5.,.62);float id=hash1(c.yz+5.1),e=smoothstep(.02,.24,c.x);
     float chip=fbm(p*24.+id*11.,24.);
     f.height=e*(.42+.5*chip+.16*id)+(fine-.5)*.08;
     f.color=mix(vec3(.86,.77,.62),vec3(.99,.94,.83),id*.7+chip*.35)*(.84+.24*chip);
     f.color*=mix(vec3(.62,.57,.5),vec3(1.),smoothstep(.01,.05,c.x));
     f.rough=.86;
   }else if(layer<2.5){
     f.height=(fine-.5)*.09+(value(p*160.,160.)-.5)*.05+(dust-.5)*.05;
     f.color=vec3(.9)*(.93+.12*dust)*(.97+.06*fine);f.rough=.88;
   }else if(layer<3.5){
     float board=fract(p.y*5.),seam=smoothstep(0.,.018,min(board,1.-board));
     float panel=fract(p.x*2.+.5*mod(floor(p.y*5.),2.)),split=smoothstep(0.,.007,min(panel,1.-panel));
     float bubble=smoothstep(.79,.86,value(p*72.,72.))*step(.42,dust);
     vec2 tie=abs(vec2(fract(p.x*4.)-.5,board-.5));float hole=1.-smoothstep(.035,.05,length(tie*vec2(.75,.6)));
     f.height=.3*min(seam,split)-bubble*.13-hole*.3+(fine-.5)*.06+hash1(vec2(floor(p.x*2.),floor(p.y*5.)))*.05;
     float stain=fbm(p*16.,16.);
     f.color=vec3(.69,.675,.645)*(.76+.42*dust)*(.93+.14*stain)*(1.-.28*hole-.13*bubble)*mix(.8,1.,min(seam,split));
     f.rough=.86;
   }else if(layer<4.5){
     float y=p.y*8.,r=floor(y),x=p.x*4.+.5*mod(r,2.),i=floor(x);
     float e=min(min(fract(x),1.-fract(x))*2.,min(fract(y),1.-fract(y)));
     float id=hash1(vec2(mod(i,4.),r)),j=smoothstep(.035,.075,e);
     float grit=value(p*220.,220.);
     f.height=j*.3+(1.-j)*.1*fine+(grit-.5)*.13;
     f.color=mix(vec3(.74,.72,.68),vec3(.63,.62,.6)*(.86+.25*id),j)*(.86+.22*grit)*(.86+.28*dust);f.rough=.95;
   }else if(layer<5.5){
     float x=p.x*8.,y=p.y*5.,r=floor(y),i=floor(x),u=fract(x),v=fract(y),id=hash1(vec2(i,r));
     float wave=pow(sin(u*3.14159),.7),lap=(1.-v)*.55,lip=smoothstep(0.,.055,v);
     f.height=wave*.62+lap+id*.05-(1.-lip)*.35;
     f.color=mix(vec3(.60,.27,.17),vec3(.80,.43,.28),id)*(.72+.42*dust)*(.62+.42*wave)*mix(.55,1.,lip);
     f.color=mix(f.color,vec3(.33,.31,.25),smoothstep(.6,.82,fbm(p*16.+4.,16.))*.42);f.rough=.8;
   }else if(layer<6.5){
     vec2 q=p+(vec2(value(p*10.,10.),value(p*10.+31.,10.))-.5)*.05;
     vec3 c=cellular(q*7.,7.,.88);float id=hash1(c.yz),e=smoothstep(.03,.3,c.x);
     f.height=sqrt(e)*1.1+(fine-.5)*.16+(dust-.5)*.12;
     vec3 stone=mix(mix(vec3(.52,.37,.24),vec3(.78,.64,.47),id),vec3(.63,.6,.55),step(.78,hash1(c.yz+4.)));
     f.color=mix(vec3(.33,.29,.24)*(.7+.6*fine),stone*(.72+.5*dust),smoothstep(.03,.085,c.x));f.rough=.9;
   }else{
     float w=sin(p.x*6.2831853*12.);
     f.height=.5+.42*w;
     float rust=smoothstep(.56,.8,fbm(vec2(p.x*32.,p.y*8.),8.)*.5+dust*.6);
     f.color=mix(vec3(.82)*(.9+.12*w),vec3(.42,.24,.14),rust*.55);f.rough=mix(.42,.85,rust);
   }
   return f;
 }
 void main(){
   Face f=face(uvs);
   if(mode<.5){gl_FragColor=vec4(f.color,clamp(.5+f.height*.5,0.,1.));return;}
   float k=layer<.5?22.:layer<1.5?30.:layer<2.5?16.:layer<3.5?16.:layer<4.5?17.:layer<5.5?26.:layer<6.5?30.:14.;
   float x=face(uvs+vec2(texel,0.)).height-face(uvs-vec2(texel,0.)).height;
   float y=face(uvs+vec2(0.,texel)).height-face(uvs-vec2(0.,texel)).height;
   vec2 n=-vec2(x,y)*k*.09;
   n/=sqrt(1.+dot(n,n));
   gl_FragColor=vec4(n*.5+.5,f.rough,clamp(f.height,0.,1.));
 }`

const sheet=size=>pass(surface,{layer:{value:0},mode:{value:0},texel:{value:1/size}})
// The home page calls this, so the longest shader is ready before the ride.
export const warmFinishes=renderer=>warm(renderer,[sheet(512)])
export function finishes(renderer,size=1024){
 const make=()=>{
   const t=new T.WebGLArrayRenderTarget(size,size,8,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter})
   t.texture.wrapS=t.texture.wrapT=T.RepeatWrapping
   t.texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
   return t
 }
 const albedo=make(),relief=make()
 const material=sheet(size)
 function bake(){
   const old=renderer.getRenderTarget()
   for(const [mode,sheet] of [albedo,relief].entries())for(let i=0;i<8;i++){
     // Build the mip chain only once, after the last layer is in place.
     sheet.texture.generateMipmaps=i===7
     material.uniforms.layer.value=i;material.uniforms.mode.value=mode
     draw(renderer,material,sheet,i)
   }
   renderer.setRenderTarget(old)
 }
 bake()
 return {albedo:albedo.texture,relief:relief.texture,bake,dispose(){albedo.dispose();relief.dispose();material.dispose()}}
}

// Surface kinds understood by the facade shader.
export const part={wall:0,window:1,shutter:2,door:3,garage:4,opening:5,railing:6,paint:7,arch:8,balusters:9}

const vertexHead=`
 attribute vec4 look;attribute vec4 rect;
 flat varying vec4 vLook;flat varying vec4 vRect;varying vec2 vMetric;varying vec3 vWorldAt,vWorldUp;
`
const fragmentHead=`
 flat varying vec4 vLook;flat varying vec4 vRect;varying vec2 vMetric;varying vec3 vWorldAt,vWorldUp;
 uniform highp sampler2DArray finishColor,finishRelief;uniform float lamps,daylight,rainfall;
 uniform float finishMetres[8];
 float proRough,proMetal,proAO;vec3 proNormal,proGlow;
 float h1(float p){return fract(sin(p*127.1)*43758.5453);}
 float h2(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*43758.5453);}
 float smooth1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
 float line_(float d,float w,float px){return 1.-smoothstep(w-px*.5,w+px*.5,d);}
 // Trace the view ray into a furnished box behind the glass.
 vec3 room(vec2 q,vec3 v,vec2 size_,float seed,out float bright){
   vec3 box=vec3(1.75+size_.x*.35,1.5,2.4+2.*h1(seed+.7));
   vec3 o=vec3(q.x,q.y+.15,0.),t=(sign(v)*box-vec3(o.xy,0.))/v;
   float k=min(min(abs(t.x),abs(t.y)),box.z/max(v.z,.02));vec3 p=o+v*k;
   vec3 wall=mix(vec3(.82,.76,.66),vec3(.68,.74,.76),h1(seed+3.1));wall=mix(wall,vec3(.78,.62,.55),step(.82,h1(seed+5.)));
   vec3 c=wall*(.75+.25*p.y);
   if(p.y<-box.y+.02)c=vec3(.42,.33,.26);
   if(p.z>box.z-.04){
     vec2 f=abs(p.xy-vec2(.5*(h1(seed+8.)-.5),.25))-vec2(.42,.28);if(max(f.x,f.y)<0.)c=mix(vec3(.2,.3,.36),vec3(.6,.42,.25),h1(seed+9.));
     if(p.y<-.62&&abs(p.x-.3)<1.1)c=mix(vec3(.36,.2,.15),vec3(.24,.3,.34),h1(seed+2.));
   }
   vec3 lampAt=vec3(0.,box.y-.35,box.z*.5);float d=length(p-lampAt);
   bright=1.5/(1.+d*d*.55)+.16;
   return c;
 }
 vec4 facade(vec3 tint){
   float layer=floor(vLook.x+.5),kind=floor(vLook.y+.5),seed=vLook.z,aux=vLook.w;
   vec3 N=normalize(vWorldUp),toEye=cameraPosition-vWorldAt;float away=length(toEye);vec3 V=-toEye/away;
   vec3 side=abs(N.y)>.93?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),N));vec3 rise=cross(N,side);
   vec2 m=vMetric;float px=max(length(dFdx(m)),length(dFdy(m)));
   proMetal=0.;proGlow=vec3(0.);proAO=1.;proNormal=N;proRough=.8;
   vec3 c;float alpha=1.;
   if(kind<.5||kind>98.){
     vec2 at_=m/finishMetres[int(layer)];
     vec4 a=texture(finishColor,vec3(at_,layer)),r=texture(finishRelief,vec3(at_,layer));
     // Two scales hide the repeat on long walls.
     vec4 b=texture(finishColor,vec3(at_*.173+seed*.13,layer));
     c=a.rgb*tint*(.9+.24*dot(b.rgb-vec3(.62),vec3(.4)));
     vec2 n=(r.xy*2.-1.)*(1.-smoothstep(28.,95.,away)*.75);
     proNormal=normalize(N+side*n.x+rise*n.y);
     proRough=r.z;proAO=mix(1.,smoothstep(-.1,.42,r.w),.45*(1.-smoothstep(20.,60.,away)));
     if(abs(N.y)<.5){
       float macro=smooth1(vec2(m.x*.33+seed*9.,m.y*.4))*.6+smooth1(vec2(m.x*1.7,m.y*1.1+seed*5.))*.4;
       float top=vRect.y-m.y,streak=smooth1(vec2(m.x*4.3+seed*31.,m.y*.23))*smooth1(vec2(m.x*1.1+seed*7.,2.));
       float grime=aux;
       c*=1.-.17*(macro-.42)*(.5+grime);
       c*=1.-(.16+.3*grime)*smoothstep(.32,.75,streak)*exp(-max(0.,top)*.75);
       float splash=exp(-max(0.,m.y)*(2.4-.9*macro));
       c=mix(c,c*vec3(.62,.54,.45),splash*(.34+.34*grime));
       c*=1.-rainfall*.24*smoothstep(1.7,0.,m.y);
     }else if(layer!=5.){
       float pond=smooth1(m*.42+seed*17.)*.7+smooth1(m*1.9)*.3;
       c*=.78+.34*pond;proRough=mix(.92,.5,smoothstep(.62,.75,pond)*rainfall);
     }else proRough-=rainfall*.35;
   }else if(kind<6.5&&kind>5.5||kind>8.5){
     // Wrought-iron or stone balusters, cut out of a single quad.
     float w=vRect.x,h=vRect.y,x=m.x,y=m.y;
     float n=max(1.,floor(w/(kind>8.?.27:.115))),u=fract(x/w*n),g=w/n;
     float d=abs(u-.5)*g;
     if(kind>8.){
       float v=y/h,belly=.055+.045*sin(min(1.,v*1.45)*3.14159)-.02*step(.86,v)+.035*step(v,.1)+.03*step(.9,v);
       alpha=max(line_(d,belly,px),max(line_(y,.09,px),line_(h-y,.1,px)));
       c=tint*(.72+.35*sqrt(max(0.,1.-d*d/(belly*belly))));proRough=.75;
       proNormal=normalize(N+side*clamp((u-.5)*g/belly,-1.,1.)*.9);
     }else{
       alpha=max(line_(d,.0085,px),max(line_(h-y,.022,px),line_(abs(y-.08),.014,px)));
       float curl=abs(length(vec2(fract(x/.46)-.5,(y-h*.62)/.46))-.32);
       alpha=max(alpha,line_(curl*.46,.008,px)*step(.5,aux));
       alpha=max(alpha,line_(abs(y-h*.86),.009,px)*step(.5,aux));
       c=tint;proRough=.42;proMetal=.55;
     }
     // Below pixel size the pattern becomes coverage, not noise.
     alpha=mix(alpha,kind>8.?.72:.3+.2*h2(gl_FragCoord.xy),smoothstep(.03,.075,px));
   }else if(kind>6.5&&kind<7.5){
     c=tint*(.95+.07*smooth1(m*7.));proRough=aux;proMetal=seed>1.5?.7:0.;
   }else{
     // Openings. rect: half width, half height, reveal depth, arch.
     vec2 h=vRect.xy;vec3 v=vec3(dot(V,side),dot(V,rise),max(.05,-dot(V,N)));
     float arch=vRect.w,crown=arch>.5?h.y-h.x*min(1.,h.y/h.x):h.y;
     #define INSIDE(q) (arch>.5&&(q).y>crown?h.x-length(vec2((q).x,((q).y-crown)*h.x/max(.01,h.y-crown))):min(h.x-abs((q).x),h.y-abs((q).y)))
     float in_=INSIDE(m);
     if(in_<0.){
       // Dressed stone surround with a chamfered outer edge.
       c=mix(tint,vec3(.93,.89,.81),.62)*(.94+.1*smooth1(m*9.+seed*40.));
       c*=1.-.16*line_(abs(abs(fract(m.y/.34)-.5)-.5)*.34,.007,px);
       vec2 e=abs(m)-h;vec3 outward=e.x>e.y?side*sign(m.x):rise*sign(m.y);
       proNormal=normalize(N+outward*.8*smoothstep(.075,.1,-in_)-outward*.5*smoothstep(.02,0.,-in_));
       proRough=.76;
     }else{
       float D=vRect.z;vec2 q=m+v.xy/v.z*D;float deep=INSIDE(q);
       if(deep<0.&&px<.09){
         // Looking at the side of the reveal.
         c=mix(tint,vec3(.86,.81,.73),.55)*.8;
         vec2 e=abs(q)-h;proNormal=normalize(e.x>e.y?-side*sign(q.x)+N*.35:-rise*sign(q.y)+N*.35);
         if(e.y>e.x&&q.y<0.)c*=1.12;else c*=.72;
         proRough=.85;
       }else{
         float edge=max(0.,deep),r1=h1(seed*7.3),r2=h1(seed*13.7+1.),r3=h1(seed*29.1+2.);
         vec3 metal=r1<.36?vec3(.86,.86,.84):r1<.66?vec3(.075,.08,.085):r1<.82?vec3(.27,.18,.12):vec3(.5,.51,.52);
         if(kind<1.5||kind>7.5){
           bool green=kind>7.5;if(green)metal=vec3(.045,.27,.16);
           float bars=line_(edge,.052,px);
           float sash=abs(q.x);if(h.x>1.05)sash=min(sash,abs(abs(q.x)-h.x*.5)+step(r3,.5));
           bars=max(bars,line_(sash,.032,px));
           if(green){bars=max(bars,line_(abs(fract(q.x/.42)-.5)*.42,.018,px));bars=max(bars,line_(abs(fract(q.y/.52)-.5)*.52,.018,px));}
           else if(r2>.6)bars=max(bars,line_(abs(q.y-h.y*.45),.024,px));
           float drop=r3<.27?1.:r3<.56?(.25+.6*h1(seed*3.3)):0.;if(green||aux>.5)drop=0.;
           float blind=step(h.y-2.*h.y*drop,q.y)*step(.001,drop);
           float slat=fract(q.y/.052),glare=pow(1.-max(0.,v.z),5.);
           if(bars>.5&&blind<.5){c=metal;proRough=.36;proNormal=N;proMetal=r1>.82?.6:0.;}
           else if(blind>.5){
             c=mix(vec3(.87,.85,.8),r2<.3?vec3(.56,.47,.36):vec3(.78,.79,.78),step(.5,r1))*(.8+.2*smoothstep(0.,.35,slat)-.14*smoothstep(.86,1.,slat)*(1.-smoothstep(.01,.04,px)));
             proNormal=normalize(N+rise*(slat-.5)*.5*(1.-smoothstep(.01,.03,px)));proRough=.5;
           }else{
             float glow;vec3 inner=room(q,v,h,seed*61.,glow);
             float cloth=r2<.62?smoothstep(.0,.03,abs(q.x)/h.x-(.28+.55*h1(seed*5.1))):0.;
             if(green)cloth=0.;
             vec3 fabric=mix(vec3(.9,.86,.78),mix(vec3(.62,.3,.25),vec3(.36,.45,.5),r1),step(.72,r3))*(.78+.22*sin(q.x*46.+2.*sin(q.x*9.)));
             float on=lamps*step(.36,h1(seed*17.9+4.));if(green)on=lamps*.85;
             vec3 warmth=mix(vec3(1.,.68,.37),vec3(.86,.93,1.),step(.8,h1(seed*23.3)));if(green)warmth=vec3(1.,.82,.5);
             vec3 sceneIn=mix(inner,fabric,cloth*.92);
             proGlow=sceneIn*warmth*mix(glow,.75,cloth)*on*1.55;
             c=sceneIn*(.05+.13*daylight)*(1.-cloth)+fabric*cloth*.34;
             if(green)c=mix(c,vec3(.03,.16,.11),.6);
             proRough=.055;proMetal=0.;
             // Panes are never perfectly flat, so each one tilts its reflection.
             vec2 warp=vec2(smooth1(q*2.1+seed*9.),smooth1(q*2.3+seed*4.+7.))-.5;
             proNormal=normalize(N+(side*(warp.x+(r2-.5)*.6)+rise*(warp.y*.7+(r3-.5)*.3))*.05);
             c+=vec3(.012,.02,.024)*glare;
           }
           // Security bars on the lower floors.
           if(aux>1.5&&!green){
             float g=min(abs(fract(m.x/.13)-.5)*.13,abs(fract((m.y+.1)/.62)-.5)*.62);
             float k=line_(g,.009,px)*(1.-smoothstep(.02,.05,px));
             if(k>.4){c=vec3(.12);proRough=.45;proNormal=N;proGlow*=0.;}
           }
           c*=mix(.62,1.,smoothstep(-h.y,h.y*1.4,-q.y+h.y*.3));
         }else if(kind<2.5||kind>3.5&&kind<4.5){
           float s=kind<2.5?.052:.092,slat=fract(q.y/s),fade=1.-smoothstep(s*.35,s*.9,px);
           vec3 paint_=kind<2.5?vec3(.85,.83,.78):aux<.3?vec3(.63,.64,.64):aux<.55?vec3(.36,.38,.4):aux<.75?vec3(.32,.46,.55):vec3(.72,.67,.55);
           c=paint_*(.84+.16*smoothstep(0.,.4,slat)*fade-.22*smoothstep(.84,1.,slat)*fade)*(.86+.2*smooth1(vec2(q.x*1.3,q.y*.5)+seed*9.));
           c*=1.-.35*exp(-(q.y+h.y)*3.);proRough=.46;proMetal=.35;proNormal=normalize(N+rise*(slat-.5)*.62*fade);
           if(kind>3.5&&line_(abs(q.y+h.y*.2),.02,px)*step(abs(q.x),.13)>.5)c=vec3(.06);
         }else if(kind<3.5){
           vec3 wood=aux<.4?vec3(.2,.115,.07):aux<.7?vec3(.12,.13,.14):vec3(.52,.5,.46);
           float leaf=abs(q.x)-(h.x>.8?.0:9.),panel=max(abs(abs(q.x)-h.x*.5)-h.x*.3,abs(abs(q.y+.08)-h.y*.48)-h.y*.33);
           c=wood*(.88+.2*smooth1(vec2(q.x*30.,q.y*2.)));proRough=.42;
           c*=1.-.5*line_(abs(panel),.012,px)-.6*line_(abs(leaf),.008,px)-.4*line_(edge,.03,px);
           proNormal=normalize(N+(side*sign(abs(q.x)-h.x*.5)*sign(q.x))*.35*line_(abs(panel),.03,px));
           if(length(q-vec2(h.x>.8?.09:h.x-.12,-.08))<.034){c=vec3(.75,.6,.3);proMetal=.9;proRough=.25;}
           float lite=step(h.y*.62,q.y)*step(.09,edge);if(lite>.5){c=vec3(.04,.05,.055);proRough=.08;proGlow=vec3(1.,.7,.4)*lamps*step(.4,r2)*.8;}
         }else{
           // Unfinished opening: bare concrete reveal and a dark shell inside.
           float glow;vec3 inner=room(q,v,h,seed*61.,glow);float day_=.1+.12*daylight;
           c=vec3(.46,.45,.43)*(.5+.5*inner.g)*day_*2.1;proRough=.95;proNormal=N;
         }
         proAO*=mix(.55,1.,smoothstep(0.,.22,deep))*mix(.7,1.,smoothstep(h.y*1.05,h.y*.35,m.y));
       }
     }
   }
   return vec4(c,alpha);
 }
`
export function facadeMaterial(sheets,night,{open=false}={}){
 const uniforms={finishColor:{value:sheets.albedo},finishRelief:{value:sheets.relief},lamps:night,daylight:{value:1},rainfall:{value:0},finishMetres:{value:metres}}
 const material=new T.MeshStandardMaterial({vertexColors:true,side:open?T.DoubleSide:T.FrontSide,alphaTest:open?.5:0})
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=vertexHead+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vLook=look;vRect=rect;vMetric=uv;vWorldAt=(modelMatrix*vec4(position,1.)).xyz;vWorldUp=mat3(modelMatrix)*normal;`)
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+fragmentHead)
     .replace('#include <map_fragment>','')
     .replace('#include <color_fragment>','{vec4 f=facade(vColor.rgb);diffuseColor=vec4(f.rgb,f.a);}')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(proRough,.04,1.);')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=proMetal;')
     .replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*proNormal)'+(open?'*(gl_FrontFacing?1.:-1.)':'')+';')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=proGlow;')
     .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=proAO;reflectedLight.directDiffuse*=mix(1.,proAO,.35);')
 }
 material.customProgramCacheKey=()=>'sandala-facade-'+open
 return {material,uniforms}
}
