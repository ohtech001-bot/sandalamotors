import * as T from 'three'

const {min,max,sin,exp,sqrt,abs,PI}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),from=a=>new T.Vector3(...a)
const {smoothstep,lerp,clamp}=T.MathUtils
const names=['torso','head','upperL','foreL','handL','thighL','shinL','footL','upperR','foreR','handR','thighR','shinR','footR']

const m0=new T.Matrix4(),x0=V(),y0=V(),z0=V()
// Orientation of a limb: length along +Y, hinge axis along +X.
function frame(axis,hinge,out){
 y0.copy(axis).normalize();x0.copy(hinge).addScaledVector(y0,-hinge.dot(y0)).normalize();z0.crossVectors(x0,y0)
 return out.setFromRotationMatrix(m0.makeBasis(x0,y0,z0))
}
function reachPoint(a,b,x,y,z){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,t=max(0,min(1,((x-a.x)*dx+(y-a.y)*dy+(z-a.z)*dz)/(dx*dx+dy*dy+dz*dz||1)))
 return sqrt((x-a.x-dx*t)**2+(y-a.y-dy*t)**2+(z-a.z-dz*t)**2)
}
// Give the moulded rider a skeleton. Every vertex follows its closest limb and
// blends across the joint, so the authored suit and armour stay untouched.
export function rigRider(model){
 const mount=model?.rider,j=mount?.userData.joints
 if(!j)return null
 const body=mount.children[0],hips=from(j.hips),neck=from(j.neck),head=neck.clone().add(V(0,.187,-.1)),L={}
 for(const q of j.sides){const o={s:q.s};for(const k of ['hip','knee','heel','shoulder','elbow','wrist'])o[k]=from(q[k]);o.toe=o.heel.clone().add(V(0,-.05,-.18));o.grip=o.wrist.clone().add(V(0,.01,-.07));L[q.s<0?'L':'R']=o}
 const parts=[['torso',hips,neck,.2],['head',head.clone().add(V(0,-.05,0)),head.clone().add(V(0,.08,0)),.17]]
 for(const k of 'LR'){const o=L[k];parts.push(['upper'+k,o.shoulder,o.elbow,.09],['fore'+k,o.elbow,o.wrist,.066],['hand'+k,o.wrist,o.grip,.055],['thigh'+k,o.hip,o.knee,.11],['shin'+k,o.knee,o.heel,.08],['foot'+k,o.heel,o.toe,.06])}
 const pivots={torso:hips,head:neck};for(const k of 'LR'){const o=L[k];Object.assign(pivots,{['upper'+k]:o.shoulder,['fore'+k]:o.elbow,['hand'+k]:o.wrist,['thigh'+k]:o.hip,['shin'+k]:o.knee,['foot'+k]:o.heel})}
 const bones=names.map(n=>{const b=new T.Bone();b.name=n;b.position.copy(pivots[n]);body.add(b);return b}),bone=Object.fromEntries(bones.map(b=>[b.name,b]))
 const skeleton=new T.Skeleton(bones,names.map(n=>new T.Matrix4().makeTranslation(-pivots[n].x,-pivots[n].y,-pivots[n].z)))
 const meshes=body.children.filter(o=>o.isMesh),skins=[]
 for(const mesh of meshes){
   const g=mesh.geometry,p=g.attributes.position,n=p.count,index=new Uint8Array(n*4),weight=new Float32Array(n*4)
   for(let i=0;i<n;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let a=9,b=9,u=0,v=0
     for(let k=0;k<parts.length;k++){
       const [name,A,B,r]=parts[k],side=name.endsWith('L')?-1:name.endsWith('R')?1:0
       if(side&&x*side<-.012)continue
       // The helmet is rigid. Shoulders and collar belong to the torso.
       if(name==='head'&&y<neck.y+.03||name==='torso'&&y>neck.y+.075)continue
       const d=reachPoint(A,B,x,y,z)/r
       if(d<a){b=a;v=u;a=d;u=k}else if(d<b){b=d;v=k}
     }
     const share=b>8?0:.5*(1-smoothstep(b-a,0,.62)),rigid=parts[u][0]==='head'||parts[v][0]==='head'
     index[i*4]=names.indexOf(parts[u][0]);index[i*4+1]=names.indexOf(parts[v][0])
     weight[i*4]=rigid?1:1-share;weight[i*4+1]=rigid?0:share
   }
   g.setAttribute('skinIndex',new T.BufferAttribute(index,4));g.setAttribute('skinWeight',new T.BufferAttribute(weight,4))
   // The skeleton replaces the three blend shapes of the simple rig.
   g.morphAttributes={}
   const skin=new T.SkinnedMesh(g,mesh.material);skin.name='Rider';skin.frustumCulled=false
   skin.castShadow=mesh.castShadow;skin.receiveShadow=mesh.receiveShadow
   mesh.removeFromParent();body.add(skin);skin.bind(skeleton,new T.Matrix4());skins.push(skin)
 }
 if(model.rig)model.rig.pilot=[]
 const rest={}
 for(const k of 'LR'){
   const o=L[k]
   const measure=(a,b,c)=>{const u=b.clone().sub(a),v=c.clone().sub(b),h=V().crossVectors(u,v).normalize();return {u:u.length(),v:v.length(),h,qu:frame(u,h,new T.Quaternion()).invert(),qv:frame(v,h,new T.Quaternion()).invert()}}
   rest['arm'+k]=measure(o.shoulder,o.elbow,o.wrist);rest['leg'+k]=measure(o.hip,o.knee,o.heel)
 }
 const q=new T.Quaternion(),q1=new T.Quaternion(),q2=new T.Quaternion(),e=new T.Euler(),a=V(),d=V(),pole=V(),mid=V(),hinge=V(),goal=V(),root=V()
 // Analytic two-bone inverse kinematics.
 function limb(r,start,end,poleDir,upper,lower){
   d.copy(end).sub(start);const reach=min(d.length(),(r.u+r.v)*.9985);d.normalize()
   const along=(r.u*r.u-r.v*r.v+reach*reach)/(2*reach),off=sqrt(max(0,r.u*r.u-along*along))
   pole.copy(poleDir).addScaledVector(d,-poleDir.dot(d)).normalize()
   mid.copy(start).addScaledVector(d,along).addScaledVector(pole,off)
   a.copy(start).addScaledVector(d,reach);hinge.crossVectors(mid.clone().sub(start),pole2.copy(a).sub(mid)).normalize()
   upper.position.copy(start);frame(x1.copy(mid).sub(start),hinge,upper.quaternion).multiply(r.qu)
   lower.position.copy(mid);frame(x1.copy(a).sub(mid),hinge,lower.quaternion).multiply(r.qv)
   return a
 }
 const pole2=V(),x1=V()
 const s={lean:0,pitch:0,look:0,side:0,foot:0,knee:0,wave:0,cheer:0,bob:0,velocity:0,last:0,time:0,shift:0,nod:0}
 const ease=(key,to,rate,dt)=>s[key]+=(to-s[key])*(1-exp(-dt*rate))
 return {bones:bone,skins,
   wave(){s.wave=1.9},cheer(){s.cheer=1.7},
   get resting(){return s.foot},
   update(p,dt,{still=false,look=0}={}){
     dt=min(dt,.05);s.time+=dt
     const v=abs(p.v||0),lean=clamp(p.lean||0,-1.1,1.1),t=still?0:s.time
     const speed=smoothstep(v,14,48),stopped=v<.9&&!p.fall&&(p.airHeight||0)<.05
     ease('foot',stopped?1:0,stopped?4.2:6.5,dt)
     ease('side',lean,5.5,dt);ease('lean',lean*.36+(p.steer||0)*.05*(1-speed),6,dt)
     // Braking pushes the chest up, speed folds the rider behind the screen.
     ease('pitch',clamp(-.012*(p.acceleration||0),-.13,.16)+(p.brake?-.045:0)+speed*.17-s.foot*.13+(p.airHeight>.1?-.16:0),4.6,dt)
     ease('look',clamp((p.steer||0)*.42*(1-speed*.6)-lean*.34+look,-.95,.95)+(stopped&&!still?.42*sin(t*.37)*smoothstep(sin(t*.23),.2,.7):0),4.4,dt)
     ease('knee',smoothstep(abs(lean),.36,.86),5,dt)
     const y=(p.frontTravel||0)+(p.rearTravel||0);s.velocity+=(-140*s.bob-15*s.velocity-(y-s.last)/max(dt,.004)*1.6)*dt;s.bob=clamp(s.bob+s.velocity*dt,-.05,.05);s.last=y
     s.shift=p.shift>.01?1:max(0,s.shift-dt*5);s.wave=max(0,s.wave-dt);s.cheer=max(0,s.cheer-dt)
     const breathe=.006*sin(t*1.7)
     // Hips slide towards the inside of the bend.
     root.set(clamp(s.side*-.115,-.11,.11)*(1-s.foot),.012*s.foot+s.bob*.6,.018*s.pitch)
     q.setFromEuler(e.set(-s.pitch+breathe,s.look*.13,s.lean*.55,'YXZ'))
     bone.torso.position.copy(hips).add(root);bone.torso.quaternion.copy(q)
     const chest=(o,out)=>out.copy(o).sub(hips).applyQuaternion(q).add(hips).add(root)
     chest(neck,bone.head.position)
     // The gaze stays level with the horizon while the motorcycle banks.
     q1.setFromEuler(e.set(s.pitch*.72+(p.brake?.03:0)-.05*s.foot,s.look,-lean*.58,'YXZ'));bone.head.quaternion.copy(q1)
     for(const k of 'LR'){
       const o=L[k],side=o.s,shoulder=chest(o.shoulder,new T.Vector3())
       goal.copy(o.wrist);q2.identity();let raised=0
       if(k==='L'&&s.wave>0){raised=smoothstep(s.wave,0,.3)*(1-smoothstep(s.wave,1.55,1.9));goal.lerp(x1.set(side*(.45+.09*sin(s.time*11)),neck.y+.36,neck.z-.09),raised)}
       if(s.cheer>0){const r=smoothstep(s.cheer,0,.3)*(1-smoothstep(s.cheer,1.4,1.7));if(k==='R'||s.foot>.6){raised=r;goal.lerp(x1.set(side*.3,neck.y+.5+.05*sin(s.time*13),neck.z-.12),r)}}
       const arm=limb(rest['arm'+k],shoulder,goal,x1.set(side*(.42+.3*abs(s.pitch)),lerp(-.85,.1,raised),.62),bone['upper'+k],bone['fore'+k])
       bone['hand'+k].position.copy(arm);bone['hand'+k].quaternion.identity()
       if(raised>.05)bone['hand'+k].quaternion.slerp(q2.setFromEuler(e.set(-1.35,0,side*-.2)),raised)
       // Legs: pegs while moving, one boot on the road when stationary.
       const hip=o.hip.clone().add(root),down=k==='L'?s.foot:0,inside=side*lean<0?0:s.knee
       goal.copy(o.heel)
       if(k==='L'&&s.shift>0)goal.y+=.022*sin(s.shift*PI)
       if(down>.001){x1.set(side*.4,.108,hips.z+.06);goal.lerp(x1,down);goal.y+=.14*sin(down*PI);goal.x+=side*.09*sin(down*PI)}
       const leg=limb(rest['leg'+k],hip,goal,x1.set(side*(.3+inside*1.25+down*.12),down*.15,-1),bone['thigh'+k],bone['shin'+k])
       bone['foot'+k].position.copy(leg);bone['foot'+k].quaternion.setFromEuler(e.set(0,side*-.16*down,0))
     }
   },
   dispose(){skeleton.dispose();for(const b of bones)b.removeFromParent()}}
}
