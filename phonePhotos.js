// The gallery belongs to a single life slot, outside the mirrored save.
// No access to the system camera or to the microphone.
export function phonePhotos(slot){
 const pictures=[]
 let db,sequence=0,ready
 function open(){
   if(ready)return ready
   ready=new Promise(resolve=>{
     try{
       const req=indexedDB.open('sandala.gallery',1)
       req.onupgradeneeded=()=>req.result.createObjectStore('photos')
       req.onerror=req.onblocked=()=>resolve(false)
       req.onsuccess=()=>{
         db=req.result
         const read=db.transaction('photos').objectStore('photos').get(slot)
         read.onsuccess=()=>{
           if(Array.isArray(read.result))pictures.push(...read.result.filter(p=>typeof p==='string'&&p.length<1e6&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p)).slice(0,12))
           resolve(true)
         }
         read.onerror=()=>resolve(false)
       }
     }catch{resolve(false)}
   })
   return ready
 }
 async function persist(){
   await open()
   if(!db)return false
   return new Promise(resolve=>{
     try{
       const tx=db.transaction('photos','readwrite')
       tx.oncomplete=()=>resolve(true)
       tx.onerror=tx.onabort=()=>resolve(false)
       tx.objectStore('photos').put([...pictures],slot)
     }catch{resolve(false)}
   })
 }
 async function capture(canvas){
   const shot=document.createElement('canvas')
   const scale=Math.min(1,1280/canvas.width,900/canvas.height)
   shot.width=Math.round(canvas.width*scale);shot.height=Math.round(canvas.height*scale)
   shot.getContext('2d').drawImage(canvas,0,0,shot.width,shot.height)
   const photo=shot.toDataURL('image/jpeg',.81)
   const id=++sequence
   await open()
   if(id!==sequence)return false
   pictures.unshift(photo);pictures.splice(12)
   return persist()
 }
 return {open,pictures,capture,remove(i){pictures.splice(i,1);return persist()},dispose(){db?.close()}}
}
