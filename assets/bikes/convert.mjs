// Optional offline rebuild. Supply paths to the original CC BY GLBs in README.md
// and install meshoptimizer for the offline reduction. No runtime dependency.
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {MeshoptSimplifier:opt}=await import(process.env.MESHOPT||'meshoptimizer')
await opt.ready
globalThis.FileReader=class{
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
}
for(const path of process.argv.slice(2)){
 const bytes=fs.readFileSync(path)
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 const R3=gltf.parser.json.asset.extras.title.includes('r3')
 const cross=gltf.parser.json.asset.extras.title==='Yamaha YZF450F'
 const out=R3?'r3':cross?'yz450':'r1m'
 const root=new T.Group()
 root.userData=gltf.parser.json.asset.extras
 const groups=new Map()
 gltf.scene.updateMatrixWorld(true)
 let index=0
 gltf.scene.traverse(obj=>{
   if(!obj.isMesh)return
   const i=index++,mat=obj.material.name
   const source=obj.geometry
   const points=new T.BufferAttribute(new Float32Array(source.attributes.position.count*3),3)
   const v=new T.Vector3()
   for(let j=0;j<points.count;j++){
     obj.getVertexPosition(j,v).applyMatrix4(obj.matrixWorld)
     if(cross)points.setXYZ(j,(v.z-44.4)*.01365,(v.y+39.384)*.01365,-(v.x+54.13)*.01365)
     else if(R3)points.setXYZ(j,v.x*.222,(v.y+2.459)*.222-.014*(v.z+3.24)/6.04,(v.z-2.81)*.222)
     else points.setXYZ(j,v.z*.716,(v.y+.797)*.716,-(v.x+.965)*.716)
   }
   let tris=new Uint32Array(source.index.array)
   if(!R3&&tris.length>900){
     const ratio=tris.length>270000?.017:tris.length>30000?.063:.19
     tris=opt.simplify(tris,points.array,3,3*Math.max(180,Math.floor(tris.length/3*ratio)),.025,['Permissive'])[0]
   }
   const sections=new Map()
   function add(part,a,b,c){
     if(!sections.has(part))sections.set(part,[])
     sections.get(part).push(a,b,c)
   }
   if(cross){
     if([0,9,11].includes(i)){
       for(let j=0;j<tris.length;j+=3)add(points.getZ(tris[j])<-.75?'front':'rear',tris[j],tris[j+1],tris[j+2])
     }else sections.set('body',tris)
   }else if(!R3){
     let part='body'
     if(i===0||i>=10&&i<=20)part='front'
     if(i>=34&&i<=45||i===50||i===51)part='rear'
     sections.set(part,tris)
   }else{
     // Split welded islands, including the brake discs and rims.
     const parents=Array.from({length:points.count},(_,j)=>j)
     function find(j){return parents[j]===j?j:parents[j]=find(parents[j])}
     const vertex=new Map()
     for(let j=0;j<points.count;j++){
       const key=v.fromBufferAttribute(points,j).toArray().map(x=>Math.round(x*10000)).join('/')
       if(vertex.has(key))parents[j]=vertex.get(key)
       else vertex.set(key,j)
     }
     for(let t=0;t<tris.length;t+=3){
       const a=find(tris[t]),b=find(tris[t+1]),c=find(tris[t+2])
       parents[b]=a;parents[c]=a
     }
     const islands=new Map()
     for(let j=0;j<points.count;j++){
       const id=find(j)
       if(!islands.has(id))islands.set(id,new T.Box3())
       islands.get(id).expandByPoint(v.fromBufferAttribute(points,j))
     }
     for(const b of islands.values()){
       const center=b.getCenter(new T.Vector3())
       const size=b.getSize(new T.Vector3())
       const front=center.z<-.75
       b.part=size.x<.263&&size.y<.72&&size.z<.72&&Math.hypot(center.z+(front?1.344:0),center.y-.30)<.062?'wheel':'body'
       if(b.part==='wheel')b.part=front?'front':'rear'
       if(process.env.LOG&&size.y>.39)console.log(i,b.part,center.toArray().map(q=>q.toFixed(3)).join(','),size.toArray().map(q=>q.toFixed(3)).join(','))
     }
     for(let t=0;t<tris.length;t+=3)add(islands.get(find(tris[t])).part,tris[t],tris[t+1],tris[t+2])
   }
   for(const [part,ids] of sections){
     const data=new T.BufferGeometry()
     const pos=[],norm=[],remap=new Map(),indices=[]
     const normMat=new T.Matrix3().getNormalMatrix(obj.matrixWorld)
     for(const j of ids){
       if(!remap.has(j)){
         remap.set(j,pos.length/3)
         pos.push(...v.fromBufferAttribute(points,j).toArray())
         v.fromBufferAttribute(source.attributes.normal,j).applyNormalMatrix(normMat)
         norm.push(...(R3?v.toArray():[v.z,v.y,-v.x]))
       }
       indices.push(remap.get(j))
     }
     data.setIndex(indices)
     data.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     data.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
     let surface=mat
     if(R3&&i===21)surface='light'
     if(R3&&i===25)surface='glass'
     if(out==='r1m'&&i===22)surface='glass'
     if(out==='r1m'&&i===23)surface='light'
     const key=part+'-'+surface
     if(!groups.has(key))groups.set(key,{part,surface,pieces:[]})
     groups.get(key).pieces.push(data)
   }
 })
 let count=0
 for(const {part,surface,pieces} of groups.values()){
   const geometry=mergeGeometries(pieces)
   count+=geometry.index.count/3
   const mat=new T.MeshStandardMaterial()
   mat.name=surface
   const obj=new T.Mesh(geometry,mat)
   obj.name=part+'_'+surface
   root.add(obj)
 }
 const blob=await new GLTFExporter().parseAsync(root,{binary:true})
 console.log(out,blob.byteLength,count)
 fs.writeFileSync('assets/bikes/'+out+'.glb',Buffer.from(blob))
}
