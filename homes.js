import * as T from 'three'
import {height} from './data'

// One atlas of local stone, render, doors and window bays. The second,
// lower-resolution atlas lets the sky reflect in the glass only.
export function elevations(random,pixels=2048,wallTile=null){
  function canvas(side){
    const el=document.createElement('canvas')
    el.width=el.height=side
    // This one-off atlas is read back for a seeded grain pass before upload.
    // Keep it on the CPU to avoid an expensive first GPU readback.
    return el.getContext('2d',{willReadFrequently:true})
  }
  const c=canvas(pixels),rough=canvas(512)
  c.scale(pixels/2048,pixels/2048)
  rough.scale(.25,.25)
  const rect=(paint,x,y,w,h)=>{c.fillStyle=paint;c.fillRect(x,y,w,h)}
  function gradient(x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  function stone(kind){
    const colors=['#eedbc1','#f2eee3','#bab6ac','#f6f3e9','#efd4aa','#e3e0d6','#ceaa8c','#d2bea2']
    rect(colors[kind],0,0,256,256)
    if([0,1,2,7].includes(kind)){
      const h=kind===1?16:kind===2?32:256/12
      for(let y=0;y<255;y+=h){
        let x=-random()*41
        while(x<256){
          const w=(.6+random()*.8)*h*2.5
          rect(random()<.5?'#ffffff23':'#54301d1e',x,y,w,h)
          rect('#5e4e4056',x,y,w,1.5)
          rect('#68533b42',x,y,.9,h)
          rect('#ffffff54',x,y+1,w,.85)
          x+=w
        }
      }
    }
    if(kind===3||kind===5){
      // Limewash has broad tonal variation as well as fine aggregate.
      for(let k=0;k<9;k++){
        const x=random()*256,y=random()*256,r=37+random()*65
        const cloud=c.createRadialGradient(x,y,2,x,y,r)
        cloud.addColorStop(0,k%2?'#83674a16':'#fffef52a')
        cloud.addColorStop(1,'#92744b00')
        rect(cloud,x-r,y-r,2*r,2*r)
      }
    }
    for(let j=0;j<36;j++){
      const x=random()*256,dx=random()*4
      rect(gradient(x,0,x,85,'#35221915','#35221900'),x,0,dx,85)
    }
    rect(gradient(0,0,0,62,'#170e114b','#1c18240f','#1c182400'),0,0,256,62)
    rect(gradient(0,236,0,256,'#634b3500','#65463421'),0,236,256,20)
    rect('#725a4c65',0,0,256,3)
    rect('#fffbee88',0,3,256,2)
  }
  function portal(row){
    const frame=row%2?'#ceba96':'#ebe3d7',door=['#563826','#353330','#403938','#352921'][row%4]
    rect('#2a303660',66,37,130,220)
    rect(frame,64,37,128,219)
    rect('#302929',73,46,110,210)
    rect(gradient(78,53,141,254,'#1b2030',door,door,'#1c1814'),78,52,100,204)
    rect('#9c917d',65,29,126,8)
    rect('#dfd7c6',61,27,134,6)
    for(let i=0;i<10;i++)rect('#d8b68522',79+i*10,52,1.5,202)
    if(row%2){
      for(let i=0;i<7;i++)rect('#0909106e',78,64+i*26,100,2)
      rect('#171e25',92,55,12,186)
      rect(gradient(94,56,110,218,'#a58169','#6d8596','#273846'),94,57,8,180)
    }else{
      for(const y of [63,149]){
        rect('#100c0c',87,y,82,78)
        rect('#ac8e6d',89,y+1,78,75)
        rect(door,91,y+4,74,70)
      }
    }
    rect('#ccbd95',158,132,4,45)
    rect('#403a35',202,135,13,21)
    rect('#c0b6a8',203,136,11,19)
    rect('#342d23',205,139,7,6)
    rect('#443e39',205,148,7,2)
  }
  function glazing(style,kind){
    const arched=style===4
    const w=style===2?164:style===3?90:124,x=(256-w)/2
    const h=style===5?193:123,y=style===5?43:57
    const frame=kind%2?'#ebebe2':'#645947'
    rect('#47382a4f',x-9,y-5,w+22,h+22)
    if(arched){
      c.beginPath();c.ellipse(128,y+18,w*.575,56,0,Math.PI,2*Math.PI)
      c.fillStyle='#efe8dc';c.fill()
      c.beginPath();c.ellipse(128,y+18,w*.503,47,0,Math.PI,2*Math.PI)
      c.fillStyle='#253444';c.fill()
      for(let j=1;j<=7;j++){
        c.beginPath();c.moveTo(128,y+18)
        c.lineTo(128+62*Math.cos(j*Math.PI/8),y+18-47*Math.sin(j*Math.PI/8))
        c.strokeStyle='#ccb89c';c.lineWidth=2;c.stroke()
      }
    }
    rect('#ebe1d0',x-8,y-6,w+16,h+16)
    rect('#4a423b',x-3,y-2,w+6,h+6)
    rect('#111727',x,y,w,h)
    rect(gradient(x,y,x+6,y+h,'#2c4057','#88a5b8','#55657a','#28333c','#111e2c'),x+4,y+4,w-8,h-8)
    rough.fillStyle='#383838'
    rough.fillRect(x+4,y+4,w-8,h-8)
    for(let i=0;i<w-22;i+=18){
      const offset=random()*18
      rect('#0c172555',x+6+i,y+h*.5+offset,15,h*.42-offset)
    }
    c.save()
    c.beginPath();c.rect(x+5,y+5,w-10,h-10);c.clip()
    c.transform(1,0,-.32,1,0,0)
    rect('#bfe1ff25',x+79,y,21,h)
    rect('#edf7ff15',x+107,y,6,h)
    c.restore()
    if(style===0||style===4||style===5){
      const cloth=kind===6?'#d5b399':'#dcd4c8'
      for(const s of [-1,1]){
        for(let i=0;i<5;i++){
          const l=x+(s<0?6:w-13)+i*7*-s
          c.globalAlpha=.64
          rect(gradient(l,0,l+7,0,'#706661',cloth,'#908677'),l,y+9,7,h-18)
          c.globalAlpha=1
        }
      }
    }else if(style===1||style===3){
      const hh=style===3?h-7:h*(.29+.14*(kind%4))
      rect(gradient(x,y,x+w,y,'#aea89d','#ddd9cc','#beb8a6'),x+3,y+3,w-6,hh)
      for(let k=3;k<hh;k+=4)rect('#352f2b84',x+3,y+k,w-6,1.3)
      rect('#44413e',x+3,y+hh,w-6,2)
      rect(gradient(0,y+hh,0,y+hh+11,'#0d1823ad','#19202700'),x+3,y+hh+2,w-6,9)
      rough.fillStyle='#eee';rough.fillRect(x+3,y+3,w-6,hh)
    }
    rect('#1317275c',x,y,w,13)
    rect(frame,x+2,y+2,w-4,3)
    rect(frame,126,y+2,4,h-3)
    if(style!==5)rect(frame,x+3,y+28,w-6,3)
    rect('#443d33',x-13,y+h+7,w+26,6)
    rect('#efe8d9',x-15,y+h+4,w+30,5)
    rect(gradient(0,y+h+10,0,y+h+30,'#21160e4d','#21160e00'),x-15,y+h+10,w+30,24)
    if(style!==5)for(const left of [x-10,x+w+7]){
      rect(gradient(left,y+h+10,left,y+h+59,'#6b4d353d','#452d1600'),left,y+h+10,4,49)
    }
  }
  for(let row=0;row<8;row++)for(let tile=0;tile<8;tile++){
    c.save();rough.save()
    c.translate(tile*256,row*256);rough.translate(tile*256,row*256)
    c.beginPath();c.rect(0,0,256,256);c.clip()
    rough.fillStyle='#ebebeb';rough.fillRect(0,0,256,256)
    stone(row)
    if(wallTile&&row===6&&tile===7)wallTile(c)
    if(tile===6)portal(row)
    else if(tile<6)glazing(tile,row)
    c.restore();rough.restore()
  }
  // Fine sand, limestone speckles and rough plaster.
  const data=c.getImageData(0,0,pixels,pixels)
  for(let i=0;i<data.data.length;i+=4){
    const delta=(random()+random()-1)*16
    for(let k=i;k<i+3;k++)data.data[k]+=delta
  }
  c.putImageData(data,0,0)
  const map=new T.CanvasTexture(c.canvas)
  map.anisotropy=8;map.colorSpace=T.SRGBColorSpace
  const roughnessMap=new T.CanvasTexture(rough.canvas)
  // Keep plaster relief and mortar out of the reflective glass. A compact
  // tangent-normal atlas avoids three bump-map reads per fragment in play.
  const n=512,normal=canvas(n),mask=rough.getImageData(0,0,n,n).data
  normal.drawImage(c.canvas,0,0,n,n)
  const base=normal.getImageData(0,0,n,n).data,frame=normal.createImageData(n,n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(x+n*y),a=frame.data
    const edge=x%64===0||x%64===63||y%64===0||y%64===63
    const relief=edge||mask[k]<130?0:.38
    a[k]=128+(relief?(base[k-4]-base[k+4])*relief:0)
    a[k+1]=128+(relief?(base[k+4*n]-base[k-4*n])*relief:0)
    a[k+2]=255;a[k+3]=255
  }
  normal.putImageData(frame,0,0)
  const normalMap=new T.CanvasTexture(normal.canvas)
  return new T.MeshStandardMaterial({map,roughnessMap,normalMap,vertexColors:true,roughness:1})
}

function clean(ring){
  const result=[]
  for(const pt of ring){
    if(!Array.isArray(pt)||!pt.every(Number.isFinite))continue
    const last=result.at(-1)
    if(!last||Math.hypot(pt[0]-last[0],pt[1]-last[1])>.1)result.push(pt)
  }
  if(result.length>1&&Math.hypot(result[0][0]-result.at(-1)[0],result[0][1]-result.at(-1)[1])<.1)result.pop()
  return result
}

// L-shaped buildings may have a vertex average in a courtyard. Pick a
// roof anchor with enough clear area for both the tank and stair enclosure.
function roofAnchor(sides,cx,cz){
  let inside=false
  for(const {x,z,ex,ez,dx,dz,len} of sides){
    if((z>cz)!==(ez>cz)&&cx<x+(cz-z)*(ex-x)/(ez-z))inside=!inside
    const u=Math.max(0,Math.min(len,(cx-x)*dx+(cz-z)*dz))
    if((cx-x-u*dx)**2+(cz-z-u*dz)**2<12.96)return false
  }
  return inside
}

// Sample streets at building scale. Back yards should not all face the road.
function streetDistance(roads){
  const cells=new Map(),key=(x,z)=>x+':'+z
  for(const line of roads)for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],[c,d]=line[i]
    const steps=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/4))
    for(let j=0;j<=steps;j++){
      const x=a+(c-a)*j/steps,z=b+(d-b)*j/steps
      const id=key(Math.floor(x/36),Math.floor(z/36))
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push([x,z])
    }
  }
  return (x,z,dx,dz)=>{
    let nearest=42
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const pts=cells.get(key(Math.floor(x/36)+i,Math.floor(z/36)+j))
      if(pts)for(const [u,v] of pts){
        const xx=u-x,zz=v-z
        if(xx*dx+zz*dz>.5)nearest=Math.min(nearest,Math.sqrt(xx*xx+zz*zz))
      }
    }
    return nearest
  }
}

export function buildHomes(scene,footprints,roads=[]){
  let seed=22493
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const pick=items=>items[Math.floor(random()*items.length)]
  const facades=elevations(random)
  const distance=streetDistance(roads)
  const matte=new T.MeshStandardMaterial({roughness:.72})
  const unit=new T.BoxGeometry(),tank=new T.CylinderGeometry(1,1,1,10),hedge=new T.DodecahedronGeometry(.85)
  const planters=[]
  const detailCells=new Map(),helper=new T.Object3D()
  const walls=new Map(),contact=[],fade=[]
  const cream=0xeee4d2,iron=0x38383c
  for(const path of footprints){
    const ring=clean(path)
    if(ring.length<3)continue
    const shape=ring.map(([x,z])=>new T.Vector2(x,z))
    const area=T.ShapeUtils.area(shape)
    if(Math.abs(area)<3)continue
    if(area<0){ring.reverse();shape.reverse()}
    const n=ring.length
    const cx=ring.reduce((sum,v)=>sum+v[0],0)/n
    const cz=ring.reduce((sum,v)=>sum+v[1],0)/n
    const cellX=Math.floor(cx/56),cellZ=Math.floor(cz/56)
    const key=cellX+':'+cellZ
    if(!detailCells.has(key)){
      detailCells.set(key,{x:56*cellX+28,z:56*cellZ+28,items:[],large:[],tanks:[]})
    }
    const cell=detailCells.get(key)
    const zoneKey=Math.floor(cx/168)+':'+Math.floor(cz/168)
    if(!walls.has(zoneKey))walls.set(zoneKey,{pos:[],rgb:[],uv:[],idx:[]})
    const {pos,rgb,uv,idx}=walls.get(zoneKey)
    const sides=ring.map(([x,z],i)=>{
      const [ex,ez]=ring[(i+1)%n],len=Math.hypot(ex-x,ez-z)
      const dx=(ex-x)/len,dz=(ez-z)/len
      const mx=(x+ex)/2,mz=(z+ez)/2
      const setback=distance(mx,mz,dz,-dx)
      const bays=Math.max(1,Math.round(len/3.42)),size=len/bays
      const edge=Array.from({length:bays+1},(_,j)=>height(x+j*size*dx,z+j*size*dz))
      return {x,z,mx,mz,ex,ez,len,dx,dz,yaw:Math.atan2(-dz,dx),setback,bays,size,edge,
        score:Math.min(len,16)*.85-setback}
    })
    const front=sides.reduce((a,b)=>a.score>=b.score?a:b)
    // One level floor datum per footprint. A separate stepped stone foundation
    // meets the slope without stretching the doors or tilting the roof.
    const datum=Math.max(...sides.flatMap(s=>s.edge))+.04
    const floorHeight=3.17+random()*.23
    const shed=Math.abs(area)<43||Math.abs(area)>730
    const levels=shed?1:pick([1,1,2,2,2,2,3,3])
    const parapet=.44+random()*.43,top=levels*floorHeight,h=top+parapet
    const style=pick([0,0,1,1,1,2,3,3,4,5,5,6,7]),trim=pick([0xeadac8,0xe5e0d4,0xf4edd7,0xe0d7ca,0xc1ad95])
    const finish=pick([0,0,1,2,2,2,4,4])
    const wallTint=.79+.21*random()
    const color=pick([0xdad8cf,0xe2c49b,0xb7bcbe,0x87674d])
    function put(bucket,tone,x,y,z,w,height,depth,yaw=0,tilt=0){
      helper.position.set(x,datum+y,z);helper.scale.set(w,height,depth)
      helper.rotation.set(tilt,yaw,0,'YXZ');helper.updateMatrix()
      bucket.push([helper.matrix.clone(),tone])
    }
    for(const side of sides){
      const {x,z,mx,mz,len,dx,dz,yaw,bays,size,edge:grade}=side
      const main=side===front
      const panel=(start,end,lo,hi,id,shadow=1,sourceHeight=1)=>{
        const p=pos.length/3
        const a=x+dx*start,b=z+dz*start,c=x+dx*end,d=z+dz*end
        pos.push(a,datum+lo,b,a,datum+hi,b,c,datum+hi,d,c,datum+lo,d)
        const tint=wallTint*shadow,dark=tint*(lo<.1?.47:.98)
        rgb.push(dark,dark,dark,tint,tint,tint,tint,tint,tint,dark,dark,dark)
        const l=(id+.012)/8,r=(id+.988)/8,t=1-(style+.012)/8,v=t-.122*sourceHeight
        uv.push(l,v,l,t,r,t,r,v)
        idx.push(p,p+1,p+2,p,p+2,p+3)
      }
      const detail=(tone,u,y,out,w,height,depth,bucket=cell.items)=>{
        put(bucket,tone,mx+dx*u+dz*out,y,mz+dz*u-dx*out,w,height,depth,yaw)
      }
      const ground=(u,out)=>height(mx+dx*u+dz*out,mz+dz*u-dx*out)-datum
      for(let j=0;j<bays;j++){
        const lo=Math.min(grade[j],grade[j+1])-datum-.16
        panel(j*size,(j+1)*size,lo,0,7,.79,Math.min(1,-lo/floorHeight))
        // A short contact strip follows the ground at both edges of each bay.
        const strip=(k,out)=>{
          const u=k*size-len/2
          return [mx+dx*u+dz*out,datum+ground(u,out)+.045,mz+dz*u-dx*out]
        }
        const a=strip(j,0),b=strip(j+1,0),c=strip(j+1,.87),d=strip(j,.87)
        contact.push(...a,...b,...c,...a,...c,...d)
        for(const alpha of [.42,.42,0,.42,0,0])fade.push(.04,.032,.023,alpha)
      }
      const entry=Math.floor((bays-1)*.5)
      const balcony=main&&levels>1&&len>6&&side.setback>4.9
      const balconyW=Math.min(len-.18,size*(bays>4?3:bays>2?2:1))
      const doorU=(entry+.5)*size-len/2
      const ledge=main?cell.large:cell.items
      for(let floor=0;floor<levels;floor++){
        const y=floor*floorHeight
        for(let j=0;j<bays;j++){
          const u=(j+.5)*size-len/2
          const door=main&&floor===0&&j===entry
          const type=door?6:size<2.25||shed&&random()<.62?7:balcony&&floor>0&&j===entry?5:
            random()<.22?pick([3,1,7]):finish
          const shade=balcony&&floor<levels-1&&Math.abs(u)<balconyW*.52?.74:1
          panel(j*size,(j+1)*size,y,y+floorHeight,type,shade)
          if(type<=4){
            const width=size*(type===2?.75:type===3?.47:.60)
            detail(cream,u,y+.867,.061,width,.081,.195)
            if(type!==4)detail(trim,u,y+2.63,.032,width,.105,.14)
          }
          if(type===7&&size>2.2&&random()<.31){
            detail(0xc8c8bd,u,y+2.22,.216,.81,.54,.36)
            detail(0x54585a,u-.12,y+2.22,.404,.4,.38,.018)
          }
        }
        if(floor>0){
          detail(trim,0,y+.02,.047,len+.16,.143,.18,ledge)
          if(balcony){
            const depth=Math.min(1.44,side.setback*.19)
            detail(trim,0,y+.036,depth/2,balconyW,.218,depth,cell.large)
            detail(iron,0,y+1.076,depth-.054,balconyW,.061,.054,cell.large)
            detail(iron,0,y+.258,depth-.054,balconyW,.041,.042)
            const count=Math.ceil(balconyW/.29)
            for(let k=0;k<=count;k++){
              detail(iron,(k/count-.5)*(balconyW-.064),y+.648,depth-.054,.031,.892,.031)
            }
            for(const end of [-1,1]){
              detail(iron,end*(balconyW/2-.035),y+1.072,depth/2,.056,.052,depth)
              for(let j=1;j<=4;j++)detail(iron,end*(balconyW/2-.035),y+.64,depth*j/5,.03,.9,.03)
            }
            if(random()>.34){
              detail(0x9d6241,balconyW*.33,y+.3,depth*.65,.6,.3,.32)
              detail(0x3f5e34,balconyW*.33,y+.52,depth*.65,.68,.26,.36)
            }
          }
        }
      }
      if(main&&size>1.7){
        const w=Math.min(2.35,size*.9)
        // Embed each landing and stair in the grade at its outer corners.
        const run=Math.min(2.47,Math.max(.82,side.setback-3.76))
        const rise=Math.max(.16,.16-ground(doorU,run))
        const count=Math.min(Math.ceil(rise/.17),Math.ceil(run/.24))
        for(let i=0;i<count;i++){
          const out=run*(i+.5)/count,top=.16-i*rise/count
          const bottom=Math.min(top-.12,ground(doorU-w*.51,out)-.12,ground(doorU+w*.51,out)-.12)
          detail(i===0?trim:0xbeb3a3,doorU,(top+bottom)/2,out,w+.04*i,top-bottom,run/count+.012)
        }
        detail(cream,doorU,2.885,.42,w+.31,.16,.94,cell.large)
        for(const s of [-1,1])detail(trim,doorU+s*w*.46,1.52,.17,.16,2.77,.36)
        detail(iron,doorU+.95,2.06,.095,.12,.28,.15)
        detail(0xffd9a1,doorU+.95,2.06,.166,.089,.205,.048)
        if(len>7&&side.setback>4){
          // Planters keep a horizontal lip with a deeper base on the low side.
          const edge=(doorU<0?1:-1)*len*.32
          const width=Math.min(3.8,len*.28)
          const left=ground(edge-width/2,.47),right=ground(edge+width/2,.47)
          const lip=Math.max(left,right)+.445,bottom=Math.min(left,right)-.12
          detail(color,edge,(bottom+lip)/2,.473,width,lip-bottom,.87)
          detail(cream,edge,lip,.473,width+.05,.06,.934)
          detail(0x563d2f,edge,lip+.041,.473,width-.14,.04,.774)
          for(let j=0;j<5;j++){
            const r=.28+random()*.22
            put(planters,pick([0x48552c,0x5a713b,0x3e6339]),
              mx+dx*(edge+(j-2)*width*.178)+dz*.46,lip+.134+r*.25,
              mz+dz*(edge+(j-2)*width*.178)-dx*.46,r*1.35,r,.48,yaw,random()*.4)
          }
        }
      }
      for(let j=0;j<bays;j++)panel(j*size,(j+1)*size,top,h,7,1,parapet/floorHeight)
      detail(trim,0,h,.03,len+.17,.101,.22,ledge)
      detail(color,0,.18,.037,len+.08,.36,.086)
      if(main&&len>5)detail(trim,-len/2+.14,top/2,.063,.255,top,.177,cell.large)
    }
    const base=pos.length/3
    for(const [x,z] of ring){pos.push(x,datum+h-.01,z);rgb.push(.47,.45,.42);uv.push(.962,.941)}
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(shape,[]))idx.push(base+a,base+c,base+b)
    if(!shed&&roofAnchor(sides,cx,cz)){
      const {dx,dz,yaw}=front
      const shade=pick([0x212224,0x343638,0xf3ead6,0x3f4244])
      if(random()<.81){
        // Insulated rooftop storage and an angled solar collector.
        put(cell.tanks,shade,cx,h+.635,cz,.579,1.25,.579)
        put(cell.tanks,shade,cx,h+1.3,cz,.403,.119,.403)
        put(cell.tanks,0x5d605e,cx,h+.28,cz,.589,.058,.589)
        const x=cx-1.39*dx,z=cz-1.39*dz
        put(cell.large,0xc5c2b9,x,h+.513,z,1.193,.135,1.92,yaw,.49)
        put(cell.large,0x19384a,x,h+.591,z,1.11,.058,1.842,yaw,.49)
        put(cell.items,0xc0bfb5,x,h+.626,z,.048,.032,1.826,yaw,.49)
      }
      if(random()<.33){
        // Domestic aerial, thin rails and a mast anchored on the roof.
        const x=cx+dz*1.93,z=cz-dx*1.93
        put(cell.large,iron,x,h+1.49,z,.048,2.98,.048)
        put(cell.items,iron,x,h+2.83,z,1.28,.029,.029,yaw)
        for(let k=-2;k<=2;k++){
          put(cell.items,iron,x+dx*k*.286,h+2.84,z+dz*k*.286,.029,.03,.63-.12*k,yaw)
        }
      }
      if(Math.abs(area)>127&&random()<.4){
        const x=cx+dx*2.22,z=cz+dz*2.22
        put(cell.large,trim,x,h+.855,z,2.7,1.78,2.9,yaw)
        put(cell.large,cream,x,h+1.82,z,2.92,.128,3.1,yaw)
        put(cell.items,iron,x+dz*1.47,h+.884,z-dx*1.47,.91,1.78,.037,yaw)
      }
    }
  }
  for(const {pos,uv,rgb,idx} of walls.values()){
    const core=new T.BufferGeometry()
    core.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    core.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    core.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    core.setIndex(idx);core.computeVertexNormals()
    const mass=new T.Mesh(core,facades)
    mass.castShadow=mass.receiveShadow=true
    scene.add(mass)
  }
  const shade=new T.BufferGeometry()
  shade.setAttribute('position',new T.Float32BufferAttribute(contact,3))
  shade.setAttribute('color',new T.Float32BufferAttribute(fade,4))
  scene.add(new T.Mesh(shade,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})))
  const clusters=[]
  const pots=new T.InstancedMesh(hedge,matte,planters.length)
  pots.receiveShadow=true
  pots.frustumCulled=false
  for(const item of planters)item[1]=new T.Color(item[1])
  scene.add(pots)
  for(const cell of detailCells.values()){
    for(const items of [cell.items,cell.large,cell.tanks]){
      if(!items.length)continue
      const mesh=new T.InstancedMesh(items===cell.tanks?tank:unit,matte,items.length)
      items.forEach(([m,tone],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(tone))})
      mesh.receiveShadow=true
      mesh.castShadow=items!==cell.items
      const dist=items===cell.items?93:169
      clusters.push({x:cell.x,z:cell.z,mesh,dist})
      scene.add(mesh)
    }
  }
  let lastX=Infinity,lastZ=Infinity
  return (time,player)=>{
    if(Math.abs(lastX-player.x)+Math.abs(lastZ-player.z)<6)return
    lastX=player.x;lastZ=player.z
    let active=0
    for(const [m,color] of planters){
      if(Math.abs(m.elements[12]-lastX)>53||Math.abs(m.elements[14]-lastZ)>53)continue
      pots.setMatrixAt(active,m);pots.setColorAt(active++,color)
    }
    pots.count=active;pots.instanceMatrix.needsUpdate=true
    if(active)pots.instanceColor.needsUpdate=true
    for(const {x,z,mesh,dist} of clusters){
      mesh.visible=(player.x-x)**2+(player.z-z)**2<dist*dist
    }
  }
}
