// The shared village runs on Supabase Realtime. Both values are public by
// design: the publishable key only allows joining the open channel. While they
// are empty the game stays single-player and opens no connection.
export const sharedWorld={url:'',key:'',channel:'sandala-1'}

// Local tests supply their own relay. Never honoured on a public address.
export function worldAddress(place=globalThis.location){
 if(place&&/^(localhost|127\.0\.0\.1)$/.test(place.hostname)&&new URLSearchParams(place.search).get('world')==='test')
   return {url:'wss://world.test',key:'local',channel:'sandala-test'}
 return sharedWorld.url&&sharedWorld.key&&place?.protocol==='https:'?sharedWorld:null
}
