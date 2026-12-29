// Progress added by the professional edition lives in its own record, because
// the main save drops fields it does not know. Losing it never affects a game.
let key='sandala.pro'
try{
 const slot=Number(sessionStorage.getItem('life.slot'))
 if([2,3,4].includes(slot))key+='.'+slot
}catch{ /* Local storage may be unavailable. */ }
const fresh=()=>({version:1,done:{},streets:'',share:0,paid:0,album:[],express:0,rides:0})
// A mission chosen on the opening screen, started once the village is ready.
export const request={id:''}
export function readProgress(){
 try{
   const v=JSON.parse(localStorage.getItem(key)||'null')
   if(v&&typeof v==='object'&&v.version===1)return {...fresh(),...v,done:v.done&&typeof v.done==='object'?v.done:{},album:Array.isArray(v.album)?v.album.filter(a=>typeof a?.src==='string'&&/^data:image\/(?:jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(a.src)).slice(-12):[]}
 }catch{/* A damaged record starts again. */}
 return fresh()
}
export function writeProgress(v){
 try{localStorage.setItem(key,JSON.stringify(v));return true}catch{
   // Photos are the only large part. Drop the oldest and try once more.
   try{v.album=v.album.slice(-4);localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}
 }
}
export const packBits=bits=>{let s='';for(let i=0;i<bits.length;i+=6){let n=0;for(let j=0;j<6;j++)n|=(bits[i+j]?1:0)<<j;s+=String.fromCharCode(48+n)}return s}
export const unpackBits=(s,n)=>{const bits=new Uint8Array(n);for(let i=0;i<n;i++)bits[i]=(s.charCodeAt(Math.floor(i/6))-48>>i%6)&1;return bits}
