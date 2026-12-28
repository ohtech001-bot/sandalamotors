import * as T from 'three'
import {brokenTrim} from './shatteredTrim.js'

// Emit only launch conditions. The vertex shader integrates drag, gravity,
// drift, lifetime, growth and projected velocity for the moving droplets.
// All sources (including other riders) share one bounded instance buffer.
const wakeVS=`
  attribute vec4 source,impulse,hue;
  uniform float clock;
  varying vec4 shade;
  varying vec2 tex;
  varying float type;
  void main(){
    float age=clock-source.w;
    if(age<0.||age>=impulse.w){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float t=age/impulse.w;
    type=hue.w;
    bool spray=type>.5;
    float drag=spray?.88:1.65;
    float gravity=spray?9.81:1.12;
    vec3 center=source.xyz+impulse.xyz*((1.-exp(-age*drag))/drag);
    center.y=source.y+age*(impulse.y-.5*gravity*age);
    vec4 mv=viewMatrix*vec4(center,1.);
    vec2 corner=position.xy;
    float fade=(1.-t)*smoothstep(.58,1.92,-mv.z);
    if(spray){
      vec3 v=impulse.xyz*exp(-age*drag);
      v.y=impulse.y-gravity*age;
      vec2 heading=(viewMatrix*vec4(v,0.)).xy;
      float speed=length(heading);
      vec2 axis=speed<.001?vec2(0.,1.):heading/speed;
      float width=type>1.5?.032:.024;
      mv.xy+=axis*corner.y*min(.31,.05+.019*speed)+vec2(axis.y,-axis.x)*corner.x*width;
      fade*=type>1.5?1.68:.76;
    }else{
      float angle=source.x+source.z+1.47*t;
      float c=cos(angle),s=sin(angle);
      float size=.24+impulse.w*(2.14*t+.16);
      if(type<-.5)size+=.16+.49*smoothstep(0.,.36,t);
      mv.xy+=mat2(c,-s,s,c)*corner*vec2(1.38,.96)*size;
      fade*=(type<-.5?.44:.34)*smoothstep(.0,.067,t);
    }
    tex=uv*2.-1.;
    shade=vec4(hue.rgb,fade);
    gl_Position=projectionMatrix*mv;
  }`
const wakeFS=`
  varying vec4 shade;
  varying vec2 tex;
  varying float type;
  void main(){
    vec2 q=tex;
    if(type<.5){
      // A few soft, overlapping eddies keep the plume edge irregular.
      q+=.105*sin(tex.yx*7.+tex.xy*3.6)+.048*cos(tex*14.+tex.yx*9.4);
    }
    float density=1.-smoothstep(.02,1.,dot(q,q));
    vec3 rgb=shade.rgb;
    if(type>1.5)rgb+=density*vec3(.45,.41,.12);
    gl_FragColor=vec4(rgb,min(1.,shade.a*density));
    #include <colorspace_fragment>
  }`

const tints={
 dirt:0xc49c72,sand:0xe1b785,gravel:0xb7a18b,wet:0xa1bed7,ice:0xe0edff,
 smoke:0x9ba6b2,boost:0x76c9fd,drop:0xceeaff,spark:0xff8014
}
for(const key in tints)tints[key]=new T.Color(tints[key])

export function roadWake(group,count=1,capacity=112){
 const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
 const attr=name=>{
   const array=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
   geometry.setAttribute(name,array)
   return array
 }
 const source=attr('source'),impulse=attr('impulse'),hue=attr('hue')
 const material=new T.ShaderMaterial({
   vertexShader:wakeVS,fragmentShader:wakeFS,
   uniforms:{clock:{value:0}},transparent:true,depthWrite:false
 })
 const plume=new T.Mesh(geometry,material)
 plume.name='GPU wheel wake'
 plume.frustumCulled=false
 group.add(plume)
 const trim=brokenTrim(group)
 const wheels=Array.from({length:count},()=>({x:0,y:0,z:0,v:0,active:false,cooldown:0,fallen:false}))
 let cursor=0,end,previous,lastHit
 function reset(){
   cursor=0;geometry.instanceCount=0
   previous=end=lastHit=-Infinity
   for(const slot of wheels){slot.active=slot.fallen=false;slot.v=slot.cooldown=0}
   plume.visible=false
   trim.reset()
 }
 reset()
 function advance(time,reduced){
   if(time<previous||time-previous>.25)reset()
   previous=time
   material.uniforms.clock.value=time
   if(reduced)trim.reset()
   else trim.advance(time)
   plume.visible=end>time
   if(!plume.visible)cursor=geometry.instanceCount=0
 }
 function emit(x,y,z,time,vx,vy,vz,life,color,type,brightness){
   const idx=cursor++%capacity
   source.setXYZW(idx,x,y,z,time)
   impulse.setXYZW(idx,vx,vy,vz,life)
   hue.setXYZW(idx,color.r*brightness,color.g*brightness,color.b*brightness,type)
   source.needsUpdate=impulse.needsUpdate=hue.needsUpdate=true
   end=Math.max(end,time+life)
   plume.visible=true
   geometry.instanceCount=Math.min(cursor,capacity)
 }
 function hit(p,y,time,speed,options){
   if(options.reduceMotion||speed<5||time-lastHit<.6)return
   advance(time,false)
   lastHit=time
   const power=Math.min(1.4,.45+speed/24)
   const dx=Math.sin(p.a),dz=Math.cos(p.a)
   const x=p.x-.83*dx,z=p.z-.83*dz
   trim.breakAt(x,y,z,p.a,time,power)
   const sparks=options.graphics===0?9:23
   for(let i=0;i<sparks;i++){
     const side=(Math.random()-.5)*13*power,back=(.9+Math.random()*6)*power
     emit(x,y+.093,z,time,side*dz+back*dx,.45+Math.random()*3.6*power,back*dz-side*dx,
       .23+Math.random()*.26,tints.spark,2,1)
   }
 }
 function update(p,y,time,options,hidden=false,i=0){
   if(hidden){reset();return}
   if(!i)advance(time,options.reduceMotion)
   const slot=wheels[i]
   if(!i&&(p.fall&&!slot.fallen||p.cooldown>slot.cooldown)){
     hit(p,y,time,Math.max(slot.v,p.v),options)
   }
   slot.fallen=!!p.fall;slot.cooldown=p.cooldown||0;slot.v=p.v
   const surface=options.surface||p.surface||(p.dirt?'dirt':'asphalt')
   const wet=surface==='wet'||options.weather==='rain'
   const color=wet?'wet':tints[surface]?surface:p.boost?'boost':p.brake||p.slip>.14?'smoke':null
   if(!color||p.fall||p.airborne||p.airHeight>.01||p.tilt<-.12||p.v<3){
     slot.active=false
     return
   }
   const {x,z}=p
   const span=Math.hypot(x-slot.x,z-slot.z)
   if(slot.active&&span<7){
     const low=options.graphics===0||options.reduceMotion
     const stride=(i?1.14:low?.57:.31)*(options.reduceMotion?1.5:1)
     if(span<stride)return
     const n=Math.min(low?3:7,Math.floor(span/stride))
     const power=Math.min(1,.24+p.v/27),dx=Math.sin(p.a),dz=Math.cos(p.a)
     const dust=!wet&&p.dirt&&!options.reduceMotion
     const light=options.hour==null?1:.21+.79*Math.max(0,Math.min(1,Math.sin((options.hour-6)*Math.PI/12)*2.2))
     for(let j=0;j<n;j++){
       const u=(j+.2+.8*Math.random())/n
       const jitter=(Math.random()-.5)*.16
       const a=slot.x+(x-slot.x)*u+dz*jitter
       const b=slot.y+(y-slot.y)*u+.06
       const c=slot.z+(z-slot.z)*u-dx*jitter
       const side=(Math.random()-.5)*(wet?3.5:dust?4.6:2.6),back=(.83+Math.random()*2.3)*power
       const vy=.48+Math.random()*power*(wet?1.78:1.4)
       const life=(wet?.42:color==='boost'?.31:color==='smoke'?.53:.92)*(.8+Math.random()*.46)
       emit(a,b,c,time,side*dz+back*dx+.23,vy,back*dz-side*dx,life,tints[color],dust?-1:0,light*(.78+Math.random()*.36))
       if(wet&&!options.reduceMotion){
         const count=i||low?1:3
         for(let k=0;k<count;k++){
           const lift=.65+Math.random()*2.54*power,spread=(Math.random()-.5)*4.3
           emit(a,b,c,time,spread*dz+back*dx*1.32,lift,back*dz*1.32-spread*dx,
             Math.min(.48,lift*.2),tints.drop,1,light)
         }
       }
     }
   }
   slot.x=x;slot.y=y;slot.z=z;slot.active=true
 }
 function dispose(){plume.removeFromParent();material.dispose();geometry.dispose();trim.dispose()}
 return {reset,update,hit,dispose}
}
