// Fictional closed courses. Horizontal station s is measured in metres in
// the direction of travel; positive lane offset is to the rider's right.
const {PI,sin,cos,atan2,hypot,min,max,abs,floor}=Math
const tau=2*PI
const wrap=(v,n)=>v-n*floor(v/n)
const angle=v=>wrap(v+PI,tau)-PI
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))

export const circuits=[
  {name:'حلبة الصقور',en:'Falcon Circuit',surface:'asphalt',difficulty:1,halfWidth:11,
   bends:[[0,-171,68],[178,-169,60],[249,-68,60],[149,17,54],[243,137,42],[0,147,64]]},
  {name:'ممرّ القمّة',en:'Summit Pass',surface:'asphalt',difficulty:2,halfWidth:10,
   bends:[[0,-117,54],[-123,-221,49],[-253,-151,44],[-125,-29,46],[-252,111,51],[-106,143,44],[0,85,48]]},
  {name:'كثبان الشفق',en:'Dune Rally',surface:'sand',difficulty:2,halfWidth:11,jumps:[57,234,736],
   bends:[[0,-179,50],[180,-190,52],[212,-66,53],[117,0,39],[204,129,42],[0,132,43]]},
  {name:'غابة الأرز',en:'Cedar Woods',surface:'dirt',difficulty:3,halfWidth:10,
   bends:[[0,-128,52],[104,-206,43],[187,-107,42],[107,-10,42],[251,63,40],[157,175,44],[47,74,48],[-64,129,39]]},
  {name:'مدينة الليل',en:'Night Skyline',surface:'wet',difficulty:3,halfWidth:10.5,
   bends:[[0,-162,45],[-213,-162,47],[-213,-54,43],[-107,-54,45],[-107,47,44],[-203,47,42],[-203,151,46],[0,151,49]]},
  {name:'وادي الجليد',en:'Glacier Valley',surface:'ice',difficulty:4,halfWidth:11,
   bends:[[0,-105,61],[123,-199,45],[241,-105,48],[143,4,53],[239,145,48],[95,175,48],[0,93,51]]}
]

// Each bend is tangent to its connecting straights. A small symmetric
// smoothing kernel blends curvature at both joins like a transition spiral.
function centerline(bends){
  const n=bends.length
  const turns=bends.map(([x,z,r],i)=>{
    const [px,pz]=bends[(i+n-1)%n],[nx,nz]=bends[(i+1)%n]
    const a=atan2(px-x,pz-z),b=atan2(x-nx,z-nz)
    const turn=angle(b-a),sign=Math.sign(turn),t=r*Math.tan(abs(turn)*.5)
    const X=x+t*sin(a),Z=z+t*cos(a)
    return {x:X,z:Z,a,b,turn,r,sign,len:r*abs(turn),
      endX:x-t*sin(b),endZ:z-t*cos(b)}
  })
  const segments=[]
  let total=0
  for(let i=0;i<n;i++){
    const q=turns[i],p=turns[(i+n-1)%n]
    const d=hypot(q.x-p.endX,q.z-p.endZ)
    if((q.x-p.endX)*sin(q.a)+(q.z-p.endZ)*cos(q.a)>.001)
      throw Error('Course bend radii overlap at '+bends[i])
    segments.push({start:total,x:p.endX,z:p.endZ,a:q.a})
    total+=d
    segments.push({...q,start:total})
    total+=q.len
  }
  const raw=s=>{
    const u=wrap(s+turns.at(-1).endZ,total)
    let i=segments.length-1
    while(i>0&&segments[i].start>u)i--
    const {start,x,z,a,r,sign}=segments[i],d=u-start
    if(!r)return [x-d*sin(a),z-d*cos(a)]
    const k=sign/r,th=a+d*k
    return [x+(cos(th)-cos(a))/k,z+(sin(a)-sin(th))/k]
  }
  const count=Math.ceil(total/.85),ds=total/count
  const points=Array.from({length:count},(_,i)=>{
    let X=0,Z=0,sum=0
    for(let j=-12;j<=12;j++){
      const [x,z]=raw(i*ds+j),w=Math.exp(-j*j/56)
      X+=w*x;Z+=w*z;sum+=w
    }
    return {x:X/sum,z:Z/sum,s:0,dx:0,dz:0,len:0,a:0,da:0,k:0}
  })
  let length=0
  points.forEach((p,i)=>{
    const q=points[(i+1)%count],b=points[(i+count-1)%count]
    p.s=length
    p.dx=q.x-p.x;p.dz=q.z-p.z;p.len=hypot(p.dx,p.dz)
    p.a=atan2(b.x-q.x,b.z-q.z)
    length+=p.len
  })
  points.forEach((p,i)=>{
    const q=points[(i+1)%count],b=points[(i+count-1)%count]
    p.da=angle(q.a-p.a)
    p.k=angle(q.a-b.a)/(b.len+p.len)
  })
  return {points,count,length}
}

const cache=new Map()
// Keep the paddock straight. For distance events the other sections receive
// repeatable changes in radius and reach. Retries retain the same layout.
export function circuit(id,edition=0){
  const key=id+':'+edition
  if(cache.has(key))return cache.get(key)
  const spec=circuits[id]
  if(!spec)throw RangeError('Unknown circuit '+id)
  let bends=spec.bends
  if(edition){
    const sign=edition%2===0?-1:1
    bends=bends.map(([x,z,r],i)=>{
      const stretch=1.095+.036*sin(i*.94+edition*.86)
      return [x*stretch*sign,z*(1.075+.028*cos(i+edition)),r*(.995+.047*sin(edition+i*.6))]
    })
  }
  const {points,count,length}=centerline(bends)
  // Keep take-off and landing on straights, also on longer distance layouts.
  const jumps=(spec.jumps||[]).map(s=>edition?s*length/950:s)
  const terrain=(x,z)=>{
    switch(id){
      case 1:return 12-10*cos(z/88)+6*sin(x/71)
      case 2:return 2*sin(z/42)-1.6*cos(x/61)
      case 3:return 3*sin(x/47)+4*cos(z/65)
      case 5:return 5*sin((x+z)/88)+4*cos(z/60)
      default:return 0
    }
  }
  function height(x,z,u){
    let y=terrain(x,z)
    for(const crest of jumps){
      const d=u-crest
      if(d> -18&&d<24){
        const t=d/(d<0?18:24)
        y+=1.12*(1+cos(t*PI))
      }
    }
    return y
  }
  function sample(u){
    let i=min(count-1,floor(u*count/length))
    while(i>0&&points[i].s>u)i--
    while(i<count-1&&points[i+1].s<=u)i++
    return i
  }
  function at(s,offset=0){
    const u=wrap(s,length),i=sample(u),p=points[i],q=points[(i+1)%count]
    const f=(u-p.s)/p.len,a=p.a+p.da*f
    const x=p.x+p.dx*f+offset*cos(a),z=p.z+p.dz*f-offset*sin(a)
    return {x,y:height(x,z,u),z,a,curvature:p.k+f*(q.k-p.k)}
  }
  function project(x,z,hintDistance){
    let best=Infinity,u=0
    function range(mid,r){
      for(let j=mid-r;j<=mid+r;j++){
        const p=points[(j+count)%count],dx=x-p.x,dz=z-p.z
        const f=clamp((p.dx*dx+p.dz*dz)/(p.len*p.len),0,1)
        const d=(p.dx*f-dx)**2+(p.dz*f-dz)**2
        if(d<best){best=d;u=p.s+p.len*f}
      }
    }
    if(Number.isFinite(hintDistance))range(sample(wrap(hintDistance,length)),21)
    if(best>14**2){
      let k=0,dMin=Infinity
      for(let i=0;i<count;i+=12){
        const p=points[i],d=(p.x-x)**2+(p.z-z)**2
        if(d<dMin){k=i;dMin=d}
      }
      range(k,16)
    }
    if(u>=length)u=0
    const p=at(u)
    const offset=(x-p.x)*cos(p.a)-(z-p.z)*sin(p.a)
    // Correct the small chord projection error on the inside/outside of bends.
    const ds=(-(x-p.x)*sin(p.a)-(z-p.z)*cos(p.a))/max(.25,1+offset*p.curvature)
    const s=wrap(u+ds,length),q=at(s)
    return {...q,s,offset:(x-q.x)*cos(q.a)-(z-q.z)*sin(q.a)}
  }
  const track={...spec,id,edition,length,jumps,at,project,terrain}
  cache.set(key,track)
  return track
}
