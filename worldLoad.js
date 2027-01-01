// Weighted progress of the first visit. Only the files needed to enter the
// village count, by their rough download share.
const tasks=new Map()
export function track(name,weight,promise){
 tasks.set(name,{weight,done:false})
 const end=()=>{tasks.get(name).done=true;paint()}
 promise.then(end,end)
 return promise
}
export function progress(){
 let all=0,done=0
 for(const t of tasks.values()){all+=t.weight;if(t.done)done+=t.weight}
 return all?done/all:0
}
function paint(){
 const loader=document.getElementById('loader')
 if(!loader)return
 const share=progress()
 loader.style.setProperty('--share',share.toFixed(3))
 loader.classList.toggle('measured',share>0&&share<1)
}
// Leave the connection to the game first. The offline copy starts when the
// world is in, or after a minute on a page that never opens it.
export const settled=new Promise(resolve=>{
 addEventListener('sandala-world',()=>resolve(undefined),{once:true})
 setTimeout(resolve,60000)
})
// Sounds and spare models wait while the village itself is downloading.
export const quiet=()=>tasks.size&&progress()<1?settled:Promise.resolve()
export const worldReady=()=>dispatchEvent(new Event('sandala-world'))
