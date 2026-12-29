import * as T from 'three'

const {sin,cos,abs,min,max,exp,random,PI,hypot}=Math
// What the machine leaves behind: spray from wet asphalt, smoke from a locked
// tyre, heat in the brake discs, and the kick of a speed bump on both axles.
const N=560
export function createWake({height,bumps}){
 const geometry=new T.BufferGeometry(),place=new T.BufferAttribute(new Float32Array(N*3),3),look=new T.BufferAttribute(new Float32Array(N*3),3)
 geometry.setAttribute('position',place);geometry.setAttribute('look',look)
 const uniforms={light:{value:1},scale:{value:600},depthMap:{value:null},texel:{value:new T.Vector2(1,1)}},overlay=new T.Scene()
 // look: size in metres, opacity, warmth (0 water, 1 smoke).
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms,
   vertexShader:'attribute vec3 look;varying vec2 v;varying float far_;uniform float scale;void main(){v=look.yz;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=min(260.,look.x*scale/max(.4,-q.z));far_=q.z;gl_Position=projectionMatrix*q;}',
   fragmentShader:'varying vec2 v;varying float far_;uniform float light;uniform sampler2D depthMap;uniform vec2 texel;uniform mat4 projectionMatrix;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.||v.x<.002)discard;float z=texture2D(depthMap,gl_FragCoord.xy*texel).r*2.-1.,solid=-projectionMatrix[3][2]/(z+projectionMatrix[2][2]);float a=v.x*pow(1.-r,1.6)*clamp((far_-solid)*3.+.25,0.,1.);gl_FragColor=vec4(mix(vec3(1.02,1.1,1.18),vec3(.92,.9,.88),v.y)*light,a);}'})
 const points=new T.Points(geometry,material);points.frustumCulled=false;points.visible=false;points.name='Tyre wake';overlay.add(points);overlay.userData.uniforms=uniforms;overlay.visible=false
 const parts=Array.from({length:N},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,age:1,life:1,size:0,grow:0,a:0,kind:0}))
 let next=0,budget=0,smoke=0,last=0,heat=0,discs=null,owner=null,alive=0
 function emit(x,y,z,vx,vy,vz,life,size,grow,a,kind){Object.assign(parts[next],{x,y,z,vx,vy,vz,life,size,grow,a,kind,age:0});next=(next+1)%N}
 // Glowing rings share the wheel transform, so they turn and steer with it.
 function fit(model){
   discs?.dispose();discs=null;owner=model
   if(!model?.wheels)return
   const paint=new T.MeshBasicMaterial({color:0,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),rings=[]
   model.wheels.forEach((wheel,i)=>{const r=(wheel.userData.radius||.3)*(i?.5:.38),ring=new T.Mesh(new T.RingGeometry(r*.74,r,40).rotateY(PI/2),paint);ring.visible=false
     for(const s of i?[-1,1]:[1]){const o=ring.clone();o.position.x=s*(i?.078:.085);wheel.add(o);rings.push(o)}})
   discs={paint,rings,dispose(){for(const o of rings){o.geometry.dispose();o.removeFromParent()}paint.dispose()}}
 }
 const rise=(x,z)=>{for(const b of bumps){const dx=x-b.x,dz=z-b.z;if(abs(dx)>4||abs(dz)>4)continue;const along=abs(dx*sin(b.a)+dz*cos(b.a)),side=abs(dx*cos(b.a)-dz*sin(b.a));if(along<.46&&side<3.4)return .066*cos(along/.46*PI/2)**2}return 0}
 return {overlay,
   get heat(){return heat},get alive(){return alive},
   update(p,dt,model,{wet=0,light=1,still=false,quality=2}){
     if(model!==owner)fit(model)
     const v=abs(p.v),sa=sin(p.a),ca=cos(p.a),base=model.wheels?-model.wheels[1].position.z||1.4:1.4,air=p.airHeight>.05
     const fx=p.x-sa*base,fz=p.z-ca*base
     if(bumps.length&&!air){const a=rise(p.x,p.z),b=rise(fx,fz);if(a||b){model.g.position.y+=(a+b)*.5;model.g.rotation.x+=(b-a)/base}}
     const slow=max(0,(last-v)/max(dt,.004));last=v
     // Kinetic energy goes into the discs and leaves with the airflow.
     heat=min(1,heat+(slow>2.5&&slow<30?slow*v*dt*.0034:0));heat*=exp(-dt*(.13+v*.006))
     if(discs){const h=max(0,heat-.3)/.7;for(const o of discs.rings)o.visible=h>.01;discs.paint.color.setRGB(h*1.7,h*h*.3,h*h*h*.03)}
     overlay.visible=points.visible=quality>0&&!still
     if(!points.visible)return
     uniforms.light.value=light;uniforms.scale.value=innerHeight*devicePixelRatio*.95
     if(wet>.25&&v>4.5&&!air){
       budget+=dt*min(420,v*21)*min(1,wet)*(quality>1?1:.5)
       while(budget>1){budget--;const front=random()<.38,x=front?fx:p.x,z=front?fz:p.z,s=(random()-.5)*(front?2.6:1.5),k=v*(.5+random()*.38)
         emit(x+(random()-.5)*.14,height(x,z)+.06,z+(random()-.5)*.14,-sa*k+ca*s,.8+random()*(front?.9:1.9)*min(1.5,v*.07),-ca*k-sa*s,.35+random()*.45,.1+random()*.1,.8+v*.03,.05+random()*.06,0)}
     }
     const lock=!air&&wet<.25&&v>6&&(slow>9.2||abs(p.slide||0)>.24)
     if(lock){smoke+=dt*70;while(smoke>1){smoke--;emit(p.x+(random()-.5)*.16,height(p.x,p.z)+.08,p.z+(random()-.5)*.16,-sa*v*.12+(random()-.5),.35+random()*.5,-ca*v*.12+(random()-.5),.9+random()*.8,.18,1.15,.24+random()*.12,1)}}
     alive=0
     for(let i=0;i<N;i++){
       const q=parts[i];if(q.age>=q.life){look.setXYZ(i,0,0,0);continue}
       q.age+=dt;alive++;const drag=exp(-dt*(q.kind?1.3:2.1));q.vx*=drag;q.vz*=drag;q.vy=q.kind?q.vy*drag+dt*.25:q.vy-dt*3.1
       q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;const u=min(1,q.age/q.life);place.setXYZ(i,q.x,q.y,q.z);look.setXYZ(i,q.size+q.grow*u,q.a*(1-u)*min(1,u*(q.kind?9:4.5)),q.kind)
     }
     overlay.visible=points.visible=alive>0;place.needsUpdate=look.needsUpdate=true
   },
   dispose(){discs?.dispose();geometry.dispose();material.dispose();points.removeFromParent()}
 }
}
// Shared by sound and missions: is any wheel on a bump right now?
export const onBump=(bumps,x,z,r=1.6)=>bumps.find(b=>hypot(b.x-x,b.z-z)<r)
