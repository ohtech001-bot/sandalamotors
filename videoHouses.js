import * as T from 'three'
import {districts} from './architecture.js'
import {arch} from './frontage.js'
import {parkedCar} from './parkedCar.js'

// Photographic references are drive-by views, not surveyed addresses. Match
// the chosen side of the street to existing walls and their actual elevations.
const sizes = {
  arch:[8.6,1.65], villa:[7.4,3.8], garage:[7.6,6.6],
  gate:[7.2,3.6], scaffold:[11,1.72], tube:[6.7,3.25]
}
const stone=0xdacfb6, trim=0xeee8da, sill=0xafa894, iron=0x424744, steel=0x899090

function match(site,houses,used,net,habitat,height,fronts) {
  const {x,z,yaw,side,kind}=site
  const [wide,deep]=sizes[kind]
  // yaw here is the travel vector atan2(dx,dz), not the camera rotation.
  const nx=side*Math.cos(yaw),nz=-side*Math.sin(yaw)
  const shoulder=net.project(x,z)?.edge.r??3.5
  let best
  function consider(house,cx,cz,a,b,width,score) {
    if (best && score>=best.score) return
    const rows=Math.ceil(width/.8)
    let depth=deep
    for(let i=0;i<=rows;i++){
      const u=(i/rows-.5)*width
      for(let d=.28;d<=depth+.01;d+=.42){
        const px=cx+b*u+a*d,pz=cz-a*u+b*d
        if(habitat.clearance(px,pz,3)<1.18 || habitat.sanctuary(px,pz,3) ||
          habitat.blocked(px,pz,.16) || fronts.some(f=>{
            const dx=px-f.x,dz=pz-f.z,v=f.nx*dx+f.nz*dz
            return v>-1.5&&v<7&&Math.abs(dx*f.nz-dz*f.nx)<f.width/2+.6
          })){
          depth=d-.42
          break
        }
      }
      if(depth<.68)return
    }
    score+=(deep-depth)*2.1
    if (!best || score<best.score) best={house,x:cx,z:cz,nx:a,nz:b,width,depth,score,
      base:house?.base??height(cx,cz),step:house?.step??3.15,floors:house?.floors??1,kind}
  }
  for(const house of houses){
    if(used.has(house.id))continue
    for(const s of house.sides){
      const a=s.dz,b=-s.dx,facing=a*nx+b*nz
      const walk=(x-s.mx)*nx+(z-s.mz)*nz
      if(facing<.51 || walk<shoulder+.5 || walk>24 || s.length<3.6)continue
      const width=Math.min(wide,s.length-.28)
      const along=(x-s.mx)*b-(z-s.mz)*a
      const margin=(s.length-width)*.5
      const shift=Math.max(-margin,Math.min(margin,along))
      const offset=Math.abs(along-shift)
      if(offset>16)continue
      const score=offset+walk*.55+(1-facing)*9+(wide-width)*.98+
        (kind==='scaffold'?Math.max(0,4-house.floors)*3:0)
      consider(house,s.mx+b*shift,s.mz-a*shift,a,b,width,score)
    }
  }
  // Narrow lots sometimes fit a single-bay carport or a short garden gate.
  // Test the entire depth. Don't attach a floating roof to the road edge.
  if(!best && (kind==='gate'||kind==='garage'||kind==='arch')){
    const garage=kind==='garage'
    const lengths=garage?[6.4,5.6,3.1]:[deep,1.23,.91]
    for(const width of [wide,garage?4.8:4.2,garage?3:2.56])for(const depth of lengths){
      for(let k=0;k<=28;k++){
        const shift=Math.ceil(k/2)*(k%2?1:-1)
        const d=shoulder+depth+1.72
        const old=best
        consider(null,x-d*nx+nz*shift,z-d*nz-nx*shift,nx,nz,width,
          Math.abs(shift)+(wide-width)*1.2+(deep-depth)*2)
        if(best!==old){
          best.depth=Math.min(depth,best.depth)
          if(garage&&best.depth<2.8)best=old
        }
      }
    }
  }
  return best
}

// One batch per primitive per visible property, no per-window scene nodes.
function dress(site,geometry,material,height) {
  const {x,z,nx,nz,width:w,depth:d,base,floors,step,kind}=site
  const group=new T.Group(),temp=new T.Object3D(),parts=new Map(),solids=[]
  group.name='Village frontage · '+kind
  group.position.set(x,base,z)
  group.rotation.y=Math.atan2(nx,nz)
  const ground=(u,v)=>height(x+u*nz+v*nx,z-u*nx+v*nz)-base
  const put=(shape,color,u,y,v,W,H,D,pitch=0,roll=0)=>{
    temp.position.set(u,y,v)
    temp.scale.set(W,H,D)
    temp.rotation.set(pitch,0,roll)
    temp.updateMatrix()
    if(!parts.has(shape))parts.set(shape,[])
    parts.get(shape).push([temp.matrix.clone(),new T.Color(color)])
  }
  const box=(...args)=>put('box',...args)
  const solid=(u,v,W,D,type='wall')=>solids.push({u,v,w:W/2,d:D/2,type})
  const pier=(color,u,v,W,h,D=W,type='wall')=>{
    const foot=ground(u,v)-.18
    box(color,u,(foot+h)*.5,v,W,h-foot,D)
    solid(u,v,W,D,type)
  }
  function wall(v,h,span=w,center=0){
    const foot=Math.min(ground(center-span/2,v),ground(center+span/2,v))-.35
    box(0xada592,center,(h+foot)/2,v,span,h-foot,.25)
    const rows=Math.max(1,Math.ceil((h-foot)/.32)),rise=(h-foot)/rows
    for(let i=0;i<rows;i++){
      const pieces=Math.round(span/.86)+(i%2)
      for(let j=0;j<pieces;j++){
        const c=[stone,0xd1c8b3,0xe2d9c4,0xccc3af][(3*i+j*j+5*j)%4]
        box(c,center+span*((j+.5)/pieces-.5),foot+(i+.5)*rise,v+.135,
          span/pieces-.014,rise-.012,.043+(j%3)*.004)
      }
    }
    box(trim,center,h+.052,v,span+.09,.105,.37)
    solid(center,v,span,.32)
  }
  function arcade(y,span,count) {
    const bay=span/count,r=Math.min(.85,bay*.32),top=y+step*.71
    for(let i=0;i<count;i++){
      const u=bay*(i+.5)-span/2
      // Dark transom behind the moulding, with a closed louvred shutter.
      put('fan',0x635f53,u,top,.155,r,.47,.053)
      put('arch',trim,u,top,.21,r,.47,.17)
      box(sill,u,top-.69,.166,r*2.02,1.41,.12)
      for(let j=0;j<10;j++)box(0xdddace,u,top-.07-.136*j,.235,r*1.93,.121,.045)
      for(const s of [-1,1]){
        box(trim,u+s*r*1.04,top-.707,.247,.13,1.49,.16)
        box(stone,u+s*r*1.04,top-.02,.25,.23,.124,.21)
      }
      box(trim,u,top-1.44,.25,2*r+.37,.135,.32)
      box(trim,u,top-.704,.276,.051,1.35,.054)
      box(trim,u,top+.48,.24,.154,.221,.205)
    }
  }

  if(kind==='lancets'){
    // Street-facing limestone veneer and deep tall glazed reveals seen at
    // 16:24 and 16:27. The streamed mosque already owns its roof and tower.
    const h=step*2,span=w+.18,rows=27
    const bays=w>8?3:w>4?2:1
    box(0xbcb8a9,0,h/2-.23,.214,span,h+.46,.21)
    for(let i=0;i<rows;i++){
      const count=Math.ceil(w/.94)+(i%2)
      for(let j=0;j<count;j++){
        const c=[0xede6d6,0xe7decc,0xe7dfce,0xe9e3d6][(i*3+j*j+j)%4]
        box(c,span*((j+.5)/count-.5),h*(i+.5)/rows,.332,span/count-.012,h/rows-.012,.036)
      }
    }
    box(trim,0,h-.03,.33,span+.07,.13,.23)
    for(const sign of [-1,1])box(trim,sign*(w/2-.058),h/2,.376,.146,h,.126)
    const bay=w/bays
    for(let i=0;i<bays;i++){
      const u=(i+.5-bays/2)*bay
      const wide=bays===3&&i===1
      const r=Math.min(wide?1.38:.86,bay*.395),y=h-2.12,low=h*.365
      // Three nested pointed arches share a profile; the glass is set
      // behind the outer stone arch and a second inner trim ring.
      const pane=(R,H,v,c)=>{
        put('point',c,u,y,v,R,H,.046)
        box(c,u,(low+y)/2,v,2*R,y-low+.01,.046)
      }
      pane(r+.17,1.41,.393,0xb4ae9f)
      pane(r+.11,1.32,.454,0xf7efdf)
      pane(r,1.18,.502,wide?0x53696c:0x829795)
      const frame=0xe0ddd3
      for(const t of [0,.32,.68,1]){
        box(frame,u,low+t*(y-low),.545,2*r,.052,.077)
      }
      const panes=wide?3:2
      for(let j=1;j<panes;j++)box(frame,u-r+j*2*r/panes,(low+y)/2,.551,.058,y-low,.058)
      box(0x647a78,u,1.39,.377,2*r,1.71,.06)
      for(let j=0;j<=panes;j++)box(frame,u-r+j*2*r/panes,1.39,.424,.062,1.74,.066)
      for(const sy of [.52,2.26])box(trim,u,sy,.419,2*r+.21,.092,.188)
      if(w<5){
        const cy=low-.4
        box(stone,u,cy-.44,.61,1.29,.13,.61)
        box(frame,u,cy,.62,1.1,.78,.54)
        put('tube',steel,u-.14,cy,.913,.61,.04,.61,Math.PI/2)
        for(let j=-3;j<=3;j++)box(trim,u-.14,cy+j*.06,.943,.46,.024,.019)
      }
    }
  }else if(kind==='arch'){
    if(site.house)for(let i=0;i<Math.min(floors,3);i++)arcade(i*step,w,Math.max(2,Math.round(w/2.84)))
    const v=d-.21
    wall(v,.94)
    for(let i=-1;i<=1;i++){
      const u=i*(w/2-.21)
      pier(stone,u,v,.37,1.56)
      box(trim,u,1.575,v,.49,.13,.46)
    }
    for(let j=0;j<w/.174;j++)box(iron,-w/2+.09+j*.174,1.28,v,.026,.48,.027)
    box(iron,0,1.52,v,w,.05,.052)
    if(site.house)box(trim,0,step+.04,.24,w,.18,.51)
    else{
      for(const s of [-1,1]){
        const u=s*(w/2-.21)
        pier(stone,u,v,.37,2.08)
        put('arch',trim,s*(w/2-.21)/2,2.06,v,(w-.42)/4,.59,.31)
      }
      pier(stone,0,v,.37,2.08)
    }
  }else if(kind==='villa'||kind==='garage'){
    const villa=kind==='villa'
    const roof=villa?3.13:2.96, pitch=villa?.245:.027
    const l=d/Math.cos(pitch),mid=roof+d*Math.tan(pitch)/2
    box(villa?0x6c3b26:steel,0,mid,d/2,w,.16,l,pitch)
    box(villa?0x77412e:trim,0,roof-.04,d-.052,w,.23,.14)
    const cols=Math.ceil(w/(villa?.198:.44))
    for(let i=0;i<cols;i++){
      const u=w*((i+.5)/cols-.5)
      if(villa)put('tube',[0x9c5133,0xae6747,0xb67652][i%3],u,mid+.075,d/2,.14,l+.08,.14,Math.PI/2+pitch)
      else box(0x777f81,u,mid-.09,d/2,.055,.08,l,pitch)
    }
    for(const s of [-1,1]){
      const u=s*(w/2-.36)
      pier(trim,u,d-.32,villa?.27:.112,roof)
      if(!site.house||d>4) pier(trim,u,.31,.15,roof+.06)
      box(iron,u,mid-.18,d/2,.11,.144,l,pitch)
    }
    if(villa){
      if(floors>1)arcade(step,w*.86,3)
      wall(d-.22,1.48)
      const v=d-.3
      for(let i=0;i<5;i++)box(iron,0,1.66+.089*i,v,w-.65,.025,.028)
      if(floors>1){
        box(iron,0,step+1.11,.51,w*.9,.063,.064)
        for(let i=0;i<w*.9/.144;i++)box(iron,i*.144-w*.45,step+.69,.51,.025,.81,.025)
        box(stone,0,step+.24,.32,w*.94,.14,.73)
      }
    }else if(d>5.25&&w>2.9){
      const u=w>4.5?-w*.19:0,v=d/2
      const grade=-Math.atan((ground(u,v+2)-ground(u,v-2))/4)
      put('car',0xffffff,u,ground(u,v)+.019,v,1,1,1,grade)
      solid(u,v,1.86,4.53,'car')
    }
  }else if(kind==='gate'){
    const v=d-.21
    wall(v,.61)
    for(let i=-1;i<=1;i++){
      const u=i*(w/2-.23)
      pier(stone,u,v,.33,.79)
      box(trim,u,.82,v,.43,.082,.41)
      // Short glass lanterns set on the coping stones.
      put('tube',0xe6dbb5,u,1.04,v,.21,.33,.21)
      for(const h of [.892,1.217])box(iron,u,h,v,.26,.052,.26)
      for(const s of [-1,1])box(iron,u+s*.083,1.04,v+.08,.021,.31,.021)
      put('tube',iron,u,1.285,v,.075,.117,.075)
    }
    for(const s of [-1,1]){
      const u=s*(w/2-.113)
      box(stone,u,.26,v/2,.216,.83,v)
      solid(u,v/2,.216,v)
    }
  }else if(kind==='tube'){
    const v=d-.19,r=Math.min(.31,d*.33),h=step*floors
    const u=-w*.32,offset=d*.43
    wall(v,.67,w*.59,w*.205)
    for(let i=0;i<w*.59/.14;i++)box(steel,-w*.09+i*.14,1.28,v,.097,1.05,.088)
    const count=Math.max(2,Math.ceil((h-1)/.89))
    for(let i=0;i<count;i++){
      const y=1+i*(h-1)/count
      put('chute',0xd4b12b,u,y+.47,offset,r*2,.96,r*2)
      put('tube',0xb18c14,u,y+.92,offset,r*2.02,.063,r*2.02)
    }
    for(const s of [-1,1])box(iron,u+s*r, h/2,offset,.022,h,.022)
    box(steel,u,h,.5*offset,.14,.14,offset+.15)
    pier(0x28375d,u,offset,1.21,1.24,d*.73,'bin')
    box(0x616875,u,1.24,offset,1.25,.094,d*.76)
    box(0x302c27,u,1.295,offset,1.06,.022,d*.69)
  }else if(kind==='scaffold'){
    const h=floors*step+.92,v=d-.13,back=.22
    const count=Math.ceil(w/2.44),bay=(w-.14)/count
    const levels=Math.ceil(h/2.23),rise=h/levels
    for(let i=0;i<=count;i++)for(const depth of [back,v]){
      const u=(i-count/2)*bay
      pier(steel,u,depth,.066,h+.24,.066,'pole')
      box(iron,u,ground(u,depth)+.04,depth,.23,.081,.24)
    }
    for(let i=1;i<=levels;i++){
      const y=i*rise
      box(0x9a805e,0,y-.84,(v+back)/2,w,.105,v-back)
      for(const dy of [0,.54,.93])box(iron,0,y-dy,v,w,.054,.053)
      for(let j=0;j<count;j++){
        const u=(j+.5-count/2)*bay
        box(steel,u,y-rise/2,v+.043,.05,Math.hypot(bay,rise),.052,0,
          (j%2===0?1:-1)*Math.atan(bay/rise))
        box(iron,u-bay/2,y-.92,(v+back)/2,.061,.055,v-back+.2)
      }
    }
  }
  for(const [shape,instances] of parts) {
    const mesh=new T.InstancedMesh(geometry[shape],material[shape]||material.base,instances.length)
    instances.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  return {group,solids,x,z,nx,nz}
}

function westWindows(mosque,height,habitat){
  const ring=mosque.points
  const base=Math.max(...ring.map(([x,z])=>height(x,z)))+.05
  const walls=[]
  for(let i=0;i<ring.length;i++){
    const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length]
    const width=Math.hypot(c-a,d-b)
    if(width<2)continue
    const x=(a+c)/2,z=(b+d)/2
    let nx=(b-d)/width,nz=(c-a)/width
    if((x-mosque.x)*nx+(z-mosque.z)*nz<0){nx=-nx;nz=-nz}
    if(nx>=-.58)continue
    // The south-west corner almost touches the diagonal junction. Trim the
    // overlay here, leaving the original building and its collision intact.
    const clear=u=>habitat.clearance(x+u*nz+.68*nx,z-u*nx+.68*nz,2)>.31
    let left=-width/2,right=width/2
    while(left<right&&!clear(left))left+=.1
    while(right>left&&!clear(right))right-=.1
    if(right-left<2.2)continue
    const shift=(left+right)*.5
    walls.push({x:x+nz*shift,z:z-nx*shift,width:right-left,base,nx,nz,
      kind:'lancets',step:(mosque.height||9.9)*.5,house:mosque})
  }
  return walls
}

export function videoHouses(scene,geo,net,habitat,height,sites,fronts=[]) {
  sites=sites.filter(s=>Object.hasOwn(sizes,s.kind))
  const houses=[],used=new Set(),places=[],root=new T.Group()
  const frontsOnly=fronts.filter(Boolean)
  const nearby=geo.buildings.filter(b=>b.kind==='yes' && !frontsOnly.some(f=>f.building===b.id) &&
    b.points.some(([x,z])=>sites.some(s=>Math.abs(x-s.x)<34&&Math.abs(z-s.z)<34)))
  districts(root,nearby,true,{height,index:habitat,record:h=>houses.push(h)})
  const fan=new T.Shape()
  fan.absarc(0,0,1,0,Math.PI,false)
  fan.closePath()
  const lancet=new T.Shape()
  lancet.moveTo(-1,0)
  lancet.quadraticCurveTo(-.98,.62,0,1)
  lancet.quadraticCurveTo(.98,.62,1,0)
  lancet.closePath()
  const geometry={
    box:new T.BoxGeometry(),arch:arch(),tube:new T.CylinderGeometry(.5,.5,1,10),
    point:new T.ExtrudeGeometry(lancet,{depth:1,bevelEnabled:false,curveSegments:7}).translate(0,0,-.5),
    chute:new T.CylinderGeometry(.5,.39,1,12),fan:new T.ExtrudeGeometry(fan,{depth:1,bevelEnabled:false,curveSegments:6}),
    car:parkedCar(1)
  }
  const material={
    base:new T.MeshStandardMaterial({roughness:.76}),
    car:new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.28})
  }
  const mosque=geo.landmarks.find(l=>l.kind==='mosque'&&l.points?.length&&!l.model)
  function add(plan,second){
    if(plan.house)used.add(plan.house.id)
    const place=dress(plan,geometry,material,height)
    place.group.userData.building=plan.house?.id
    place.group.userData.second=second
    places.push(place)
    root.add(place.group)
  }
  for(const site of sites){
    if(mosque&&site.kind==='arch'&&Math.hypot(site.x-mosque.x,site.z-mosque.z)<24){
      for(const wall of westWindows(mosque,height,habitat))add(wall,site.second)
      continue
    }
    const plan=match(site,houses,used,net,habitat,height,frontsOnly)
    if(plan)add(plan,site.second)
  }
  root.name='Sandala drive · house details'
  scene.add(root)
  function obstacle(x,z,r=.42){
    for(const p of places){
      const a=x-p.x,b=z-p.z
      if(Math.abs(a)>10+r||Math.abs(b)>10+r)continue
      const u=a*p.nz-b*p.nx,v=a*p.nx+b*p.nz
      for(const q of p.solids){
        const du=Math.max(0,Math.abs(u-q.u)-q.w),dv=Math.max(0,Math.abs(v-q.v)-q.d)
        if(du*du+dv*dv<=r*r)return q.type
      }
    }
    return null
  }
  habitat.reservePlanting?.((x,z,r)=>!obstacle(x,z,r))
  return {
    obstacle,blocked:(x,z,r=.42)=>!!obstacle(x,z,r),
    update(x,z){
      for(const p of places)p.group.visible=(x-p.x)**2+(z-p.z)**2<132**2
    },
    dispose(){
      root.removeFromParent()
      for(const p of places)for(const mesh of p.group.children)mesh.dispose()
      for(const g of Object.values(geometry))g.dispose()
      for(const m of Object.values(material))m.dispose()
      places.length=0
    }
  }
}
