// Rebuild the small download copies in assets/fast from the untouched
// originals: node tools/pack_assets.mjs. Needs the installed Chrome for WebP.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {unpackModel} from '../modelPack.js'

const root=new URL('../',import.meta.url),out=new URL('assets/fast/',root)
mkdirSync(out,{recursive:true})
const zig=n=>{n=n<<16>>16;return (n<<1^n>>15)&0xffff}

export function packModel(glb){
 const jsonSize=glb.readUInt32LE(12),gltf=JSON.parse(glb.subarray(20,20+jsonSize))
 const bin=Buffer.from(glb.subarray(28+jsonSize,28+jsonSize+glb.readUInt32LE(20+jsonSize)))
 const place=a=>{
   const v=gltf.bufferViews[a.bufferView],wide={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]
   const size=wide*(a.componentType===5126?4:a.componentType===5123?2:0)
   return {at:(v.byteOffset||0)+(a.byteOffset||0),stride:v.byteStride||size,size:wide}
 }
 const prims=gltf.meshes.flatMap(m=>m.primitives),uses={}
 for(const p of prims)for(const id of new Set([p.indices,...Object.values(p.attributes)]))uses[id]=(uses[id]||0)+1
 // Number vertices by first use. Triangle order is part of the game code.
 for(const p of prims){
   const ids=[p.indices,...Object.values(p.attributes)]
   const index=gltf.accessors[p.indices]
   if(ids.some(id=>uses[id]>1)||index?.componentType!==5123||ids.slice(1).some(id=>!place(gltf.accessors[id]).stride))continue
   const where=place(index),count=gltf.accessors[ids[1]].count,map=new Int32Array(count).fill(-1)
   let next=0
   for(let i=0;i<index.count;i++){
     const at=where.at+i*2,v=bin.readUInt16LE(at)
     if(map[v]<0)map[v]=next++
     bin.writeUInt16LE(map[v],at)
   }
   for(let v=0;v<count;v++)if(map[v]<0)map[v]=next++
   for(const id of ids.slice(1)){
     const {at,stride,size}=place(gltf.accessors[id])
     const width=size*(gltf.accessors[id].componentType===5126?4:2),old=Buffer.from(bin)
     for(let v=0;v<count;v++)old.copy(bin,at+map[v]*stride,at+v*stride,at+v*stride+width)
   }
 }
 const streams=[],parts=[],done=Buffer.alloc(bin.length)
 const coded=(s,values)=>{
   const low=Buffer.alloc(values.length),high=Buffer.alloc(values.length),last=new Int32Array(s.size)
   values.forEach((v,i)=>{
     const c=i%s.size,n=zig(v-last[c]);last[c]=v
     low[i]=n&255;high[i]=n>>8
   })
   streams.push(s);parts.push(low,high)
 }
 const normals=new Set(prims.map(p=>p.attributes.NORMAL))
 gltf.accessors.forEach((a,id)=>{
   const {at,stride,size}=place(a),index=a.componentType===5123&&a.type==='SCALAR'
   if(!index&&a.componentType!==5126)return
   const values=[]
   if(index)for(let i=0;i<a.count;i++)values.push(bin.readUInt16LE(at+i*stride))
   const s={at,stride,size,count:a.count}
   if(index)s.index=1
   else{
     const top=normals.has(id)?1023:65535,lo=Array(size).fill(Infinity),hi=Array(size).fill(-Infinity)
     const read=(i,c)=>bin.readFloatLE(at+i*stride+c*4)
     for(let i=0;i<a.count;i++)for(let c=0;c<size;c++){lo[c]=Math.min(lo[c],read(i,c));hi[c]=Math.max(hi[c],read(i,c))}
     s.min=lo;s.step=lo.map((v,c)=>(hi[c]-v)/top)
     for(let i=0;i<a.count;i++)for(let c=0;c<size;c++)values.push(s.step[c]?Math.round((read(i,c)-lo[c])/s.step[c]):0)
   }
   coded(s,values)
   for(let i=0;i<a.count;i++)done.fill(1,at+i*stride,at+i*stride+size*(index?2:4))
 })
 // Anything else, vertex colours for example, is carried byte for byte.
 for(let at=0;at<bin.length;){
   if(done[at]){at++;continue}
   let end=at
   while(end<bin.length&&!done[end])end++
   streams.push({at,copy:end-at});parts.push(bin.subarray(at,end));at=end
 }
 const text=Buffer.from(JSON.stringify({gltf,streams})),head=Buffer.alloc(12)
 head.writeUInt32LE(0x314b5053,0);head.writeUInt32LE(text.length,4);head.writeUInt32LE(bin.length,8)
 return gzipSync(Buffer.concat([head,text,...parts]),{level:9})
}

const images={
 'assets/sandala-sunset.png':.82,'horizon.png':.9,
 'assets/streets/asphalt_02_Diffuse.jpg':.72,'assets/streets/asphalt_02_nor_gl.jpg':.8,
 'assets/streets/brown_mud_03_Diffuse.jpg':.78,'assets/streets/patterned_paving_02_Diffuse.jpg':.82,
 'assets/masonry/stone.jpg':.82,'assets/masonry/stone-n.jpg':.8,'assets/masonry/plaster.jpg':.82,
 'assets/masonry/plaster-n.jpg':.82,'assets/masonry/concrete.jpg':.84,'assets/masonry/concrete-n.jpg':.82,'assets/masonry/street.jpg':.84,
 'assets/studio/concrete.jpg':.82,'assets/studio/walnut.jpg':.82
}
// Fine render relief repeats every two metres, half the resolution is plenty.
const half=new Set(['assets/masonry/plaster-n.jpg','assets/masonry/concrete-n.jpg'])
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const report=(name,before,after)=>console.log(name,(before/1e6).toFixed(2)+' → '+(after/1e6).toFixed(2)+' MB')
 for(const file of ['bikes/r3','bikes/r1m','bikes/yz450','masonry/houses']){
   const glb=readFileSync(new URL('assets/'+file+'.glb',root)),packed=packModel(glb)
   if(unpackModel(packed).byteLength<glb.length*.9)throw Error('Incomplete '+file)
   writeFileSync(new URL(file.split('/')[1]+'.pack',out),packed);report(file,glb.length,packed.length)
 }
 const browser=await chromium.launch({channel:'chrome'}),page=await browser.newPage()
 for(const [file,quality] of Object.entries(images)){
   const data=readFileSync(new URL(file,root)),type=file.endsWith('png')?'png':'jpeg'
   const url=await page.evaluate(async([src,q,k])=>{
     const bitmap=await createImageBitmap(await (await fetch(src)).blob(),{colorSpaceConversion:'none'})
     const canvas=document.createElement('canvas');canvas.width=bitmap.width*k;canvas.height=bitmap.height*k
     canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
     return canvas.toDataURL('image/webp',q)
   },['data:image/'+type+';base64,'+data.toString('base64'),quality,half.has(file)?.5:1])
   const webp=Buffer.from(url.split(',')[1],'base64')
   const folder=file.split('/').at(-2),name=file.split('/').pop().replace(/\.\w+$/,'')
   writeFileSync(new URL((folder==='studio'?'studio-':'')+name+'.webp',out),webp);report(file,data.length,webp.length)
 }
 await browser.close()
}
