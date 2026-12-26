import * as T from 'three'
import {height} from './data'
import fields from './assets/map/vegetation.json'
import plots from './assets/map/plots.json'
const agricultural=new Set(plots.map(p=>p.index))
export const isFieldStructure=index=>agricultural.has(index)

// The spectral samples suggest bright agricultural patches. They cannot
// resolve individual tunnels, so the rows and spacing are illustrative.
function candidates(){
  const {width,depth,x0,z0,step,brightness,spring,late}=fields
  const result=[]
  for(let j=3;j<depth-3;j+=2)for(let i=3;i<width-3;i+=2){
    const x=x0+i*step,z=z0+j*step
    if(x>-240&&z<340&&z>-226)continue
    let reflected=0,vegetation=0
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const k=i+u+(j+v)*width
      reflected+=brightness[k]/9
      vegetation+=Math.max(spring[k],late[k])/9
    }
    if(reflected<20||vegetation<25)continue
    const score=Math.min(38,reflected)+Math.min(65,vegetation)*.19+(x<-220?5:0)+(z>300?4:0)
    result.push({x,z,score})
  }
  return result.sort((a,b)=>b.score-a.score)
}

export function greenhouses(scene,blocks,canPlace){
  const positions=[],colors=[],indices=[],farms=[],shells=[]
  const steel=new T.Color(0x71858c),hem=new T.Color(0x506263),door=new T.Color(0x799398)
  const films=[0xb8cace,0xccd7d8,0xb3c6c7,0xc4d2cf].map(c=>new T.Color(c))
  // Long, recurrent rectangular footprints outside the residential area
  // retain their existing polygon colliders. Extra rows only go on clear land.
  for(const plot of [...plots,...candidates()]){
    const {x,z}=plot,mapped=plot.index!=null
    if(farms.length>=21)break
    if(!mapped&&(!canPlace(x,z)||farms.some(p=>Math.hypot(p.x-x,p.z-z)<106)))continue
    const seed=Math.abs(x*13+z*29+Math.floor(x*z*.001))
    const angle=mapped?plot.angle:.247+(seed%5<2?Math.PI/2:0)
    const a=Math.cos(angle),b=Math.sin(angle)
    const at=(u,v)=>[x+u*a-v*b,z+u*b+v*a]
    const span=mapped?Math.ceil(plot.length/12):6+seed%4,run=mapped?plot.length*.49:span*3
    const rows=mapped?Math.max(1,Math.round(plot.width/7.4)):2+(seed%3)
    const pitch=mapped?plot.width/rows:8.85,half=mapped?pitch*.48:3.35
    const edge=(rows-1)*pitch/2+half
    // Check the entire envelope including the shoulders between tunnels.
    let clear=true
    for(let u=-run-1;!mapped&&clear&&u<=run+1;u+=2){
      const n=Math.ceil(edge+1)
      for(let v=-n;v<=n;v+=2){
        if(!canPlace(...at(u,v))){clear=false;break}
      }
    }
    if(!clear)continue
    if(!mapped)farms.push({x,z})
    for(let row=0;row<rows;row++){
      const center=(row-(rows-1)/2)*pitch
      const [X,Z]=at(0,center)
      const poly=[[-run,-half],[run,-half],[run,half],[-run,half]].map(([u,v])=>at(u,v+center))
      if(!mapped)blocks.push({x:X,z:Z,w:run*Math.abs(a)+half*Math.abs(b),d:run*Math.abs(b)+half*Math.abs(a),poly})
      shells.push({x:X,z:Z,a,b,run,half})
      const film=films[(Math.round(seed)+row)%films.length]
      function vertex(u,v,y,col,tint=1){
        const [px,pz]=at(u,center+v)
        positions.push(px,height(px,pz)+y,pz)
        colors.push(col.r*tint,col.g*tint,col.b*tint)
        return positions.length/3-1
      }
      // At each hoop the film rises above the slight sag of the next bay.
      function section(u,rib=false,sag=0){
        const start=positions.length/3
        vertex(u,-half,-.14,hem)
        for(let k=0;k<=10;k++){
          const t=Math.PI*k/10
          vertex(u,-Math.cos(t)*half,.72+Math.sin(t)*(2.31-sag),rib?steel:film,.66+.34*Math.sin(t))
        }
        vertex(u,half,-.14,hem)
        if(u>-run){
          for(let j=start;j<start+12;j++)indices.push(j-13,j-12,j,j,j-12,j+1)
        }
      }
      for(let k=0;k<2*span;k++){
        const u=-run+k*run/span
        section(u,true)
        section(u+.075)
        if(!mapped)section(u+1.5,false,.085)
        section(u+run/span-.075)
      }
      section(run,true)
      for(const sign of [-1,1]){
        const u=sign*run
        const hub=vertex(u,0,.6,film,.75)
        const start=positions.length/3
        vertex(u,-half,-.15,hem)
        for(let j=0;j<=10;j++){
          const t=Math.PI*j/10
          vertex(u,-Math.cos(t)*half,.72+2.31*Math.sin(t),film)
        }
        vertex(u,half,-.15,hem)
        for(let j=0;j<13;j++)indices.push(hub,start+j,start+(j+1)%13)
        function trim(v,w,y0,y1,col,out){
          const n=positions.length/3
          for(const [dv,h] of [[-w,y0],[-w,y1],[w,y1],[w,y0]])vertex(u+sign*out,v+dv,h,col)
          indices.push(n,n+1,n+2,n,n+2,n+3)
        }
        trim(0,.97,-.13,2.22,door,.025)
        for(const v of [-.96,0,.96])trim(v,.041,-.13,2.26,hem,.05)
        trim(0,1,2.19,2.27,steel,.063)
      }
    }
  }
  if(shells.length){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices);g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.42}))
    mesh.name='Sandala • Agricultural tunnels'
    mesh.userData.patch=95
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  }
  return (x,z)=>shells.some(t=>{
    const dx=x-t.x,dz=z-t.z
    return Math.abs(dx*t.a+dz*t.b)<t.run+2&&Math.abs(dz*t.a-dx*t.b)<t.half+2
  })
}
