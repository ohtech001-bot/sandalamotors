import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {weatherBackdrop} from './atmosphere.js'
import {racingCloth} from './raceFabric.js'
import {normalFromHeight} from './roadSurface.js'
import {wetMirror} from './wetMirror.js'

const {PI,sin,cos,abs,min,max,floor,atan2}=Math
const tau=PI*2
const cream=0xf9f4eb, iron=0x444f5a, silver=0xb7c0c6, carbon=0x141c29
const warm=0xff5624, cold=0x13b8fc
const themes=[
  {paint:0xef321e,turf:0x718044,wall:0x192331,fog:0xf7d8be,ridge:0x957c74,light:0xffe4bf,wind:1},
  {paint:0xffb416,turf:0x71835a,wall:0x6a737b,fog:0xc5d3da,ridge:0x676c77,light:0xffefdf,wind:2},
  {paint:0x175cc7,turf:0xd79054,wall:0xafd4ff,fog:0xf4ca98,ridge:0xab5e37,light:0xffdeae,wind:3},
  {paint:0xff7623,turf:0x476442,wall:0x603c29,fog:0xbfd1b3,ridge:0x47674f,light:0xfff4d8,wind:.7},
  {paint:0x109add,turf:0x203356,wall:0x192039,fog:0x283456,ridge:0x4b6186,light:0x91b5ff,wind:2},
  {paint:0x00589f,turf:0xc8e4f4,wall:0x447499,fog:0xe0eff8,ridge:0xabc9dc,light:0xc8eeff,wind:4}
]

function texture(w,h,draw,srgb=true){
  const e=document.createElement('canvas')
  e.width=w;e.height=h
  draw(e.getContext('2d'),w,h)
  const map=new T.CanvasTexture(e)
  if(srgb)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  return map
}

// Tarmac aggregate, tire residue, lane lines and parallel wheel ruts are
// wrapped continuously with distance. Bump roughness is shared with runoff.
function asphalt(surface,random,res){
  const sand=surface==='sand',mud=surface==='dirt'||sand,ice=surface==='ice'
  const grain=texture(res,res,(c,w,h)=>{
    const img=c.createImageData(w,h)
    for(let i=0;i<img.data.length;i+=4){
      const value=clampByte(154+(random()+random()-1)*(mud?157:123))
      img.data[i]=img.data[i+1]=img.data[i+2]=value
      img.data[i+3]=255
    }
    c.putImageData(img,0,0)
    for(let i=0;i<850;i++){
      c.fillStyle=random()<.47?'#1219211d':'#ffffff17'
      c.fillRect(random()*res,random()*res,random()*3,random()*res*.15)
    }
  },false)
  const map=texture(res,res,(c,w,h)=>{
    c.scale(w/1024,h/1024)
    c.fillStyle=sand?'#d69d62':mud?'#a26d45':ice?'#aac8e0':'#48474a';c.fillRect(0,0,1024,1024)
    c.globalCompositeOperation='overlay';c.drawImage(grain.image,0,0,1024,1024)
    c.globalCompositeOperation='source-over'
    for(const x of [104,191,278,389,466,523,652,738,819,884]){
      const spread=24+random()*48
      const g=c.createLinearGradient(x-spread,0,x+spread,0)
      g.addColorStop(0,'#16131d00');g.addColorStop(.5,mud?'#56291845':'#13131343');g.addColorStop(1,'#12182700')
      c.fillStyle=g;c.fillRect(x-spread,0,spread*2,1024)
    }
    for(let i=0;i<123;i++){
      const x=random()*980+22,y=random()*900+100
      c.strokeStyle=mud?'#fff2d217':'#14090d1b'
      c.beginPath();c.moveTo(x,y)
      c.quadraticCurveTo(x+random()*28,y*.73,x+random()*117-56,y*.54)
      c.lineWidth=random()*(mud?8:3)+1;c.stroke()
    }
    if(!mud){
      c.fillStyle=ice?'#116db4':'#fffdf2'
      for(const x of [34,980])c.fillRect(x,0,10,1024)
      c.fillStyle=ice?'#ddeef9':'#ffffffa8'
      for(let i=0;i<3;i++)c.fillRect(509,i*341.33+40,6,92)
      for(let i=0;i<40;i++)for(const x of [24,979]){
        c.fillStyle='#706d776b'
        c.fillRect(x,random()*1024,21,random()*2)
      }
    }else{
      for(let i=0;i<3800;i++){
        c.fillStyle=i%3?'#70483644':'#ffe4b456'
        const x=random()*1024,r=random()*random()*3
        c.fillRect(x,random()*1024,r,r*.9)
      }
    }
    const edge=c.createLinearGradient(0,0,1024,0)
    edge.addColorStop(0,'#1e151939');edge.addColorStop(.065,'#0000');edge.addColorStop(.935,'#0000');edge.addColorStop(1,'#0d0d142e')
    c.fillStyle=edge;c.fillRect(0,0,1024,1024)
  })
  return {map,grain}
}
const clampByte=v=>max(0,min(255,v))

function logo(text,bg,ink='#fff'){
  return texture(1024,128,c=>{
    c.fillStyle=bg;c.fillRect(0,0,1024,128)
    c.fillStyle=ink;c.font='italic 900 86px Arial';c.textAlign='center'
    c.fillText(text,512,96,802)
    c.transform(1,0,-.24,1,0,0)
    for(const x of [40,963])for(let i=0;i<3;i++){
      c.globalAlpha=.35+.32*i;c.fillRect(x+19*i,29,13,70)
    }
  })
}

function nightSky(random){
  // A distant skyline below the horizon contributes a second layer of
  // highlights to wet asphalt and polished motorcycle components.
  return texture(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,270)
    g.addColorStop(0,'#010413');g.addColorStop(.64,'#172552');g.addColorStop(.86,'#626987');g.addColorStop(1,'#182133')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<540;i++){
      c.globalAlpha=random()*.9;c.fillStyle='#fff';c.fillRect(random()*w,random()*202,1,1)
    }
    c.globalAlpha=1
    for(let i=0;i<190;i++){
      const x=random()*w,y=234-random()*40,l=6+random()*12
      c.fillStyle='#13213b';c.fillRect(x,y,l,265-y)
      c.fillStyle=random()<.7?'#0ab6ff':'#fe8833'
      c.fillRect(x,y,1.6,254-y)
      for(let j=y+4;j<250;j+=4)if(random()>.4)c.fillRect(x+3,j,l-4,1)
    }
  })
}

function precipitation(scene,random,capacity){
  const points=new Float32Array(capacity*3)
  for(let i=0;i<points.length;i++)points[i]=random()
  const geo=new T.BufferGeometry(),base=new T.BufferAttribute(points,3)
  geo.setAttribute('position',base)
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0},fall:{value:0},wind:{value:1}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,fall,wind;
      varying float alpha;
      void main(){
        vec3 p=position*vec3(52.,28.,52.);
        p.x+=clock*wind+sin(2.*clock+position.x*65.)*.29*fall;
        p.y-=clock*mix(19.,2.1,fall);
        p=mod(p-cameraPosition+vec3(26.,10.,26.),vec3(52.,28.,52.))-vec3(26.,10.,26.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
        gl_PointSize=clamp(mix(110.,58.,fall)/length(p),2.,mix(22.,10.,fall));
        alpha=(1.-smoothstep(16.,27.,length(p)))*smoothstep(.4,1.5,length(p));
      }`,
    fragmentShader:`
      uniform float fall;
      varying float alpha;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float v=mix(length(vec2((uv.x+.15*uv.y)*6.,uv.y)),length(uv),fall);
        gl_FragColor=vec4(.85,.92,1.,alpha*(1.-smoothstep(.08,.49,v))*mix(.48,.9,fall));
      }`
  })
  const cloud=new T.Points(geo,mat)
  cloud.frustumCulled=false;cloud.visible=false;scene.add(cloud)
  return (time,mode,wind)=>{
    cloud.visible=mode==='rain'||mode==='snow'
    mat.uniforms.clock.value=time;mat.uniforms.fall.value=mode==='snow'?1:0;mat.uniforms.wind.value=wind
  }
}

// Build the cheering figures once per pose. Y is height in metres, +Z
// faces the circuit. Distant figures use the same joints with two edges
// per section instead of complete rings, retaining their silhouettes.
function spectator(pose,far){
  const seated=pose<2,hip=seated?.51:.91,lean=seated?.097:.046
  const skin=0xd79b79,hair=pose===1?0x754127:0x302626,denim=0x283548
  const vertices=[],colors=[],tags=[],indices=[]
  // The last two values on each section are (fabric/skin tag, movement
  // weight). Animation is anchored at the shoulder or elbow.
  function section(rings,sides,upright=false){
    const count=far?2:sides
    const point=r=>new T.Vector3(r[0],r[1],r[2])
    const up=new T.Vector3(0,1,0),out=new T.Vector3(0,0,1)
    for(let j=0;j<rings.length;j++){
      const row=rings[j],p=point(row)
      const axis=upright?up:point(rings[min(j+1,rings.length-1)]).sub(point(rings[max(0,j-1)])).normalize()
      const right=axis.clone().cross(out).normalize()
      const front=right.clone().cross(axis)
      const color=new T.Color(row[5])
      const index=vertices.length/3
      for(let k=0;k<count;k++){
        const a=k*tau/count
        const v=p.clone().addScaledVector(right,row[3]*cos(a)).addScaledVector(front,row[4]*sin(a))
        vertices.push(v.x,v.y,v.z)
        colors.push(color.r,color.g,color.b)
        tags.push(row[6]||0,row[7]||0)
        if(j===0||far&&k===1)continue
        const b=index+k,c=index+(k+1)%count
        indices.push(b-count,b,c-count,b,c,c-count)
      }
    }
  }
  const shoulder=hip+.47,neck=hip+.55
  // Narrower waist, tapered shoulders, club jersey and contrasting collar.
  section([
    [0,hip-.073,0,.173,.115,0xacaab4,1],
    [0,hip+.136,lean*.36,.156,.114,0xe2e3e6,1],
    [0,hip+.362,lean*.8,.2,.127,0xffffff,1],
    [0,shoulder,lean,.22,.106,0xffffff,1],
    [0,neck,lean,.083,.083,0xbcbcbc,1],
    [0,neck+.013,lean,.066,.069,0xf2ede4]
  ],6,true)
  const z=lean+.032,cap=pose===0||pose===2
  section([
    [0,neck-.023,lean,.061,.065,skin,-1],
    [0,neck+.078,z,.067,.089,skin,-1],
    [0,neck+.146,z,.103,.117,skin,-1],
    [0,neck+.224,z,.101,.109,skin,-1],
    [0,neck+.229,z,.11,.115,cap?0xfafafa:hair,cap?1:0],
    [0,neck+.304,z-.013,.082,.089,cap?0xe8ebeb:hair,cap?1:0],
    [0,neck+.329,z-.015,.008,.012,cap?0xc8c8c8:hair,cap?1:0]
  ],6,true)
  if(!far&&cap)section([
    [0,neck+.212,z+.098,.076,.09,0x8a888a,1],
    [0,neck+.235,z+.097,.098,.095,0xffffff,1],
    [0,neck+.242,z+.098,.005,.01,0xffffff,1]
  ],5,true)
  for(const side of [-1,1]){
    if(!far){
      // Small facial marks and sunglasses break up the near rows without
      // requiring a separate atlas or another draw.
      const base=vertices.length/3
      const lens=pose===1||pose===3
      for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
        const u=side*.041+dx*(lens?.039:.014)
        vertices.push(u,neck+.177+dy*(lens?.024:.009),z+.113-abs(u)*.23)
        colors.push(.01,.015,.024)
        tags.push(0,0)
      }
      indices.push(base,base+1,base+2,base+1,base+3,base+2)
    }
    // The knee clears the front edge of the seat. Standing spectators
    // shift their weight onto one foot.
    const knee=seated?.354:.04,ankle=seated?.313:side*.058
    section([
      [side*.135,.044,ankle+.04,.075,.129,0xe0ded7],
      [side*.135,.12,ankle,.066,.089,0x151c29],
      [side*.134,.48,knee,.071,.084,denim],
      [side*.095,hip+.034,0,.091,.11,denim]
    ],5)
    const clap=pose===1,up=pose===3||pose===2&&side===1
    const [ex,ey,ez,hx,hy,hz]=up?[.327,.231,.03,.337,.51,.119]:
      clap?[.229,-.225,.14,.081,-.022,.319]:
      seated?[.242,-.254,.085,.172,-.388,.307]:[.268,-.288,.066,.185,-.531,.15]
    const m=up?1:clap?-1:0
    const sleeve=.189+(ex-.189)*.61
    const arm=[
      [side*.158,shoulder-.024,lean,.068,.075,0xf0f0f0,1],
      [side*sleeve,shoulder+ey*.61,lean+ez*.61,.071,.073,0xffffff,1,m*.1],
      [side*sleeve,shoulder+ey*.65,lean+ez*.65,.052,.052,skin,-1,m*.11],
      [side*ex,shoulder+ey,lean+ez,.05,.05,skin,-1,m*.23],
      [side*hx,shoulder+hy,lean+hz,.033,.034,skin,-1,m*.8],
      [side*hx,shoulder+hy+(up||clap?.059:-.059),lean+hz+.02,.049,.047,skin,-1,m]
    ]
    if(!far)arm.push([side*hx,shoulder+hy+(up||clap?.105:-.105),lean+hz+.016,.021,.019,skin,-1,m])
    section(arm,4)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(tags,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}

export function createVenue(track,{quality=1,env=null}={}){
  const {id,at,length:L,halfWidth:w,surface}=track
  const theme=themes[id],low=quality<.88,offroad=surface==='dirt'||surface==='sand',ice=id===5,city=id===4
  const scene=new T.Scene(),group=new T.Group()
  scene.add(group)
  let seed=1781+id*25
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const pick=items=>items[floor(random()*items.length)]
  const hemisphere=new T.HemisphereLight(0xe6f2ff,0xffd4ae,.87)
  const sunlight=new T.DirectionalLight(theme.light,2.18)
  const center=new T.Vector3()
  for(let i=0;i<80;i++){
    const p=at(i*L/80)
    center.x+=p.x/80;center.z+=p.z/80
  }
  sunlight.position.copy(center).add(new T.Vector3(-180,250,-270))
  sunlight.target.position.copy(center)
  scene.add(hemisphere,sunlight,sunlight.target)
  sunlight.castShadow=!low
  sunlight.shadow.autoUpdate=false;sunlight.shadow.needsUpdate=true
  sunlight.shadow.mapSize.setScalar(quality>1.2?2048:1024)
  Object.assign(sunlight.shadow.camera,{left:-270,right:270,top:242,bottom:-238,near:70,far:850})
  sunlight.shadow.camera.updateProjectionMatrix()
  sunlight.shadow.normalBias=.092;sunlight.shadow.bias=-.00027
  const sky=weatherBackdrop(group,env,hemisphere,sunlight,center)
  let night,mode
  const rain=precipitation(group,random,low?700:1900)
  const {map,grain}=asphalt(surface,random,low?512:1024)
  const pixels=grain.image.getContext('2d')
  const n=grain.image.width
  const normalMap=low?null:normalFromHeight(pixels.getImageData(0,0,n,n).data,n,offroad?1.24:.67)
  const roadMat=new T.MeshStandardMaterial({map,roughnessMap:grain,normalMap})
  const mirror=wetMirror(),ribbons=[]
  roadMat.onBeforeCompile=shader=>mirror.shade(shader,'clamp(.92-roughnessFactor,0.,.84)')
  const metal=new T.MeshStandardMaterial({roughness:.54,metalness:.21})
  const solid=new T.MeshLambertMaterial()
  const bright=new T.MeshBasicMaterial({toneMapped:false})
  function banner(text,bg,color){return new T.MeshBasicMaterial({map:logo(text,bg,color)})}
  const branding=[banner('SANDALA','#fb521c'),banner('MOTORS','#141f30'),banner('RACING','#f4f3ed','#192334')]
  const raceBanner=banner(track.en.toUpperCase(),'#142032')
  const checker=new T.MeshBasicMaterial({map:texture(512,64,(c,W,H)=>{
    c.fillStyle='#fefbf2';c.fillRect(0,0,W,H);c.fillStyle='#10131b'
    for(let i=0;i<32;i++)for(let j=0;j<4;j++)if((i+j)%2)c.fillRect(16*i,16*j,16,16)
  })})
  const railMap=texture(256,64,c=>{
    for(let x=0;x<256;x++){
      const v=134+44*sin(x*.05)+47*cos(x*.121)
      c.fillStyle='rgb('+v+','+v+','+(v+4)+')';c.fillRect(x,0,1,64)
    }
  })
  const railMat=new T.MeshStandardMaterial({map:railMap,roughness:.46,metalness:.31})
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,7),plane=new T.PlaneGeometry()
  const conifer=new T.ConeGeometry(1,1,7),stone=new T.DodecahedronGeometry(1,0)
  const batches=new Map(),dummy=new T.Object3D()
  function place(geo,mat,color,x,y,z,W,H,D,yaw=0,pitch=0,roll=0){
    const key=geo.id+'-'+mat.id
    if(!batches.has(key))batches.set(key,{geo,mat,items:[]})
    dummy.position.set(x,y,z);dummy.scale.set(W,H,D)
    dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.updateMatrix()
    batches.get(key).items.push([dummy.matrix.clone(),new T.Color(color)])
  }
  function on(geo,mat,color,s,offset,h,W,H,D,turn=0,pitch=0,roll=0){
    const p=at(s,offset)
    place(geo,mat,color,p.x,p.y+h,p.z,W,H,D,p.a+turn,pitch,roll)
  }
  const block=(...args)=>on(cube,solid,...args)
  const lamp=(...args)=>on(cube,bright,...args)
  const pole=(...args)=>on(rod,metal,...args)
  const panel=(material,...args)=>on(plane,material,0xffffff,...args)
  const face=(material,s,d,h,W,H,turn=0,tilt=0)=>panel(material,s,d,h,W,H,1,turn,tilt)

  // A single strip follows both edges of each surface, including slopes.
  function ribbon(mat,left,right,yLeft,yRight,repeats=1,u0=0,u1=1){
    const n=Math.ceil(L/(id===2?.72:low?2.2:1.45)),pos=[],uv=[],idx=[]
    for(let i=0;i<=n;i++){
      const s=L*i/n,p=at(s,left),q=at(s,right)
      pos.push(p.x,p.y+yLeft,p.z,q.x,q.y+yRight,q.z)
      uv.push(u0,i/n*repeats,u1,i/n*repeats)
      if(i<n){
        const j=i*2
        idx.push(j,j+1,j+2,j+1,j+3,j+2)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx);geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,mat)
    if(mat===roadMat)ribbons.push(mesh)
    mesh.receiveShadow=true;group.add(mesh)
  }
  const lanes=id===0||city?1:4
  for(let i=0;i<lanes;i++){
    const l=i/lanes,r=(i+1)/lanes
    ribbon(roadMat,w*(2*l-1),w*(2*r-1),0,0,Math.round(L/21),l,r)
  }
  const curb=new T.MeshStandardMaterial({map:texture(128,512,c=>{
    c.fillStyle='#'+theme.paint.toString(16).padStart(6,'0');c.fillRect(0,0,128,512)
    c.fillStyle='#f9f7ed';c.fillRect(0,0,128,256)
    for(let j=0;j<512;j+=16){
      c.fillStyle='#08091030';c.fillRect(0,j,128,2)
      c.fillStyle='#ffffff44';c.fillRect(0,j+2,128,2)
    }
  }),roughness:.59})
  const verge=new T.MeshStandardMaterial({color:ice?0xe2eff9:offroad?0xa47546:city?0x233353:0x448577,bumpMap:low?null:grain,bumpScale:.03})
  const groundTexture=texture(512,512,c=>{
    c.fillStyle='#'+theme.turf.toString(16).padStart(6,'0');c.fillRect(0,0,512,512)
    c.globalCompositeOperation='overlay';c.drawImage(grain.image,0,0,512,512)
    for(let i=0;i<2800;i++){
      c.fillStyle=i%2?'#302b2b3c':'#fff9d429'
      c.fillRect(random()*512,random()*512,random()*7,random()*2)
    }
  })
  const groundMat=new T.MeshLambertMaterial({map:groundTexture})
  for(const side of [-1,1]){
    function strip(m,a,b,h1,h2,n=1){
      if(side>0)ribbon(m,w+a,w+b,h1,h2,n)
      else ribbon(m,-w-b,-w-a,h2,h1,n)
    }
    strip(curb,0,.86,0,.075,Math.round(L/4.8))
    strip(verge,.86,2.8,.075,.025,Math.round(L/5))
    strip(groundMat,2.8,18,.025,-1.2,Math.round(L/15))
    if(!offroad){
      if(side===1)ribbon(railMat,w+2.61,w+2.61,.05,.96,1,0,1)
      else ribbon(railMat,-w-2.61,-w-2.61,.96,.05,1,0,1)
    }
  }
  // An even number of markers, with every third post carrying a banner.
  // Complete the last banner group before the start/finish wrap.
  const nSeg=6*Math.ceil(L/(6*3.4))
  for(let i=0;i<nSeg;i++)for(const side of [-1,1]){
    const s=L*i/nSeg,slope=atan2(at(s+1).y-at(s-1).y,2)
    const offset=side*(w+2.7)
    if(offroad){
      if(i%2===0){
        block(ice?cold:cream,s,offset,.74,.118,1.47,.118)
        lamp(theme.paint,s,offset,1.27,.125,.33,.125)
      }
      if(i%2===0&&abs(at(s).curvature)>.008)block(i%4?theme.paint:cream,s,offset,.43,.75,.85,4.3,0,slope)
    }else{
      block(iron,s,offset,.54,.18,1.08,.19)
      if(city)lamp(i%8===0?warm:cold,s,offset,.98,.113,.109,3.97,0,slope)
      if(i%3===0&&id===0){
        const extent=(1+at(s).curvature*offset)*L/nSeg*3
        face(branding[(i/3)%3],s,offset-side*.21,.52,extent-.09,.92,-side*PI/2)
      }
      if(i%4===0)lamp(i%8?cream:theme.paint,s,offset,1.1,.14,.17,.23)
    }
  }
  const chevrons=[-1,1].map(side=>new T.MeshBasicMaterial({map:texture(256,128,c=>{
    c.fillStyle='#10151d';c.fillRect(0,0,256,128)
    if(side<0){c.translate(256,0);c.scale(-1,1)}
    c.fillStyle='#ffbf29'
    for(let j=-15;j<220;j+=89){
      c.beginPath();c.moveTo(j,0);c.lineTo(j+46,0);c.lineTo(j+94,64);c.lineTo(j+46,128);c.lineTo(j,128);c.lineTo(j+48,64);c.fill()
    }
  })}))
  for(let s=0;s<L;s+=15){
    const k=at(s).curvature
    if(abs(k)<.008)continue
    const side=Math.sign(k),offset=side*(w+3.7)
    pole(silver,s,offset,.96,.054,1.92,.054)
    face(chevrons[side<0?1:0],s,offset,1.88,3.3,1.35,-side*.81)
  }
  // Starting grid, checker stripe and start-light gantry.
  // Project onto the surface instead of a flat quad at the centre height.
  function marking(s,d,wide,long,offset){
    const geometry=new T.PlaneGeometry(wide,long,wide>w?28:4,2)
    const {position}=geometry.attributes
    for(let i=0;i<position.count;i++){
      const p=at(s+position.getY(i),d+position.getX(i))
      position.setXYZ(i,p.x,p.y+offset,p.z)
    }
    geometry.computeVertexNormals()
    return geometry
  }
  group.add(new T.Mesh(marking(0,0,2*w,1.85,.035),checker))
  const chalk=new T.MeshLambertMaterial({color:cream})
  const grid=[]
  for(let i=1;i<=5;i++)for(const side of [-1,1]){
    const s=-4.6*i+1.32,d=side*1.9
    for(const k of [-1,1])grid.push(marking(s-.61,d+k*1.15,.115,1.2,.031))
    grid.push(marking(s,d,2.42,.133,.031))
  }
  group.add(new T.Mesh(mergeGeometries(grid),chalk))
  const archS=17
  const lightMat=new T.MeshBasicMaterial()
  for(const side of [-1,1]){
    const edge=(w+1.5)*side
    block(iron,archS,edge,3.86,.7,7.72,.76)
    block(theme.paint,archS,edge,1.31,1.12,2.62,1.16)
    lamp(cream,archS-.4,edge,4.69,.28,3.87,.05)
  }
  block(carbon,archS,0,7,2*w+4,2.3,.824)
  face(raceBanner,archS-.426,0,7,16.7,2.25)
  for(const side of [-1,1]){
    const d=side*(w-.55)
    face(checker,archS-.433,d,7+at(archS).y-at(archS-.433,d).y,2*w-17.85,1.03)
  }
  lamp(theme.paint,archS-.43,0,5.85,2*w+4,.102,.11)
  block(carbon,archS,0,5.38,4.8,.95,.66)
  for(let i=-2;i<=2;i++)on(rod,lightMat,0xffffff,archS-.352,i*.93,5.37,.315,.1,.315,0,PI/2)

  // Four poses share one material. Each instance provides its own jersey
  // colour. Position shifts the phase so that clapping is not synchronous.
  const cheer=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const fans=[]
  const beat={value:0},breeze={value:1},leader={value:new T.Vector3()}
  cheer.onBeforeCompile=shader=>{
    shader.uniforms.beat=beat
    shader.uniforms.leader=leader
    shader.vertexShader='uniform float beat; uniform vec3 leader;\n'+shader.vertexShader
      .replace('#include <color_vertex>',`
        float seed=fract(sin(dot(instanceMatrix[3].xz,vec2(41.117,117.84)))*963.13);
        vec3 pigment=uv.x>.5?instanceColor.rgb:uv.x<-.5?vec3(.51+seed*.81):vec3(1.);
        vColor=vec4(color* pigment,1.);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 spectatorWorld=(modelMatrix*instanceMatrix[3]).xyz;
        float excitement=1.-smoothstep(13.,40.,distance(leader,spectatorWorld));
        float wave=sin(beat*(4.6+seed*1.4)+seed*32.);
        float weight=smoothstep(.54,1.54,position.y);
        transformed.x+=.052*wave*weight;
        transformed.y+=excitement*.095*max(0.,wave)*weight;
        float clap=max(0.,-uv.y)*(1.+sin(beat*12.+seed*54.));
        transformed.x+=wave*.123*max(0.,uv.y)-sign(position.x)*clap*.026;
        transformed.y-=.102*abs(wave)*max(0.,uv.y);
        transformed.z+=.092*wave*abs(uv.y);`)
  }
  function stand(s,d,rows,cols){
    const side=Math.sign(d),pitch=.59,depth=rows*1.14
    const roof=rows*pitch+4.42,span=.93*cols
    const p=at(s,d)
    const audience=[[],[],[],[]]
    function part(geo,mat,color,x,h,z,W,H,D,turn=0,tilt=0,roll=0){
      place(geo,mat,color,p.x+x*cos(p.a)+z*sin(p.a),p.y+h,p.z-x*sin(p.a)+z*cos(p.a),W,H,D,p.a+turn,tilt,roll)
    }
    const b=(...args)=>part(cube,solid,...args)
    b(iron,side*depth/2,.39,0,depth+1,2.2,span)
    for(let i=0;i<rows;i++){
      const h=1.54+pitch*i,x=side*1.14*i
      b(silver,x,h/2,0,1.16,h,span)
      b(carbon,x,h,0,1.15,.093,span)
      for(let j=0;j<cols;j++){
        if(j%14===0||j%14===13)continue
        const z=(j-cols/2+.5)*.93
        b(i%3?0x214888:0x132f63,x+side*.36,h+.42,z,.14,.79,.65)
        if(random()>.9||low&&random()>.73)continue
        const shirt=pick([0xd33e37,0x3897ba,0x2c4876,0x445355,0x179a89,0xe0e7ed,0x263642,0xf1c337,0xe55927])
        const pose=pick([0,0,1,1,2,3,3]),seated=pose<2
        const scale=.9+random()*.16
        if(!low&&seated)b(0x163974,x+side*.082,h+.397,z,.45,.12,.645)
        dummy.position.set(x+side*(seated?.108:-.098),h+.036,z+(random()-.5)*.165)
        dummy.scale.set(scale*(.96+random()*.15),scale,scale)
        dummy.rotation.set(0,-side*PI*.5+(random()-.5)*.69,0)
        dummy.updateMatrix()
        audience[pose].push([dummy.matrix.clone(),new T.Color(shirt)])
      }
    }
    const spectators=new T.LOD()
    spectators.position.set(p.x,p.y,p.z)
    spectators.rotation.y=p.a
    for(const far of low?[true]:[false,true]){
      const level=new T.Group()
      audience.forEach((items,pose)=>{
        if(!items.length)return
        const key=pose+(far?4:0)
        const geo=fans[key]??=spectator(pose,far)
        const mesh=new T.InstancedMesh(geo,cheer,items.length)
        items.forEach(([matrix,color],i)=>{
          mesh.setMatrixAt(i,matrix)
          mesh.setColorAt(i,color)
        })
        level.add(mesh)
      })
      spectators.addLevel(level,far&&!low?34:0,.08)
    }
    group.add(spectators)
    const front=-1.26*side
    b(silver,(depth/2-.6)*side,roof,0,depth+3,.22,span+1,0,0,-.08*side)
    b(carbon,front,roof+.13,0,.38,1.33,span+1)
    part(plane,branding[0],0xffffff,front-side*.207,roof+.14,0,11.7,1.09,1,-side*PI/2)
    for(const dir of [-1,1])part(cube,bright,0xfabb56,front-side*.206,roof+.14,dir*span*.307,.11,.21,span*.31)
    for(let j=-2;j<=2;j++){
      const z=span*j*.24
      b(iron,depth*side,roof*.5,z,.22,roof,.24)
      b(iron,depth*.72*side,roof-.89,z,depth*.75,.19,.2,0,0,.4*side)
      b(cream,side*(depth*.47),roof-.27,z,depth+2,.16,.22,0,0,-.08*side)
    }
    part(cube,bright,0xfff0cc,front,roof-.5,0,.21,.08,span+.62)
    b(carbon,front,1.18,0,.14,1.4,span)
    for(let j=-1;j<=1;j++)part(plane,branding[j+1],0xffffff,front-side*.093,1.18,j*span/3,span/3-.08,1.28,1,-side*PI/2)
  }

  function pit(s){
    const d=w+11
    block(0xcad3db,s,d,2.67,11.45,6.7,15.96)
    block(iron,s,d,6.15,12.9,.58,16.07)
    block(carbon,s,d-5.89,2.15,.35,4.22,15.83)
    block(theme.paint,s,d-6.07,5.01,.42,1.83,15.93)
    for(const z of [-3.82,3.82]){
      for(let i=0;i<11;i++)block(i===0?silver:0x4b545e,s+z,d-6.1,3.87-i*.342,.11,.311,6.87)
      lamp(0xffe8c4,s+z,d-6.18,4.18,.13,.069,7.1)
    }
    for(const z of [-7.6,0,7.6])block(cream,s+z,d-6.2,2.17,.66,4.35,.44)
    face(branding[2],s,d-6.29,5.08,12.35,1.32,-PI/2)
    // Stepped glazed hospitality suites.
    for(let i=0;i<2;i++){
      const h=6.5+3.5*i
      block(0x192333,s,d,h+1.71,10.89,3.39,15.95)
      for(let j=0;j<8;j++){
        const z=1+j*2-8
        on(cube,metal,pick([0x506d85,0x738791,0x68869c,0x587589]),s+z,d-5.59,h+1.69,.39,2.89,1.9,0,0,.12)
      }
      block(cream,s,d,h+3.37,13.14,.36,16.1)
      lamp(0xffedd6,s,d-6.61,h+3.31,.08,.092,15.95)
      block(silver,s,d-6.13,h+.79,.061,.08,16)
      for(let j=0;j<=8;j++)block(silver,s+2*j-8,d-6.13,h+.4,.054,.83,.074)
    }
    block(carbon,s,d,13.71,14.32,.44,16.04)
    block(theme.paint,s,d-7.22,13.73,.16,.28,16)
  }
  function floodlight(s,d){
    const h=city?10.5:15.52
    pole(iron,s,d,h*.5,.128,h,.128)
    const sign=Math.sign(d)
    pole(silver,s,d,1,.21,2,.21)
    if(city){
      block(iron,s,d-sign*2,h,4.4,.19,.22)
      lamp(0xbcd9ff,s,d-sign*3,h-.122,1.96,.19,.27)
      lamp(iColor(d),s,d-sign*.12,4,.09,5.26,.09)
    }else{
      block(carbon,s,d,h,.36,2.21,4.95,0,0,-sign*.18)
      for(const b of [-1,1])for(let j=-2;j<=2;j++){
        lamp(0xfff2d0,s+j*.939,d-sign*(.24-b*.085),h+.48*b,.14,.79,.82,0,0,-sign*.18)
      }
    }
  }
  function iColor(d){return d<0?cold:0xff9042}
  if(id===0){
    for(const s of [-43,-2,39,80])stand(s,-w-7,7,42)
    for(let i=0;i<8;i++)pit(-33+16*i)
    for(let i=0;i<23;i++)floodlight(i*L/23,(i%2?1:-1)*(w+5.85))
    for(let s=-60;s<102;s+=2.8){
      pole(silver,s,-w-3.12,2.32,.044,4.67,.044)
      block(silver,s,-w-3.12,4.42,.064,.056,2.8)
      block(iron,s,-w-3.12,2.61,.054,.03,2.8)
    }
    for(const s of [199,406,558,740])stand(s,Math.sign(at(s).curvature||1)*(w+12),5,28)
  }else if(id===2||id===5){
    stand(17,-w-7,5,28)
    for(const side of [-1,1])floodlight(22,side*(w+5.1))
  }
  if(city)for(let s=0;s<L;s+=31)for(const side of [-1,1])floodlight(s+side*5,side*(w+4.5))
  // Simulate only two pieces of fabric. The track batcher draws all
  // pennants with their own transforms, colours and a shared stitched hem.
  const fabric=[racingCloth(low),racingCloth(low,1.74)]
  const weave=texture(128,256,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,128,256)
    c.fillStyle='#202435'
    for(let j=0;j<16;j++)c.fillRect(94+j%2*16,j*16,16,16)
    c.fillRect(0,0,4,256)
    c.fillStyle='#0002'
    for(let j=0;j<256;j+=4)c.fillRect(5,j,123,1)
  })
  const pennant=new T.MeshStandardMaterial({side:T.DoubleSide,map:weave,roughness:.83})
  for(let i=0;i<24;i++){
    const s=L*(i+.08)/24
    const d=(Math.sign(at(s).curvature)||1)*(w+3.5)
    if(s<38&&id===0)continue
    pole(silver,s,d,3,.047,6,.047)
    on(fabric[i%2].mesh,pennant,i%2?theme.paint:cream,s,d,4.16,1,1,1,PI/2-.29)
  }
  for(const crest of track.jumps)for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const s=crest-15+i*4
      block(warm,s,side*(w+1),.91,.18,1.95,.2)
      lamp(cream,s,side*(w+1),1.67,.21,.19,.22)
    }
  }


  // The natural land uses the same relief as the centreline. Keep it lower
  // than the pavement and let the sloping runoff meet it on both sides.
  const landscape=new T.PlaneGeometry(960,960,low?72:116,low?72:116)
  landscape.rotateX(-PI/2)
  const {position:land,uv:tiles}=landscape.attributes
  for(let i=0;i<land.count;i++){
    const x=land.getX(i)+center.x,z=land.getZ(i)+center.z
    land.setXYZ(i,x,track.terrain(x,z)-.7,z)
    tiles.setXY(i,x/16,z/16)
  }
  landscape.computeVertexNormals()
  const meadow=new T.Mesh(landscape,groundMat)
  meadow.receiveShadow=true;group.add(meadow)
  const alpine=id===1||ice,desert=id===2,forest=id===3
  if(!city){
    // Two independent ridgelines give parallax, warm canyon strata in the
    // desert and a snow line on the distant alpine peaks.
    const hills=new T.BufferGeometry()
    const vertices=[],colors=[],indices=[]
    const segments=144
    const shade=new T.Color(theme.ridge),snow=new T.Color(0xfafaff)
    for(let layer=0;layer<2;layer++){
      const rows=7,base=vertices.length/3
      for(let i=0;i<segments;i++){
        const a=tau*i/segments
        const scale=alpine?130:desert?74:forest?61:47
        const summit=(.68+layer*.47+.21*cos(9*a+2*layer)+.13*sin(a*17)+.23*random())*scale
        const r=236+layer*121+10*sin(5*a)
        for(let j=0;j<rows;j++){
          const f=j/(rows-1)
          const d=r+(desert?min(72,111*f):116*f)+(random()-.5)*13
          const height=j===0?-6:summit*(f+.09*(random()-.5))
          vertices.push(center.x+d*cos(a),height,center.z+d*sin(a))
          const color=shade.clone().multiplyScalar(.64+random()*.33+f*.25)
          if(desert&&j%2)color.multiplyScalar(.65)
          if(alpine)color.lerp(snow,T.MathUtils.smoothstep(height,91,125))
          colors.push(color.r,color.g,color.b)
          if(j>0){
            const A=base+i*rows+j,B=base+(i+1)%segments*rows+j
            indices.push(A-1,B-1,A,B-1,B,A)
          }
        }
      }
    }
    hills.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    hills.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    hills.setIndex(indices)
    hills.computeVertexNormals()
    group.add(new T.Mesh(hills,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})))
  }

  // Crossed silhouettes are generated locally. Each needle branch receives
  // its own light and width, with a separate band of snow on winter boughs.
  function branches(){
    const foliage=texture(384,768,(c,W,H)=>{
      c.lineCap='round'
      c.fillStyle='#383d31';c.fillRect(W*.492,H*.033,W*.016,H*.919)
      for(let i=0;i<137;i++){
        const t=1-i/137
        const root=H*(.044+t*.72)
        const span=(random()*.58+.42)*(t*.86+.14)*W*.42
        const dir=i%2?1:-1
        const angle=.57-random()*.24
        const tone=111+random()*85
        c.strokeStyle='rgb('+tone+','+tone+','+tone+')'
        for(let j=0;j<32;j++){
          const u=j/32,px=W*.5+u*dir*span,py=root+span*u*angle
          const dx=dir*(1-u*.28)*span*(.04+random()*.2)
          const dy=angle*dx*dir+(random()-.42)*span*.34
          c.lineWidth=(1+t*4)*(1.4-u*.6)
          c.beginPath();c.moveTo(px,py);c.lineTo(px+dx,py+dy);c.stroke()
          if(ice&&random()>.53){
            c.save();c.strokeStyle='#f7ffff';c.lineWidth*=1.47
            c.beginPath();c.moveTo(px,py-5);c.lineTo(px+dx,py+dy-6);c.stroke()
            c.restore()
          }
        }
      }
    })
    return new T.MeshLambertMaterial({map:foliage,side:T.DoubleSide,alphaTest:.37})
  }
  const pine=!desert&&!city?branches():null
  const boughs=new T.PlaneGeometry(1,1,1,low?2:5)
  if(pine)pine.onBeforeCompile=shader=>{
    shader.uniforms.beat=beat;shader.uniforms.breeze=breeze
    // All crossed planes on each pine share a world-space displacement
    // rooted at ground level, with a small ripple towards the crown.
    shader.vertexShader='uniform float beat,breeze;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
        vec4 tree=instanceMatrix*vec4(transformed,1.);
        float gust=dot(instanceMatrix[3].xz,vec2(.081,.046))-beat*2.1;
        float h=uv.y;
        float flex=breeze*instanceMatrix[1].y*h*h;
        tree.x+=flex*(.018+.016*sin(gust)+.007*sin(beat*3.4+h*6.+gust*.7));
        tree.z+=flex*.009*sin(gust*.73);
        vec4 mvPosition=modelViewMatrix*tree;
        gl_Position=projectionMatrix*mvPosition;`)
  }
  function tree(x,y,z,h){
    const tint=ice?pick([0x96b7c4,0xadc5cd,0x87a7b1]):
      pick([0x335c3b,0x47793c,0x668947,0x54773e,0x416942])
    const width=h*(forest?.56:.45),turn=random()*tau
    place(rod,solid,0x544333,x,y+h*.22,z,h*.015,h*.52,h*.015)
    place(conifer,solid,tint,x,y+h*.53,z,width*.092,h*.76,width*.089,turn)
    const n=low?2:3
    for(let k=0;k<n;k++)place(boughs,pine,ice?0xe5f6ff:pick([0xb6d183,0x80be77,0x83b785]),x,y+h*.52,z,width,h,1,turn+k*PI/n)
  }
  function cactus(x,y,z,h){
    const green=pick([0x648451,0x629564,0x53714d])
    place(rod,solid,green,x,y+h*.5,z,.17,h,.17)
    for(const side of [-1,1]){
      const base=y+h*(.49+.12*side)
      place(rod,solid,green,x+side*.29,base,z,.118,.59,.118,0,0,PI*.5)
      place(rod,solid,green,x+side*.57,base+h*.096,z,.118,h*.252,.118)
    }
  }
  if(!city){
    const count=forest?1370:alpine?820:desert?351:290
    for(let i=0;i<count*(low?.58:1);i++){
      const p=at(random()*L,(random()>.51?1:-1)*(w+7+random()**2*126))
      const nearest=track.project(p.x,p.z)
      const clear=abs(nearest.offset)-w
      if(clear<6)continue
      if((id===0&&clear<21||id!==0&&clear<11)&&(nearest.s<111||nearest.s>L-75))continue
      const {x,z}=p,y=track.terrain(x,z)-.83
      if(desert&&random()>.52)cactus(x,y,z,2+random()*2)
      else if(desert||random()<(alpine?.28:.12)){
        const size=min(clear*.5,(1+random()**3*(desert?19:alpine?14:3)))
        place(stone,solid,desert?pick([0xba7247,0xba795b,0xbb6744]):ice?0xbad7ea:pick([0x737574,0x8b8577,0x605950]),x,y,z,size,size*(.68+random()),size*.83,random()*tau,.29,.18)
      }else tree(x,y,z,5+random()*(forest?16:11))
    }
    if(desert){
      const butte=new T.CylinderGeometry(.76,1,1,8)
      for(let j=0;j<27;j++){
        const a=tau*j/27,r=228+random()*46
        const x=center.x+r*cos(a),z=center.z+r*sin(a)
        const height=22+random()*59,width=14+random()*23
        for(let k=0;k<4;k++){
          const span=width*(1-.146*k)
          place(butte,solid,k%2?0xa14d2d:0xc4683a,x,height*(k+.38)/4,z,span,height*.293,span*.84,a)
        }
      }
    }
  }else{
    const windows=texture(512,1024,c=>{
      c.fillStyle='#0d1327';c.fillRect(0,0,512,1024)
      for(let y=0;y<1024;y+=32){
        c.fillStyle='#15223c';c.fillRect(0,y,512,1)
        for(let x=0;x<512;x+=32){
          const v=random()
          c.fillStyle=v<.32?'#253958':v<.79?'#121d37':v<.9?'#467ab6':v<.968?'#5cd3ff':'#ffd79d'
          c.fillRect(x+3,y+8,26,16)
          c.fillStyle='#17192b68';c.fillRect(x+3,y+12,26,6)
        }
      }
    })
    const facade=new T.MeshBasicMaterial({map:windows})
    for(let i=0;i<22;i++)for(let j=0;j<23;j++){
      const x=center.x+(i-10.5)*24,z=center.z+(j-11)*24
      const {offset}=track.project(x,z)
      if(abs(offset)<31||random()>.64)continue
      const h=20+random()**2*114,Lx=13+random()*10,Lz=13+random()*10
      const accent=pick([cold,0x3d78ff,0x6450b7,0xf73968,0xf67449])
      place(cube,facade,0xffffff,x,h*.5-1,z,Lx,h,Lz)
      place(cube,solid,carbon,x,h+.66,z,Lx*.78,3.4,Lz*.77)
      place(cube,bright,accent,x,h-2.13,z,Lx+.1,.25,Lz+.1)
      if(random()>.38)place(cube,bright,accent,x-Lx*.5,h*.5,z+Lz*.5,.27,h,.27)
    }
    for(let s=158;s<L;s+=246){
      const neon=pick([0x37f3ff,0xfc537c])
      for(let j=0;j<6;j++){
        const st=s+7*j
        // The lit faces need the exact same yaw as the support, including
        // in corners where a half-metre shift changes the centreline angle.
        const front=(d,y,width,height)=>{
          const p=at(st,d)
          place(cube,bright,neon,p.x+.49*sin(p.a),y,p.z+.49*cos(p.a),width,height,.081,p.a)
        }
        for(const side of [-1,1]){
          block(carbon,st,side*(w+2),5,.52,10,.92)
          front(side*(w+2),5,.15,10)
        }
        block(carbon,st,0,10.1,2*w+4.5,.54,.93)
        front(0,10.1,2*w+4.53,.16)
      }
    }
  }


  // Spatially partition the busy geometry. Cars, characters and gameplay
  // props are owned by the caller and never added to this resource group.
  for(const {items,geo,mat} of batches.values()){
    const cells=new Map()
    for(const item of items){
      const e=item[0].elements
      const key=items.length<850?0:floor(e[12]/142)+256*floor(e[14]/142)
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(item)
    }
    for(const instances of cells.values()){
      const mesh=new T.InstancedMesh(geo,mat,instances.length)
      instances.forEach(([matrix,color],i)=>{
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)
      })
      mesh.castShadow=!low&&(mat===solid||mat===metal||mat===pine)
      mesh.receiveShadow=!low&&(mat===solid||mat===metal)
      group.add(mesh)
    }
  }
  batches.clear()

  // Only the bonus lane is narrow. The full-width checkpoint is visible
  // from either direction and does not obstruct the racing line.
  const checkpoint=new T.Group(),bonus=new T.Group()
  group.add(checkpoint);checkpoint.add(bonus)
  const teal=new T.MeshBasicMaterial({color:0x1fffea,toneMapped:false})
  const gold=new T.MeshBasicMaterial({color:0xffaf10,toneMapped:false})
  const transluscent=new T.MeshBasicMaterial({color:0x21e5fa,opacity:.15,transparent:true,depthWrite:false})
  function piece(parent,geometry,material,x,y,z,W=1,H=1,D=1){
    const mesh=new T.Mesh(geometry,material)
    mesh.scale.set(W,H,D);mesh.position.set(x,y,z);parent.add(mesh)
    return mesh
  }
  for(const side of [-1,1]){
    piece(checkpoint,cube,teal,side*(w+.51),2.4,0,.27,4.8,.22)
    piece(checkpoint,cube,teal,side*(w-.22),4.7,0,1.58,.23,.22)
    piece(checkpoint,cube,transluscent,side*(w+.51),2.4,0,.83,4.8,.26)
  }
  piece(checkpoint,cube,teal,0,.061,0,2*w+1,.047,.26)
  piece(checkpoint,cube,transluscent,0,.06,0,2*w+1,.033,2.8)
  const arc=new T.TorusGeometry(3,.145,7,44,PI)
  piece(bonus,arc,gold,0,.6,0)
  for(const side of [-1,1])piece(bonus,rod,gold,side*3,.32,0,.139,.621,.139)
  piece(bonus,cube,gold,0,.11,0,6,.054,.39)

  function setClimate(weather){
    if(mode==='cycle'){
      scene.environmentRotation.y=0
      sunlight.position.copy(center).add(new T.Vector3(-180,250,-270))
      sunlight.shadow.needsUpdate=true
    }
    mode=weather
    const dark=city||mode==='night',storm=mode==='rain',snow=mode==='snow'
    if(dark&&!night){
      night=nightSky(random)
      night.mapping=T.EquirectangularReflectionMapping
    }
    const sky=dark?night:env
    scene.environment=sky||null
    scene.background=weather==='cycle'||storm&&!city?null:sky||new T.Color(theme.fog)
    scene.environmentIntensity=dark?.91:storm?.53:.66
    scene.backgroundIntensity=dark?.74:storm?.45:.92
    scene.backgroundBlurriness=dark?.012:storm?.086:.001
    scene.fog=new T.FogExp2(dark?0x29355a:storm?0x8899a7:snow?0xe1edf7:theme.fog,
      storm||snow?.006:dark?.0041:forest?.0047:.0029)
    hemisphere.intensity=dark?.91:storm?1.14:.94
    hemisphere.color.set(dark?0x96c8ff:storm?0xc1ccd9:0xe6f2ff)
    sunlight.intensity=dark?1.12:storm?.62:snow?1.13:2.2
    sunlight.color.set(dark?0x789aff:storm?0xc5d6e7:theme.light)
    roadMat.roughness=storm||city?.4:ice?.46:1.27
    roadMat.metalness=0
    roadMat.normalScale.setScalar(storm?.42:ice?.35:.92)
    roadMat.color.set(storm?0xaaaebc:0xffffff)
  }
  function update({time=0,gate=null,weather=null,gateOffset=null,countdown=null,player=null,reduceMotion=false}={}){
    const climate=weather|| (ice?'snow':city?'night':'clear')
    if(mode!==climate)setClimate(climate)
    const gust=1+.23*sin(time*1.7)+.11*sin(.69*time)
    beat.value=reduceMotion?0:time
    breeze.value=reduceMotion?0:(mode==='rain'?1.5:1)*gust*(.73+theme.wind*.15)
    for(const sheet of fabric)sheet.update(time,breeze.value,reduceMotion)
    if(player&&!reduceMotion)leader.value.set(player.x,player.y,player.z)
    else leader.value.set(0,-200,0)
    rain(beat.value,mode,theme.wind)
    sky(city?'night':mode,time,reduceMotion,player?.a)
    lightMat.color.set(countdown>0?0xff2817:0x52ff7d)
    checkpoint.visible=Number.isFinite(gate)
    if(checkpoint.visible){
      const p=at(gate),pitch=atan2(at(gate+1).y-at(gate-1).y,2)
      const roll=atan2(at(gate,w).y-at(gate,-w).y,w*2)
      checkpoint.position.set(p.x,p.y,p.z)
      checkpoint.rotation.set(pitch,p.a,roll,'YXZ')
      bonus.visible=Number.isFinite(gateOffset)
      if(bonus.visible){
        bonus.position.x=gateOffset
        bonus.scale.y=1.033+.041*sin(4*time)
      }
    }
  }
  const sample=new T.Vector3(),normal=new T.Vector3(),across=new T.Vector3()
  function reflect(renderer,camera,player,dt,tier){
    const {s,offset=0}=player
    if(!Number.isFinite(s)||mode!=='rain'||offroad||ice)tier=0
    if(tier){
      const mid=at(s,offset),fore=at(s+1,offset),side=at(s,offset+1)
      sample.set(mid.x,mid.y,mid.z)
      across.set(side.x-mid.x,side.y-mid.y,side.z-mid.z)
      normal.set(fore.x-mid.x,fore.y-mid.y,fore.z-mid.z).cross(across).normalize()
      if(normal.y<0)normal.negate()
    }
    mirror.capture(renderer,scene,camera,sample,normal,ribbons,tier,dt)
  }
  function dispose(){
    mirror.dispose()
    const resources=new Set()
    group.traverse(obj=>{
      if(obj.isInstancedMesh)resources.add(obj)
      if(obj.geometry)resources.add(obj.geometry)
      if(obj.material){
        resources.add(obj.material)
        for(const value of Object.values(obj.material))if(value?.isTexture&&value!==env)resources.add(value)
      }
    })
    group.removeFromParent()
    resources.forEach(item=>item.dispose())
    night?.dispose()
    sunlight.shadow.dispose()
    scene.environment=null
    scene.background=null
  }
  update({})
  return {scene,sunlight,update,reflect,dispose}
}
