import * as T from 'three'
import {Kit,ink} from './kit.js'
import {generator} from '../habitatIndex.js'

const {sin,cos,PI,hypot,min,max,atan2,abs,sqrt,exp}=Math

// One bird groomed from overlapping feather cards. Every feather has a raised
// shaft and two vanes, laid in rows like real coverts, secondaries, primaries.
function groom({body,back,flight,bill,leg,neck,legs,span,chord,length,tail,crest=0}){
 const k=new Kit(),wing=[],r=generator('feather'+span),mark=w=>{while(wing.length<k.p.length/3)wing.push(w)}
 const feather=(root,dir,flat,l,w,tone)=>{
   // dir: along the shaft. flat: across the vane.
   const P=(t,s,h)=>root.map((v,i)=>v+dir[i]*l*t+flat[i]*w*s+(i===1?h:0)),shade=ink(tone,.78),dark=ink(new T.Color(tone).multiplyScalar(.82).getHex(),.8)
   k.tri(P(0,0,.004),P(.45,-1,-.002),P(.5,0,.006),shade);k.tri(P(.45,-1,-.002),P(1,-.12,0),P(.5,0,.006),shade)
   k.tri(P(0,0,.004),P(.5,0,.006),P(.45,1,-.002),dark);k.tri(P(.5,0,.006),P(1,-.12,0),P(.45,1,-.002),dark)
 }
 const oval=(c,R,n,m,tone)=>{for(let i=0;i<n;i++)for(let j=0;j<m;j++){const q=(i,j)=>{const a=i/n*2*PI,b=j/m*PI,d=[cos(a)*sin(b),sin(a)*sin(b),-cos(b)];return [d.map((v,i)=>c[i]+v*R[i]),d.map((v,i)=>v/R[i]).map((v,_,l)=>v/hypot(...l))]},[a,A]=q(i,j),[b,B]=q(i+1,j),[e,E]=q(i+1,j+1),[f,F]=q(i,j+1);k.quad(a,b,e,f,ink(tone,.85),[A,B,E,F])}}
 oval([0,0,0],[length*.2,length*.19,length*.5],9,7,body)
 const hz=-length*.5-neck*.72,hy=length*.06+neck*.7
 k.tube([0,length*.04,-length*.38],[0,hy*.55,hz*.86],length*.11,ink(body,.85),7,length*.075);k.tube([0,hy*.55,hz*.86],[0,hy,hz],length*.075,ink(body,.85),7,length*.07)
 oval([0,hy,hz-.01],[length*.085,length*.085,length*.12],7,5,crest||body)
 k.tube([0,hy,hz-length*.1],[0,hy-length*.03,hz-length*.1-bill[1]],length*.03,ink(bill[0],.4),5,.004)
 for(const s of [-1,1])k.box(s*length*.075,hy+length*.02,hz-length*.05,.008,.012,.012,ink(0x0b0b0b,.2))
 for(let i=0;i<54;i++){const u=r(),a=(r()-.5)*2.5,z=length*(-.36+.72*u),R=length*.2*sqrt(max(.05,1-(z/(length*.5))**2));feather([sin(a)*R,cos(a)*R*.95,z],[sin(a)*.1,.02,1],[cos(a),-sin(a),0],length*.17,length*.045,r()<.7?back:body)}
 for(let i=0;i<9;i++){const a=(i-4)*.13;feather([sin(a)*.01,.004*abs(i-4),length*.4],[sin(a),0,cos(a)],[cos(a),0,-sin(a)],tail,tail*.13,flight)}
 for(const s of [-1,1]){k.tube([s*length*.07,-length*.14,length*.08],[s*length*.07,-length*.14-legs,length*.1],length*.018,ink(leg,.6),4);for(const a of [-.5,0,.5])k.tube([s*length*.07,-length*.14-legs,length*.1],[s*length*.07+sin(a)*length*.13,-length*.14-legs-.004,length*.1-cos(a)*length*.13],length*.012,ink(leg,.6),3,.002)}
 mark(0)
 for(const s of [-1,1])for(const [row,n,len,tone,h] of [[0,17,1,flight,0],[1,14,.56,back,.008],[2,11,.34,back,.015],[3,8,.24,body,.021]])for(let i=0;i<n;i++){
   const t=(i+.4)/n,x=s*(length*.13+span*t*.9),lead=-chord*.55+chord*.5*t*t-chord*.12*sin(t*PI),fan=t<.55?0:(t-.55)*2.15,l=chord*len*(t<.55?1:1+.5*(t-.55)*(row?0:1.6))
   const before=k.p.length/3;feather([x,.02+h,lead+row*.004],[s*sin(fan),0,cos(fan)],[cos(fan),0,-s*sin(fan)],l,chord*.12*(row?1.25:1),row||t<.4?tone:flight)
   while(wing.length<before)wing.push(0);mark(s*(.12+t*.88))
 }
 const g=k.geometry();g.setAttribute('wing',new T.Float32BufferAttribute(wing,1));return g
}
const breeds={
 stork:{body:0xf2f0ea,back:0xf6f4ee,flight:0x15171a,bill:[0xc8371f,.2],leg:0xc23a22,neck:.34,legs:.5,span:.92,chord:.42,length:.62,tail:.17},
 egret:{body:0xf7f6f1,back:0xfbfaf6,flight:0xf4f3ee,bill:[0xe0a62a,.075],leg:0x2c2e2c,neck:.18,legs:.2,span:.44,chord:.21,length:.34,tail:.1,crest:0xe8c48c},
 dove:{body:0x8f8790,back:0x9b9aa3,flight:0x4d5059,bill:[0x2d2b2d,.022],leg:0xb5483f,neck:.045,legs:.05,span:.29,chord:.145,length:.25,tail:.12,crest:0x5e6f6a}
}
export function createBirds({scene,geo,habitat,height,route}){
 const root=new T.Group();root.name='Birds';scene.add(root)
 const rng=generator('sandala birds'),flocks=[],time={value:0}
 const make=(name,n)=>{
   const geometry=groom(breeds[name]),motion=new T.InstancedBufferAttribute(new Float32Array(n*4),4)
   geometry.setAttribute('motion',motion)
   const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})
   material.onBeforeCompile=s=>{
     s.vertexShader='attribute float wing;attribute vec4 motion;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       {float w=abs(wing),side=sign(wing),spread=motion.z;
       if(w>0.){
         // Fold at the wrist, then beat with a lag towards the wing tip.
         float hinge=motion.w*side,x=(transformed.x-hinge)*side;
         float fold=1.-spread;transformed.z=mix(transformed.z,transformed.z*.55+x*.42,fold);transformed.x=hinge+side*x*mix(1.,.07,fold);transformed.y+=fold*(.02-w*.03);
         float beat=motion.y*sin(motion.x-w*1.15)+.12*spread;float a=beat*(.55+.45*w);x=(transformed.x-hinge)*side;
         transformed.x=hinge+side*x*cos(a);transformed.y+=x*sin(a);}
       }`)
   }
   const mesh=new T.InstancedMesh(geometry,material,n);mesh.name='Bird '+name;mesh.frustumCulled=false;mesh.castShadow=name!=='stork';root.add(mesh)
   return {mesh,motion,birds:[],name}
 }
 const add=(set,o)=>set.birds.push({phase:rng()*6.3,beat:0,spread:0,fly:0,vx:0,vy:0,vz:0,...o})
 // White storks circle in thermals over the valley on their way south.
 const storks=make('stork',14),fields=geo.landuse.filter(l=>l.kind==='farmland'||l.kind==='meadow').slice(0,40)
 const centre=(l)=>{const n=l.points.length;return l.points.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n],[0,0])}
 for(let i=0;i<14;i++){const c=i<8?[150,40]:[-190,190];add(storks,{cx:c[0],cz:c[1],radius:36+rng()*44,altitude:46+rng()*36,angle:rng()*6.3,rate:(i<8?1:-1)*(.1+rng()*.035)})}
 const egrets=make('egret',22),near=fields.map(centre).filter(([x,z])=>hypot(x,z)<560).sort((a,b)=>hypot(...a)-hypot(...b)).slice(0,6)
 for(let i=0;i<22&&near.length;i++){const [x,z]=near[i%near.length],a=rng()*6.3,d=2+rng()*13;add(egrets,{hx:x+cos(a)*d,hz:z+sin(a)*d})}
 const doves=make('dove',36),spots=route.shops.filter((_,i)=>i%3===0).slice(0,6)
 for(let i=0;i<36&&spots.length;i++){const s=spots[i%spots.length],side=i%2?1:-1,a=rng()*6.3,d=rng()*2.1;const x=s.x+s.nx*4.1+s.nz*side*3+cos(a)*d,z=s.z+s.nz*4.1-s.nx*side*3+sin(a)*d;if(!habitat.blocked(x,z,.4))add(doves,{hx:x,hz:z})}
 flocks.push(storks,egrets,doves)
 const o=new T.Object3D();let flushed=0
 for(const s of flocks)for(const b of s.birds)if(b.hx!==undefined){b.x=b.hx;b.z=b.hz;b.y=height(b.hx,b.hz);b.a=rng()*6.3;b.wait=0}
 return {root,get flushed(){const n=flushed;flushed=0;return n},storks:storks.birds,
   update(p,dt,options,still){
     dt=still?0:min(dt,.05);time.value+=dt
     const day=options.hour>5.6&&options.hour<18.8&&options.weather!=='rain',quality=options.graphics
     root.visible=quality>0
     if(!root.visible)return
     for(const set of flocks){
       let n=0
       for(const b of set.birds){
         if(b.radius){
           if(!day)continue
           b.angle+=b.rate*dt;const x=b.cx+cos(b.angle)*b.radius,z=b.cz+sin(b.angle)*b.radius,y=height(b.cx,b.cz)+b.altitude+5*sin(b.angle*.7+b.phase),s=Math.sign(b.rate)
           const flap=max(0,sin(time.value*.35+b.phase)-.62)*2.3;b.phase+=dt*(1+flap*6)
           Object.assign(b,{x,y,z});o.position.set(x,y,z);o.rotation.set(0,atan2(sin(b.angle)*s,-cos(b.angle)*s),s*-.32,'YXZ');o.scale.setScalar(1.15);set.motion.setXYZW(n,b.phase*5,flap*.42,1,breeds.stork.length*.13)
         }else{
           const far=hypot(b.x-p.x,b.z-p.z)
           if(far>150||!day&&b.fly===0)continue
           if(b.fly===0){
             // Pecking on the ground until something loud comes close.
             const danger=(set===doves?4.6:9)+abs(p.v)*.62
             b.wait-=dt;if(b.wait<0){b.wait=1.2+rng()*3;b.a+=(rng()-.5)*1.7;b.peck=rng()<.6?1:0}
             if(far<danger&&abs(p.v)>1.4){b.fly=1;b.age=0;const a=atan2(b.x-p.x,b.z-p.z)+(rng()-.5)*1.2,s=4.4+rng()*2.4;b.vx=sin(a)*s;b.vz=cos(a)*s;b.vy=3.1+rng()*1.7;flushed++}
           }
           if(b.fly===1){
             b.age+=dt;const home=b.age>5.5,tx=home?b.hx:b.hx+sin(b.phase)*26,tz=home?b.hz:b.hz+cos(b.phase)*26,ty=height(tx,tz)+(home?.4:9+3*sin(b.phase)),l=hypot(tx-b.x,tz-b.z)||1,g=1-exp(-dt*1.4)
             b.vx+=((tx-b.x)/l*min(8,l*1.1+.6)-b.vx)*g;b.vz+=((tz-b.z)/l*min(8,l*1.1+.6)-b.vz)*g;b.vy+=((ty-b.y)*.85-b.vy)*g
             b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.a=atan2(-b.vx,-b.vz);b.phase+=dt*(set===doves?9:5)
             if(home&&l<.7&&far>14){b.fly=0;b.x=b.hx;b.z=b.hz;b.y=height(b.x,b.z)}
             if(b.age>16){b.age=0}
           }
           b.spread+=((b.fly?1:0)-b.spread)*(1-exp(-dt*9))
           const spec=breeds[set.name],up=b.fly?0:spec.legs+spec.length*.14
           o.position.set(b.x,b.y+up,b.z);o.rotation.set(b.fly?-.12-b.vy*.05:b.peck?-.32*max(0,sin(time.value*5.5+b.phase)):0,b.a,0,'YXZ');o.scale.setScalar(1);set.motion.setXYZW(n,b.phase*(b.fly?1:0)*(set===doves?2.4:2),b.fly*.95,b.spread,spec.length*.15)
         }
         o.updateMatrix();set.mesh.setMatrixAt(n++,o.matrix)
       }
       set.mesh.count=n;set.mesh.visible=n>0;set.mesh.instanceMatrix.needsUpdate=true;set.motion.needsUpdate=true
     }
   },
   dispose(){for(const {mesh} of flocks){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose()}root.removeFromParent()}}
}
