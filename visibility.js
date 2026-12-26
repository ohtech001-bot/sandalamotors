import * as T from 'three'

// Bucket static, world-space triangles once. Preserve the original position,
// normal and UV buffers. The GPU only needs a new, compact index prefix
// when the camera actually crosses a cell boundary. One draw per material.
function partition(mesh,span){
 const geo=mesh.geometry,p=geo.getAttribute('position'),original=geo.index?.array
 const count=original?.length??p.count
 const Type=p.count<65536?Uint16Array:Uint32Array
 const buckets=new Map(),home=new Int32Array(count/3)
 const index=new T.BufferAttribute(new Type(count),1).setUsage(T.DynamicDrawUsage)
 const corner=new T.Vector3()
 for(let j=0;j<count;j+=3){
   const a=original?original[j]:j,b=original?original[j+1]:j+1,c=original?original[j+2]:j+2
   const key=Math.floor(p.getX(a)/span)*2048+Math.floor(p.getZ(a)/span)
   let group=buckets.get(key)
   if(!group){
     group={box:new T.Box3(),size:0,selected:false,id:buckets.size}
     buckets.set(key,group)
   }
   const bounds=group.box
   bounds.expandByPoint(corner.fromBufferAttribute(p,a))
   bounds.expandByPoint(corner.fromBufferAttribute(p,b))
   bounds.expandByPoint(corner.fromBufferAttribute(p,c))
   group.size+=3
   home[j/3]=group.id
 }
 const cells=[...buckets.values()]
 for(const cell of cells){
   cell.ids=new Type(cell.size)
   cell.box.expandByScalar(3)
   cell.size=0
 }
 for(let j=0;j<count;j++){
   const cell=cells[home[Math.floor(j/3)]]
   cell.ids[cell.size++]=original?original[j]:j
 }
 geo.setIndex(index)
 return (frustum,origin,radius,all)=>{
   let dirty=false
   for(const cell of cells){
     const selected=all||(frustum.intersectsBox(cell.box)&&cell.box.distanceToPoint(origin)<radius)
     if(cell.selected!==selected){cell.selected=selected;dirty=true}
   }
   if(!dirty){if(!all&&!cells.some(c=>c.selected))mesh.visible=false;return}
   let n=0
   for(const c of cells){
     if(!c.selected)continue
     index.array.set(c.ids,n);n+=c.size
   }
   mesh.visible=n!==0
   geo.setDrawRange(0,n)
   index.clearUpdateRanges()
   if(n){index.addUpdateRange(0,n);index.needsUpdate=true}
 }
}
export function villageVisibility(scene){
 const frustum=new T.Frustum(),projection=new T.Matrix4()
 const cells=[],small=[]
 // Only static meshes specifically marked by their builders are eligible.
 for(const mesh of scene.children){
   if(mesh.userData.patch)cells.push(partition(mesh,mesh.userData.patch))
   if(mesh.userData.detailRange){
     mesh.computeBoundingSphere()
     small.push(mesh)
   }
 }
 let first=true
 return (camera,quality,tour)=>{
   camera.updateMatrixWorld()
   projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   frustum.setFromProjectionMatrix(projection)
   const radius=tour?1800:[520,660,845,1100][quality]
   for(const update of cells)update(frustum,camera.position,radius,first)
   for(const mesh of small){
     const {center,radius:r}=mesh.boundingSphere
     mesh.visible=first||tour||center.distanceToSquared(camera.position)<(mesh.userData.detailRange[quality]+r)**2
   }
   first=false
 }
}

// Each trail asset is drawn at most once. Rebuild the two instanced lists
// only after moving several metres, never allocating a matrix per frame.
export function trailInstances(source,coarse,near,far){
 const secondary=new T.InstancedMesh(coarse,source.material,source.count)
 const count=source.count
 const matrices=source.instanceMatrix.array.slice(),colors=source.instanceColor.array.slice()
 const matrix=new T.Matrix4(),color=new T.Color()
 source.frustumCulled=secondary.frustumCulled=false
 source.count=secondary.count=0
 let lastX=Infinity,lastZ=Infinity,lastTier=-1
 const refresh=(x,z,tier)=>{
   if(lastTier===tier&&Math.abs(x-lastX)+Math.abs(z-lastZ)<6)return
   lastX=x;lastZ=z;lastTier=tier
   const r1=near*[.73,1,1.36,1.8][tier],r2=far*[.81,1,1.35,1.7][tier]
   source.count=secondary.count=0
   for(let i=0;i<count;i++){
     const offset=16*i
     const d=(matrices[offset+12]-x)**2+(matrices[offset+14]-z)**2
     if(d>r2*r2)continue
     const target=d<r1*r1?source:secondary
     target.setMatrixAt(target.count,matrix.fromArray(matrices,offset))
     target.setColorAt(target.count++,color.fromArray(colors,i*3))
   }
   for(const batch of [source,secondary]){
     batch.visible=batch.count>0
     if(!batch.count)continue
     for(const attr of [batch.instanceMatrix,batch.instanceColor]){
       attr.clearUpdateRanges();attr.addUpdateRange(0,batch.count*attr.itemSize)
       attr.needsUpdate=true
     }
   }
 }
 return {secondary,refresh}
}
