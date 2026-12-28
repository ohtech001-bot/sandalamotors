import * as T from 'three'

function sequence(seed){
 return ()=>((seed=seed*16807%2147483647)/2147483647)
}

// A tile of smooth value noise, with the four octaves precombined. Linear
// hardware filtering makes a sample cheap enough to march on a phone.
const side=64
function buildVolume(){
 const random=sequence(8463),field=new Float32Array(side**3)
 let weight=1,total=0
 for(let n=4;n<=32;n*=2){
   const grid=new Float32Array(n**3)
   for(let i=0;i<grid.length;i++)grid[i]=random()
   const span=side/n
   const blend=Float32Array.from({length:span},(_,i)=>{
     const f=i/span
     return f*f*(3-2*f)
   })
   let k=0
   for(let z=0;z<side;z++){
     const a=Math.floor(z/span),b=(a+1)%n,f=blend[z%span]
     for(let y=0;y<side;y++){
       const i=Math.floor(y/span),j=(i+1)%n,g=blend[y%span]
       const near=n*(i+n*a),far=n*(i+n*b),top=n*(j+n*a),back=n*(j+n*b)
       for(let x=0;x<side;x+=span){
         const u=x/span,v=(u+1)%n
         const left=(grid[near+u]*(1-g)+grid[top+u]*g)*(1-f)+(grid[far+u]*(1-g)+grid[back+u]*g)*f
         const right=(grid[near+v]*(1-g)+grid[top+v]*g)*(1-f)+(grid[far+v]*(1-g)+grid[back+v]*g)*f
         for(let t=0;t<span;t++)field[k++]+=weight*(left+(right-left)*blend[t])
       }
     }
   }
   total+=weight;weight*=.56
 }
 const packed=new Uint8Array(field.length)
 for(let i=0;i<field.length;i++)packed[i]=Math.round(field[i]*(255/total))
 return packed
}

// Subdivide a path in its local normal direction at successively smaller
// scales. Each fork starts exactly on the trunk and tapers to its tip.
export function lightningPath(seed){
 const random=sequence(seed),paths=[]
 function fork(x,y,dx,dy,depth,power){
   const path=[[x,y]]
   function split(x,y,a,b,n){
     if(n===0){path.push([a,b]);return}
     const offset=(random()-.5)*.55
     const u=(x+a)*.5-(b-y)*offset,v=(y+b)*.5+(a-x)*offset
     split(x,y,u,v,n-1)
     split(u,v,a,b,n-1)
   }
   split(x,y,x+dx,y+dy,6-depth)
   paths.push({path,power})
   if(depth===2)return
   for(let i=0;i<(depth?2:6);i++){
     const p=path[Math.floor((.09+random()*.61)*path.length)]
     const dir=depth?Math.sign(dx):(i%2?1:-1)
     fork(p[0],p[1],dir*(.12+random()*.18)/(depth+1),dy*(.14+random()*.32),depth+1,power*.54)
   }
 }
 fork(.5,.97,(random()-.5)*.26,-.94,0,1)
 return paths
}

// Pre-rasterise three strikes in separate channels. No draw calls, geometry
// uploads or random number generation at the instant a strike becomes visible.
const width=256
function buildBolts(){
 const pixels=new Uint8Array(width*width*4)
 for(let channel=0;channel<3;channel++){
   for(const {path,power} of lightningPath(78239+channel*1901)){
     for(let i=1;i<path.length;i++){
       const x=width*path[i-1][0],y=width*path[i-1][1]
       const dx=width*path[i][0]-x,dy=width*path[i][1]-y
       const steps=Math.ceil(Math.hypot(dx,dy))
       const light=power*(power===1?1:1-i/path.length)
       for(let j=0;j<steps;j++){
         const u=x+dx*j/steps,v=y+dy*j/steps
         for(let py=Math.max(0,Math.floor(v)-4);py<=Math.min(width-1,v+4);py++){
           for(let px=Math.max(0,Math.floor(u)-4);px<=Math.min(width-1,u+4);px++){
             const d=(px-u)**2+(py-v)**2
             const gain=216*Math.max(0,1-d/(1.2*power+.4))+39/(1+.36*d)
             const k=(py*width+px)*4+channel
             pixels[k]=Math.max(pixels[k],Math.round(gain*light))
           }
         }
       }
     }
   }
 }
 return pixels
}

let density,bolts
export function weatherVolume(quality){
 const volume=new T.Data3DTexture(null,side,side,side)
 volume.format=T.RedFormat
 volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping
 volume.minFilter=volume.magFilter=T.LinearFilter
 const branches=new T.DataTexture(null,width,width)
 branches.minFilter=branches.magFilter=T.LinearFilter
 const uniforms={
   vapour:{value:volume},forks:{value:null},windTime:{value:0},
   strikeAxis:{value:new T.Vector2()},strikeMask:{value:new T.Vector3()}
 }
 let previous=-1
 function update(time,rainTime,reduced,heading=0){
   // A venue may never need this sky. Only allocate density on first use,
   // and upload the strike atlas once when the rain begins.
   if(!volume.image.data){
     volume.image.data=density??=buildVolume()
     volume.needsUpdate=true
   }
   if(rainTime>0&&!reduced&&!branches.image.data){
     branches.image.data=bolts??=buildBolts()
     branches.needsUpdate=true
     uniforms.forks.value=branches
   }
   uniforms.windTime.value=reduced?0:time
   const light=uniforms.strikeMask.value.setScalar(0)
   if(rainTime<3||reduced){previous=-1;return}
   const index=Math.floor((rainTime-3)/13)
   const t=rainTime-3-index*13
   if(t>=1.3)return
   if(previous!==index){
     previous=index
     const angle=heading+(index%2?-.32:.38)
     uniforms.strikeAxis.value.set(-Math.sin(angle),-Math.cos(angle))
   }
   // A single gradual pulse, restricted to the cloud above this fork.
   const ease=T.MathUtils.smoothstep
   light.setComponent(index%3,ease(t,0,.18)*(1-ease(t,.21,1.3))**2)
 }
 const samples=[4,6,9,12][quality]??6
 return {uniforms,update,shader:cloudShader(samples),dispose(){volume.dispose();branches.dispose()}}
}

// March through a slab 780–1160 m above the valley. The origin follows
// camera translation, including the reflected camera over wet surfaces.
function cloudShader(samples){
 return `
 uniform highp sampler3D vapour;
 uniform sampler2D forks;
 uniform float windTime;
 uniform vec2 strikeAxis;
 uniform vec3 strikeMask;
 float water(vec3 p){
   float base=texture(vapour,p).r;
   #if ${samples} >= 6
     base+=.29*(texture(vapour,p.zxy*3.1+vec3(.0,windTime*.00044,.0)).r-.5);
   #endif
   return base;
 }
 vec3 cloudLayer(vec3 sky,vec3 rayDir,vec3 sunDir,float daylight,float gold,float cover){
   float h=rayDir.y;
   if(h<.012)return sky;
   float vertical=sqrt(h*h+.0036);
   vec3 slope=vec3(rayDir.x/vertical,1.,rayDir.z/vertical);
   vec3 anchor=cameraPosition+vec3(-windTime*6.5,0.,windTime*1.6);
   float floorHeight=max(30.,780.-cameraPosition.y);
   vec3 scale=vec3(.00015,.00032,.00015);
   vec3 start=(anchor+slope*floorHeight)*scale;
   vec3 path=slope*380.*scale;
   vec3 sunlight=mix(-sunDir,sunDir,step(.5,daylight));
   float rim=pow(max(0.,dot(rayDir,sunlight)),9.);
   vec3 tint=mix(vec3(.93,.97,1.),vec3(1.,.51,.27),gold);
   tint=mix(tint,vec3(.51,.58,.67),cover);
   vec3 shade=mix(vec3(.22,.32,.47),vec3(.045,.071,.12),cover);
   shade=mix(shade,vec3(.325,.2,.205),gold*(1.-cover));
   float limit=.499-.19*cover;
   float trans=1.;
   vec3 sum=vec3(0.);
   const int steps=${samples};
   for(int i=0;i<steps;i++){
     float y=(float(i)+.5)/float(steps);
     vec3 p=start+path*y;
     float raw=water(p);
     float edge=abs(y-.45)*2.;
     float rho=smoothstep(limit+.165*edge*edge,limit+.17+.165*edge*edge,raw);
     if(rho<.007)continue;
     float exposure=.15+.69*y;
     #if ${samples} >= 6
       float nextLayer=texture(vapour,p+sunlight*scale*175.).r;
       exposure+=clamp((raw-nextLayer)*3.1,-.31,.46);
     #endif
     float scattering=1.-exp(-rho*(2.3+cover)/(float(steps)*(.27+vertical)));
     vec3 light=mix(shade,tint,clamp(exposure,0.,1.));
     light+=tint*(.13+.5*(1.-rho))*rim*(1.-cover);
     sum+=trans*scattering*light;
     trans*=1.-scattering;
     if(trans<.02)break;
   }
   sum*=mix(vec3(.022,.028,.063),vec3(1.),daylight);
   vec3 skyOut=mix(sky,sky*trans+sum,smoothstep(.018,.163,h));
   float power=dot(strikeMask,vec3(1.));
   float front=dot(rayDir.xz,strikeAxis);
   if(power>.001&&front>.65){
     float side=dot(rayDir.xz,vec2(strikeAxis.y,-strikeAxis.x));
     vec2 q=vec2(.5+side/(front*.59),h/(front*.395));
     float fork=dot(texture2D(forks,clamp(q,.0,1.)).rgb,strikeMask);
     fork*=smoothstep(.0,.07,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));
     vec2 r=q-vec2(.5,.77);
     float halo=power*exp(-dot(r,r)*8.);
     skyOut+=vec3(.54,.69,1.)*(fork*1.8+halo*.125);
   }
   return skyOut;
 }
 `
}
