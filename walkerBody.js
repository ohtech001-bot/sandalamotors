import * as T from 'three'

// One continuous adult body, lofted from measured cross sections. Every vertex
// knows its limb, and the vertex shader bends hips, knees, ankles, shoulders
// and elbows. A whole street of people is therefore a single instanced draw.
const {sin,cos,abs,sign,PI}=Math
const TORSO=0,HEAD=1,LEG=2,ARM=3
const COAT=0,PANTS=1,SKIN=2,HAIR=3,SHOE=4,WHITE=5
const ALL=0,WOMAN=1,MAN=2,CAP=3,BAG=4,BEARD=5

function walkerGeometry(){
 const pos=[],part=[],shade=[],idx=[]
 // rings: [y, half width, half depth, centre z, centre x, shade]
 function loft(bone,ink,only,rings,{side=0,n=12,e=.86}={}){
   const first=pos.length/3
   for(const [y,rx,rz,cz=0,cx=0,tone=1] of rings)for(let j=0;j<=n;j++){
     const a=2*PI*j/n,c=cos(a),s=sin(a)
     pos.push(cx*(side||1)+sign(c)*abs(c)**e*rx,y,cz+sign(s)*abs(s)**e*rz)
     part.push(bone,ink,only,side);shade.push(tone)
   }
   const up=rings.at(-1)[0]>rings[0][0]
   for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
     const a=first+i*(n+1)+j,b=a+n+1
     if(up)idx.push(a,b,a+1,a+1,b,b+1)
     else idx.push(a,a+1,b,a+1,b+1,b)
   }
 }
 function ball(bone,ink,only,[x,y,z],[rx,ry,rz],{side=0,tone=1,rings=6,n=10,e=1,floor=-9}={}){
   loft(bone,ink,only,Array.from({length:rings+1},(_,i)=>{
     const a=PI*(i/rings-.5),c=Math.max(.02,cos(a)**e)
     return [Math.max(floor,y+ry*sin(a)),rx*c,rz*c,z,x,tone]
   }),{side,n,e})
 }
 loft(TORSO,PANTS,ALL,[[.79,.05,.05,0,0,.6],[.82,.138,.1,0,0,.75],[.9,.158,.113],[1,.15,.108]])
 loft(TORSO,COAT,ALL,[[.885,.155,.112,0,0,.55],[.88,.17,.124,0,0,.9],[.97,.167,.12],[1.08,.154,.11],[1.2,.165,.116,.008],
   [1.32,.182,.121,.013],[1.4,.187,.111,.007],[1.452,.168,.09,0],[1.492,.108,.073,-.004],[1.52,.064,.06,0,0,.8]],{n:16})
 loft(TORSO,SKIN,ALL,[[1.48,.06,.06,0,0,.7],[1.53,.053,.056,.006,0,.78],[1.6,.052,.056,.012,0,.72]])
 loft(HEAD,SKIN,ALL,[[1.543,.016,.018,.056,0,.8],[1.55,.036,.038,.05,0,.86],[1.572,.053,.064,.033,0,.93],[1.605,.065,.081,.02],[1.645,.073,.091,.012],
   [1.69,.076,.096,.006],[1.735,.073,.093,0],[1.77,.057,.074,-.004],[1.79,.02,.03,-.004]],{n:16,e:.94})
 ball(HEAD,SKIN,ALL,[0,1.652,.104],[.012,.024,.017],{rings:4,n:7})
 ball(HEAD,SKIN,ALL,[0,1.606,.095],[.023,.006,.008],{tone:.62,rings:3,n:7})
 for(const side of [-1,1]){
   ball(HEAD,WHITE,ALL,[.029,1.68,.092],[.0125,.0068,.0075],{side,rings:3,n:7})
   ball(HEAD,SHOE,ALL,[.029,1.68,.0965],[.0058,.0062,.006],{side,tone:.3,rings:3,n:6})
   ball(HEAD,HAIR,ALL,[.03,1.7025,.091],[.018,.0038,.009],{side,tone:.7,rings:3,n:7})
   ball(HEAD,SKIN,MAN,[.076,1.662,.002],[.011,.027,.017],{side,tone:.9,rings:4,n:7})
 }
 ball(HEAD,HAIR,MAN,[0,1.74,-.022],[.084,.085,.11],{rings:8,n:14})
 ball(HEAD,HAIR,MAN,[0,1.672,-.037],[.079,.078,.071],{n:12})
 ball(HEAD,HAIR,BEARD,[0,1.588,.041],[.06,.042,.057],{n:12})
 ball(HEAD,COAT,CAP,[0,1.742,-.006],[.091,.073,.113],{n:14,floor:1.727,tone:.82})
 ball(HEAD,COAT,CAP,[0,1.733,.128],[.066,.008,.058],{tone:.7,rings:4})
 // A scarf frames the face, then lies over the shoulders and a long coat.
 ball(HEAD,HAIR,WOMAN,[0,1.676,-.03],[.094,.134,.117],{rings:9,n:16})
 loft(TORSO,HAIR,WOMAN,[[1.37,.15,.118,.022,0,.8],[1.4,.158,.122,.014],[1.46,.15,.11,.006],[1.52,.098,.088,.004],[1.57,.074,.08,.008,0,.85]],{n:16})
 loft(TORSO,COAT,WOMAN,[[.4,.172,.16,0,0,.62],[.42,.18,.168,0,0,.9],[.6,.178,.162],[.8,.177,.146],[.95,.17,.127],[1.03,.158,.114]],{n:16})
 for(const side of [-1,1]){
   loft(LEG,PANTS,ALL,[[.1,.052,.06,.002,.09,.8],[.13,.05,.056,0,.09],[.24,.05,.055,-.006,.09],[.36,.056,.064,-.008,.089],[.44,.055,.061,0,.088],[.5,.06,.066,.004,.088],[.57,.064,.071,.003,.087],[.72,.075,.084,0,.085],[.86,.085,.096,0,.082],[.94,.08,.094,0,.08,.9]],{side})
   ball(LEG,SHOE,ALL,[.092,.052,.042],[.045,.05,.132],{side,floor:.012,e:.8,rings:6})
   ball(LEG,WHITE,ALL,[.092,.014,.042],[.047,.014,.135],{side,tone:.75,rings:3,e:.7})
   loft(ARM,COAT,ALL,[[.93,.036,.041,0,.222,.75],[.95,.038,.043,0,.221],[1.05,.041,.046,0,.217],[1.16,.045,.05,0,.212],[1.28,.05,.054,0,.205],[1.38,.056,.06,0,.196],[1.44,.053,.058,0,.184],[1.472,.03,.036,0,.17]],{side})
   loft(ARM,SKIN,ALL,[[.772,.01,.016,.016,.226],[.79,.018,.028,.014,.226],[.84,.022,.037,.008,.225],[.88,.021,.033,.004,.224],[.95,.024,.027,0,.222,.7]],{side,n:8})
 }
 loft(TORSO,SHOE,BAG,[[.84,.03,.06,-.01,-.235,.7],[.86,.046,.115,-.01,-.235],[1.05,.046,.115,-.01,-.235],[1.07,.03,.09,-.01,-.235]])
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('part',new T.Float32BufferAttribute(part,4))
 g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}

const pose=/* glsl */`
 attribute vec4 part,gait,kind;attribute float shade;
 attribute vec3 coatInk,pantsInk,skinInk,hairInk;
 varying vec3 ink;
 vec3 turnX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s);}
 vec3 turnY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s);}
 const float hipY=.92,kneeY=.505,ankleY=.085;
 // Hip and knee angles of one leg. Forward is positive. At phase 0 the foot
 // swings through under the body with the knee well bent.
 vec2 leg(float f,float go){
   float flex=.06+.92*pow(max(0.,cos(f+.5)),2.)+.13*max(0.,sin(f-.5))*step(0.,-cos(f));
   return vec2((.41*sin(f)+.2*pow(max(0.,cos(f+.25)),2.))*go+.5*flex*go*.16,flex*go+.03);
 }
 float drop(vec2 q){return (hipY-kneeY)*cos(q.x)+(kneeY-ankleY)*cos(q.x-q.y);}
 void walk(inout vec3 p,inout vec3 n){
   float f=gait.x,go=gait.y,still=1.-go,side=part.w,bone=part.x;
   float beat=sin(f)*go,rest=sin(gait.z*.55)*still;
   vec2 left=leg(f,go),right=leg(f+3.14159265,go);
   float fall=max(drop(left),drop(right))-(hipY-ankleY);
   float hips=.1*beat,chest=-.15*beat+.05*rest;
   float upper=smoothstep(.95,1.4,p.y);
   if(bone>1.5&&bone<2.5){
     vec2 q=side>0.?left:right;float s=side>0.?f:f+3.14159265;
     float foot=(.3*pow(max(0.,sin(s)),3.)-.62*pow(max(0.,-sin(s+.25)),4.))*go;
     float a=foot-(q.x-q.y),w=smoothstep(.13,.075,p.y);
     p.yz-=vec2(ankleY,0.);p=turnX(p,a*w);n=turnX(n,a*w);p.yz+=vec2(ankleY,0.);
     w=smoothstep(kneeY+.075,kneeY-.075,p.y);
     p.y-=kneeY;p=turnX(p,-q.y*w);n=turnX(n,-q.y*w);p.y+=kneeY;
     w=smoothstep(hipY+.05,hipY-.11,p.y);
     p.y-=hipY;p=turnX(p,q.x*w);n=turnX(n,q.x*w);p.y+=hipY;
     p=turnY(p,hips*.5);
   }else if(bone>2.5){
     float s=side>0.?f+3.14159265:f,fore=max(0.,sin(s))*go;
     float bend=.2+.34*fore+.06*still,swing=.36*sin(s)*go-.03+.02*rest;
     float w=smoothstep(1.2,1.11,p.y);
     p.y-=1.155;p=turnX(p,bend*w);n=turnX(n,bend*w);p.y+=1.155;
     w=smoothstep(1.47,1.35,p.y);
     p.y-=1.43;p=turnX(p,swing*w);n=turnX(n,swing*w);p.y+=1.43;
     p=turnY(p,chest);n=turnY(n,chest);
   }else if(bone>.5){
     float look=.34*sin(gait.z*.31)*still;
     p=turnY(p,look);n=turnY(n,look);
   }else{
     float a=mix(hips,chest,upper);
     // The hem of a long coat follows the leading knee.
     p.z+=beat*.05*smoothstep(1.,.4,p.y)*sign(p.x);
     p.z+=.0035*sin(gait.z*1.7)*upper*step(0.,p.z);
     p=turnY(p,a);n=turnY(n,a);
   }
   float lean=.045*go*smoothstep(.9,1.5,p.y);
   if(bone<1.5||bone>2.5){p.z+=lean*(p.y-.9);p.x+=(.016*cos(f)*go+.02*rest)*smoothstep(.1,1.,p.y);}
   else p.x+=(.016*cos(f)*go+.02*rest)*smoothstep(.1,1.,p.y);
   p.y+=fall;
   float only=part.z;
   bool shown=only<.5||(only<1.5?kind.x>.5:only<2.5?kind.x<.5:only<3.5?kind.y>.5:only<4.5?kind.z>.5:kind.w>.5);
   if(!shown)p=vec3(0.,-9.,0.);
   float c=part.y;
   ink=(c<.5?coatInk:c<1.5?pantsInk:c<2.5?skinInk:c<3.5?hairInk:c<4.5?vec3(.035,.032,.03):vec3(.78))*shade;
   if(c<1.5)ink*=.93+.07*sin(p.y*47.+p.x*23.)*sin(p.y*19.-p.z*31.);
 }
`
export function walkerMesh(capacity){
 const geometry=walkerGeometry(),attributes={}
 for(const [name,size] of Object.entries({gait:4,kind:4,coatInk:3,pantsInk:3,skinInk:3,hairInk:3})){
   const a=attributes[name]=new T.InstancedBufferAttribute(new Float32Array(capacity*size),size)
   a.setUsage(T.DynamicDrawUsage);geometry.setAttribute(name,a)
 }
 const material=new T.MeshStandardMaterial({roughness:.84})
 material.onBeforeCompile=s=>{
   s.vertexShader=pose+s.vertexShader
     .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 posed=position;walk(posed,objectNormal);')
     .replace('#include <begin_vertex>','vec3 transformed=posed;')
   s.fragmentShader='varying vec3 ink;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=ink;')
 }
 material.customProgramCacheKey=()=>'sandala-walkers-1'
 const mesh=new T.InstancedMesh(geometry,material,capacity),color=new T.Color()
 function dress(i,w,matrix,amount){
   mesh.setMatrixAt(i,matrix)
   attributes.gait.setXYZW(i,w.phase%(2*PI),amount,w.breath,0)
   attributes.kind.setXYZW(i,w.scarf?1:0,w.cap&&!w.scarf?1:0,w.bag?1:0,w.beard&&!w.scarf?1:0)
   for(const [name,hex] of [['coatInk',w.coat],['pantsInk',w.pants],['skinInk',w.tone],['hairInk',w.scarf||w.hair]]){
     color.setHex(hex);attributes[name].setXYZ(i,color.r,color.g,color.b)
   }
 }
 function commit(){mesh.instanceMatrix.needsUpdate=true;for(const a of Object.values(attributes))a.needsUpdate=true}
 return {mesh,dress,commit}
}
