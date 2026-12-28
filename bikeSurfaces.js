import * as T from 'three'

// Regular Catmull–Clark on a quad cage wrapped around a tube. The face,
// edge and old vertex masks separate into two cubic subdivision passes.
// The first and last hoops are open boundaries (no lengthwise shrinkage).
// Refine before triangulation or UV seam splitting, once per bike build.
export function subdivideRings(rows,columns,point){
 const cols=columns*2,height=rows*2-1,stride=cols*3
 const hoops=new Float32Array(rows*stride),out=new Float32Array(height*stride)
 for(let i=0;i<rows;i++){
   const ring=Array.from({length:columns},(_,j)=>point(i,j))
   for(let j=0;j<columns;j++){
     const a=ring[(j+columns-1)%columns],b=ring[j],c=ring[(j+1)%columns]
     for(let k=0;k<3;k++){
       const p=i*stride+j*6+k
       hoops[p]=(a[k]+6*b[k]+c[k])*.125
       hoops[p+3]=(b[k]+c[k])*.5
     }
   }
 }
 for(let i=0;i<rows;i++)for(let j=0;j<stride;j++){
   const q=i*stride+j,p=2*i*stride+j
   out[p]=i===0||i===rows-1?hoops[q]:(hoops[q-stride]+6*hoops[q]+hoops[q+stride])*.125
   if(i<rows-1)out[p+stride]=(hoops[q]+hoops[q+stride])*.5
 }
 return {rows:height,columns:cols,point(i,j){
   const p=i*stride+j%cols*3
   return [out[p],out[p+1],out[p+2]]
 }}
}

// A shared, mipmapped pair of linear textures. Coarse orange peel perturbs
// the clear lacquer only. Fine flakes vary roughness (G) and metalness (B)
// in the colour coat. The paint picker remains in full control of the hue.
function coatingMaps(){
 const size=128,area=size*size,heights=new Float32Array(area)
 const base=new Uint8Array(area*4),normal=new Uint8Array(area*4)
 let seed=337
 const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const index=(x,y)=>((x+size)%size)+(y+size)%size*size
 for(let i=0;i<area;i++){
   heights[i]=next()
   const flake=next()
   base.set([255,Math.round(243-64*flake),Math.round(118+137*flake),255],i*4)
 }
 const sample=(x,y)=>heights[index(x,y)]
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   // Central differences on a seamless, low-pass filtered height field.
   let dx=0,dy=0
   for(let j=-1;j<=1;j++){
     const w=j===0?2:1
     dx+=w*(sample(x-1,y+j)-sample(x+1,y+j))
     dy+=w*(sample(x+j,y-1)-sample(x+j,y+1))
   }
   normal.set([Math.round(128+dx*26),Math.round(128+dy*26),255,255],4*index(x,y))
 }
 function tile(pixels){
   const map=new T.DataTexture(pixels,size,size)
   map.wrapS=map.wrapT=T.RepeatWrapping
   map.generateMipmaps=true
   map.minFilter=T.LinearMipmapLinearFilter
   map.magFilter=T.LinearFilter
   map.needsUpdate=true
   return map
 }
 return {base:tile(base),normal:tile(normal)}
}

let maps,users=0
export function enamel(geometry,finish){
 const p=geometry.attributes.position
 // Both the imported fairings and generated tanks are unwrapped here.
 // Coordinates depend on bike-space metres so rotating the bike in the
 // showroom or switching colours cannot make the flake pattern slide.
 const uv=new Float32Array(2*p.count)
 for(let i=0;i<p.count;i++){
   uv[i*2]=(p.getZ(i)+p.getX(i)*.53)*12
   uv[i*2+1]=(p.getY(i)-p.getX(i)*.86)*12
 }
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
 const {base,normal}=maps??=coatingMaps()
 const mat=new T.MeshPhysicalMaterial({...finish,ior:1.48,
   roughness:finish.roughness*1.21,metalness:finish.metalness*1.35,
   roughnessMap:base,metalnessMap:base,clearcoatNormalMap:normal,
   clearcoatNormalScale:new T.Vector2(.043,.043)})
 mat.userData.paint=true
 users++
 function release(){
   mat.removeEventListener('dispose',release)
   if(--users===0){base.dispose();normal.dispose()}
 }
 mat.addEventListener('dispose',release)
 return mat
}

// The untextured lenses share their colour buffer with individual diodes.
// Brake commands scale material.color, leaving the specular lobe intact.
export function mouldedLamp(){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,
   roughness:.19,metalness:.045,emissive:0xffffff,emissiveIntensity:1.24})
 mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     totalEmissiveRadiance *= diffuseColor.rgb;
     diffuseColor.rgb *= .085;
   `)
 }
 mat.customProgramCacheKey=()=>'sandala-lamp-1'
 return mat
}
