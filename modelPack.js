import {gunzipSync} from 'three/addons/libs/fflate.module.js'

// Compact transport for the GLB meshes. Positions travel as 16-bit steps,
// normals as 10-bit steps and triangle lists as differences. The reader
// rebuilds an ordinary GLB, so every consumer keeps its names, triangle
// order and float attributes. Written by tools/pack_assets.mjs.
const head=12
export function unpackModel(packed){
 const raw=gunzipSync(new Uint8Array(packed))
 const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
 if(view.getUint32(0,true)!==0x314b5053)throw Error('Unknown model pack')
 const textSize=view.getUint32(4,true),binSize=view.getUint32(8,true)
 const {gltf,streams}=JSON.parse(new TextDecoder().decode(raw.subarray(head,head+textSize)))
 const text=new TextEncoder().encode(JSON.stringify(gltf))
 const jsonSize=Math.ceil(text.length/4)*4
 const glb=new ArrayBuffer(28+jsonSize+binSize),out=new DataView(glb),bytes=new Uint8Array(glb)
 for(const [at,value] of [[0,0x46546c67],[4,2],[8,glb.byteLength],[12,jsonSize],[16,0x4e4f534a],[20+jsonSize,binSize],[24+jsonSize,0x004e4942]])out.setUint32(at,value,true)
 bytes.fill(32,20,20+jsonSize);bytes.set(text,20)
 const bin=28+jsonSize
 let p=head+textSize
 for(const s of streams){
   if(s.copy){bytes.set(raw.subarray(p,p+s.copy),bin+s.at);p+=s.copy;continue}
   const total=s.count*s.size,low=p,high=p+total
   p+=total*2
   const last=new Int32Array(s.size)
   for(let i=0;i<total;i++){
     const c=i%s.size,zig=raw[low+i]|raw[high+i]<<8
     last[c]=last[c]+((zig>>>1)^-(zig&1))&0xffff
     const at=bin+s.at+Math.floor(i/s.size)*s.stride+c*(s.index?2:4)
     if(s.index)out.setUint16(at,last[c],true)
     else out.setFloat32(at,s.min[c]+last[c]*s.step[c],true)
   }
 }
 return glb
}
export async function loadModel(loader,url){
 const response=await fetch(url)
 if(!response.ok)throw Error('Model '+response.status)
 return loader.parseAsync(unpackModel(await response.arrayBuffer()),'')
}
