// A stand-in for the realtime service, speaking the same Phoenix messages.
// Playwright routes the game's socket here, so no test ever leaves the PC.
export function createRelay(){
 const channels=new Map(),log=[]
 return {log,
   get size(){return [...channels.values()].reduce((n,c)=>n+c.size,0)},
   attach(send,closed){
     const mine=new Set()
     return {
       receive(text){
         const m=JSON.parse(text),reply=payload=>send(JSON.stringify({topic:m.topic,event:'phx_reply',payload,ref:m.ref}))
         log.push({at:Date.now(),event:m.payload?.event||m.event,payload:m.payload?.payload})
         if(m.event==='phx_join'){
           if(!channels.has(m.topic))channels.set(m.topic,new Set())
           channels.get(m.topic).add(send);mine.add(m.topic);reply({status:'ok',response:{postgres_changes:[]}})
         }else if(m.event==='heartbeat')reply({status:'ok',response:{}})
         else if(m.event==='broadcast')for(const other of channels.get(m.topic)||[])
           if(other!==send)other(JSON.stringify({topic:m.topic,event:'broadcast',payload:m.payload,ref:null}))
       },
       close(){for(const topic of mine)channels.get(topic)?.delete(send);closed?.()}
     }
   }}
}
