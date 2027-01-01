import * as T from 'three'
import {markLink} from './graphics.js'
import {modelName} from './equipment.js'
import {finalDrive,instruments} from './motoFinish.js'
import {enamel,mouldedLamp,subdivideRings} from './bikeSurfaces.js'

// Dimensions in metres. Axles sit on the local X axis. All paintable parts
// have white vertex colours and their own material, including rotating rims.
const {sin,cos,PI,abs}=Math, tau=PI*2
const ink=0x0a0c10,iron=0x252b34,slate=0x535a62,silver=0xabb2b9,chrome=0xd2d7dd,
  gold=0xcb944e,bronze=0x92765c,white=0xffffff,leather=0x191b20
/** @typedef {[x: number, y: number, z: number]} XYZ */
/** @typedef {{start:number, end:number, lo:number, hi:number,
 *   kind:'fork'|'arm'|'axle'|'shock'|'grip'|'upper'|'forearm'|'glove'|'thigh'|'shin'|'boot'|'peg'|'helmet'}} BikeLink */
const sides=[-1,1],
  /** @type {(point: XYZ, a: number, b: number, c: number) => XYZ} */
  add=([x,y,z],a,b,c)=>[x+a,y+b,z+c]
/** @overload
 * @param {XYZ} a
 * @param {XYZ} b
 * @param {number} t
 * @returns {XYZ}
 */
/** @overload
 * @param {number[]} a
 * @param {number[]} b
 * @param {number} t
 * @returns {number[]}
 */
/** @param {number[]} a
 * @param {number[]} b
 * @param {number} t
 */
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const pow=(x,n)=>Math.sign(x)*abs(x)**n
/** @type {(x: number, angle: number, radius: number) => XYZ} */
const radial=(x,a,r)=>[x,sin(a)*r,cos(a)*r]

// Accumulate indexed strips per finish, keeping the draw count independent
// of the number of spokes, tread blocks, bolts, cables and cooling fins.
export class Parts {
  vertices=[]
  colors=[]
  indices=[]
  grid(tint,n,m,fn,wrap=true,loop=false){
    const start=this.vertices.length/3
    const {r,g,b}=new T.Color(tint)
    for(let i=0;i<n;i++){
      for(let j=0;j<m;j++){
        this.vertices.push(...fn(i,j))
        this.colors.push(r,g,b)
        if((!wrap&&j===m-1)||(!loop&&i===n-1))continue
        const a=start+i*m,d=start+((i+1)%n)*m,k=(j+1)%m
        this.indices.push(a+j,d+j,a+k, a+k,d+j,d+k)
      }
    }
  }
  // Cross sections: Z, centre height, half width, half depth, X offset.
  // Section shape interpolates between a curved tank and a creased fairing.
  form(c,stations,shape=.78,segments=20,steps=3,refine=false){
    /** @type {number[][]} */
    const rings=[]
    for(let i=0;i<stations.length-1;i++){
      for(let j=0;j<steps;j++){
        const t=j/steps,a=stations[i],b=stations[i+1],p=stations[i-1]||a,q=stations[i+2]||b
        rings.push(a.map((v,k)=>v+(b[k]-v)*t+.5*t*(1-t)*((1-t)*(2*v-p[k]-b[k])+t*(2*b[k]-v-q[k]))))
      }
    }
    rings.push(stations.at(-1))
    const point=(i,j)=>{
      const [z,y,w,h,x=0]=rings[i],a=tau*j/segments
      return [x+Math.max(.0001,w)*pow(sin(a),shape),y+Math.max(.0001,h)*pow(cos(a),shape),z]
    }
    if(refine){
      const q=subdivideRings(rings.length,segments,point)
      this.grid(c,q.rows,q.columns,q.point)
      // Sample the refined surface for the vinyl as well. The transfer
      // stays 1.3 mm above the lacquer even around the tank's shoulders.
      return (t,v,s)=>{
        const row=t*(q.rows-1),i=Math.min(q.rows-2,Math.floor(row))
        const angle=Math.acos(pow(v,1/shape))*q.columns/tau
        const col=s<0?q.columns-angle:angle,j=Math.floor(col)
        const at=k=>mix(q.point(k,j),q.point(k,j+1),col-j)
        const pos=mix(at(i),at(i+1),row-i)
        pos[0]+=.0013*s
        return pos
      }
    }
    this.grid(c,rings.length,segments,point)
    // Local projection for vinyl graphics curved along the bodywork.
    return (t,v,s)=>{
      const q=t*(rings.length-1),k=Math.floor(q)
      const [z,y,w,h,x=0]=mix(rings[k],rings[k+1],q-k)
      return [x+s*(.0013+w*(1-Math.abs(v)**(2/shape))**(shape*.5)),y+h*v,z]
    }
  }
  // Turn a profile around an arbitrary axis, with separate cap normals.
  turn(c,a,b,profile,n=16){
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),
      new T.Vector3(...b).sub(new T.Vector3(...a)).normalize())
    const ring=Array.from({length:n},(_,k)=>new T.Vector3(cos(k*tau/n),0,sin(k*tau/n)).applyQuaternion(rot))
    const stations=profile.map(([t])=>mix(a,b,t))
    this.grid(c,profile.length,n,(i,j)=>{
      const {x,y,z}=ring[j], r=profile[i][1]
      return add(stations[i],x*r,y*r,z*r)
    })
  }
  rod(c,a,b,r,end=r,n=10){
    this.turn(c,a,b,[[0,r],[1,end]],n)
  }
  cap(c,a,b,r,end=r,n=16){
    this.turn(c,a,b,[[0,0],[0,r*.93],[.04,r],[.93,end],[1,end*.927],[1,0]],n)
  }
  tube(c,path,r,n=8,count=path.length*3){
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
    const {normals,binormals}=curve.computeFrenetFrames(count,false)
    const points=curve.getSpacedPoints(count)
    this.grid(c,count+1,n,(i,j)=>points[i].clone().addScaledVector(normals[i],r*cos(j*tau/n))
      .addScaledVector(binormals[i],r*sin(j*tau/n)).toArray())
  }
  /** @this {Parts & {links?: BikeLink[]}} */
  build(group,roughness,metalness,color=white,style=''){
    if(!this.vertices.length)return
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    const options={color,vertexColors:true,side:T.DoubleSide}
    const material=style==='lamp'?mouldedLamp():
      style==='paint'?enamel(geometry,{...options,roughness,metalness,clearcoat:1,clearcoatRoughness:.09}):
      new T.MeshStandardMaterial({...options,roughness,metalness})
    if(style==='glass')Object.assign(material,{transparent:true,opacity:.43,depthWrite:false})
    const mesh=new T.Mesh(geometry,material)
    if(this.links)mesh.userData.links=this.links
    mesh.castShadow=mesh.receiveShadow=!['lamp','glass'].includes(style)
    group.add(mesh)
    return mesh
  }
}

// One atlas for both flanks and the rear plate. U follows the direction of
// the observer's right hand so both model names read left to right.
function lettering(g,spec,tailY,tailZ,curve,scoot){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#0c1116'
  ctx.fillRect(0,0,512,280)
  const enamel=ctx.createLinearGradient(0,10,0,270)
  enamel.addColorStop(0,'#fff0be');enamel.addColorStop(.3,'#ffd160');enamel.addColorStop(1,'#f3920e')
  ctx.fillStyle=enamel
  ctx.fillRect(10,10,492,260)
  ctx.textAlign='center'
  ctx.fillStyle='#0c1116'
  ctx.font='bold 138px Arial'
  let plate=0
  for(const c of spec.name)plate=(31*plate+c.charCodeAt(0))%10000
  ctx.fillText('SM-'+String(plate).padStart(4,'0'),256,194,454)
  ctx.fillRect(10,224,492,50)
  ctx.font='italic bold 30px Arial';ctx.fillStyle='#ffffff'
  ctx.fillText('SANDALA   MOTORS',256,258,346)
  for(const x of [39,473]){
    ctx.fillStyle='#4c4e51';ctx.beginPath();ctx.arc(x,35,10,0,2*PI);ctx.fill()
    ctx.fillStyle='#ccc';ctx.fillRect(x-6,34,12,3)
  }
  ctx.fillStyle='#0c1116'
  ctx.beginPath()
  ctx.moveTo(57,322)
  ctx.lineTo(512,322)
  ctx.lineTo(458,487)
  ctx.lineTo(0,487)
  ctx.fill()
  ctx.fillStyle=spec.accent||'#fbfbfb'
  ctx.fillRect(0,496,452,9)
  if(spec.build)for(let i=0;i<3;i++)ctx.fillRect(75+i*24,321,12,26)
  ctx.fillStyle='#fbfbfb'
  ctx.font='italic bold 103px Arial'
  ctx.fillText(modelName(spec).toUpperCase(),253,442,370)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  const pos=[],uv=[],indices=[]
  function patch(nx,ny,y,h,fn){
    const offset=pos.length/3
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny
      pos.push(...fn(u,v))
      uv.push(u,1-(y+(1-v)*h)/512)
      if(j<ny&&i<nx){
        const a=offset+j*(nx+1)+i,b=a+nx+1
        indices.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  patch(1,1,0,280,(u,v)=>[(u-.5)*.205,tailY-.141+(v-.5)*.11,tailZ+.103+(1-v)*.018])
  if(curve)for(const s of sides)patch(18,6,316,196,(u,v)=>{
    const t=(scoot?.56:.42)-s*(u-.5)*(scoot?.21:.276)
    return curve(t,(scoot?.16:.271)+(v-.5)*(scoot?.352:.304),s)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const material=new T.MeshStandardMaterial({map,alphaTest:.35,roughness:.42})
  material.addEventListener('dispose',()=>map.dispose())
  g.add(new T.Mesh(geo,material))
}

export function wheel(z,r,w,rim,{tread,retro,low,small,paint,power}){
  const hub=new T.Group(),rubber=new Parts(),metal=new Parts(),stripe=new Parts()
  const front=z!==0,edge=w*.84
  const spin=(layer,c,profile,n=72)=>layer.grid(c,profile.length,n,(i,j)=>radial(profile[i][0],j*tau/n,profile[i][1]),true,true)
  hub.position.set(0,r,z)
  hub.userData.radius=r

  // Crown and sidewall are separate radii. Fine grooves follow the crown.
  const radius=x=>r-w*(1-Math.sqrt(Math.max(0,1-x*x)))*.64
  const crown=Array.from({length:21},(_,i)=>{
    const x=sin((i-10)*PI/20)
    return [x*w,Math.max(rim+.005,radius(x))]
  })
  spin(rubber,0x1c1d20,[[-edge,rim-.004],...crown,[edge,rim-.004]])
  spin(metal,iron,[[-edge,rim-.019],[-edge,rim-.005],[0,rim],[edge,rim-.005],[edge,rim-.019],[0,rim-.029]])
  for(const s of sides){
    const x=edge*s
    spin(retro?metal:stripe,retro?silver:white,[[x,rim-.014],[x+s*.003,rim-.012],[x+s*.003,rim-.005],[x,rim-.004]])
    spin(metal,slate,[[x,rim-.018],[x+s*.002,rim-.015],[x,rim-.014]])
    for(let k=0;k<36;k++){
      const a=(k+(s>0?.5:0))*tau/36
      if(tread){
        for(const d of [.23,.72]){
          rubber.grid(0x222327,4,4,(i,j)=>{
            const off=[.22,.22,.19,.19][i],u=d+(j>1?off:-off)
            return radial(u*w*s,a+d*.07+(j===0||j===3?-1:1)*(i>1?.053:.061),
              radius(u)+[-.01,.001,.01,.011][i])
          })
        }
      }else{
        const groove=(i,shift)=>{const u=.11+.785*i/7;return radial(w*s*u,a+u*u*.162+shift,radius(u)+.001)}
        rubber.grid(ink,8,2,(i,j)=>groove(i,.024*j*(1-i/11)),false)
        rubber.grid(0x424549,8,2,(i,j)=>groove(i,-.008*j),false)
      }
    }
  }
  // Cast Y spokes, bobber cast spokes, or laced wire wheels.
  const count=tread||retro&&!low?36:low?12:small?5:6
  for(let k=0;k<count;k++){
    const a=k*tau/count
    if(count===36){
      const x=k%2?.029:-.029
      metal.rod(silver,radial(x,a+(k%4<2?.54:-.54),.039),radial(-x*.35,a,rim-.015),.0017,.0015,5)
      metal.rod(chrome,radial(-x*.35,a,rim-.037),radial(-x*.35,a,rim-.016),.003,.004,6)
    }else{
      const b=radial(0,a+.1,rim*.52)
      metal.rod(iron,radial(0,a,.024),b,.022,.013,6)
      for(const d of (low?[.1]:[-.09,.31])){
        metal.rod(iron,b,radial(0,a+d,rim-.014),.014,.009,6)
        metal.rod(slate,add(b,.011,0,0),radial(.008,a+d,rim-.012),.002,.001,5)
      }
    }
  }
  const axle=front?.074:w+.014
  metal.cap(slate,[-axle,0,0],[axle,0,0],.043,.043,24)
  for(const s of sides){
    const chain=!front&&s===-1
    if(front&&s===1&&(small||low||power<5))continue
    const x=axle*s,d=chain?.103:front?Math.min(rim*.78,.154):Math.min(.121,rim*.76)
    const ring=(c,i,o)=>spin(metal,c,[[x,i],[x,o],[x+s*.004,o],[x+s*.0045,i]],60)
    ring(chain?bronze:silver,d-.031,d)
    ring(slate,d-.033,d-.03)
    ring(iron,d-.038,d-.032)
    for(let j=0;j<6;j++){
      const a=j*tau/6
      metal.rod(slate,radial(x,a,.026),radial(x,a+.34,d-.032),.014,.012,6)
      metal.cap(gold,radial(x,a+.34,d-.032),radial(x+s*.008,a+.34,d-.032),.006,.006,8)
      for(let k=0;k<8;k++){
        const angle=a+k*tau/48,rr=d-.008-.004*(k%4)
        if(chain)metal.rod(slate,radial(x,angle,d-.004),radial(x,angle,d+.006),.005,.003,5)
        else metal.grid(ink,2,7,(i,p)=>add(radial(x+s*.005,angle,rr),0,i*.0047*cos(p*tau/7),i*.0047*sin(p*tau/7)))
      }
    }
  }
  rubber.build(hub,.79,.01)
  metal.build(hub,.29,.73)
  stripe.build(hub,.26,.44,paint,'paint')
  return hub
}

// Original silhouettes with different fit, fork rake, wheels and drivetrain.
// Reference dimensions and design cues from Yamaha's published spec sheets.
// https://www.yamahamotorsports.com/models/bolt-r-spec/specs
// https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XMAX300A/Factsheets/2025-XMAX300A_en.pdf
// https://cdn2.yamaha-motor.eu/prod/product-assets/2025/XTZ700-35/Factsheets/2025-XTZ700-35_en.pdf
// https://cdn2.yamaha-motor.eu/prod/product-assets/2025/MT09A/Factsheets/2025-MT09A_en.pdf
export function coachwork(spec,paint){
  const {type,power,name,build,accent}=spec
  const low=type==='كروزر',trail=type==='مغامرات',tour=type==='سياحية',scoot=type==='سكوتر'
  const classic=type==='كلاسيكية',retro=classic||low,street=type==='شوارع'
  const maxi=scoot&&(build==='maxi'||/MAX|Aerox/.test(name)),small=scoot&&!maxi
  const cafe=classic&&(build==='cafe'||/Thruxton|900 GP/.test(name))
  const batwing=/Road Glide|Star Venture/.test(name)
  const heritage=build==='city'||/Vespa|Vino|Fascino|D’elight/.test(name)
  const bags=build==='expedition'||(!scoot&&/ GT|Venture|FJR|Road Glide|World Raid|Super Ténéré|R 1300/.test(name))
  const heavy=power>=7,bolt=name.includes('Bolt')
  const wb=spec.wheelbase??(low?(bolt?1.57:1.57+power*.014):trail?1.59:maxi?1.54:small?1.28:tour?1.515:classic?1.445:1.31+.014*power)
  const seat=low?.691:trail?.89:maxi?.795:small?.756:classic?.804:.818
  const bar=low?1.115:trail?1.205:cafe?.994:classic?1.033:1.098
  const gripZ=low?-1.042:small?-.963:-1.084,reach=low?.394:trail?.38:.332
  const r=small?.238:maxi?.269:trail?.334:low?.322:.31
  const f=small?.239:maxi?.274:trail?.354:low?.335:.302
  const g=new T.Group(),flames=[]
  const options={tread:trail,retro,low,small:scoot,paint,power}
  const rw=small?.056:maxi||trail?.074:classic?.069:.074+power*.002
  const wheels=[wheel(0,r,rw,small?.149:maxi?.178:trail?.229:low?.204:.216,options),
    wheel(-wb,f,low||trail?.052:small?.05:.061,small?.149:maxi?.19:trail?.267:low?.241:.216,options)]
  g.add(...wheels)

  const mat=new Parts(),cast=new Parts(),alloy=new Parts(),body=new Parts()
  const led=new Parts(),brake=new Parts(),screen=new Parts()
  const head=-wb+(low?.46:small?.247:.317)
  const nose=-wb+(low?.214:retro?.087:0)
  const /** @type {XYZ} */ axle=[0,f,-wb],
        /** @type {XYZ} */ stem=[0,bar-.038,head]
  const thread=(a,b,x)=>alloy.cap(silver,a,b,x,x,6)
  const frame=build==='talon'||build==='rally'?accent:spec.brand==='KTM'?0xff6412:spec.brand==='Ducati'?0xba151c:iron
  const shock=(a,b)=>{
    const travel=markLink(alloy,cast)
    alloy.cap(chrome,a,b,.019)
    cast.cap(iron,a,mix(a,b,.27),.034)
    cast.cap(iron,mix(a,b,.86),b,.034)
    const spring=Array.from({length:76},(_,i)=>add(mix(a,b,.22+.65*i/75),sin(i*tau/8)*.032,0,cos(i*tau/8)*.032))
    alloy.tube(retro?silver:gold,spring,.006,6,100)
    travel('shock',a[1],b[1])
  }
  if(!retro&&!scoot)shock([0,.439,-.347],[0,seat-.092,-.535])
  for(const s of sides){
    const x=.099*s,A=add(axle,x,0,0),B=add(stem,x,0,0)
    const slider=markLink(alloy)
    const fork=(c,a,b,w)=>alloy.rod(c,mix(A,B,a),mix(A,B,b),w,w,20)
    fork(chrome,0,1,.021)
    slider('fork',f+.11,bar-.18)
    fork(retro?slate:heavy||trail?gold:iron,.43,1,.028)
    for(const t of [.43,.46,.81,.94])fork(iron,t-.014,t+.014,.031)
    const lower=markLink(alloy,cast)
    fork(iron,.056,.084,.031)
    alloy.cap(slate,add(axle,.071*s,0,0),add(axle,.124*s,0,0),.037,.034)
    thread(add(axle,.12*s,0,0),add(axle,.133*s,0,0),.019)
    if(s<0||(!scoot&&!low&&power>=5)){
      const dz=Math.min(.135,f*.45)
      cast.form(heavy?gold:slate,[[-wb+dz-.045,f+.1,.006,.015,x],[-wb+dz-.016,f+.081,.024,.056,x],[-wb+dz+.02,f+.051,.024,.052,x],[-wb+dz+.04,f+.038,.002,.01,x]],.59,12)
      cast.rod(iron,mix(A,B,.1),[x,f+.075,-wb+dz],.019)
      const hose=markLink(mat)
      mat.tube(ink,[[x,f+.105,-wb+dz],add(mix(A,B,.35),.018*s,0,.05),add(B,.055*s,-.084,.03),[s*.23,bar,gripZ]],.0045)
      hose('fork',f+.11,bar-.14)
    }
    lower('axle')
    const /** @type {XYZ} */ pivot=[s*.132,.437,-.572],
          /** @type {XYZ} */ rear=[s*(rw+.041),r,0]
    cast.rod(slate,rear,pivot,.025,.058,6)
    alloy.rod(iron,add(rear,.025*s,0,0),add(pivot,.05*s,0,0),.009,.031,6)
    if(!retro&&!scoot){
      /** @type {XYZ} */
      const brace=[s*.127,.478,-.302]
      cast.tube(iron,[rear,brace,pivot],.022,8,11)
      cast.rod(slate,brace,mix(rear,pivot,.62),.017,.011)
      cast.rod(iron,brace,add(brace,-s*.126,0,-.058),.023)
    }
    for(const q of [pivot,rear]){
      alloy.cap(slate,add(q,-s*.03,0,0),add(q,s*.032,0,0),.036)
      thread(add(q,s*.031,0,0),add(q,s*.041,0,0),.02)
    }
    lower('arm')
    if(retro||scoot)shock(add(rear,s*.018,.007,-.038),[s*.158,seat-.038,-.193])
    if(!scoot){
      cast.tube(frame,[pivot,[.139*s,seat-.144,-.726],[.169*s,seat-.083,-.925],add(stem,.054*s,-.12,0)],retro?.021:.039)
      /** @type {XYZ} */
      const tailMount=[s*.103,seat+(street?.048:low?-.061:0),-.077]
      cast.rod(frame,pivot,tailMount,.018,.016)
      cast.rod(iron,[s*.13,seat-.044,-.642],tailMount,.019)
      alloy.rod(slate,tailMount,add(tailMount,-s*.117,0,0),.017)
      /** @type {XYZ} */
      const rearPeg=[s*.206,seat-.209,-.214]
      for(const z of [-.176,-.383])cast.rod(slate,[s*.12,seat-.046,z],rearPeg,.012,.009,6)
      alloy.cap(silver,rearPeg,add(rearPeg,.058*s,0,0),.011)
      thread(add(rearPeg,0,.015,0),add(rearPeg,s*.01,.015,0),.007)
      if(street||trail||tour){
        const cover=[[-.701,seat-.105,.003,.005,.136*s],[-.607,seat-.126,.024,.083,.141*s],
          [-.518,seat-.138,.021,.102,.145*s],[-.329,seat-.043,.007,.009,.134*s]]
        cast.form(iron,cover,.63,12)
        for(let i=0;i<3;i++)alloy.rod(slate,[s*.162,seat-.09-i*.019,-.58],[s*.165,seat-.116-i*.019,-.516],.003)
        thread([s*.158,seat-.198,-.526],[s*.172,seat-.198,-.526],.008)
      }
      if(trail||retro)alloy.tube(retro?slate:silver,[[s*.098,.826,head],[s*.17,.36,-1.08],[s*.15,.222,-.91],[s*.137,.218,-.703],pivot],.017)
      /** @type {XYZ} */
      const peg=[s*.19,seat+.018-(low?.424:.466),low?-1.017:-.599]
      alloy.rod(slate,pivot,peg,.025)
      mat.cap(leather,peg,add(peg,s*.105,0,0),.016)
      for(let k=0;k<6;k++)alloy.rod(slate,add(peg,s*(.016*k),0,0),add(peg,s*(.016*k+.004),0,0),.017)
    }
  }
  if(!scoot){
    const x=-rw-.014
    finalDrive(g,wheels[0],x-.01,.105,.615)
    cast.rod(iron,[x,r+.133,.03],[x,.534,-.561],.014)
    if(build==='volt')battery()
    else engine()
  }

  function battery(){
    // A sealed battery cradle, finned side covers and a concentric belt drive.
    cast.form(iron,[[-1.11,.529,.091,.068],[-1.045,.51,.164,.242],[-.826,.495,.168,.244],[-.653,.488,.133,.176],[-.562,.472,.008,.021]],.32)
    for(const s of sides){
      /** @type {XYZ} */
      const hub=[s*.148,.438,-.652]
      cast.cap(slate,add(hub,-s*.084,0,0),hub,.153,.153,32)
      alloy.cap(iron,hub,add(hub,s*.02,0,0),.128,.128,32)
      cast.cap(accent,add(hub,s*.021,0,0),add(hub,s*.024,0,0),.092,.092,32)
      cast.cap(iron,add(hub,s*.024,0,0),add(hub,s*.027,0,0),.082,.082,32)
      for(let i=0;i<10;i++){
        const z=-1.015+.022*i
        alloy.rod(i===2?accent:slate,[s*.17,.327,z],[s*.17,.687,z+.067],.006)
      }
      cast.tube(0xff7823,[[s*.09,.708,-.674],[s*.19,.65,-.742],[s*.176,.535,-.703]],.012)
    }
  }

  function engine(){
    const h=trail?.482:low?.379:.425
    /** @type {XYZ} */
    const crank=[0,h,-.776]
    cast.cap(iron,add(crank,-.16,0,0),add(crank,.16,0,0),.167,.174,32)
    for(const s of sides){
      const face=add(crank,s*.158,-.006,s>0?.017:-.052)
      const side=(c,a,b,ra,rb=ra)=>cast.cap(c,add(face,s*a,0,0),add(face,s*b,0,0),ra,rb,28)
      side(slate,-.067,.021,.14,.133)
      side(iron,.021,.045,.117,.108)
      side(retro?slate:0x5b4e41,.045,.053,.106,.099)
      side(iron,.053,.057,.068)
      side(slate,.057,.06,.047)
      const plug=add(face,s*.054,.077,.022)
      thread(plug,add(plug,.011*s,0,0),.012)
      for(let j=0;j<6;j++){
        const z=(j-2.5)*.011
        alloy.rod(silver,add(face,.061*s,-.009,z-.007),add(face,.061*s,.009,z),.0024,.0024,4)
      }
      for(let j=0;j<10;j++){
        const v=add(face,.021*s,.12*sin(j*tau/10),.12*cos(j*tau/10))
        thread(v,add(v,s*.007,0,0),.006)
      }
      alloy.cap(slate,[s*.14,h+.01,-.598],[s*.192,h-.01,-.598],.063,.051)
      mat.tube(ink,[[s*.16,h+.061,-.642],[s*.165,h+.163,-.681],[s*.17,h+.213,-.781],[s*.11,h+.248,-.936]],.012)
      mat.tube(iron,[[s*.16,h+.065,-.812],[s*.203,h+.125,-.887],[s*.205,h+.197,-.996],[s*.187,h+.255,-.996]],.009)
      for(let i=0;i<3;i++)alloy.rod(silver,[s*.181,h+.133+i*.03,-1.028],[s*.195,h+.133+i*.03,-1.028],.005,.005,6)
    }
    if(low){
      for(const angle of [-1,1]){
        /** @type {XYZ} */
        const top=[0,.675,-.82+angle*.196]
        const block=(layer,c,a,b,w)=>layer.rod(c,mix(crank,top,a),mix(crank,top,b),w,w,10)
        block(cast,ink,.23,1,.117)
        for(let k=0;k<10;k++)block(alloy,silver,.325+.057*k,.336+.057*k,.134)
        block(alloy,slate,.88,.97,.137)
        block(alloy,chrome,.97,1,.119)
        for(const s of sides)alloy.rod(silver,[s*.09,h+.051,-.788+angle*.064],add(top,s*.095,-.038,.044),.008)
      }
      alloy.cap(iron,[.087,.543,-.813],[.179,.543,-.813],.102,.092,28)
      alloy.cap(chrome,[.178,.543,-.813],[.186,.543,-.813],.081,.077,28)
    }else{
      cast.form(iron,[[-1.086,h+.133,.139,.083],[-1.026,h+.165,.176,.134],[-.933,h+.183,.172,.142],[-.761,h+.202,.131,.122],[-.706,h+.195,.059,.065]],.4)
      for(const s of sides){
        const x=s*.177
        for(let k=0;k<(classic?9:4);k++){
          const y=h+.094+k*.021
          alloy.rod(classic?silver:slate,[x,y,-1.047],[x,y,-.824],.004,.005,5)
        }
        cast.cap(slate,[x,h+.218,-.932],[x,h+.278,-.953],.046,.047)
      }
      if(!classic){
        cast.form(ink,[[-1.125,h+.253,.19,.107],[-1.071,h+.25,.209,.117],[-1.033,h+.235,.18,.089]],.29)
        for(let i=-18;i<=18;i++)cast.rod(slate,[i*.01,h+.173,-1.128],[i*.01,h+.337,-1.128],.0016,.0015,4)
      }
    }
    const cylinders=low?2:power<4?1:classic||trail||power<7?2:power<10?3:4
    for(let j=0;j<cylinders;j++){
      const x=(j-(cylinders-1)*.5)*.073
      const path=low?[[.106,.598,-1+.394*j],[.172,.545,-1.114+.559*j],[.18,.286,-1.027+.361*j],[.172,.213,-.874+.336*j],[.164,.214,-.49]]:
        [[x,h+.163,-1.016],[x,h+.092,-1.113],[x,h-.039,-1.091],[x,h-.196,-.964],[x*.81,h-.213,-.769],[x*.5,h-.213,-.595]]
      alloy.tube(retro?chrome:bronze,path,low?.032:.023,12,24)
      alloy.cap(slate,path[0],mix(path[0],path[1],.35),.034)
    }
    if(trail||street&&heavy){
      const bottom=trail?.247:.187
      cast.form(trail?silver:iron,[[-1.122,bottom+.136,.094,.007],[-1.051,bottom+.07,.164,.072],[-.868,bottom+.034,.173,.04],[-.553,bottom+.053,.138,.035],[-.49,bottom+.081,.086,.002]],.5)
    }
  }

  // Curved headers enter a tapered silencer with inset outlet and steel bands.
  if(!spec.electric)for(const s of classic||tour?sides:[1]){
    const short=street&&!heavy
    /** @type {XYZ} */
    const tip=[s*(scoot?.191:.228),low?.273:trail?.745:tour?.393:scoot?.388:short?.308:.576,short?-.243:low?.252:.182]
    /** @type {XYZ} */
    const base=[s*.179,trail?.391:low?.212:scoot?.231:.245,short?-.59:-.422]
    if(!scoot)alloy.tube(slate,[[s*.036,trail?.275:.209,-.755],[s*.144,trail?.292:.213,-.578],base],.037)
    else cast.form(iron,[[-.602,.31,.12,.067],[-.266,.312,.131,.126],[.028,.275,.129,.11],[.09,.26,.077,.01]],.61)
    const at=t=>mix(base,tip,t)
    const radius=low?.051:.071
    alloy.turn(retro?chrome:slate,base,tip,[[0,.033],[.16,radius],[.79,radius],[.948,.85*radius],[.99,.803*radius],[1,.71*radius],[.98,.6*radius],[.84,.58*radius]],24)
    if(!retro){
      cast.rod(iron,at(.21),at(.767),radius+.0009,radius+.0009,24)
      for(const [t,c] of [[.827,bronze],[.852,0x585884],[.877,0x43546c],[.902,slate]]){
        alloy.rod(c,at(t),at(t+.025),radius*(1.02-(t-.79)*.95),radius*(.996-(t-.79)*.95),24)
      }
      cast.rod(ink,at(.948),at(.955),.688*radius,.68*radius,24)
    }
    for(const t of [.21,.74])alloy.rod(chrome,at(t),at(t+.026),radius+.002,radius+.002,24)
    if(!short&&!low&&!scoot){
      const bolt=add(at(.245),0,.051,0)
      cast.rod(slate,bolt,[s*.206,seat-.209,-.214],.011)
      thread(add(bolt,s*.028,0,0),add(bolt,s*.06,0,0),.009)
    }
    mat.cap(ink,at(.835),at(.954),radius*.678,radius*.691,24)
    const flame=new T.Mesh(new T.ConeGeometry(.048,1,14),new T.MeshBasicMaterial({color:0xff8521,transparent:true,opacity:.92,toneMapped:false,blending:T.AdditiveBlending,depthWrite:false}))
    flame.userData.origin=new T.Vector3(...tip)
    flame.position.copy(flame.userData.origin)
    flame.rotation.x=1.27
    flame.visible=false
    g.add(flame)
    flames.push(flame)
  }

  // Mudguards follow the wheel arc, including rolled edges and stays.
  function guard(z,r,w,start,end,layer,c){
    layer.grid(c,34,17,(i,j)=>{
      const a=start+(end-start)*i/33,x=sin((j-8)*PI/16)
      return add(radial(x*w,a,r+.038-.047*(1-Math.sqrt(1-x*x))),0,r,z)
    },false)
  }
  const fender=markLink(body,mat)
  guard(-wb,f,.082,retro?.72:.89,2.43,body,white)
  fender('axle')
  guard(0,r,rw+.022,retro?.667:1.497,2.73,low?body:mat,low?white:iron)
  fender('arm')
  for(const s of sides){
    const stay=markLink(cast)
    cast.rod(iron,[s*.102,f+.054,-wb+.021],[s*.076,2*f+.009,-wb+.038],.016,.031,6)
    stay('axle')
    cast.rod(iron,[s*.125,r,-.02],[s*.103,r*1.75,-.164],.009)
    stay('arm')
  }

  const tailZ=street?.103:low?.264:tour||trail?.297:.224
  const tailY=seat+(street?.102:low?-.058:classic?.017:.058)
  const w=scoot?.209:low?.175:.151
  let decal
  if(scoot){
    decal=body.form(white,[[-.715,seat-.126,.002,.004],[-.692,seat-.139,.069,.074],[-.62,seat-.19,.137,.138],[-.472,seat-.193,.192,.161],[-.281,seat-.161,.223,.184],[-.037,seat-.127,.232,.172],[.154,seat-.084,.181,.125],[tailZ,tailY-.067,.096,.051],[tailZ+.004,tailY-.067,.001,.002]],heritage?1:.61,16,2,true)
    body.form(white,[[head-.127,.516,.055,.018],[head-.071,.442,.165,.166],[head+.067,.322,.217,.099],[-.856,.279,.213,.052],[-.518,.29,.201,.061],[-.349,.37,.155,.024]],.5)
    mat.form(ink,[[head-.06,.527,.13,.024],[head+.051,.377,.211,.057],[-.89,.326,.224,.021],[-.57,.331,.215,.027],[-.469,.36,.195,.018]],.4)
  }else{
    mat.form(iron,[[-.804,seat-.048,.134,.067],[-.56,seat-.126,.146,.116],[-.359,seat-.105,.142,.099],[-.077,tailY-.041,.118,.036],[tailZ,tailY-.018,.058,.003]],.68)
    if(!low)body.form(white,[[-.656,seat-.068,.096,.01],[-.476,seat-.077,.139,.038],[-.206,tailY-.065,.172,.047],[tailZ-.06,tailY-.029,.133,.044],[tailZ+.005,tailY,.067,.018],[tailZ+.015,tailY,.012,.001]],classic?.94:.56)
  }

  const upholstery=classic&&power<6?0x4b3026:leather
  const saddle=[[-.753,seat+.019,.051,.001],[-.676,seat-.015,.121,.033],[-.473,seat-.036,w,.036],[-.326,seat-.023,w,.042],[-.222,seat+.006,w*.926,.049],[-.143,tailY+.014,w,.038],[tailZ-.084,tailY+.037,w*.802,.032],[tailZ-.036,tailY+.037,.039,.001]]
  mat.form(upholstery,saddle,.702,16,2,true)
  if(cafe)body.form(white,[[-.172,seat+.036,.071,.028],[-.121,seat+.067,.153,.09],[.035,seat+.065,.148,.087],[.167,seat+.047,.111,.052],[.209,seat+.047,.022,.008]],.92)
  for(const s of sides){
    mat.tube(0x6b6460,saddle.map(([z,y,x,h])=>[s*x*.937,y+h*.57,z]),.0024,5,28)
    if(!street&&!cafe){
      alloy.tube(retro?chrome:slate,[[s*w,tailY-.055,-.199],[s*(w+.039),tailY+.024,-.082],[s*(w+.025),tailY+.059,tailZ-.094],[s*.099,tailY+.028,tailZ-.024]],.01)
    }
    /** @type {XYZ} */
    const end=[s*.102,tailY-.009,tailZ-.028]
    cast.rod(0x840917,[0,tailY-.016,tailZ+.021],end,.019,.021)
    brake.rod(0xff1a26,[0,tailY-.014,tailZ+.034],add(end,s*.024,.006,.006),.009,.007)
    for(let j=0;j<7;j++){
      const t=j/7
      /** @type {XYZ} */
      const pos=[s*(.009+.095*t),tailY-.013+.009*t,tailZ+.043-.055*t]
      brake.rod(0xffbfa0,pos,add(pos,s*.009,.0008,-.0048),.0028,.0025,5)
    }
    cast.rod(ink,[s*.039,tailY-.049,tailZ-.024],[s*.177,tailY-.056,tailZ+.026],.009)
    led.cap(0xff8a15,[s*.154,tailY-.056,tailZ+.026],[s*.197,tailY-.052,tailZ+.028],.013,.009)
    if(bags){
      const x=s*.278
      const box=(start,end,h,w)=>[[-.368,start,.001,.002,x],[-.32,end,w*.72,h*.72,x],[-.241,end,w,h,x],[.136,end,w,h,x],[.224,end,w*.77,h*.78,x],[.26,start,.001,.002,x]]
      mat.form(iron,box(.696,.694,.156,.102),.29)
      body.form(white,box(.797,.822,.054,.106),.34)
      alloy.rod(silver,[x+s*.105,.762,-.241],[x+s*.105,.762,.146],.007)
      for(const z of [-.201,.094]){
        cast.rod(slate,[x,.694,z],[s*.111,tailY-.043,z],.017)
        cast.cap(iron,[x+s*.106,.761,z],[x+s*.113,.761,z],.022,.02,8)
        thread([x+s*.112,.761,z],[x+s*.116,.761,z],.009)
      }
      cast.rod(0xa80b12,[x-s*.061,.722,.238],[x+s*.062,.722,.238],.019)
    }
  }
  mat.rod(ink,[0,tailY-.033,tailZ-.037],[0,tailY-.14,tailZ+.098],.021)
  mat.form(iron,[[tailZ+.066,tailY-.139,.095,.057],[tailZ+.083,tailY-.141,.105,.06],[tailZ+.101,tailY-.141,.101,.058]],.25,16)


  if(!scoot){
    const h=low?.846:trail?.963:.899
    const width=retro?.178:trail?.208:.199+power*.004
    const top=retro?.138:.164
    const start=Math.min(-1.112,head-.025)
    const tank=[[start,h-.009,.037,.036],[start+.041,h+.006,width*.66,top*.67],
      [-1.01,h+.018,width*.991,top],[-.931,h+.014,width,top],
      [-.816,h-.021,width*.85,top*.902],[-.673,h-.067,width*.54,top*.462],
      [-.62,h-.083,.025,.008]]
    const tankSurface=body.form(white,tank,retro?.98:street?.666:.8,20,3,true)
    if(!retro||build)decal=tankSurface
    const capY=h+.02+top
    mat.cap(ink,[0,capY-.004,-.968],[0,capY+.003,-.968],.054,.053,32)
    alloy.cap(silver,[0,capY+.003,-.968],[0,capY+.007,-.968],.049,.047,32)
    cast.cap(iron,[0,capY+.007,-.968],[0,capY+.008,-.968],.032,.032,24)
    alloy.cap(slate,[0,capY+.008,-.968],[0,capY+.011,-.968],.024,.024,8)
    for(let i=0;i<6;i++){
      const x=.041*sin(i*tau/6),z=-.968+.041*cos(i*tau/6)
      thread([x,capY+.007,z],[x,capY+.009,z],.003)
    }
    for(const s of sides){
      if(retro){
        alloy.cap(chrome,[s*(width-.013),h+.014,-.954],[s*(width+.002),h+.014,-.954],.035,.034,28)
        cast.cap(iron,[s*(width+.002),h+.014,-.954],[s*(width+.004),h+.014,-.954],.029,.028,28)
        for(let k=-1;k<=1;k++)alloy.rod(chrome,[s*(width+.005),h-.002,-.946+k*.011],[s*(width+.005),h+.03,-.962+k*.011],.0027)
      }else{
        // Air intake recess, radiator shroud and a separate creased ridge.
        const x=width*s
        mat.form(ink,[[-1.214,h-.048,.008,.016,x*.78],[-1.126,h-.077,.043,.092,x*.89],[-1.048,h-.06,.063,.104,x*.865],[-.861,h-.003,.016,.012,x*.838]],.524)
        body.form(white,[[-1.219,h-.145,.007,.012,x*.767],[-1.17,h-.113,.023,.062,x*.989],[-1.097,h-.092,.032,.1,x*1.044],[-1.014,h-.057,.019,.076,x*1.054],[-.874,h+.009,.017,.018,x*.911],[-.835,h+.027,.002,.003,x*.856]],.596,16)
        cast.tube(slate,[[x*1.098,h-.126,-1.153],[x*1.17,h-.068,-1.087],[x*1.123,h-.039,-1.024],[x*.941,h+.015,-.858]],.0033)
        for(let k=0;k<5;k++)cast.rod(slate,[x*.886,h-.025-k*.014,-1.194],[x*.977,h-.014-k*.014,-1.134],.002)
      }
    }
  }

  // Upper fairings, rally screen and lamp carriers.
  const round=retro||heritage,faired=tour||trail||scoot&&!heritage
  const lampY=round?bar-.12:faired?bar-.093:bar-.165
  const lens=round?nose-.014:faired?-wb-.109:nose-.056
  alloy.rod(iron,add(stem,-.126,-.125,-.043),add(stem,.126,-.125,-.043),.027)
  alloy.rod(iron,add(stem,-.126,0,0),add(stem,.126,0,0),.023)
  if(scoot){
    const front=heritage?-wb+.061:lens+.059
    body.form(white,[[front,bar-.138,.036,.017],[front+.061,.899,.162,.121],[head-.07,.707,.226,.29],[head+.067,.614,.221,.306],[head+.128,.524,.171,.164],[head+.202,.441,.061,.041]],heritage?.822:.52)
    mat.form(iron,[[head+.059,.637,.198,.274],[head+.159,.633,.2,.29],[head+.208,.602,.169,.247],[head+.244,.611,.123,.016]],.498)
  }
  if(round){
    const rr=heritage?.081:low?.106:.098
    /** @type {XYZ} */
    const centre=[0,lampY,lens],at=t=>add(centre,0,0,t)
    for(const s of sides)alloy.rod(slate,[s*.079,lampY,lens+.077],add(stem,s*.09,-.086,-.031),.016)
    cast.turn(iron,at(.165),at(0),[[0,.016],[.24,rr*.74],[.62,rr],[1,rr]],36)
    alloy.turn(chrome,at(.01),at(-.019),[[0,rr],[.27,rr*1.055],[.76,rr*1.056],[1,rr*.93],[1,rr*.806]],40)
    cast.cap(slate,at(0),at(-.018),rr*.91,rr*.903,40)
    led.turn(0xfff1d2,at(-.018),at(-.021),[[0,rr*.855],[1,rr*.842],[1,rr*.757],[0,rr*.737]],48)
    led.cap(0xfff3d8,at(-.018),at(-.024),rr*.326,rr*.326,28)
    alloy.rod(silver,add(at(-.027),-rr*.866,0,0),add(at(-.027),rr*.866,0,0),.008)
    if(cafe||batwing){
      const w=batwing?.348:.178,h=batwing?.225:.139
      body.form(white,[[lens+.012,lampY,.05,.091],[lens+.068,lampY+.035,w*.826,h*.804],[lens+.145,lampY+.072,w,h],[lens+.212,lampY+.091,w*.917,h*.766],[lens+.24,lampY+.117,w*.713,.045]],.74)
      screen.grid(0x4c6177,12,19,(i,j)=>{
        const t=i/11,x=j/9-1
        return [x*w*.8,lampY+h*.68+t*h*1.44-.022*x*x,lens+.035+.188*t+.076*x*x]
      },false)
      alloy.turn(silver,at(.007),at(-.021),[[0,rr*1.1],[.884,rr*1.063],[1,rr*.929]],40)
    }
  }else{
    const y=lampY,w=faired?.221:.129
    if(faired){
      body.form(white,[[lens,y,.067,.027],[lens+.092,y-.011,w*.759,.089],[lens+.193,y+.003,w,.119],[head+.007,y+.026,.199,.095],[head+.091,y+.064,.156,.017]],.67)
      if(!scoot)for(const s of sides){
        body.form(white,[[lens+.122,y-.036,.018,.018,s*.173],[lens+.222,y-.055,.039,.106,s*.205],[head-.018,y-.133,.06,.193,s*.213],[-1.116,.807,.052,.196,s*.21],[-.932,.842,.03,.15,s*.224],[-.78,.886,.003,.005,s*.176]],.573)
        mat.form(iron,[[head-.044,y-.126,.014,.046,s*.262],[-1.184,y-.211,.024,.067,s*.262],[-.988,y-.143,.022,.048,s*.255],[-.905,y-.081,.001,.003,s*.235]],.523)
        alloy.tube(silver,[[s*.129,.334,-.904],[s*.252,.391,-1.072],[s*.284,.65,-1.156],[s*.258,.695,-.97],[s*.224,.547,-.821]],.016)
      }
      const height=trail?.377:tour?.355:maxi?.304:.158
      const windshield=(t,v)=>[v*(.142+.049*sin(t*PI)),y+.022+t*height-.028*v*v,lens+.065+.299*t+.063*v*v]
      screen.grid(0x6d7c90,17,17,(i,j)=>windshield(i/16,j/8-1),false)
      for(const s of sides){
        cast.tube(iron,[windshield(0,s),windshield(.5,s),windshield(1,s)],.004)
        cast.rod(iron,windshield(0,.684*s),windshield(.52,.684*s),.01)
      }
    }else{
      cast.rod(iron,add(stem,0,-.109,-.037),[0,y+.047,lens+.089],.052,.058)
      mat.form(ink,[[lens+.006,y,.025,.047],[lens+.058,y+.019,.111,.127],[lens+.119,y+.047,.146,.108],[head-.053,y+.05,.096,.031]],.61)
      for(const s of sides)body.form(white,[[lens+.045,y-.022,.008,.007,s*.081],[lens+.084,y+.028,.023,.049,s*.117],[lens+.147,y+.096,.03,.069,s*.139],[head-.035,y+.119,.002,.003,s*.099]],.63)
    }
    for(const s of sides){
      const x=w*s
      /** @type {XYZ[]} */
      const eyebrow=[[x*.124,y+.024,lens-.009],[x*.586,y+.071,lens+.018],[x*.886,y+.101,lens+.112]]
      cast.tube(ink,eyebrow,.023)
      led.tube(0xe3f8ff,eyebrow.map(p=>add(p,s*.005,.008,-.019)),.006)
      /** @type {XYZ} */
      const a=[s*(faired?.072:.029),y-.01,lens-.013]
      alloy.cap(slate,add(a,0,0,.09),a,.051,.038,20)
      mat.cap(ink,a,add(a,0,0,-.004),.033,.032,24)
      led.cap(0xf0fbff,add(a,0,0,-.004),add(a,0,0,-.012),.022,.02,24)
    }
  }

  // Instruments, rotating throttle sleeves, bar-end weights and hydraulic lines.
  /** @type {XYZ} */
  const dash=[0,bar+.047,head-.032]
  cast.cap(ink,add(dash,0,-.043,-.022),dash,.092,.094,round?32:8)
  cast.cap(slate,dash,add(dash,0,.005,.003),.084,.084,round?32:8)
  mat.cap(ink,add(dash,0,.005,.003),add(dash,0,.008,.006),.078,.077,round?32:8)
  instruments(g,spec,add(dash,0,.013,.009),-1.045)
  for(const s of sides){
    const control=markLink(alloy,mat,cast,body)
    /** @type {XYZ} */
    const hand=[s*reach,bar,gripZ],end=x=>add(hand,x*s,0,0)
    alloy.tube(retro?chrome:slate,[stem,add(stem,s*.139,.001,0),add(hand,-.151*s,0,-.04),hand],.015)
    mat.cap(leather,end(-.071),end(.058),.021)
    for(let k=0;k<12;k++)mat.rod(iron,end(-.059+k*.0094),end(-.055+k*.0094),.022)
    alloy.cap(slate,end(.058),end(.077),.02,.017)
    mat.cap(iron,end(-.101),end(-.069),.036)
    cast.rod(0xa4141f,add(end(-.091),0,.029,-.009),add(end(-.077),0,.03,-.009),.009)
    const mount=add(end(-.094),0,.004,-.021)
    alloy.tube(silver,[mount,add(mount,.026*s,0,-.043),add(hand,.021*s,-.009,-.067),add(hand,.074*s,-.014,-.059)],.006)
    mat.tube(ink,[mount,add(mount,-.093*s,.029,-.063),add(stem,.103*s,.018,.053),add(stem,.096*s,-.194,.041)],.004)
    /** @type {XYZ} */
    const mirror=[s*(reach+.055),bar+.16,head-.083]
    alloy.tube(retro?chrome:iron,[mount,add(mount,.022*s,.079,-.036),mirror],.009)
    const shape=(x,y,z)=>[[z-.036,y,.012,.006,x],[z-.015,y,.077,.044,x],[z+.004,y,.078,.045,x],[z+.013,y,.073,.041,x]]
    mat.form(iron,shape(...mirror),round?1:.74)
    alloy.form(0x8a9db1,shape(...add(mirror,0,0,.002)).slice(-2).map(([z,y,w,h,x])=>[z,y,w*.928,h*.889,x]),.81)
    alloy.cap(silver,mirror,add(mirror,0,0,.014),.04,.039,18)
    if(trail){
      const x=s*reach
      body.form(white,[[gripZ-.152,bar,.034,.008,x],[gripZ-.133,bar,.108,.052,x],[gripZ-.104,bar,.113,.045,x],[gripZ-.087,bar,.092,.011,x]],.65)
      cast.rod(iron,end(.072),add(end(.072),0,0,-.106),.011)
    }
    control('grip')
    /** @type {XYZ} */
    const turn=[s*(faired?.245:.176),lampY+.045,lens+.148]
    cast.rod(iron,add(stem,s*.093,-.1,-.071),turn,.009)
    led.cap(0xff9011,turn,add(turn,s*.039,0,-.009),.013,.008)
  }
  if(build==='cruiser'){
    for(const s of sides)alloy.tube(chrome,[[s*.136,tailY-.047,-.042],[s*.149,tailY+.061,.149],[s*.103,tailY+.286,.294],[0,tailY+.302,.295]],.012)
    mat.form(ink,[[.193,tailY+.162,.085,.012],[.219,tailY+.177,.133,.072],[.262,tailY+.198,.126,.071],[.277,tailY+.201,.076,.006]],.69)
  }
  if(build==='tourer'||build==='maxi'){
    // Touring trunk on two bolted rails, with wraparound marker light.
    for(const s of sides)alloy.tube(slate,[[s*.113,tailY,.092],[s*.127,tailY+.098,.139],[s*.155,tailY+.114,.362]],.015)
    const trunk=(h,width,r)=>[[.047,h,.046,.018],[.093,h,width*.87,r*.87],[.188,h,width,r],[.325,h,width,r],[.393,h,width*.91,r*.76],[.403,h,.058,.021]]
    mat.form(iron,trunk(tailY+.19,.229,.079),.39)
    body.form(white,trunk(tailY+.291,.232,.041),.5)
    brake.tube(0xff2934,[[-.2,tailY+.22,.367],[-.116,tailY+.22,.404],[.116,tailY+.22,.404],[.2,tailY+.22,.367]],.008)
  }
  for(const s of sides){
    if(build==='expedition'||build==='rally'){
      /** @type {XYZ} */
      const pod=[s*.249,lampY-.13,lens+.11]
      alloy.rod(iron,[s*.117,lampY-.1,lens+.183],pod,.012)
      mat.cap(ink,pod,add(pod,0,0,-.098),.045,.055)
      led.cap(build==='rally'?0xffbe4d:0xeaffff,add(pod,0,0,-.098),add(pod,0,0,-.103),.041)
    }
    if(build==='city'){
      // Thin enamel pinstripes on both leg shields.
      alloy.tube(accent,[[s*.125,.968,-wb+.103],[s*.192,.863,-wb+.203],[s*.216,.623,head+.008],[s*.183,.462,head+.093]],.007)
    }
    if(build==='cafe'||build==='talon'||build==='cruiser'){
      const stripe=[[s*.15,tailY-.039,-.18],[s*.151,tailY-.04,-.094],[s*.14,tailY-.029,.015]]
      if(!low)cast.tube(accent,stripe,.007)
      else cast.rod(accent,[s*.115,tailY+.036,.141],[s*.102,tailY+.288,.278],.009)
    }
  }
  lettering(g,spec,tailY,tailZ,decal,scoot)
  // Attenuate ambient light under the tank and in the frame recesses.
  // This vertex bake works in both the garage and the outdoor panorama.
  for(const part of [cast,mat,alloy]){
    const {vertices,colors}=part
    for(let i=0;i<vertices.length;i+=3){
      const x=abs(vertices[i]),y=vertices[i+1],z=vertices[i+2]
      if(y>seat+.01||z>-.16||z<-1.13||x>.23)continue
      const visibility=.36+.64*Math.min(1,x/.23)**2
      colors[i]*=visibility
      colors[i+1]*=visibility
      colors[i+2]*=visibility
    }
  }
  mat.build(g,.68,.06)
  cast.build(g,.39,.57)
  alloy.build(g,.238,.83)
  body.build(g,.24,.34,paint,'paint')
  screen.build(g,.108,.23,white,'glass')
  led.build(g,0,0,white,'lamp')
  const tail=brake.build(g,0,0,white,'lamp')
  return {g,wheels,flames,tail,fit:{seat,bar,gripZ,reach},rake:(head+wb)/(bar-.038-f)}
}
