import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

// Developer-supplied files are bundled by Vite. Registry entries are never
// treated as arbitrary network URLs, including references inside a glTF.
const files=import.meta.glob('./assets/landmarks/*.{glb,gltf}',{query:'?url',eager:true,import:'default'})
function release(group){
 const assets=new Set()
 group.traverse(m=>{
   if(!m.isMesh)return
   assets.add(m.geometry)
   for(const mat of [m.material].flat()){
     assets.add(mat)
     for(const item of Object.values(mat))if(item?.isTexture)assets.add(item)
   }
 })
 for(const obj of assets){
   if(obj.isTexture)obj.image?.close?.()
   obj.dispose()
 }
 group.removeFromParent()
}

export function customModels(scene,index,height,redraw,registry=files){
 const loader=new GLTFLoader(new T.LoadingManager().setURLModifier(url=>{
   if(url.startsWith('data:')||url.startsWith('blob:'))return url
   throw Error('Only embedded buffers and images are accepted in Sandala models')
 }))
 const bound=new Set(),list=[]
 for(const item of [...index.landmarks,...index.buildings]){
   if(!item.model||bound.has(item.id))continue
   bound.add(item.id)
   const key='./'+item.model.replace(/^\.?\//,'')
   if(!Object.hasOwn(registry,key)){console.warn('Missing local asset',item.id);continue}
   const [near=190,far=570]=item.lod||[]
   list.push({item,url:registry[key],house:item.house,near,far})
 }
 let dead=false
 const active=new Set()
 async function load(entry){
   const {item,url,house}=entry
   try{
     const response=await fetch(url)
     if(!response.ok)throw Error('Local asset unavailable')
     const buffer=await response.arrayBuffer()
     const {scene:model}=await loader.parseAsync(buffer,'')
     if(dead||entry.canceled){release(model);return}
     model.position.set(item.x,height(item.x,item.z),item.z)
     model.rotation.y=item.rotation||0
     model.scale.setScalar(item.scale||1)
     model.traverse(child=>{
       if(child.isMesh)child.receiveShadow=child.castShadow=true
     })
     scene.add(model)
     entry.model=model
     active.add(item);redraw(item)
     if(house){active.add(house);redraw(house)}
   }catch(e){
     entry.failed=true
     console.warn('Skipping unavailable exterior',item.id,e.message)
   }finally{entry.started=false}
 }
 return {
   active,
   update(x,z){
     for(const e of list){
       const d=Math.hypot(e.item.x-x,e.item.z-z)
       e.canceled=d>e.far
       if(e.model){
         if(e.canceled){
           release(e.model);e.model=null
           active.delete(e.item);redraw(e.item)
           if(e.house){active.delete(e.house);redraw(e.house)}
         }else e.model.traverse(m=>{if(m.isMesh)m.castShadow=d<e.near})
       }else if(!e.started&&!e.failed&&d<e.far-Math.min(16,(e.far-e.near)/2)){e.started=true;load(e)}
     }
   },
   dispose(){
     dead=true
     for(const e of list)if(e.model)release(e.model)
     active.clear()
   }
 }
}
