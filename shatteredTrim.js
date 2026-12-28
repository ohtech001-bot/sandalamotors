import * as T from 'three'

// Clip the original trim panel to the half-planes closer to one seed than
// every other seed. One convex cell, including its cut edges, per fragment.
export function fractureCells(seeds,width,height){
 return seeds.map(site=>{
   const [x,y]=site
   let ring=[[0,0],[width,0],[width,height],[0,height]]
   for(const other of seeds){
     if(site===other)continue
     const dx=other[0]-x,dy=other[1]-y,h=(dx*dx+dy*dy)/2
     const distance=v=>dx*(v[0]-x)+dy*(v[1]-y)-h
     const inside=[]
     let a=ring.at(-1),s=distance(a)
     for(const b of ring){
       const t=distance(b)
       if(s*t<0){
         const u=s/(s-t)
         inside.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])
       }
       if(t<=0)inside.push(b)
       a=b;s=t
     }
     ring=inside
   }
   return ring
 })
}

// Reuse a small breakable fairing insert across contacts. All triangles of
// each shard share a pivot, impulse and rotation, submitted in one draw.
function panel(){
 const w=.55,h=.18
 const seeds=Array.from({length:16},(_,i)=>[
   (i%8+.5+Math.sin(i*13.31)*.36)*w/8,
   ((i>>3)+.5+Math.cos(i*5.5)*.36)*h/2
 ])
 const position=[],pivot=[],kick=[],tint=[]
 fractureCells(seeds,w,h).forEach((ring,i)=>{
   const [x,y]=seeds[i],dir=x/w-.5
   const speed=[dir*9+Math.sin(i)*1.6,1.1+1.2*Math.cos(i*3.4),.45+Math.sin(i*2.33)*2.3,14+Math.sin(i)*9]
   const paint=new T.Color([0x55606a,0xb2bcc9,0x39404c,0xa7aaab][i%4])
   function vertex(v,z,shade){
     position.push(v[0]-x,v[1]-y,z)
     pivot.push(x-w/2,y+.29,0)
     kick.push(...speed)
     tint.push(paint.r*shade,paint.g*shade,paint.b*shade)
   }
   let a=ring.at(-1)
   for(const b of ring){
     vertex(seeds[i],.005,1);vertex(a,.005,1);vertex(b,.005,1)
     vertex(seeds[i],-.005,.37);vertex(b,-.005,.37);vertex(a,-.005,.37)
     vertex(a,.005,.68);vertex(a,-.005,.68);vertex(b,-.005,.68)
     vertex(b,-.005,.68);vertex(b,.005,.68);vertex(a,.005,.68)
     a=b
   }
 })
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(position,3))
 mesh.setAttribute('pivot',new T.Float32BufferAttribute(pivot,3))
 mesh.setAttribute('kick',new T.Float32BufferAttribute(kick,4))
 mesh.setAttribute('tint',new T.Float32BufferAttribute(tint,3))
 return mesh
}

export function brokenTrim(group){
 const material=new T.ShaderMaterial({
   uniforms:{age:{value:0},power:{value:0}},
   vertexShader:`
     attribute vec3 pivot,tint;
     attribute vec4 kick;
     uniform float age,power;
     varying vec3 colorOut;
     void main(){
       vec3 v=kick.xyz*power;
       // Analytic flight and first rebound, then settle and retire.
       float g=9.81;
       float impact=sqrt(v.y*v.y+2.*g*pivot.y);
       float contact=(v.y+impact)/g;
       float dt=age-contact;
       float lift=dt<0.?pivot.y+age*(v.y-.5*g*age):max(0.,dt*(.32*impact-.5*g*dt));
       float tumble=min(age,contact+.64*impact/g)*kick.w;
       float c=cos(tumble),s=sin(tumble);
       vec3 piece=position;
       piece.xy=mat2(c,s,-s,c)*piece.xy;
       piece.yz=mat2(c,-s,s,c)*piece.yz;
       vec3 center=pivot;
       center.xz+=v.xz*(1.-exp(-age*1.7))/1.7;
       center.y=.038+lift;
       colorOut=tint*(.74+.26*c);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(center+piece*(1.-smoothstep(.68,1.05,age)),1.);
     }`,
   fragmentShader:`
     varying vec3 colorOut;
     void main(){
       gl_FragColor=vec4(colorOut,1.);
       #include <colorspace_fragment>
     }`
 })
 const obj=new T.Mesh(panel(),material)
 obj.name='Voronoi trim'
 obj.frustumCulled=obj.visible=false
 group.add(obj)
 let start=-Infinity
 return {
   breakAt(x,y,z,a,time,power){
     start=time
     obj.position.set(x,y,z);obj.rotation.y=a
     material.uniforms.power.value=power
     material.uniforms.age.value=0
     obj.visible=true
   },
   advance(time){
     const age=time-start
     obj.visible=age>=0&&age<1.05
     if(obj.visible)material.uniforms.age.value=age
   },
   reset(){obj.visible=false;start=-Infinity},
   dispose(){obj.removeFromParent();obj.geometry.dispose();material.dispose()}
 }
}
