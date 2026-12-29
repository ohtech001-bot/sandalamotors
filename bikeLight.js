import * as T from 'three'

// Trace from the road towards the sun in chassis coordinates. A handful of
// analytic bounds follow the axles, suspension, chassis and helmet. This
// keeps the moving shadow independent of the static village shadow map.
const vertexShader=/* glsl */`
 uniform mat4 toBody;
 varying vec3 onBike;
 varying vec2 onRoad;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   onBike=(toBody*p).xyz;
   onRoad=position.xz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`
const fragmentShader=/* glsl */`
 varying vec3 onBike;
 varying vec2 onRoad;
 uniform vec3 source,helmet,rear,front;
 uniform float rider,direct,red,contact;
 uniform vec2 tyre;

 float shadowRay(vec3 centre,vec3 radius){
   // Find the closest point on the positive half-ray in unit-sphere
   // space, with widening penumbra for occluders above the asphalt.
   vec3 d=source/radius, gap=(centre-onBike)/radius;
   float t=dot(gap,d)/dot(d,d);
   vec3 miss=gap-d*max(t,0.);
   float width=.07+.28*clamp(t,0.,3.);
   return (1.-smoothstep(1.-width,1.+width,length(miss)))*step(0.,t);
 }
 void main(){
   vec2 uv=onRoad;
   float range=length(uv);
   float dark=0.;
   if(direct>.01){
     dark=shadowRay(rear,vec3(.104,tyre.x,tyre.x));
     dark=max(dark,shadowRay(front,vec3(.079,tyre.y,tyre.y)));
     dark=max(dark,shadowRay(vec3(0.,.569,-.72),vec3(.218,.39,.575)));
     dark=max(dark,shadowRay(vec3(0.,.811,-.345),vec3(.18,.15,.58)));
     dark=max(dark,shadowRay(vec3(0.,.895,-1.094),vec3(.335,.225,.283)));
     if(rider>.5){
       dark=max(dark,shadowRay(helmet,vec3(.172,.196,.192)));
       dark=max(dark,shadowRay(mix(vec3(0.,.91,-.45),helmet,.46),vec3(.267,.397,.29)));
       dark=max(dark,shadowRay(vec3(0.,.65,-.56),vec3(.315,.31,.23)));
     }
     dark*=direct*(1.-smoothstep(3.7,4.9,range));
   }
   vec2 footprint=vec2(uv.x,uv.y-front.z*.5)*vec2(2.32,.96);
   // Where each tyre meets the road, narrow the soft chassis occlusion.
   // The hub-to-road gap removes contact from the lifted wheel in a stunt.
   vec2 rearPatch=(onBike.xz-rear.xz)*vec2(7.5,4.1);
   vec2 frontPatch=(onBike.xz-front.xz)*vec2(9.5,4.65);
   float rearWeight=1.-smoothstep(.055,.26,rear.y-onBike.y-tyre.x);
   float frontWeight=1.-smoothstep(.055,.26,front.y-onBike.y-tyre.y);
   float tyreShade=max(exp(-dot(rearPatch,rearPatch))*rearWeight,exp(-dot(frontPatch,frontPatch))*frontWeight);
   float ground=1.-(1.-.65*exp(-dot(footprint,footprint)))*(1.-.84*tyreShade);
   vec2 trail=vec2(uv.x,uv.y-.42);
   float brake=red*exp(-5.6*trail.x*trail.x-2.7*trail.y*trail.y);
   float alpha=1.-(1.-ground*contact)*(1.-dark);
   gl_FragColor=vec4(vec3(.008,.011,.018)+vec3(1.,.021,.005)*brake,max(alpha,brake*.54));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`

export function bikeLight(scene,sun,height){
 const uniforms={toBody:{value:new T.Matrix4()},source:{value:new T.Vector3()},
   rear:{value:new T.Vector3()},front:{value:new T.Vector3()},helmet:{value:new T.Vector3()},
   tyre:{value:new T.Vector2()},rider:{value:1},red:{value:0},direct:{value:0},contact:{value:1}}
 const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
   depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const mesh=new T.Mesh(new T.PlaneGeometry(10,10,10,10).rotateX(-Math.PI/2),material)
 mesh.name='Road contact and solar rays'
 mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(),8)
 mesh.renderOrder=1
 scene.add(mesh)
 const pos=mesh.geometry.attributes.position
 pos.setUsage(T.DynamicDrawUsage)
 let lastX=Infinity,lastZ=Infinity,lastYaw=Infinity
 function update(model,p,options,visible){
   mesh.visible=visible
   if(!visible)return
   const u=uniforms,{g,wheels,rig}=model
   const {x,z,a}=p
   if(lastX!==x||lastZ!==z||lastYaw!==a){
     const c=Math.cos(a),s=Math.sin(a),y=height(x,z)
     mesh.position.set(x,y+.017,z);mesh.rotation.y=a
     for(let i=0;i<pos.count;i++){
       const dx=pos.getX(i),dz=pos.getZ(i)
       pos.setY(i,height(x+dx*c+dz*s,z+dz*c-dx*s)-y)
     }
     pos.needsUpdate=true
     lastX=x;lastZ=z;lastYaw=a
   }
   g.updateMatrix()
   u.toBody.value.copy(g.matrix).invert()
   u.source.value.subVectors(sun.position,sun.target.position).transformDirection(u.toBody.value)
   u.rear.value.copy(wheels[0].position);u.front.value.copy(wheels[1].position)
   u.tyre.value.set(wheels[0].userData.radius,wheels[1].userData.radius)
   if(rig?.fit.head)u.helmet.value.copy(rig.fit.head)
   else u.helmet.value.set(0,1.45,-.88)
   u.rider.value=options.walking?0:1
   const altitude=options.sun?.y??Math.sin(((options.hour??12)-6)*Math.PI/12)
   const night=1-T.MathUtils.smoothstep(altitude,-.07,.14)
   u.contact.value=1/(1+4*(p.airHeight||0))
   u.red.value=options.walking?0:(p.brake?.94:.29)*(.04+night*.7+(options.weather==='rain'?.28:0))
   u.direct.value=options.graphics===0?0:Math.min(.51,sun.intensity*.19)*T.MathUtils.smoothstep(altitude,.04,.25)
 }
 return {update,dispose(){mesh.removeFromParent();mesh.geometry.dispose();material.dispose()}}
}
