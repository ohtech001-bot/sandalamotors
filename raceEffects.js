import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Two draws for all riders combined. Each tyre leaves a continuous strip
// between consecutive contact points. Emission is spaced by distance instead
// of frame count. Never bridge a jump or a return to the last checkpoint.
export function tyreEffects(group,plane,track,count,low,rain){
  const sand=track.surface==='sand',dirt=sand||track.surface==='dirt',snow=track.surface==='ice'
  const wet=rain||track.surface==='wet'
  const tracks=new T.InstancedMesh(plane,new T.MeshBasicMaterial({
    color:dirt?0x461e0c:snow?0xccedff:0x16131a,transparent:true,opacity:wet?.22:.32,depthWrite:false
  }),low?156:500)
  tracks.count=0;tracks.frustumCulled=false
  tracks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const limit=low?60:176
  const particles=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  particles.instanceCount=0
  const origins=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  const launch=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  particles.setAttribute('source',origins.setUsage(T.DynamicDrawUsage))
  particles.setAttribute('impulse',launch.setUsage(T.DynamicDrawUsage))
  const mist=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0},
      tint:{value:new T.Color(wet?0xb9ccec:snow?0xe5eeff:sand?0xeab674:dirt?0xc29569:0xcbd6e7)}},
    vertexShader:`
      attribute vec4 source,impulse;
      uniform float clock;
      varying vec2 tex;
      varying float fade;
      void main(){
        float age=clock-source.w;
        float t=clamp(age/impulse.w,0.,1.);
        vec3 p=source.xyz+impulse.xyz*age;
        p.y-=age*age*1.13;
        vec4 mv=viewMatrix*vec4(p,1.);
        float size=.24+1.56*impulse.w*t;
        mv.xy+=position.xy*vec2(size*1.37,size);
        gl_Position=projectionMatrix*mv;
        fade=(1.-t)*smoothstep(.25,1.43,-mv.z)*step(0.,age);
        tex=uv;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float fade;
      varying vec2 tex;
      void main(){
        vec2 p=tex-.5;
        float density=1.-smoothstep(.0,.49,length(p));
        gl_FragColor=vec4(tint,.25*fade*density);
        #include <colorspace_fragment>
      }`
  })
  const cloud=new T.Mesh(particles,mist)
  cloud.frustumCulled=false
  group.add(tracks,cloud)
  const anchor=Array.from({length:count},()=>({point:new T.Vector3(),active:false}))
  const stamp=new T.Object3D()
  let cursor=0,index=0,last=-1
  function begin(time){
    if(time<last||time-last>.25){
      for(const slot of anchor)slot.active=false
      cursor=0;index=0;tracks.count=0;particles.instanceCount=0
    }
    mist.uniforms.clock.value=time
    last=time
  }
  function emit(i,r,reduced){
    const a=anchor[i]
    if(r.v<3||r.airHeight>.01||r.tilt<-.12||!dirt&&!wet&&!snow&&!r.brake&&!(r.slip>.15)){
      a.active=false
      return
    }
    const v=a.point
    const dx=r.x-v.x,dy=r.y-v.y,dz=r.z-v.z,span=Math.hypot(dx,dz)
    if(!a.active||span>7){
      v.set(r.x,r.y,r.z)
      a.active=true
      return
    }
    if(span<(i?1.12:.36))return
    stamp.position.set(v.x+dx*.5,v.y+dy*.5+.031,v.z+dz*.5)
    stamp.rotation.set(Math.atan2(dy,span),Math.atan2(-dx,-dz),0,'YXZ')
    stamp.scale.set(dirt?.149:.19,1,Math.hypot(span,dy)+.013)
    stamp.updateMatrix()
    tracks.setMatrixAt(index++%tracks.instanceMatrix.count,stamp.matrix)
    tracks.instanceMatrix.needsUpdate=true
    tracks.count=Math.min(index,tracks.instanceMatrix.count)
    const power=Math.min(1,r.v/30),density=low||i||reduced?1:Math.min(6,Math.ceil(span/.35))
    for(let j=0;j<density;j++){
      const k=cursor++%limit,u=(j+.2+.8*Math.random())/density
      const jitter=(Math.random()-.5)*.185
      origins.setXYZW(k,v.x+dx*u+jitter*Math.cos(r.a),v.y+dy*u+.095,v.z+dz*u-jitter*Math.sin(r.a),last)
      const side=(Math.random()-.5)*(wet?4.5:2.72),back=power*(.65+Math.random()*2)
      const vx=back*Math.sin(r.a)+side*Math.cos(r.a)+.28
      const vz=back*Math.cos(r.a)-side*Math.sin(r.a)
      const life=(wet?.39:dirt?.78:.51)*(.74+.48*Math.random())
      launch.setXYZW(k,vx,.78+Math.random()*power*(wet?2.1:1.96),vz,life)
    }
    origins.needsUpdate=launch.needsUpdate=true
    particles.instanceCount=Math.min(cursor,limit)
    v.set(r.x,r.y,r.z)
  }
  return {begin,emit}
}

const blue=0x127aff,red=0xff271f
// Compact hard cases, blue checker bands and an elevated marker above
// the rear wheel distinguish patrol bikes even with the beacons dimmed.
export function patrolKit(model,sprite){
  const pieces=[]
  function box(x,y,z,w,h,d,c){
    const geo=new T.BoxGeometry(w,h,d).translate(x,y,z)
    const tint=new T.Color(c),colors=[]
    for(let i=0;i<geo.attributes.position.count;i++)colors.push(tint.r,tint.g,tint.b)
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));pieces.push(geo)
  }
  const lights=[]
  box(0,.786,.168,.784,.051,.094,0x121922)
  for(const s of [-1,1]){
    const x=s*.297
    box(x,.748,.12,.217,.297,.47,0xf3f7ff)
    box(x,.902,.12,.221,.048,.482,0x13224e)
    box(x,.702,.12,.219,.033,.472,0x103eb1)
    for(let j=0;j<6;j++)box(s*.405,.756+(j%2)*.055,-.077+.079*j,.009,.055,.078,0x113ab4)
    for(let j=-1;j<=1;j++)box(x+j*.071,.758+(Math.abs(j)%2)*.05,.356,.07,.049,.009,0x103eb1)
    box(x,.961,.20,.147,.074,.152,s>0?blue:red)
    const flare=sprite(s>0?blue:red,true)
    model.g.add(flare)
    flare.position.set(x,.978,.286)
    lights.push(flare)
  }
  const casing=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.17}))
  model.g.add(casing)
  return phase=>{
    for(let i=0;i<2;i++){
      const strength=.52+(i?.44:-.44)*phase
      lights[i].scale.setScalar(.4+strength*.87)
      lights[i].material.opacity=strength
    }
  }
}

// Reflected light on the road and the rider's equipment gives a cue even
// when the patrol is outside the chase camera. Reduced motion holds steady.
export function patrolGlow(group){
  const beacon=new T.PointLight(blue,0,6.5,1.86)
  const cool=new T.Color(blue),hot=new T.Color(red)
  group.add(beacon)
  return (p,phase,proximity)=>{
    const offset=phase*.63
    beacon.position.set(p.x+1.95*Math.sin(p.a)+offset*Math.cos(p.a),p.y+1.15,
      p.z+1.95*Math.cos(p.a)-offset*Math.sin(p.a))
    beacon.color.copy(hot).lerp(cool,.5+phase*.5)
    beacon.intensity=proximity*(3.3+Math.abs(phase)*6.7)
  }
}
