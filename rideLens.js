import * as T from 'three'

// The two passes share a full-screen triangle. Scene colour stays in
// linear HDR until the final sample, including the wet mirror and lights.
const vertexShader=/* glsl */`
 varying vec2 screenUV;
 void main(){
   screenUV=position.xy*.5+.5;
   gl_Position=vec4(position.xy,0.,1.);
 }`
const viewRay=/* glsl */`
 varying vec2 screenUV;
 uniform sampler2D imageHDR,depthImage;
 uniform mat4 rayMatrix;
 uniform vec2 texel,planes;
 float eyeZ(float depth){
   return planes.x*planes.y/(planes.y-depth*(planes.y-planes.x));
 }
 vec3 unproject(vec2 uv,float z){
   vec4 p=rayMatrix*vec4(uv*2.-1.,z*2.-1.,1.);
   return p.xyz/max(p.w,.000001);
 }`

// Integrate only to the nearest surface. Project every sample into the
// existing directional shadow map, so roofs and trees split the sunlight.
// At night integrate a finite cone in the same medium around the headlight.
const scatterPass=viewRay+/* glsl */`
 uniform highp sampler2DShadow sunDepth;
 uniform mat4 shadowFromEye;
 uniform vec3 toSun,radiance,lampOrigin,lampAxis;
 uniform float extinction,lampPower,angleCos;
 float litAt(vec3 projected){
   vec2 edge=min(projected.xy,1.-projected.xy);
   float fade=smoothstep(.0,.06,min(edge.x,edge.y));
   return mix(.56,texture(sunDepth,projected-vec3(0.,0.,.0001)),fade);
 }
 vec3 bright(vec2 uv){
   vec3 c=texture2D(imageHDR,uv).rgb;
   return min(vec3(6.),c)*smoothstep(.78,2.6,max(c.r,max(c.g,c.b)));
 }
 void main(){
   float z=texture2D(depthImage,screenUV).r;
   vec3 delta=unproject(screenUV,z);
   float limit=min(length(delta),52.);
   vec3 ray=normalize(delta);
   float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
   float stride=limit/float(STEPS);
   vec3 origin=shadowFromEye[3].xyz;
   vec3 lightSlope=mat3(shadowFromEye)*ray;
   vec2 medium=vec2(0.);
   for(int i=0;i<STEPS;i++){
     float s=(float(i)+noise)*stride;
     float density=exp(-extinction*s);
     medium.x+=density*litAt(origin+lightSlope*s);
     if(lampPower>.005){
       vec3 v=ray*s-lampOrigin;
       float along=dot(v,lampAxis);
       float radius2=dot(v,v);
       float inside=smoothstep(angleCos,angleCos+.054,along*inversesqrt(max(radius2,.0001)));
       medium.y+=density*inside*smoothstep(.14,.61,along)*(1.-smoothstep(8.,28.,along))/(1.+.12*radius2);
     }
   }
   float mu=max(0.,dot(ray,toSun));
   float phase=.16+.58*pow(mu,5.)+1.75*pow(mu,40.);
   vec3 shafts=medium.x*extinction*stride*phase*radiance;
   shafts+=vec3(.84,.92,1.)*(medium.y*stride*lampPower*extinction*2.8);
   // Collect high-energy highlights before ACES compresses the peaks.
   vec2 d=texel*1.4;
   vec3 glow=bright(screenUV)+bright(screenUV+d)+bright(screenUV-d)
     +bright(screenUV+vec2(d.x,-d.y))+bright(screenUV+vec2(-d.x,d.y));
   gl_FragColor=vec4(shafts+glow*.029,limit);
 }`

const compositePass=viewRay+/* glsl */`
 #include <common>
 #include <dithering_pars_fragment>
 uniform mat4 lastClip;
 uniform float shutter;
 uniform vec3 focusPoint;
 uniform bool opening;
 // Use the existing depth attachment only in the high-quality opening shot.
 // Keep a clear focal slab for the entire bike and reject foreground taps.
 vec3 portrait(vec3 base,float depth){
   float focus=length(focusPoint);
   float coc=smoothstep(focus+.85,focus+14.,depth);
   if(coc<.025)return base;
   vec2 radius=texel*min(4.5,.0039/texel.y)*coc;
   vec3 light=base;
   float weight=1.;
   for(int i=0;i<12;i++){
     float k=float(i)+.5;
     vec2 delta=vec2(cos(k*2.39996),sin(k*2.39996))*sqrt(k/12.);
     vec2 uv=screenUV+delta*radius;
     float keep=smoothstep(focus+.55,focus+1.25,eyeZ(textureLod(depthImage,uv,0.).r));
     light+=textureLod(imageHDR,uv,0.).rgb*keep;
     weight+=keep;
   }
   return light/weight;
 }
 uniform sampler2D scatterImage;
 uniform vec2 scatterStep;
 vec3 exposeMotion(vec3 base,float z,vec3 world){
   if(shutter<=0. || z>=1.)return base;
   // The chase camera follows the rider. Reject foreground samples from
   // the motorcycle as well as disocclusions across depth discontinuities.
   float exclude=smoothstep(1.38,2.1,length(world-focusPoint))*smoothstep(.75,1.58,length(world));
   vec4 last=lastClip*vec4(screenUV*2.-1.,z*2.-1.,1.);
   vec2 travel=(last.xy/max(last.w,.01)*.5+.5-screenUV)*shutter*exclude;
   float pixels=length(travel/texel);
   if(last.w<=0.||pixels<.65)return base;
   travel*=min(1.,20./max(pixels,.0001));
   vec3 total=base*2.;
   float weight=2.;
   float depth=eyeZ(z);
   for(int i=1;i<=6;i++){
     float fraction=float(i)/6.;
     vec2 uv=screenUV+travel*fraction;
     float w=(1.-.65*fraction)*(1.-smoothstep(.036,.14,abs(eyeZ(texture2D(depthImage,uv).r)-depth)/depth));
     total+=w*texture2D(imageHDR,uv).rgb;
     weight+=w;
   }
   return total/weight;
 }
 void main(){
   float z=texture2D(depthImage,screenUV).r;
   vec3 world=unproject(screenUV,z);
   vec3 exposed=exposeMotion(texture2D(imageHDR,screenUV).rgb,z,world);
   float depth=min(52.,length(world));
   if(opening){
     exposed=portrait(exposed,eyeZ(z));
     float highlights=smoothstep(.09,1.2,dot(exposed,vec3(.21,.72,.07)));
     exposed*=mix(vec3(.88,.95,1.035),vec3(1.06,1.,.93),highlights);
   }
   vec3 shafts=vec3(0.);
   float weights=0.;
   // Bilateral upsampling prevents sky shafts bleeding into near geometry.
   for(int i=0;i<5;i++){
     vec2 offset=vec2(0.);
     if(i>0)offset=vec2(i<3?1.:-1.,i==1||i==3?1.:-1.)*.94;
     vec4 s=texture2D(scatterImage,screenUV+scatterStep*offset);
     float w=(i==0?2.:1.)/(1.+abs(s.a-depth)*.77);
     shafts+=s.rgb*w;
     weights+=w;
   }
   vec2 edge=screenUV-.5;
   gl_FragColor=vec4((exposed+shafts/max(weights,.46))*(1.-.25*dot(edge,edge)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <dithering_fragment>
 }`

// At a higher refresh rate the displacement between two frames gets
// smaller. Scale the shutter by the actual interval, and reset on cuts.
export function shutterWeight(speed,dt,continuous,reduced){
 if(!continuous||reduced||!(dt>0)||dt>.09)return 0
 const strength=T.MathUtils.smoothstep(Math.abs(speed),3,24)
 return Math.min(1.4,.012/dt)*strength
}

export function createRideLens(renderer,sun,beam){
 const screen=new T.Camera(),size=new T.Vector2(),lastEye=new T.Vector3(),lastRotation=new T.Quaternion()
 const previous=new T.Matrix4(),fromEye=new T.Matrix4()
 const vec=()=>({value:new T.Vector3()})
 const uniforms={
   imageHDR:{value:null},depthImage:{value:null},scatterImage:{value:null},sunDepth:{value:null},
   texel:{value:new T.Vector2()},scatterStep:{value:new T.Vector2()},planes:{value:new T.Vector2()},
   rayMatrix:{value:new T.Matrix4()},shadowFromEye:{value:new T.Matrix4()},lastClip:{value:new T.Matrix4()},
   toSun:vec(),radiance:vec(),lampOrigin:vec(),lampAxis:vec(),focusPoint:vec(),
   opening:{value:false},angleCos:{value:0},extinction:{value:0},lampPower:{value:0},shutter:{value:0}
 }
 let target,scatter,screenMesh,lighting,output,lastCamera,tier=0
 function dispose(){
   if(!target)return
   target.dispose();scatter.dispose()
   screenMesh.geometry.dispose()
   lighting.dispose();output.dispose()
   target=scatter=screenMesh=lighting=output=lastCamera=null
   for(const k of ['imageHDR','depthImage','scatterImage','sunDepth'])uniforms[k].value=null
   tier=0
 }
 function allocate(q,w,h){
   dispose()
   tier=q
   const depth=new T.DepthTexture(w,h,T.UnsignedIntType)
   target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:depth,
     samples:w*h<=2350000?Math.min(4,renderer.capabilities.maxSamples):0})
   target.texture.name='Ride radiance'
   scatter=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
   scatter.texture.name='Atmospheric light'
   uniforms.imageHDR.value=target.texture
   uniforms.depthImage.value=depth
   uniforms.scatterImage.value=scatter.texture
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
   const shared={vertexShader,uniforms,depthWrite:false,depthTest:false}
   lighting=new T.ShaderMaterial({...shared,fragmentShader:scatterPass,defines:{STEPS:q>2?16:10},toneMapped:false})
   output=new T.ShaderMaterial({...shared,fragmentShader:compositePass,dithering:true})
   screenMesh=new T.Mesh(geometry,lighting)
   screenMesh.frustumCulled=false
 }
 function draw(scene,camera,body,speed,dt,save,weather,cut=false,opening=false){
   const q=save.graphics??1
   if(q<2||!sun.castShadow||renderer.shadowMap.type!==T.PCFShadowMap||
      !renderer.extensions.has('EXT_color_buffer_float')||renderer.getRenderTarget()){
     if(target)dispose()
     renderer.render(scene,camera)
     return
   }
   renderer.getDrawingBufferSize(size)
   const w=size.x,h=size.y
   const resized=!target||target.width!==w||target.height!==h||tier!==q
   if(tier!==q||!target||(resized&&!!target.samples!==(w*h<=2350000)))allocate(q,w,h)
   if(resized){
     const factor=q>2?3:4
     target.setSize(w,h)
     scatter.setSize(Math.ceil(w/factor),Math.ceil(h/factor))
     uniforms.texel.value.set(1/w,1/h)
     uniforms.scatterStep.value.set(1/scatter.width,1/scatter.height)
   }
   const u=uniforms
   const reset=renderer.info.autoReset
   if(reset){renderer.info.autoReset=false;renderer.info.reset()}
   try{
     renderer.setRenderTarget(target)
     renderer.render(scene,camera)
     const map=sun.shadow.map?.depthTexture
     if(!map?.compareFunction){
       renderer.setRenderTarget(null)
       renderer.render(scene,camera)
       lastCamera=null
       return
     }
     const eye=camera.position
     const steady=lastCamera===camera&&!cut&&!resized&&lastEye.distanceToSquared(eye)<36&&
       Math.abs(camera.quaternion.dot(lastRotation))>.993
     u.opening.value=opening
     u.shutter.value=shutterWeight(speed,dt,steady,save.reduceMotion||save.motionBlur===false)
     u.focusPoint.value.copy(body).sub(eye)
     u.focusPoint.value.y+=.78
     u.planes.value.set(camera.near,camera.far)
     u.lastClip.value.multiplyMatrices(previous,camera.matrixWorld).multiply(camera.projectionMatrixInverse)
     u.rayMatrix.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse)
     u.sunDepth.value=map
     fromEye.makeTranslation(eye.x,eye.y,eye.z)
     u.shadowFromEye.value.multiplyMatrices(sun.shadow.matrix,fromEye)
     u.toSun.value.subVectors(sun.position,sun.target.position).normalize()
     const wet=weather==='rain'||weather==='storm'
     u.extinction.value=weather==='fog'?.023:wet?.011:.0043
     u.radiance.value.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(.205*sun.intensity*(wet?.41:1))
     u.lampOrigin.value.subVectors(beam.position,eye)
     u.lampAxis.value.subVectors(beam.target.position,beam.position).normalize()
     u.angleCos.value=Math.cos(beam.angle)
     u.lampPower.value=beam.visible?Math.min(1,beam.intensity/130):0
     screenMesh.material=lighting
     renderer.setRenderTarget(scatter)
     renderer.render(screenMesh,screen)
     screenMesh.material=output
     renderer.setRenderTarget(null)
     renderer.render(screenMesh,screen)
     previous.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     lastCamera=camera;lastEye.copy(eye);lastRotation.copy(camera.quaternion)
   }finally{renderer.setRenderTarget(null);renderer.info.autoReset=reset}
 }
 return {draw,dispose,reset(){lastCamera=null},get shutter(){return uniforms.shutter.value}}
}
