import * as T from 'three'
import {sites,height as ground} from './data'
import {byRoad,village} from './streets'

// All the streets share a grid, in metres. The central avenue leads north (−Z).
const { sin, cos, PI } = Math
const half = PI / 2
const white = 0xeee9da, jet = 0x172330, steel = 0x455768, gold = 0xbf8b47
const cobalt = 0x1546c9, glass = 0x34516b, black = 0x121921
const tmp = new T.Object3D()
function matrix(x,y,z,w,h,d,yaw=0,rx=0,rz=0){
  tmp.position.set(x,y,z)
  tmp.scale.set(w,h,d)
  tmp.rotation.set(rx,yaw,rz,'YXZ')
  tmp.updateMatrix()
  return tmp.matrix.clone()
}
function canvasMap(width,height,draw,repeat=true){
  const canvas=document.createElement('canvas')
  canvas.width=width; canvas.height=height
  draw(canvas.getContext('2d'),width,height)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  if(repeat) map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  return map
}

function roadTexture(rand,junction=false){
  // Aggregate, tar seams, dusty curbs and darker wheel paths. Painting the lane
  // lines into the map keeps them crisp all the way to the horizon with mipmaps.
  return canvasMap(1024,1024,(c,w,h)=>{
    const raw=c.createImageData(w,h),data=raw.data
    for(let i=0;i<data.length;i+=4){
      const shade=66+(rand()+rand()-1)*48
      data[i]=shade*.92; data[i+1]=shade*.98; data[i+2]=shade*1.1; data[i+3]=255
    }
    c.putImageData(raw,0,0)
    for(let i=0;i<6400;i++){
      c.fillStyle=rand()<.5?'#0907140e':'#ffdeba09'
      c.fillRect(rand()*w,rand()*h,rand()*12+1,rand()*18+1)
    }
    for(let i=0;i<11;i++){
      let x=rand()*w,y=rand()*h
      c.beginPath(); c.moveTo(x,y)
      for(let j=0;j<8;j++){
        x+=rand()*32-16;y+=rand()*13
        c.lineTo(x,y)
      }
      c.strokeStyle='#1817275c';c.lineWidth=1+rand()*1.8;c.stroke()
    }
    if(junction)return
    for(const s of [-1,1]){
      for(const offset of [56,135,248,324,420]){
        const x=512+s*offset
        const g=c.createLinearGradient(x-38,0,x+38,0)
        g.addColorStop(0,'#04091600');g.addColorStop(.5,'#0f142738');g.addColorStop(1,'#04091600')
        c.fillStyle=g;c.fillRect(x-38,0,76,h)
      }
      c.fillStyle='#e8a438'
      c.fillRect(508+s*10,0,7,h)
      c.fillStyle='#e5e4da'
      c.fillRect(508+s*208,96,8,340)
      c.fillRect(508+s*208,608,8,340)
      c.fillRect(508+s*385,0,8,h)
      c.fillStyle='#1317297a'
      c.fillRect(512+s*471,0,3,h)
      const g=c.createLinearGradient(512+s*419,0,512+s*512,0)
      g.addColorStop(0,'#e2c8ac00');g.addColorStop(.72,'#e2c8ac30');g.addColorStop(1,'#09081399')
      c.fillStyle=g;c.fillRect(s===1?931:0,0,93,h)
    }
    for(let i=0;i<38000;i++){
      c.fillStyle='#47414138'
      c.fillRect(rand()*w,rand()*h,rand()*2,rand()*7)
    }
  })
}

function palmGeometry(){
  const g=new T.PlaneGeometry(1,1,2,5)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const t=p.getY(i)+.5,v=p.getX(i)
    p.setXYZ(i,v*(.88+.26*sin(t*PI)),.86*t-.97*t*t-Math.abs(v)*.105,t)
  }
  g.computeVertexNormals()
  return g
}

function carBody(){
  // Each cross-section follows the contours of the rocker, fender and bonnet.
  const verts=[],indices=[]
  const sections=[[-2.22,.81,.60],[-1.92,.92,.78],[-1.23,.96,.84],[-.85,.935,.88],
    [.72,.94,.87],[1.54,.95,.9],[2.05,.88,.86],[2.2,.8,.68]]
  for(const [z,w,h] of sections){
    const n=verts.length/3
    for(const [a,b] of [[0,.17],[.86,.17],[.99,.28],[1,h-.17],[.96,h-.06],[.84,h],[0,h+.04],
      [-.84,h],[-.96,h-.06],[-1,h-.17],[-.99,.28],[-.86,.17]]){
      verts.push(a*w,b,z)
    }
    for(let i=0;i<12;i++){
      const j=(i+1)%12
      if(n!==0)indices.push(n+i-12,n+j-12,n+i,n+i,n+j-12,n+j)
      if(n===0)indices.push(0,j,i)
      if(n===84)indices.push(n,n+i,n+j)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function buildCity(scene,blocks,bike){
  let seed=347
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const pick=arr=>arr[Math.floor(rand()*arr.length)]
  const matte=new T.MeshStandardMaterial({roughness:.86})
  const glossy=new T.MeshStandardMaterial({roughness:.25,metalness:.22})
  const lit=new T.MeshBasicMaterial()
  const darkGlass=new T.MeshStandardMaterial({transparent:true,opacity:.26,roughness:.15,metalness:.09,depthWrite:false})
  const cube=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(1,1,1,8)
  const oval=new T.SphereGeometry(1,8,5),panel=new T.PlaneGeometry()
  const displayBikes=[]
  const groups=new Map()
  let base=new T.Matrix4()
  function local(x,y,z,yaw,fn){
    const origin=base
    base=origin.clone().multiply(matrix(x,y,z,1,1,1,yaw))
    fn()
    base=origin
  }
  // Collect transforms by geometry and material so repeated details can be instanced.
  function put(geometry,material,color,...args){
    const key=geometry.id+'-'+material.id
    if(!groups.has(key))groups.set(key,{geometry,material,items:[]})
    groups.get(key).items.push({mat:matrix(...args).premultiply(base),color})
  }
  const box=(color,...a)=>put(cube,matte,color,...a)
  const trim=(color,...a)=>put(cube,glossy,color,...a)
  const glow=(color,...a)=>put(cube,lit,color,...a)
  const pole=(color,...a)=>put(cylinder,matte,color,...a)
  const ball=(color,...a)=>put(oval,matte,color,...a)
  function obstacle(x,z,w,d){
    blocks.push({x,z,w:w/2+.33,d:d/2+.33})
  }
  const standard=map=>new T.MeshStandardMaterial({map})
  const asphalt=standard(roadTexture(rand,true))
  asphalt.bumpMap=asphalt.map
  asphalt.bumpScale=.006
  asphalt.roughness=.83
  const pavement=standard(canvasMap(256,256,c=>{
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const value=168+rand()*18
      c.fillStyle='#5b5552';c.fillRect(i*64,j*64,64,64)
      c.fillStyle='rgb('+value+','+(value-6)+','+(value-10)+')'
      c.fillRect(i*64,j*64,63,63)
      c.fillStyle='#fff7da80';c.fillRect(i*64,j*64,63,1)
    }
    for(let i=0;i<5500;i++){
      c.fillStyle='#63544d26';c.fillRect(rand()*256,rand()*256,1,1)
    }
  }))
  const windows=standard(canvasMap(512,128,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#233246');sky.addColorStop(.21,'#638095')
    sky.addColorStop(.66,'#c79778');sky.addColorStop(1,'#283645')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    for(let i=0;i<10;i++){
      const roof=19+38*(sin(i*31)+1)/2
      c.fillStyle='#152635aa';c.fillRect(i*54,roof,48,110-roof)
      c.fillStyle='#6685a088'
      for(let y=roof+4;y<104;y+=9)c.fillRect(i*54+3,y,42,4)
    }
    c.fillStyle='#000b1880';c.fillRect(0,0,w,17);c.fillRect(0,117,w,11)
    for(let i=0;i<16;i++){
      c.fillStyle='#e1efef72';c.fillRect(i*32,0,1,128)
      c.fillStyle='#19212f';c.fillRect(i*32+1,0,2,128)
    }
  }))
  windows.roughness=.21
  const contactShade=new T.MeshBasicMaterial({
    map:canvasMap(64,128,(c,w,h)=>{
      c.scale(1,2)
      const shadow=c.createRadialGradient(32,32,0,32,32,32)
      shadow.addColorStop(0,'#0d0f19da');shadow.addColorStop(.69,'#0d0f19c8')
      shadow.addColorStop(1,'#0d0f1900');c.fillStyle=shadow;c.fillRect(0,0,w,h)
    },false),
    transparent:true,depthWrite:false
  })
  const bodyShape=carBody()
  const leaf=palmGeometry()
  const leafMap=canvasMap(128,512,(c,w,h)=>{
    c.fillStyle='#b8c980'
    c.fillRect(62,0,4,h)
    for(let t=.004;t<.98;t+=.015){
      const y=t*h
      for(const side of [-1,1]){
        const x=64+side*(44+rand()*18)*Math.pow(sin(t*PI),.65)
        c.beginPath()
        c.moveTo(64,y);c.lineTo(x,y-22-rand()*26);c.lineTo((x+64)/2,y-6);c.lineTo(64,y+9)
        c.fillStyle=pick(['#a1b452','#7f9a44','#799345','#5d7232','#a2b05f'])
        c.fill()
      }
    }
  },false)
  const foliage=new T.MeshStandardMaterial({map:leafMap,alphaTest:.34,side:T.DoubleSide,roughness:.88})
  function palm(x,z,scale=1){
    const height=(5+rand()*2.9)*scale
    pole(0x70523e,x,height*.5,z,.17*scale,height,.17*scale)
    pole(0x5d4b3e,x,.47,z,.21*scale,.76,.21*scale)
    ball(0x66452d,x,height-.48,z,.39*scale,.8,.39*scale)
    const phase=rand()*6
    for(let i=0;i<12;i++){
      const a=i*2.39996+phase
      const size=(2.72+rand()*.65)*scale
      put(leaf,foliage,i<5?0x748759:0xf0e3ab,x,height,z,.98*scale,size,size,a,.65-i*.139)
    }
  }

  // Sign lettering uses the same local Arabic typeface as the menus. A texture
  // atlas keeps different shop names and street signs in a single draw.
  const signs=[],entries=new Map()
  function sign(title,caption,bg,fg,x,y,z,width,height,yaw=0){
    const key=title+bg
    if(!entries.has(key))entries.set(key,{title,caption,bg,fg,id:entries.size})
    const m=matrix(x,y,z,width,height,1,yaw).premultiply(base)
    signs.push({m,id:entries.get(key).id})
  }
  function finishSigns(){
    const columns=4,rows=Math.ceil(entries.size/columns)
    const map=canvasMap(columns*512,rows*128,c=>{
      entries.forEach(({title,caption,bg,fg,id})=>{
        const x=(id%columns)*512,y=Math.floor(id/columns)*128
        c.fillStyle=bg;c.fillRect(x,y,512,128)
        c.fillStyle=fg;c.textAlign='center'
        c.font='900 '+(caption?61:76)+'px Cairo, Arial'
        c.fillText(title,x+256,y+(caption?67:87),464)
        if(caption){
          c.font='bold 32px Arial'
          c.fillText(caption,x+256,y+106,462)
        }
      })
    },false)
    const vertices=[],uv=[],indices=[]
    const corner=new T.Vector3()
    signs.forEach(({m,id})=>{
      const n=vertices.length/3
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        corner.set(u-.5,v-.5,0).applyMatrix4(m)
        vertices.push(...corner.toArray())
        uv.push(((id%columns)+.005+u*.99)/columns,1-(Math.floor(id/columns)+.99-v*.98)/rows)
      }
      indices.push(n,n+1,n+2,n,n+2,n+3)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
    scene.add(new T.Mesh(g,new T.MeshBasicMaterial({map})))
  }

  function streetLamp(x,z,yaw){
    local(x,0,z,yaw,()=>{
      pole(steel,0,3.84,0,.087,7.68,.087)
      pole(steel,0,.72,0,.15,1.35,.15)
      box(steel,1.22,7.9,0,2.65,.074,.1,0,0,.21)
      trim(jet,2.84,8.15,0,1.28,.14,.52)
      glow(0xffedc1,2.84,8.07,0,.96,.03,.42)
    })
  }
  function sedan(x,z,yaw){
    const paint=pick([0xc4cfd3,0x222a37,0x8c2534,0x39486c,0x237c85,0xf2eeea])
    local(x,.09,z,yaw,()=>{
      put(panel,contactShade,0xffffff,0,.018,0,3.1,6.25,1,0,-half)
      put(bodyShape,glossy,paint,0,0,0,1,1,1)
      trim(glass,0,1.07,.19,1.56,.47,1.87)
      trim(glass,0,1.07,-.92,1.56,.06,.92,0,-.62)
      trim(glass,0,1.08,1.25,1.56,.068,.76,0,.72)
      trim(paint,0,1.33,.15,1.66,.092,1.89)
      trim(jet,0,.45,-2.21,1.46,.26,.04)
      trim(steel,0,.54,-2.234,1.43,.031,.019)
      trim(white,0,.41,-2.24,.53,.111,.017)
      box(white,0,.47,2.21,.56,.145,.02)
      for(let s of [-1,1]){
        trim(jet,s*.944,.26,.03,.04,.074,2.17)
        trim(paint,s*.793,1.04,-.92,.057,.86,.054,0,.942)
        trim(jet,s*.797,1.078,.25,.044,.5,.078)
        trim(paint,s*.793,1.08,1.24,.091,.76,.078,0,-.74)
        trim(paint,s*.935,.973,-.64,.242,.11,.19)
        glow(0xfaece0,s*.61,.63,-2.185,.424,.101,.086,s*-.28)
        glow(0xbd2532,s*.619,.72,2.158,.43,.113,.084,s*.34)
        for(let i of [-1,1]){
          trim(steel,s*.944,.773,i*.673,.036,.041,.18)
          pole(black,s*.91,.345,i*1.37,.337,.207,.337,0,0,half)
          put(cylinder,glossy,0x9ea7b1,s*1.018,.345,i*1.37,.229,.02,.229,0,0,half)
          pole(steel,s*1.032,.345,i*1.37,.192,.012,.192,0,0,half)
          for(let j=0;j<3;j++)trim(0xa7b5bf,s*1.043,.345,i*1.37,.013,.405,.047,0,j*PI/3)
        }
      }
    })
    obstacle(x,z,yaw===0||yaw===PI?2:4.45,yaw===0||yaw===PI?4.45:2)
  }

  function mosque(x,z){
    // Sandala's prayer hall, based on the 2020 street view of the mosque
    // (Palestine Remembered, Sandala 117350) and Sandela-m.jpg on Commons.
    // All textures are drawn locally. Dimensions and orientation are estimates.
    const cream=0xf8eed7,frame=0xc6b99e,bronze=0x766347,green=0x16744e
    let seed=15327
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    const stone=standard(canvasMap(512,512,(c,w,h)=>{
      c.fillStyle='#998c7b';c.fillRect(0,0,w,h)
      for(let i=0;i<16;i++)for(let j=-1;j<8;j++){
        const X=j*64+(i%2)*32,Y=i*32,v=212+random()*31
        c.fillStyle='rgb('+v+','+(v-10)+','+(v-27)+')'
        c.fillRect(X+1,Y+1,63,31)
        c.fillStyle='#fff9e3';c.fillRect(X+1,Y+1,63,1.75)
        c.fillStyle='#6555433a';c.fillRect(X+1,Y+29,63,3)
        for(let k=0;k<150;k++){
          c.fillStyle=random()>.5?'#fffaee61':'#785f4934'
          c.fillRect(X+random()*60,Y+1+random()*29,2+random()*3,.5+random()*1.3)
        }
      }
    }))
    stone.roughness=.89
    const wall=new T.BoxGeometry()
    const drum=new T.CylinderGeometry(1,1,1,40)
    for(const [geometry,n,m] of [[wall,4,2],[drum,2,3]]){
      const tex=geometry.attributes.uv
      for(let i=0;i<tex.count;i++)tex.setXY(i,tex.getX(i)*n,tex.getY(i)*m)
    }
    const round=new T.CylinderGeometry(1,1,1,40)
    const cap=new T.SphereGeometry(1,40,20,0,2*PI,0,half)
    const arch=new T.Shape()
    arch.moveTo(-.5,0)
    arch.quadraticCurveTo(-.46,.62,0,1)
    arch.quadraticCurveTo(.46,.62,.5,0)
    arch.closePath()
    const point=new T.ShapeGeometry(arch,8)
    const crescent=new T.TorusGeometry(.29,.046,8,36,PI*1.52)
    const band=(c,x,y,z,r,h)=>put(round,matte,c,x,y,z,r,h,r)
    function finial(x,y,z,s){
      pole(bronze,x,y+.59*s,z,.036*s,1.23*s,.036*s)
      for(const [h,r] of [[.23,.18],[.65,.108],[.97,.071]])ball(bronze,x,y+h*s,z,r*s,.11*s,r*s)
      for(const yaw of [0,half])put(crescent,glossy,bronze,x,y+1.46*s,z,s,s,s,yaw,0,PI*.74)
    }
    function lancet(x,y,z,w,h){
      const rise=w*.49,H=h-rise
      for(const [color,depth,margin] of [[0xeddfc4,0,.21],[0x97836b,.022,.129],[cream,.035,.078],[0x1d4a40,.049,0]]){
        const Z=z+depth
        box(color,x,y+H*.5,Z,w+margin*2,H,.011)
        put(point,matte,color,x,y+H,Z,w+margin*2,rise+margin,.018)
      }
      trim(0x255448,x,y+H*.65,z+.061,w,H*.65,.015)
      trim(frame,x,y+H*.5,z+.08,.042,H,.05)
      for(const f of [0,.39,.69,1])trim(frame,x,y+f*H,z+.08,w,.053,.04)
      box(cream,x,y-.06,z+.017,w+.39,.1,.35)
    }
    function dome(x,z,r){
      band(cream,x,10.23,z,r+.12,.65)
      band(0x0d4f37,x,10.55,z,r+.18,.18)
      put(cap,matte,green,x,10.59,z,r,r*1.07,r)
      finial(x,10.59+r*1.07,z,r>2?1:.72)
    }
    local(x,0,z,-half,()=>{
      put(wall,stone,0xffffff,0,4.91,0,19.7,9.82,19.7)
      box(0xd6c6ab,0,9.87,0,19.91,.13,19.91)
      box(cream,0,9.96,0,20.04,.088,20.04)
      for(let side=0;side<4;side++)local(0,0,0,side*half,()=>{
        for(const dx of [-9.66,-6.6,-3.3,0,3.3,6.6,9.66]){
          box(0xe1d3b9,dx,4.96,9.914,.36,9.76,.17)
        }
        for(let i=0;i<6;i++){
          const X=(i-2.5)*3.29,W=[1.32,2.18,1.32,2.18,1.32,1.32][i]
          lancet(X,3.82,9.877,W,4.98)
          if((side===0||side===2)&&i===3){
            box(0x473d32,X,1.32,9.91,2.06,2.6,.09)
            for(const dx of [-.486,.486]){
              trim(0x805439,X+dx,1.34,9.98,.94,2.39,.1)
              trim(0x214536,X+dx,1.83,10.04,.69,1.11,.045)
              trim(gold,X+dx*.46,1.09,10.093,.05,.32,.1)
            }
            box(cream,X,3.01,10.02,2.96,.76,.48)
            sign('مسجد صندلة','','#e8ddc2','#473d30',X,3.025,10.28,2.48,.61)
            box(frame,X,.113,10.16,2.97,.22,.97)
          }else{
            box(0x265143,X,1.31,9.91,W,1.41,.08)
            for(const dx of [-.5,0,.5])trim(frame,X+dx*W,1.31,9.97,.064,1.46,.05)
            box(cream,X,.57,9.96,W+.24,.1,.23)
          }
        }
        if(side===0||side===3)for(const X of [-8.28,-1.57,4.95]){
          box(0xbcbaa9,X,3.07,10.12,1.02,.74,.45)
          pole(0x5b635e,X+.08,3.07,10.367,.292,.058,.292,0,half)
          for(let j=-3;j<=3;j++)trim(0xbabcb4,X+.08,3.07+.071*j,10.402,.515,.032,.034)
        }
      })
      dome(.73,-.93,4.28)
      for(const px of [-7.1,7.1])dome(px,6.66,1.59)
      dome(-6.3,-6.46,1.44)
      // Single stone shaft, corbelled balcony, open lantern and loudspeakers.
      local(7.46,0,-6.83,0,()=>{
        put(drum,stone,0xffffff,0,14.44,0,1.36,9.35,1.36)
        for(const [y,r,h] of [[19,1.5,.23],[19.22,1.65,.21],[19.43,1.83,.19],[19.64,1.96,.23],[19.83,2.08,.15],[20.68,2.07,.105],[22.79,1.48,.26],[22.98,1.59,.15],[23.22,1.14,.42]]){
          band(cream,0,y,0,r,h)
        }
        band(0x2a473b,0,21.28,0,.938,2.9)
        for(let j=0;j<8;j++)local(0,0,0,j*PI/4,()=>{
          pole(cream,.45,21.31,1,.118,2.85,.118)
          put(point,matte,0x315846,0,22.18,1.015,.74,.48,.01)
          box(cream,.37,20.23,1.894,.57,.8,.134)
          if(j%2===0){
            box(steel,0,21.3,1.24,.15,.13,.74)
            pole(0xa2a9a6,0,21.25,1.66,.23,.42,.23,0,half+.17)
            pole(0x303a3e,0,21.213,1.87,.176,.024,.176,0,half+.17)
          }
          if(j%2)box(0x4b473b,0,13+j*.66,1.36,.13,1.12,.025)
        })
        put(cap,matte,cream,0,23.43,0,1.12,1.38,1.12)
        finial(0,24.81,0,.8)
      })
    })
  }
  function glassDoors(x,z,width,height,stripe){
    local(x,0,z,0,()=>{
      trim(steel,0,height,0,width+.14,.15,.15)
      trim(steel,0,.21,0,width,.07,.12)
      trim(steel,0,height*.5,0,.06,height,.09)
      trim(stripe,0,1.55,.07,width,.127,.03)
      for(let s of [-1,1]){
        trim(steel,s*width*.5,height*.5,0,.11,height,.13)
        trim(white,s*.175,1.21,.119,.052,.71,.049)
      }
    })
  }
  const doors=[]
  function dealer(x,z,gear=false){
    local(x,0,z,PI,()=>{
      box(0xc1c5c6,0,.185,0,21.64,.15,21.64)
      box(0x313f50,0,3.27,10.37,21,6.5,.27)
      box(0x2a3b58,10.37,3.27,0,.27,6.5,21)
      box(0x1a202a,0,6.5,0,21.6,.33,21.6)
      for(let s of [-1,1]){
        local(0,0,0,s===-1?-half:PI,()=>{
          if(s<0){
            for(let sign of [-1,1]){
              put(cube,darkGlass,0x89c1df,sign*6.3,3.38,10.54,8.4,6.3,.04)
              const part=new T.Group()
              const leaf=(mat,x,y,w,h,d)=>{
                const m=new T.Mesh(cube,mat);m.position.set(x,y,0);m.scale.set(w,h,d);part.add(m)
              }
              const frame=new T.MeshStandardMaterial({color:jet})
              leaf(darkGlass,0,1.9,.056,3.6,2.06)
              for(let edge of [-1,1]){
                const post=new T.Mesh(cube,frame)
                post.scale.set(.105,3.6,.067);post.position.set(0,1.9,edge*1.012);part.add(post)
              }
              leaf(frame,0,3.69,.09,.065,2.06)
              leaf(new T.MeshBasicMaterial({color:gear?0xff6633:cobalt}),0,1.36,.093,.1,2.06)
              doors.push({part,x:x+10.64,y:base.elements[13],z,sign,mode:gear?'shop':'dealer'})
              scene.add(part)
            }
            trim(jet,0,3.78,10.56,4.26,.19,.17)
          }else put(cube,darkGlass,0x89c1df,0,3.38,10.54,21,6.3,.04)
          for(let i=-5;i<=5;i++){
            if(i!==0||s>0)trim(jet,i*2.1,3.35,10.56,.09,6.55,.15)
          }
          trim(jet,0,4.84,10.55,21,.12,.11)
          trim(jet,0,6.37,10.6,21.31,1.39,.58)
          glow(cobalt,0,5.62,10.68,21.42,.14,.64)
          sign(gear?'معدات السباق':'YAMAHA','','#ed1931','#ffffff',0,6.42,10.91,7.27,1.37)
          sign('SANDALA MOTORS','','#152f6a','#fbfcff',0,3.2,-10.18,11.3,1.73)
          if(s>0)glassDoors(s*8.4,10.68,4.19,3.6,cobalt)
          for(let i of [-1,1])trim(0xb3bec4,i*7.13,6.39,10.92,5,.05,.04)
        })
      }
      // Pillared entry canopy by the intersection, at the northwest corner.
      trim(jet,-8.55,3.83,-8.55,6.49,.31,6.49)
      glow(0x85cafe,-8.55,3.66,-8.55,6.03,.05,6.03)
      for(let i=0;i<5;i++){
        glow(0xe5f5ff,0,5.76,i*3.8-7.6,17,.124,.17)
        glow(0xe5f5ff,i*3.8-7.6,5.75,0,.17,.124,17)
      }
      for(let i=0;i<4;i++){
        const px=i<2?-7.48:i*7.5-16.5, pz=i<2?i*12-6:-7.48
        pole(steel,px,.36,pz,1.83,.22,1.83)
        put(cylinder,lit,0x296dff,px,.465,pz,1.835,.064,1.835)
        if(gear){
          const c=[0xc31a18,cobalt,white,jet][i]
          pole(jet,px,.98,pz,.11,1,.11)
          ball(c,px,1.55,pz,.36,.39,.38)
          ball(0x102037,px-.11,1.59,pz,.345,.165,.355)
        }else if(bike){
          const {g,flames}=bike([8,21,11,12][i],[0xd32a23,0xffb126,0x3557ff,0xe3eeee][i],0,4,{simple:true,rider:false})
          flames.forEach(item=>item.visible=false)
          g.position.set(x-px-.42,base.elements[13]+.51,z-pz-.63)
          g.rotation.y=.55
          displayBikes.push(g)
          scene.add(g)
        }
      }
    })
  }
  function serviceBuilding(x,z,key){
    const [title,subtitle,color]={
      garage:['صندلة للصيانة','MOTOR WORKS','#c45318'],
      shop:['معدات السباق','RIDER EQUIPMENT','#aa2825'],
      hospital:['مستشفى صندلة','SANDALA HOSPITAL','#a51731'],
      delivery:['مركز التوصيل','EXPRESS DELIVERY','#d05a09'],
      police:['مركز الشرطة','POLICE','#193c80']
    }[key]
    local(x,0,z,0,()=>{
      put(cube,windows,0xdbe9f4,0,3.76,0,20.7,7.44,20.7)
      box(white,0,7.93,0,21.4,1.46,21.4)
      const upper=key==='hospital'?3:key==='police'?2:0
      for(let i=0;i<upper;i++){
        box(white,0,9.89+i*4.5,0,19.5,3.64,19.5)
        trim(glass,0,10.72+i*4.5,0,19.67,1.99,19.67)
      }
      box(color,0,8.73+upper*4.5,0,21.6,.32,21.6)
      for(let i=0;i<4;i++){
        local(0,0,0,i*half,()=>{
          for(let j=-3;j<=3;j++){
            if(j!==0)box(white,j*3.36,3.66,10.4,.45,7.33,.61)
          }
          sign(title,subtitle,color,'#ffffff',0,7.73,10.73,9.2,1.88)
          trim(color,0,4.4,10.9,21.6,.48,1.61)
          if(key==='garage'){
            for(let k=-1;k<2;k++)for(let j=0;j<13;j++){
              trim(j%2?0x828790:0x6f7982,k*6.4,.36+j*.281,10.42,5.9,.29,.04)
            }
          }else{
            trim(0x607786,0,1.83,10.39,5.88,3.17,.07)
            glassDoors(0,10.52,4.67,3.47,color)
            for(let j of [-2,-1,1,2]){
              glow(0xfbefd4,j*4,4.137,11.36,1.48,.04,.16)
              trim(steel,j*4,5.95,10.41,.069,2.44,.08)
            }
          }
          if(key==='hospital'){
            box(white,0,14.44,10.14,5.4,9.7,.91)
            for(let w of [1,3.8])glow(0xc52d42,0,15.1,10.64,w,4.8-w,.26)
            trim(steel,0,4.25,11.52,6.8,.24,3.41)
            sign('طوارئ','EMERGENCY','#c12632','#ffffff',0,4.13,13.24,4.5,.94)
          }
        })
      }
    })
  }
  const updateHomes=village(scene,blocks,asphalt,pavement)
  function roadsideBox(color,x,y,z,w,h,d,yaw=0){
    const grade=(ground(x+.5*sin(yaw),z+.5*cos(yaw))-ground(x-.5*sin(yaw),z-.5*cos(yaw)))
    box(color,x,ground(x,z)+y+.008,z,w,h,d,yaw,-Math.atan(grade))
  }
  const anchored=fn=>(x,z,...rest)=>local(0,ground(x,z),0,0,()=>fn(x,z,...rest))
  const routes=byRoad({
    box:roadsideBox,streetLamp:anchored(streetLamp),sedan:anchored(sedan),palm:anchored(palm),
    sign:(title,caption,bg,fg,x,y,z,...rest)=>sign(title,caption,bg,fg,x,y+ground(x,z),z,...rest),random:rand
  })
  for(const [key,[x,z]] of Object.entries(sites)){
    obstacle(x,z,21,21)
    const store=key==='dealer'||key==='shop'
    const Y=store?ground(x+10.65,z):Math.max(...[-10,10].flatMap(dx=>[-10,10].map(dz=>ground(x+dx,z+dz))))
    local(0,Y,0,0,()=>{
      if(store)dealer(x,z,key==='shop')
      else if(key==='mosque')mosque(x,z)
      else serviceBuilding(x,z,key)
      const width=store?21.66:key==='mosque'?20.16:21.02
      box(0xada091,x,-1.93,z,width,4,width)
      if(!store){
        for(const s of [-1,1])for(const alongX of [true,false]){
          const at=alongX?[x+s*11.7,z]:[x,z+s*11.7]
          const rise=Y+.085-ground(...at)
          if(rise<.18)continue
          const steps=Math.ceil(rise/.17)
          for(let i=0;i<steps;i++){
            const offset=s*(10.5+(i+.5)*1.44/steps)
            box(0xcbbda7,x+(alongX?offset:0),-.935-rise*i/steps,z+(alongX?0:offset),alongX?1.44/steps:4.8,2,alongX?4.8:1.44/steps)
          }
        }
      }
    })
    const apron=new T.PlaneGeometry(24,24,12,12).rotateX(-half)
    const {position,uv}=apron.attributes
    for(let i=0;i<position.count;i++){
      const a=x+position.getX(i),b=z+position.getZ(i)
      position.setXYZ(i,a,ground(a,b)+.069,b)
      uv.setXY(i,a/3.2,b/3.2)
    }
    apron.computeVertexNormals()
    const skirt=new T.Mesh(apron,pavement)
    skirt.receiveShadow=true;scene.add(skirt)
  }
  finishSigns()
  for(const {geometry,material,items} of groups.values()){
    // Keep the biggest batches local to a block. Three can then skip all its
    // cars, pillars and leaves when that neighbourhood is behind the camera.
    const cells=new Map()
    for(const item of items){
      const e=item.mat.elements
      const cell=items.length<1000?0:Math.floor(e[12]/100)*10+Math.floor(e[14]/100)
      if(!cells.has(cell))cells.set(cell,[])
      cells.get(cell).push(item)
    }
    for(const cell of cells.values()){
      const mesh=new T.InstancedMesh(geometry,material,cell.length)
      cell.forEach(({mat,color},i)=>{
        mesh.setMatrixAt(i,mat)
        mesh.setColorAt(i,new T.Color(color))
      })
      mesh.castShadow=material!==lit&&material!==asphalt&&material!==pavement&&!material.transparent
      mesh.receiveShadow=material!==lit
      mesh.userData.detailRange=geometry===panel?[195,260,380,595]:[135,210,315,520]
      scene.add(mesh)
    }
  }
  groups.clear()
  const walkers=routes.map(route=>({
    ...route,
    speed:.95+rand()*.63,
    offset:rand()*74,
    skin:pick([0xad775d,0xae8565,0xe6b08a,0x935d43]),
    shirt:pick([jet,white,0x5d636d,0x95847b,0xa3352c,0x1b7285]),
    trousers:pick([0x162638,0x425064,0x716051])
  }))
  const people=new T.InstancedMesh(oval,matte,walkers.length*11)
  people.frustumCulled=false
  people.receiveShadow=true
  scene.add(people)
  const limbColor=new T.Color(),limbMatrix=new T.Object3D()
  let lastWalk=-1
  return (time,player,level)=>{
    updateHomes(time,player)
    for(const door of doors){
      const visit=player.entry
      const open=visit?.key===door.mode?Math.min(1,Math.max(0,((visit.reverse?6-visit.elapsed:visit.elapsed)-4.52)*1.63)):0
      door.part.position.set(door.x,door.y,door.z+door.sign*(1.035+open*1.74))
    }
    for(const g of displayBikes)g.visible=Math.hypot(player.x-g.position.x,player.z-g.position.z)<67
    if(time-lastWalk<1/(level<2?24:55)&&time>=lastWalk)return
    lastWalk=time
    let idx=0
    function limb(color,x,y,z,w,h,d,yaw=0,rx=0,rz=0){
      limbMatrix.position.set(x,y,z);limbMatrix.scale.set(w,h,d)
      limbMatrix.rotation.set(rx,yaw,rz,'YXZ')
      limbMatrix.updateMatrix()
      people.setMatrixAt(idx,limbMatrix.matrix.premultiply(base))
      people.setColorAt(idx++,limbColor.set(color))
    }
    for(const w of walkers){
      if(Math.abs(w.x-player.x)>96||Math.abs(w.z-player.z)>133)continue
      const t=(time*w.speed+w.offset)%20,along=5-Math.abs(t-10)
      const step=sin(time*w.speed*6.1+w.offset)
      local(w.x+w.dx*along,ground(w.x+w.dx*along,w.z+w.dz*along)+.19+.034*Math.abs(step),w.z+w.dz*along,w.yaw+(t<10?0:PI),()=>{
        limb(w.shirt,0,1.17,0,.232,.412,.147)
        limb(w.skin,0,1.659,0,.127,.17,.142)
        limb(black,0,1.757,-.022,.138,.095,.142)
        for(let s of [-1,1]){
          limb(w.shirt,s*.223,1.27,-s*.051*step,.081,.223,.081,0,s*.31*step)
          limb(w.skin,s*.252,1.011,.042-s*.122*step,.053,.176,.065,0,s*.27*step-.4)
          limb(w.trousers,s*.096,.47,s*.134*step,.099,.48,.094,0,-s*.337*step)
          limb(black,s*.096,.065,.036+s*.276*step,.082,.071,.173)
        }
      })
    }
    people.count=idx
    people.instanceMatrix.needsUpdate=true
    if(idx)people.instanceColor.needsUpdate=true
  }
}
